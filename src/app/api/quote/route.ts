import { z } from "zod";
import { computeQuote } from "@/domain/quote";
import { MAX_QTY_PER_PRODUCT } from "@/domain/validation";
import { quoteProducts } from "@/server/catalog";
import { limited, ok, readJson, validationError } from "@/server/http";
import { getStoreSettings } from "@/server/settings";

const schema = z.object({
  items: z.array(z.object({ productId: z.uuid(), qty: z.number().int().min(1).max(MAX_QTY_PER_PRODUCT * 2) })).max(50),
});

/** Prices a cart with live data (no stock reservation). Used by the cart and checkout summary. */
export async function POST(req: Request) {
  const blocked = limited(req, "quote", 60, 60_000);
  if (blocked) return blocked;
  const parsed = schema.safeParse(await readJson(req));
  if (!parsed.success) return validationError(parsed.error);
  const [catalogue, store] = await Promise.all([
    quoteProducts([...new Set(parsed.data.items.map((i) => i.productId))]),
    getStoreSettings(),
  ]);
  const quote = computeQuote(parsed.data.items, catalogue, store.pricing);
  return ok({
    ...quote,
    products: catalogue.map((p) => ({ id: p.id, name: p.name, pricePaise: p.pricePaise, stock: p.stock, active: p.active })),
    settings: { ...store.pricing, codEnabled: store.codEnabled },
  });
}
