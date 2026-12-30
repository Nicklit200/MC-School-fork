// The bicycle: which places are too far for somebody on foot, what it is built from, and how its rare parts are found: in
// the boxes of the wood and the quarry, and now and then on a wreck in the grass there.
// Rules and words without a screen, so that tests can cover them.
import { BUILDS, ITEMS, RECIPES, STEPS, ZONES } from "./data.js";
import { ROADS } from "./roads.js";
import { hash, random } from "./loot.js";
import { settle } from "./wheels.js";

// ---------- how far he gets ----------
export const isFar = (place) => Object.values(ROADS).some((r) => ["cycle", "moto", "car"].includes(r.by) && r.to === place && place !== null);
// So far that only the motorcycle gets there.
export const isBeyond = (place) => Object.values(ROADS).some((r) => (r.by === "moto" || r.by === "car") && r.to === place && place !== null);
// Still farther: only the car gets there, and nobody can drive it yet.
const byCar = (place) => Object.values(ROADS).some((r) => r.by === "car" && r.to === place);
export const bike = (s) => s.built?.find((b) => b.t === "bike") || null;
// In the garage the chain gets its oil: he rides so much faster, and steadier.
export const oiled = (s) => (s.built?.some((b) => b.t === "garage") ? 1.08 : 1);
export const moto = (s) => s.built?.find((b) => b.t === "moto") || null;
// Why he cannot set out for a place now: "none", he has nothing to ride, "home", it stands in the yard and he is out on foot,
// or "dry", all he has is a motorcycle without petrol. Of the places that only the motorcycle reaches: "beast", he has none,
// "stable", it stands at home, "tank", there is no petrol for it.
export const grounded = (s, place) => (byCar(place) ? "car" : isBeyond(place) ? (!moto(s) ? "beast" : s.zone ? (s.cycle?.out === "moto" ? "" : "stable") : fuelled(s) ? "" : "tank") : !isFar(place) ? "" : !bike(s) && !moto(s) ? "none" : s.zone ? (!isFar(s.zone) && !s.cycle?.out ? "home" : "") : steed(s) ? "" : "dry");
export const WHY = { car: "Туда доедет только «Гром»", none: "Пешком не дойти: зомби там слишком быстрые. Нужен велосипед", home: "Ваш транспорт стоит дома, вернитесь за ним", dry: "Мотоциклу нужна канистра бензина. Велосипед ездит и без неё", beast: "Туда доедет только мотоцикл", stable: "Туда доедет только мотоцикл. Он стоит дома, вернитесь за ним", tank: "Мотоциклу нужна канистра бензина" };

// ---------- the motorcycle ----------
// s.cycle.out: what he rides on this outing, true for the bicycle, "moto" for the motorcycle. pick: what he chose last.
// tank: one canister lasts there and back. 1: it is in the tank and nothing has come of it yet, 2: he is out with it.
// So neither a lost run nor a new start of the page costs a second one, and back home, however he got there, it is empty.
export const petrol = (s) => own(s, "fuel");
export const fuelled = (s) => s.cycle?.tank === 1 || petrol(s) > 0;
// What he would take for a far place if he set out from home now: "moto", "bike", or "" when he has neither.
export const steed = (s, place = null) => (isBeyond(place) ? (moto(s) && fuelled(s) ? "moto" : "") : moto(s) && fuelled(s) && (s.cycle?.pick !== "bike" || !bike(s)) ? "moto" : bike(s) ? "bike" : "");
// What he is with now: far from home what he came on, at home what he would take.
export const rides = (s) => (!s.zone ? steed(s) : s.cycle?.out === "moto" ? "moto" : s.cycle?.out ? "bike" : "");
// It waits at the border with its own box. Whoever is far out has come on something, also in games that do not say on what.
export const waiting = (s) => (s.cycle?.out === "moto" ? moto(s) : s.cycle?.out || isFar(s.zone) ? bike(s) : null);
function pour(s) {
  for (const l of lists(s)) for (let i = l.length; i--; ) if (l[i]?.k === "fuel") { if (!--l[i].n) l[i] = null; s.cycle.tank = 1; return; }
}

// ---------- the parts ----------
// They lie nowhere else, and he needs them for nothing else.
export const NEAR = [1, 2], PARTS = ["wheel", "chain"];
export const needs = (k) => BUILDS.bike.cost[k];
const lists = (s) => [s.bag, s.chest, ...(s.built || []).map((b) => b.store)].filter(Boolean);
export const own = (s, k) => lists(s).reduce((a, l) => a + l.reduce((n, o) => n + (o?.k === k ? o.n : 0), 0), 0);
// What is still missing: ["wheel", "wheel", "chain"] in the beginning, nothing as soon as the bicycle stands.
export const lack = (s) => (bike(s) ? [] : PARTS.flatMap((k) => Array(Math.max(0, needs(k) - own(s, k))).fill(k)));

// How likely a part is in the next box, after so many he has looked into for nothing. It starts from zero after every
// find, so nobody has two of them from one trip, and it grows, so nobody waits for ever: the fifteenth box has one for
// certain. With the wrecks a player who opens two boxes out of three has all of them after nine to twelve trips.
export const odds = (dry) => (dry < 3 ? 0 : Math.min(1, (dry - 2) ** 2 * 0.008));
// The same for a wreck on his way in. Nobody has to find it, so there may be one now and then from the start.
export const omen = (dry) => Math.min(0.5, 0.1 + dry * 0.02);
const any = (list, r) => list[Math.min(list.length - 1, Math.floor(r * list.length))];
// He looks into a box of the wood or the quarry. Sometimes there is a part in it, and never while another one waits for
// him on the same trip. Returns the part.
export function chance(s, list, dice = Math.random) {
  const q = s.cycle, miss = lack(s);
  if (!NEAR.includes(s.zone) || !miss.length) return null;
  const left = Object.entries(s.rests).some(([id, l]) => id.startsWith(s.zone + ":") && l.some?.((o) => PARTS.includes(o?.k))) || (q.wreck && !q.wreck.got), dry = q.dry++, at = !left && dice() < odds(dry) ? list.indexOf(null) : -1;
  if (at < 0) return null;
  const k = any(miss, dice());
  list[at] = { k, n: 1 };
  return k;
}
// He leaves his yard for this place: what he rides comes along when it is a far one, also where the first road is run on foot.
export function mount(s, place) {
  const by = isFar(place) && steed(s, place);
  s.cycle.out = by === "moto" ? by : !!by;
  if (by === "moto" && s.cycle.tank !== 1) pour(s);
}
// He sets out. Is there a wreck in the grass this time? What it looks like and where it lies follows from its number, so that
// it is still there when the page is loaded again. A cart has no chain. Called while he is still where he came from.
export function depart(s, place) {
  const q = s.cycle, r = random(hash([s.trips, place, s.time, s.xp].join())), miss = lack(s);
  q.out = !!place && (q.out === "moto" ? "moto" : isFar(place) || q.out);
  // He is out there with it now, and at home again the canister has done its work.
  if (q.out === "moto") q.tank = 2;
  else if (!place && q.tank === 2) q.tank = 0;
  q.wreck = NEAR.includes(place) && miss.length && s.count["zone:" + place] && r() < omen(q.dry) ? { zone: place, seed: Math.floor(r() * 1e9), cart: miss.includes("wheel") && r() < 0.45, got: "" } : null;
}
// Where it lies: far from where he comes in, near the edge, and with room around it.
export function lair({ seed }, [x0, z0], free) {
  const r = random(seed);
  for (let i = 0; i < 400; i++) {
    const x = r() * 36 - 18, z = r() * 36 - 18, far = i < 300 ? 17 : 10;
    if (Math.hypot(x - x0, z - z0) > far && Math.max(Math.abs(x), Math.abs(z)) > 11 && free(x, z, i < 200 ? 1.9 : 1.2)) return { x, z, rot: r() * 6.283 };
  }
  return null;
}
export const WRECK = { false: "Старый велосипед", true: "Старая тележка" };
// What he takes off it. He may have found what it had in a box just before: then a few bolts are all.
export function loot(s, w) {
  const miss = lack(s).filter((k) => k === "wheel" || !w.cart);
  return miss.length ? any(miss, random(w.seed ^ 77)()) : "bolts";
}
// Did he get one since the last time he was told? Returns { k, n, all } or nothing. all: nothing rare is missing any more.
// The bicycle itself is news as well.
export function news(s) {
  const q = s.cycle, k = PARTS.find((v) => own(s, v) > (q.had[v] || 0)), built = !!bike(s), turned = built !== !!q.had.bike;
  q.had = { ...Object.fromEntries(PARTS.map((v) => [v, own(s, v)])), bike: built };
  if (turned) return built ? { k: "bike" } : null;
  if (!k || built) return null;
  q.dry = 0;
  return { k, n: Math.min(needs(k), own(s, k)), all: !lack(s).length };
}

// ---------- words ----------
// The hero, when he holds one of them in his hands.
export const SAYS = { wheel: ["Колесо от велосипеда. Обод ровный, поедет.", "Второе колесо. Теперь пара."], chain: ["Цепь ржавая, но не порвана. Смажу и поедет."], all: "Самое редкое есть. Остальное сделаю на верстаке.", bike: "Скрипит, но едет. Теперь и до депо недалеко.", wreck: "Там что-то ржавое торчит из травы." };
const small = (k) => ITEMS[k].name.toLowerCase();
// Beside a thing he lacks: from home it cannot be had on foot. Boards tell which tree they come from.
const BEYOND = ["oaklog", "maplelog", "chip", "apple", "corn", "gourd", "honey", "jam", "stew", "crackers", "choco", "soda", "kit", "kevlar", "motor", "battery"], TREE = { oaklog: "дуб растёт на ферме", maplelog: "клён растёт в городке" };
export function afar(s, k) {
  if (bike(s)) return "";
  const from = BEYOND.includes(k) ? k : Object.keys(RECIPES[k]?.cost || {}).find((v) => BEYOND.includes(v));
  return !from ? "" : (from === k ? "" : ", " + (TREE[from] || small(from))) + ", нужен велосипед";
}
// The task beside the story, for somebody who is past the chapter about it and still has none.
const CHAPTER = STEPS.findIndex((v) => v.tasks[0].key === "own:wheel");
export function errand(s) {
  if (bike(s) || s.step <= CHAPTER + 1) return null;
  const line = "ride", title = "Велосипед", [k] = lack(s);
  if (!k) return { line, title, id: "bike", text: "Собрать велосипед", goal: "build:bike" };
  return { line, title, id: k, text: k === "wheel" ? "Найти колёса" : "Найти цепь", ...(needs(k) > 1 ? { p: own(s, k), n: needs(k) } : {}), goal: "own:" + k };
}
export const NEWS = "В депо, на ферму, в больницу и городок теперь ездят на велосипеде. Колёса и цепь для него изредка попадаются в бору и карьере.", BACK = "Вы снова дома, добыча на складе.", TIGHT = "Вы снова дома. Склад полон: что не поместилось, осталось в рюкзаке.";

// ---------- older games ----------
const whole = (v, top) => Math.min(top, Math.max(0, Math.floor(+v) || 0));
// Whatever a game says about it, only what makes sense is used. Who has been far out on foot is told once how it is now,
// and nobody is left behind out there: he gets home with all he has.
export function saddle(s) {
  const old = !s.cycle, v = s.cycle && typeof s.cycle === "object" ? s.cycle : {}, w = v.wreck, has = bike(s), big = moto(s), out = isFar(s.zone) || isFar(s.due), on = big && v.out === "moto" ? "moto" : !!has && !!v.out;
  s.cycle = { dry: whole(v.dry, 99), had: { ...Object.fromEntries(PARTS.map((k) => [k, old ? own(s, k) : whole(v.had?.[k], 99)])), bike: !!has }, wreck: w && NEAR.includes(w.zone) && Number.isFinite(w.seed) ? { zone: w.zone, seed: w.seed, cart: !!w.cart, got: PARTS.includes(w.got) || w.got === "bolts" ? w.got : "" } : null, out: on, tank: big ? Math.min(2, whole(v.tank, 2)) : 0, ...(v.pick === "bike" || v.pick === "moto" ? { pick: v.pick } : {}), parts: null };
  s.cycle.parts = settle(s, v.parts);
  if (has) { if (old && out) s.cycle.out = true; s.count["build:bike"] ||= 1; return s; }
  // Without a bicycle he may still have got there on the motorcycle.
  if (big && (on || !out)) return s;
  const been = ZONES.some((z, i) => isFar(i) && s.count?.["zone:" + i] > 0);
  if (out) Object.assign(s, { zone: 0, x: 4.6, z: 4.4, l: 0, due: 0 });
  if ((old && been) || out) s.news = { ...s.news, ride: true, ...(out ? { back: true } : {}) };
  return s;
}
