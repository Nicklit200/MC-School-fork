// Bicycle, motorcycle and car are no recipes: at home each of them has its place, and he puts it together himself. The
// bicycle part by part. Motorcycle and car node by node, see nodes.js: each node takes many small parts, any number at any time, and
// what is on stays on. What belongs to each of them, what is on already, what he can put on right now, and where the rest is to be had.
// Rules and words without a screen, so that tests can cover them. The large picture: rigview.js, how far it is in the yard:
// rigstand.js. What is complete on the car stands in its own book, s.grom.on, see grom.js.
import { BUILDS, FROM, ITEMS, RECIPES, STEPS } from "./data.js";
import { built } from "./inventory.js";
import { FRAME, NEAR, awaits, bike, lack, lists, moto, owed, own, seeks } from "./cycle.js";
import { barred, fitted, isOn, runs } from "./grom.js";
import { NODES, SMALL, nodesOf, total } from "./nodes.js";
import { arrange } from "./stock.js";

// ---------- what belongs to it ----------
// first: nothing holds without it. at: what has to stand at home before there is a stand for it. rare: what he has to find.
export const RIG = {
  bike: { first: "bikeframe", at: "bench", name: "Велосипед", make: "Собирать велосипед", rare: ["bikeframe", "wheel", "chain", "bikebar", "bikeseat"] },
  moto: { first: "", at: "garage", name: "Мотоцикл", make: "Собирать мотоцикл", rare: [] },
  grom: { first: "", at: "carbay", name: "«Гром»", make: "Собирать «Гром»", rare: [] },
};
export const KINDS = Object.keys(RIG);
export const has = (k) => Object.hasOwn(RIG, k);
// Is it put together from nodes?
export const noded = (k) => Object.hasOwn(NODES, k);
// The things in the order in which their signs stand below the picture, and how many of each it takes: of motorcycle and car the sum of all nodes.
export const needs = (k) => (noded(k) ? total(k) : BUILDS[k].cost);
export const list = (k) => Object.keys(needs(k));

// ---------- how far it is ----------
// It stands there and drives: then nothing of this is of any interest any more.
export const whole = (s, k) => (k === "grom" ? runs(s) : !!(k === "moto" ? moto(s) : bike(s)));
// So many of a thing are on it.
export const on = (s, k, p) => (whole(s, k) ? needs(k)[p] || 0 : noded(k) ? nodesOf(k).reduce((a, { id }) => a + into(s, k, id, p), 0) : Math.min(needs(k)[p] || 0, Math.max(0, Math.floor(+s.rig?.[k]?.[p]) || 0)));
// What has still to be put on, as a price.
export const rest = (s, k) => Object.fromEntries(list(k).map((p) => [p, needs(k)[p] - on(s, k, p)]).filter(([, n]) => n > 0));
// What he has neither on it nor anywhere at home or with him: [[thing, how many], ...]. For the recipe he has pinned to his screen.
export const missing = (s, k) => Object.entries(rest(s, k)).map(([p, n]) => [p, n - own(s, p)]).filter(([, n]) => n > 0);
// So many kinds of things are on it completely, and so many there are. Of motorcycle and car: so many nodes are complete.
export const done = (s, k) => (noded(k) ? nodesOf(k).filter(({ id }) => isIn(s, k, id)) : list(k).filter((p) => on(s, k, p) >= needs(k)[p])).length;
export const all = (k) => (noded(k) ? nodesOf(k) : list(k)).length;
export const full = (s, k) => done(s, k) === all(k);
export const progress = (s, k) => (noded(k) ? percent(s, k) + "%" : done(s, k) + " из " + all(k));
// Is there a stand for it at home? The car needs none, it stands in its room or where he has pushed it.
export const stands = (s, k) => k !== "grom" && !whole(s, k) && !!built(s, RIG[k].at);
// Can he put something on it at all: is there a stand, or is it the car, which is always there?
export const opens = (s, k) => has(k) && !s.zone && !s.wave && (k === "grom" ? !whole(s, k) : stands(s, k));

// ---------- the nodes ----------
// s.rig[k][node] is what is in it so far, { thing: how many }. A complete one is a number: 2, he has put it together from its parts, or 1,
// it was a whole one, with everything that belongs to it. So a whole engine has its carburettor on it. In older games there were only
// whole ones: whoever drives goes on driving.
export const nodeOf = (k, id) => nodesOf(k).find((v) => v.id === id);
const sum = (o) => Object.values(o).reduce((a, n) => a + n, 0), HEART = { moto: "block", grom: "v8" };
export const isIn = (s, k, id) => whole(s, k) || (k === "grom" ? isOn(s, id) : +s.rig?.[k]?.[id] > 0 || (id === "carb" && +s.rig?.[k]?.[HEART[k]] === 1));
// So many of a thing are in this node.
export const into = (s, k, id, p) => { const n = nodeOf(k, id).need[p] || 0; return isIn(s, k, id) ? n : Math.min(n, Math.max(0, Math.floor(+s.rig?.[k]?.[id]?.[p]) || 0)); };
export const size = (k, id) => sum(nodeOf(k, id).need);
export const filled = (s, k, id) => Object.keys(nodeOf(k, id).need).reduce((a, p) => a + into(s, k, id, p), 0);
// How far a node is, or all of it, from 0 to 1 and as he reads it: a hundred only when it is true.
export const share = (s, k, id) => (id ? filled(s, k, id) / size(k, id) : nodesOf(k).reduce((a, v) => a + filled(s, k, v.id), 0) / sum(needs(k)));
export const percent = (s, k, id) => { const u = share(s, k, id); return u >= 1 ? 100 : u > 0 ? Math.max(1, Math.floor(u * 100)) : 0; };
// So many of a thing that he has now would go into it.
export const fits = (s, k, id, p) => Math.min((nodeOf(k, id).need[p] || 0) - into(s, k, id, p), own(s, p));
// What he still lacks for this node, with all he has: [[thing, how many], ...].
export const lacks = (s, k, id) => Object.entries(nodeOf(k, id).need).map(([p, n]) => [p, n - into(s, k, id, p) - own(s, p)]).filter(([, n]) => n > 0);
// A whole big thing instead of its many small ones: a rare stroke of luck. How many of it make the whole node: of the wheels each one
// brings its share. The drawing of the engine is worth half of it.
export const BIG = { moto: { frame: { frame: 1 }, block: { block: 1 }, tyre: { tyre: 2 }, gastank: { gastank: 1 } }, grom: { bigwheel: { bigwheel: 4 }, v8: { v8: 1, plan: 2 }, radiator: { radiator: 1 }, gearbox: { gearbox: 1 }, pump: { pump: 1 } } };
export const bigs = (s, k, id) => (isIn(s, k, id) ? [] : Object.keys(BIG[k][id] || {}).filter((p) => own(s, p) > 0));
// Why he cannot work on it now, in a few words, or nothing: the car has to stand in its room.
export const bar = (s, k) => (s.zone ? "Собирать можно только дома" : s.wave ? "Сначала отбейте атаку" : k === "grom" ? barred(s, "small") : "");
// The nodes as their signs stand below the picture: nearest to its end first, those that are complete at the end.
export const order = (s, k) => nodesOf(k).map(({ id }, i) => ({ id, i, u: isIn(s, k, id) ? -1 : share(s, k, id) })).sort((a, b) => b.u - a.u || a.i - b.i).map(({ id }) => id);
// All he has for it: the next node he should fill, { id, big: [thing], parts: [[thing, how many]] }, or nothing. First whatever is
// whole, then the one that gets complete with it or nearest to that.
export function next(s, k) {
  if (whole(s, k)) return null;
  return nodesOf(k).filter(({ id }) => !isIn(s, k, id)).map(({ id, need }) => {
    const big = bigs(s, k, id), parts = Object.keys(need).map((p) => [p, fits(s, k, id, p)]).filter(([, n]) => n > 0);
    return { id, big, parts, left: big.some((p) => own(s, p) >= BIG[k][id][p]) ? -1 : 1 - share(s, k, id) - parts.reduce((a, [, n]) => a + n, 0) / size(k, id) };
  }).filter((q) => q.big.length || q.parts.length).sort((a, b) => a.left - b.left)[0] || null;
}
// So many pieces he has that would go on now. For motorcycle and car: { moto: n, grom: n }.
const loose = (s, k) => (whole(s, k) ? 0 : list(k).reduce((a, p) => a + have(s, k, p), 0) + nodesOf(k).reduce((a, { id }) => a + bigs(s, k, id).reduce((n, p) => n + own(s, p), 0), 0));
export const fitsNow = (s) => { const home = { ...s, zone: 0, wave: 0 }; return { moto: stands(home, "moto") ? loose(s, "moto") : 0, grom: !whole(s, "grom") && !bar(home, "grom") ? loose(s, "grom") : 0 }; };
// The node he is after: the one that lacks least, and of which something is still missing. Else the first that is not complete.
export function aim(s, k) {
  const open = nodesOf(k).filter(({ id }) => !isIn(s, k, id)), miss = ({ id }) => sum(Object.fromEntries(lacks(s, k, id))) / size(k, id);
  return (open.filter((v) => miss(v)).sort((a, b) => miss(a) - miss(b))[0] || open[0])?.id || null;
}
// So much of what is found for nothing else he has gathered for it, wherever it is by now. A whole big thing counts as what it brings.
export const gathered = (s, k) => SMALL.reduce((a, p) => a + Math.min(needs(k)[p] || 0, on(s, k, p) + (whole(s, k) ? 0 : own(s, p))), 0) + nodesOf(k).reduce((a, { id }) => a + bigs(s, k, id).reduce((n, p) => n + Math.min(own(s, p), BIG[k][id][p]) * Math.ceil(size(k, id) / BIG[k][id][p]), 0), 0);

// Something goes into a node: { thing: how many }. What is too much comes back: { thing: how many }. mark: what stands in the book once it is
// complete.
function add(s, k, id, more, mark = 2) {
  const { need } = nodeOf(k, id), had = Object.fromEntries(Object.keys(need).map((p) => [p, into(s, k, id, p)])), now = Object.fromEntries(Object.entries(need).map(([p, n]) => [p, Math.min(n, had[p] + (more[p] || 0))]).filter(([, n]) => n)), back = Object.fromEntries(Object.entries(more).map(([p, n]) => [p, had[p] + n - now[p]]).filter(([, n]) => n > 0)), book = ((s.rig ??= {})[k] ??= {});
  if (sum(now) < sum(need)) book[id] = now;
  else if (k === "grom") { delete book[id]; fitted(s, id, mark); } else book[id] = mark;
  if (!Object.keys(book).length) delete s.rig[k];
  return back;
}
// He puts so many of a thing into a node, or all that fits. where: the cell he took it from, see pull(). Returns how many went in.
export function fill(s, k, id, p, n = Infinity, where) {
  n = bar(s, k) || whole(s, k) ? 0 : Math.min(n, fits(s, k, id, p));
  if (!(n > 0)) return 0;
  pull(s, p, n, where);
  add(s, k, id, { [p]: n });
  arrange(s);
  return n;
}
// And a whole big thing. What was in the node already is his again. Returns that, or nothing when it cannot go in.
export function fillBig(s, k, id, p, where) {
  const n = BIG[k][id]?.[p];
  if (!n || bar(s, k) || !bigs(s, k, id).includes(p)) return null;
  pull(s, p, 1, where);
  if (p === "plan") s.grom.plans.push(1);
  const part = (v) => Object.fromEntries(Object.entries(nodeOf(k, v).need).map(([q, all]) => [q, Math.ceil(all / n)])), back = {};
  // The carburettor that sits on a whole engine makes the one he had begun superfluous.
  for (const v of n === 1 && id === HEART[k] && !isIn(s, k, "carb") ? ["carb", id] : [id]) for (const [q, m] of Object.entries(add(s, k, v, part(v), n === 1 ? 1 : 2))) back[q] = (back[q] || 0) + m;
  for (const [q, m] of Object.entries(back)) s.chest.push({ k: q, n: m });
  arrange(s);
  return back;
}

// The drawing is worth half an engine. Whoever has the engine together already has no use for it, and it cannot be thrown away: at home it is
// exchanged for what the improvements of the motorcycle take. Returns what he gets, or nothing.
export const WORTH = { gasket: 8, valve: 6, hose: 4, cog: 3 };
export function swap(s) {
  if (s.zone || !own(s, "plan") || !(whole(s, "grom") || isIn(s, "grom", "v8"))) return null;
  pull(s, "plan", 1);
  if (!s.grom.plans.includes(1)) s.grom.plans.push(1);
  for (const [k, n] of Object.entries(WORTH)) s.chest.push({ k, n });
  arrange(s);
  return WORTH;
}

// ---------- he puts something on ----------
// What needs something else as well: the last two turns of tape go around the grips, so the handlebar has to be there.
const AFTER = { bike: { tape: [0, 0, 0, 0, 0, 0, 0, 0, "bikebar", "bikebar"] } };
// Nuts, tape and iron are many small pieces, and twenty pulls for them would be a nuisance: with one pull go on as many as belong to one
// spot, one after the other. The nuts of both axles, then the one under the saddle. The tubes of the frame, then the grips. The sheets over
// both wheels, then what hangs around the chain, the leg and the lamp. In the same order they lie in rigbike.js.
const SPOTS = { bike: { bolts: [4, 1], tape: [8, 2], ingot: [2, 3] } };
// So many of it lie at home or in his backpack.
export const have = (s, k, p) => Math.min(needs(k)[p] - on(s, k, p), own(s, p));
// So many places of one spot are free for it now, and so many of them he would fill with one pull.
export function spot(s, k, p) { const n = on(s, k, p); let end = 0; for (const m of SPOTS[k]?.[p] || [1, 1]) if ((end += m) > n) return end - n; return 0; }
export const lot = (s, k, p) => (no(s, k, p) ? 0 : Math.min(spot(s, k, p), have(s, k, p)));
// Where he reaches for it: a cell of his backpack, by its number, or "home", everything that lies there. So many are in it.
export const home = (s) => [s.chest, ...lists(s).filter((l) => l !== s.chest && l !== s.bag)];
export const within = (s, where, p) => (where === "home" ? home(s).flat() : [s.bag[where]]).reduce((a, o) => a + (o?.k === p ? o.n : 0), 0);
// What a thing he has is good for here: "fit", it can go on now, "wait", something else has to be there first, or nothing. id: only for
// this node.
export function good(s, k, p, id) {
  if (whole(s, k)) return "";
  if (!noded(k)) return !(on(s, k, p) < needs(k)[p]) ? "" : no(s, k, p) && own(s, p) ? "wait" : "fit";
  return nodesOf(k).some((v) => (!id || v.id === id) && (fits(s, k, v.id, p) > 0 || bigs(s, k, v.id).includes(p))) ? (bar(s, k) ? "wait" : "fit") : "";
}
// Every kind of thing that belongs to it, or to one of its nodes: the whole big ones first.
export const kindsOf = (k, id) => (noded(k) ? [...new Set(nodesOf(k).filter((v) => !id || v.id === id).flatMap((v) => Object.keys(BIG[k][v.id] || {})).concat(nodesOf(k).filter((v) => !id || v.id === id).flatMap((v) => Object.keys(v.need))))] : list(k));
// Why it cannot go on now, in a few words, or nothing.
export function no(s, k, p) {
  if (on(s, k, p) >= needs(k)[p]) return "Уже стоит";
  if (s.zone) return "Собирать можно только дома";
  if (s.wave) return "Сначала отбейте атаку";
  if (noded(k)) return bar(s, k) || (own(s, p) ? "" : whence(k, p));
  const { first } = RIG[k];
  if (p !== first && !on(s, k, first)) return own(s, first) ? "Сначала рама" : "Сначала рама: " + LIES[first];
  const after = AFTER[k]?.[p]?.[on(s, k, p)];
  const late = k === "bike" && owed(s).find((w) => w.got === p);
  return !own(s, p) ? (late ? awaits(p, late.zone) : whence(k, p)) : after && !on(s, k, after) ? "Сначала " + WORD[after].toLowerCase() : "";
}
// What he can put on right now, what makes the greatest difference first. Of motorcycle and car: the nodes he has something for.
export const ready = (s, k) => (whole(s, k) ? [] : noded(k) ? (bar(s, k) ? [] : order(s, k).filter((id) => !isIn(s, k, id) && (bigs(s, k, id).length || Object.keys(nodeOf(k, id).need).some((p) => fits(s, k, id, p) > 0)))) : list(k).filter((p) => !no(s, k, p)));
// Takes it from where he has reached for it, see within(). What is not enough there comes from wherever else it lies: the shelves first, as
// everywhere at home.
function pull(s, p, n, where) {
  const take = (l, i) => { if (l[i]?.k !== p) return; const c = Math.min(n, l[i].n); n -= c; if (!(l[i].n -= c)) l[i] = null; };
  if (where !== undefined && where !== "home") take(s.bag, where);
  for (const l of where === "home" ? [...home(s), s.bag] : [s.chest, ...lists(s).filter((v) => v !== s.chest)]) for (let i = l.length; i-- && n; ) take(l, i);
}
// One more of it is on the bicycle. Returns which one it was, from 1 on, or 0 when it cannot go on.
export function put(s, k, p, where) {
  if (noded(k) || no(s, k, p)) return 0;
  pull(s, p, 1, where);
  const book = ((s.rig ??= {})[k] ??= {});
  book[p] = on(s, k, p) + 1;
  arrange(s);
  return book[p];
}
// It is his now: what was on the stand is part of it.
export function finish(s, k) { if (s.rig) delete s.rig[k]; }

// ---------- words ----------
// What stands under a tile, and where it comes from. Everything he reads here has to fit on one line of his phone.
export const WORD = {
  bikeframe: "Рама", wheel: "Колесо", chain: "Цепь", bikebar: "Руль", bikeseat: "Седло", pedals: "Педали", carrier: "Багажник", bolts: "Болты", tape: "Изолента", ingot: "Железо",
  steel: "Сталь", copperbar: "Медь", battery: "Аккумулятор",
};
const LIES = {
  bikeframe: "лежит в траве ближнего бора", wheel: "старые велосипеды в бору и карьере", chain: "старые велосипеды в бору и карьере", bikebar: "старые велосипеды в бору и карьере", bikeseat: "старые велосипеды в бору и карьере",
  tape: "ящики в бору и карьере", bolts: "ящики, громилы", battery: "ящики депо, автосервис", motor: "автосервис, сарай на ферме", ingot: "плавят в печи из руды", steel: "варят в печи", copperbar: "плавят в печи из руды",
};
export const LINE = 48;
// As many of the places as one line has room for.
const cut = (text, room) => { const all = text.split(", "); while (all.length > 1 && all.join(", ").length > room) all.pop(); return all.join(", "); };
// Where a thing is made, when it is not the bench.
const MAKES = { loom: "ткут и шьют в ткацкой", saw: "пилят на столярном столе", furnace: "плавят в печи", smithy: "куют в кузнице", "": "можно сделать руками" };
// Can he make it himself? Then a button leads to where.
export const made = (p) => !!RECIPES[p];
export const whence = (k, p) => { const name = (WORD[p] || ITEMS[p].name) + ": "; return name + (LIES[p] || (made(p) ? MAKES[RECIPES[p].at || ""] || "делают на верстаке" : cut(FROM[p] || "ящики в любой вылазке", LINE - name.length))); };
// How a node is called when it is complete.
const TURN = { frame: "готова", tyre: "готовы", battery: "готова", drive: "готовы", seat: "готовы", bigwheel: "готовы", gearbox: "готова" };
export const nameOf = (k, id) => nodeOf(k, id).name;
export const readyOf = (k, id) => nameOf(k, id) + " " + (TURN[id] || "готов");
const one = (n) => n % 10 === 1 && n % 100 !== 11, few = (n) => n % 10 > 1 && n % 10 < 5 && (n % 100 < 11 || n % 100 > 14);
export const pieces = (n) => n + " " + (one(n) ? "деталь" : few(n) ? "детали" : "деталей");
// What he is told when he comes home with something that fits.
const FOR = { moto: "К мотоциклу", grom: "К «Грому»" };
export const fitting = (k, n) => [FOR[k], (few(n) ? "подходят " : "подходит ") + pieces(n)], comes = (k, n) => fitting(k, n).join(" ");
// What the hand says at the stand, and in small letters how far it is.
export const label = (s, k) => (k !== "bike" || on(s, k, RIG[k].first) ? RIG[k].make : own(s, RIG[k].first) ? "Поставить раму" : "Место для велосипеда");
export const below = (s, k) => { if (!noded(k)) return "деталей: " + progress(s, k); const n = fitsNow(s)[k]; return "готово " + percent(s, k) + "%" + (n ? ", есть " + pieces(n) : ""); };
export const DONE = "Готово. Поехали!";

// ---------- older games ----------
// Whatever a game says about it, only what makes sense is used. Whoever has it already has nothing on a stand. Whoever was in the
// middle of collecting for his bicycle when there were no stands yet is told once how it goes now.
export const NEWS = "Велосипед теперь собирают сами, по деталям. Место для него под навесом у дома, а рама лежит в ближнем бору.", LAID = "Велосипед теперь собирают сами, по деталям. Место для него под навесом у дома, а раму вы уже нашли: она на складе.";
export function rigged(s) {
  if (!s.rig && !bike(s) && s.step >= STEPS.findIndex((v) => v.tasks[0].key === "own:" + RIG.bike.first)) s.news = { ...s.news, rig: true };
  // Both wheels and the chain were all that was asked for before. Whoever had them together is not sent back to the beginning.
  if (!s.rig && !bike(s) && own(s, "wheel") >= 2 && own(s, "chain") >= 1 && !own(s, FRAME)) { s.chest.push({ k: FRAME, n: 1 }); s.cycle.had[FRAME] = 1; if (s.news?.rig) s.news.rig = "laid"; }
  const v = s.rig && typeof s.rig === "object" && !Array.isArray(s.rig) ? s.rig : {};
  s.rig = {};
  for (const k of Object.keys(NODES)) knots(s, k, v[k]);
  for (const k of ["bike"]) {
    const book = v[k];
    if (whole(s, k) || !book || typeof book !== "object") continue;
    const fine = Object.fromEntries(list(k).map((p) => [p, Math.min(needs(k)[p], Math.max(0, Math.floor(+book[p]) || 0))]).filter(([, n]) => n > 0));
    // Without its frame nothing could hang there: what was on it lies at home again.
    if (Object.keys(fine).length && !fine[RIG[k].first]) { for (const [p, n] of Object.entries(fine)) s.chest.push({ k: p, n }); continue; }
    // The last piece always makes it whole. A save in which everything is on and it still is not there gives one piece back.
    if (list(k).every((p) => fine[p] >= needs(k)[p])) { const p = list(k).at(-1); s.chest.push({ k: p, n: 1 }); if (!--fine[p]) delete fine[p]; }
    if (Object.keys(fine).length) s.rig[k] = fine;
  }
  // Whoever stands in a pine wood at this moment finds the frame there as well, as if he had just come in.
  if (s.zone === NEAR[0] && seeks(s) && lack(s)[0] === FRAME && !s.cycle.wrecks.some((w) => w.frame)) s.cycle.wrecks = [{ zone: NEAR[0], seed: 1 + ((s.trips || 0) * 7919) % 99991, look: 0, frame: true, got: "" }];
  return s;
}
// Motorcycle and car from before there were nodes: what hung there as one big thing is a complete node now. Nuts, tape and bars of steel
// that were on it lie on his shelves again, the nodes take them as they need them. He is told once how it goes now.
const ONCE = ["steel", "bolts", "tape"];
export const KNOTS = "Мотоцикл и «Гром» теперь собирают из мелких деталей. Они лежат в ящиках везде, а что уже стояло, стоит.";
function knots(s, k, book) {
  if (!s.nodes && !whole(s, k) && ((book && Object.keys(book).length) || (k === "grom" && Object.keys(s.grom.on).length) || Object.values(BIG[k]).some((v) => Object.keys(v).some((p) => own(s, p))))) s.news = { ...s.news, nodes: true };
  // 2: he has still to be told, 1: he knows it.
  if (k === "grom" && !s.nodes) s.nodes = s.news?.nodes ? 2 : 1;
  if (whole(s, k) || !book || typeof book !== "object") return;
  for (const p of ONCE) if (Math.floor(+book[p]) > 0) s.chest.push({ k: p, n: Math.min(99, Math.floor(+book[p])) });
  for (const { id, need } of nodesOf(k)) {
    const q = book[id];
    if (!q || (typeof q === "object" && isIn(s, k, id))) continue;
    if (typeof q === "object") add(s, k, id, Object.fromEntries(Object.keys(need).map((p) => [p, Math.min(need[p], Math.max(0, Math.floor(+q[p]) || 0))])));
    else if (+q > 0 && k === "moto") (s.rig[k] ??= {})[id] = +q === 2 ? 2 : 1;
  }
  // Something that is empty is not kept.
  for (const [id, q] of Object.entries(s.rig[k] || {})) if (typeof q === "object" && !sum(q)) delete s.rig[k][id];
  if (s.rig[k] && !Object.keys(s.rig[k]).length) delete s.rig[k];
  // The last piece always makes it whole. A save in which everything is on and it still is not there gives one piece back.
  if (k === "moto" && !whole(s, k) && full(s, k)) { const { id, need } = nodesOf(k).at(-1), p = Object.keys(need).at(-1); s.rig[k][id] = { ...need, [p]: need[p] - 1 }; s.chest.push({ k: p, n: 1 }); }
}
