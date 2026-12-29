// How the companion works towards a wish: do we have it, can it be made, where to get the parts.
import { ITEMS, RECIPES, BUILDS, FROM } from "./data.js";
import { sumOf } from "./inventory.js";

const COOK = { roast: { cost: { meat: 1 }, at: "fire" } };
export const recipe = (k) => RECIPES[k] || COOK[k] || null;
// Stations where he can finish a thing himself. The rest are machines that the hero runs.
export const HANDS = [undefined, "bench", "fire"];
export const AT = { bench: "на верстаке", gunbench: "на оружейном верстаке", furnace: "в печи", saw: "на столярном столе", fire: "на костре" };
export const known = (k) => !!(k && (Object.hasOwn(ITEMS, k) || Object.hasOwn(BUILDS, k) || ["food", "warm"].includes(k)));
export const SHORT = { log: "ветки", stone: "камни", fiber: "сухая трава", berry: "ягоды" };
export const title = (k) => (ITEMS[k] || BUILDS[k]).name.toLowerCase();
export const listed = (cost) => Object.entries(cost).map(([k, n]) => (SHORT[k] || title(k)) + " " + n).join(", ");
export const tally = (...bags) => { const t = {}; for (const bag of bags) for (const o of bag) if (o) t[o.k] = (t[o.k] || 0) + o.n; return t; };

// What is still missing, taken down to things that lie around or have to be found.
export function lacking(cost, stock) {
  const left = { ...stock }, lack = {};
  const need = (k, n, deep) => {
    const own = Math.min(left[k] || 0, n);
    left[k] = (left[k] || 0) - own;
    n -= own;
    if (!n) return;
    const r = recipe(k);
    if (!r || r.at || deep > 5) { lack[k] = (lack[k] || 0) + n; return; }
    const times = Math.ceil(n / (r.n || 1));
    for (const [c, m] of Object.entries(r.cost)) need(c, m * times, deep + 1);
    left[k] += times * (r.n || 1) - n;
  };
  for (const [k, n] of Object.entries(cost)) need(k, n, 0);
  return lack;
}
export function spendFrom(bag, k, n) {
  for (let i = bag.length - 1; i >= 0 && n; i--) {
    if (bag[i]?.k !== k) continue;
    const cut = Math.min(n, bag[i].n);
    bag[i].n -= cut;
    n -= cut;
    if (!bag[i].n) bag[i] = null;
  }
}
// Uses the parts up, making the smaller things on the way. Only call it when nothing is lacking.
export function consume(cost, bag) {
  for (const [k, n] of Object.entries(cost)) {
    const own = Math.min(sumOf(bag, k), n);
    spendFrom(bag, k, own);
    if (own === n) continue;
    const r = recipe(k), times = Math.ceil((n - own) / (r.n || 1));
    consume(Object.fromEntries(Object.entries(r.cost).map(([c, m]) => [c, m * times])), bag);
  }
}
export const whereFrom = (lack) => [...new Set(Object.keys(lack).map((k) => { const r = recipe(k); return title(k) + ": " + (r?.at ? "делают " + AT[r.at] : FROM[k] || "попадается в ящиках"); }))].join("; ");
// For the server: everything that can be made, with the codes it may answer with.
export const book = () => [...Object.keys(RECIPES), "roast"].map((k) => { const r = recipe(k); return k + " " + title(k) + " = " + listed(r.cost) + (r.at ? " (" + AT[r.at] + ")" : ""); })
  .concat(Object.entries(BUILDS).map(([k, v]) => k + " " + v.name.toLowerCase() + " = " + listed(v.cost) + " (ставит игрок)"));
