import pg from "pg";
import type { Database } from "./database.ts";

// Keep account data outside Supabase's public Data API schema. The transaction
// lock serializes setup if multiple Vercel instances start at the same time.
const setup = `
DO $init$
BEGIN
  IF to_regclass('clicker.sessions') IS NULL THEN
    PERFORM pg_advisory_xact_lock(18884019);
    CREATE SCHEMA IF NOT EXISTS clicker;
    REVOKE ALL ON SCHEMA clicker FROM PUBLIC;
    CREATE TABLE IF NOT EXISTS clicker.players (
      id text PRIMARY KEY, subject text UNIQUE NOT NULL, name text NOT NULL,
      avatar text NOT NULL DEFAULT '🎄', taps bigint NOT NULL DEFAULT 0,
      allowance double precision NOT NULL DEFAULT 30, updated bigint NOT NULL DEFAULT 0
    );
    CREATE INDEX IF NOT EXISTS standings ON clicker.players(taps DESC,id);
    CREATE TABLE IF NOT EXISTS clicker.sessions (
      token text PRIMARY KEY, player text NOT NULL REFERENCES clicker.players(id),
      expires bigint NOT NULL
    );
    CREATE INDEX IF NOT EXISTS expiration ON clicker.sessions(expires);
  END IF;
END
$init$;`;

export function postgres(connectionString: string): Database {
  if (!URL.canParse(connectionString)) throw new Error("Invalid DATABASE_URL");
  const url = new URL(connectionString);
  if (!["postgres:", "postgresql:"].includes(url.protocol))
    throw new Error("Invalid database URL");
  const local = ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
  // Keep TLS verification enabled even when a copied URI contains sslmode.
  url.search = "";
  const ca = process.env.DATABASE_CA_CERT?.replace(/\\n/g, "\n");
  const pool = new pg.Pool({
    connectionString: url.href,
    ssl: local ? false : { rejectUnauthorized: true, ca },
    max: 3,
    connectionTimeoutMillis: 8000,
    idleTimeoutMillis: 10000,
    allowExitOnIdle: true,
  });
  pool.on("error", () => console.error("Idle database connection closed"));
  let ready: Promise<unknown> | undefined;
  return {
    schema: "clicker",
    async query(sql, ...args) {
      ready ??= pool.query(setup).catch((error) => {
        ready = undefined;
        throw error;
      });
      await ready;
      // Unnamed queries work with Supabase's transaction pooler.
      const { rows } = await pool.query(sql, args);
      for (const row of rows) {
        if (row.taps !== undefined) row.taps = Number(row.taps);
        if (row.rank !== undefined) row.rank = Number(row.rank);
      }
      return rows;
    },
    close: () => pool.end(),
  };
}
