// The campfire in the yard: raw meat and any log, and the roast is ready at once. He roasts it himself, see crafts.js.
import { count, put, take } from "./inventory.js";
import { attempt, bring, grant, tell } from "./stock.js";

// Any wood will do. The one that grows at home comes first.
export const WOOD = ["log", "birchlog", "oaklog", "maplelog"];
// One log is enough for so many pieces. What it still has left is remembered in s.fire.heat.
export const LASTS = 3;
export const fuel = (s) => WOOD.reduce((a, k) => a + count(s, k), 0);
export const logsFor = (s, n) => Math.max(0, Math.ceil((n - s.fire.heat) / LASTS));
// So many pieces he could roast now.
export const most = (s) => Math.min(99, count(s, "meat"), s.fire.heat + fuel(s) * LASTS);
// The meat for n pieces is gone from the shelves, and as much wood as that takes.
function use(s, n) {
  take(s, "meat", n);
  let need = logsFor(s, n);
  for (const k of WOOD) { const add = Math.min(need, count(s, k)); if (add && take(s, k, add)) need -= add; }
}
// Returns how many there are now, or "full" if there is no place for them.
export function roast(s, times = 1) {
  const n = Math.min(times, most(s));
  if (!(n >= 1)) return 0;
  const logs = logsFor(s, n);
  if (!attempt(s, () => { use(s, n); return !bring(s, "roast", n); })) return "full";
  s.fire.heat += logs * LASTS - n;
  return n;
}
// Is there room for what comes off the fire? Tried out and taken back, so that he does not work for nothing.
export const fits = (s, n) => { let ok = false; attempt(s, () => { use(s, n); ok = !bring(s, "roast", 1); return false; }); return ok; };
// He has roasted them himself: meat and wood for n of them are used up, and got of them have come out of it. All of them are his at once, and what finds no
// place lies on top of the full shelves. Somebody may have been at the shelves meanwhile: then it is less. Returns how many there are.
export function serve(s, n, got) {
  const can = Math.min(n, most(s)), logs = logsFor(s, can);
  if (!(can >= 1)) return 0;
  got = Math.max(1, got - (n - can));
  use(s, can);
  s.fire.heat += logs * LASTS - can;
  grant(s, "roast", got);
  return got;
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
