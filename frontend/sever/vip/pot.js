// The common pot in the yard: a black cauldron over a fire, and beside it a long table with two benches. One thing on the
// ground, 3.2 by 1.8 metres. Only how it looks and where one sits at it; what is cooked in it is a rule, see village.js.
import * as T from "three";
import { Kit, ball, box, cone, cyl, stones, torus } from "./models.js";

// Its belly, open on top.
const BELLY = new T.LatheGeometry([[0.001, 0.3], [0.24, 0.33], [0.41, 0.46], [0.465, 0.64], [0.44, 0.8], [0.405, 0.885], [0.375, 0.885], [0.4, 0.8], [0.42, 0.64]].map(([r, y]) => new T.Vector2(r, y)), 18);
const P = Math.PI, HEARTH = -1.08, TABLE = { x: 0.62, y: 0.7, w: 1.84, d: 0.56 }, BENCH = { y: 0.4, z: 0.66 };
// Where they sit, seen from the middle of it: x, z, and which way they look. Those with their face to the camera come first.
export const SEATS = [[0.1, -1], [1.1, -1], [0.62, -1], [0.1, 1], [1.1, 1], [0.62, 1]].map(([x, side]) => ({ x, z: side * BENCH.z, face: side < 0 ? 0 : P, side }));
export const SIT = BENCH.y;
// From where one gets to a seat: beside the bench, outside of all of it.
export const beside = ({ x, side }) => ({ x, z: side * 1.32 });
// The top of the cauldron, for the steam.
export const LID = [HEARTH, 0.95, 0];

// hot: there is something in it.
export function pot(hot = 0) {
  const g = new Kit(), rod = (a, b, r, hex, kind = "shiny") => { const u = new T.Vector3(...a), v = new T.Vector3(...b), d = v.clone().sub(u), l = d.length(), e = new T.Euler().setFromQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), d.normalize()), "YXZ"); g.add(kind, cyl, hex, u.add(v).multiplyScalar(0.5).toArray(), [r, l, r], [e.x, e.y, e.z]); };
  // The hearth: ash, stones around it, logs and embers.
  g.add("plain", cyl, 0x1c1613, [HEARTH, 0.02, 0], [1.02, 0.04, 1.02]);
  for (let i = 0; i < 8; i++) g.add("rock", stones[i % 4], [0xaaa6a8, 0x95919a, 0xbab4b4][i % 3], [HEARTH + Math.cos(i * 0.785) * 0.43, 0.1, Math.sin(i * 0.785) * 0.43], [0.3, 0.26, 0.28], [0, i * 1.7, 0]);
  for (let i = 0; i < 4; i++) g.add("bark", cyl, 0x8a6650, [HEARTH, 0.13 + i * 0.03, 0], [0.1, 0.74, 0.1], [P / 2 - 0.1, i * 0.8, 0]);
  for (let i = 0; i < 6; i++) g.add("glow", stones[i % 4], [0xff7a24, 0xffb04a, 0xe2501c][i % 3], [HEARTH + Math.cos(i * 1.05) * 0.17, 0.17, Math.sin(i * 1.05) * 0.17], [0.13, 0.09, 0.13], [i, i, 0]);
  // The cauldron on its chain, under three poles. A thick rim and two ears.
  g.add("shiny", BELLY, 0x2a2e33, [HEARTH, 0, 0]).add("shiny", torus, 0x4a5057, [HEARTH, 0.885, 0], [0.82, 0.82, 0.5], [P / 2, 0, 0]).add("plain", cyl, hot ? 0xc06a22 : 0x120f0e, [HEARTH, hot ? 0.85 : 0.62, 0], [0.76, 0.02, 0.76]);
  for (const i of [-1, 1]) g.add("shiny", torus, 0x3b4046, [HEARTH + i * 0.42, 0.8, 0], [0.16, 0.16, 0.3]);
  // What swims in it.
  if (hot) for (let i = 0; i < 9; i++) g.add("plain", i % 3 ? box : ball, [0xe89a3c, 0x7a3018, 0xf0c858, 0x7fa044][i % 4], [HEARTH + Math.cos(i * 2.4) * (0.08 + i * 0.026), 0.862, Math.sin(i * 2.4) * (0.08 + i * 0.026)], [0.095, 0.03, 0.075], [0, i, 0]);
  for (let i = 0; i < 3; i++) { const a = i * 2.094 + 0.52; rod([HEARTH + Math.cos(a) * 0.5, 0, Math.sin(a) * 0.62], [HEARTH - Math.cos(a) * 0.05, 1.72, -Math.sin(a) * 0.05], 0.065, 0xb0906a, "wood"); }
  rod([HEARTH, 1.6, 0], [HEARTH, 0.98, 0], 0.025, 0x4a5055);
  for (const i of [-1, 1]) rod([HEARTH, 1.0, 0], [HEARTH + i * 0.38, 0.86, 0], 0.022, 0x4a5055);
  // A ladle that hangs over the rim.
  rod([HEARTH + 0.2, 0.86, 0.1], [HEARTH + 0.44, 1.12, 0.26], 0.03, 0xc9a878, "wood");
  // The table: three boards on crossed legs, the benches out of one log each, sawn through.
  for (let i = -1; i < 2; i++) g.add("wood", box, [0xe2c08c, 0xd4ae78, 0xeccb98][i + 1], [TABLE.x + i * 0.02, TABLE.y, i * 0.19], [TABLE.w, 0.07, 0.175]);
  for (const i of [-1, 1]) { const x = TABLE.x + i * 0.72; for (const j of [-1, 1]) rod([x, 0, j * 0.27], [x, TABLE.y - 0.03, -j * 0.16], 0.075, 0x9a7a54, "wood"); g.add("wood", box, 0x9a7a54, [x, TABLE.y - 0.06, 0], [0.08, 0.07, 0.5]); }
  g.add("wood", box, 0x8f7048, [TABLE.x, 0.33, 0], [1.44, 0.06, 0.07]);
  for (const j of [-1, 1]) {
    g.add("wood", box, 0xd9b680, [TABLE.x, BENCH.y - 0.035, j * BENCH.z], [1.78, 0.07, 0.26]).add("bark", cyl, 0xb0866a, [TABLE.x, BENCH.y - 0.1, j * BENCH.z], [0.2, 1.74, 0.13], [0, 0, P / 2]);
    for (const i of [-1, 1]) g.add("wood", box, 0x8f7048, [TABLE.x + i * 0.66, 0.15, j * BENCH.z], [0.1, 0.3, 0.2]);
  }
  // Laid for six: a bowl and a spoon each, a loaf, mugs and a candle in the middle.
  for (const [i, q] of SEATS.entries()) {
    const z = q.side * 0.155, top = TABLE.y + 0.035;
    g.add("wood", cyl, 0x9a6a3c, [q.x, top + 0.03, z], [0.19, 0.06, 0.19]).add("plain", cyl, hot ? 0xc9742a : 0x5a4028, [q.x, top + 0.057, z], [0.155, 0.012, 0.155]).add("wood", box, 0xe8cfa0, [q.x + 0.14, top + 0.008, z], [0.022, 0.014, 0.17]);
    if (i % 2) g.add("shiny", cyl, 0x9fb2b8, [q.x - 0.17, top + 0.05, z * 0.7], [0.08, 0.1, 0.08]);
  }
  g.add("plain", ball, 0xc98a44, [TABLE.x + 0.24, TABLE.y + 0.085, 0], [0.32, 0.15, 0.17]).add("plain", ball, 0xe0ab66, [TABLE.x + 0.25, TABLE.y + 0.13, 0], [0.2, 0.09, 0.1]);
  g.add("shiny", cyl, 0x8a6a2c, [TABLE.x - 0.25, TABLE.y + 0.045, 0], [0.11, 0.03, 0.11]).add("plain", cyl, 0xf4ead2, [TABLE.x - 0.25, TABLE.y + 0.1, 0], [0.04, 0.11, 0.04]).add("glow", cone, 0xffc860, [TABLE.x - 0.25, TABLE.y + 0.185, 0], [0.04, 0.07, 0.04]);
  const root = g.mesh(), fire = new Kit();
  // Two tongues of fire that lick at the iron. They move by themselves, see lick().
  for (let i = 0; i < 5; i++) fire.add("glow", cone, [0xff7a1e, 0xffb23c, 0xff5a16][i % 3], [Math.cos(i * 1.26) * 0.2, 0.13, Math.sin(i * 1.26) * 0.2], [0.15, 0.32 + (i % 2) * 0.1, 0.15]);
  const flame = fire.mesh(root);
  flame.position.set(HEARTH, 0.14, 0);
  root.userData.flame = flame;
  return root;
}
// The fire is high as long as something cooks, and low when the pot is empty.
export function lick(root, clock, hot) {
  const f = root.userData.flame;
  if (f) f.scale.set(1 + Math.sin(clock * 9) * 0.08, (hot ? 1 : 0.5) + Math.sin(clock * 13) * 0.14 + Math.sin(clock * 7.3) * 0.1, 1 + Math.cos(clock * 8) * 0.08);
}
