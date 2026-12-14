"use client";

import { cartCount, openCartDrawer, useCart } from "@/lib/cart";

export function CartButton() {
  const count = cartCount(useCart());
  return (
    <button
      type="button"
      onClick={openCartDrawer}
      className="relative inline-flex h-11 items-center gap-2 rounded-full bg-leaf px-4 font-semibold text-white transition hover:bg-leaf-deep active:scale-95"
      aria-label={count ? `Cart, ${count} bottle${count === 1 ? "" : "s"}` : "Cart, empty"}
    >
      <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
        <path d="M5 8h14l-1.2 10.2A2 2 0 0 1 15.8 20H8.2a2 2 0 0 1-2-1.8L5 8Z" />
        <path d="M9 8V6a3 3 0 0 1 6 0v2" />
      </svg>
      <span className="hidden sm:inline">Cart</span>
      {count > 0 && (
        <span className="tabular grid h-6 min-w-6 place-items-center rounded-full bg-sun px-1.5 text-sm text-ink">{count}</span>
      )}
    </button>
  );
}
