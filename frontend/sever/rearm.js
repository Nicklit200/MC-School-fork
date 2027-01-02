// Games from before the guns without rounds and the clothes that tear: what he had becomes what there is now, wherever it lies.
// Runs at every start, so that a thing this version does not know never stops the game.
import { BUFFS, BUILDS, ITEMS, RANKS, SKILLS } from "./data.js";
import { fullOf, lasts, ownOf, rowOf, sane, timesOf } from "./gunmods.js";

// How often a gun could be used before it was worn, and what was in it.
const ONCE = { __proto__: null, pistol: [220, "ammo"], shotgun: [160, "shell"], rifle: [260, "ammo"], crossbow: [140, "arrow"], smg: [900, "rounds"], minigun: [3000, "rounds"] };
// And how often since then, before they were made to last. Whatever he has keeps its share of that as well.
const THEN = { __proto__: null, pistol: 50, shotgun: 24, rifle: 45, crossbow: 35, smg: 180, carbine: 60, minigun: 500 };
// Until 2027-01-02 they still broke much too soon. Whoever has one from then gets it back as good as new.
const LATER = ["pistol", "shotgun", "rifle", "crossbow", "smg", "carbine", "minigun"];
// And for some hours on that day they hardly broke at all, and every mending made them new: what is left of one from then is the same share of today.
const LONG = { __proto__: null, pistol: 400, shotgun: 160, rifle: 240, crossbow: 200, smg: 1500, carbine: 300, minigun: 2500 };
// Things that are gone: so many of them give one of each of these.
const GONE = { __proto__: null, ammo: [6, "powder", "lead"], shell: [6, "powder", "lead"], rounds: [6, "powder", "lead"], arrow: [6, "plank", "nails"], casing: [12, "copperbar"] };
const whole = (v) => Math.min(9999, Math.max(0, Math.floor(+v) || 0));

// A gun keeps its share, and the rounds that were in it are shots as well. Returns those that found no room. count: how the shots were counted
// when this game was written down, 1 for the oldest, 5 for today. old: the first pistol still lies in its box, and is as worn as it has always been.
function gun(o, count, old) {
  const all = (old && count < 3 && THEN[o.k]) || fullOf(o), [once] = ONCE[o.k] || [], known = Number.isFinite(+o.w), had = whole(o.m);
  delete o.m;
  // It has jammed, and that is what it stays. In the days before nothing did.
  if (count >= 4 && known && +o.w <= 0 && lasts(o.k)) { o.w = 0; return 0; }
  if (count < 2 && once) {
    const share = Math.max(1, Math.round((Math.min(once, known ? +o.w : once) / once) * all)), add = Math.min(had, all - share);
    o.w = share + add;
    return had - add;
  }
  o.w = Math.max(1, Math.round(!known ? all : count === 3 && !old && LATER.includes(o.k) ? Math.max(all, +o.w) : count === 2 && THEN[o.k] ? (o.w * all) / THEN[o.k] : count === 4 && !old && LONG[o.k] ? (o.w * ITEMS[o.k].wear) / LONG[o.k] : +o.w));
  return 0;
}

export function rearm(s, { put, slotCount }) {
  const count = [2, 3, 4, 5].includes(s.arms) ? s.arms : 1, old = count < 2, lists = (o) => (o && typeof o === "object" ? Object.values(o) : []);
  let swapped = false, boxed = false;
  // What finds no room goes home, where the list of what he has grows if it has to.
  const home = (k, n, w) => { while ((n = put(s.chest, s.chest.length, k, n, w)) > 0) s.chest.push(null, null, null, null, null); };
  const parts = (loose) => Object.entries(loose).flatMap(([k, n]) => GONE[k].slice(1).map((to) => [to, Math.ceil(n / GONE[k][0])])).filter(([, n]) => n > 0);
  // Takes out what is gone and counts it. Things nobody knows disappear.
  function sift(o, loose) {
    if (!o) return null;
    if (GONE[o.k]) { loose[o.k] = (loose[o.k] || 0) + whole(o.n); swapped = true; return null; }
    if (!Object.hasOwn(ITEMS, o.k)) return null;
    // A damaged game may say anything about how many there are.
    o.n = o.n === undefined ? 1 : whole(o.n);
    if (!o.n) return null;
    // What is on a gun, see gunmods.js: only what fits on it.
    if (o.mods !== undefined) { const mods = sane(o.k, o.mods); if (mods.length) o.mods = mods; else delete o.mods; }
    if (o.fix !== undefined) { const fix = lasts(o.k) ? timesOf(o) : 0; if (fix) o.fix = fix; else delete o.fix; }
    // Clothes did not wear out once: what has no number yet is as good as new, wherever it lies.
    if (ITEMS[o.k].def) o.w = Number.isFinite(+o.w) && +o.w > 0 ? Math.min(ITEMS[o.k].wear, +o.w) : ITEMS[o.k].wear;
    if (ITEMS[o.k].slot === "gun") { swapped ||= old; const rest = gun(o, count, boxed); if (rest) loose[ONCE[o.k][1]] = (loose[ONCE[o.k][1]] || 0) + rest; }
    return o;
  }
  function turn(list, room = list.length) {
    const loose = {};
    list.forEach((o, i) => { list[i] = sift(o, loose); });
    for (const [k, n] of parts(loose)) { const rest = put(list, room, k, n); if (rest) home(k, rest); }
  }
  for (const k of ["bag", "chest", "truck", "gift", "closet"]) if (!Array.isArray(s[k])) s[k] = [];
  if (!Array.isArray(s.built)) s.built = [];
  // The first pistol, still in its box: the rounds beside it are shots now.
  const first = old && s.gift.find((o) => o?.k === "pistol");
  if (first) s.gift.forEach((o, i) => { if (o?.k === "ammo") { first.m = whole(first.m) + whole(o.n); s.gift[i] = null; } });
  // A smaller backpack after the change: what lay in the last row moves up. So the skills come first.
  s.skills = Object.fromEntries(Object.keys(SKILLS).map((k) => [k, Math.min(RANKS, whole(s.skills?.[k]))]).filter(([, n]) => n));
  const hand = {};
  for (const k of Object.keys(s.gear)) s.gear[k] = sift(s.gear[k], hand);
  for (const list of [s.chest, s.truck, s.closet]) turn(list);
  // Of a gun he has not found yet nobody has to tell him.
  const told = swapped;
  boxed = !s.count?.["open:gift"];
  turn(s.gift);
  boxed = false;
  if (!s.count?.["once:gate"]) swapped = told;
  turn(s.bag, slotCount(s));
  for (const [k, n] of parts(hand)) { const rest = put(s.bag, slotCount(s), k, n); if (rest) home(k, rest); }
  for (let i = slotCount(s); i < s.bag.length; i++) if (s.bag[i]) { const o = s.bag[i]; s.bag[i] = null; const rest = put(s.bag, slotCount(s), o.k, o.n, ownOf(o)); if (rest) home(o.k, rest, ownOf(o)); }
  // Boxes, and machines with what lay in them: see gather in stock.js for what becomes of it.
  for (const b of s.built) for (const part of ["store", "in", "out"]) if (Array.isArray(b?.[part])) turn(b[part]);
  // The oldest furnaces had a line of things to do.
  for (const b of s.built) if (Array.isArray(b?.line)) for (const o of b.line) if (o && typeof o === "object") { o.n = whole(o.n); if (GONE[o.k]) { o.n = Math.ceil(o.n / GONE[o.k][0]); o.k = GONE[o.k][1]; } }
  for (const b of s.built.filter((b) => !Object.hasOwn(BUILDS, b?.t))) for (const o of [...lists(b?.store), ...lists(b?.in), ...lists(b?.out)]) if (o && ITEMS[o.k]) home(o.k, o.n, ownOf(o));
  s.built = s.built.filter((b) => Object.hasOwn(BUILDS, b?.t));
  // Boxes he has looked into, and shelves in the big places: [thing, how many, where it stands, wear, rounds, what is on a gun, how often it was mended].
  for (const list of lists(s.rests)) if (Array.isArray(list)) turn(list);
  // And the backpack he has lost, see fallen.js.
  if (Array.isArray(s.fallen?.list)) turn(s.fallen.list);
  for (const place of lists(s.places)) for (const v of lists(place?.loot)) {
    if (!Array.isArray(v?.s)) continue;
    const loose = {}, free = [], rows = [];
    for (const [k, n, at, w, m, mods, fix] of v.s.filter(Array.isArray)) {
      const o = sift({ k, n, ...(w || (w === 0 && lasts(k)) ? { w } : {}), ...(m ? { m } : {}), ...(mods ? { mods } : {}), ...(fix ? { fix } : {}) }, loose);
      if (o) rows.push([k, n, at, ...rowOf(o)]); else if (GONE[k]) free.push(at);
    }
    // What they turn into takes their places on the shelf.
    for (const [k, n] of parts(loose)) { const at = free.shift(), here = at === undefined ? 0 : Math.min(n, ITEMS[k].max); if (here) rows.push([k, here, at]); if (n > here) home(k, n - here); }
    v.s = rows;
  }
  if (s.buff && !Object.hasOwn(BUFFS, s.buff.k)) s.buff = null;
  // Said once, see game.js.
  if (old && swapped) s.news = { ...s.news, guns: true };
  s.arms = 5;
  return s;
}
