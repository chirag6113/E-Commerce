import { drizzle, type NodePgDatabase } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import * as schema from "./schema";

export type Db = NodePgDatabase<typeof schema>;

const globalForDb = globalThis as unknown as { __rasayanaPool?: Pool; __rasayanaDb?: Db };

/** Lazily-created singleton (survives Next.js dev hot reloads). */
export function getDb(): Db {
  if (!globalForDb.__rasayanaDb) {
    const url = process.env.DATABASE_URL;
    if (!url) throw new Error("DATABASE_URL is not set");
    globalForDb.__rasayanaPool = new Pool({ connectionString: url, max: 10 });
    globalForDb.__rasayanaDb = drizzle(globalForDb.__rasayanaPool, { schema });
  }
  return globalForDb.__rasayanaDb;
}

export async function closeDb(): Promise<void> {
  await globalForDb.__rasayanaPool?.end();
  globalForDb.__rasayanaPool = undefined;
  globalForDb.__rasayanaDb = undefined;
}
