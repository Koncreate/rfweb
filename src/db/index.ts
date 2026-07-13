import { drizzle } from "drizzle-orm/d1";
import { schema } from "./schema";

export type Database = ReturnType<typeof drizzle>;

export function getDb(env: { DB: D1Database }): Database {
  return drizzle(env.DB, { schema, logger: true });
}