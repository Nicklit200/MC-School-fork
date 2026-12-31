// Work that is a movement of its own: a rope with something heavy on it, the saw, the plane, a door that is hung, glass that is
// wiped until one sees through it, whitewash, spade, seed and water, a switch, a ladder, the anvil. More chores for scripts.js, made
// of the gestures in deeds.js.
import * as T from "three";
import { apart, rand } from "./dice.js";
import { Hand, Puppet, V, against, around } from "./palms.js";
import { carry, clamp, draw, ease, out, over, past, press, pull, strike, taps, wait } from "./deeds.js";
import { topOfHouse } from "./wings.js";
import { hen } from "./beds.js";
import { DRAW, EU, fasten, frame, grasp, halo2, lightOf, mesh } from "./layers.js";

const P = Math.PI, E = P / 2, { sin, cos, max, min, abs, exp } = Math, UP = V(0, 1, 0), pick = (a) => a[Math.floor(rand() * a.length)], wob = (v) => (rand() - 0.5) * v, IRON = 0x3b444a, FRESH = [0xf2cf98, 0xe8bf84, 0xf6daa8, 0xe2b478];

// ---------- a skin that can be taken off or put on ----------
// A thin sheet before a wall with a picture of its own: rub(a, b, r) takes away what covers it there, or paints it. From 0 to 1 over
// its width and height.
function skin(k, w, h, fill, basic) {
  const c = document.createElement("canvas"), x = c.getContext("2d"), S = 180;
  c.width = Math.round(w * S); c.height = Math.round(h * S);
  fill?.(x, c.width, c.height);
  const t = new T.CanvasTexture(c), m = new T.Mesh(new T.PlaneGeometry(w, h), new (basic ? T.MeshBasicMaterial : T.MeshStandardMaterial)({ map: t, transparent: true, depthWrite: false, ...(basic ? {} : { roughness: 0.95 }), polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
  t.colorSpace = T.SRGBColorSpace;
  m.userData.own = true; m.receiveShadow = !basic; m.renderOrder = 2;
  k.junk.push(t);
  return {
    m, w: c.width, h: c.height, S,
    // A stroke of a brush with bristles: many thin lines beside each other. off: it takes away.
    stroke(a0, b0, a1, b1, r, { off = false, hex = "#f3ecdc", hair = 1 } = {}) {
      const X = (v) => (v / w + 0.5) * c.width, Y = (v) => (0.5 - v / h) * c.height, R = r * S, dx = X(a1) - X(a0), dy = Y(b1) - Y(b0), l = Math.hypot(dx, dy) || 1, nx = -dy / l, ny = dx / l, n = hair ? 15 : 1;
      x.globalCompositeOperation = off ? "destination-out" : "source-over";
      x.strokeStyle = hex; x.lineCap = "round";
      for (let i = 0; i < n; i++) { const o = n > 1 ? (i / (n - 1) - 0.5) * 2 * R : 0; x.globalAlpha = n > 1 ? 0.35 + 0.6 * abs(sin(i * 12.9 + a0 * 7)) : 1; x.lineWidth = n > 1 ? (R * 2.6) / n : R * 2; x.beginPath(); x.moveTo(X(a0) + nx * o, Y(b0) + ny * o); x.lineTo(X(a1) + nx * o + 0.01, Y(b1) + ny * o); x.stroke(); }
      x.globalAlpha = 1;
      t.needsUpdate = true;
    },
    fill(hex) { x.globalCompositeOperation = "source-over"; x.fillStyle = hex; x.fillRect(0, 0, c.width, c.height); t.needsUpdate = true; },
    clear() { x.clearRect(0, 0, c.width, c.height); t.needsUpdate = true; },
  };
}

// What of a field lies on the glass, where his thumb can get to: the rest of it goes by itself.
const onGlass = (k, list) => { const ok = list.filter((p) => { const [x, y] = k.pixels(p); return x > 44 && x < innerWidth - 44 && y > 46 && y < innerHeight - 36 && (x < innerWidth - 92 || y > 86); }); return ok.length > 5 ? ok : list; };
export const LABOURS = {
  // ---------- rope ----------
  // Something heavy goes up on a rope: he pulls it hand over hand. what, size: how it is drawn, or item: a thing of the room. at: where
  // it ends, low: so far below it begins, [side, far] where he stands, rope: how far to the side of him it hangs. fix: what holds it then.
  hoist(k, o) {
    const F = frame(k, { free: true, ...o, item: undefined }), [a, b, c = 0, ry = 0] = o.at, [w, h] = o.size || [2.6, 0.18], it = o.item ? k.site.items.filter((q) => q.name === o.item)[o.n || 0] : null, g = it ? it.g : new T.Group(), low = o.low ?? 1.5, top = F.at(a, b + (o.reel ?? 0.75), c), q = F.q.clone().multiply(EU(0, ry, 0)), glow = o.glow ? lightOf(k, g, o.glow) : null;
    if (it) it.used = true;
    // Until then it is missing there.
    if (o.into) { const m = k.site.items.find((q) => q.name === o.into.item); if (!m) throw new Error("Nothing called " + o.into.item); if (!m.used) { m.used = true; k.keep.push(m); } if (o.into.child !== undefined) m.g.children.at(o.into.child).visible = false; if (o.into.part) m.g.userData[o.into.item][o.into.part].visible = false; if (o.into.oven) k.oven(m, o.into.oven); }
    if (!it && o.into?.part) { const m = k.site.items.find((q) => q.name === o.into.item), c = m.g.userData[o.into.item][o.into.part].clone(); c.position.set(0, 0, 0); c.visible = true; g.add(c); k.scene.add(g); }
    else if (!it) { const parts = o.what === "chandelier" ? CHANDELIER : o.what === "hood" ? (v) => v.lathe("*plain", 0xb8703c, [[(o.wide || 0.7), 0], [(o.wide || 0.7) * 0.385, 0.5], [(o.wide || 0.7) * 0.31, 0.52], [0, 0.52]], 0, 0, 0, 4, 0, P / 4) : (v) => DRAW[o.what || "beam"](v, w, h, { hex: o.hex, thick2: o.thick2 }, 0); g.add(mesh(parts)); k.scene.add(g); }
    if (it?.part) it.g.visible = true;
    // What it lies on, if there is nothing there.
    if (o.posts) k.scene.add(mesh((v) => { v.at(0, 0); const y = k.site.W.floorAt(F.org.x, F.org.z, 0); for (const e of [-1, 1]) { const p = F.at(a + e * w * 0.42, b, c); v.box("grain", o.posts === true ? 0x8a5c3a : o.posts, p.x, y, p.z, 0.17, p.y - h / 2 - y, 0.17).box("rock", 0xb8b0a4, p.x, y, p.z, 0.3, 0.1, 0.3); } }));
    const lines = new Puppet([(v) => v.rod("fabric", 0xd8c49a, 0, 0, 0, 0, 1, 0, 0.009, 7), (v) => v.rod("fabric", 0xd8c49a, 0, 0, 0, 0, 1, 0, 0.009, 7), (v) => { v.rod("fabric", 0xe0cca0, 0, 0, 0, 0, 1, 0, 0.0125, 8); for (let i = 0; i < 22; i++) v.box("fabric", 0xa88a5c, 0, i / 22, 0, 0.027, 0.012, 0.027, 0, i * 0.4); }, (v) => v.cyl("*metal", 0x59646b, 0, -0.025, 0, 0.075, 0.05, 18, 0.075, 0, 0, E).cyl("*metal", 0xd0a040, 0, -0.035, 0, 0.02, 0.07, 10, 0.02, 0, 0, E).box("*metal", IRON, 0, 0.02, 0, 0.03, 0.16, 0.03), (v) => { for (let i = 0; i < 4; i++) v.ring("fabric", 0xd8c49a, wob(0.04), 0.014 + i * 0.02, wob(0.04), 0.15 - i * 0.012, 0.0115, 0, 0, 0, 18, 6); }]);
    k.scene.add(lines.mesh); k.drops.push(() => lines.dispose());
    const he = F.view({ look: [a, b - low * 0.55], c: o.c ?? 0, far: o.far ?? 1.5, side: o.side || 0, eye: o.eye }), hand = V().copy(he.p).addScaledVector(F.h, -0.46).addScaledVector(F.u, o.rope ?? 0.17), y0 = (o.ground ?? k.site.W.floorAt(he.p.x, he.p.z, o.l || 0)), M = new T.Matrix4(), Y = V(), X = V(), Z = V(), eyelets = [-1, 1].map((s) => s * (o.span ?? w * 0.36));
    const cord = (i, p, r, shift = 0) => { const l = max(0.01, p.distanceTo(r)); Y.copy(r).sub(p).divideScalar(l); X.set(1, 0, 0).addScaledVector(Y, -Y.x).normalize(); Z.crossVectors(X, Y); lines.set(i, M.makeBasis(X, V().copy(Y).multiplyScalar(l), Z).setPosition(V().copy(p).addScaledVector(Y, shift))); };
    let now = 0, run = 0;
    const pose = (u, sway = 0) => {
      now = u;
      const y = b - low * (1 - u), p = F.at(a, y, c), t = q.clone().multiply(EU(sway * 0.02, sway * 0.03, sway * 0.025));
      if (it) { g.position.copy(it.home).addScaledVector(UP, -low * (1 - u)); } else { g.position.copy(p); g.quaternion.copy(t); }
      const lift = it ? it.size.y : h / 2;
      eyelets.forEach((s, i) => cord(i, V(s, lift * (it ? 1 : 1), 0).applyQuaternion(t).add(it ? V().copy(p) : p), top));
      cord(2, V().copy(hand).setY(y0), top, (run % (1 / 22)) * -3);
      lines.set(3, M.makeRotationFromQuaternion(F.q).setPosition(top)); lines.set(4, M.makeTranslation(hand.x + 0.05, y0, hand.z));
    };
    if (it) { g.visible = true; g.scale.set(1, 1, 1); k.keep = [...(k.keep || []), it]; }
    pose(0);
    // Without a roof there is no rope yet.
    if (o.late) { lines.mesh.visible = false; if (!it) g.visible = false; }
    const n2 = 1 + (o.fix?.at.length || 0);
    return {
      weight: 1.1 + (o.fix?.at.length || 0) * 0.45, view: () => he, begin() { lines.mesh.visible = g.visible = true; },
      *own() {
        let sway = 0, was = 0, half = 0;
        for (const e of [k.right, k.left]) { k.busy(e); e.stiff = 24; }
        yield* pull(k, { at: V().copy(hand).setY(1.42 + y0), pulls: o.pulls || 3, long: 100, notch: 3, sound: o.chain ? "hand-chain" : "hand-rope", grab: "hand-lift",
          step(u, dt, down, part) {
            sway += ((u - was) * 60 - sway) * min(1, dt * 5); run += max(0, u - was) * low; was = u; half += ((down ? part : 0) - half) * (1 - exp(-dt * (down ? 24 : 9)));
            pose(ease(clamp(u)) * 0.4 + clamp(u) * 0.6, clamp(sway, -1.5, 1.5) + 0.4 * sin(k.clock() * 2.1) * (1 - u));
            for (const [e, d] of [[k.right, 0.16], [k.left, -0.1]]) e.aim(...around(V().copy(hand).setY(y0 + 1.5 + d - 0.5 * half), UP, e.elbow, e.side, 0.028, 0.03), "tight");
            if (!past.on) k.stand(V().copy(he.p).setY(he.p.y - 0.1 * half), V().copy(F.at(a, b - low * (1 - u) * 0.75 - 0.2, c)));
          } });
        pose(1);
        k.play(o.sound || "hand-heavy"); k.jolt(0.5, UP); k.buzz(18); k.puff(F.at(a, b, c), UP, 6, 1.1);
        k.share(1 / n2);
        k.rest(8);
        // From the rope it goes over to its real place, and is a part of the thing that stands there.
        if (o.into) { const e = o.into, m = k.site.items.find((q) => q.name === e.item), p0 = g.position.clone(), q0 = g.quaternion.clone(), qm = new T.Quaternion().setFromAxisAngle(UP, m.turn), p1 = V(...e.to).applyQuaternion(qm).add(m.home), q1 = qm.clone().multiply(EU(0, e.ry || 0, 0)); lines.mesh.visible = false; yield* over(0.7, (u) => { const v = ease(u); g.position.lerpVectors(p0, p1, v).addScaledVector(UP, 0.12 * sin(u * P)); g.quaternion.slerpQuaternions(q0, q1, v); }); if (e.child !== undefined) m.g.children.at(e.child).visible = true; if (e.part) m.g.userData[e.item][e.part].visible = true; if (e.step) m.show?.(e.step); g.visible = false; k.play(o.sound || "hand-heavy"); k.jolt(0.6, UP); k.buzz(18); k.puff(p1, UP, 6, 1.1); }
        if (o.fix) { lines.mesh.visible = o.keepRope || false; for (const [j, at] of o.fix.at.entries()) { if (!j && o.fix.say) k.line(o.fix.say); const w2 = F.view({ look: at, eye: 1.6, ...(o.fix.view || {}) }); k.stand(w2.p, w2.at); yield* wait(0.35); yield* fasten(k, F, o.fix.by, at, o.fix); k.share((2 + j) / n2); k.rest(9); } }
        if (glow) { k.play("hand-click"); yield* over(0.4, (u) => glow(u)); k.play("hand-lamp"); }
        yield* wait(0.4);
      },
      end() { lines.mesh.visible = false; },
    };
  },

  // ---------- the saw ----------
  // A board on a trestle, a line across it: he saws as long as his finger lies there, and the end falls off.
  saw(k, o) {
    const F = frame(k, { free: true, ...o }), y = 0.78, cut = 0.2, L = 1.5, W = o.log ? 0.2 : 0.22, H = o.log ? 0.2 : 0.045, g = F.group();
    const round = (b, l, x) => { b.frame(x, y + H / 2, 0, 0, 0, 0, () => { b.rod("bark", 0xe8b890, -l / 2, 0, 0, l / 2, 0, 0, W / 2, 12); for (const s of [-1, 1]) b.cyl("plain", 0xf4d8a4, s * (l / 2 + 0.001), -0.003, 0, W / 2 - 0.012, 0.006, 14, W / 2 - 0.012, 0, 0, E).cyl("plain", 0xd8a868, s * (l / 2 + 0.003), -0.003, 0, W / 4, 0.006, 12, W / 4, 0, 0, E); }); }, flat = (b, l, x) => b.box("grain", 0xf0cc94, x, y, 0, l, H, W);
    g.add(mesh((b) => { for (const x of [-0.42, 0.02]) { for (const s of [-1, 1]) b.bar("wood", 0xb88c5c, x, 0, s * 0.27, x, y + 0.02, s * -0.05, 0.055, 0.05); b.box("wood", 0xc89c68, x, 0.26, 0, 0.05, 0.05, 0.42); } b.box("wood", 0xc89c68, -0.2, y - 0.09, 0, 0.7, 0.07, 0.06); (o.log ? round : flat)(b, L / 2 + cut, -L / 2 + (L / 2 + cut) / 2); if (!o.log) b.box("plain", 0x5a3a24, cut - 0.004, y + H, 0, 0.0035, 0.0008, W); }));
    const end = new T.Group(), l2 = L / 2 - cut - 0.006, dust = apart(41, () => mesh((b) => { for (let i = 0; i < 9; i++) b.ball("plain", pick([0xf0d8a4, 0xe4c488]), wob(0.18), 0.006, wob(0.2), 0.05 + rand() * 0.05, 0.016, 0.05, 7, 3); }));
    end.add(mesh((b) => { b.frame(-(cut + 0.006 + l2 / 2), 0, 0, 0, 0, 0, () => (o.log ? round : flat)(b, l2, cut + 0.006 + l2 / 2)); }));
    end.position.set(cut + 0.006 + l2 / 2, 0, 0); g.add(end); dust.position.set(cut, 0.01, 0.05); dust.scale.setScalar(0.01); g.add(dust);
    return {
      weight: o.times ? 1.6 : 1.2, view: () => F.view({ look: [cut * 0.5, y], far: 0.62, side: -0.06, eye: 1.52 }),
      *own() {
        const dir = V().copy(F.h).negate().multiplyScalar(0.8).addScaledVector(UP, -0.6).normalize(), up = V().copy(UP).multiplyScalar(0.8).addScaledVector(F.h, -0.6), at = V();
        let ph = 0, deep = 0, dirWas = 1;
        const pose = () => { at.copy(F.at(cut + 0.002, y + H - deep * (H + 0.012), 0)).addScaledVector(dir, -(0.37 + 0.14 * sin(ph))).addScaledVector(up, 0.062); k.wield(k.right, "saw", at, up, dir); k.right.stiff = 30; };
        k.busy(k.left); k.left.stiff = 14;
        k.left.aim(F.at(cut - 0.2, y + H + 0.02, 0.02), Hand.turn(V().copy(F.h).negate().addScaledVector(F.u, 0.35), UP), o.log ? "claw" : "flat");
        yield* press(k, { at: () => F.at(cut, y + H, 0), sec: o.sec || 1.9, step(u, dt, down) {
          deep = u;
          if (down) { ph += dt * 13; const s = cos(ph) > 0 ? 1 : -1; if (s !== dirWas) { dirWas = s; k.play("hand-saw", 0.9, s < 0 ? 1 : 0); k.buzz(6); k.jolt(0.1, dir); } if (Math.random() < dt * 34) k.chips(F.at(cut, y + H * (1 - u), 0.02), V().copy(UP).multiplyScalar(-0.6), 1, 0.3); if (Math.random() < dt * 9) k.puff(F.at(cut, y - 0.02, 0.03), UP, 1, 0.3, [0.95, 0.84, 0.6]); }
          dust.scale.setScalar(0.05 + u); pose(); } });
        k.play("hand-crack"); k.buzz(16); k.jolt(0.5, UP); k.rest(10);
        const p0 = end.position.clone();
        yield* over(0.62, (u, t) => { const f = min(1, t / 0.4); end.position.set(p0.x + 0.12 * f, p0.y - (y - H / 2 + 0.01) * f * f, p0.z + 0.05 * f); end.rotation.set(0.3 * f, 0.4 * f, -0.7 * sin(min(1, t / 0.4) * P * 0.5) * (f < 1 ? 1 : 0.02)); });
        end.rotation.set(0, 0.4, 0); end.position.y = -(y - 0.004);
        k.puff(F.at(cut + 0.4, 0.05, 0.05), UP, 5, 0.8);
        yield* wait(0.2);
      },
      last() { g.visible = o.stay !== false; },
    };
  },
  // The plane goes over a rough board, curls fly off, and it is smooth.
  plane(k, o) {
    const F = frame(k, { free: true, ...o }), [a, b, c = 0] = o.at || [0, 0.95, 0.1], L = o.long || 1.2, N = 9, g = F.group(), curls = [];
    g.add(mesh((v) => { v.box("grain", 0xf4d6a0, a, b - 0.045, c, L, 0.043, 0.2); if (o.stand) for (const x of [-L * 0.32, L * 0.32]) { for (const s of [-1, 1]) for (const e of [-1, 1]) v.bar("wood", 0xc09868, a + x + e * 0.1, 0, c + s * 0.24, a + x, b - 0.12, c + s * 0.06, 0.05, 0.045); v.box("wood", 0xd0a878, a + x, b - 0.12, c, 0.09, 0.075, 0.46); } }));
    const rough = new Puppet(Array.from({ length: N }, (_, i) => (v) => v.box("wood", [0xc8a680, 0xb89670, 0xd0b088][i % 3], 0, -0.0015, 0, L / N + 0.001, 0.003, 0.2)));
    for (let i = 0; i < N; i++) rough.put(i, V(a - L / 2 + ((i + 0.5) * L) / N, b, c));
    g.add(rough.mesh);
    const roll = apart(47, () => new Puppet(Array.from({ length: 12 }, () => { const n = 9, r = 0.017 + rand() * 0.012, w = 0.03 + rand() * 0.02, hex = pick(FRESH); return (v) => { for (let i = 0; i < n; i++) { const t = i * 0.72, q = r * (1 - i * 0.06); v.box("grain", hex, cos(t) * q, sin(t) * q, 0, 0.0018, r * 0.72, w, 0, 0, t); } }; })));
    for (let i = 0; i < 12; i++) roll.hide(i);
    k.scene.add(roll.mesh); k.drops.push(() => { rough.dispose(); roll.dispose(); });
    (k.alive ??= []).push((t, dt) => { for (const q of curls) { if (q.down) continue; q.v.y -= 5.5 * dt; q.p.addScaledVector(q.v, dt); q.r += dt * q.w; if (q.p.y < F.base + 0.03) { q.p.y = F.base + 0.025; q.down = true; } roll.put(q.i, q.p, EU(q.r, q.r * 0.7, 0)); } });
    return {
      weight: 1.1, view: () => F.view({ look: [a, b - 0.02], far: c + 0.62, eye: 1.5 }),
      *own() {
        for (let turn = 0; turn < (o.times || 1); turn++) {
          const spots = Array.from({ length: N }, (_, i) => F.at(a + L / 2 - ((i + 0.5) * L) / N, b + 0.004, c)), t = k.tool("plane"), q = new T.Quaternion(), way = V().copy(F.u).negate(), pos = V();
          q.setFromRotationMatrix(new T.Matrix4().makeBasis(V().crossVectors(UP, V().copy(way).negate()), UP, V().copy(way).negate()));
          let last = 0;
          yield* draw(k, { spots, n: UP, line: true, reach: 0.075, rest: V().copy(spots[0]).addScaledVector(F.u, 0.04), sound: "hand-plane", every: 0.3,
            touch: (i, p, still) => { rough.hide(N - 1 - i); if (still || past.on) return; const e = { i: last++ % 12, p: V().copy(spots[i]).addScaledVector(UP, 0.08), v: V((Math.random() - 0.5) * 0.7, 0.9 + Math.random() * 0.6, (Math.random() - 0.5) * 0.4).addScaledVector(F.h, 0.4), r: 0, w: 5 + Math.random() * 6, down: false }; const old = curls.findIndex((v) => v.i === e.i); if (old >= 0) curls.splice(old, 1); curls.push(e); },
            move: (p) => { pos.copy(p).addScaledVector(UP, -0.002); k.show(t, k.right, pos, q); k.busy(k.right); k.right.stiff = 24; k.right.aim(V().copy(pos).addScaledVector(way, -0.085).addScaledVector(UP, 0.1), Hand.turn(V().copy(way).addScaledVector(UP, -0.35), V().copy(UP).addScaledVector(F.h, 0.3)), "claw"); k.busy(k.left); k.left.stiff = 24; k.left.aim(V().copy(pos).addScaledVector(way, 0.1).addScaledVector(UP, 0.115), Hand.turn(V().copy(way).multiplyScalar(0.5).addScaledVector(F.h, -0.8), UP), "claw"); } });
          k.jolt(0.2, way); k.share((turn + 1) / (o.times || 1));
        }
        k.puff(F.at(a, b + 0.05, c), UP, 5, 0.8, [0.96, 0.88, 0.7]);
        k.rest(8);
        yield* wait(0.25);
      },
    };
  },

  // ---------- a door ----------
  // One of the doors of the house is hung on its hinges, two blows, and it swings. door: [x, z] where it is.
  leaf(k, o) {
    const d = k.site.W.doors.slice().sort((a, b) => Math.hypot(a.x - o.door[0], a.z - o.door[1]) - Math.hypot(b.x - o.door[0], b.z - o.door[1]))[0], l = d.leaves[o.k || 0], g = l.g, turn = o.turn ?? l.home, wide = d.w, open = o.open ?? 1.35, home = g.position.clone(), F = frame(k, { free: true, on: [d.x, d.z, o.from2 ?? d.turn, d.y] }), side = l.side < 0 ? 1 : -1, q1 = new T.Quaternion().setFromAxisAngle(UP, l.home + open * side * (o.way || 1)), mid = V(wide / 2, 1.02, 0);
    void turn;
    g.visible = false;
    const ghost = halo2(k, (b) => b.box("plain", 0xffffff, wide / 2, 0.03, 0, wide, 2.05, 0.06)), pins = [1.72, 0.42], pin = pins.map((y) => { const m = mesh((b) => b.cyl("*metal", IRON, 0, -0.06, 0, 0.022, 0.12, 12).cyl("*metal", 0xd0a040, 0, 0.055, 0, 0.026, 0.016, 12)); m.visible = false; k.scene.add(m); return { m, y }; });
    ghost.position.copy(home); ghost.quaternion.copy(q1);
    const at = V().copy(mid).applyQuaternion(q1).add(home), n = V(0, 0, 1).applyQuaternion(q1), sgn = V().copy(k.start || F.at(0, 0, 1.4)).sub(at).dot(n) > 0 ? 1 : -1, look = V().copy(n).multiplyScalar(sgn);
    return {
      weight: 1.7, view: () => ({ p: V().copy(at).addScaledVector(look, 1.32).setY(home.y + 1.6), at: V().copy(at).setY(home.y + 1.12), n: look }),
      *own() {
        g.visible = true;
        const from = V().copy(home).addScaledVector(look, 0.42).addScaledVector(V(1, 0, 0).applyQuaternion(q1), 0.34 * (o.way2 || 1)).addScaledVector(UP, 0.05);
        yield* carry(k, { from: { p: from, q: q1.clone().multiply(EU(0, 0.16, 0.02)) }, to: { p: home, q: q1 }, n: look, grip: V().copy(mid).applyQuaternion(q1), ghost, near: 0.24, lift: 0.1, weight: 0.9, stiff: 0.25, sound: "hand-wood", above: 6,
          put: (p, q) => { g.position.copy(p); g.quaternion.copy(q); }, hold: (p, q) => { for (const e of [k.right, k.left]) { const s = sgn * e.side, x = V(wide / 2 + s * (wide / 2 - 0.1), 1.05 + (e.side > 0 ? 0.12 : -0.05), sgn * 0.04).applyQuaternion(q).add(p); k.busy(e); e.stiff = 24; e.aim(...against(x, look, V().copy(UP).addScaledVector(V(s, 0, 0).applyQuaternion(q), -0.4), 0.022), "flat"); } } });
        k.share(0.5); k.rest(9);
        for (const [j, { m, y }] of pin.entries()) {
          if (!j) k.line(o.say || "Вбейте петлю");
          const p = V().copy(home).setY(home.y + y), out2 = V(0.02, 0, sgn * 0.045).applyQuaternion(q1);
          m.visible = true;
          k.stand(V().copy(p).addScaledVector(look, 0.78).addScaledVector(V(1, 0, 0).applyQuaternion(q1), 0.16).setY(home.y + (j ? 1.12 : 1.64)), V().copy(p).addScaledVector(V(1, 0, 0).applyQuaternion(q1), 0.08));
          yield* wait(0.25);
          const show = (deep) => m.position.copy(p).add(out2).addScaledVector(UP, 0.075 * (1 - deep));
          show(0);
          yield* strike(k, { tool: "hammer", at: (deep) => V().copy(p).add(out2).addScaledVector(UP, 0.075 * (1 - deep) + 0.072), axis: V().copy(look).negate().addScaledVector(V(1, 0, 0).applyQuaternion(q1), 0.3 * sgn), front: V(0, -1, 0), show, blows: 2, swing: 1 });
          k.share(0.5 + 0.25 * (j + 1)); k.rest(9);
        }
        // It swings shut and comes to rest.
        k.play("door", 0.8);
        k.stand(V().copy(at).addScaledVector(look, 1.55).setY(home.y + 1.6), V().copy(at).setY(home.y + 1.2));
        const q0 = q1.clone(), q2 = new T.Quaternion().setFromAxisAngle(UP, l.home + (o.rest ?? 0.0) * side);
        yield* over(1, (u) => { g.quaternion.slerpQuaternions(q0, q2, 1 - (1 - u) ** 2.2); });
        k.play("hand-wood", 0.7); k.jolt(0.3, look);
        yield* wait(0.2);
      },
      end() { pin.forEach((v) => (v.m.visible = false)); },
    };
  },
  // ---------- glass ----------
  // A pane is set into its frame and wiped until one sees through it. size: [w, h].
  pane(k, o) {
    const F = frame(k, o), [w, h] = o.size, [a, b, c = 0.02] = o.at, g = mesh((v) => { v.glass(0, -h / 2, 0, w, h, 0, 0xd8f0f4, 0.2); for (const s of [-1, 1]) v.box("grain", o.hex ?? 0xf0e6d2, s * (w / 2 + 0.02), -h / 2 - 0.02, 0, 0.045, h + 0.08, 0.05).box("grain", o.hex ?? 0xf0e6d2, 0, s > 0 ? h / 2 : -h / 2 - 0.045, 0, w + 0.085, 0.045, 0.05); }), film = skin(k, w, h, (x, W, H) => { x.fillStyle = "rgba(236,230,214,0.62)"; x.fillRect(0, 0, W, H); for (let i = 0; i < 90; i++) { x.fillStyle = i % 2 ? "rgba(250,246,236,0.16)" : "rgba(168,150,124,0.14)"; x.beginPath(); x.ellipse(Math.random() * W, Math.random() * H, 8 + Math.random() * 38, 5 + Math.random() * 16, Math.random() * 3, 0, 7); x.fill(); } }, true), wrap = new T.Group(), to = F.at(a, b, c), ghost = halo2(k, (v) => v.box("plain", 0xffffff, 0, -h / 2, 0, w, h, 0.02));
    film.m.position.z = 0.008; film.m.renderOrder = 6; wrap.add(g, film.m); wrap.visible = false; k.scene.add(wrap);
    ghost.position.copy(to); ghost.quaternion.copy(F.q);
    const cols = max(3, Math.round(w / 0.24)), rows = max(2, Math.round(h / 0.24)), cells = [];
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) cells.push([(((j % 2 ? cols - 1 - i : i) + 0.5) / cols - 0.5) * w, (0.5 - (j + 0.5) / rows) * h]);
    return {
      weight: 1.7, view: () => F.view({ look: [a, b - 0.04], far: o.far ?? max(0.92, w * 0.6), ...o.view }),
      *own() {
        wrap.visible = true;
        yield* carry(k, { from: { p: F.at(a + 0.1, b - 0.3, c + 0.42), q: F.q.clone().multiply(EU(-0.24, 0.16, 0.03)) }, to: { p: to, q: F.q }, n: F.n, ghost, near: 0.2, weight: 0.4, sound: "hand-glass", stiff: 0.4, put: (p, q) => { wrap.position.copy(p); wrap.quaternion.copy(q); }, hold: (p, q) => grasp(k, "sides", F, p, q, min(w, 0.95), h, 0.04) });
        k.share(0.45); k.rest(9);
        k.line(o.say || "Протрите стекло");
        const spots = onGlass(k, cells.map(([x, y]) => F.at(a + x, b + y, c + 0.02))), at = V(), prev = [null, null], turns = spots.filter((p, i) => !i || i === spots.length - 1 || abs(p.y - spots[i - 1].y) > 0.02 || abs(p.y - spots[i + 1].y) > 0.02).slice(0, 4);
        yield* draw(k, { spots, n: F.n, reach: max(w / cols, h / rows) * 0.62, enough: 0.72, sound: "hand-squeak", every: 0.22, rest: F.at(a, b - h * 0.2, c + 0.08), path: turns,
          touch: () => {}, move: (p, u, down) => { const l = F.local(p), x = l.x - a, y = l.y - b; if (down && prev[0] !== null) film.stroke(prev[0], prev[1], x, y, 0.1, { off: true, hair: 0 }); prev[0] = down ? x : null; prev[1] = y; at.copy(p).addScaledVector(F.n, 0.02); k.show(k.tool("rag"), k.right, at, F.q); k.busy(k.right); k.right.stiff = 26; k.right.aim(...against(V().copy(at).addScaledVector(F.n, 0.012), F.n, V(-0.35, 1, 0).applyQuaternion(F.q), 0.02), "flat"); } });
        // The rest of it he wipes in one go.
        yield* over(0.35, (u) => { film.m.material.opacity = 1 - u; });
        film.m.visible = false; k.rest(8);
        k.play("hand-glass", 0.5); k.burst(F.at(a + w * 0.25, b + h * 0.25, c + 0.03), F.n, 8, "white", 0.5);
        yield* wait(0.3);
      },
    };
  },
  // Whitewash: the brush goes over the wall. on: a wall, at: the middle of the field, size: [w, h], hex: the colour.
  paint(k, o) {
    const F = frame(k, o), [w, h] = o.size || [1.5, 1], [a, b] = o.at || [0, 1.35], hex = o.color || "#f2ead8", coat = skin(k, w, h), cols = Math.round(w / 0.25), rows = Math.round(h / 0.3), spots = [], cells = [];
    coat.m.position.copy(F.at(a, b, 0.006)); coat.m.quaternion.copy(F.q); k.scene.add(coat.m);
    // Down one strip and up the next.
    for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) { const x = ((i + 0.5) / cols - 0.5) * w, y = (0.5 - ((i % 2 ? rows - 1 - j : j) + 0.5) / rows) * h; cells.push([x, y]); spots.push(F.at(a + x, b + y, 0.012)); }
    const mine = Math.ceil(spots.length * (o.part || 0.45)), tub = mesh((v) => v.lathe("*metal", 0x8c979c, [[0.12, 0], [0.155, 0.24], [0.16, 0.25], [0.14, 0.24], [0, 0.2]], 0, 0, 0, 16).cyl("*plain", o.wet ?? 0xf4eee0, 0, 0.19, 0, 0.142, 0.012, 16));
    tub.position.copy(F.at(a + w * 0.45, 0, 0.6)).setY(F.base); k.scene.add(tub);
    return {
      weight: 1.2, view: () => F.view({ look: [a - w * 0.18, b], far: 0.9, ...o.view }),
      *own() {
        const prev = [null, null], q = V();
        yield* draw(k, { spots: spots.slice(0, mine), n: F.n, reach: 0.15, enough: 0.86, sound: "hand-brush", every: 0.24, rest: V().copy(spots[0]).addScaledVector(F.n, 0.05), path: [spots[0], spots[rows - 1], spots[rows], spots[min(spots.length - 1, rows * 2 - 1)]],
          touch: () => {}, move: (p, u, down, fast) => { const l = F.local(p), x = l.x - a, y = l.y - b; if (down && prev[0] !== null) coat.stroke(prev[0], prev[1], x, y, 0.13, { hex }); prev[0] = down ? x : null; prev[1] = y; const lean = clamp(fast * 0.2, 0, 0.5), ax = V().copy(UP).addScaledVector(F.n, -0.5 - lean * 0.4).addScaledVector(F.u, -0.15).normalize(); q.copy(p).addScaledVector(ax, -0.2).addScaledVector(F.n, 0.012); k.wield(k.right, "brush", q, ax, V().copy(F.n).negate()); k.right.stiff = 24; if (down && Math.random() < 0.06) k.puff(p, F.n, 1, 0.2, [0.97, 0.94, 0.88]); } });
        k.rest(9);
      },
      *rest() {
        const list = cells.slice(mine * 0.7 | 0).map(([x, y], i) => { let done = false; return { at: F.at(a + x, b + y, 0.02), puff: 0, go: (u) => { if (u > 0 && !done) { done = true; coat.stroke(x - 0.04, y + 0.18, x + 0.04 * (i % 2 ? 1 : -1), y - 0.18, 0.15, { hex }); } } }; });
        const w2 = F.view({ look: [a, b], far: 1.35, ...o.view });
        yield* k.lapse(list, { sec: o.sec || 2.8, view: { p: w2.p, at: w2.at }, tool: "brush", front: F.n, also: k.spare() });
        coat.fill(hex); k.rest();
      },
      last() { tub.visible = false; },
    };
  },

  // ---------- the garden ----------
  // One bed: he digs three times, sows, waters, and then the weeks fly. field: which of the beds of this level.
  bed(k, o) {
    const it = k.site.items.filter((q) => q.name === "field")[o.field || 0], F = frame(k, { free: true, on: [it.home.x + (o.off?.[0] || 0), it.home.z + (o.off?.[1] || 0), o.turn ?? 0, 0], tilt: -90, ground: 0 }), N = 7, w = 2.1, d = 0.62, z0 = -0.42;
    it.used = true; it.g.visible = false;
    const crumbs = apart(53, () => new Puppet(Array.from({ length: N * 7 }, () => { const s = 0.05 + rand() * 0.06, hex = pick([0x7a5a40, 0x6a4c36, 0x8a684a]); return (b) => b.ball("dirt", hex, 0, 0, 0, s * 1.25, s * 0.8, s, 6, 4); }))), spotsC = apart(59, () => Array.from({ length: N * 7 }, (_, i) => V((Math.floor(i / 7) + 0.5 + wob(0.8)) * (w / N) - w / 2, z0 + wob(d), 0.03 + rand() * 0.03))), turf2 = mesh((b) => b.box("dirt", 0x8a7458, 0, z0 - d / 2 - 0.05, 0.004, w + 0.12, d + 0.1, 0.008));
    const g = F.group(); g.add(crumbs.mesh); g.add(turf2);
    spotsC.forEach((_, i) => crumbs.hide(i));
    const x = (i) => (i - 1) * 0.5, seeds = new Puppet(Array.from({ length: 9 }, () => (b) => b.ball("plain", 0xe8d8a0, 0, 0, 0, 0.011, 0.007, 0.007, 7, 5)));
    for (let i = 0; i < 9; i++) seeds.hide(i);
    g.add(seeds.mesh); k.drops.push(() => seeds.dispose());
    const grow = { u: 0, was: 0 };
    return {
      weight: 2.6, view: () => F.view({ look: [0, z0], far: 0.95, eye: 1.45 }),
      *own() {
        const t = k.tool("spade"), show = (p, ax, fr) => { k.show(t, k.right, p, k.facing(ax, fr)); for (const [e, y] of [[k.right, 0.05], [k.left, -0.38]]) { k.busy(e); e.stiff = 22; e.aim(...around(V().copy(p).addScaledVector(ax, y), ax, e.elbow, e.side, 0.03, 0.03), "fist"); } };
        // Along the bed with the spade: where it goes, the ground turns over.
        const spots = Array.from({ length: N }, (_, i) => F.at(((i + 0.5) * w) / N - w / 2, z0, 0.02));
        k.line(o.dig || "Вскопайте землю");
        yield* draw(k, { spots, n: UP, line: true, reach: 0.17, rest: V().copy(spots[0]).addScaledVector(F.h, 0.1), sound: "hand-soil", every: 0.27, touch: (i, p, still) => { for (let j = 0; j < 7; j++) crumbs.put(i * 7 + j, spotsC[i * 7 + j], EU(j, i, 0)); if (!still && !past.on) { k.puff(spots[i], UP, 3, 0.7, [0.6, 0.45, 0.32]); k.jolt(0.24, UP); for (let j = 0; j < 2; j++) k.chips(spots[i], UP, 1, 0.8, true); } },
          move: (p, u, down) => { const lean = down ? 0.16 * sin(k.clock() * 15) : 0, ax = V().copy(UP).addScaledVector(F.h, 0.62 + lean).normalize(); show(V().copy(p).addScaledVector(UP, down ? -0.05 + 0.05 * abs(sin(k.clock() * 7.5)) : 0.12).addScaledVector(ax, 1.03), ax, V().copy(F.h).negate()); } });
        k.share(0.4); k.rest(8);
        k.line(o.sow || "Посейте семена");
        yield* taps(k, { spots: [0, 1, 2].map((i) => F.at(x(i), z0, 0.05)), *touch(i) {
          const p = F.at(x(i), z0, 0.06), h = k.right, s = Array.from({ length: 3 }, () => V((Math.random() - 0.5) * 0.12, z0 + (Math.random() - 0.5) * 0.1, 0));
          k.busy(h); h.stiff = 20;
          h.aim(V().copy(p).addScaledVector(UP, 0.17).addScaledVector(F.h, 0.05), Hand.turn(V().copy(F.h).negate().addScaledVector(UP, -0.7), V().copy(UP).addScaledVector(F.h, 0.2)), "pinch");
          yield* over(0.18, () => {});
          k.play("hand-seed"); k.buzz(6);
          yield* over(0.2, (u) => s.forEach((v, j) => seeds.put(i * 3 + j, V(x(i) + v.x, v.y, 0.2 - 0.17 * u * u), EU(j, 0, 0))));
          k.puff(p, UP, 2, 0.4, [0.6, 0.45, 0.32]); k.share(0.4 + 0.1 * (i + 1));
        } });
        k.rest(8);
        k.line(o.water || "Полейте");
        let px = -0.5; const can = k.tool("can"), at = V();
        yield* press(k, { at: () => F.at(px, z0, 0.06), sec: 1.5, step(u, dt, down) { px = -0.5 + u; const ax = V().copy(UP).addScaledVector(F.h, down ? -0.55 : -0.1).normalize(); at.copy(F.at(px + 0.02, z0 - 0.12, 0.42)).addScaledVector(F.h, 0.12); k.show(can, k.right, at, k.facing(ax, V().copy(F.h).negate().addScaledVector(UP, down ? -0.5 : 0))); k.busy(k.right); k.right.stiff = 20; k.right.aim(...around(at, V().copy(F.h).negate().addScaledVector(UP, 0.2), k.right.elbow, 1, 0.03, 0.03), "fist"); if (down) { for (let i = 0; i < 2; i++) k.drop(F.at(px + (Math.random() - 0.5) * 0.16, z0 + (Math.random() - 0.5) * 0.12, 0.3)); if (Math.random() < dt * 5) k.play("hand-water", 0.8); } } });
        k.rest(8);
      },
      *rest() {
        // Weeks: the sun runs, the leaves come.
        for (let i = 0; i < 9; i++) seeds.hide(i);
        const all = k.site.items.filter((q) => q.name === "field"), other = all.filter((q) => q !== it), list = Array.from({ length: 16 }, (_, i) => ({ at: F.at(wob(1.4), z0, 0.1), puff: i % 3 ? 0 : 1, go: () => {} }));
        it.g.visible = true; other.forEach((q) => { q.used = true; q.g.visible = true; });
        const size = (u) => all.forEach((q, i) => { const v = clamp(u * 1.35 - i * 0.12); q.g.scale.set(0.6 + 0.4 * v, 0.02 + 0.98 * (1 - (1 - v) ** 2), 0.6 + 0.4 * v); });
        list.forEach((q, i) => { q.go = (u) => { if (u > 0 && i / 15 > grow.was) { grow.was = i / 15; } }; });
        (k.alive ??= []).push((t, dt) => { if (grow.u >= 1) return; grow.u += (grow.was - grow.u) * min(1, dt * 5); if (grow.was >= 1 && grow.u > 0.985) grow.u = 1; size(grow.u); });
        size(0);
        const w2 = F.view({ look: [0, -0.75], far: 1.7, eye: 1.62 });
        k.seq = "grow";
        yield* k.lapse(list, { sec: o.sec || 3.8, view: { p: w2.p, at: w2.at }, tool: undefined, front: UP, also: k.spare(), quiet: true });
        grow.was = 1; if (past.on) { grow.u = 1; size(1); }
        crumbs.mesh.visible = turf2.visible = false;
      },
      end() { if (grow.was >= 1 && past.on) grow.u = 1; },
    };
  },

  // ---------- a switch ----------
  // One pull at its handle, and something begins: lamps, a machine, a sign, a horn. at: where it hangs. on: { lamps, machine, glow,
  // sound, text }.
  lever(k, o) {
    const F = frame(k, o), [a, b] = o.at || [0, 1.4], box = mesh((v) => DRAW.switchbox(v)), arm = new T.Group(), e = o.then || {}, lamp2 = mesh((v) => v.ball("!plain", 0x7aff8a, 0, 0, 0, 0.012, 0.012, 0.008, 9, 6)), it = e.machine ? k.site.items.find((q) => q.name === e.machine) : null, glow = lightOf(k, lamp2, { power: 0 });
    if (o.box === false) box.visible = false;
    box.position.copy(F.at(a, b, 0)); box.quaternion.copy(F.q); k.scene.add(box);
    arm.add(mesh((v) => v.rod("*metal", 0xc8d0d4, 0, 0, 0, 0, 0.17, 0, 0.0095, 8).ball("*plain", 0xc8382a, 0, 0.18, 0, 0.026, 0.026, 0.026, 13, 9).cyl("*metal", 0x59646b, 0, -0.02, 0, 0.02, 0.04, 12, 0.02, 0, 0, E))); arm.position.copy(F.at(a, b - 0.03, 0.08)); k.scene.add(arm);
    lamp2.position.copy(F.at(a + 0.07, b + 0.11, 0.07)); lamp2.quaternion.copy(F.q); k.scene.add(lamp2);
    const pose = (u) => arm.quaternion.copy(F.q).multiply(EU(0.5 + 2.1 * u, 0, 0)), all = [box, arm, lamp2];
    pose(0);
    if (o.late) for (const m of all) m.visible = false;
    let work = 0, want = 0;
    const whirl = e.whirl ? k.site.items.find((q) => q.name === e.whirl[0])?.g.userData[e.whirl[0]]?.[e.whirl[1]] : null;
    if (whirl) (k.alive ??= []).push((t, dt) => { work += (want - work) * min(1, dt * 1.6); whirl.rotation.x += work * dt * (e.whirl[2] || 1.6); });
    if (it) { it.used = true; it.g.visible = true; k.keep = [...(k.keep || []), it]; (k.alive ??= []).push((t, dt) => { work += (want - work) * min(1, dt * 1.4); if (it.g.userData.work?.(work < 0.03 ? 0 : work, t) && e.beat) k.play(e.beat, 0.5); }); }
    return {
      weight: 0.8, view: () => F.view({ look: [a, b + 0.02], far: 0.7, ...o.view }), begin() { for (const m of all) m.visible = true; },
      *own() {
        const h = k.right, tip = V(), at = V();
        yield* pull(k, { at: F.at(a, b + 0.09, 0.15), pulls: 1, long: 80, notch: 1, sound: "hand-none", grab: "hand-none", step(u, dt, down) { pose(u); tip.set(0, 0.17, 0).applyQuaternion(arm.quaternion).add(arm.position); k.busy(h); h.stiff = 24; at.copy(tip).addScaledVector(F.n, 0.02); h.aim(...around(at, F.u, h.elbow, 1, 0.028, 0.03), down ? "tight" : "rest"); } });
        k.play("hand-switch"); k.buzz(18); k.jolt(0.35, V(0, 1, 0)); k.burst(F.at(a, b + 0.02, 0.09), F.n, 7);
        glow(1); k.rest(8);
        want = 1;
        (e.lamps || []).forEach((q, i) => k.later(0.15 + i * 0.14, () => k.kindle(q)));
        if (e.sound) k.later(e.late ?? 0.2, () => k.play(e.sound, e.loud || 1, e.extra));
        e.glows?.forEach((id, i) => k.later(0.2 + i * 0.18, () => k.lights?.[id]?.(1)));
        if (e.look) { const [x, y0, z] = e.look, y = o.roof ? F.org.y + y0 : y0; k.stand(V().copy(F.view({ look: [a, b], far: 0.7, ...o.view }).p).addScaledVector(F.h, 0.25), V(x, y, z)); yield* wait(e.stay ?? 1.6); } else yield* wait(0.6);
      },
      end() { want = e.machine || whirl ? 1 : 0; },
      last() { want = 1; },
    };
  },

  // ---------- a ladder ----------
  // Rung by rung he pulls himself up. on: where it leans, high: how far up.
  // roof: at the south wall of the house, and up to the ridge.
  climb(k, o) {
    const ridge = topOfHouse(k.site.st.house || 0);
    if (o.roof === true) o = { ...o, roof: null, on: [2.4, -2.9, 0, 0.1], high: Math.min(ridge - 1.6, 2.2), top: [2.4, ridge + 1.15, -6.35, 2.6, ridge + 0.5, -7.6] };
    const F = frame(k, { free: true, ...o }), high = o.high || 2.4, step = 0.3, rungs = Math.ceil((high + 1.9) / step), lean = 0.16, g = F.group(), y0 = F.base;
    g.add(mesh((b) => b.frame(0, 0, 0.36, -lean, 0, 0, () => { const l = high + 1.7; for (const s of [-1, 1]) b.box("grain", 0xb8895a, s * 0.23, 0, 0, 0.05, l, 0.065); for (let i = 0; i < l / step - 0.5; i++) b.rod("grain", 0xd0a06c, -0.23, 0.26 + i * step, 0, 0.23, 0.26 + i * step, 0, 0.0165, 8); })));
    const rung = (y) => { const l = y / cos(lean); return F.at(0, y, 0.36 - sin(lean) * l + 0.0); }, stand2 = (u) => { const y = high * u; return { p: F.at(0.0, y, 0.36 - sin(lean) * (y + 1.2) + 0.62).setY(y0 + y + 1.6), at: F.at(0, y + 1.75, 0.36 - sin(lean) * (y + 1.7)) }; };
    void rungs;
    return {
      weight: 1.2, view: () => ({ ...stand2(0), n: F.h }),
      *own() {
        let was = 0;
        const pulls = o.pulls || 4;
        yield* pull(k, { at: rung(1.62), pulls, long: 92, notch: 1, sound: "hand-step", grab: "hand-lift", step(u, dt, down, part) {
          const v = ease(clamp(u)) * 0.3 + clamp(u) * 0.7, s = stand2(v); if (!past.on) k.stand(s.p, s.at, 9);
          const base = Math.floor(v * high / step + 1e-6), odd = Math.floor(u * pulls) % 2;
          for (const [e, i] of [[k.right, odd ? 5 : 6], [k.left, odd ? 6 : 5]]) { const y = 0.26 + (base + i - 0.2 | 0) * step, p = rung(y).addScaledVector(F.u, e.side * 0.13); k.busy(e); e.stiff = 20; e.aim(...around(p, V().copy(F.u).multiplyScalar(-e.side), e.elbow, e.side, 0.028, 0.03), "tight"); }
          if (Math.floor(u * pulls) > was) { was = Math.floor(u * pulls); k.play("hand-step", 1); k.jolt(0.3, UP); } void part; } });
        if (o.top) { const [x, y, z, ax, ay, az] = o.top; k.rest(6); const a = k.eye.p.clone(), b = k.eye.at.clone(), p = V(x, y, z), at = V(ax, ay, az); yield* over(1.1, (u) => { const w = ease(u); k.stand(V().lerpVectors(a, p, w).addScaledVector(UP, 0.12 * sin(u * P)), V().lerpVectors(b, at, w), 14); }); k.play("hand-step"); }
        k.rest(7);
      },
      end() { k.eye.soft = 7; },
    };
  },

  // ---------- the anvil ----------
  // A glowing bar on the anvil: he beats it flat, it cools, and hisses in the water. at: the face of the anvil on the thing.
  anvil(k, o) {
    const F = frame(k, o), [a, b, c] = o.at, bar = mesh((v) => v.soft("!plain", 0xff9a30, 0, -0.016, 0, 0.42, 0.032, 0.05, 0.008)), glow = lightOf(k, bar, { hex: 0xff8a34, power: 7, far: 4 }), tongs = k.tool("tongs"), at = V();
    bar.visible = false; k.scene.add(bar);
    const pose = (u) => { bar.position.copy(F.at(a + 0.02, b + 0.017 - 0.006 * u, c)); bar.quaternion.copy(F.q); bar.scale.set(1 + 0.34 * u, 1 - 0.45 * u, 1 + 0.5 * u); };
    return {
      weight: 1.3, view: () => F.view({ look: [a, b - 0.02], far: c + 0.64, eye: 1.46, ...o.view }),
      *own() {
        bar.visible = true; glow(1); pose(0);
        const grip = () => { at.copy(bar.position).addScaledVector(F.u, -0.62).addScaledVector(F.h, 0.2).addScaledVector(UP, 0.08); k.show(tongs, k.left, at, k.facing(V().copy(UP), V().copy(bar.position).addScaledVector(F.u, -0.16).sub(at))); k.busy(k.left); k.left.stiff = 16; k.left.aim(...around(V().copy(at), V().copy(F.u).addScaledVector(F.h, -0.3), k.left.elbow, -1, 0.03, 0.02), "fist"); };
        grip();
        yield* wait(0.3);
        let hot = 1;
        yield* strike(k, { tool: "smith", blows: o.blows || 4, beat: 0.7, at: (deep) => F.at(a + 0.1, b + 0.034 - 0.012 * deep, c), axis: V().copy(F.h).negate().addScaledVector(F.u, -0.35), front: V(0, -1, 0), show: (deep) => { pose(deep); grip(); }, sound: "hand-anvil", last: "hand-anvil", dull: true, spark: "hot", force: 1.3, swing: 1.2, back: 0.12, blow: (deep) => { hot = 1 - deep * 0.35; glow(hot); for (let i = 0; i < 12; i++) k.ember(F.at(a + 0.1, b + 0.03, c), 1.3); k.burst(F.at(a + 0.1, b + 0.03, c), UP, 14, "hot", 1.6); } });
        k.play("smelt", 0.4);
        yield* over(0.9, (u) => { glow(hot * (1 - 0.8 * u)); if (Math.random() < 0.2) k.puff(bar.position, UP, 1, 0.8, [0.9, 0.9, 0.9]); });
        k.rest(8);
        k.iron = { bar, glow, hot: hot * 0.2 };
      },
      last() { if (k.iron) glow(0.25); },
    };
  },
  // The glowing iron goes from the anvil into the barrel, and the water boils up around it. from: where it lies, at: the water.
  quench(k, o) {
    const F = frame(k, o), [a, b, c] = o.at, [x0, y0, z0] = o.from, tongs = k.tool("tongs"), dark = mesh((v) => v.soft("*metal", 0x6b757b, 0, -0.016, 0, 0.42, 0.032, 0.05, 0.008)), tilt = F.q.clone().multiply(EU(0, 0.3, 1.05)), at = V();
    dark.visible = false; k.scene.add(dark);
    let bar = null, glow = null;
    const put = (p, q) => { bar.position.copy(p); bar.quaternion.copy(q); dark.position.copy(p); dark.quaternion.copy(q); };
    const hold = () => { const u = V(1, 0, 0).applyQuaternion(bar.quaternion); at.copy(bar.position).addScaledVector(u, 0.5).addScaledVector(F.h, 0.18).addScaledVector(UP, 0.1); const d = V().copy(bar.position).addScaledVector(u, 0.13).sub(at).normalize(); k.show(tongs, k.right, at, k.facing(V().copy(F.h).addScaledVector(d, -d.dot(F.h)).normalize(), d)); k.busy(k.right); k.right.stiff = 18; k.right.aim(...around(V().copy(at), V().copy(u).negate().addScaledVector(F.h, -0.3), k.right.elbow, 1, 0.03, 0.02), "fist"); };
    return {
      weight: 1, view: () => F.view({ look: [(a + x0) * 0.55, b + 0.1], c: c * 0.6, far: 1.05, eye: 1.55, ...o.view }),
      *own() {
        if (k.iron) ({ bar, glow } = k.iron); else { bar = mesh((v) => v.soft("!plain", 0xff9a30, 0, -0.016, 0, 0.42, 0.032, 0.05, 0.008)); k.scene.add(bar); glow = lightOf(k, bar, { hex: 0xff8a34, power: 7, far: 4 }); }
        k.iron = null;
        bar.scale.set(1.3, 0.6, 1.4); bar.visible = true;
        // It has been in the fire once more.
        glow(1);
        const p1 = F.at(a, b + 0.2, c), p0 = F.at(x0, y0 + 0.02, z0);
        yield* carry(k, { from: { p: p0, q: F.q.clone() }, to: { p: p1, q: tilt }, n: F.h, near: 0.17, lift: 0.02, high: 0.05, weight: 0.3, sound: "hand-tight", above: 24, put, hold });
        const low = F.at(a, b - 0.1, c), top = F.at(a, b + 0.02, c);
        k.play("hand-steam", 1); k.buzz(40);
        yield* over(1.5, (u) => {
          put(at.lerpVectors(p1, low, ease(min(1, u * 3.4))).clone().addScaledVector(F.u, 0.012 * sin(u * 26)), tilt); hold();
          glow(1 - ease(min(1, u * 1.5)));
          if (Math.random() < 0.8 * (1 - u * 0.7)) k.puff(top, UP, 2, 1.7 - u * 0.6, [0.96, 0.95, 0.92]);
          if (Math.random() < 0.3) k.drop(V().copy(top).addScaledVector(F.u, wob(0.3)));
        });
        bar.visible = false; dark.visible = true; dark.scale.copy(bar.scale);
        yield* over(0.7, (u) => { put(at.lerpVectors(low, p1, ease(u)).clone(), tilt); hold(); if (Math.random() < 0.3) k.puff(dark.position, UP, 1, 1, [0.96, 0.95, 0.92]); });
        k.play("hand-tight", 0.7);
        yield* wait(0.35);
        // It leans in the barrel to dry.
        yield* over(0.4, (u) => { put(at.lerpVectors(p1, low, ease(u) * 0.7).clone(), tilt); hold(); });
        k.rest(8);
      },
    };
  },
  // Bars of metal knocked out of their moulds: at: [right, up, out] of each of them, size of one, to: where they lie then.
  eject(k, o) {
    const F = frame(k, o), [w, h, d] = o.size, bars = o.at.map(() => { const m = mesh((v) => v.soft("*metal", 0xd8dee2, 0, -h / 2, 0, w, h, d, 0.012).soft("*metal", 0xc2cad0, 0, h / 2 - 0.004, 0, w * 0.7, 0.012, d * 0.86, 0.004)); m.visible = false; k.scene.add(m); return m; }), glows = bars.map((m) => lightOf(k, m, { power: 0 }));
    return {
      weight: 1.1, view: () => F.view({ look: [o.at[0][0] * 0.6, o.at[0][1]], c: o.at[0][2], far: 0.8, eye: 1.5, ...o.view }),
      *own() {
        // What is left behind: a dark hollow in the sand.
        const holes = o.at.map(([a, b, c]) => { const m = mesh((v) => v.box("dirt", 0x4a3426, 0, 0, 0, w * 1.12, 0.008, d * 1.6)); m.position.copy(F.at(a, b - 0.028, c - 0.02)); m.quaternion.copy(F.q); m.visible = false; k.scene.add(m); return m; });
        for (const [i, [a, b, c]] of o.at.entries()) {
          const w2 = F.view({ look: [a, b], c, far: 0.8, eye: 1.5, ...o.view }), m = bars[i], p0 = F.at(a, b, c), p1 = F.at(...o.to[i]), q1 = F.q.clone().multiply(EU(0, o.to[i][3] || 0.3, 0));
          k.stand(w2.p, w2.at);
          k.busy(k.left); k.left.stiff = 12; k.left.aim(...against(F.at(a - 0.26, b + 0.01, c + 0.1), UP, V().copy(F.h).negate().addScaledVector(F.u, 0.4), 0.022), "flat");
          yield* strike(k, { tool: "smith", blows: 2, beat: 0.62, at: (deep) => F.at(a, b + 0.02 - 0.01 * deep, c + d * 0.3), axis: V().copy(F.h).negate().addScaledVector(F.u, -0.3), front: V(0, -1, 0), show: () => {}, sound: "hand-anvil", last: "hand-tight", dull: true, spark: "hot", force: 1.1, blow: () => k.puff(F.at(a, b + 0.02, c), UP, 3, 0.8, [0.7, 0.68, 0.66]) });
          m.visible = holes[i].visible = true;
          k.play("hand-hook");
          yield* over(0.42, (u) => { m.position.lerpVectors(p0, p1, ease(u)).addScaledVector(UP, 0.26 * sin(u * P)); m.quaternion.slerpQuaternions(F.q, q1, u).multiply(EU(u * P * 2, 0, 0)); });
          m.position.copy(p1); m.quaternion.copy(q1);
          k.play("hand-tight", 0.9); k.buzz(12); k.jolt(0.3, UP); k.burst(p1, UP, 5);
          k.share((i + 1) / bars.length); k.rest(9);
        }
        void glows;
      },
    };
  },
  // A carpet lies there as a roll: he pushes it away from himself with both palms, and it opens. then: what comes to stand on it.
  unroll(k, o) {
    const it = k.site.items.find((q) => q.name === (o.item || "rug"));
    if (!it) throw new Error("No carpet");
    it.used = true;
    const guests = (o.then || []).map((n) => k.site.items.find((q) => q.name === n)).filter(Boolean);
    for (const q of guests) q.used = true;
    const w = it.q.w || 2.2, L = it.q.d || 1.6, N = 20, dz = L / N, hex = it.q.hex ?? 0xffffff, X = it.home.x, Y0 = it.home.y, Z = it.home.z, back2 = 0xc4ac88;
    const strip = (i) => { const g = new T.PlaneGeometry(1, 1), uv = g.attributes.uv; for (let j = 0; j < uv.count; j++) uv.setY(j, (i + uv.getY(j)) / N); return g; };
    const tube = new T.CylinderGeometry(1, 1, 1, 22, 1, true).rotateZ(E), doll = new Puppet([
      ...Array.from({ length: N }, (_, i) => (b) => b.geo("rug", hex, strip(i), 0, 0, 0, [w, dz + 0.002, 1], -E)),
      (b) => { b.geo("fabric", back2, tube, 0, 0, 0, [w, 1, 1], 0, 0, 0, 2); for (const e of [-1, 1]) for (let i = 0; i < 4; i++) b.cyl("fabric", [0xd8c4a0, 0x8a5a48, 0xd8c4a0, 0x54606a][i], e * (w / 2 + 0.001 + i * 0.001), 0, 0, 1 - i * 0.24, 0.002, 22, 1 - i * 0.24, 0, 0, e * -E); },
      ...[1, -1].map(() => (b) => b.box("fabric", 0xd8c8a8, 0, -0.006, 0, w, 0.012, 0.09)),
    ]), F = { x: X, y: Y0, z: Z }, q0 = new T.Quaternion(), one = V(1, 1, 1), roll = V();
    k.scene.add(doll.mesh); k.drops.push(() => { doll.dispose(); tube.dispose(); });
    let now = 0;
    const pose = (u) => {
      now = u;
      const n = u * N, z = Z + L / 2 - u * L, r = Math.sqrt(0.045 ** 2 + ((1 - u) * L * 0.013) / P);
      for (let i = 0; i < N; i++) if (i < n) doll.put(i, V(X, Y0 + 0.014, Z + L / 2 - (i + 0.5) * dz), q0, one); else doll.hide(i);
      roll.set(X, Y0 + r + 0.004, z);
      doll.put(N, roll, new T.Quaternion().setFromAxisAngle(V(1, 0, 0), (-u * L) / (r + 0.02)), V(1, r, r));
      doll.put(N + 1, V(X, Y0 + 0.008, Z + L / 2 + 0.04), q0, one);
      if (u >= 1) { doll.hide(N); doll.put(N + 2, V(X, Y0 + 0.008, Z - L / 2 - 0.04), q0, one); } else doll.hide(N + 2);
      return r;
    };
    pose(0);
    const view = () => ({ p: V(X, Y0 + 1.32 - 0.1 * now, roll.z + 0.92), at: V(X, Y0 + 0.12, roll.z - 0.34), n: V(0, 0, 1) });
    return {
      weight: 1, view,
      *own() {
        const h2 = [k.right, k.left];
        let was = 0;
        yield* pull(k, { at: V(X, Y0 + 0.2, Z + L / 2), pulls: 3, long: 95, dir: [0, -1], notch: 3, sound: "hand-brush", grab: "hand-lift",
          step(u, dt) { const r = pose(ease(clamp(u)) * 0.35 + clamp(u) * 0.65); if (u - was > 0.03) { was = u; k.puff(V(X + wob(w), Y0 + 0.04, roll.z - 0.1), UP, 1, 0.6); } for (const h of h2) { k.busy(h); h.stiff = 22; h.aim(...against(V(X + h.side * 0.3, roll.y + r * 0.8, roll.z + r * 0.5), V(0, 0.75, 0.66).normalize(), V(-h.side * 0.25, 0.3, -1), 0.024), "flat"); } if (!past.on) { const v = view(); k.stand(v.p, v.at); } void dt; } });
        pose(1);
        it.g.visible = true; doll.mesh.visible = false;
        k.play("hand-slap"); k.play("hand-brush", 0.7); k.jolt(0.3, UP); k.buzz(12);
        for (let i = 0; i < 9; i++) k.puff(V(X + (i / 8 - 0.5) * w, Y0 + 0.03, Z - L / 2), UP, 1, 1.1);
        k.rest(8);
        if (guests.length && !past.on) { const v = { p: V(X + 0.3, Y0 + 1.6, Z + L / 2 + 1), at: V(X, Y0 + 0.3, Z) }; k.stand(v.p, v.at); yield* wait(0.35); }
        for (const q of guests) { if (!past.on) yield* over(0.34, (u) => k.pop(q, min(0.999, u))); k.pop(q, 1); k.play("hand-wood"); k.buzz(8); if (!past.on) yield* wait(0.12); }
        yield* wait(0.3);
      },
    };
    void F;
  },
  // Grain for the hens: a throw, and they come running.
  feed(k, o) {
    const F = frame(k, { free: true, ...o }), birds = [0, 1, 3].map((i, n) => { const m = hen(i), g = m.isObject3D ? m : m.g, a = F.at(-1.6 + n * 1.5, 0, -1.5 - (n % 2) * 0.5), b = F.at(-0.42 + n * 0.42, 0, -0.35 - (n % 2) * 0.28); g.position.copy(a); g.visible = true; k.scene.add(g); return { g, a, b, t: 0, go: false, off: n * 0.2 }; }), corn = new Puppet(Array.from({ length: 30 }, (_, i) => (b) => b.ball("plain", i % 3 ? 0xf0c850 : 0xe0a838, 0, 0, 0, 0.011, 0.008, 0.009, 6, 4))), fly2 = [];
    for (let i = 0; i < 30; i++) corn.hide(i);
    k.scene.add(corn.mesh); k.drops.push(() => corn.dispose());
    (k.alive ??= []).push((t, dt) => {
      for (const q of fly2) { if (q.down) continue; q.v.y -= 6 * dt; q.p.addScaledVector(q.v, dt); if (q.p.y < F.base + 0.012) { q.p.y = F.base + 0.012; q.down = true; } corn.put(q.i, q.p); }
      for (const b of birds) { if (!b.go) { b.g.rotation.y = 0.4 * sin(t * 0.7 + b.off * 9); continue; } b.t += dt; const u = clamp((b.t - b.off) / 1.1), w = ease(u); b.g.position.lerpVectors(b.a, b.b, w); b.g.position.y = F.base + (u < 1 ? 0.05 * abs(sin(b.t * 15)) : 0); const d = V().copy(b.b).sub(b.a); b.g.rotation.set(u >= 1 ? 0.5 * max(0, sin(b.t * 7 + b.off * 11)) ** 2 : 0, u < 1 ? Math.atan2(d.x, d.z) : Math.atan2(F.h.x, F.h.z) + b.off, 0, "YXZ"); }
    });
    return {
      weight: 0.9, view: () => F.view({ look: [0, 0.35], far: 1.15, eye: 1.45 }),
      *own() {
        let n = 0;
        yield* taps(k, { spots: [F.at(-0.36, 0.06, -0.3), F.at(0.3, 0.06, -0.5)], *touch(i) {
          const h = k.right; k.busy(h); h.stiff = 18;
          yield* over(0.16, () => h.aim(F.at(0.24, 0.96, 0.46), Hand.turn(V().copy(F.h).negate().addScaledVector(UP, 0.4), V().copy(F.u)), "pinch"));
          k.play("hand-seed"); k.buzz(8);
          for (let j = 0; j < 14; j++) { const p = F.at(0.2, 0.95, 0.3), to = F.at(-0.36 + i * 0.66 + (Math.random() - 0.5) * 0.7, 0, -0.35 - i * 0.2 + (Math.random() - 0.5) * 0.5), t = 0.42 + Math.random() * 0.16; fly2.push({ i: n++ % 30, p, v: V((to.x - p.x) / t, (to.y - p.y) / t + 3 * t, (to.z - p.z) / t), down: false }); }
          yield* over(0.22, (u) => h.aim(F.at(0.24 - 0.2 * u, 0.96, 0.46 - 0.3 * u), Hand.turn(V().copy(F.h).negate().addScaledVector(UP, 0.4 - u), V().copy(F.u).addScaledVector(UP, u)), "flat"));
          birds.forEach((b) => (b.go = true)); if (!past.on) k.play("hand-hen"); k.share((i + 1) / 2);
          yield* wait(0.25);
        } });
        k.rest(8);
        yield* over(1.9, (u, t) => { if (Math.random() < 0.02 && t > 0.5) k.play("hand-hen", 0.7); });
      },
    };
  },
  // His flag goes up on its pole: he pulls the line. on: the foot of the pole.
  flag(k, o) {
    const F = frame(k, { free: true, ...o }), g = F.group(), cloth = new T.Mesh(new T.PlaneGeometry(0.9, 0.52, 14, 6).translate(0.47, 0, 0), new T.MeshStandardMaterial({ color: 0xd8452e, side: T.DoubleSide, roughness: 0.95 })), rest = cloth.geometry.attributes.position.array.slice(), H = o.high || 2.6;
    cloth.userData.own = true; cloth.castShadow = true;
    g.add(mesh((b) => { b.rod("*metal", 0xd8dce0, 0, 0, 0, 0, H + 0.2, 0, 0.026, 10).ball("*metal", 0xe8b840, 0, H + 0.24, 0, 0.055, 0.055, 0.055, 12, 8).rod("fabric", 0xe8dcc0, 0.045, 0.4, 0.03, 0.045, H + 0.1, 0.03, 0.006, 5).rod("fabric", 0xe8dcc0, 0.075, 0.4, 0.03, 0.045, H + 0.1, 0.03, 0.006, 5).box("*metal", IRON, 0, 0.4, 0.03, 0.1, 0.06, 0.03); }), cloth);
    let up = 0;
    (k.alive ??= []).push((t) => { const p = cloth.geometry.attributes.position, wind = 0.25 + 0.75 * up; for (let i = 0; i < p.count; i++) { const x = rest[i * 3]; p.array[i * 3 + 2] = wind * x * 0.16 * sin(x * 7 - t * 6.5) + 0.02 * sin(t * 3 + x * 3); p.array[i * 3 + 1] = rest[i * 3 + 1] - x * 0.16 * (1 - up) + 0.02 * x * sin(t * 5); } p.needsUpdate = true; cloth.geometry.computeVertexNormals(); cloth.position.set(0.02, 0.75 + (H - 1.0) * up, 0); });
    return {
      weight: 1.2, view: () => F.view({ look: [0.2, 1.5], far: 1.35, side: -0.1, eye: 1.6 }),
      *own() {
        let half = 0;
        yield* pull(k, { at: F.at(0.06, 1.35, 0.06), pulls: 3, long: 95, notch: 3, sound: "hand-rope", step(u, dt, down, part) { up = ease(clamp(u)) * 0.4 + clamp(u) * 0.6; half += ((down ? part : 0) - half) * (1 - exp(-dt * (down ? 24 : 9))); for (const [e, d] of [[k.right, 0.15], [k.left, -0.1]]) { k.busy(e); e.stiff = 24; e.aim(...around(F.at(0.06, 1.45 + d - 0.45 * half, 0.035), UP, e.elbow, e.side, 0.028, 0.03), "tight"); } if (!past.on) k.stand(F.view({ look: [0.2, 1.5], far: 1.35, side: -0.1, eye: 1.6 }).p, F.at(0.25, 1.5 + (H - 1.6) * up, 0)); } });
        up = 1; k.play("hand-tight"); k.jolt(0.2, UP); k.rest(7);
        yield* wait(0.9);
      },
    };
  },
  // Something long is laid along a line: a cable, wire along posts, a garland. path: [[right, up, out], ...]; it follows his hand.
  cable(k, o) {
    const F = frame(k, { free: true, ...o }), pts = o.path.map((p) => V(...p)), curve = new T.CatmullRomCurve3(pts, false, "catmullrom", 0.3), N = o.pieces || 26, len = curve.getLength(), r = o.r || 0.011, hex = o.hex ?? 0x26282a, doll = new Puppet(Array.from({ length: N }, () => (b) => b.rod(o.tile || "*plain", hex, 0, 0, -len / N / 2 - 0.004, 0, 0, len / N / 2 + 0.004, r, 7))), clips = new Puppet(pts.map(() => (b) => (o.bulbs ? b.cyl("*metal", IRON, 0, -0.03, 0, 0.012, 0.03, 8).ball("!plain", 0xffd48a, 0, -0.068, 0, o.bulbs, o.bulbs * 1.2, o.bulbs, 10, 7) : b.box("*metal", 0xb9c3c8, 0, -0.012, 0, 0.05, 0.024, 0.024).ball("*metal", 0xd0a040, 0, 0, 0.012, 0.007, 0.007, 0.006, 8, 5)))), g = F.group(), M = new T.Matrix4();
    for (let i = 0; i < N; i++) doll.hide(i);
    pts.forEach((_, i) => clips.hide(i));
    g.add(doll.mesh, clips.mesh);
    const lay = (i) => { const u0 = i / N, u1 = (i + 1) / N, a = curve.getPointAt(u0), b = curve.getPointAt(u1), z = b.clone().sub(a).normalize(), x = V().crossVectors(UP, z).normalize(), y = V().crossVectors(z, x); doll.set(i, M.makeBasis(x, y, z).setPosition(a.add(b).multiplyScalar(0.5))); }, us = pts.map((p, i) => { let best = 0, bd = 9; for (let j = 0; j <= 60; j++) { const d = curve.getPointAt(j / 60).distanceTo(p); if (d < bd) { bd = d; best = j / 60; } } return i ? best : 0; }), light = o.bulbs ? lightOf(k, clips.mesh, { power: 0 }) : null;
    // more: other lengths of it, laid while the hours fly.
    const others = (o.more || []).map((path) => { const p2 = path.map((p) => V(...p)), c2 = new T.CatmullRomCurve3(p2, false, "catmullrom", 0.3), g2 = new T.Group(), n2 = p2.length, bits = new Puppet(Array.from({ length: N }, () => (b) => b.rod(o.tile || "*plain", hex, 0, 0, -c2.getLength() / N / 2 - 0.004, 0, 0, c2.getLength() / N / 2 + 0.004, r, 7))), dots = mesh((b) => { for (const p of p2) if (o.bulbs) b.cyl("*metal", IRON, p.x, p.y - 0.03, p.z, 0.012, 0.03, 8).ball("!plain", 0xffd48a, p.x, p.y - 0.068, p.z, o.bulbs, o.bulbs * 1.2, o.bulbs, 10, 7); else b.box("*metal", 0xb9c3c8, p.x, p.y - 0.012, p.z, 0.05, 0.024, 0.024); }), lamps = o.bulbs ? lightOf(k, dots, { power: 0 }) : null; for (let i = 0; i < N; i++) bits.hide(i); dots.visible = false; g2.add(bits.mesh, dots); g.add(g2); k.drops.push(() => bits.dispose()); void n2; return { bits, dots, lamps, c2, mid: c2.getPointAt(0.5), lay: (i) => { const a = c2.getPointAt(i / N), b = c2.getPointAt((i + 1) / N), z = b.clone().sub(a).normalize(), x = V().crossVectors(UP, z).normalize(), y = V().crossVectors(z, x); bits.set(i, M.makeBasis(x, y, z).setPosition(a.add(b).multiplyScalar(0.5))); } }; });
    return {
      weight: 1, view: () => F.view({ look: [pts[0].x * 0.5 + pts[pts.length - 1].x * 0.5, pts[0].y * 0.5 + pts[pts.length - 1].y * 0.5], far: 0.95, ...o.view }),
      *own() {
        const spots = Array.from({ length: N }, (_, i) => { const p = curve.getPointAt((i + 0.5) / N); return F.at(p.x, p.y, p.z + 0.01); }), h = k.right;
        let got = 0;
        yield* draw(k, { spots, n: F.n, deep: true, reach: 0.09, enough: 0.84, sound: o.sound || "hand-rope", every: 0.3, rest: spots[0], path: [0, 0.25, 0.5, 0.75, 1].map((u) => spots[Math.min(N - 1, Math.floor(u * N))]),
          // It lies up to where he has been.
          touch: (i, p, still) => { for (let j = still ? i : got; j <= i; j++) { lay(j); us.forEach((u, c) => { if (u >= 0 && (j + 1) / N >= u - 1e-3) { us[c] = -1; clips.put(c, pts[c]); if (!still && !past.on) { k.play("hand-notch", 0.8); k.burst(F.at(pts[c].x, pts[c].y, pts[c].z), F.n, 3); } } }); } got = max(got, i + 1); },
          move: (p, u, down) => { k.busy(h); h.stiff = 24; h.aim(V().copy(p).addScaledVector(F.n, 0.05).addScaledVector(UP, -0.03), Hand.turn(V().copy(F.n).negate().addScaledVector(UP, 0.5).addScaledVector(F.u, -0.3), V().copy(UP).multiplyScalar(0.6).addScaledVector(F.n, 0.8)), down ? "pinch" : "rest"); } });
        pts.forEach((p, i) => { if (us[i] >= 0) { us[i] = -1; clips.put(i, p); } });
        k.rest(8);
        if (light && !others.length) { k.play("hand-click"); yield* over(0.4, (u) => light(u)); k.play("hand-lamp"); }
        yield* wait(0.25);
      },
      rest: others.length ? function* () {
        const v0 = F.view({ look: [others[0].mid.x, others[0].mid.y], ...o.view, ...o.wide }), all = others.flatMap((q) => Array.from({ length: N }, (_, i) => ({ at: F.at(...q.c2.getPointAt((i + 0.5) / N).toArray()), puff: 0, go: (u) => { if (u > 0) { q.lay(i); if (i === N - 1) q.dots.visible = true; } } })));
        yield* k.lapse(all, { sec: o.sec || 1.9, view: v0, front: F.n, also: k.spare() });
        for (const q of others) q.dots.visible = true;
        if (light) { k.play("hand-click"); yield* over(0.4, (u) => { light(u); for (const q of others) q.lamps?.(u); }); k.play("hand-lamp"); }
      } : undefined,
    };
  },
};
// A ring of iron with candles of glass, for the hall.
function CHANDELIER(b) {
  b.ring("*metal", IRON, 0, -0.1, 0, 0.44, 0.017, 0, 0, 0, 34, 7).ring("*metal", IRON, 0, 0.16, 0, 0.16, 0.013, 0, 0, 0, 20, 6).rod("*metal", IRON, 0, 0.16, 0, 0, 0.34, 0, 0.012, 7);
  for (let i = 0; i < 8; i++) { const a = (i * P) / 4, x = cos(a) * 0.44, z = sin(a) * 0.44; if (i % 2 === 0) b.rod("*metal", IRON, cos(a) * 0.16, 0.16, sin(a) * 0.16, x, -0.09, z, 0.008, 6); b.cyl("*metal", 0xd0a040, x, -0.09, z, 0.034, 0.018, 12, 0.026).cyl("plain", 0xf4ecd8, x, -0.072, z, 0.013, 0.07, 9).lathe("!plain", 0xffd890, [[0.004, 0], [0.019, 0.022], [0.014, 0.048], [0, 0.07]], x, 0.0, z, 9); }
}
void out;
