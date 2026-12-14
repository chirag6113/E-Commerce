import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { asc } from "drizzle-orm";
import { getDb, closeDb } from "@/db/client";
import { products, serviceablePincodes, settings } from "@/db/schema";
import { seed } from "@/db/seed";
import { resetTestDb } from "../helpers/db";

describe("seed", () => {
  beforeAll(resetTestDb);
  afterAll(closeDb);

  it("creates the 7 Rasayana flavours at their MRPs, 200 ml each", async () => {
    const rows = await getDb().select().from(products).orderBy(asc(products.sortOrder));
    expect(rows.map((r) => [r.slug, r.mrpPaise, r.pricePaise, r.sizeMl])).toEqual([
      ["orange", 12900, 12900, 200],
      ["pineapple", 12900, 12900, 200],
      ["pomegranate", 16900, 16900, 200],
      ["coconut-water", 8900, 8900, 200],
      ["mango", 11900, 11900, 200],
      ["guava", 11900, 11900, 200],
      ["watermelon", 10900, 10900, 200],
    ]);
  });

  it("is idempotent and does not overwrite admin edits", async () => {
    const db = getDb();
    await db.update(products).set({ pricePaise: 8000 });
    await seed(db);
    const rows = await db.select().from(products);
    expect(rows).toHaveLength(7);
    expect(rows.every((r) => r.pricePaise === 8000)).toBe(true);
  });

  it("seeds Vadodara pincodes and delivery settings", async () => {
    const db = getDb();
    const pins = await db.select().from(serviceablePincodes);
    expect(pins.map((p) => p.pincode)).toContain("390001");
    expect(pins.map((p) => p.pincode)).toContain("390025");
    const s = Object.fromEntries((await db.select().from(settings)).map((r) => [r.key, r.value]));
    expect(s).toMatchObject({
      min_order_paise: "29900",
      delivery_fee_paise: "4000",
      free_delivery_threshold_paise: "49900",
      cod_enabled: "true",
    });
  });
});
