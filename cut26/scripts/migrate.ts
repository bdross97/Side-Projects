// Applies migrations in ./drizzle, then seeds. Runs before `next build`, so a
// Vercel deploy with DATABASE_URL set brings the database up to date by itself.
//   npm run db:migrate

import { config } from "dotenv";
config({ path: [".env.local", ".env"], quiet: true });

import { neon } from "@neondatabase/serverless";
import { drizzle as drizzleNeon } from "drizzle-orm/neon-http";
import { migrate as migrateNeon } from "drizzle-orm/neon-http/migrator";
import { drizzle as drizzlePg } from "drizzle-orm/postgres-js";
import { migrate as migratePg } from "drizzle-orm/postgres-js/migrator";
import postgres from "postgres";
import { db, isLocalUrl, schema, type Db } from "../src/db";
import { seed } from "../src/db/seed";

async function main() {
  const url = process.env.DATABASE_URL;
  if (!url) {
    console.log("[migrate] DATABASE_URL not set, skipping migrations.");
    return;
  }
  const folder = { migrationsFolder: "./drizzle" };
  if (isLocalUrl(url)) {
    const sqlc = postgres(url, { max: 1, onnotice: () => {} });
    await migratePg(drizzlePg(sqlc, { schema }), folder);
    console.log("[migrate] " + (await seed(drizzlePg(sqlc, { schema }) as unknown as Db)));
    await sqlc.end();
  } else {
    await migrateNeon(drizzleNeon(neon(url), { schema }), folder);
    console.log("[migrate] " + (await seed(db())));
  }
  console.log("[migrate] Done.");
}

main().catch((err) => {
  console.error("[migrate] Failed:", err);
  process.exit(1);
});
