import { config } from "dotenv";
config({ path: process.env.ENV_FILE ?? ".env", quiet: true });

const { getDb, closeDb } = await import("../src/db/client.ts");
const { runMigrations } = await import("../src/db/migrate.ts");
await runMigrations(getDb());
await closeDb();
console.log("Migrations applied.");
