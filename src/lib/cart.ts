"use client";

import { useSyncExternalStore } from "react";
import { MAX_QTY_PER_PRODUCT } from "@/domain/validation";

export type CartItem = {
  productId: string;
  qty: number;
  name: string;
  sizeMl: number;
  pricePaise: number;
  accentColor: string;
  imageId: string | null;
};

const KEY = "rasayana.cart.v1";
const EMPTY: CartItem[] = [];
let items: CartItem[] = EMPTY;
let loaded = false;
const listeners = new Set<() => void>();

function load() {
  if (loaded || typeof window === "undefined") return;
  loaded = true;
  try {
    const parsed = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    if (Array.isArray(parsed)) {
      items = parsed.filter((i) => typeof i?.productId === "string" && Number.isInteger(i?.qty) && i.qty > 0);
    }
  } catch {
    items = EMPTY;
  }
  window.addEventListener("storage", (e) => {
    if (e.key === KEY) {
      loaded = false;
      load();
      emit();
    }
  });
}

function emit() {
  for (const l of listeners) l();
}

function save(next: CartItem[]) {
  items = next;
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    /* private mode / quota: keep in memory */
  }
  emit();
}

function subscribe(l: () => void) {
  load();
  listeners.add(l);
  return () => listeners.delete(l);
}

export const cart = {
  get: () => {
    load();
    return items;
  },
  setQty(product: Omit<CartItem, "qty">, qty: number) {
    const clamped = Math.max(0, Math.min(MAX_QTY_PER_PRODUCT, Math.floor(qty)));
    const rest = items.filter((i) => i.productId !== product.productId);
    const existing = items.find((i) => i.productId === product.productId);
    if (clamped === 0) return save(rest);
    const next = { ...(existing ?? product), ...product, qty: clamped };
    save(existing ? items.map((i) => (i.productId === product.productId ? next : i)) : [...items, next]);
  },
  remove(productId: string) {
    save(items.filter((i) => i.productId !== productId));
  },
  /** Apply live prices/availability from the server. */
  reconcile(live: { id: string; name: string; pricePaise: number; active: boolean }[]) {
    const byId = new Map(live.map((p) => [p.id, p]));
    const next = items
      .filter((i) => byId.get(i.productId)?.active)
      .map((i) => {
        const p = byId.get(i.productId)!;
        return p.pricePaise === i.pricePaise && p.name === i.name ? i : { ...i, pricePaise: p.pricePaise, name: p.name };
      });
    if (next.length !== items.length || next.some((i, idx) => i !== items[idx])) save(next);
  },
  clear() {
    save(EMPTY);
  },
};

export function useCart(): CartItem[] {
  return useSyncExternalStore(subscribe, cart.get, () => EMPTY);
}

export function cartCount(list: CartItem[]): number {
  return list.reduce((n, i) => n + i.qty, 0);
}

export function cartSubtotal(list: CartItem[]): number {
  return list.reduce((n, i) => n + i.qty * i.pricePaise, 0);
}

/** Opens the cart drawer from anywhere. */
export function openCartDrawer() {
  window.dispatchEvent(new Event("rasayana:open-cart"));
}
