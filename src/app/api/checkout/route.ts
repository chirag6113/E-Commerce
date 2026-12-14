import { revalidateTag } from "next/cache";
import { checkoutSchema } from "@/domain/validation";
import { getEnv } from "@/lib/env";
import { fail, limited, ok, readJson, validationError } from "@/server/http";
import { orderUrl } from "@/server/order-link";
import { CheckoutError, createOrder, expireStaleOrders, PaymentUnavailableError } from "@/server/orders";
import { createGatewayOrder } from "@/server/payments/razorpay";

export async function POST(req: Request) {
  const blocked = limited(req, "checkout", 10, 60_000);
  if (blocked) return blocked;

  const parsed = checkoutSchema.safeParse(await readJson(req));
  if (!parsed.success) return validationError(parsed.error);

  try {
    await expireStaleOrders();
    const { order, gateway } = await createOrder(parsed.data, createGatewayOrder);
    revalidateTag("catalog", "max");
    return ok(
      {
        orderNumber: order.orderNumber,
        orderUrl: orderUrl(order.orderNumber),
        razorpay: gateway && {
          keyId: getEnv().NEXT_PUBLIC_RAZORPAY_KEY_ID,
          orderId: gateway.razorpayOrderId,
          amountPaise: gateway.amountPaise,
        },
      },
      201,
    );
  } catch (err) {
    if (err instanceof CheckoutError) return fail(409, "CHECKOUT", { details: err.errors });
    if (err instanceof PaymentUnavailableError) {
      console.error("[checkout] gateway error", err.cause);
      return fail(503, "PAYMENT_UNAVAILABLE");
    }
    console.error("[checkout] unexpected error", err);
    return fail(500, "INTERNAL");
  }
}
