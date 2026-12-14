import { createHmac } from "node:crypto";
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import { eq } from "drizzle-orm";

vi.mock("next/cache", () => ({ revalidateTag: vi.fn(), updateTag: vi.fn() }));

import { getDb, closeDb } from "@/db/client";
import { orders, products } from "@/db/schema";
import { createOrder } from "@/server/orders";
import { POST as checkout } from "@/app/api/checkout/route";
import { POST as webhook } from "@/app/api/webhooks/razorpay/route";
import { POST as verify } from "@/app/api/payments/verify/route";
import { POST as lookup } from "@/app/api/orders/lookup/route";
import { POST as quote } from "@/app/api/quote/route";
import { GET as pincode } from "@/app/api/pincodes/[code]/route";
import { resetTestDb } from "../helpers/db";

const post = (url: string, body: unknown, headers: Record<string, string> = {}) =>
  new Request(`http://localhost${url}`, {
    method: "POST",
    headers: { "content-type": "application/json", "x-forwarded-for": `10.0.0.${Math.floor(Math.random() * 250)}`, ...headers },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });

const sign = (body: string, secret: string) => createHmac("sha256", secret).update(body).digest("hex");

async function mango() {
  const [p] = await getDb().select().from(products).where(eq(products.slug, "mango"));
  return p;
}

const customer = {
  customerName: "Asha Patel",
  phone: "9876543210",
  addressLine1: "12, Shanti Nagar, Alkapuri",
  pincode: "390007",
};

async function onlineOrder() {
  const p = await mango();
  return createOrder(
    { ...customer, addressLine2: "", landmark: "", paymentMethod: "ONLINE", items: [{ productId: p.id, qty: 3 }] },
    async (amountPaise, receipt) => ({ id: `order_${receipt}`, amountPaise }),
  );
}

beforeEach(resetTestDb);
afterAll(closeDb);

describe("POST /api/checkout", () => {
  it("places a COD order and returns a private order link", async () => {
    const p = await mango();
    const res = await checkout(post("/api/checkout", { ...customer, paymentMethod: "COD", items: [{ productId: p.id, qty: 3 }] }));
    expect(res.status).toBe(201);
    const json = await res.json();
    expect(json.ok).toBe(true);
    expect(json.data.orderNumber).toMatch(/^RSY-/);
    expect(json.data.orderUrl).toMatch(new RegExp(`^/order/${json.data.orderNumber}\\?t=[A-Za-z0-9_-]{22}$`));
    expect(json.data.razorpay).toBeUndefined();
  });

  it("returns 409 with reasons when below the minimum order", async () => {
    const p = await mango();
    const res = await checkout(post("/api/checkout", { ...customer, paymentMethod: "COD", items: [{ productId: p.id, qty: 1 }] }));
    expect(res.status).toBe(409);
    expect((await res.json()).error).toMatchObject({ code: "CHECKOUT", details: [{ code: "BELOW_MINIMUM", shortfallPaise: 18000 }] });
  });

  it("returns 400 with field errors for invalid input", async () => {
    const res = await checkout(post("/api/checkout", { ...customer, phone: "123", paymentMethod: "COD", items: [] }));
    expect(res.status).toBe(400);
    const { error } = await res.json();
    expect(error.code).toBe("VALIDATION");
    expect(Object.keys(error.fields)).toEqual(expect.arrayContaining(["phone", "items"]));
  });

  it("returns 400 for a body that is not JSON", async () => {
    const res = await checkout(post("/api/checkout", "{oops"));
    expect(res.status).toBe(400);
  });
});

describe("POST /api/webhooks/razorpay", () => {
  const secret = "test_webhook_secret_value";

  it("rejects an unsigned request", async () => {
    const res = await webhook(post("/api/webhooks/razorpay", "{}"));
    expect(res.status).toBe(401);
  });

  it("confirms an order on payment.captured, and accepts a duplicate delivery", async () => {
    const { order, gateway } = await onlineOrder();
    const body = JSON.stringify({
      event: "payment.captured",
      payload: { payment: { entity: { id: "pay_W1", order_id: gateway!.razorpayOrderId, amount: 39700 } } },
    });
    const send = () => webhook(post("/api/webhooks/razorpay", body, { "x-razorpay-signature": sign(body, secret) }));
    expect((await send()).status).toBe(200);
    expect((await send()).status).toBe(200);
    const [row] = await getDb().select().from(orders).where(eq(orders.id, order.id));
    expect(row).toMatchObject({ status: "CONFIRMED", paymentStatus: "PAID" });
  });

  it("acknowledges events for unknown orders without retry loops", async () => {
    const body = JSON.stringify({ event: "payment.captured", payload: { payment: { entity: { id: "pay_X", order_id: "order_unknown", amount: 100 } } } });
    const res = await webhook(post("/api/webhooks/razorpay", body, { "x-razorpay-signature": sign(body, secret) }));
    expect(res.status).toBe(200);
  });
});

describe("POST /api/payments/verify", () => {
  it("confirms with a valid checkout signature", async () => {
    const { order, gateway } = await onlineOrder();
    const sig = sign(`${gateway!.razorpayOrderId}|pay_B1`, "test_key_secret_value");
    const res = await verify(
      post("/api/payments/verify", { razorpay_order_id: gateway!.razorpayOrderId, razorpay_payment_id: "pay_B1", razorpay_signature: sig }),
    );
    expect(res.status).toBe(200);
    expect((await res.json()).data.orderUrl).toContain(order.orderNumber);
  });

  it("rejects a forged signature and leaves the order unpaid", async () => {
    const { order, gateway } = await onlineOrder();
    const res = await verify(
      post("/api/payments/verify", { razorpay_order_id: gateway!.razorpayOrderId, razorpay_payment_id: "pay_B1", razorpay_signature: "0".repeat(64) }),
    );
    expect(res.status).toBe(400);
    const [row] = await getDb().select().from(orders).where(eq(orders.id, order.id));
    expect(row.paymentStatus).toBe("PENDING");
  });
});

describe("order lookup, quote, pincode", () => {
  it("lookup: wrong phone gives the same 404 as an unknown order", async () => {
    const { order } = await onlineOrder();
    const wrong = await lookup(post("/api/orders/lookup", { orderNumber: order.orderNumber, phone: "9123456789" }));
    const unknown = await lookup(post("/api/orders/lookup", { orderNumber: "RSY-ZZZZZZ", phone: "9876543210" }));
    expect(wrong.status).toBe(404);
    expect(await wrong.json()).toEqual(await unknown.json());
    const ok = await lookup(post("/api/orders/lookup", { orderNumber: order.orderNumber, phone: "9876543210" }));
    expect((await ok.json()).data.orderUrl).toContain(order.orderNumber);
  });

  it("quote: prices a cart with live server prices", async () => {
    const p = await mango();
    const res = await quote(post("/api/quote", { items: [{ productId: p.id, qty: 5 }] }));
    expect((await res.json()).data).toMatchObject({ ok: true, subtotalPaise: 59500, deliveryFeePaise: 0, totalPaise: 59500 });
  });

  it("pincode: serviceable vs not", async () => {
    const yes = await pincode(new Request("http://localhost/api/pincodes/390007"), { params: Promise.resolve({ code: "390007" }) });
    const no = await pincode(new Request("http://localhost/api/pincodes/380001"), { params: Promise.resolve({ code: "380001" }) });
    expect((await yes.json()).data).toEqual({ serviceable: true });
    expect((await no.json()).data).toEqual({ serviceable: false });
  });
});
