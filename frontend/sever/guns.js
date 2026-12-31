// Guns without rounds: how sure a shot is, how many a new one has, what is left of a broken one. Pure rules, no picture.
import { ITEMS, RECIPES } from "./data.js";
import { bonus, give, rank, slotCount } from "./inventory.js";
import { grant } from "./stock.js";

export const isGun = (k) => ITEMS[k]?.slot === "gun";
export const num = (n, one, few, many) => n + " " + (n % 10 === 1 && n % 100 !== 11 ? one : n % 10 > 1 && n % 10 < 5 && (n % 100 < 12 || n % 100 > 14) ? few : many);
export const shots = (n) => num(n, "выстрел", "выстрела", "выстрелов");
// Nobody hits always, and nobody always misses.
export const LEAST = 35, MOST = 97;
export const within = (v) => Math.max(LEAST, Math.min(MOST, Math.round(v)));
// How sure a shot is, out of a hundred. part: how far away, as a part of the range. Near is surer. On the move a little
// less, crouched a little more. Without the last three it is the number in the windows: that of half the range.
export const slope = (k, part) => 8 - (8 + (ITEMS[k].fade ?? 14)) * Math.max(0, Math.min(1, (part - 0.2) / 0.8));
export const sureOf = (s, k, part = null, moves = false, crouched = false) => within(ITEMS[k].aim + bonus(s, "shoot") + (part === null ? 0 : slope(k, part)) + (moves ? -8 : 0) + (crouched ? 8 : 0));
// A trained shooter fires faster, and after a pause his first shot always hits.
// least: nobody aims quicker than that while he runs. The skill counts on top of it.
export const rateOf = (s, k, least = 0) => Math.max(least, ITEMS[k].rate) * (rank(s, "shoot") >= 5 ? 0.8 : 1);
export const PAUSE = 4;
export const calm = (s, pause) => rank(s, "shoot") >= 10 && pause >= PAUSE;
// A gun that he makes himself: a smith gets more shots out of it.
export const shotsOf = (s, k) => Math.round(ITEMS[k].wear * (1 + bonus(s, "smith")));
// Whoever carried a gun before has used it: so many shots are left, from the worst to the best. Nothing for other things.
export const worn = (k, worst = 0.15, best = 0.4) => (isGun(k) ? Math.max(1, Math.round(ITEMS[k].wear * (worst + Math.random() * (best - worst)))) : undefined);
// How much of a thing is left is never a number, only a line: whole, in between, nearly gone. Its length and its colour, see .left.
export const share = (o) => Math.max(0, Math.min(1, (o?.w ?? 1) / (ITEMS[o?.k]?.wear || 1)));
export const tone = (o) => (share(o) < 0.3 ? "few" : share(o) < 0.6 ? "some" : "");
export const lineOf = (o) => (ITEMS[o?.k]?.wear ? '<em class="' + tone(o) + '"><i style="width:' + Math.max(3, Math.ceil(share(o) * 100)) + '%"></i></em>' : "");
// Less than a fifth is left.
export const low = (o) => !!o && o.w < ITEMS[o.k].wear / 5;
export const broke = (k) => ITEMS[k].name + (ITEMS[k].she ? " сломалась" : " сломался");
export const wanted = (k) => broke(k) + (ITEMS[k].she ? ". Нужна новая" : ". Нужен новый");
// The next gun in a list: the one that is good for the most hits, a dozen is enough for a fight.
export function bestGun(s, list) {
  let at = -1, best = 0;
  list.forEach((o, i) => { const v = isGun(o?.k) ? Math.min(12, o.w) * sureOf(s, o.k) : 0; if (v > best) { best = v; at = i; } });
  return at;
}
// In his backpack.
export const spareGun = (s) => bestGun(s, s.bag.slice(0, slotCount(s)));
// A master smith takes one whole part out of a broken gun. Returns what he has got, or nothing. out: he is not at home, or on the
// road there: then it goes into his backpack. Without any room in it it stays where the gun broke, lay(part) puts it on the
// ground, and in the middle of a run nobody bends down for it.
export function salvage(s, k, out = !!s.zone, lay = null) {
  if (rank(s, "smith") < 10) return null;
  const cost = RECIPES[k]?.cost || {}, part = ["receiver", "spring", "bolts"].find((v) => cost[v]);
  if (!part) return null;
  if (!out) grant(s, part);
  else if (give(s, part)) { lay?.(part); return null; }
  return part;
}
