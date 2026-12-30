// The forester's lodge in the pine wood: an old log cabin that has been besieged for days. The picture, the door that shakes
// under their fists and opens at last, and the light that flickers behind it. What goes on there: den.js, and who besieges it:
// siege.js.
import * as T from "three";
import { Kit, ball, box, coarsely, cone, cyl, human, torus } from "./models.js";
import { apart, rand } from "./dice.js";
import { createSmoke } from "./smoke.js";
export { inView, lurk } from "./lurk.js";

const P = Math.PI;
// The cabin stands a little to the left of its middle, the chimney makes up for it. Front: where the wall ends.
const LEFT = -1.72, RIGHT = 1.28, BACK = -1.42, FRONT = 1.2, EAVE = 2.12, PITCH = 1.28, MID = (LEFT + RIGHT) / 2;
// The door in it: middle, half width, height.
const DOOR = { x: MID, half: 0.47, high: 1.72 };
// Where somebody stands who works at the door, and where one steps to who comes out of it.
export const SILL = [DOOR.x + 0.12, FRONT + 1.12], STEP = [DOOR.x + 1.12, FRONT + 0.98];
// The top of the chimney, where the smoke comes from.
export const POT = [RIGHT + 0.34, 4.02, -0.35];

const turn = new T.Quaternion(), euler = new T.Euler(), tone = new T.Color(), UP = new T.Vector3(0, 1, 0);
// The window: middle and height. Where the light of it falls out.
const PANE = { x: DOOR.x + 1.03, y: 1.24, z: FRONT + 0.15 };

// ---------- the cabin ----------
const stone = new T.IcosahedronGeometry(0.5, 0);
const mix = (hex, k) => tone.setHex(hex).multiplyScalar(k).getHex();
function cabin(g) {
  const log = (x, y, z, l, along, d = 0.265) => {
    const shade = 0.9 + rand() * 0.22;
    g.add("wood", cyl, mix(0xc4b096, shade), [x, y, z], [d, l, d], along ? [0, 0, P / 2] : [P / 2, 0, 0]);
    // The cut ends are pale.
    for (const i of [-1, 1]) g.add("plain", cyl, mix(0xc9a26c, shade), along ? [x + (i * l) / 2, y, z] : [x, y, z + (i * l) / 2], [d * 0.86, 0.02, d * 0.86], along ? [0, 0, P / 2] : [P / 2, 0, 0]);
  };
  const rock = (hex, x, y, z, w, h, d) => g.add("rock", stone, mix(hex, 0.85 + rand() * 0.3), [x, y, z], [w, h, d], [rand() * 0.5, rand() * 6, rand() * 0.4]);
  const wide = RIGHT - LEFT, deep = FRONT - BACK, cz = (FRONT + BACK) / 2;
  // On field stones, so that it does not rot.
  for (let x = LEFT; x <= RIGHT + 0.1; x += 0.42) if (Math.abs(x - DOOR.x) > 0.5) rock(0x9a969c, x, 0.07, FRONT + 0.02, 0.46, 0.3, 0.36);
  for (let z = BACK; z <= FRONT; z += 0.42) for (const x of [LEFT, RIGHT]) rock(0x9a969c, x, 0.07, z, 0.36, 0.3, 0.46);
  // Eight logs high. In front they leave out the door.
  for (let i = 0; i < 8; i++) {
    const y = 0.28 + i * 0.245, out = 0.2 + (i % 2) * 0.05, door = y < DOOR.high + 0.12, a = DOOR.x - DOOR.half - 0.1, b = DOOR.x + DOOR.half + 0.1;
    log(MID, y, BACK, wide + out * 2, true);
    if (door) { log((LEFT - out + a) / 2, y, FRONT, a - LEFT + out, true); log((RIGHT + out + b) / 2, y, FRONT, RIGHT + out - b, true); }
    else log(MID, y, FRONT, wide + out * 2, true);
    for (const x of [LEFT, RIGHT]) log(x, y + 0.12, cz, deep + out * 2, false);
  }
  // The gables.
  for (let i = 0; i < 5; i++) { const y = EAVE + 0.1 + i * 0.245, l = wide * (1 - (y - EAVE + 0.05) / PITCH); if (l > 0.3) { log(MID, y, FRONT, l, true); log(MID, y, BACK, l, true); } }
  // Shingles, row over row, some of them mossy, some crooked.
  const run = wide / 2, slope = Math.atan2(PITCH, run), over = 0.34, long = Math.hypot(run + over, ((run + over) * PITCH) / run), z0 = BACK - 0.26, z1 = FRONT + 0.3, rows = 8;
  for (const side of [-1, 1]) for (let r = 0; r < rows; r++) {
    const u = (r + 0.5) / rows, d = long * u, x = MID + side * Math.cos(slope) * d, y = EAVE + PITCH - Math.sin(slope) * d + 0.13;
    for (let z = z0 + (r % 2 ? 0.1 : 0); z < z1 - 0.06;) {
      const w = Math.min(z1 - z, 0.24 + rand() * 0.16), moss = rand() < 0.13 + (side < 0 ? 0.12 : 0) + (r > 5 ? 0.1 : 0);
      g.add("wood", box, mix(moss ? 0x86a05c : [0xa49a90, 0x90867c, 0xb4aa9c, 0x857a72][Math.floor(rand() * 4)], 0.82 + rand() * 0.3), [x, y + rand() * 0.02, z + w / 2], [long / rows + 0.12, 0.045, w - 0.018], [0, 0, side * -(slope - 0.1) + (rand() - 0.5) * 0.06]);
      z += w;
    }
  }
  for (const side of [-1, 1]) {
    // A dark layer under them, the boards at the gable, and the two on top.
    const x = MID + (side * Math.cos(slope) * long) / 2, y = EAVE + PITCH - (Math.sin(slope) * long) / 2 + 0.06;
    g.add("wood", box, 0x3d3029, [x, y, (z0 + z1) / 2], [long, 0.06, z1 - z0 - 0.06], [0, 0, side * -slope]);
    for (const z of [z0, z1]) g.add("wood", box, 0x8a6a4c, [x, y - 0.01, z], [long + 0.04, 0.17, 0.06], [0, 0, side * -slope]);
    g.add("wood", box, 0x9a7c5c, [MID + side * 0.1, EAVE + PITCH + 0.15, (z0 + z1) / 2], [0.27, 0.05, z1 - z0 + 0.08], [0, 0, side * -slope]);
  }
  // The chimney at its right side, wide at the foot.
  for (let i = 0; i < 17; i++) {
    const y = 0.15 + i * 0.225, w = i < 6 ? 0.36 : i < 9 ? 0.36 - (i - 5) * 0.035 : 0.24, x0 = i < 9 ? RIGHT + 0.33 : POT[0];
    for (let j = 0; j < 6; j++) { const a = j * 1.047 + i * 0.5; rock([0xaaa4a8, 0x8f8a90, 0xbab2b2, 0x9c948e][(i + j) % 4], x0 + Math.cos(a) * w * 0.8, y, POT[2] + Math.sin(a) * w * 1.15, 0.4, 0.3, 0.36); }
  }
  g.add("plain", cyl, 0x171311, [POT[0], POT[1] - 0.02, POT[2]], [0.34, 0.02, 0.36]);
  // The window behind its bars, and a light in it. One of the shutters lies on the ground, the other one: see shutter().
  const { x: wx, y: wy, z: wz } = PANE;
  g.add("glow", box, 0xffc46a, [wx, wy, wz], [0.5, 0.5, 0.02]).add("glow", box, 0xffe6ae, [wx - 0.05, wy - 0.06, wz + 0.005], [0.26, 0.26, 0.02]);
  for (const i of [-1, 1]) g.add("wood", box, 0x6a4a34, [wx + i * 0.29, wy, wz + 0.02], [0.09, 0.68, 0.1]).add("wood", box, 0x6a4a34, [wx, wy + i * 0.29, wz + 0.02], [0.66, 0.09, 0.1]);
  for (const i of [-1, 0, 1]) g.add("plain", cyl, 0x2c3032, [wx + i * 0.135 + (i > 0 ? 0.015 : 0), wy, wz + 0.05], [0.036, 0.56, 0.036], [0, 0, i > 0 ? 0.12 : 0]);
  g.add("plain", box, 0x2c3032, [wx, wy + 0.02, wz + 0.055], [0.54, 0.036, 0.028]).add("wood", box, 0x9a7c5c, [wx, wy - 0.36, wz + 0.09], [0.78, 0.05, 0.2]);
  for (let i = 0; i < 3; i++) g.add("wood", box, [0x7a5a40, 0x6c4e38, 0x846248][i], [wx + 0.5 + i * 0.1, 0.05 + i * 0.012, FRONT + 0.62 + i * 0.05], [0.11, 0.035, 0.56], [0, 0.5, 0.05]);
  // The frame of the door, the step before it, and what is seen inside.
  for (const i of [-1, 1]) g.add("wood", box, 0x6f4f38, [DOOR.x + i * (DOOR.half + 0.06), DOOR.high / 2 + 0.06, FRONT + 0.03], [0.13, DOOR.high + 0.12, 0.3]);
  g.add("wood", box, 0x6f4f38, [DOOR.x, DOOR.high + 0.16, FRONT + 0.03], [DOOR.half * 2 + 0.36, 0.15, 0.34]);
  for (const [z, y, w] of [[FRONT + 0.34, 0.12, 1.25], [FRONT + 0.55, 0.115, 1.3]]) g.add("wood", box, 0xa98a68, [DOOR.x, y, z], [w, 0.06, 0.19]);
  for (const i of [-1, 1]) g.add("wood", box, 0x6f5a46, [DOOR.x + i * 0.5, 0.05, FRONT + 0.44], [0.12, 0.09, 0.44]);
  g.add("wood", box, 0x6a4c36, [MID, 0.085, cz], [wide - 0.2, 0.03, deep - 0.2]);
  // A fire burns in there. As long as the door is shut it shows only through the cracks.
  g.add("glow", box, 0xc98238, [DOOR.x, 0.11, FRONT - 0.36], [0.92, 0.02, 0.84]).add("glow", box, 0xf0b05a, [DOOR.x, 0.125, FRONT - 0.24], [0.66, 0.02, 0.56]);
  g.add("glow", box, 0x8a5026, [DOOR.x - 0.35, 0.95, FRONT - 0.98], [1.8, 1.75, 0.03]).add("glow", box, 0xd88f42, [DOOR.x - 0.1, 0.7, FRONT - 0.95], [0.75, 1.1, 0.03]).add("glow", box, 0x6a3c1e, [LEFT + 0.2, 0.95, FRONT - 0.55], [0.03, 1.75, 0.9]);
  // Antlers on a shield above the door.
  const hy = DOOR.high + 0.62, hz = FRONT + 0.2;
  g.add("wood", cyl, 0x5b3c28, [DOOR.x, hy, hz], [0.3, 0.06, 0.36], [P / 2, 0, 0]).add("plain", ball, 0xd9ccb2, [DOOR.x, hy, hz + 0.07], [0.15, 0.2, 0.12]);
  const bone = (x1, y1, z1, x2, y2, z2, r) => { const d = new T.Vector3(x2 - x1, y2 - y1, z2 - z1), l = d.length(), e = euler.setFromQuaternion(turn.setFromUnitVectors(UP, d.normalize()), "YXZ"); g.add("plain", cyl, 0xe2d4b6, [(x1 + x2) / 2, (y1 + y2) / 2, (z1 + z2) / 2], [r, l + r * 0.4, r], [e.x, e.y, e.z]); };
  for (const i of [-1, 1]) {
    const line = [[0.05, 0.06, 0.08], [0.25, 0.17, 0.18], [0.45, 0.33, 0.24], [0.52, 0.6, 0.18]].map(([x, y, z]) => [DOOR.x + i * x, hy + y, hz + z]);
    for (let j = 0; j < 3; j++) bone(...line[j], ...line[j + 1], 0.062 - j * 0.009);
    for (const [j, x, y, z] of [[1, 0.2, 0.44, 0.3], [2, 0.7, 0.42, 0.32], [2, 0.36, 0.62, 0.32]]) bone(...line[j], DOOR.x + i * x, hy + y, hz + z, 0.042);
  }
  // Firewood under the eave: the cut ends look at him.
  for (let r = 0; r < 4; r++) for (let j = 0; j < 4 - (r > 2); j++) {
    const x = LEFT + 0.02 + j * 0.2 + (r % 2) * 0.1, y = 0.13 + r * 0.175, d = 0.17 + rand() * 0.035, z = FRONT + 0.36 + rand() * 0.06;
    g.add("bark", cyl, mix(0xb98a68, 0.85 + rand() * 0.3), [x, y, z], [d, 0.44, d], [P / 2, 0, 0]).add("plain", cyl, mix(0xe0b87c, 0.88 + rand() * 0.2), [x, y, z + 0.225], [d * 0.84, 0.014, d * 0.84], [P / 2, 0, 0]);
  }
  // The block on which he split it: a deep mark in the wood, chips around it, and two pieces that he left.
  const bx = RIGHT + 0.12, bz = FRONT + 0.98;
  g.add("bark", cyl, 0xb08468, [bx, 0.22, bz], [0.52, 0.46, 0.52]).add("wood", cyl, 0xf4d09a, [bx, 0.455, bz], [0.47, 0.02, 0.47]);
  g.add("plain", box, 0x3a281b, [bx - 0.02, 0.468, bz + 0.02], [0.03, 0.012, 0.3], [0, 0.7, 0]).add("plain", box, 0x5a4230, [bx + 0.09, 0.468, bz - 0.05], [0.02, 0.012, 0.17], [0, 1.1, 0]);
  for (let i = 0; i < 9; i++) { const a = i * 2.4, r = 0.36 + (i % 4) * 0.12; g.add("wood", box, 0xffdfa8, [bx + Math.cos(a) * r, 0.025, bz + Math.sin(a) * r], [0.11, 0.025, 0.05], [0, a * 1.7, 0.2]); }
  for (const [x, z, a] of [[0.42, 0.3, 0.5], [0.1, 0.52, 1.9]]) g.add("bark", cyl, 0xb98a68, [bx + x, 0.09, bz + z], [0.17, 0.42, 0.17], [P / 2, a, 0]).add("plain", cyl, 0xe0b87c, [bx + x + Math.sin(a) * 0.215, 0.09, bz + z + Math.cos(a) * 0.215], [0.14, 0.014, 0.14], [P / 2, a, 0]);
  traces(g);
}
// Four nails side by side have torn the wood, and hands have left what was on them. x, y: middle, z: the wall, turned: a wall
// at the side.
const nails = (g, x, y, z, l, lean, turned) => { for (let i = 0; i < 4; i++) { const u = (i - 1.5) * 0.045, w = l * (1 - Math.abs(i - 1.4) * 0.16); g.add("wood", box, 0xf6d6a2, turned ? [z, y - i * 0.012, x + u] : [x + u, y - i * 0.012, z], turned ? [0.014, w, 0.016] : [0.016, w, 0.014], turned ? [lean, 0, 0] : [0, 0, lean]); } };
const smear = (g, x, y, z, w, h, lean, turned) => g.add("wood", ball, 0x5c1510, turned ? [z, y, x] : [x, y, z], turned ? [0.02, h, w] : [w, h, 0.02], turned ? [lean, 0, 0] : [0, 0, lean]);
// What days of siege have left on the walls and before the door.
function traces(g) {
  const wall = FRONT + 0.135, right = RIGHT + 0.135;
  for (const [x, y, l, lean] of [[DOOR.x - 0.78, 1.32, 0.42, 0.2], [DOOR.x - 1.02, 0.98, 0.34, -0.3], [DOOR.x + 0.62, 1.62, 0.3, 0.5], [DOOR.x + 1.5, 1.08, 0.44, 0.24], [DOOR.x + 1.34, 0.72, 0.36, -0.36]]) nails(g, x, y, wall, l, lean);
  for (const [z, y, l, lean] of [[0.86, 1.3, 0.46, 0.2], [0.55, 1.04, 0.34, -0.34], [-1.02, 1.22, 0.4, 0.26]]) nails(g, z, y, right, l, lean, true);
  for (const [x, y, w, h, lean] of [[DOOR.x - 0.84, 1.1, 0.13, 0.42, 0.3], [DOOR.x + 0.68, 1.28, 0.12, 0.36, -0.24], [DOOR.x + 1.42, 0.86, 0.16, 0.44, 0.4]]) smear(g, x, y, wall, w, h, lean);
  for (const [z, y, w, h, lean] of [[0.74, 1.16, 0.15, 0.4, 0.3], [-0.98, 0.98, 0.13, 0.36, -0.3]]) smear(g, z, y, right, w, h, lean, true);
  // Splinters lie under the door, and dark spots before it.
  for (let i = 0; i < 12; i++) g.add("wood", box, 0xf2cf98, [DOOR.x - 0.62 + rand() * 1.3, 0.028, FRONT + 0.72 + rand() * 0.5], [0.1 + rand() * 0.12, 0.022, 0.03], [0, rand() * 6, 0]);
  for (const [x, z, w] of [[-0.7, 2.35, 0.5], [0.35, 2.25, 0.4], [2.15, 1.4, 0.45]]) spill(g, x, z, w);
  // The water butt from under the eave: they have pushed it over.
  const bx = LEFT - 0.62, bz = FRONT + 0.72, a = 0.42;
  g.add("wood", cyl, 0x9a7450, [bx, 0.3, bz], [0.56, 0.78, 0.56], [P / 2, a, 0]).add("wood", cyl, 0xae865e, [bx, 0.3, bz], [0.62, 0.4, 0.62], [P / 2, a, 0]);
  for (const i of [-0.27, 0.27]) g.add("plain", cyl, 0x2e2a28, [bx + Math.sin(a) * i, 0.3, bz + Math.cos(a) * i], [0.61, 0.05, 0.61], [P / 2, a, 0]);
  g.add("plain", cyl, 0x17110d, [bx + Math.sin(a) * 0.392, 0.3, bz + Math.cos(a) * 0.392], [0.48, 0.012, 0.48], [P / 2, a, 0]);
  spill(g, bx + 0.42, bz + 0.72, 0.62, 0x2f3420);
  // Whoever came too near in the first days.
  for (const [x, z, dir, back, v] of [[-1.72, 3.05, 2.3, true, 0], [0.98, 2.98, -1.9, false, 1], [2.72, 1.62, 0.5, true, 2]]) fallen(g, x, z, dir, back, v);
}
// A dark spot on the ground: no round one, it has run where it wanted.
function spill(g, x, z, w, hex = 0x33170f) { for (let i = 0; i < 6; i++) { const a = i * 2.4 + x, r = w * (i ? 0.42 : 0); g.add("plain", cyl, mix(hex, 0.86 + (i % 3) * 0.12), [x + Math.cos(a) * r, 0.008 + i * 0.0007, z + Math.sin(a) * r], [w * (i ? 0.34 + (i % 3) * 0.16 : 1), 0.012, w * (i ? 0.26 + (i % 2) * 0.16 : 0.74)], [0, a, 0]); } }
// One of the dead, for good: all of him goes into the same piece as the house. back: he lies on it, else on his face.
function fallen(k, x, z, dir, back, v) {
  const grey = [0x6f7a66, 0x7d8274, 0x66705f][v], r = coarsely(() => human({ skin: grey, torn: true, dark: 0x16110f, boots: 0x201a17, pants: [0x2b3038, 0x3a332a, 0x282c2a][v], hair: [0, 5, 1][v], hairColor: 0x1f1a16, top: [0x4a3630, 0x374038, 0x59503e][v] })), limb = (j, a, b, c = 0) => j.rotation.set(a, c, b);
  // Nobody falls straight.
  limb(r.arms[0].up, back ? -0.5 : -2.5, -1.15 - v * 0.2); limb(r.arms[0].low, -0.7, 0); limb(r.arms[1].up, back ? -0.2 : -2.1, 0.75 + v * 0.3); limb(r.arms[1].low, -1.1, 0);
  limb(r.legs[0].up, -0.35, -0.22); limb(r.legs[0].low, 0.75, 0); limb(r.legs[1].up, 0.05, 0.3); limb(r.legs[1].low, 0.2, 0);
  limb(r.head, back ? 0.1 : -0.35, 0.2, back ? 0.6 : -1);
  r.g.rotation.set(back ? -1.52 : 1.5, dir, 0, "YXZ");
  r.g.position.set(x, back ? 0.13 : 0.17, z);
  r.g.updateMatrixWorld(true);
  r.g.traverse((m) => {
    if (!m.isMesh) return;
    const geo = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone();
    for (let i = 0, c = geo.attributes.color.array; i < c.length; i++) c[i] *= 0.72;
    (k.parts.plain ??= []).push(geo.applyMatrix4(m.matrixWorld));
    m.geometry.dispose();
  });
  // What has run out of him is dry by now.
  spill(k, x - Math.sin(dir) * (back ? 1 : -1), z - Math.cos(dir) * (back ? 1 : -1), 0.72);
}
// The leaf hangs on its left side and swings out: thick old planks with iron across them, and it needs all of that.
const SEAMS = [0.2, 0.4, 0.6, 0.8].map((u) => u * DOOR.half * 2);
function leaf(parent) {
  const g = new T.Group(), k = new Kit(), w = DOOR.half * 2, h = DOOR.high;
  g.position.set(DOOR.x - DOOR.half, 0.1, FRONT + 0.06);
  for (let i = 0; i < 5; i++) k.add("wood", box, [0x6e4b34, 0x5c3d2b, 0x785239, 0x62422e, 0x6a4832][i], [(i + 0.5) * (w / 5), h / 2 + (i % 2) * 0.012, 0], [w / 5 - 0.022, h, 0.085]);
  for (const y of [0.3, h / 2 + 0.02, h - 0.28]) {
    k.add("shiny", box, 0x3a3f42, [w / 2, y, 0.05], [w - 0.03, 0.105, 0.03]).add("wood", box, 0x5a4030, [w / 2, y, -0.055], [w - 0.06, 0.13, 0.03]);
    for (let i = 0; i < 5; i++) k.add("shiny", ball, 0x6a7074, [(i + 0.5) * (w / 5), y, 0.068], [0.045, 0.045, 0.03]);
    k.add("shiny", cyl, 0x2c3032, [0.005, y, 0.05], [0.07, 0.16, 0.07]);
  }
  k.add("shiny", torus, 0x7a8084, [w - 0.15, h / 2 - 0.17, 0.075], [0.15, 0.17, 0.16]).add("shiny", box, 0x43494c, [w - 0.15, h / 2 - 0.09, 0.055], [0.09, 0.1, 0.02]);
  // Fists and nails, for days.
  const face = 0.046;
  for (const [x, y, l, lean] of [[0.26, 1.18, 0.34, 0.22], [0.62, 1.24, 0.3, -0.28], [0.44, 0.6, 0.3, 0.12], [0.76, 0.56, 0.26, 0.4]]) nails(k, x, y, face, l, lean);
  for (const [x, y, a, b, lean] of [[0.3, 1.02, 0.17, 0.4, 0.2], [0.66, 1.06, 0.2, 0.34, -0.3], [0.52, 1.42, 0.14, 0.12, 0], [0.2, 0.62, 0.12, 0.26, 0.3]]) smear(k, x, y, face + 0.002, a, b, lean);
  k.mesh(g);
  parent.add(g);
  return g;
}
// The shutter that still hangs, by its lower hinge.
function shutter(parent) {
  const g = new T.Group(), k = new Kit();
  g.position.set(PANE.x + 0.33, PANE.y - 0.27, PANE.z + 0.07);
  for (let i = 0; i < 3; i++) k.add("wood", box, [0x7a5a40, 0x846248, 0x6c4e38][i], [0.055 + i * 0.105, 0.28, 0], [0.095, 0.6, 0.035]);
  for (const y of [0.1, 0.46]) k.add("wood", box, 0x5b3f2c, [0.16, y, 0.026], [0.3, 0.06, 0.02]);
  nails(k, 0.17, 0.3, 0.022, 0.26, 0.3);
  k.mesh(g);
  g.rotation.set(0, -0.5, -0.24);
  parent.add(g);
  return g;
}
// Light, added to what is there, so black is nothing. steady: what falls out of the open door. uneasy: the window, what comes
// through the cracks of the shut door, and both on the ground before the wall: it flickers when they beat against the house.
const steady = new T.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: T.AdditiveBlending, depthWrite: false, fog: false }), uneasy = steady.clone();
function light(parent, lay, how) {
  const geo = new T.BufferGeometry(), pos = [], col = [], idx = [];
  for (const [w, h, tilt, [x, y, z], k, fall] of lay) {
    const g = new T.PlaneGeometry(w, h, 6, 6).rotateX(tilt).translate(x, y, z), p = g.attributes.position, uv = g.attributes.uv, first = pos.length / 3;
    for (let i = 0; i < p.count; i++) { pos.push(p.getX(i), p.getY(i), p.getZ(i)); tone.setHex(0xff9a40).multiplyScalar(k * fall(uv.getX(i) * 2 - 1, 1 - uv.getY(i))); col.push(tone.r, tone.g, tone.b); }
    for (const i of g.index.array) idx.push(first + i);
    g.dispose();
  }
  geo.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
  geo.setAttribute("color", new T.Float32BufferAttribute(col, 3));
  geo.setIndex(idx);
  const m = new T.Mesh(geo, how);
  m.renderOrder = 1;
  parent.add(m);
  return m;
}
// On the ground: strongest at the wall, and nothing at its sides.
const pool = (u, v) => Math.max(0, 1 - u * u) * Math.max(0, 1 - v) ** 1.4 * Math.min(1, v * 7 + 0.25), flat = (x, z, w, d, k) => [w, d, -P / 2, [x, 0.045, z + d / 2], k, pool];
// Those of the shut door come last: they go out when it opens.
const HALO = [flat(PANE.x, FRONT + 0.2, 1.25, 1.7, 0.26), [0.9, 0.9, 0, [PANE.x, PANE.y, PANE.z + 0.03], 0.5, (u, v) => Math.max(0, 1 - Math.hypot(u, v * 2 - 1))]];
const CRACKS = [flat(DOOR.x, FRONT + 0.12, 1.15, 1, 0.3), ...SEAMS.map((x) => [0.05, DOOR.high - 0.06, 0, [DOOR.x - DOOR.half + x, 0.1 + DOOR.high / 2, FRONT + 0.104], 2.4, (u, v) => (1 - Math.abs(u)) * (0.45 + 0.55 * Math.abs(Math.sin(v * 5 + x * 9)))]), [DOOR.half * 2, 0.07, 0, [DOOR.x, 0.115, FRONT + 0.112], 2.2, (u) => 1 - u * u * 0.5]];

// grade 0: shut, 1: open. Dice of its own, so that it moves no tree of the wood.
export function lodge(grade = 0) {
  const g = new T.Group(), k = new Kit();
  apart(4242, () => cabin(k));
  k.mesh(g);
  Object.assign(g.userData, { door: leaf(g), shutter: shutter(g), light: light(g, [flat(DOOR.x, FRONT + 0.05, 1.7, 2.8, 0.34)], steady), halo: light(g, [...HALO, ...CRACKS], uneasy) });
  set(g, 0, grade > 0);
  return g;
}
const WIDE = -1.95, HANGS = -0.5;
// How it looks without any movement.
// dark: nobody lives in it, so there is no fire behind the pane either.
function set(g, _, open, fx, dark) {
  const { door, light, halo } = g.userData;
  halo.visible = !dark;
  if (dark) { const k = new Kit(); k.add("plain", box, 0x12181b, [PANE.x, PANE.y, PANE.z + 0.018], [0.51, 0.51, 0.012]); k.mesh(g); }
  door.rotation.y = open ? WIDE : 0;
  door.position.z = FRONT + 0.06;
  light.visible = !!open;
  if (open) seal(halo);
}
// Nothing comes through the cracks of a door that is open.
function seal(halo) {
  const c = halo.geometry.attributes.color, one = c.count / (HALO.length + CRACKS.length);
  c.array.fill(0, one * HALO.length * 3);
  c.needsUpdate = true;
}
// What den.js has to know of it.
export const LODGE = {
  siege: true, sign: "once:smoke", chase: 12,
  sill: SILL, high: 2.9, mouth: [DOOR.x + 0.3, 3.7, FRONT],
  dust: [0xe6cfae, 0x8a7156, 0xcbb490], eaves: 2.15, call: "siege",
  inside: [DOOR.x, FRONT - 0.62], way: [[DOOR.x + 0.04, FRONT + 0.55], STEP], late: 0.2, pace: 1.8, swing: 0.55, tread: (z, high, dt) => (z < FRONT + 0.6 ? 0.13 : Math.max(0, high - dt)),
  air: (world, o, clock) => createSmoke(world.root, clock, { pot: [o.x + POT[0], POT[1], o.z + POT[2]], to: world.start }),
  set,
  open(g) { g.userData.light.visible = true; seal(g.userData.halo); },
  // The fire in there is never still, and every blow against the wall makes it duck. hit: from 0 to 1.
  live(g, t, hit) {
    uneasy.color.setScalar(Math.max(0.12, 0.86 + 0.13 * Math.sin(t * 6.1) + 0.09 * Math.sin(t * 14.7 + 1) - hit * (0.45 + 0.25 * Math.sin(t * 61))));
    g.userData.shutter.rotation.set(0, HANGS + hit * 0.16 * Math.sin(t * 43), -0.24 + hit * 0.05 * Math.sin(t * 37));
  },
  move(g, dt, push, wing) {
    const { door } = g.userData;
    if (wing === null) { door.position.z = FRONT + 0.06 - push; door.rotation.y = push * 0.25; } else { const u = 1 - wing; door.position.z = FRONT + 0.06; door.rotation.y = WIDE * (1 - u * u * u) * (1 + 0.12 * Math.sin(wing * P)); }
    return false;
  },
};

// ---------- the one who lives here ----------
// What human() in models.js does not know: a checked shirt with rolled up sleeves, braces, a belt with a hammer, and a beard
// like a shovel. k: the pieces of this part of him.
export function woodsman(k, part, w) {
  const DARK = 0x4a1712, STRAP = 0xd8a24a, deep = 0.66 * 1.15;
  if (part === "torso") {
    // How thick he is at every height.
    const ring = (y, r, h, hex, out) => k.add("plain", cyl, hex, [0, y, 0], [2 * r * w * out, h, 2 * r * deep * out]);
    for (const [y, r] of [[0.04, 0.177], [0.13, 0.177], [0.22, 0.177], [0.31, 0.196], [0.4, 0.209]]) ring(y, r, 0.026, DARK, 1.012);
    for (const z of [-1, 1]) for (const x of [-0.13, 0, 0.13]) k.add("plain", box, DARK, [x * w, 0.22, z * deep * (0.183 - Math.abs(x) * 0.36)], [0.024, 0.44, 0.03], [z * -0.03, 0, 0]);
    // Braces: straight in front, crossed on his back, over both shoulders.
    for (const i of [-1, 1]) {
      k.add("plain", box, STRAP, [i * 0.088 * w, 0.22, deep * 0.186], [0.036, 0.47, 0.03], [-0.03, 0, i * 0.03]).add("plain", box, STRAP, [i * 0.045, 0.24, -deep * 0.193], [0.036, 0.5, 0.03], [0.03, 0, i * 0.24]);
      k.add("plain", box, STRAP, [i * 0.098 * w, 0.476, 0], [0.036, 0.03, deep * 0.36], [0, 0, i * -0.5]).add("shiny", box, 0xd8c070, [i * 0.088 * w, 0.03, deep * 0.2], [0.04, 0.045, 0.02]);
    }
    ring(-0.03, 0.18, 0.055, 0x5c3a22, 1.05);
    k.add("shiny", box, 0xc8b070, [0, -0.03, deep * 0.19], [0.06, 0.045, 0.02]).add("plain", box, 0x7a5030, [-0.19 * w, -0.08, 0.05], [0.06, 0.13, 0.12]);
    k.add("wood", cyl, 0xd8b078, [0.205 * w, -0.1, 0.03], [0.026, 0.24, 0.026], [0.1, 0, 0]).add("shiny", box, 0x8a949a, [0.205 * w, 0.02, 0.03], [0.045, 0.045, 0.13], [0.1, 0, 0]);
  }
  if (part === "sleeve") for (const y of [-0.07, -0.15, -0.22]) k.add("plain", cyl, DARK, [0, y, 0], [0.16, 0.022, 0.16]);
  if (part === "arm") k.add("plain", cyl, 0xc84a34, [0, 0.005, 0], [0.165, 0.06, 0.165]).add("plain", cyl, DARK, [0, -0.02, 0], [0.168, 0.016, 0.168]);
  if (part === "head") k.add("plain", ball, 0xb4541c, [0, 0.012, 0.062], [0.205, 0.2, 0.17]).add("plain", ball, 0xa34a18, [0, -0.05, 0.085], [0.145, 0.17, 0.12]).add("plain", box, 0xc4642a, [0, 0.082, 0.128], [0.12, 0.03, 0.03]);
}

// ---------- the post that shows the way ----------
// An arrow of wood with a small picture burnt into it. It points along its own x and leans back: he looks at it from above.
// burn: what is on it.
export function pointer(burn = house) {
  const k = new Kit(), arrow = new T.Shape([[0, 0.12], [0.62, 0.12], [0.62, 0], [1, 0.5], [0.62, 1], [0.62, 0.88], [0, 0.88], [0.07, 0.5]].map((p) => new T.Vector2(...p))), flat = (d) => new T.ExtrudeGeometry(arrow, { depth: d, bevelEnabled: false }), lean = -0.95, y = 1.28;
  k.add("wood", box, 0xab8a62, [0, 0.64, -0.03], [0.15, 1.3, 0.15]).add("wood", box, 0xab8a62, [0, 1.16, -0.02], [0.13, 0.5, 0.1], [lean, 0, 0]).add("rock", ball, 0x9a969c, [0.02, 0.04, 0.02], [0.44, 0.2, 0.42]);
  // Everything on the board: right and up along it, and how far it stands out.
  const at = (x, u, out) => [x, y + u * Math.cos(lean) - out * Math.sin(lean), 0.04 + u * Math.sin(lean) + out * Math.cos(lean)], on = (kind, geo, hex, x, u, out, size, roll = 0) => k.add(kind, geo, hex, at(x, u, out), size, [lean, 0, roll]);
  k.add("wood", flat(1), 0x8f6a42, at(-0.68, -0.4, -0.02), [1.62, 0.8, 0.07], [lean, 0, 0]).add("wood", flat(1), 0xffe0a4, at(-0.6, -0.33, 0.052), [1.46, 0.66, 0.02], [lean, 0, 0]);
  burn(on, 0x35231a);
  return k.mesh();
}
// Nobody can read letters from up here, but everybody knows a house with smoke.
function house(on, dark) {
  on("plain", box, dark, -0.22, -0.1, 0.075, [0.34, 0.2, 0.012]);
  for (const i of [-1, 1]) on("plain", box, dark, -0.22 + i * 0.11, 0.055, 0.075, [0.28, 0.065, 0.012], i * -0.66);
  for (const [x, u, w] of [[-0.07, 0.13, 0.06], [-0.02, 0.2, 0.075]]) on("plain", ball, dark, x, u, 0.075, [w, w, 0.015]);
  on("plain", box, 0xffc46a, -0.22, -0.11, 0.083, [0.1, 0.1, 0.012]);
}

