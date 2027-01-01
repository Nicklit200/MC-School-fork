// What lies on the table besides the work: old boards, a grey cloth, a lamp at the left, a mug, some tools, the drawing. At home it is
// a linen cloth with thread and scissors beside it, in the kitchen a light table by the window with a board on it. Whoever makes
// something out in the wood kneels before a piece of canvas on the ground instead. Everything here is drawn
// in points of the picture: 663 of them are its width on the narrowest phone, 373 its height, the middle is 0. So the table
// looks the same however large the weapon on it is.
import * as T from "three";
import { Kit, M, ball, box, cyl, soil, stones } from "./models.js";
import { apart, rand } from "./dice.js";
import { brush } from "./gunparts.js";
import { sheet } from "./blueprint.js";

const P = Math.PI, { sin, cos, max, min, abs, hypot, exp } = Math, wob = (n) => (rand() - 0.5) * n;
// The tools are drawn like the parts, as something seen from the side and as large as in the hand: so many points are a metre.
const HAND = 470, FLAT = new T.Matrix4().makeBasis(new T.Vector3(0, -1, 0), new T.Vector3(1, 0, 0), new T.Vector3(0, 0, 1));

const canvas = (w, h, draw) => { const c = document.createElement("canvas"); c.width = w; c.height = h; draw(c.getContext("2d"), w, h); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; return t; };
// Threads across and along, none of them quite straight, and the spots of oil that a cloth like this has.
const weave = (hue) => { const t = canvas(256, 256, (c, w, h) => {
  c.fillStyle = hue;
  c.fillRect(0, 0, w, h);
  for (let i = 0; i < 128; i++) for (const up of [0, 1]) { c.fillStyle = (i + up) % 2 ? "rgba(255,255,255," + (0.03 + rand() * 0.05).toFixed(3) + ")" : "rgba(0,0,0," + (0.03 + rand() * 0.06).toFixed(3) + ")"; if (up) c.fillRect(i * 2, 0, 1 + rand() * 0.6, h); else c.fillRect(0, i * 2, w, 1 + rand() * 0.6); }
  for (let i = 0; i < 260; i++) { c.fillStyle = rand() < 0.5 ? "rgba(255,255,255,.09)" : "rgba(20,18,16,.12)"; c.fillRect(rand() * w, rand() * h, 1 + rand() * 9, 1); }
}); t.wrapS = t.wrapT = T.RepeatWrapping; return t; };
// The same kind of material as brick and metal have, so the renderer needs nothing new for it.
const like = (map, rough = 1) => { const m = M.metal.clone(); Object.assign(m, { map, roughness: rough, metalness: 0 }); return m; };
const glow = (stops) => canvas(128, 128, (c, n) => { const g = c.createRadialGradient(n / 2, n / 2, 0, n / 2, n / 2, n / 2); for (const [at, hue] of stops) g.addColorStop(at, hue); c.fillStyle = g; c.fillRect(0, 0, n, n); });

// A cloth of this size, with folds that run out towards its middle, where the work is done, and one corner turned over.
function cloth(w, h, mat, { fold = 58, tint = [1, 1, 1], folds, page = true } = {}) {
  const nx = 46, nz = 26, pos = [], uv = [], col = [], idx = [], at = (i, j) => j * (nx + 1) + i;
  const high = (x, z) => { const edge = max(abs(x) / (w / 2), abs(z) / (h / 2)), out = max(0, (edge - 0.5) / 0.5); let y = 0.9 + 0.5 * sin(x * 0.031 + z * 0.017) * sin(z * 0.043 - x * 0.012); for (const [px, pz, a, wide, tall] of folds) { const d = (x - px) * sin(a) - (z - pz) * cos(a), along = (x - px) * cos(a) + (z - pz) * sin(a); y += tall * exp(-((d / wide) ** 2)) * out * max(0, 1 - abs(along) / 190); } return y * min(1, (1.02 - edge) * 22) * (page && x < -130 && z < -50 ? 0.25 : 1); };
  for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) {
    let x = (i / nx - 0.5) * w, z = (j / nz - 0.5) * h;
    // The border is never straight.
    if (!i || i === nx) x += wob(3) + 2.5 * sin(z * 0.04 + i);
    if (!j || j === nz) z += wob(3) + 2.5 * sin(x * 0.03 + j);
    // What lies beyond the fold comes back over it.
    const over = x / fold + z / fold - (w / 2 + h / 2 - fold) / fold;
    if (over > 0) { const d = (over * fold) / 2; x -= d; z -= d; }
    pos.push(x, max(0.15, high(x, z)), z);
    uv.push(x / 118, z / 118);
    const shade = 1 - 0.1 * max(0, abs(z) / (h / 2) - 0.6) + wob(0.03);
    col.push(tint[0] * shade, tint[1] * shade, tint[2] * shade);
  }
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) idx.push(at(i, j), at(i, j + 1), at(i + 1, j), at(i + 1, j), at(i, j + 1), at(i + 1, j + 1));
  // The corner that is turned over shows its lighter back.
  const x1 = w / 2, z1 = h / 2, first = pos.length / 3, n = 7;
  for (let i = 0; i <= n; i++) for (const s of [0, 1]) { const u = i / n, a = [x1 - fold * (1 - u), z1 - fold * u], tip = [x1 - fold + 5, z1 - fold + 4], k = s * (1 - 0.12 * sin(u * P)); pos.push(a[0] + (tip[0] - a[0]) * k, 2.2 + (s ? 1.4 : 2.8 * sin(u * P)), a[1] + (tip[1] - a[1]) * k); uv.push(a[1] / 118 + s * 0.2, a[0] / 118); const b = s ? 1.2 : 1.05; col.push(tint[0] * b, tint[1] * b, tint[2] * b); }
  for (let i = 0; i < n; i++) { const k = first + i * 2; idx.push(k, k + 2, k + 1, k + 1, k + 2, k + 3); }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  g.setAttribute("color", new T.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  const m = new T.Mesh(g, mat);
  m.receiveShadow = m.castShadow = true;
  // Threads that have come loose at the short sides.
  return m;
}
// One of the things at the edge: drawn like a part of a weapon, lying where it is said.
const lay = (root, draw, x, z, turn = 0, size = 1, y = 0) => {
  const k = new Kit(), g = new T.Group(), all = new T.Group();
  draw(brush(k));
  const m = k.mesh(g), low = new T.Box3();
  m.setRotationFromMatrix(FLAT);
  g.scale.setScalar(HAND * size);
  g.updateMatrixWorld(true);
  g.position.y = y - low.setFromObject(g).min.y;
  all.add(g);
  all.position.set(x, 0, z);
  all.rotation.y = -turn;
  // A hard blow makes it jump, see hop() in tabletop.js.
  all.userData.hops = true;
  root.add(all);
  return all;
};
const TOOLS = {
  // [along, down] as everywhere, the blade looks to the right.
  driver(o) { o.lathe("shiny", 0xb8402c, [[0, -0.12], [0.02, -0.12], [0.025, -0.112], [0.026, -0.05], [0.021, -0.02], [0.024, 0], [0.016, 0.008], [0, 0.008]], 0, { seg: 10 }).rod("shiny", 0xaab5ba, 0.005, 0.135, 0, 0.0065, { seg: 8 }).slab("shiny", 0xaab5ba, [[0.125, -0.0065], [0.15, -0.009], [0.158, -0.0085], [0.158, 0.0085], [0.15, 0.009], [0.125, 0.0065]], 0.006, { bevel: 0.002 }); for (const z of [-0.012, 0.012]) o.line(0x7c2418, [-0.1, z], [-0.045, z], 0.004, 0.049); },
  spanner(o) { o.slab("shiny", 0x8d9aa1, [[0.172, -0.03, 0.005], [0.14, -0.013, 0.006], [0.14, 0.013, 0.006], [0.172, 0.03, 0.005], [0.15, 0.047, 0.02], [0.108, 0.036, 0.02], [0.084, 0.013, 0.02], [-0.084, 0.011, 0.02], [-0.1, 0.031, 0.014], [-0.132, 0.034, 0.016], [-0.158, 0.014, 0.016], [-0.158, -0.014, 0.016], [-0.132, -0.034, 0.016], [-0.1, -0.031, 0.014], [-0.084, -0.011, 0.02], [0.084, -0.013, 0.02], [0.108, -0.036, 0.02], [0.15, -0.047, 0.02]], 0.017, { bevel: 0.004, hole: [Array.from({ length: 12 }, (_, i) => [-0.124 + cos((i / 6) * P) * 0.018, sin((i / 6) * P) * 0.018])] }).line(0x6b777e, [-0.06, 0], [0.066, 0], 0.007, 0.017); },
  // A pencil, cut with a knife.
  pencil(o) { o.lathe("plain", 0xd9a03a, [[0, -0.12], [0.0085, -0.12], [0.0085, 0.09], [0, 0.09]], 0, { seg: 6 }).lathe("plain", 0xe8cfa2, [[0.0085, 0.09], [0.003, 0.114]], 0, { seg: 6 }).lathe("plain", 0x2c2c30, [[0.003, 0.114], [0, 0.123]], 0, { seg: 6 }).lathe("plain", 0xa8442f, [[0.0088, -0.12], [0.0088, -0.104]], 0, { seg: 6 }); },
  // A flat tin with a few screws in it.
  tin(o) {
    const ring = (r) => Array.from({ length: 22 }, (_, i) => [cos((i / 22) * 2 * P) * r, sin((i / 22) * 2 * P) * r]);
    o.slab("shiny", 0x9aa5aa, ring(0.064), 0.026, { hole: [ring(0.057)], bevel: 0.002 }).slab("shiny", 0x59646b, ring(0.06), 0.006, { x: 0.011, bevel: 0.001 });
    for (let i = 0; i < 6; i++) { const a = i * 2.4, r = 0.014 + (i % 3) * 0.013, y = cos(a) * r, z = sin(a) * r, t = i * 1.7; o.line(0xb9a06a, [y - cos(t) * 0.015, z - sin(t) * 0.015], [y + cos(t) * 0.015, z + sin(t) * 0.015], 0.006, 0.004, { x: -0.001 }).pin("shiny", i % 2 ? 0xd2a452 : 0xc3ccd0, y + cos(t) * 0.015, z + sin(t) * 0.015, 0.0075, 0.014, { x: 0.001, seg: 8 }); }
  },
  // A small can with a long nose, for the oil.
  oil(o) { o.lathe("shiny", 0x3f6e63, [[0, -0.06], [0.036, -0.06], [0.04, -0.054], [0.04, 0.0], [0.03, 0.018], [0.012, 0.03], [0.009, 0.034]], 0, { seg: 16 }).rod("shiny", 0xb9a06a, 0.03, 0.12, 0, 0.0065, { r2: 0.003, seg: 8 }).lathe("shiny", 0xe0c070, [[0.0405, -0.044], [0.0412, -0.042], [0.0412, -0.012], [0.0405, -0.01]], 0, { seg: 16 }); },
};
// An enamel mug seen from above, with tea in it.
function mug(x, z) {
  const k = new Kit(), turned = (l, n = 26) => new T.LatheGeometry(l.map((p) => new T.Vector2(...p)), n);
  k.add("shiny", turned([[0.1, 0], [21, 0], [23.5, 2], [24, 36], [25.4, 38], [25.4, 39.4], [24, 39.6], [22.4, 38], [22, 26]]), 0xe9e4d4).add("shiny", turned([[24.1, 34.6], [25.7, 37.4], [25.7, 39.6], [24.4, 40.4], [22.8, 39.4]]), 0x2b5a92).add("shiny", turned([[0.1, 27], [22.4, 27]]), 0x5a2f16).add("shiny", turned([[19.5, 27.15], [22, 27.3]]), 0x8a5426);
  k.add("shiny", new T.TorusGeometry(11, 2.7, 8, 16, P * 1.12), 0xe9e4d4, [21.5, 20, 0], [1, 1.1, 1], [0, 0, -P * 0.56]);
  const g = k.mesh();
  g.position.set(x, 0, z);
  g.rotation.y = -0.65;
  g.userData.hops = true;
  return g;
}
// Where iron is forged there is no cloth: a plate of steel on thick blocks, scratched by thousands of blows, blue and brown where it has been
// hot, and with scale on it. Returns its picture, which repeats nowhere.
const plated = () => canvas(1024, 560, (c, w, h) => {
  c.fillStyle = "#6a7378"; c.fillRect(0, 0, w, h);
  for (const [x, y, r, hue] of [[0.12, 0.3, 0.3, "rgba(120,74,40,.5)"], [0.16, 0.34, 0.2, "rgba(70,66,110,.38)"], [0.7, 0.75, 0.3, "rgba(40,52,62,.5)"], [0.9, 0.2, 0.26, "rgba(118,84,52,.34)"], [0.45, 0.5, 0.36, "rgba(190,204,210,.2)"]]) { const g = c.createRadialGradient(x * w, y * h, 0, x * w, y * h, r * w); g.addColorStop(0, hue); g.addColorStop(1, hue.replace(/[\d.]+\)$/, "0)")); c.fillStyle = g; c.fillRect(0, 0, w, h); }
  // Long scratches of the files, short ones of everything else, the round marks of a hammer.
  for (let i = 0; i < 620; i++) { const x = rand() * w, y = rand() * h, a = (rand() < 0.7 ? 0.12 : 1.3) + wob(0.5), l = 8 + rand() ** 3 * 190; c.strokeStyle = rand() < 0.55 ? "rgba(225,236,240," + (0.05 + rand() * 0.16).toFixed(3) + ")" : "rgba(16,20,24," + (0.08 + rand() * 0.2).toFixed(3) + ")"; c.lineWidth = 0.6 + rand() * 1.2; c.beginPath(); c.moveTo(x, y); c.lineTo(x + cos(a) * l, y + sin(a) * l); c.stroke(); }
  for (let i = 0; i < 70; i++) { const x = (0.2 + rand() * 0.6) * w, y = (0.15 + rand() * 0.7) * h, r = 6 + rand() * 9; c.fillStyle = "rgba(20,26,30,.2)"; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); c.strokeStyle = "rgba(220,232,236,.2)"; c.lineWidth = 1.2; c.beginPath(); c.arc(x, y, r, 0.6, 2.7); c.stroke(); }
});
// The fire beside it: glowing coals behind a low wall of brick, seen from above, with tongs and a hammer at the other side.
function fire(root, L, R, wide, keep) {
  const k = new Kit(), hot = [0xff6a1c, 0xff8a2c, 0xffb650, 0xe0480c, 0xffd890], x0 = L - 6;
  for (let i = 0; i < 9; i++) k.add("plain", box, [0x8a4a38, 0x9a5844, 0x7c4232][i % 3], [x0 + 58 + wob(1.5), 5, -168 + i * 33], [18, 20, 31], [0, wob(0.03), 0]);
  k.add("plain", box, 0x140a07, [x0 - 8, -4, -30], [124, 6, 330]);
  root.add(k.mesh());
  // The bed glows by itself, brightest in the middle, and black coals lie on it: what one sees is the fire in the gaps between them.
  const bed = new T.Mesh(new T.PlaneGeometry(118, 320).rotateX(-P / 2), keep(new T.MeshBasicMaterial({ map: keep(canvas(128, 320, (c, w, h) => { c.fillStyle = "#3a0d04"; c.fillRect(0, 0, w, h); for (const [x, y, r, hue] of [[0.5, 0.42, 0.95, "#ff5a12"], [0.5, 0.45, 0.6, "#ff8a24"], [0.42, 0.42, 0.34, "#ffd070"], [0.6, 0.66, 0.26, "#ffb347"]]) { const g = c.createRadialGradient(x * w, y * h, 0, x * w, y * h, r * w); g.addColorStop(0, hue); g.addColorStop(1, hue + "00"); c.fillStyle = g; c.fillRect(0, 0, w, h); } })), fog: false })));
  bed.position.set(x0 - 8, 1, -30);
  root.add(bed);
  const coal = new Kit();
  for (let i = 0; i < 92; i++) { const x = x0 - 46 + rand() * 92, z = -176 + rand() * 300, r = 7 + rand() * 8, near = 1 - min(1, hypot((x - x0) / 60, (z + 40) / 150)); coal.add("plain", stones[i % 4], rand() < 0.3 + near * 0.25 ? 0x7a2a12 : rand() < 0.5 ? 0x241c1a : 0x332624, [x, 4 + rand() * 5, z], [r * 1.5, r, r * 1.3], [rand() * 3, rand() * 6, rand() * 3]); }
  for (let i = 0; i < 16; i++) coal.add("glow", stones[i % 4], hot[i % 3], [x0 - 34 + rand() * 66, 8 + rand() * 4, -120 + rand() * 190], [6 + rand() * 5, 5, 6 + rand() * 4], [rand() * 3, rand() * 6, 0]);
  root.add(coal.mesh());
  // Tongs and the hammer wait within his reach.
  const iron = 0x59646b;
  if (wide > 690) {
    lay(root, (o) => { for (const s of [-1, 1]) o.slab("shiny", iron, [[-0.2, s * 0.03, 0.01], [0.02, s * 0.006, 0.02], [0.08, s * 0.03, 0.02], [0.14, s * 0.012, 0.01], [0.135, s * 0.001], [0.075, s * 0.016, 0.02], [0.02, s * -0.008, 0.02], [-0.2, s * 0.018, 0.01]], 0.012, { x: s * 0.005, bevel: 0.003 }); o.pin("shiny", 0x9aa5aa, 0.02, 0, 0.012, 0.03); }, R - 24, 118, 1.35, 1);
    lay(root, (o) => { o.rod("wood", 0xb98348, -0.16, 0.09, 0, 0.011, { r2: 0.013, seg: 9 }).slab("shiny", iron, [[0.07, -0.052, 0.008], [0.118, -0.052, 0.008], [0.122, 0.03, 0.008], [0.112, 0.058, 0.01], [0.078, 0.058, 0.01], [0.066, 0.03, 0.008]], 0.042, { bevel: 0.006 }); }, R - 26, -52, 1.72, 1.05);
  }
}
// The lamp looks in from the left: its shade, seen from above, and a piece of its arm.
function lamp(x, z) {
  const k = new Kit(), turned = (l) => new T.LatheGeometry(l.map((p) => new T.Vector2(...p)), 30);
  k.add("shiny", turned([[7, 62], [11, 61], [15, 56], [18, 46], [50, 6], [53, 2], [53, 0], [51, 0], [16, 44], [0.1, 47]]), 0x2f5a4a).add("shiny", turned([[53.4, 2.6], [54.6, 1.2], [54, -0.6], [52, -0.6]]), 0xd8c79a).add("shiny", turned([[0.1, 65], [6.4, 65], [7.6, 63.6], [7.6, 61]]), 0xb9a06a);
  k.add("shiny", cyl, 0x8d9aa1, [-46, 70, -8], [6, 92, 6], [0, 0.18, P / 2 - 0.12]).add("shiny", ball, 0xb9a06a, [-3, 66, 0], [15, 15, 15]);
  const g = k.mesh();
  g.position.set(x, 62, z);
  g.rotation.set(0.1, 0, -0.26);
  // Its own light comes from below: it must not throw its shadow over the whole table.
  g.traverse((m) => { m.castShadow = false; });
  return g;
}

// Light and steam that are only drawn.
export const glows = () => ({
  glow: glow([[0, "rgba(255,226,170,1)"], [0.3, "rgba(255,190,110,.46)"], [0.65, "rgba(255,150,70,.12)"], [1, "rgba(255,140,60,0)"]]),
  spark: glow([[0, "rgba(255,255,255,1)"], [0.16, "rgba(255,240,200,.9)"], [0.4, "rgba(255,200,110,.28)"], [1, "rgba(255,180,80,0)"]]),
  steam: glow([[0, "rgba(255,255,255,.55)"], [0.5, "rgba(255,255,255,.2)"], [1, "rgba(255,255,255,0)"]]),
});

// ---------- the whole of it ----------
// The chopping board: how wide, how high, how far down its middle lies, in points.
export const BOARD = [436, 236, -14];
// Beside the needlework: a reel of thread, seen from above, and scissors.
const reel = (hex) => (o) => { o.dish("wood", 0xb98348, [[0, 0.05], [0.03, 0.05], [0.032, 0.044], [0.03, 0.04]], 0, 0).dish("canvas", hex, [[0.024, 0.04], [0.027, 0.036], [0.026, 0.012], [0.024, 0.008]], 0, 0).dish("wood", 0xb98348, [[0.03, 0.01], [0.032, 0.006], [0.03, 0.0]], 0, 0).dish("plain", 0x2a1d14, [[0, 0.0506], [0.007, 0.0506]], 0, 0); };
const shears = (o) => { const ring = (a, b, r) => Array.from({ length: 16 }, (_, i) => [a + cos((i / 8) * P) * r, b + sin((i / 8) * P) * r]); for (const s of [-1, 1]) o.slab("shiny", 0xb4bfc4, [[-0.12, s * 0.004], [0.0, s * 0.016, 0.01], [0.04, s * 0.01], [0.04, s * -0.006], [-0.1, s * -0.002]], 0.006, { x: s * 0.004 }).slab("shiny", 0x2f6f63, ring(0.1, s * 0.034, 0.033), 0.016, { hole: [ring(0.1, s * 0.034, 0.02)], bevel: 0.005 }).slab("shiny", 0x2f6f63, [[0.03, s * 0.012], [0.075, s * 0.03], [0.075, s * 0.012], [0.03, s * -0.002]], 0.014, { bevel: 0.004 }); o.pin("shiny", 0xd0a040, 0.012, 0, 0.007, 0.018); };
// A checked kitchen cloth, a jar of salt, an onion, some green.
const checks = () => { const t = canvas(256, 256, (c, w, h) => { c.fillStyle = "#e9e2cf"; c.fillRect(0, 0, w, h); for (let i = 0; i < 4; i++) for (const up of [0, 1]) { c.fillStyle = "rgba(176,52,40,.42)"; if (up) c.fillRect(i * 64 + 8, 0, 30, h); else c.fillRect(0, i * 64 + 8, w, 30); } for (let i = 0; i < 128; i++) { c.fillStyle = i % 2 ? "rgba(255,255,255,.06)" : "rgba(40,20,10,.05)"; c.fillRect(i * 2, 0, 1, h); c.fillRect(0, i * 2, w, 1); } }); t.wrapS = t.wrapT = T.RepeatWrapping; return t; };
const salt = (o) => { o.dish("shiny", 0xdfe6e8, [[0, 0.0], [0.05, 0.0], [0.054, 0.02], [0.054, 0.07], [0.046, 0.082], [0.04, 0.08], [0.04, 0.06], [0, 0.058]], 0, 0).dish("plain", 0xfbfaf4, [[0, 0.064], [0.03, 0.062], [0.04, 0.056]], 0, 0); o.rod("wood", 0xb98348, -0.01, 0.12, 0.012, 0.007, { x: -0.085 }); };
const onion = (o) => { o.egg("plain", 0xc9803a, 0, 0, [0.1, 0.1, 0.085]).egg("plain", 0xe0a45c, -0.012, -0.012, [0.05, 0.05, 0.05], { x: -0.022 }); o.tuft("plain", 0, 0, 0, 0.01); };

// k: what he makes, wide: how wide the picture is, in points, where: "bench", "home", "kitchen" or "ground". Returns the group,
// everything that has to be thrown away with it, and the page with the drawing.
export function desk(k, wide, where = k === "zipgun" ? "ground" : "bench") {
  const wood = where !== "ground", home = where === "home", kitchen = where === "kitchen", forge = where === "forge", root = new T.Group(), junk = [], keep = (v) => (junk.push(v), v), L = -wide / 2, R = wide / 2;
  apart(4711 + k.length, () => {
    const kit = new Kit(), hue = new T.Color();
    if (wood) {
      // Boards from the left to the right, every one with its own joint and its own tone, a dark gap between them. Only their upper
      // sides: seen from straight above, their ends would show through the cloth as thin dark lines.
      const flat = new T.PlaneGeometry(1, 1).rotateX(-P / 2);
      kit.add("plain", box, 0x120c08, [0, -9, 0], [1500, 6, 900]);
      // By the fire it is a floor of stone.
      if (forge) for (let j = -3; j < 4; j++) for (let i = -5; i < 6; i++) { const d = 104, x = i * d + (j & 1 ? 52 : 0); kit.add("rock", flat, hue.setHex(0x8a8078).multiplyScalar(0.5 + rand() * 0.24).getHex(), [x, -1.2, j * 82 + 8], [d - 3.5, 1, 78.5], [0, wob(0.008), 0]); }
      else for (let j = -4; j < 5; j++) for (let i = -2; i < 3; i++) { const h = 86, l = 420, x = i * l + (j & 1 ? 190 : 0) + wob(30); kit.add("wood", flat, hue.setHex(kitchen ? 0xd8b98a : home ? 0xa88a64 : 0x9b8367).multiplyScalar(0.62 + rand() * 0.3).getHex(), [x, -1 + wob(0.7), j * h + 14], [h - 2.2, 1, l - 2], [0, P / 2, wob(0.004)]); for (const s of [-1, 1]) for (const v of [-24, 24]) kit.add("shiny", cyl, 0x2a2420, [x + s * (l / 2 - 13), -1.1, j * h + 14 + v], [5, 0.7, 5]); }
      root.add(kit.mesh());
      flat.dispose();
      if (forge) {
        // One thick plate, its edge broken a little, and the shadow under it.
        const s = new T.Shape(), a = 297, b = 160, r = 9; s.moveTo(-a + r, -b).lineTo(a - r, -b).lineTo(a, -b + r).lineTo(a, b - r).lineTo(a - r, b).lineTo(-a + r, b).lineTo(-a, b - r).lineTo(-a, -b + r);
        const slab = new T.ExtrudeGeometry(s, { depth: 7, bevelEnabled: true, bevelSize: 2.5, bevelThickness: 2, bevelSegments: 1 }).rotateX(-P / 2), uv = slab.attributes.uv, q = slab.attributes.position;
        for (let i = 0; i < uv.count; i++) uv.setXY(i, q.getX(i) / (a * 2) + 0.5, 0.5 - q.getZ(i) / (b * 2));
        slab.setAttribute("color", new T.Float32BufferAttribute(new Float32Array(q.count * 3).fill(1), 3));
        const m = new T.Mesh(slab, keep(Object.assign(M.metal.clone(), { map: keep(plated()), roughness: 0.62, metalness: 0.25 })));
        m.position.y = -8.6; m.receiveShadow = true; root.add(m);
        fire(root, L, R, wide, keep);
      } else root.add(cloth(588, 316, keep(like(keep(kitchen ? checks() : weave(home ? "#a89f86" : "#8b8d8c")))), { folds: [[-60, -150, 1.7, 9, 5], [-120, 170, 1.9, 8, 5], [262, -120, 2.5, 10, 7], [150, 176, 1.1, 7, 4], [-290, 60, 0.15, 9, 5], [20, -168, 1.5, 8, 4]] }));
      if (!kitchen && !forge) root.add(lamp(L + 2, 22));
      // The chopping board on which a dish comes together: five planks of maple, dark at the edges, with a hole to hang it up.
      if (kitchen) {
        const [bw, bh, by] = BOARD, plank = new Kit(), n = 5, rim = (r, out) => { const s = new T.Shape(), a = bw / 2 + out, c = bh / 2 + out; s.moveTo(-a + r, -c).lineTo(a - r, -c).quadraticCurveTo(a, -c, a, -c + r).lineTo(a, c - r).quadraticCurveTo(a, c, a - r, c).lineTo(-a + r, c).quadraticCurveTo(-a, c, -a, c - r).lineTo(-a, -c + r).quadraticCurveTo(-a, -c, -a + r, -c); return new T.ShapeGeometry(s, 6).rotateX(-P / 2); };
        const shade = (geo, hex, opacity, y, x = 0, z = 0) => { const m = new T.Mesh(geo, keep(new T.MeshBasicMaterial({ color: hex, transparent: true, opacity, depthWrite: false, fog: false }))); m.position.set(x, y, z + by); m.renderOrder = -1; root.add(m); };
        for (const [o, a] of [[9, 0.1], [5, 0.16], [1, 0.26]]) shade(rim(20, o), 0x1a0d06, a, 2, 5, 7);
        plank.add("plain", rim(18, 0), 0x7a4a26, [0, 2.1, by]);
        root.add(plank.mesh());
        const top = new Kit(), face = new T.PlaneGeometry(1, 1).rotateX(-P / 2);
        for (let i = 0; i < n; i++) { const h = bh / n, z = -bh / 2 + (i + 0.5) * h, end = i === 0 || i === n - 1 ? 12 : 3.5; top.add("wood", face, hue.setHex(0xe9b878).multiplyScalar(0.8 + ((i * 7) % 5) * 0.055).getHex(), [wob(2), 2.4, z + by], [h - 0.8, 1, bw - end * 2], [0, P / 2, 0]); }
        root.add(top.mesh());
        face.dispose();
      }
      // On the narrowest picture there is only room for the parts.
      if (!forge) root.add(mug(R - (wide > 700 ? 27 : 2), 44));
      if (forge) { /* The fire, tongs and a hammer lie there already. */ }
      else if (kitchen) { if (wide > 690) { lay(root, salt, L + 20, 60, 0.4, 0.8); lay(root, onion, L + 24, 150, 0.3, 0.8); lay(root, onion, R - 22, 160, 1.4, 0.7); } }
      else if (home) { if (wide > 690) { lay(root, reel(0xb8342a), R - 20, -58, 0.2, 0.9); lay(root, reel(0x2f5a8a), R - 24, 150, 0.2, 0.9); lay(root, shears, L + 34, 158, -0.5, 0.8); } }
      else if (wide > 700) { lay(root, TOOLS.driver, R - 25, -60, 1.72); lay(root, TOOLS.tin, L + 22, 162, 0.4); lay(root, TOOLS.spanner, R - 34, 165, -0.25, 0.9); }
      if (k === "pistol") lay(root, TOOLS.pencil, L + 26, -60, 0.12);
      else if (wide > 760 && !kitchen && !home && !forge) lay(root, TOOLS.oil, L + 34, 78, -1.2);
    } else {
      // The ground of the wood in autumn, with what has fallen on it.
      const earth = new T.PlaneGeometry(1500, 900, 1, 1).rotateX(-P / 2), uv = earth.attributes.uv;
      for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 3.4, uv.getY(i) * 2);
      earth.setAttribute("color", new T.Float32BufferAttribute(new Float32Array(12).fill(0.82), 3));
      const m = new T.Mesh(earth, keep(like(soil)));
      m.position.y = -3;
      m.receiveShadow = true;
      root.add(m);
      const leaf = new T.Shape();
      [[0, -9], [2, -5], [8, -5.500], [6, -1.500], [10, 1.500], [5.500, 2.500], [4.500, 6.500], [1.800, 5], [0, 10], [-1.800, 5], [-4.500, 6.500], [-5.500, 2.500], [-10, 1.500], [-6, -1.500], [-8, -5.500], [-2, -5]].forEach(([a, b], i) => leaf[i ? "lineTo" : "moveTo"](a, b));
      const flat = new T.ShapeGeometry(leaf).rotateX(-P / 2);
      for (let i = 0; i < 46; i++) { const x = wob(wide + 120), z = wob(460); if (abs(x) < 262 && abs(z) < 138) continue; kit.add("plain", flat, [0xb8752a, 0x9a5a22, 0xc79a34, 0x8a3f1e, 0x7a6a2c][i % 5], [x, -1.6 + rand() * 1.6, z], [1, 1, 1], [wob(0.3), rand() * 6, wob(0.3)]); }
      for (const [x, z, r] of [[L + 26, 60, 26], [R - 18, -40, 30], [R - 60, 172, 20], [L + 80, 178, 18], [40, -182, 17]]) kit.add("rock", stones[(r * 7) % 4], 0x8d8a86, [x, -1, z], [r * 1.7, r * 0.9, r * 1.4], [0, r, 0]);
      for (const [x, z, l, a] of [[L + 20, -20, 120, 0.5], [R - 40, 70, 110, 2.1], [-120, 180, 90, 0.15]]) kit.add("bark", cyl, 0xb09a80, [x, 1.5, z], [6, l, 6], [P / 2, a, 0]).add("bark", cyl, 0xb09a80, [x + sin(a) * l * 0.2 + 7, 2, z + cos(a) * l * 0.2], [3.4, l * 0.3, 3.4], [P / 2, a + 0.7, 0]);
      root.add(kit.mesh());
      flat.dispose();
      root.add(cloth(560, 296, keep(like(keep(weave("#7d7f63")))), { fold: 74, folds: [[-240, -130, 0.8, 11, 8], [-100, 150, 1.8, 9, 7], [240, -110, 2.4, 12, 9], [180, 150, 1.2, 9, 6], [-270, 40, 0.2, 11, 7], [30, -150, 1.4, 9, 6], [90, 140, 1.9, 7, 5]] }));
    }
  });
  // The page: it bends a little, and two pins hold it.
  const map = keep(new T.CanvasTexture(sheet(k, 2.5))), w = 152, h = 104.5, page = new T.PlaneGeometry(w, h, 12, 6).rotateX(-P / 2), q = page.attributes.position;
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 8;
  const curl = (x, z) => 0.9 + max(0, (x / w + z / h - 0.42) * 2) ** 2 * 20 + max(0, -x / w + z / h - 0.6) * 14;
  for (let i = 0; i < q.count; i++) q.setY(i, curl(q.getX(i), q.getZ(i)));
  page.setAttribute("color", new T.Float32BufferAttribute(new Float32Array(q.count * 3).fill(1), 3));
  page.computeVertexNormals();
  const g = new T.Group(), paper = new T.Mesh(page, keep(like(map, 0.92))), pins = new Kit();
  paper.castShadow = paper.receiveShadow = true;
  g.add(paper);
  for (const s of [-1, 1]) pins.add("shiny", ball, 0xd8a03a, [s * (w / 2 - 7), 1.6, -h / 2 + 7], [7.4, 5, 7.4]);
  g.add(pins.mesh());
  g.position.set(L + (where === "forge" ? 136 : 86), 2.6, -124);
  g.rotation.y = 0.055;
  root.add(g);
  return { root, junk, page: g, pins: g.children[1], size: [w, h], mug: wood && !forge ? [R - (wide > 700 ? 27 : 2), 44] : null, lamp: wood && !kitchen && !forge ? [L + 2, 22] : null, fire: forge ? [L + 14, -34] : null };
}
