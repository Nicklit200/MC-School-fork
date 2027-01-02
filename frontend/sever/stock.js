// The storehouse at home, and making things. All he brings lies in one list, s.chest: the shelves only say how much of it
// there can be. Whatever a station needs comes from there. How long it takes: labor.js and works.js.
// Rules without a screen, so that tests can cover them.
import { BUILDS, ITEMS, LEVELS, RECIPES, WEARS } from "./data.js";
import { KIN, STORE, count, give, hasOne, make, missing, note, pour, put, slotCount, staffed, take, tidy } from "./inventory.js";
import { runs } from "./grom.js";
import { atHome } from "./fallen.js";
import { knows as drawn } from "./prints.js";
import { leftOf } from "./table.js";
import { twins } from "./skills.js";

// ---------- the shelves ----------
export const isShelf = (b) => !!BUILDS[b?.t]?.shelf;
// They fill one after the other. The first one came with the house and is no building of his: null.
export const shelves = (s) => [null, ...s.built.filter(isShelf)];
// The big storehouse of a settlement counts the old shelf in the house among its own places.
export const cellsOf = (b) => (b?.t === "barn" ? (LEVELS.barn[(b.grade || 0) - 1]?.cells || BUILDS.barn.cells) - STORE : b ? BUILDS[b.t].cells : STORE);
export const barnOf = (s) => s.built.find((b) => b.t === "barn") || null;
// What to do when nothing goes in any more, as a word to him.
export const wider = (s, how = 0) => [["Улучшите склад", "Улучшить склад"], ["Уберите лишнее", "Убрать лишнее"]][+!!barnOf(s)?.grade][how];
export const room = (s) => shelves(s).reduce((a, b) => a + cellsOf(b), 0);
export const used = (s) => s.chest.reduce((a, o) => a + (o ? 1 : 0), 0);
// The same things together, in the order in which all things are written down, and one place for every place on the
// shelves. An old game may have more than that: nothing is lost, only nothing is added.
export function arrange(s) {
  // A pile higher than it may be, as damaged games have them, needs more than one place.
  const piles = s.chest.reduce((a, o) => a + (o ? Math.ceil(o.n / (ITEMS[o.k].max || 1)) : 0), 0);
  while (s.chest.length < piles) s.chest.push(null);
  tidy(s.chest, s.chest.length);
  const n = Math.max(room(s), used(s));
  while (s.chest.length < n) s.chest.push(null);
  s.chest.length = n;
}

// ---------- bringing things home ----------
// What lies on the shelves by itself: raw things, parts, finds. What he fights, digs, heals and eats with is his own affair.
export const isLoot = (k) => { const it = ITEMS[k]; return !it.slot && !it.quick && !it.food && !it.water && !it.carry; };
// Before he has looked at the first shelf there is no storehouse for him.
export const knows = (s) => !s.zone && !!s.count["open:chest"];
// Puts something away. Clothes and armour hang there as well, there is no wardrobe any more. Returns how many found no place.
export function stow(s, k, n = 1, w) {
  if (!n) return 0;
  // In order there is a free place in the list only as long as there is one on the shelves.
  arrange(s);
  n = put(s.chest, s.chest.length, k, n, w);
  arrange(s);
  return n;
}
// What he works with outside. The first one he gets stays with him, or he would stand before the next vein without it.
const WORK = ["axe", "pick", "crowbar"], ARMS = ["weapon", "gun", "knife"];
const without = (s, k) => WORK.includes(k) && ![s.gear.weapon, s.gear.quick, ...s.bag.slice(0, slotCount(s))].some((o) => o?.k === k);
const into = (s, ways, k, n, w) => { for (const way of ways) if (n) n = way(s, k, n, w); return n; };
// Something new that he has made, or that somebody gives him. At home it lies on the shelves among its kind: there he looks for it when he
// packs. What finds no room there goes into the backpack, and the first axe, pick or crowbar goes there first. Away from home there is only
// the backpack. Returns how many found no place.
export const bring = (s, k, n = 1, w) => (knows(s) ? into(s, without(s, k) ? [give, stow] : [stow, give], k, n, w) : give(s, k, n, w));
// What he has picked in his own yard to eat he keeps on him, everything else goes on to the shelves as well.
export const pluck = (s, k, n = 1) => (knows(s) && !isLoot(k) ? into(s, [give, stow], k, n) : bring(s, k, n));
// Something that must not be lost, a prize for example: without any room it lies at home on top of the full shelves.
export function grant(s, k, n = 1, w) {
  n = bring(s, k, n, w);
  if (n) n = stow(s, k, n, w);
  while (n > 0) { s.chest.push(null); n = put(s.chest, s.chest.length, k, n, w); }
}

// What he has in his hands and on his belt. Clothes are no part of it: what he takes off goes home.
const held = (s) => Object.values(s.gear).filter((o) => o && !WEARS.includes(ITEMS[o.k].slot));
export const tally = (list) => { const m = {}; for (const o of list) if (o) m[o.k] = (m[o.k] || 0) + o.n; return m; };
// What he takes along when he leaves his door: so much of it stays with him when he comes back.
export function pack(s) {
  s.took = tally([...held(s), ...s.bag.slice(0, slotCount(s))].filter((o) => o && !isLoot(o.k)));
}
// Home again, and he puts on the shelves what he has brought: one button, see panel.js. Until then it stays on him, and nothing
// goes anywhere by itself. all: also what he had taken along, but never his weapons and tools. Returns what was moved as [thing, how many] and how many places are missing for the rest.
// lack: where something had to stay because the shelves are full, "bag", "trunk" and "moto".
// What of all that he has on him, or in the box of what he rides, would go: [thing, how many]. Nothing is moved by this.
export function spoils(s) { const t = JSON.parse(JSON.stringify(s)); Object.assign(t, { chest: [] }); return unload(t).moved; }
// What he rides has a box: whose it is, and what lies in it.
// fallen: the backpack he has fetched back and that lies beside him in the yard.
export const loads = (s) => ({ bike: s.built.find((b) => b.t === "bike")?.store, moto: s.built.find((b) => b.t === "moto")?.store, grom: runs(s) ? s.truck : null, fallen: atHome(s) });
// The same and the boot of the car before it runs, as soon as he has looked into it: everywhere in the yard where something of his can lie.
export const boxes = (s) => ({ ...loads(s), grom: runs(s) || s.count?.["open:truck"] ? s.truck : null });
// What he has put into such a box at home himself stays in it when he goes and when he comes back. s.stays says how much of what that is,
// for every box: what he brings home in it lies there on top of that. fn: what his hand does with the boxes at home.
export function packed(s, fn) {
  if (s.zone) return fn();
  const was = Object.entries(loads(s)).filter(([id, l]) => l && id !== "fallen").map(([id, l]) => [id, l, tally(l)]), got = fn();
  for (const [id, list, old] of was) {
    const now = tally(list), own = s.stays?.[id] || {}, out = {};
    for (const k of Object.keys(now)) {
      const had = old[k] || 0, mine = Math.min(own[k] || 0, had);
      // What he takes out is first of all what he has brought.
      const n = now[k] >= had ? mine + now[k] - had : Math.min(mine, now[k]);
      if (n) out[k] = n;
    }
    if (!s.stays || typeof s.stays !== "object") s.stays = {};
    if (Object.keys(out).length) s.stays[id] = out; else delete s.stays[id];
  }
  return got;
}
export function unload(s, all = false) {
  const moved = {}, list = s.bag, keep = { ...s.took }, lack = new Set();
  let gun = !!s.gear.gun;
  for (const o of held(s)) keep[o.k] = Math.max(0, (keep[o.k] || 0) - o.n);
  for (const k of WORK) if (s.gear.weapon?.k !== k && s.gear.quick?.k !== k) keep[k] = Math.max(1, keep[k] || 0);
  const away = (from, i, n, part = "bag") => {
    const o = from[i], rest = stow(s, o.k, n, o.w), gone = n - rest;
    if (gone) moved[o.k] = (moved[o.k] || 0) + gone;
    if (rest) lack.add(part);
    if (!(o.n -= gone)) from[i] = null;
  };
  // The better one of two tools stays in his hands.
  const order = list.map((o, i) => i).filter((i) => list[i]).sort((a, b) => (list[b].w || 0) - (list[a].w || 0));
  for (const i of order) {
    const { k, n } = list[i], { slot, carry } = ITEMS[k], own = ARMS.includes(slot) || carry;
    if (isLoot(k) || (all && !own)) { away(list, i, n); continue; }
    // A game that was under way when this rule came does not know what he took along: then it all stays. The saw and its
    // discs always do, at the next grille he would miss them.
    if (!s.took || all || carry) continue;
    // With nothing in his hand to shoot, one gun stays within reach.
    if (slot === "gun" && !gun && !(keep[k] > 0)) keep[k] = 1;
    const stay = Math.min(n, keep[k] || 0);
    keep[k] = (keep[k] || 0) - stay;
    if (slot === "gun" && stay) gun = true;
    if (stay < n) away(list, i, n - stay);
  }
  // Out of the boxes goes what he has brought in them, and with all of it what he had put there himself as well. The boot of the car is
  // one of them since it runs, before that it is a box in the yard like any other.
  for (const [id, box] of Object.entries(loads(s))) {
    if (id === "fallen") continue;
    const mine = all ? {} : { ...s.stays?.[id] };
    box?.forEach((o, i) => {
      if (!o) return;
      const stay = Math.min(o.n, mine[o.k] || 0);
      mine[o.k] = (mine[o.k] || 0) - stay;
      if (stay < o.n) away(box, i, o.n - stay, { bike: "trunk", moto: "moto", grom: "grom" }[id]);
    });
  }
  // And the backpack he has fetched back, see fallen.js: on his back with it if he has none, and when it is empty it is gone.
  const own = atHome(s), pack = own && !s.gear.back ? own.findIndex((o) => ITEMS[o?.k]?.slot === "back") : -1;
  if (pack >= 0) { s.gear.back = own[pack]; moved[own[pack].k] = (moved[own[pack].k] || 0) + 1; own[pack] = null; }
  own?.forEach((o, i) => { if (o) away(own, i, o.n); });
  if (own && !own.some(Boolean)) delete s.fallen;
  if (all) delete s.stays; else delete s.took;
  return { moved: Object.entries(moved), lack: [...lack] };
}
export const where = (lack) => (lack.length > 1 ? "в рюкзаке и в багажнике" : lack[0] === "trunk" ? "в багажнике велосипеда" : lack[0] === "moto" ? "в сумках мотоцикла" : lack[0] === "grom" ? "в багажнике «Грома»" : "в рюкзаке");

// ---------- the box of what he rides, out there ----------
// What he carries goes into this box: one button, see panel.js, and by himself when he has no room left, see ferry.js. stays: what he keeps, and
// if nothing else is said all he strikes and shoots with. True when everything else has found a place.
export const putAll = (s, list, stays = (o) => ["weapon", "gun"].includes(ITEMS[o.k].slot)) => pour(s.bag, slotCount(s), list, list.length, stays);
// What he keeps when he does it by himself: all his tools, what opens a door, and of everything he had taken along for himself as much as that was.
// Of the weapons he has found the best of each kind stays as well, if it is better than his own, and he always has something that heals, something to
// eat and something to drink. Everything else goes.
export function keeps(s) {
  const left = { ...s.took }, own = new Set(), bag = s.bag.slice(0, slotCount(s)).filter(Boolean), keep = (o) => { own.add(o); left[o.k] = (left[o.k] || 0) - o.n; };
  for (const o of held(s)) left[o.k] = (left[o.k] || 0) - o.n;
  for (const o of bag) if (Object.values(KIN).flat().includes(o.k) || ITEMS[o.k].carry || (!isLoot(o.k) && left[o.k] > 0)) keep(o);
  const most = (worth, more) => {
    const good = (o) => (o && worth(ITEMS[o.k])) || 0, has = Math.max(...[...Object.values(s.gear), ...own].map(good), 0), best = bag.reduce((a, o) => (good(o) > good(a) ? o : a), null);
    if (good(best) > has && (more || !has)) keep(best);
  };
  for (const slot of ARMS) most((it) => (it.slot === slot ? it.dmg || it.wear || 1 : 0), true);
  most((it) => (it.quick ? it.hp : 0));
  most((it) => (it.hp < 0 ? 0 : it.food));
  most((it) => it.water);
  return (o) => own.has(o);
}
// His backpack as it would be then, or nothing if that would not change it. Nothing is moved by this.
export function lighter(s, list) {
  const copy = (l) => l.map((o) => o && { ...o }), t = { ...s, bag: copy(s.bag) }, was = JSON.stringify(t.bag);
  putAll(t, copy(list), keeps(t));
  return JSON.stringify(t.bag) === was ? null : t.bag.slice(0, slotCount(s));
}

// ---------- before he leaves ----------
// The tools for what he is after that lie on the shelves, and he has none of them with him.
export const forgot = (s, tools = []) => tools.filter((k) => s.chest.some((o) => o?.k === k) && ![s.gear.weapon, s.gear.quick, ...s.bag.slice(0, slotCount(s))].some((o) => o?.k === k));
// Puts them into the backpack: the best one of several, and a handful of what is used up. Returns what found no room.
export function carry(s, list) {
  return list.filter((k) => {
    const good = (o) => o.w || o.n, o = s.chest.filter((v) => v?.k === k).sort((a, b) => good(b) - good(a))[0];
    if (!o) return false;
    const n = Math.min(o.n, 5), rest = give(s, k, n, o.w);
    if (!(o.n -= n - rest)) s.chest[s.chest.indexOf(o)] = null;
    arrange(s);
    return rest === n;
  });
}

// ---------- making things ----------
// So often it can be made with what there is.
// What has to be ordered nobody makes with his own hands, and a weapon only whoever has its blueprint.
export const most = (s, k) => (hasOne(s, k) || RECIPES[k].order || !drawn(s, k) ? 0 : Math.min(ITEMS[k].one || ITEMS[k].slot ? 1 : 99, ...Object.entries(RECIPES[k].cost).map(([i, n]) => Math.floor(count(s, i) / n))));
// Does several things of a kind at once make sense?
export const many = (k) => (ITEMS[k].max || 1) > 1;
// Tries something with his things and puts everything back if it does not work out.
export function attempt(s, fn) {
  const lists = [s.bag, s.chest, ...(s.truck ? [s.truck] : []), ...s.built.filter((b) => b.store).map((b) => b.store)], old = lists.map((l) => l.map((o) => o && { ...o })), gear = { ...s.gear };
  if (fn()) return true;
  lists.forEach((l, i) => l.splice(0, l.length, ...old[i]));
  Object.assign(s.gear, gear);
  return false;
}
// One piece is ready, or several: what they cost is taken now. w: the shots of a gun. Returns nothing if that is not possible, "full" if there is no place for it, or
// how many there are and whether it went into his hand.
export function produce(s, k, times = 1, w) {
  const r = RECIPES[k], { slot } = ITEMS[k], n = Math.min(times, most(s, k));
  if (!(n >= 1) || !staffed(s, r)) return null;
  let hand = false;
  const batch = (lots) => attempt(s, () => {
    for (const [i, c] of Object.entries(r.cost)) take(s, i, c * lots);
    // The first knife goes to his belt and the first gun into his hand, there they are ready for the road.
    if ((slot === "knife" || slot === "gun") && !s.gear[slot]) { s.gear[slot] = { ...make(k), ...(w ? { w } : {}) }; return (hand = true); }
    let rest = bring(s, k, lots * (r.n || 1), w);
    // What heals finds a place on him, when his pockets are full and he has nothing of it at hand.
    if (rest && ITEMS[k].quick && !s.gear.quick && rest <= ITEMS[k].max) { s.gear.quick = { k, n: rest }; rest = 0; hand = true; }
    if (!s.zone) arrange(s);
    return !rest;
  });
  // With little room he makes as many as there is a place for.
  for (let i = n; i > 0; i--) if (batch(i)) {
    // What he makes on the way is his own as well and stays with him at home.
    if (s.zone && s.took && !isLoot(k)) s.took[k] = (s.took[k] || 0) + i * (r.n || 1);
    return { n: i * (r.n || 1), hand };
  }
  return "full";
}
// A trained hand gets more out of the same material: now and then there are two instead of one, and of a big thing a piece of what it is
// made of is left. lots: so many of it he has just made. Returns what came on top as toil() in labor.js tells it, and nothing without a place for it.
export function bounty(s, k, lots = 1) {
  let n = 0;
  for (let i = 0; i < lots; i++) if (twins(s)) n++;
  if (!n) return [];
  const small = many(k), to = small ? k : leftOf(k), more = small ? n * (RECIPES[k].n || 1) : 1, had = s.bag.reduce((a, o) => a + (o?.k === to ? o.n : 0), 0);
  return attempt(s, () => !bring(s, to, more)) ? [{ k: to, n: more, home: s.bag.reduce((a, o) => a + (o?.k === to ? o.n : 0), 0) === had, top: true }] : [];
}
// What making it teaches: a little for every batch of parts, more for what he carries or eats, most for a gun.
export const taught = (k, n) => (n / (RECIPES[k].n || 1)) * (many(k) && isLoot(k) ? 3 : RECIPES[k].at === "gunbench" ? 20 : 8);
// Pays for something: materials only.
export function pay(s, cost) {
  if (missing(s, cost).length) return false;
  for (const [k, n] of Object.entries(cost)) take(s, k, n);
  if (!s.zone) arrange(s);
  return true;
}
// The raw things that are still missing for something, through everything that has to be made for it first. What lies at
// home counts wherever he is, and nothing counts twice.
export function lacking(s, cost, have = {}, out = {}) {
  for (const [k, all] of Object.entries(cost)) {
    have[k] ??= count({ ...s, zone: 0 }, k);
    const there = Math.min(have[k], all), n = all - there, r = RECIPES[k];
    have[k] -= there;
    if (!n) continue;
    if (!r) { out[k] = (out[k] || 0) + n; continue; }
    const lots = Math.ceil(n / (r.n || 1));
    lacking(s, times(r.cost, lots), have, out);
    have[k] += lots * (r.n || 1) - n;
  }
  return out;
}
export const times = (cost, n) => Object.fromEntries(Object.entries(cost).map(([k, c]) => [k, c * n]));

// ---------- older games ----------
// There were boxes with their own content, and machines that kept what they worked on. All of it lies in the storehouse now.
export function gather(s) {
  let old = false;
  // And there was a wardrobe in the hall: everything that hung in it hangs in the storehouse now, as worn as it was, also when that is full.
  if (s.closet?.some?.(Boolean)) s.news = { ...s.news, rail: true };
  for (const o of Array.isArray(s.closet) ? s.closet : []) if (o && Object.hasOwn(ITEMS, o.k ?? "")) for (let n = Math.max(1, Math.floor(+o.n) || 1); n && (n = put(s.chest, s.chest.length, o.k, n, o.w)) > 0;) s.chest.push(null);
  delete s.closet;
  for (const b of s.built) for (const part of ["store", "in", "out", "line"]) {
    if (b[part] === undefined || (part === "store" && BUILDS[b.t]?.cells && !isShelf(b))) continue;
    for (const o of Array.isArray(b[part]) ? b[part] : []) {
      let n = Object.hasOwn(ITEMS, o?.k ?? "") ? Math.max(0, Math.floor(+o.n) || 0) : 0;
      // The oldest furnaces had a line of things to do. They all come out finished, and count for the story.
      if (n && part === "line") note(s, "craft:" + o.k, n);
      while (n && (n = put(s.chest, s.chest.length, o.k, n, o.w)) > 0) s.chest.push(null, null, null, null, null);
    }
    delete b[part];
    delete b.k;
    delete b.left;
    old = true;
  }
  if (old) tell(s);
  arrange(s);
  return s;
}
// Said once at the next start, see game.js: he had boxes and machines, and now there are shelves.
export const tell = (s) => { if (s.count?.["open:chest"]) s.news = { ...s.news, store: true }; };
