import { config } from "dotenv";
config({ path: process.env.ENV_FILE ?? ".env", quiet: true });

const { getDb, closeDb } = await import("../src/db/client.ts");
const { seed } = await import("../src/db/seed.ts");
await seed(getDb());
await closeDb();
console.log("Seed complete.");
