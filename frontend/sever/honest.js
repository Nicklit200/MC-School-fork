// A saved game is a text, and since it travels with a code it may come from anybody, see cloud.js. So nothing of it is believed: before the
// game reads it, every value becomes what it has to be. What the windows show as a number is one afterwards, what stands for a choice is one
// of those there are, and no text begins anything that a page could take for more than a text. Whatever is no good is left out, and then the
// game does as if it had never been there. A game that was really played comes out exactly as it went in.
//
// A new field of the game needs no line here: it keeps whatever is harmless, see plain(). Only what would do harm with a wrong kind of
// value stands in the table below.
import { BUFFS, FOLK, ITEMS, LOOKS } from "./data.js";

// So deep and so wide a game never is.
const DEEP = 10, WIDE = 20000, LONG = 200;
const own = (o, k) => Object.prototype.hasOwnProperty.call(o, k), isObject = (v) => !!v && typeof v === "object" && !Array.isArray(v);
// Nothing invisible, nothing that turns the direction of a text, and none of the signs with which a tag, a value of one or a word of a
// program begins.
const SIGNS = /[<>&"'`\\\p{C}\p{Zl}\p{Zp}]/gu, NEVER = ["__proto__", "constructor", "prototype"];
const isName = (k) => k.length <= 80 && !NEVER.includes(k) && k.search(SIGNS) < 0;

// Each of these takes a value and gives back what may stay of it. undefined: nothing.
const num = (lo = -1e13, hi = 1e13) => (v) => (typeof v === "number" ? Math.min(hi, Math.max(lo, v)) : undefined);
// Of things a number that was written down as a text has always counted as well.
const amount = (hi) => (v) => num(0, hi)(typeof v === "string" && /^\s*-?\d{1,15}(\.\d+)?\s*$/.test(v) ? +v : v);
const whole = (lo, hi) => (v) => (typeof v === "number" ? Math.floor(Math.min(hi, Math.max(lo, v))) : undefined);
// Yes or no. Here and there the game writes a one for a yes.
const flag = (v) => (typeof v === "boolean" ? v : undefined), yes = (v) => (v === 0 || v === 1 ? v : flag(v));
const words = (most) => (v) => (typeof v === "string" ? v.replace(SIGNS, "").slice(0, most) : undefined);
// The name of his hero is the one text he types himself. It stays as he has typed it, with its apostrophe and its pirate flag, because whoever
// shows it writes it as a text. Only what hides or turns round other words goes, and for the two signs of a tag stand two that look the same.
const HIDDEN = /[\p{Cc}\p{Cs}\p{Zl}\p{Zp}\u061c\u200b\u200e\u200f\u202a-\u202e\u2060-\u206f\ufeff]/gu;
const nick = (v) => (typeof v === "string" ? v.slice(0, 24).replace(HIDDEN, "").replace(/</g, "‹").replace(/>/g, "›") : undefined);
// The name of a thing, a place or a task.
const id = (v) => (typeof v === "string" && v.length <= 80 && v.search(SIGNS) < 0 ? v : undefined);
const one = (table) => (v) => (typeof v === "string" && own(table, v) ? v : undefined);
const or = (...kinds) => (v) => { for (const f of kinds) { const got = f(v); if (got !== undefined) return got; } return undefined; };
const nothing = (v) => (v === null ? null : undefined);
// Everything is put right where it stands, so that the order of it stays as well. hole: what takes the place of something that goes.
const list = (f, { hole, most = WIDE } = {}) => (v) => {
  if (!Array.isArray(v)) return undefined;
  if (v.length > most) v.length = most;
  for (let i = 0; i < v.length; i++) { const got = f(v[i]); v[i] = got === undefined ? hole : got; }
  if (hole === undefined && v.includes(undefined)) v.splice(0, v.length, ...v.filter((q) => q !== undefined));
  return v;
};
const each = (f, keys = null) => (v) => {
  if (!isObject(v)) return undefined;
  let n = 0;
  for (const k of Object.keys(v)) {
    const got = isName(k) && (!keys || own(keys, k)) && n < WIDE ? f(v[k]) : undefined;
    if (got === undefined) delete v[k]; else { v[k] = got; n++; }
  }
  return v;
};
// shape: what is known of it, must: without these it is nothing, rest: what becomes of everything else in it.
const shaped = (shape, { must = [], rest = (v) => plain(v) } = {}) => (v) => {
  if (!isObject(v)) return undefined;
  for (const k of Object.keys(v)) {
    const got = isName(k) ? (own(shape, k) ? shape[k] : rest)(v[k]) : undefined;
    if (got === undefined) delete v[k]; else v[k] = got;
  }
  return must.some((k) => !own(v, k)) ? undefined : v;
};
// What this version knows nothing about: numbers that are some, names, and no more of them than there can be.
function plain(v, depth = 0) {
  if (v === null || typeof v === "boolean") return v;
  if (typeof v === "number") return num()(v);
  if (typeof v === "string") return words(LONG)(v);
  if (typeof v !== "object" || depth > DEEP) return undefined;
  const inside = (q) => plain(q, depth + 1);
  return Array.isArray(v) ? list(inside, { hole: null })(v) : each(inside)(v);
}

const count = each(num()), spot = num(-500, 500), state = num(0, 99);
// A thing, and how much of it is left. What it is and how many there can be is looked at where things are put right, see rearm.js. All of
// them together have to find room somewhere, and putting away a million of them would take a phone an hour: room, so many cells.
const ROOM = 6000, SHARE = 2000, kind = shaped({ k: id, n: amount(1e6), w: amount(1e6), m: amount(1e6) });
let room = 0;
function thing(v) {
  const counted = isObject(v) && v.n !== undefined, o = kind(v), most = (own(ITEMS, o?.k ?? "") && ITEMS[o.k].max) || 1, cells = Math.ceil((o?.n ?? 1) / most), free = Math.min(room, SHARE);
  // How many of them there are is nonsense: then there are none.
  if (!o || (counted && !own(o, "n"))) return undefined;
  // What lies in one place, as the game writes everything down, always stays. And what says that it fills many of them never takes the room of all others.
  if (cells <= 1) return o;
  if (cells > free) o.n = free * most;
  room -= Math.max(0, Math.min(cells, free));
  return o;
}
const things = list(or(nothing, thing), { hole: null });
// What is somewhere, a thing or somebody: when it is nonsense where, it is there all the same.
const somewhere = (shape, must = []) => { const f = shaped(shape, { must }); return (v) => { const o = f(v); if (o) { o.x ??= 0; o.z ??= 0; } return o; }; };
// What somebody makes at a station, see labor.js and works.js.
const work = shaped({ k: id, n: num(0, 1e6), done: num(0, 1e6), t: num(), all: num(), full: num(), own: num(), took: count, worn: count, more: count });
const SHAPE = {
  // What the versions before have left behind, see restore().
  v: state, story: state, begun: state, cleared: state, rides: state, parts: state, arms: state, crafts: state, allied: state, autos: state, fog: state, learns: state, tenth: state, mortal: state, nodes: state, pace: state, rolls: state,
  look: or(nothing, shaped({ sex: whole(0, 1), skin: whole(0, LOOKS.skin.length - 1), tone: whole(0, LOOKS.tone.length - 1), hair: whole(0, LOOKS.hair.length - 1), beard: whole(0, LOOKS.beard.length - 1), name: nick })),
  zone: whole(0, 99), x: spot, z: spot, l: whole(-9, 99), due: whole(0, 99), dueAt: id, bound: or(nothing, id),
  xp: num(0, 1e8), hp: num(0, 1000), food: num(0, 200), water: num(0, 200), kills: whole(0, 1e9), time: num(0, 1e9), trips: whole(0, 1e7), step: whole(0, 1e4),
  skills: count, risen: flag, won: flag, steady: flag, wave: whole(0, 9), hordes: whole(0, 1e6), raid: or(nothing, one({ horde: 1, signal: 1 })),
  buff: or(nothing, shaped({ k: one(BUFFS), from: id, until: num() }, { must: ["k", "until"] })),
  bag: things, chest: things, truck: things, gift: things, closet: things, gear: each(or(nothing, thing)),
  built: list(somewhere({
    t: id, x: spot, z: spot, rot: num(-100, 100), hp: num(0, 1e6), grade: whole(0, 9), i: num(0, 999), k: or(nothing, id), crop: id, mod: id, at: num(), grown: num(), feed: num(), egg: num(), eggs: num(), wait: num(), left: num(), car: num(), loose: yes,
    store: things, in: things, out: things, line: things, ready: things, jobs: list(work), made: count, mine: work, from: list(num()),
  }, ["t"]), { most: 1000 }),
  taken: count, rests: each(things), dead: list(or(id, num(), nothing)), count, base: count, hands: count, keep: count, estate: count, took: count, stays: each(count),
  folk: each(somewhere({ x: spot, z: spot, rot: num(), t: num(), raw: num() }), FOLK), cast: each(one(FOLK)),
  follow: or(nothing, shaped({ k: one(FOLK), x: spot, z: spot, l: whole(-9, 99), t: num(), hp: or(nothing, num()) }, { must: ["k"] })),
  track: id, riding: id, sheath: or(nothing, id), watched: id, pin: or(nothing, id, shaped({ id, so: num() }, { must: ["id"] })),
  home: shaped({ t: id, grade: num(0, 9), mod: id }), stove: shaped({ t: id, mine: work }), fire: shaped({ t: id, heat: num(), burnt: num(), in: things, out: things }),
  orders: each(shaped({ at: num(), jobs: list(shaped({ k: id, n: num(), done: num(), keep: num(), now: work })), ready: things, made: count, extra: shaped({ k: id, n: num(), done: num(), keep: num(), now: work }) })),
  spots: each(list(num())), mended: list(id), ruins: list(shaped({ t: id, x: spot, z: spot, rot: num(), g: num(), i: num(), mod: id })),
  sound: shaped({ music: num(0, 1), sfx: num(0, 1) }),
  knock: or(nothing, shaped({ trip: num(), zone: num(), was: id, list: list(shaped({ id, what: id, lock: id, seed: num(), who: one(FOLK), team: list(id) }, { must: ["id", "what"] })), bag: list(plain), met: list(plain) })),
  // Which wood it is, see wild.js.
  wild: shaped({ zone: num(), seed: num(), trips: num(), dry: num(), seen: num(), ground: id, sky: id, spot: id, event: or(nothing, id), last: list(id), past: list(id) }),
  roads: each(shaped({ v: num(), of: num(), dead: list(id), been: flag, open: flag })),
  // The backpack he has lost, and what is in it, see fallen.js.
  fallen: or(nothing, shaped({ at: shaped({ road: id, m: num(), x: num(), zone: whole(0, 99), spot: id, seed: num(), z: num(), l: whole(-9, 99), out: num() }), back: or(nothing, thing), list: things, got: num() }, { must: ["at"] })),
  // What he is told once, see news() in game.js: texts of the game, and what came back to the storehouse.
  news: shaped({ moved: list(words(LONG)), estate: list((v) => (Array.isArray(v) && id(v[0]) !== undefined && Number.isFinite(v[1]) ? [v[0], v[1]] : undefined)) }),
  // The name of this game, and in which pages it was played, see cloud.js.
  id, line: each(whole(1, 1e12)),
};
const all = shaped(SHAPE);
// s: what stood in the text. Gives it back, or null when it is no game at all.
export function honest(s) { room = ROOM; return all(s) || null; }
// A text of any other kind, see migrate() in inventory.js.
export const harmless = (v) => plain(v);
