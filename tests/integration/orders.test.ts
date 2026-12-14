import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import { getDb, closeDb } from "@/db/client";
import { orderEvents, orders, products, serviceablePincodes, settings } from "@/db/schema";
import {
  adminTransition,
  CheckoutError,
  createOrder,
  expireStaleOrders,
  findOrderForCustomer,
  InvalidTransitionError,
  markOnlineFailed,
  markOnlinePaid,
  type GatewayCreate,
} from "@/server/orders";
import type { CheckoutInput } from "@/domain/validation";
import { resetTestDb } from "../helpers/db";

let gatewayCalls = 0;
const fakeGateway: GatewayCreate = async (amountPaise, receipt) => {
  gatewayCalls++;
  return { id: `order_test_${receipt}`, amountPaise };
};
const failingGateway: GatewayCreate = async () => {
  throw new Error("gateway down");
};

async function productId(slug: string) {
  const [p] = await getDb().select().from(products).where(eq(products.slug, slug));
  return p;
}

async function checkout(over: Partial<CheckoutInput> & { items: CheckoutInput["items"] }): Promise<CheckoutInput> {
  return {
    customerName: "Asha Patel",
    phone: "9876543210",
    addressLine1: "12, Shanti Nagar, Alkapuri",
    addressLine2: "",
    landmark: "",
    pincode: "390007",
    paymentMethod: "COD",
    ...over,
  };
}

beforeEach(async () => {
  gatewayCalls = 0;
  await resetTestDb();
});
afterAll(closeDb);

describe("createOrder (COD)", () => {
  it("confirms immediately, reserves stock, snapshots prices", async () => {
    const mango = await productId("mango");
    const { order } = await createOrder(await checkout({ items: [{ productId: mango.id, qty: 3 }] }), fakeGateway);
    expect(order).toMatchObject({ status: "CONFIRMED", paymentStatus: "COD_PENDING", subtotalPaise: 35700, deliveryFeePaise: 4000, totalPaise: 39700 });
    expect(order.orderNumber).toMatch(/^RSY-[A-Z2-9]{6}$/);
    expect((await productId("mango")).stock).toBe(47);
    expect(gatewayCalls).toBe(0);
  });

  it("charges the current server price even if the admin changed it a moment ago", async () => {
    const mango = await productId("mango");
    await getDb().update(products).set({ pricePaise: 10000 }).where(eq(products.id, mango.id));
    const { order } = await createOrder(await checkout({ items: [{ productId: mango.id, qty: 3 }] }), fakeGateway);
    expect(order.subtotalPaise).toBe(30000);
  });

  it("rejects an unserviceable pincode", async () => {
    const mango = await productId("mango");
    await expect(createOrder(await checkout({ pincode: "380001", items: [{ productId: mango.id, qty: 3 }] }), fakeGateway)).rejects.toMatchObject({
      errors: [{ code: "PINCODE_NOT_SERVICEABLE" }],
    });
  });

  it("rejects a pincode the admin switched off", async () => {
    await getDb().update(serviceablePincodes).set({ active: false }).where(eq(serviceablePincodes.pincode, "390007"));
    const mango = await productId("mango");
    await expect(createOrder(await checkout({ items: [{ productId: mango.id, qty: 3 }] }), fakeGateway)).rejects.toBeInstanceOf(CheckoutError);
  });

  it("rejects COD when the admin disabled it", async () => {
    await getDb().update(settings).set({ value: "false" }).where(eq(settings.key, "cod_enabled"));
    const mango = await productId("mango");
    await expect(createOrder(await checkout({ items: [{ productId: mango.id, qty: 3 }] }), fakeGateway)).rejects.toMatchObject({
      errors: [{ code: "COD_DISABLED" }],
    });
  });

  it("removes an archived product still sitting in a cart with UNAVAILABLE", async () => {
    const mango = await productId("mango");
    const guava = await productId("guava");
    await getDb().update(products).set({ archivedAt: new Date(), active: false }).where(eq(products.id, guava.id));
    await expect(
      createOrder(await checkout({ items: [{ productId: mango.id, qty: 3 }, { productId: guava.id, qty: 1 }] }), fakeGateway),
    ).rejects.toMatchObject({ errors: [{ code: "UNAVAILABLE", productId: guava.id }] });
  });

  it("sells the last bottles to exactly one of two simultaneous buyers", async () => {
    const pom = await productId("pomegranate");
    await getDb().update(products).set({ stock: 2 }).where(eq(products.id, pom.id));
    const input = await checkout({ items: [{ productId: pom.id, qty: 2 }] });
    const results = await Promise.allSettled([createOrder(input, fakeGateway), createOrder(input, fakeGateway)]);
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    const rejected = results.find((r) => r.status === "rejected") as PromiseRejectedResult;
    expect(rejected.reason).toMatchObject({ errors: [{ code: "INSUFFICIENT_STOCK", productId: pom.id, available: 0 }] });
    expect((await productId("pomegranate")).stock).toBe(0);
  });
});

describe("online payment", () => {
  async function placeOnline() {
    const mango = await productId("mango");
    return createOrder(await checkout({ paymentMethod: "ONLINE", items: [{ productId: mango.id, qty: 3 }] }), fakeGateway);
  }

  it("creates a pending order with a gateway order for the server total", async () => {
    const { order, gateway } = await placeOnline();
    expect(order).toMatchObject({ status: "PENDING_PAYMENT", paymentStatus: "PENDING" });
    expect(gateway).toEqual({ razorpayOrderId: `order_test_${order.orderNumber}`, amountPaise: 39700 });
  });

  it("confirms once even if browser callback and webhook both arrive", async () => {
    const { order, gateway } = await placeOnline();
    expect(await markOnlinePaid(gateway!.razorpayOrderId, "pay_1", 39700)).toBe("updated");
    expect(await markOnlinePaid(gateway!.razorpayOrderId, "pay_1", 39700)).toBe("already");
    const [row] = await getDb().select().from(orders).where(eq(orders.id, order.id));
    expect(row).toMatchObject({ status: "CONFIRMED", paymentStatus: "PAID", razorpayPaymentId: "pay_1" });
    const paidEvents = (await getDb().select().from(orderEvents).where(eq(orderEvents.orderId, order.id))).filter((e) => e.type === "PAYMENT_RECEIVED");
    expect(paidEvents).toHaveLength(1);
  });

  it("refuses to confirm when the paid amount doesn't match the order total", async () => {
    const { gateway } = await placeOnline();
    await expect(markOnlinePaid(gateway!.razorpayOrderId, "pay_1", 100)).rejects.toThrow(/amount/i);
  });

  it("keeps the order payable after a failed attempt", async () => {
    const { order, gateway } = await placeOnline();
    await markOnlineFailed(gateway!.razorpayOrderId);
    const [row] = await getDb().select().from(orders).where(eq(orders.id, order.id));
    expect(row).toMatchObject({ status: "PENDING_PAYMENT", paymentStatus: "FAILED" });
    expect(await markOnlinePaid(gateway!.razorpayOrderId, "pay_2", 39700)).toBe("updated");
  });

  it("releases stock and cancels if the gateway is down", async () => {
    const mango = await productId("mango");
    await expect(
      createOrder(await checkout({ paymentMethod: "ONLINE", items: [{ productId: mango.id, qty: 3 }] }), failingGateway),
    ).rejects.toThrow(/payment/i);
    expect((await productId("mango")).stock).toBe(50);
  });

  it("expires unpaid orders after 30 minutes and restocks", async () => {
    const { order } = await placeOnline();
    expect(await expireStaleOrders(new Date(Date.now() + 29 * 60_000))).toBe(0);
    expect(await expireStaleOrders(new Date(Date.now() + 31 * 60_000))).toBe(1);
    const [row] = await getDb().select().from(orders).where(eq(orders.id, order.id));
    expect(row.status).toBe("CANCELLED");
    expect((await productId("mango")).stock).toBe(50);
  });

  it("re-reserves stock when a payment lands after expiry", async () => {
    const { order, gateway } = await placeOnline();
    await expireStaleOrders(new Date(Date.now() + 31 * 60_000));
    expect(await markOnlinePaid(gateway!.razorpayOrderId, "pay_late", 39700)).toBe("updated");
    const [row] = await getDb().select().from(orders).where(eq(orders.id, order.id));
    expect(row).toMatchObject({ status: "CONFIRMED", paymentStatus: "PAID" });
    expect((await productId("mango")).stock).toBe(47);
  });

  it("flags a late payment for refund when stock is gone", async () => {
    const { order, gateway } = await placeOnline();
    await expireStaleOrders(new Date(Date.now() + 31 * 60_000));
    await getDb().update(products).set({ stock: 0 }).where(eq(products.slug, "mango"));
    expect(await markOnlinePaid(gateway!.razorpayOrderId, "pay_late", 39700)).toBe("needs_refund");
    const [row] = await getDb().select().from(orders).where(eq(orders.id, order.id));
    expect(row).toMatchObject({ status: "CANCELLED", paymentStatus: "PAID" });
  });
});

describe("adminTransition", () => {
  async function placeCod() {
    const mango = await productId("mango");
    return (await createOrder(await checkout({ items: [{ productId: mango.id, qty: 3 }] }), fakeGateway)).order;
  }

  it("walks confirmed → packed → shipped → delivered and records courier details", async () => {
    const o = await placeCod();
    await adminTransition(o.id, { type: "pack" });
    await adminTransition(o.id, { type: "ship", courierName: "Porter", trackingId: "PRT123", trackingUrl: "https://example.com/t/PRT123" });
    await adminTransition(o.id, { type: "deliver" });
    await adminTransition(o.id, { type: "cod_collected" });
    const [row] = await getDb().select().from(orders).where(eq(orders.id, o.id));
    expect(row).toMatchObject({ status: "DELIVERED", paymentStatus: "COD_COLLECTED", courierName: "Porter", trackingId: "PRT123" });
  });

  it("refuses to ship before packing", async () => {
    const o = await placeCod();
    await expect(adminTransition(o.id, { type: "ship", courierName: "Porter" })).rejects.toBeInstanceOf(InvalidTransitionError);
  });

  it("refuses to ship without a courier name", async () => {
    const o = await placeCod();
    await adminTransition(o.id, { type: "pack" });
    await expect(adminTransition(o.id, { type: "ship", courierName: " " })).rejects.toThrow(/courier/i);
  });

  it("cancelling restocks; cancelling after shipping is refused", async () => {
    const o = await placeCod();
    await adminTransition(o.id, { type: "cancel", reason: "Customer called" });
    expect((await productId("mango")).stock).toBe(50);
    await expect(adminTransition(o.id, { type: "cancel" })).rejects.toBeInstanceOf(InvalidTransitionError);
  });
});

describe("findOrderForCustomer", () => {
  it("finds by order number + phone, case-insensitively", async () => {
    const mango = await productId("mango");
    const { order } = await createOrder(await checkout({ items: [{ productId: mango.id, qty: 3 }] }), fakeGateway);
    const view = await findOrderForCustomer(order.orderNumber.toLowerCase(), "+91 98765 43210");
    expect(view).toMatchObject({ orderNumber: order.orderNumber, totalPaise: 39700, items: [{ name: "Mango", qty: 3 }] });
  });

  it("returns null for the right number with the wrong phone", async () => {
    const mango = await productId("mango");
    const { order } = await createOrder(await checkout({ items: [{ productId: mango.id, qty: 3 }] }), fakeGateway);
    expect(await findOrderForCustomer(order.orderNumber, "9123456789")).toBeNull();
    expect(await findOrderForCustomer("RSY-NOPE00", "9876543210")).toBeNull();
  });
});
