// Guns without rounds: how sure a shot is, how many a new one has, what is left of a broken one. Pure rules, no picture. What he has put on
// a gun counts everywhere here, see gunmods.js: wherever a gun is asked for it may be the gun itself, or only what it is.
import { ITEMS, RECIPES } from "./data.js";
import { DONE, EARLY, JAM, bare, fullOf, lasts, specOf, spent } from "./gunmods.js";
import { built, give, rank, slotCount } from "./inventory.js";
import { steady } from "./sets.js";
import { eye, solid } from "./skills.js";
import { grant } from "./stock.js";

export const isGun = (k) => ITEMS[k]?.slot === "gun";
export const num = (n, one, few, many) => n + " " + (n % 10 === 1 && n % 100 !== 11 ? one : n % 10 > 1 && n % 10 < 5 && (n % 100 < 12 || n % 100 > 14) ? few : many);
export const shots = (n) => num(n, "выстрел", "выстрела", "выстрелов");
// Nobody hits always, and nobody always misses.
export const LEAST = 35, MOST = 97;
export const within = (v) => Math.max(LEAST, Math.min(MOST, Math.round(v)));
// How sure a shot is, out of a hundred. part: how far away, as a part of the range. Near is surer. On the move a little
// less, crouched a little more. Without the last three it is the number in the windows: that of half the range.
export const slope = (gun, part) => 8 - (8 + (specOf(gun).fade ?? 14)) * Math.max(0, Math.min(1, (part - 0.2) / 0.8));
// So many go astray because he walks: none of them with a second grip.
const SHAKE = 8;
export const sureOf = (s, gun, part = null, moves = false, crouched = false) => within(specOf(gun).aim + eye(s) + steady(s) + (part === null ? 0 : slope(gun, part)) + (moves && !specOf(gun).steady ? -SHAKE : 0) + (crouched ? 8 : 0));
// On the road he runs all the time, and the numbers there are made for that: with a second grip he hits so much more. part: how far away, as a part
// of what the gun reaches without anything on it. A longer barrel sees them nearer than they are, a silencer farther.
export const roadSure = (s, gun, part) => { const it = specOf(gun); return within(sureOf(s, gun, (part * ITEMS[bare(typeof gun === "string" ? gun : gun.k)].range) / it.range) + (it.steady ? SHAKE : 0)); };
// A trained shooter fires faster, and after a pause his first shot always hits.
// least: nobody aims quicker than that while he runs. The skill counts on top of it.
export const rateOf = (s, gun, least = 0) => Math.max(least, specOf(gun).rate) * (rank(s, "shoot") >= 5 ? 0.8 : 1);
export const PAUSE = 4;
export const calm = (s, pause) => rank(s, "shoot") >= 10 && pause >= PAUSE;
// A gun that he makes himself: a trained hand gets more shots out of it.
export const shotsOf = (s, k) => Math.round(ITEMS[k].wear * solid(s));
// Whoever carried a gun before has used it: so many shots are left, from the worst to the best. What he wore has seen better days as
// well. Nothing for other things.
export const worn = (k, worst = isGun(k) ? 0.15 : 0.4, best = isGun(k) ? 0.4 : 0.75) => (isGun(k) || ITEMS[k].def ? Math.max(1, Math.round(ITEMS[k].wear * (worst + Math.random() * (best - worst)))) : undefined);
// Less than a fifth is left.
export const low = (o) => !!o && o.w < fullOf(o) / 5;
// The last shot is gone. A real gun has jammed and can be mended, what he has nailed together is in pieces.
export const broke = (k, o = null) => (spent(o) ? ITEMS[k].name + (ITEMS[k].she ? " отслужила" : " отслужил") : lasts(k) ? (ITEMS[k].she ? ITEMS[k].name.replace(/а$/, "у") : ITEMS[k].name) + " заклинило" : ITEMS[k].name + (ITEMS[k].she ? " сломалась" : " сломался"));
// o: that very gun. One that has served is not mended any more.
export const jamOf = (s, o = null) => (spent(o) ? (ITEMS[o.k].she ? DONE.replace("служил", "служила").replace("новый", "новую") : DONE) : built(s, "gunbench") ? JAM : EARLY);
export const wanted = (s, k, o = null) => (lasts(k) ? jamOf(s, o) : broke(k) + (ITEMS[k].she ? ". Нужна новая" : ". Нужен новый"));
// The next gun in a list: the one that is good for the most hits, a dozen is enough for a fight. One that has jammed is none.
export function bestGun(s, list) {
  let at = -1, best = 0;
  list.forEach((o, i) => { const v = isGun(o?.k) ? Math.min(12, o.w) * sureOf(s, o) : 0; if (v > best) { best = v; at = i; } });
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
