import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";

export type Db = PgDatabase<PgQueryResultHKT>;

async function open(): Promise<Db> {
  const url = process.env.DATABASE_URL;
  if (url) {
    const { Pool } = await import("pg");
    const { drizzle } = await import("drizzle-orm/node-postgres");
    return drizzle(new Pool({ connectionString: url, max: 5 }));
  }

  const dir = process.env.PGLITE_DIR ?? (process.env.NODE_ENV === "production" ? "" : ".data/rotorlog");
  if (!dir || process.env.VERCEL) {
    throw new Error(
      "DATABASE_URL is not set. Rotorlog needs a Postgres connection string in production. " +
        "To run a production build on your own computer, set PGLITE_DIR instead (see .env.example).",
    );
  }
  const { mkdir } = await import("node:fs/promises");
  if (!dir.startsWith("memory://")) await mkdir(dir, { recursive: true });
  const { PGlite } = await import("@electric-sql/pglite");
  const { drizzle } = await import("drizzle-orm/pglite");
  const { migrate } = await import("drizzle-orm/pglite/migrator");
  const db = drizzle(new PGlite(dir));
  await migrate(db, { migrationsFolder: "drizzle" });
  return db;
}

// On globalThis so hot reloads and separate route bundles share one connection.
const shared = globalThis as { rotorlogDb?: Promise<Db> };

export function getDb() {
  shared.rotorlogDb ??= open().catch((error) => {
    shared.rotorlogDb = undefined;
    throw error;
  });
  return shared.rotorlogDb;
}
