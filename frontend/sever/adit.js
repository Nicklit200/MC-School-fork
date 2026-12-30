// The old gallery in the quarry: a timbered mouth in a wall of rock, shut by a fall of stones, and the rails that lead to it
// from the entrance. The picture, the boulders that roll aside one after the other, and the light that comes through.
import * as T from "three";
import { Kit, M, ball, box, cone, cyl, stones, torus } from "./models.js";
import { apart, rand } from "./dice.js";
import { pointer } from "./lodge.js";

const P = Math.PI, tone = new T.Color(), mix = (hex, k) => tone.setHex(hex).multiplyScalar(k).getHex();
// The mouth: where the rock ends in front, half as wide, and how high.
const FRONT = 2.6, HALF = 0.92, HIGH = 2.3;
const SILL = [0.1, FRONT + 1.62], STEP = [1.2, FRONT + 1.5];

// ---------- the rails ----------
// From the mouth down to the entrance of the quarry, in measures of the picture: the gallery stands at [2, -19.2].
export const AT = [2, -19.2];
const LINE = [[0, 1.9], [0, 3.6], [-0.25, 5.6], [-1.5, 7.9], [-3.9, 10.8], [-6.9, 14.3], [-9.9, 18.2], [-12.8, 22.6], [-15.4, 26.8], [-17.5, 30], [-18.2, 31.6]];
let laid = null;
// The points of the line, a hand's breadth apart, and which way it runs there.
const track = () => (laid ??= (() => { const c = new T.CatmullRomCurve3(LINE.map(([x, z]) => new T.Vector3(x, 0, z)), false, "centripetal"), n = 170, p = c.getSpacedPoints(n); return p.map((v, i) => { const a = p[Math.max(0, i - 1)], b = p[Math.min(n, i + 1)]; return { x: v.x, z: v.z, a: Math.atan2(b.x - a.x, b.z - a.z) }; }); })());
// Nothing big may grow on them: whoever comes out goes home along them. In measures of the world.
export const onTrack = (x, z, far) => track().some((p) => Math.hypot(p.x + AT[0] - x, p.z + AT[1] - z) < far);
// One piece of a rail: its top and both sides along the points, so many to the side of the line, half as wide, and as high.
function iron(points, aside, w, h) {
  const edge = points.map(({ x, z, a }) => [-w, w].map((u) => [x + Math.cos(a) * (aside + u), z - Math.sin(a) * (aside + u)])), pos = [], uv = [], quad = (a, b, c, d) => { pos.push(...a, ...b, ...c, ...a, ...c, ...d); uv.push(0, 0, 1, 0, 1, 1, 0, 0, 1, 1, 0, 1); };
  for (let i = 0; i + 1 < edge.length; i++) {
    const [[l0, r0], [l1, r1]] = [edge[i], edge[i + 1]], p = ([x, z], y) => [x, y, z];
    quad(p(l0, h), p(l1, h), p(r1, h), p(r0, h));
    quad(p(r0, h), p(r1, h), p(r1, 0), p(r0, 0));
    quad(p(l1, h), p(l0, h), p(l0, 0), p(l1, 0));
  }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  g.computeVertexNormals();
  return g;
}
function rails(g) {
  const all = track(), step = 4, GAUGE = 0.31;
  // Sleepers, bleached and half sunk. Some have rotted away, some lie askew.
  for (let i = 5; i < all.length; i += step) {
    const { x, z, a } = all[i], gone = rand();
    if (gone < 0.1 && i > 30) continue;
    const off = gone < 0.24 ? (rand() - 0.5) * 0.7 : (rand() - 0.5) * 0.12;
    g.add("wood", box, mix([0xd6c0a0, 0xbfa98a, 0xe2cdac][i % 3], 0.85 + rand() * 0.25), [x + (rand() - 0.5) * 0.08, 0.035 + rand() * 0.012, z], [1.02 + rand() * 0.14, 0.09, 0.2], [0, a + off, 0]);
  }
  // Two lines of iron that follow the bend. Here and there somebody has carried a piece away.
  for (const side of [-1, 1]) for (let i = 0; i + 2 < all.length;) {
    const long = i ? 12 + Math.floor(rand() * 26) : 40, part = all.slice(i, i + long + 1);
    if (part.length > 2) g.add("shiny", iron(part, side * GAUGE, 0.026, 0.145), 0x93847a).add("shiny", iron(part, side * GAUGE, 0.045, 0.075), 0x63483a);
    i += long + (rand() < 0.45 ? 3 : 0);
  }
  // Where it ends: two posts and a beam across.
  const e = all.at(-1), c = Math.cos(e.a), n = Math.sin(e.a), at = (u, y, v) => [e.x + u * c + v * n, y, e.z - u * n + v * c];
  for (const u of [-0.36, 0.36]) g.add("wood", box, 0xa08660, at(u, 0.3, 0.05), [0.15, 0.62, 0.15], [0, e.a, 0]).add("wood", box, 0x8c7452, at(u, 0.2, 0.34), [0.11, 0.62, 0.11], [0.75, e.a, 0]);
  g.add("wood", box, 0xc2a478, at(0, 0.5, -0.05), [1.12, 0.2, 0.13], [0, e.a, 0.03]);
}

// The post at the end of them: a pick and a hammer, crossed.
export const signpost = () => pointer((on, dark) => {
  for (const i of [-1, 1]) on("plain", box, dark, -0.2, -0.02, 0.075, [0.46, 0.05, 0.012], i * 0.78);
  on("plain", box, dark, -0.355, 0.145, 0.078, [0.2, 0.085, 0.014], 0.78);
  for (const [x, u, r] of [[-0.045, 0.14, -0.78], [-0.125, 0.185, -0.2], [0, 0.06, -1.36]]) on("plain", box, dark, x, u, 0.078, [0.13, 0.05, 0.014], r);
});

// ---------- the fall of stones ----------
// Where every boulder lies: right, up and out from the mouth, how big, and where it comes to rest. From the top to the bottom.
const FALL = [
  [-0.12, 2.02, 0.12, 0.62, -1.85, 1.0], [0.56, 1.72, 0.2, 0.74, 2.05, 0.62], [-0.58, 1.66, 0.22, 0.78, -2.65, 0.75], [0.08, 1.44, 0.42, 0.8, 2.75, 1.0], [-0.72, 0.98, 0.42, 0.72, -3.4, 1.05],
  [0.68, 1.02, 0.42, 0.8, 3.4, 0.6], [-0.1, 0.86, 0.66, 0.86, -2.3, 1.75], [0.74, 0.36, 0.72, 0.78, 3.15, 1.65], [-0.74, 0.38, 0.74, 0.84, -3.15, 1.95], [0.04, 0.4, 0.98, 0.94, -1.75, 2.35],
];
export const BLOWS = FALL.length;
const m4 = new T.Matrix4(), size = new T.Vector3(), at = new T.Vector3(), turn = new T.Quaternion(), roll = new T.Quaternion(), axis = new T.Vector3(), euler = new T.Euler();
function boulders(parent) {
  const m = new T.InstancedMesh(new Kit().add("rock", stones[1], 0xffffff).mesh().children[0].geometry, M.atlas, BLOWS);
  m.castShadow = m.receiveShadow = true;
  // Those that roll away leave the room the mesh had in the beginning.
  m.frustumCulled = false;
  const parts = FALL.map(([x, y, z, w, rx, rz], i) => {
    const from = new T.Vector3(x, y, FRONT + z), to = new T.Vector3(rx, w * 0.36, FRONT + rz), long = Math.hypot(to.x - from.x, to.z - from.z);
    m.setColorAt(i, tone.setHex([0xb9aca2, 0xa3968e, 0xc6b8aa, 0xad9c8c, 0x9c9290][i % 5]).multiplyScalar(0.92 + ((i * 37) % 10) * 0.022));
    return { from, to, w, long, mid: new T.Vector3(x * 1.1, 0, FRONT + z + 0.75), q: new T.Quaternion().setFromEuler(euler.set(i * 1.7, i * 2.3, i * 0.9)), size: [w * (1 + (i % 3) * 0.07), w * (0.88 + (i % 2) * 0.08), w], time: 0.75 + long * 0.16, t: 9, down: false };
  });
  parent.add(m);
  const draw = (push = 0) => {
    parts.forEach((p, i) => {
      if (!p.down) { at.copy(p.from).z -= push * (0.5 + (i % 3) * 0.3); m.setMatrixAt(i, m4.compose(at, p.q, size.set(...p.size))); return; }
      // It jumps out, falls, and rolls on until it lies.
      const u = Math.min(1, p.t / p.time), v = 1 - (1 - u) ** 2.2, w = 1 - v, drop = Math.max(p.to.y, p.from.y + 0.9 * p.t - 6 * p.t * p.t), hop = p.t > p.land && p.t < p.land + 0.2 ? Math.sin(((p.t - p.land) / 0.2) * P) * 0.1 : 0;
      at.set(w * w * p.from.x + 2 * w * v * p.mid.x + v * v * p.to.x, drop + hop, w * w * p.from.z + 2 * w * v * p.mid.z + v * v * p.to.z);
      axis.set(p.to.z - p.from.z, 0, p.from.x - p.to.x).normalize();
      turn.copy(p.q).premultiply(roll.setFromAxisAngle(axis, (v * p.long) / (p.w * 0.45)));
      m.setMatrixAt(i, m4.compose(at, turn, size.set(...p.size)));
    });
    m.instanceMatrix.needsUpdate = true;
  };
  for (const p of parts) p.land = (0.9 + Math.sqrt(0.81 + 24 * (p.from.y - p.to.y))) / 12;
  draw();
  return { m, parts, draw };
}

// ---------- the light in there ----------
// Added to what is there, so black is nothing: his lamp on the floor and the walls behind the stones, a pool on the ground
// before the mouth, and a haze over the stones. What comes out grows with every boulder that is gone.
function shine(parent) {
  const geo = new T.BufferGeometry(), pos = [], col = [], idx = [], out = [];
  const lay = (w, h, tilt, at, hex, k, fall, outside) => {
    const g = new T.PlaneGeometry(w, h, 8, 8).rotateX(tilt).translate(...at), p = g.attributes.position, uv = g.attributes.uv, first = pos.length / 3;
    for (let i = 0; i < p.count; i++) { pos.push(p.getX(i), p.getY(i), p.getZ(i)); tone.setHex(hex).multiplyScalar(k * fall(uv.getX(i) * 2 - 1, 1 - uv.getY(i))); col.push(tone.r, tone.g, tone.b); out.push(+outside); }
    for (const i of g.index.array) idx.push(first + i);
    g.dispose();
  };
  const round = (cx, cy, far) => (u, v) => Math.max(0, 1 - Math.hypot(u - cx, (v - cy) * 2) / far) ** 1.3;
  lay(HALF * 2.3, 2.4, 0, [0, 1.25, FRONT - 1.26], 0xff9236, 1.05, round(0.15, 0.62, 1.25), false);
  lay(HALF * 2.2, 1.34, -P / 2, [0, 0.07, FRONT - 0.58], 0xff9236, 0.8, round(0.1, 0.1, 1.7), false);
  lay(2.5, 3.4, -P / 2, [0, 0.05, FRONT + 1.75], 0xff9a40, 0.4, (u, v) => Math.max(0, 1 - u * u) * (1 - v) ** 1.3 * Math.min(1, v * 7 + 0.2), true);
  lay(2.6, 2.8, -0.3, [0, 1.25, FRONT + 1.05], 0xffa850, 0.17, round(0, 0.5, 1), true);
  geo.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
  geo.setAttribute("color", new T.Float32BufferAttribute(col, 3));
  geo.setIndex(idx);
  shining ??= new T.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide, fog: false });
  const m = new T.Mesh(geo, shining);
  m.renderOrder = 3;
  m.userData.full = { col, out };
  parent.add(m);
  return m;
}
let shining = null;
function bright(m, n) {
  const k = Math.max(0, Math.min(1, n / BLOWS)), { col, out } = m.userData.full, c = m.geometry.attributes.color;
  for (let i = 0; i < col.length; i++) c.array[i] = col[i] * (out[(i / 3) | 0] ? 0.1 + 0.9 * k : 0.8 + 0.2 * k);
  c.needsUpdate = true;
}

// ---------- the rock and the timber ----------
function wall(g) {
  const rock = (x, y, z, w, h, d, hex) => g.add("rock", stones[Math.floor(rand() * 4)], mix(hex ?? [0xb3a59a, 0xa09288, 0xc2b2a2, 0xab9a86, 0x96897f][Math.floor(rand() * 5)], 0.86 + rand() * 0.24), [x, y, z], [w, h, d], [(rand() - 0.5) * 0.5, rand() * 6.3, (rand() - 0.5) * 0.5]);
  // Row over row, each one a little further back, and none before the mouth.
  for (const [y, z, w, from, to, n] of [[0.55, -0.55, 1.75, -4.3, 4.3, 7], [1.55, -0.85, 1.85, -3.9, 3.9, 7], [2.65, -1.05, 1.9, -3.5, 3.5, 6], [3.5, -1.95, 2.1, -2.9, 2.9, 5]]) for (let i = 0; i < n; i++) {
    const x = from + ((to - from) * i) / (n - 1) + (rand() - 0.5) * 0.3;
    if (y < 2.4 && Math.abs(x) < HALF + w * 0.42) { const s = Math.sign(x || 1); rock(s * (HALF + w * 0.46), y, FRONT + z - 0.1, w * 0.9, w * 0.84, w); continue; }
    rock(x, y, FRONT + z + (rand() - 0.5) * 0.3, w * (0.95 + rand() * 0.3), w * (0.76 + rand() * 0.16), w * (0.95 + rand() * 0.2));
  }
  // The body of the hill behind them, down to the ground at its sides.
  for (const [x, y, z, w, h] of [[-3.2, 1.1, -1.9, 3.2, 3.2], [3.2, 1.1, -1.9, 3.2, 3.1], [0, 2.2, -2.6, 3.6, 3], [-2.4, 2.3, -3.1, 3.2, 2.8], [2.5, 2.2, -3.2, 3.2, 2.7], [-4.2, 0.6, -3.4, 2.8, 2], [4.2, 0.6, -3.4, 2.8, 2], [0, 1.4, -4.6, 4.4, 3], [-4.9, 0.35, -1.3, 1.5, 1.1], [4.9, 0.35, -1.2, 1.4, 1], [3.3, 0.9, -4.7, 3.4, 2.2], [-3.3, 0.9, -4.7, 3.4, 2.2]]) rock(x, y, FRONT + z, w, h, w * 0.95);
  // Right over the mouth, so that the timber carries something.
  for (const [x, y, z, w] of [[-0.75, 2.95, -0.35, 1.35], [0.6, 2.9, -0.3, 1.3], [-0.05, 3.35, -0.7, 1.4]]) rock(x, y, FRONT + z, w, w * 0.8, w);
  // Moss sits on top, and here and there ore looks out.
  for (const [x, y, z, w] of [[-2.1, 3.9, -1.3, 0.9], [1.7, 4.1, -1.9, 1.1], [3.4, 2.7, -0.9, 0.8]]) rock(x, y, FRONT + z, w, w * 0.4, w, 0x8d9a62);
  for (const [x, y, z, w] of [[2.3, 1.95, 0.02, 0.6], [2.62, 1.72, 0, 0.42], [2.2, 1.66, 0.06, 0.34], [-2.55, 1.3, 0.16, 0.5], [-1.9, 2.75, -0.35, 0.6], [-1.6, 2.5, -0.2, 0.36]]) rock(x, y, FRONT + z, w, w * 0.8, w * 0.7, 0xb0704a);
  // Rubble at its foot, and what will stay on the threshold.
  for (let i = 0; i < 26; i++) { const x = -4.7 + i * 0.376 + (rand() - 0.5) * 0.3; if (Math.abs(x) > HALF + 0.25) rock(x, 0.1, FRONT + 0.2 + rand() * 0.4, 0.3 + rand() * 0.3, 0.26 + rand() * 0.14, 0.3 + rand() * 0.24); }
  for (const [x, z, w] of [[-0.62, 0.12, 0.42], [-0.2, 0.3, 0.36], [0.28, 0.16, 0.44], [0.66, 0.34, 0.36], [0.05, 0.62, 0.26], [-0.5, 0.6, 0.24]]) rock(x, w * 0.18, FRONT + z, w, w * 0.62, w);
}
function timber(g) {
  const log = (x, y, z, d, l, e, hex = 0xb4977a) => { g.add("bark", cyl, mix(hex, 0.9 + rand() * 0.2), [x, y, z], [d, l, d], e); };
  // Two sets of round timber: posts that lean against each other, and a cap over them.
  for (const [z, d] of [[FRONT + 0.2, 0.29], [FRONT - 0.7, 0.26]]) {
    for (const i of [-1, 1]) log(i * (HALF + 0.13), HIGH / 2, z, d, HIGH + 0.1, [0, 0, i * 0.045]);
    log(0, HIGH + 0.14, z, d + 0.05, HALF * 2 + 0.95, [0, 0, P / 2 + 0.015]);
    for (const i of [-1, 1]) g.add("wood", cyl, 0xd9b27c, [i * (HALF + 0.485), HIGH + 0.14 - i * 0.02, z], [d - 0.02, 0.02, d - 0.02], [0, 0, P / 2]);
    // Iron clamps where they meet.
    for (const i of [-1, 1]) g.add("shiny", box, 0x4c4440, [i * (HALF + 0.1), HIGH - 0.02, z + d * 0.5], [0.07, 0.34, 0.03], [0, 0, i * 0.5]);
  }
  // Boards over the caps, one of them broken.
  for (let i = 0; i < 9; i++) g.add("wood", box, mix([0xb79c78, 0x9d8464, 0xc8ac86][i % 3], 0.86 + rand() * 0.2), [-1.04 + i * 0.26, HIGH + 0.33 + (i % 2) * 0.015, FRONT - 0.24 + (i === 6 ? -0.16 : 0)], [0.235, 0.05, i === 6 ? 0.95 : 1.24 + rand() * 0.12], [0.02, (rand() - 0.5) * 0.05, 0]);
  // And at its sides, behind the posts.
  for (const i of [-1, 1]) for (let y = 0; y < 7; y++) g.add("wood", box, mix([0x8e7658, 0x7d684e][y % 2], 0.9 + rand() * 0.2), [i * (HALF + 0.16), 0.2 + y * 0.31, FRONT - 0.3], [0.05, 0.28, 0.95]);
  // In there: black, and somewhere behind the stones his lamp.
  g.add("rock", box, 0x120c09, [0, 1.2, FRONT - 1.32], [2.3, 2.6, 0.06]).add("rock", box, 0x1a120c, [0, 0.03, FRONT - 0.55], [HALF * 2 + 0.2, 0.05, 1.6]).add("rock", box, 0x0b0807, [0, HIGH + 0.28, FRONT - 0.6], [2.2, 0.05, 1.4]);
  // A board over the mouth with a pick and a hammer burnt into it.
  const sy = HIGH + 0.52, sz = FRONT + 0.42, lean = -0.32;
  g.add("wood", box, 0x7c5c3c, [0, sy, sz - 0.02], [1.5, 0.52, 0.06], [lean, 0, 0.02]).add("wood", box, 0xe6c48c, [0, sy, sz + 0.012], [1.38, 0.42, 0.05], [lean, 0, 0.02]);
  for (const i of [-1, 1]) {
    g.add("bark", box, 0x2c1c14, [0, sy + 0.012, sz + 0.05], [0.42, 0.045, 0.02], [lean, 0, i * 0.72]);
    g.add("bark", box, 0x2c1c14, [i * 0.15, sy + 0.135, sz + 0.012], i < 0 ? [0.1, 0.17, 0.02] : [0.26, 0.05, 0.02], [lean, 0, i * -0.8]);
  }
  // A lantern on a hook at the left post.
  const lx = -HALF - 0.42, ly = 1.62, lz = FRONT + 0.5;
  g.add("shiny", box, 0x3a3e40, [lx + 0.14, ly + 0.36, lz - 0.12], [0.36, 0.035, 0.035], [0, 0.5, 0]).add("shiny", cyl, 0x3a3e40, [lx, ly + 0.17, lz], [0.23, 0.05, 0.23]).add("shiny", cone, 0x3a3e40, [lx, ly + 0.24, lz], [0.22, 0.12, 0.22]).add("shiny", cyl, 0x3a3e40, [lx, ly - 0.15, lz], [0.22, 0.05, 0.22]).add("glow", cyl, 0xffc65a, [lx, ly, lz], [0.16, 0.27, 0.16]).add("shiny", torus, 0x3a3e40, [lx, ly + 0.33, lz], [0.1, 0.12, 0.09]);
  for (let i = 0; i < 4; i++) g.add("shiny", box, 0x3a3e40, [lx + Math.cos(i * P / 2 + 0.8) * 0.1, ly, lz + Math.sin(i * P / 2 + 0.8) * 0.1], [0.018, 0.3, 0.018]);
  // Boards that were meant for the roof lean against the rock.
  for (const [x, a, l] of [[-2.05, 0.12, 2], [-2.32, 0.04, 2.2], [-2.62, -0.06, 1.8]]) g.add("wood", box, mix(0xd0b084, 0.88 + rand() * 0.2), [x, l * 0.46, FRONT + 0.42], [0.22, l, 0.05], [-0.34, 0, a]);
}
// It has run off the rails where they bend, and lies on its side with what it carried.
export const CART = [2.35, FRONT + 2.75];
function cart(g) {
  const root = new T.Matrix4().compose(new T.Vector3(CART[0], 0.36, CART[1]), new T.Quaternion().setFromEuler(new T.Euler(0, 0.55, -P / 2 - 0.14, "YXZ")), new T.Vector3(1, 1, 1)), four = new T.CylinderGeometry(0.62, 0.44, 1, 4).rotateY(P / 4);
  const add = (kind, geo, hex, p, s, r = [0, 0, 0]) => {
    const m = new T.Matrix4().multiplyMatrices(root, new T.Matrix4().compose(new T.Vector3(...p), new T.Quaternion().setFromEuler(new T.Euler(...r, "YXZ")), new T.Vector3(...s))), v = new T.Vector3(), q = new T.Quaternion(), z = new T.Vector3();
    m.decompose(v, q, z);
    const e = new T.Euler().setFromQuaternion(q, "YXZ");
    g.add(kind, geo, hex, v.toArray(), z.toArray(), [e.x, e.y, e.z]);
  };
  // Standing upright it would have its wheels at the bottom: the tub, a rim, bands, the bed and four wheels.
  add("shiny", four, 0x744634, [0, 0.3, 0], [0.86, 0.56, 1.24]);
  for (const i of [-1, 1]) add("shiny", box, 0x54606a, [i * 0.375, 0.58, 0], [0.06, 0.07, 1.16]), add("shiny", box, 0x54606a, [0, 0.58, i * 0.545], [0.8, 0.07, 0.06]);
  add("rock", box, 0x1b1410, [0, 0.572, 0], [0.7, 0.02, 1.02]);
  for (const z of [-0.26, 0.26]) for (const i of [-1, 1]) add("shiny", box, 0x54606a, [i * 0.335, 0.3, z], [0.035, 0.54, 0.075], [0, 0, i * -0.22]);
  add("shiny", box, 0x363c40, [0, 0, 0], [0.4, 0.09, 0.86]);
  for (const z of [-0.3, 0.3]) { add("shiny", cyl, 0x2c3034, [0, -0.08, z], [0.06, 0.72, 0.06], [0, 0, P / 2]); for (const i of [-1, 1]) add("shiny", cyl, 0x43494e, [i * 0.31, -0.08, z], [0.31, 0.07, 0.31], [0, 0, P / 2]), add("shiny", cyl, 0xa9b2b6, [i * 0.35, -0.08, z], [0.11, 0.03, 0.11], [0, 0, P / 2]); }
  // The ore ran out of it to the right.
  for (let i = 0; i < 15; i++) { const a = -0.55 + (i * 0.618) % 1.5, r = 0.72 + (i % 4) * 0.2, w = 0.2 + (i % 3) * 0.07; g.add(i % 3 ? "rock" : "shiny", stones[i % 4], [0x5a5552, 0xc8622c, 0x8c7a70, 0xa9451f][i % 4], [CART[0] + Math.cos(a) * r, w * 0.32, CART[1] - Math.sin(a) * r * 0.8 + 0.1], [w, w * 0.85, w], [i, i * 2, 0]); }
}

// grade 0: shut, 1: open. Dice of its own, so that it moves nothing in the quarry.
export function adit(grade = 0) {
  const g = new T.Group(), k = new Kit();
  apart(7177, () => { wall(k); timber(k); cart(k); rails(k); });
  k.mesh(g);
  Object.assign(g.userData, { pile: boulders(g), light: shine(g) });
  set(g, grade ? BLOWS : 0, grade > 0);
  return g;
}
// dark: nobody is in there, so nothing shines between the stones.
function set(g, blows, open, fx, dark) {
  const { pile, light } = g.userData;
  light.visible = !dark;
  pile.parts.forEach((p, i) => { p.down = i < Math.floor(blows); p.t = 9; if (p.down) fx?.solid(p.to.x, p.to.z, p.w * 0.36); });
  pile.draw();
  bright(light, open ? BLOWS : blows);
}
export const ADIT = {
  blows: BLOWS, tool: "pick", force: (k) => (k === "titanpick" ? 1.5 : 1), sign: "once:adit", loud: 9, chips: [0xb9aca2, 0x8d8078, 0xd8cabc], crack: () => "mine",
  rush: ["runner", "walker"], last: ["runner", "walker", "runner", "walker", "walker"], chase: 15,
  sill: SILL, high: 3.4, mouth: [0, 4.2, FRONT + 0.4],
  posts: [[-0.55, FRONT + 1.35], [0.62, FRONT + 1.3]], fist: "bang", dust: [0xb9aca2, 0x6a5e56],
  inside: [0, FRONT - 0.18], way: [[0.02, FRONT + 1.1], STEP], late: 0.55, pace: 1.35, swing: 0.6, tread: (z) => 0.3 * Math.exp(-(((z - FRONT - 0.35) / 0.4) ** 2)), bend: (z) => 0.6 * Math.exp(-(((z - FRONT - 0.25) / 0.45) ** 2)),
  call: "rail",
  // He stands right behind the stones: once the upper ones are gone, his head and shoulders can be seen.
  guest: { at: [0, FRONT - 0.18, 0.04], act(r, { idle, look }) { r.torso.rotation.y = look * 0.3; r.head.rotation.y = look * 0.6; r.arms.forEach((a, i) => { a.up.rotation.set(-1.15 + Math.sin(idle * 2.2 + i * 2) * 0.12, 0, i ? 0.2 : -0.2); a.low.rotation.x = -0.7; }); } },
  set,
  hit(g, was, n) {
    const { pile, light } = g.userData;
    for (let i = Math.floor(was); i < Math.floor(n); i++) Object.assign(pile.parts[i], { down: true, t: 0 });
    bright(light, n);
    const p = pile.parts[Math.max(0, Math.ceil(n) - 1)];
    return [p.from.x, p.from.y, p.from.z + p.w * 0.45];
  },
  open(g) { bright(g.userData.light, BLOWS); },
  move(g, dt, push, wing, { play, burst, solid }) {
    const { pile } = g.userData;
    let busy = false;
    for (const p of pile.parts) if (p.down && p.t < p.time) {
      const was = p.t;
      p.t += dt;
      busy = true;
      if (was < p.land && p.t >= p.land) { play("boulder"); burst(p.mid.x, 0.1, p.mid.z, [0xb8a898, 0x8d8078], 5, 0.7, 0.07); }
      if (p.t >= p.time) solid?.(p.to.x, p.to.z, p.w * 0.36);
    }
    pile.draw(push);
    return busy;
  },
};
