import { sqlite } from "./sqlite.ts";
import express from "express";
import { createApi } from "./api.ts";

const app = express();
const api = createApi({
  clientId: process.env.GOOGLE_CLIENT_ID,
  db: sqlite(process.env.GAME_DB),
  secure: true,
});
app.use("/api", api.app);
app.use(express.static("dist"));
app.listen(Number(process.env.PORT || 3000), () =>
  console.log("Christmas Clicker server ready"),
);
