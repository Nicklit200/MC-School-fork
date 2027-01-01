// The campfire in the yard: raw meat and any log, and the roast is ready at once.
import { count, put, take } from "./inventory.js";
import { attempt, pluck, tell } from "./stock.js";

// Any wood will do. The one that grows at home comes first.
export const WOOD = ["log", "birchlog", "oaklog", "maplelog"];
// One log is enough for so many pieces. What it still has left is remembered in s.fire.heat.
export const LASTS = 3;
export const fuel = (s) => WOOD.reduce((a, k) => a + count(s, k), 0);
export const logsFor = (s, n) => Math.max(0, Math.ceil((n - s.fire.heat) / LASTS));
// So many pieces he could roast now.
export const most = (s) => Math.min(99, count(s, "meat"), s.fire.heat + fuel(s) * LASTS);
// Returns how many there are now, or "full" if there is no place for them.
export function roast(s, times = 1) {
  const n = Math.min(times, most(s));
  if (!(n >= 1)) return 0;
  const logs = logsFor(s, n);
  if (!attempt(s, () => {
    take(s, "meat", n);
    let need = logs;
    for (const k of WOOD) { const add = Math.min(need, count(s, k)); if (add && take(s, k, add)) need -= add; }
    // He stands there with an empty stomach: it goes into his hands, and onto the shelves only when those are full.
    return !pluck(s, "roast", n);
  })) return "full";
  s.fire.heat += logs * LASTS - n;
  return n;
}
// What to do next, in plain words.
export function advice(s) {
  if (!count(s, "meat")) return "Сырое мясо даёт дичь из Соснового бора: олени и волки.";
  return most(s) ? "Одного бревна хватает на три куска. Подойдёт любое." : "Не хватает дров: подойдёт любое бревно, ветки лежат во дворе.";
}
// Older games: what lay in the fire goes to the storehouse, and a log that had begun to burn goes on.
export function rekindle(s) {
  const v = s.fire && typeof s.fire === "object" ? s.fire : {}, list = (o) => (Array.isArray(o) ? o : []), whole = (x) => Math.min(99, Math.max(0, Math.floor(+x) || 0));
  let heat = Math.min(LASTS - 1, whole(v.heat));
  const [meat, wood] = list(v.in), burnt = Math.min(LASTS - 1, whole(v.burnt)), logs = WOOD.includes(wood?.k) ? whole(wood.n) : 0, lit = !!burnt && logs > 0;
  if (lit) heat = LASTS - burnt;
  for (const [o, n] of [[meat, whole(meat?.n)], [wood, logs - lit], ...list(v.out).map((o) => [o, whole(o?.n)])]) if ([...WOOD, "meat", "roast"].includes(o?.k)) { let rest = n; while (rest && (rest = put(s.chest, s.chest.length, o.k, rest)) > 0) s.chest.push(null); }
  if (v.in || v.out) tell(s);
  s.fire = { t: "fire", heat };
  return s;
}
