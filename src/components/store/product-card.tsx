"use client";

import { formatINR } from "@/domain/money";
import { MAX_QTY_PER_PRODUCT } from "@/domain/validation";
import { cart, useCart } from "@/lib/cart";
import type { CatalogProduct } from "@/server/catalog";
import { ProductVisual } from "./bottle-art";
import { FruitArt } from "./fruit-art";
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
    <article className="group flex flex-col">
      <div
        className="relative isolate grid aspect-[4/5] place-items-center overflow-hidden rounded-[var(--radius-card)]"
        style={{ background: `color-mix(in oklab, ${product.accentColor} 26%, #fbfcf8)` }}
      >
        <FruitArt
          name={product.name}
          color={product.accentColor}
          className="absolute -bottom-[18%] -right-[22%] -z-10 w-[88%] transition-transform duration-500 ease-out group-hover:rotate-12"
        />
        <ProductVisual
          name={product.name}
          imageId={product.imageId}
          accentColor={product.accentColor}
          sizeMl={product.sizeMl}
          className="relative h-[80%] w-auto -translate-x-[8%] drop-shadow-[0_16px_14px_rgba(18,56,32,0.22)] transition-transform duration-300 ease-out group-hover:-translate-y-1"
        />
        {!product.inStock && (
          <span className="absolute left-3 top-3 rounded-full bg-ink px-3 py-1 text-sm font-semibold text-white">Sold out</span>
        )}
        {product.inStock && discounted && (
          <span className="absolute left-3 top-3 rounded-full bg-white/90 px-2.5 py-1 text-xs font-bold text-leaf-deep tabular">
            Save {formatINR(product.mrpPaise - product.pricePaise)}
          </span>
        )}
      </div>
      <div className="flex flex-1 flex-col gap-2 px-1 pt-3">
        <h3 className="font-display text-[1.05rem] font-extrabold leading-tight break-words sm:text-xl">{product.name}</h3>
        {product.description && <p className="line-clamp-2 text-sm leading-snug text-ink-soft">{product.description}</p>}
        <div className="mt-auto flex min-h-11 items-center justify-between gap-2 pt-1">
          <p className="tabular leading-tight">
            <span className="text-lg font-bold">{formatINR(product.pricePaise)}</span>
            {discounted ? (
              <span className="ml-1.5 text-sm text-ink-soft line-through">{formatINR(product.mrpPaise)}</span>
            ) : (
              <span className="block text-xs text-ink-soft">{product.sizeMl} ml</span>
            )}
          </p>
          {!product.inStock ? null : qty === 0 ? (
            <button
              type="button"
              onClick={() => cart.setQty(snapshot, 1)}
              aria-label={`Add ${product.name} to cart`}
              className="h-11 rounded-full bg-leaf px-5 font-semibold text-white transition hover:bg-leaf-deep active:scale-95"
            >
              Add
            </button>
          ) : (
            <QtyStepper qty={qty} max={max} name={product.name} onChange={(q) => cart.setQty(snapshot, q)} />
          )}
        </div>
        {qty > 0 && qty >= max && max < MAX_QTY_PER_PRODUCT && <p className="text-xs text-ink-soft">Only {max} left right now.</p>}
      </div>
    </article>
  );
}
