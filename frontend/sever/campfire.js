// The campfire in the yard. Raw meat and wood go in, roast meat waits at the side: nothing ever burns.
import { ITEMS } from "./data.js";
import { count, put, slotCount, take } from "./inventory.js";

// Any wood will do. The one that grows at home comes first.
export const WOOD = ["log", "birchlog", "oaklog", "maplelog"];
// One log is enough for three pieces, a piece takes twelve seconds, ten of them hang on the spit.
export const LASTS = 3, PIECE = 12, SPIT = 10;
const LOGS = Math.ceil(SPIT / LASTS), n = (o) => o?.n || 0;
// Where a thing belongs: 0 on the spit, 1 under it, -1 not into a fire.
export const cellOf = (k) => (k === "meat" ? 0 : WOOD.includes(k) ? 1 : -1);
// So many pieces the wood is still good for. "burnt" counts what the first log has roasted already, also when it is
// taken out in between.
export const burns = (b) => Math.max(0, n(b.in[1]) * LASTS - b.burnt);
export const ready = (b) => b.out.reduce((a, o) => a + n(o), 0);
const full = (b) => ready(b) >= b.out.length * ITEMS.roast.max;
export const roasting = (b) => n(b.in[0]) > 0 && burns(b) > 0 && !full(b);
// How far the present piece is, from 0 to 1, and how many seconds it still needs.
export const done = (b) => (roasting(b) ? 1 - (b.left ?? PIECE) / PIECE : 0);
export const seconds = (b) => Math.ceil(b.left ?? PIECE);
// In two words: what goes on over the flames.
export const status = (b) => (roasting(b) ? seconds(b) + " с" : full(b) ? "Нет места" : b.in[0] ? "Нужны дрова" : ready(b) ? "Готово" : b.in[1] ? "Нужно мясо" : "Пусто");
// Lets the fire work. Returns how many pieces were finished in this moment.
export function tend(b, dt) {
  if (!roasting(b)) { delete b.left; return 0; }
  b.left = (b.left ?? PIECE) - dt;
  if (b.left > 0) return 0;
  delete b.left;
  if (!--b.in[0].n) b.in[0] = null;
  if (++b.burnt >= LASTS) { b.burnt = 0; if (!--b.in[1].n) b.in[1] = null; }
  // The first cell is the one everybody looks at.
  b.out.sort((x, y) => !x - !y);
  put(b.out, b.out.length, "roast", 1);
  return 1;
}
// Puts one stack in, as much of it as there is room for.
export function lay(s, b, list, i) {
  const o = list[i], at = o ? cellOf(o.k) : -1;
  if (at < 0) return false;
  const old = b.in[at], other = !!old && old.k !== o.k, add = Math.min(o.n, (at ? LOGS : SPIT) - (other ? 0 : n(old)));
  if (add < 1) return false;
  if (other) {
    // Another kind of wood changes places with the one that lies there, if that finds room.
    const bag = list.map((v) => v && { ...v });
    if (!(bag[i].n -= add)) bag[i] = null;
    if (put(bag, slotCount(s), old.k, old.n)) return false;
    list.splice(0, list.length, ...bag);
    b.in[at] = { k: o.k, n: add };
    return true;
  }
  b.in[at] = { k: o.k, n: n(old) + add };
  if (!(o.n -= add)) list[i] = null;
  return true;
}
// Logs that are missing for the meat on the spit, and the wood he would take for it.
const lack = (b) => Math.max(0, Math.ceil((n(b.in[0]) + b.burnt) / LASTS) - n(b.in[1]));
const kind = (s, b) => (b.in[1] ? b.in[1].k : WOOD.find((k) => count(s, k)));
export const fuel = (s) => WOOD.reduce((a, k) => a + count(s, k), 0);
const more = (s, b) => Math.min(SPIT - n(b.in[0]), count(s, "meat"));
// The button puts in what he has: the meat first, then as much wood as it needs. Returns how many things went in.
export function feed(s, b) {
  const meat = more(s, b);
  if (meat > 0 && take(s, "meat", meat)) b.in[0] = { k: "meat", n: n(b.in[0]) + meat };
  const k = kind(s, b), logs = k ? Math.min(lack(b), count(s, k)) : 0;
  if (logs > 0 && take(s, k, logs)) b.in[1] = { k, n: n(b.in[1]) + logs };
  return meat + logs;
}
export const hungry = (s, b) => more(s, b) > 0 || (lack(b) > 0 && !!kind(s, b) && count(s, kind(s, b)) > 0);
// Why a thing does not go in.
export const refusal = (k) => (cellOf(k) < 0 ? "В костёр кладут сырое мясо и брёвна" : cellOf(k) ? "Дров уже хватает" : "На вертеле больше нет места");
// What to do next, in plain words.
export function advice(s, b) {
  if (roasting(b)) return lack(b) ? "Жарится, но дров хватит не на всё мясо. Подложите ещё бревно." : "Жарится само. Можно уйти по делам: готовое подождёт и не сгорит.";
  if (full(b)) return "Готового накопилось много. Сначала заберите его.";
  if (b.in[0]) return fuel(s) ? "Теперь дрова. Подойдёт любое бревно, одного хватает на три куска." : "Не хватает дров. Подойдёт любое бревно, ветки лежат прямо на земле.";
  if (ready(b)) return "Готово! Заберите мясо и съешьте, когда проголодаетесь.";
  return count(s, "meat") ? "Положите сырое мясо и бревно. Одного бревна хватает на три куска." : "Сырое мясо даёт дичь из Соснового бора: олени и волки. Топят любым бревном.";
}
// A save may hold anything: only what belongs into the fire stays in it.
export function rekindle(v) {
  const list = (o, len) => Array.from({ length: len }, (_, i) => (Array.isArray(o) ? o[i] : null)), clean = (o, ok, most) => (o && ok(o.k) && o.n >= 1 ? { k: o.k, n: Math.min(most, Math.floor(o.n)) } : null);
  const b = { t: "fire", in: list(v?.in, 2).map((o, i) => clean(o, (k) => cellOf(k) === i, i ? LOGS : SPIT)), out: list(v?.out, 3).map((o) => clean(o, (k) => k === "roast", ITEMS.roast.max)), burnt: Math.min(LASTS - 1, Math.max(0, Math.floor(+v?.burnt) || 0)) };
  if (v?.left > 0 && v.left < PIECE) b.left = +v.left;
  return b;
}
