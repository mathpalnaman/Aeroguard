import { defineConfig } from "drizzle-kit";

// `generate` works without a database; `migrate` does not.
if (process.argv.includes("migrate") && !process.env.DATABASE_URL) {
  throw new Error("DATABASE_URL is not set. Point it at your Postgres database, then run the migration again.");
}

export default defineConfig({
  dialect: "postgresql",
  schema: "./src/db/schema.ts",
  out: "./drizzle",
  dbCredentials: { url: process.env.DATABASE_URL ?? "" },
});
