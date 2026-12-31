// The Arsonist: a fireman of the old airfield who has changed sides. A silver coat and a hood with a golden pane: from the front hardly
// anything gets through to him. On his back hangs a bottle of gas, in his hand burns a torch. He sends a short jet of fire along the
// ground, and where it has gone it burns for some seconds. A shot into the bottle, and he goes off with everybody around him.
// First the numbers, then what he does, then how he looks. kinds.js and brood.js take it from here.
import { ITEMS } from "./data.js";
import { ball, box, cyl, human, joint, Kit, torus } from "./models.js";
import { LINE, PUDDLE, RING } from "./omens.js";

const { sin, cos, atan2, min, max, abs, hypot, random, PI } = Math;
export const FLAME = 0xff5a1e;
// near, far: between these he does it. bend: he lifts the torch, lock: from then on the line stays. spray: so long it lasts, long: how
// far it goes, wide: half of it, hurt: what it takes at once. fires: how many of them are left on the ground, burn, beat: what they
// take and how often, lasts: how long they burn. rest: until the next one. front: so much gets through his coat, shy: from which side
// the coat covers him. bottle: behind him as wide a shot hits it. fuse: until it goes off, blast: how far, foes, own: what it takes.
export const ARSON = { near: 1.4, far: 4.6, bend: 0.85, lock: 0.3, spray: 0.7, long: 4.4, wide: 0.72, hurt: 26, fires: 4, r: 0.72, burn: 9, beat: 0.6, lasts: 4.5, rest: [1.6, 2.6], turn: 3.2, front: 0.4, shy: 0.2, bottle: -0.25, fuse: 0.55, blast: 3, foes: 170, own: 42 };
export const TOLD_BURNER = ["Поджигатель", "Баллон на спине: выстрел в него, и он взорвётся"];

// So many tongues of flame stand on every burning patch of the ground.
const TONGUES = 7;
// g: what kinds.js lends: cry, reach, open, hurtAround and all that.
export function createBurner(g) {
  const { s } = g, K = ARSON, fires = [];
  let burnt = 0, many = 0, puffAt = 0;
  const STAY = { go: null, speed: 0 }, far = (a, b) => ((a.l || 0) === (b.l || 0) ? hypot(a.x - b.x, a.z - b.z) : 99), begin = (f, what) => Object.assign(f, { do: what, n: 0, u: 0, act: 0, aim: 0 }), end = (f) => { f.do = ""; f.n = f.u = 0; f.rest = K.rest[0] + random() * (K.rest[1] - K.rest[0]); };
  const turned = (a) => atan2(sin(a), cos(a)), before = (f, o) => cos(atan2(o.x - f.x, o.z - f.z) - f.dir), face = (f, o, dt, pace) => { f.face = (f.face ?? f.dir) + max(-pace * dt, min(pace * dt, turned(atan2(o.x - f.x, o.z - f.z) - (f.face ?? f.dir)))); f.dir = f.face; };
  // How far it gets before a wall stops it.
  const room = (f) => { for (let d = 0.6; d < K.long; d += 0.25) if (g.world.blocked(f.x + sin(f.dir) * d, f.z + cos(f.dir) * d, 0.12, "foe", f.l || 0)) return max(0.8, d - 0.2); return K.long; };
  function spray(f) {
    const long = f.long;
    for (const o of [s, g.mate]) {
      if (!o || o.down || o.out || (o.l || 0) !== (f.l || 0)) continue;
      const dx = o.x - f.x, dz = o.z - f.z, on = dx * sin(f.dir) + dz * cos(f.dir), by = abs(dx * cos(f.dir) - dz * sin(f.dir));
      if (on < 0.2 || on > long + 0.3 || by > K.wide || f.lit12?.has(o)) continue;
      (f.lit12 ??= new Set()).add(o);
      if (o !== s) g.hurtMate(o, K.hurt / 2); else if (g.reach(K.hurt, "поджигатель") && !g.gone) g.stagger(0.3, 0.55);
      if (g.gone) return;
    }
    // Everybody else in it burns as well.
    for (const o of [...g.foes]) { if (o === f || o.spec.boss || o.sleep || g.hidden(o) || (o.l || 0) !== (f.l || 0) || f.lit12?.has(o)) continue; const dx = o.x - f.x, dz = o.z - f.z, on = dx * sin(f.dir) + dz * cos(f.dir); if (on < 0.3 || on > long || abs(dx * cos(f.dir) - dz * sin(f.dir)) > K.wide) continue; (f.lit12 ??= new Set()).add(o); o.hp -= 30; o.flash = 0.16; if (o.hp <= 0) g.kill(o); }
  }
  function set(f) { for (let i = 0; i < K.fires; i++) { const d = 1.2 + (i * (f.long - 0.8)) / K.fires, x = f.x + sin(f.dir) * d + (random() - 0.5) * 0.3, z = f.z + cos(f.dir) * d + (random() - 0.5) * 0.3; if (d < f.long + 0.2) fires.push({ x, z, l: f.l || 0, y: g.foot(f), t: -i * 0.06, n: ++many }); } }
  // The bottle: a hiss, then all of it at once.
  function light(f) { if (f.do === "fuse") return; begin(f, "fuse"); f.long = K.fuse; g.cry("hiss12", f, 1.2); g.float(f, "Баллон!", "good"); }
  function goOff(f) {
    const { x, z } = f, y = g.foot(f);
    f.spent = true;
    g.cry("boom", f, 1); g.shake(0.4 * max(0, 1 - far(f, s) / 16));
    g.burst(x, 1, z, [0xffb040, 0xff7020, 0xffe0a0, 0x3c3228], 26, 3.6, 0.15); for (let i = 0; i < 7; i++) g.smoke(x + cos(i) * 0.6 * (i % 3), y + 0.5 + (i % 3) * 0.5, z + sin(i) * 0.6 * (i % 3), i < 3 ? 0xffc46a : 0x5a5450, 2.6, 1, 1);
    f.hp = 0; g.kill(f);
    g.noise(16, { x, z, l: f.l || 0 });
    g.hurtAround(x, z, K.blast, K.own, { l: f.l || 0, foes: K.foes, from: "взрыв баллона", by: f });
  }
  return {
    act(f, dt, d, prey) {
      if (f.do === "fuse") { f.u = min(1, (f.n += dt) / f.long); if (f.n >= f.long) goOff(f); return STAY; }
      if (f.do === "lift") {
        f.u = min(1, (f.n += dt) / K.bend);
        if (f.n < K.bend - K.lock) { const [vx, vz] = g.pace(), k = prey === s ? 0.25 : 0; face(f, { x: prey.x + vx * k, z: prey.z + vz * k }, dt, 5); f.long = room(f); }
        if (f.n < K.bend) return STAY;
        begin(f, "spray"); f.lit12 = null; g.cry("flame12", f, 1.1); set(f);
        return STAY;
      }
      if (f.do === "spray") {
        f.u = min(1, (f.n += dt) / K.spray); spray(f); if (g.gone) return STAY;
        if ((puffAt -= dt) < 0) { puffAt = 0.035; for (let i = 0; i < 2; i++) { const q = 0.5 + random() * f.long * min(1, f.u * 3); g.burst(f.x + sin(f.dir) * q, 0.5 + random() * 0.5, f.z + cos(f.dir) * q, [0xffd060, 0xff8a24, 0xff4a14], 2, 0.6, 0.15); } }
        if (f.n >= K.spray) end(f);
        return STAY;
      }
      f.rest = (f.rest ?? 0.6) - dt;
      if (!f.alert || f.stun > 0) { f.face = undefined; return; }
      if (d < K.far && d > K.near && f.rest <= 0 && (prey.l || 0) === (f.l || 0) && !g.world.between(f, prey, true)) { g.fight(1.5); face(f, prey, dt, K.turn); if (before(f, prey) > 0.8) { begin(f, "lift"); f.long = room(f); g.cry("torch12", f, 0.9); } return STAY; }
      f.face = undefined;
    },
    // How much of it he feels. k: with what, by: who strikes.
    takes(f, n, k, by) {
      const on = before(f, by), gun = ITEMS[k]?.slot === "gun";
      if (on < K.bottle) { if (gun) { light(f); return n * 0.5; } return n * 1.2; }
      if (on < K.shy || !f.alert) return n;
      if (!(f.rang > 0)) { f.rang = 0.5; g.float(f, "Костюм держит", "miss"); g.cry("ward", f, 0.5); }
      return n * K.front;
    },
    // He is done for by something else while his bottle hisses: it goes off all the same.
    last(f) { if (f.do !== "fuse" || f.spent) return false; f.hp = 1; return true; },
    tick(dt) {
      burnt -= dt;
      for (const f of g.foes) if (f.kind === "burner" && f.rang > 0) f.rang -= dt;
      for (let i = fires.length; i--; ) { const q = fires[i]; if ((q.t += dt) > K.lasts) { fires.splice(i, 1); continue; } if (q.t > 0 && random() < dt * 5 && far(q, s) < 14) g.puff(q.x + (random() - 0.5) * 0.5, q.y + 0.25, q.z + (random() - 0.5) * 0.5, random() < 0.6 ? 0xffa040 : 0x6a5a50, 0.8, 0.5); }
      if (burnt > 0 || g.safe || !fires.some((q) => q.t > 0.15 && far(q, s) < K.r * 0.95)) return;
      burnt = K.beat;
      if (g.hides) return;
      g.play("sizzle", 0.7); g.damage(K.burn, "огонь", 0);
    },
    marks(f, y, omens) {
      if (f.do === "lift") omens.put(LINE, FLAME, f.x + (sin(f.dir) * f.long) / 2, y, f.z + (cos(f.dir) * f.long) / 2, K.wide, { fill: f.u, light: 0.5 + 0.5 * min(1, f.n / (K.bend - K.lock)), long: f.long / 2, turn: f.dir, own: f.long });
      else if (f.do === "fuse") omens.put(RING, 0xffb02e, f.x, y, f.z, K.blast, { fill: f.u, light: min(1, f.n / 0.08) });
      else if (f.do === "spray") for (let i = 0; i < 3; i++) { const q = 0.8 + ((f.n * 7 + i * 1.4) % max(1, f.long - 0.6)); omens.ball(i % 2 ? 0xffd060 : 0xff7a24, f.x + sin(f.dir) * q, y + 0.75 - q * 0.08, f.z + cos(f.dir) * q, 0.34 + q * 0.12); }
    },
    // The glow on the ground, and over it tongues of flame: without them it is only a red puddle.
    show(omens) {
      for (const q of fires) if (q.t > 0) {
        const light = min(1, q.t * 6, (K.lasts - q.t) * 2);
        omens.put(PUDDLE, FLAME, q.x, q.y, q.z, K.r * 1.15, { light: light * 0.75, own: q.n * 3.1 });
        for (let j = 0; j < TONGUES; j++) {
          const u = (q.t * (1.35 + (j % 3) * 0.22) + j * 0.37 + q.n * 0.19) % 1, w = j * 2.4 + q.n * 1.7, far2 = 0.42 * (1 - 0.55 * u) * (0.35 + 0.65 * ((j * 0.618) % 1));
          omens.ball(u < 0.3 ? 0xffe27a : u < 0.64 ? 0xffa032 : 0xff5a1e, q.x + sin(w) * far2, q.y + 0.1 + u * 0.78, q.z + cos(w) * far2, 0.5 * light * (1 - u * 0.86) * min(1, u * 9));
        }
      }
    },
    clear() { fires.length = 0; burnt = 0; },
    get fires() { return fires; },
  };
}

// ---------- how he looks ----------
const SILVER = 0xc4ccd0, PALE = 0xe4eaec;
export function dressBurner(base) {
  const r = human({ ...base, torn: false, hair: 5, wide: 1.16, top: SILVER, coat: SILVER, pants: 0xaab4b8, boots: 0x1c1a18, gloves: 0x3a3430, eyes: 0, more(k, part, w) {
    if (part === "torso") {
      k.add("shiny", ball, PALE, [0, 0.36, 0.03], [0.42 * w, 0.36, 0.3]).add("glow", box, 0xe8d83a, [0, 0.12, 0.13], [0.34 * w, 0.05, 0.05]).add("plain", box, 0x2a2624, [0, 0.0, 0], [0.38 * w, 0.06, 0.27]);
      // The bottle: red, a yellow ring, a wheel on top. That is what one has to hit.
      k.add("shiny", cyl, 0xd8301c, [0, 0.26, -0.25], [0.26, 0.56, 0.26]).add("shiny", ball, 0xd8301c, [0, 0.54, -0.25], [0.26, 0.18, 0.26]).add("glow", cyl, 0xffd02e, [0, 0.36, -0.25], [0.268, 0.07, 0.268]).add("shiny", cyl, 0x8a9498, [0, 0.66, -0.25], [0.07, 0.1, 0.07]).add("plain", torus, 0x2a2624, [0, 0.7, -0.25], [0.13, 0.13, 0.2], [PI / 2, 0, 0]).add("plain", cyl, 0x1c1a18, [0.17, 0.42, -0.14], [0.045, 0.34, 0.045], [0.7, 0, -0.5]);
    }
    // A hood, and a pane of gold before the face.
    if (part === "head") k.add("shiny", ball, SILVER, [0, 0.13, -0.01], [0.31, 0.36, 0.32]).add("shiny", box, 0xe8a020, [0, 0.15, 0.135], [0.2, 0.13, 0.05], [-0.06, 0, 0]).add("glow", box, 0xffb83a, [0, 0.15, 0.163], [0.15, 0.03, 0.01]).add("plain", box, 0x2a2624, [0, 0.0, 0.03], [0.3, 0.04, 0.26]);
    if (part === "sleeve") k.add("shiny", ball, PALE, [0, 0, 0], [0.2, 0.17, 0.2]);
  } });
  new Kit().add("plain", cyl, 0x4a4440, [0, 0.12, 0], [0.05, 0.42, 0.05]).add("shiny", cyl, 0xb8862c, [0, 0.36, 0], [0.09, 0.12, 0.09]).mesh(r.hold);
  const flame = joint(r.hold, 0, 0.46, 0);
  new Kit().add("glow", ball, 0xff6a1c, [0, 0.06, 0], [0.2, 0.34, 0.2]).add("glow", ball, 0xffc84a, [0, 0.02, 0.02], [0.12, 0.22, 0.12]).mesh(flame);
  r.more = { flame };
  return r;
}
const limb = (o, x, y = 0, z = 0) => o.rotation.set(x, y, z), ease = (t) => { const v = max(0, min(1, t)); return v * v * (3 - 2 * v); };
export function holdBurner(r, f) {
  const { flame } = r.more, up = f.do === "lift" ? ease(f.u / 0.6) : f.do === "spray" ? 1 : 0, out = f.do === "spray" ? 1 : 0, k = 1 + 0.2 * sin(f.idle * 17) + 0.6 * up + out * 0.5;
  flame.scale.set(k, k * (1 + 0.2 * sin(f.idle * 23)), k);
  const [a, b] = r.arms;
  if (f.do === "fuse") { const q = sin(f.idle * 40) * 0.12; r.torso.rotation.set(0.3 + q, q, q); limb(a.up, -2.4, 0, -0.5); limb(b.up, -2.4, 0, 0.5); return; }
  if (!f.act) { limb(b.up, -0.9 - 0.75 * up + 0.35 * out, 0, -0.12); limb(b.low, -0.7 + 0.45 * up); limb(a.up, -0.25 - 0.9 * up, 0, 0.3 * up - 0.1); limb(a.low, -0.4 - 0.4 * up); }
  if (up) r.torso.rotation.set(-0.12 * up + 0.3 * out, 0.2 * (1 - out), 0);
}
