// Applies migrations in ./drizzle, then seeds. Shared by scripts/migrate.ts
// (runs before `next build`) and admin scripts.

import { neon } from "@neondatabase/serverless";
import { drizzle as drizzleNeon } from "drizzle-orm/neon-http";
import { migrate as migrateNeon } from "drizzle-orm/neon-http/migrator";
import { drizzle as drizzlePg } from "drizzle-orm/postgres-js";
import { migrate as migratePg } from "drizzle-orm/postgres-js/migrator";
import postgres from "postgres";
import { db, isLocalUrl, schema, type Db } from "./index";
import { seed } from "./seed";

export async function migrateAndSeed(url: string, log: (m: string) => void = console.log) {
  const folder = { migrationsFolder: "./drizzle" };
  if (isLocalUrl(url)) {
    const sqlc = postgres(url, { max: 1, onnotice: () => {} });
    await migratePg(drizzlePg(sqlc, { schema }), folder);
    log("[migrate] " + (await seed(drizzlePg(sqlc, { schema }) as unknown as Db)));
    await sqlc.end();
  } else {
    await migrateNeon(drizzleNeon(neon(url), { schema }), folder);
    log("[migrate] " + (await seed(db())));
  }
}
