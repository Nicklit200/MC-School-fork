// Pure state logic without the DOM or WebGL, so unit tests can cover it.
import { START, errand as manor, settleIn } from "./estate.js";
import { WAKE } from "./plot.js";
import { ROADS, cleared, left, lockOf, returned, total, widened } from "./roads.js";
import { rearm } from "./rearm.js";
import { gather } from "./stock.js";
import { rekindle } from "./campfire.js";
import { guest, line, lines, lives, met } from "./people.js";
import { recall } from "./prints.js";
import { settled } from "./income.js";
import { errand as ride, own, saddle } from "./cycle.js";
import { gathered, on, percent, rigged } from "./rig.js";
import { blank, revive, runs } from "./grom.js";
import { settleWild } from "./wild.js";
import { errand as below } from "./vault.js";
import { errand as shopping } from "./mall.js";
import { errand as flight } from "./flight.js";
import { errand as posts } from "./posts.js";
import { errand as works } from "./works.js";
import { handy } from "./table.js";
import { MENDS, effort, heals, life, rank, reaches, rollPrice, roomy, solid, spares } from "./skills.js";
import { check } from "./pins.js";
import { lose, settleFallen } from "./fallen.js";
import { STEP } from "./siege.js";
import { HANDS, freeFor, gunPlace, handFor, inHands, kindOf, takes } from "./inhand.js";
import { harmless, honest } from "./honest.js";
import { fullOf, lasts as stays, ownOf, withOwn } from "./gunmods.js";
import { BUILDS, FOLK, ITEMS, REGROW, ZONES, STAYS, STEPS, RECIPES, FORT, GRADES, SKILLS, LEVELS, RANKS, TOP, FIXES, HEAVY, HEARTY, STANDS, STURDY, WEARS } from "./data.js";
export const POCKETS = 10;
export const PACK = 5;
// The largest there is: so many places the list has for it.
export const BIGPACK = 20;
export const STORE = 15;
// So many shots are left in the first pistol of the game: enough for the first road, if he aims a little. It is old and worn, what he makes
// himself later is good for many times as many.
export const GIFT = 20;
export const ROW = 5;
// Skills: what they do for him is in skills.js.
export { effort, rank, rollPrice };
// What the next rank costs, and what he has spent so far. The upper five cost twice as much.
export const price = (s, k) => (rank(s, k) < RANKS / 2 ? 1 : 2);
export const spent = (s) => Object.keys(SKILLS).reduce((a, k) => a + rank(s, k) + Math.max(0, rank(s, k) - RANKS / 2), 0);
// One more for the book from the trading city.
export const points = (s) => Math.max(0, level(s).l + (s.count?.["once:book8"] ? 1 : 0) - spent(s));
export const canLearn = (s, k) => !!SKILLS[k] && rank(s, k) < RANKS && points(s) >= price(s, k);
export function learn(s, k) {
  if (!canLearn(s, k)) return false;
  const was = maxHp(s);
  s.skills[k] = rank(s, k) + 1;
  // More life is there at once, and not only after the next bandage.
  s.hp += maxHp(s) - was;
  return true;
}
export const packSize = (s, back = s.gear.back) => (ITEMS[back?.k]?.cells || PACK) + (roomy(s) ? ROW : 0);
export const slotCount = (s) => POCKETS + (s.gear.back ? packSize(s) : 0);
const max = (k) => ITEMS[k].max || 1;
export const make = (k, n = 1) => (ITEMS[k].wear ? { k, n, w: ITEMS[k].wear } : { k, n });
// So much of a thing is left, from 0 to 1. What a master smith has made may have more than a new one, and what never wears is whole.
export const leftOf = (o) => { const all = fullOf(o); return !o ? 0 : all ? Math.max(0, Math.min(1, (o.w ?? all) / all)) : 1; };

export function fresh() {
  return {
    v: 2, story: 3, begun: BEGUN, cleared: 1, rides: 1, parts: 1, arms: 5, crafts: 1, look: null, zone: 0, x: WAKE[0], z: WAKE[1], l: 0, xp: 0, hp: 100, food: 92, water: 90, kills: 0, time: 0,
    skills: {}, risen: false,
    // Which skills these are: since the second edition there are eight, see retrain().
    learns: 2, rolls: 1, tunes: 1,
    // Every time he makes something is counted from the beginning, see table.js.
    tenth: 1,
    // Whoever dies out there loses his backpack: in this game that has been so from the beginning, see restore().
    mortal: 1,
    bag: Array(POCKETS + BIGPACK + ROW).fill(null),
    gear: { weapon: null, gun: null, knife: null, back: null, quick: null, head: null, body: make("jacket"), legs: make("jeans"), feet: make("boots") },
    // The box where the path comes out of the fog for the first time: an old pistol that somebody left behind.
    gift: [{ ...make("pistol"), w: GIFT }, ...Array(STORE - 1).fill(null)],
    truck: [make("bat"), make("bandage", 3), make("water", 2), ...Array(STORE - 3).fill(null)],
    // No more than his ten pockets can take together with what he has to gather next. And no tape: the first way through the fog is meant to be run with empty hands, a home made gun comes after it.
    // The storehouse, see stock.js. It bears the name of the box that once was all of it.
    chest: [make("nails", 6), make("rope", 3), make("cloth", 3), make("water", 2), make("bolts", 3), ...Array(STORE - 5).fill(null)],
    built: [], taken: {}, rests: {}, dead: [], trips: 0, pace: 2, buff: null,
    // cast: who sits behind which locked door, drawn when the game begins, see people.js.
    folk: {}, follow: null, allied: 1, autos: 1, cast: {}, plans: {}, track: "main",
    // The fields between the places are as wide as they are since the second version of the fog.
    fog: 2,
    // The old house has a level like a station. What the base brings by itself is counted in income.
    home: { t: "house", grade: 0 }, income: {},
    // How far every part of his house is, see estate.js.
    estate: { ...START },
    // What he had in his hand before he took the saw, see power.js.
    sheath: null,
    // The campfire in the yard, see campfire.js: so many pieces the last log is still good for.
    fire: { t: "fire", heat: 0 },
    // What lies on the stove, see labor.js, the orders of those who live here and what they keep ready by themselves, see works.js.
    stove: { t: "stove" }, orders: {}, keep: {},
    // What was broken open and emptied in the big places, and the doors opened on this trip.
    places: {}, open: {},
    // What the radio has told him of and what he has found himself, see events.js. Which wood he is in: wild, see wild.js.
    signs: [],
    // The bicycle, see cycle.js: boxes without a part of it since the last one, what he was told of, the old bicycles of this trip, and
    // whether he rides it on this outing, or the motorcycle: "moto". tank: a canister of petrol that is in it already.
    cycle: { dry: 0, had: { bikeframe: 0, wheel: 0, chain: 0, bikebar: 0, bikeseat: 0, bike: false }, wrecks: [], out: false, tank: 0 },
    // What he has put together so far on the stands at home: { bike: { bikeframe: 1, wheel: 2 }, moto: {...} }, see rig.js.
    rig: {}, nodes: 1,
    // What he sits on right now: "bike", "moto", "grom", or "" when he is on his feet, see saddle.js.
    riding: "",
    // The car, see grom.js: what has been mounted on it, how whole it is, what hangs on it.
    grom: blank(),
    // At home: where he put the things of the old house, which of its walls he mended, what is left of his own ones.
    spots: {}, mended: [], ruins: [],
    count: {}, base: {}, step: 0, sound: { music: 0.7, sfx: 0.9 },
  };
}
// Returns how many did not fit. w: how much of it is left, or what it has of its own besides, see ownOf() in gunmods.js.
export function put(list, limit, k, n = 1, w) {
  const m = max(k);
  if (m > 1)
    for (let i = 0; i < limit && n; i++) {
      const o = list[i];
      if (o?.k !== k || o.n >= m) continue;
      const add = Math.min(n, m - o.n);
      o.n += add;
      n -= add;
    }
  for (let i = 0; i < limit && n; i++) {
    if (list[i]) continue;
    const add = Math.min(n, m);
    list[i] = make(k, add);
    withOwn(list[i], w);
    n -= add;
  }
  return n;
}
export const give = (s, k, n = 1, w) => put(s.bag, slotCount(s), k, n, w);
export const sumOf = (list, k) => list.reduce((a, o) => a + (o?.k === k ? o.n : 0), 0);
// At home everything is at hand: the storehouse first, then what he carries.
export function stores(s) {
  // The boot of the old car as well, as soon as he has looked into it: what lies there he has.
  return s.zone ? [s.bag] : [s.chest, s.bag, ...s.built.filter((o) => o.store).map((o) => o.store), ...(runs(s) || s.count?.["open:truck"] ? [s.truck] : [])];
}
export const count = (s, k) => stores(s).reduce((a, l) => a + sumOf(l, k), 0);
// worn: here is noted how much is left of what was taken, if it is not new, for whoever may have to give it back.
export function take(s, k, n, worn) {
  if (count(s, k) < n) return false;
  pull(stores(s), k, n, worn);
  return true;
}
// So many of a thing out of these lists, from the end of each. Of what wears the worst one goes first: whoever makes something out of his
// old jeans wants to keep the new ones.
export function pull(lists, k, n, worn) {
  const from = lists.flatMap((list) => list.map((o, i) => (o?.k === k ? [list, i] : null)).filter(Boolean).reverse());
  if (ITEMS[k]?.wear) from.sort(([a, i], [b, j]) => leftOf(a[i]) - leftOf(b[j]));
  for (const [list, i] of from) {
    if (n <= 0) break;
    const cut = Math.min(n, list[i].n);
    n -= cut;
    if (worn && leftOf(list[i]) < 1) worn[k] = Math.min(worn[k] ?? Infinity, list[i].w);
    if (!(list[i].n -= cut)) list[i] = null;
  }
  return n;
}
export const missing = (s, cost) => Object.entries(cost).filter(([k, n]) => count(s, k) < n).map(([k, n]) => [k, n - count(s, k)]);
export function shift(from, i, to, j) {
  const a = from[i], b = to[j];
  if (!a || (from === to && i === j)) return false;
  if (b && b.k === a.k && max(a.k) > 1) {
    const add = Math.min(a.n, max(a.k) - b.n);
    if (!add) return false;
    b.n += add;
    a.n -= add;
    if (!a.n) from[i] = null;
  } else [from[i], to[j]] = [b || null, a];
  return true;
}
export function split(list, limit, i) {
  const at = list.findIndex((o, j) => !o && j < limit);
  if (!list[i] || list[i].n < 2 || at < 0) return false;
  const n = Math.floor(list[i].n / 2);
  list[i].n -= n;
  list[at] = make(list[i].k, n);
  return true;
}
export function tidy(list, limit) {
  const order = Object.keys(ITEMS), old = list.slice(0, limit).filter(Boolean);
  old.sort((a, b) => order.indexOf(a.k) - order.indexOf(b.k));
  for (let i = 0; i < limit; i++) list[i] = null;
  for (const o of old) put(list, limit, o.k, o.n, ownOf(o));
}
// Moves everything that fits. True when the source is empty afterwards.
export function pour(from, fromLimit, to, toLimit, keep) {
  let clean = true;
  for (let i = 0; i < fromLimit; i++) {
    const o = from[i];
    if (!o || keep?.(o)) continue;
    const rest = put(to, toLimit, o.k, o.n, ownOf(o));
    from[i] = rest ? { ...o, n: rest } : null;
    if (rest) clean = false;
  }
  return clean;
}
export const slotOf = (k) => ITEMS[k].slot || (ITEMS[k].quick ? "quick" : null);
// Where it goes when nobody says so: clothes and the knife have one place each, what he fights and heals himself with goes into one of his hands.
export const placeFor = (s, k) => (!slotOf(k) ? null : kindOf(k) ? handFor(s, k) : slotOf(k)) || null;
// Could it lie there? Both his hands take anything he can use, and so does the third place as soon as he has learnt it, see inhand.js.
export const suits = (s, p, k) => (HANDS.includes(p) ? takes(s, p, k) : slotOf(k) === p);
// It changes places with what lies there. list may be what he has on him. to: into which place.
export function equip(s, list, i, to) {
  const o = list[i], slot = o && (to || placeFor(s, o.k));
  if (!slot || !suits(s, slot, o.k) || (list === s.gear && i === slot)) return false;
  const old = s.gear[slot];
  // A smaller backpack must not swallow what lies in the last rows.
  if (slot === "back" && s.bag.slice(POCKETS + packSize(s, o)).some(Boolean)) return false;
  if (HANDS.includes(slot) && old?.k === o.k && max(o.k) > 1) {
    const add = Math.min(o.n, max(o.k) - old.n);
    old.n += add;
    o.n -= add;
    if (!o.n) list[i] = null;
    return add > 0;
  }
  s.gear[slot] = o;
  list[i] = old || null;
  return true;
}
// From one hand into the other one: both things change their places, and more of the same goes on top.
export function pass(s, from, to) {
  const o = s.gear[from];
  return !!o && from !== to && suits(s, to, o.k) && (!s.gear[to] || suits(s, from, s.gear[to].k)) && equip(s, s.gear, from, to);
}
export const isCure = (o) => !!ITEMS[o?.k]?.quick;
// What heals him on the way: in one of his hands, or else the first of it in his pockets and his backpack. [the list, the place].
export const remedy = (s) => { const p = HANDS.find((v) => isCure(s.gear[v])), i = s.bag.findIndex(isCure); return p ? [s.gear, p] : i < 0 ? null : [s.bag, i]; };
// What he can heal himself with in the middle of everything: only what is at hand, or with quick hands also what is in his backpack.
export const balmAt = (s) => { const at = remedy(s); return at && (at[0] === s.gear || reaches(s)) ? at : null; };
// How good a piece of clothing is: what it holds off, and of two of a kind the one that is more whole.
export const warmth = (o) => (ITEMS[o?.k]?.def || 0) + 0.9 * leftOf(o);
// Puts on the best of what hangs in the storehouse or lies in the backpack. What he wore before takes its place there.
export function dress(s) {
  const def = warmth;
  let n = 0;
  for (const slot of ["head", "body", "legs", "feet"]) {
    let from = null, best = -1;
    for (const list of [s.chest, s.bag]) list.forEach((o, i) => { if (o && ITEMS[o.k].slot === slot && def(o) > def(from ? from[best] : s.gear[slot])) { from = list; best = i; } });
    if (from && equip(s, from, best)) n++;
  }
  return n;
}
export function unequip(s, slot, list = s.bag, j) {
  const o = s.gear[slot];
  if (!o) return false;
  if (slot === "back" && s.bag.slice(POCKETS).some(Boolean)) return false;
  const limit = list !== s.bag ? list.length : slot === "back" ? POCKETS : slotCount(s);
  const at = j !== undefined && j < limit && !list[j] ? j : list.findIndex((v, i) => !v && i < limit);
  if (at < 0) return false;
  list[at] = o;
  s.gear[slot] = null;
  return true;
}
// A dish that still works, or null.
export const buffed = (s, k) => (s.buff && s.buff.until > s.time && (!k || s.buff.k === k) ? s.buff : null);
// How long it still works, in words.
export const lasts = (s) => { const t = Math.max(0, s.buff.until - s.time); return t > 59 ? Math.ceil(t / 60) + " мин" : Math.ceil(t) + " с"; };
export function feast(s, k) {
  const it = ITEMS[k];
  if (it.buff) s.buff = { k: it.buff, from: k, until: s.time + it.long };
}
// Food and water are his strength. A roll takes some of both, a little more of the water.
export const rollCost = (s) => { const k = rollPrice(s); return { water: 4 * k, food: 2 * k }; };
// What he has too little of for a roll. He sees whole numbers, rounded up, so the last sip counts as well.
export const weak = (s) => Object.entries(rollCost(s)).filter(([k, n]) => Math.ceil(s[k]) < n).map(([k]) => k);
export function tire(s) {
  if (weak(s).length) return false;
  for (const [k, n] of Object.entries(rollCost(s))) s[k] = Math.max(0, s[k] - n);
  return true;
}
// Out of a hundred, so much of a wound never arrives: clothes, armour and a good meal.
export const guard = (s) => Math.round(100 - (100 - defence(s)) * (buffed(s, "hard") ? 0.8 : 1));
export const defence = (s) => { const all = Object.entries(s.gear).map(([slot, o]) => (HANDS.includes(slot) ? {} : ITEMS[o?.k] || {})); return Math.min(Math.max(70, ...all.map((it) => it.cap || 0)), all.reduce((a, it) => a + (it.def || 0), 0)); };
// What a level costs. Every next one costs more: 80 on the first, 300 on the fifth, 800 on the tenth, 2550 on the twentieth.
export const needOf = (l) => 80 + 35 * (l - 1) + 5 * (l - 1) ** 2;
export const level = (s) => {
  let l = 1, xp = s.xp;
  while (l < TOP && xp >= needOf(l)) xp -= needOf(l++);
  return { l, xp: Math.min(xp, needOf(l)), need: needOf(l) };
};
// What a thing heals. A healthy hero gets more out of bandages.
export const cureOf = heals;
export const maxHp = (s) => life(s) + (buffed(s, "tough") ? 30 : 0) + (s.estate ? HEARTS[s.estate.house] || 0 : s.home?.grade ? HEARTY : 0);
// What the house gives him by its levels, see estate.js.
export const HEARTS = [0, 5, HEARTY, 25];
// Better ones do the same work: the one in his hand, else the first of them in the backpack. The saw stands last: its cuts
// are too good for a tree that the axe fells as well, so it goes into wood only when he holds it.
export const KIN = { axe: ["axe", "chainsaw"], pick: ["titanpick", "pick"],
  // What a rusty lock gives way to. A disc saw does as well, see below.
  lock: ["crowbar"] };
export function findTool(s, k) {
  const kin = KIN[k] || [k], bag = s.bag.slice(0, slotCount(s)), near = [...inHands(s), ...bag], own = inHands(s).find((o) => kin.includes(o.k));
  if (own) return own;
  for (const q of kin) { const o = near.find((v) => v?.k === q); if (o) return o; }
  // The saw is no weapon. Without a disc it cuts nothing.
  if (k === "lock" && near.some((o) => o?.k === "disc")) return near.find((o) => o?.k === "cutter") || null;
  return null;
}
// In the hands of a master tools, blades and clothes last longer: so often they take no wear at all.
export const spared = (s) => solid(s) > 1 && Math.random() < 1 - 1 / solid(s);
// Tools and blades he can only mend with a trained hand, clothes and armour anybody can.
export const canMend = (s, o) => !!FIXES[o?.k] && (WEARS.includes(ITEMS[o.k].slot) || rank(s, "smith") >= MENDS);
export function mend(s, o) {
  if (!canMend(s, o) || o.w >= ITEMS[o.k].wear || missing(s, FIXES[o.k]).length) return false;
  for (const [k, n] of Object.entries(FIXES[o.k])) take(s, k, n);
  o.w = ITEMS[o.k].wear;
  return true;
}
// Uses the tool once and removes it when it breaks. Returns true on a break. n: how much of it that takes.
export function wearOut(s, item, n = 1) {
  if (!item || spared(s) || (item.w -= n) > 0) return false;
  const hand = HANDS.find((p) => s.gear[p] === item);
  if (hand) s.gear[hand] = null;
  else s.bag[s.bag.indexOf(item)] = null;
  return true;
}

// Campaign.
const some = (s, fits) => Object.keys(s.folk || {}).some(fits);
export const WITH = {
  out: (s) => !!s.follow || some(s, () => true) || Object.keys(s.count).some((k) => k.startsWith("out:")),
  home: (s) => some(s, () => true),
  place: (s) => some(s, (k) => !guest(s, k)),
  // Whoever has no station yet cannot be given anything to do.
  order: (s) => s.count["once:order"] > 0 || !some(s, (k) => lives(s, k) && !!built(s, FOLK[k].at)),
  mechanic: (s) => met(s, "mechanic"),
};
const roadOf = (task) => (task.key.startsWith("clear:") && ROADS[task.key.slice(6)]) || null;
export const progress = (s, task) => {
  const road = roadOf(task);
  // How many of those on a road are gone.
  if (road) return total(road) - left(s, road).reduce((a, b) => a + b, 0);
  // Parts of the bicycle count wherever they lie, also on its stand, and as soon as it stands he has them all.
  if (task.key.startsWith("own:")) { const k = task.key.slice(4); return built(s, "bike") ? task.n : Math.min(task.n, own(s, k) + on(s, "bike", k)); }
  // The same for the small parts of the motorcycle, all kinds together.
  if (task.key.startsWith("bits:")) return Math.min(task.n, gathered(s, task.key.slice(5)));
  // The frame is up: from now on the rest can go on it.
  if (task.key.startsWith("rig:")) return Math.min(task.n, on(s, "bike", task.key.slice(4)));
  // The first human being: he is free, he is at home, he has a place of his own, he has something to do.
  if (task.key.startsWith("with:")) return WITH[task.key.slice(5)](s) ? task.n : 0;
  // A mended wall of the house is as strong as it gets.
  return Math.min(task.n, (s.count[task.key] || 0) - (task.fresh ? s.base[task.key] || 0 : 0) + (task.key === "up" ? s.mended?.length || 0 : 0));
};
// The same for his eyes: so many of so many, nothing where one is all there is to do, and of a road only how far it is cleared. p: how
// far he is, where somebody knows better.
export const howFar = (s, task, gap = "/", p = Math.max(0, progress(s, task))) => (task.key === "build:moto" ? (p ? "" : percent(s, "moto") + "%") : roadOf(task) ? (p >= task.n ? 100 : cleared(s, roadOf(task))) + "%" : task.n > 1 ? p + gap + task.n : "");
export const current = (s) => STEPS[s.step] || null;
export function note(s, key, n = 1) {
  s.count[key] = (s.count[key] || 0) + n;
}
export function advance(s) {
  const step = current(s);
  if (!step || step.tasks.some((task) => progress(s, task) < task.n)) return false;
  s.step++;
  s.base = {};
  // had: what he has done long before is not shown to him as a task.
  for (const task of current(s)?.tasks || []) if (task.fresh || (task.had && progress(s, task) >= task.n)) s.base[task.key] = s.count[task.key] || 0;
  return true;
}

// He has died. out: not at home, that is on a map or on the way through the fog. Then everything in his backpack is gone but for what
// nobody finds twice, see STAYS in data.js. What he has in his hands and on himself stays, and what lies in the box of whatever he has
// come on is not in the backpack. At home he loses nothing. Returns what is gone: [thing, how many]. It is not gone for good: it lies
// where he fell, and the backpack itself with it, see fallen.js. at: where on a road that was.
export function afterDeath(s, out = !!s.zone, at = null) {
  const lost = {}, fell = [];
  if (out) s.bag.forEach((o, i) => {
    if (!o || STAYS.includes(o.k)) return;
    lost[o.k] = (lost[o.k] || 0) + o.n;
    fell.push(o);
    s.bag[i] = null;
  });
  const shelf = (o) => { let { n } = o; while ((n = put(s.chest, s.chest.length, o.k, n, ownOf(o))) > 0) s.chest.push(null); };
  if (out) lose(s, fell, at).forEach(shelf);
  // Without a backpack he has his pockets only: what stays with him goes there.
  s.bag.forEach((o, i) => { if (!o || i < slotCount(s)) return; s.bag[i] = null; const n = put(s.bag, slotCount(s), o.k, o.n, ownOf(o)); if (n) shelf({ ...o, n }); });
  s.hp = Math.round(maxHp(s) * 0.7);
  s.food = Math.max(s.food, 45);
  s.water = Math.max(s.water, 45);
  s.follow = null;
  s.l = 0;
  s.open = {};
  return Object.entries(lost);
}

// In a settlement one of the big buildings does the work of an old station: whoever asks for the furnace gets the smeltery.
export const built = (s, t) => (t === "house" ? s.home : s.built.find((b) => b.t === t) || (STANDS[t] && s.built.find((b) => b.t === STANDS[t][0]))) || null;
export const replaced = (s, t) => s.built.some((b) => BUILDS[b.t]?.instead?.includes(t));
// Of some things there is only one, of the beds there are four at most. What a big building has taken the place of is not
// needed again.
export const enough = (s, t) => { const { once, most } = BUILDS[t], n = s.built.filter((b) => b.t === t).length; return n >= (once ? 1 : most || Infinity) || replaced(s, t); };
// Stations keep their level in "grade", like walls do.
export const levelOf = (s, t) => { const b = built(s, t); return (b?.grade || 0) + (b && b.t !== t && STANDS[t] ? STANDS[t][1] : 1); };
export const nextLevel = (b) => LEVELS[b?.t]?.[b.grade || 0] || null;
export const canRaise = (s, b) => { const n = nextLevel(b); return !!n && (!n.who || lives(s, n.who)) && !missing(s, n.cost).length; };
export function raise(s, b) {
  if (!canRaise(s, b)) return false;
  for (const [k, n] of Object.entries(nextLevel(b).cost)) take(s, k, n);
  b.grade = (b.grade || 0) + 1;
  // His walls and gates profit from a strong house at once, and so does he.
  if (b.t === "house" && b.grade === 1) { for (const v of s.built) if (isFort(v)) v.hp = Math.min(fortHp(v, s), +(v.hp * STURDY).toFixed(2)); s.hp += HEARTY; }
  return true;
}
// Is the station for this recipe there and good enough?
// The stove belongs to the house, everything else has to be built.
export const staffed = (s, r) => (!r.who || lives(s, r.who)) && (!r.at || r.at === "stove" || (!!built(s, r.at) && levelOf(s, r.at) >= (r.lvl || 1)));
// The side lines run beside the campaign and are read from the state, so any save can join: the people, see people.js,
// and the closed doors.
// The story is about the first human being right now: then he is told of him there, and not a second time beside it.
export const voiced = (s) => { const c = STEPS[s.step]?.chapter; return c !== undefined && c === STEPS.find((v) => v.tasks[0].key === "with:out").chapter; };
// What he has gathered and made alone until somebody came to help, for the card at the end of the first part.
export const alone = (s) => [["log", ["log", "birchlog"]], ["stone", ["stone"]], ["iron", ["iron", "copper", "coal"]], ["ingot"], ["plank"]].map(([k, from]) => [k, from ? from.reduce((a, v) => a + (s.count["get:" + v] || 0), 0) : s.count["craft:" + k] || 0]).filter(([, n]) => n > 0);
// Which of the lines belongs to which place, by the first word of its goal.
const HERE = { 7: "bunker", 8: "city", 12: "air" };
const about = (s, list) => (HERE[s.zone] && list.find((e) => String(e.goal || "").startsWith(HERE[s.zone] + ":"))) || null;
export const hereOf = (s) => about(s, errands(s));
export const errands = (s) => { const own = voiced(s), list = [ride(s), works(s), ...lines(s), burglarLine(s), below(s), shopping(s), flight(s), posts(s)].filter((e) => e && !(own && (e.spot || ["tent", "crowbar", "order"].includes(e.id)))); // Far out his mind is with the place he is in: its own line comes first, then the others from the last to the first.
  const mine = about(s, list), last = !list.length && !current(s) && manor(s);
  return last ? [last] : mine ? [mine, ...list.filter((e) => e !== mine).reverse()] : s.zone > 3 ? list.reverse() : list; };
// The one that is followed: a tap on the list goes through all of them.
// Whoever walks at his side comes first: until he is home, there is no way to any other place.
export function errand(s) { const all = errands(s); return (s.follow && all.find((e) => e.who === s.follow.k)) || all.find((e) => e.line === s.track) || all[0] || null; }
// How to get behind boards and grilles.
function burglarLine(s) {
  // What lies at home counts wherever he is.
  const line = "town", title = "Закрытые двери", made = (k) => s.count["craft:" + k], have = (k) => count({ ...s, zone: 0 }, k);
  // As long as the town is closed, the doors of the farm have to do. Before that there are none.
  if (!built(s, "furnace") || !(built(s, "moto") || runs(s)) || lockOf(s, 4)) return null;
  const near = !!lockOf(s, 5), door = near ? "door:4" : "door:5", where = near ? "на ферме" : "в городке";
  if (!made("crowbar") && !s.count.pry && !findTool(s, "crowbar") && !have("crowbar")) return { line, title, id: "crowbar", text: "Выковать лом на верстаке", goal: "craft:crowbar" };
  if (!s.count.pry) return { line, title, id: "pry", text: "Вскрыть ломом дверь " + where, goal: door };
  if (!made("cutter") && !have("cutter")) { const p = ["motor", "battery", "disc"].filter((k) => have(k) >= RECIPES.cutter.cost[k]).length; return { line, title, id: "cutter", text: "Собрать дисковую пилу, найти детали", p, n: 3, goal: "craft:cutter" }; }
  if (rank(s, "lock") < HEAVY) return { line, title, id: "train", text: "Прокачать навык «Взломщик»", p: rank(s, "lock"), n: HEAVY, goal: "skill:lock" };
  return s.count.saw ? null : { line, title, id: "saw", text: "Распилить решётку " + where, goal: door };
}
export const gunsmithLine = (s) => line(s, "gunsmith");
// Fortifications.
export const isFort = (b) => !!b && FORT.includes(b.t);
export const fortHp = (b, s) => Math.round(GRADES[b.grade || 0].hp * (s.home?.grade ? STURDY : 1));
export function upgrade(s, b) {
  const next = GRADES[(b.grade || 0) + 1];
  if (!next || missing(s, next.cost).length) return false;
  for (const [k, n] of Object.entries(next.cost)) take(s, k, n);
  b.grade = (b.grade || 0) + 1;
  b.hp = fortHp(b, s);
  return true;
}
export function repair(s, b) {
  const { fix } = GRADES[b.grade || 0];
  if (b.hp >= fortHp(b, s) || missing(s, fix).length) return false;
  for (const [k, n] of Object.entries(fix)) take(s, k, n);
  b.hp = fortHp(b, s);
  return true;
}
// Every shot takes one from the gun in front, a miss too, but for those a trained shooter saves. True when that was the last one: then
// the gun has jammed and stays his, see gunmods.js. Only what he has nailed together himself is gone.
export function spend(s) {
  const p = gunPlace(s), g = s.gear[p];
  if (!g || g.w <= 0 || spares(s) || --g.w > 0) return false;
  g.w = 0;
  if (!stays(g.k)) s.gear[p] = null;
  return true;
}
// Whatever a save says about the yard, only what makes sense is used.
function yard(s) {
  const fine = (...v) => v.every(Number.isFinite), list = (v) => (Array.isArray(v) ? v : []);
  s.spots = Object.fromEntries(Object.entries(s.spots || {}).filter(([, v]) => list(v).length === 3 && fine(...v) && Math.max(Math.abs(v[0]), Math.abs(v[1])) < (s.town ? 24.5 : 21)));
  s.mended = list(s.mended).filter((k) => typeof k === "string");
  s.ruins = list(s.ruins).filter((q) => FORT.includes(q?.t) && fine(q.x, q.z, q.rot));
  s.sheath = ITEMS[s.sheath]?.slot === "weapon" ? s.sheath : null;
  s.home = { t: "house", grade: Math.min(LEVELS.house.length, Math.max(0, Math.floor(+s.home?.grade) || 0)) };
  return s;
}
// Levels were cheaper once. A game from then keeps its level and how far it had come in it.
function repace(s) {
  if (s.pace === 2) return s;
  let l = 1, need = 80, xp = Math.max(0, +s.xp || 0);
  while (xp >= need && l < TOP) { xp -= need; l++; need += 35; }
  s.xp = Math.floor(Math.min(1, xp / need) * (needOf(l) - 1));
  for (let i = 1; i < l; i++) s.xp += needOf(i);
  s.pace = 2;
  return s;
}
// What he cut and picked is away for a while. Boxes are full again on the next trip.
const lucky = (k, at) => Math.sin(at * 999 + k.slice(2) * 77) > 0;
// slow: it takes its whole time, no luck helps.
export function gone(s, id, grows, slow) {
  s.taken[id] = grows || !s.zone ? s.time : -1e9;
  while (slow && lucky(id, s.taken[id])) s.taken[id] += 0.0007;
  delete s.rests[id];
}
// A box he looked into keeps what he leaves there: neither a run that is broken off nor a new start fills it again.
export function leaves(s, id, list) { s.rests[id] = list; }
// On arrival enemies and boxes are back. Of what grows half is back by luck, the rest takes its time. The luck of a
// tree is settled when it falls, so going in and out again does not help.
export function regrow(s, zone) {
  for (const k of Object.keys(s.rests)) if (k.startsWith(zone + ":")) delete s.rests[k];
  if (zone) for (const [k, at] of Object.entries(s.taken)) if (k.startsWith(zone + ":") && (s.time - at > REGROW || lucky(k, at))) delete s.taken[k];
}
// Saves from before the furnace: their step numbers point into the old story.
function retell(s) {
  const from = s.story, clear = STEPS.findIndex((v) => v.tasks[0].key === "clear:bor"), wheels = STEPS.findIndex((v) => v.tasks[0].key === "own:bikeframe");
  if (from === 3 && s.cleared && s.rides) return lonely(s);
  if (from !== 2 && from !== 3) first(s);
  // The number stays what the version before knows, so that it could still open this game.
  s.story = 3;
  // The knife and the box behind the field came in between.
  if (from !== 3) { if (s.step >= 13) s.step += 2; else if (s.step === 12) s.step = 13; }
  // And later the task to clear the first road.
  if (!s.cleared && s.step >= clear) s.step++;
  // And the chapter about the bicycle: two steps before the one about the depot.
  if (s.step >= wheels) s.step += 2;
  Object.assign(s, { cleared: 1, rides: 1 });
  for (const task of STEPS[s.step]?.tasks || []) if ((task.fresh || (task.had && progress(s, task) >= task.n)) && s.base[task.key] === undefined) s.base[task.key] = s.count[task.key] || 0;
  return lonely(s);
}
// From before the game had a part in which he is alone: the voice from the depot came in behind the bicycle, the motorcycle and
// the mechanic before the fortress. Whoever has somebody at home already has that behind him.
function lonely(s) {
  if (s.parts) return s;
  const at = (key) => STEPS.findIndex((v) => v.tasks[0].key === key), voice = at("craft:crowbar"), boss = at("kill:boss"), motor = at("bits:moto"), fort = at("build:fort"), more = boss - voice, two = fort - motor;
  s.parts = 1;
  widened(s);
  if (s.step >= motor - more) s.step += more + two;
  else if (s.step > voice || (s.step === voice && WITH.home(s))) s.step += more;
  return s;
}
// The sword of titanium has become a hammer: nobody fights the dead with a sword.
function reforge(s) {
  const lists = [s.bag, s.chest, s.truck, s.gift, s.closet, ...(Array.isArray(s.built) ? s.built : []).flatMap((b) => [b?.store, b?.ready]), ...Object.values(s.rests || {}), Object.values(s.gear || {})];
  for (const l of lists) if (Array.isArray(l)) for (const o of l) if (o?.k === "blade") { o.k = "sledge"; if (o.w > ITEMS.sledge.wear) o.w = ITEMS.sledge.wear; }
  return s;
}
function first(s) {
  if (s.step >= 21) { s.step = 23; s.won = false; s.base = {}; }
  else if (s.step === 20) s.step = 22;
  for (const b of s.built) if (isFort(b)) { b.grade = 0; b.hp = GRADES[0].hp; }
}
// Until 2027-01-02 a mast stood on the ridge: first a siren that called a horde to his house, then a radio station that called for help, and with
// that the story ended. Whoever has built it, or had just begun to, gets back what it has cost and is told so once. The story ends with the
// fence now, and no attack goes on. Called before rearm(): that throws away every station nobody knows any more.
const MAST = { siren: { ingot: 2, copperbar: 1, tape: 1 }, radio: { chip: 3, ingot: 4, bolts: 4, tape: 2 } };
function lowered(s) {
  const level = Math.max(+s.estate?.mast || 0, s.site?.id === "mast" ? +s.site.to || 0 : 0), built = Array.isArray(s.built) ? s.built : [], back = Object.entries(MAST).filter(([t], i) => level > i || built.some((b) => b?.t === t)).flatMap(([, cost]) => Object.entries(cost));
  for (const [k, n] of back) for (let rest = n; (rest = put(s.chest, s.chest.length, k, rest)) > 0; ) s.chest.push(null);
  if (back.length) s.news = { ...s.news, mast: true };
  // Five more steps came behind the fence, from the 43rd on: whoever stood in one of them is through with the story.
  if ("wave" in s && s.step >= 43) Object.assign(s, { step: 43, base: {} });
  // He has read how it ends already.
  if (s.won) s.count["told:end"] = 1;
  // The dead at his house stay as strong as they were after so many hordes.
  if (s.hordes > 0) { s.siege = { ...s.siege, won: s.hordes * STEP }; if (s.village) delete s.village.won; }
  for (const k of Object.keys(s.count)) if (/(^|\d)(build:siren|build:radio|horde|signal|wave)$/.test(k)) delete s.count[k];
  for (const k of ["wave", "raid", "hordes", "won"]) delete s[k];
  return s;
}

// The first edition kept totals in inv. Its loot moves into the storehouse.
export function migrate(old) {
  const s = fresh(), names = { tree: "log", stone: "stone", berry: "berry", scrap: "iron", cache: "chip", med: "med", axe: "axe", pick: "pick", spear: "spear", armor: "vest" };
  s.xp = old.xp || 0;
  s.kills = old.kills || 0;
  s.hp = maxHp(s);
  const refund = { bench: { log: 6, stone: 4 }, radio: { iron: 8, chip: 3, log: 5 }, wall: { log: 3 }, floor: { log: 2 } };
  const drop = (k, n) => {
    while ((n = put(s.chest, s.chest.length, k, n))) s.chest.push(null, null, null, null, null);
  };
  for (const [k, n] of Object.entries(old.inv || {})) if (names[k] && n > 0) drop(names[k], n);
  for (const o of old.built || []) for (const [k, n] of Object.entries(refund[o.t] || {})) drop(k, n);
  return s;
}
// The backpacks hold less than they did once. What lies in the rows that are gone goes where there is still room in it, and the
// rest to the shelves at home, wherever he is: nothing is lost, and he is told so once.
function fit(s) {
  const over = s.bag.slice(slotCount(s)).filter(Boolean);
  if (!over.length || !Array.isArray(s.chest)) return s;
  s.bag.fill(null, slotCount(s));
  for (const o of over) { let n = put(s.bag, slotCount(s), o.k, o.n, ownOf(o)); while (n > 0 && (n = put(s.chest, s.chest.length, o.k, n, ownOf(o))) > 0) s.chest.push(null); }
  s.news = { ...s.news, pack: true };
  return s;
}
// From before both hands took anything and the third place had to be learnt: what lies there without that goes into a hand that is free, or else
// into the backpack, or home when there is no room in it. The same for what nobody holds in his hands any more. He is told so once.
function regrip(s) {
  for (const p of HANDS) {
    const o = s.gear[p];
    if (!o || !ITEMS[o.k] || takes(s, p, o.k)) continue;
    s.gear[p] = null;
    const to = freeFor(s, o.k), single = max(o.k) < 2, at = single ? s.bag.findIndex((v, i) => !v && i < slotCount(s)) : -1;
    if (to && !s.gear[to]) { s.gear[to] = o; continue; }
    let n = at < 0 ? put(s.bag, slotCount(s), o.k, o.n, ownOf(o)) : 0;
    if (at >= 0) s.bag[at] = o;
    s.news = { ...s.news, hands: [o.k, n ? "home" : "bag"] };
    while (n > 0 && (n = put(s.chest, s.chest.length, o.k, n, ownOf(o))) > 0) s.chest.push(null);
  }
  return s;
}
// From before the skills were eight, each with one promise that he feels: what he had learnt comes back as points, once, and he is told so.
function retrain(s) {
  if (s.learns === 2) return s;
  if (Object.values(s.skills && typeof s.skills === "object" ? s.skills : {}).some((n) => n > 0)) s.news = { ...s.news, skills: true };
  return Object.assign(s, { skills: {}, learns: 2 });
}
export function restore(raw, oldRaw) {
  try {
    // Nothing of it is believed: it may come from anybody, see honest.js.
    const s = honest(JSON.parse(raw));
    if (s?.v === 2 && Array.isArray(s.bag)) {
      const base = fresh();
      // From before there was a carpenter: he is told once that somebody can be found.
      if (!s.home && s.count?.["open:chest"]) s.news = { ...s.news, folk: true };
      // From before the freed ones talked and fought: who is on his way goes on, and tells who he is at home, as it was then.
      // What was his has been given away. Whoever has heard of somebody and has not got everybody home is told what is new.
      if (!s.allied) {
        if (s.follow) { Object.assign(s.follow, { met: 0, go: 1 }); s.count["way:" + s.follow.k] = 1; }
        for (const k of Object.keys(FOLK)) if ((s.count?.["out:" + k] || s.folk?.[k]) && !(s.follow?.k === k && s.follow.own)) s.count["own:" + k] = 1;
        // Who was lost on the way waits at his open door.
        for (const k of Object.keys(FOLK)) if (s.count?.["out:" + k] && !s.folk?.[k] && s.follow?.k !== k) s.count["way:" + k] = 1;
        if (Object.keys(s.count || {}).some((k) => /^call/.test(k)) && Object.keys(FOLK).some((k) => !s.folk?.[k] && s.follow?.k !== k)) s.news = { ...s.news, allies: true };
        s.allied = 1;
      }
      // From before there was a combine on the farm: he is told once, as soon as somebody can be heard from there.
      // Only a game from before the combine: who sits where is drawn since then, and the cab may well be empty.
      if (!s.parts && s.cast && Object.keys(s.cast).length > 2 && !s.cast.cab) s.news = { ...s.news, horn: true };
      // From before cars were things: once he is told what has become of the pickup in his yard.
      if (!s.autos) { if (s.trips) s.news = { ...s.news, car: true }; s.autos = 1; }
      // From before metal and boards had a game of their own: whoever has made some is told once.
      if (!s.crafts) { if (s.count?.["craft:ingot"] || s.count?.["craft:plank"]) s.news = { ...s.news, crafts: true }; s.crafts = 1; }
      // From before motorcycle and car had nodes: he may have to be told, see rigged() in rig.js.
      s.nodes ??= 0;
      // From before the roll had to be learnt: whoever has used it is told once.
      if (!s.rolls) { if (s.count?.roll > 0) s.news = { ...s.news, roll: true }; s.rolls = 1; }
      // From before a gun could be made better at the bench: whoever has such a bench is told once.
      if (!s.tunes) { if (s.built?.some((b) => b?.t === "gunbench" || b?.t === "smithy")) s.news = { ...s.news, tune: true }; s.tunes = 1; }
      // From before he could really die out there: he is told once what it costs him now.
      if (!s.mortal) { if (s.trips) s.news = { ...s.news, death: true }; s.mortal = 1; }
      // From before the wide fields: once, everybody on the roads has come back.
      if (s.fog !== 2 && returned(s)) s.news = { ...s.news, fog: true };
      // From before the district was as wide as it is now, and a blueprint was one whole sheet.
      if (!s.parts && s.trips) s.news = { ...s.news, district: true };
      // A place this version does not know: start at home.
      if (!ZONES[s.zone]) Object.assign(s, { zone: 0, x: base.x, z: base.z, l: 0 });
      while (s.bag.length < base.bag.length) s.bag.push(null);
      return settleFallen(check(settleIn(handy(recall(settleWild(rigged(saddle(revive(settled(gather(rekindle(yard(regrip(rearm(repace(lowered(retell(reforge(fit(retrain({ ...base, estate: undefined, story: 1, cleared: 0, rides: 0, parts: 0, plans: null, cycle: null, rig: null, pace: 1, arms: 1, learns: 1, tenth: 0, ...s, gear: { ...base.gear, ...s.gear }, sound: { ...base.sound, ...s.sound } })))))), { put, slotCount })))))))))))))));
    }
  } catch { /* A damaged save starts a new game. */ }
  try {
    const old = harmless(JSON.parse(oldRaw));
    if (old?.inv) return check(settleIn({ ...migrate(old), estate: undefined }));
  } catch { /* Same here. */ }
  return fresh();
}
// The player asked to begin again, twice: when the road through the field came into the story, and when the game got a beginning in
// which he is alone. Saves from before are put aside once. begun: how often he has begun.
const BEGUN = 2;
export const outdated = (raw) => { try { const s = JSON.parse(raw); return !!s && (s.story !== 3 || s.begun !== BEGUN); } catch { return false; } };
// Of some things one is enough.
export const hasOne = (s, k) => { const w = ITEMS[k]?.one; return !!w && (count({ ...s, zone: 0 }, k) > 0 || Object.values(s.gear).some((o) => o?.k === k) || (typeof w === "string" && (s.rig?.[w]?.[k] > 0 || (s.built || []).some((b) => b.t === w)))); };
