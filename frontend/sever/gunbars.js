// What a gun is worth in six bars, and what becomes of them with another thing on it. Nothing is invented here: every bar comes from the numbers by
// which the game shoots, specOf() in gunmods.js and sureOf() in guns.js, and is as long as its part of the best that any gun can have. Without a
// picture. Who draws them: gunshop.js.
import { ITEMS } from "./data.js";
import { FITS, MODS, PLACES, bestOf, modsOf, sane, specOf } from "./gunmods.js";
import { LEAST, MOST, rateOf, sureOf } from "./guns.js";
import { SEEN } from "./gunbeam.js";

const { max, min, sqrt } = Math;
export const BARS = [["dmg", "Урон"], ["aim", "Точность"], ["range", "Дальность"], ["rate", "Темп"], ["quiet", "Тишина"], ["life", "Запас"]];
// Where guns have to be loaded there is one more: how many shots are in them before that.
export const barsOf = () => (Object.keys(FITS).some((k) => ITEMS[k].mag) ? [...BARS, ["mag", "Магазин"]] : BARS);
// Somebody hears a shot from so many steps away, and a quiet one only who stands beside the one it hits: fire() in game.js. A laser is seen
// from so many times as far.
const LOUD = 14, QUIET = 2;
// So long a fight is: what it takes until the first shot and what loading takes count in it. LOAD: seconds for another magazine.
const FIGHT = 4, LOAD = 0.75;
// The same gun with other things on it, as one word for specOf().
const withMods = (k, mods) => ({ k, mods: sane(k, mods) });
// Shots in a second, over a whole fight.
export function tempo(s, o) {
  const it = specOf(o), one = rateOf(s, o), many = it.mag || it.burst || 1, row = many > 1 ? one + (it.fill || LOAD) / many : one;
  return max(0, FIGHT - (it.lift || 0) - (it.spin || 0)) / row / FIGHT;
}
// How sure he hits, out of a hundred: near, farther off and at the end of its range, standing and on the move.
export function sure(s, o) {
  let all = 0;
  for (const part of [0.25, 0.6, 1]) for (const moves of [false, true]) all += sureOf(s, o, part, moves);
  return all / 6;
}
const raw = (s, o) => { const it = specOf(o); return { dmg: it.dmg, aim: sure(s, o), range: it.range, rate: tempo(s, o), quiet: (it.quiet ? QUIET : LOUD) * (it.beam ? SEEN : 1), life: it.wear, mag: it.mag || Infinity }; };
// The best there is, with whatever one can put on it.
let best = null;
function most() {
  if (best) return best;
  best = { dmg: 0, range: 0, rate: 0, life: 0, mag: 0 };
  for (const k of Object.keys(FITS)) {
    let all = [[]];
    for (const at of Object.keys(PLACES)) all = all.flatMap((l) => [l, ...FITS[k].filter((id) => MODS[id].at === at).map((id) => [...l, id])]);
    for (const mods of all) { const q = raw({ skills: {}, gear: {} }, withMods(k, mods)); for (const n of Object.keys(best)) if (q[n] < Infinity) best[n] = max(best[n], q[n]); }
  }
  return best;
}
// Each of them from 0 to 1. What lies far apart, as the minigun and the crossbow do, stands closer together: one shall see the small steps too.
export function worth(s, o) {
  const q = raw(s, o), m = most(), part = (v) => max(0.03, min(1, v));
  return { dmg: part(q.dmg / m.dmg), aim: part((q.aim - LEAST) / (MOST - LEAST)), range: part(q.range / m.range), rate: part(sqrt(q.rate / m.rate)), quiet: part(1 - q.quiet / (LOUD * SEEN)), life: part(sqrt((q.life * bestOf(o)) / m.life)), mag: part(sqrt(q.mag / (m.mag || 1))) };
}
// What it would be with this on it, or without what is in that place. id: a part, or nothing. at: the place.
export function other(o, at, id) {
  const rest = modsOf(o).filter((v) => MODS[v].at !== at);
  return { ...o, mods: sane(o.k, id ? [...rest, id] : rest) };
}
// For every bar: how much stays, how much is won (more) or lost (less) on top of that, and how much of its end no mending brings back (gone).
export function compare(s, o, next) {
  const a = worth(s, o), b = next ? worth(s, next) : a, { fix, ...fresh } = next || o, whole = fix ? worth(s, fresh).life : b.life;
  return Object.fromEntries(barsOf().map(([k]) => { const d = b[k] - a[k], on = Math.abs(d) > 0.004; return [k, { now: a[k], stay: min(a[k], b[k]), more: on && d > 0 ? d : 0, less: on && d < 0 ? -d : 0, gone: k === "life" ? max(0, whole - max(a[k], b[k])) : 0 }]; }));
}
// What a part is good for and what it costs, out of its one line: "Стреляет тихо" and "но бьёт слабее".
export function told(id) {
  const line = ITEMS[id].note.replace(/\.$/, ""), i = line.search(/,?\s(?=но\s)/);
  return i < 0 ? [line, ""] : [line.slice(0, i), line.slice(i).replace(/^,?\s/, "")];
}
