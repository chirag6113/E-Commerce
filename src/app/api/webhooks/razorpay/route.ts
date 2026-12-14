import { getEnv } from "@/lib/env";
import { fail, ok } from "@/server/http";
import { markOnlineFailed, markOnlinePaid, OrderNotFoundError } from "@/server/orders";
import { verifyWebhookSignature } from "@/server/payments/razorpay";

type PaymentEntity = { id?: string; order_id?: string; amount?: number };
type WebhookBody = { event?: string; payload?: { payment?: { entity?: PaymentEntity } } };

export async function POST(req: Request) {
  const raw = await req.text();
  if (!verifyWebhookSignature(raw, req.headers.get("x-razorpay-signature"), getEnv().RAZORPAY_WEBHOOK_SECRET)) {
    return fail(401, "BAD_SIGNATURE");
  }

  let body: WebhookBody;
  try {
    body = JSON.parse(raw) as WebhookBody;
  } catch {
    return fail(400, "BAD_JSON");
  }

  const payment = body.payload?.payment?.entity;
  if (!payment?.order_id || !payment.id) return ok({ ignored: true });

  try {
    if (body.event === "payment.captured" || body.event === "order.paid") {
      const result = await markOnlinePaid(payment.order_id, payment.id, Number(payment.amount));
      return ok({ result });
    }
    if (body.event === "payment.failed") {
      await markOnlineFailed(payment.order_id);
      return ok({ result: "recorded" });
    }
    return ok({ ignored: true });
  } catch (err) {
    if (err instanceof OrderNotFoundError) return ok({ ignored: true });
    console.error("[webhook] processing failed", body.event, err);
    return fail(500, "INTERNAL"); // Razorpay retries non-2xx deliveries.
  }
}
