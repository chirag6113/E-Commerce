import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import Razorpay from "razorpay";
import { getEnv } from "@/lib/env";

function hmacHex(payload: string, secret: string): string {
  return createHmac("sha256", secret).update(payload).digest("hex");
}

function safeEqualHex(expected: string, actual: string | null | undefined): boolean {
  if (!actual || !/^[0-9a-f]+$/i.test(actual)) return false;
  const a = Buffer.from(expected, "hex");
  const b = Buffer.from(actual, "hex");
  return a.length === b.length && timingSafeEqual(a, b);
}

/** Signature returned to the browser by Razorpay Checkout after a successful payment. */
export function verifyCheckoutSignature(orderId: string, paymentId: string, signature: string, keySecret: string): boolean {
  return safeEqualHex(hmacHex(`${orderId}|${paymentId}`, keySecret), signature);
}

/** X-Razorpay-Signature header: HMAC-SHA256 of the raw request body with the webhook secret. */
export function verifyWebhookSignature(rawBody: string, signature: string | null, webhookSecret: string): boolean {
  return safeEqualHex(hmacHex(rawBody, webhookSecret), signature);
}

let client: Razorpay | undefined;
function getClient(): Razorpay {
  const env = getEnv();
  client ??= new Razorpay({ key_id: env.RAZORPAY_KEY_ID, key_secret: env.RAZORPAY_KEY_SECRET });
  return client;
}

export type GatewayOrder = { id: string; amountPaise: number };

/** Creates a Razorpay order. `receipt` must be ≤ 40 chars (we pass our order number). */
export async function createGatewayOrder(amountPaise: number, receipt: string): Promise<GatewayOrder> {
  const order = await getClient().orders.create({ amount: amountPaise, currency: "INR", receipt });
  return { id: order.id, amountPaise: Number(order.amount) };
}
