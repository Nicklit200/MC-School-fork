// How the four big buildings of a settlement look. The storehouse is a long house of wood under a red roof that lets him look
// in when he stands in it. The three workshops have half a roof at the back, like the garage, so that from above one sees who
// works there: the smeltery all brick with a tall chimney and glowing metal, the smithy dark, of stone and slate, with a great
// hammer on a belt, the sawmill of fresh wood with a gang saw across it. Measures and rules: halls.js.
import * as T from "three";
import { Kit, M, box, cone, stones } from "./models.js";
import { apart, rand } from "./dice.js";
import { bar, sheet, shine } from "./garage.js";
import { PLAN } from "./halls.js";

const P = Math.PI, any = (a) => a[Math.floor(rand() * a.length)], wob = (v) => (rand() - 0.5) * 2 * v;
const IRON = 0x47525a, DARK = 0x2b3338, STEEL = 0xc3ccd0, GOLD = 0xe9b83a, WHITE = 0xf2e8d4;
// Round things from few corners: a phone does not see more.
const rod6 = new T.CylinderGeometry(0.5, 0.5, 1, 6), rod8 = new T.CylinderGeometry(0.5, 0.5, 1, 8), rod12 = new T.CylinderGeometry(0.5, 0.5, 1, 12), bead = new T.SphereGeometry(0.5, 6, 4), lump = new T.SphereGeometry(0.5, 7, 5), ring = new T.TorusGeometry(0.5, 0.09, 5, 16), taper = new T.CylinderGeometry(0.3, 0.71, 1, 4, 1).rotateY(P / 4);
const ingot = new T.CylinderGeometry(0.5, 0.71, 1, 4).rotateY(P / 4);
// What glows by itself, brighter than any lamp.
const ember = () => (M.ember ??= new T.MeshBasicMaterial({ vertexColors: true, toneMapped: false }));

// ---------- pieces they have in common ----------
// Slabs or boards on the ground, no two alike.
function floor(k, [hw, hd], nx, nz, tints, kind = "metal", y = 0.022) {
  const w = (hw * 2) / nx, d = (hd * 2) / nz;
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) k.add(kind, box, tints[(i * 3 + j * 2) % tints.length], [-hw + (i + 0.5) * w, y, -hd + (j + 0.5) * d], [w - 0.02, 0.056, d - 0.02], [0, 0, 0], 1.6);
}
// A wall of upright boards from a to b along x, or along z.
function boards(k, a, b, z, h, tints, { along = false, y = 0, w = 0.34, gap = 0.012, d = 0.07 } = {}) {
  const n = Math.max(1, Math.round((b - a) / w)), s = (b - a) / n;
  for (let i = 0; i < n; i++) { const u = a + (i + 0.5) * s, tall = h + wob(0.02); k.add("wood", box, any(tints), along ? [z, y + tall / 2, u] : [u, y + tall / 2, z], along ? [d, tall, s - gap] : [s - gap, tall, d]); }
}
// A wall of rough blocks.
function blocks(k, a, b, z, rows, tints, along = false, w = 0.52) {
  for (let r = 0; r < rows; r++) { const n = Math.round((b - a) / w), s = (b - a) / n; for (let i = 0; i <= n; i++) { const u = Math.max(a + 0.1, Math.min(b - 0.1, a + (i + (r % 2 ? 0 : 0.5)) * s)); if (!(r % 2) && i === n) continue; k.add("rock", box, any(tints), along ? [z, 0.15 + r * 0.29, u] : [u, 0.15 + r * 0.29, z], along ? [0.25 + wob(0.03), 0.28, s - 0.02] : [s - 0.02, 0.28, 0.25 + wob(0.03)], [0, wob(0.03), 0]); } }
}
// The sign over the roof, that tells from far above what this is. draw: its picture, seen from the front.
function sign(k, x, y, z, back, w, h, ground, draw) {
  const c = Math.cos(back), n = Math.sin(back), at = (u, v, out = 0) => [x + u, y + v * c + out * n, z - v * n + out * c], put = (kind, geo, hex, u, v, size, turn = 0, out = 0.06) => k.add(kind, geo, hex, at(u, v, out), size, [-back, 0, turn]);
  k.add("wood", box, 0x4a3324, at(0, 0, -0.03), [w + 0.12, h + 0.12, 0.06], [-back, 0, 0]).add("plain", box, ground, at(0, 0, 0.012), [w, h, 0.04], [-back, 0, 0]);
  for (const s of [-1, 1]) bar(k, "metal", IRON, at(s * w * 0.36, -h * 0.3, -0.05), [x + s * w * 0.36, y - h * 0.62, z - h * 0.55], 0.05);
  draw(put);
}
// What comes one after the other when it is built, see garage.js: up to where every material reaches after each piece.
function growing() {
  const k = new Kit(), steps = [], count = () => Object.fromEntries(Object.entries(k.parts).map(([m, list]) => [m, list.reduce((a, o) => a + o.attributes.position.count, 0)]));
  return { k, steps, count, step: (x, y, z) => steps.push({ x, y, z, at: count() }) };
}
// The finished thing: whatever is no part of the frame shows itself only when all of it stands.
function whole({ k, steps }, more = [], name) {
  const kinds = Object.keys(k.parts), root = k.mesh(), frame = [...root.children];
  root.name = name;
  for (const m of more) root.add(m);
  Object.assign(root.userData, { steps, base: 0, grow(n) {
    const all = n >= steps.length, at = all ? null : steps[Math.max(0, n) - 1]?.at || {};
    frame.forEach((m, i) => { const many = all ? Infinity : at[kinds[i]] || 0; m.geometry.setDrawRange(0, many); m.visible = many > 0; });
    for (const m of more) m.visible = all;
  } });
  return root;
}
const joint = (x, y, z) => { const g = new T.Group(); g.position.set(x, y, z); return g; };

// ---------- the storehouse ----------
const TILE = [0xb0432c, 0x9c3826, 0xc05236, 0xa63e2a], PLANK = [0xc79a62, 0xb98a54, 0xd6aa70, 0xad7f4c], RIDGE = 3.95, EAVE = 2.3;
// What lies there, each thing at a place x, y, z with so much room to its sides.
const GOODS = {
  crate(k, x, y, z, w) { const h = w * (0.7 + rand() * 0.25), t = wob(0.12), hex = any([0xd8b47a, 0xc79c60, 0xe2c48e]); k.add("wood", box, hex, [x, y + h / 2, z], [w, h, w * 0.86], [0, t, 0]).add("wood", box, 0x8a6a42, [x, y + h * 0.86, z], [w * 1.04, h * 0.12, w * 0.9], [0, t, 0]).add("wood", box, 0x8a6a42, [x, y + h * 0.14, z], [w * 1.04, h * 0.12, w * 0.9], [0, t, 0]); },
  carton(k, x, y, z, w) { const h = w * (0.6 + rand() * 0.3), t = wob(0.2); k.add("plain", box, any([0xc09058, 0xb07f4a, 0xcfa06a]), [x, y + h / 2, z], [w * 0.92, h, w * 0.78], [0, t, 0]).add("plain", box, 0xe8d8b0, [x, y + h + 0.004, z], [w * 0.16, 0.008, w * 0.78], [0, t, 0]); },
  sack(k, x, y, z, w) { const hex = any([0xf0e0b8, 0xe0cfa0, 0xfff0cc]); k.add("canvas", lump, hex, [x, y + w * 0.36, z], [w * 0.92, w * 0.8, w * 0.72], [0, rand() * 3, wob(0.12)]).add("plain", bead, 0x6a4a2a, [x, y + w * 0.76, z], [w * 0.2, w * 0.18, w * 0.2]); },
  drum(k, x, y, z, w) { const hex = any([0x2f6f9a, 0xb5402c, 0x4f7f4a, 0xd8a83c]), h = w * 1.15; k.add("metal", rod8, hex, [x, y + h / 2, z], [w * 0.8, h, w * 0.8]).add("shiny", rod8, 0x2b3338, [x, y + h + 0.005, z], [w * 0.62, 0.02, w * 0.62]).add("metal", rod8, hex, [x, y + h * 0.5, z], [w * 0.85, 0.05, w * 0.85]); },
  bars(k, x, y, z, w) { const hex = any([0xaab6bd, 0xc9703c, 0x7f9fbc, 0xaab6bd]); for (let r = 0; r < 3; r++) for (let i = 0; i < 3 - r; i++) k.add("shiny", ingot, hex, [x + (i - (2 - r) / 2) * w * 0.31, y + 0.05 + r * 0.1, z], [w * 0.28, 0.1, w * 0.72]); },
  tins(k, x, y, z, w) { k.add("plain", box, 0xb08655, [x, y + 0.03, z], [w * 0.94, 0.06, w * 0.7]); for (let i = 0; i < 4; i++) k.add("shiny", rod6, any([0xc23a24, 0xd8902c, 0x4a7a4a, 0xe0d8c8]), [x + ((i % 2) - 0.5) * w * 0.42, y + 0.15, z + (i > 1 ? 0.16 : -0.16) * w * 1.6], [w * 0.34, 0.2, w * 0.34]); },
};
const TOP = ["crate", "sack", "carton", "crate", "bars", "sack", "tins", "drum", "crate", "carton"], GROUND = ["crate", "sack", "drum", "crate", "sack"];
// Every place on the racks, the stacks and the porch, from below and from the back: those that can be seen through the gate
// come early. A quarter of them is taken at each stage.
function places(two) {
  const list = [], add = (x, y, z, w, kinds = TOP, when = rand()) => list.push({ x, y, z, w, kinds, when });
  for (let i = 0; i < 9; i++) for (const y of two ? [0.24, 0.9, 1.56, 2.2] : [0.24, 0.9, 1.56]) add(-3.08 + i * 0.77, y, -2.42, y > 2 ? 0.44 : 0.5);
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) for (const y of [0.24, 0.9, 1.56]) add(s * 3.5, y, -1.72 + i * 0.86, 0.5);
  // The stacks in the middle: first below, then the one on top.
  for (const s of [-1, 1]) { [[-0.27, -0.27], [0.27, -0.27], [-0.27, 0.27], [0.27, 0.27]].forEach(([u, v], i) => { add(s * 1.75 + u, 0.17, -0.35 + v, 0.5, GROUND, 0.05 + i * 0.13); add(s * 1.75 + u * 0.96, 0.62, -0.35 + v * 0.96, 0.46, ["sack", "crate"], 0.55 + i * 0.09); }); add(s * 1.75, 1.05, -0.35, 0.5, ["crate"], 0.9); }
  // When it is nearly full things stand outside as well.
  for (let i = 0; i < 3; i++) add(2.3 + i * 0.55, 0.06, 2.42, 0.5, GROUND, 0.52 + i * 0.12);
  add(2.55, 0.5, 2.42, 0.44, ["crate", "sack"], 0.93); add(3.1, 0.5, 2.42, 0.44, ["carton", "crate"], 0.96);
  return list.sort((a, b) => a.when - b.when);
}
function barn(grade, fill) {
  const g = growing(), { k, step } = g, [W, D] = PLAN.barn.half, F = PLAN.barn.front;
  // Boards on a frame of stone, darker where people walk.
  for (let i = 0; i < 16; i++) k.add("wood", box, any([0x9b7f58, 0x8a6f4a, 0xa88a60]), [-W + 0.25 + i * 0.5, 0.03, -0.5], [0.48, 0.06, 4.7]);
  step(0, 0.1, -1); step(1.5, 0.1, 0.5);
  for (const s of [-1, 1]) k.add("rock", box, 0xb8b0b0, [s * (W - 0.05), 0.12, -0.5], [0.3, 0.24, 4.9]);
  k.add("rock", box, 0xa8a0a2, [0, 0.12, -D + 0.05], [W * 2 + 0.2, 0.24, 0.3]);
  for (const s of [-1, 1]) k.add("rock", box, 0xb8b0b0, [s * 2.85, 0.12, F], [2.3, 0.24, 0.28]);
  step(-3, 0.2, 1.8);
  // The walls, white posts at the corners and beside the gate.
  boards(k, -W + 0.05, W - 0.05, -D + 0.07, 2.2, PLANK, { y: 0.1, w: 0.5 }); step(-2, 1, -D); step(2, 1, -D);
  for (const s of [-1, 1]) { boards(k, -D + 0.1, F, s * (W - 0.06), 2.2, PLANK, { along: true, y: 0.1, w: 0.5 }); step(s * W, 1, -0.6); }
  for (const s of [-1, 1]) boards(k, s > 0 ? 1.72 : -W + 0.05, s > 0 ? W - 0.05 : -1.72, F - 0.02, 2.2, PLANK, { y: 0.1, w: 0.45 });
  step(-2.8, 1, F); step(2.8, 1, F);
  for (const s of [-1, 1]) for (const z of [-D + 0.08, F]) k.add("plain", box, WHITE, [s * (W - 0.04), 1.15, z], [0.18, 2.26, 0.18]);
  for (const s of [-1, 1]) k.add("plain", box, WHITE, [s * 1.68, 1.18, F], [0.17, 2.32, 0.2]);
  k.add("plain", box, WHITE, [0, 2.3, F + 0.02], [3.6, 0.16, 0.18]).add("shiny", box, IRON, [0, 2.33, F + 0.16], [7, 0.06, 0.05]);
  // The wings of the gate are pushed aside: red, with a white frame and a cross.
  for (const s of [-1, 1]) {
    const x = s * 2.62, z = F + 0.13, dia = Math.atan2(1.85, 1.5);
    k.add("wood", box, 0xa63e2a, [x, 1.2, z], [1.64, 2.1, 0.06]);
    for (const u of [-0.77, 0.77]) k.add("plain", box, WHITE, [x + u, 1.2, z + 0.04], [0.12, 2.12, 0.04]);
    for (const v of [0.2, 2.2]) k.add("plain", box, WHITE, [x, v, z + 0.04], [1.64, 0.12, 0.04]);
    for (const t of [dia, -dia]) k.add("plain", box, WHITE, [x, 1.2, z + 0.045], [2.38, 0.1, 0.03], [0, 0, t]);
    step(x, 1.4, z);
  }
  // Racks: posts and boards along three walls. With the second level one more board on top.
  const tops = grade ? [0.2, 0.86, 1.52, 2.16] : [0.2, 0.86, 1.52];
  for (const y of tops) k.add("wood", box, 0xb99260, [0, y, -2.42], [6.95, 0.05, 0.6]);
  for (let i = 0; i < 6; i++) for (const z of [-2.68, -2.14]) k.add("metal", box, 0x5b7a8a, [-3.42 + i * 1.368, grade ? 1.18 : 0.98, z], [0.07, grade ? 2.3 : 1.9, 0.07]);
  step(0, 1.2, -2.4);
  for (const s of [-1, 1]) { for (const y of tops.slice(0, 3)) k.add("wood", box, 0xb99260, [s * 3.5, y, -0.4], [0.6, 0.05, 3.5]); for (let i = 0; i < 4; i++) for (const x of [-0.27, 0.27]) k.add("metal", box, 0x5b7a8a, [s * 3.5 + x, 0.98, -2.0 + i * 1.08], [0.07, 1.9, 0.07]); step(s * 3.5, 1.2, -0.4); }
  // Two pallets, the hand cart before the wall, the ramp of boards.
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) k.add("wood", box, 0xa8845a, [s * 1.75, 0.12, -0.8 + i * 0.3], [1.14, 0.09, 0.22]);
  for (let i = 0; i < 7; i++) k.add("wood", box, any(PLANK), [-1.38 + i * 0.46, 0.045, 2.4], [0.44, 0.06, 1.05], [0.07, 0, 0]);
  const cart = (u, v, w) => [-2.85 + u, v, 2.42 + w];
  for (let i = 0; i < 4; i++) k.add("wood", box, any([0xd2a062, 0xe0b478]), cart(-0.1, 0.42, -0.21 + i * 0.14), [1.05, 0.05, 0.13]);
  for (const w of [-0.29, 0.29]) { k.add("wood", box, 0xb5402c, cart(-0.1, 0.55, w), [1.08, 0.2, 0.04]).add("wood", ring, 0x8a5a34, cart(-0.12, 0.29, w * 1.2), [0.56, 0.56, 0.6]).add("shiny", rod6, IRON, cart(-0.12, 0.29, w * 1.2), [0.1, 0.09, 0.1], [P / 2, 0, 0]); for (let i = 0; i < 3; i++) k.add("wood", box, 0xb98a5a, cart(-0.12, 0.29, w * 1.2), [0.04, 0.5, 0.03], [0, 0, (i * P) / 3]); bar(k, "wood", 0x9a7448, cart(0.4, 0.44, w * 0.9), cart(0.86, 0.58, w * 0.8), 0.05, box); }
  k.add("canvas", lump, 0xf0e0b8, cart(-0.32, 0.6, 0), [0.46, 0.34, 0.42]).add("canvas", lump, 0xe0cfa0, cart(0.1, 0.58, 0.04), [0.42, 0.3, 0.4], [0, 1, 0]);
  step(-2.8, 0.5, 2.4); step(0, 0.2, 2.4);
  // The goods: one mesh for each material, and a mark up to where they reach at every stage.
  const goods = growing(), all = apart(7701, () => places(!!grade)), parts = [];
  apart(7702, () => all.forEach((o, i) => { GOODS[o.kinds[Math.floor(rand() * o.kinds.length)]](goods.k, o.x, o.y + 0.02, o.z, o.w); if ([1, 2, 3, 4].some((q) => i + 1 === Math.ceil((all.length * q) / 4))) parts.push(goods.count()); }));
  const kinds = Object.keys(goods.k.parts), load = goods.k.mesh(), stock = (n) => load.children.forEach((m, i) => { const many = n ? parts[n - 1][kinds[i]] || 0 : 0; m.geometry.setDrawRange(0, many); m.visible = many > 0; });
  load.name = "load";
  stock(fill);
  // The roof is a thing of its own with paint of its own: it fades when he stands under it.
  const r = new Kit(), rise = RIDGE - EAVE, run = 2.72, lean = Math.atan2(rise, run), long = Math.hypot(rise, run) + 0.14, MID = -0.5, N = 9;
  for (const s of [-1, 1]) for (let i = 0; i < N; i++) for (let j = 0; j < 4; j++) {
    const u = (j + 0.5) / 4, x = -W - 0.12 + ((i + 0.5) * (W * 2 + 0.24)) / N, z = MID + s * run * u * 1.03, y = RIDGE - rise * u + (i % 2) * 0.02 - j * 0.006;
    r.add("metal", box, any(TILE), [x, y, z], [(W * 2 + 0.24) / N - 0.015, 0.05, long / 4 + 0.09], [s * (lean + 0.03), 0, 0], 0.7);
  }
  r.add("plain", box, WHITE, [0, RIDGE + 0.05, MID], [W * 2 + 0.34, 0.13, 0.24]);
  for (const x of [-W - 0.14, W + 0.14]) for (const s of [-1, 1]) r.add("plain", box, WHITE, [x, (RIDGE + EAVE) / 2 - 0.02, MID + (s * run) / 2], [0.09, 0.17, long + 0.05], [s * lean, 0, 0]);
  for (const x of [-W + 0.02, W - 0.02]) for (let i = 0; i < 9; i++) { const u = Math.abs(i - 4) / 4.5; r.add("wood", box, any(PLANK), [x, EAVE - 0.06 + (rise * (1 - u)) / 2, MID + (i - 4) * 0.55], [0.07, Math.max(0.1, rise * (1 - u) - 0.08), 0.53]); }
  // On the side he looks at: a crate in white, as big as a man.
  const slope = new T.Quaternion(), about = new T.Quaternion(), as = new T.Euler(), up = new T.Vector3(0, 1, 0), at = -1.8;
  const flat = (w, h, u, v, turn = 0, out = 0.085) => { const q = v / long; as.setFromQuaternion(slope.setFromEuler(as.set(lean, 0, 0)).multiply(about.setFromAxisAngle(up, turn)), "YXZ"); r.add("plain", box, WHITE, [u, RIDGE - rise * q + out * Math.cos(lean), MID + run * q + out * Math.sin(lean)], [w, 0.03, h], [as.x, as.y, as.z]); };
  for (const v of [0.86, 2.36]) flat(2.0, 0.17, at, v);
  for (const u of [-0.92, 0.92]) flat(0.17, 1.6, at + u, 1.61);
  for (const t of [0.66, -0.66]) flat(2.2, 0.14, at, 1.61, t, 0.08);
  if (grade) {
    // The second level: a white lantern on the ridge.
    r.add("plain", box, WHITE, [1.7, RIDGE + 0.32, MID], [0.9, 0.7, 0.9]).add("glow", box, 0xffcf7a, [1.7, RIDGE + 0.42, MID], [0.92, 0.3, 0.6]).add("glow", box, 0xffcf7a, [1.7, RIDGE + 0.42, MID], [0.6, 0.3, 0.92]).add("metal", taper, TILE[1], [1.7, RIDGE + 0.9, MID], [1.2, 0.5, 1.2]).add("shiny", rod6, GOLD, [1.7, RIDGE + 1.3, MID], [0.05, 0.5, 0.05]);
  }
  const roof = r.mesh(), paint = [];
  roof.name = "roof";
  for (const m of roof.children) { m.material = m.material.clone(); paint.push(m.material); m.userData.own = true; }
  // One lamp under the ridge.
  const light = shine([[0xff9a3c, 0, 0.08, -0.4, 5.6, 4, true], [0xffb45a, 0, 0.09, 2.3, 3, 1.6, true]]);
  const root = whole(g, [load, roof, light], "barn");
  // how: 1 solid, 0 so thin that he sees all that lies below.
  let seen = 1;
  const veil = (how) => { if (Math.abs(how - seen) < 0.004) return; seen = how; for (const m of paint) { const thin = seen < 0.99; if (m.transparent !== thin) { m.transparent = thin; m.needsUpdate = true; } m.opacity = thin ? 0.05 + seen * 0.95 : 1; m.depthWrite = !thin; } for (const m of roof.children) m.castShadow = seen > 0.5; };
  Object.assign(root.userData, { stock, veil });
  Object.defineProperty(root.userData, "seen", { get: () => seen });
  return root;
}

// ---------- the smeltery ----------
const BRICK = [0xc98f7c, 0xb87f6c, 0xd8a08c], HOT = [0xfff0b0, 0xffb838, 0xff7a18, 0xc83a0a];
function smeltery() {
  ember();
  const g = growing(), { k, step } = g, [W, D] = PLAN.smeltery.half, brick = (x, y, z, w, h, d, hex = BRICK[0]) => k.add("brick", box, hex, [x, y, z], [w, h, d], [0, 0, 0], [Math.max(w, d) / 1.2, h / 1.2]);
  floor(k, [W, D], 6, 5, [0x7a6e68, 0x6e635e, 0x847770, 0x746862]);
  for (const [x, z, r] of [[-1.4, 0.15, 0.85], [0.3, -0.95, 0.5]]) for (let i = 0; i < 6; i++) k.add("plain", rod8, 0x4a423e, [x + Math.cos(i * 2.1) * r * 0.4, 0.052, z + Math.sin(i * 2.1) * r * 0.3], [r * (0.7 + rand() * 0.5), 0.004, r * (0.5 + rand() * 0.4)], [0, i, 0]);
  step(-1, 0.1, 0); step(1.4, 0.1, 0.6);
  // Brick behind and to the left, breast high on the right, with pillars and a white line.
  brick(0, 1.25, -D + 0.08, W * 2, 2.5, 0.16); step(-1.5, 1.2, -D); step(1.6, 1.2, -D);
  brick(-W + 0.08, 1.25, 0, 0.16, 2.5, D * 2, BRICK[1]); step(-W, 1.2, 0);
  brick(W - 0.08, 0.45, -0.7, 0.16, 0.9, 3.4, BRICK[1]); k.add("rock", box, 0xd8d0c8, [W - 0.08, 0.94, -0.7], [0.26, 0.09, 3.44]); step(W, 0.6, -0.6);
  for (const [x, z] of [[-W + 0.1, -D + 0.1], [W - 0.1, -D + 0.1], [-W + 0.1, D - 0.12], [0.35, -D + 0.12]]) brick(x, 1.32, z, 0.34, 2.66, 0.34, BRICK[2]);
  k.add("rock", box, 0xd8d0c8, [-W + 0.08, 2.54, 0], [0.28, 0.1, D * 2 + 0.06]);
  // Two arched windows in the back wall behind the bins, red from the fire.
  for (const x of [1.1, 2.1]) k.add("glow", box, 0xff9a3c, [x, 1.3, -D + 0.17], [0.5, 0.5, 0.02]).add("glow", rod12, 0xff9a3c, [x, 1.55, -D + 0.17], [0.5, 0.02, 0.5], [P / 2, 0, 0]).add("shiny", box, DARK, [x, 1.38, -D + 0.19], [0.035, 0.7, 0.02]).add("shiny", box, DARK, [x, 1.3, -D + 0.19], [0.5, 0.035, 0.02]);
  step(1.6, 1.8, -D);
  // The great furnace, step by step up to its chimney.
  const X = -1.45, Z = -1.45;
  brick(X, 0.6, Z, 2.1, 1.2, 1.8); step(X, 0.6, Z); brick(X, 1.55, Z, 1.9, 0.7, 1.6, BRICK[2]); step(X, 1.5, Z);
  k.add("brick", taper, BRICK[1], [X, 2.25, Z], [1.45, 0.75, 1.3], [0, 0, 0], [2, 0.7]); step(X, 2.2, Z);
  for (const y of [0.34, 1.2, 1.88]) k.add("shiny", box, IRON, [X, y, Z], [y > 1.5 ? 1.98 : 2.16, 0.1, y > 1.5 ? 1.68 : 1.86]);
  for (let i = 0; i < 5; i++) { brick(X, 2.9 + i * 0.56, Z - 0.1, 0.78 - i * 0.035, 0.56, 0.78 - i * 0.035, i % 2 ? BRICK[0] : BRICK[2]); step(X, 3 + i * 0.5, Z); }
  for (const [i, hex] of [[0, WHITE], [1, 0xc23a28], [2, WHITE]]) k.add("plain", box, hex, [X, 4.74 + i * 0.2, Z - 0.1], [0.68, 0.2, 0.68]);
  k.add("shiny", box, IRON, [X, 5.4, Z - 0.1], [0.84, 0.12, 0.84]).add("plain", box, 0x120e0c, [X, 5.47, Z - 0.1], [0.5, 0.02, 0.5]);
  step(X, 5.3, Z);
  // Its mouth: never dark, with a lifted door of iron over it, and the spout.
  k.add("ember", box, 0x8a1c06, [X, 0.72, Z + 0.905], [1.0, 0.8, 0.02]).add("ember", box, HOT[2], [X, 0.62, Z + 0.915], [0.82, 0.56, 0.02]).add("ember", box, HOT[1], [X, 0.54, Z + 0.925], [0.62, 0.36, 0.02]).add("ember", box, HOT[0], [X, 0.48, Z + 0.935], [0.36, 0.2, 0.02]);
  for (const s of [-1, 1]) k.add("shiny", box, DARK, [X + s * 0.56, 0.75, Z + 0.96], [0.12, 1.0, 0.16]);
  k.add("shiny", box, DARK, [X, 1.2, Z + 0.98], [1.3, 0.16, 0.2]).add("metal", box, 0x6a5a52, [X, 1.6, Z + 0.98], [1.04, 0.6, 0.06]).add("shiny", box, STEEL, [X, 1.6, Z + 1.03], [0.4, 0.05, 0.04]);
  for (let i = 0; i < 6; i++) k.add(i % 2 ? "ember" : "plain", stones[i % 4], i % 2 ? HOT[2] : 0x1b1715, [X - 0.36 + i * 0.14, 0.1, Z + 1.06], [0.16, 0.12, 0.15], [i, i, 0]);
  // From its side a channel runs to the sand.
  k.add("shiny", box, DARK, [-0.3, 0.42, -0.72], [0.36, 0.1, 0.24], [0, -0.7, -0.1]);
  step(X, 0.8, Z + 1);
  // The bed of sand with six moulds: white where the metal has just run in, grey where it is cold.
  const { x: bx, z: bz } = PLAN.smeltery.desk;
  k.add("rock", box, 0x9a8c84, [bx, 0.13, bz], [1.9, 0.26, 1.2]).add("plain", box, 0x4a3e34, [bx, 0.265, bz], [1.72, 0.02, 1.02]);
  for (let i = 0; i < 6; i++) { const u = bx - 0.7 + i * 0.28, kind = i < 4 ? "ember" : "shiny", hex = [HOT[0], HOT[1], HOT[2], HOT[3], 0x7a868c, 0xaab6bd][i]; k.add("plain", box, 0x2a221c, [u, 0.272, bz + 0.12], [0.22, 0.02, 0.7]).add(kind, box, hex, [u, 0.285, bz + 0.12], [0.15, 0.02, 0.62]); }
  k.add("ember", box, HOT[1], [bx - 0.28, 0.286, bz - 0.34], [1.0, 0.02, 0.07]).add("ember", box, HOT[1], [bx - 0.72, 0.286, bz - 0.24], [0.07, 0.02, 0.2]);
  step(bx, 0.3, bz);
  // The crane that carries the ladle from the furnace over the sand.
  k.add("shiny", box, 0xd8702a, [0.12, 1.35, -1.35], [0.16, 2.7, 0.16]).add("shiny", box, 0xd8702a, [0.12, 2.62, -0.55], [0.12, 0.14, 1.9]);
  bar(k, "shiny", 0xb85a1e, [0.12, 1.75, -1.3], [0.12, 2.56, -0.35], 0.08, box);
  step(0.1, 2.5, -0.6);
  // Bins with coal, iron and copper, heaped.
  for (let i = 0; i < 3; i++) {
    const x = 0.88 + i * 0.78, tint = [[0x1c1d22, 0x33343c, 0x101114], [0xd8682a, 0x8d5a44, 0xe28c43], [0x3fae8c, 0x7a6a5c, 0x58c8a4]][i];
    for (const s of [-1, 1]) k.add("wood", box, 0x7a5f40, [x + s * 0.37, 0.36, -1.85], [0.05, 0.72, 0.8]);
    k.add("wood", box, 0x9a7a54, [x, 0.24, -1.46], [0.76, 0.48, 0.05]).add("plain", box, tint[2], [x, 0.3, -1.85], [0.68, 0.36, 0.72]);
    for (let j = 0; j < 9; j++) k.add("shiny", stones[j % 4], tint[j % 3], [x - 0.22 + (j % 3) * 0.22, 0.5 + (j === 4 ? 0.13 : 0) + rand() * 0.05, -2.05 + Math.floor(j / 3) * 0.2], [0.27, 0.23, 0.26], [j, j * 2, 0]);
  }
  step(1.6, 0.5, -1.8);
  // The blower with its pipe into the furnace, and what is ready: bars in rows.
  k.add("metal", rod12, 0x3f6f86, [-2.5, 0.5, 0.75], [0.8, 0.5, 0.8], [0, 0, P / 2]).add("shiny", rod8, STEEL, [-2.22, 0.5, 0.75], [0.3, 0.06, 0.3], [0, 0, P / 2]).add("metal", box, IRON, [-2.5, 0.12, 0.75], [0.6, 0.18, 0.8]);
  bar(k, "metal", 0x5d7f90, [-2.5, 0.8, 0.5], [-2.5, 0.8, -0.6], 0.22); step(-2.5, 0.6, 0.7);
  for (const [r, hex] of [[0, 0xaab6bd], [1, 0xaab6bd], [2, 0xc9703c], [3, 0x6f8fac]]) for (let i = 0; i < 3; i++) k.add("shiny", ingot, hex, [2.28 + i * 0.21, 0.09 + r * 0.13, 1.75 + (r % 2) * 0.04], [0.19, 0.12, 0.72]);
  k.add("wood", box, 0x8a6a48, [2.5, 0.03, 1.75], [0.74, 0.06, 0.9]); step(2.5, 0.4, 1.75);
  // Half a roof of iron on the right, and the sign: a drop of metal.
  for (let i = 0; i < 6; i++) { sheet(k, [-0.12 + i * 0.59, 2.72 + (i % 2) * 0.03, -1.78], 0.62, 1.42, [0x8d6a5a, 0xa85a3c, 0x7f8f96, 0x9a6650, 0x8fa0a6, 0xa85a3c][i], { flat: true, slope: 0.2 }); if (i % 2) step(-0.1 + i * 0.6, 2.7, -1.8); }
  k.add("metal", box, IRON, [1.4, 2.62, -1.14], [3.3, 0.1, 0.1]).add("metal", box, IRON, [W - 0.12, 1.75, -1.14], [0.1, 1.8, 0.1]);
  sign(k, 1.75, 3.34, -1.32, 0.42, 1.1, 0.98, 0x2b2320, (put) => { put("ember", lump, HOT[2], 0, -0.1, [0.52, 0.52, 0.05]); put("ember", cone, HOT[2], 0, 0.2, [0.44, 0.46, 0.05]); put("ember", lump, HOT[0], 0.02, -0.14, [0.28, 0.3, 0.06], 0, 0.075); });
  step(1.8, 3.3, -1.3);
  // The ladle hangs on its chain. While he works it tips, and metal runs into the sand.
  const ladle = joint(0.12, 1.42, 0.1), l = new Kit(), bucket = new T.CylinderGeometry(0.5, 0.38, 1, 9);
  l.add("shiny", bucket, 0x4a4340, [0, 0, 0], [0.56, 0.5, 0.56]).add("shiny", ring, IRON, [0, 0.24, 0], [0.56, 0.56, 0.6], [P / 2, 0, 0]).add("ember", rod8, HOT[1], [0, 0.2, 0], [0.46, 0.02, 0.46]).add("shiny", box, 0x4a4340, [0.3, 0.2, 0], [0.18, 0.08, 0.16]);
  l.mesh(ladle);
  const chain = new Kit();
  for (let i = 0; i < 6; i++) chain.add("shiny", box, STEEL, [0.12, 1.86 + i * 0.12, 0.1], i % 2 ? [0.05, 0.12, 0.02] : [0.02, 0.12, 0.05]);
  const run = new Kit().add("ember", rod6, HOT[1], [0.5, 0.82, 0.1], [0.055, 1.1, 0.055]).add("ember", bead, HOT[0], [0.5, 0.3, 0.1], [0.22, 0.08, 0.22]).mesh(), glow = shine([[0xff6a1c, X, 0.08, 0.1, 3.4, 2.8, true], [0xff7a24, bx, 0.3, bz, 2.8, 2.3, true], [0xff8a34, X, 0.8, Z + 1.05, 2, 1.9], [0xffa040, 1.6, 1.4, -D + 0.24, 2.3, 1.2]]);
  const root = whole(g, [ladle, chain.mesh(), run, glow], "smeltery"), light = (glow.material = glow.material.clone());
  Object.assign(root.userData, { smoke: [X, 5.55, Z - 0.1], work(on, clock) { run.visible = on > 0.5; ladle.rotation.z = -0.62 * on; light.opacity = 0.42 + on * (0.34 + Math.sin(clock * 7) * 0.05 + Math.sin(clock * 17.3) * 0.03); } });
  return root;
}

// ---------- the smithy ----------
const SLATE = [0x4a5a72, 0x3e4c62, 0x566a84, 0x465670], STONE = [0xb4aeb2, 0x9c96a0, 0xc4bebe, 0x928c98], TIMBER = [0x7a5a42, 0x6a4c38, 0x86664c];
function weapon(k, kind, x, y, z, turn = 0) {
  // They stand upright against the left wall, their flat side to the middle of the smithy.
  if (kind === "rifle") k.add("wood", box, 0x8a5a34, [x, y + 0.2, z], [0.05, 0.42, 0.12], [turn, 0, 0]).add("shiny", box, 0x3c464c, [x, y + 0.5, z - 0.01], [0.06, 0.3, 0.09]).add("shiny", rod6, 0x6a767c, [x, y + 0.95, z - 0.02], [0.045, 0.75, 0.045]);
  if (kind === "sword") k.add("shiny", box, STEEL, [x, y + 0.72, z], [0.02, 0.95, 0.09]).add("shiny", box, GOLD, [x, y + 0.23, z], [0.05, 0.05, 0.26]).add("plain", rod6, 0x33241b, [x, y + 0.1, z], [0.05, 0.22, 0.05]);
  if (kind === "axe") k.add("wood", rod6, 0xc79a62, [x, y + 0.6, z], [0.05, 1.2, 0.05]).add("shiny", box, STEEL, [x, y + 1.05, z + 0.13], [0.03, 0.34, 0.22]).add("shiny", box, 0x7d8a90, [x, y + 1.05, z], [0.06, 0.16, 0.12]);
  if (kind === "bow") k.add("wood", box, 0xa8743c, [x, y + 0.6, z], [0.06, 1.0, 0.07]).add("shiny", box, 0x59666e, [x, y + 1.02, z], [0.04, 0.06, 0.62], [0.12, 0, 0]);
}
function smithy() {
  ember();
  const g = growing(), { k, step } = g, [W, D] = PLAN.smithy.half;
  floor(k, [W, D], 7, 5, [0x82808a, 0x74727c, 0x8e8c96, 0x7a7882]); step(-1.5, 0.1, 0.4); step(1.6, 0.1, 0.4);
  // Rough stone up to the breast, dark timber over it.
  blocks(k, -W + 0.05, W - 0.05, -D + 0.13, 4, STONE); step(-1.6, 0.6, -D); step(1.6, 0.6, -D);
  blocks(k, -D + 0.1, D - 0.05, -W + 0.13, 4, STONE, true); step(-W, 0.6, 0);
  blocks(k, -D + 0.1, 1.05, W - 0.13, 3, STONE, true); step(W, 0.5, -0.6);
  boards(k, -W + 0.1, W - 0.1, -D + 0.1, 1.5, TIMBER, { y: 1.18, w: 0.42 }); boards(k, -D + 0.12, D - 0.1, -W + 0.1, 0.72, TIMBER, { along: true, y: 1.18, w: 0.42 });
  for (const [x, z, h] of [[-W + 0.12, -D + 0.12, 2.76], [W - 0.12, -D + 0.12, 2.76], [-W + 0.12, D - 0.12, 2.05], [-W + 0.12, -1.0, 2.76], [W - 0.12, -1.0, 2.76]]) k.add("wood", box, 0x8a6446, [x, h / 2, z], [0.18, h, 0.18]);
  k.add("wood", box, 0x8a6446, [0, 2.74, -1.0], [W * 2 - 0.1, 0.16, 0.16]).add("wood", box, 0x8a6446, [-W + 0.12, 1.96, 0.7], [0.16, 0.12, D * 2 - 1.5]);
  for (const s of [-1, 1]) k.add("wood", box, 0x8a6446, [s * (W - 0.5), 2.4, -1.0], [0.1, 0.95, 0.1], [0, 0, s * 0.85]);
  step(0, 2.7, -1);
  // The forge: a table of stone full of glowing coal, the hood over it and the chimney.
  const X = 0.15, Z = -1.88;
  blocks(k, X - 0.85, X + 0.85, Z + 0.42, 3, [0x7c7680, 0x6a646e, 0x8a848c]); k.add("rock", box, 0x746e78, [X, 0.44, Z - 0.1], [1.68, 0.88, 0.9]).add("shiny", box, DARK, [X, 0.92, Z], [1.78, 0.1, 1.12]);
  k.add("ember", box, 0x7a1a06, [X, 0.975, Z + 0.02], [1.3, 0.02, 0.76]);
  for (let i = 0; i < 16; i++) k.add(i % 3 ? "ember" : "plain", stones[i % 4], i % 3 ? HOT[1 + (i % 3)] : 0x1b1715, [X - 0.5 + (i % 5) * 0.25 + wob(0.05), 1.0, Z - 0.2 + Math.floor(i / 5) * 0.17], [0.2, 0.13, 0.18], [i, i, 0]);
  k.add("ember", lump, HOT[0], [X, 1.02, Z + 0.04], [0.46, 0.1, 0.32]);
  step(X, 0.9, Z);
  k.add("metal", taper, 0x5b5560, [X, 2.05, Z - 0.05], [1.3, 0.8, 0.95]).add("shiny", box, 0xb8683c, [X, 1.66, Z - 0.05], [1.9, 0.08, 1.4]);
  for (const s of [-1, 1]) k.add("shiny", box, DARK, [X + s * 0.86, 1.3, Z + 0.46], [0.06, 0.72, 0.06]);
  step(X, 2, Z);
  for (let i = 0; i < 5; i++) { k.add("rock", box, STONE[i % 4], [X, 2.65 + i * 0.36, Z - 0.1], [0.78 - (i % 2) * 0.04, 0.36, 0.74 - (i % 2) * 0.04]); if (i % 2) step(X, 2.7 + i * 0.36, Z); }
  k.add("shiny", box, DARK, [X, 4.32, Z - 0.1], [0.9, 0.1, 0.86]).add("plain", box, 0x120e0c, [X, 4.38, Z - 0.1], [0.48, 0.02, 0.46]);
  step(X, 4.3, Z);
  // The great hammer: a frame of iron like a bent arm, its block with a hot piece on it.
  const HX = -2.05, HZ = -1.15, GREEN = 0x4f8272;
  k.add("shiny", box, 0x4a545c, [HX, 0.14, HZ], [1.5, 0.28, 1.4]).add("shiny", box, GREEN, [HX, 1.35, HZ - 0.42], [0.62, 2.3, 0.44]).add("shiny", box, GREEN, [HX, 2.4, HZ - 0.02], [0.52, 0.46, 1.14]).add("shiny", box, GREEN, [HX, 1.98, HZ - 0.2], [0.44, 0.42, 0.4], [0.7, 0, 0]);
  for (const s of [-1, 1]) k.add("shiny", box, 0x3a6256, [HX + s * 0.2, 1.86, HZ + 0.3], [0.09, 0.8, 0.36]);
  k.add("shiny", box, 0x59666e, [HX, 0.5, HZ + 0.3], [0.52, 0.46, 0.5]).add("shiny", box, STEEL, [HX, 0.75, HZ + 0.3], [0.42, 0.06, 0.4]).add("ember", box, HOT[1], [HX + 0.05, 0.81, HZ + 0.32], [0.62, 0.07, 0.14]);
  k.add("shiny", box, GOLD, [HX, 2.42, HZ + 0.56], [0.36, 0.2, 0.02]);
  step(HX, 1.4, HZ);
  // The shaft under the roof that drives it, with its wheels.
  k.add("shiny", rod8, STEEL, [-1.0, 2.5, HZ - 0.3], [0.09, 4.4, 0.09], [0, 0, P / 2]).add("wood", rod12, 0xb98a5a, [HX + 0.56, 2.5, HZ - 0.3], [0.42, 0.14, 0.42], [0, 0, P / 2]).add("wood", rod12, 0xb98a5a, [0.9, 2.5, HZ - 0.3], [0.5, 0.14, 0.5], [0, 0, P / 2]);
  step(-1.4, 2.5, HZ);
  // The anvil on its stump, a barrel to quench in, tongs over its edge.
  k.add("bark", rod12, 0xd8a078, [0.15, 0.26, 0.05], [0.62, 0.52, 0.62]).add("wood", rod12, 0xf0cf98, [0.15, 0.525, 0.05], [0.56, 0.01, 0.56]).add("shiny", ring, IRON, [0.15, 0.42, 0.05], [0.64, 0.64, 0.5], [P / 2, 0, 0]);
  k.add("shiny", box, 0x4d585f, [0.15, 0.58, 0.05], [0.42, 0.1, 0.3]).add("shiny", box, 0x4d585f, [0.15, 0.68, 0.05], [0.24, 0.14, 0.18]).add("shiny", box, 0x7f8d94, [0.12, 0.81, 0.05], [0.62, 0.15, 0.24]).add("shiny", cone, 0x7f8d94, [0.55, 0.83, 0.05], [0.17, 0.3, 0.17], [0, 0, -P / 2]).add("ember", box, HOT[1], [0.05, 0.9, 0.06], [0.4, 0.03, 0.06], [0, 0.3, 0]);
  step(0.15, 0.7, 0.05);
  k.add("wood", rod12, 0xa87a4c, [-1, 0.34, 0.35], [0.58, 0.68, 0.58]).add("shiny", rod12, 0x2f6a80, [-1, 0.69, 0.35], [0.5, 0.01, 0.5]).add("shiny", ring, IRON, [-1, 0.5, 0.35], [0.6, 0.6, 0.5], [P / 2, 0, 0]).add("shiny", ring, IRON, [-1, 0.2, 0.35], [0.6, 0.6, 0.5], [P / 2, 0, 0]);
  bar(k, "shiny", 0x59666e, [-0.86, 0.5, 0.3], [-0.72, 1.06, 0.36], 0.035); bar(k, "shiny", 0x59666e, [-0.9, 0.5, 0.42], [-0.7, 1.05, 0.42], 0.035);
  step(-1, 0.6, 0.35);
  // The bench with a vice and a gun that is not finished, tools on the wall over it.
  for (const s of [-1, 1]) k.add("wood", box, 0x5a4030, [2.1 + s * 0.8, 0.42, -2], [0.14, 0.84, 0.6]);
  k.add("wood", box, 0xb98a5a, [2.1, 0.88, -2], [1.95, 0.1, 0.74]).add("shiny", box, 0x2f6f9a, [2.78, 1.04, -1.85], [0.24, 0.22, 0.34]).add("shiny", box, 0x3c464c, [1.75, 0.97, -1.9], [0.5, 0.06, 0.09], [0, 0.3, 0]).add("wood", box, 0x8a5a34, [2.12, 0.97, -2.02], [0.34, 0.06, 0.13], [0, 0.3, 0]).add("shiny", box, 0xc5382a, [1.4, 1.02, -2.1], [0.36, 0.2, 0.22]);
  for (let i = 0; i < 7; i++) k.add("shiny", box, i % 3 ? STEEL : 0xd8a83c, [1.5 + i * 0.22, 1.75 - (i % 2) * 0.06, -D + 0.19], [0.04, 0.42 - (i % 3) * 0.08, 0.02], [0, 0, wob(0.12)]).add("wood", box, 0x9a7448, [1.5 + i * 0.22, 1.5, -D + 0.19], [0.05, 0.16, 0.03]);
  step(2.1, 1, -2);
  // A rack with everything he is proud of.
  k.add("wood", box, 0xa87a4c, [-3.0, 0.1, 1.05], [0.42, 0.12, 2.3]).add("wood", box, 0xa87a4c, [-3.1, 0.95, 1.05], [0.1, 0.1, 2.3]).add("wood", box, 0xa87a4c, [-3.1, 1.5, 1.05], [0.1, 0.1, 2.3]);
  for (const z of [-0.1, 2.2]) k.add("wood", box, 0xa87a4c, [-3.08, 0.85, z], [0.14, 1.6, 0.12]);
  ["rifle", "sword", "axe", "rifle", "bow", "sword", "rifle"].forEach((v, i) => weapon(k, v, -2.93, 0.16, 0.08 + i * 0.32));
  step(-3, 1, 1);
  // Armour on a post before the smithy.
  const AX = 2.72, AZ = 1.55;
  k.add("wood", rod12, 0x8a6240, [AX, 0.06, AZ], [0.7, 0.12, 0.7]).add("wood", rod6, 0x8a6240, [AX, 0.7, AZ], [0.1, 1.3, 0.1]).add("shiny", new T.CylinderGeometry(0.5, 0.36, 1, 8), 0x6f92ac, [AX, 1.12, AZ], [0.62, 0.62, 0.4]).add("shiny", box, 0x8fb0c8, [AX, 1.26, AZ + 0.17], [0.42, 0.28, 0.1]).add("shiny", box, 0x5b7488, [AX, 1.0, AZ + 0.16], [0.34, 0.16, 0.08]).add("plain", rod8, 0x3a4248, [AX, 0.78, AZ], [0.44, 0.1, 0.32]);
  // Its shoulders, and a helmet with a dark slit.
  for (const s of [-1, 1]) k.add("shiny", box, 0x8fb0c8, [AX + s * 0.36, 1.34, AZ], [0.2, 0.16, 0.34], [0, 0, s * -0.45]);
  k.add("shiny", new T.CylinderGeometry(0.42, 0.5, 1, 8), 0x7f9db4, [AX, 1.62, AZ], [0.3, 0.3, 0.32]).add("shiny", lump, 0x8fb0c8, [AX, 1.77, AZ], [0.27, 0.16, 0.29]).add("plain", box, 0x14181a, [AX, 1.64, AZ + 0.145], [0.2, 0.045, 0.05]).add("shiny", box, GOLD, [AX, 1.82, AZ + 0.02], [0.03, 0.1, 0.26]);
  step(AX, 1, AZ);
  // Slate over the back half, row over row.
  for (let r = 0; r < 4; r++) { for (let i = 0; i < 14; i++) k.add("plain", box, SLATE[(i * 3 + r) % 4], [-W - 0.1 + (i + 0.5 + (r % 2) * 0.18) * 0.49, 2.72 + r * 0.115, -D - 0.12 + r * 0.42], [0.47, 0.045, 0.52], [-0.27, 0, wob(0.02)]); step(-1.5 + r, 2.8, -1.8); }
  k.add("wood", box, 0x3a2a20, [0, 3.13, -0.95], [W * 2 + 0.2, 0.14, 0.1]);
  sign(k, -1.75, 3.62, -1.05, 0.42, 1.46, 0.98, 0x201c1a, (put) => { put("shiny", box, GOLD, -0.08, 0, [0.86, 0.2, 0.05]); put("shiny", cone, GOLD, 0.48, 0.02, [0.22, 0.34, 0.05], -P / 2); put("shiny", box, GOLD, -0.06, -0.17, [0.3, 0.18, 0.05]); put("shiny", box, GOLD, -0.06, -0.31, [0.6, 0.12, 0.05]); put("shiny", box, STEEL, 0.1, 0.32, [0.36, 0.17, 0.06], 0.5); put("wood", box, 0xd8a86c, 0.27, 0.2, [0.07, 0.44, 0.05], 1.25, 0.05); });
  step(-1.7, 3.6, -1);
  // What moves: the ram, the red wheel at its side and the belt.
  const ram = joint(HX, 1.36, HZ + 0.3), wheel = joint(HX + 0.56, 0.95, HZ - 0.3);
  new Kit().add("shiny", box, STEEL, [0, 0.25, 0], [0.28, 0.9, 0.28]).add("shiny", box, 0x59666e, [0, -0.22, 0], [0.4, 0.2, 0.36]).mesh(ram);
  const w = new Kit().add("shiny", new T.TorusGeometry(0.5, 0.07, 5, 18), 0xc23a28, [0, 0, 0], [1.05, 1.05, 1.4], [0, P / 2, 0]).add("shiny", rod8, IRON, [0, 0, 0], [0.2, 0.24, 0.2], [0, 0, P / 2]);
  for (let i = 0; i < 3; i++) w.add("shiny", box, 0xc23a28, [0, 0, 0], [0.05, 0.98, 0.08], [(i * P) / 3, 0, 0]);
  w.mesh(wheel);
  const belt = new Kit();
  for (const s of [-1, 1]) belt.add("plain", box, 0x3a2418, [HX + 0.56, 1.72, HZ - 0.3 + s * 0.36], [0.11, 1.58, 0.02], [s * 0.2, 0, 0]);
  const glow = shine([[0xff6a1c, X, 0.09, -0.5, 4.4, 3.4, true], [0xffa050, 0.2, 0.095, 1.1, 4.6, 2.4, true], [0xff8a34, X, 1.12, Z + 0.35, 2.2, 1.7], [0xff7a24, HX, 0.9, HZ + 0.5, 1.2, 1.1], [0xffb45a, 0.15, 0.95, 0.15, 1.1, 0.9]]);
  const root = whole(g, [ram, wheel, belt.mesh(), glow], "smithy"), light = (glow.material = glow.material.clone());
  // The ram is lifted slowly and falls at once. Returns true at the moment of the blow.
  let was = 0;
  Object.assign(root.userData, { smoke: [X, 4.45, Z - 0.1], work(on, clock) {
    const u = (clock * 0.9) % 1, up = on * (u < 0.72 ? (u / 0.72) ** 1.4 : Math.max(0, 1 - (u - 0.72) / 0.07));
    ram.position.y = 1.08 + up * 0.5;
    if (on) wheel.rotation.x = clock * 3.4;
    light.opacity = 0.42 + on * (0.26 + Math.sin(clock * 6.1) * 0.05 + Math.sin(clock * 15.7) * 0.03);
    const hit = on > 0.5 && was < 0.79 && u >= 0.79;
    was = u;
    return hit;
  }, spot: [HX, 0.9, HZ + 0.32], spark: [0xffd060, 0xffb040, 0xfff0b0], sound: "anvil" });
  return root;
}

// ---------- the sawmill ----------
const FRESH = [0xe8c48a, 0xd9ae70, 0xf2d6a2, 0xe0b87c], SHINGLE = [0xdba652, 0xc99344, 0xe8b864, 0xd29c4a];
function sawmill() {
  const g = growing(), { k, step } = g, [W, D] = PLAN.sawmill.half;
  // Trodden earth full of sawdust, boards around the saw.
  k.add("plain", box, 0x8a6d45, [0, 0.012, 0], [W * 2, 0.026, D * 2]);
  for (let i = 0; i < 60; i++) k.add("plain", rod6, any([0x9c7d50, 0xa88a5a, 0x7c6240]), [wob(W * 0.92), 0.022, 0.15 + rand() * 1.95], [0.1 + rand() * 0.5, 0.01, 0.08 + rand() * 0.34], [0, rand() * 3, 0]);
  step(-1, 0.1, 0.6); step(1.4, 0.1, 0.6);
  for (let i = 0; i < 12; i++) k.add("wood", box, any([0xb8925e, 0xa88250, 0xc8a26c]), [-W + 0.32 + i * 0.58, 0.05, -0.95], [0.56, 0.06, 2.3]);
  step(0, 0.1, -1);
  // Six posts of round timber, their braces, and a back wall of boards with light between them.
  for (const x of [-W + 0.14, 0, W - 0.14]) for (const z of [-D + 0.14, -1.02]) if (x || z < -2) { k.add("bark", rod8, 0xe8b088, [x, 1.38, z], [0.24, 2.76, 0.24]); step(x, 1.4, z); }
  boards(k, -W + 0.25, W - 0.25, -D + 0.1, 1.9, FRESH, { y: 0.2, w: 0.42, gap: 0.07 }); step(-1.7, 1, -D); step(1.7, 1, -D);
  k.add("wood", box, 0xc79a62, [0, 2.66, -D + 0.14], [W * 2 + 0.2, 0.17, 0.17]).add("wood", box, 0xc79a62, [0, 2.98, -1.02], [W * 2 + 0.2, 0.17, 0.17]);
  for (const s of [-1, 1]) k.add("wood", box, 0xc79a62, [s * (W - 0.55), 2.6, -1.02], [0.11, 0.98, 0.11], [0, 0, s * 0.85]);
  step(0, 2.7, -1);
  // The rails of the carriage from one end to the other.
  for (const z of [-1.12, -0.58]) k.add("shiny", box, 0x8f9aa0, [0, 0.36, z], [W * 2 - 0.9, 0.07, 0.06]);
  for (let i = 0; i < 8; i++) if (i !== 3 && i !== 4) k.add("wood", box, 0x9a7a54, [-2.7 + i * 0.77, 0.2, -0.85], [0.14, 0.32, 0.8]);
  step(-2, 0.4, -0.85); step(2, 0.4, -0.85);
  // The gang saw: a gate of heavy beams painted green, the log goes through it.
  const FRAME = 0x4f8a5c;
  for (const z of [-1.52, -0.2]) { k.add("wood", box, 0xb07a44, [0, 0.16, z], [1.0, 0.3, 0.34]).add("shiny", box, FRAME, [0, 1.02, z], [0.34, 1.9, 0.26]).add("shiny", box, IRON, [0, 1.92, z], [0.4, 0.14, 0.32]); bar(k, "shiny", 0x3a6a46, [-0.42, 0.3, z], [-0.1, 1.3, z], 0.1, box); bar(k, "shiny", 0x3a6a46, [0.42, 0.3, z], [0.1, 1.3, z], 0.1, box); }
  k.add("shiny", box, FRAME, [0, 2.08, -0.86], [0.4, 0.24, 1.66]).add("shiny", box, GOLD, [0.205, 2.08, -0.86], [0.012, 0.13, 0.8]).add("metal", rod12, 0x3f6f86, [-0.62, 0.34, -1.72], [0.56, 0.5, 0.56], [0, 0, P / 2]);
  step(0, 1, -0.2); step(0, 1, -1.5); step(0, 2.1, -0.85);
  // Logs in a heap, pale at the ends.
  let row = 0;
  for (const [n, y] of [[4, 0.2], [3, 0.56], [2, 0.92]]) { for (let i = 0; i < n; i++) { const z = 1.35 + (i - (n - 1) / 2) * 0.42, x = -2.4 + wob(0.07), long = 1.86 + wob(0.08), r = 0.4 + wob(0.02), hex = [0xffc6a0, 0xe8b088, 0xf4bb94, 0xc8b8a0][(i + row) % 4]; k.add("bark", rod8, hex, [x, y, z], [r, long, r], [0, 0, P / 2]); for (const s of [-1, 1]) k.add("plain", rod8, 0xf6d9a4, [x + s * (long / 2 + 0.004), y, z], [r * 0.86, 0.012, r * 0.86], [0, 0, P / 2]).add("plain", rod8, 0xc99a5c, [x + s * (long / 2 + 0.01), y, z], [r * 0.36, 0.012, r * 0.36], [0, 0, P / 2]); } row++; step(-2.4, y, 1.35); }
  for (const s of [-1, 1]) for (const z of [0.6, 2.1]) k.add("wood", box, 0x9a7448, [-2.4 + s * 0.7, 0.3, z], [0.09, 0.6, 0.09]);
  // Boards laid to dry, with laths between them.
  for (let r = 0; r < 8; r++) { for (let i = 0; i < 5; i++) k.add("wood", box, FRESH[(i * 3 + r) % 4], [2.65 + (i - 2) * 0.27, 0.14 + r * 0.13, 1.2 + wob(0.05)], [0.25, 0.06, 1.95]); for (const z of [0.5, 1.2, 1.9]) k.add("wood", box, 0xa88050, [2.65, 0.09 + r * 0.13, z], [1.36, 0.045, 0.07]); if (r % 3 === 2) step(2.65, 0.2 + r * 0.13, 1.2); }
  for (let i = 0; i < 3; i++) k.add("wood", box, FRESH[i], [2.35 + i * 0.3, 1.2, 1.2 + wob(0.1)], [0.26, 0.06, 1.9], [0, wob(0.12), 0]);
  // What the saw throws out: a yellow heap with a shovel in it.
  const dust = new T.ConeGeometry(0.5, 1, 14);
  k.add("plain", dust, 0xe2bd7a, [0.42, 0.18, 1.35], [1.3, 0.4, 1.0]).add("plain", dust, 0xecca8c, [0.02, 0.13, 1.62], [0.9, 0.28, 0.7]);
  bar(k, "wood", 0xb98a5a, [0.6, 0.2, 1.4], [1.0, 1.0, 1.5], 0.045); step(0.4, 0.3, 1.4);
  // Shingles of fresh wood over the back half.
  for (let r = 0; r < 4; r++) { for (let i = 0; i < 15; i++) k.add("wood", box, SHINGLE[(i * 3 + r * 2) % 4], [-W - 0.06 + (i + 0.5 + (r % 2) * 0.2) * 0.475, 2.78 + r * 0.1, -D - 0.1 + r * 0.4], [0.455, 0.045, 0.5], [-0.24, 0, wob(0.02)]); step(-1.6 + r, 2.9, -1.7); }
  k.add("wood", box, 0xf0d8a8, [0, 3.13, -0.92], [W * 2 + 0.24, 0.13, 0.12]);
  // The sign: a round blade as big as a cart wheel.
  const back = 0.42, SX = -1.75, SY = 3.78, SZ = -1.1, tilt = [P / 2 - back, 0, 0], n = 18;
  k.add("shiny", new T.CylinderGeometry(0.5, 0.5, 1, 24), 0xd6dfe2, [SX, SY, SZ], [1.18, 0.05, 1.18], tilt).add("shiny", rod12, 0xc23a28, [SX, SY + 0.03 * Math.sin(back), SZ + 0.03], [0.44, 0.06, 0.44], tilt).add("shiny", rod8, DARK, [SX, SY + 0.05 * Math.sin(back), SZ + 0.05], [0.14, 0.06, 0.14], tilt);
  for (let i = 0; i < n; i++) { const a = (i * P * 2) / n, u = Math.cos(a) * 0.61, v = Math.sin(a) * 0.61; k.add("shiny", box, 0xd6dfe2, [SX + u, SY + v * Math.cos(back), SZ - v * Math.sin(back)], [0.13, 0.13, 0.045], [-back, 0, a + 0.4]); }
  for (const s of [-1, 1]) bar(k, "wood", 0x8a6240, [SX + s * 0.36, SY - 0.3, SZ - 0.06], [SX + s * 0.36, 2.95, SZ - 0.4], 0.07, box);
  step(SX, SY, SZ);
  // What moves: the frame with its five blades, and the log that comes through it.
  const sash = joint(0, 1.06, -0.86), log = joint(0, 0, 0), wheel = joint(0, 0.62, 0.02), s = new Kit(), w = new Kit();
  for (const y of [-0.58, 0.58]) s.add("shiny", box, 0x7d8a90, [0, y, 0], [0.2, 0.12, 0.98]);
  for (const z of [-0.46, 0.46]) s.add("shiny", box, 0x7d8a90, [0, 0, z], [0.13, 1.2, 0.07]);
  for (let i = 0; i < 6; i++) s.add("shiny", box, 0xf0f6f8, [0.02, 0, -0.3 + i * 0.12], [0.15, 1.12, 0.018]);
  s.mesh(sash);
  // The wheel at its side that lifts it.
  w.add("shiny", new T.TorusGeometry(0.5, 0.07, 5, 18), 0xc23a28, [0, 0, 0], [0.98, 0.98, 1.3]).add("shiny", rod8, IRON, [0, 0, 0], [0.2, 0.24, 0.2], [P / 2, 0, 0]);
  for (let i = 0; i < 3; i++) w.add("shiny", box, 0xc23a28, [0, 0, 0], [0.92, 0.09, 0.06], [0, 0, (i * P) / 3]);
  w.mesh(wheel);
  const l = new Kit();
  l.add("bark", rod8, 0xffc6a0, [-1.5, 0.66, -0.85], [0.54, 2.5, 0.54], [0, 0, P / 2]).add("plain", rod8, 0xf6d9a4, [-2.755, 0.66, -0.85], [0.47, 0.012, 0.47], [0, 0, P / 2]);
  for (let i = 0; i < 4; i++) l.add("wood", box, FRESH[i], [0.95, 0.66, -1.05 + i * 0.135], [2.4, 0.4 - Math.abs(i - 1.5) * 0.07, 0.085]);
  for (const x of [-2.3, -0.7]) l.add("shiny", box, 0xc23a28, [x, 0.42, -0.85], [0.18, 0.1, 0.84]);
  l.mesh(log);
  const root = whole(g, [sash, log, wheel], "sawmill");
  let seen = 0;
  Object.assign(root.userData, { work(on, clock) {
    sash.position.y = 1.06 + (on ? Math.sin(clock * 11) * 0.22 : 0);
    if (on) wheel.rotation.z = -clock * 11;
    // Slowly forward, and back again for the next one.
    const u = (clock * 0.07) % 1, far = u < 0.86 ? u / 0.86 : 1 - (u - 0.86) / 0.14;
    log.position.x += ((on ? -0.35 + far * 0.75 : 0) - log.position.x) * 0.2;
    const hit = on > 0.5 && Math.floor(clock * 2.2) !== seen;
    seen = Math.floor(clock * 2.2);
    return hit;
  }, spot: [0.35, 0.6, -0.85], spark: [0xf0d8a8, 0xe2c188, 0xfff0cc], sound: "handsaw" });
  return root;
}

const DRAW = { barn, smeltery, smithy, sawmill };
// grade: how good it is, fill: how much lies in the storehouse, from 0 to 4.
export const house = (t, grade = 0, fill = 0) => apart(9100 + Object.keys(DRAW).indexOf(t) * 37, () => DRAW[t](grade, fill));
// The fence around it is in fence.js, and what of all this moves is called from game.js in every picture: on: how busy they
// are in there, from 0 to 1, under: the hero stands in the storehouse. Returns true at a blow of the hammer or a stroke of
// the saw.
export function stir(o, on, under, clock, dt) {
  const q = o.g.userData;
  if (q.veil) { const seen = q.seen, to = under ? 0 : 1; q.veil(Math.abs(to - seen) < 0.01 ? to : seen + (to - seen) * Math.min(1, dt * 7)); return false; }
  o.busy = (o.busy ?? on) + (on - (o.busy ?? on)) * Math.min(1, dt * 2.5);
  return !!q.work?.(o.busy < 0.02 ? 0 : o.busy, clock);
}
