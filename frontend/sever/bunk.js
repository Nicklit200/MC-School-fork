// What somebody has with him behind a locked door: a mattress with a blanket, a candle, tins and water, and what he has pushed
// before the door. And the bolt outside. Where all of it lies is told by bunk() in rooms.js.
import * as T from "three";
import { Batch } from "./batch.js";
import { apart, rand } from "./dice.js";
import { human, pose, unpack } from "./models.js";
import { living } from "./folk3d.js";

const P = Math.PI, any = (l) => l[Math.floor(rand() * l.length)], wob = (v) => (rand() - 0.5) * v;
const TICK = 0xc9bb98, STRIPE = 0x7f4a3c, SHEET = 0xe6dcc6, TIN = 0xc2b48c, WAX = 0xf4e6c4, WOOD = 0xb48a5c, DARK = 0x5c4630, IRON = 0x6a7276;
const BLANKETS = [0x8a3a34, 0x3f6a62, 0x4c5688, 0x8a6a34, 0x6a4a6a], LABELS = [0xb8382c, 0x2f6aa0, 0xd8a52c, 0x4a8a4a];

// Drawn in the materials of the yard, so that it looks the same in a wagon and in a hospital.
export const picture = (draw, seed = 1) => { const b = new Batch(); b.at(0, 0); draw(b); return unpack(b, [Infinity], seed); };

// Long along its own x, his head at the left end. sick: nobody has slept in it for a long time.
function mattress(b, blanket, sick) {
  b.soft("canvas", TICK, 0, 0.01, 0, 1.88, 0.15, 0.82, 0.06);
  for (let i = 0; i < 6; i++) b.box("*plain", STRIPE, -0.78 + i * 0.31, 0.158, 0, 0.055, 0.008, 0.78);
  b.soft("canvas", SHEET, -0.67, 0.15, wob(0.08), 0.4, 0.13, 0.58, 0.05, 0, wob(0.3));
  if (sick) { b.soft("canvas", blanket, 0.35, 0.13, 0.12, 0.9, 0.1, 0.8, 0.05, 0, 0.35).soft("canvas", blanket, 0.05, 0.02, 0.5, 0.6, 0.08, 0.4, 0.04, 0, 0.8); return; }
  // Thrown back, as he has got up from it just now.
  b.soft("canvas", blanket, 0.36, 0.14, 0.02, 1.08, 0.075, 0.86, 0.035, 0, 0.04).soft("canvas", blanket, -0.12, 0.17, 0.05, 0.26, 0.1, 0.84, 0.05, 0, 0.12).box("*plain", SHEET, 0.62, 0.216, 0.02, 0.07, 0.006, 0.84).box("*plain", SHEET, 0.76, 0.216, 0.02, 0.04, 0.006, 0.84);
}
// Three of them on the lid of a tin. Where they burn is told by flames().
const CANDLES = [[0, 0, 0.19], [0.085, 0.045, 0.12], [-0.07, 0.065, 0.08]];
function candles(b, burnt) {
  b.cyl("*metal", 0xa9aca4, 0, 0, 0, 0.15, 0.022, 14);
  for (const [x, z, h] of CANDLES) { const tall = burnt ? 0.03 : h; b.cyl("*plain", WAX, x, 0.022, z, 0.034, tall, 8, 0.03).cyl("*plain", WAX, x, 0.022, z, 0.055, 0.014, 8, 0.04); if (!burnt) b.box("plain", 0x1c1410, x, 0.02 + tall, z, 0.008, 0.024, 0.008); }
}
const tin = (b, x, z, y = 0, lying = false) => { const c = any(LABELS); if (lying) b.cyl("*metal", TIN, x, y - 0.007, z, 0.055, 0.13, 10, 0.055, P / 2, rand() * 6).cyl("*plain", c, x, y + 0.02, z, 0.0565, 0.075, 10, 0.0565, P / 2, 0); else b.cyl("*metal", TIN, x, y, z, 0.055, 0.13, 10).cyl("*plain", c, x, y + 0.025, z, 0.0565, 0.08, 10); };
const bottle = (b, x, z, y = 0) => b.cyl("*plain", 0xbfe2ee, x, y, z, 0.044, 0.21, 9).cyl("*plain", 0xa8d2e4, x, y + 0.21, z, 0.044, 0.06, 9, 0.018).cyl("*plain", 0x2a62a8, x, y + 0.265, z, 0.021, 0.028, 8);
function food(b, eaten) {
  // A crate upside down is his table.
  b.box("wood", WOOD, 0, 0, 0, 0.46, 0.2, 0.34); for (const z of [-0.12, 0, 0.12]) b.box("wood", 0xd0a878, 0, 0.2, z, 0.48, 0.022, 0.1);
  tin(b, -0.15, -0.06, 0.222); tin(b, -0.03, -0.09, 0.222); tin(b, -0.09, 0.05, 0.222);
  if (!eaten) { tin(b, -0.09, -0.06, 0.352); bottle(b, 0.12, -0.08, 0.222); bottle(b, 0.2, 0.01, 0.222); }
  b.box("*plain", 0xd8b070, 0.09, 0.222, 0.08, 0.16, 0.05, 0.1, 0, 0.4).cyl("*metal", 0xd8d4c8, -0.2, 0.222, 0.09, 0.036, 0.07, 9);
  for (let i = 0; i < 3; i++) tin(b, 0.3 + i * 0.11, 0.16 + wob(0.12), 0, i !== 1);
  bottle(b, -0.33, 0.1);
}
export function rucksack(b, hex = 0x6a6f4a) {
  b.soft("canvas", hex, 0, 0, 0, 0.4, 0.46, 0.26, 0.09, -0.12).soft("canvas", hex, 0, 0.36, 0.03, 0.42, 0.16, 0.3, 0.07, 0.1).soft("canvas", 0x575c3c, 0, 0.06, 0.16, 0.28, 0.24, 0.1, 0.04);
  for (const x of [-0.11, 0.11]) b.box("*plain", 0x3b2b1d, x, 0.06, 0.155, 0.035, 0.42, 0.13);
  b.cyl("canvas", 0x9a4a3c, 0, 0.42, -0.02, 0.09, 0.5, 9, 0.09, 0, 0, P / 2);
}
// What he has pushed before the door, and away from it again.
const PILE = [
  (b) => { b.frame(0, 0.02, 0, 0, 0, 0, () => { b.box("wood", 0x8a6242, 0, 0, 0, 0.66, 0.86, 0.42).box("wood", 0x6e4c32, 0, 0.86, 0, 0.72, 0.05, 0.48); for (const y of [0.1, 0.36, 0.62]) b.box("wood", 0x9c7450, 0, y, 0.215, 0.58, 0.21, 0.02).ball("*metal", 0xc8a860, 0, y + 0.1, 0.235, 0.025); }); },
  (b) => { b.frame(0, 0.36, 0, 1.45, 0.4, 0, () => { b.box("wood", 0x9a7048, 0, 0, 0, 0.44, 0.045, 0.42); for (const [x, z] of [[-0.18, -0.17], [0.18, -0.17], [-0.18, 0.17], [0.18, 0.17]]) b.box("wood", DARK, x, -0.42, z, 0.045, 0.42, 0.045); for (const x of [-0.18, 0.18]) b.box("wood", DARK, x, 0.04, -0.19, 0.045, 0.46, 0.04); for (const y of [0.2, 0.4]) b.box("wood", 0x9a7048, 0, y, -0.19, 0.4, 0.08, 0.03); }); },
  (b) => { for (const [x, y, z, a, k] of [[0, 0, 0, 0.1, 1], [0.05, 0.47, 0.02, -0.25, 0.86]]) b.frame(x, y, z, 0, a, 0, () => { b.box("plank", WOOD, 0, 0, 0, 0.56 * k, 0.46 * k, 0.5 * k); for (const v of [0, 0.38 * k]) b.box("wood", 0xd0a878, 0, v, 0, 0.6 * k, 0.07, 0.54 * k); }); },
];

// Everything that lies there, in one drawing. at: from bunk() in rooms.js, y: the floor. what: "one", "guest": it is still warm,
// "left", "dead": it is not. Returns the group; userData.flames: where the candles burn, or nothing.
export function belongings(at, what, seed = 1) {
  const g = new T.Group(), old = what === "left" || what === "dead";
  apart(4400 + (seed % 977), () => {
    const hex = any(BLANKETS), turn = rand() * 6;
    g.add(picture((b) => {
      b.at(at.bed[0], at.bed[1], at.bed[2]);
      mattress(b, hex, what === "dead");
      b.at(at.candle[0], at.candle[1], turn);
      candles(b, old);
      b.at(at.food[0], at.food[1], turn * 0.3);
      food(b, old);
      // A book, and what he has slept in.
      b.at((at.bed[0] + at.candle[0]) / 2, (at.bed[1] + at.candle[1]) / 2, turn).box("*plain", 0x7a2f2a, 0.1, 0.165, 0, 0.17, 0.035, 0.12).box("*plain", 0xeee4cc, 0.1, 0.17, 0.004, 0.16, 0.026, 0.117);
      at.pile.forEach(([x, z, a], i) => { b.at(x, z, a); PILE[(seed + i) % PILE.length](b); });
      if (what === "one") { b.at(at.bag[0], at.bag[1], turn); rucksack(b, 0x5f6a78); }
    }, seed));
  });
  g.userData.candle = old ? null : [at.candle[0], at.candle[1]];
  return g;
}
// The flames of the candles, and the light they throw: added to what is there, so black is nothing.
export function flames([x, z], y, wide = 2.1) {
  const g = new T.Group(), cone = new T.LatheGeometry([[0.001, 0], [0.018, 0.014], [0.014, 0.036], [0.001, 0.078]].map((p) => new T.Vector2(...p)), 7), mat = new T.MeshBasicMaterial({ color: 0xffc860, fog: false, toneMapped: false });
  for (const [u, v, h] of CANDLES) { const f = new T.Mesh(cone, mat); f.position.set(u, h + 0.036, v); g.add(f); }
  const plane = new T.PlaneGeometry(wide * 2, wide * 2, 14, 14).rotateX(-P / 2), at = plane.attributes.position, col = new Float32Array(at.count * 3), hex = new T.Color(0xff9a3c);
  for (let i = 0; i < at.count; i++) { const k = 0.62 * Math.max(0, 1 - Math.hypot(at.getX(i), at.getZ(i)) / wide) ** 2; col.set([hex.r * k, hex.g * k, hex.b * k], i * 3); }
  plane.setAttribute("color", new T.BufferAttribute(col, 3));
  const pool = new T.Mesh(plane, new T.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: T.AdditiveBlending, depthWrite: false, fog: false }));
  pool.position.y = 0.03;
  pool.renderOrder = 1;
  g.add(pool);
  g.position.set(x, y, z);
  g.userData.burn = (t) => { const k = 0.86 + 0.09 * Math.sin(t * 9.1) + 0.07 * Math.sin(t * 15.7 + 1); pool.material.color.setScalar(k); g.children.forEach((f, i) => { if (f !== pool) f.scale.set(1, k + 0.12 * Math.sin(t * 11 + i * 2), 1); }); };
  return g;
}
// Somebody who has not lived to see it: he lies on his mattress, his blanket over him up to his chest.
export function sleeper([x, z, turn], y, seed) {
  const g = new T.Group(), look = { who: "sleeper", skin: 0x9a8f80, hairColor: [0x3a2c22, 0x8a8478, 0x5a3820][seed % 3], hair: seed % 2 ? 0 : 4, beard: seed % 3 ? 2 : 0, top: [0x5a5f58, 0x6a4a40, 0x44505e][seed % 3], pants: 0x3c3a38, boots: 0x2a2421 }, r = living(look) || human(look);
  pose(r, { idle: 0 });
  r.head.rotation.set(0.1, 0.5, 0);
  r.arms[0].up.rotation.set(-0.5, 0, 0.18); r.arms[0].low.rotation.x = -1.7;
  // His feet at the right end of the mattress, his head on the pillow.
  r.g.rotation.set(-P / 2 + 0.04, P / 2, 0, "YXZ");
  r.g.position.set(0.92, 0.27, 0);
  r.g.scale.setScalar(0.96);
  g.add(r.g, picture((b) => { b.soft("canvas", BLANKETS[seed % BLANKETS.length], 0.42, 0.2, 0, 1.06, 0.26, 0.76, 0.1).soft("canvas", BLANKETS[seed % BLANKETS.length], -0.12, 0.27, 0, 0.16, 0.18, 0.74, 0.07); }, seed));
  g.position.set(x, y, z);
  g.rotation.y = turn;
  return g;
}
// What holds a door shut from outside when no boards are nailed over it: a beam in two iron hooks. It looks along +z.
export function latch(w) {
  return picture((b) => {
    for (const x of [-w / 2 - 0.06, w / 2 + 0.06]) b.box("*metal", IRON, x, 0.9, 0.13, 0.07, 0.3, 0.03).box("*metal", IRON, x, 0.92, 0.2, 0.07, 0.05, 0.14).box("*metal", IRON, x, 0.92, 0.265, 0.07, 0.2, 0.03);
    b.box("wood", 0xd8b684, 0, 0.98, 0.2, w + 0.44, 0.14, 0.09, 0, 0, 0.012).box("*metal", IRON, 0, 0.965, 0.2, 0.05, 0.17, 0.115);
    // Somebody has painted a sign on it: do not open.
    b.at(0, 0).box("*plain", 0xb8302a, 0, 1.4, 0.075, 0.4, 0.06, 0.006, 0, 0, 0.78).box("*plain", 0xb8302a, 0, 1.4, 0.076, 0.4, 0.06, 0.006, 0, 0, -0.78);
  });
}
// Boards over the door of a box, as bolt() in houses.js nails them over the others.
export const boards = (w, seed) => apart(7100 + (seed % 97), () => picture((b) => { for (const [y, r, hex] of [[0.42, 0.1, 0xe6cfae], [1.02, -0.14, 0xd0b088], [1.55, 0.07, 0xdcc09a]]) { b.box("wood", hex, wob(0.06), y, 0.13, w + 0.34, 0.2, 0.05, 0, 0, r); for (const x of [-w / 2 - 0.06, w / 2 + 0.06]) for (const t of [0.05, 0.14]) b.cyl("*metal", 0x4a4e50, x, y + t + x * Math.sin(r), 0.16, 0.018, 0.012, 6, 0.018, P / 2); } }, seed));
