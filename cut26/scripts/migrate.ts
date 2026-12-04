// Applies migrations in ./drizzle, then seeds. Runs before `next build`, so a
// Vercel deploy with DATABASE_URL set brings the database up to date by itself.
//   npm run db:migrate

import { config } from "dotenv";
config({ path: [".env.local", ".env"], quiet: true });

import { migrateAndSeed } from "../src/db/migrate";

async function main() {
  const url = process.env.DATABASE_URL;
  if (!url) {
    console.log("[migrate] DATABASE_URL not set, skipping migrations.");
    return;
  }
  await migrateAndSeed(url);
  console.log("[migrate] Done.");
}

main().catch((err) => {
  console.error("[migrate] Failed:", err);
  process.exit(1);
});
