// The Storekeeper: the one who still takes back the trolleys of the trading city. An orange vest, yellow muffs over his ears, and
// a row of nine before him. As long as he pushes them nothing from the front gets through to him. He runs in a straight line that
// can be seen and ploughs through everybody on it, he sends single ones rolling over the floor, and whoever comes too near is
// swept away. A pillar costs him three of them. When the last ones are gone his hands are empty, and he has to go for new ones:
// that is the moment to beat him.
// First the numbers, then what he does, then how he looks. kinds.js and brood.js take it from here.
import * as T from "three";
import { Batch } from "./batch.js";
import { X8, Z8 } from "./mall.js";
import { ball, box, cyl, human, torus } from "./models.js";
import { LINE, RING } from "./omens.js";
import { trolley } from "./trolley.js";

const { hypot, sin, cos, atan2, min, max, abs, random, PI } = Math, clamp = (v, a = 0, b = 1) => max(a, min(b, v)), ease = (t) => { const v = clamp(t); return v * v * (3 - 2 * v); }, turned = (a) => atan2(sin(a), cos(a));
export const HUE8 = 0xff8a1e;
// What he does himself is red like every blow, a trolley that rolls alone is yellow.
const RUSH = 0xff4a2a;
// row: so many he pushes, step: how much longer every one makes it, first: where the first one begins. lose: so many a pillar
// costs him. near, far: from here to there he runs. coil: so long he leans into it, lock: from then on the line stays, lead: how
// much of the way of the hero he counts in, pace: metres in a second, way: the longest he runs, wide: half of the line, hurt,
// crowd: what it takes from the hero and from everybody else. daze: so long he stands there afterwards, slip: the same when
// there was nothing. turn: how fast he comes round in a second. front: so much gets through the trolleys, back: from behind.
// bare: so long he fights with his fists, open: what every blow counts then, lie: so long he does nothing at all at first.
// load: until he has the new ones in his hands.
export const PORTER = {
  row: 9, step: 0.24, first: 0.62, lose: 3, near: 1.5, far: 14, coil: 0.95, lock: 0.35, lead: 0.6, pace: 12.5, way: 17, wide: 0.92, hurt: 70, crowd: 260, reel: 0.5, drag: 0.4, daze: 1.25, slip: 0.6,
  // meet: so long he only stands there when he sees the hero for the first time.
  meet: 2.1, turn: 1.9, front: 0.22, back: 0.8, bare: 4.2, open: 1.5, lie: 2, load: 0.9, rest: [0.55, 1.15],
  // One of them alone: from, to: how far off the hero is then, bend: he draws it back, air: how fast it rolls.
  hurl: { from: 3.6, to: 13, bend: 0.7, lock: 0.28, pace: 10.5, way: 15, wide: 0.62, hurt: 36, crowd: 110, push: 1.2 },
  // Whoever stays beside him.
  sweep: { near: 2, after: 0.9, bend: 0.8, wide: 3.1, hurt: 36, crowd: 120, push: 3 },
};
export const TOLD_PORTER = ["Кладовщик", "Заманите его в колонну и отскочите"];
// Where a new row waits for him: beside the entrance, and at the tills.
const STANDS = [[15.4, 28.4], [28.6, 23.4]].map(([x, z]) => ({ x: X8 + x, z: Z8 + z, l: 0 }));

// Nine of them in one drawing: how many are left is only a matter of how much of it is drawn.
function train() {
  const b = new Batch();
  b.at(0, 0);
  for (let i = 0; i < PORTER.row; i++) b.frame(0, 0, PORTER.first + 0.47 + i * PORTER.step, 0, 0, 0, () => trolley(b, { hex: i % 3 ? 0xc2cace : 0xaab4b8 }));
  const g = b.mesh(), parts = [];
  g.traverse((m) => { if (m.isMesh) { m.castShadow = true; m.frustumCulled = false; parts.push([m.geometry, (m.geometry.index?.count ?? m.geometry.attributes.position.count) / PORTER.row]); } });
  g.userData.show = (n) => { g.visible = n > 0; for (const [geo, each] of parts) geo.setDrawRange(0, Math.round(each * n)); };
  return g;
}
let single = null;
const one = () => { if (!single) { const b = new Batch(); b.at(0, 0); b.frame(0, -0.5, 0, 0, 0, 0, () => trolley(b, {})); single = b.mesh(); } const g = new T.Group(), m = single.clone(); m.traverse((q) => { if (q.isMesh) q.castShadow = true; }); g.add(m); return g; };

// g: what kinds.js lends: cry, reach, stagger, slip through walls and all that.
export function createStorekeeper(g) {
  const { s } = g, K = PORTER, H = K.hurl, S = K.sweep, carts = [], wrecks = [];
  let row = null;
  const far = (a, b) => ((a.l || 0) === (b.l || 0) ? hypot(a.x - b.x, a.z - b.z) : 99), STAY = { go: null, speed: 0 };
  const begin = (f, what) => Object.assign(f, { do: what, n: 0, u: 0, act: 0, aim: 0 }), end = (f, rest) => { f.do = ""; f.n = f.u = 0; f.rest = rest ?? K.rest[0] + random() * (K.rest[1] - K.rest[0]); };
  const face = (f, o, dt, pace) => { f.face = (f.face ?? f.dir) + clamp(turned(atan2(o.x - f.x, o.z - f.z) - (f.face ?? f.dir)), -pace * dt, pace * dt); f.dir = f.face; };
  const before = (f, o) => cos(atan2(o.x - f.x, o.z - f.z) - f.dir), nose = (f) => (f.row > 0 ? K.first + 0.95 + (f.row - 1) * K.step : 0.4);
  const solid = (x, z, r, l) => g.world.blocked(x, z, r, "foe", l);
  // How far the row gets on this line before something stops it. Counted from where he stands: a thin wall may be between him and
  // the first of his trolleys.
  function room(f, dir, most, from = nose(f)) { for (let d = 0.5; d < most + from; d += 0.2) if (solid(f.x + sin(dir) * d, f.z + cos(dir) * d, 0.24, f.l || 0)) return max(0, d - from); return most; }
  // Where somebody is, seen from a line: how far along it, how far beside it.
  const along = (x, z, dir, o) => { const dx = o.x - x, dz = o.z - z; return [dx * sin(dir) + dz * cos(dir), dx * cos(dir) - dz * sin(dir)]; };
  // Everybody else on the line flies aside.
  function plough(f, x, z, dir, from, to, wide, hit, by) {
    for (const o of [...g.foes]) {
      if (o === f || o.spec.boss || o.sleep || g.hidden(o) || !(o.hp > 0) || (o.l || 0) !== (f.l || 0)) continue;
      const [u, v] = along(x, z, dir, o);
      if (u < from || u > to || abs(v) > wide + 0.2) continue;
      const k = v < 0 ? -1 : 1, n = Math.round(hit * (1 - (o.spec.armor || 0)));
      o.hp -= n;
      Object.assign(o, { alert: true, calm: 0, flash: 0.16, stun: 1, act: 0, aim: 0, gaze: null, busy: false, push: { x: cos(dir) * k * 7 + sin(dir) * 4, z: -sin(dir) * k * 7 + cos(dir) * 4 } });
      g.burst(o.x, 1, o.z, [0x7a1512, 0x5a0e0c, 0x9a2018], 7, 1.6, 0.09);
      if (o.hp <= 0) { if (o.kind === "bloater") o.lit = true; g.kill(o); }
    }
    void by;
  }
  // The hero and whoever is with him: once in every run.
  function strike(f, done, x, z, dir, from, to, wide, n, push) {
    for (const o of [s, g.mate]) {
      if (!o || o.down || o.out || done.has(o) || (o.l || 0) !== (f.l || 0)) continue;
      const [u, v] = along(x, z, dir, o);
      if (u < from || u > to || abs(v) > wide) continue;
      done.add(o);
      if (o !== s) { g.hurtMate(o, n); continue; }
      if (!g.reach(n, "кладовщик") || g.gone) continue;
      const k = v < 0 ? -1 : 1;
      g.stagger(K.reel, K.drag, { x: cos(dir) * k * 0.8 + sin(dir) * 0.6, z: -sin(dir) * k * 0.8 + cos(dir) * 0.6, d: push });
    }
  }

  // Nobody stands in the middle of his trolleys: whoever is there is pushed out to the nearer side.
  function crowded(f, dt) {
    if (!(f.row > 0) || f.do === "run" || f.do === "whirl" || f.do === "load") return;
    const [u, v] = along(f.x, f.z, f.dir, s);
    if (far(f, s) > 5 || u < 0.4 || u > nose(f) + 0.2 || abs(v) > 0.55) return;
    const k = v < 0 ? -1 : 1, step = min(0.56 - abs(v), dt * 5);
    g.slide(s, cos(f.dir) * k * step, -sin(f.dir) * k * step, 0.25, "hero");
  }

  // ---------- the run ----------
  function run(f, dt) {
    const was = f.n;
    f.n += dt;
    f.u = min(1, (f.n * K.pace) / f.long);
    const dx = sin(f.dir), dz = cos(f.dir), step = (min(f.n * K.pace, f.long) - min(was * K.pace, f.long)), n = max(1, Math.ceil(step / 0.16));
    for (let i = 0; i < n; i++) {
      f.x += (dx * step) / n; f.z += (dz * step) / n;
      f.phase += (step / n) * 1.7;
      plough(f, f.x, f.z, f.dir, 0.1, nose(f) + 0.35, K.wide, K.crowd);
      strike(f, f.hit8, f.x, f.z, f.dir, -0.2, nose(f) + 0.3, K.wide, K.hurt, 1.8);
      if (g.gone) return STAY;
    }
    if ((f.roll8 = (f.roll8 || 0) - dt) < 0) { f.roll8 = 0.62; g.cry("roll8", f, 1.2); }
    if (f.n * K.pace >= f.long) (f.hits8 ? crash : stop)(f);
    return STAY;
  }
  function stop(f) { begin(f, "daze"); f.long = K.slip; g.cry("slam", f, 0.7); }
  // A pillar, a wall, the edge of the fountain: whatever was in front flies apart.
  function crash(f) {
    const lost = min(f.row, K.lose), x = f.x + sin(f.dir) * nose(f), z = f.z + cos(f.dir) * nose(f);
    for (let i = 0; i < lost; i++) scatter(x - sin(f.dir) * i * 0.4, z - cos(f.dir) * i * 0.4, f.dir + PI + (random() - 0.5) * 2.2, f.l || 0);
    f.row -= lost;
    g.cry("smash8", f, 1.3); g.shake(0.42);
    g.burst(x, 0.9, z, [0xd8e0e4, 0xaab4b8, 0xffe0a0], 24, 2.6, 0.1);
    for (const k of [-0.5, 0, 0.5]) g.smoke(x + cos(f.dir) * k, g.foot(f) + 0.5 + k * 0.4, z - sin(f.dir) * k, 0xc8ccc8, 1.8, 0.9, 1);
    g.noise(12, f);
    begin(f, "daze");
    f.face = f.dir;
    f.long = f.row > 0 ? K.daze : K.lie;
    if (f.row > 0) return g.float(f, "Тележек осталось: " + f.row, "warn");
    f.bare = K.lie + K.bare;
    g.float(f, "Руки пусты", "good");
  }
  // One of them jumps out of the row, turns over and lies there for a while.
  function scatter(x, z, a, l, gentle = 1) {
    const m = wrecks.length > 7 ? wrecks.shift().m : one();
    m.position.set(x, g.foot({ x, z, l }) + 0.7, z); m.rotation.set(0, a, 0);
    m.visible = true;
    (g.world.root || g.scene).add(m);
    wrecks.push({ m, l, y: g.foot({ x, z, l }), vx: sin(a) * (1.6 + random() * 2.4) * gentle, vz: cos(a) * (1.6 + random() * 2.4) * gentle, vy: 3 + random() * 2.2, sx: (random() - 0.5) * 9, sz: (random() - 0.5) * 9, t: 0 });
  }

  // ---------- one alone ----------
  function hurl(f, dt, prey, d) {
    f.u = min(1, (f.n += dt) / H.bend);
    if (f.n < H.bend - H.lock) { const [vx, vz] = g.pace(), t = H.bend - f.n + d / H.pace, k = prey === s ? K.lead * t : 0; face(f, { x: prey.x + vx * k, z: prey.z + vz * k }, dt, 6); f.long = room(f, f.dir, H.way, 0.7) + 0.7; }
    if (f.n < H.bend) return STAY;
    const m = one(); (g.world.root || g.scene).add(m);
    carts.push({ m, x: f.x + sin(f.dir) * 0.8, z: f.z + cos(f.dir) * 0.8, dir: f.dir, l: f.l || 0, y: g.foot(f), n: 0, long: f.long - 0.6, by: f, done: new Set(), roll8: 0 });
    f.row--;
    g.cry("hurl8", f, 1.1);
    end(f);
    return STAY;
  }
  function carting(dt) {
    for (const c of [...carts]) {
      const step = min(H.pace * dt, c.long - c.n), n = max(1, Math.ceil(step / 0.18));
      for (let i = 0; i < n; i++) { c.x += (sin(c.dir) * step) / n; c.z += (cos(c.dir) * step) / n; plough(c.by, c.x, c.z, c.dir, -0.3, 0.55, H.wide, H.crowd); strike(c.by, c.done, c.x, c.z, c.dir, -0.35, 0.6, H.wide, H.hurt, H.push); if (g.gone) return; }
      c.n += step;
      if ((c.roll8 -= dt) < 0) { c.roll8 = 0.6; g.cry("roll8", c, 0.8); }
      if (c.n < c.long - 0.01) continue;
      carts.splice(carts.indexOf(c), 1); c.m.removeFromParent();
      scatter(c.x, c.z, c.dir + PI + (random() - 0.5), c.l, 0.7);
      g.cry("smash8", c, 0.7); g.burst(c.x, 0.6, c.z, [0xd8e0e4, 0xaab4b8], 9, 1.6, 0.08);
    }
  }
  // ---------- all the way round ----------
  function sweep(f, dt) {
    f.u = min(1, (f.n += dt) / S.bend);
    if (f.n < S.bend) return STAY;
    if (f.do === "sweep") {
      f.do = "whirl"; g.cry("haul8", f, 0.9); g.cry("roll8", f, 1.2); g.shake(0.2);
      for (const o of [...g.foes]) if (o !== f && !o.spec.boss && !o.sleep && !g.hidden(o) && far(o, f) < S.wide) { const a = atan2(o.x - f.x, o.z - f.z); plough(f, f.x, f.z, a, 0, S.wide, 0.3, S.crowd); }
      for (const o of [s, g.mate]) if (o && !o.down && !o.out && far(o, f) < S.wide && !g.world.between(f, o, true)) { if (o !== s) { g.hurtMate(o, S.hurt); continue; } if (g.reach(S.hurt, "кладовщик") && !g.gone) { const a = atan2(s.x - f.x, s.z - f.z); g.stagger(0.35, K.drag, { x: sin(a), z: cos(a), d: S.push }); } if (g.gone) return STAY; }
    }
    f.spin = min(1, (f.n - S.bend) / 0.42);
    if (f.spin >= 1) { f.spin = 0; end(f, 0.5); f.close = 0; }
    return STAY;
  }

  // ---------- new ones ----------
  function fetch(f, dt) {
    const at = (f.depot8 ||= STANDS.map((q) => [hypot(q.x - f.x, q.z - f.z), q]).sort((a, b) => a[0] - b[0])[0][1]), d = hypot(at.x - f.x, at.z - f.z);
    f.n += dt;
    if (d < 0.9 || f.n > 7) { begin(f, "load"); f.depot8 = null; f.bare = 0; g.cry("roll8", f, 1.3); return STAY; }
    if ((f.think -= dt) < 0) { f.think = 0.4; f.trail = g.straight(f, at, 0.3) ? null : g.world.path(f, at, 8000, "foe"); }
    while (f.trail?.length && hypot(f.trail[0].x - f.x, f.trail[0].z - f.z) < 0.4) f.trail.shift();
    const n = f.trail?.[0] || at, l = max(0.01, hypot(n.x - f.x, n.z - f.z));
    f.face = undefined;
    return { go: [(n.x - f.x) / l, (n.z - f.z) / l], speed: f.spec.speed * 1.35 };
  }

  return {
    // What he does now, or nothing: then he comes and strikes like every big one.
    act(f, dt, d, prey) {
      f.row ??= K.row;
      f.rest = (f.rest ?? 1) - dt;
      if (f.do === "daze") { f.u = min(1, (f.n += dt) / f.long); if (f.bare > 0) f.bare -= dt; if (f.n >= f.long) end(f, f.row > 0 ? 0.35 : 0); return STAY; }
      if (f.do === "run") return run(f, dt);
      if (f.do === "hurl") return hurl(f, dt, prey, d);
      if (f.do === "sweep" || f.do === "whirl") return sweep(f, dt);
      if (f.do === "fetch") return fetch(f, dt);
      if (f.do === "load") { f.u = min(1, (f.n += dt) / K.load); if (f.n >= K.load) { f.row = K.row; end(f, 0.6); } return STAY; }
      if (f.do === "haul") {
        f.u = min(1, (f.n += dt * (f.hp < f.spec.hp * 0.45 ? 1.18 : 1)) / K.coil);
        if (f.n < K.coil - K.lock) { const [vx, vz] = g.pace(), t = K.coil - f.n + d / K.pace, k = prey === s ? K.lead * t : 0; face(f, { x: prey.x + vx * k, z: prey.z + vz * k }, dt, 5); f.long = room(f, f.dir, K.way); }
        if (f.n < K.coil) return STAY;
        begin(f, "run");
        Object.assign(f, { hit8: new Set(), sx: f.x, sz: f.z, roll8: 0 });
        f.long = room(f, f.dir, K.way); f.hits8 = f.long < K.way - 0.3;
        g.cry("haul8", f, 1.2);
        return STAY;
      }
      if (!f.alert || f.stun > 0) { f.face = undefined; return; }
      g.fight(1.5);
      // On other floors he has no business.
      if ((prey.l || 0) !== (f.l || 0)) { f.face = undefined; return STAY; }
      // The first time he only stands there and the picture leans over to him: one has to have seen him before he runs.
      if ((f.met8 || 0) < K.meet && f.hp >= f.spec.hp && d < 11 && !g.world.between(f, prey, true)) {
        if (!f.met8) { g.cry("rouse7", f, 1.2); g.meet?.(f); }
        f.met8 = (f.met8 || 0) + dt; f.wait = max(f.wait, 0.6);
        face(f, prey, dt, 3);
        return STAY;
      }
      if (f.row <= 0) {
        if (!(f.bare > 0)) { begin(f, "fetch"); f.trail = null; f.think = 0; g.float(f, "За новыми!", "warn"); return STAY; }
        f.bare -= dt;
        f.face = undefined;
        return;
      }
      // With both hands on the bar he strikes nobody.
      f.wait = max(f.wait, 0.6);
      const open = g.open(f, prey, dt), angry = f.hp < f.spec.hp * 0.45;
      f.close = d < S.near ? (f.close || 0) + dt : max(0, (f.close || 0) - dt);
      if (f.close > S.after && f.rest < 0.6) { begin(f, "sweep"); g.cry("rouse7", f, 0.8); return STAY; }
      if (!open || d > K.far) { if (f.rest > 0) return STAY; f.face = undefined; return; }
      face(f, prey, dt, K.turn * (angry ? 1.35 : 1));
      if (f.rest > 0 || before(f, prey) < 0.86) return STAY;
      if (d > H.from && d < H.to && f.row > K.lose && (f.turn8 = (f.turn8 || 0) + 1) % 2 === 0) { begin(f, "hurl"); f.long = 6; g.cry("hurl8", f, 0.5); return STAY; }
      f.long = room(f, f.dir, K.way);
      if (d > K.near && f.long > 1) { begin(f, "haul"); g.cry("rouse7", f, 1.1); return STAY; }
      // No room for a run: he comes nearer, or he turns them all the way round.
      if (d < S.wide - 0.4 && !g.world.between(f, prey, true)) { begin(f, "sweep"); g.cry("rouse7", f, 0.8); return STAY; }
      f.face = undefined;
    },
    // How much of a blow he feels. Nothing in his hands: all of it, and more. by: where it comes from.
    takes(f, n, by) {
      if (f.row === undefined) f.row = K.row;
      if (f.row <= 0) { if (random() < 0.3) g.float(f, "×" + K.open, "crit"); return n * K.open; }
      if (before(f, by) > 0.25 && f.do !== "daze") { if (!(f.rang > 0)) { f.rang = 0.5; g.float(f, "Тележки", "miss"); g.cry("ward", f, 0.7); } g.burst(f.x + sin(f.dir) * 1.2, 0.9, f.z + cos(f.dir) * 1.2, [0xffe9b0, 0xffc24a, 0xffffff], 4, 1.2, 0.045); return n * K.front; }
      return n * K.back;
    },
    tick(dt) {
      for (const f of g.foes) if (f.kind === "storekeeper" && !g.hidden(f)) { if (f.rang > 0) f.rang -= dt; crowded(f, dt); }
      carting(dt);
    },
    marks(f, y, omens) {
      const from = f.do === "hurl" ? 0.7 : nose(f);
      if (f.do === "haul") omens.put(LINE, RUSH, f.x + (sin(f.dir) * (f.long + from)) / 2, y, f.z + (cos(f.dir) * (f.long + from)) / 2, K.wide, { fill: f.u, light: 0.5 + 0.5 * min(1, f.n / (K.coil - K.lock)), long: (f.long + from) / 2, turn: f.dir, own: f.long + from });
      else if (f.do === "run") omens.put(LINE, RUSH, f.sx + (sin(f.dir) * (f.long + from)) / 2, y, f.sz + (cos(f.dir) * (f.long + from)) / 2, K.wide, { fill: 1, light: 0.9 - f.u * 0.6, long: (f.long + from) / 2, turn: f.dir, own: f.long + from });
      else if (f.do === "hurl") omens.put(LINE, 0xffd060, f.x + (sin(f.dir) * f.long) / 2, y, f.z + (cos(f.dir) * f.long) / 2, H.wide, { fill: f.u, light: 0.5 + 0.5 * min(1, f.n / (H.bend - H.lock)), long: f.long / 2, turn: f.dir, own: f.long });
      else if (f.do === "sweep") omens.put(RING, RUSH, f.x, y, f.z, S.wide, { fill: f.u, light: min(1, f.n / 0.1) });
    },
    // Once for every picture: the row before him, those that roll, and what lies about.
    show(omens, dt) {
      const f = g.foes.find((v) => v.kind === "storekeeper");
      if (f && !row) { row = train(); g.scene.add(row); }
      if (row) {
        if (row.parent !== g.scene) g.scene.add(row);
        row.userData.show(f && f.g.visible ? f.row ?? K.row : 0);
        if (f) { const back = f.do === "haul" ? -0.3 * ease(f.u / 0.5) : f.do === "load" ? 1.6 * (1 - ease(f.u)) : 0, a = f.g.rotation.y; row.position.set(f.x + sin(a) * back, g.foot(f), f.z + cos(a) * back); row.rotation.y = a; row.rotation.z = f.do === "run" ? sin(f.phase * 9) * 0.012 : 0; }
      }
      for (const c of carts) { c.m.position.set(c.x, c.y + 0.5, c.z); c.m.rotation.set(0, c.dir + sin(c.n * 5) * 0.05, sin(c.n * 7) * 0.05); omens.put(LINE, 0xffd060, c.x + sin(c.dir) * min(1.4, c.long - c.n) * 0.5, c.y, c.z + cos(c.dir) * min(1.4, c.long - c.n) * 0.5, H.wide, { fill: 1, light: 0.7, long: max(0.2, min(1.4, c.long - c.n)), turn: c.dir, own: 2.8 }); }
      for (let i = wrecks.length; i--; ) {
        const w = wrecks[i]; w.t += dt;
        if (w.t > 9) { w.m.position.y -= dt * 0.35; if (w.t > 11) { w.m.removeFromParent(); wrecks.splice(i, 1); } continue; }
        if (w.lies) continue;
        w.vy -= 13 * dt; w.m.position.x += w.vx * dt; w.m.position.z += w.vz * dt; w.m.position.y += w.vy * dt; w.m.rotation.x += w.sx * dt; w.m.rotation.z += w.sz * dt;
        if (solid(w.m.position.x, w.m.position.z, 0.2, w.l)) { w.m.position.x -= w.vx * dt; w.m.position.z -= w.vz * dt; w.vx *= -0.4; w.vz *= -0.4; }
        if (w.m.position.y < w.y + 0.32) { w.m.position.y = w.y + 0.32; if (abs(w.vy) < 2.2) { w.lies = true; w.m.rotation.x = 0; w.m.rotation.z = (w.sz > 0 ? 1 : -1) * PI * 0.5; w.m.position.y = w.y + 0.28; } else { w.vy *= -0.36; w.vx *= 0.6; w.vz *= 0.6; w.sx *= 0.5; w.sz *= 0.6; } }
      }
    },
    open: K.open, push: 2.2,
    get carts() { return carts; }, get wrecks() { return wrecks; },
    // The last blow: whatever he still had in his hands flies apart, and nothing rolls any more.
    gone(f) {
      for (const c of carts.splice(0)) { c.m.removeFromParent(); scatter(c.x, c.z, c.dir, c.l, 0.5); }
      for (let i = 0; i < min(5, f.row || 0); i++) scatter(f.x + sin(f.dir) * (1 + i * 0.4), f.z + cos(f.dir) * (1 + i * 0.4), f.dir + (random() - 0.5) * 3, f.l || 0);
      if (f.row > 0) g.cry("smash8", f, 1);
    },
    clear() { for (const c of [...carts, ...wrecks]) c.m.removeFromParent(); carts.length = wrecks.length = 0; row?.removeFromParent(); },
  };
}

// ---------- how he looks ----------
const VEST = 0xf07018, BAND = 0xe8f04a, SHIRT = 0x4a5560;
export function dress8(base) {
  return human({
    ...base, torn: false, skin: 0x9aa088, wide: 1.46, hair: 5, beard: 2, hairColor: 0x3a3630, top: SHIRT, armor: VEST, pouch: 0xc85810, pants: 0x3a4048, boots: 0x201c18, gloves: 0xd8a030, eyes: 0xffb030, more(k, part, w) {
      if (part === "torso") {
        // The vest: open in front, two bands that shine all the way round, a badge, a reader on his belt.
        k.add("plain", box, SHIRT, [0, 0.3, 0.17], [0.09, 0.44, 0.03]);
        for (const y of [0.1, 0.25]) k.add("glow", cyl, BAND, [0, y, 0.002], [0.445 * w, 0.045, 0.385]);
        for (const i of [-1, 1]) k.add("glow", box, BAND, [i * 0.12 * w, 0.42, 0.13], [0.045, 0.22, 0.03], [-0.35, 0, 0]).add("glow", box, BAND, [i * 0.12 * w, 0.42, -0.12], [0.045, 0.22, 0.03], [0.35, 0, 0]);
        k.add("plain", box, 0xf4f0e4, [0.14, 0.34, 0.19], [0.1, 0.07, 0.012]).add("plain", box, 0x2a6ac0, [0.14, 0.36, 0.197], [0.08, 0.02, 0.006]).add("plain", cyl, 0x2a2e32, [-0.22, 0.0, 0.14], [0.08, 0.16, 0.06], [0.2, 0, 0.3]);
      }
      if (part === "head") {
        // Muffs over his ears: he has not heard anybody for years.
        for (const i of [-1, 1]) k.add("shiny", cyl, 0xf0c020, [i * 0.125, 0.14, -0.005], [0.13, 0.07, 0.13], [0, 0, PI / 2]).add("plain", cyl, 0x1c1e20, [i * 0.1, 0.14, -0.005], [0.14, 0.03, 0.14], [0, 0, PI / 2]);
        k.add("shiny", torus, 0xf0c020, [0, 0.15, -0.005], [0.222, 0.262, 0.2]);
      }
      if (part === "sleeve") k.add("plain", ball, VEST, [0, 0.02, 0], [0.19, 0.15, 0.2]);
      if (part === "arm") k.add("plain", ball, 0xd8a030, [0, -0.27, 0.01], [0.12, 0.13, 0.12]);
    },
  });
}
const limb = (o, x, y = 0, z = 0) => o.rotation.set(x, y, z);
// Comes after the usual pose, see brood.js.
export function hold8(r, f) {
  const has = (f.row ?? 1) > 0, [a, b] = r.arms;
  if (f.do === "daze") {
    // He shakes it off, or he sits down first when nothing is left.
    const deep = f.row > 0 ? 0.35 : 1, k = ease(f.n / 0.2) * (1 - ease((f.u - 0.85) / 0.15)) * deep;
    r.hips.position.y -= 0.42 * k; r.torso.rotation.set(0.4 * k, sin(f.idle * 5) * 0.1 * k, sin(f.idle * 3.4) * 0.12 * k); r.head.rotation.set(0.4 * k, sin(f.idle * 6) * 0.3 * k, 0);
    for (const l of r.legs) { limb(l.up, -1.15 * k); limb(l.low, 1.5 * k); } limb(a.up, 0.1 - 0.4 * k, 0, -0.35); limb(a.low, -0.5); limb(b.up, 0.1 - 0.4 * k, 0, 0.35); limb(b.low, -0.5);
    return;
  }
  if (f.do === "sweep" || f.do === "whirl") { const c = ease(f.u); f.g.rotation.y += f.do === "whirl" ? f.spin * 2 * PI : -0.7 * c; r.torso.rotation.y = -0.5 * c; }
  if (f.do === "hurl") { const c = ease(f.u / 0.6), t = ease((f.u - 0.78) / 0.22); r.torso.rotation.set(-0.25 * c + 0.7 * t, 0, 0); for (const [i, q] of [a, b].entries()) { limb(q.up, -1.2 - 1.2 * c + 1.5 * t, 0, (i ? -1 : 1) * 0.1); limb(q.low, -0.3 - 0.5 * c * (1 - t)); } return; }
  if (!has) return;
  const coil = f.do === "haul" ? ease(f.u / 0.4) : 0, run = f.do === "run" ? 1 : 0;
  // Both hands on the bar.
  r.hips.position.z -= 0.12 * coil; r.hips.position.y -= 0.08 * max(coil, run); r.torso.rotation.x = 0.2 + 0.34 * run + 0.16 * coil + coil * sin(f.idle * 44) * 0.015; r.head.rotation.x = -0.12 - 0.3 * run;
  for (const [i, q] of [a, b].entries()) { limb(q.up, -0.86 - 0.3 * run + 0.35 * coil, 0, (i ? -1 : 1) * 0.12); limb(q.low, -0.55 - 0.45 * coil + 0.25 * run); }
}
