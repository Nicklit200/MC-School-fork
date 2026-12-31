// The bicycle: which places are too far for somebody on foot, what it is built from, and how its rare parts are found: in
// the boxes of the wood and the quarry, and now and then on a wreck in the grass there.
// Rules and words without a screen, so that tests can cover them.
import { ARRIVE } from "./plot.js";
import { BUILDS, ITEMS, RECIPES, STEPS, ZONES } from "./data.js";
import { ROADS, lockOf, trip } from "./roads.js";
import { hash, random } from "./loot.js";
import { settle } from "./wheels.js";
import { CANS, dead, runs, towed } from "./grom.js";
import { hallOf, house } from "./carbay.js";

// ---------- how far he gets ----------
// How far a place is: 0 his feet are enough, 1 a bicycle gets there, 2 only an engine does, 3 only the car. And how far each
// of his vehicles goes. The best one first.
const REACH = { cycle: 1, moto: 2, car: 3 };
export const RANGE = { grom: 3, moto: 2, bike: 1 }, FLEET = Object.keys(RANGE);
export const farOf = (place) => (place === null || place === undefined ? 0 : REACH[Object.values(ROADS).find((r) => r.to === place)?.by] || 0);
export const isFar = (place) => farOf(place) > 0;
// So far that no bicycle gets there.
export const isBeyond = (place) => farOf(place) > 1;
export const bike = (s) => s.built?.find((b) => b.t === "bike") || null;
// In the garage the chain gets its oil: he rides so much faster, and steadier.
export const oiled = (s) => (s.built?.some((b) => b.t === "garage") ? 1.08 : 1);
export const moto = (s) => s.built?.find((b) => b.t === "moto") || null;
// What he owns that can drive at all.
export const owns = (s, k) => (k === "grom" ? runs(s) : !!(k === "moto" ? moto(s) : bike(s)));
// Why nothing of his gets him to a place now: "none", he has nothing to ride, "home", it stands in the yard and he is out on
// foot, "dry", "thirst" and "broken": what he has has no petrol or has to be mended first. "beast" and "car": he has nothing that
// gets so far, "stable" and "boxed": it stands at home. "tank": the motorcycle has no petrol for a place that only it reaches.
// "tow": the car has broken down on the way, so first he has to go home. Whether he sits on it already: see afoot().
export function grounded(s, place) {
  const far = farOf(place), on = came(s);
  if (towed(s)) return place ? "tow" : "";
  // Home he always gets.
  if (!place) return "";
  // He has come over free roads with a drop in the tank: for one that is not free it takes a canister, also from out there.
  const dry = s.zone && ENGINES.includes(on) && !fit(s, on, smooth(s, place)) ? (on === "moto" ? "tank" : "thirst") : "";
  if (!far) return dry;
  const able = FLEET.filter((k) => RANGE[k] >= far && owns(s, k));
  if (!able.length) return ["none", "beast", "car"][far - 1];
  // Out there only what he has come on counts.
  if (s.zone) return far > 1 ? (RANGE[on] >= far ? dry : far > 2 ? "boxed" : "stable") : !isFar(s.zone) && !on ? "home" : dry;
  if (steed(s, place)) return "";
  return able.includes("moto") ? (far > 1 ? "tank" : "dry") : dead(s) ? "broken" : "thirst";
}

// What he still lacks to get to a place at all, beside its name: "нужен мотоцикл", or nothing.
export const needOf = (s, place) => (!farOf(place) || FLEET.some((k) => RANGE[k] >= farOf(place) && owns(s, k)) ? "" : "нужен " + ["велосипед", "мотоцикл", "«Гром»"][farOf(place) - 1]);

// ---------- what he sits on ----------
// s.riding: what he sits on right now, "bike", "moto" or "grom", or "" when he is on his feet. saddle.js and cars.js write it,
// everything else reads it here.
export const rides = (s) => (owns(s, s.riding) ? s.riding : "");
// What has come with him on this outing and waits out there for him: the same names, or "".
export const came = (s) => (!s.zone || towed(s) ? "" : ENGINES.includes(s.cycle?.out) ? s.cycle.out : s.cycle?.out ? "bike" : "");
// He cannot set out for a place as he is now, but something of his gets there: what he has to sit on first, "feet" when he has to
// get off, or nothing. Out there whatever he has come on goes with him wherever he goes, so nothing is ever left behind. Only with
// somebody at his side, whom he leads home, he walks and pushes it.
export function afoot(s, place) {
  const on = rides(s);
  if (s.follow) return "";
  if (s.zone) { const k = came(s); return k && k !== on ? k : ""; }
  if (!place || grounded(s, place)) return "";
  if (on ? RANGE[on] >= farOf(place) && fit(s, on, smooth(s, place)) : !isFar(place)) return "";
  return steed(s, place) || "feet";
}
export const SIT = { bike: "Сядьте на велосипед", moto: "Сядьте на мотоцикл", grom: "Сядьте в «Гром»", feet: "Бак пуст. Слезьте, туда дойти можно и пешком" };
export const FORGOT = { bike: "Велосипед забуду!", moto: "Мотоцикл забуду!", grom: "«Гром» тут не брошу!" };
// The same as the one line on the card of a place. A tap on it leads the mark to what he has to sit on, see toward() in game.js.
export const lineOf = (s, place) => { const k = afoot(s, place), on = rides(s); return !k ? "" : (s.zone || k === "feet" ? "" : !on ? "Пешком не дойти. " : RANGE[on] < farOf(place) ? "На этом не доехать. " : "Бензина нет. ") + SIT[k]; };
export const WHY = {
  none: "Пешком не дойти: зомби там слишком быстрые. Нужен велосипед", home: "Ваш транспорт стоит дома, вернитесь за ним", dry: "Мотоциклу нужна канистра бензина. Велосипед ездит и без неё",
  beast: "Туда доедет только мотоцикл или «Гром»", stable: "Туда доедет только мотоцикл или «Гром». Вернитесь за ним домой", tank: "Мотоциклу нужна канистра бензина",
  empty: "Бак пуст, мотоцикл не заводится. Канистры лежат в багажниках, гаражах и в депо",
  car: "Туда доедет только «Гром»", boxed: "Туда доедет только «Гром». Он стоит дома, вернитесь за ним", thirst: "«Грому» нужны две канистры бензина", broken: "«Гром» разбит. Почините его в гараже", tow: "«Гром» заглох на дороге. Сначала домой, Михалыч его притащит",
};

// ---------- the motorcycle ----------
// s.cycle.out: what he has come on, on this outing, true for the bicycle, "moto" for the motorcycle, "grom" for the car. at: where
// it stands out there, [x, z, rot]. pick: what he sat on last.
// tank: one canister lasts there and back. 1: it is in the tank and nothing has come of it yet, 2: he is out with it.
// So neither a lost run nor a new start of the page costs a second one, and back home, however he got there, it is empty.
// At home every canister counts, out there only those he has with him.
const cans = (s) => (s.zone ? [s.bag, waiting(s)?.t === "truck" ? s.truck : waiting(s)?.store].filter(Boolean) : lists(s));
export const petrol = (s) => cans(s).reduce((a, l) => a + l.reduce((n, o) => n + (o?.k === "fuel" ? o.n : 0), 0), 0);
export const fuelled = (s) => s.cycle?.tank > 0 || petrol(s) > 0;
// The car takes two of them, and it has to be in one piece.
export const filled = (s) => s.grom?.tank > 0 || petrol(s) >= CANS;
// Where every stretch of the way is free nothing is used up, and nothing has to be in the tank for it either.
export const smooth = (s, place) => place !== null && place !== undefined && !trip(s, s.zone, place).road;
const fit = (s, k, free) => owns(s, k) && (k === "bike" || (k === "moto" ? free || fuelled(s) : !dead(s) && (free || filled(s))));
// What he would take if he set out from home now: "grom", "moto", "bike", or "" when nothing of it gets there. His own choice
// first, then the best one.
export function steed(s, place = null) {
  const free = smooth(s, place), can = FLEET.filter((k) => RANGE[k] >= farOf(place) && fit(s, k, free)), { pick } = s.cycle || {};
  return can.includes(pick) ? pick : can[0] || "";
}
const ENGINES = ["moto", "grom"];
// Why it does not start: "empty", "thirst", "broken", or nothing. Without petrol it still runs as far as every road is free. What
// he has come on always starts, or he would never get home.
export function still(s, k) {
  if (k === "bike" || s.zone) return "";
  if (k === "grom" && dead(s)) return "broken";
  return (k === "moto" ? fuelled(s) : filled(s)) || ZONES.some((z, i) => i && RANGE[k] >= farOf(i) && !lockOf(s, i) && smooth(s, i)) ? "" : k === "moto" ? "empty" : "thirst";
}
// It waits at the border with its own box. Whoever is far out has come on something, also in games that do not say on what.
// The car is no building of his: it is the same thing as in his yard.
export const waiting = (s) => (s.cycle?.out === "grom" ? (towed(s) ? null : { t: "truck" }) : s.cycle?.out === "moto" ? moto(s) : s.cycle?.out || isFar(s.zone) ? bike(s) : null);
function pour(s, n = 1) {
  for (const l of cans(s)) for (let i = l.length; i-- && n; ) while (l[i]?.k === "fuel" && n) { n--; if (!--l[i].n) l[i] = null; }
}

// ---------- the parts ----------
// They lie nowhere else, and he needs them for nothing else.
export const NEAR = [1, 2], PARTS = ["wheel", "chain"];
export const needs = (k) => BUILDS.bike.cost[k];
// Everywhere at home where something of his can lie, the boot of the old car as well.
export const lists = (s) => [s.bag, s.chest, s.truck, ...(s.built || []).map((b) => b.store)].filter(Boolean);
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
// He leaves for this place on what he sits on. ride: is there a road to ride through the fog? That takes a canister, one for
// there and back. Where the road is free already a drop in the tank is enough.
export function mount(s, place, ride = true) {
  const q = s.cycle, by = rides(s), car = by === "grom", full = car ? s.grom.tank : by === "moto" ? q.tank : 2;
  if (!s.zone) { q.out = ENGINES.includes(by) ? by : !!by; away(s); }
  if (!ENGINES.includes(by)) return void (q.drop = false);
  q.drop = !ride && full !== 2;
  if (!ride || full) return;
  pour(s, car ? CANS : 1);
  if (car) s.grom.tank = 1; else q.tank = 1;
}
// It is out of the yard. Should it come back without him it stands where he had taken it from: the car in its room, bicycle and
// motorcycle in the garage as soon as there is one.
export function away(s) {
  for (const b of s.built) { if (b.from) [b.x, b.z, b.rot] = b.from; delete b.from; delete b.loose; }
  if (!s.grom?.from) return;
  const [x, z, rot, way] = s.grom.from, hall = hallOf(s);
  s.spots.truck = [x, z, rot];
  if (hall) hall.car = way || 1;
  house(s);
  delete s.grom.from;
}
// Somebody has carried him home, or he has crawled back: he is on his feet, and what he rode is home as well.
export function carried(s) {
  s.riding = "";
  // What he drove about in his own yard stays where he fell off it.
  if (!s.zone) { for (const b of s.built) delete b.from; if (s.grom) delete s.grom.from; }
  depart(s, 0);
}
// He sets out. Is there a wreck in the grass this time? What it looks like and where it lies follows from its number, so that
// it is still there when the page is loaded again. A cart has no chain. Called while he is still where he came from.
export function depart(s, place) {
  const q = s.cycle, r = random(hash([s.trips, place, s.time, s.xp].join())), miss = lack(s);
  q.out = !!place && (ENGINES.includes(q.out) ? q.out : isFar(place) || !!q.out);
  delete q.at;
  // He is out there with it now, and at home again the canister has done its work.
  if (q.out === "moto" && !q.drop) q.tank = 2;
  else if (!place && q.tank === 2) q.tank = 0;
  if (s.grom) { if (q.out === "grom" && !q.drop) s.grom.tank = 2; else if (!place && s.grom.tank === 2) s.grom.tank = 0; }
  // Wherever it had stopped: at home it stands in its room again.
  if (s.grom) s.grom.left = place && q.out === "grom" && dead(s) ? 1 : 0;
  if (!owns(s, s.riding) || s.grom?.left || (!place && dead(s) && s.riding === "grom")) s.riding = "";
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
const BEYOND = ["oaklog", "maplelog", "chip", "apple", "corn", "gourd", "honey", "jam", "stew", "crackers", "choco", "soda", "kit", "kevlar", "motor", "battery"], TREE = { oaklog: "дуб растёт в Дубовом лесу", maplelog: "клён растёт в Чёрном лесу" };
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
const spotted = (v) => Array.isArray(v) && v.length === 3 && v.every(Number.isFinite) && Math.max(Math.abs(v[0]), Math.abs(v[1])) < 90;
const whole = (v, top) => Math.min(top, Math.max(0, Math.floor(+v) || 0));
// Whatever a game says about it, only what makes sense is used. Who has been far out on foot is told once how it is now,
// and nobody is left behind out there: he gets home with all he has.
export function saddle(s) {
  const old = !s.cycle, v = s.cycle && typeof s.cycle === "object" ? s.cycle : {}, w = v.wreck, has = bike(s), big = moto(s), out = isFar(s.zone) || isFar(s.due), on = big && v.out === "moto" ? "moto" : runs(s) && v.out === "grom" ? "grom" : !!has && !!v.out;
  s.cycle = { dry: whole(v.dry, 99), had: { ...Object.fromEntries(PARTS.map((k) => [k, old ? own(s, k) : whole(v.had?.[k], 99)])), bike: !!has }, wreck: w && NEAR.includes(w.zone) && Number.isFinite(w.seed) ? { zone: w.zone, seed: w.seed, cart: !!w.cart, got: PARTS.includes(w.got) || w.got === "bolts" ? w.got : "" } : null, out: on, tank: big ? Math.min(2, whole(v.tank, 2)) : 0, ...(FLEET.includes(v.pick) ? { pick: v.pick } : {}), ...(v.drop && s.zone ? { drop: true } : {}), ...(s.zone && spotted(v.at) ? { at: v.at } : {}), parts: null };
  s.cycle.parts = settle(s, v.parts);
  for (const b of s.built || []) if (b.from && !spotted(b.from)) delete b.from;
  // Who sat on something when the page went away sits on it again.
  s.riding = FLEET.includes(s.riding) && owns(s, s.riding) && (s.zone ? came(s) === s.riding : !(s.riding === "grom" && dead(s))) ? s.riding : "";
  if (has) { if (old && out) s.cycle.out = true; s.count["build:bike"] ||= 1; return s; }
  // Without a bicycle he may still have got there on the motorcycle or in the car.
  if ((big || runs(s)) && (on || !out)) return s;
  const been = ZONES.some((z, i) => isFar(i) && s.count?.["zone:" + i] > 0);
  if (out) Object.assign(s, { zone: 0, x: ARRIVE[0], z: ARRIVE[1], l: 0, due: 0 });
  if ((old && been) || out) s.news = { ...s.news, ride: true, ...(out ? { back: true } : {}) };
  return s;
}
