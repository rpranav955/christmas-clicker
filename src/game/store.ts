import { create } from "zustand";
import {
  initial,
  graphicsPresets,
  items,
  decorationIncome,
  earnings,
  helperKeys,
  helpers,
  legacyXP,
  catalog,
  purchase,
  clickValue,
  type Save,
  type Item,
} from "./config.ts";
const guestKey = "christmas-clicker-v1";
let key = guestKey;
let recordTap: (() => void) | undefined;
export function selectPlayer(id?: string, onTap?: () => void) {
  recordTap = onTap;
  const next = id ? guestKey + ":" + id : guestKey;
  if (next === key) return;
  save();
  const guest = key === guestKey ? useGame.getState() : initial;
  key = next;
  restartClocks();
  useGame.setState(restore(id ? guest : initial), true);
  dirty = true;
  save();
}
function restore(fallback = initial): Save {
  try {
    const raw = JSON.parse(localStorage.getItem(key) ?? "null");
    const data = raw && { ...initial, ...raw };
    if (
      data &&
      Number.isFinite(data.balance) &&
      data.balance >= 0 &&
      items.every(
        (k) =>
          Number.isInteger(data[k]) &&
          data[k] >= 0 &&
          data[k] <= catalog[k].max,
      )
    )
      return {
        ...initial,
        ...data,
        xp: Number.isFinite(raw.xp) && raw.xp >= 0 ? raw.xp : legacyXP(data),
        snow: typeof data.snow === "boolean" ? data.snow : initial.snow,
        graphics: Object.hasOwn(graphicsPresets, data.graphics)
          ? data.graphics
          : initial.graphics,
        volume:
          Number.isInteger(data.volume) &&
          data.volume >= 0 &&
          data.volume <= 100
            ? data.volume
            : initial.volume,
      };
  } catch {}
  return fallback;
}
export const useGame = create<Save>(() => restore());
export function collect() {
  const amount = clickValue(useGame.getState());
  useGame.setState((s) => earnings(s, amount));
  recordTap?.();
  return amount;
}
export function buy(k: Item) {
  advance();
  useGame.setState((s) => purchase(s, k));
}
let dirty = false;
useGame.subscribe(() => {
  dirty = true;
});
function save() {
  if (!dirty) return;
  try {
    localStorage.setItem(key, JSON.stringify(useGame.getState()));
    dirty = false;
  } catch {}
}
export function resetProgress() {
  restartClocks();
  const { volume, sound, graphics, snow } = useGame.getState();
  useGame.setState({ ...initial, volume, sound, graphics, snow }, true);
  save();
}
// Each companion has its own active-play clock. The scene only reads the phase.
const timers = { snowman: 0, penguin: 0, reindeer: 0 };
let last = performance.now();
function restartClocks() {
  last = performance.now();
  for (const k of helperKeys) timers[k] = 0;
}
export function tapPhase(k: keyof typeof timers) {
  return (
    (timers[k] +
      ((document.hidden ? 0 : performance.now() - last) * helpers[k].rate) /
        1000) %
    1
  );
}
function advance() {
  const now = performance.now();
  const seconds = (now - last) / 1000;
  last = now;
  if (!document.hidden) {
    const s = useGame.getState();
    let taps = 0;
    for (const k of helperKeys) {
      if (!s[k]) continue;
      const elapsed = timers[k] + helpers[k].rate * seconds;
      taps += Math.floor(elapsed);
      timers[k] = elapsed % 1;
    }
    const amount = decorationIncome(s) * seconds + taps * clickValue(s);
    if (amount) useGame.setState(earnings(s, amount));
  }
}
setInterval(() => {
  advance();
  save();
}, 250);
document.addEventListener("visibilitychange", () => {
  last = performance.now();
  save();
});
window.addEventListener("pagehide", save);
