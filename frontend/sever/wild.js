// The wood lies all around, and nobody ever comes into the same one twice. On every trip to a wood or a mine the dice say what
// lies there: which ground, which light, what grows, who walks about, and whether something has happened. All of it follows from
// one number, s.wild.seed, so the place is the same one after a new start of the page and after a run that was broken off.
// Rules without a screen, so that tests can cover them. The ground is drawn by grounds.js and pits.js, what has happened there
// by eventprops.js.
import { isWild, spotOf, spotsOf } from "./atlas.js";
import { KINDS, arriving, happens, signsOn } from "./events.js";
import { random } from "./loot.js";
import { settleLuck, turn } from "./haul.js";
import { come } from "./posts.js";
import { ZONES } from "./data.js";

// ---------- light and weather ----------
// The same words as in MOODS, see world.js, and what falls from the sky. wet: how much of the ground is puddles, rain, snow: how
// much of it is in the air, mist: how thick it lies between the trees, dark: lamps are lit.
export const SKIES = {
  day: { sun: 0xffd49c, power: 3.7, dir: [-9, 12, 8], sky: 0xb4d8d8, earth: 0x647564, fill: 2.6, fog: 0x1d302c, near: 21, far: 40, grass: 0x9ab492, air: 0.8 },
  mist: { sun: 0xfff0d8, power: 2.5, dir: [-12, 8, 5], sky: 0xd0dce0, earth: 0x7c8a84, fill: 3.1, fog: 0x45565a, near: 13, far: 33, grass: 0x9cb09c, air: 1.1, mist: 1 },
  low: { sun: 0xffb874, power: 5.4, dir: [-14, 7.4, 3.5], sky: 0xbcc4e0, earth: 0x706a62, fill: 2.9, fog: 0x2a2428, near: 20, far: 40, grass: 0x9cae82, air: 0.9 },
  rain: { sun: 0xb4c8e0, power: 1.5, dir: [-5, 14, 6], sky: 0x9cb4c6, earth: 0x56625e, fill: 2.7, fog: 0x1c262c, near: 17, far: 36, grass: 0x7c9c80, air: 1, wet: 1, rain: 0.8 },
  dusk: { sun: 0x98a8ec, power: 2, dir: [-9, 11, 6], sky: 0x8c9ac8, earth: 0x4c5560, fill: 2.7, fog: 0x0f141e, near: 18, far: 36, grass: 0x7c9290, air: 0.8, dark: true },
  gold: { sun: 0xffc884, power: 4.5, dir: [-11, 9.5, 6], sky: 0xc4ccd8, earth: 0x766a50, fill: 2.6, fog: 0x2a281c, near: 21, far: 41, grass: 0xb0ae76, air: 0.9 },
  grey: { sun: 0xdcdcd8, power: 2.4, dir: [-7, 13, 7], sky: 0xb8c4cc, earth: 0x66686a, fill: 3, fog: 0x24282b, near: 19, far: 39, grass: 0xa09c84, air: 0.8 },
  dust: { sun: 0xffc890, power: 4.6, dir: [-10, 12, 3], sky: 0xd4c8c4, earth: 0x8a7258, fill: 2.5, fog: 0x3a2c20, near: 20, far: 40, grass: 0xc0ac84, air: 0.8 },
  night: { sun: 0x8eaaf4, power: 2, dir: [-7, 13, 7], sky: 0x7086ac, earth: 0x36424a, fill: 2.6, fog: 0x0a0f16, near: 18, far: 35, grass: 0x6c8886, air: 0.7, dark: true },
  // The black wood: never bright. Fog between the trunks, a storm, and the first snow.
  murk: { sun: 0xb8c8d0, power: 2.1, dir: [-6, 13, 7], sky: 0x94a8ae, earth: 0x4a544e, fill: 3, fog: 0x1a2426, near: 17, far: 35, grass: 0x7e9686, air: 0.9, mist: 0.7, dark: true },
  storm: { sun: 0x9cb0cc, power: 1.5, dir: [-4, 14, 6], sky: 0x8aa0b6, earth: 0x424c4a, fill: 2.9, fog: 0x10181c, near: 18, far: 35, grass: 0x66857a, air: 1, wet: 1, rain: 1.3, dark: true },
  snow: { sun: 0xdce8ff, power: 2.3, dir: [-10, 10, 6], sky: 0xb4c8e0, earth: 0x74808c, fill: 2.7, fog: 0x2a343f, near: 16, far: 35, grass: 0xa4b0ae, air: 1, snow: 1 },
};

// ---------- five kinds of places ----------
// edge: how far it is from the middle to the green border. grounds, skies: what may lie there and how often. grows: so many of
// each, foes: who walks about, crates: so many boxes. What a trip brings is what it always brought: these are the numbers of the
// old wood and the old quarry, measured before.
export const LANDS = {
  1: {
    edge: 23, grounds: { glade: 3, road: 3, pond: 3, brook: 3, ravine: 2, felled: 2, masts: 2, burnt: 1 }, skies: { day: 4, mist: 3, low: 3, rain: 2, gold: 2, dusk: 1 },
    // A little iron: enough to go on building until the way to the mine is free, where there is plenty.
    grows: { tree: 17, birch: 13, rock: 7, ore: 3, stick: 16, grass: 18, bush: 11, pebble: 7 }, crates: 4,
    foes: { deer: 5, walker: 5, runner: 2, wolf: 2 },
  },
  2: {
    edge: 23, grounds: { pit: 3, tubs: 3, lake: 2, heaps: 3, tower: 2 }, skies: { dust: 4, low: 3, grey: 3, day: 2, rain: 1, dusk: 1 },
    grows: { ore: 14, copper: 8, coal: 8, rock: 10, tree: 5, pebble: 14, stick: 7, grass: 8, bush: 4 }, crates: 4,
    foes: { walker: 4, runner: 2, heavy: 2, spitter: 1, wolf: 2 },
  },
  9: {
    edge: 26, grounds: { road: 3, brook: 2, ravine: 3, trenches: 3, ruins: 3, pond: 2, glade: 2, felled: 2, masts: 2 }, skies: { gold: 4, rain: 2, low: 3, mist: 2, grey: 2, dusk: 1 },
    grows: { oak: 12, birch: 9, tree: 4, rock: 7, stick: 14, grass: 12, bush: 9, pebble: 6 }, crates: 4,
    foes: { deer: 3, wolf: 5, walker: 3, farmer: 3, runner: 2, heavy: 2, leaper: 1 },
  },
  10: {
    edge: 26, grounds: { tower: 3, pit: 3, tubs: 3, lake: 2, heaps: 2, canyon: 3 }, skies: { grey: 4, rain: 2, dusk: 3, low: 2, night: 1 },
    grows: { lead: 8, sulfur: 7, coal: 9, ore: 8, rock: 7, pebble: 12, stick: 6, tree: 4, grass: 6, bush: 3 }, crates: 4, titan: 3,
    foes: { walker: 3, citizen: 2, runner: 2, heavy: 4, bloater: 1, spitter: 2 },
  },
  11: {
    edge: 29, grounds: { bog: 3, burnt: 3, trenches: 3, ruins: 2, ravine: 2, masts: 2, road: 1 }, skies: { murk: 4, night: 3, storm: 2, snow: 3 },
    grows: { maple: 11, oak: 9, birch: 3, rock: 6, stick: 12, grass: 9, bush: 9, pebble: 5 }, crates: 5,
    foes: { heavy: 4, spitter: 2, screamer: 2, leaper: 4, soldier: 4, citizen: 2, wolf: 3 },
  },
};
export const GROUNDS = [...new Set(Object.values(LANDS).flatMap((l) => Object.keys(l.grounds)))];
// What the first trip of a new game looks like: friendly, and nothing has happened there.
const FIRST = { ground: "glade", sky: "day" };

// No fire has gone through a wood under fresh snow, and no planks can be seen there.
const CLASH = { burnt: ["snow", "storm", "rain"], bog: ["snow"] };

// From which side he comes: so many quarters the sheet of a wood is turned, see lay() in layout.js. Without a turn he comes from below, where he sees
// farthest, with two of them from above, and what lies before him then is soon out of the picture. VIEW: a post is never drawn like that.
export const SIDES = [0, 0, 0, 1, 1, 3, 3, 2], turned = (seed) => SIDES[Math.floor(random(seed)() * SIDES.length)];
const VIEW = (seed) => turned(seed) !== 2;

// One of them by weight, but none of `not` as long as there is something else.
export function draw(weights, r, not = []) {
  let list = Object.entries(weights).filter(([k]) => !not.includes(k));
  if (!list.length) list = Object.entries(weights);
  let v = r() * list.reduce((a, [, n]) => a + n, 0);
  return (list.find(([, n]) => (v -= n) < 0) || list[0])[0];
}

// ---------- he sets out ----------
const WILD = /^(1|2|9|10|11):/;
// The names of what is taken there carry the number of the wood.
export const mark = (w) => w.zone + ":" + w.seed.toString(36) + ":";
// Whatever belongs to a wood he is not in any more is thrown away, or the save would grow with every trip. Only a wood that is
// marked on the map stays as he left it, see events.js: that is kept with its mark.
export function sweep(s) {
  const w = s.wild, sign = w?.seed && (s.signs || []).find((q) => q.seed === w.seed), own = sign ? mark(w) : null;
  // At home it is kept already.
  if (sign && !sign.kept) sign.kept = { taken: Object.fromEntries(Object.entries(s.taken).filter(([k]) => k.startsWith(own))), place: s.places?.[w.zone] || null };
  for (const list of [s.taken, s.rests]) for (const k of Object.keys(list || {})) if (WILD.test(k)) delete list[k];
  for (const zone of Object.keys(LANDS)) if (s.places) delete s.places[zone];
}
// He arrives in a wood or a mine: a new one, unless this one is marked on the map and he has been there already. s.bound: the
// point of the map he has chosen. Called when he comes to any place at all: also what he has heard of on the radio runs out.
// wanted: what has to have happened there, because one of the five waits in the wagon or the trailer that comes with it, see needs() in
// knock.js. A sign on the map is stronger: then a box is put into the wood that is there, see knocker.js.
export function setOut(s, zone, dice = Math.random, wanted = null) {
  sweep(s);
  turn(s, zone, dice);
  const bound = s.bound, old = s.wild && typeof s.wild === "object" ? s.wild : {}, spot = spotOf(bound)?.zone === zone ? bound : isWild(zone) ? spotsOf(zone)[0].id : null;
  delete s.bound;
  const sign = arriving(s, zone ? spot || "far" : null);
  if (!isWild(zone)) return null;
  // Nobody has been in the wild before: a first trip like out of a book.
  const first = !old.seed && !s.count?.["zone:" + zone] && zone === 1, land = LANDS[zone], again = sign?.seed && sign.seed;
  let seed = again || 1 + Math.floor(dice() * 2147483000);
  const event = sign ? sign.kind : wanted || (first ? null : happens(s, zone, old, dice)), post = event === "post";
  while (post && !again && !VIEW(seed)) seed = 1 + Math.floor(dice() * 2147483000);
  const r = random(seed);
  const last = (old.last || []).filter(Boolean), kept = again ? sign : null;
  // What has happened may ask for its own ground: an aeroplane needs the aisle it has cut, a train its rails.
  const ground = kept?.ground || (event && KINDS[event].ground?.(zone)) || (first ? FIRST.ground : draw(land.grounds, r, last.map((v) => v.split("/")[0]))), sky = kept?.sky || (first ? FIRST.sky : draw(land.skies, r, [...last.slice(-1).map((v) => v.split("/")[1]), ...(CLASH[ground] || [])]));
  s.wild = { zone, spot, seed, ground, sky, event, dry: event ? 0 : (old.dry || 0) + (first ? 0 : 1), past: [...(old.past || []), ...(event ? [event] : [])].slice(-2), last: [...last, ground + "/" + sky].slice(-3), trips: (old.trips || 0) + 1, ...(post ? come(s, sign) : {}) };
  if (sign) {
    Object.assign(sign, { seed, ground, sky, ...(post ? { form: s.wild.form, back: s.wild.back, came: 1 } : {}) });
    s.wild.told = sign.told ? 1 : 0;
    s.wild.seen = sign.seen || 0;
    if (sign.kept) { Object.assign(s.taken, sign.kept.taken); if (sign.kept.place) s.places[zone] = sign.kept.place; delete sign.kept; }
  }
  return s.wild;
}
// Older games know nothing of all this: whoever stands in the wood or in the quarry when the page is loaded wakes up in a new
// one. True when that has just happened.
export function wake(s, dice) {
  if (!isWild(s.zone) || fits(s.wild, s.zone)) return false;
  setOut(s, s.zone, dice);
  s.dead = [];
  s.open = {};
  // Who is on his way home with him stands beside him.
  if (s.follow) { delete s.follow.x; delete s.follow.z; }
  return true;
}
const fits = (w, zone) => !!w && w.zone === zone && Number.isFinite(w.seed) && !!SKIES[w.sky] && typeof w.ground === "string" && spotOf(w.spot)?.zone === zone;
// Whatever a save says about it, only what makes sense is used.
export function settleWild(s) {
  settleLuck(s);
  const w = s.wild;
  const signs = (Array.isArray(s.signs) ? s.signs : []).filter((q) => spotOf(q?.spot) && KINDS[q.kind] && q.left > 0), two = signs.filter((q) => !q.waits).slice(0, 2), own = signs.find((q) => q.waits);
  s.signs = signs.filter((q) => two.includes(q) || q === own);
  if (!w || typeof w !== "object" || !LANDS[w.zone] || !fits(w, w.zone)) { if (w) delete s.wild; } else if (w.event && !KINDS[w.event]) w.event = null;
  return s;
}

// ---------- for the game ----------
export const moodOf = (s) => ({ ...(SKIES[s.wild?.sky] || SKIES.day) });
// What this wood is called: the name of its point on the map.
export const titleOf = (s, zone) => (isWild(zone) && s.wild?.zone === zone ? spotOf(s.wild.spot)?.name : null) || ZONES[zone].name;
export const placeOf = (spot) => spotOf(spot)?.name || "";
export { isWild, signsOn };
