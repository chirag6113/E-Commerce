import { config } from "dotenv";
import { sql } from "drizzle-orm";

export default async function globalSetup() {
  config({ path: ".env.e2e", override: true, quiet: true });
  const { getDb, closeDb } = await import("../../src/db/client");
  const { runMigrations } = await import("../../src/db/migrate");
  const { seed } = await import("../../src/db/seed");
  if (!process.env.DATABASE_URL?.includes("_e2e")) throw new Error("Refusing to reset a non-e2e database");
  const db = getDb();
  await runMigrations(db);
  await db.execute(sql`TRUNCATE order_events, order_items, orders, products, product_images, serviceable_pincodes, settings RESTART IDENTITY CASCADE`);
  await seed(db);
  await closeDb();
}
