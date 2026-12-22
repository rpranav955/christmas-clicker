import type { Database } from "./database.ts";
import express, { type ErrorRequestHandler } from "express";
import { randomBytes, randomUUID, createHash } from "node:crypto";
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
  db,
  secure = false,
  verify = identity,
}: {
  clientId?: string;
  db: Database;
  secure?: boolean;
  verify?: typeof identity;
}) {
  const players = db.schema + ".players";
  const sessions = db.schema + ".sessions";
  const { query } = db;
  const app = express();
  app.disable("x-powered-by");
  const cookie = secure ? "__Host-cc" : "cc-session";
  const options = {
    httpOnly: true,
    secure,
    sameSite: "lax" as const,
    path: "/",
  };
  const profile = async (id: string) =>
    (await query(`SELECT ${fields} FROM ${players} WHERE id=$1`, id))[0];
  const remove = (hash: string) =>
    query(
      `DELETE FROM ${sessions} WHERE token=$1 OR expires<=$2`,
      hash,
      Date.now(),
    );
  app.use(async (req, res, next) => {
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
    res.locals.id = (
      await query(
        `SELECT player FROM ${sessions} WHERE token=$1 AND expires>$2`,
        res.locals.hash,
        Date.now(),
      )
    )[0]?.player;
    next();
  });
  app.use(express.json({ limit: "320kb" }));
  app.get("/session", async (_, res) =>
    res.json({
      clientId,
      player: res.locals.id ? await profile(res.locals.id) : null,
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
    await query(
      `INSERT INTO ${players}(id,subject,name) VALUES($1,$2,$3) ON CONFLICT(subject) DO NOTHING`,
      id,
      subject,
      "Snowflake " + id.slice(0, 5),
    );
    const [player] = await query(
      `SELECT ${fields} FROM ${players} WHERE subject=$1`,
      subject,
    );
    const token = randomBytes(32).toString("hex");
    await remove(res.locals.hash);
    await query(
      `INSERT INTO ${sessions} VALUES($1,$2,$3)`,
      digest(token),
      player.id,
      Date.now() + lifetime,
    );
    res.cookie(cookie, token, { ...options, maxAge: lifetime }).json(player);
  });
  app.get("/leaderboard", async (_, res) => {
    const rows = await query(
      `SELECT ${fields} FROM ${players} WHERE taps>0 ORDER BY taps DESC,id LIMIT 50`,
    );
    const me = res.locals.id ? await profile(res.locals.id) : null;
    const rank = me?.taps
      ? (
          await query(
            `SELECT COUNT(*)+1 AS rank FROM ${players} WHERE taps>$1 OR (taps=$2 AND id<$3)`,
            me.taps,
            me.taps,
            me.id,
          )
        )[0].rank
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
  app.post("/logout", async (_, res) => {
    await remove(res.locals.hash);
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
    await query(
      `UPDATE ${players} SET name=$1, avatar=$2 WHERE id=$3`,
      name,
      avatar,
      res.locals.id,
    );
    res.json(await profile(res.locals.id));
  });
  // Cap reported taps per player across sessions. Never accept an absolute score.
  app.post("/taps", async (req, res) => {
    const { count } = req.body;
    if (!Number.isInteger(count) || count < 1 || count > 30) {
      res.sendStatus(400);
      return;
    }
    // Retry when another request spent part of this player's allowance.
    for (let attempt = 0; attempt < 5; attempt++) {
      const [row] = await query(
        `SELECT taps,allowance,updated FROM ${players} WHERE id=$1`,
        res.locals.id,
      );
      const now = Math.max(Date.now(), Number(row.updated));
      const available = Math.min(
        30,
        Number(row.allowance) + (now - Number(row.updated)) * 0.015,
      );
      const accepted = Math.min(count, Math.floor(available));
      if (
        !accepted ||
        (
          await query(
            `UPDATE ${players} SET taps=taps+$1,allowance=$2,updated=$3 WHERE id=$4 AND taps=$5 RETURNING id`,
            accepted,
            available - accepted,
            now,
            res.locals.id,
            row.taps,
          )
        ).length
      ) {
        res.json({ accepted });
        return;
      }
    }
    res.sendStatus(429);
  });
  app.use(((error, req, res, next) => {
    if (!error.status)
      console.error("Account database request failed", error.code);
    res.sendStatus(
      error.status === 413 ? 413 : error.status === 400 ? 400 : 500,
    );
  }) as ErrorRequestHandler);
  return { app, close: () => db.close() };
}
