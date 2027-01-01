// The knives he wears at his belt. They are for one thing only: whoever has got hold of him in the fog is cut off with one, see seize() in roads.js. An
// ordinary one breaks with the first blow, that of the army holds twice. What is left of it is its wear, as with a weapon, and only the fog takes it.
import { ITEMS } from "./data.js";

// How often this one still saves him. As long as he has it, once at least, whatever a damaged game says about it.
export function cuts(o) {
  if (!o) return 0;
  const all = ITEMS[o.k].wear || 1, w = Math.round(o.w ?? all);
  return Math.max(1, Math.min(all, Number.isFinite(w) ? w : all));
}
// He has cut himself free with it. Returns how often it will do that again: 0 when it is broken, and then it is gone.
export function cutFree(s) {
  const o = s.gear.knife, n = cuts(o) - 1;
  if (n > 0) o.w = n; else s.gear.knife = null;
  return Math.max(0, n);
}
