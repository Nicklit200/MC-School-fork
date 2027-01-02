// His kitchen, for every dish he cooks himself: he stands at his own stove, in the corner where it really stands, and looks down on it. Two fires that live, the wall behind it with what hangs
// there, the light of the evening from the window to his right, steam, fat that jumps, and in the end his table with the dish on it. What a dish does with all that is written in
// dishes/, how to write one: see cooking.js. The stove: hob.js, pans and bowls: cookware.js, the sounds: cooksound.js, the door: crafts.js.
import * as T from "three";
import { U } from "./batch.js";
import { clamp, ease, out, over, span, tempo } from "./deeds.js";
import { apart, rand } from "./dice.js";
import { stoveAt } from "./estate.js";
import { voice } from "./craftsound.js";
import { FIRES, LUG, RING, STAND, TOP, blaze, coals, cover, stove } from "./hob.js";
import { EU, frame, mesh } from "./layers.js";
import { halos } from "./molten.js";
import { V, around } from "./palms.js";
import { clouds, embers } from "./roasting.js";
import { motes } from "./worksite.js";

const P = Math.PI, E = P / 2, { sin, cos, max, min, abs, exp, hypot, floor } = Math, UP = V(0, 1, 0), rnd = (a, b) => a + Math.random() * (b - a), wob = (v) => (rand() - 0.5) * v;
// The crown of flames around what stands on a fire: how wide at its foot, at its tips, and how high.
const CROWN = { pan: [0.15, 0.226, 0.066], pot: [0.136, 0.19, 0.125], none: [0.05, 0.098, 0.13] };
// The fire he cooks on, and the other one.
export const MAIN = 0, SIDE = 1;
// Where his stove is just now: the room, its level, the place.
export const roomOf = (s) => (s.estate?.kitchen > 0 ? ["kitchen", Math.min(2, s.estate.kitchen)] : ["house", Math.min(3, s.estate?.house || 0)]);

// ---------- what is around it ----------
// What hangs on the wall behind it, and the little table beside it. wall: how far that is from the middle of the stove.
function dressing(wall, level) {
  return mesh((b) => apart(617, () => {
    const iron = 0x3a3c3f, brass = 0xc89a48, w = -wall + 0.02;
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
    void brass; void level;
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
  const S = { gust: [0, 0], flash: 0, hiss: 0, fog: 1, serve: 0 }, burns = FIRES.map(() => ({ u: 0, to: 0, crown: CROWN.none })), t0 = Math.random() * 99;
  const live = (i) => { const t = k.clock() + i * 7 + t0; return burns[i].u * (0.86 + 0.08 * sin(t * 11.3) + 0.06 * sin(t * 17.9 + 1)) + 0.7 * S.gust[i]; }, lampOf = (p, power, far, hex) => ({ p, far, hex, u: 1, get power() { return power(); } });
  k.glows.length = 0;
  k.glows.push(lampOf(F.at(FIRES[0], TOP + 0.012, 0), () => 0.75 * live(0), 1.5, 0xff7a2a), lampOf(F.at(FIRES[1], TOP + 0.012, 0), () => 0.75 * live(1), 1.5, 0xff7a2a), lampOf(F.at(-0.55, TOP + 0.75, 0.3), () => 0.6, 2.6, 0xffc890));
  sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, { left: -0.72, right: 0.72, top: 0.72, bottom: -0.72, near: 0.3, far: 5 });
  sun.shadow.camera.updateProjectionMatrix(); sun.shadow.normalBias = 0.004; sun.shadow.bias = -0.0006;
  light.beams.visible = false;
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
  stands(stove({ fine }), 0, 0, 0); stands(dressing(wall, level), 0, 0, 0); stands(bench(), 0, 0, 0);
  const bed = embers(coals()); bed.u.side.value = 0; stands(bed.m, 0, 0, 0);
  const fire = blaze(2); FIRES.forEach((x, i) => fire.at[i].copy(F.at(x, TOP + 0.004, 0))); put(fire.m); k.drops.push(() => fire.m.dispose());
  const lids = FIRES.map((x) => { const m = stands(cover(), x, TOP, 0); m.visible = false; return m; });
  const { fat } = lend(), steam = clouds(36), soft = halos(3);
  for (const q of fat.all) q.life = 0;
  put(fat.m); put(steam.m); put(soft.m); k.drops.push(() => { fat.m.geometry.dispose(); fat.m.removeFromParent(); steam.m.dispose(); soft.m.dispose(); });

  // ---------- what goes on by itself ----------
  // Fat that jumps, or drops of something else: little drops in the light.
  const spit = (p, n = 1, v = 1, hue = [1, 0.78, 0.42]) => { for (let i = 0; i < n; i++) { const a = rnd(0, 7), r = rnd(0.05, 0.34) * v; fat.add({ x: p.x + rnd(-0.01, 0.01), y: p.y, z: p.z + rnd(-0.01, 0.01), vx: cos(a) * r, vy: rnd(0.3, 1) * v, vz: sin(a) * r, life: rnd(0.16, 0.4), s: rnd(0.0014, 0.0036), r: hue[0], g: hue[1], b: hue[2], a: 0.9, fall: 5.5, drag: 0.8, low: F.base + TOP }); } };
  let crackle = 0;
  k.alive.push((t, dt) => {
    fire.tick(t + t0); bed.u.t.value = steam.u.t.value = t; bed.u.gust.value = 0.5 * max(S.gust[0], S.gust[1]); steam.step(dt);
    fat.m.material.uniforms.high.value = (k.H * k.g.R.getPixelRatio()) / Math.tan((k.cam.fov * P) / 360); fat.step(dt);
    burns.forEach((q, i) => { q.u += (q.to - q.u) * (1 - exp(-dt * 7)); S.gust[i] *= exp(-dt * 3.2); fire.set(i, clamp(q.u + 0.16 * S.gust[i] + 0.05 * q.u * sin(t * 3.1 + i * 2), 0, 1.3), q.crown, S.gust[i]); });
    S.flash *= exp(-dt * 6);
    voice("fire", 0.1 * max(burns[0].u, burns[1].u) + 0.3 * max(S.gust[0], S.gust[1]), 0.3, 0);
    if ((crackle -= dt) < 0) { crackle = rnd(0.7, 2); if (burns[0].u + burns[1].u > 0.2) k.play("hand-crackle", 0.35); }
  });

  // ---------- where he looks ----------
  const look = (a, c, [side, up, near], [da, db, dc] = [0, 0, 0]) => ({ p: F.at(a + side, TOP + up, c + near), at: F.at(a + da, TOP + db, c + dc), n: F.h });
  const view = {
    // He comes to it: all of his stove and the wall behind it.
    come: look(0, 0, [-0.1, 0.62, 0.82], [0.03, 0.04, -0.12]),
    pan: look(FIRES[0], 0, [-0.02, 0.315, 0.285], [0.018, 0.018, 0.012]),
    pot: look(FIRES[0], 0, [-0.02, 0.5, 0.32], [0.01, 0.1, -0.01]),
  };
  return { k, o, s, F, S, view, look, put, stands, spit, steam, soft, burns, lids, room, level, at: F.at,
    // How high a fire burns, and what stands on it: around a pan the flames lie flatter than around a pot.
    fire(i, u, around2) { burns[i].to = u; if (around2) burns[i].crown = CROWN[around2]; },
    cover(i) { lids[i].visible = true; burns[i].to = burns[i].u = 0; },
  };
}
void [T, U, ease, out, over, span, tempo, LUG, RING, STAND, around, abs, hypot, floor];
