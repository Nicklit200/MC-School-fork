// The room of the car: how it looks. Corrugated iron behind and to the left, a low wall to the right and nothing over the car
// but two thin beams with lamps, so that from above one sees all of it. The bolt over the gate is the one on its flank.
// Measures and rules: carbay.js.
import * as T from "three";
import { Kit, ball, box, cone, cyl, stones } from "./models.js";
import { apart, rand } from "./dice.js";
import { bar, sheet, shine, tyre } from "./garage.js";

// Only a picture for the windows: at home the car stands in the garage of the house, see wings.js.
const DESK = { x: -1.55, z: -2.7, hw: 0.9, hd: 0.34 }, HOLE = [0.12, 0.2, 0.5, 1.75];
const P = Math.PI, W = 2.7, D = 3.2, any = (a) => a[Math.floor(rand() * a.length)];
const IRON = 0x47525a, DARK = 0x2b3338, SUN = 0xe9b83a, TILES = [0x7d8386, 0x737a7e, 0x868c8e, 0x787e82], STEEL = 0xc3ccd0;
const rod8 = new T.CylinderGeometry(0.5, 0.5, 1, 8), bead = new T.SphereGeometry(0.5, 6, 4);

// The bolt, from two wedges and a bar between them: [x, y] points of a flat shape.
const BOLT = new T.ExtrudeGeometry(new T.Shape([[-0.34, 0.06], [0.1, 0.5], [0.02, 0.12], [0.36, 0.1], [-0.12, -0.5], [-0.02, -0.06]].map((p) => new T.Vector2(...p))), { depth: 0.12, bevelEnabled: false }).translate(0, 0, -0.06);

function floor(k, step) {
  const nx = 4, nz = 5, w = (W * 2) / nx, d = (D * 2) / nz, [hx, hz, hw, hd] = HOLE;
  for (let j = 0; j < nz; j++) { for (let i = 0; i < nx; i++) k.add("metal", box, TILES[(i * 3 + j) % 4], [-W + (i + 0.5) * w, 0.02, -D + (j + 0.5) * d], [w - 0.02, 0.052, d - 0.02], [0, 0, 0], 1.6); step(0, 0.1, -D + (j + 0.5) * d); }
  // The pit: dark, with the light of a lamp on its far wall, a frame in warning colours, two steps down.
  k.add("plain", box, 0x0d0e0f, [hx, 0.05, hz], [hw * 2, 0.01, hd * 2]).add("plain", box, 0x4a3c28, [hx, 0.056, hz - hd + 0.1], [hw * 2 - 0.06, 0.004, 0.16]).add("plain", box, 0x2c251b, [hx - hw + 0.07, 0.056, hz], [0.1, 0.004, hd * 2 - 0.06]).add("plain", box, 0x33383b, [hx, 0.058, hz + hd - 0.16], [hw * 2 - 0.1, 0.004, 0.18]).add("plain", box, 0x24282a, [hx, 0.058, hz + hd - 0.36], [hw * 2 - 0.1, 0.004, 0.16]);
  for (const s of [-1, 1]) for (let i = 0; i < 14; i++) k.add("plain", box, i % 2 ? DARK : SUN, [hx + s * (hw + 0.045), 0.056, hz - hd + (i + 0.5) * (hd / 7)], [0.08, 0.02, hd / 7]);
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) k.add("plain", box, i % 2 ? SUN : DARK, [hx - hw + (i + 0.5) * (hw / 2), 0.056, hz + s * (hd + 0.045)], [hw / 2, 0.02, 0.08]);
  step(hx, 0.1, hz);
  // What dripped here for years.
  for (const [x, z, r] of [[-1.45, 0.7, 0.26], [1.5, -1.0, 0.2], [1.75, 2.0, 0.16], [-1.0, 2.5, 0.2]]) for (let i = 0; i < 7; i++) { const a = i * 1.9 + x, far = i ? r * (0.35 + rand() * 0.45) : 0, q = i ? r * (0.7 + rand() * 0.8) : r * 1.7; k.add("shiny", ball, 0x3a3835, [x + Math.cos(a) * far, 0.049, z + Math.sin(a) * far], [q, 0.004, q * (0.7 + rand() * 0.5)], [0, a, 0]); }
  // Where the wheels go in.
  for (const s of [-1, 1]) k.add("plain", box, 0xcfc4b0, [hx + s * 1.2, 0.05, 1.6], [0.05, 0.004, D * 1.9 - 3]);
}
function walls(k, step) {
  const RUST = [0x7f98a0, 0x8fa6ac, 0xa9674a, 0x7f98a0, 0x8fa6ac, 0xb98a5a, 0x7f98a0];
  // Behind: iron with two windows high up.
  for (let i = 0; i < 9; i++) { const x = -W + 0.31 + i * ((W * 2 - 0.62) / 8), glass = i === 5 || i === 7; sheet(k, [x, glass ? 0.72 : 1.18, -D + 0.05], 0.63, glass ? 1.36 : 2.28, RUST[(i * 2) % 7]); if (glass) k.add("shiny", box, 0x33525c, [x, 1.72, -D + 0.04], [0.56, 0.56, 0.02]).add("shiny", box, IRON, [x, 1.72, -D + 0.06], [0.03, 0.56, 0.03]).add("shiny", box, IRON, [x, 1.72, -D + 0.06], [0.56, 0.03, 0.03]).add("metal", box, RUST[i % 7], [x, 2.15, -D + 0.05], [0.63, 0.34, 0.03]); if (i % 2) step(x, 1.2, -D + 0.1); }
  for (let i = 0; i < 10; i++) { const z = -D + 0.34 + i * ((D * 2 - 0.68) / 9); sheet(k, [-W + 0.04, 1.14, z], 0.66, 2.2, RUST[(i * 3 + 1) % 7], { turn: P / 2 }); if (i % 2) step(-W + 0.1, 1.1, z); }
  // To the right only boards, breast high.
  for (let i = 0; i < 5; i++) for (let j = 0; j < 2; j++) k.add("wood", box, any([0xb08a5c, 0x9a7650, 0xc09a68]), [W - 0.06, 0.14 + i * 0.185, (j - 0.5) * D], [0.06, 0.16, D - 0.03], [(rand() - 0.5) * 0.02, 0, 0]);
  k.add("wood", box, 0xd2ab74, [W - 0.06, 1.0, 0], [0.16, 0.06, D * 2]);
  step(W - 0.1, 0.7, 0);
  // Posts and the beams between them.
  for (const [x, z] of [[-W + 0.06, -D + 0.08], [W - 0.06, -D + 0.08], [-W + 0.06, D - 0.1], [W - 0.06, D - 0.1], [W - 0.06, -0.9], [W - 0.06, 1.1]]) k.add("metal", box, IRON, [x, 1.3, z], [0.13, 2.56, 0.13]);
  k.add("metal", box, IRON, [-W + 0.06, 2.5, 0], [0.1, 0.1, D * 2]).add("metal", box, IRON, [W - 0.06, 2.5, 0], [0.09, 0.09, D * 2]).add("metal", box, IRON, [0, 2.5, -D + 0.08], [W * 2, 0.1, 0.1]);
  step(0, 2.5, -1);
}
function roof(k, step) {
  const ROOF = [0x4f8fa8, 0x5fa0b8, 0xa85a3c, 0x4f8fa8, 0x9aa9ae, 0x5fa0b8, 0x4f8fa8, 0xb0643f];
  for (let i = 0; i < 8; i++) { sheet(k, [-W + 0.34 + i * ((W * 2 - 0.68) / 7), 2.63 + (i % 2) * 0.03, -D + 0.62], 0.74, 1.5, ROOF[i], { flat: true, slope: 0.2 }); if (i % 2) step(-W + i * 0.7, 2.6, -D + 0.6); }
  tyre(k, 1.7, 2.72, -D + 0.5, 0.28, [P / 2 - 0.2, 0, 0]);
  k.add("rock", stones[1], 0xb8b0b4, [-0.6, 2.74, -D + 0.4], [0.3, 0.2, 0.26]).add("metal", rod8, 0x6a747a, [-1.9, 2.9, -D + 0.5], [0.18, 0.7, 0.18]).add("metal", cone, 0x59646b, [-1.9, 3.28, -D + 0.5], [0.34, 0.16, 0.34]);
  // Two thin beams over the car with the lamps at their ends, not over it.
  for (const z of [-0.55, 1.5]) {
    k.add("shiny", box, 0x5a656c, [0, 2.52, z], [W * 2 - 0.1, 0.07, 0.06]);
    for (const x of [-1.75, 1.95]) k.add("shiny", box, DARK, [x, 2.4, z], [0.015, 0.2, 0.015]).add("shiny", new T.CylinderGeometry(0.1, 0.27, 0.18, 10, 1, true), 0x3f7f6a, [x, 2.24, z]).add("shiny", rod8, 0x3f7f6a, [x, 2.335, z], [0.19, 0.03, 0.19]).add("plain", bead, 0xd8d0bc, [x, 2.17, z], [0.24, 0.12, 0.24]);
    step(0, 2.5, z);
  }
}
function gate(k, step) {
  const z = D - 0.1;
  for (const s of [-1, 1]) for (let i = 0; i < 9; i++) k.add("plain", box, i % 2 ? DARK : SUN, [s * (W - 0.06), 0.2 + i * 0.2, z + 0.02], [0.17, 0.2, 0.17]);
  // Nothing but a thin beam over the way in. The gate itself has run back on its two rails and lies under the roof.
  k.add("metal", box, 0x5d6b73, [0, 2.56, z], [W * 2, 0.09, 0.09]);
  for (const s of [-1, 1]) k.add("shiny", box, 0x8f9aa0, [s * (W - 0.24), 2.4, 0.4], [0.05, 0.05, D * 2 - 1]);
  k.add("shiny", box, 0x8f9fa6, [0, 2.4, -D + 1.24], [W * 2 - 0.5, 0.05, 0.2]);
  for (let i = 0; i < 9; i++) k.add("shiny", box, 0xaeb8bd, [W - 0.3, 2.3 - i * 0.12, z + 0.04], i % 2 ? [0.03, 0.12, 0.012] : [0.012, 0.12, 0.03]);
  step(0, 2.7, z);
  // The sign stands on the roof: a bolt, nothing else.
  const X = -0.35, Y = 3.3, Z = -D + 0.95, back = 0.5;
  k.add("wood", box, 0x5a3324, [X, Y, Z - 0.05], [1.62, 0.94, 0.05], [-back, 0, 0]).add("shiny", box, 0xe0722c, [X, Y, Z - 0.01], [1.52, 0.84, 0.05], [-back, 0, 0]).add("shiny", box, 0x1b1918, [X, Y + 0.006, Z + 0.012], [1.4, 0.72, 0.05], [-back, 0, 0]);
  k.add("shiny", BOLT, 0xf6c33e, [X, Y + 0.03, Z + 0.05], [0.94, 0.72, 0.3], [-back, 0, -0.35]);
  for (const x of [-0.6, 0.6]) bar(k, "shiny", IRON, [X + x, Y - 0.1, Z - 0.08], [X + x, 2.75, Z - 0.5], 0.05);
  for (let i = 0; i < 11; i++) k.add("plain", bead, 0xe8dcc0, [-W + 0.5 + i * 0.44, 2.48 - (i % 2 ? 0.07 : 0), z + 0.06], [0.08, 0.1, 0.08]);
  step(X, Y, Z);
}
function inventory(k, step) {
  const { x, z, hw, hd } = DESK;
  // The bench: iron legs, thick boards, a vice, a red box, tins. Over it a board where every tool has its place.
  for (const i of [-1, 1]) for (const j of [-1, 1]) k.add("metal", box, 0x5d6b73, [x + i * (hw - 0.07), 0.44, z + j * (hd - 0.06)], [0.09, 0.84, 0.09]);
  k.add("wood", box, 0x8d7450, [x, 0.3, z], [hw * 2 - 0.12, 0.06, hd * 2 - 0.1]);
  for (let i = 0; i < 3; i++) k.add("wood", box, any([0xd9b47e, 0xc9a36c, 0xe2c08c]), [x, 0.9, z - hd + ((i + 0.5) * hd * 2) / 3], [hw * 2 + 0.06, 0.08, (hd * 2) / 3 - 0.015]);
  k.add("shiny", box, 0xc5382a, [x - 0.55, 1.05, z], [0.46, 0.22, 0.26]).add("shiny", box, 0xe0564a, [x - 0.55, 1.17, z], [0.48, 0.03, 0.28]).add("shiny", box, 0x2f6f9a, [x + 0.68, 1.02, z + 0.12], [0.2, 0.16, 0.3]).add("shiny", box, 0x3f86b2, [x + 0.68, 1.13, z + 0.12], [0.22, 0.12, 0.26]).add("plain", box, 0xeee6d2, [x + 0.12, 0.955, z + 0.1], [0.32, 0.02, 0.24], [0, 0.25, 0]).add("plain", box, 0xb5562c, [x - 0.4, 0.44, z], [0.5, 0.22, 0.4]).add("wood", box, 0xb99468, [x + 0.3, 0.44, z], [0.46, 0.24, 0.4]);
  for (const [u, hex, h] of [[-0.12, 0xe0a02c, 0.2], [0.02, 0x4f7f4a, 0.16], [0.34, 0xb9c4c8, 0.14]]) k.add("shiny", rod8, hex, [x + u, 0.94 + h / 2, z - 0.2], [0.12, h, 0.12]);
  k.add("plain", box, 0xe4c890, [x, 1.62, -D + 0.12], [1.7, 0.8, 0.03]);
  for (let i = 0; i < 9; i++) k.add("shiny", box, i % 3 ? STEEL : 0xc5382a, [x - 0.72 + i * 0.17, 1.72 - i * 0.012, -D + 0.15], [0.03, 0.44 - i * 0.03, 0.02], [0, 0, 0.04]).add("shiny", rod8, STEEL, [x - 0.72 + i * 0.17, 1.94 - i * 0.024, -D + 0.15], [0.085, 0.02, 0.085], [P / 2, 0, 0]);
  step(x, 1.2, z);
  // A rack with boxes and cans, new tyres standing, a jack.
  for (const y of [0.36, 0.92, 1.46]) k.add("metal", box, 0x6d7d86, [1.2, y, -D + 0.42], [1.86, 0.05, 0.5]);
  for (const i of [-1, 1]) for (const j of [-1, 1]) k.add("metal", box, 0x55646c, [1.2 + i * 0.9, 0.84, -D + 0.42 + j * 0.22], [0.05, 1.66, 0.05]);
  for (const [a, y, w, h, hex, kind] of [[-0.62, 0.39, 0.42, 0.34, 0xb5562c, "plain"], [-0.1, 0.39, 0.4, 0.3, 0xb99468, "wood"], [0.5, 0.39, 0.5, 0.36, 0x3c6a86, "shiny"], [-0.55, 0.95, 0.5, 0.3, 0xc9a36c, "wood"], [0.1, 0.95, 0.34, 0.36, 0x5f7a45, "shiny"], [0.62, 0.95, 0.36, 0.26, 0xc5382a, "shiny"], [-0.4, 1.49, 0.6, 0.24, 0x8a5a3a, "wood"], [0.45, 1.49, 0.4, 0.3, 0xd8a83c, "plain"]]) k.add(kind, box, hex, [1.2 + a, y + h / 2, -D + 0.44], [w, h, 0.36], [0, (rand() - 0.5) * 0.14, 0]);
  step(1.2, 1, -D + 0.5);
  // On the left: four tyres on a rail, a drum, the compressor.
  for (const y of [0.5, 1.12]) bar(k, "metal", 0x6d7d86, [-W + 0.4, y, -1.62], [-W + 0.4, y, 0.92], 0.05);
  for (const zz of [-1.62, -0.35, 0.92]) bar(k, "metal", 0x55646c, [-W + 0.22, 0.05, zz], [-W + 0.4, 1.2, zz], 0.05);
  for (let i = 0; i < 6; i++) tyre(k, -W + 0.42, 0.8 + (i % 2) * 0.0, -1.42 + i * 0.4, 0.31, [0, 0.12, 0]);
  k.add("metal", cyl, 0x3f6f86, [-W + 0.44, 0.47, 1.62], [0.5, 0.84, 0.5]).add("shiny", rod8, 0x2c4f60, [-W + 0.44, 0.895, 1.62], [0.44, 0.02, 0.44]);
  for (const y of [0.3, 0.62]) k.add("metal", cyl, 0x33596c, [-W + 0.44, y, 1.62], [0.52, 0.035, 0.52]);
  step(-W + 0.4, 0.8, 0);
  // Hub caps on the left wall, a fan belt, and the number of the box: one stroke.
  for (const [zz, y, r] of [[-1.3, 1.72, 0.19], [-0.8, 1.6, 0.15], [-0.36, 1.75, 0.17]]) k.add("shiny", rod8, 0x9aa2a5, [-W + 0.1, y, zz], [r * 2, 0.04, r * 2], [0, 0, P / 2]).add("shiny", rod8, 0x5d686d, [-W + 0.125, y, zz], [r * 0.9, 0.03, r * 0.9], [0, 0, P / 2]);
  step(-W + 0.2, 1.6, -0.8);
}
// Warm light on the floor and around the lamps, only since the car stands here.
const GLOW = [[0xff9a3c, -1.75, 0.075, -0.55, 2.8, 2.6, true], [0xff9a3c, 1.95, 0.076, -0.55, 2.8, 2.6, true], [0xff9a3c, -1.75, 0.077, 1.5, 2.8, 2.6, true], [0xff9a3c, 1.95, 0.078, 1.5, 2.8, 2.6, true], [0xffb45a, 0.12, 0.08, 0.3, 4.4, 6, true], ...[-0.55, 1.5].flatMap((z) => [-1.75, 1.95].map((x) => [0xffc878, x, 2.17, z + 0.05, 1.3, 1.3])), ...Array.from({ length: 11 }, (_, i) => [0xffa040, -W + 0.5 + i * 0.44, 2.44, D + 0.0, 0.4, 0.4])];

// lit: the car stands in it. steps and grow: see garage.js.
export function carhall(lit = false) {
  return apart(8900, () => {
    const k = new Kit(), steps = [], count = () => Object.fromEntries(Object.entries(k.parts).map(([m, list]) => [m, list.reduce((a, o) => a + o.attributes.position.count, 0)])), step = (x, y, z) => steps.push({ x, y, z, at: count() });
    floor(k, step); walls(k, step); inventory(k, step); roof(k, step); gate(k, step);
    const kinds = Object.keys(k.parts), root = k.mesh(), frame = [...root.children], light = shine(GLOW);
    root.name = "carbay";
    light.visible = lit;
    root.add(light);
    Object.assign(root.userData, { steps, base: 0, lights: (on) => (light.visible = on), grow(n) {
      const all = n >= steps.length, at = all ? null : steps[Math.max(0, n) - 1]?.at || {};
      frame.forEach((m, i) => { const many = all ? Infinity : at[kinds[i]] || 0; m.geometry.setDrawRange(0, many); m.visible = many > 0; });
    } });
    return root;
  });
}
