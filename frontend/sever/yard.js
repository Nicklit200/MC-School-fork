// Everything that stands at home: where a thing fits, how it is built, moved, turned, taken away and put together again.
// Rules without a screen, so that tests can cover them.
import { BUILDS, FOLK, FORT, GRADES, LEVELS, LOOSE, MEND, NODES, ORES, TRUNK } from "./data.js";
import { built, enough, fortHp, isFort, missing, note, staffed } from "./inventory.js";
import { lives } from "./people.js";
import { arrange, attempt, bring, cellsOf, fillOf, isShelf, pay, room as places, used } from "./stock.js";
import { dispose } from "./models.js";
import { doorstep, footprint } from "./world.js";
import { PARTS, needs } from "./cycle.js";
import { PARKED, covers, driveOf, garageOf, park, partsOf, berthOf } from "./bay.js";
import * as hall from "./carbay.js";
import { ROOMS as BIG } from "./halls.js";
import { held, inherit, olds } from "./works.js";
import { SET } from "./wheels.js";
import { hers, ripe, yieldOf } from "./field.js";

const Q = Math.PI / 2, low = (t) => t[0].toLowerCase() + t.slice(1);
const RUBBLE = { wall: "Обломки стены", loop: "Обломки бойницы", gate: "Обломки ворот", steelfence: "Обломки забора" }, FIXED = { well: "Колодец", truck: "«Гром»" };
export const titleOf = (o) => (o.ruin ? RUBBLE[o.ruin.t] : o.hole ? "Сломанная стена" : o.built ? BUILDS[o.t].name : o.spot ? LOOSE[o.t] : o.folk ? (o.rig ? o.name : o.guest ? "Палатка гостя" : FOLK[o.folk].home[+(o.t === "hut")]) : (o.t === "well" && o.fresh ? "Насос" : FIXED[o.t]) || NODES[o.t]?.name || "");
// What can be put elsewhere: all he built, all that came with the house, and the homes of those who live with him.
// Bicycle and motorcycle in the garage go with it and not alone.
export const movable = (o) => !!((o.built && !o.housed) || o.spot || (o.folk && !o.rig));

// Turning goes in quarters. Walls, floors and the carpet look the same from both sides.
export const quarter = (rot) => (((Math.round((rot || 0) / Q) % 4) + 4) % 4);
export const turns = (t) => (FORT.includes(t) || t === "floor" || t === "rug" ? 2 : 4);
export const turned = (t, rot) => ((quarter(rot) + 1) % turns(t)) * Q;
const across = (rot) => quarter(rot) % 2 === 1;
const fortAt = (s, { x, z }, but) => s.built.some((b) => b !== but && isFort(b) && b.x === x && b.z === z);
// The gaps of the house nobody has closed yet.
export const gaps = (world, s, but) => world.openings.filter((v) => !fortAt(s, v, but));

// Walls click into the gaps of the house and stand on whole metres, everything else on half ones.
export function snap(world, s, { t, rot, o = null }, x, z) {
  const fort = FORT.includes(t), gap = fort && gaps(world, s, o?.built).find((v) => Math.hypot(v.x - x, v.z - z) < 1.1), step = fort || t === "floor" ? 1 : 2;
  return gap ? { x: gap.x, z: gap.z, rot: gap.along ? 0 : Q } : { x: Math.round(x * step) / step, z: Math.round(z * step) / step, rot };
}
// Boxes and circles that lie over each other.
function meet(a, b) {
  const dx = Math.abs(a.x - b.x), dz = Math.abs(a.z - b.z), [c, q] = a.r ? [a, b] : [b, a];
  return !c.r ? dx < a.hw + b.hw && dz < a.hd + b.hd : q.r ? Math.hypot(dx, dz) < c.r + q.r : Math.hypot(Math.max(0, dx - q.hw), Math.max(0, dz - q.hd)) < c.r;
}
// A bed is no hindrance to anybody, but nothing is put down on what grows there.
const LOW = ["junk", "stump", "rubble", "field"], FLAT = ["floor", "rug"], BARE = ["mine", "field", "coop"];
const room = (o) => (o.hw ? { x: o.x, z: o.z, hw: o.hw, hd: o.hd } : o.r ? { x: o.x, z: o.z, r: o.r * o.size } : { x: o.x, z: o.z, ...footprint(o.t, o.rot) });
// Would this close the last way in or out? "any": as if his own walls were not there, because they can be broken and taken
// down. Furniture and the walls of the house cannot, so behind them nobody would ever get through again.
// own: so many of the places it takes away are under it.
const sealed = (world, spot, ...who) => who.some((w) => world.lost(spot, w) > 60 + (spot.own || 0));
// The rooms one can go into: what stops somebody in them, the way in, and what must not be in it.
const ROOMS = { garage: { driveOf, partsOf, covers, exit: "Здесь выезд из гаража", front: "Перед гаражом мешает: ", sky: "Гараж ставят под открытым небом", own: 45 }, carbay: { ...hall, exit: "Здесь въезд в автобокс", front: "Перед воротами мешает: ", sky: "Автобокс ставят под открытым небом", own: 70 }, ...BIG };
// Why a thing may not stand there, or nothing. o: the thing itself when it stands already.
export function hindrance(world, s, { t, x, z, rot = 0, o = null, folk }) {
  const fort = FORT.includes(t), flat = FLAT.includes(t), side = across(rot), size = footprint(t, rot);
  // The border of a settlement lies further out.
  if (Math.max(Math.abs(x), Math.abs(z)) > world.edge - 2.5) return "Слишком близко к границе";
  if (fort && fortAt(s, { x, z }, o?.built)) return "Здесь уже стоит стена";
  if (t === "floor" && [-0.9, 0.9].some((i) => [-0.9, 0.9].some((j) => world.inHouse(x + i, z + j)))) return "В доме пол уже есть";
  if ((BARE.includes(t) || ROOMS[t]) && [-1, 1].some((i) => [-1, 1].some((j) => world.inHouse(x + i * size.hw, z + j * size.hd)))) return ROOMS[t]?.sky || { mine: "Шахту роют под открытым небом", field: "Грядке нужны земля и солнце", coop: "Курам нужны земля и солнце" }[t];
  const bay = ROOMS[t], drive = bay && bay.driveOf({ x, z, rot });
  if (bay && Math.max(Math.abs(x) + size.hw, Math.abs(z) + size.hd, Math.abs(drive.x), Math.abs(drive.z)) > world.edge - 0.9) return "Слишком близко к границе";
  // Things may touch, and walls may meet at a corner or in the middle of another one.
  const me = { x, z, ...(fort ? (side ? { hw: -0.02, hd: 0.65 } : { hw: 0.65, hd: -0.02 }) : size.r ? { r: size.r - 0.04 } : { hw: size.hw - 0.04, hd: size.hd - 0.04 }) };
  const minds = (v) => {
    if (v === o || v.hole || (folk && v.folk === folk)) return false;
    // What has its place in it moves in with it.
    if (t === "garage" && PARKED.includes(v.t)) return false;
    // What it takes the place of is taken down.
    if (v.built && BUILDS[t]?.instead?.includes(v.t)) return false;
    // The car in its room goes with it.
    if (t === "carbay" && v.t === "truck" && hall.homed(s)) return false;
    // A shaft needs the bare ground, a bed and hens as well, and nobody lays a floor over them.
    if (BARE.includes(t) ? FLAT.includes(v.t) : flat && BARE.includes(v.t)) return true;
    // A floor lies under everything that can be lifted, a carpet under furniture. What has fallen down makes room for a new wall.
    if (t === "floor") return v.t === "floor" || (!movable(v) && !!(v.r || v.hw));
    if (flat) return !!(v.r || v.hw) && (!movable(v) || isFort(v.built) || v.t === "fire");
    return !FLAT.includes(v.t) && (!!(v.r || v.hw) || (LOW.includes(v.t) && !(fort && v.t === "rubble")));
  };
  const bad = world.objects.find((v) => minds(v) && meet(me, room(v)));
  if (bad) return bad.t === "rubble" ? "Сначала уберите обломки" : "Мешает: " + (bad.rig ? bad.name : low(titleOf(bad)));
  // Doors and holes of the house take a barrier exactly in the gap.
  const gap = fort && world.openings.find((v) => v.x === x && v.z === z);
  if (gap && gap.along === side) return "Поверните, чтобы закрыть проход";
  if (t !== "floor" && !gap && world.walls.some((w) => meet(me, w))) return "Здесь стена дома";
  // The front of the garage stays open: neither does it look at something, nor is anything put down before it.
  if (bay) { const no = world.objects.find((v) => minds(v) && meet(drive, room(v))); if (no || world.walls.some((w) => meet(drive, w))) return bay.front + (no ? (no.t === "rubble" ? "обломки" : no.rig ? no.name : low(titleOf(no))) : "дом"); }
  else if (!flat && !LOW.includes(t)) for (const g of world.objects) if (ROOMS[g.t] && meet(me, ROOMS[g.t].driveOf(g))) return ROOMS[g.t].exit;
  // Whoever lives there needs the place before his door as well.
  if (folk) { const [px, pz] = doorstep({ x, z, rot }), man = { x: px, z: pz, r: 0.3 }; if (world.walls.some((w) => meet(man, w)) || world.objects.some((v) => minds(v) && meet(man, room(v)))) return "Перед входом нет места"; }
  // Furniture must not seal a doorway: only walls do that, and walls can be broken. The own gates are open for him alone.
  if (!fort && !flat && !LOW.includes(t) && sealed(world, bay ? { parts: bay.partsOf({ x, z, rot }, o?.built.grade), own: bay.own } : { x, z, ...size }, "foe", "hero", "any")) return "Так вы загородите проход";
  return "";
}
// Where somebody goes who stands where this was put down: to the nearest free spot on his own side of every wall.
export function aside(world, { x, z }, but) {
  if (!(but?.r || but?.hw) || !meet({ x, z, r: 0.25 }, room(but))) return null;
  const solid = [...world.walls.filter((w) => w !== but), ...world.objects.filter((v) => isFort(v.built) && v !== but)];
  for (let r = 0.3; r < 7; r += 0.3) for (let a = 0; a < 6.2; a += 0.39) {
    const dx = Math.cos(a), dz = Math.sin(a), to = { x: x + dx * r, z: z + dz * r };
    if (world.blocked(to.x, to.z, 0.3, "hero")) continue;
    let clear = true;
    for (let i = 0.1; i < r && clear; i += 0.1) clear = !solid.some((v) => meet({ x: x + dx * i, z: z + dz * i, r: 0.05 }, v));
    if (clear) return to;
  }
  return null;
}
// The nearest place where it fits, looking around in rings.
export function nearby(world, s, spot, x, z, far = 9) {
  // A bed and the hens look through the whole yard as well, and lie the other way if there is no room for them like this.
  if (["field", "coop"].includes(spot.t) && !spot.turned) { for (const rot of [0, Q]) { const at = nearby(world, s, { ...spot, rot, turned: true }, x, z, 30); if (!hindrance(world, s, { ...spot, ...at })) return at; } return snap(world, s, spot, x, z); }
  // A garage is big: it looks through the whole yard, and first for a place where its front is open to the eye.
  if (ROOMS[spot.t] && !spot.turned) { for (const rot of [0, Q, 3 * Q, 2 * Q]) { const at = nearby(world, s, { ...spot, rot, turned: true }, x, z, 30); if (!hindrance(world, s, { ...spot, ...at })) return at; } return snap(world, s, spot, x, z); }
  for (let r = 0; r <= far; r++) for (let i = 0; i < Math.max(1, r * 6); i++) {
    const a = (i / Math.max(1, r * 6)) * Math.PI * 2, at = snap(world, s, spot, x + Math.cos(a) * r, z + Math.sin(a) * r);
    if (!hindrance(world, s, { ...spot, ...at })) return at;
  }
  return snap(world, s, spot, x, z);
}

// Something of which there is only one stands already.
export const stands = (s, t) => enough(s, t);
// The station or the person that is missing for it, in words, or nothing.
export function lacks(s, t) {
  const { at, who, lvl, town } = BUILDS[t];
  if (town && !s.town) return "Нужен посёлок: пять жителей";
  if (who && !lives(s, who)) return "Нужен " + FOLK[who].job;
  if (staffed(s, BUILDS[t])) return "";
  return built(s, at) ? "Нужен " + low(BUILDS[at].name) + " " + lvl + " уровня" : "Сначала " + low(BUILDS[at].name);
}
const drop = (world, o) => { world.remove(o); o.g.removeFromParent(); dispose(o.g); };
// Twigs, stones and grass make room at once. They would be gone after the next start anyway.
const clear = (world, x, z, far = 1.5) => { for (const v of [...world.objects]) if (v.node && !v.r && Math.hypot(v.x - x, v.z - z) < far) drop(world, v); };
const WIDE = { mine: 2.5, field: 1.7, coop: 2.2 };
// What came back for the old stations when a big building took their place, as long as this page is open.
const returned = new WeakMap();
export const cameBack = (b) => returned.get(b) || {};
function raise(world, s, { t, x, z, rot = 0 }) {
  const { cells, name, instead } = BUILDS[t], grade = t === "steelfence" ? GRADES.length - 1 : 0, b = { t, x, z, rot, ...(cells && !isShelf({ t }) ? { store: Array(cells).fill(null) } : {}), ...(FORT.includes(t) ? { grade, hp: fortHp({ grade }, s) } : {}) }, gone = instead ? olds(s, t) : [];
  // The old ones are gone before the new one stands: it may stand where they stood.
  for (const v of gone) { s.built.splice(s.built.indexOf(v), 1); const o = world.objects.find((q) => q.built === v); if (o) drop(world, o); }
  if (FORT.includes(t)) sweepAt(world, s, x, z);
  clear(world, x, z);
  if (WIDE[t]) clear(world, x, z, WIDE[t]);
  if (ROOMS[t]) sweepGround(world, b);
  // Nothing grows there yet. The hens have what he has put into their trough.
  if (t === "field") Object.assign(b, { crop: "", grown: 0, at: s.time });
  if (t === "coop") Object.assign(b, { feed: 2, egg: 0, eggs: 0, at: s.time });
  s.built.push(b);
  if (instead) returned.set(b, inherit(s, b, gone));
  if (isShelf(b)) arrange(s);
  world.add(t, x, z, rot, { built: b, ...world.lodge(t), ...(isShelf(b) ? { store: "chest", ...(instead ? { fill: fillOf(s, b) } : {}) } : cells ? { store: b, name } : {}) });
  if (t === "garage") moveIn(world, s);
  world.changed();
  return b;
}
// On the ground of the garage and before it nothing is left that grows and that he picks by hand.
const sweepGround = (world, at) => { for (const v of [...world.objects]) if (v.node && !v.r && ROOMS[at.t].covers(at, v, 0.35)) drop(world, v); };
// Bicycle and motorcycle stand where the garage stands. Without one they stay where they are, and he can put them elsewhere.
// One that he has left somewhere in the yard waits there for him, unless the garage comes to stand on it.
export function moveIn(world, s) {
  const bay = garageOf(s);
  for (const b of s.built) if (b.loose && (!bay || covers(bay, b, 0.5))) delete b.loose;
  park(s);
  for (const o of world.objects.filter((v) => PARKED.includes(v.t) && v.built && !v.built.loose)) {
    const q = berthOf(s, o.t);
    o.housed = !!q;
    o.g.position.y = q?.y || 0;
    if (q) world.set(o, q.x, q.z, q.rot);
  }
}
// The car stands where its room stands.
export function rollIn(world, s) {
  const q = hall.house(s), o = q && world.objects.find((v) => v.t === "truck");
  if (!o) return;
  world.set(o, q.x, q.z, q.rot);
  if (o.car) Object.assign(o.car, q);
}
// Puts up something new for its full price. Returns it, or nothing if that is not possible.
export function build(world, s, spot) {
  const { t } = spot, { cost } = BUILDS[t], own = berthOf(s, t);
  // What has its place in the garage already is not put anywhere by hand.
  if (stands(s, t) || lacks(s, t) || missing(s, cost).length || (!own && hindrance(world, s, spot))) return null;
  pay(s, cost);
  note(s, "build:" + t);
  if (FORT.includes(t)) note(s, "build:fort");
  return raise(world, s, own ? { t, x: own.x, z: own.z, rot: own.rot } : spot);
}
// Puts something that stands already somewhere else, or turns it.
export function move(world, s, o, { x, z, rot }) {
  const old = [o.x, o.z, o.rot];
  // Where it stands now it is not in its own way.
  world.remove(o);
  if (hindrance(world, s, { t: o.t, x, z, rot, o, folk: o.folk })) { world.set(o, ...old); return false; }
  clear(world, x, z);
  if (WIDE[o.t]) clear(world, x, z, WIDE[o.t]);
  if (ROOMS[o.t]) sweepGround(world, { t: o.t, x, z, rot });
  // A wall that closes a breach stands on what is left of the old one.
  if (FORT.includes(o.t)) sweepAt(world, s, x, z);
  if (o.built) Object.assign(o.built, { x, z, rot });
  else if (o.spot) s.spots[o.spot] = [x, z, rot];
  else {
    Object.assign(s.folk[o.folk], { x, z, rot });
    const man = world.objects.find((v) => v.folk === o.folk && v.rig);
    if (man) world.set(man, ...doorstep({ x, z, rot }), rot);
  }
  world.set(o, x, z, rot);
  if (o.t === "garage") moveIn(world, s);
  if (o.t === "carbay") rollIn(world, s);
  return true;
}

// Half of what it cost, and of what was spent on it later.
export const half = (t) => Object.fromEntries(Object.entries(BUILDS[t].cost).map(([k, n]) => [k, Math.ceil(n / 2)]));
export function refund(b) {
  const back = half(b.t), later = (b.t === "steelfence" ? [] : isFort(b) ? GRADES.slice(1) : LEVELS[b.t] || []).slice(0, b.grade || 0);
  for (const { cost } of later) for (const [k, n] of Object.entries(cost)) if (n > 1) back[k] = (back[k] || 0) + Math.floor(n / 2);
  // What took him so long to find is not lost.
  if (b.t === "bike") { for (const k of PARTS) back[k] = needs(k); if (b.grade) for (const [k, n] of Object.entries(TRUNK.cost)) back[k] = (back[k] || 0) + Math.floor(n / 2); }
  if (b.t === "moto") for (const k of [...SET, "battery"]) back[k] = BUILDS.moto.cost[k];
  return back;
}
// Does something lie in it? Shelves are only places in the storehouse.
export const holds = (b) => !!b.store?.some(Boolean);
// So many things would have no place without this shelf.
export const over = (s, b) => (isShelf(b) ? Math.max(0, used(s) - (places(s) - cellsOf(b))) : 0);
// Takes something apart. Returns why not, or nothing.
export function scrap(world, s, o) {
  const b = o.built, much = over(s, b);
  if (b.t === "garage" && built(s, "moto")) return "В гараже стоит мотоцикл, без крыши его не оставить";
  if (holds(b)) return "Сначала заберите вещи";
  if (much) return "На складе слишком много вещей: освободите мест " + much;
  const i = s.built.indexOf(b), back = refund(b), q = b.t === "mine" && s.income.mine;
  if (b.t === "coop" && b.eggs) back.egg = b.eggs;
  // What the master has in his hands comes back whole.
  for (const [k, n] of Object.entries(held(b))) back[k] = (back[k] || 0) + n;
  // What stands on a bed is his as well: the harvest, or the one he has sown.
  if (b.t === "field" && b.crop) back[b.crop] = (back[b.crop] || 0) + (b.left ?? (ripe(b) ? yieldOf(b.crop, !hers(s)) : 1));
  // What still waits in the cart is his.
  for (let j = 0; j < (q ? q.wait : 0); j++) { const k = ORES[(q.n + j) % ORES.length]; back[k] = (back[k] || 0) + 1; }
  s.built.splice(i, 1);
  if (!attempt(s, () => Object.entries(back).every(([k, n]) => !bring(s, k, n)))) { s.built.splice(i, 0, b); return "Некуда сложить материалы"; }
  if (q) delete s.income.mine;
  arrange(s);
  note(s, "scrap:" + b.t);
  drop(world, o);
  if (b.t === "garage") moveIn(world, s);
  world.changed();
  return "";
}
// Whoever takes a wall down and puts it up again learns nothing new. Asked once for everything that is built.
export function novel(s, t) {
  const k = "scrap:" + t;
  if (!(s.count[k] > 0)) return true;
  s.count[k]--;
  return false;
}

// What is left of a wall that was torn down stays where it fell.
export function crumble(world, s, b) {
  const q = { t: b.t, x: b.x, z: b.z, rot: b.rot || 0, g: b.grade || 0 };
  s.ruins.push(q);
  return world.add("rubble", q.x, q.z, q.rot, { ruin: q });
}
export function sweep(world, s, o) {
  s.ruins.splice(s.ruins.indexOf(o.ruin), 1);
  drop(world, o);
}
const sweepAt = (world, s, x, z) => { for (const v of world.objects.filter((v) => v.ruin && v.x === x && v.z === z)) sweep(world, s, v); };
// A fallen wall stands again as a plain one, whatever it was before.
export function rebuild(world, s, o) {
  const { t, x, z, rot } = o.ruin, cost = half(t);
  if (missing(s, cost).length || hindrance(world, s, o.ruin)) return null;
  pay(s, cost);
  sweep(world, s, o);
  return raise(world, s, { t, x, z, rot });
}
// Why a broken wall of the house cannot be closed now, or nothing.
export function closing(world, o) {
  const wall = { x: o.x, z: o.z, hw: o.along ? 1 : 0.15, hd: o.along ? 0.15 : 1 }, bad = world.objects.find((v) => v !== o && (v.r || v.hw) && !isFort(v.built) && meet({ ...wall, hw: wall.hw - 0.04, hd: wall.hd - 0.04 }, room(v)));
  if (bad) return "Мешает: " + low(titleOf(bad));
  return sealed(world, wall, "any") ? "Сначала освободите дверь или коридор, иначе из дома не выйти" : "";
}
// The broken walls of the house become whole ones, like all the others: nobody tears them down. For the story that
// closes the passage as well as a barrier does.
export function mend(world, s, o) {
  if (missing(s, MEND).length || fortAt(s, o) || closing(world, o)) return false;
  pay(s, MEND);
  note(s, "build:fort");
  s.mended.push(o.hole);
  sweepAt(world, s, o.x, o.z);
  world.mend(o);
  world.changed();
  return true;
}
// Why one of these repairs is not possible just now, or nothing.
export const barred = (world, s, { k, o }) => (k === "mend" ? closing(world, o) : k === "rebuild" ? hindrance(world, s, o.ruin) : "");
// What can be done where a wall is missing: in a hole of the house lies sometimes what was left of a barrier as well.
// A barrier that stands in the hole hides it.
export function repairs(world, s, { x, z }) {
  const here = world.objects.filter((v) => (v.hole || v.ruin) && v.x === x && v.z === z), hole = !fortAt(s, { x, z }) && here.find((v) => v.hole), ruin = here.find((v) => v.ruin);
  return [...(ruin ? [{ k: "rebuild", o: ruin, cost: half(ruin.ruin.t) }] : []), ...(hole ? [{ k: "mend", o: hole, cost: MEND }] : []), ...(ruin ? [{ k: "sweep", o: ruin, cost: {} }] : [])];
}
