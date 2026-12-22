import express, { type ErrorRequestHandler } from "express";
import { DatabaseSync } from "node:sqlite";
import { randomBytes, randomUUID, createHash } from "node:crypto";
import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
import { OAuth2Client } from "google-auth-library";
import sharp from "sharp";

const google = new OAuth2Client();
async function identity(credential: string, clientId: string) {
  const ticket = await google.verifyIdToken({
    idToken: credential,
    audience: clientId,
  });
  const subject = ticket.getPayload()?.sub;
  if (!subject) throw new Error("Missing Google subject");
  return subject;
}
const digest = (value: string) =>
  createHash("sha256").update(value).digest("hex");
const lifetime = 30 * 24 * 60 * 60 * 1000;
const fields = "id,name,avatar,taps";
export function createApi({
  clientId = "",
  file = ".data/game.sqlite",
  secure = false,
  verify = identity,
} = {}) {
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
  const app = express();
  app.disable("x-powered-by");
  const cookie = secure ? "__Host-cc" : "cc-session";
  const options = {
    httpOnly: true,
    secure,
    sameSite: "lax" as const,
    path: "/",
  };
  const profile = db.prepare("SELECT " + fields + " FROM players WHERE id=?");
  const session = db.prepare(
    "SELECT player FROM sessions WHERE token=? AND expires>?",
  );
  const remove = db.prepare("DELETE FROM sessions WHERE token=? OR expires<=?");
  app.use((req, res, next) => {
    res.set("Cache-Control", "no-store");
    if (
      req.method !== "GET" &&
      (req.get("X-Christmas-Clicker") !== "1" ||
        req.get("Sec-Fetch-Site") === "cross-site")
    ) {
      res.sendStatus(403);
      return;
    }
    const token = req.headers.cookie
      ?.split(/;\s*/)
      .find((v) => v.startsWith(cookie + "="))
      ?.slice(cookie.length + 1);
    res.locals.hash = digest(token ?? "");
    res.locals.id = session.get(res.locals.hash, Date.now())?.player;
    next();
  });
  app.use(express.json({ limit: "320kb" }));
  app.get("/session", (_, res) =>
    res.json({
      clientId,
      player: res.locals.id ? profile.get(res.locals.id) : null,
    }),
  );
  app.post("/login", async (req, res) => {
    if (!clientId) {
      res.sendStatus(503);
      return;
    }
    const credential = req.body?.credential;
    if (
      typeof credential !== "string" ||
      !credential ||
      credential.length > 8192
    ) {
      res.sendStatus(400);
      return;
    }
    let subject;
    try {
      subject = await verify(credential, clientId);
    } catch {
      res.sendStatus(401);
      return;
    }
    const id = randomUUID();
    db.prepare(
      "INSERT INTO players(id,subject,name) VALUES(?,?,?) ON CONFLICT(subject) DO NOTHING",
    ).run(id, subject, "Snowflake " + id.slice(0, 5));
    const player = db
      .prepare("SELECT " + fields + " FROM players WHERE subject=?")
      .get(subject)!;
    const token = randomBytes(32).toString("hex");
    remove.run(res.locals.hash, Date.now());
    db.prepare("INSERT INTO sessions VALUES(?,?,?)").run(
      digest(token),
      player.id,
      Date.now() + lifetime,
    );
    res.cookie(cookie, token, { ...options, maxAge: lifetime }).json(player);
  });
  app.get("/leaderboard", (_, res) => {
    const rows = db
      .prepare(
        "SELECT " +
          fields +
          " FROM players WHERE taps>0 ORDER BY taps DESC,id LIMIT 50",
      )
      .all();
    const me = res.locals.id ? profile.get(res.locals.id) : null;
    const rank = me?.taps
      ? db
          .prepare(
            "SELECT COUNT(*)+1 AS rank FROM players WHERE taps>? OR (taps=? AND id<?)",
          )
          .get(me.taps, me.taps, me.id)?.rank
      : null;
    res.json({ rows, me, rank });
  });
  app.use((req, res, next) => {
    if (!res.locals.id || res.locals.id !== req.body?.id) {
      res.sendStatus(401);
      return;
    }
    next();
  });
  app.post("/logout", (_, res) => {
    remove.run(res.locals.hash, Date.now());
    res.clearCookie(cookie, options).json(null);
  });
  app.post("/profile", async (req, res) => {
    const name = typeof req.body.name === "string" ? req.body.name.trim() : "";
    let avatar = req.body.avatar;
    if (
      !name ||
      name.length > 24 ||
      /[\p{Cc}\p{Cf}]/u.test(name) ||
      typeof avatar !== "string"
    ) {
      res.sendStatus(400);
      return;
    }
    if (!["🎄", "⛄", "🦌", "🎅", "🎁", "🐧"].includes(avatar)) {
      if (!avatar.startsWith("data:image/jpeg;base64,")) {
        res.sendStatus(400);
        return;
      }
      try {
        const input = Buffer.from(avatar.slice(23), "base64");
        if (input[0] !== 255 || input[1] !== 216) throw new Error();
        const jpeg = await sharp(input, { limitInputPixels: 512 * 512 })
          .resize(96, 96)
          .jpeg({ quality: 82 })
          .toBuffer();
        avatar = "data:image/jpeg;base64," + jpeg.toString("base64");
      } catch {
        res.sendStatus(400);
        return;
      }
    }
    db.prepare("UPDATE players SET name=?, avatar=? WHERE id=?").run(
      name,
      avatar,
      res.locals.id,
    );
    res.json(profile.get(res.locals.id));
  });
  // Cap reported taps per player across sessions. Never accept an absolute score.
  app.post("/taps", (req, res) => {
    const { count } = req.body;
    if (!Number.isInteger(count) || count < 1 || count > 30) {
      res.sendStatus(400);
      return;
    }
    const now = Date.now();
    const row = db
      .prepare("SELECT allowance,updated FROM players WHERE id=?")
      .get(res.locals.id)!;
    const available = Math.min(
      30,
      Number(row.allowance) + Math.max(0, now - Number(row.updated)) * 0.015,
    );
    const accepted = Math.min(count, Math.floor(available));
    db.prepare(
      "UPDATE players SET taps=taps+?,allowance=?,updated=? WHERE id=?",
    ).run(accepted, available - accepted, now, res.locals.id);
    res.json({ accepted });
  });
  app.use(((error, req, res, next) => {
    res.sendStatus(
      error.status === 413 ? 413 : error.status === 400 ? 400 : 500,
    );
  }) as ErrorRequestHandler);
  return { app, close: () => db.close() };
}
