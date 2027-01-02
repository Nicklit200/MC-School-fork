// The campfire in the yard, and any other one he comes upon: raw meat and any log, and the roast is ready at once. He roasts it himself, see crafts.js. At home the shelves are at hand, out there
// he has what he carries.
import { count, put, take } from "./inventory.js";
import { attempt, bring, grant, tell } from "./stock.js";

// Any wood will do. The one that grows at home comes first.
export const WOOD = ["log", "birchlog", "oaklog", "maplelog"];
// One log is enough for so many pieces. What it still has left is remembered with the fire it lies in.
export const LASTS = 3;
// The one at home never goes out: s.fire. The one in a camp only glows, and when he sits down at it or puts a log on it it burns for so many seconds: s.wild.fire, { heat, till }. What the
// log still has left goes out with the flames, and with the wood he leaves.
export const BURNS = 150, DYING = 25;
const camp = (s) => (s.zone && s.wild?.fire?.till > s.time ? s.wild.fire : null);
// How high it burns: 0 it only glows, 1 it burns. In its last seconds it gets lower.
export const blaze = (s) => (s.zone ? Math.min(1, ((camp(s)?.till ?? s.time) - s.time) / DYING) : 1);
export const heat = (s) => (s.zone ? camp(s)?.heat || 0 : s.fire.heat);
// So many pieces the log in it is still good for.
function burn(s, left) {
  if (!s.zone) s.fire.heat = left;
  else if (s.wild) s.wild.fire = { heat: left, till: s.time + BURNS };
}
// As long as he sits at it it does not go out.
export const tend = (s) => { if (s.zone) burn(s, heat(s)); };

export const fuel = (s) => WOOD.reduce((a, k) => a + count(s, k), 0);
export const logsFor = (s, n) => Math.max(0, Math.ceil((n - heat(s)) / LASTS));
// So many pieces he could roast now.
export const most = (s) => Math.min(99, count(s, "meat"), heat(s) + fuel(s) * LASTS);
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
  const left = heat(s) + logsFor(s, n) * LASTS - n;
  if (!attempt(s, () => { use(s, n); return !bring(s, "roast", n); })) return "full";
  burn(s, left);
  return n;
}
// Is there room for what comes off the fire? Tried out and taken back, so that he does not work for nothing.
export const fits = (s, n) => { let ok = false; attempt(s, () => { use(s, n); ok = !bring(s, "roast", 1); return false; }); return ok; };
// He has roasted them himself: meat and wood for n of them are used up, and got of them have come out of it. All of them are his at once, and what finds no
// place lies on top of the full shelves, or out there on the ground beside him: lay(n). Somebody may have been at the shelves meanwhile: then it is less. Returns how many there are.
export function serve(s, n, got, lay) {
  const can = Math.min(n, most(s)), left = heat(s) + logsFor(s, can) * LASTS - can;
  if (!(can >= 1)) return 0;
  got = Math.max(1, got - (n - can));
  use(s, can);
  burn(s, left);
  if (!s.zone) grant(s, "roast", got);
  else { const rest = bring(s, "roast", got); if (rest) lay?.(rest); }
  return got;
}
// What to do next, in plain words.
export function advice(s) {
  if (!count(s, "meat")) return s.zone ? "Сырое мясо дают олени и волки." : "Сырое мясо даёт дичь из Соснового бора: олени и волки.";
  return most(s) ? "Одного бревна хватает на три куска. Подойдёт любое." : "Не хватает дров: подойдёт любое бревно, ветки " + (s.zone ? "лежат вокруг." : "лежат во дворе.");
}
// What he thinks when he stands before one out there.
export const thought = (s) => (most(s) ? "Костёр ещё тёплый. Можно пожарить мясо." : count(s, "meat") ? "Костёр ещё тёплый. Найти бы бревно." : "Костёр ещё тёплый. Мяса бы сюда.");
// Older games: what lay in the fire goes to the storehouse, and a log that had begun to burn goes on.
export function rekindle(s) {
  const v = s.fire && typeof s.fire === "object" ? s.fire : {}, list = (o) => (Array.isArray(o) ? o : []), whole = (x) => Math.min(99, Math.max(0, Math.floor(+x) || 0));
  let heat = Math.min(LASTS - 1, whole(v.heat));
  const [meat, wood] = list(v.in), burnt = Math.min(LASTS - 1, whole(v.burnt)), logs = WOOD.includes(wood?.k) ? whole(wood.n) : 0, lit = !!burnt && logs > 0;
  if (lit) heat = LASTS - burnt;
  for (const [o, n] of [[meat, whole(meat?.n)], [wood, logs - lit], ...list(v.out).map((o) => [o, whole(o?.n)])]) if ([...WOOD, "meat", "roast"].includes(o?.k)) { let rest = n; while (rest && (rest = put(s.chest, s.chest.length, o.k, rest)) > 0) s.chest.push(null); }
  if (v.in || v.out) tell(s);
  s.fire = { t: "fire", heat };
  // The one out there burns no longer than one he has just lit.
  const out = s.wild?.fire;
  if (out) { const till = Math.min(+out.till || 0, s.time + BURNS); if (till > s.time) s.wild.fire = { heat: Math.min(LASTS - 1, whole(out.heat)), till }; else delete s.wild.fire; }
  return s;
}
