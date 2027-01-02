// Every car is a thing: its boot opens, he can sit in it, hide, sound the horn, and he can push it wherever there is room.
// What the hand button means depends on where he stands: behind it the boot, at the driver's door the seat, everywhere else
// he pushes. One that nobody touches is part of the big drawing and costs nothing; as soon as he opens it, gets in or pushes,
// it has a body of its own, see chassis.js.
import "./car.css";
import "./grom.css";
import * as T from "three";
import { MEASURES, chassis } from "./chassis.js";
import { MAT, fading } from "./batch.js";
import { glyph } from "./icons.js";
import { hash } from "./loot.js";
import { laid, tiny } from "./finds.js";
import { sizeOf } from "./inhand.js";
import { ITEMS } from "./data.js";
import { item, dispose, small, unpack } from "./models.js";
import { looks as lookOf } from "./gunmods.js";
import { more } from "./sound.js";
import { horn } from "./parking.js";
import { berth, catches, covers, garaged, glide, hallOf, homed, house } from "./carbay.js";
import { chore, dead, dents, runs, shape } from "./grom.js";
import { car } from "./car.js";
import { createFitting } from "./fitting.js";
import { v8 } from "./roar.js";
import { AFIELD, FEEL, chassis as chassis2, coming, loose, ride, seen, spot } from "./drive.js";
import { bumps } from "./bumper.js";
import { WHY, still } from "./cycle.js";
import { beam } from "./mounts.js";
import { sparely } from "./spare.js";

const { sin, cos, abs, floor, min, max, hypot, atan2, sign, PI: P } = Math;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v), ease = (t) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); }, around = (a) => atan2(sin(a), cos(a));

more(({ tone, hiss, rnd, sfx }) => ({
  // A hinge nobody has oiled for years, a lock that falls shut, a hand at a locked door.
  hinge(t, v) { tone(rnd(300, 360), t, 0.34, 0.035 * v, "sawtooth", sfx(), 0.05, rnd(1.25, 1.6)); tone(rnd(610, 700), t + 0.08, 0.26, 0.018 * v, "sawtooth", sfx(), 0.06, 0.7); hiss(t, 0.3, 1900, 0.05 * v, { q: 3, attack: 0.08 }); },
  shut(t, v) { tone(92, t, 0.16, 0.42 * v, "sine", sfx(), 0.002, 0.5); hiss(t, 0.07, 900, 0.4 * v); hiss(t + 0.02, 0.12, 320, 0.3 * v, { type: "lowpass" }); },
  latch(t, v) { for (const d of [0, 0.11, 0.2]) { hiss(t + d, 0.03, 2600, 0.24 * v, { q: 2 }); tone(rnd(420, 480), t + d, 0.03, 0.06 * v, "square", sfx(), 0.001, 0.8); } },
  // Old springs and dry axles while it rolls.
  axle(t, v) { tone(rnd(120, 165), t, 0.42, 0.05 * v, "sawtooth", sfx(), 0.12, rnd(0.8, 1.25)); tone(rnd(480, 620), t + rnd(0, 0.12), 0.24, 0.016 * v, "sawtooth", sfx(), 0.08, rnd(0.75, 1.3)); hiss(t, 0.45, 210, 0.13 * v, { type: "lowpass", attack: 0.12 }); },
  // A fist against sheet metal.
  dent(t, v) { tone(rnd(140, 175), t, 0.22, 0.4 * v, "triangle", sfx(), 0.002, 0.6); hiss(t, 0.1, 620, 0.42 * v); for (const f of [390, 710]) tone(f * rnd(0.96, 1.04), t, 0.3, 0.05 * v, "sine", sfx(), 0.002); },
  honk(t, v, high = 1) { for (const f of [392, 494]) for (const q of [1, 2.01]) tone(f * high * q, t, 0.85, (q > 1 ? 0.05 : 0.13) * v, "sawtooth", sfx(), 0.02, 0.985); hiss(t, 0.8, 1400, 0.05 * v, { attack: 0.02 }); },
  // The battery has only a croak left.
  croak(t, v) { for (let i = 0; i < 3; i++) for (const f of [262, 330]) tone(f * (1 - i * 0.07), t + i * 0.26, 0.22 - i * 0.03, 0.12 * v * (1 - i * 0.2), "sawtooth", sfx(), 0.03, 0.82); },
}));

// ---------- the rules, without a picture ----------
export { seen, spot };
export const hull = (c, p) => { const [u, v] = seen(c, p), { hw, hd } = c.m; return hypot(max(0, abs(u) - hw), max(0, abs(v) - hd)); };
// How far he may stand from it, and how much room his body needs beside it.
export const NEAR = 0.92, BODY = 0.42, WORK = 1.7;
// The things a glove box may hold: one of them, once.
const POCKET = [["tape", 1], ["bandage", 1], ["choco", 1], ["bolts", 2], ["crackers", 1], ["nails", 3], ["soda", 1], ["cloth", 2], ["rope", 1]];
// LOUD: from so far they hear the horn, and at home, where there are so few of them, from everywhere.
// TAP: so many seconds a tap may last, longer is holding.
export const TAP = 0.24, LOUD = 20, YARD = 40, HOLD = 2.6, BLOWS = 3, PULL = 10;
const RUST = [0x9c5a34, 0x6a3a24, 0x8a8f92];
// What kind of a car it is, by its number: the same for everybody who comes back. A locked one stays locked. alive: «Гром»
// runs again.
export function nature(c, zone, alive = false) {
  const n = hash("car" + zone + c.id), o = c.o, open = !!o.open || c.kind === "grom" || c.kind === "tractor" || zone < 4;
  return { burnt: !!o.burnt, locked: !open && (n >>> 0) % 10 < 3, lamps: !!o.lit || (c.kind === "grom" ? alive : (n >>> 4) % 10 < 4), weak: c.kind === "grom" && !alive, alive: c.kind === "grom" && alive, pocket: POCKET[(n >>> 7) % POCKET.length], hex: 1 + ((n >>> 9) % 5) * 0.05 };
}
// Where it can go: points along its outline, so many of them touch something. A car that stands in a hedge already may leave it.
export function touches(c, x, z, rot, blocked) {
  const { hw, hd } = c.m, k = cos(rot), n = sin(rot), nu = Math.ceil((hw * 2) / 0.45), nv = Math.ceil((hd * 2) / 0.45);
  let all = 0;
  const ask = (u, v) => { if (blocked(x + u * k + v * n, z + v * k - u * n)) all++; };
  for (let i = 0; i <= nv; i++) for (const s of [-1, 1]) ask(s * hw, -hd + (i / nv) * hd * 2);
  for (let i = 1; i < nu; i++) for (const s of [-1, 1]) ask(-hw + (i / nu) * hw * 2, s * hd);
  return all;
}
// One step of pushing. dir: where the stick pulls in the world. It rolls along its own axis and turns after the stick, the
// more the faster it rolls. lean: he pushes at a corner, that turns it as well.
export function steer(c, dir, dt, lean = 0) {
  const ax = sin(c.rot), az = cos(c.rot), along = dir.x * ax + dir.z * az, side = dir.x * az - dir.z * ax, way = sign(along) || 1;
  const want = abs(along) < 0.12 ? 0 : way * c.pace * clamp(0.35 + abs(along) * 0.75, 0, 1);
  c.v += (want - c.v) * min(1, dt * 2.6);
  const turn = clamp(side * way * 1.5 + lean * way * 0.24 * (1 - abs(side)), -1, 1) * 0.52 * min(1, abs(c.v) / c.pace), rot = c.rot + turn * dt;
  // The front wheels lead, so it turns around the axle behind them.
  const a = -c.m.axle, x = c.x + ax * a + sin(rot) * (c.v * dt - a), z = c.z + az * a + cos(rot) * (c.v * dt - a);
  return { x, z, rot, turn };
}

// ---------- in the game ----------
// What lies in an open boot. What is long lies across the middle, where neither the lid nor the edge hides it, and no larger than in his hand: a gun on its side, the second one beside it, from the
// fourth one on they lie on each other. Everything else stands in a row before it.
export function heaped(all) {
  const heap = new T.Group(), size = new T.Vector3(), mid = new T.Vector3(), b = new T.Box3(), few = [];
  let n = 0, l = 0;
  for (const o of all) {
    const gun = ITEMS[o.k].slot === "gun", long = gun || ITEMS[o.k].slot === "weapon", at = long ? [0, floor(l / 3) * 0.08, 0.01 + [0, -0.19, 0.19][l++ % 3]] : [0.45 - (n % 4) * 0.3, 0, n++ > 3 ? 0.24 : -0.15], m = long || !tiny(o.k) ? small(lookOf(o), heap) : null;
    if (!m || b.setFromObject(m).isEmpty()) { few.push([o, ...at]); continue; }
    if (gun) m.rotation.set(0, 0.06, -P / 2, "YXZ"); else if (long) m.rotation.set(P / 2, 0, 1.35, "YXZ");
    b.setFromObject(m).getSize(size);
    m.scale.setScalar(long ? min(sizeOf(o.k), 1.2 / max(size.x, size.z)) : min(0.8, 0.27 / max(size.x, size.z, 0.1)));
    b.setFromObject(m).getCenter(mid);
    m.position.set(at[0] - mid.x, at[1] - b.min.y, at[2] - mid.z);
  }
  if (few.length) heap.add(sparely(() => unpack(laid(few), [Infinity])));
  return heap;
}

export function createCars(g) {
  const { s } = g;
  // wait: his thumb is on the button behind a car, and it is not said yet what he wants there.
  let list = [], at = null, sat = null, grip = null, armed = null, wait = null, dock = null, lean = 0, zoom = 1, thin = new Map(), beat = 0, bar = null;
  // lead: how far the picture looks ahead of a car that drives.
  let lead = { x: 0, z: 0 };
  const idOf = (c) => [c.l, Math.round(c.x * 5), Math.round(c.z * 5)].join(":");

  // A new place: every car that stands in it.
  function enter(world) {
    leave();
    list = world.cars;
    for (const c of list) {
      c.kind = c.name === "car" ? c.o.kind || "sedan" : c.name;
      c.m = MEASURES[c.kind];
      c.id ??= c.kind === "grom" ? "grom" : idOf(c);
      c.is = nature(c, s.zone, runs(s));
      Object.assign(c, { v: 0, lid: 0, door: 0, spin: 0, shake: 0, lit: false, moved: false, pace: c.m.pace * (c.o.flat ? 0.75 : c.kind === "grom" ? 0.85 : 1) });
      if (c.thing) { c.model = c.thing.g; c.thing.car = c; rest(c); }
      // Whoever has pushed it in nose first finds it turned round when he comes back: with its nose to the gate it looks better, and it
      // drives out at once.
      if (c.kind === "grom" && !s.zone && homed(s) < 0 && s.riding !== "grom") { hallOf(s).car = 1; house(s); place(c, ...s.spots.truck); world.parked(c); }
      if (c.kind === "grom") light(c);
      if (c.find) c.find.car = c;
      // He has taken something off it: it gets its own body as soon as he is near, see animate().
      if ((c.torn = g.strip.touched(c)) && c.thing) swap(c, g.strip.body(c));
      const old = s.zone && s.open["car:" + c.id];
      if (old) { wakeUp(c); place(c, ...old); world.parked(c); }
    }
    // Who sat behind the wheel when the page went away sits there again.
    if (s.riding === "grom") { const c = list.find((q) => q.kind === "grom"); if (c && c.is.alive && !still(s, "grom")) board(c); else s.riding = ""; }
  }
  // In its room it stands on concrete, and the lamps are on.
  function light(c) { const on = !!homed(s), room = g.world.objects.find((o) => o.t === "carbay"); c.model.position.y = c.y = g.world.floor(c.x, c.z, 0); room?.g.userData.lights(on); }
  function leave() { fitting.rest(); if (grip?.c.moved && g.world) keep(grip.c); grip = dock = wait = null; if (sat) { manned(sat.c, false); sat = null; show(false); } at = null; zoom = 1; lead.x = lead.z = 0; }
  // Doors and lids as they stand while nobody touches them.
  function rest(c) { const u = c.model.userData; c.door = u.door ? (u.door.rest ? 1 : 0) : 0; c.half = u.door?.rest ? u.door.rest / u.door.open : 0; c.door = c.half; c.lid = c.find?.seen && c.find.kind.lid ? 1 : 0; swing(c); }
  // It leaves the big drawing of the place and gets a body of its own.
  function wakeUp(c) {
    if (c.model) return;
    const world = g.world, big = world.place, m = c.torn ? g.strip.body(c) : sparely(() => chassis(c.name, c.o, { seed: c.seed }));
    big.take(c);
    m.position.set(c.x, c.y, c.z);
    m.rotation.y = c.rot;
    (c.l < 0 ? big.deep : big.root).add(m);
    if (m.userData.soot) { const q = m.userData.soot; q.position.set(c.x, c.y, c.z); q.rotation.y = c.rot; big.root.add(q); }
    c.model = m;
    if (c.find) big.carry(c.find, m.userData.body);
    rest(c);
  }
  // dt: so long ago it stood on another floor, over an edge it goes softly.
  function place(c, x, z, rot, dt = 9) {
    g.world.roll(c, x, z, rot);
    c.y += (g.world.floor(x, z, c.l || 0) - c.y) * min(1, dt * 7);
    c.model.position.set(x, c.y + (c.thing?.lift || 0), z);
    c.model.rotation.y = rot;
    const f = c.find;
    if (f) { const k = abs(cos(rot)), n = abs(sin(rot)); Object.assign(f, { x, z, turn: rot, hw: c.m.hw * k + c.m.hd * n, hd: c.m.hw * n + c.m.hd * k }); }
  }
  // Doors, lids and what shakes, each at its own pace.
  function swing(c) {
    const u = c.model.userData, d = u.door;
    if (d) { d.j.rotation.y = d.open * c.door; if (d.gap) d.gap.visible = d.j.visible = c.door > 0.02; }
    for (const q of u.lids) { const e = ease(c.lid); q.j.rotation[q.axis] = q.shut + (q.open - q.shut) * e; if (q.gap) q.gap.visible = e > 0.02; if (c.kind !== "grom") q.j.visible = e > 0.02; }
  }

  // ---------- what his hand means here ----------
  // Is there anything to be had from its boot? His own is good for as much as goes in, everybody else's as long as something is in it:
  // behind one that he has emptied he only pushes.
  const boot = (c) => (c.thing ? (c.thing.store ? 1 : 0) : c.find ? (c.find.kind.lid && !c.find.seen) || c.find.lock || !c.find.empty ? 1 : 0 : 0);
  function deed(c) {
    const [u, v] = seen(c, s), { hw, hd, door } = c.m, back = c.is.burnt ? v > hd - 0.3 : v < -hd + 0.3;
    const far = hull(c, s);
    if (far > WORK || (c.l || 0) !== (s.l || 0)) return null;
    // In its room it is worked on from a few steps away: he sees all of it then. But never through the wall from behind.
    const home = c.kind === "grom" && !s.zone && homed(s), work = home && covers(hallOf(s), s) ? "fix" : null;
    if (far > NEAR) return work;
    // As long as he has not found the boot of his own car it is enough to stand at its rear wheel: that is his very first task.
    if (c.thing && !(s.count["open:truck"] > 0) && v < -hd + 1.5 && abs(u) < hw + 0.9 && boot(c)) return "boot";
    if (back && abs(u) < hw + 0.35 && boot(c)) return "boot";
    if (u > hw - 0.15 && abs(v - door) < 0.66 && !c.is.burnt && g.strip.seat(c)) return "seat";
    // With a wrench he takes apart whatever is not his own, at its nose or at a wheel, see stripview.js. Without its wheels nobody pushes it.
    if (g.strip.means(c) === "strip") return "strip";
    // In its room it stays where it is.
    return home ? work : g.strip.rolls(c) ? "push" : null;
  }
  const pickup = (c) => c.kind === "pickup";
  // The one he stands at, as a thing for the hand button.
  function hand() {
    if (sat || grip || dock || fitting.on) return null;
    let best = null, what = null, bd = 9;
    // Between two cars a door or a boot goes before pushing.
    for (const c of list) {
      if (abs(c.x - s.x) > 4.2 || abs(c.z - s.z) > 4.2) continue;
      const w = deed(c), d = hull(c, s) + (w === "push" || w === "fix" || w === "strip" ? NEAR : 0);
      if (w && d < bd) { bd = d; best = c; what = w; }
    }
    if (!best || (g.world.place && !g.reaches(best))) return (at = null);
    const { hw, hd, door } = best.m, [u, v] = seen(best, s), burnt = best.is.burnt, f = best.find;
    const q = what === "boot" && (burnt || v < -hd + 0.3) ? spot(best, 0, burnt ? hd : -hd) : what === "seat" ? spot(best, hw, door) : spot(best, clamp(u, -hw, hw), clamp(v, -hd, hd));
    const h = (best.hand ??= { t: "car", r: 0.3, size: 1, car: best });
    Object.assign(h, q, { r: 0.3, l: best.l, what, lock: what === "boot" ? f?.lock || null : null, name: f?.name, kind: f?.kind, seen: f?.seen });
    h.label = what === "boot" ? (f ? (burnt ? (f.seen ? "Взять вещи" : "Сгоревшая машина") : pickup(best) ? "Осмотреть кузов" : f.seen ? "Багажник: взять вещи" : "Открыть багажник") : best.is.alive ? "Багажник: занято " + s[best.thing.store].filter(Boolean).length + " из " + s[best.thing.store].length : best.lid > 0.5 ? "Багажник" : "Открыть багажник") : what === "seat" ? (best.is.locked ? "Дверь заперта" : best.kind === "tractor" ? "Залезть на трактор" : best.kind === "grom" ? "Сесть в «Гром»" : "Сесть в машину") : what === "fix" ? chore(s).text : what === "strip" ? g.strip.label : best.kind === "grom" ? "Толкать «Гром»: держите и ведите" : g.strip.means(best) ? g.strip.lacks : "Толкать: держите и ведите";
    // Two things in one place: what a tap does, and in small letters under it what holding does.
    h.sub = (what === "boot" && both(best)) || (what === "strip" && g.strip.rolls(best)) || h.label === g.strip.lacks ? g.strip.sub : what === "fix" ? chore(s).sub || "" : "";
    if (what === "boot" && h.sub && !h.lock && !best.is.alive) h.label = burnt ? "Сгоревшая машина" : pickup(best) ? "Кузов" : "Багажник";
    h.sign = what === "boot" ? (h.lock ? "lock" : "hand") : what === "seat" ? (best.is.locked ? "lock" : "wheel") : what === "fix" ? "gears" : what === "strip" || h.label === g.strip.lacks ? "craft" : "push";
    return (at = h);
  }
  function use(h) {
    const c = h.car;
    if (h.what === "fix") return g.fix();
    armed = c;
    if (h.what === "seat") return c.is.locked ? (g.play("latch"), g.float("Заперто"), (c.shake = 0.12)) : climb(c);
    if (h.what === "push") return h.label === g.strip.lacks ? g.fail(h.label) : void g.play("latch", 0.4);
    if (h.what === "strip" ? g.strip.rolls(c) : both(c)) return void (wait = { h, t: 0 });
    lift(h);
  }
  // Behind a car his hand can do two things: a short tap opens the boot, whoever keeps his thumb on the button or pulls the stick
  // meanwhile pushes. Not before he has looked into his own for the first time, and in its room «Гром» stays where it is.
  const both = (c) => (!c.thing || s.count["open:truck"] > 0) && !(c.kind === "grom" && !s.zone && homed(s)) && g.strip.rolls(c);
  function lift(h) {
    const c = h.car;
    if (h.what === "strip") return g.strip.open(c);
    if (c.find) { if (!c.find.lock) unlatch(c); return g.search(c.find); }
    unlatch(c);
    g.job({ o: h, t: 0, long: 0.7, sound: "rummage", loud: 0, word: "Открываю багажник", done: () => { c.known = true; g.store(c.thing); } });
  }
  const unlatch = (c) => { if (!c.model) wakeUp(c); if (c.lid < 0.5 && c.model.userData.lids.length) { c.lifting = 1.2; g.play("hinge"); } };

  // ---------- the seat ----------
  const IN = 0.95, OUT = 0.6, WAIT = 0.8;
  function climb(c) {
    if (sat || grip) return;
    wakeUp(c);
    // What he came from, so that he glides over the sill.
    sat = { c, way: "in", t: 0, from: { x: s.x, z: s.z }, still: false, hits: 0, since: 0, dir: g.facing, body: null, pull: null };
    g.hush();
    g.play("hinge");
  }
  function out(by = null) {
    if (!sat || sat.way === "out") return;
    // Nobody jumps out of a car that drives: first it stands.
    if (sat.body && !by && abs(sat.body.v) > 0.8) return void (sat.halt = true);
    if (sat.body) park(sat.c);
    const { c } = sat, l = s.l || 0, side = [[c.m.hw + BODY, c.m.door], [-c.m.hw - BODY, c.m.door], [0, -c.m.hd - BODY], [0, c.m.hd + BODY]].map(([u, v]) => ({ ...spot(c, u, v), l }));
    if (by) side.sort((a, b) => hypot(a.x - by.x, a.z - by.z) - hypot(b.x - by.x, b.z - by.z));
    // Never through a wall the car stands against.
    const to = side.find((q) => !g.world.blocked(q.x, q.z, 0.27, null, l) && !g.world.between(s, q)) || side[0];
    Object.assign(sat, { way: "out", t: by ? OUT * 0.55 : 0, from: { x: s.x, z: s.z }, to, by });
    c.lit = false;
    manned(c, false);
    show(false);
    g.play(by ? "dent" : "hinge");
  }
  // Its own sheet metal does not hide him from those who saw him get in.
  const manned = (c, on) => { for (const o of [c.thing, c.solid]) if (o) o.manned = on; };
  // He sits, and nobody who has not seen him get in knows it.
  function settle() {
    const { c } = sat;
    Object.assign(sat, { way: "sit", t: 0 });
    manned(c, true);
    g.play("shut");
    const drives = c.is.alive && ignite(c);
    show(true);
    for (const f of g.foes) if (f.alert && !f.spec.timid && !String(f.id).startsWith("wave")) { const d = hypot(f.x - s.x, f.z - s.z); if (d > 11 || !!g.world.between(f, s)) { f.alert = false; f.home = { x: f.x, z: f.z }; f.calm = 0; } }
    // At home he wants to go somewhere: the map lies before him, as on the bicycle, see saddle.js.
    if (drives) { if (!s.zone && !g.known()) g.drive(); }
    // A word about it at the first quiet moment.
    else if (!c.is.alive && !s.count["once:seat"] && !g.foes.some((f) => f.alert && hypot(f.x - s.x, f.z - s.z) < 12)) { s.count["once:seat"] = 1; g.say("В машине вас не найдут, если не видели", 5200); }
  }
  function sitting(dt) {
    const { c } = sat, u = c.model.userData, [sx, sy, sz] = u.seat, chair = spot(c, sx, sz);
    sat.t += dt;
    if (sat.way === "in") {
      const k = ease((sat.t - 0.28) / 0.5);
      c.door += ((sat.t > 0.72 ? 0 : 1) - c.door) * min(1, dt * 9);
      s.x = sat.from.x + (chair.x - sat.from.x) * k;
      s.z = sat.from.z + (chair.z - sat.from.z) * k;
      sat.deep = k;
      g.facing = sat.dir + around(c.rot - sat.dir) * ease(sat.t / 0.7);
      if (sat.t > IN) settle();
    } else if (sat.way === "sit") {
      c.door += (0 - c.door) * min(1, dt * 10);
      if (sat.body) {
        if (!dock) drive(dt);
        if (!sat) return;
        const q = spot(c, sx, sz);
        s.x = q.x; s.z = q.z;
      } else { s.x = chair.x; s.z = chair.z; }
      sat.deep = 1;
      g.facing = c.rot;
      // They have given up, or somebody has helped him.
      if (sat.hits && beat - sat.last > 5) sat.hits = sat.since = 0;
      // The stick that has brought him here does not take him out again at once.
      const pull = g.pull();
      if (pull < 0.1) sat.still = true;
      else if (sat.still && pull > 0.55 && !sat.body) out();
    } else {
      const k = ease(sat.t / OUT);
      c.door += (1 - c.door) * min(1, dt * 12);
      s.x = sat.from.x + (sat.to.x - sat.from.x) * k;
      s.z = sat.from.z + (sat.to.z - sat.from.z) * k;
      sat.deep = 1 - k;
      if (sat.t < OUT) return;
      const { by } = sat;
      sat = null;
      c.shutting = 0.3;
      g.unstick(s);
      // That is their blow: whoever was about to strike has his hands full of him, and he has a moment to run.
      if (by) { g.hurt(PULL); g.shake(0.4); for (const f of g.foes) if (f.alert && hypot(f.x - s.x, f.z - s.z) < 3) { f.done = true; f.wait = max(f.wait, 0.7); } }
    }
  }
  // Somebody beats against it. After a few blows they have him by his collar.
  function bang(f, c = sat?.c) {
    if (!c) return;
    c.shake = 0.38;
    g.play("dent", max(0.15, 1 - hypot(f.x - s.x, f.z - s.z) / 18));
    const [u, v] = seen(c, f), q = spot(c, clamp(u, -c.m.hw, c.m.hw), clamp(v, -c.m.hd, c.m.hd));
    g.burst(q.x, 0.8, q.z, RUST, 5, 0.7, 0.05);
    if (!sat || sat.c !== c || sat.way !== "sit") return;
    g.shake(0.16);
    // Nobody gets hold of a door that drives past him.
    if (abs(sat.body?.v || 0) > 1) return void (sat.hits = sat.since = 0);
    sat.hits++;
    sat.last = beat;
    sat.since ||= beat;
    if (sat.hits >= BLOWS && beat - sat.since > HOLD) { g.say("Вас вытащили из машины"); out(f); }
  }
  // How far somebody who hunts him is from him: whoever stands at the car has him.
  const reach = (f) => (sat && sat.way === "sit" ? hull(sat.c, f) + 0.4 : null);

  // ---------- behind the wheel ----------
  // It runs, so from now on the stick drives it, see drive.js. If it does not start he hears why, and sits in it as in every other.
  function ignite(c) {
    const no = still(s, "grom");
    if (no) { g.play("cough"); g.say(WHY[no], 3800); return false; }
    sat.body = { x: c.x, z: c.z, rot: c.rot, v: 0, w: 0, gear: 1, turn: 0 };
    // The stick that has brought him here does not drive off with him at once.
    sat.wait = g.pull() > 0.1 ? WAIT : 0;
    sat.from = { x: c.x, z: c.z, l: 0 };
    s.riding = "grom";
    if (!s.zone) s.grom.from ||= [c.x, c.z, around(c.rot), homed(s)];
    c.lit = true;
    c.fade = 0;
    g.play("crank", 0.7);
    setTimeout(() => sat?.c === c && sat.body && g.play("roar8", 0.45), 420);
    return true;
  }
  // The page was loaded again while he sat in it, or he has come home in it: no door, no key, he sits there.
  function board(c) {
    wakeUp(c);
    sat = { c, way: "sit", t: 0, from: { x: c.x, z: c.z, l: 0 }, still: true, hits: 0, since: 0, dir: c.rot, deep: 1, wait: WAIT, pull: null, body: { x: c.x, z: c.z, rot: c.rot, v: 0, w: 0, gear: 1, turn: 0 } };
    s.riding = "grom";
    if (!s.zone) s.grom.from ||= [c.x, c.z, around(c.rot), homed(s)];
    c.lit = true;
    c.lid = 0;
    const [sx, , sz] = c.model.userData.seat, q = spot(c, sx, sz);
    s.x = q.x; s.z = q.z; s.l = 0;
    g.facing = c.rot;
    manned(c, true);
    show(true);
    return sat;
  }
  // The engine is off: here it stands from now on.
  function park(c) {
    const { from } = sat;
    sat.body = null;
    sat.halt = false;
    s.riding = "";
    c.v = 0;
    if (!s.zone) delete s.grom.from;
    if (c.moved) { keep(c); g.world.parked(from, c); }
    g.going([0, 0]);
  }
  // How much of it would be in something there.
  const solid = (c) => { const w = g.world, skip = c.thing || c.solid || c, far = w.edge + 1.25; return chassis2([c.m.hw, c.m.hd], (x, z, r) => w.blocked(x, z, r, skip, 0) || max(abs(x), abs(z)) > far - r || (w.inHouse(x, z, 0) && !garaged(s, x, z))); };
  function drive(dt) {
    if (!s.count["once:wheel"]) { s.count["once:wheel"] = 1; g.say("Ведите джойстиком. За зелёной границей путь", 5200); }
    const { c, body: b } = sat, bad = solid(c), hard = g.world.hard(b.x, b.z, 0);
    // Where there is a runway it may run, and beside it the ground holds it: a place may have a feel of its own.
    const own = s.zone && g.world.place?.plan.feel?.(b, hard), f = own ? { ...AFIELD, ...own } : s.zone ? AFIELD : FEEL.grom;
    sat.wait = g.pull() < 0.1 ? 0 : max(0, sat.wait - dt);
    const dir = sat.pull && !sat.wait && !sat.halt ? { ...sat.pull, k: min(1, g.pull()) } : null, v0 = b.v, got = ride(b, dir, dt, f, bad);
    // Wedged between two trunks: he has pulled for a while, and it is still on the same spot and has no room to turn. Then it slips out to where it has
    // some, on this side of every wall, and if that was not enough, farther away the next time.
    const m = sat.mark, roomy = (q) => !bad(q) && [0.6, -0.6].some((t) => !bad({ ...q, rot: q.rot + t }));
    if (!dir || !m || hypot(b.x - m.x, b.z - m.z) > 0.3) sat.mark = { x: b.x, z: b.z, t: 0 };
    else if ((m.t += dt) > 2.4) {
      const n = sat.slip && s.time - sat.slip.t < 9 ? sat.slip.n + 1 : 0, q = (n || !roomy(b)) && loose(b, (o) => !roomy(o), (p, o) => !!g.world.between({ x: p.x, z: p.z, l: 0 }, { x: o.x, z: o.z, l: 0 }), 2.4 + n, 0.1 + n * 0.8);
      if (q) { Object.assign(b, q, { v: 0, w: 0, out: 0, held: 0 }); got.far = max(got.far, 0.01); sat.slip = { n, t: s.time }; }
      sat.mark = null;
    }
    if (got.far > 0) {
      c.moved = true;
      c.v = b.v;
      c.spin += (sign(b.v) * got.far) / 0.345;
      place(c, b.x, b.z, b.rot, dt);
      // It has left its room: the light goes out behind it.
      if (!s.zone && homed(s) && hypot(b.x - sat.from.x, b.z - sat.from.z) > 0.3) { hallOf(s).car = 0; light(c); }
      if ((sat.path = (sat.path || 0) - dt) < 0) { sat.path = 0.5; g.world.parked(sat.from, c); Object.assign(sat.from, { x: c.x, z: c.z }); }
      // Written down at every moment: the page may go away at any time.
      keep(c);
    }
    if (got.hit > 0.35 && abs(v0) > 1.6) { g.play(abs(v0) > 4 ? "smash" : "dent", min(1, abs(v0) / 6)); g.shake(min(0.3, abs(v0) * 0.05)); c.shake = 0.3; if (abs(v0) > 4.5) scratch(c, 2); }
    if (sat.halt && abs(b.v) < 0.4) { sat.halt = false; return out(); }
    g.going(abs(b.v) > 0.4 || dir ? [sin(b.rot) * (sign(b.v) || 1), cos(b.rot) * (sign(b.v) || 1)] : [0, 0]);
    const turns = min(1, abs(b.v) / f.fast), up = dir ? 0.1 : 0;
    v8(sat.horn > 0 ? 0.3 : 0.03 + turns * 0.42 + up, { load: dir ? 0.8 : 0.4, blower: !!s.grom.kit.turbo, loud: 0.8 });
    c.shake = max(c.shake || 0, 0.022);
    if ((c.smoke = (c.smoke || 0) - dt * (1 + turns * 2)) < 0) { c.smoke = 0.55; const q = spot(c, 0.5, -c.m.hd - 0.2); g.puff(q.x, 0.3, q.z, 0x8f8f8c, 1, 1.3); }
    // Dust behind all four of them, gravel under them.
    if (abs(b.v) > 2.2 && (sat.dust = (sat.dust || 0) - dt) < 0 && !g.world.hard(b.x, b.z, 0)) { sat.dust = 0.09; const q = spot(c, sat.dusty ? 0.7 : -0.7, -c.m.axle * sign(b.v)); sat.dusty = !sat.dusty; g.puff(q.x, 0.16, q.z, 0xc8b48a, 1.6 + turns * 0.8, 0.8); }
    if ((sat.sound = (sat.sound || 0) - dt * abs(b.v)) < 0) { sat.sound = 1.9; if (abs(b.v) > 0.5) { g.play("gravel", 0.4 + turns * 0.6); g.noise(FEEL.grom.loud * (0.5 + turns * 0.5)); } }
    const { dent } = bumps(g, b, "grom", [c.m.hw, c.m.hd], dt, s.grom.kit);
    if (dent) scratch(c, dent);
    if (sat?.body) enters(c);
  }
  // What it has lost is lost at once. With the last of it the engine dies, and from there he goes on foot.
  let lost = 0;
  function scratch(c, n) {
    if ((lost += n) < 1) return;
    dents(s, s.grom.hp - Math.floor(lost));
    lost %= 1;
    g.save();
    if (!dead(s)) return;
    c.lit = false;
    c.is = { ...c.is };
    sat.body.v = 0;
    park(c);
    // The stick that still drives does not throw him out of it.
    sat.still = false;
    show(true);
    g.play("boil");
    for (let i = 0; i < 6; i++) { const q = spot(c, (i - 2.5) * 0.25, c.m.hd - 0.5); g.puff(q.x, 0.9, q.z, 0xf0f2f0, 2.2, 1.6); }
    g.say(s.zone ? "«Гром» заглох! Михалыч заберёт его, когда вы поедете домой" : "«Гром» заглох! Закатите его в гараж и почините", 4600);
  }
  // Nose or tail first through its own gate: the last bit it finds by itself.
  function enters(c) {
    const room = !s.zone && !homed(s) && hallOf(s), way = room && catches(room, c), b = sat.body;
    if (!way || b.v * cos(b.rot - (room.rot || 0)) > -0.3) return;
    dock = { c, way, room, t: 0, long: 2, from: { x: c.x, z: c.z, rot: c.rot }, to: berth(s, room, way), sound: 0 };
    b.v = b.w = 0;
  }
  // He comes in in it. Out there it rolls to where it will wait, at home it backs into its room, with him behind the wheel.
  function come() {
    const c = list.find((q) => q.kind === "grom");
    if (!c || !c.is.alive) return void (s.riding = "");
    wakeUp(c);
    const bad = solid(c), free = (q) => !bad(q), to = { x: c.x, z: c.z, rot: c.rot }, room = !s.zone && homed(s) && hallOf(s);
    if (room) {
      const far = 5.4, from = { x: to.x + sin(room.rot || 0) * far, z: to.z + cos(room.rot || 0) * far, rot: room.rot || 0 };
      if ([0.4, 0.7, 1].every((u) => free({ x: to.x + (from.x - to.x) * u, z: to.z + (from.z - to.z) * u, rot: from.rot }))) {
        const way = 1;
        place(c, from.x, from.z, from.rot);
        board(c);
        s.grom.from = [to.x, to.z, to.rot, way];
        dock = { c, way, room, t: 0, long: 2.4, from, to: berth(s, room, way), sound: 0 };
        return;
      }
      return void board(c);
    }
    // A way in that is free for all of it, or it simply stands there.
    const far = [2.4, 1.4, 0].find((v) => [0.33, 0.66, 1].every((u) => !v || free({ x: to.x - sin(to.rot) * v * u, z: to.z - cos(to.rot) * v * u, rot: to.rot })));
    if (far) place(c, to.x - sin(to.rot) * far, to.z - cos(to.rot) * far, to.rot);
    board(c);
    sat.body.v = coming(far || 0, FEEL.grom);
    c.moved = true;
    keep(c);
  }

  // ---------- horn, lamps, glove box ----------
  function honk() {
    const { c } = sat;
    c.shake = 0.1;
    sat.horn = 0.7;
    g.play(c.is.weak ? "croak" : "honk", 1, c.is.hex);
    const far = s.zone ? LOUD : YARD;
    g.rings(c, far);
    for (const f of horn(g.foes.filter((f) => g.free(f)), c, far, s.time)) g.heard(f);
    g.crowd(c);
    // Whoever is locked in can only beat against his door.
    for (const f of g.foes) if (g.shut(f) && hypot(f.x - c.x, f.z - c.z) < LOUD) f.knock ||= 0.3 + Math.random() * 1.2;
  }
  function lamps() {
    const { c } = sat;
    g.play("click");
    if (!c.is.lamps && !c.is.weak) return g.float("Фары разбиты");
    c.lit = !c.lit;
    // The old battery is good for a moment.
    c.fade = c.is.weak && c.lit ? 2.2 : 0;
    if (c.fade) g.float("Аккумулятор почти сел");
  }
  const pocketOf = (c) => (s.zone ? (s.places[s.zone]?.loot?.["glove:" + c.id] ? 1 : 0) : s.count["glove:" + c.id] || 0);
  function pocket() {
    const { c } = sat, [k, n] = c.is.pocket;
    if (pocketOf(c)) return g.float("Бардачок пуст");
    if (!g.give(k, n)) return g.fail("Рюкзак полон");
    if (s.zone) ((s.places[s.zone] ??= {}).loot ??= {})["glove:" + c.id] = { t: s.time, g: 0 }; else s.count["glove:" + c.id] = 1;
    g.play("rummage");
    g.float("+" + n + " " + ITEMS[k].name, "good", k);
    show(true);
    g.changed();
  }

  // ---------- pushing ----------
  function grab(c) {
    wakeUp(c);
    const [u, v] = seen(c, s), { hw, hd } = c.m, side = abs(u) - hw > abs(v) - hd, off = (w, h) => sign(w) * (h + clamp(abs(w) - h, 0.26, BODY));
    // Never further off than he stands: behind him there may be a wall.
    grip = { c, u: side ? off(u, hw) : clamp(u, -hw + 0.1, hw - 0.1), v: side ? clamp(v, -hd + 0.15, hd - 0.15) : off(v, hd), side, from: { x: c.x, z: c.z, l: c.l }, t: 0, sound: 0, stuck: 0, step: 0 };
    c.v = 0;
    c.known = false;
    g.hush();
  }
  function release() {
    if (!grip) return;
    const { c, from } = grip;
    grip = null;
    c.v = 0;
    // Only if something really holds him: a narrow gap he has got into he leaves on his own feet.
    if (g.world.blocked(s.x, s.z, 0.25, "hero", s.l || 0)) g.unstick(s);
    if (!c.moved) return;
    keep(c);
    g.world.parked(from, c);
    g.save();
  }
  // Where it stands now, for the next time he comes here.
  function keep(c) {
    if (c.kind === "grom" && !s.zone) s.spots.truck = [c.x, c.z, around(c.rot)].map((v) => Math.round(v * 1000) / 1000);
    else if (s.zone) s.open["car:" + c.id] = [c.x, c.z, c.rot];
  }
  // What it is that stands in the way: he is told its name, and a red ring runs out from there.
  function stop(q, c, way, skip, l) {
    let at = null;
    touches(c, q.x + sin(c.rot) * 0.1 * way, q.z + cos(c.rot) * 0.1 * way, q.rot, (x, z) => { const o = g.world.meets(x, z, 0.06, skip, l); if (o && !at) at = { o, x, z }; return false; });
    grip.by = at ? { ...at, name: g.nameOf(at.o) } : {};
    if (at) g.ring(at);
  }
  // held: his thumb is on the hand button. dir: where the stick pulls in the world, or nothing.
  function drag(dt, dir, held) {
    const { c } = grip, l = c.l || 0;
    grip.t += dt;
    if (!held) return release(), false;
    const go = steer(c, dir || { x: 0, z: 0 }, dt, !grip.side && abs(grip.u) > c.m.hw * 0.5 ? -grip.u / c.m.hw : 0), skip = c.thing || c.solid || c;
    const blocked = (x, z) => g.world.blocked(x, z, 0.04, skip, l) || max(abs(x), abs(z)) > g.world.edge - 0.2, body = (q) => g.world.blocked(q.x, q.z, 0.2, skip, l);
    if (abs(c.v) > 0.02 || abs(go.turn) > 0.01) {
      shove(c, go);
      const was = touches(c, c.x, c.z, c.rot, blocked), fits = (q) => touches(c, q.x, q.z, q.rot, blocked) <= (was ? was : 0) && !(body(spot({ ...c, ...q }, grip.u, grip.v)) && !body(spot(c, grip.u, grip.v)));
      const plain = { x: c.x + sin(c.rot) * c.v * dt, z: c.z + cos(c.rot) * c.v * dt, rot: c.rot };
      // A corner that only brushes something: a little the other way round, or a hand's breadth to the side of it.
      const bit = 0.3 * dt, aside = (k) => ({ ...plain, x: plain.x + cos(c.rot) * k, z: plain.z - sin(c.rot) * k });
      const to = [go, plain, { ...plain, rot: c.rot - (sign(go.turn) || 1) * bit }, { ...plain, rot: c.rot + (sign(go.turn) || 1) * bit }, aside(0.02), aside(-0.02)].find(fits) || null;
      if (to) {
        c.moved = true;
        c.spin += (c.v * dt) / 0.34;
        place(c, to.x, to.z, to.rot, dt);
        if (rolls(c)) return true;
        // Pushed out of its room by hand it is out as well: the light goes off, and it stays where he leaves it.
        if (c.kind === "grom" && !s.zone && homed(s)) { const h = hallOf(s); if (hypot(c.x - h.x, c.z - h.z) > 1.2) { h.car = 0; light(c); } }
        grip.stuck = 0;
        grip.by = null;
        if ((grip.sound -= dt) < 0) { grip.sound = 0.62; g.play("axle", 0.5 + min(1, abs(c.v)) * 0.5); g.noise(4.5); }
        if ((grip.path = (grip.path || 0) - dt) < 0) { grip.path = 0.5; g.world.parked(grip.from, c); Object.assign(grip.from, { x: c.x, z: c.z }); keep(c); }
      } else { if (abs(c.v) > 0.3) { g.play("dent", 0.5); c.shake = 0.1; } const way = sign(c.v) || 1; c.v = 0; grip.stuck += dt; if (!grip.by && grip.stuck > 0.2) stop(plain, c, way, skip, l); }
    }
    if (!grip) return true;
    const q = spot(c, grip.u, grip.v);
    s.x += (q.x - s.x) * min(1, dt * 16);
    s.z += (q.z - s.z) * min(1, dt * 16);
    grip.step += abs(c.v) * dt;
    // Behind and before it he leans against it, beside it he looks where it goes.
    const look = grip.side ? c.rot + (c.v < -0.05 ? P : 0) - sign(grip.u) * 0.25 * (c.v < -0.05 ? -1 : 1) : atan2(c.x - s.x, c.z - s.z);
    g.facing += around(look - g.facing) * min(1, dt * 12);
    return true;
  }
  // ---------- into its room ----------
  // Before the gate it needs him no longer: it rolls in by itself and stands straight.
  function rolls(c) {
    const room = c.kind === "grom" && !s.zone && hallOf(s), way = room && !homed(s) && catches(room, c);
    // Only on its way in: whoever pushes it out of there does not want it back.
    if (!way || (sin(c.rot) * (room.x - c.x) + cos(c.rot) * (room.z - c.z)) * c.v <= 0) return false;
    release();
    dock = { c, way, room, t: 0, long: 2.6, from: { x: c.x, z: c.z, rot: c.rot }, to: berth(s, room, way), sound: 0 };
    g.play("axle");
    return true;
  }
  function docking(dt) {
    const { c, from, to, way, long } = dock, was = { x: c.x, z: c.z };
    dock.t = min(1, dock.t + dt / long);
    const q = glide(from, to, way, dock.t);
    c.v = -way;
    shove(c, q);
    place(c, q.x, q.z, around(q.rot), dt);
    c.spin -= (hypot(c.x - was.x, c.z - was.z) / 0.34) * way;
    if ((dock.sound -= dt) < 0) { dock.sound = 0.5; g.play("axle", 0.8); }
    if (sat?.c === c) return inside8(dt, was);
    // He goes after it, and stands beside its nose when the lamps come on.
    const far = c.m.hd + 0.75, by = spot(c, -1.55, way > 0 ? far : -far), [u, v] = seen(c, s), l = hypot(by.x - s.x, by.z - s.z);
    if (abs(u) < c.m.hw + 0.3 && abs(v) < c.m.hd + 0.3) { const p = spot(c, sign(u || 1) * (c.m.hw + 0.32), v); s.x = p.x; s.z = p.z; }
    else if (dock.t > 0.3 && l > 0.15) { const k = min(1, (dt * 2.6) / l); g.slide(s, (by.x - s.x) * k, (by.z - s.z) * k, 0.25, "hero"); dock.walk = (dock.walk || 0) + dt * 2.6; g.facing += around(atan2(by.x - s.x, by.z - s.z) - g.facing) * min(1, dt * 8); } else dock.walk = 0;
    if (dock.t < 1) return;
    if (!dock.done) {
      dock.done = true;
      c.v = 0;
      dock.room.car = way;
      house(s);
      place(c, ...s.spots.truck);
      g.unstick(s);
      g.world.parked(c);
      g.play("shut");
      dock.left = 3.4;
      dock.lamps = 0.5;
    }
    // A moment of silence, then the light, then he says it.
    dock.left -= dt;
    if (dock.lamps > 0 && (dock.lamps -= dt) <= 0) { g.play("clang", 0.7); light(c); g.home(c); }
    if (l < 0.3) g.facing += around(atan2(c.x - s.x, c.z - s.z) - g.facing) * min(1, dt * 6);
    if (dock.left <= 0 || (dock.left < 2.2 && g.pull() > 0.4)) dock = null;
  }
  // The same with him behind the wheel: he stays where he is, and as soon as it stands he can go on or get out.
  function inside8(dt, was) {
    const { c, way } = dock, b = sat.body;
    v8(0.12, { load: 0.4, blower: !!s.grom.kit.turbo, loud: 0.8 });
    if (dock.t < 1) return void (b && (b.v = (hypot(c.x - was.x, c.z - was.z) / max(dt, 1e-3)) * -way));
    dock.room.car = way;
    house(s);
    place(c, ...s.spots.truck);
    if (b) Object.assign(b, { x: c.x, z: c.z, rot: c.rot, v: 0, w: 0, turn: 0, gear: 1 });
    sat.from = { x: c.x, z: c.z, l: 0 };
    sat.wait = WAIT;
    s.grom.from = [c.x, c.z, around(c.rot), way];
    c.v = 0;
    c.moved = true;
    g.world.parked(c);
    g.play("shut");
    g.play("clang", 0.6);
    light(c);
    dock = null;
    g.save();
  }
  // Where he has to push it: a frame on the floor of the room with its name in it, and an arrow before the gate. As long as the old car
  // stands outside it lies there whenever he is near, and once he walks in he is told what it is for.
  let guide = null, told = -99;
  function point() {
    // Behind the wheel only when he is on his way there: whoever drives out of it does not want to be shown back.
    const hall = !s.zone && !homed(s) && hallOf(s), b = !dock && sat?.body, room = hall && (grip?.c.kind === "grom" || (b && abs(b.v) > 0.3 && hypot(b.x - hall.x, b.z - hall.z) < 13 && (sin(b.rot) * (hall.x - b.x) + cos(b.rot) * (hall.z - b.z)) * sign(b.v) > hypot(b.x - hall.x, b.z - hall.z) * 0.6) || (!runs(s) && !sat && hypot(s.x - hall.x, s.z - hall.z) < 8)) ? hall : null;
    if (room && !grip && !sat && !dock && beat - told > 30 && covers(room, s)) { told = beat; g.say("Закатите сюда «Гром»: толкайте его к воротам", 3600); }
    if (guide) guide.visible = !!room;
    if (!room) return;
    if (!guide) {
      const q = document.createElement("canvas"), x = q.getContext("2d");
      q.width = 128; q.height = 512;
      x.strokeStyle = "#6ff0d8"; x.lineWidth = 7; x.lineJoin = "round";
      x.strokeRect(12, 12, 104, 284);
      x.fillStyle = "#6ff0d8";
      x.font = "800 32px system-ui, sans-serif"; x.textAlign = "center"; x.fillText("ГРОМ", 64, 166);
      for (let i = 0; i < 3; i++) { x.globalAlpha = 1 - i * 0.28; x.beginPath(); x.moveTo(64, 320 + i * 60); x.lineTo(104, 362 + i * 60); x.lineTo(104, 378 + i * 60); x.lineTo(64, 338 + i * 60); x.lineTo(24, 378 + i * 60); x.lineTo(24, 362 + i * 60); x.fill(); }
      guide = new T.Mesh(new T.PlaneGeometry(2.3, 9.2).rotateX(-P / 2), new T.MeshBasicMaterial({ map: new T.CanvasTexture(q), transparent: true, depthWrite: false, fog: false, toneMapped: false }));
      guide.renderOrder = 2;
      guide.userData.shared = true;
    }
    if (guide.parent !== g.world.root) g.world.root.add(guide);
    const to = berth(s, room, 1);
    // Over the floor of the room and the rim of its pit.
    guide.position.set(to.x + sin(room.rot) * 1.95, g.world.floor(to.x, to.z, 0) + 0.12, to.z + cos(room.rot) * 1.95);
    guide.rotation.y = room.rot;
    guide.material.opacity = 0.6 + 0.3 * sin(beat * 4);
  }
  // Whoever is in its way is pushed aside, slowly.
  function shove(c, to) {
    for (const f of g.mate ? [...g.foes, g.mate] : g.foes) {
      if (f.sleep || (f.l || 0) !== (c.l || 0) || abs(f.x - c.x) > 4 || abs(f.z - c.z) > 4) continue;
      const [u, v] = seen({ ...c, ...to }, f), { hw, hd } = c.m, r = 0.34;
      if (abs(u) > hw + r || abs(v) > hd + r) continue;
      const out = hw + r - abs(u) < hd + r - abs(v), q = spot({ ...c, ...to }, out ? sign(u || 1) * (hw + r) : u, out ? v : sign(v || 1) * (hd + r));
      g.slide(f, q.x - f.x, q.z - f.z, 0.2, "foe");
      f.stun = max(f.stun || 0, 0.25);
    }
  }
  // Asked before he walks: true when his feet belong to the car now.
  function hold(dt, dir, held) {
    if (sat) sat.pull = dir;
    if (sat || dock || fitting.on) return true;
    if (grip) return drag(dt, dir, held);
    if (wait) {
      const { h } = wait;
      if (!held) { wait = armed = null; if (hull(h.car, s) <= NEAR) lift(h); return false; }
      if ((wait.t += dt) < TAP && !(dir && wait.t > 0.06)) return true;
      wait = armed = null;
      g.play("latch", 0.4);
      grab(h.car);
      return drag(dt, dir, held);
    }
    if (!held) armed = null;
    // Only when he laid his hand on this car, or leans against it with his thumb on the button: whoever walks past one goes
    // on walking.
    const l = at ? hypot(at.x - s.x, at.z - s.z) || 1 : 1;
    lean = held && dir && at && ((at.x - s.x) * dir.x + (at.z - s.z) * dir.z) / l > 0.6 && hull(at.car, s) < 0.5 ? lean + dt : 0;
    if (lean > 0.25) armed = at.car;
    if (!dir || !armed || at?.car !== armed || !g.strip.rolls(armed)) return false;
    grab(armed);
    armed = null;
    return drag(dt, dir, held);
  }

  // ---------- the work in its room ----------
  // Another body for the same car: with one more part in it, or in another colour.
  const swap = (c, m) => {
    const old = c.model;
    m.position.copy(old.position);
    m.rotation.copy(old.rotation);
    old.parent.add(m);
    // What was shared with others stays: the light of its lamps, the things in its boot.
    if (cone?.parent === old) old.remove(cone);
    if (c.heap) { c.heap.removeFromParent(); dispose(c.heap); c.heap = c.cargo = null; }
    old.removeFromParent();
    dispose(old);
    c.model = m;
    if (c.thing) c.thing.g = m;
    c.veiled = false;
    c.turned = undefined;
    rest(c);
  };
  const fitting = createFitting(g, swap), his = () => list.find((q) => q.kind === "grom");

  // ---------- in every picture ----------
  const roofs = (m) => { if (!thin.has(m)) thin.set(m, Object.assign(m === MAT.solid ? fading() : m.clone(), { transparent: true, depthWrite: false })); return thin.get(m); };
  // The roof over his head: k 1 as it is, 0 only a shadow of it.
  function veil(c, k) {
    const u = c.model.userData;
    for (const m of u.roof) {
      m.userData.own ??= m.material;
      const own = m.userData.own, whole = k > 0.98, plate = own === MAT.decal || own === MAT.cut;
      if (plate) { m.visible = whole; continue; }
      if (m.name === "parts" || own === MAT.glass) continue;
      m.material = whole ? own : (m.name === "paint" && u.thin) || roofs(own);
      if (!whole) m.material.opacity = 0.16 + 0.84 * k;
      m.castShadow = true;
    }
  }
  // What lies in the boot of «Гром», small, as it is.
  function load(c) {
    const u = c.model.userData;
    if (!u.tub || !c.thing?.store) return;
    const all = c.lid > 0.05 ? s[c.thing.store].filter(Boolean).slice(0, 6) : [], key = all.map((o) => o.k + o.n).join();
    if (key === c.cargo) return;
    c.cargo = key;
    if (c.heap) { c.heap.removeFromParent(); dispose(c.heap); }
    c.heap = heaped(all);
    c.heap.position.set(...u.tub);
    u.body.add(c.heap);
  }
  // The light of its lamps on the ground.
  let cone = null;
  function shine() {
    // Whoever sits in it has switched them on, or it has just come back to life.
    const c = sat?.c || list.find((q) => q.glow > 0), on = !!c && (c.glow > 0 || (!!c.lit && sat?.way === "sit"));
    // Out of its picture as well, or every window that measures the car would measure its light, see icon() in game.js.
    if (!on) { cone?.removeFromParent(); return; }
    cone ??= beam();
    const u = c.model.userData, k = c.is.weak ? max(0, c.fade / 2.2) * (0.5 + 0.5 * Math.random()) : 1;
    if (cone.parent !== c.model) c.model.add(cone);
    cone.visible = true;
    cone.position.set(0, 0.07, u.nose + 0.05);
    cone.material.opacity = 0.42 * k;
    cone.userData.stars.forEach((m, i) => { const q = u.lamps[i]; m.visible = !!q; if (q) { m.position.set(q[0], q[1] - 0.07, 0.06); m.material.opacity = k; } });
  }
  function step(dt) {
    beat += dt;
    if (sat) sitting(dt);
    if (dock) docking(dt);
  }
  function animate(dt) {
    const torn = list.find((c) => c.torn && !c.model && abs(c.x - s.x) < 30 && abs(c.z - s.z) < 30);
    if (torn) wakeUp(torn);
    for (const c of list) {
      if (!c.model) continue;
      const u = c.model.userData, mine = sat?.c === c, f = c.find;
      // Of the boxes in a place it is remembered that they were searched, the boot at home falls shut behind him.
      if (c.lifting > 0) c.lifting -= dt;
      const open = c.lifting > 0 || g.busy(c) || (f ? f.seen && !!f.kind.lid : c.known && hypot(c.x - s.x, c.z - s.z) < 5.5) ? 1 : 0;
      if (abs(open - c.lid) > 0.001) { c.lid = clamp(c.lid + sign(open - c.lid) * dt * 2.3, 0, 1); if (!c.lid && !open) g.play("shut", 0.5); swing(c); if (f && c.lid >= 1) swing(c); }
      if (c.kind === "grom") load(c);
      // One that has broken down goes on steaming until it is mended.
      if (c.kind === "grom" && c.is.alive && !mine && dead(s) && !fitting.on && (c.steam = (c.steam || 0) - dt) < 0 && hypot(c.x - s.x, c.z - s.z) < 16) { c.steam = 0.7; const q = spot(c, (Math.random() - 0.5) * 0.7, c.m.hd - 0.75); g.puff(q.x, 0.95, q.z, 0xe8ecea, 1.1, 1.5); }
      // Whoever has got out leaves the door as he found it.
      if (!mine && abs(c.door - c.half) > 0.002) { if ((c.shutting = (c.shutting || 0) - dt) < 0) { c.door += clamp(c.half - c.door, -dt * 2.6, dt * 2.6); if (abs(c.door - c.half) <= 0.003) { c.door = c.half; if (!c.half) g.play("shut", 0.7); } } swing(c); } else if (mine) swing(c);
      if (u.rims.length && c.turned !== c.spin) { c.turned = c.spin; for (const r of u.rims) r.rotation.x = (r.userData.from ??= r.rotation.x) + c.spin; }
      const lean = (u.lean ??= [u.body.rotation.x, u.body.rotation.z]);
      if (c.shake > 0) { c.shake = max(0, c.shake - dt); u.body.rotation.set(lean[0] + sin(c.shake * 46) * c.shake * 0.05, 0, lean[1] + sin(c.shake * 38) * c.shake * 0.12, "YXZ"); }
      if (mine || c.veiled) { const k = mine ? 1 - ease(sat.deep || 0) : 1; c.veiled = k < 0.98; veil(c, k); }
      if (c.fade > 0 && (c.fade -= dt) <= 0) c.lit = false;
      if (c.glow > 0) c.glow -= dt;
    }
    fitting.animate(dt);
    shine();
    point();
    // Behind the wheel one looks from higher up and ahead, the more the faster it goes.
    const b = sat?.body, v = b ? abs(b.v) : 0;
    zoom += ((fitting.at ? 0.66 : b ? 1.12 + min(0.14, v * 0.016) : sat && sat.way !== "out" ? 0.74 : grip ? 1.1 : dock ? 0.92 : 1) - zoom) * min(1, dt * 3);
    lead.x += ((b ? sin(b.rot) * b.v * 0.42 : 0) - lead.x) * min(1, dt * 2.6);
    lead.z += ((b ? cos(b.rot) * b.v * 0.42 : 0) - lead.z) * min(1, dt * 2.6);
  }
  // Called after the usual pose.
  function posture(r) {
    if (dock?.walk) { const a = sin(dock.walk * 2.3); r.legs.forEach((leg, i) => { leg.up.rotation.x = (i ? a : -a) * 0.5; leg.low.rotation.x = 0.1 + max(0, i ? -a : a) * 0.7; }); r.arms.forEach((arm, i) => { arm.up.rotation.x = (i ? -a : a) * 0.45; arm.low.rotation.x = -0.5; }); }
    if (grip) {
      const { c, side, step: far } = grip, w = min(1, abs(c.v) / 0.5), k = min(1, grip.t * 5), a = sin(far * 4.2), to = (o, axis, v) => { o[axis] += (v - o[axis]) * k; };
      r.legs.forEach((leg, i) => { const q = (i ? -a : a) * 0.62 * w; to(leg.up.rotation, "x", -0.34 - q); to(leg.low.rotation, "x", 0.42 + max(0, i ? a : -a) * 0.5 * w); });
      to(r.torso.rotation, "x", side ? 0.42 : 0.62);
      to(r.torso.rotation, "y", 0);
      to(r.head.rotation, "x", side ? -0.2 : -0.36);
      r.hips.position.y -= 0.07 * k;
      r.arms.forEach((arm, i) => { const inner = side && (i ? 1 : -1) * sign(grip.u) * (c.v < -0.05 ? -1 : 1) > 0; to(arm.up.rotation, "x", side && !inner ? -1.2 : -1.5); to(arm.up.rotation, "z", side ? (i ? -0.5 : 0.5) * (inner ? -1 : 1) : 0); to(arm.low.rotation, "x", side ? -0.5 : -0.42); });
    }
    if (!sat) return;
    const k = sat.deep || 0, [, y] = sat.c.model.userData.seat, to = (o, axis, v) => { o[axis] += (v - o[axis]) * k; }, turn = sat.horn > 0 ? 0.25 : 0, bike = sat.c.kind === "tractor";
    sat.horn = max(0, (sat.horn || 0) - 1 / 60);
    r.legs.forEach((leg, i) => { to(leg.up.rotation, "x", -1.42); to(leg.low.rotation, "x", bike ? 1.3 : 0.95); to(leg.up.rotation, "z", (i ? 1 : -1) * 0.12); });
    to(r.torso.rotation, "x", bike ? 0.1 : -0.12);
    to(r.torso.rotation, "y", 0);
    to(r.head.rotation, "x", sat.hits ? 0.35 : 0.05);
    r.arms.forEach((arm, i) => { to(arm.up.rotation, "x", -1.0 - (i ? turn : 0)); to(arm.up.rotation, "z", (i ? -1 : 1) * 0.12); to(arm.low.rotation, "x", -0.55 + (i ? turn : 0)); });
    r.hips.position.y += (0.92 - r.hips.position.y) * k;
    r.g.position.y += (y + (sat.c.y || 0) - 0.88) * k;
  }

  // ---------- the four buttons while he sits ----------
  function show(on) {
    document.body.classList.toggle("seated", on);
    if (!bar) {
      bar = document.createElement("div");
      bar.id = "carbar";
      bar.className = "carbar";
      document.getElementById("hud").append(bar);
      bar.addEventListener("pointerdown", (e) => { const b = e.target.closest("[data-c]"); if (!b || !sat) return; e.preventDefault(); e.stopPropagation(); ({ out: () => out(), horn: honk, lamps, pocket, go: () => sat.way === "sit" && abs(sat.body?.v || 0) < 1.5 && g.drive() })[b.dataset.c](); b.classList.add("down"); setTimeout(() => b.classList.remove("down"), 160); });
    }
    bar.hidden = !on;
    if (!on) return;
    const { c } = sat, b = (k, pic, name, dim) => '<button class="round ' + k + (dim ? " dim" : "") + '" data-c="' + k + '" aria-label="' + name + '">' + glyph(pic) + "</button>";
    bar.innerHTML = b("out", "exit", "Выйти") + b("horn", "horn", "Сигнал") + b("lamps", "lamps", "Фары", !c.is.lamps && !c.is.weak) + (sat.body ? b("go", "map", "Карта") : c.is.alive ? "" : b("pocket", "glove", "Бардачок", pocketOf(c)));
  }
  function key(k) {
    if (!sat) return false;
    if (sat.way !== "sit") return true;
    const { c } = sat;
    ({ KeyE: () => out(), Space: honk, KeyQ: honk, KeyF: lamps, KeyG: sat.body ? () => g.drive() : c.is.alive ? null : pocket })[k]?.();
    return true;
  }

  return {
    // Something hits the car and not him: acid, for example. Nobody pulls him out for that.
    // n: so much of it is felt by the car. One that has broken down is no place to sit any longer when somebody hits it like that.
    dent(n = 0) { if (!sat) return; sat.c.shake = 0.3; g.play("dent", 0.7); if (n && sat.body) scratch(sat.c, n * (s.grom.kit.plates ? 0.5 : 1)); else if (n) out(); },
    enter, leave, hand, use, hold, step, animate, posture, bang, reach, key, release, hull, out, wakeUp, place, climb, grab, come,
    // Which end of the car goes first: that is what comes over the border.
    get front() { const b = sat?.body; return b && !dock ? { ...spot(sat.c, 0, sat.c.m.hd * (b.v < -0.2 || (b.v < 0.2 && b.gear < 0) ? -1 : 1)), hold: () => { b.v = 0; } } : null; },
    get drives() { return !!sat?.body; },
    // Whoever pushes wants to see where the other end goes. And in his first minute, before he has looked into its boot, the
    // picture has room for him and for the whole car.
    gaze(eye) {
      if (fitting.at) { const c = fitting.at; return { x: eye.x + (c.x - eye.x) * 0.8, z: eye.z + (c.z - eye.z) * 0.8 }; }
      const held = grip?.c || dock?.c, first = !held && !s.zone && !s.count["open:truck"] && list.find((q) => q.kind === "grom" && hypot(q.x - s.x, q.z - s.z) < 9), c = held || first, k = dock ? 0.62 : held ? 0.8 : 0.36;
      if (sat?.body) return { x: sat.c.x + lead.x, z: sat.c.z + lead.z };
      return c ? { x: eye.x + (c.x - eye.x) * k, z: eye.z + (c.z - eye.z) * k } : eye;
    },
    get list() { return list; }, get sat() { return sat; }, get grip() { return grip; }, get dock() { return dock; }, get zoom() { return zoom; },
    // Does the car take the blows for him, also while they drag him out? And are his hands full?
    get hides() { return sat?.way === "sit" || !!sat?.by; }, get busy() { return !!sat || !!grip || !!dock || fitting.on; },
    // Something is hung on «Гром», it is painted or mended, see fitting.js.
    work(k, then) { const c = list.find((q) => q.kind === "grom"); if (c) fitting.begin(c, k, then); else then?.(); },
    // He has taken something off it: from now on it looks like that.
    refit(c) { c.torn = true; if (!c.model) return wakeUp(c); swap(c, g.strip.body(c)); if (c.find) g.world.place.carry(c.find, c.model.userData.body); },
    // After he has put something in: it looks like that out here as well. wake: from now on it runs.
    dress() { const c = his(); if (c) swap(c, sparely(() => car(shape(s)))); },
    wake(then) { const c = his(); if (c) { c.is = nature(c, s.zone, true); c.glow = 5; } then?.(); },
    // It looks another way than when the yard was laid out.
    get grom() { return list.find((q) => q.kind === "grom") || null; },
    // The boot of his own, as trunk() in saddle.js tells it. open: its lid goes up.
    trunk() { const c = his(), { hw, hd } = c?.m || {}; return c?.thing?.store ? { ...spot(c, 0, -hd), list: s[c.thing.store], stand: [[0, -0.6], [hw * 0.7, -0.6], [-hw * 0.7, -0.6], [hw + 0.45, 0.25], [-hw - 0.45, 0.25]].map(([u, v]) => spot(c, u, v - hd)), open: () => unlatch(c) } : null; },
    get line() { return fitting.word ? fitting.word : sat?.body ? (sat.hits ? "Вас сейчас вытащат!" : "") : dock ? (dock.done ? "" : "Сам пошёл") : !sat ? (grip ? (grip.stuck > 0.25 ? "Дальше не едет" + (grip.by?.name ? ": " + grip.by.name : "") : "Толкаю") : "") : sat.way !== "sit" ? "" : sat.hits ? "Вас сейчас вытащат!" : g.known() ? "Вас заметили" : "Вас не видно"; },
    // Where the light of its lamps falls, for a lamp the game has to spare.
    get lamp() { const c = sat?.c; return c?.lit && sat.way === "sit" ? { ...spot(c, 0, c.m.hd + 3), y: 1.3 } : null; },
  };
}
