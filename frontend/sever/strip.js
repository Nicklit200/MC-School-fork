// With a wrench he takes apart whatever stands out there on its wheels: what can be undone on a car, what comes out of it, and what stays
// undone. His own needs more small parts than he ever finds in boxes, see nodes.js: about ten of these, and it drives. What one of them has
// to give is thrown once, when he first lays his hand on it, and is written down with the place: nobody gets anything by beginning again.
// Rules without a screen, so that tests can cover them. How it looks and how he does it: stripview.js and stripcar.js.
import { findTool, wearOut } from "./inventory.js";
import { hash, random } from "./loot.js";
import { luckOf } from "./haul.js";

const { floor, max, min } = Math;
// The kinds of cars that come apart. «Гром» is his own, and a tractor is no car.
export const KINDS = ["sedan", "hatch", "pickup", "van"];
export const can = (s, c) => !!s.zone && KINDS.includes(c.kind) && !!c.id;
// What he undoes, always in this order. Of two or four of a kind the first one is on the side of the driver, and before the rear ones.
// nuts: so many hold it. after: what has to be off before. kind: what it is, for its name, its looks and what comes out of it.
const spot = (kind, nuts, after = "") => ({ kind, nuts, after });
export const SPOTS = {
  w0: spot("wheel", 4), w1: spot("wheel", 4), w2: spot("wheel", 4), w3: spot("wheel", 4),
  // It is only opened, and gives nothing by itself.
  lid: spot("lid", 0), hood: spot("hood", 2, "lid"), engine: spot("engine", 4, "lid"), battery: spot("battery", 2, "lid"), radiator: spot("radiator", 2, "lid"),
  l0: spot("lamp", 2), l1: spot("lamp", 2), d0: spot("door", 3), d1: spot("door", 3), s0: spot("seat", 3, "d0"), s1: spot("seat", 3, "d1"), tank: spot("tank", 2), pipe: spot("pipe", 2),
};
export const NAMES = { wheel: "Колесо", lid: "Капот", hood: "Капот", engine: "Двигатель", battery: "Аккумулятор", radiator: "Радиатор", lamp: "Фара", door: "Дверь", seat: "Сиденье", tank: "Бак", pipe: "Глушитель" };
export const nameOf = (id) => NAMES[SPOTS[id].kind];
export const SAYS = { take: "Разобрать машину", none: "Нужен гаечный ключ", push: "держать: толкать", seized: "Приржавело", hit: "Ударьте ключом по ржавчине", turn: "Крутите пальцем по кругу", pull: "Тяните на себя", open: "Тяните капот вверх", full: "Рюкзак полон, детали лежат рядом", broke: "Ключ сломался", done: "Машина разобрана", first: "Выберите, что снять" };
// What is no longer on it, in the book: so many nuts are off, and this is the sign for all of it.
export const OFF = 9;

// ---------- what it is like, and what it has to give ----------
// [thing, how likely, most of it]. ROUGH: what has nothing to do with his car comes on top and is not counted.
const GIVES = {
  wheel: [["rubber", 3.3, 1], ["bearing", 1.7, 1], ["bolts", 4.4, 2]],
  engine: [["valve", 5.4, 2], ["gasket", 4, 2], ["piston", 2.5, 1], ["plug", 2.4, 1], ["cog", 2.5, 1], ["jet", 1.3, 1], ["float", 0.25, 1]],
  battery: [["wire", 5, 2], ["fuse", 1.2, 1]],
  radiator: [["hose", 4, 1], ["gasket", 2.6, 1], ["filter", 1.5, 1], ["belt", 0.8, 1]],
  lamp: [["bulb", 2.6, 1], ["wire", 3.2, 1], ["fuse", 1.7, 1]],
  door: [["bolts", 3.4, 1], ["cog", 1.6, 1], ["lever", 0.6, 1]],
  seat: [["bolts", 1, 1]], hood: [["bolts", 1, 1]],
  tank: [["hose", 1, 1], ["gasket", 1.4, 1]], pipe: [["gasket", 1.6, 1], ["bolts", 1, 1]],
};
const ROUGH = { door: [["plastic", 4], ["steel", 1.3]], seat: [["cloth", 3], ["spring", 1.1]], hood: [["ingot", 1], ["steel", 1.2]], tank: [["ingot", 2], ["fuel", 1.6]], pipe: [["ingot", 3], ["steel", 1]], battery: [["battery", 1]], radiator: [["copperbar", 1]], engine: [["motor", 1]] };
// Of these there is not always one in it. All the others have something for him every time.
const NOW = { battery: 0.09, engine: 0.07, radiator: 0.35 };
// How many parts for his own car there are in one of them, all together, and in one that has burnt out.
export const MUCH = [10, 14], BURNT = [7, 10];
// Fire leaves no rubber, no cloth, no glass and no wire.
const ASHES = ["rubber", "cloth", "plastic", "wire", "bulb", "fuse", "hose", "belt", "filter", "fuel", "battery", "motor", "gasket"];
// What may have rusted fast for good. Nobody is kept from a seat by a door, or from the engine by the bonnet.
const FAST = ["w0", "w1", "w2", "w3", "hood", "l0", "l1", "radiator", "battery", "pipe", "tank", "s0", "s1"];
const any = (list, r) => { let v = r() * list.reduce((a, q) => a + q[1], 0); return list.find((q) => (v -= q[1]) < 0) || list.at(-1); };
const mix = (list, r) => { const a = [...list]; for (let i = a.length - 1; i > 0; i--) { const j = floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const between = ([a, b], r) => a + floor(r() * (b - a + 1));

// The wheels it still stands on are told by the one who has placed it there.
const bare = (o, id) => o.bare === true && SPOTS[id].kind === "wheel";
export const spotsOf = (c) => Object.keys(SPOTS).filter((id) => !bare(c.o || {}, id));
const plans = new Map();
// All of it in one throw: { state: { spot: 0 clean, 1 rusty, 2 fast for good }, gives: { spot: [[thing, how many]] } }.
export function planOf(c, seed) {
  const key = [seed, c.kind, +!!c.o?.burnt, c.o?.bare === true].join();
  if (plans.has(key)) return plans.get(key);
  const burnt = !!c.o?.burnt, all = spotsOf(c), r = random(seed ^ 0x51ab), state = Object.fromEntries(all.map((id) => [id, 0])), gives = Object.fromEntries(all.map((id) => [id, []]));
  const fast = mix(all.filter((id) => FAST.includes(id)), r).slice(0, burnt ? 4 + floor(r() * 2) : 1 + floor(r() * 2.6));
  for (const id of fast) state[id] = 2;
  for (const id of mix(all.filter((v) => !state[v] && v !== "lid"), r).slice(0, burnt ? 7 : 3 + floor(r() * 3))) state[id] = 1;
  const good = all.filter((id) => state[id] < 2 && id !== "lid"), want = between(burnt ? BURNT : MUCH, r), left = (v) => !burnt || !ASHES.includes(v[0]);
  let n = 0;
  const has = (id, k) => gives[id].find((v) => v[0] === k)?.[1] || 0;
  const add = (id, k, m = 1) => { const v = gives[id].find((q) => q[0] === k); v ? (v[1] += m) : gives[id].push([k, m]); };
  // One thing more out of this spot for his car, if it has room for it.
  const more = (id) => { const list = GIVES[SPOTS[id].kind].filter((v) => left(v) && has(id, v[0]) < min(v[2], v[0] === "bolts" ? SPOTS[id].nuts : 9)); if (!list.length) return false; add(id, any(list, r)[0]); n++; return true; };
  const rough = (id) => { const list = (ROUGH[SPOTS[id].kind] || []).filter(left); if (list.length) add(id, any(list, r)[0]); };
  // The wheels, the lamps and everything under the bonnet always have something for it, the engine most of all.
  for (const id of good) { const { kind } = SPOTS[id]; if (kind === "engine") for (let i = 0; i < (burnt ? 2 : 3); i++) more(id); else if (burnt ? kind === "wheel" && r() < 0.6 : ["wheel", "lamp", "battery", "radiator"].includes(kind)) more(id); }
  for (const id of good) { const { kind } = SPOTS[id]; if (kind in NOW ? r() < NOW[kind] : ROUGH[kind]) rough(id); if (!gives[id].length && !more(id)) add(id, "bolts"); }
  // Then as much as there is in this one, wherever it fits.
  const where = good.flatMap((id) => Array({ engine: 7, wheel: 2, door: 2, hood: 2, pipe: 1, tank: 1, battery: 1 }[SPOTS[id].kind] || 0).fill(id));
  for (let i = 0; i < 60 && n < want && where.length; i++) more(where[floor(r() * where.length)]);
  const plan = { state, gives };
  if (plans.size > 60) plans.clear();
  plans.set(key, plan);
  return plan;
}

// ---------- the book ----------
// s.places[zone].strip[car] = { s: what was thrown, n: { spot: so many nuts are off, or OFF } }. A rusty one he has struck loose has 0 in it.
const book = (s) => s.places?.[s.zone]?.strip;
export function stateOf(s, c) {
  const v = book(s)?.[c.id];
  return v && typeof v === "object" && v.s > 0 && v.n && typeof v.n === "object" ? v : null;
}
// He lays his hand on it for the first time: from now on it is settled.
export function begin(s, c) {
  const old = stateOf(s, c);
  if (old) return old;
  const place = ((s.places ??= {})[s.zone] ??= {});
  // Some stand there with their bonnet open already.
  return ((place.strip ??= {})[c.id] = { s: 1 + (hash(["strip", s.zone, c.id, luckOf(s).seed].join()) % 2147483000), n: ajar(c) ? { lid: OFF } : {} });
}
const ajar = (c) => !!c.o?.hood && !c.o?.burnt;
const at = (st, id) => { const n = floor(+st?.n[id]); return n >= 0 ? min(n, OFF) : -1; };
// So many nuts are off it, and is it gone?
export const undone = (st, id) => max(0, at(st, id)), gone = (st, id) => at(st, id) >= OFF;
// Something of it is missing, so it looks another way.
export const touched = (s, c) => { const st = stateOf(s, c); return !!st && Object.keys(SPOTS).some((id) => at(st, id) >= 0 && !(id === "lid" && ajar(c))); };
export const rusty = (c, st, id) => planOf(c, st.s).state[id] === 1 && at(st, id) < 0;
export const fast = (c, st, id) => planOf(c, st.s).state[id] === 2;
// Can he get at it, and is there anything to be undone? A seat waits for its door, the engine for the bonnet.
export const free = (c, st, id) => !gone(st, id) && (!SPOTS[id].after || gone(st, SPOTS[id].after));
export const open = (c, st) => spotsOf(c).filter((id) => free(c, st, id));
// What is left for him.
export const rest = (c, st) => spotsOf(c).filter((id) => !gone(st, id) && !fast(c, st, id) && id !== "lid");
export const stripped = (s, c) => { const st = stateOf(s, c); return !!st && !rest(c, st).length; };
// How much of it he has got off, 0 to 1.
export const share = (c, st) => { const all = spotsOf(c).filter((id) => id !== "lid" && !fast(c, st, id)); return all.filter((id) => gone(st, id)).length / max(1, all.length); };
// It stands on all four wheels, so it can be pushed. Somebody who wants to sit in it needs something to sit on.
export const rolls = (s, c) => { const st = stateOf(s, c); return !st || !["w0", "w1", "w2", "w3"].some((id) => gone(st, id)); };
export const seat = (s, c) => { const st = stateOf(s, c); return !st || !gone(st, "s0"); };

// ---------- what his hand does ----------
// The nuts give him some of the bolts while he is at it: [[thing, how many]], or nothing when there is none left.
const gives = (c, st, id) => planOf(c, st.s).gives[id] || [], bolts = (c, st, id) => gives(c, st, id).find((v) => v[0] === "bolts")?.[1] || 0;
export const strike = (st, id) => { if (at(st, id) < 0) st.n[id] = 0; };
export function nut(c, st, id) {
  const n = undone(st, id), all = SPOTS[id].nuts, b = bolts(c, st, id);
  if (gone(st, id) || fast(c, st, id) || n >= all || rusty(c, st, id) || bare(c.o || {}, id)) return null;
  st.n[id] = n + 1;
  const got = floor(((n + 1) * b) / all) - floor((n * b) / all);
  return got ? [["bolts", got]] : [];
}
// It comes off. What it was made of is his, without the bolts he has already.
export function take(c, st, id) {
  if (!free(c, st, id) || fast(c, st, id) || undone(st, id) < SPOTS[id].nuts || bare(c.o || {}, id)) return null;
  st.n[id] = OFF;
  return gives(c, st, id).filter(([k]) => k !== "bolts" || !SPOTS[id].nuts).map(([k, n]) => [k, n]);
}
// Everything one of them has for him, in one sum: { thing: how many }.
export const sum = (c, seed) => Object.values(planOf(c, seed).gives).flat().reduce((a, [k, n]) => { a[k] = (a[k] || 0) + n; return a; }, {});

// ---------- the wrench ----------
// A whole car costs it a tenth of its life: a little for every nut, more for a blow, and whatever it takes to get the part off.
export const COST = { nut: 0.12, blow: 0.5, part: 0.25 };
export const wrench = (s) => findTool(s, "wrench");
// true: it has broken. Should he have a second one he goes on with that.
export const wear = (s, n) => { const o = wrench(s); return !!o && wearOut(s, o, n); };
// So far everybody hears it: a nut, a part that comes free, a blow. In metres, see noise() in game.js.
export const LOUD = { nut: 4, part: 8, blow: 10 };
// What he learns from every part.
export const XP = 3;
// Nobody takes a car apart with somebody at his throat.
export const THROAT = 4.5;
