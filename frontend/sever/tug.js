// The Tug: a giant in a harness who pushes a tractor for aeroplanes before him like a ram. As soon as the lights of the field go on he
// comes out of the first hangar. From the front nothing gets through to him, and nobody stops him on concrete: he runs in a straight
// line that can be seen. But the ground beside the concrete is soft. Whoever stands there and steps aside at the last moment sees him
// sink in, and as long as he hangs there he can be beaten. Who stays deep in the grass gets wheels thrown at his head. The other way
// is the car: head on it costs the car more than him, from the side it throws him over.
// First the numbers, then what he does, then how he looks. kinds.js and brood.js take it from here, bumper.js asks him about the car.
import { Batch } from "./batch.js";
import { ITEMS } from "./data.js";
import { ashore, firm } from "./flight.js";
import { ball, box, cyl, human, torus } from "./models.js";
import { LINE, RING } from "./omens.js";

const { hypot, sin, cos, atan2, min, max, abs, random, PI } = Math, clamp = (v, a = 0, b = 1) => max(a, min(b, v)), ease = (t) => { const v = clamp(t); return v * v * (3 - 2 * v); }, turned = (a) => atan2(sin(a), cos(a));
export const HUE12 = 0xffd02e;
const RUSH = 0xff4a2a;
// nose: so far the tractor reaches before him, mid: where its middle is, side: half as wide as it is. near, far: from here to there he
// runs. coil: so long he leans into it, lock: from then on the line stays, lead: how much of the way of the hero he counts in, pace:
// metres in a second, way: the longest he runs, wide: half of the line. hurt, crowd: what it takes from the hero and from all others,
// car: from the car he sits in. sink: so far it still goes where the ground is soft. stuck: so long he hangs there, pull: until he is
// out again, brake: so long he slides on concrete when there was nothing, crash: after a wall. front, back: so much gets through to
// him, open: what every blow counts while he hangs or lies. turn: how fast he comes round, slow: how much of that when a car is
// around him, meet: so long he only stands there when he
// sees the hero for the first time.
export const TUG = {
  nose: 3.45, mid: 1.95, side: 1.12, near: 2.6, far: 20, coil: 1.1, lock: 0.38, lead: 0.5, pace: 13.4, way: 21, wide: 1.2, hurt: 88, crowd: 320, car: 8, reel: 0.5, drag: 0.4,
  sink: 2.7, stuck: 4.2, pull: 1.3, brake: 0.95, crash: 1.8, front: 0.2, back: 0.8, open: 1.5, blade: 2.8, turn: 1.7, slow: 0.45, meet: 2.1, rest: [0.6, 1.2],
  // Whoever stays at his side: all the way round with it.
  sweep: { near: 2.3, after: 0.95, bend: 0.85, wide: 3.6, hurt: 42, crowd: 160, push: 3.2 },
  // A wheel in a high arc: from, to: how far off the hero is then, bend: he picks it up, air: it flies, wide, hurt. again: so long until
  // the next one, soon: the same for whoever stays deep in the grass, where no run gets to him.
  toss: { from: 5, to: 15, bend: 0.7, air: 0.9, wide: 1.1, hurt: 30, crowd: 70, again: 8, soon: 3.2 },
  // The car: head: what a metre a second takes from him from the front, base and flank: the same from everywhere else, and what every
  // such blow takes at least. tip: from this speed on he falls over, down: so long he lies there. dents: what a blow costs the car,
  // from the front and from the side, steel, shield: all that with a ram before its nose.
  ram: { head: 12, base: 90, flank: 34, tip: 3, steel: 1.35, dents: [7, 2], shield: [3, 1], down: 3.5 },
};
export const TOLD_TUG = ["Буксир", "Заманите его с бетона в грязь и отскочите"];
// Where he drives up and down until somebody comes.
const ROUND = [[-12, -12], [-12, 3], [2, 4], [17, 4], [16, -11], [2, -12]];

// The tractor: as low as a table, as wide as two men, black and yellow in front, wheels as high as his knees.
export function tractor(b) {
  const Y = 0xe8b21c, K = 0x16181a, S = 0x8a9498;
  b.box("*metal", 0x3a4044, 0, 0.3, 0, 1.9, 0.3, 2.7).soft("*metal", Y, 0, 0.45, -0.1, 2.1, 0.5, 2.5, 0.08).box("*metal", 0xc89818, 0, 0.94, -0.2, 1.5, 0.06, 1.7).soft("*metal", Y, 0, 0.9, 0.75, 1.7, 0.24, 0.8, 0.06);
  for (const s of [-1, 1]) for (const z of [-0.85, 0.85]) b.ring("plain", 0x1c1e20, s * 1, 0.42, z, 0.29, 0.14, 0, 0, PI / 2, 16, 6).cyl("*metal", 0xd8dcdc, s * 1.06, 0.42 - 0.09, z, 0.2, 0.18, 12, 0.2, 0, 0, PI / 2);
  // The plate in front: steel, stripes, teeth of old rails.
  b.box("*metal", 0x5a6266, 0, 0.16, 1.44, 2.24, 0.95, 0.14, -0.06); for (let i = 0; i < 7; i++) b.box("*plain", i % 2 ? K : Y, -0.96 + i * 0.32, 0.2, 1.52, 0.2, 0.86, 0.02, -0.06, 0, 0.32); for (let i = 0; i < 5; i++) b.lathe("*metal", 0xc8d0d2, [[0.09, 0], [0, 0.34]], -0.88 + i * 0.44, 0.3, 1.5, 7, PI / 2);
  // A seat nobody needs any more, a pipe that smokes, cases that have stayed on it.
  b.soft("plain", 0x2a2624, -0.35, 0.98, -0.35, 0.5, 0.1, 0.45, 0.03).soft("plain", 0x2a2624, -0.35, 1.04, -0.6, 0.5, 0.4, 0.1, 0.03).rod("*metal", K, 0.62, 1, -0.4, 0.62, 1.7, -0.4, 0.055, 7).ring("*metal", K, -0.35, 1.32, 0.1, 0.17, 0.02, 1, 0, 0, 14, 5).rod("*metal", K, -0.35, 1, 0.24, -0.35, 1.32, 0.1, 0.02, 5); b.soft("*plain", 0x8a3a4a, 0.3, 1, 0.1, 0.6, 0.22, 0.4, 0.05, 0, 0.3).ring("plain", 0x1c1e20, 0.5, 1.2, 0.72, 0.2, 0.09, 0, 0, 0, 14, 6).ring("plain", 0x26282a, 0.45, 1.34, 0.7, 0.2, 0.09, 0.1, 0, 0, 14, 6);
  for (const s of [-1, 1]) b.cyl("*metal", S, s * 0.78, 0.86 - 0.05, 1.32, 0.13, 0.1, 12, 0.12, PI / 2).cyl("!plain", 0xfff0c0, s * 0.78, 0.86 - 0.03, 1.38, 0.1, 0.05, 12, 0.1, PI / 2);
  b.cyl("*metal", K, 0, 1.12, 0.8, 0.07, 0.08, 9).cyl("!plain", 0xff9a1c, 0, 1.2, 0.8, 0.085, 0.13, 10, 0.07);
  // The bar he pushes at, and chains.
  b.rod("*metal", S, -0.85, 1.12, -1.42, 0.85, 1.12, -1.42, 0.045, 7); for (const s of [-1, 1]) b.bar("*metal", S, s * 0.8, 0.7, -1.2, s * 0.8, 1.14, -1.42, 0.07); for (const s of [-1, 1]) for (let i = 0; i < 4; i++) b.ring("*metal", 0x6a7276, s * 0.4, 1.06 - i * 0.02, -1.5 - i * 0.09, 0.05, 0.013, i % 2 ? PI / 2 : 0, 0, 0, 8, 4);
  return b;
}

// g: what kinds.js lends: cry, reach, stagger, slip through walls and all that.
export function createTug(g) {
  const { s } = g, K = TUG, W = K.sweep, H = K.toss, R = K.ram, wheels = [], shown = new Set();
  let body = null, tyre = null, smokeAt = 0;
  const far = (a, b) => ((a.l || 0) === (b.l || 0) ? hypot(a.x - b.x, a.z - b.z) : 99), STAY = { go: null, speed: 0 };
  const begin = (f, what, long) => Object.assign(f, { do: what, n: 0, u: 0, act: 0, aim: 0, long }), end = (f, rest) => { f.do = ""; f.n = f.u = 0; f.rest = rest ?? K.rest[0] + random() * (K.rest[1] - K.rest[0]); };
  const face = (f, o, dt, pace) => { f.face = (f.face ?? f.dir) + clamp(turned(atan2(o.x - f.x, o.z - f.z) - (f.face ?? f.dir)), -pace * dt, pace * dt); f.dir = f.face; };
  const before = (f, o) => cos(atan2(o.x - f.x, o.z - f.z) - f.dir), solid = (x, z, r, l) => g.world.blocked(x, z, r, "foe", l), hangs = (f) => f.do === "stuck" || f.do === "fell" || f.do === "crash";
  // How far the tractor gets on this line before something stops it: a wall, a wreck. Soft ground stops nobody at first.
  function room(f, dir, most) { for (let d = 0.6; d < most + K.nose; d += 0.25) if (solid(f.x + sin(dir) * d, f.z + cos(dir) * d, d > 1 ? 0.7 : 0.3, f.l || 0)) return max(0, d - K.nose); return most; }
  const along = (x, z, dir, o) => { const dx = o.x - x, dz = o.z - z; return [dx * sin(dir) + dz * cos(dir), dx * cos(dir) - dz * sin(dir)]; };
  // Everybody else on the line flies aside.
  function plough(f, dir, from, to, wide, hit) {
    for (const o of [...g.foes]) {
      if (o === f || o.spec.boss || o.sleep || g.hidden(o) || !(o.hp > 0) || (o.l || 0) !== (f.l || 0)) continue;
      const [u, v] = along(f.x, f.z, dir, o);
      if (u < from || u > to || abs(v) > wide + 0.2) continue;
      const k = v < 0 ? -1 : 1;
      o.hp -= Math.round(hit * (1 - (o.spec.armor || 0)));
      Object.assign(o, { alert: true, calm: 0, flash: 0.16, stun: 1, act: 0, aim: 0, gaze: null, busy: false, push: { x: cos(dir) * k * 7 + sin(dir) * 4, z: -sin(dir) * k * 7 + cos(dir) * 4 } });
      g.burst(o.x, 1, o.z, [0x7a1512, 0x5a0e0c, 0x9a2018], 7, 1.6, 0.09);
      if (o.hp <= 0) { if (o.kind === "bloater") o.lit = true; g.kill(o); }
    }
  }
  // The hero and whoever is with him: once in every run. In his car the car takes it.
  function strike(f, dir, from, to, wide, n, push) {
    for (const o of [s, g.mate]) {
      if (!o || o.down || o.out || f.hit12.has(o) || (o.l || 0) !== (f.l || 0)) continue;
      const [u, v] = along(f.x, f.z, dir, o), more = o === s && g.hides ? 0.9 : 0;
      if (u < from - more || u > to + more || abs(v) > wide + more) continue;
      f.hit12.add(o);
      if (o !== s) { g.hurtMate(o, n); continue; }
      if (g.hides) { g.dent(K.car); g.shake(0.4); g.cry("smash12", f, 0.9); continue; }
      if (!g.reach(n, "буксир") || g.gone) continue;
      const k = v < 0 ? -1 : 1;
      g.stagger(K.reel, K.drag, { x: cos(dir) * k * 0.8 + sin(dir) * 0.6, z: -sin(dir) * k * 0.8 + cos(dir) * 0.6, d: push });
    }
  }
  // Nobody stands in the middle of the tractor: whoever is there is pushed out to the nearer side.
  function crowded(f, dt) {
    if (["run", "whirl", "fell"].includes(f.do) || g.hides) return;
    const [u, v] = along(f.x, f.z, f.dir, s);
    if (far(f, s) > 5 || u < 0.5 || u > K.nose + 0.15 || abs(v) > K.side + 0.1) return;
    const k = v < 0 ? -1 : 1, step = min(K.side + 0.12 - abs(v), dt * 5);
    g.slide(s, cos(f.dir) * k * step, -sin(f.dir) * k * step, 0.25, "hero");
  }

  // ---------- the run ----------
  function run(f, dt) {
    const dx = sin(f.dir), dz = cos(f.dir), soft = !firm(f.x + dx * K.mid, f.z + dz * K.mid), pace = K.pace * (soft ? max(0.3, 1 - (f.deep / K.sink) * 0.75) : min(1, 0.45 + f.n * 2.2));
    f.n += dt;
    const step = min(pace * dt, max(0, f.long - f.gone)), n = max(1, Math.ceil(step / 0.16));
    for (let i = 0; i < n; i++) {
      f.x += (dx * step) / n; f.z += (dz * step) / n; f.phase += (step / n) * 1.6;
      plough(f, f.dir, 0.2, K.nose + 0.3, K.wide, K.crowd);
      strike(f, f.dir, -0.2, K.nose + 0.25, K.wide, K.hurt, 2);
      if (g.gone) return STAY;
    }
    f.gone += step;
    f.u = min(1, f.gone / f.long);
    if (soft) { f.deep += step; if (random() < dt * 26) mud(f, K.mid + 0.8); }
    if ((f.roll12 = (f.roll12 || 0) - dt) < 0) { f.roll12 = 0.42; g.cry("engine12", f, 1.1); }
    if (f.deep > K.sink) { sunk(f); return STAY; }
    if (f.gone >= f.long - 0.01) (f.wall ? crash : slide)(f);
    return STAY;
  }
  const mud = (f, d) => { const y = g.foot(f), x = f.x + sin(f.dir) * d + (random() - 0.5) * 2, z = f.z + cos(f.dir) * d + (random() - 0.5) * 2; g.burst(x, 0.3, z, [0x6a4c30, 0x4a3420, 0x8a6a44], 5, 2.2, 0.13); g.smoke(x, y + 0.3, z, 0x8a7458, 1.5, 0.8, 1); };
  function sunk(f) {
    begin(f, "stuck", K.stuck); g.cry("mud12", f, 1.3); g.shake(0.3); for (let i = 0; i < 5; i++) mud(f, 0.8 + i * 0.6);
    g.float(f, "Завяз!", "good"); g.tell12?.("stuck");
  }
  function slide(f) { begin(f, "brake", K.brake); g.cry("skid12", f, 1); for (const k of [-0.8, 0.8]) g.smoke(f.x + sin(f.dir) * 2 + cos(f.dir) * k, g.foot(f) + 0.3, f.z + cos(f.dir) * 2 - sin(f.dir) * k, 0xc8c4bc, 1.8, 0.9, 1); }
  function crash(f) {
    const x = f.x + sin(f.dir) * K.nose, z = f.z + cos(f.dir) * K.nose;
    g.cry("smash12", f, 1.3); g.shake(0.45); g.burst(x, 0.9, z, [0xffe0a0, 0xe8b21c, 0x8a9498], 24, 2.8, 0.1); for (const k of [-0.6, 0, 0.6]) g.smoke(x + cos(f.dir) * k, g.foot(f) + 0.5, z - sin(f.dir) * k, 0xc8ccc8, 2, 1, 1);
    g.noise(14, f); begin(f, "crash", K.crash);
  }
  // Back out of the mud, the tractor on its chains behind him: with his back to where he came from.
  function pull(f, dt) {
    f.u = min(1, (f.n += dt) / f.long);
    const step = 2.6 * dt; if (!solid(f.x - sin(f.dir) * 0.5, f.z - cos(f.dir) * 0.5, 0.35, f.l || 0)) { f.x -= sin(f.dir) * step; f.z -= cos(f.dir) * step; f.phase -= step * 1.6; }
    if (random() < dt * 8) mud(f, 2.4);
    if (f.n >= f.long && (firm(f.x + sin(f.dir) * K.mid, f.z + cos(f.dir) * K.mid, 0.3) || f.n > f.long + 1.6)) end(f, 0.35);
    return STAY;
  }

  // He drives there, around whatever stands in his way.
  function drives(f, dt, to) {
    f.face = undefined;
    if ((f.think12 = (f.think12 || 0) - dt) < 0) { f.think12 = 0.6; f.trail = g.straight(f, to, 0.6) ? null : g.world.path(f, to, 12000, "foe"); }
    while (f.trail?.length && hypot(f.trail[0].x - f.x, f.trail[0].z - f.z) < 0.6) f.trail.shift();
    if ((f.roll12 = (f.roll12 || 0) - dt) < 0) { f.roll12 = 0.8; g.cry("engine12", f, 0.7); }
    const n = f.trail?.[0] || to, l = max(0.05, hypot(n.x - f.x, n.z - f.z));
    return l < 0.3 && !f.trail?.length ? STAY : { go: [(n.x - f.x) / l, (n.z - f.z) / l], speed: 3.4 };
  }

  // ---------- a wheel through the air ----------
  function toss(f, dt, prey) {
    f.u = min(1, (f.n += dt) / H.bend);
    if (f.n < H.bend * 0.7) { const [vx, vz] = g.pace(), t = H.bend - f.n + H.air, k = prey === s ? 0.7 * t : 0; let x = prey.x + vx * k, z = prey.z + vz * k; const d = hypot(x - f.x, z - f.z), q = min(1, H.to / max(d, 0.1)); x = f.x + (x - f.x) * q; z = f.z + (z - f.z) * q; f.aimed = { x, z, l: f.l || 0 }; }
    face(f, f.aimed, dt, 3);
    if (f.n < H.bend) return STAY;
    wheels.push({ from: { x: f.x, y: g.foot(f) + 2.3, z: f.z }, x: f.aimed.x, z: f.aimed.z, y: g.foot(f.aimed), l: f.l || 0, t: 0, by: f }); g.cry("hurl8", f, 1.1); end(f);
    return STAY;
  }
  function flying(dt) {
    for (const q of [...wheels]) {
      if ((q.t += dt) < H.air) continue;
      if (q.lies === undefined) {
        q.lies = 0; g.cry("tyre12", q, 1.1); g.burst(q.x, 0.2, q.z, [0x8a7a60, 0x5a4e40], 12, 1.8, 0.1); g.smoke(q.x, q.y + 0.2, q.z, 0xc8b89a, 1.8, 0.7, 1);
        g.hurtAround(q.x, q.z, H.wide, H.hurt, { l: q.l, foes: H.crowd, from: "колесо буксира", by: q.by });
        if (g.gone) return;
      }
      if ((q.lies += dt) > 2.4) wheels.splice(wheels.indexOf(q), 1);
    }
  }
  // ---------- all the way round ----------
  function sweep(f, dt) {
    f.u = min(1, (f.n += dt) / W.bend);
    if (f.n < W.bend) return STAY;
    if (f.do === "sweep") {
      f.do = "whirl"; g.cry("skid12", f, 1); g.cry("haul8", f, 0.8); g.shake(0.2);
      for (const o of [...g.foes]) if (o !== f && !o.spec.boss && !o.sleep && !g.hidden(o) && far(o, f) < W.wide) { o.hp -= W.crowd * (1 - (o.spec.armor || 0)); const a = atan2(o.x - f.x, o.z - f.z); Object.assign(o, { stun: 1, act: 0, aim: 0, alert: true, push: { x: sin(a) * 7, z: cos(a) * 7 } }); if (o.hp <= 0) g.kill(o); }
      for (const o of [s, g.mate]) if (o && !o.down && !o.out && far(o, f) < W.wide && !g.world.between(f, o, true)) { if (o !== s) { g.hurtMate(o, W.hurt); continue; } if (g.hides) { g.dent(K.car * 0.6); continue; } if (g.reach(W.hurt, "буксир") && !g.gone) { const a = atan2(s.x - f.x, s.z - f.z); g.stagger(0.35, K.drag, { x: sin(a), z: cos(a), d: W.push }); } if (g.gone) return STAY; }
    }
    f.spin = min(1, (f.n - W.bend) / 0.45);
    if (f.spin >= 1) { f.spin = 0; end(f, 0.5); f.close = 0; }
    return STAY;
  }

  // ---------- the car ----------
  // Which part of him it meets: himself, the middle of the tractor or its front.
  const shell = (f) => (b) => [0, K.mid - 0.5, K.mid + 0.9].map((d) => ({ x: f.x + sin(f.dir) * d, z: f.z + cos(f.dir) * d, r: d ? K.side * 0.8 : 0.5 })).sort((p, q) => hypot(p.x - b.x, p.z - b.z) - hypot(q.x - b.x, q.z - b.z))[0];
  // It runs into him: n: what he feels, dent: what it costs, keep: how much of its speed is left.
  const rams = (f) => (b, speed, kit) => {
    const steel = kit?.ram, way = b.v < 0 ? PI : 0, on = before(f, b), into = cos(b.rot + way - f.dir), head = on > 0.82 && into < -0.6;
    f.woken = f.alert = true; f.calm = 0; f.met12 = K.meet;
    if (head) { g.float(f, "Лоб в лоб", "warn"); g.cry("smash12", f, 1.2); g.shake(0.5); if (!hangs(f)) begin(f, "crash", 0.9); return { n: Math.round(R.head * speed * (steel ? R.steel : 1)), dent: (steel ? R.shield : R.dents)[0] * min(1.25, speed / 9), keep: 0.05 }; }
    const lay = f.do === "fell";
    if (speed > R.tip && !lay) { begin(f, "fell", R.down); f.over = along(f.x, f.z, f.dir, b)[1] > 0 ? 1 : -1; g.float(f, "Опрокинут!", "good"); g.cry("fall12", f, 1.3); g.shake(0.45); g.burst(f.x, 1, f.z, [0xffe0a0, 0xe8b21c, 0x6b1010], 20, 2.6, 0.1); }
    // He slides away before it. Whoever lies already feels only half of the next one.
    const far = min(2.8, 0.9 + speed * 0.16) * 7; f.push = { x: sin(b.rot + way) * far, z: cos(b.rot + way) * far };
    return { n: Math.round((R.base + R.flank * speed) * (steel ? R.steel : 1) * (lay ? 0.5 : 1)), dent: (steel ? R.shield : R.dents)[1], keep: steel ? 0.45 : 0.25 };
  };

  return {
    // What he does now, or nothing: then he comes and strikes like every big one.
    act(f, dt, d, prey) {
      f.rams ??= rams(f); f.shell ??= shell(f);
      f.rest = (f.rest ?? 1) - dt; f.cool12 = (f.cool12 ?? 5) - dt;
      if (hangs(f) || f.do === "brake") { f.u = min(1, (f.n += dt) / f.long); if (f.n >= f.long) { if (f.do === "stuck") begin(f, "pull", K.pull); else end(f, 0.4); } return STAY; }
      if (f.do === "pull") return pull(f, dt);
      if (f.do === "run") return run(f, dt);
      if (f.do === "toss") return toss(f, dt, prey);
      if (f.do === "sweep" || f.do === "whirl") return sweep(f, dt);
      if (f.do === "haul") {
        f.u = min(1, (f.n += dt * (f.hp < f.spec.hp * 0.45 ? 1.15 : 1)) / K.coil);
        if (f.n < K.coil - K.lock) { const [vx, vz] = g.pace(), t = K.coil - f.n + d / K.pace, k = prey === s ? K.lead * t : 0; face(f, { x: prey.x + vx * k, z: prey.z + vz * k }, dt, 4.4); f.long = room(f, f.dir, K.way); }
        if (f.n < K.coil) return STAY;
        const long = room(f, f.dir, K.way); begin(f, "run", max(0.4, long)); Object.assign(f, { hit12: new Set(), sx: f.x, sz: f.z, gone: 0, deep: 0, roll12: 0, wall: long < K.way - 0.3 });
        g.cry("horn12", f, 1.1);
        return STAY;
      }
      if (!f.alert) {
        // Nobody is there yet: he drives his round.
        f.face = undefined; const to = ROUND[f.turn12 = f.turn12 ?? 0], l = hypot(to[0] - f.x, to[1] - f.z);
        if (l < 1.2 || f.still > 0.6) f.turn12 = (f.turn12 + 1) % ROUND.length;
        if ((f.roll12 = (f.roll12 || 0) - dt) < 0) { f.roll12 = 0.9; g.cry("engine12", f, 0.7); }
        return { go: [(to[0] - f.x) / max(l, 0.1), (to[1] - f.z) / max(l, 0.1)], speed: 2.6 };
      }
      if (f.stun > 0) { f.face = undefined; return; }
      if ((prey.l || 0) !== (f.l || 0)) { f.face = undefined; return STAY; }
      // Out here everybody is seen from far: he does not forget him.
      g.fight(1.5); f.calm = 0;
      // The first time he only stands there and the picture leans over to him: one has to have seen him before he runs.
      if ((f.met12 || 0) < K.meet && f.hp >= f.spec.hp && d < 15 && !g.world.between(f, prey, true)) {
        if (!f.met12) { g.cry("horn12", f, 1.2); g.meet?.(f); }
        f.met12 = (f.met12 || 0) + dt; f.wait = max(f.wait, 0.6); face(f, prey, dt, 3);
        return STAY;
      }
      // With both hands on the bar he strikes nobody.
      f.wait = max(f.wait, 0.6);
      const open = g.open(f, prey, dt), angry = f.hp < f.spec.hp * 0.45, deep = prey === s && !g.hides && !firm(s.x, s.z, 4.2);
      f.close = d < W.near + (g.hides ? 0.7 : 0) ? (f.close || 0) + dt : max(0, (f.close || 0) - dt);
      if (f.close > W.after * (g.hides ? 1.7 : 1) && f.rest < 0.6) { begin(f, "sweep", 9); g.cry("horn12", f, 0.8); return STAY; }
      if (d > H.from && d < H.to + 1.5 && f.rest <= 0 && !(f.cool12 > 0)) { f.cool12 = deep ? H.soon : H.again; begin(f, "toss", 9); g.cry("engine12", f, 1); return STAY; }
      // Out of the mud first, and then by whatever way there is to him.
      if (!firm(f.x, f.z, 0.4)) return drives(f, dt, ashore(f.x, f.z));
      // While a car circles him he only turns. When it stands somewhere he comes for it.
      f.idle12 = g.hides && hypot(...g.pace()) > 1.2 ? 0 : (f.idle12 || 0) + dt;
      if ((!open || d > K.far) && !(g.hides && d < K.far && f.idle12 < 3)) return deep && d < K.far ? STAY : drives(f, dt, deep ? ashore(prey.x, prey.z) : prey);
      // Somebody on wheels is around him sooner than he can turn: that is the way into his side.
      face(f, prey, dt, K.turn * (g.hides ? K.slow : angry ? 1.35 : 1));
      if (f.rest > 0 || before(f, prey) < 0.9) return STAY;
      f.long = room(f, f.dir, K.way);
      if (d > K.near && f.long > 1 && firm(f.x, f.z, 1.2)) { begin(f, "haul", 9); g.cry("engine12", f, 1.3); g.tell12?.("run"); return STAY; }
      if (d < W.wide - 0.4 && !g.hides && !g.world.between(f, prey, true)) { begin(f, "sweep", 9); g.cry("horn12", f, 0.8); return STAY; }
      f.face = undefined;
    },
    // How much of a blow he feels. While he hangs or lies: all of it, and more. by: where it comes from, k: with what, nothing for the car.
    takes(f, n, k, by) {
      if (!k && s.riding) return n;
      // While he hangs in the mud a blade gets between the plates: whoever comes there with an empty gun has a chance as well.
      if (hangs(f)) { const q = k && ITEMS[k]?.slot === "weapon" ? K.blade : K.open; if (random() < 0.3) g.float(f, "×" + q, "crit"); return n * q; }
      if (before(f, by) > 0.3) { if (!(f.rang > 0)) { f.rang = 0.5; g.float(f, "Тягач", "miss"); g.cry("ward", f, 0.7); } g.burst(f.x + sin(f.dir) * 1.4, 0.9, f.z + cos(f.dir) * 1.4, [0xffe9b0, 0xffc24a, 0xffffff], 4, 1.2, 0.045); return n * K.front; }
      return n * K.back;
    },
    tick(dt) {
      for (const f of g.foes) if (f.kind === "tug" && !g.hidden(f)) { if (f.rang > 0) f.rang -= dt; crowded(f, dt); }
      flying(dt);
    },
    marks(f, y, omens) {
      const L = (long, light, fill, x = f.x, z = f.z) => omens.put(LINE, RUSH, x + (sin(f.dir) * long) / 2, y, z + (cos(f.dir) * long) / 2, K.wide, { fill, light, long: long / 2, turn: f.dir, own: long });
      if (f.do === "haul") L(f.long + K.nose, 0.5 + 0.5 * min(1, f.n / (K.coil - K.lock)), f.u);
      else if (f.do === "run") L(f.long + K.nose, 0.9 - f.u * 0.6, 1, f.sx, f.sz);
      else if (f.do === "sweep") omens.put(RING, RUSH, f.x, y, f.z, W.wide, { fill: f.u, light: min(1, f.n / 0.1) });
      else if (f.do === "toss" && f.aimed) omens.put(RING, HUE12, f.aimed.x, y, f.aimed.z, H.wide, { fill: (f.n / (H.bend + H.air)), light: min(1, f.n / 0.1) });
    },
    // Once for every picture: the tractor before him, wheels in the air.
    show(omens, dt) {
      const f = g.foes.find((v) => v.kind === "tug");
      if (f && !body) { const b = new Batch(); b.at(0, 0); body = tractor(b).mesh(); body.traverse((m) => { if (m.isMesh) m.castShadow = true; }); }
      if (body) {
        if (f && body.parent !== g.scene) g.scene.add(body);
        body.visible = !!f && f.g.visible;
        if (body.visible) {
          const a = f.g.rotation.y, back = f.do === "haul" ? -0.35 * ease(f.u / 0.5) : f.do === "toss" ? 0.1 : 0, sink = f.do === "stuck" ? 0.3 * ease(f.n / 0.3) : f.do === "pull" ? 0.3 * (1 - ease(f.u)) : f.do === "run" ? 0.12 * min(1, f.deep / K.sink) : 0, tip = f.do === "fell" ? ease(f.n / 0.35) * (1 - ease((f.u - 0.86) / 0.14)) : 0, k = K.mid + back;
          body.position.set(f.x + sin(a) * k, g.foot(f) - sink + tip * 0.55, f.z + cos(a) * k);
          body.rotation.set((f.do === "stuck" ? 0.16 : 0) + (f.do === "stuck" ? sin(f.idle * 9) * 0.02 : 0), a, tip * 1.15 * (f.over || 1) + (f.do === "haul" || f.do === "run" ? sin(f.idle * 38) * 0.012 : 0), "YXZ");
          if ((smokeAt -= dt) < 0) { smokeAt = f.do === "haul" || f.do === "stuck" ? 0.1 : 0.3; g.smoke(f.x + sin(a) * (k - 0.4) + cos(a) * 0.62, g.foot(f) + 1.8, f.z + cos(a) * (k - 0.4) - sin(a) * 0.62, 0x3a3632, 1.1, 0.9, 1, 1.4); }
        }
      }
      for (const q of wheels) {
        if (!q.m) { tyre ??= (() => { const b = new Batch(); b.at(0, 0); b.ring("plain", 0x1c1e20, 0, 0, 0, 0.29, 0.14, PI / 2, 0, 0, 16, 6).cyl("*metal", 0xd8dcdc, 0, -0.09, 0, 0.2, 0.18, 12, 0.2, PI / 2); return b.mesh(); })(); q.m = tyre.clone(); g.scene.add(q.m); }
        const u = min(1, q.t / H.air);
        q.m.position.set(q.from.x + (q.x - q.from.x) * u, u < 1 ? q.from.y + (q.y - q.from.y) * u + 9 * u * (1 - u) : q.y + 0.16, q.from.z + (q.z - q.from.z) * u); q.m.rotation.set(u < 1 ? q.t * 9 : PI / 2, q.t < H.air ? q.t * 3 : 1, 0);
        if (u < 1) omens.put(RING, HUE12, q.x, q.y, q.z, H.wide, { fill: (H.bend + q.t) / (H.bend + H.air) });
      }
      drop();
    },
    open: K.open, push: 2.2,
    get wheels() { return wheels; },
    gone(f) { g.cry("smash12", f, 1); for (let i = 0; i < 6; i++) g.smoke(f.x + sin(f.dir) * (1 + i * 0.4), 0.6 + i * 0.2, f.z + cos(f.dir) * (1 + i * 0.4), i % 2 ? 0x5a5450 : 0xffb060, 2.4, 1.2, 1); },
    clear() { for (const q of wheels) q.m?.removeFromParent(); wheels.length = 0; body?.removeFromParent(); },
  };
  // Wheels that have lain there long enough go with their picture.
  function drop() { const have = new Set(wheels.map((q) => q.m)); for (const m of shown) if (!have.has(m)) { m.removeFromParent(); shown.delete(m); } for (const q of wheels) if (q.m) shown.add(q.m); }
}

// ---------- how he looks ----------
const COAT = 0x3a4650, STRAP = 0xe8b21c;
export function dressTug(base) {
  return human({
    ...base, torn: true, skin: 0x8f9a80, wide: 1.56, hair: 5, beard: 1, top: COAT, pants: 0x4a4034, boots: 0x1a1816, gloves: 0x5a3a22, eyes: 0xffe04a, bare: true, helmet: 0xe8b21c, more(k, part, w) {
      if (part === "torso") {
        // A harness of belts, a ring of steel on the breast, bands that shine.
        for (const i of [-1, 1]) k.add("plain", box, 0x2a1c12, [i * 0.13 * w, 0.28, 0.14], [0.08, 0.52, 0.06], [-0.16, 0, i * 0.24]).add("plain", box, 0x2a1c12, [i * 0.12 * w, 0.28, -0.16], [0.08, 0.52, 0.05], [0.12, 0, i * -0.2]).add("glow", box, STRAP, [i * 0.13 * w, 0.28, 0.175], [0.03, 0.46, 0.02], [-0.16, 0, i * 0.24]);
        k.add("shiny", torus, 0xc8d0d2, [0, 0.27, 0.22], [0.17, 0.17, 0.24]).add("plain", cyl, 0x2a1c12, [0, 0.03, 0], [0.42 * w, 0.1, 0.34]).add("shiny", box, 0xd8b050, [0, 0.03, 0.19], [0.13, 0.1, 0.03]).add("plain", box, 0xf4e8c0, [0, 0.42, -0.2], [0.34, 0.12, 0.02]);
      }
      if (part === "head") { for (const i of [-1, 1]) k.add("shiny", cyl, 0x2c3236, [i * 0.135, 0.12, -0.005], [0.14, 0.07, 0.14], [0, 0, PI / 2]); k.add("plain", box, 0x14181a, [0, 0.165, 0.12], [0.22, 0.05, 0.05]).add("glow", box, 0xffe04a, [0, 0.162, 0.148], [0.17, 0.022, 0.01]); }
      if (part === "sleeve") k.add("plain", ball, 0x8f9a80, [0, 0, 0], [0.24, 0.2, 0.25]).add("glow", cyl, STRAP, [0, -0.1, 0], [0.17, 0.035, 0.18]);
      if (part === "arm") k.add("plain", ball, 0x5a3a22, [0, -0.26, 0.01], [0.14, 0.15, 0.14]);
    },
  });
}
const limb = (o, x, y = 0, z = 0) => o.rotation.set(x, y, z);
// Comes after the usual pose, see brood.js.
export function holdTug(r, f) {
  const [a, b] = r.arms;
  if (f.do === "fell") {
    // On his side, his legs kick, and up again.
    const k = ease(f.n / 0.3) * (1 - ease((f.u - 0.84) / 0.16)); f.g.rotation.set(0, f.g.rotation.y, 1.3 * k * (f.over || 1), "YXZ"); f.g.position.y += 0.5 * k; for (const [i, l] of r.legs.entries()) limb(l.up, -0.6 * k + sin(f.idle * 9 + i * 3) * 0.4 * k); limb(a.up, -1.2 * k, 0, -0.9 * k); limb(b.up, -1.6 * k, 0, 0.9 * k);
    return;
  }
  if (f.do === "crash") { const k = ease(f.n / 0.15) * (1 - ease((f.u - 0.8) / 0.2)); r.torso.rotation.set(0.5 * k, sin(f.idle * 5) * 0.14 * k, sin(f.idle * 3.4) * 0.14 * k); r.head.rotation.set(0.4 * k, sin(f.idle * 6) * 0.3 * k, 0); r.hips.position.y -= 0.3 * k; for (const l of r.legs) { limb(l.up, -0.8 * k); limb(l.low, 1.1 * k); } }
  if (f.do === "toss") { const c = ease(f.u / 0.6), t = ease((f.u - 0.8) / 0.2); r.torso.rotation.set(-0.3 * c + 0.7 * t, 0, 0); for (const [i, q] of [a, b].entries()) { limb(q.up, -1.4 - 1.3 * c + 1.6 * t, 0, (i ? -1 : 1) * 0.15); limb(q.low, -0.5 * c * (1 - t)); } return; }
  if (f.do === "sweep" || f.do === "whirl") { const c = ease(f.u); f.g.rotation.y += f.do === "whirl" ? (f.spin || 0) * 2 * PI : -0.7 * c; }
  const coil = f.do === "haul" ? ease(f.u / 0.4) : 0, going = f.do === "run" ? 1 : 0, tug = f.do === "stuck" ? 0.5 + 0.5 * sin(f.idle * 7) : f.do === "pull" ? 1 : 0;
  // Both hands on the bar: he leans into it, and out of the mud he pulls with all he has.
  r.hips.position.y -= 0.1 * max(coil, going, tug); r.hips.position.z -= 0.14 * coil + 0.16 * tug;
  if (f.do !== "crash") { r.torso.rotation.x = 0.3 + 0.32 * going + 0.2 * coil - 0.75 * tug + coil * sin(f.idle * 44) * 0.015; r.head.rotation.x = -0.18 - 0.3 * going + 0.3 * tug; }
  for (const [i, q] of [a, b].entries()) { limb(q.up, -0.9 - 0.25 * going + 0.3 * coil - 0.35 * tug, 0, (i ? -1 : 1) * 0.1); limb(q.low, -0.45 - 0.4 * coil + 0.2 * going + 0.35 * tug); }
}
