export type QuoteProduct = {
  id: string;
  name: string;
  sizeMl: number;
  pricePaise: number;
  stock: number;
  active: boolean;
};

export type PricingSettings = {
  minOrderPaise: number;
  deliveryFeePaise: number;
  freeDeliveryThresholdPaise: number;
  maxQtyPerProduct: number;
};

export type CartLineInput = { productId: string; qty: number };

export type QuoteLine = {
  productId: string;
  name: string;
  sizeMl: number;
  unitPricePaise: number;
  qty: number;
  lineTotalPaise: number;
};

export type QuoteError =
  | { code: "EMPTY" }
  | { code: "UNAVAILABLE"; productId: string }
  | { code: "INSUFFICIENT_STOCK"; productId: string; available: number }
  | { code: "MAX_QTY"; productId: string; max: number }
  | { code: "BELOW_MINIMUM"; shortfallPaise: number };

export type QuoteResult =
  | { ok: true; lines: QuoteLine[]; subtotalPaise: number; deliveryFeePaise: number; totalPaise: number }
  | { ok: false; errors: QuoteError[] };

export function deliveryFeeFor(subtotalPaise: number, s: PricingSettings): number {
  return subtotalPaise >= s.freeDeliveryThresholdPaise ? 0 : s.deliveryFeePaise;
}

/** Pure pricing: the only place order amounts are calculated. */
export function computeQuote(input: CartLineInput[], catalogue: QuoteProduct[], s: PricingSettings): QuoteResult {
  const merged = new Map<string, number>();
  for (const line of input) {
    if (line.qty > 0) merged.set(line.productId, (merged.get(line.productId) ?? 0) + line.qty);
  }
  if (merged.size === 0) return { ok: false, errors: [{ code: "EMPTY" }] };

  const byId = new Map(catalogue.map((p) => [p.id, p]));
  const errors: QuoteError[] = [];
  const lines: QuoteLine[] = [];

  for (const [productId, qty] of merged) {
    const product = byId.get(productId);
    if (!product || !product.active) {
      errors.push({ code: "UNAVAILABLE", productId });
      continue;
    }
    if (qty > s.maxQtyPerProduct) {
      errors.push({ code: "MAX_QTY", productId, max: s.maxQtyPerProduct });
      continue;
    }
    if (qty > product.stock) {
      errors.push({ code: "INSUFFICIENT_STOCK", productId, available: product.stock });
      continue;
    }
    lines.push({
      productId,
      name: product.name,
      sizeMl: product.sizeMl,
      unitPricePaise: product.pricePaise,
      qty,
      lineTotalPaise: product.pricePaise * qty,
    });
  }
  if (errors.length > 0) return { ok: false, errors };

  const subtotalPaise = lines.reduce((sum, l) => sum + l.lineTotalPaise, 0);
  if (subtotalPaise < s.minOrderPaise) {
    return { ok: false, errors: [{ code: "BELOW_MINIMUM", shortfallPaise: s.minOrderPaise - subtotalPaise }] };
  }
  const deliveryFeePaise = deliveryFeeFor(subtotalPaise, s);
  return { ok: true, lines, subtotalPaise, deliveryFeePaise, totalPaise: subtotalPaise + deliveryFeePaise };
}
