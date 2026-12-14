import { sql } from "drizzle-orm";
import { getDb } from "@/db/client";
import { runMigrations } from "@/db/migrate";
import { seed } from "@/db/seed";

let migrated = false;

export async function resetTestDb(): Promise<void> {
  const db = getDb();
  if (!process.env.DATABASE_URL?.includes("_test")) {
    throw new Error("Refusing to reset a non-test database");
  }
  if (!migrated) {
    await runMigrations(db);
    migrated = true;
  }
  await db.execute(
    sql`TRUNCATE order_events, order_items, orders, products, product_images, serviceable_pincodes, settings RESTART IDENTITY CASCADE`,
  );
  await seed(db);
}
