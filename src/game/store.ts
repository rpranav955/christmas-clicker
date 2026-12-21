import { create } from "zustand";
import {
  initial,
  graphicsPresets,
  items,
  income,
  catalog,
  purchase,
  clickValue,
  type Save,
  type Item,
} from "./config.ts";
const key = "christmas-clicker-v1";
function restore(): Save {
  try {
    const data = JSON.parse(localStorage.getItem(key) ?? "null");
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
  return initial;
}
export const useGame = create<Save>(() => restore());
export function collect() {
  const amount = clickValue(useGame.getState());
  useGame.setState((s) => ({ balance: s.balance + amount }));
  return amount;
}
export function buy(k: Item) {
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
  const { volume, sound, graphics, snow } = useGame.getState();
  useGame.setState({ ...initial, volume, sound, graphics, snow }, true);
  save();
}
let last = performance.now();
setInterval(() => {
  const now = performance.now();
  const seconds = (now - last) / 1000;
  last = now;
  const rate = income(useGame.getState());
  if (rate && !document.hidden)
    useGame.setState((s) => ({ balance: s.balance + rate * seconds }));
  save();
}, 250);
document.addEventListener("visibilitychange", () => {
  last = performance.now();
  save();
});
window.addEventListener("pagehide", save);
