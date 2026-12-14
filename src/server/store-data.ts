import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { listCatalog } from "./catalog";
import { getStoreSettings } from "./settings";

/** Storefront catalogue, cached and invalidated by admin edits (tag "catalog"). */
export async function getCatalog() {
  "use cache";
  cacheTag("catalog");
  cacheLife("minutes");
  return listCatalog();
}

export async function getPublicSettings() {
  "use cache";
  cacheTag("settings");
  cacheLife("hours");
  const s = await getStoreSettings();
  return {
    minOrderPaise: s.pricing.minOrderPaise,
    deliveryFeePaise: s.pricing.deliveryFeePaise,
    freeDeliveryThresholdPaise: s.pricing.freeDeliveryThresholdPaise,
    codEnabled: s.codEnabled,
    storePhone: s.storePhone,
    storeEmail: s.storeEmail,
    fssaiNumber: s.fssaiNumber,
  };
}

export type PublicSettings = Awaited<ReturnType<typeof getPublicSettings>>;
