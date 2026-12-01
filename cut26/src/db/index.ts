import { neon } from "@neondatabase/serverless";
import { drizzle as drizzleNeon, type NeonHttpDatabase } from "drizzle-orm/neon-http";
import { drizzle as drizzlePg } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema";

export type Db = NeonHttpDatabase<typeof schema>;

let client: Db | null = null;

export function hasDb(): boolean {
  return Boolean(process.env.DATABASE_URL);
}

/** Neon in production (HTTP driver). Plain TCP for a local Postgres. */
export function isLocalUrl(url: string): boolean {
  return /@(localhost|127\.0\.0\.1)(:|\/)/.test(url);
}

export function db(): Db {
  if (!client) {
    const url = process.env.DATABASE_URL;
    if (!url) throw new Error("DATABASE_URL is not set");
    client = isLocalUrl(url)
      ? (drizzlePg(postgres(url, { max: 1, onnotice: () => {} }), { schema }) as unknown as Db)
      : drizzleNeon(neon(url), { schema });
  }
  return client;
}

export { schema };
