// What is done in a room: boards on a wall, bricks with mortar between them, a bench that is carried in, a picture on its nail,
// the cord of a lamp. Every chore gets its place and its measures from scripts.js, shows from the beginning what is missing
// there, lets him do a few pieces himself (own), and does the rest while the hours fly (rest). The gestures: deeds.js.
import * as T from "three";
import { Batch } from "./batch.js";
import { apart, rand } from "./dice.js";
import { item } from "./models.js";
import { Hand, Puppet, V, against, around } from "./palms.js";
import { clamp, carry, draw, ease, facing, out, over, press, pull, span, strike, taps, turning, wait } from "./deeds.js";
import { flames, glimmer, wallAt } from "./worksite.js";

const P = Math.PI, E = P / 2, { sin, cos, max, min, abs, hypot, exp } = Math, UP = V(0, 1, 0), I = new T.Quaternion(), FRESH = [0xf2cf98, 0xe8bf84, 0xf6daa8, 0xe2b478, 0xeec68c], pick = (a) => a[Math.floor(rand() * a.length)], wob = (v) => (rand() - 0.5) * v;
const CLAY = [0xc8674a, 0xb85a40, 0xd47a58, 0xa84e38, 0xc26048, 0xcc7050], GOLD = 0xffc65a, IRON = 0x3b444a, STEEL = 0xb9c3c8;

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
        yield* k.lapse(list, { sec: o.sec || 3.3, view: before(s, 1.24, y0 + rows * hi * 0.62, 0.06), front: s.n, also: k.spare() });
      },
      last() { pile.visible = false; },
    };
  },

  // ---------- a thing for the room ----------
  // One of the real things of this level is carried in and set down: he goes along with it. item: its name, n: which one of
  // several, from: how far away from its place it waits: [to the right, towards him]. wall: [height, depth]: what of it hangs on
  // the wall behind it comes when it stands.
  place(k, o) {
    const it = take(k, o.item, o.n), [fu, fo] = o.from || [0.4, 0.8], turn = it.turn, n = V(sin(turn), 0, cos(turn)), u = V(cos(turn), 0, -sin(turn)), side = abs(cos(turn)) > 0.5, w = side ? it.size.x : it.size.z, d = side ? it.size.z : it.size.x, h = it.size.y, q = new T.Quaternion().setFromAxisAngle(UP, turn), high = o.high ?? min(h * 0.72, 0.84), far = o.far ?? 0.78 + max(0, w - 1.4) * 0.3 + max(0, h - 1.4) * 0.35, mid = V((it.box.min.x + it.box.max.x) / 2, it.home.y, (it.box.min.z + it.box.max.z) / 2), off = V().copy(mid).sub(it.home), late = o.wall ? behind(it, ...o.wall) : null;
    const ghost = halo(k, (b) => k.site.draw(o.item, b, { ...it.q, ...o.look }));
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
          hold: (p, r) => { const c = V().copy(off).applyQuaternion(q.clone().invert()).applyQuaternion(r).add(p); beside(k, V(c.x, p.y + high, c.z), r, min(w / 2, o.half ?? 0.42), n, 0, d / 2 - 0.02, "claw"); },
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
    const ghost = halo(k, (b) => k.site.draw(o.item, b, { ...it.q }));
    ghost.position.copy(it.home); ghost.rotation.y = turn;
    return {
      weight: 1, view: () => before(s, o.far ?? max(0.95, w * 0.8), yy - 0.06, o.side || 0),
      *own() {
        const from = V().copy(it.home).addScaledVector(s.n, 0.34).addScaledVector(UP, -0.36).addScaledVector(s.u, 0.05);
        it.g.visible = true;
        yield* carry(k, { from: { p: from, q: q.clone().multiply(EU(-0.3, 0, 0.05)) }, to: { p: it.home, q }, n: s.n, plane: s.at(0, yy, 0.1), ghost, near: 0.17, weight: 0.4, sound: o.sound || "hand-hook",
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
    const l = k.site.lamps[o.lamp || 0], g = new T.Group(), y0 = l.y - 0.04, y1 = o.y ?? 1.5, [dx, dz] = o.beside || [0.13, 0.02], c = mesh((b) => { b.rod("fabric", 0xe8dcc0, 0, 0, 0, 0, y0 - y1, 0, 0.0035, 5).lathe("*plain", 0xc8502c, [[0, -0.05], [0.012, -0.044], [0.0165, -0.02], [0.009, 0.002], [0, 0.004]], 0, 0, 0, 11); });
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
  // A board with hooks, and what hangs on it: own: so many by his own hand.
  hooks(k, o) {
    const s = spot(k, o.on, 0.002 + wallAt(k.site.W, ...o.on)), g = s.group(), list = o.list || ["pistol", "rifle", "shotgun", "crossbow"], own = o.own || 2, w = o.w || 0.42 * list.length + 0.2, y = o.y ?? 1.5, step = (w - 0.24) / max(1, list.length - 1), x = (i) => -w / 2 + 0.12 + i * step;
    g.add(mesh((b) => { b.box("grain", 0x8a5a38, 0, y, 0.014, w, 0.12, 0.028).box("grain", 0x6a4630, 0, y - 0.012, 0.012, w + 0.03, 0.012, 0.03).box("grain", 0x6a4630, 0, y + 0.12, 0.012, w + 0.03, 0.012, 0.03); list.forEach((_, i) => b.rod("*metal", 0xd0a040, x(i), y + 0.06, 0.02, x(i), y + 0.056, 0.075, 0.0055, 7).rod("*metal", 0xd0a040, x(i), y + 0.056, 0.075, x(i), y + 0.084, 0.085, 0.0055, 7)); }));
    const guns = list.map((name) => { const m = item(name).mesh(), box = new T.Box3().setFromObject(m), c = box.getCenter(V()), size = box.getSize(V()), wrap = new T.Group(), a = new T.Group(); m.position.sub(c); a.add(m); const long = max(size.x, size.y, size.z); a.scale.setScalar((o.long?.[name] ?? min(0.62, { pistol: 0.24, smg: 0.44, zipgun: 0.24 }[name] || 0.6)) / long); wrap.add(a); wrap.userData.half = (size.y / long) * (o.long?.[name] ?? 0.6) / 2; wrap.visible = false; g.add(wrap); return wrap; });
    const hung = (i) => { const h = new T.Box3().setFromObject(guns[i].children[0]); void h; return V(x(i), y - (o.drop ?? 0.2), 0.06); };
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

// Takes away what of a thing hangs on the wall behind it, and gives it back later: everything higher than y and further back than z.
function behind(it, y, z) {
  const back = [];
  it.g.traverse((m) => {
    if (!m.isMesh) return;
    const p = m.geometry.attributes.position, i = m.geometry.index, a = i.array, keep = [], late = [];
    for (let t = 0; t < i.count; t += 3) { const on = [a[t], a[t + 1], a[t + 2]].every((v) => p.getY(v) > y && p.getZ(v) < z); (on ? late : keep).push(a[t], a[t + 1], a[t + 2]); }
    if (!late.length) return;
    a.set(keep); a.set(late, keep.length); i.needsUpdate = true;
    m.geometry.setDrawRange(0, keep.length);
    back.push(() => m.geometry.setDrawRange(0, Infinity));
  });
  return () => back.forEach((f) => f());
}
// Takes one of the things of the room for this chore. there: it stands there by then, another chore has brought it.
function take(k, name, n = 0, there) {
  const list = k.site.items.filter((q) => q.name === name), it = list[n];
  if (!it) throw new Error("Nothing called " + name + " in " + k.id + " " + k.level + ", only " + k.site.items.map((q) => q.name).join(", "));
  if (!there) it.used = true;
  return it;
}
export { glimmer, flames, clamp, span, hypot, press, draw, taps, facing, min, E, Y, CLAY, GOLD, IRON };
