import { postgres } from "../server/postgres.ts";
import { sqlite } from "../server/sqlite.ts";
import test from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import sharp from "sharp";
import { createApi } from "../server/api.ts";

test("Verified identities, profile privacy, rankings, rate limits and logout", async (t) => {
  const api = createApi({
    db: process.env.CC_TEST_DATABASE_URL
      ? postgres(process.env.CC_TEST_DATABASE_URL)
      : sqlite(":memory:"),
    clientId: "test",
    verify: async (token, audience) => {
      assert.equal(audience, "test");
      if (!["alice", "bob"].includes(token)) throw Error();
      return "private-" + token;
    },
  });
  const server = api.app.listen(0, "127.0.0.1");
  await once(server, "listening");
  t.after(async () => {
    server.close();
    await api.close();
  });
  const url = "http://127.0.0.1:" + server.address().port;
  function client() {
    let cookie = "";
    return async (path, data, status = 200) => {
      const response = await fetch(url + "/" + path, {
        method: data ? "POST" : "GET",
        headers: {
          cookie,
          "Content-Type": "application/json",
          "X-Christmas-Clicker": "1",
        },
        body: JSON.stringify(data),
      });
      assert.equal(response.status, status, path);
      if (response.headers.has("set-cookie")) {
        const value = response.headers.get("set-cookie");
        assert.match(value, /HttpOnly/);
        cookie = value.split(";")[0];
      }
      if (response.ok) return response.json();
    };
  }
  const a = client(),
    b = client();
  await a("login", { credential: "bad" }, 401);
  await a("profile", { id: "fake" }, 401);
  const alice = await a("login", { credential: "alice" });
  const bob = await b("login", { credential: "bob" });
  assert.notEqual(alice.id, bob.id);
  await b("profile", { id: alice.id, name: "No", avatar: "🎄" }, 401);
  await a("profile", { id: alice.id, name: "  ", avatar: "🎄" }, 400);
  await a(
    "profile",
    { id: alice.id, name: "Snow", avatar: "https://example.org" },
    400,
  );
  const jpeg = await sharp({
    create: { width: 32, height: 32, channels: 3, background: "red" },
  })
    .jpeg()
    .toBuffer();
  const result = await a("profile", {
    id: alice.id,
    name: "Snow",
    avatar: "data:image/jpeg;base64," + jpeg.toString("base64"),
  });
  assert.ok(result.avatar.startsWith("data:image/jpeg;base64,"));
  assert.equal(result.name, "Snow");
  await b("taps", { id: bob.id, count: 1000 }, 400);
  await a("taps", { id: alice.id, count: 30 });
  assert.ok((await a("taps", { id: alice.id, count: 30 })).accepted < 30);
  await b("taps", { id: bob.id, count: 3 });
  const board = await b("leaderboard");
  assert.equal(board.rank, 2);
  assert.equal(board.rows[0].name, "Snow");
  assert.equal(JSON.stringify(board).includes("private-"), false);
  assert.deepEqual(Object.keys(board.rows[0]).sort(), [
    "avatar",
    "id",
    "name",
    "taps",
  ]);
  await a("logout", { id: alice.id });
  assert.equal((await a("session")).player, null);
  await a("taps", { id: alice.id, count: 1 }, 401);
  assert.equal((await a("login", { credential: "alice" })).name, "Snow");
});
