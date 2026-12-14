import { z } from "zod";
import { fail, limited, ok, readJson, validationError } from "@/server/http";
import { orderUrl } from "@/server/order-link";
import { findOrderForCustomer } from "@/server/orders";

const schema = z.object({ orderNumber: z.string().trim().min(4).max(20), phone: z.string().max(20) });

export async function POST(req: Request) {
  const blocked = limited(req, "lookup", 10, 60_000);
  if (blocked) return blocked;
  const parsed = schema.safeParse(await readJson(req));
  if (!parsed.success) return validationError(parsed.error);
  const order = await findOrderForCustomer(parsed.data.orderNumber, parsed.data.phone);
  if (!order) return fail(404, "NOT_FOUND");
  return ok({ orderNumber: order.orderNumber, orderUrl: orderUrl(order.orderNumber) });
}
