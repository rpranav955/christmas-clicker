import { DatabaseSync } from "node:sqlite";
import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
import type { Database, Row } from "./database.ts";

export function sqlite(file = ".data/game.sqlite"): Database {
  mkdirSync(dirname(file), { recursive: true });
  const db = new DatabaseSync(file);
  db.exec(`
 PRAGMA journal_mode=WAL;
 CREATE TABLE IF NOT EXISTS players(
 id TEXT PRIMARY KEY, subject TEXT UNIQUE NOT NULL, name TEXT NOT NULL,
 avatar TEXT NOT NULL DEFAULT '🎄', taps INTEGER NOT NULL DEFAULT 0,
 allowance REAL NOT NULL DEFAULT 30, updated INTEGER NOT NULL DEFAULT 0);
 CREATE INDEX IF NOT EXISTS standings ON players(taps DESC,id);
 CREATE TABLE IF NOT EXISTS sessions(token TEXT PRIMARY KEY, player TEXT REFERENCES players(id), expires INTEGER);
 `);
  return {
    schema: "main",
    async query(sql, ...args) {
      return db.prepare(sql.replace(/\$\d+/g, "?")).all(...args) as Row[];
    },
    close: () => db.close(),
  };
}
