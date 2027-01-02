// What goes on in the garage: how it grows piece by piece, the moment the motorcycle stands on the lift, the light of the
// welding, and how the mechanic works there: with a spanner, with his ear on an engine, on his back under the old car.
import * as T from "three";
import { Kit, box, cyl } from "./models.js";
import { mow } from "./mine.js";
import { more, throttle } from "./sound.js";
import { TILT } from "./lean.js";

const P = Math.PI, part = (v, a, b) => { const u = Math.max(0, Math.min(1, (v - a) / (b - a))); return u * u * (3 - 2 * u); };

more(({ tone, hiss, rnd, sfx }) => ({
  // A spanner that clicks over its teeth, an arc that spits, a boot against rubber.
  ratchet(t, v) { for (let i = 0; i < 5; i++) { hiss(t + i * 0.05, 0.016, rnd(3000, 3900), 0.22 * v, { q: 2.4 }); tone(rnd(1500, 1700), t + i * 0.05, 0.02, 0.03 * v, "square", sfx(), 0.001, 0.8); } },
  weld(t, v) { hiss(t, 0.42, 2300, 0.13 * v, { q: 0.8, attack: 0.03 }); tone(100, t, 0.4, 0.05 * v, "sawtooth", sfx(), 0.02, 1.02); for (let i = 0; i < 9; i++) hiss(t + rnd(0, 0.38), 0.012, rnd(3400, 6200), 0.3 * v, { q: 2 }); },
  boot(t, v) { tone(118, t, 0.15, 0.34 * v, "sine", sfx(), 0.002, 0.55); hiss(t, 0.08, 460, 0.3 * v, { type: "lowpass" }); },
}));

// ---------- what he does with his hands and with himself ----------
// Under the car he slides out now and then, looks at the sky for a moment and slides back in. From 0, under it, to 1.
const ROLL = 13, outOf = (t) => { const u = t % ROLL; return part(u, 7.5, 8.5) * (1 - part(u, 11.4, 12.4)); };
const KICK = 3.8, WELD = 3.6, arc = (t) => t % WELD < 2.5;
// hold: both arms, back and head, see life.js.
export const arms = (hold) => ({
  turn(t) { const n = t % 6 > 4.6 ? 0.2 : Math.sin(t * 5.2) * 0.5 + 0.5; hold(-0.98, 0, 0.12, -0.62, 0, 0.3, -1.2 + n * 0.42, 0, -0.16, -0.95 + n * 0.45, 0, -0.1, 0.3, 0.12); },
  weld(t) { const v = Math.sin(t * 11) * 0.02, up = arc(t) ? 0 : 0.5; hold(-0.72, 0, 0.28, -0.7, 0, 0.35, -0.9 + v + up * 0.3, 0, -0.12, -0.55 - up * 0.5, 0, 0, 0.5 - up * 0.5, 0.12); },
  wipe(t) { const v = Math.sin(t * 6.5) * 0.11; hold(-0.66 + v, 0, 0.02, -1.24, 0, 0.62, -0.66 - v, 0, -0.02, -1.24, 0, -0.62, 0.06, 0.34); },
  // His hand behind the ear, close to it.
  listen(t) { const v = Math.sin(t * 0.9) * 0.03; hold(-0.9, 0, 0.05, -0.2, 0, 0, -1.55 + v, 0, 0.62, -2.1, 0, -0.35, 0.72, 0.05); },
  kick(t) { const u = t % KICK, no = u > 1.6 && u < 2.9 ? Math.sin((u - 1.6) * 7) * 0.1 : 0; hold(0.35, 0, -0.5, -1.15, 0, 0.7, 0.35 + no, 0, 0.5, -1.15, 0, -0.7, 0.1, 0.28); },
  under(t) { const o = outOf(t), v = Math.sin(t * 5.4) * 0.2; hold(-1.45 + o * 1.35, 0, 0.1, -0.35 - o * 0.2, 0, 0, -1.5 + v * (1 - o) + o * 1.2, 0, -0.1, -0.5 - v * (1 - o) - o * 0.9, 0, 0, 0, 0.1); },
});
export const tools = {
  turn: () => new Kit().add("shiny", box, 0xc3ccd0, [0, 0.16, 0], [0.028, 0.42, 0.05]).add("shiny", cyl, 0xc3ccd0, [0, 0.39, 0.01], [0.035, 0.12, 0.12], [0, 0, P / 2]).add("shiny", box, 0x59666e, [0, 0.42, 0.05], [0.04, 0.06, 0.07]).add("plain", box, 0xb8342a, [0, 0.02, 0], [0.04, 0.16, 0.056]),
  weld: () => new Kit().add("plain", cyl, 0x22282c, [0, 0.05, 0], [0.05, 0.24, 0.05]).add("shiny", cyl, 0xc9703c, [0, 0.27, 0.02], [0.028, 0.24, 0.028], [0.25, 0, 0]),
  wipe: () => new Kit().add("canvas", box, 0xc8604a, [0.05, 0.06, 0.04], [0.2, 0.035, 0.16], [0.4, 0.3, 0.2]).add("canvas", box, 0xb05040, [0.1, 0, 0.05], [0.12, 0.14, 0.03], [0.1, 0.2, 0.3]),
};
export const hang = { turn: P / 2, weld: P * 0.72, wipe: P / 2 };
// What can be heard and seen of it. every: seconds between two strokes, at: when in it, hit: what happens then. m: where
// his work is, how loud he is there, and whether the hero is near enough to see something.
export const strokes = {
  turn: { every: 1.208, at: 0.5, pause: (n) => (n * 1.208) % 6 > 4.4, hit: (g, m) => g.play("ratchet", m.loud * 0.6) },
  under: { every: 1.16, at: 0.4, pause: (n) => outOf((n + 0.4) * 1.16) > 0.05, hit: (g, m) => g.play("ratchet", m.loud * 0.4) },
  kick: { every: KICK, at: 0.27, pause: () => false, hit(g, m) { g.play("boot", m.loud * 0.8); if (m.near) g.burst(m.x, 0.25, m.z, [0x9a8a68, 0x7d6f52], 4, 0.5, 0.05); } },
  weld: { every: 0.4, at: 0.1, pause: (n) => !arc((n + 0.1) * 0.4), hit(g, m) { g.play("weld", m.loud * 0.36); if (m.near) g.burst(m.x, m.y, m.z, [0xfff2c0, 0xffb040, 0xffd880], 4, 0.75, 0.028); } },
};
// Legs, back and head. w: how far he is into it, from 0 to 1. It is laid over the pose of somebody who just stands there.
export function posture(p, t, w) {
  const { rig, hands } = p, [, right] = rig.legs;
  const low = hands === "under" && p.lit ? 1 : 0;
  p.low = (p.low || 0) + Math.max(-p.dt * 3, Math.min(p.dt * 3, low - (p.low || 0)));
  if (p.mask) p.mask.visible = hands === "weld" && w > 0.5;
  if (p.low > 0) {
    // On his back: one knee up, the other leg long.
    const k = part(p.low, 0, 1), o = outOf(t);
    for (const [i, leg] of rig.legs.entries()) { leg.up.rotation.x += ((i ? -0.95 + o * 0.25 : -0.12) - leg.up.rotation.x) * k; leg.low.rotation.x += ((i ? 1.35 - o * 0.35 : 0.2) - leg.low.rotation.x) * k; }
    p.slid = o * k;
    return;
  }
  p.slid = 0;
  if (!p.lit || w < 0.05) return;
  if (hands === "kick") { const u = t % KICK, back = part(u, 0.5, 0.9) * (1 - part(u, 0.92, 1.06)), on = part(u, 0.92, 1.06) * (1 - part(u, 1.12, 1.5)); right.up.rotation.x += (back * 0.55 - on * 0.85) * w; right.low.rotation.x += (back * 1.05) * w; rig.torso.rotation.x -= on * 0.12 * w; }
  if (hands === "listen") { rig.head.rotation.z = 0.42 * w; rig.legs.forEach((leg, i) => { leg.up.rotation.x -= (i ? 0.1 : 0.42) * w; leg.low.rotation.x += (i ? 0.25 : 0.5) * w; }); rig.hips.position.y -= 0.05 * w; } else rig.head.rotation.z = 0;
  if (hands === "weld") {
    rig.legs.forEach((leg) => { leg.up.rotation.x -= 0.42 * w; leg.low.rotation.x += 0.62 * w; });
    rig.hips.position.y -= 0.09 * w;
    p.mask ??= new Kit().add("plain", box, 0x2a3034, [0, 0.12, 0.15], [0.22, 0.27, 0.05]).add("shiny", box, 0x3f7f5a, [0, 0.16, 0.18], [0.15, 0.07, 0.012]).mesh(rig.head);
    p.mask.rotation.x = arc(t) ? 0 : -0.9;
  }
}
// Where his body is drawn when he lies: on a board with small wheels, his feet where he stood.
export function laid(p, floor) {
  const { g } = p.o, k = part(p.low || 0, 0, 1);
  g.rotation.order = "YXZ";
  g.rotation.x = -k * P / 2;
  // On his feet again he does not carry the board about on his back.
  if (p.board) p.board.visible = k > 0;
  if (!k) return;
  const slide = (p.slid || 0) * 0.62 - 0.1;
  g.position.x += Math.sin(p.dir) * slide * k;
  g.position.z += Math.cos(p.dir) * slide * k;
  g.position.y = floor + 0.23 * k;
  p.board ??= new Kit().add("wood", box, 0xb58a5a, [0, 0.95, -0.17], [0.5, 1.5, 0.05]).add("plain", box, 0x7a3428, [0, 1.6, -0.12], [0.34, 0.26, 0.07]).mesh(g);
}

// ---------- the garage itself ----------
const RISE = { new: 1.5, bay: 2.8 };
// g: what the game lends it. done(kind): it stands.
export function createWorkshop(g) {
  const { scene } = g, map = (() => {
    const c = document.createElement("canvas"), x = c.getContext("2d");
    c.width = c.height = 64;
    const q = x.createRadialGradient(32, 32, 0, 32, 32, 32);
    for (const [at, v] of [[0, "#ffffff"], [0.12, "#eef8ffd0"], [0.4, "#a8d4ff48"], [1, "#88c0ff00"]]) q.addColorStop(at, v);
    x.fillStyle = q;
    x.fillRect(0, 0, 64, 64);
    return new T.CanvasTexture(c);
  })();
  // The arc: a small white star and its light all around.
  const flash = [1, 2].map(() => { const m = new T.Sprite(new T.SpriteMaterial({ map, blending: T.AdditiveBlending, depthWrite: false, fog: false, toneMapped: false })); m.visible = false; scene.add(m); return m; });
  let rise = null, birth = null, knock = 0;
  // Lays the pieces from the first to the last one. o: the garage, bay: the second one comes to the first.
  function grow(o, bay) {
    const { steps, base } = o.g.userData;
    rise = { o, g: o.g, bay, t: 0, from: bay ? base : 0, n: bay ? base : 0, all: steps.length, long: bay ? RISE.bay : RISE.new };
    knock = 0;
    o.g.userData.grow(rise.n);
  }
  function build(dt) {
    const r = rise, { o } = r;
    r.t += dt;
    if (o.g !== r.g || !g.world.objects.includes(o)) return void (rise = null);
    const n = Math.min(r.all, r.from + Math.floor((r.t / r.long) * (r.all - r.from + 1)));
    while (r.n < n) {
      const { x, y, z } = o.g.userData.steps[r.n++], c = Math.cos(o.rot), s = Math.sin(o.rot), at = [o.x + x * c + z * s, o.z + z * c - x * s];
      g.puff(at[0], y, at[1], 0xe2d6bc, 1.5, 0.6);
      g.burst(at[0], y, at[1], r.bay ? [0xffd060, 0xffb040, 0x9ab0b4] : [0xe6cfae, 0x9a8a68, 0x8fa6ac], 4, 0.8, 0.06);
    }
    if ((knock -= dt) < 0) { knock = 0.34; g.play(r.n % 3 ? "nail" : "anvil", 0.8); }
    o.g.userData.grow(r.n);
    if (r.n < r.all) return;
    rise = null;
    g.play("clang");
    g.done(r.bay ? "bay" : "new", o);
  }
  // It is put together where it belongs: sparks and noise first, then it drops onto its wheels, and the bicycle falls against its wall. A
  // motorcycle runs a moment.
  function born(dt) {
    const b = birth, { o } = b, high = o.lift || 0;
    b.t += dt;
    if (!g.world.objects.includes(o)) return void (birth = null);
    o.g.visible = b.t > 0.75;
    const u = part(b.t, 0.75, 1.02);
    o.g.position.y = high + (o.leans ? 0 : (1 - u) * 0.7 + (b.t > 1.02 ? Math.max(0, Math.sin((b.t - 1.02) * 14)) * 0.05 * Math.max(0, 1 - (b.t - 1.02) * 2.4) : 0));
    if (o.leans) o.g.rotation.z = TILT * (1 - u * u + (b.t > 1.02 ? Math.abs(Math.sin((b.t - 1.02) * 11)) * 0.3 * Math.max(0, 1 - (b.t - 1.02) * 2.6) : 0));
    if (b.t < 0.95 && (knock -= dt) < 0) { knock = 0.16; g.play(b.n++ % 2 ? "ratchet" : "anvil", 0.9); g.burst(o.x + (Math.random() - 0.5) * 0.6, high + 0.5 + Math.random() * 0.4, o.z + (Math.random() - 0.5) * 0.9, [0xfff2c0, 0xffb040, 0xffd880], 7, 1, 0.045); }
    if (u === 1 && !b.down) { b.down = true; g.play("clang"); g.puff(o.x, high + 0.1, o.z, 0xd8d0c4, 2.2, 0.8); }
    if (b.down && o.t === "moto" && b.t < 3.1) throttle(b.t > 1.7 && b.t < 2.4 ? 0.55 : 0, 0.1);
    if (b.t < 3.2) return;
    o.g.position.y = high;
    o.g.rotation.z = 0;
    birth = null;
  }
  return {
    grow, get busy() { return !!rise || !!birth; },
    assemble(o) { birth = { o, t: 0, n: 0 }; knock = 0; o.g.visible = false; },
    // In every picture: bicycle and motorcycle also come to stand where there is no garage.
    tick(dt) { if (birth) born(dt); },
    // In every picture, for the one in the yard. people: who works there, see life.js.
    live(o, dt, people) {
      if (o.mown !== o.x + ":" + o.z + ":" + o.rot) { o.mown = o.x + ":" + o.z + ":" + o.rot; mow(o.g.parent, o); }
      if (rise?.o === o) build(dt);
      if (birth && o.t === "garage") born(dt);
      if (o.t !== "garage") return;
      const p = people.find((v) => v.lit && v.at?.hands === "weld" && v.w > 0.6 && !v.inside), on = !!p && arc(p.t);
      flash.forEach((m, i) => {
        m.visible = on;
        if (!on) return;
        const at = spotOf(p), beat = 0.6 + Math.random() * 0.6;
        m.position.set(at.x, at.y + 0.02, at.z);
        m.scale.setScalar(i ? 3.4 * beat : 0.55 * beat);
        m.material.opacity = i ? 0.3 : 1;
        m.material.rotation = Math.random() * 6;
      });
    },
    // Away from home nobody welds.
    rest() { rise = birth = null; for (const m of flash) m.visible = false; },
  };
}
// Where the thing is that he works on.
export const spotOf = (p) => ({ x: p.o.x + Math.sin(p.dir) * 0.74, z: p.o.z + Math.cos(p.dir) * 0.74, y: 0.78 });
