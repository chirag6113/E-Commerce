import { createHmac, timingSafeEqual } from "node:crypto";
import { getEnv } from "@/lib/env";

/** Unguessable per-order token so the order page can be opened from a link without a phone check. */
export function orderAccessToken(orderNumber: string): string {
  return createHmac("sha256", getEnv().SESSION_SECRET).update(`order:${orderNumber}`).digest("base64url").slice(0, 22);
}

export function verifyOrderAccessToken(orderNumber: string, token: string | undefined | null): boolean {
  if (!token) return false;
  const a = Buffer.from(orderAccessToken(orderNumber));
  const b = Buffer.from(token);
  return a.length === b.length && timingSafeEqual(a, b);
}

export function orderUrl(orderNumber: string): string {
  return `/order/${orderNumber}?t=${orderAccessToken(orderNumber)}`;
}
