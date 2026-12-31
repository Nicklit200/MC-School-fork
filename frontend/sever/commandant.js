// The Commandant: the one who still gives orders on the third floor. A gas mask with green glass, a coat down to his boots.
// He puts two answers together: he hunts by ear like the listener, and what he does has to be left like the leap of the leaper.
// He runs in a straight line that can be seen: whoever rolls aside lets him run into the wall, and there he lies. He throws a
// ring of gas: leave it. Once, half beaten, he whistles for his soldiers.
// First the numbers, then what he does, then how he looks. kinds.js and brood.js take it from here.
import { ball, box, cyl, human, torus } from "./models.js";
import { LINE, PUDDLE, RING } from "./omens.js";

const { hypot, sin, cos, atan2, min, max, abs, random } = Math, clamp = (v, a = 0, b = 1) => max(a, min(b, v)), ease = (t) => { const v = clamp(t); return v * v * (3 - 2 * v); }, turned = (a) => atan2(sin(a), cos(a));
export const HUE = 0xb7e04a;
// run, walk: how far he hears whom, wall: how much of that is left behind one, keen: so long he still knows where he is.
// near, far: from here to there he charges. coil: so long he takes aim, lock: from then on the line stays, pace: metres in a
// second, way: the longest he runs, wide: half of the line, hurt: what it takes, lie: so long he lies at the wall, slip: the
// same when there was none. gas: from, to: how far he throws, bend: he draws his arm back, air: it flies, wide, lasts: the
// cloud, burn, beat: what it takes every so many seconds. rest: between two of these, call: how long he whistles. push:
// so far his fist throws the hero: far enough to run at him. open: whoever strikes while he lies there does so many times as much.
export const CHIEF = {
  run: 15, walk: 7, wall: 0.7, keen: 0.5, search: 0.8,
  near: 1.3, far: 8.5, coil: 0.95, lock: 0.42, lead: 0.55, pace: 11.5, way: 13, wide: 0.95, hurt: 64, reel: 0.5, drag: 0.4, lie: 2.5, slip: 1.1,
  gas: { from: 3.5, to: 10, bend: 0.75, air: 0.75, wide: 2.3, lasts: 6.5, burn: 16, beat: 0.7, hit: 20 },
  // meet: so long he only stands there when he hears the hero for the first time: one has to have seen him.
  meet: 2.2, rest: [1.3, 2.2], call: 1.3, push: 2.8, open: 3,
};
export const TOLD_CHIEF = ["Комендант", "Бежит по прямой: уйдите вбок"];

// The line of his charge is red like every blow, green is only his gas.
const RUSH = 0xff4a2a;
// g: what kinds.js lends: cry, reach, stagger, slip through walls and all that.
export function createCommandant(g) {
  const { s } = g, K = CHIEF, G = K.gas, clouds = [], shells = [];
  let burnt = 0;
  const far = (a, b) => ((a.l || 0) === (b.l || 0) ? hypot(a.x - b.x, a.z - b.z) : 99);
  const begin = (f, what) => Object.assign(f, { do: what, n: 0, u: 0, act: 0, aim: 0 }), end = (f, rest) => { f.do = ""; f.n = f.u = 0; f.rest = rest ?? K.rest[0] + random() * (K.rest[1] - K.rest[0]); };
  const face = (f, o, dt, pace) => { f.face = (f.face ?? f.dir) + clamp(turned(atan2(o.x - f.x, o.z - f.z) - (f.face ?? f.dir)), -pace * dt, pace * dt); f.dir = f.face; };
  const STAY = { go: null, speed: 0 };
  // How far he gets on this line before something stops him.
  function room(f, dir) { for (let d = 0.4; d < K.way; d += 0.3) if (g.world.blocked(f.x + sin(dir) * d, f.z + cos(dir) * d, 0.3, "foe", f.l || 0)) return d; return K.way; }

  // ---------- the charge ----------
  function charge(f, dt) {
    const was = f.n;
    f.n += dt;
    f.u = min(1, f.n * K.pace / f.long);
    const dx = sin(f.dir), dz = cos(f.dir), step = (f.n - was) * K.pace, n = Math.ceil(step / 0.14);
    for (let i = 0; i < n; i++) {
      const x = f.x, z = f.z;
      g.slide(f, (dx * step) / n, (dz * step) / n, 0.3, "foe");
      f.phase += (step / n) * 1.8;
      if (!f.done) for (const o of [s, g.mate]) if (o && !o.down && !o.out && far(f, o) < K.wide) {
        f.done = true;
        if (o !== s) { g.hurtMate(o, K.hurt); continue; }
        if (!g.reach(K.hurt, "комендант")) continue;
        if (g.gone) return STAY;
        g.stagger(K.reel, K.drag, { x: dx, z: dz, d: 1.8 });
        end(f, 1.4);
        return STAY;
      }
      // The wall: that is what he has to be led to.
      if (hypot(f.x - x, f.z - z) < (step / n) * 0.45) { crash(f, K.lie); return STAY; }
    }
    if (f.n * K.pace >= K.way) crash(f, K.slip);
    return STAY;
  }
  function crash(f, long) {
    begin(f, "lie");
    f.long = long;
    f.face = f.dir;
    if (long < 2) return g.cry("slam", f);
    g.cry("crash7", f, 1.2);
    g.shake(0.42);
    const x = f.x + sin(f.dir) * 0.5, z = f.z + cos(f.dir) * 0.5;
    g.burst(x, 1.3, z, [0xb8bcb8, 0x8a9296, 0xffe0a0], 22, 2.2, 0.12);
    for (const k of [-0.5, 0, 0.5]) g.smoke(x + cos(f.dir) * k, g.foot(f) + 0.7 + k * 0.4, z - sin(f.dir) * k, 0xc8ccc4, 1.9, 0.9);
    g.float(f, "Оглушён", "good");
  }

  // ---------- the gas ----------
  function toss(f, dt, prey, d) {
    f.u = min(1, (f.n += dt) / G.bend);
    if (f.n < G.bend * 0.55) { const q = min(1, G.to / max(0.1, d)); f.aimed = { x: f.x + (prey.x - f.x) * q, z: f.z + (prey.z - f.z) * q, l: f.l || 0 }; }
    face(f, f.aimed, dt, 7);
    if (f.n < G.bend) return STAY;
    const { x, z, l } = f.aimed;
    shells.push({ from: { x: f.x + sin(f.dir) * 0.5, y: g.foot(f) + 2.3, z: f.z + cos(f.dir) * 0.5 }, x, z, l, y: g.foot(f.aimed), t: 0 });
    g.cry("pin7", f);
    end(f);
    return STAY;
  }
  function land(b) {
    clouds.push({ x: b.x, z: b.z, l: b.l, y: b.y, t: 0, puff: 0, n: random() * 9 });
    g.cry("gas7", b, 1.2);
    g.burst(b.x, 0.2, b.z, [HUE, 0x6a8a2a], 8, 1.2, 0.07);
    if (far(b, s) < G.wide * 0.8 && !g.world.between(b, s, true)) g.reach(G.hit, "газ");
  }

  return {
    // What he does now, or nothing: then he comes and strikes like every big one.
    act(f, dt, d, prey) {
      // The third floor is his, he does not come up the stairs. Whoever has run away finds him down there again.
      if ((prey.l || 0) !== (f.l || 0)) { if (f.do && f.do !== "lie") end(f); f.face = undefined; return STAY; }
      f.rest = (f.rest ?? 1.2) - dt;
      if (f.do === "lie") { f.u = min(1, (f.n += dt) / f.long); if (f.n >= f.long) { end(f, 0.9); g.cry("rouse7", f, 0.7); } return STAY; }
      if (f.do === "charge") return charge(f, dt);
      if (f.do === "brace") {
        f.u = min(1, (f.n += dt) / K.coil);
        // Until he has chosen his line his eyes follow the one he hears.
        if (f.n < K.coil - K.lock) { const [vx, vz] = g.pace(), t = K.coil - f.n + d / K.pace, k = prey === s ? K.lead * t : 0; face(f, { x: prey.x + vx * k, z: prey.z + vz * k }, dt, 8); f.long = room(f, f.dir); }
        if (f.n < K.coil) return STAY;
        begin(f, "charge");
        f.done = false; f.sx = f.x; f.sz = f.z; f.long = room(f, f.dir);
        g.cry("charge7", f, 1.2);
        return STAY;
      }
      if (f.do === "gas") return toss(f, dt, prey, d);
      if (f.do === "call") { f.u = min(1, (f.n += dt) / K.call); if (f.n >= K.call * 0.4 && !f.blown) { f.blown = true; g.cry("whistle7", f, 1.2); g.muster(); } if (f.n >= K.call) end(f, 1); return STAY; }
      if (!f.alert || f.stun > 0) { f.ear = f.trail = null; f.face = undefined; return; }
      g.fight(1.5);
      if ((f.met = (f.met || 0) + dt) < K.meet && f.hp >= f.spec.hp) { if (f.met <= dt) { g.cry("mask", f, 1.2); g.meet?.(f); } face(f, prey, dt, 3); return STAY; }
      if (!f.called && f.hp < f.spec.hp / 2) { f.called = true; begin(f, "call"); g.float(f, "Ко мне!", "warn"); return STAY; }
      if (random() < dt * 0.35) g.cry("mask", f, 0.8);
      // He has lost him: he goes to where the last sound came from, stands there and holds his breath.
      if (!(f.since < K.keen) && prey === s) {
        const e = (f.ear ||= { x: s.x, z: s.z, l: s.l || 0 }), q = far(f, e);
        if (q < 0.9 || q > 90 || f.vain > 1.5) return STAY;
        if ((f.think -= dt) < 0) { f.think = 0.4; f.trail = g.straight(f, e, 0.3) ? null : g.world.path(f, e, 6000, "foe"); }
        while (f.trail?.length && hypot(f.trail[0].x - f.x, f.trail[0].z - f.z) < 0.4) f.trail.shift();
        f.vain = f.still > 0.1 ? (f.vain || 0) + dt : 0;
        const n = f.trail?.[0] || e, l = max(0.01, hypot(n.x - f.x, n.z - f.z));
        return { go: [(n.x - f.x) / l, (n.z - f.z) / l], speed: f.spec.speed * K.search };
      }
      f.vain = 0;
      const open = g.open(f, prey, dt), angry = f.hp < f.spec.hp / 2;
      if (f.act > 0 || f.rest > 0) { f.face = undefined; return; }
      // By turns: the ring of gas makes him run, the charge asks where he runs to.
      if (open && d > K.near && d < K.far && (f.turn7 !== 1 || d < G.from || clouds.length > 1)) { f.turn7 = angry && f.turn7 !== 2 ? 2 : 1; begin(f, "brace"); f.long = K.way; g.cry("rouse7", f, 1.1); return STAY; }
      if (d > G.from && d < G.to + 1 && !g.world.between(f, prey, true)) { f.turn7 = 0; begin(f, "gas"); f.aimed = { x: prey.x, z: prey.z, l: f.l || 0 }; return STAY; }
      f.face = undefined;
    },
    // He has no eyes for the hero, the glass of the mask is blind. What he hears is enough.
    // As long as nobody has set foot in his hall, what goes on outside is the business of the others.
    waits: (f) => !(f.woken ||= !f.den || g.world.place?.roomAt(s.x, s.z, s.l || 0) === f.den),
    hears(f, d, dt, v, sneaking) {
      if (this.waits(f)) { f.since = 9; return false; }
      const r = sneaking ? 0 : v > 3.2 ? K.run : v > 0.7 ? K.walk : 0, on = d < 1.1 || (d < r && (d < r * K.wall || !g.world.between(f, s)));
      f.since = on ? 0 : (f.since ?? 9) + dt;
      if (on) f.ear = { x: s.x, z: s.z, l: s.l || 0 };
      return on;
    },
    tick(dt) {
      burnt -= dt;
      for (const b of [...shells]) if ((b.t += dt) >= G.air) { shells.splice(shells.indexOf(b), 1); land(b); if (g.gone) return; }
      for (let i = clouds.length; i--; ) {
        const c = clouds[i];
        if ((c.t += dt) > G.lasts) { clouds.splice(i, 1); continue; }
        if ((c.puff -= dt) < 0 && c.t < G.lasts - 1 && c.l === (s.l || 0)) { c.puff = 0.13; const a = random() * 6.3, r = Math.sqrt(random()) * G.wide * 0.8 * min(1, c.t * 2 + 0.3); g.smoke(c.x + cos(a) * r, c.y + 0.35 + random() * 0.7, c.z + sin(a) * r, random() < 0.5 ? 0x86b030 : 0xb4d860, 3, 1.7, 0.8); }
      }
      if (burnt > 0 || g.safe || !clouds.some((c) => c.l === (s.l || 0) && c.t > 0.3 && c.t < G.lasts - 0.6 && hypot(c.x - s.x, c.z - s.z) < G.wide * 0.94 && !g.world.between(c, s, true))) return;
      burnt = G.beat;
      g.cry("cough7", s, 0.8);
      g.damage(G.burn, "газ Коменданта", 0);
    },
    marks(f, y, omens) {
      if (f.do === "brace") omens.put(LINE, RUSH, f.x + (sin(f.dir) * f.long) / 2, y, f.z + (cos(f.dir) * f.long) / 2, K.wide * 0.95, { fill: f.u, light: 0.5 + 0.5 * min(1, f.n / (K.coil - K.lock)), long: f.long / 2, turn: f.dir, own: f.long });
      else if (f.do === "charge") omens.put(LINE, RUSH, f.sx + (sin(f.dir) * f.long) / 2, y, f.sz + (cos(f.dir) * f.long) / 2, K.wide * 0.95, { fill: 1, light: 0.9 - f.u * 0.6, long: f.long / 2, turn: f.dir, own: f.long });
      else if (f.do === "gas") omens.put(RING, HUE, f.aimed.x, y, f.aimed.z, G.wide, { fill: (f.u * G.bend) / (G.bend + G.air), light: min(1, f.n / 0.12) });
    },
    show(omens) {
      for (const c of clouds) omens.put(PUDDLE, HUE, c.x, c.y, c.z, G.wide * 1.08 * min(1, 0.4 + c.t * 2), { light: 0.5 * min(1, c.t * 5, (G.lasts - c.t) * 1.6), own: c.n });
      for (const b of shells) { const u = min(1, b.t / G.air); omens.put(RING, HUE, b.x, b.y, b.z, G.wide, { fill: (G.bend + b.t) / (G.bend + G.air) }); omens.ball(0x5a6a2a, b.from.x + (b.x - b.from.x) * u, b.from.y + (b.y - b.from.y) * u + 6 * u * (1 - u), b.from.z + (b.z - b.from.z) * u, 0.24); }
    },
    get clouds() { return clouds; }, push: K.push, open: K.open,
    clear() { clouds.length = shells.length = 0; },
  };
}

// ---------- how he looks ----------
const COAT = 0x3d4a34, STRAP = 0x4a3222, BRASS = 0xd8a840, RUBBER = 0x22282a;
export function dress(base) {
  return human({
    ...base, torn: false, skin: 0x8a9078, wide: 1.42, hair: 5, top: COAT, coat: COAT, pants: 0x2f382c, boots: 0x141617, gloves: 0x1a1c1e, eyes: 0, more(k, part, w) {
      if (part === "torso") {
        // Belts across, shoulder boards, a row of medals, the filter on his chest.
        k.add("plain", box, STRAP, [0, 0.02, 0], [0.4 * w, 0.075, 0.3]).add("shiny", box, BRASS, [0, 0.02, 0.155], [0.08, 0.065, 0.02]).add("plain", box, STRAP, [0.06, 0.26, 0.125], [0.06, 0.56, 0.03], [0.08, 0, 0.62]);
        for (const i of [-1, 1]) k.add("plain", box, 0x9a2c22, [i * 0.21 * w, 0.49, 0], [0.13, 0.03, 0.12], [0, 0, -i * 0.22]).add("shiny", box, BRASS, [i * 0.21 * w, 0.508, 0], [0.09, 0.012, 0.04], [0, 0, -i * 0.22]).add("plain", box, 0x2c3626, [i * 0.07, 0.42, 0.13], [0.1, 0.16, 0.03], [-0.15, i * 0.2, i * 0.5]);
        for (let i = 0; i < 3; i++) k.add("shiny", box, [BRASS, 0xc83a2a, 0xd8d8d0][i], [-0.17 + i * 0.05, 0.3, 0.158], [0.035, 0.05, 0.012]);
        k.add("plain", cyl, 0x4a5644, [0.1, 0.13, 0.19], [0.13, 0.15, 0.13], [0.2, 0, 0]).add("shiny", cyl, 0x8a9484, [0.1, 0.21, 0.2], [0.1, 0.03, 0.1], [0.2, 0, 0]);
        // A cylinder on his back, and the hem of a cape.
        k.add("shiny", cyl, 0x5a6650, [0, 0.24, -0.19], [0.17, 0.44, 0.17]).add("plain", box, 0x2f3a28, [0, 0.42, -0.1], [0.46 * w, 0.16, 0.12], [0.3, 0, 0]);
      }
      if (part === "head") {
        // The mask: rubber, two round panes that glow, the hose down to the filter.
        k.add("plain", ball, RUBBER, [0, 0.12, 0.012], [0.25, 0.3, 0.275]).add("plain", ball, 0x2e3638, [0, 0.055, 0.1], [0.15, 0.14, 0.14]).add("shiny", cyl, 0x6a7468, [0, 0.03, 0.18], [0.1, 0.09, 0.1], [1.35, 0, 0]).add("plain", cyl, 0x1a1e20, [0.03, -0.08, 0.19], [0.055, 0.24, 0.055], [0.12, 0, 0.18]);
        for (const i of [-1, 1]) k.add("shiny", torus, 0x7a847a, [i * 0.06, 0.155, 0.118], [0.1, 0.1, 0.12], [0.05, i * 0.3, 0]).add("glow", ball, HUE, [i * 0.06, 0.155, 0.118], [0.074, 0.074, 0.035], [0, i * 0.3, 0]);
        // The cap of an officer, high in front, a red band around it.
        k.add("plain", cyl, 0x9a2a20, [0, 0.245, -0.01], [0.27, 0.055, 0.29]).add("plain", cyl, COAT, [0, 0.3, 0.005], [0.4, 0.05, 0.4], [-0.16, 0, 0]).add("plain", ball, COAT, [0, 0.29, 0], [0.36, 0.12, 0.36]).add("shiny", box, 0x101214, [0, 0.225, 0.135], [0.22, 0.014, 0.1], [0.35, 0, 0]).add("shiny", ball, BRASS, [0, 0.265, 0.14], [0.055, 0.055, 0.02]);
      }
      if (part === "sleeve") k.add("plain", ball, 0x35412e, [0, 0.01, 0], [0.2, 0.17, 0.21]);
      if (part === "arm") k.add("plain", cyl, 0x2c3626, [0, -0.2, 0], [0.15, 0.09, 0.15]);
    },
  });
}
const limb = (o, x, y = 0, z = 0) => o.rotation.set(x, y, z);
// Comes after the usual pose, see brood.js.
export function hold(r, f) {
  const coil = f.do === "brace" ? ease(f.u / 0.35) : 0, run = f.do === "charge" ? 1 : 0, gas = f.do === "gas" ? ease(f.u / 0.6) : 0, call = f.do === "call" ? ease(f.u / 0.2) * (1 - ease((f.u - 0.85) / 0.15)) : 0;
  if (f.do === "lie") {
    // On his back, all of him.
    const down = ease(f.n / 0.22) * (1 - ease((f.u - 0.86) / 0.14));
    f.g.rotation.x = -1.42 * down;
    f.g.position.y += 0.28 * down;
    r.torso.rotation.x = 0; r.head.rotation.set(0.2, sin(f.idle * 2) * 0.2, 0);
    for (const [i, a] of r.arms.entries()) { const q = i ? 1 : -1; limb(a.up, -0.2 * down, 0, q * 1.15 * down); limb(a.low, -0.3); }
    for (const [i, l] of r.legs.entries()) limb(l.up, -0.1, 0, (i ? 1 : -1) * 0.22 * down);
    return;
  }
  if (coil || run) {
    const k = max(coil, run), shiver = coil * sin(f.idle * 46) * 0.02;
    r.hips.position.y -= 0.12 * k; r.hips.position.z = -0.16 * coil + 0.1 * run;
    r.torso.rotation.set(0.62 * k + shiver, 0, 0); r.head.rotation.x = -0.5 * k;
    for (const [i, a] of r.arms.entries()) { const q = i ? 1 : -1; limb(a.up, run ? -0.9 + sin(f.phase + i * Math.PI) * 0.5 : 0.75 * k, 0, q * 0.5 * k); limb(a.low, -1.25 * k); }
    if (coil) { limb(r.legs[0].up, -0.75 * k); limb(r.legs[0].low, 0.7 * k); limb(r.legs[1].up, 0.5 * k); limb(r.legs[1].low, 0.35 * k); }
    return;
  }
  if (gas) { const throws = ease((f.u - 0.75) / 0.25); r.torso.rotation.set(-0.32 * gas + 0.6 * throws, -0.5 * gas + 0.8 * throws, 0); const [l, q] = r.arms; limb(q.up, -2.7 * gas + 1.6 * throws, 0, 0.35); limb(q.low, -0.7 * gas * (1 - throws)); limb(l.up, -1.2 * gas, 0, -0.3); limb(l.low, -0.3); return; }
  if (call) { r.head.rotation.x = -0.4 * call; const [l, q] = r.arms; limb(q.up, -1.5 * call, 0, -0.35 * call); limb(q.low, -1.9 * call); limb(l.up, -2.6 * call, 0, -0.2 * call); limb(l.low, -0.2); return; }
  // Upright, heavy, his hands behind his back as long as nobody disturbs him.
  if (!f.alert && !f.act) { r.torso.rotation.x = 0.02; for (const [i, a] of r.arms.entries()) { const q = i ? 1 : -1; limb(a.up, 0.55, q * 0.3, q * 0.18); limb(a.low, -0.95, 0, -q * 0.75); } r.head.rotation.y = sin(f.idle * 0.5) * 0.45; }
}
