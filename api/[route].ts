import express from "express";
import { createApi } from "../server/api.ts";
import { postgres } from "../server/postgres.ts";

const app = express();
app.disable("x-powered-by");
const url = process.env.DATABASE_URL?.trim();
const clientId = process.env.GOOGLE_CLIENT_ID?.trim();
if (url && clientId) {
  app.use("/api", createApi({ db: postgres(url), clientId, secure: true }).app);
} else {
  app.use((_req, res) => {
    res
      .set("Cache-Control", "no-store")
      .status(503)
      .json({
        error: !url ? "Missing DATABASE_URL" : "Missing GOOGLE_CLIENT_ID",
      });
  });
}
export default app;
