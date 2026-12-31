// What is done in a room: boards on a wall, bricks with mortar between them, a bench that is carried in, a picture on its nail,
// the cord of a lamp. Every chore gets its place and its measures from scripts.js, shows from the beginning what is missing
// there, lets him do a few pieces himself (own), and does the rest while the hours fly (rest). The gestures: deeds.js.
import * as T from "three";
import { Batch } from "./batch.js";
import { apart, rand } from "./dice.js";
import { item } from "./models.js";
import { tool } from "./handtools.js";
import { Hand, Puppet, V, against, around } from "./palms.js";
import { clamp, carry, draw, ease, facing, out, over, press, pull, span, strike, taps, turning, wait } from "./deeds.js";
import { flames, glimmer, wallAt } from "./worksite.js";

const P = Math.PI, E = P / 2, { sin, cos, max, min, abs, hypot, exp } = Math, UP = V(0, 1, 0), I = new T.Quaternion(), FRESH = [0xf2cf98, 0xe8bf84, 0xf6daa8, 0xe2b478, 0xeec68c], pick = (a) => a[Math.floor(rand() * a.length)], wob = (v) => (rand() - 0.5) * v;
const CLAY = [0xc4745a, 0xb4644c, 0xd08a6c, 0xa65a46, 0xbc6c54, 0xc87e64], GOLD = 0xffc65a, IRON = 0x3b444a, STEEL = 0xb9c3c8;

// ---------- where it is ----------
// on: [x, z, turn]: a point of a wall or of the floor and the way it looks. at(right, up, out): from there.
export function spot(k, [x, z, turn = 0, y], thick = 0) {
  const base = y ?? k.site.W.floorAt(x, z, 0), n = V(sin(turn), 0, cos(turn)), u = V(cos(turn), 0, -sin(turn));
  return { n, u, turn, base, q: new T.Quaternion().setFromAxisAngle(UP, turn), at: (a, b, c = 0) => V(x + u.x * a + n.x * (c + thick), base + b, z + u.z * a + n.z * (c + thick)), group() { const g = new T.Group(); g.position.set(x + n.x * thick, base, z + n.z * thick); g.rotation.y = turn; k.scene.add(g); return g; } };
}
const mesh = (draw2) => { const b = new Batch(); b.on({ name: "thing" }, () => { b.at(0, 0, 0, 5); draw2(b); }); const g = b.mesh(); g.traverse((m) => { if (m.isMesh) m.geometry.translate(0, -5, 0); }); return g; };
// The glowing place: a soft body of light with a bright rim.
export function halo(k, draw2, parent = k.scene) {
  k.gold ??= Object.assign(new T.ShaderMaterial({ transparent: true, depthWrite: false, fog: false, toneMapped: false, blending: T.AdditiveBlending, uniforms: { t: { value: 0 } }, vertexShader: "varying vec3 n, v; void main() { vec4 q = modelViewMatrix * vec4(position, 1.); n = normalMatrix * normal; v = -q.xyz; gl_Position = projectionMatrix * q; }", fragmentShader: "uniform float t; varying vec3 n, v; void main() { float f = pow(1. - abs(dot(normalize(n), normalize(v))), 1.4); gl_FragColor = vec4(vec3(1., .74, .3) * (.17 + .6 * f) * (.62 + .38 * sin(t * 4.2)), 1.); }" }), { userData: {} });
  if (!k.junk.includes(k.gold)) { k.junk.push(k.gold); (k.alive ??= []).push((t) => { k.gold.uniforms.t.value = t; }); }
  const g = mesh(draw2);
  g.traverse((m) => { if (m.isMesh) { m.material = k.gold; m.castShadow = m.receiveShadow = false; m.renderOrder = 6; } });
  g.visible = false;
  parent.add(g);
  return g;
}
// The same for a thing that is there already.
const shape = (k, it) => { const g = halo(k, (b) => b.box("plain", 0, 0, 0, 0, 0.001, 0.001, 0.001)); it.g.traverse((m) => { if (m.isMesh && m.visible && m.userData.type !== "decal" && m.userData.type !== "glass" && !m.material.transparent) { const c = new T.Mesh(m.geometry, k.gold); m.updateWorldMatrix(true, false); c.applyMatrix4(new T.Matrix4().copy(it.g.matrixWorld).invert().multiply(m.matrixWorld)); c.renderOrder = 6; g.add(c); } }); return g; };
const eyeOf = (s) => 1.6 + (s.floor ?? 0);
// He stands before it: far: how far away, side: how far to the right of it, y: how high he looks.
const before = (s, far = 0.86, y = 1.15, side = 0, look = side * 0.4) => ({ p: s.at(side, eyeOf(s), far), at: s.at(look, y, 0), n: s.n });
// Two hands on something long: they hold its lower edge from below.
const under = (k, p, q, half, n, low = 0) => {
  for (const h of [k.right, k.left]) { const e = V(h.side * half, low, 0).applyQuaternion(q).add(p), f = V().copy(n).negate().addScaledVector(UP, 0.12), back = V(0, -1, 0).addScaledVector(n, 0.1); k.busy(h); h.stiff = 26; h.aim(e.addScaledVector(n, 0.034).addScaledVector(UP, -0.02), Hand.turn(f, back), "board"); }
};
// Two hands at both sides of something.
const beside = (k, p, q, half, n, up = 0, out2 = 0, pose = "claw") => {
  for (const h of [k.right, k.left]) { const s = V(1, 0, 0).applyQuaternion(q), e = V(h.side * half, up, out2).applyQuaternion(q).add(p), f = V().copy(n).negate().addScaledVector(UP, 0.25).addScaledVector(s, h.side * -0.2), back = V().copy(s).multiplyScalar(h.side).addScaledVector(UP, 0.25); k.busy(h); h.stiff = 26; h.aim(e.addScaledVector(s, h.side * 0.024), Hand.turn(f, back), pose); }
};
// The left hand holds a board while the right one works.
const steady = (k, p, n, lean = 0.35) => { k.busy(k.left); k.left.stiff = 12; k.left.aim(...against(p, n, V(lean, 1, 0).applyQuaternion(new T.Quaternion().setFromUnitVectors(V(0, 0, 1), n)), 0.021), "flat"); };
// Nails: a head and a shank, along -z.
const nail = (b) => b.rod("*metal", STEEL, 0, 0, 0, 0, 0, -0.07, 0.0028, 6).cyl("*metal", 0xdfe6e9, 0, -0.0015, 0, 0.0072, 0.003, 10, 0.0072, E);
const heads = (b, list, z) => { for (const [x, y] of list) b.cyl("*metal", 0x8c979c, x, y - 0.0015, z, 0.0065, 0.003, 8, 0.0065, E); };
// Something flies in from where it lay: up in a small bow, turning.
const fly = (doll, i, from, to, q0, q1, bow = 0.25) => { const p = V(), q = new T.Quaternion(); return (u) => { if (u <= 0) return; p.lerpVectors(from, to, u); p.y += bow * sin(u * P); q.slerpQuaternions(q0, q1, min(1, u * 1.3)); doll.put(i, p, q); }; };
const Y = (a) => new T.Quaternion().setFromAxisAngle(UP, a), EU = (x, y, z) => new T.Quaternion().setFromEuler(new T.Euler(x, y, z, "YXZ"));

export const CHORES = {
  // ---------- boards on a wall ----------
  // w: how wide, rows, high: so many boards of this height, done: so many are up already, own: so many he nails himself.
  // A dark sheet with a frame of laths behind them shows what is missing.
  boards(k, o) {
    const s = spot(k, o.on, 0.004 + wallAt(k.site.W, ...o.on)), g = s.group(), w = o.w || 2.1, rows = o.rows || 12, hi = o.high || 0.17, y0 = o.y0 ?? 0.14, done = o.done ?? 4, own = o.own || 2, z = 0.068, y = (i) => y0 + (i + 0.5) * hi, studs = [];
    for (let i = 0; i < Math.round(w / 0.46) + 1; i++) studs.push(-w / 2 + 0.05 + (i * (w - 0.1)) / Math.round(w / 0.46));
    const [na, nb] = [studs.reduce((a, v) => (abs(v + 0.42) < abs(a + 0.42) ? v : a)), studs.reduce((a, v) => (abs(v - 0.42) < abs(a - 0.42) ? v : a))];
    const back = mesh((b) => { b.box("plain", 0x4a4440, 0, y0, 0.006, w, rows * hi, 0.012); for (let i = 0; i < 4; i++) b.box("plain", 0x5c544e, 0, y0 + (i + 1) * rows * hi * 0.2, 0.014, w, 0.006, 0.002); for (const x of studs) b.box("grain", 0xd8b078, x, y0, 0.03, 0.055, rows * hi, 0.045); for (const yy of [y0 - 0.02, y0 + rows * hi - 0.02]) b.box("grain", 0xc89c64, 0, yy, 0.03, w, 0.045, 0.05); });
    g.add(back);
    const mine = (i) => i >= done && i < done + own, doll = apart(77 + o.i, () => new Puppet(Array.from({ length: rows }, (_, i) => { const hex = o.tone || pick(FRESH), l = w - 0.02 - rand() * 0.05; return (b) => { b.box("grain", hex, 0, -hi / 2 + 0.003, 0, l, hi - 0.006, 0.026); if (!mine(i)) heads(b, studs.map((x) => [x, wob(0.03)]), 0.0135); }; })));
    g.add(doll.mesh);
    const nails = new Puppet(Array.from({ length: own * 2 }, () => nail));
    g.add(nails.mesh);
    for (let i = 0; i < rows; i++) if (i < done) doll.put(i, V(0, y(i), z)); else doll.hide(i);
    for (let i = 0; i < own * 2; i++) nails.hide(i);
    // The pile they come from.
    const [pu, pn, pt] = o.pile || [-w / 2 - 0.35, 0.95, 0.5], pile = apart(99 + o.i, () => mesh((b) => { for (let r = 0; r < 4; r++) for (let i = 0; i < 3 - (r > 2); i++) b.box("grain", pick(FRESH), wob(0.05), 0.03 + r * 0.031, (i - 1) * 0.18, 1.5, 0.026, 0.165, 0, wob(0.05)); for (const x of [-0.5, 0.5]) b.box("wood", 0xa88058, x, 0, 0, 0.07, 0.03, 0.56); }));
    pile.position.set(pu, 0, pn); pile.rotation.y = pt;
    g.add(pile);
    const ghost = halo(k, (b) => b.box("plain", 0xffffff, 0, -hi / 2, 0, w - 0.02, hi, 0.03), g), yc = y(done + (own - 1) / 2);
    return {
      weight: own, view: () => before(s, 0.84, yc - 0.02),
      *own() {
        for (let j = 0; j < own; j++) {
          const i = done + j, from = V(0.02, yc - 0.2, 0.36), to = V(0, y(i), z);
          ghost.position.copy(to);
          k.stand(s.at(0, 1.58, 0.84), s.at(0, y(i) - 0.04, 0));
          doll.put(i, from);
          yield* carry(k, { from: { p: s.at(from.x, from.y, from.z), q: s.q.clone().multiply(EU(-0.35, 0, 0.03)) }, to: { p: s.at(to.x, to.y, to.z), q: s.q }, n: s.n, ghost, near: 0.19, lift: 0.1, weight: 0.7, sound: "hand-board",
            put: (p, q) => { doll.put(i, V().copy(p).sub(g.position).applyQuaternion(s.q.clone().invert()), s.q.clone().invert().multiply(q)); }, hold: (p, q) => under(k, p, q, 0.3, s.n, -hi / 2), seat: (p) => { k.puff(p, s.n, 4, 0.7); k.chips(p, s.n, 3, 0.6); } });
          for (const [m, x] of [na, nb].entries()) {
            const n = j * 2 + m, at = V(x, y(i), z + 0.013), rest = (deep, bent) => nails.put(n, V(at.x, at.y, at.z + 0.052 * (1 - deep)), EU(bent * 0.5, 0, 0).multiply(EU(0, bent, 0)));
            rest(0, 0);
            k.stand(s.at(x * 0.5, 1.57, 0.76), s.at(x * 0.72, y(i) - 0.01, 0));
            steady(k, s.at(x - 0.24, y(i) + 0.0, z + 0.013), s.n);
            yield* strike(k, { at: (deep) => s.at(at.x, at.y, at.z + 0.054 * (1 - deep)), axis: V().copy(UP).addScaledVector(s.u, 0.3), front: V().copy(s.n).negate(), show: rest, bend: V().copy(s.u).multiplyScalar(0.05), blow: () => k.chips(s.at(at.x, at.y, at.z + 0.02), s.n, 2, 0.6) });
            k.share((j * 2 + m + 1) / (own * 2));
          }
        }
      },
      *rest() {
        const list = [];
        for (let i = done + own; i < rows; i++) list.push({ at: s.at(((i * 7) % 5 - 2) * 0.22, y(i), z), go: fly(doll, i, V(pu * 0.6, 0.4, 0.8), V(0, y(i), z), EU(-1.2, 0.5, 0.2), I) });
        yield* k.lapse(list, { tool: "hammer", sec: o.sec || 3.3, view: before(s, 1.24, y0 + rows * hi * 0.62, 0.06), front: s.n, also: k.spare() });
      },
      last() { pile.visible = false; },
    };
  },

  // ---------- a thing for the room ----------
  // One of the real things of this level is carried in and set down: he goes along with it. item: its name, n: which one of
  // several, from: how far away from its place it waits: [to the right, towards him]. wall: [height, depth]: what of it hangs on
  // the wall behind it comes when it stands.
  place(k, o) {
    const it = take(k, o.item, o.n), [fu, fo] = o.from || [0.4, 0.8], turn = it.turn, yaw = o.yaw ?? turn, n = V(sin(yaw), 0, cos(yaw)), u = V(cos(yaw), 0, -sin(yaw)), side = abs(cos(yaw)) > 0.5, w = side ? it.size.x : it.size.z, d = side ? it.size.z : it.size.x, h = it.size.y, q = new T.Quaternion().setFromAxisAngle(UP, turn), high = o.high ?? min(h * 0.72, 0.84), far = o.far ?? 0.78 + max(0, w - 1.4) * 0.3 + max(0, h - 1.4) * 0.35, mid = V((it.box.min.x + it.box.max.x) / 2, it.home.y, (it.box.min.z + it.box.max.z) / 2), off = V().copy(mid).sub(it.home), late = o.wall ? behind(it, ...o.wall) : null;
    if (o.parts) steps(it, TESTS[o.parts]);
    it.g.updateMatrixWorld(true);
    const ghost = shape(k, it);
    ghost.position.copy(it.home); ghost.rotation.y = turn;
    const from = V().copy(it.home).addScaledVector(u, fu).addScaledVector(n, fo).addScaledVector(UP, 0.05), eye = (p, t) => V().copy(p).add(off).addScaledVector(n, d / 2 + far).addScaledVector(u, (o.side || 0) - fu * 0.4 * (1 - t)).setY(it.home.y + 1.6), look = (p) => V().copy(p).add(off).lerp(mid, 0.5).addScaledVector(n, d * 0.1).setY(it.home.y + (o.look2 ?? min(1.05, max(0.5, h * 0.66))));
    return {
      weight: 1.4, view: () => ({ p: eye(from, 0), at: look(from), n, via: o.via }),
      *own() {
        it.g.visible = true;
        it.g.scale.set(1, 1, 1);
        yield* carry(k, { from: { p: from, q: q.clone().multiply(Y(o.twist ?? -0.2)) }, to: { p: it.home, q }, n: UP, grip: V().copy(off).setY(high * 0.9), lift: 0, ghost, near: 0.24, above: 6, stiff: 0.3, high: 0.05, sec: 0.24, weight: 1.1, sound: o.sound || "hand-heavy",
          put: (p, r) => { it.g.position.copy(p); it.g.quaternion.copy(r); },
          move: (p) => { const t = clamp(1 - p.distanceTo(it.home) / Math.hypot(fu, fo)); k.stand(eye(p, t), look(p)); },
          hold: (p, r) => { const c = V().copy(off).applyQuaternion(q.clone().invert()).applyQuaternion(r).add(p); beside(k, V(c.x, p.y + high, c.z), o.yaw === undefined ? r : Y(yaw), min(w / 2, o.half ?? 0.42), n, 0, d / 2 - 0.02, "claw"); },
          seat: (p) => { for (const s2 of [-1, 1]) k.puff(V().copy(mid).addScaledVector(u, (s2 * w) / 2).addScaledVector(n, d / 2).setY(p.y + 0.04), UP, 4, 1.1); } });
        it.g.position.copy(it.home); it.g.quaternion.copy(q);
        k.rest(9);
        if (late) { yield* wait(0.12); late(); k.play("hand-hook", 0.8); k.puff(V().copy(mid).setY(it.home.y + 1.4), n, 3, 0.8); }
        yield* wait(0.2);
      },
    };
  },
  // On the wall: a picture, a clock, a shelf. It swings on its nail until it hangs straight.
  hang(k, o) {
    const it = take(k, o.item, o.n), turn = it.turn, s = spot(k, [it.home.x, it.home.z, turn, it.home.y]), q = s.q, mid = V().copy(it.mid), yy = mid.y - it.home.y, w = abs(cos(turn)) > 0.5 ? it.size.x : it.size.z, h = it.size.y;
    // It hangs on a point a little above its middle.
    const pivot = V(0, yy + h * 0.42, 0), pose = (p, r, a = 0) => { const t2 = r.clone().multiply(EU(0, 0, a)), c = pivot.clone().applyQuaternion(r), e = pivot.clone().applyQuaternion(t2); it.g.position.copy(p).add(c).sub(e); it.g.quaternion.copy(t2); };
    it.g.updateMatrixWorld(true);
    const ghost = shape(k, it);
    ghost.position.copy(it.home); ghost.rotation.y = turn;
    return {
      weight: 1, view: () => before(s, o.far ?? max(0.95, w * 0.8), yy - 0.06, o.side || 0),
      *own() {
        const from = V().copy(it.home).addScaledVector(s.n, 0.24).addScaledVector(UP, -0.27).addScaledVector(s.u, 0.17);
        it.g.visible = true;
        yield* carry(k, { from: { p: from, q: q.clone().multiply(EU(-0.3, 0, 0.05)) }, to: { p: it.home, q }, n: s.n, grip: V(0, yy, 0), ghost, near: 0.13, weight: 0.4, sound: o.sound || "hand-hook",
          put: (p, r) => pose(p, r), hold: (p, r) => { const c = V(0, yy, 0).applyQuaternion(r).add(p); beside(k, c, r, min(w / 2, 0.42), s.n, -h * 0.1, 0.02, "edge"); } });
        k.rest(8);
        // It swings, and stays.
        yield* over(0.9, (u, t) => pose(it.home, q, 0.13 * exp(-t * 3.4) * cos(t * 11)));
        pose(it.home, q);
      },
    };
  },
  // The cord of a lamp: one pull, a click, and there is light. lamp: which of the lamps of the room.
  cord(k, o) {
    const l = k.site.lamps[k.lampAt(o.lamp || 0)];
    if (!l) throw new Error("No lamp at " + o.lamp);
    const g = new T.Group(), y0 = l.y - 0.04, y1 = o.y ?? 1.5, [dx, dz] = o.beside || [0.13, 0.02], c = mesh((b) => { b.rod("fabric", 0xe8dcc0, 0, 0, 0, 0, y0 - y1, 0, 0.0035, 5).lathe("*plain", 0xc8502c, [[0, -0.05], [0.012, -0.044], [0.0165, -0.02], [0.009, 0.002], [0, 0.004]], 0, 0, 0, 11); });
    g.add(c); g.position.set(l.x + dx, y1, l.z + dz); k.scene.add(g);
    const turn = o.turn ?? 0, n = V(sin(turn), 0, cos(turn)), at = V().copy(g.position);
    return {
      weight: 0.7, view: () => ({ p: V().copy(at).addScaledVector(n, 0.72).setY(1.7), at: V().copy(at).setY(1.62), n, via: o.via }),
      *own() {
        const h = k.right;
        let d = 0;
        yield* pull(k, { at: V().copy(at).setY(y1 - 0.02), pulls: 1, long: 78, sound: "hand-none", notch: 3,
          step(u, dt, down) { d = 0.1 * u; g.position.y = y1 - d; k.busy(h); h.stiff = 22; const e = V().copy(at).setY(y1 - d - 0.024); h.aim(...around(e, UP, h.elbow, 1, 0.026, 0.03), down ? "tight" : "pinch"); } });
        k.play("hand-click");
        k.buzz(12);
        for (const i of [o.lamp || 0, ...(o.also || [])]) k.kindle(i);
        k.later(0.05, () => k.play("hand-lamp", 0.9));
        yield* over(0.5, (u) => { g.position.y = y1 - 0.1 * (1 - out(u)) * cos(u * 7); });
        g.position.y = y1;
        k.rest(7);
        yield* wait(0.7);
      },
    };
  },
  // The handle of a vice: turned until it holds. at: where it is on the thing, as the thing is drawn.
  vise(k, o) {
    const it = take(k, o.item, o.n, true), at = V(...(o.at || [0.8, 1, 0.56])), q = new T.Quaternion().setFromAxisAngle(UP, it.turn), p0 = at.clone().applyQuaternion(q).add(it.home), n = V(0, 0, 1).applyQuaternion(q), u = V(1, 0, 0).applyQuaternion(q);
    const bar = mesh((b) => { b.rod("*metal", STEEL, 0, 0, -0.1, 0, 0, 0.012, 0.0125, 9).rod("*metal", 0xd8dee1, -0.105, 0, 0, 0.105, 0, 0, 0.0085, 8); for (const x of [-1, 1]) b.ball("*metal", 0xd8dee1, x * 0.107, 0, 0, 0.0135, 0.0135, 0.0135, 9, 6); }), piece = mesh((b) => { b.rod("*metal", 0x6b777e, -0.2, 0, 0, 0.2, 0, 0, 0.0145, 10).box("*metal", IRON, 0.12, -0.024, 0, 0.12, 0.05, 0.03).rod("*metal", 0x23282b, -0.201, 0, 0, -0.199, 0, 0, 0.008, 9); });
    bar.position.copy(p0); bar.quaternion.copy(q); k.scene.add(bar); bar.visible = false;
    piece.position.copy(p0).addScaledVector(n, -0.29).addScaledVector(UP, 0.155); piece.quaternion.copy(q); k.scene.add(piece); piece.visible = false;
    return {
      weight: 1, view: () => ({ p: V().copy(p0).addScaledVector(n, 0.52).addScaledVector(u, -0.16).setY(p0.y + 0.56), at: V().copy(p0).addScaledVector(n, -0.1).addScaledVector(u, -0.06).setY(p0.y + 0.02), n }),
      *own() {
        bar.visible = piece.visible = true;
        const h = k.right, end = V();
        k.busy(k.left);
        k.left.aim(V().copy(piece.position).addScaledVector(u, -0.15).addScaledVector(UP, 0.03), Hand.turn(V().copy(u).addScaledVector(n, -0.7), UP), "claw");
        yield* turning(k, { at: p0, rounds: 1.6, r: 44, step(v) { const a = -v * 1.6 * 2 * P; bar.quaternion.copy(q).multiply(EU(0, 0, a)); bar.position.copy(p0).addScaledVector(n, -0.03 * v); end.set(0.1, 0, 0.01).applyQuaternion(bar.quaternion).add(bar.position); k.busy(h); h.stiff = 24; h.aim(V().copy(end).addScaledVector(n, 0.034), Hand.turn(V().copy(n).negate().addScaledVector(UP, 0.5), V().copy(UP).addScaledVector(n, 0.8)), "pinch"); } });
        k.burst(piece.position, n, 5);
        yield* wait(0.2);
      },
    };
  },
  // ---------- brick on brick ----------
  // The body of a furnace, row upon row: he kneels before it, draws mortar over the last row and sets two bricks into it, the
  // rest grows while the hours fly. item: the furnace, size: [wide, high, deep] of its body, base: where the first row lies, row:
  // the one he works at.
  oven(k, o) {
    const it = take(k, o.item || "furnace"), [w, h, d] = o.size || [1.35, 1.2, 1.15], z0 = o.back ?? -0.1, base = o.base ?? 0.16, hi = 0.08, L = 0.236, B = 0.222, rows = Math.round((h - base) / hi), row = o.row ?? 3, own = o.own || 2, q = new T.Quaternion().setFromAxisAngle(UP, it.turn), g = new T.Group(), n = V(0, 0, 1).applyQuaternion(q), u = V(1, 0, 0).applyQuaternion(q), W = (x, y, z) => V(x, y, z).applyQuaternion(q).add(it.home), front = z0 + d / 2, spots = [];
    g.position.copy(it.home); g.quaternion.copy(q); k.scene.add(g);
    const show = steps(it, OVEN(w, h, d), FLAT(w, h, d)), wide = o.hole ?? 0.3, pit = hearth(wide * 2 - 0.02, base + (row + 1) * hi - 0.004, 0.965, front - 0.004);
    g.add(pit); pit.visible = false; k.hearth = { g: pit, glow: glimmer(pit) }; k.hearth.glow.set(0);
    // Every brick: its place and its turn. The way in for the fire stays open.
    for (let r = 0; r < rows; r++) {
      const y = base + (r + 0.5) * hi - 0.004, odd = r % 2, nx = Math.round(w / L), nd = Math.round(d / L);
      const line = (len, m, put, mid = 0) => { const a = len / m; for (let i = odd ? -1 : 0; i < m; i++) { const lo = max(-len / 2, -len / 2 + (i + (odd ? 0.5 : 0)) * a), hi2 = min(len / 2, -len / 2 + (i + 1 + (odd ? 0.5 : 0)) * a); if (hi2 - lo > 0.05) put(mid + (lo + hi2) / 2, hi2 - lo - 0.013); } }, face = (x, l) => spots.push({ r, side: 0, x, y, z: front - 0.045, a: 0, l }), gap = o.hole ?? 0.3;
      if (r > row && y < 0.98) for (const e of [-1, 1]) line(w / 2 - gap, Math.max(1, Math.round((w / 2 - gap) / L)), face, (e * (w / 2 + gap)) / 2); else line(w, nx, face);
      for (const e of [-1, 1]) line(d - 0.1, nd, (z, l) => spots.push({ r, side: e, x: e * (w / 2 - 0.045), y, z: z0 + z - 0.05, a: E, l }));
    }
    // From the left to the right, row by row, as a mason does it.
    const order = spots.map((v, i) => i).sort((a, b) => spots[a].r - spots[b].r || spots[a].side - spots[b].side || spots[a].x - spots[b].x), mine = order.filter((i) => spots[i].r === row && spots[i].side === 0 && abs(spots[i].x) < L * own * 0.62).slice(0, own), before2 = new Set(order.filter((i) => spots[i].r < row || (spots[i].r === row && (spots[i].side < 0 || (spots[i].side === 0 && spots[i].x < spots[mine[0]].x - 0.01)))));
    const doll = apart(311 + o.i, () => new Puppet(spots.map((v) => { const hex = pick(CLAY), l = v.l, wy = wob(0.03); return (b) => b.soft("concrete", hex, 0, -hi / 2 + 0.006, 0, l, hi - 0.013, 0.1, 0.007, 0, wy * 0.2, 0); }))), qs = spots.map((v) => EU(0, v.a, 0));
    g.add(doll.mesh);
    // Mortar between them, as high as the wall is.
    const bed = mesh((b) => { for (const [x, z, a, c] of [[0, front - 0.048, w - 0.012, 0.084], [-w / 2 + 0.048, z0 - 0.02, 0.084, d - 0.06], [w / 2 - 0.048, z0 - 0.02, 0.084, d - 0.06]]) b.box("concrete", 0xd8d0c2, x, 0, z, a, 1, c); }), hole = mesh((b) => b.box("plain", 0x1a1412, 0, 0.42, front - 0.17, w - 0.24, 0.02, 0.2).box("plain", 0x17110f, 0, base, z0, w - 0.2, 0.02, d - 0.2));
    bed.position.y = base - 0.002; g.add(bed); g.add(hole);
    // The same around the hole, when it is done.
    const joint = mesh((b) => { const lo = base + (row + 1) * hi - 0.004, hi2 = 0.965, gap = o.hole ?? 0.3, z = front - 0.048, wj = w / 2 - gap; b.box("concrete", 0xd8d0c2, 0, base, z, w - 0.012, lo - base, 0.084).box("concrete", 0xd8d0c2, 0, hi2, z, w - 0.012, base + rows * hi - hi2 - 0.006, 0.084); for (const s of [-1, 1]) b.box("concrete", 0xd8d0c2, s * (gap + wj / 2 - 0.004), lo, z, wj - 0.006, hi2 - lo, 0.084).box("concrete", 0xd8d0c2, s * (w / 2 - 0.048), base, z0 - 0.02, 0.084, rows * hi - 0.006, d - 0.06); });
    joint.visible = false; g.add(joint);
    const level = (r) => { bed.scale.y = max(0.01, r * hi - 0.005); };
    level(row);
    spots.forEach((v, i) => { if (before2.has(i)) doll.put(i, V(v.x, v.y, v.z), qs[i]); else doll.hide(i); });
    const y1 = base + row * hi - 0.004, xs = mine.map((i) => spots[i]), xa = xs[0].x - xs[0].l / 2, xb = xs[xs.length - 1].x + xs[xs.length - 1].l / 2, N = 9, lumps = apart(17 + o.i, () => new Puppet(Array.from({ length: N }, () => { const a = wob(0.4), e = rand(); return (b) => b.ball("concrete", 0xe0d8ca, 0, 0, 0, (xb - xa) / N * 0.86, 0.011 + e * 0.004, 0.042, 9, 5).ball("concrete", 0xe8e0d2, a * 0.03, 0.004, wob(0.03), 0.016, 0.012, 0.022, 7, 4); }))), lx = (i) => xa + ((i + 0.5) * (xb - xa)) / N;
    for (let i = 0; i < N; i++) lumps.hide(i);
    g.add(lumps.mesh);
    // The heap of bricks and the tub with mortar.
    const heap = apart(29 + o.i, () => mesh((b) => { for (let r = 0; r < 4; r++) for (let i = 0; i < 4; i++) for (const e of [0, 1]) b.soft("concrete", pick(CLAY), (i - 1.5) * 0.115 + wob(0.01), r * 0.07, (e - 0.5) * 0.25 + wob(0.02), 0.1, 0.067, 0.224, 0.007, 0, wob(0.08)); b.frame(0.52, 0, 0.12, 0, 0.3, 0, () => b.lathe("*metal", 0x59646b, [[0.15, 0], [0.19, 0.17], [0.2, 0.18], [0.175, 0.17], [0, 0.13]], 0, 0, 0, 14).cyl("concrete", 0xe0d8ca, 0, 0.13, 0, 0.17, 0.02, 14)); }));
    heap.position.copy(W(...(o.pile || [1.22, 0, front + 0.42]))).setY(it.home.y); heap.rotation.y = it.turn + 0.3; k.scene.add(heap);
    const ghost = halo(k, (b) => b.box("plain", 0xffffff, 0, -hi / 2, 0, L, hi, 0.1), g);
    return {
      weight: own + 0.6, view: () => ({ p: W(-0.05, 1.12, front + 0.72), at: W(0.02, y1 - 0.02, front - 0.06), n }),
      *own() {
        const bedAt = (i) => W(lx(i), y1 + 0.004, front - 0.045), h = k.right;
        let side = 0;
        // Mortar first.
        k.line(o.first || "Нанесите раствор");
        yield* draw(k, { spots: Array.from({ length: N }, (_, i) => bedAt(i)), n: UP, line: true, reach: 0.05, rest: W(xa - 0.06, y1 + 0.05, front), sound: "hand-trowel", every: 0.13,
          touch: (i) => { lumps.put(i, V(lx(i), y1 + 0.008, front - 0.048)); k.puff(bedAt(i), UP, 1, 0.25, [0.9, 0.88, 0.82]); },
          move: (p, v, down, fast) => { side += ((down ? 0.35 : 0) - side) * 0.2; void fast; const a = V().copy(u).multiplyScalar(-1).addScaledVector(n, -0.55 + side * 0.4), at = V().copy(p).addScaledVector(a.clone().normalize(), -0.2).addScaledVector(UP, 0.056 + (down ? 0 : 0.03)); k.wield(h, "trowel", at, a, V(0, -1, 0).addScaledVector(n, 0.3)); h.stiff = 24; } });
        k.puff(bedAt(4), UP, 3, 0.5, [0.9, 0.88, 0.82]);
        k.share(0.6 / (own + 0.6));
        k.line(o.say2 || "Уложите кирпич");
        for (const [j, i] of mine.entries()) {
          const v = spots[i], from = W(v.x + 0.1, y1 + 0.2, front + 0.26), to = W(v.x, v.y, v.z);
          ghost.position.set(v.x, v.y, v.z);
          yield* carry(k, { from: { p: from, q: q.clone().multiply(EU(0.2, 0.35, 0)) }, to: { p: to, q }, n: UP, lift: 0.05, ghost, near: 0.12, high: 0.03, weight: 0.45, sound: "hand-brick", above: 20,
            put: (p, r) => doll.put(i, V().copy(p).sub(it.home).applyQuaternion(q.clone().invert()), q.clone().invert().multiply(r)),
            hold: (p, r) => { const l = k.left; k.busy(l); l.stiff = 26; l.aim(V().copy(p).addScaledVector(UP, 0.052).addScaledVector(n, 0.012), Hand.turn(V().copy(n).negate().addScaledVector(u, 0.5).applyQuaternion(EU(0, 0, 0)), V(0, 1, 0).addScaledVector(n, 0.25)), "claw"); void r; const at = V().copy(p).addScaledVector(u, 0.26).addScaledVector(n, 0.06).addScaledVector(UP, 0.07); k.wield(k.right, "trowel", at, V().copy(u).multiplyScalar(-0.5).addScaledVector(UP, 0.8), V().copy(n).negate()); },
            seat: () => { for (let e = 0; e < N; e++) if (abs(lx(e) - v.x) < v.l * 0.62) lumps.put(e, V(lx(e), y1 - 0.004, front - 0.03), I, V(1, 0.6, 1.24)); } });
          // Two knocks with the handle, and it sits.
          for (let e = 0; e < 2; e++) {
            const top = V().copy(to).addScaledVector(UP, hi / 2 + 0.002).addScaledVector(u, (e - 0.5) * 0.09), knock = (s2) => k.wield(k.right, "trowel", V().copy(top).addScaledVector(UP, 0.075 + 0.07 * s2).addScaledVector(n, 0.012), V(0, 1, 0).addScaledVector(n, 0.2 + s2 * 0.5), V().copy(n).negate());
            k.right.stiff = 34;
            yield* over(0.09, (t) => knock(out(t)));
            yield* over(0.055, (t) => knock(1 - t * t));
            k.play("hand-tap", 0.9); k.jolt(0.2, UP); k.buzz(6);
            doll.put(i, V(v.x, v.y - 0.0015 * e, v.z), I);
          }
          k.right.stiff = 14;
          k.share((0.6 + j + 1) / (own + 0.6));
        }
      },
      *rest() {
        const left = order.filter((i) => !before2.has(i) && !mine.includes(i)), list = left.map((i) => { const v = spots[i], from = V(0.9 + wob(0.2), 0.2, front + 0.5), go = fly(doll, i, from, V(v.x, v.y, v.z), EU(0.4, 1, 0.3), qs[i], 0.4); return { at: W(v.x, v.y, v.z), go: (t) => { go(t); if (t > 0.5) level(max(row, v.r + (v.side > 0 ? 1 : 0.4))); } }; });
        list.stone = true;
        level(row + 0.5);
        yield* k.lapse(list, { sec: o.sec || 3.8, view: { p: W(-0.16, 1.62, front + 1.02), at: W(0, 0.86, front - 0.05) }, tool: "trowel", front: n, also: k.spare() });
        level(rows);
        bed.visible = hole.visible = false; pit.visible = joint.visible = true;
        lumps.mesh.visible = false;
        it.g.visible = true;
        show(0);
      },
      last() { heap.visible = false; },
      show,
    };
  },
  // A part of a thing that stands there already: a hood, a door, a pipe. what: how it is drawn, see BITS, at: its place on the
  // thing, step: which step of the thing it becomes, bolts: he turns so many of them, at these places.
  part(k, o) {
    const it = take(k, o.item, o.n, true), q = new T.Quaternion().setFromAxisAngle(UP, it.turn), [bit, half, hold, shift = 0] = BITS[o.what], W = (x, y, z) => V(x, y, z).applyQuaternion(q).add(it.home), n = V(0, 0, 1).applyQuaternion(q), g = mesh(bit), to = W(...o.at), r1 = q.clone().multiply(EU(0, o.at[3] || 0, 0)), ghost = halo(k, bit), up = o.on === "top";
    k.scene.add(g); g.visible = false;
    ghost.position.copy(to); ghost.quaternion.copy(r1);
    const [fx, fy, fz] = o.from || [0.15, -0.35, 0.5];
    return {
      weight: 1 + (o.bolts?.length || 0) * 0.6, view: () => ({ p: W(o.at[0] * 0.5 + (o.side || 0), 1.62, o.at[2] + (o.far ?? 1.05)), at: W(o.at[0] * 0.8, o.look ?? o.at[1], o.at[2]), n }),
      *own() {
        g.visible = true;
        yield* carry(k, { from: { p: W(o.at[0] + fx, o.at[1] + fy, o.at[2] + fz), q: r1.clone().multiply(EU(-0.15, 0.2, 0.05)) }, to: { p: to, q: r1 }, n, hop: up ? UP : null, grip: V(shift, o.mid ?? 0, 0).applyQuaternion(r1), lift: 0.1, ghost, near: 0.2, stiff: 0.6, high: up ? 0.12 : 0.05, weight: 0.8, sound: o.sound || "hand-sheet",
          put: (p, r) => { g.position.copy(p); g.quaternion.copy(r); }, hold: (p, r) => { const c = V(shift, o.mid2 ?? o.mid ?? 0, 0).applyQuaternion(r).add(p); if (hold === "under") under(k, c, r, half, n, o.low || 0); else beside(k, c, r, half, n, o.lift2 || 0, 0.02, hold || "claw"); }, seat: (p) => { k.puff(p, n, 5, 0.9); if (o.seat) it.show?.(o.seat); } });
        k.rest(9);
        for (const [j, b] of (o.bolts || []).entries()) {
          const at = W(...b), c = mesh((v) => v.cyl("*metal", 0xd8dee1, 0, -0.006, 0, 0.017, 0.012, 6, 0.017, E).cyl("*metal", 0x8c979c, 0, -0.012, 0, 0.0085, 0.024, 9, 0.0085, E)), turn = V();
          c.position.copy(at); c.quaternion.copy(q); k.scene.add(c);
          k.line(o.tight || "Затяните болт");
          k.stand(V().copy(at).addScaledVector(n, 0.62).addScaledVector(UP, 0.28).addScaledVector(V(1, 0, 0).applyQuaternion(q), -0.1), V().copy(at).addScaledVector(UP, -0.02));
          yield* turning(k, { at, rounds: 1.05, r: 50, sound: "hand-notch", step(u) {
            // The wrench goes a third of a turn, is put on again, and goes on.
            const a = u * 1.05 * 2 * P, w = (a % 1.3) / 1.3, an = 0.75 - w * 1.3;
            c.quaternion.copy(q).multiply(EU(0, 0, -a)); c.position.copy(at).addScaledVector(n, 0.016 * (1 - u));
            turn.set(sin(an), cos(an), 0).applyQuaternion(q);
            k.wield(k.right, "wrench", V().copy(c.position).addScaledVector(turn, -0.185).addScaledVector(n, 0.004), turn, V(cos(an), -sin(an), 0).applyQuaternion(q)); k.right.stiff = 26;
            steady(k, V().copy(at).addScaledVector(V(-1, 0, 0).applyQuaternion(q), 0.2).addScaledVector(UP, 0.02), n);
          } });
          k.burst(at, n, 4);
          k.share((1 + (j + 1) * 0.6) / (1 + o.bolts.length * 0.6));
          k.rest(9);
        }
        // A blade runs, to see whether it does.
        if (o.spin) { k.play("handsaw", 0.7); let a = 0; yield* over(1.5, (u) => { a += k.dt * 26 * sin(min(1, u * 1.1) * P); g.quaternion.copy(r1).multiply(EU(0, 0, -a)); if (Math.random() < 0.3) k.chips(W(o.at[0], o.at[1] + 0.3, o.at[2]), n, 1, 0.8); }); }
        // A door swings on its hinge, to see whether it does.
        if (o.swing) { k.play("hand-squeak"); k.stand(W(o.at[0] * 0.4, 1.5, o.at[2] + 1.15), W(o.at[0] * 0.3, o.look ?? o.at[1], o.at[2])); yield* over(0.95, (u) => { g.quaternion.copy(q).multiply(EU(0, (o.at[3] || 0) + o.swing * (1 - (1 - u) ** 3 * cos(u * 4)), 0)); }); }
        yield* wait(0.15);
      },
      end() { g.visible = false; it.g.visible = true; it.show?.(o.step || 0); },
    };
  },
  // The first fire: a match is struck, and what lies in there begins to glow. at: where the fire is on the thing.
  kindle(k, o) {
    const it = take(k, o.item, o.n, true), q = new T.Quaternion().setFromAxisAngle(UP, it.turn), W = (x, y, z) => V(x, y, z).applyQuaternion(q).add(it.home), n = V(0, 0, 1).applyQuaternion(q), u = V(1, 0, 0).applyQuaternion(q), at = W(...o.at), f = [[0, 0, 1], [-0.12, -0.08, 0.8], [0.13, -0.06, 0.86]].map(([x, z, v]) => { const q2 = flames(0.44 * (o.big || 1) * v, 0.5 * (o.big || 1) * v); q2.g.position.set(x, 0, z); return q2; }), all = new T.Group(), light = { p: V().copy(at).addScaledVector(n, 0.62).addScaledVector(UP, 0.12), hex: 0xff8434, power: o.power || 15, far: o.far2 || 7, u: 0 }, tip = flames(0.05, 0.085), glows = [it.glow, k.hearth?.glow].filter(Boolean);
    f.forEach((q2) => all.add(q2.g));
    // A furnace that he has not built brick by brick has a real hearth all the same. hearth: [its body, half the hole, from, to].
    if (o.hearth) { const [[bw, bh, bd], gap, y0, y1] = o.hearth, body = shell(bw, bh, bd, -0.1, gap, y0, y1), pit = hearth(gap * 2 - 0.02, y0, y1, bd / 2 - 0.1); if (!it.show) { const flat = FLAT(bw, bh, bd); steps(it, OVEN(bw, bh, bd), (...a) => flat(...a) || o.never?.(...a)); } if (!o.late) it.show(3); it.g.add(body, pit); glows.push(glimmer(pit)); }
    let burn = 0, want = 0, lit = 0, blow = 0;
    glows.forEach((v) => v.set(0));
    all.position.copy(at).addScaledVector(UP, -0.02); all.quaternion.copy(q); k.scene.add(all, tip.g);
    f.forEach((v) => v.set(0, 0)); tip.set(0, 0);
    (k.glows ??= []).push(light);
    (k.alive ??= []).push((t, dt) => {
      burn += (want - burn) * (1 - exp(-dt * 1.7)); blow *= exp(-dt * 2.2);
      const live = burn * (0.86 + 0.09 * sin(t * 11) + 0.07 * sin(t * 17.3)) + blow * 0.5;
      glows.forEach((v) => v.set(min(1, burn * (0.8 + 0.12 * sin(t * 5.3)) + blow * 0.3) * (o.dim || 1))); light.u = live; f.forEach((v, i) => v.set(burn * (0.72 + 0.1 * sin(t * 3.1 + i * 2) + blow * 0.5), t + i * 1.7)); tip.set(lit * 0.9, t);
      if (burn > 0.2 && Math.random() < dt * (3 + blow * 40)) k.ember(V().copy(at).addScaledVector(n, 0.1), 0.8 + blow);
      if (burn > 0.3 && Math.random() < dt * 1.6) k.play("hand-crackle", 0.5);
    });
    k.fire = { hue: (v) => f.forEach((q2) => q2.hue(v)), set: (v) => { want = v; }, blow: (v) => { blow = max(blow, v); }, now: (v) => { want = burn = v; } };
    return {
      weight: 1, view: () => ({ p: W(o.at[0] - 0.12 + (o.side || 0), o.eye ?? 1.2, o.at[2] + (o.far ?? 0.95)), at: W(o.at[0], o.at[1] + 0.02, o.at[2]), n }),
      *own() {
        const h = k.right, a = o.far ? V().copy(k.eye.p).lerp(at, 0.5 / k.eye.p.distanceTo(at)).addScaledVector(UP, -0.06) : W(o.at[0] - 0.02, o.at[1] + 0.16, o.at[2] + 0.42), box = mesh((b) => b.box("grain", 0xc89a58, 0, -0.02, 0, 0.11, 0.04, 0.016).box("plain", 0x5a3226, 0, 0.0195, 0, 0.108, 0.002, 0.015).box("plain", 0xb8342a, 0, -0.014, 0.0085, 0.07, 0.026, 0.001)), pose = (p, tilt = 0) => { k.wield(h, "match", p, V().copy(u).multiplyScalar(-0.85).addScaledVector(UP, 0.35 + tilt), V().copy(n).negate(), "pinch", 0.05, 0.05); h.stiff = 26; };
        box.position.copy(a).addScaledVector(UP, -0.026); box.quaternion.copy(q).multiply(EU(0.5, 0, 0)); k.scene.add(box);
        k.busy(k.left); k.left.stiff = 12;
        k.left.aim(V().copy(a).addScaledVector(u, -0.07).addScaledVector(UP, -0.04).addScaledVector(n, 0.02), Hand.turn(V().copy(u).addScaledVector(n, -0.6).addScaledVector(UP, 0.3), V(0, -0.5, 0).addScaledVector(n, 0.9)), "pinch");
        const line2 = Array.from({ length: 5 }, (_, i) => V().copy(a).addScaledVector(u, -0.055 + i * 0.03));
        if (!o.quiet) yield* draw(k, { spots: line2, n: V().copy(n).addScaledVector(UP, 0.6).normalize(), reach: 0.035, enough: 0.9, rest: V().copy(line2[0]).addScaledVector(UP, 0.02), sound: "hand-none", touch: () => { if (Math.random() < 0.5) k.burst(line2[2], UP, 2, "hot", 0.4); }, move: (p) => pose(V().copy(p).addScaledVector(u, 0.045).addScaledVector(UP, 0.012)) });
        // It burns.
        k.play("hand-match"); k.buzz(12);
        const p0 = V().copy(line2[4]).addScaledVector(u, 0.05), p1 = V().copy(at).addScaledVector(n, 0.12).addScaledVector(UP, 0.03), p = V();
        k.burst(p0, UP, 10, "hot", 0.7);
        lit = 1;
        const head = () => tip.g.position.copy(k.tool("match").position).add(V(0, 0.045, 0).applyQuaternion(k.tool("match").quaternion)).add(V(0, -0.012, 0));
        yield* over(0.5, () => { pose(p0, 0.2); head(); });
        box.visible = false; k.rest(9); k.busy(h);
        yield* over(0.75, (t) => { p.lerpVectors(p0, p1, ease(t)); p.y += 0.05 * sin(t * P); pose(p, 0.1); head(); });
        k.play("hand-fire");
        want = o.half ? 0.55 : 1; lit = 0;
        for (let i = 0; i < 14; i++) k.ember(at, 1);
        k.jolt(0.2, n);
        k.rest(6);
        yield* over(0.9, (t) => k.stand(W(o.at[0] - 0.1 + (o.side || 0), (o.eye ?? 1.2) + 0.1 * t, o.at[2] + (o.far ?? 0.95) + 0.25 * ease(t)), at));
      },
      last() { want = 1; },
    };
  },
  // Bellows: he presses them down, they breathe in by themselves, and the fire answers. at: the middle of the upper board on the
  // thing, high: how far it goes.
  bellows(k, o) {
    const it = take(k, o.item, o.n, true), q = new T.Quaternion().setFromAxisAngle(UP, it.turn), W = (x, y, z) => V(x, y, z).applyQuaternion(q).add(it.home), n = V(0, 0, 1).applyQuaternion(q), u = V(1, 0, 0).applyQuaternion(q), [x, y, z] = o.at, times = o.times || 3, high = o.high || 0.17;
    const top = mesh((b) => b.box("wood", 0xe0bc88, 0, 0, 0, 0.46, 0.05, 0.62).rod("grain", 0x9a6a42, 0, 0.06, 0.2, 0, 0.06, 0.38, 0.016, 8).box("*metal", IRON, 0, 0.045, 0.2, 0.05, 0.03, 0.05)), bag = mesh((b) => { for (let i = 0; i < 4; i++) b.soft("fabric", i % 2 ? 0x8a5236 : 0x6e3e2a, 0, i * 0.25, 0, 0.4 - (i % 2) * 0.03, 0.27, 0.52 - (i % 2) * 0.03, 0.03); });
    top.quaternion.copy(q); bag.quaternion.copy(q); bag.position.copy(W(x, y - high - 0.05, z)); top.position.copy(W(x, y, z)); k.scene.add(top, bag); top.visible = bag.visible = false;
    let gap = 1;
    const put = () => { top.position.copy(W(x, y - high * (1 - gap), z)); bag.scale.y = max(0.12, (high * gap + 0.05)); };
    return {
      weight: 1, view: () => ({ p: W(x * 0.86, 1.36, z + 0.94), at: W(x * 0.9, y - 0.02, z + 0.02), n }),
      *own() {
        top.visible = bag.visible = true;
        put();
        let last = 0;
        yield* pull(k, { at: W(x, y + 0.03, z + 0.1), pulls: times, long: 82, notch: 1, sound: "hand-none", grab: "hand-none",
          step(v, dt, down, hand) { const goal = down ? 1 - hand : 1; gap += (goal - gap) * (1 - exp(-dt * (down ? 22 : 7))); put(); if (down && hand > 0.5 && last <= 0.5) { k.play("hand-bellows"); k.fire?.blow(1); k.fire?.set(0.6 + 0.4 * v); k.jolt(0.35, UP); k.buzz(10); } last = down ? hand : 0;
            for (const h of [k.right, k.left]) { k.busy(h); h.stiff = 24; h.aim(V().copy(top.position).addScaledVector(u, h.side * 0.1).addScaledVector(n, 0.12).addScaledVector(UP, 0.05), Hand.turn(V().copy(n).negate().addScaledVector(u, h.side * -0.3).addScaledVector(UP, -0.1), UP), "flat"); } } });
        k.fire?.set(1); k.fire?.blow(1);
        k.play("hand-fire", 0.9);
        yield* over(0.6, (t) => { gap = clamp(gap + 0.04); put(); void t; });
        gap = 1; put();
        k.rest(7);
        yield* wait(0.5);
      },
      end() { top.visible = bag.visible = false; },
    };
  },
  // A board with hooks, and what hangs on it: own: so many by his own hand.
  hooks(k, o) {
    const s = spot(k, o.on, 0.002 + wallAt(k.site.W, ...o.on)), g = s.group(), list = o.list || ["pistol", "rifle", "shotgun", "crossbow"], own = o.own || 2, w = o.w || 0.42 * list.length + 0.2, y = o.y ?? 1.5, step = (w - 0.24) / max(1, list.length - 1), x = (i) => -w / 2 + 0.12 + i * step;
    g.add(mesh((b) => { b.box("grain", 0x8a5a38, 0, y, 0.014, w, 0.12, 0.028).box("grain", 0x6a4630, 0, y - 0.012, 0.012, w + 0.03, 0.012, 0.03).box("grain", 0x6a4630, 0, y + 0.12, 0.012, w + 0.03, 0.012, 0.03); list.forEach((_, i) => b.rod("*metal", 0xd0a040, x(i), y + 0.06, 0.02, x(i), y + 0.056, 0.075, 0.0055, 7).rod("*metal", 0xd0a040, x(i), y + 0.056, 0.075, x(i), y + 0.084, 0.085, 0.0055, 7)); }));
    const guns = list.map((name) => { const m = o.tools ? tool(name) : item(name).mesh(), first = new T.Box3().setFromObject(m).getSize(V());
      // Its broad side looks to him.
      m.visible = true;
      if (first.x < first.z) m.rotation.y = E;
      const box = new T.Box3().setFromObject(m), c = box.getCenter(V()), size = box.getSize(V()), wrap = new T.Group(), a = new T.Group(); m.position.sub(c); a.add(m); const long = max(size.x, size.y, size.z); a.scale.setScalar((o.long?.[name] ?? min(0.62, { pistol: 0.24, smg: 0.44, zipgun: 0.24 }[name] || 0.6)) / long); wrap.add(a); wrap.userData.half = (size.y * a.scale.y) / 2; wrap.visible = false; g.add(wrap); return wrap; });
    const hung = (i) => V(x(i), y + 0.05 - guns[i].userData.half, 0.06);
    const ghosts = guns.map((q, i) => { const c = q.clone(true); c.traverse((m) => { if (m.isMesh) { m.material = null; m.geometry = m.geometry.clone(); } }); halo(k, (b) => b.box("plain", 0, 0, 0, 0, 0.001, 0.001, 0.001), c); c.traverse((m) => { if (m.isMesh) { m.material = k.gold; m.castShadow = false; m.renderOrder = 6; } }); c.position.copy(hung(i)); c.visible = false; g.add(c); return c; });
    return {
      weight: own * 0.9, view: () => before(s, 0.92, y - 0.12, x(0) * 0.35),
      *own() {
        for (let i = 0; i < own; i++) {
          const to = hung(i), from = V(x(i) * 0.6, y - 0.56, 0.4), q = s.q;
          guns[i].visible = true;
          k.stand(s.at(x(i) * 0.5, 1.6, 0.86), s.at(x(i) * 0.75, y - 0.14, 0));
          yield* carry(k, { from: { p: s.at(from.x, from.y, from.z), q: q.clone().multiply(EU(-0.4, 0, 0.3)) }, to: { p: s.at(to.x, to.y, to.z), q }, n: s.n, ghost: ghosts[i], near: 0.16, weight: 0.35, sound: "hand-hook", put: (p, r) => { guns[i].position.copy(p).sub(g.position).applyQuaternion(q.clone().invert()); guns[i].quaternion.copy(q.clone().invert().multiply(r)); }, hold: (p, r) => beside(k, p, r, 0.13, s.n, -0.03, 0.03, "claw") });
          k.rest(9);
          const at = guns[i].position.clone();
          yield* over(0.42, (u, t) => { const a = 0.16 * exp(-t * 5) * cos(t * 15); guns[i].rotation.set(0, 0, a); guns[i].position.set(at.x + 0.2 * sin(a), at.y, at.z); });
          guns[i].rotation.set(0, 0, 0); guns[i].position.copy(at);
          k.share((i + 1) / own);
        }
        // The others he hangs up without a second look.
        for (let i = own; i < list.length; i++) { const to = hung(i); guns[i].visible = true; k.busy(k.right); yield* over(0.2, (u) => { guns[i].position.set(to.x, to.y - 0.3 * (1 - ease(u)), to.z + 0.24 * (1 - ease(u))); k.right.aim(s.at(guns[i].position.x + 0.05, guns[i].position.y - 0.03, guns[i].position.z + 0.05), Hand.turn(V().copy(s.n).negate(), V().copy(s.u).addScaledVector(UP, 0.6)), "claw"); }); k.play("hand-hook", 0.8); k.jolt(0.2, s.n); }
        k.rest(8);
      },
    };
  },
};

// What of a furnace comes when: the hood and the pipe, the open door, what stands around it. Its body is built of bricks here, and
// the fire has a real hearth, so the flat ones are not needed.
const OVEN = (w, h, d) => [(x, y, z) => y > h + 0.08 && z < d / 2 - 0.2, (x, y, z) => z > d / 2 - 0.13 && abs(x) < w * 0.85 && y > 0.17, (x) => abs(x) > w / 2 + 0.11];
// Of other things: the round blade of the saw bench comes last.
const TESTS = { saw: [(x, y, z) => abs(z) < 0.05 && y > 0.45 && y < 1.22 && abs(x) < 0.4] };
const FLAT = (w, h, d) => (x, y, z, q) => (q.x > w * 0.9 && q.y > h * 0.8) || (z > d / 2 - 0.13 && y > 0.17 && y < 1.05 && abs(x) < w * 0.2 && q.x > 0.2) || (y < 0.3 && q.y < 0.12 && z > d / 2 && q.x < 0.2);
// The hole for the fire: dark brick around it, an iron frame, a bed of coal. Everything that glows in it is lit by kindle().
function hearth(w, y0, y1, front, deep = 0.55) {
  return mesh((b) => {
    const h = y1 - y0, dark = 0x7a5444, z = front - deep / 2;
    b.box("brick", dark, -w / 2 - 0.03, y0, z, 0.06, h, deep).box("brick", dark, w / 2 + 0.03, y0, z, 0.06, h, deep).box("brick", 0x5a3a2e, 0, y0 - 0.05, front - deep, w + 0.1, h + 0.1, 0.05).box("brick", dark, 0, y1, z, w + 0.1, 0.05, deep).box("brick", 0x4a322a, 0, y0 - 0.05, z, w + 0.1, 0.05, deep);
    for (const s of [-1, 1]) b.soft("*metal", IRON, s * (w / 2 + 0.028), y0 - 0.05, front + 0.012, 0.058, h + 0.1, 0.05, 0.008);
    b.soft("*metal", IRON, 0, y1 - 0.012, front + 0.012, w + 0.16, 0.06, 0.056, 0.008).soft("*metal", IRON, 0, y0 - 0.05, front + 0.02, w + 0.16, 0.05, 0.08, 0.008);
    apart(501, () => { for (let i = 0; i < 46; i++) { const a = wob(w * 0.86), c = front - 0.1 - rand() * (deep - 0.2), hot = i % 3 === 0, r = 0.032 + rand() * 0.028; b.ball(hot ? "!plain" : "plain", hot ? pick([0xff6a1c, 0xe0480c, 0xffa040]) : pick([0x2a2422, 0x1c1816, 0x3a302c]), a, y0 + 0.015 + rand() * 0.06 + (hot ? 0.012 : 0), c, r, r * 0.72, r, 6, 4); } });
  });
}
// The brick body of a furnace with a hole in its front.
const shell = (w, h, d, z0, gap, y0, y1) => mesh((b) => { const hex = 0xe4ccc0, z = z0 + d / 2 - 0.12, side2 = (w - gap * 2) / 2; for (const s of [-1, 1]) b.box("brick", hex, s * (gap + side2 / 2), y0, z, side2, y1 - y0, 0.24).box("brick", hex, s * (w / 2 - 0.09), 0, z0 - 0.12, 0.18, h, d - 0.24); b.box("brick", hex, 0, 0, z, w, y0, 0.24).box("brick", hex, 0, y1, z, w, h - y1, 0.24); });
// Parts that are carried by hand: how they are drawn, how far apart his hands are, how they hold.
const BITS = {
  hood: [(b) => b.lathe("*metal", 0xb8703c, [[0.702, 0], [0.27, 0.5], [0.216, 0.52], [0, 0.52]], 0, 0, 0, 4, 0, P / 4), 0.44, "claw"],
  pipe: [(b) => b.cyl("*metal", 0x59646b, 0, 0, 0, 0.172, 0.9, 14).ring("*metal", 0x8c979c, 0, 0.88, 0, 0.176, 0.012, 0, 0, 0, 14, 5), 0.19, "claw"],
  sawblade: [(b) => { b.cyl("*plain", 0xc4ced3, 0, -0.009, 0, 0.318, 0.018, 40, 0.318, E); for (let i = 0; i < 24; i++) { const a = (i / 24) * 2 * P; b.box("*plain", 0xc4ced3, cos(a) * 0.324, sin(a) * 0.324 - 0.014, 0, 0.046, 0.028, 0.017, 0, 0, a + 0.7); } b.cyl("*plain", 0xb8342a, 0, -0.012, 0, 0.12, 0.034, 20, 0.12, E); }, 0.3, "claw"],
  // Its hinge is where it is drawn around.
  ovendoor: [(b) => b.box("*metal", 0x59646b, -0.28, 0, 0, 0.56, 0.66, 0.05).box("*metal", 0x6d797f, -0.28, 0.06, 0.027, 0.44, 0.54, 0.012).box("*metal", 0xe0ac3c, -0.5, 0.32, 0.04, 0.04, 0.12, 0.05).box("*metal", IRON, -0.06, 0.1, 0.03, 0.16, 0.05, 0.02).box("*metal", IRON, -0.06, 0.5, 0.03, 0.16, 0.05, 0.02), 0.26, "edge", -0.28],
};
// A thing in several steps: tests say for the middle of every box of it to which step it belongs, the first one that fits. What
// fits nowhere is there from the beginning. Returns show(n): so many steps of it are seen.
// never: what of it is not drawn at all, because something finer stands in its place here.
export function steps(it, tests, never) {
  const m = it.g.children.find((q) => q.isMesh && (q.userData.type === "solid" || q.userData.type === "tall")), p = m.geometry.attributes.position, i = m.geometry.index, a = i.array.slice(), sets = Array.from({ length: tests.length + 1 }, () => []);
  for (const [from, to] of it.prims) {
    if (to <= from) continue;
    const lo = V(9, 9, 9), hi = V(-9, -9, -9);
    for (let t = from; t < to; t++) { v3.fromBufferAttribute(p, a[t]); lo.min(v3); hi.max(v3); }
    const size = V().copy(hi).sub(lo), c = lo.add(hi).multiplyScalar(0.5);
    if (never?.(c.x, c.y, c.z, size)) continue;
    const set = sets[1 + tests.findIndex((f) => f(c.x, c.y, c.z))];
    for (let t = from; t < to; t++) set.push(a[t]);
  }
  let n = 0;
  const ends = sets.map((q) => { i.array.set(q, n); return (n += q.length); });
  i.needsUpdate = true;
  // What is no box, a picture or glass, comes with the last step.
  const others = it.g.children.filter((q) => q !== m), show = (it.show = (k2) => { it.steps = max(it.steps || 0, k2); m.geometry.setDrawRange(0, ends[it.steps]); for (const q of others) q.visible = it.steps >= tests.length; });
  show(0);
  return show;
}
const v3 = V();
// Takes away what of a thing hangs on the wall behind it, and gives it back later: everything higher than y and further back than z.
const behind = (it, y, z) => { const show = steps(it, [(a, b, c) => b > y && c < z]); return () => show(1); };
// Takes one of the things of the room for this chore. there: it stands there by then, another chore has brought it.
function take(k, name, n = 0, there) {
  const list = k.site.items.filter((q) => q.name === name), it = list[n];
  if (!it) throw new Error("Nothing called " + name + " in " + k.id + " " + k.level + ", only " + k.site.items.map((q) => q.name).join(", "));
  if (!there) it.used = true; else if (!it.used) { it.used = true; k.keep.push(it); }
  return it;
}
// Another file takes a furnace apart with it.
export const apartOven = (it, [w, h, d]) => { if (!it.show) steps(it, OVEN(w, h, d), FLAT(w, h, d)); };
export { glimmer, flames, clamp, span, hypot, press, draw, taps, facing, min, E, Y, CLAY, GOLD, IRON };
