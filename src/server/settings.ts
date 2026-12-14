import { eq } from "drizzle-orm";
import type { Db } from "@/db/client";
import { getDb } from "@/db/client";
import { settings } from "@/db/schema";
import type { PricingSettings } from "@/domain/quote";
import { MAX_QTY_PER_PRODUCT } from "@/domain/validation";

export type StoreSettings = {
  pricing: PricingSettings;
  codEnabled: boolean;
  storePhone: string;
  storeEmail: string;
  fssaiNumber: string;
};

const int = (v: string | undefined, fallback: number) => {
  const n = Number.parseInt(v ?? "", 10);
  return Number.isFinite(n) ? n : fallback;
};

export async function getStoreSettings(db: Pick<Db, "select"> = getDb()): Promise<StoreSettings> {
  const rows = await db.select().from(settings);
  const s = Object.fromEntries(rows.map((r) => [r.key, r.value]));
  return {
    pricing: {
      minOrderPaise: int(s.min_order_paise, 29900),
      deliveryFeePaise: int(s.delivery_fee_paise, 4000),
      freeDeliveryThresholdPaise: int(s.free_delivery_threshold_paise, 49900),
      maxQtyPerProduct: MAX_QTY_PER_PRODUCT,
    },
    codEnabled: s.cod_enabled !== "false",
    storePhone: s.store_phone ?? "",
    storeEmail: s.store_email ?? "",
    fssaiNumber: s.fssai_number ?? "",
  };
}

export async function updateStoreSettings(values: Record<string, string>, db: Db = getDb()): Promise<void> {
  await db.transaction(async (tx) => {
    for (const [key, value] of Object.entries(values)) {
      const updated = await tx.update(settings).set({ value }).where(eq(settings.key, key)).returning();
      if (updated.length === 0) await tx.insert(settings).values({ key, value });
    }
  });
}
