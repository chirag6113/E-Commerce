import type { Db } from "./client";
import { products, serviceablePincodes, settings } from "./schema";

export const SEED_PRODUCTS = [
  { slug: "orange", name: "Orange", mrp: 129, accent: "#f28c28", description: "Bright, tangy orange juice." },
  { slug: "pineapple", name: "Pineapple", mrp: 129, accent: "#e8b923", description: "Sweet and sharp pineapple juice." },
  { slug: "pomegranate", name: "Pomegranate", mrp: 169, accent: "#b3283b", description: "Deep red pomegranate juice." },
  { slug: "coconut-water", name: "Coconut Water", mrp: 89, accent: "#8fae7a", description: "Light, naturally refreshing coconut water." },
  { slug: "mango", name: "Mango", mrp: 119, accent: "#f5a623", description: "Rich, ripe mango juice." },
  { slug: "guava", name: "Guava", mrp: 119, accent: "#e46a7d", description: "Fragrant pink guava juice." },
  { slug: "watermelon", name: "Watermelon", mrp: 109, accent: "#e2475a", description: "Cool, summery watermelon juice." },
] as const;

/** Vadodara city pincodes. The owner should confirm this list in Admin → Pincodes. */
export const SEED_PINCODES = Array.from({ length: 25 }, (_, i) => String(390001 + i));

export const SEED_SETTINGS: Record<string, string> = {
  min_order_paise: "29900",
  delivery_fee_paise: "4000",
  free_delivery_threshold_paise: "49900",
  cod_enabled: "true",
  store_phone: "",
  store_email: "",
  fssai_number: "",
};

/** Idempotent: inserts missing rows only, never overwrites admin edits. */
export async function seed(db: Db): Promise<void> {
  await db
    .insert(products)
    .values(
      SEED_PRODUCTS.map((p, i) => ({
        slug: p.slug,
        name: p.name,
        description: p.description,
        sizeMl: 200,
        mrpPaise: p.mrp * 100,
        pricePaise: p.mrp * 100,
        stock: 50,
        accentColor: p.accent,
        sortOrder: (i + 1) * 10,
      })),
    )
    .onConflictDoNothing({ target: products.slug });

  await db
    .insert(serviceablePincodes)
    .values(SEED_PINCODES.map((pincode) => ({ pincode })))
    .onConflictDoNothing();

  await db
    .insert(settings)
    .values(Object.entries(SEED_SETTINGS).map(([key, value]) => ({ key, value })))
    .onConflictDoNothing();
}
