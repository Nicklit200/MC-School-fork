// What lies in cupboards, shelves and boots. Pure logic without WebGL, so unit tests can cover it.
import { ITEMS } from "./data.js";

export function random(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export const hash = (text) => { let h = 2166136261; for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619); return h >>> 0; };

// thing, least, most, weight, and how well the room has to be locked: 0 open, 1 crowbar, 2 saw.
const SHOP = [["can", 1, 3, 5], ["crackers", 2, 5, 5], ["water", 1, 3, 4], ["soda", 1, 3, 4], ["stew", 1, 2, 2], ["choco", 1, 3, 2], ["jam", 1, 2, 2], ["tape", 1, 1, 1], ["cloth", 1, 2, 1]];
const TOOLS = [["bolts", 1, 4, 5], ["nails", 2, 6, 5], ["tape", 1, 2, 4], ["plastic", 1, 3, 3], ["ingot", 1, 2, 2], ["disc", 1, 1, 1.2], ["battery", 1, 1, 0.5], ["crowbar", 1, 1, 0.5], ["steel", 1, 2, 1, 1], ["motor", 1, 1, 0.6, 1], ["fuel", 1, 1, 0.7]];
export const POOLS = {
  shop: { shelf: true, items: SHOP },
  // Drinks behind glass, frozen food, preserves.
  drinks: { shelf: true, items: [["water", 1, 3, 5], ["soda", 1, 3, 6]] },
  frozen: { shelf: true, items: [["meat", 1, 2, 2], ["stew", 1, 2, 3], ["berry", 1, 4, 3]] },
  preserves: { shelf: true, items: [["jam", 1, 3, 4], ["can", 1, 3, 4], ["stew", 1, 2, 4], ["honey", 1, 2, 1], ["apple", 2, 5, 2]] },
  store: { shelf: true, items: [["can", 1, 3, 5], ["stew", 1, 2, 5], ["water", 1, 3, 4], ["crackers", 2, 5, 4], ["choco", 1, 3, 2], ["soda", 1, 3, 3], ["jam", 1, 2, 3]] },
  medicine: { shelf: true, items: [["bandage", 1, 2, 6], ["med", 1, 1, 2], ["cloth", 1, 3, 2], ["kit", 1, 1, 0.6, 1]] },
  parts: { shelf: true, items: TOOLS },
  linen: { shelf: true, items: [["cloth", 1, 3, 8], ["rope", 1, 2, 1]] },
  armoury: { shelf: true, items: [["powder", 2, 6, 5], ["lead", 2, 6, 3], ["spring", 1, 2, 1.5], ["tube", 1, 1, 0.4], ["receiver", 1, 1, 0.3], ["pistol", 1, 1, 1.5, 1], ["shotgun", 1, 1, 0.7, 2], ["rifle", 1, 1, 0.7, 2], ["smg", 1, 1, 0.5, 2], ["kevlar", 1, 2, 2], ["bandage", 1, 3, 2], ["helmet", 1, 1, 0.7, 1], ["armor", 1, 1, 0.5, 2], ["berets", 1, 1, 0.7, 1], ["silencer", 1, 1, 0.06], ["longbarrel", 1, 1, 0.06], ["foregrip", 1, 1, 0.08], ["laser", 1, 1, 0.04, 2], ["bigmag", 1, 1, 0.05, 2]] },
  guns: { items: [["pistol", 1, 1, 3], ["shotgun", 1, 1, 2, 1], ["rifle", 1, 1, 1, 2], ["powder", 2, 5, 2]] },

  kitchen: { items: [["can", 1, 2, 5], ["crackers", 1, 4, 4], ["water", 1, 1, 3], ["jam", 1, 1, 2], ["choco", 1, 1, 1], ["cloth", 1, 2, 1], ["stew", 1, 2, 1, 1]] },
  fridge: { items: [["soda", 1, 2, 4], ["water", 1, 2, 4], ["apple", 1, 3, 3], ["jam", 1, 1, 2], ["stew", 1, 1, 2], ["meat", 1, 1, 1]] },
  table: { items: [["can", 1, 1, 3], ["water", 1, 1, 3], ["crackers", 1, 3, 3], ["apple", 1, 2, 2], ["soda", 1, 1, 2]] },
  clothes: { items: [["cloth", 1, 3, 7], ["rope", 1, 1, 2], ["hide", 1, 1, 1], ["cap", 1, 1, 0.8], ["jeans", 1, 1, 0.7], ["boots", 1, 1, 0.6], ["pads", 1, 1, 0.4, 1], ["berets", 1, 1, 0.4, 1], ["leather", 1, 1, 0.25, 1], ["highboots", 1, 1, 0.25]] },
  drawer: { items: [["tape", 1, 1, 3], ["nails", 2, 4, 3], ["bandage", 1, 1, 3], ["cloth", 1, 1, 2], ["bolts", 1, 2, 2], ["powder", 1, 2, 0.6], ["pistol", 1, 1, 0.12], ["choco", 1, 1, 1], ["battery", 1, 1, 0.25]] },
  desk: { items: [["tape", 1, 2, 4], ["nails", 1, 4, 2], ["bandage", 1, 1, 2], ["powder", 1, 2, 0.8], ["pistol", 1, 1, 0.18], ["choco", 1, 2, 2], ["chip", 1, 1, 0.3, 1], ["battery", 1, 1, 0.5]] },
  toolbox: { items: TOOLS },
  car: { items: [["water", 1, 2, 3], ["can", 1, 1, 2], ["tape", 1, 1, 3], ["cloth", 1, 2, 3], ["bandage", 1, 1, 2], ["rope", 1, 1, 2], ["plastic", 1, 2, 2], ["battery", 1, 1, 0.5], ["crowbar", 1, 1, 0.5], ["pistol", 1, 1, 0.12], ["zipgun", 1, 1, 0.3], ["fuel", 1, 1, 3]] },
  wreck: { items: [["iron", 2, 4, 5], ["plastic", 1, 2, 3], ["bolts", 1, 3, 3], ["ingot", 1, 2, 2], ["copper", 1, 3, 2]] },
  suitcase: { items: [["cloth", 1, 3, 5], ["choco", 1, 2, 2], ["bandage", 1, 1, 2], ["water", 1, 1, 2], ["cap", 1, 1, 0.7], ["jeans", 1, 1, 0.7], ["boots", 1, 1, 0.5], ["tape", 1, 1, 1]] },
  trash: { items: [["cloth", 1, 1, 4], ["plastic", 1, 2, 4], ["nails", 1, 3, 2], ["can", 1, 1, 1.5], ["rope", 1, 1, 1]] },
  box: { items: [["can", 1, 2, 3], ["cloth", 1, 2, 3], ["nails", 2, 5, 3], ["tape", 1, 2, 2], ["plastic", 1, 3, 2], ["bandage", 1, 1, 1.5], ["crackers", 1, 4, 2]] },
  crate: { items: [["nails", 2, 5, 4], ["bolts", 1, 3, 3], ["can", 1, 2, 2], ["powder", 1, 3, 1.5], ["plastic", 1, 3, 2], ["rope", 1, 2, 2], ["stew", 1, 2, 1, 1]] },
  sack: { items: [["apple", 2, 5, 3], ["corn", 2, 5, 4], ["cloth", 1, 1, 2], ["seeds", 1, 3, 3]] },
  locker: { items: [["cloth", 1, 2, 4], ["bandage", 1, 2, 3], ["tape", 1, 1, 3], ["choco", 1, 1, 2], ["boots", 1, 1, 0.8], ["powder", 1, 3, 0.8], ["pistol", 1, 1, 0.2], ["pads", 1, 1, 0.5, 1]] },
  police: { items: [["pistol", 1, 1, 1.6], ["shotgun", 1, 1, 0.5], ["powder", 2, 5, 3], ["lead", 2, 4, 1.5], ["bandage", 1, 2, 3], ["kevlar", 1, 1, 1.6], ["berets", 1, 1, 0.8], ["helmet", 1, 1, 0.7], ["pads", 1, 1, 0.6], ["tape", 1, 1, 2], ["silencer", 1, 1, 0.05]] },
  safe: { items: [["powder", 6, 14, 3], ["lead", 5, 12, 2], ["smg", 1, 1, 1], ["chip", 1, 2, 2], ["kit", 1, 1, 2], ["steel", 2, 4, 3], ["kevlar", 1, 3, 2], ["receiver", 1, 1, 1.5], ["tube", 1, 1, 1.5], ["motor", 1, 1, 1], ["pistol", 1, 1, 1.4]] },
  lab: { items: [["med", 1, 1, 3], ["bandage", 1, 2, 3], ["plastic", 1, 2, 3], ["sulfur", 1, 3, 2], ["battery", 1, 1, 0.7], ["chip", 1, 1, 0.4, 1], ["kit", 1, 1, 0.5, 1]] },
  aid: { shelf: true, full: 0.45, items: [["water", 2, 5, 4], ["crackers", 3, 8, 4], ["stew", 1, 3, 3], ["bandage", 1, 3, 4], ["med", 1, 1, 2], ["kit", 1, 1, 0.5]] },
  army: { shelf: true, full: 0.5, items: [["powder", 3, 8, 3], ["lead", 3, 8, 2], ["spring", 1, 2, 1], ["pistol", 1, 1, 0.6], ["smg", 1, 1, 0.3], ["stew", 1, 3, 4], ["water", 2, 4, 3], ["kit", 1, 1, 1], ["kevlar", 1, 2, 2], ["helmet", 1, 1, 0.7]] },
  apples: { shelf: true, full: 0.9, items: [["apple", 3, 7, 1]] },
  // The bunker. calm: so much of the shelves is full, however well the door is locked, and the stacks are as they stand here.
  // slow: nobody brings anything new down here, so it takes much longer until there is something again.
  ration: { shelf: true, calm: 0.64, slow: true, items: [["can", 5, 9, 5], ["stew", 3, 7, 4], ["crackers", 6, 12, 4], ["water", 2, 6, 4], ["choco", 2, 5, 2], ["jam", 2, 4, 2]] },
  canteen: { items: [["stew", 1, 2, 3], ["can", 1, 3, 4], ["crackers", 2, 5, 3], ["water", 1, 3, 3], ["soda", 1, 2, 2], ["choco", 1, 2, 1], ["cloth", 1, 2, 1]] },
  barracks: { items: [["cloth", 1, 3, 3], ["bandage", 1, 3, 4], ["choco", 1, 2, 2], ["powder", 1, 4, 2], ["tape", 1, 2, 2], ["berets", 1, 1, 0.7], ["pads", 1, 1, 0.5], ["helmet", 1, 1, 0.4], ["pistol", 1, 1, 0.3]] },
  depot7: { shelf: true, calm: 0.36, items: [["bolts", 2, 5, 5], ["nails", 3, 8, 2], ["tape", 1, 3, 4], ["plastic", 2, 5, 4], ["steel", 1, 3, 3], ["disc", 1, 2, 2], ["spring", 1, 2, 2], ["copperbar", 1, 3, 2], ["motor", 1, 1, 0.8], ["battery", 1, 1, 1], ["chip", 1, 1, 0.5]] },
  arsenal: { shelf: true, calm: 0.55, slow: true, items: [["powder", 4, 9, 5], ["lead", 4, 9, 3], ["spring", 1, 2, 2], ["tube", 1, 1, 0.8], ["receiver", 1, 1, 0.8], ["kevlar", 1, 3, 3], ["bandage", 1, 3, 2], ["kit", 1, 1, 0.7], ["helmet", 1, 1, 1], ["armor", 1, 1, 0.5], ["berets", 1, 1, 0.8], ["pads", 1, 1, 0.8], ["nightglass", 1, 1, 0.8], ["tacpants", 1, 1, 0.2], ["assault", 1, 1, 0.2], ["laser", 1, 1, 0.1], ["bigmag", 1, 1, 0.1], ["silencer", 1, 1, 0.1]] },
  arms7: { shelf: true, calm: 0.25, slow: true, items: [["pistol", 1, 1, 1.4], ["shotgun", 1, 1, 2], ["rifle", 1, 1, 2]] },
  staff7: { calm: 0.5, items: [["bandage", 1, 3, 3], ["powder", 3, 8, 3], ["lead", 3, 7, 2], ["tape", 1, 3, 2], ["choco", 1, 3, 2], ["stew", 1, 2, 1.5], ["battery", 1, 1, 1], ["chip", 1, 1, 1], ["kevlar", 1, 2, 1], ["pistol", 1, 1, 0.7], ["kit", 1, 1, 0.5], ["motor", 1, 1, 0.4]] },
  lab7: { shelf: true, calm: 0.5, items: [["med", 1, 2, 3], ["kit", 1, 1, 0.8], ["chip", 1, 2, 1.4], ["sulfur", 2, 5, 2], ["plastic", 2, 4, 2], ["battery", 1, 1, 1], ["bandage", 2, 4, 3]] },
  vault7: { shelf: true, calm: 0.5, slow: true, items: [["titanbar", 1, 3, 3], ["steel", 2, 6, 4], ["chip", 1, 2, 2.4], ["kevlar", 2, 4, 3], ["kit", 1, 1, 0.9], ["receiver", 1, 1, 2], ["tube", 1, 1, 2], ["motor", 1, 1, 1.2], ["powder", 5, 12, 2], ["battery", 1, 1, 1], ["stew", 2, 5, 2], ["nightglass", 1, 1, 1.4]] },
  // The trading city. Its open shops have been searched before him, but there was so much of everything. What lies behind
  // grilles and shutters nobody has touched.
  grocery8: { shelf: true, full: 0.3, items: [["can", 1, 4, 5], ["crackers", 2, 6, 5], ["water", 1, 3, 3], ["stew", 1, 2, 3], ["choco", 1, 3, 3], ["jam", 1, 2, 2], ["soda", 1, 3, 2], ["honey", 1, 1, 0.6]] },
  drink8: { shelf: true, full: 0.34, items: [["water", 1, 4, 5], ["soda", 1, 4, 5]] },
  frozen8: { shelf: true, full: 0.4, items: [["stew", 1, 2, 4], ["berry", 2, 6, 3], ["meat", 1, 2, 1]] },
  larder8: { shelf: true, calm: 0.62, slow: true, items: [["can", 2, 5, 5], ["stew", 1, 4, 5], ["crackers", 3, 7, 4], ["water", 2, 5, 4], ["choco", 1, 4, 2], ["jam", 1, 3, 2], ["honey", 1, 2, 1]] },
  store8: { shelf: true, calm: 0.34, items: [["can", 1, 3, 4], ["water", 1, 4, 3], ["plastic", 1, 4, 3], ["cloth", 1, 4, 3], ["tape", 1, 3, 2], ["crackers", 2, 6, 3], ["battery", 1, 1, 0.5]] },
  tools8: { shelf: true, full: 0.3, items: [["bolts", 2, 6, 5], ["nails", 3, 9, 5], ["tape", 1, 3, 4], ["disc", 1, 2, 2], ["ingot", 1, 3, 2], ["steel", 1, 2, 1.6], ["plastic", 1, 4, 2], ["rope", 1, 3, 1.5], ["crowbar", 1, 1, 0.5], ["wrench", 1, 1, 0.3], ["motor", 1, 1, 0.4]] },
  tech8: { shelf: true, calm: 0.36, items: [["chip", 1, 2, 3], ["battery", 1, 2, 3], ["copperbar", 1, 3, 3], ["plastic", 2, 5, 4], ["tape", 1, 3, 3], ["motor", 1, 1, 1]] },
  // Whatever the body kit of the car is made of.
  kit8: { shelf: true, calm: 0.42, slow: true, items: [["bolts", 3, 8, 5], ["steel", 2, 5, 4], ["plate", 1, 3, 3.4], ["ingot", 2, 4, 3], ["copperbar", 1, 3, 2], ["nails", 4, 9, 2], ["plastic", 2, 5, 2], ["battery", 1, 1, 1], ["motor", 1, 1, 0.8], ["chip", 1, 1, 0.7]] },
  fashion8: { shelf: true, full: 0.3, items: [["cloth", 2, 5, 6], ["jeans", 1, 1, 1.2], ["boots", 1, 1, 1], ["cap", 1, 1, 1.2], ["jacket", 1, 1, 1], ["hide", 1, 2, 1], ["pads", 1, 1, 0.4], ["berets", 1, 1, 0.4], ["leather", 1, 1, 0.5], ["chaps", 1, 1, 0.5], ["highboots", 1, 1, 0.5]] },
  sport8: { shelf: true, full: 0.26, items: [["bat", 1, 1, 2.4], ["goggles", 1, 1, 1], ["helmet", 1, 1, 1], ["pads", 1, 1, 1], ["rope", 1, 3, 2.4], ["bandage", 1, 3, 2], ["water", 1, 2, 2], ["choco", 1, 3, 2], ["berets", 1, 1, 0.4]] },
  hunter8: { shelf: true, calm: 0.5, slow: true, items: [["powder", 3, 8, 5], ["lead", 3, 8, 3], ["rope", 1, 3, 2], ["hide", 1, 3, 1.4], ["knife", 1, 1, 1], ["kevlar", 1, 2, 1], ["stew", 1, 2, 1.4], ["spring", 1, 2, 1]] },
  guns8: { shelf: true, calm: 0.5, slow: true, items: [["shotgun", 1, 1, 2.4], ["rifle", 1, 1, 2.4], ["pistol", 1, 1, 1.4], ["crossbow", 1, 1, 0.8]] },
  gold8: { shelf: true, calm: 0.8, slow: true, items: [["gold", 1, 3, 4], ["gem", 1, 1, 1]] },
  safe8: { calm: 0.8, slow: true, items: [["gold", 3, 6, 3], ["gem", 1, 2, 2], ["chip", 1, 2, 1], ["kit", 1, 1, 0.6]] },
  toys8: { items: [["cloth", 1, 2, 3], ["plastic", 1, 3, 4], ["battery", 1, 1, 0.7], ["choco", 1, 2, 2]] },
  // The old airfield: what a plane is made of, cases nobody has fetched, what hung ready for the firemen, the boxes of the guard.
  aero12: { shelf: true, calm: 0.42, slow: true, items: [["dural", 1, 4, 5], ["bolts", 3, 8, 5], ["steel", 1, 4, 3], ["copperbar", 1, 3, 2], ["tape", 1, 3, 2], ["plastic", 2, 5, 2], ["battery", 1, 1, 1], ["motor", 1, 1, 0.9], ["chip", 1, 1, 0.7], ["fuel", 1, 1, 0.6]] },
  dural12: { shelf: true, calm: 0.62, slow: true, items: [["dural", 3, 7, 1]] },
  case12: { calm: 0.45, slow: true, items: [["cloth", 1, 3, 5], ["choco", 1, 2, 2.4], ["bandage", 1, 2, 2.2], ["water", 1, 1, 2], ["soda", 1, 2, 1.4], ["cap", 1, 1, 0.7], ["jeans", 1, 1, 0.7], ["boots", 1, 1, 0.5], ["tape", 1, 1, 1]] },
  safe12: { calm: 0.6, slow: true, items: [["gold", 1, 4, 3], ["gem", 1, 1, 1], ["chip", 1, 2, 2], ["kit", 1, 1, 1.6], ["steel", 2, 4, 2], ["kevlar", 1, 3, 2], ["receiver", 1, 1, 1.2], ["smg", 1, 1, 0.9], ["motor", 1, 1, 1]] },
  lost12: { calm: 0.5, slow: true, items: [["cloth", 1, 4, 4], ["choco", 1, 3, 2.4], ["bandage", 1, 3, 2.4], ["water", 1, 2, 2], ["soda", 1, 3, 1.6], ["gold", 1, 2, 1.3], ["med", 1, 1, 1.2], ["jeans", 1, 1, 1], ["boots", 1, 1, 0.9], ["cap", 1, 1, 0.9], ["jacket", 1, 1, 0.8], ["battery", 1, 1, 0.6], ["kevlar", 1, 1, 0.5], ["gem", 1, 1, 0.25]] },
  fire12: { calm: 0.5, slow: true, items: [["bandage", 1, 3, 3], ["rope", 1, 3, 2], ["cloth", 1, 3, 2], ["axe", 1, 1, 1.4], ["helmet", 1, 1, 1.4], ["pads", 1, 1, 1.2], ["berets", 1, 1, 1.2], ["crowbar", 1, 1, 1], ["med", 1, 1, 1]] },
  arms12: { calm: 0.7, slow: true, items: [["powder", 5, 12, 4], ["lead", 4, 10, 3], ["kevlar", 1, 3, 2], ["kit", 1, 1, 1], ["rifle", 1, 1, 0.8], ["receiver", 1, 1, 0.8], ["smg", 1, 1, 0.7]] },
  honey: { items: [["honey", 1, 2, 1]] },
  petrol: { items: [["fuel", 1, 1, 1]] },
  tires: { items: [["bolts", 1, 3, 4], ["rope", 1, 1, 2], ["tape", 1, 1, 2], ["steel", 1, 1, 1]] },
};
// Whatever is news when he finds it. One handful of each of them lies in one place and no more, see haul.js.
export const SPECIAL = ["spring", "tube", "receiver", "motor", "battery", "chip", "kevlar"];
// What may lie there instead, now and then: a little of what is neither food nor medicine nor metal, or the place would have more of
// that than it always had.
const FILLER = ["powder", "lead", "tape", "rope", "cloth", "plastic", "nails"];
const EMPTY = [0.36, 0.12, 0], FULL = [0.07, 0.38, 1];
// Fills a box with `room` cells. The same seed always gives the same things. keep(k): whether one of the special things may stay here.
export function roll(name, tier, seed, room, sure = {}, keep = null) {
  const pool = POOLS[name], r = random(seed); let list = Object.entries(sure).map(([k, n]) => ({ k, n })), fits = pool.items.filter((v) => tier >= (v[4] || 0)), total = fits.reduce((a, v) => a + v[3], 0);
  const pick = () => { let v = r() * total; return fits.find((q) => (v -= q[3]) < 0) || fits[0]; };
  let want;
  if (pool.calm) want = Math.round(room * pool.calm * (0.85 + r() * 0.3));
  else if (pool.shelf) want = Math.round(room * (tier ? FULL[tier] : pool.full ?? FULL[0]) * (tier === 2 ? 1 : 0.7 + r() * 0.6) + (tier || pool.full ? 0 : r() * 0.6));
  else want = r() < EMPTY[tier] ? 0 : [1 + (r() < 0.35 ? 1 : 0), 2 + Math.floor(r() * 2), Math.ceil(room * 0.8)][tier];
  for (let i = 0; i < want && list.length < room; i++) {
    const [k, a, b] = pick(), it = ITEMS[k], max = it.max || 1;
    // Behind a grille the stacks are full, behind boards they are fair.
    const n = max === 1 ? 1 : Math.min(max, tier === 2 && !pool.calm ? Math.ceil(max * (0.6 + r() * 0.4)) : Math.round((a + Math.floor(r() * (b - a + 1))) * (tier && !pool.calm ? 1.6 : 1)));
    list.push({ k, n: Math.max(1, n) });
  }
  if (keep) {
    const other = fits.filter((v) => FILLER.includes(v[0]));
    list = list.flatMap((o) => { if (!SPECIAL.includes(o.k) || keep(o.k)) return [o]; const v = other[Math.floor(r() * other.length * 2)]; return v ? [{ k: v[0], n: Math.ceil(v[1] / 2) }] : []; });
  }
  // Somebody has used it before him. Clothes nobody has kept that were no good any more.
  for (const o of list) if (ITEMS[o.k].wear) o.w = Math.ceil(ITEMS[o.k].wear * (tier ? 0.6 + r() * 0.4 : (ITEMS[o.k].def ? 0.4 : 0.35) + r() * 0.3));
  return list;
}
// Seconds of play until a place fills up again, by lock. The last one: what is kept in the bunker.
export const AGAIN = [1800, 2700, 5400, 14400];
