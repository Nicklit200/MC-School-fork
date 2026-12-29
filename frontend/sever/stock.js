// The storehouse at home, and making things. All he brings lies in one list, s.chest: the shelves only say how much of it
// there can be. Whatever a station needs comes from there, and what it makes is ready at once.
// Rules without a screen, so that tests can cover them.
import { BUILDS, ITEMS, RECIPES, WEARS } from "./data.js";
import { STORE, count, give, hasOne, make, missing, put, slotCount, staffed, take, tidy } from "./inventory.js";

// ---------- the shelves ----------
export const isShelf = (b) => !!BUILDS[b?.t]?.shelf;
// They fill one after the other. The first one came with the house and is no building of his: null.
export const shelves = (s) => [null, ...s.built.filter(isShelf)];
export const cellsOf = (b) => (b ? BUILDS[b.t].cells : STORE);
export const room = (s) => shelves(s).reduce((a, b) => a + cellsOf(b), 0);
export const used = (s) => s.chest.reduce((a, o) => a + (o ? 1 : 0), 0);
// What can be seen on a shelf: 0 nothing, 1 something, 2 half, 3 three quarters, 4 full.
export function fillOf(s, b = null) {
  const list = shelves(s), n = used(s) - list.slice(0, list.indexOf(b)).reduce((a, v) => a + cellsOf(v), 0), all = cellsOf(b);
  return n <= 0 ? 0 : Math.min(4, Math.max(1, Math.floor((4 * n) / all)));
}
// The same things together, in the order in which all things are written down, and one place for every place on the
// shelves. An old game may have more than that: nothing is lost, only nothing is added.
export function arrange(s) {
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
// Puts something away: clothes and armour into the wardrobe, everything else on the shelves. Returns how many found no place.
export function stow(s, k, n = 1, w) {
  if (WEARS.includes(ITEMS[k].slot)) n = put(s.closet, s.closet.length, k, n, w);
  if (n) n = put(s.chest, room(s), k, n, w);
  arrange(s);
  return n;
}
// Something new comes into his hands. At home raw things go straight to the shelves, everything else into the backpack, and
// what finds no room goes to the other one. Away from home there is only the backpack. Returns how many found no place.
export function bring(s, k, n = 1, w) {
  if (!knows(s)) return give(s, k, n, w);
  const ways = isLoot(k) ? [stow, give] : [give, stow];
  for (const way of ways) if (n) n = way(s, k, n, w);
  return n;
}
// What he takes along when he leaves his door: so much of it stays with him when he comes back.
export function pack(s) {
  s.took = {};
  for (const o of s.bag.slice(0, slotCount(s))) if (o && !isLoot(o.k)) s.took[o.k] = (s.took[o.k] || 0) + o.n;
}
// Home again: everything he brought goes to the shelves by itself. all: also what he had taken along, but never his
// weapons and tools. Returns what was moved as [thing, how many] and how many places are missing for the rest.
export function unload(s, all = false) {
  const moved = {}, keep = { ...s.took }, list = s.bag;
  let lack = 0;
  const away = (from, i, n) => {
    const o = from[i], rest = stow(s, o.k, n, o.w), gone = n - rest;
    if (gone) moved[o.k] = (moved[o.k] || 0) + gone;
    if (rest) lack++;
    if (!(o.n -= gone)) from[i] = null;
  };
  // The better one of two tools stays in his hands.
  const order = list.map((o, i) => i).filter((i) => list[i]).sort((a, b) => (list[b].w || 0) - (list[a].w || 0));
  for (const i of order) {
    const { k, n } = list[i], tool = ["weapon", "gun", "knife"].includes(ITEMS[k].slot);
    if (isLoot(k) || (all && !tool)) { away(list, i, n); continue; }
    // A game that was under way when this rule came does not know what he took along: then it all stays.
    if (!s.took || all) continue;
    const stay = Math.min(n, keep[k] || 0);
    keep[k] = (keep[k] || 0) - stay;
    if (stay < n) away(list, i, n - stay);
  }
  // The bicycle carries only what he put there on the way.
  for (const b of s.built) if (b.store) b.store.forEach((o, i) => { if (o) away(b.store, i, o.n); });
  if (!all) delete s.took;
  return { moved: Object.entries(moved), lack };
}

// ---------- making things ----------
// So often it can be made with what there is.
export const most = (s, k) => (hasOne(s, k) ? 0 : Math.min(ITEMS[k].one || ITEMS[k].slot ? 1 : 99, ...Object.entries(RECIPES[k].cost).map(([i, n]) => Math.floor(count(s, i) / n))));
// Does several things of a kind at once make sense?
export const many = (k) => (ITEMS[k].max || 1) > 1;
// Tries something with his things and puts everything back if it does not work out.
export function attempt(s, fn) {
  const lists = [s.bag, s.chest, s.closet, ...s.built.filter((b) => b.store).map((b) => b.store)], old = lists.map((l) => l.map((o) => o && { ...o })), gear = { ...s.gear };
  if (fn()) return true;
  lists.forEach((l, i) => l.splice(0, l.length, ...old[i]));
  Object.assign(s.gear, gear);
  return false;
}
// Makes it at once. w: the shots of a gun. Returns nothing if that is not possible, "full" if there is no place for it, or
// how many there are and whether it went into his hand.
export function produce(s, k, times = 1, w) {
  const r = RECIPES[k], n = Math.min(times, most(s, k)), all = n * (r.n || 1);
  if (n < 1 || !staffed(s, r)) return null;
  let hand = false;
  return attempt(s, () => {
    for (const [i, c] of Object.entries(r.cost)) take(s, i, c * n);
    // The first knife goes to his belt and the first gun into his hand, there they are ready for the road.
    const { slot } = ITEMS[k];
    if ((slot === "knife" || slot === "gun") && !s.gear[slot]) { s.gear[slot] = { ...make(k), ...(w ? { w } : {}) }; return (hand = true); }
    const rest = bring(s, k, all, w);
    if (!s.zone) arrange(s);
    return !rest;
  }) ? { n: all, hand } : "full";
}
// Pays for something: materials only.
export function pay(s, cost) {
  if (missing(s, cost).length) return false;
  for (const [k, n] of Object.entries(cost)) take(s, k, n);
  if (!s.zone) arrange(s);
  return true;
}

// ---------- older games ----------
// There were boxes with their own content, and machines that kept what they worked on. All of it lies in the storehouse now.
export function gather(s) {
  const home = (o) => { let n = o?.n || 0; while (n && (n = put(s.chest, s.chest.length, o.k, n, o.w)) > 0) s.chest.push(null, null, null, null, null); };
  for (const b of s.built) {
    for (const part of ["in", "out", "store"]) if (Array.isArray(b[part]) && (part !== "store" || isShelf(b))) { b[part].forEach(home); delete b[part]; }
    if (["saw", "furnace"].includes(b.t)) for (const part of ["k", "left", "line"]) delete b[part];
  }
  arrange(s);
  return s;
}
