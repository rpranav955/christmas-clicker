import test from "node:test";
import assert from "node:assert/strict";
import {
  initial,
  isHelper,
  helpers,
  levelXP,
  playerLevel,
  legacyXP,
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
    let s = { ...initial, balance: 1e15, xp: levelXP(4) };
    for (let i = 0; i < catalog[k].max; i++) {
      const next = purchase(s, k);
      assert.equal(next.balance, s.balance - price(s, k));
      assert.equal(next[k], i + 1);
      assert.equal(
        income(next) - income(s),
        isHelper(k) ? helpers[k].rate : catalog[k].income,
      );
      assert.equal(
        clickValue(next) - clickValue(s),
        k === "growth" || k === "power" ? 1 : 0,
      );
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
  let taps = 0;
  restored.selectPlayer("alice", () => taps++);
  assert.equal(restored.useGame.getState().balance, 1);
  restored.collect();
  restored.selectPlayer();
  assert.equal(restored.useGame.getState().balance, 1);
  restored.collect();
  restored.collect();
  assert.equal(taps, 1);
  restored.selectPlayer("alice");
  assert.equal(restored.useGame.getState().balance, 2);
  restored.selectPlayer();
  assert.equal(restored.useGame.getState().balance, 3);
  document.hidden = false;
  restored.selectPlayer("elf", () => taps++);
  restored.useGame.setState({ balance: 3000, xp: 3000, power: 1 });
  for (const k of Object.keys(helpers)) restored.buy(k);
  now += 500;
  tick();
  assert.equal(restored.useGame.getState().xp, 3006);
  now += 500;
  tick();
  assert.equal(restored.useGame.getState().xp, 3014);
  assert.equal(taps, 1);
  document.hidden = true;
  now += 30000;
  tick();
  restored.selectPlayer();
  restored.selectPlayer("elf");
  assert.equal(restored.useGame.getState().xp, 3014);
  assert.equal(income(restored.useGame.getState()), 14);
  restored.resetProgress();
  assert.equal(income(restored.useGame.getState()), 0);
  assert.equal(restored.useGame.getState().xp, 0);
});

test("level thresholds, helper unlocks, scaling and old saves", () => {
  for (let n = 2; n <= 100; n++) {
    assert.equal(playerLevel({ ...initial, xp: levelXP(n) - 1 }), n - 1);
    assert.equal(playerLevel({ ...initial, xp: levelXP(n) }), n);
  }
  const rich = { ...initial, balance: 5000 };
  assert.equal(purchase(rich, "snowman"), rich);
  const s = purchase({ ...rich, xp: 50 }, "snowman");
  assert.equal(s.xp, 50);
  assert.equal(income(s), 1);
  assert.equal(income({ ...s, power: 2, growth: 1, xp: levelXP(5) }), 5);
  assert.equal(legacyXP({ ...initial, balance: 5, power: 2, red: 1 }), 47);
});
