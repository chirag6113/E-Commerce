import { randomInt } from "node:crypto";
import { and, asc, eq, inArray, lt, sql } from "drizzle-orm";
import { getDb } from "@/db/client";
import { orderEvents, orderItems, orders, products, serviceablePincodes, type Order } from "@/db/schema";
import { computeQuote, type QuoteError } from "@/domain/quote";
import { canTransition, type OrderStatus } from "@/domain/order-status";
import { phoneSchema, shipSchema, type CheckoutInput } from "@/domain/validation";
import { getStoreSettings } from "./settings";

export const PAYMENT_WINDOW_MS = 30 * 60_000;

export type CheckoutErrorDetail = QuoteError | { code: "PINCODE_NOT_SERVICEABLE" } | { code: "COD_DISABLED" };

export class CheckoutError extends Error {
  constructor(public readonly errors: CheckoutErrorDetail[]) {
    super(`Checkout rejected: ${errors.map((e) => e.code).join(", ")}`);
    this.name = "CheckoutError";
  }
}

export class PaymentUnavailableError extends Error {
  constructor(cause: unknown) {
    super("Online payment is unavailable right now", { cause });
    this.name = "PaymentUnavailableError";
  }
}

export class InvalidTransitionError extends Error {
  constructor(from: string, action: string) {
    super(`Cannot ${action} an order that is ${from}`);
    this.name = "InvalidTransitionError";
  }
}

export class OrderNotFoundError extends Error {
  constructor() {
    super("Order not found");
    this.name = "OrderNotFoundError";
  }
}

export type GatewayCreate = (amountPaise: number, receipt: string) => Promise<{ id: string; amountPaise: number }>;

type Tx = Parameters<Parameters<ReturnType<typeof getDb>["transaction"]>[0]>[0];

const ORDER_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // no 0/O/1/I
function newOrderNumber(): string {
  let s = "RSY-";
  for (let i = 0; i < 6; i++) s += ORDER_ALPHABET[randomInt(ORDER_ALPHABET.length)];
  return s;
}

async function addEvent(tx: Tx, orderId: string, type: string, note = "") {
  await tx.insert(orderEvents).values({ orderId, type, note });
}

/** Lock rows in id order (avoids deadlocks) and return them. */
async function lockProducts(tx: Tx, ids: string[]) {
  if (ids.length === 0) return [];
  return tx.select().from(products).where(inArray(products.id, ids)).orderBy(asc(products.id)).for("update");
}

async function restock(tx: Tx, orderId: string) {
  const items = await tx.select().from(orderItems).where(eq(orderItems.orderId, orderId)).orderBy(asc(orderItems.productId));
  for (const item of items) {
    await tx
      .update(products)
      .set({ stock: sql`${products.stock} + ${item.qty}` })
      .where(eq(products.id, item.productId));
  }
}

export type CreatedOrder = {
  order: Order;
  gateway?: { razorpayOrderId: string; amountPaise: number };
};

export async function createOrder(input: CheckoutInput, gatewayCreate: GatewayCreate): Promise<CreatedOrder> {
  const db = getDb();
  const store = await getStoreSettings(db);

  const order = await db.transaction(async (tx) => {
    const errors: CheckoutErrorDetail[] = [];
    const [pin] = await tx
      .select()
      .from(serviceablePincodes)
      .where(and(eq(serviceablePincodes.pincode, input.pincode), eq(serviceablePincodes.active, true)));
    if (!pin) errors.push({ code: "PINCODE_NOT_SERVICEABLE" });
    if (input.paymentMethod === "COD" && !store.codEnabled) errors.push({ code: "COD_DISABLED" });

    const locked = await lockProducts(tx, [...new Set(input.items.map((i) => i.productId))]);
    const quote = computeQuote(
      input.items,
      locked.map((p) => ({ ...p, active: p.active && !p.archivedAt })),
      store.pricing,
    );
    if (!quote.ok) errors.push(...quote.errors);
    if (errors.length > 0 || !quote.ok) throw new CheckoutError(errors);

    for (const line of quote.lines) {
      await tx
        .update(products)
        .set({ stock: sql`${products.stock} - ${line.qty}` })
        .where(eq(products.id, line.productId));
    }

    const isCod = input.paymentMethod === "COD";
    let created: Order | undefined;
    for (let attempt = 0; !created && attempt < 5; attempt++) {
      const rows = await tx
        .insert(orders)
        .values({
          orderNumber: newOrderNumber(),
          status: isCod ? "CONFIRMED" : "PENDING_PAYMENT",
          paymentMethod: input.paymentMethod,
          paymentStatus: isCod ? "COD_PENDING" : "PENDING",
          customerName: input.customerName,
          phone: input.phone,
          addressLine1: input.addressLine1,
          addressLine2: input.addressLine2,
          landmark: input.landmark,
          pincode: input.pincode,
          subtotalPaise: quote.subtotalPaise,
          deliveryFeePaise: quote.deliveryFeePaise,
          totalPaise: quote.totalPaise,
          expiresAt: isCod ? null : new Date(Date.now() + PAYMENT_WINDOW_MS),
        })
        .onConflictDoNothing({ target: orders.orderNumber })
        .returning();
      created = rows[0];
    }
    if (!created) throw new Error("Could not allocate an order number");

    await tx.insert(orderItems).values(
      quote.lines.map((l) => ({
        orderId: created.id,
        productId: l.productId,
        nameSnapshot: l.name,
        sizeMlSnapshot: l.sizeMl,
        unitPricePaise: l.unitPricePaise,
        qty: l.qty,
      })),
    );
    await addEvent(tx, created.id, "PLACED", isCod ? "Cash on delivery" : "Awaiting online payment");
    return created;
  });

  if (order.paymentMethod === "COD") return { order };

  try {
    const gw = await gatewayCreate(order.totalPaise, order.orderNumber);
    const [updated] = await db.update(orders).set({ razorpayOrderId: gw.id, updatedAt: new Date() }).where(eq(orders.id, order.id)).returning();
    return { order: updated, gateway: { razorpayOrderId: gw.id, amountPaise: order.totalPaise } };
  } catch (err) {
    await db.transaction(async (tx) => {
      await tx.update(orders).set({ status: "CANCELLED", paymentStatus: "FAILED", updatedAt: new Date() }).where(eq(orders.id, order.id));
      await restock(tx, order.id);
      await addEvent(tx, order.id, "CANCELLED", "Payment gateway unavailable");
    });
    throw new PaymentUnavailableError(err);
  }
}

export type PaidResult = "updated" | "already" | "needs_refund";

export async function markOnlinePaid(razorpayOrderId: string, paymentId: string, amountPaise: number): Promise<PaidResult> {
  return getDb().transaction(async (tx) => {
    const [order] = await tx.select().from(orders).where(eq(orders.razorpayOrderId, razorpayOrderId)).for("update");
    if (!order) throw new OrderNotFoundError();
    if (order.paymentStatus === "PAID" || order.paymentStatus === "REFUNDED") return "already";
    if (amountPaise !== order.totalPaise) {
      await addEvent(tx, order.id, "PAYMENT_MISMATCH", `Paid ${amountPaise} paise, expected ${order.totalPaise}`);
      throw new Error(`Payment amount mismatch for ${order.orderNumber}`);
    }

    const now = new Date();
    if (order.status === "PENDING_PAYMENT") {
      await tx
        .update(orders)
        .set({ status: "CONFIRMED", paymentStatus: "PAID", razorpayPaymentId: paymentId, expiresAt: null, updatedAt: now })
        .where(eq(orders.id, order.id));
      await addEvent(tx, order.id, "PAYMENT_RECEIVED", paymentId);
      return "updated";
    }

    // Payment arrived after the order expired and released its stock: try to re-reserve.
    const items = await tx.select().from(orderItems).where(eq(orderItems.orderId, order.id));
    const locked = await lockProducts(tx, items.map((i) => i.productId));
    const enough = items.every((i) => (locked.find((p) => p.id === i.productId)?.stock ?? 0) >= i.qty);
    if (order.status === "CANCELLED" && enough) {
      for (const i of items) {
        await tx.update(products).set({ stock: sql`${products.stock} - ${i.qty}` }).where(eq(products.id, i.productId));
      }
      await tx
        .update(orders)
        .set({ status: "CONFIRMED", paymentStatus: "PAID", razorpayPaymentId: paymentId, expiresAt: null, updatedAt: now })
        .where(eq(orders.id, order.id));
      await addEvent(tx, order.id, "PAYMENT_RECEIVED", `${paymentId} (after expiry; stock re-reserved)`);
      return "updated";
    }

    await tx.update(orders).set({ paymentStatus: "PAID", razorpayPaymentId: paymentId, updatedAt: now }).where(eq(orders.id, order.id));
    await addEvent(tx, order.id, "REFUND_NEEDED", `${paymentId} received after order was cancelled; stock unavailable`);
    return "needs_refund";
  });
}

export async function markOnlineFailed(razorpayOrderId: string): Promise<void> {
  await getDb().transaction(async (tx) => {
    const [order] = await tx.select().from(orders).where(eq(orders.razorpayOrderId, razorpayOrderId)).for("update");
    if (!order || order.paymentStatus !== "PENDING") return;
    await tx.update(orders).set({ paymentStatus: "FAILED", updatedAt: new Date() }).where(eq(orders.id, order.id));
    await addEvent(tx, order.id, "PAYMENT_FAILED", "Customer can retry");
  });
}

/** Cancels unpaid online orders past their payment window and returns their stock. */
export async function expireStaleOrders(now: Date = new Date()): Promise<number> {
  return getDb().transaction(async (tx) => {
    const stale = await tx
      .select({ id: orders.id })
      .from(orders)
      .where(and(eq(orders.status, "PENDING_PAYMENT"), lt(orders.expiresAt, now)))
      .for("update", { skipLocked: true });
    for (const { id } of stale) {
      await tx.update(orders).set({ status: "CANCELLED", updatedAt: now }).where(eq(orders.id, id));
      await restock(tx, id);
      await addEvent(tx, id, "EXPIRED", "Not paid within 30 minutes");
    }
    return stale.length;
  });
}

export type AdminAction =
  | { type: "pack" }
  | { type: "ship"; courierName: string; trackingId?: string; trackingUrl?: string }
  | { type: "deliver" }
  | { type: "cancel"; reason?: string }
  | { type: "cod_collected" }
  | { type: "refunded"; note?: string };

const ACTION_TARGET: Partial<Record<AdminAction["type"], OrderStatus>> = {
  pack: "PACKED",
  ship: "SHIPPED",
  deliver: "DELIVERED",
  cancel: "CANCELLED",
};

export async function adminTransition(orderId: string, action: AdminAction): Promise<void> {
  await getDb().transaction(async (tx) => {
    const [order] = await tx.select().from(orders).where(eq(orders.id, orderId)).for("update");
    if (!order) throw new OrderNotFoundError();
    const now = new Date();

    if (action.type === "cod_collected") {
      if (order.paymentStatus !== "COD_PENDING" || !["SHIPPED", "DELIVERED"].includes(order.status)) {
        throw new InvalidTransitionError(order.status, "mark COD collected for");
      }
      await tx.update(orders).set({ paymentStatus: "COD_COLLECTED", updatedAt: now }).where(eq(orders.id, orderId));
      await addEvent(tx, orderId, "COD_COLLECTED");
      return;
    }
    if (action.type === "refunded") {
      if (order.paymentStatus !== "PAID") throw new InvalidTransitionError(order.paymentStatus, "refund");
      await tx.update(orders).set({ paymentStatus: "REFUNDED", updatedAt: now }).where(eq(orders.id, orderId));
      await addEvent(tx, orderId, "REFUNDED", action.note ?? "");
      return;
    }

    const target = ACTION_TARGET[action.type]!;
    if (!canTransition(order.status, target)) {
      throw new InvalidTransitionError(order.status, action.type);
    }

    const patch: Partial<Order> = { status: target, updatedAt: now };
    let note = "";
    if (action.type === "ship") {
      const ship = shipSchema.safeParse(action);
      if (!ship.success) throw new Error(ship.error.issues[0]?.message ?? "Enter the courier name");
      Object.assign(patch, {
        courierName: ship.data.courierName,
        trackingId: ship.data.trackingId || null,
        trackingUrl: ship.data.trackingUrl || null,
      });
      note = [ship.data.courierName, ship.data.trackingId].filter(Boolean).join(" · ");
    }
    if (action.type === "cancel") {
      note = action.reason?.trim() ?? "";
      await restock(tx, orderId);
      if (order.paymentStatus === "PAID") note = [note, "Refund due"].filter(Boolean).join(" — ");
    }
    await tx.update(orders).set(patch).where(eq(orders.id, orderId));
    await addEvent(tx, orderId, target, note);
  });
}

export type CustomerOrderView = Pick<
  Order,
  | "orderNumber"
  | "status"
  | "paymentMethod"
  | "paymentStatus"
  | "customerName"
  | "addressLine1"
  | "addressLine2"
  | "landmark"
  | "pincode"
  | "subtotalPaise"
  | "deliveryFeePaise"
  | "totalPaise"
  | "courierName"
  | "trackingId"
  | "trackingUrl"
  | "razorpayOrderId"
  | "createdAt"
  | "expiresAt"
> & {
  items: { name: string; sizeMl: number; qty: number; unitPricePaise: number }[];
  events: { type: string; createdAt: Date }[];
};

async function toCustomerView(order: Order): Promise<CustomerOrderView> {
  const db = getDb();
  const [items, events] = await Promise.all([
    db.select().from(orderItems).where(eq(orderItems.orderId, order.id)),
    db.select().from(orderEvents).where(eq(orderEvents.orderId, order.id)).orderBy(asc(orderEvents.createdAt)),
  ]);
  return {
    orderNumber: order.orderNumber,
    status: order.status,
    paymentMethod: order.paymentMethod,
    paymentStatus: order.paymentStatus,
    customerName: order.customerName,
    addressLine1: order.addressLine1,
    addressLine2: order.addressLine2,
    landmark: order.landmark,
    pincode: order.pincode,
    subtotalPaise: order.subtotalPaise,
    deliveryFeePaise: order.deliveryFeePaise,
    totalPaise: order.totalPaise,
    courierName: order.courierName,
    trackingId: order.trackingId,
    trackingUrl: order.trackingUrl,
    razorpayOrderId: order.razorpayOrderId,
    createdAt: order.createdAt,
    expiresAt: order.expiresAt,
    items: items.map((i) => ({ name: i.nameSnapshot, sizeMl: i.sizeMlSnapshot, qty: i.qty, unitPricePaise: i.unitPricePaise })),
    events: events.map((e) => ({ type: e.type, createdAt: e.createdAt })),
  };
}

export async function findOrderForCustomer(orderNumber: string, phone: string): Promise<CustomerOrderView | null> {
  const parsedPhone = phoneSchema.safeParse(phone);
  if (!parsedPhone.success) return null;
  const [order] = await getDb()
    .select()
    .from(orders)
    .where(and(eq(orders.orderNumber, orderNumber.trim().toUpperCase()), eq(orders.phone, parsedPhone.data)));
  return order ? toCustomerView(order) : null;
}

/** For the order page, after the caller has verified the signed order link. */
export async function getCustomerOrderView(orderNumber: string): Promise<CustomerOrderView | null> {
  const [order] = await getDb().select().from(orders).where(eq(orders.orderNumber, orderNumber));
  return order ? toCustomerView(order) : null;
}

export async function findOrderByRazorpayId(razorpayOrderId: string): Promise<Order | null> {
  const [order] = await getDb().select().from(orders).where(eq(orders.razorpayOrderId, razorpayOrderId));
  return order ?? null;
}
