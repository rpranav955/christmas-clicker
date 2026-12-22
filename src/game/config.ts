export const helpers = {
  snowman: { name: "Snowman", cost: 75, level: 2, rate: 1, icon: "⛄" },
  penguin: { name: "Penguin", cost: 450, level: 3, rate: 2, icon: "🐧" },
  reindeer: { name: "Reindeer", cost: 1800, level: 4, rate: 4, icon: "🦌" },
};
export type Helper = keyof typeof helpers;
export const helperKeys = Object.keys(helpers) as Helper[];
export const isHelper = (k: Item): k is Helper => Object.hasOwn(helpers, k);
const unique = { factor: 1, income: 0, max: 1 };
export const catalog = {
  power: { name: "Click Power", cost: 10, factor: 1.65, income: 0, max: 50 },
  growth: { name: "Grow Tree", cost: 25, factor: 2, income: 0, max: 9 },
  red: { name: "Red Baubles", cost: 15, factor: 1.55, income: 1, max: 10 },
  candy: { name: "Candy Canes", cost: 60, factor: 1.6, income: 4, max: 8 },
  lights: { name: "Fairy Lights", cost: 150, factor: 1.7, income: 12, max: 6 },
  star: { name: "Golden Star", cost: 500, factor: 1, income: 50, max: 1 },
  snowman: { ...unique, ...helpers.snowman },
  penguin: { ...unique, ...helpers.penguin },
  reindeer: { ...unique, ...helpers.reindeer },
};
export type Item = keyof typeof catalog;
export const items = Object.keys(catalog) as Item[];
export const graphicsPresets = {
  High: { resolution: 1.5, flakes: 1200, lanternLighting: true },
  Medium: { resolution: 1, flakes: 700, lanternLighting: true },
  Low: { resolution: 0.75, flakes: 300, lanternLighting: false },
};
export type Graphics = keyof typeof graphicsPresets;
export const initial = {
  balance: 0,
  xp: 0,
  snowman: 0,
  penguin: 0,
  reindeer: 0,
  power: 0,
  growth: 0,
  red: 0,
  candy: 0,
  lights: 0,
  star: 0,
  sound: true,
  volume: 20,
  graphics: "High" as Graphics,
  snow: true,
};
export type Save = typeof initial;
export const price = (s: Save, k: Item) =>
  Math.ceil(catalog[k].cost * catalog[k].factor ** s[k]);
export const decorationIncome = (s: Save) =>
  items.reduce((v, k) => v + catalog[k].income * s[k], 0);
export const levelXP = (level: number) => 50 * (level - 1) ** 3;
export function playerLevel(s: Save) {
  const n = Math.floor(Math.cbrt(s.xp / 50));
  return s.xp >= levelXP(n + 2) ? n + 2 : n + 1;
}
export const levelBonus = (s: Save) => Math.floor(playerLevel(s) / 5);
export const clickValue = (s: Save) => 1 + s.power + s.growth + levelBonus(s);
export const income = (s: Save) =>
  decorationIncome(s) +
  clickValue(s) * helperKeys.reduce((n, k) => n + s[k] * helpers[k].rate, 0);
export const earnings = (s: Save, amount: number) => ({
  balance: s.balance + amount,
  xp: s.xp + amount,
});
export function legacyXP(s: Save) {
  let total = s.balance;
  for (const k of items)
    for (let i = 0; i < s[k]; i++) total += price({ ...s, [k]: i }, k);
  return total;
}
export function purchase(s: Save, k: Item) {
  if (isHelper(k) && playerLevel(s) < helpers[k].level) return s;
  const cost = price(s, k);
  if (s[k] >= catalog[k].max || s.balance < cost) return s;
  return { ...s, [k]: s[k] + 1, balance: s.balance - cost };
}
