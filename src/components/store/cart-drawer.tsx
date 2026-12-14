"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import { formatINR } from "@/domain/money";
import { cart, cartCount, cartSubtotal, openCartDrawer, useCart } from "@/lib/cart";
import { ProductVisual } from "./bottle-art";
import { DeliveryProgress, type PricingInfo } from "./delivery-progress";
import { QtyStepper } from "./qty-stepper";

export function CartDrawer({ pricing }: { pricing: PricingInfo }) {
  const ref = useRef<HTMLDialogElement>(null);
  const items = useCart();
  const subtotal = cartSubtotal(items);
  const count = cartCount(items);
  const pathname = usePathname();
  const showBar = count > 0 && pathname !== "/checkout";

  useEffect(() => {
    const open = () => ref.current?.showModal();
    window.addEventListener("rasayana:open-cart", open);
    return () => window.removeEventListener("rasayana:open-cart", open);
  }, []);

  const close = () => ref.current?.close();

  return (
    <>
      <dialog
        ref={ref}
        className="drawer bg-white text-ink shadow-2xl"
        aria-labelledby="cart-title"
        onClick={(e) => {
          if (e.target === e.currentTarget) close();
        }}
      >
        <div className="flex h-full flex-col">
          <header className="flex items-center justify-between border-b border-line px-5 py-4">
            <h2 id="cart-title" className="display-wide text-xl font-extrabold">
              Your cart
            </h2>
            <button type="button" onClick={close} className="grid h-11 w-11 place-items-center rounded-full hover:bg-ice" aria-label="Close cart">
              <svg viewBox="0 0 24 24" className="h-5 w-5" stroke="currentColor" strokeWidth="2" fill="none" aria-hidden>
                <path d="M6 6l12 12M18 6 6 18" />
              </svg>
            </button>
          </header>

          {items.length === 0 ? (
            <div className="flex flex-1 flex-col items-center justify-center gap-4 px-8 text-center">
              <p className="display-wide text-2xl font-extrabold">Nothing in here yet</p>
              <p className="text-ink-soft">Pick a few flavours. Orders start at {formatINR(pricing.minOrderPaise)}.</p>
              <button type="button" onClick={close} className="h-11 rounded-full bg-leaf px-6 font-semibold text-white hover:bg-leaf-deep">
                Browse flavours
              </button>
            </div>
          ) : (
            <>
              <ul className="flex-1 divide-y divide-line overflow-y-auto px-5">
                {items.map((i) => (
                  <li key={i.productId} className="flex items-center gap-4 py-4">
                    <div
                      className="grid h-20 w-16 shrink-0 place-items-center rounded-xl"
                      style={{ background: `color-mix(in oklab, ${i.accentColor} 22%, white)` }}
                    >
                      <ProductVisual name={i.name} imageId={i.imageId} accentColor={i.accentColor} sizeMl={i.sizeMl} className="h-16 w-auto" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="font-semibold">{i.name}</p>
                      <p className="tabular text-sm text-ink-soft">
                        {formatINR(i.pricePaise)} · {i.sizeMl} ml
                      </p>
                      <div className="mt-2">
                        <QtyStepper size="sm" qty={i.qty} name={i.name} onChange={(q) => cart.setQty(i, q)} />
                      </div>
                    </div>
                    <p className="tabular font-semibold">{formatINR(i.qty * i.pricePaise)}</p>
                  </li>
                ))}
              </ul>
              <footer className="space-y-4 border-t border-line px-5 py-5 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
                <DeliveryProgress subtotalPaise={subtotal} pricing={pricing} />
                <div className="flex items-baseline justify-between">
                  <span className="text-ink-soft">Subtotal ({count} bottles)</span>
                  <span className="tabular text-xl font-bold">{formatINR(subtotal)}</span>
                </div>
                {subtotal >= pricing.minOrderPaise ? (
                  <Link
                    href="/checkout"
                    onClick={close}
                    className="flex h-12 items-center justify-center rounded-full bg-leaf font-semibold text-white transition hover:bg-leaf-deep active:scale-[0.98]"
                  >
                    Checkout
                  </Link>
                ) : (
                  <button type="button" disabled className="h-12 w-full rounded-full bg-ink/10 font-semibold text-ink-soft">
                    Minimum order {formatINR(pricing.minOrderPaise)}
                  </button>
                )}
              </footer>
            </>
          )}
        </div>
      </dialog>

      {showBar && <div aria-hidden className="h-20 sm:hidden" />}
      {showBar && (
        <div className="fixed inset-x-0 bottom-0 z-30 p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:hidden">
          <button
            type="button"
            onClick={openCartDrawer}
            className="flex h-14 w-full items-center justify-between rounded-full bg-leaf-deep px-6 font-semibold text-white shadow-lg active:scale-[0.98]"
          >
            <span>
              {count} bottle{count === 1 ? "" : "s"}
            </span>
            <span className="tabular">View cart · {formatINR(subtotal)}</span>
          </button>
        </div>
      )}
    </>
  );
}
