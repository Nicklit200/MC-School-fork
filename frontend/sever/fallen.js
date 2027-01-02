// Whoever dies out there loses his backpack, and it lies where he fell until he fetches it: s.fallen = { at, back, list }.
// at: { road, m, x, spot }: metres along that road from its near end and to the side, or { zone, spot, seed, x, z, l }: in that place. spot: which of
// the woods or mines it is, see atlas.js, seed: which one of them, for they are new every time. out: he has carried it there himself, and its flare
// has burnt out. back: the backpack itself, or null: then his things lie in a bundle. list: all that was in it. got: he has it with him, and it
// will lie beside him where he arrives. At home the backpack lies among its things in list, for there everything goes onto the shelves the same
// way. There is never more than one of it. Rules without a screen: how it stands beside a road is in
// wayside.js, how it looks in flare.js, what he does with it in backpack.js.
import { isWild, spotOf, spotsOf } from "./atlas.js";
import { ITEMS, ZONES } from "./data.js";
import { lasts, sane as fitting } from "./gunmods.js";
import { ROADS, path } from "./roads.js";

const first = (zone) => spotsOf(zone)[0].id, round = (v) => Math.round(v * 100) / 100, isBack = (o) => ITEMS[o?.k]?.slot === "back";
// Which of the woods or mines he is in.
const woodOf = (s) => (spotOf(s.wild?.spot)?.zone === s.zone ? s.wild.spot : first(s.zone));
// Where he stands now, in the form it is written down.
export const hereOf = (s, { x, z, l = 0 } = s) => ({ zone: s.zone, ...(isWild(s.zone) ? { spot: woodOf(s), ...(s.wild?.seed ? { seed: s.wild.seed } : {}) } : {}), x: round(x), z: round(z), l: l || 0 });
// Does it lie in the place he is in?
export const isHere = (s) => { const at = s.fallen?.at; return !!at && !s.fallen.got && at.zone === s.zone && (!isWild(s.zone) || at.spot === woodOf(s)); };
// Which backpack it is, or null: a bundle.
export const lookOf = (f) => [f?.back, ...(f?.list || [])].find(isBack)?.k || null;
// Everything of it, the backpack first.
export const allOf = (f) => (f ? [f.back, ...f.list].filter(Boolean) : []);

// ---------- he dies ----------
// fell: what was in his pockets and in his backpack, at: where on a road, see stretch(), or nothing: then it is the place he is in. With empty
// pockets everything stays as it is, unless he had it with him already: then it lies here now. Whatever he has lost before is gone with this,
// but for what he had with him or had carried to this very place: that lies in the new one. Returns what has to go onto the shelves: what
// lies in his own yard is never lost.
export function lose(s, fell, at = null) {
  const old = s.fallen || null, spot = at || (s.zone ? hereOf(s) : null), his = !!old && (!!old.got || (!at && !!old.at.out && isHere(s)));
  if (!spot || (!fell.length && !old?.got)) return [];
  const back = fell.length ? s.gear.back : null, all = [back, ...fell, ...(his ? allOf(old) : [])].filter(Boolean), i = all.findIndex(isBack);
  if (back) s.gear.back = null;
  const [own] = i < 0 ? [null] : all.splice(i, 1);
  s.fallen = { at: spot, back: own, list: all };
  return old && !his && old.at.zone === 0 ? allOf(old) : [];
}
// Where on a road that was. run: see roads.js, spot: which of the lines on the map he was on.
export const stretch = (run, road, spot = null) => ({ road: road.id, m: round(run.back ? road.length - run.m : run.m), x: round(run.back ? -run.x : run.x), ...(spot ? { spot } : {}) });

// ---------- the ways ----------
// The ways he takes from one place to another, one after the other: [{ road, back, spot }]. spot: the point he is going to. The three woods near
// the house have one road, but each has its own line on the map, and the backpack lies on one of them. From one wood into another one he goes
// past his own door.
export function waysOf(s, from, to, spot = null) {
  const end = isWild(to) ? (spotOf(spot)?.zone === to ? spot : first(to)) : null, start = from === s.zone && isWild(from) ? woodOf(s) : null;
  const links = from !== to ? path(s, from, to) : start && end !== start ? [...path(s, from, 0), ...path(s, 0, to)] : [], n = links.length;
  return links.map(({ road, to: z }, i) => { const back = z === road.from, wild = isWild(road.to); return { road, back, spot: !wild ? null : back ? (i || from !== road.to || !start ? first(road.to) : start) : i === n - 1 && to === road.to ? end : first(road.to) }; });
}
const on = (s, way) => s.fallen?.at.road === way.road.id && (s.fallen.at.spot || null) === way.spot;
// Which of the lines he is on when he runs along this road on his way to a place.
export const lineOf = (s, to, road, spot = null) => (waysOf(s, s.zone, to, spot).find((w) => w.road === road) || { spot: isWild(road.to) ? first(road.to) : null }).spot;
// Does it stand beside this road? Then the run has to know of it: { m, x }, see stand() in wayside.js.
export const beside = (s, road, line) => (s.fallen && !s.fallen.got && on(s, { road, spot: line }) ? { m: s.fallen.at.m, x: s.fallen.at.x } : null);
// He comes past it without a run, because that part of the way is free or somebody leads him. road: the one he has to run on this trip, or
// nothing. "now": before that run, "then": after it, "": not at all.
export function passing(s, from, to, spot = null, road = null) {
  if (!s.fallen?.at.road || s.fallen.got) return "";
  const ways = waysOf(s, from, to, spot), at = road ? ways.findIndex((w) => w.road === road) : ways.length, i = ways.findIndex((w) => on(s, w));
  return i < 0 || i === at ? "" : i < at ? "now" : "then";
}
// For the card of a place on the map: one short line, or nothing.
export const noteOf = (s, zone, spot = null) => {
  const at = s.fallen?.at, line = isWild(zone) ? spot || first(zone) : null, pack = !!lookOf(s.fallen);
  if (!at) return "";
  if (!at.road) return at.zone === zone && (at.spot || null) === line ? (pack ? "Здесь ваш рюкзак" : "Здесь ваши вещи") : "";
  const { to } = ROADS[at.road];
  return (to === zone && (at.spot || null) === line) || (zone !== s.zone && waysOf(s, s.zone, zone, spot).some((w) => on(s, w))) ? (pack ? "Ваш рюкзак на этой дороге" : "Ваши вещи на этой дороге") : "";
};

// ---------- he has it ----------
export const pickUp = (s) => { if (s.fallen) s.fallen.got = 1; };
// He has not set out after all: it still lies where it was.
export const leave = (s) => { if (s.fallen) delete s.fallen.got; };
// What lies in his own yard, or null.
export const atHome = (s) => (s.fallen?.at.zone === 0 && !s.fallen.got ? s.fallen.list : null);
// He has arrived with it: here it lies now.
export function layDown(s, p) { s.fallen.at = { ...hereOf(s, p), out: 1 }; delete s.fallen.got; shut(s); }
// He looks into it: the backpack itself lies among the things, and there is room for what he wants to put in. The window works with this list.
export function opened(s) {
  const f = s.fallen, all = allOf(f);
  f.back = null;
  f.list = [...all, ...Array(Math.max(10, 5 * Math.ceil((all.length + 1) / 5)) - all.length).fill(null)];
  return f.list;
}
// He has looked into it. True when nothing is left in it: then it is gone.
export function shut(s) {
  const f = s.fallen;
  if (!f) return true;
  f.list = allOf(f);
  const i = f.at.zone === 0 ? -1 : f.list.findIndex(isBack);
  f.back = i < 0 ? null : f.list.splice(i, 1)[0];
  if (f.back || f.list.length) return false;
  delete s.fallen;
  return true;
}

// ---------- games from before ----------
// Whatever a game says about it, only what makes sense is used: a place there is, things there are, and somewhere between its two ends.
const fine = Number.isFinite, obj = (v) => !!v && typeof v === "object" && !Array.isArray(v);
function thing(o) {
  if (!obj(o) || !Object.hasOwn(ITEMS, o.k) || !(Math.floor(o.n) > 0)) return null;
  // A gun that has jammed has nothing left, and that is no mistake.
  const { max = 1, wear } = ITEMS[o.k], { mods, ...bare } = o, on = fitting(o.k, mods);
  return { ...bare, n: Math.min(max, Math.floor(o.n)), ...(wear && !(fine(o.w) && (o.w > 0 || (o.w === 0 && lasts(o.k)))) ? { w: wear } : {}), ...(on.length ? { mods: on } : {}) };
}
function sane(at) {
  if (!obj(at)) return null;
  const spot = (zone) => (isWild(zone) ? { spot: spotOf(at.spot)?.zone === zone ? at.spot : first(zone) } : {});
  if (at.road !== undefined) { const r = Object.hasOwn(ROADS, at.road) && ROADS[at.road]; return r && fine(at.m) && fine(at.x) && at.m >= 0 && at.m <= r.length && Math.abs(at.x) < 40 ? { road: r.id, m: at.m, x: at.x, ...spot(r.to) } : null; }
  return ZONES[at.zone] && Number.isInteger(at.zone) && fine(at.x) && fine(at.z) && Math.max(Math.abs(at.x), Math.abs(at.z)) < 90 ? { zone: at.zone, ...spot(at.zone), ...(fine(at.seed) && isWild(at.zone) ? { seed: at.seed } : {}), x: at.x, z: at.z, l: Number.isInteger(at.l) ? at.l : 0, ...(at.out ? { out: 1 } : {}) } : null;
}
export function settleFallen(s) {
  const f = s.fallen, at = obj(f) && sane(f.at);
  if (!at) { delete s.fallen; return s; }
  // The page went away while he had it with him: only whoever had got through already still has it, all others are where they set out.
  s.fallen = { at, back: null, list: [f.back, ...(Array.isArray(f.list) ? f.list : [])].map(thing).filter(Boolean), ...(f.got && ZONES[s.due] ? { got: 1 } : {}) };
  shut(s);
  return s;
}
