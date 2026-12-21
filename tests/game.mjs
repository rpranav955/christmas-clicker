import test from "node:test";
import assert from "node:assert/strict";
import {
  initial,
  purchase,
  items,
  price,
  income,
  catalog,
  clickValue,
} from "../src/game/config.ts";
test("currency, level caps and upgrade effects", () => {
  for (const k of items) {
    assert.equal(purchase(initial, k), initial);
    let s = { ...initial, balance: 1e15 };
    for (let i = 0; i < catalog[k].max; i++) {
      const next = purchase(s, k);
      assert.equal(next.balance, s.balance - price(s, k));
      assert.equal(next[k], i + 1);
      assert.equal(income(next) - income(s), catalog[k].income);
      assert.equal(clickValue(next) - clickValue(s), catalog[k].income ? 0 : 1);
      s = next;
    }
    assert.equal(purchase(s, k), s);
  }
});

test("clicks, visible income, autosave and reload", async (t) => {
  const storage = new Map();
  let tick,
    now = 0;
  const globals = {
    localStorage: {
      getItem: (k) => storage.get(k),
      setItem: (k, v) => storage.set(k, v),
    },
    document: { hidden: false, addEventListener() {} },
    window: { addEventListener() {} },
    performance: { now: () => now },
    setInterval: (callback) => {
      tick = callback;
    },
  };
  for (const [key, value] of Object.entries(globals)) {
    const old = Object.getOwnPropertyDescriptor(globalThis, key);
    Object.defineProperty(globalThis, key, { value, configurable: true });
    t.after(() =>
      old
        ? Object.defineProperty(globalThis, key, old)
        : delete globalThis[key],
    );
  }
  const game = await import("../src/game/store.ts");
  for (let i = 0; i < 15; i++) assert.equal(game.collect(), 1);
  assert.equal(game.useGame.getState().volume, 20);
  assert.equal(game.useGame.getState().graphics, "High");
  game.useGame.setState({ graphics: "Low", snow: false, volume: 48 });
  game.buy("red");
  assert.equal(game.useGame.getState().balance, 0);
  now = 1250;
  tick();
  assert.equal(game.useGame.getState().balance, 1.25);
  document.hidden = true;
  now += 60000;
  tick();
  const restored = await import("../src/game/store.ts?reload");
  assert.equal(restored.useGame.getState().balance, 1.25);
  assert.equal(restored.useGame.getState().red, 1);
  assert.equal(restored.useGame.getState().volume, 48);
  assert.equal(restored.useGame.getState().graphics, "Low");
  assert.equal(restored.useGame.getState().snow, false);
  restored.useGame.setState({
    growth: 9,
    power: 7,
    candy: 3,
    lights: 2,
    star: 1,
  });
  restored.resetProgress();
  const fresh = { ...initial, volume: 48, graphics: "Low", snow: false };
  assert.deepEqual(restored.useGame.getState(), fresh);
  assert.deepEqual(JSON.parse(storage.get("christmas-clicker-v1")), fresh);
  assert.equal(restored.collect(), 1);
});
