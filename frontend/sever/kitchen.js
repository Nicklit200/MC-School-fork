// His kitchen, for every dish he cooks himself: he stands at his own stove, in the corner where it really stands, and looks down on it. Two fires that live, the wall behind it with what hangs
// there, the light of the evening from the window to his right, steam, fat that jumps, and in the end his table with the dish on it. What a dish does with all that is written in
// dishes/, how to write one: see cooking.js. The stove: hob.js, pans and bowls: cookware.js, the sounds: cooksound.js, the door: crafts.js.
import * as T from "three";
import { Batch, U } from "./batch.js";
import { clamp, ease, tempo } from "./deeds.js";
import { apart, rand } from "./dice.js";
import { stoveAt } from "./estate.js";
import { voice } from "./craftsound.js";
import { DEEP, FIRES, OVEN, RACK, STAND, TOP, blaze, coals, cover, door, oven as chamber, pits, stove } from "./hob.js";
import { EU, frame, mesh } from "./layers.js";
import { halos } from "./molten.js";
import { Hand, V, around } from "./palms.js";
import { PAN, POT, mug, pan as iron } from "./cookware.js";
import { clouds, embers } from "./roasting.js";
import { motes } from "./worksite.js";
import "./cooksound.js";

const P = Math.PI, E = P / 2, { sin, cos, max, min, exp, hypot, atan2 } = Math, UP = V(0, 1, 0), rnd = (a, b) => a + Math.random() * (b - a), wob = (v) => (rand() - 0.5) * v;
// As over() in deeds.js, but he may cut it short.
export function* over(sec, fn, done) { let t = 0; while (t < sec && !done?.()) { t += (yield) * tempo.of; fn(min(1, t / sec), t); } }
// A new step begins with a touch of its own: a thumb that still lies there from the step before does nothing by itself. But whoever simply goes on with it has begun as well: after a breath, as soon as it
// moves on. Ask it in every picture: has he begun?
export function anew(thumb, rest = 0.4, far = 10) {
  let t = 0, x = thumb.x, y = thumb.y, on = false;
  return (dt) => { t += dt; if (thumb.hit) on = true; else if (!on && thumb.down) { if (t < rest) { x = thumb.x; y = thumb.y; } else on = hypot(thumb.x - x, thumb.y - y) > far; } return on; };
}
// The crown of flames around what stands on a fire: how wide at its foot, at its tips, and how high.
const CROWN = { pan: [0.15, 0.226, 0.066], pot: [0.15, 0.196, 0.12], none: [0.05, 0.098, 0.13] };
// The fire he cooks on, and the other one.
export const MAIN = 0, SIDE = 1;
// Where his stove is just now: the room, its level, the place.
export const roomOf = (s) => (s.estate?.kitchen > 0 ? ["kitchen", Math.min(2, s.estate.kitchen)] : ["house", Math.min(3, s.estate?.house || 0)]);

// ---------- what is around it ----------
// What hangs on the wall behind it, and the little table beside it. wall: how far that is from the middle of the stove.
function dressing(wall) {
  return mesh((b) => apart(617, () => {
    const iron = 0x3a3c3f, w = -wall + 0.02;
    // A rail with what he needs, a shelf with what he likes.
    b.rod("*metal", iron, -0.22, 1.43, w + 0.05, 0.62, 1.43, w + 0.05, 0.007, 8); for (const x of [-0.18, 0.2, 0.58]) b.rod("*metal", iron, x, 1.43, w, x, 1.43, w + 0.05, 0.006, 6);
    const hook = (x) => b.ring("*metal", iron, x, 1.415, w + 0.05, 0.016, 0.0028, 0, E, 0, 12, 5);
    for (const x of [-0.08, 0.05, 0.31, 0.45]) hook(x);
    // A skimmer, a little pan, a braid of garlic, a bunch of herbs.
    b.rod("*metal", 0x9aa4aa, -0.08, 1.4, w + 0.05, -0.08, 1.14, w + 0.045, 0.0045, 7).lathe("*metal", 0xa4aeb4, [[0, -0.008], [0.036, -0.003], [0.044, 0.004], [0.042, 0.006], [0, -0.005]], -0.08, 1.1, w + 0.05, 20, E);
    b.cyl("*metal", 0xb0703c, 0.05, 1.15, w + 0.035, 0.075, 0.03, 26, 0.08, E).cyl("*metal", 0xd8975c, 0.05, 1.15, w + 0.052, 0.07, 0.004, 26, 0.07, E).bar("*metal", iron, 0.05, 1.23, w + 0.035, 0.05, 1.4, w + 0.035, 0.018, 0.008);
    for (let i = 0; i < 9; i++) b.ball("plain", [0xf0e6d4, 0xe4d4c0, 0xf4ece0][i % 3], 0.31 + 0.024 * sin(i * 2.2), 1.36 - i * 0.03, w + 0.05 + 0.014 * cos(i * 2.2), 0.021, 0.019, 0.021, 9, 6); b.rod("straw", 0xd8c088, 0.31, 1.41, w + 0.05, 0.31, 1.1, w + 0.05, 0.006, 5);
    for (let i = 0; i < 14; i++) { const a = wob(0.9), l = 0.16 + rand() * 0.07; b.rod("plain", [0x6f8a44, 0x5c7838, 0x86a054][i % 3], 0.45, 1.4, w + 0.05, 0.45 + sin(a) * l, 1.4 - cos(a) * l, w + 0.05 + wob(0.05), 0.003, 4, 0.0015).ball("plain", [0x7d9a4c, 0x688440, 0x95ae60][i % 3], 0.45 + sin(a) * l, 1.4 - cos(a) * l, w + 0.05 + wob(0.05), 0.012, 0.018, 0.008, 6, 4); }
    b.cyl("fabric", 0xc8543c, 0.45, 1.36, w + 0.05, 0.011, 0.014, 9);
    b.soft("grain", 0xa87848, 0.2, 1.62, w + 0.075, 0.92, 0.026, 0.15, 0.005); for (const x of [-0.16, 0.56]) b.bar("grain", 0x8a6038, x, 1.5, w + 0.01, x, 1.62, w + 0.12, 0.02);
    for (const [x, h, r, c] of [[-0.18, 0.13, 0.042, 0xc8482e], [-0.07, 0.15, 0.046, 0xd89a34], [0.05, 0.12, 0.04, 0x7a9a44], [0.16, 0.14, 0.044, 0x8a3a3a], [0.5, 0.16, 0.048, 0xd8b050]]) b.lathe("*plain", c, [[r * 0.94, 0], [r, 0.01], [r, h * 0.74], [r * 0.78, h * 0.86], [0, h * 0.86]], x, 1.646, w + 0.08, 16).cyl("*metal", 0xd8b868, x, 1.646 + h * 0.86, w + 0.08, r * 0.84, 0.018, 16);
    // At the back of the stove: salt in a box of wood, oil in a bottle, a mill.
    b.soft("grain", 0xb98a54, 0.02, TOP + 0.002, -0.255, 0.1, 0.07, 0.07, 0.005).soft("grain", 0xa87844, 0.02, TOP + 0.072, -0.258, 0.108, 0.012, 0.078, 0.004);
    b.lathe("*plain", 0x8a7a26, [[0.028, 0], [0.03, 0.006], [0.03, 0.12], [0.012, 0.16], [0.011, 0.2], [0, 0.2]], 0.12, TOP + 0.002, -0.262, 18).cyl("plain", 0xb98a5c, 0.12, TOP + 0.2, -0.262, 0.0095, 0.018, 10).lathe("grain", 0x6a3a20, [[0.022, 0], [0.024, 0.01], [0.015, 0.045], [0.021, 0.08], [0.02, 0.1], [0.008, 0.112], [0.013, 0.125], [0, 0.136]], 0.19, TOP + 0.002, -0.255, 16);
  }));
}
// The little table to his left: as high as the stove.
export const TABLE = { a: -0.79, w: 0.5, d: 0.6 };
const bench = () => mesh((b) => { const { a, w, d } = TABLE; b.soft("grain", 0xb07a48, a, TOP - 0.036, 0, w, 0.036, d, 0.006).box("grain", 0x8a5c38, a, TOP - 0.13, 0, w - 0.06, 0.094, d - 0.06); for (const x of [-1, 1]) for (const z of [-1, 1]) b.soft("grain", 0x8a5c38, a + x * (w / 2 - 0.045), 0, z * (d / 2 - 0.045), 0.05, TOP - 0.036, 0.05, 0.006); b.box("grain", 0x9a6a40, a, 0.24, 0, w - 0.06, 0.022, d - 0.06); });

// His sparks are kept: what has been compiled for them stays.
let lasting = null;
const lend = () => (lasting ??= { fat: motes(170, true) });

// ---------- the kitchen ----------
// k: what handiwork.js lends, o: what crafts.js tells about his order.
export function kitchen(k, o) {
  const s = k.g.s, [x0, z0] = stoveAt(s.estate), [room, level] = roomOf(s), F = frame(k, { on: [x0, z0, 0], free: true }), { light } = k, { sun, sky } = light, wall = z0 - (room === "kitchen" ? -8.3 : -11) - 0.11;
  const put = (m) => { k.scene.add(m); return m; }, stands = (m, a = 0, b = TOP, c = 0, yaw = 0) => { m.position.copy(F.at(a, b, c)); m.quaternion.copy(F.q).multiply(EU(0, yaw, 0)); return put(m); };

  // ---------- the light ----------
  // The evening comes in low through the window to his right and lies on the food, the rest is the fire and a lamp over his head.
  // gust: a breath goes through a fire, low: what stands on it keeps its flames down just now.
  const S = { gust: [0, 0], low: [1, 1], flash: 0, hiss: 0, fog: 1, serve: 0 }, burns = FIRES.map(() => ({ u: 0, to: 0, low: 1, crown: CROWN.none })), t0 = Math.random() * 99;
  const live = (i) => { const t = k.clock() + i * 7 + t0; return burns[i].u * (0.86 + 0.08 * sin(t * 11.3) + 0.06 * sin(t * 17.9 + 1)) + 0.7 * S.gust[i]; }, lampOf = (p, power, far, hex) => ({ p, far, hex, get u() { return power() > 0.01 ? 1 : 0; }, get power() { return power(); } });
  k.glows.length = 0;
  k.glows.push(lampOf(F.at(FIRES[0], TOP + 0.012, 0), () => 0.75 * live(0), 1.5, 0xff7a2a), lampOf(F.at(FIRES[1], TOP + 0.012, 0), () => 0.75 * live(1), 1.5, 0xff7a2a), lampOf(F.at(-0.55, TOP + 0.75, 0.3), () => 0.6, 2.6, 0xffc890));
  sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, { left: -0.72, right: 0.72, top: 0.72, bottom: -0.72, near: 0.3, far: 5 });
  sun.shadow.camera.updateProjectionMatrix(); sun.shadow.normalBias = 0.004; sun.shadow.bias = -0.0006;
  // Motes before his eyes would look like something in the pan.
  light.beams.visible = light.dust.m.visible = false;
  const set0 = light.set;
  light.set = () => {
    set0(0.72);
    light.dir.copy(F.u).multiplyScalar(0.74).addScaledVector(UP, 0.62).addScaledVector(F.h, 0.12).normalize();
    sun.target.position.copy(F.at(-0.15, TOP, 0.02)); sun.target.updateMatrixWorld(); sun.position.copy(sun.target.position).addScaledVector(light.dir, 2.4);
    sun.color.setHex(0xffd2a0); sun.intensity = 2.5; sky.color.setHex(0xb4b4c8); sky.groundColor.setHex(0x8a5c3c); sky.intensity = 1.0;
    U.air.value.setRGB(0.34, 0.25, 0.19);
    return light.state;
  };
  k.day(0.72);
  const seen = V();
  k.alive.push(() => { for (const h of k.hands) { seen.copy(h.p).applyMatrix4(k.cam.matrixWorldInverse); h.shown = seen.y > seen.z * 0.62 - 0.05; } });

  // The walls keep the evening out of his pan as little as they can: only what stands on the stove throws a shadow.
  k.site.root.traverse((m) => { if (m.isMesh) m.castShadow = false; });

  // ---------- what stands there ----------
  const fine = room === "kitchen" || level > 0;
  stands(stove({ fine }), 0, 0, 0); stands(dressing(wall), 0, 0, 0); stands(bench(), 0, 0, 0);
  const bed = embers(coals()), pit = pits(); bed.u.side.value = 0; stands(bed.m, 0, 0, 0); stands(pit.g, 0, 0, 0);
  const fire = blaze(2); FIRES.forEach((x, i) => fire.at[i].copy(F.at(x, TOP + 0.004, 0))); put(fire.m); k.drops.push(() => fire.m.dispose());
  const lids = FIRES.map((x) => { const m = stands(cover(), x, TOP, 0); m.visible = false; return m; });
  // The oven is shut and cold until a dish needs it. open: how far its door stands open, heat: how hot it is in there. at(a, b, c): a place in it, told from the middle of its rack.
  const room2 = chamber(), flap = door(), oven = { open: 0, heat: 0, flap, at: (a = 0, b = 0, c = 0) => F.at(a, RACK + b, c) }; stands(room2.g, 0, 0, 0); stands(flap.g, 0, OVEN.y - OVEN.h - 0.01, DEEP - 0.005);
  k.glows.push(lampOf(F.at(0, OVEN.y + 0.06, 0.1), () => 1.5 * oven.heat * (0.92 + 0.08 * sin(k.clock() * 7.3)), 1.3, 0xff7a30));
  const { fat } = lend(), steam = clouds(36), soft = halos(3);
  for (const q of fat.all) q.life = 0;
  put(fat.m); put(steam.m); put(soft.m); k.drops.push(() => { fat.m.geometry.dispose(); fat.m.removeFromParent(); steam.m.dispose(); soft.m.dispose(); });

  // ---------- what goes on by itself ----------
  // Fat that jumps, or drops of something else: little drops in the light.
  const spit = (p, n = 1, v = 1, hue = [1, 0.78, 0.42]) => { for (let i = 0; i < n; i++) { const a = rnd(0, 7), r = rnd(0.05, 0.34) * v; fat.add({ x: p.x + rnd(-0.01, 0.01), y: p.y, z: p.z + rnd(-0.01, 0.01), vx: cos(a) * r, vy: rnd(0.3, 1) * v, vz: sin(a) * r, life: rnd(0.16, 0.4), s: rnd(0.0014, 0.0036), r: hue[0], g: hue[1], b: hue[2], a: 0.9, fall: 5.5, drag: 0.8, low: F.base + TOP }); } };
  let crackle = 0;
  k.alive.push((t, dt) => {
    fire.tick(t + t0); pit.mat.uniforms.t.value = bed.u.t.value = steam.u.t.value = t; pit.mat.uniforms.live.value.set(burns[0].u + 0.3 * S.gust[0], burns[1].u + 0.3 * S.gust[1]); bed.u.gust.value = 0.5 * max(S.gust[0], S.gust[1]); steam.step(dt);
    fat.m.material.uniforms.high.value = (k.H * k.g.R.getPixelRatio()) / Math.tan((k.cam.fov * P) / 360); fat.step(dt);
    burns.forEach((q, i) => { q.u += (q.to - q.u) * (1 - exp(-dt * 7)); S.gust[i] *= exp(-dt * 3.2); q.low += (S.low[i] - q.low) * (1 - exp(-dt * 16)); fire.set(i, clamp(q.u + 0.16 * S.gust[i] + 0.05 * q.u * sin(t * 3.1 + i * 2), 0, 1.3) * q.low, q.crown, S.gust[i]); });
    S.flash *= exp(-dt * 6); flap.set(oven.open); room2.mat.uniforms.t.value = (t + t0) % 500; room2.mat.uniforms.heat.value = flap.mat.uniforms.heat.value = oven.heat;
    voice("fire", 0.1 * max(burns[0].u, burns[1].u) + 0.3 * max(S.gust[0], S.gust[1]), 0.3, 0);
    if ((crackle -= dt) < 0) { crackle = rnd(0.7, 2); if (burns[0].u + burns[1].u > 0.2) k.play("hand-crackle", 0.35); }
  });

  // ---------- his table ----------
  // The real one, without what is laid on it otherwise. In the end the dish stands there, at the corner from which he comes. places: where the others of his order find room, the nearest first.
  const old = k.site.items.filter((q) => q.name === "table").sort((a, b) => hypot(a.home.x - x0, a.home.z - z0) - hypot(b.home.x - x0, b.home.z - z0))[0], dine = (() => {
    const [x, z] = old ? [old.home.x, old.home.z] : [x0 - 2, z0 + 2.4], turn = old?.turn || 0, top = F.base + (old?.q.cloth ? 0.7845 : 0.7705), c = cos(turn), s2 = sin(turn), wide = old?.q.w || 1.5, far = old?.q.d || 0.9, cols = max(2, Math.floor((wide - 0.02) / 0.42 + 0.05)), step = (wide - 0.02) / cols, deep = far / 4, world = (a, b) => V(x + a * c + b * s2, top, z - a * s2 + b * c);
    if (old) { old.used = true; const b = new Batch(); b.on({ name: "thing" }, () => { b.at(0, 0); k.site.draw("table", b, { ...old.q, set: 0 }); }); const m = b.mesh(); m.position.copy(old.home); m.rotation.y = old.turn; put(m); }
    // Two rows of places, and between four of them there is always room for bread and for a mug.
    const grid = Array.from({ length: cols * 2 }, (_, i) => world(((i >> 1) - (cols - 1) / 2) * step, (i % 2 ? 1 : -1) * deep)), gaps = Array.from({ length: cols - 1 }, (_, i) => world((i + 1 - cols / 2) * step, 0)), home = V(x0, top, z0), near = (p, list) => list.sort((a, b) => a.distanceTo(p) - b.distanceTo(p)), main = near(home, grid).shift(), n = V().copy(home).sub(main).normalize(), side = V(n.z, 0, -n.x);
    // Does it lie on the table, so far from its edge?
    const on = (p, edge) => Math.abs((p.x - x) * c - (p.z - z) * s2) < wide / 2 - edge && Math.abs((p.x - x) * s2 + (p.z - z) * c) < far / 2 - edge;
    return { on, main, n, side, top, turn: atan2(n.x, n.z), places: near(main, grid), gaps: near(main, gaps), at: (a, c2, h = 0) => V().copy(main).addScaledVector(side, a).addScaledVector(n, c2).addScaledVector(UP, h) };
  })();
  // What lies beside it: a fork or a spoon, black bread on a little board, a mug.
  const lies = (m, p, turn) => { m.position.copy(p); m.rotation.y = turn; return put(m); }, steel = 0xb4bec4;
  const fork = (b) => { b.soft("*plain", steel, 0, 0.0015, 0.05, 0.009, 0.0028, 0.13, 0.0012).soft("*plain", steel, 0, 0.0015, -0.03, 0.021, 0.0028, 0.034, 0.0012); for (const x of [-0.0078, -0.0026, 0.0026, 0.0078]) b.soft("*plain", steel, x, 0.0018, -0.064, 0.003, 0.0024, 0.042, 0.001); }, spoon = (b) => b.soft("*plain", steel, 0, 0.0015, 0.045, 0.009, 0.0028, 0.14, 0.0012).ball("*plain", steel, 0, 0.0045, -0.05, 0.0185, 0.0042, 0.028, 18, 8);
  // Fork or spoon beside the plate, on the side where it is usual. Where the table ends or the next plate stands it moves a little around it.
  function lays({ spoon: soup, r = 0.185 }) {
    const m = put(mesh(soup ? spoon : fork)), first = soup ? 1 : -1, out = r + 0.036;
    m.visible = [first, -first].some((s3) => [0.04, -0.12, 0.2, -0.3, 0.4, -0.5, 0.62].some((b) => {
      const turn = dine.turn + s3 * b, c = cos(turn), q = sin(turn), p = V(dine.main.x + out * s3 * c + 0.02 * q, dine.top, dine.main.z - out * s3 * q + 0.02 * c), free = (v, list, far) => list.every((w) => hypot(w.x - v.x, w.z - v.z) > far);
      if (![0.118, -0.09].map((l) => V(p.x + l * q, 0, p.z + l * c)).every((v) => dine.on(v, 0.014) && free(v, dine.places, r + 0.012) && free(v, dine.gaps.slice(0, 1), 0.12) && free(v, dine.gaps.slice(1, 2), 0.06))) return false;
      m.position.copy(p); m.rotation.y = turn; return true;
    }));
  }
  const slice = (() => { const h = new T.Shape(), r = 0.014; h.moveTo(-0.036, 0); h.lineTo(0.036, 0); h.quadraticCurveTo(0.041, 0, 0.041, 0.006); h.lineTo(0.0405, 0.04); h.bezierCurveTo(0.055, 0.062, 0.03, 0.074, 0, 0.074); h.bezierCurveTo(-0.03, 0.074, -0.055, 0.062, -0.0405, 0.04); h.lineTo(-0.041, 0.006); h.quadraticCurveTo(-0.041, 0, -0.036, 0); return new T.ExtrudeGeometry(h, { depth: r, bevelEnabled: true, bevelThickness: 0.0015, bevelSize: 0.0015, bevelSegments: 1, curveSegments: 7 }).rotateX(-E); })();
  lies(mesh((b) => { b.soft("grain", 0xb98a54, 0, 0, 0, 0.21, 0.013, 0.125, 0.005); for (const [x, z, r, t] of [[-0.045, 0.036, 0.12, 0], [0.036, 0.032, -0.1, 0.11]]) b.frame(x, 0.0145 + t * 0.03, z, 0.0, r, t, () => b.geo("plain", 0x6b3c1c, slice, 0, 0, 0).geo("concrete", 0xd8a46c, slice, 0, 0.0022, -0.0045, [0.87, 1, 0.87])); }), dine.gaps[0], dine.turn + 0.3);
  lies(mug(), dine.gaps[1] || dine.at(0.3, -0.3), dine.turn + 0.7);
  k.glows.push(lampOf(dine.at(-0.25, 0.1, 0.6), () => 0.85 * S.serve, 2.6, 0xffc07a));

  // ---------- where he looks ----------
  const look = (a, c, [side, up, near], [da, db, dc] = [0, 0, 0]) => ({ p: F.at(a + side, TOP + up, c + near), at: F.at(a + da, TOP + db, c + dc), n: F.h });
  const view = {
    // He comes to it: all of his stove and the wall behind it.
    come: look(0, 0, [-0.1, 0.62, 0.82], [0.03, 0.04, -0.12]),
    pan: look(FIRES[0], 0, [-0.02, 0.315, 0.285], [0.018, 0.018, 0.012]), egg: look(FIRES[0], 0, [-0.02, 0.37, 0.335], [0.03, 0.03, 0.03]),
    pot: look(FIRES[0], 0, [-0.01, 0.49, 0.235], [0.012, 0.13, 0.008]), give: look(0.03, 0, [-0.01, 0.5, 0.42], [-0.01, 0.07, 0.03]),
    // The board on the little table beside it, and the oven: he bends down to it.
    board: look(TABLE.a + 0.04, 0.02, [0.03, 0.43, 0.31], [0, 0, 0.01]), oven: look(0, DEEP, [-0.02, 0.02, 0.78], [0, OVEN.y - TOP - 0.03, -0.1]),
  };

  // ---------- his hands ----------
  // Around a handle: p: where he holds it, ax: where his thumb points.
  const grab = (h, p, ax, stiff = 30, pose = "fist") => { k.busy(h); h.stiff = stiff; h.aim(...around(p, ax, h.elbow, h.side, 0.028, 0.03), pose); };
  // Otherwise: where the middle of his hand is, where his fingers point, where its back looks.
  const lay = (h, p, fingers, back, pose = "claw", stiff = 24) => { k.busy(h); h.stiff = stiff; h.aim(p, Hand.turn(fingers, back), pose); };
  // By the edge of a plate or a bowl, his fingers under it and his thumb over the rim. s2: from which side, -1 left, r: how wide it is, high: how high its rim: the deeper it is, the steeper lies his hand.
  const mixed = (a, b, w) => a.map((v, i) => v.map((q, j) => q + (b[i][j] - q) * w)), straight = [[0, 0.03, 0.05], [0, 0.03, 0.05], [0.02, 0.04, 0.05], [0.04, 0.05, 0.06]];
  const holds = (h, p, r, s2 = h.side, stiff = 30, u = F.u, c = F.h, high = 0.028) => {
    const w = clamp((high - 0.028) / 0.057), lean = 0.24 + 0.44 * w, side = Math.sign(s2), e = V().addScaledVector(u, side * 0.966).addScaledVector(c, 0.257), f = V().addScaledVector(u, -side * 0.9).addScaledVector(c, -0.43).normalize();
    lay(h, V().copy(p).addScaledVector(e, r + 0.024 + 0.006 * w).addScaledVector(UP, 0.002 + 0.05 * w), V().copy(f).multiplyScalar(cos(lean)).addScaledVector(UP, -sin(lean)), V().copy(f).multiplyScalar(-sin(lean)).addScaledVector(UP, -cos(lean)),
      { bend: straight, fan: 0.16, thumb: mixed([[-0.35, -0.8, -0.5], [-0.1, -0.14, -0.98], [0, 0.34, -0.94]], [[-0.25, -0.96, -0.08], [-0.1, -0.62, -0.78], [0, 0.25, -0.96]], w) }, stiff);
  };
  // His pan on a fire, the handle in his right hand. What is in it hangs on g, with its foot at PAN.bed. L: tx, tz: how far he leans it, to the right and to himself, from -1 to 1, lift: so high over the
  // fire, out: tipped over a plate, from 0 to 1. pose() lays it so, holds() his hand on it, over(x, z, y): a place in it, as a point of the world: x and z in millimetres from its middle.
  function skillet({ yaw = -0.62, fire = MAIN } = {}) {
    const g = new T.Group(), body = iron(), home = F.at(FIRES[fire], STAND, 0), L = { tx: 0, tz: 0, lift: 0, out: 0 }, Q = new T.Quaternion(), ax = V(), at = V(), grip = V(cos(-yaw) * 0.3, 0.053, sin(-yaw) * 0.3), thumb = V(-cos(-yaw), -0.14, -sin(-yaw));
    body.rotation.y = yaw; g.add(body); g.position.copy(home); g.quaternion.copy(F.q); put(g);
    return {
      g, L, home,
      // What it leans to goes down, and it comes up from the fire by as much as it needs for that.
      pose() { const l = hypot(L.tx, L.tz), a = 0.36 * l + 0.62 * L.out; g.quaternion.copy(F.q).multiply(Q.setFromAxisAngle(ax.set(L.tz + 1e-5, 0, -L.tx).normalize(), a)); g.position.copy(home).addScaledVector(UP, 0.137 * sin(a) * (1 - 0.3 * L.out) + 0.085 * L.out + L.lift).addScaledVector(F.h, 0.1 * L.out); },
      holds(stiff = 34) { g.updateMatrixWorld(true); grab(k.right, at.copy(grip).applyMatrix4(g.matrixWorld), ax.copy(thumb).transformDirection(g.matrixWorld), stiff); },
      over: (x, z, y = 0.014) => g.localToWorld(at.set(x * 0.001, PAN.bed + y, z * 0.001)),
    };
  }
  // A spoon or a ladle in his hand, its bowl at p. yaw: from where the stick comes, lean: how flat he likes to hold it, roll: a turn of his wrist, tip: it is tipped over x, held: where on the stick his hand is.
  // pot: what it dips into, { at, r, high }: then the stick comes over its wall, the nearer to it, the steeper.
  const POTTED = { r: 0.146, high: POT.high }, w1 = V(), w2 = V();
  function wield(tool, p, { pot = null, yaw = -0.7, lean = 1.12, roll = 0, tip = 0, held = 0.2, stiff = 40, hand = k.right } = {}) {
    const c = tool.g; c.visible = true; c.position.copy(p); c.quaternion.copy(F.q).multiply(EU(roll, yaw, tip));
    if (pot) { const { r, high } = { ...POTTED, ...pot }, x = w1.subVectors(p, pot.at).dot(F.u), z = w1.dot(F.h), dx = cos(-yaw), dz = sin(-yaw), b = x * dx + z * dz, far = -b + Math.sqrt(max(0, b * b + r * r - x * x - z * z)); lean = min(lean, atan2(max(0.004, far - tool.r), max(0.002, high - w1.y + 0.01))); }
    tool.lean(lean); c.updateMatrixWorld(true); grab(hand, tool.at(held, w1).applyMatrix4(c.matrixWorld), tool.way(w2).transformDirection(c.matrixWorld), stiff);
  }
  const say = (text) => { if (o.talk) k.line(text); };
  // What the small hand does: the first times it shows him everything. Later it only comes when he has done nothing for so many seconds, and sooner when something goes wrong: whoever has not cooked for weeks may have
  // forgotten it.
  const hush = (wrong) => (o.talk ? false : wrong ? 1.6 : 5);

  // ---------- the end ----------
  // He takes it to his table, and there it stands. dish: see cooking.js, r: what crafts.js says has come of it, skill: how well he has done it. He may go as soon as he likes: it is his already.
  function* serve(dish, r, skill) {
    const { g, r: wide = 0.185 } = dish, from = g.position.clone(), q0 = g.quaternion.clone(), goal = V().copy(dine.main), q1 = new T.Quaternion().setFromAxisAngle(UP, dine.turn), p = V(), hand = V(), many = min(6, max(0, r.good + r.more - 1)), bad = min(2, r.bad), none = many + bad;
    const rest = Array.from({ length: min(none, dine.places.length) }, (_, i) => ({ at: dine.places[i], turn: dine.turn + 0.7 * sin(i * 2.3 + 1), bad: i >= many, gold: i < many && i >= many - r.more, u: 0 }));
    dish.copies?.(rest);
    k.play("hand-lift", 0.7); S.fog = 1; burns.forEach((v) => (v.to *= 0.5)); k.line(null);
    const e0 = k.eye.pp.clone(), a0 = k.eye.aa.clone(), eye = V(), look2 = V(), size = clamp((wide / 0.185) ** 0.8, 0.66, 1), far = dine.at(0.015, 0.4 * size, 0.44 * size), aim = dine.at(0, 0.005, 0.005), aim2 = dine.at(0, 0.005, -0.014), near = dine.at(0.008, 0.262 * size, 0.29 * size), u2 = V(), h2 = V(); let moved = false;
    // His head goes ahead, and his hands bring it after.
    yield* over(0.95, (u) => {
      const w = ease(u), v = ease(min(1, u * 1.25)); eye.lerpVectors(e0, far, w); eye.y += 0.16 * sin(u * P); look2.lerpVectors(a0, aim, v); k.stand(eye, look2, 60);
      hand.subVectors(look2, eye).normalize().multiplyScalar(0.43).add(eye); hand.y = max(hand.y - 0.07, dine.top + 0.05);
      const c = ease(clamp(u / 0.3)), d = ease(clamp((u - 0.62) / 0.38)); p.lerpVectors(from, hand, c).lerp(goal, d); g.position.copy(p); g.quaternion.slerpQuaternions(q0, q1, v); S.serve = w;
      // The light of the window goes with him.
      if (!moved && u > 0.45) { moved = true; sun.target.position.copy(dine.main); sun.target.updateMatrixWorld(); sun.position.copy(dine.main).addScaledVector(light.dir, 2.4); }
      h2.copy(k.front); u2.set(h2.z, 0, -h2.x); // They come to it from the sides, never over the food.
      for (const h of k.hands) holds(h, p, wide + 0.11 * (1 - ease(clamp(u / 0.2))), h.side, 60, u2, h2, dish.edge);
    });
    g.position.copy(goal); g.quaternion.copy(q1); k.rest(6);
    k.play("cook-clay", 1); k.jolt(0.25, UP); k.buzz(10); k.play("cook-served"); k.line(r.line);
    const sec = rest.length ? clamp(0.25 + rest.length * 0.09, 0.3, 0.9) : 0, one = 0.3, last = dish.last?.(); let puff = 0, gone = false, on = !!last; if (last) last.next();
    yield* over(1.55 + sec, (u, t) => {
      if (k.thumb.hit) gone = true;
      if (on) on = !last.next(k.dt).done;
      k.stand(eye.lerpVectors(far, near, ease(u)), look2.lerpVectors(aim, aim2, ease(u)), 5);
      if ((puff -= k.dt) < 0) { puff = 0.12; steam.add(dine.at(rnd(-0.07, 0.07), rnd(-0.06, 0.05), dish.high || 0.04), rnd(0.07, 0.12), rnd(0.26, 0.42), 0, rnd(0.6, 0.9)); }
      rest.forEach((v, i) => { const w = clamp((t - 0.2 - (sec * i) / max(1, rest.length)) / one); if (w === v.u) return; v.u = w; if (w >= 1) { k.play(v.bad ? "craft-dull" : "cook-clay", 0.5, i); if (!v.bad) k.play("craft-clean", 0.5, v.gold ? 6 : min(5, i)); if (v.gold) k.burst(V(v.at.x, v.at.y + 0.04, v.at.z), UP, 10, "hot", 0.5); } });
      if (rest.length) dish.comes?.(rest);
    }, () => gone);
    if (skill > 0) k.play("craft-gold", 0.8); else if (skill < 0) k.play("craft-lost", 0.8);
  }
  // ---------- what falls on top ----------
  // Green onion, cut into little rings. put(i, where, how it lies, how large).
  function greens(n) {
    const mat = new T.MeshStandardMaterial({ roughness: 0.5 }), m = new T.InstancedMesh(new T.TorusGeometry(0.0042, 0.0015, 6, 12).rotateX(E), mat, n), X = new T.Matrix4(), none = new T.Matrix4().makeScale(0, 0, 0), C = new T.Color(), S3 = V(); m.frustumCulled = false; m.castShadow = true;
    for (let i = 0; i < n; i++) { m.setMatrixAt(i, none); m.setColorAt(i, C.setHex([0x6fa03c, 0x8cb850, 0x548a30, 0xa8cc70][i % 4])); }
    put(m); k.junk.push(mat); k.drops.push(() => m.dispose());
    return { m, put(i, p, q, size) { m.setMatrixAt(i, X.compose(p, q, S3.setScalar(size))); m.instanceMatrix.needsUpdate = true; } };
  }
  // ---------- many of a kind ----------
  // The rest of his order on the table, all of it in a few drawings. parts: [{ geo, mat, y, each, order }]: each: a drawing of many, or several of them, that belong to one plate. scale: how large
  // the food is on it. set(list): so many there will be, move(list): they come down on their places. parts: the drawings, in the same order.
  function crowd(parts, scale = 1) {
    const MOST = 8, X = new T.Matrix4(), Y = new T.Matrix4(), Z = new T.Matrix4(), C = new T.Color(), none = new T.Matrix4().makeScale(0, 0, 0), sets = parts.map((v) => {
      const own = v.each ? (v.each.isInstancedMesh ? v.each.count : v.each.length) : 1, geo = v.each?.isInstancedMesh ? v.geo.clone() : v.geo, m = new T.InstancedMesh(geo, v.mat, MOST * own);
      // What every one of them has of its own, every plate has again.
      for (const [name, a] of Object.entries(geo.attributes)) if (a.isInstancedBufferAttribute) { const list = new Float32Array(MOST * own * a.itemSize); for (let i = 0; i < MOST; i++) list.set(a.array.subarray(0, own * a.itemSize), i * own * a.itemSize); geo.setAttribute(name, new T.InstancedBufferAttribute(list, a.itemSize)); }
      for (let i = 0; i < MOST * own; i++) { m.setMatrixAt(i, none); m.setColorAt(i, C.setRGB(1, 1, 1)); }
      m.castShadow = m.receiveShadow = true; m.frustumCulled = false; m.renderOrder = v.order || 0; if (v.order) m.castShadow = false; m.visible = false; put(m); k.drops.push(() => m.dispose()); return { ...v, own, m };
    });
    return {
      parts: sets.map((v) => v.m),
      set(list) { for (const { own, m } of sets) { m.visible = list.length > 0; m.count = list.length * own; list.forEach((q, i) => { for (let j = 0; j < own; j++) m.setColorAt(i * own + j, q.bad ? C.setRGB(0.09, 0.065, 0.055) : C.setRGB(1, 1, 1)); }); m.instanceColor.needsUpdate = true; } },
      move(list) {
        list.forEach((q, i) => {
          if (q.u <= 0) return;
          X.makeRotationY(q.turn + 1.1 * (1 - ease(q.u))).setPosition(q.at.x, q.at.y + 0.3 * (1 - q.u * q.u), q.at.z);
          for (const { own, m, each, y = 0 } of sets) for (let j = 0; j < own; j++) {
            Y.makeTranslation(0, y, 0); if (y || each) Y.multiply(Z.makeScale(scale, scale, scale));
            if (each?.isInstancedMesh) { each.getMatrixAt(j, Z); Y.multiply(Z); } else if (each) { each[j].updateMatrix(); Y.multiply(each[j].matrix); }
            m.setMatrixAt(i * own + j, Y.premultiply(X));
          }
        });
        for (const { m } of sets) m.instanceMatrix.needsUpdate = true;
      },
    };
  }
  // The drawing of a thing of the house, or its paint.
  const solid = (g, paint) => { let m = null; g.traverse((q) => { if (!m && q.isMesh) m = q; }); return paint ? m.material : m.geometry; };

  return { k, o, s, F, S, view, look, put, stands, spit, steam, soft, burns, lids, room, level, at: F.at, grab, lay, holds, skillet, wield, say, hush, lays, serve, dine, greens, crowd, solid, oven,
    // How high a fire burns, and what stands on it: around a pan the flames lie flatter than around a pot.
    fire(i, u, around2) { burns[i].to = u; if (around2) burns[i].crown = CROWN[around2]; },
    crown(i, around2) { burns[i].crown = CROWN[around2]; },
    cover(i) { lids[i].visible = true; burns[i].to = burns[i].u = 0; },
  };
}
