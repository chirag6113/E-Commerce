"use client";

import { formatINR } from "@/domain/money";
import { MAX_QTY_PER_PRODUCT } from "@/domain/validation";
import { cart, useCart } from "@/lib/cart";
import type { CatalogProduct } from "@/server/catalog";
import { ProductVisual } from "./bottle-art";
import { QtyStepper } from "./qty-stepper";

export function ProductCard({ product }: { product: CatalogProduct }) {
  const items = useCart();
  const qty = items.find((i) => i.productId === product.id)?.qty ?? 0;
  const max = Math.min(MAX_QTY_PER_PRODUCT, product.stock);
  const snapshot = {
    productId: product.id,
    name: product.name,
    sizeMl: product.sizeMl,
    pricePaise: product.pricePaise,
    accentColor: product.accentColor,
    imageId: product.imageId,
  };
  const discounted = product.pricePaise < product.mrpPaise;

  return (
    <article className="group flex flex-col overflow-hidden rounded-[var(--radius-card)] bg-white ring-1 ring-line">
      <div
        className="relative grid aspect-[4/5] place-items-center overflow-hidden"
        style={{ background: `color-mix(in oklab, ${product.accentColor} 22%, white)` }}
      >
        <div
          aria-hidden
          className="absolute inset-x-0 bottom-0 h-1/3"
          style={{ background: `color-mix(in oklab, ${product.accentColor} 38%, white)` }}
        />
        <ProductVisual
          name={product.name}
          imageId={product.imageId}
          accentColor={product.accentColor}
          sizeMl={product.sizeMl}
          className="relative h-[82%] w-auto drop-shadow-[0_14px_18px_rgba(18,56,32,0.18)] transition-transform duration-300 group-hover:-rotate-2"
        />
        {!product.inStock && (
          <span className="absolute left-3 top-3 rounded-full bg-ink px-3 py-1 text-sm font-semibold text-white">Sold out</span>
        )}
      </div>
      <div className="flex flex-1 flex-col gap-3 p-4">
        <div>
          <h3 className="font-display text-lg font-extrabold leading-tight break-words hyphens-auto sm:display-wide sm:text-xl">{product.name}</h3>
          <p className="text-sm text-ink-soft">{product.sizeMl} ml bottle</p>
        </div>
        {product.description && <p className="text-sm leading-relaxed text-ink-soft">{product.description}</p>}
        <div className="mt-auto flex items-center justify-between gap-2 pt-1">
          <p className="tabular">
            <span className="text-lg font-bold">{formatINR(product.pricePaise)}</span>
            {discounted && <span className="ml-2 text-sm text-ink-soft line-through">{formatINR(product.mrpPaise)}</span>}
            {!discounted && <span className="ml-1.5 text-xs text-ink-soft">MRP</span>}
          </p>
          {!product.inStock ? null : qty === 0 ? (
            <button
              type="button"
              onClick={() => cart.setQty(snapshot, 1)}
              className="h-11 rounded-full bg-leaf px-5 font-semibold text-white transition hover:bg-leaf-deep active:scale-95"
            >
              Add
            </button>
          ) : (
            <QtyStepper qty={qty} max={max} name={product.name} onChange={(q) => cart.setQty(snapshot, q)} />
          )}
        </div>
        {qty > 0 && qty >= max && max < MAX_QTY_PER_PRODUCT && (
          <p className="text-xs text-ink-soft">Only {max} left right now.</p>
        )}
      </div>
    </article>
  );
}
