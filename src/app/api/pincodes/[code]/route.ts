import { pincodeSchema } from "@/domain/validation";
import { isPincodeServiceable } from "@/server/catalog";
import { limited, ok } from "@/server/http";

export async function GET(req: Request, ctx: { params: Promise<{ code: string }> }) {
  const blocked = limited(req, "pincode", 60, 60_000);
  if (blocked) return blocked;
  const parsed = pincodeSchema.safeParse((await ctx.params).code);
  if (!parsed.success) return ok({ serviceable: false });
  return ok({ serviceable: await isPincodeServiceable(parsed.data) });
}
