import { z } from "zod";
import { getEnv } from "@/lib/env";
import { fail, limited, ok, readJson, validationError } from "@/server/http";
import { orderUrl } from "@/server/order-link";
import { findOrderByRazorpayId, markOnlinePaid } from "@/server/orders";
import { verifyCheckoutSignature } from "@/server/payments/razorpay";

const schema = z.object({
  razorpay_order_id: z.string().min(1).max(64),
  razorpay_payment_id: z.string().min(1).max(64),
  razorpay_signature: z.string().min(1).max(128),
});

export async function POST(req: Request) {
  const blocked = limited(req, "verify", 20, 60_000);
  if (blocked) return blocked;

  const parsed = schema.safeParse(await readJson(req));
  if (!parsed.success) return validationError(parsed.error);
  const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = parsed.data;

  if (!verifyCheckoutSignature(razorpay_order_id, razorpay_payment_id, razorpay_signature, getEnv().RAZORPAY_KEY_SECRET)) {
    return fail(400, "BAD_SIGNATURE");
  }
  const order = await findOrderByRazorpayId(razorpay_order_id);
  if (!order) return fail(404, "NOT_FOUND");

  // The signature proves Razorpay captured payment for this gateway order, whose amount we fixed at creation.
  const result = await markOnlinePaid(razorpay_order_id, razorpay_payment_id, order.totalPaise);
  return ok({ orderNumber: order.orderNumber, orderUrl: orderUrl(order.orderNumber), result });
}
