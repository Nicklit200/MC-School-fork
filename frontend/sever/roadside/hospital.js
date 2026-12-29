// The road from home to the old hospital: worn asphalt that nobody has mended since the quarantine began.
import { hospital as place } from "../hospital.js";
import { rand } from "../models.js";
import { car } from "../outdoor.js";
import { P, pick, wob } from "./kit.js";

// ---------- the hospital, for everybody who comes out of the fog there. See ends.js ----------
// Ten windows in each of three storeys. LIT: storey and window of those where a light still burns. They are holes in the
// painted shape, so they shine from far away.
const WIDE = 30, TOP = 9.1, DOOR = -3, LIT = [[1, 1], [1, 2], [1, 7], [2, 3], [2, 6], [2, 7]], at = (i) => 3 * i - 13.5, sill = (f) => 0.88 + f * 2.75;
const box = (x, y, w, h) => [[x - w / 2, y], [x - w / 2, y + h], [x + w / 2, y + h], [x + w / 2, y]];
function hospitalFront(b) {
  b.box("plaster", 0xa8b2ae, 0, 0, -6.05, WIDE, TOP - 0.1, 12).box("concrete", 0xf0f4f0, 0, TOP - 0.75, 0.02, WIDE + 0.24, 0.7, 0.3).box("*metal", 0xb0bab8, 0, TOP - 0.05, 0.02, WIDE + 0.36, 0.08, 0.42);
  b.box("tile", 0x7ab0ac, 0, 0, 0.03, WIDE + 0.1, 0.8, 0.12);
  for (let f = 0; f < 3; f++) for (let i = 0; i < 10; i++) {
    const x = at(i), y = sill(f), lit = LIT.some(([g, j]) => g === f && j === i), u = rand() * 3.6, v = rand() * 3.6;
    if (!f && (i === 3 || i === 4)) continue;
    // Every slab shows another part of the plaster.
    b.frame(x - u, f * 2.75 - v, 0, 0, 0, 0, () => b.face("plaster", pick([0xf0f4f0, 0xe6ece8, 0xf4f4ec]), [[u - 1.47, v + 0.03, 0.02], [u + 1.47, v + 0.03, 0.02], [u + 1.47, v + 2.72, 0.02], [u - 1.47, v + 2.72, 0.02]]));
    b.box("plain", 0xf0f2ec, x, y, 0.03, 1.8, 1.5, 0.08).box(lit ? "!plain" : "*plain", lit ? 0xe8842a : pick([0x5c7078, 0x64787e, 0x566a74]), x, y + 0.08, 0.04, 1.64, 1.34, 0.08);
    if (!lit && rand() < 0.4) b.box("drape", pick([0xd8c49a, 0xb8c8c0, 0xd8d0c0]), x + pick([-0.42, 0.42]), y + 0.08, 0.05, 0.78, 1.34, 0.08);
    b.box("plain", 0xf0f2ec, x + 0.14, y + 0.05, 0.06, 0.08, 1.4, 0.08).box("plain", 0xf0f2ec, x - 0.34, y + 1.02, 0.06, 0.9, 0.06, 0.08).box("*metal", 0xb8c0be, x, y - 0.06, 0.12, 1.94, 0.05, 0.22);
  }
  for (const s of [-1, 1]) b.rod("*metal", 0xa8b4b4, s * 14.75, 0, 0.12, s * 14.75, TOP, 0.12, 0.07, 6);
  // Fire has looked out of one window, ivy climbs up at both corners.
  b.smear("soot", 0xffffff, at(8), sill(2) + 0.7, 0.1, 2.6, 2.1, 0, 0.8);
  for (const [x, w, h, f] of [[-13, 3.6, 4.6], [12.9, 4.2, 6.4, true], [10.2, 3.2, 3, true]]) b.card("ivy", 0xffffff, x, 0, 0.2, w, h, 0, { flip: f, sway: 0.1 });
  // The way in, under a roof on two columns.
  b.box("!plain", 0xd8812e, DOOR, 0.2, 0.05, 5.4, 2.3, 0.06).box("plaster", 0xf0f4f0, DOOR, 2.5, 0.05, 6, 0.6, 0.1);
  for (let i = 0; i < 6; i++) b.box("plain", 0xe8ecea, DOOR - 2.7 + i * 1.08, 0.2, 0.1, i === 2 || i === 3 ? 0.12 : 0.07, 2.3, 0.08);
  b.box("plain", 0xe8ecea, DOOR, 0.2, 0.1, 5.4, 0.3, 0.07).box("plain", 0xe8ecea, DOOR, 1.9, 0.1, 5.4, 0.08, 0.07).box("concrete", 0xe8ece8, DOOR, 0, 1.7, 7, 0.2, 3.4).box("concrete", 0xdce0dc, DOOR, 0, 3.5, 6, 0.1, 0.8);
  b.box("concrete", 0xf0f4f2, DOOR, 3, 1.8, 8.4, 0.3, 3.6).box("*plain", 0x4a9a94, DOOR, 3.02, 3.62, 8.44, 0.26, 0.05);
  for (const s of [-1, 1]) b.box("*plain", 0x4a9a94, DOOR + s * 4.22, 3.02, 1.8, 0.05, 0.26, 3.6).box("concrete", 0xe8ecea, DOOR + s * 3.6, 0.1, 3.2, 0.4, 2.9, 0.4).box("tile", 0x7ab0ac, DOOR + s * 3.6, 0.1, 3.2, 0.44, 0.9, 0.44).box("!plain", 0xfff0d8, DOOR + s * 1.7, 2.96, 1.8, 1.4, 0.05, 0.3);
  b.box("*metal", 0xa8b0b0, DOOR, 3.3, 3.4, 5.1, 1.04, 0.08).sign("emergency", DOOR, 3.35, 3.46, 4.9, 0.947, 0, { glow: 0.35 });
}
// On its roof: the cross on its frame, the shaft of the lift, what brings the air.
function hospitalRoof(b) {
  for (const s of [-1, 1]) b.rod("*metal", 0x9aa6a6, DOOR + s * 0.3, TOP, -0.4, DOOR + s * 0.3, TOP + 2.2, -0.4, 0.05, 5).rod("*metal", 0x9aa6a6, DOOR + s * 0.3, TOP + 1.8, -0.4, DOOR + s * 0.5, TOP, -2, 0.04, 5);
  b.box("plain", 0xf8f8f2, DOOR, TOP + 0.55, -0.3, 1.02, 2.7, 0.1).box("plain", 0xf8f8f2, DOOR, TOP + 1.39, -0.3, 2.7, 1.02, 0.1).box("!plain", 0xd02a1e, DOOR, TOP + 0.7, -0.24, 0.72, 2.4, 0.12).box("!plain", 0xd02a1e, DOOR, TOP + 1.54, -0.24, 2.4, 0.72, 0.12);
  b.box("plaster", 0xe4eae6, 6, TOP, -3.4, 4.4, 1.9, 3).box("*metal", 0xa0acac, 6, TOP + 1.9, -3.4, 4.7, 0.12, 3.3).rod("*metal", 0x98a4a4, 7.4, TOP + 2, -3, 7.4, TOP + 5, -3, 0.04, 5);
  for (let i = 0; i < 3; i++) b.rod("*metal", 0x98a4a4, 6.8 + i * 0.1, TOP + 3.6 + i * 0.5, -3, 8 - i * 0.1, TOP + 3.6 + i * 0.5, -3, 0.025, 4);
  for (const x of [-12.6, 11.2]) b.soft("*metal", 0xd0d8d6, x, TOP, -1.6, 1.4, 1, 1, 0.05);
}
// The low brick house with the boilers. The chimney beside it is the one from the yard of the real place.
function boilers(b) {
  b.box("brick", 0xf4dcd0, 0, 0, -3, 7, 3.4, 6).face("brick", 0xf4dcd0, [[-3.5, 3.4, 0], [3.5, 3.4, 0], [0, 5, 0]]).box("metal", 0xa8bcb8, 0, 0, 0.03, 1.2, 2.2, 0.08).cyl("*metal", 0xb8c2c2, 2, 4.4, -2, 0.16, 1.7, 7);
  for (const s of [-1, 1]) b.box("sheet", 0xd0d4d4, s * 1.85, 4.1, -3, 4.1, 0.12, 6.6, 0, 0, -s * 0.43).box("plain", 0xe8ece8, s * 1.9, 1.3, 0.02, 1.5, 1.2, 0.08).box("*plain", 0x6a7c80, s * 1.9, 1.38, 0.05, 1.34, 1.04, 0.06);
}
// The outline runs from its first corner to every bright window, around it and back.
const front = (() => { const [a, ...r] = box(0, 0, WIDE, TOP); return [a, ...LIT.flatMap(([f, i]) => { const w = box(at(i), sill(f) + 0.08, 1.7, 1.36).reverse(); return [...w, w[0], a]; }), ...r]; })();
// The painted shape grows as if everything stood 6 m behind the end of the road. What stands deeper is painted a little
// smaller, so that both are the same `rest` metres before the end: 17 is late enough for the shape of a wide thing to stay
// hidden behind it while it fades. Narrow things would stick out: they are painted for the middle of that time.
const own = (x, z, outline, draw, rest = 17) => { const s = ((40 + z) * (rest + 6)) / (rest + z) / 46; return { t: "own", x, z, draw, outline: outline.map((l) => l.map(([u, y]) => [(x + u) * s - x, (y - 1.65) * s + 1.65])) }; };
// A pine with a shape of its own: the one in ends.js would show a second edge so deep in the yard.
const pine = (x, z, k) => {
  const H = 5.6 * k, arms = [0, 1, 2, 3, 4].map((i) => { const y = H * (0.2 + i * 0.155), r = (1.5 - i * 0.27) * k; return [[-r, y], [0, y + H * 0.24], [r, y], [0, y + H * 0.05]]; });
  return own(x, z, [box(0, 0, 0.3 * k, H), ...arms], (b, tools) => tools.pine(b.X, -b.Z, k));
};
export const end = {
  wide: 56, at: 0,
  list: [
    own(3, 11.5, [front], hospitalFront),
    own(3, 11.5, [box(DOOR, TOP + 0.75, 0.86, 2.3), box(DOOR, TOP + 1.47, 2.3, 0.86), box(DOOR - 0.3, TOP - 0.6, 0.1, 1.4), box(DOOR + 0.3, TOP - 0.6, 0.1, 1.4), box(6, TOP - 0.6, 4.2, 2.5), box(7.4, TOP, 0.1, 4.9)], hospitalRoof, 24),
    // Both stand right at the corner of the hospital. From far away the real ones are smaller than their shape and hide
    // behind it. A chimney that stands alone would be seen twice.
    own(-16, 10, [[[-3.5, 0], [-3.9, 3.3], [0, 5.1], [3.9, 3.3], [3.5, 0]]], boilers),
    own(-10.8, 7, [[[-0.95, 0], [-0.9, 4], [-0.74, 11.2], [0.74, 11.2], [0.9, 4], [0.95, 0]]], place.things.chimney[3]),
    pine(-25, 19, 1.7), pine(23, 10, 1.65),
  ],
};

// ---------- the gate and what stands beside it ----------
// Plastered pillars, a beam with the name on it, both wings pushed open.
function gate(b, m) {
  b.at(0, -m);
  for (const s of [-1, 1]) {
    b.box("plaster", 0xf4f6f0, s * 4.85, 0, 0, 0.7, 3.7, 0.7).box("tile", 0x7ab0ac, s * 4.85, 0, 0, 0.76, 0.9, 0.76).box("concrete", 0xe8ece6, s * 4.85, 3.7, 0, 0.92, 0.14, 0.92).ball("*plain", 0xeef0e8, s * 4.85, 4.08, 0, 0.24, 0.24, 0.24, 10, 6);
    b.frame(s * 4.4, 0, -0.35, 0, s > 0 ? 1.72 : 1.42, 0, () => {
      for (const y of [0.15, 1.3, 2.3]) b.box("*metal", 0x8ea4a2, 1.95, y, 0, 3.9, 0.07, 0.06);
      for (let i = 0; i < 12; i++) b.box("*metal", 0x8ea4a2, 0.04 + i * 0.35, 0.05, 0, i % 11 ? 0.035 : 0.09, i % 11 ? 2.5 : 2.6, 0.035);
      b.bar("*metal", 0x8ea4a2, 0.1, 0.2, 0, 3.8, 1.3, 0, 0.05);
    });
  }
  for (const y of [3.3, 3.62]) b.box("*metal", 0x9ab0ae, 0, y, 0, 9.1, 0.07, 0.12);
  for (let i = 0; i < 14; i++) b.bar("*metal", 0x9ab0ae, -4.55 + i * 0.65, i % 2 ? 3.35 : 3.64, 0, -3.9 + i * 0.65, i % 2 ? 3.64 : 3.35, 0, 0.04);
  b.box("*metal", 0xb0bcba, 0.5, 3.72, 0, 4.66, 0.96, 0.08).box("*metal", 0xb0bcba, -2.46, 3.72, 0, 1, 0.96, 0.08);
  for (const [z, t] of [[0.05, 0], [-0.05, P]]) b.sign("hospital", 0.5, 3.76, z, 4.5, 0.88, t, { glow: 0.12 }).sign("redcross", -2.46, 3.76, z, 0.88, 0.88, t, { glow: 0.12 });
}
// The fence of every barracks and every hospital: concrete slabs with rows of pyramids.
function slabs(b, x0, m, n, side) {
  for (let i = 0; i < n; i++) {
    b.at(x0 + side * (i + 0.5) * 2.6, -m + wob(0.08), wob(0.03));
    b.box("concrete", 0xf0f4ee, 0, 0, 0, 2.5, 2.15, 0.12, wob(0.03)).box("concrete", 0xe4e8e2, side * 1.3, 0, 0, 0.16, 2.3, 0.2);
    if (i < 7) for (let u = 0; u < 5; u++) for (let v = 0; v < 4; v++) b.lathe("concrete", 0xfcfff8, [[0.31, 0], [0, 0.1]], -0.98 + u * 0.49, 0.36 + v * 0.49, 0.06, 4, P / 2, 0, 0);
  }
  // Farther out nobody sees pyramids or gaps, but everybody would see where the fence ends.
  b.at(x0 + side * n * 2.6, -m).box("concrete", 0xf0f4ee, side * 12, 0, 0, 24, 2.15, 0.12);
  for (let i = 1; i < 9; i++) b.box("concrete", 0xe4e8e2, side * (i * 2.6 - 1.3), 0, 0, 0.16, 2.3, 0.2);
  b.box("concrete", 0xe4e8e2, side * 24, 0, 0, 0.6, 2.8, 0.6);
}

// ---------- along the road ----------
// A light that hangs in the wet air: a disc that looks along the road, full in the middle and gone at its edge. Its normals
// point away from the eyes: so the sun behind the fog shines through it, and it is brighter than the air around it.
function glow(b, hex, x, y, z, r, much = 0.6) {
  const q = b.buffer("glass"), c = b.paint(hex), n = 20;
  for (const [size, a] of [[r, much * 0.45], [r * 0.45, much]]) {
    const mid = q.v;
    q.need(n + 2, n * 3);
    b.vert(q, x, y, z, 0, 0, -1, 0, 0, c, a * 255);
    for (let i = 0; i <= n; i++) b.vert(q, x + Math.cos((i / n) * 6.2832) * size, y + Math.sin((i / n) * 6.2832) * size, z, 0, 0, -1, 0, 0, c, 0);
    b.fan(q, mid, n + 2);
  }
}
// A crash barrier along its points: [x, m, height, lean]. Without a height it stands on posts.
function rail(b, pts) {
  b.at(0, 0);
  b.loft("*metal", 0xd4dcda, pts.map(([x, m, y = 0.46, a = 0]) => [[0, 0], [0.07, 0.05], [0.02, 0.13], [0.02, 0.19], [0.07, 0.27], [0, 0.32], [-0.05, 0.27], [-0.05, 0.05]].map(([u, v]) => [x - u * Math.sign(pts[0][0]) + v * a, y + v, -m])), { crease: 0.2 });
  for (let i = 1; i < pts.length; i++) { const [x, m] = pts[i - 1], [u, n] = pts[i], q = Math.max(1, Math.round((n - m) / 2.4)); if (!pts[i][2]) for (let j = 0; j <= q; j++) b.box("*metal", 0xb4bebc, x + ((u - x) * j) / q + Math.sign(x) * 0.09, 0, -(m + ((n - m) * j) / q), 0.09, 0.74, 0.12); }
}
// White posts that show the edge of the road at night, with a reflector on both sides.
function marker(b, x, m, lean = 0) {
  b.at(x, -m, wob(0.2));
  b.frame(0, 0, 0, lean, 0, wob(0.08), () => { b.box("plain", 0xf4f6f0, 0, 0, 0, 0.12, 0.9, 0.08).box("plain", 0x5a6064, 0, 0.6, 0, 0.124, 0.17, 0.084); for (const s of [-1, 1]) b.box("!plain", x > 0 ? 0xe04a22 : 0xe8d8b0, 0, 0.64, s * 0.042, 0.05, 0.09, 0.006); });
}
// A concrete mast with a lamp over the road.
function mast(b, x, m, lean, on) {
  const s = -Math.sign(x);
  b.at(x, -m);
  b.shade(0.5, 0.5, 0.5);
  b.frame(0, 0, 0, 0, 0, lean, () => {
    b.lathe("plain", 0xc4ccc6, [[0.17, 0], [0.1, 6.4], [0, 6.4]], 0, 0, 0, 7).rod("*metal", 0xa8b4b4, 0, 6.2, 0, s * 0.5, 6.7, 0, 0.035, 5).rod("*metal", 0xa8b4b4, s * 0.5, 6.7, 0, s * 1.3, 6.85, 0, 0.035, 5);
    b.soft("*metal", 0xb8c4c4, s * 1.6, 6.8, 0, 0.75, 0.13, 0.26, 0.05).box(on ? "!plain" : "*plain", on ? 0xffc878 : 0xdfe6e4, s * 1.62, 6.77, 0, 0.56, 0.04, 0.19);
  });
}
// The cable that hangs from one mast to the next, and the crows on it: [how far along, which way].
function cable(b, [x, m], [u, n], crows = []) {
  const f = (t) => [x + (u - x) * t, 6.35 - Math.sin(t * P) * 0.7, -(m + (n - m) * t)];
  b.at(0, 0);
  for (let i = 0; i < 5; i++) b.bar("plain", 0xb0bcb8, ...f(i / 5), ...f((i + 1) / 5), 0.03);
  for (const [t, turn] of crows) b.at(f(t)[0], f(t)[2], turn, f(t)[1]).lathe("plain", 0x4a5256, [[0, -0.16], [0.075, -0.06], [0.07, 0.06], [0, 0.15]], 0, 0.1, 0, 6, 0.75).ball("plain", 0x4a5256, 0, 0.24, 0.09, 0.05, 0.05, 0.06, 6, 4).box("plain", 0x4a5256, 0, 0, -0.15, 0.05, 0.02, 0.16, 0.6).box("plain", 0x6c6858, 0, 0.225, 0.16, 0.018, 0.018, 0.07);
}
// A plate on one or two legs that also looks like a sign from behind.
function board(b, x, m, turn, art, w, h, back, y = 1.3) {
  b.at(x, -m, turn);
  for (const s of w > 1 ? [-1, 1] : [0]) b.rod("*metal", 0xa8b2b2, s * w * 0.36, 0, 0, s * w * 0.36, y + h, 0, 0.035, 6);
  b.box("metal", 0xe4e8e4, 0, y, 0.05, w + 0.06, h + 0.06, 0.03).sign(art, 0, y + 0.03, 0.071, w, h).box("metal", 0xe4e8e4, 0, y, -0.05, w + 0.06, h + 0.06, 0.03);
  if (back) b.sign(back, 0, y + 0.03, -0.071, w, h, P);
}
// A summer house whose people have nailed up the windows and gone.
function dacha(b, x, m, turn, hex) {
  b.at(x, -m, turn);
  b.box("siding", hex, 0, 0, 0, 5.4, 2.7, 6.4).box("concrete", 0xd8dcd8, 0, 0, 0, 5.6, 0.35, 6.6).box("brick", 0xe8d0c4, -1.3, 3.4, -1, 0.6, 1.9, 0.6);
  for (const s of [-1, 1]) {
    b.box("sheet", 0xb8bcb8, s * 1.42, 3.36, 0, 3.4, 0.1, 7.3, 0, 0, -s * 0.6);
    b.frame(0, 0, s * 3.2, 0, s > 0 ? 0 : P, 0, () => {
      b.face("plank", hex, [[-2.7, 2.7, 0.01], [2.7, 2.7, 0.01], [0, 4.5, 0.01]]);
      for (const u of [-1.35, 1.35]) { b.box("plain", 0xf4f6f0, u, 0.95, 0.03, 1.2, 1.3, 0.08).box("*plain", 0x6a7c80, u, 1.03, 0.05, 1, 1.12, 0.07); for (const [y, a] of [[1.1, 0.1], [1.5, -0.08], [1.86, 0.06]]) b.box("wood", 0xd8b898, u, y, 0.12, 1.4, 0.15, 0.03, 0, 0, a); }
    });
  }
}
// Their washing still hangs in the yard.
function washing(b, x, m, turn) {
  b.at(x, -m, turn);
  for (const s of [-1, 1]) b.box("wood", 0xd8b898, s * 2.3, 0, 0, 0.1, 2.05, 0.1).box("wood", 0xd8b898, s * 2.3, 1.9, 0, 0.08, 0.08, 0.7).bar("plain", 0xe8e4d8, s * 2.3, 1.95, 0, 0, 1.84, 0, 0.016);
  b.card("clothes", 0xffffff, -1.1, 0.95, 0, 1.9, 0.92, 0, { sway: 0.5 }).box("plain", 0xfcfcf6, 0.75, 0.62, 0, 1.3, 1.25, 0.02, 0.05).box("plain", 0xf0f2ea, 1.75, 0.98, 0.02, 0.6, 0.92, 0.02, -0.04);
}
// Water in the ditch, with reeds around it.
function ditch(b, x, from, to) {
  const n = 12, side = (u) => Array.from({ length: n + 1 }, (_, i) => [x + u * (0.35 + Math.sin((i / n) * P) * 0.75) + wob(0.3), 0.016, -(from + ((to - from) * i) / n)]);
  b.at(0, 0).face("*plain", 0x6c7c78, [...side(1), ...side(-1).reverse()], 0, 2);
  b.on({ vary: 0.2 }, () => { for (let i = 0; i < 46; i++) { const s = i % 3 ? 1 : -1, h = s > 0 ? 1 + rand() * 0.7 : 0.6 + rand() * 0.4; b.at(x + s * (0.9 + rand() * 0.7), -(from + rand() * (to - from))).plant("reed", pick([0xd8dcb0, 0xe8dca8, 0xc0c890]), 0, 0, h * 0.62, h, rand() * 3, 2, 0.5); } });
}
// 42 m: the ambulance slid off the wet road, through the barrier and into the ditch.
function ambulance(b, x, m, turn) {
  b.at(x, -m, turn);
  b.shade(2.2, 5, 0.6);
  b.frame(0, -0.12, 0, 0.1, 0, 0.15, () => {
    car(b, { kind: "van", hex: 0xfafcf8, lit: true, open: true, leaves: 0 });
    // Where the door was one looks into the cab: a seat, the wheel, and nobody there.
    b.box("plain", 0x4a585e, 0.925, 0.4, 0.01, 0.03, 1.4, 1.2);
    for (const [hex, y, u, h, l, a] of [[0x6c7c7e, 0.84, 0.5, 0.3, 0.2, 0], [0xc0ae90, 0.6, -0.1, 0.18, 0.6, 0], [0xc0ae90, 0.74, -0.44, 0.7, 0.17, -0.12], [0xd0c0a4, 1.46, -0.5, 0.17, 0.13, -0.12], [0x283236, 0.98, 0.3, 0.4, 0.04, 0.5]]) b.box("plain", hex, 0.943, y, u, 0.014, h, l, a);
    // Two blue lights: the front one is hidden behind the roof for eyes that come from home.
    b.soft("!plain", 0x2a6aff, 0, 2.02, 0.75, 1.1, 0.17, 0.26, 0.06).soft("!plain", 0x2a6aff, 0, 1.98, -2.2, 0.56, 0.17, 0.24, 0.06);
    for (const s of [-1, 1]) b.box("*plain", 0xd8382a, s * 0.937, 0.62, -1.55, 0.012, 0.16, 1.88).sign("ambulance", s * 0.942, 0.96, -1.42, 1.5, undefined, (s * P) / 2).sign("redcross", s * 0.93, 1.42, -1.42, 0.42, 0.42, (s * P) / 2);
    b.sign("redcross", 0, 0.62, -2.62, 0.5, 0.5, P);
  });
  b.at(x, -m);
  glow(b, 0x5a9cff, 0.42, 2.05, -0.62, 1.4); glow(b, 0x5a9cff, -1.15, 2.25, 1.9, 1.4);
}
// 82 m: a shelter as every village has one, with a sun of coloured tiles that somebody was proud of once.
function shelter(b, x, m, turn) {
  const sun = (z, k, y) => { b.cyl("tile", 0xf0a83c, 0, y - 0.03, z, 0.5 * k, 0.05, 18, 0.5 * k, P / 2); for (let i = 0; i < 12; i++) { const a = (i / 12) * 6.283; b.box("tile", i % 2 ? 0xe8683a : 0xf0b84c, Math.sin(a) * 0.76 * k, y + Math.cos(a) * 0.76 * k - 0.15 * k, z, 0.1 * k, 0.3 * k, 0.045, 0, 0, -a); } };
  b.at(x, -m, turn);
  b.shade(5.6, 2.8, 0.5);
  b.box("concrete", 0xf0f4f0, 0, 0, 0.1, 5.7, 0.15, 2.7).box("plaster", 0xf4f6f0, 0, 0.15, -1, 5.2, 2.35, 0.2);
  b.box("tile", 0x5ab0b4, 0, 0.15, -0.89, 4.9, 1, 0.04).box("tile", 0xfcf4e0, 0, 1.15, -0.89, 4.9, 1.35, 0.04);
  b.frame(1.1, 0, 0, 0, 0, 0, () => sun(-0.86, 0.72, 1.62));
  for (const s of [-1, 1]) {
    b.box("plaster", 0xf4f6f0, s * 2.62, 0.15, -0.02, 0.2, 2.35, 2.16).box("tile", 0x5ab0b4, s * 2.73, 0.15, -0.02, 0.03, 0.8, 2.1).box("tile", 0xfcf4e0, s * 2.73, 0.95, -0.02, 0.03, 1.5, 2.1);
    b.frame(s * 2.74, 0, -0.02, 0, (s * P) / 2, 0, () => sun(0.01, 0.78, 1.64));
  }
  // The roof looks up at the front. From below it is a face of its own that gives a little light, like a ceiling over wet
  // ground: without it the first thing one sees of the shelter would be black.
  b.frame(0, 2.5, 0.2, -0.09, 0, 0, () => b.box("concrete", 0xf4f8f4, 0, 0.06, 0, 6.1, 0.2, 3).box("plain", 0xe07038, 0, 0.09, 1.51, 6.12, 0.14, 0.03).face("!plain", 0x686458, [[-3, 0.05, -1.45], [3, 0.05, -1.45], [3, 0.05, 1.45], [-3, 0.05, 1.45]], 0, 2).mark("leavesA", 0xffffff, -1.2, 0, 2, 2, 1, 0.9, 0.27));
  for (const u of [-1.4, 0, 1.4]) b.box("concrete", 0xe0e4e0, u, 0.15, -0.5, 0.16, 0.36, 0.42);
  for (let i = 0; i < 3; i++) b.box("grain", 0xd8a878, 0, 0.51, -0.66 + i * 0.16, 3.6, 0.05, 0.13);
  for (const [u, y, q] of [[-1.7, 1.3, 0.06], [-1.25, 1.36, -0.05], [-0.4, 1.32, 0.03]]) b.sign("missing", u, y, -0.86, 0.38, 0.51, 0, { roll: q });
  b.sign("travel", -2.5, 1, 0.1, 0.72, 0.97, P / 2).sign("plan", 2.5, 1.2, 0.2, 0.86, 0.62, -P / 2);
}
// 122 m: bags of sand, laid like bricks.
function bags(b, x0, m0, x1, m1, rows = 5) {
  const l = Math.hypot(x1 - x0, m1 - m0), n = Math.round(l / 0.64);
  b.at(x0, -m0, Math.atan2(m1 - m0, x1 - x0));
  b.mark("shade", 0x000000, l / 2, 0, l + 0.9, 1.1, 0, 0.5, 0.007);
  for (let y = 0; y < rows; y++) for (let i = 0; i < n + (y % 2); i++) b.soft("fabric", pick([0xd8bc88, 0xc8aa78, 0xe0c898, 0xbca070]), (i + (y % 2 ? 0 : 0.5)) * (l / n), y * 0.185, wob(0.07), l / n - 0.01, 0.22, 0.44, 0.1, wob(0.08), wob(0.2), wob(0.09));
}
// Lamps on a trailer. They light the road to both sides.
function floodlight(b, x, m, turn) {
  b.at(x, -m, turn);
  b.shade(1.6, 2.2, 0.55);
  b.box("*metal", 0xb4bcba, 0, 0.3, 0, 1.2, 0.1, 2).soft("*plain", 0xecc058, 0, 0.4, -0.1, 1.1, 0.72, 1.5, 0.05).bar("*metal", 0xb4bcba, 0, 0.34, 0.9, 0, 0.12, 2, 0.08);
  for (const s of [-1, 1]) { b.cyl("plain", 0x4a4e50, s * 0.68, 0.22, -0.1, 0.3, 0.16, 12, 0.3, 0, 0, P / 2).cyl("*metal", 0xc4cccc, s * 0.72, 0.24, -0.1, 0.16, 0.12, 9, 0.16, 0, 0, P / 2).rod("*metal", 0xd0d8d6, s * 0.14, 1.1, -0.5, s * 0.14, 5, -0.5, 0.03, 5); for (let i = 0; i < 5; i++) b.box("plain", 0x6a6c60, s * 0.555, 0.56 + i * 0.09, -0.3, 0.01, 0.04, 0.8); }
  for (let i = 0; i < 9; i++) b.bar("*metal", 0xc4cecc, i % 2 ? 0.14 : -0.14, 1.3 + i * 0.4, -0.5, i % 2 ? -0.14 : 0.14, 1.7 + i * 0.4, -0.5, 0.025);
  b.box("*metal", 0xb4bcba, 0, 4.98, -0.5, 1.7, 0.08, 0.08);
  for (const s of [-1, 1]) for (const u of [-0.63, -0.21, 0.21, 0.63]) b.frame(u, 4.74, -0.5 + s * 0.12, 0, s > 0 ? 0 : P, 0, () => b.frame(0, 0, 0, 0.35, 0, 0, () => b.soft("*metal", 0xa8b0ae, 0, 0, 0, 0.38, 0.34, 0.14, 0.03).box("!plain", 0xe8f2ff, 0, 0.04, 0.066, 0.31, 0.26, 0.012)));
}
// Where the soldiers stood: walls of bags on three sides and a cloth over them against the rain.
function nest(b, x, m) {
  bags(b, x + 1.9, m - 2.7, x - 1.5, m - 2.9, 6); bags(b, x - 1.7, m - 2.7, x - 1.7, m + 2.5); bags(b, x + 1.9, m + 2.8, x - 1.5, m + 2.9);
  b.at(x, -m);
  for (const u of [-1.5, 1.6]) for (const s of [-1, 1]) b.rod("grain", 0xc8ac84, u, 0, s * 2.5, u, u > 0 ? 2.58 : 2.28, s * 2.5, 0.05, 6);
  for (const s of [-1, 1]) { const c = [[1.9, 2.6, 2.75 * s], [1.9, 2.86, 0], [-1.8, 2.52, 0], [-1.8, 2.24, 2.75 * s]]; if (s < 0) c.reverse(); b.face("fabric", 0xc8d4a4, c, 0, 2).face("!fabric", 0x545c42, c.reverse(), 0, 2); }
  // The gun looks at the road from home. Behind it stands what it needs.
  b.at(x + 1, -(m - 2.8), 0.2);
  b.rod("*metal", 0x7c888a, 0, 1.36, -0.1, 0, 1.36, 0.5, 0.036, 7).rod("*metal", 0x7c888a, 0, 1.36, 0.5, 0, 1.36, 0.95, 0.017, 6).rod("*metal", 0x7c888a, 0, 1.36, 0.88, 0, 1.36, 1, 0.026, 6).soft("*metal", 0x88969a, 0, 1.27, -0.38, 0.12, 0.17, 0.6, 0.03).soft("plain", 0x94a070, 0.16, 1.18, -0.3, 0.16, 0.2, 0.24, 0.03);
  for (const s of [-1, 1]) b.rod("*metal", 0x7c888a, 0, 1.3, -0.1, s * 0.24, 1.1, 0.12, 0.016, 4);
  for (const [u, v, y, t] of [[-0.7, -1.1, 0, 0.2], [-0.8, 0.1, 0, -0.1], [-0.7, -0.5, 0.36, 0.1]]) b.at(x + u, -(m + v), t, y).soft("*plain", 0x8c9a70, 0, 0, 0, 0.5, 0.36, 0.94, 0.03).box("*plain", 0xb8c090, 0, 0.1, 0, 0.52, 0.05, 0.96);
}
// Behind the soldiers wire and crosses of steel close the grass on both sides of the road.
function wire(b, x0, m, n) {
  const s = Math.sign(x0);
  for (let i = 0; i <= n; i++) {
    b.at(x0 + s * i * 2.5, -m).rod("*metal", 0xc8b8a8, 0, 0, 0, wob(0.1), 1.05, 0, 0.03, 5);
    if (i < n) b.at(x0 + s * (i + 0.5) * 2.5, -m, wob(0.1)).card("wire", 0xe4e0d8, 0, 0, 0, 2.6, 0.92, 0, { flip: i % 2 > 0 });
  }
}
function hedgehog(b, x, m) {
  b.at(x, -m, rand() * 2);
  b.shade(1.1, 1.1, 0.45);
  for (let i = 0; i < 3; i++) { const u = Math.cos(i * 2.094) * 0.6, v = Math.sin(i * 2.094) * 0.6; b.bar("metal", 0xc8a898, u, 0.03, v, -u, 1.2, -v, 0.14); }
}
// 162 m: a white tent. Its gables look along the road, so the crosses can be seen from both ends.
function tent(b, x, m, turn, w, l) {
  const H = 1.95, R = 1.15, c = 0xfcfef8, q = 0.2, slope = Math.atan2(R, w / 2), len = Math.hypot(w / 2, R);
  b.at(x, -m, turn);
  b.shade(w, l, 0.55);
  for (const s of [-1, 1]) {
    b.box("plain", c, (s * w) / 2, 0, 0, 0.06, H, l).box("plain", 0xf0f4ee, s * (w / 4 + 0.09), H + R / 2 - 0.02, 0, len + 0.34, 0.05, l + 0.4, 0, 0, -s * slope).box("fabric", 0xe4e8e0, s * (w / 2 + 0.03), 0, 0, 0.03, 0.3, l + 0.06);
    for (let i = 0; i < 4; i++) { const z = -l / 2 + (l * i) / 3; b.rod("*metal", 0xd4dcdc, s * (w / 2 + 0.05), 0, z, s * (w / 2 + 0.05), H, z, 0.03, 5).rod("*metal", 0xd4dcdc, s * (w / 2 + 0.12), H - 0.02, z, 0, H + R + 0.1, z, 0.03, 5).rod("plain", 0xe8e4d0, s * (w / 2 + 0.1), H - 0.05, z, s * (w / 2 + 0.75), 0, z, 0.012, 3); }
    for (const z of [-l / 3, 0, l / 3]) b.box("*plain", 0xa8c0c4, s * (w / 2 + 0.035), 1, z, 0.02, 0.6, 1.2);
    b.frame(s * (w / 4 + 0.1), H + R / 2 + 0.03, 0, 0, 0, -s * slope, () => b.mark("redcross", 0xffffff, 0, 0, 1.5, 1.5, 0, 0.95, 0.04));
    // Both ends: cloth around a door, a lamp and its light on the cloth behind it, and a bed in front of the light.
    b.frame(0, 0, (s * l) / 2, 0, s > 0 ? 0 : P, 0, () => {
      b.face("plain", c, [[-w / 2, 0, 0], [-q * w, 0, 0], [-q * w, H, 0], [-w / 2, H, 0]]).face("plain", c, [[q * w, 0, 0], [w / 2, 0, 0], [w / 2, H, 0], [q * w, H, 0]]).face("plain", c, [[-w / 2, H, 0], [w / 2, H, 0], [0, H + R, 0]]);
      // The cloth of the roof lets the light through: seen from below it is not black.
      for (const u of [-1, 1]) { const x = u * (w / 2 + 0.24), y = H + R + 0.012, eave = [[0, y, 0], [0, y, 0.19], [x, H - 0.1, 0.19], [x, H - 0.1, 0]]; b.face("!plain", 0x605e54, u > 0 ? eave.reverse() : eave, 0, 2); }
      glow(b, 0xfff0c8, -0.2, 1.7, -0.8, 1.3, 0.85);
      b.box("!plain", 0x74501f, 0, 0, -1.1, w * 0.7, 2.1, 0.03).ball("!plain", 0xffe8b8, -0.2, 1.72, -0.9, 0.08, 0.08, 0.08, 7, 5).soft("plain", 0xf4f6f0, 0, 1.94, 0.05, q * 2 * w + 0.1, 0.16, 0.16, 0.06).sign("redcross", 0, 2.16, 0.02, 0.66, 0.66);
      b.box("*metal", 0xa8b0ac, 0.35, 0.42, -0.7, 1.5, 0.05, 0.6).soft("fabric", 0xd8dcd4, 0.35, 0.47, -0.7, 1.4, 0.14, 0.56, 0.05).rod("*metal", 0xb0b8b4, -0.65, 0, -0.7, -0.65, 1.7, -0.7, 0.02, 4).soft("*plain", 0xd8a8a0, -0.55, 1.4, -0.7, 0.13, 0.24, 0.05, 0.02);
      for (const u of [-0.3, 1]) b.box("*metal", 0xa8b0ac, u, 0, -0.7, 0.04, 0.42, 0.5);
    });
  }
}
// Yellow tape from post to post.
function tape(b, pts) {
  b.at(0, 0);
  pts.forEach(([x, m], i) => {
    b.rod("*metal", 0xdfe4e0, x, 0, -m, x + wob(0.1), 1.05, -m, 0.02, 5);
    if (!i) return;
    const [u, o] = pts[i - 1], l = Math.hypot(x - u, m - o), n = Math.round(l / 0.5), f = (t, y) => [u + (x - u) * t, 0.96 + y - Math.sin(t * P) * 0.05 * l, -(o + (m - o) * t)];
    for (let j = 0; j < n; j++) for (const [c, p, q] of [[0xf8d02c, j / n, (j + 0.68) / n], [0x6a665c, (j + 0.68) / n, (j + 1) / n]]) { const r = [f(p, 0), f(q, 0), f(q, 0.09), f(p, 0.09)]; b.face("plain", c, r, 2, 1).face("plain", c, r.reverse(), 2, 1); }
  });
}
// Rough grass, low beside the asphalt and higher behind it. The hero always looks along the road, so one card that faces him
// is enough for a plant. free: [x, m, half width, half length] of what nothing grows through.
function verge(b, from, to, n, free) {
  b.on({ vary: 0.24 }, () => {
    for (let i = 0; i < n; i++) {
      const x = (i % 2 ? 1 : -1) * (3.95 + rand() ** 1.6 * 8.6), m = from + rand() * (to - from), low = Math.abs(x) < 5.3, h = low ? 0.16 + rand() * 0.28 : 0.32 + rand() * 0.44;
      if (free.some(([u, o, w, l]) => Math.abs(x - u) < w && Math.abs(m - o) < l)) continue;
      b.at(x, -m).plant(pick(low ? ["grass", "grass", "meadow", "hay"] : ["grass", "meadow", "hay", "grass", "fern"]), pick([0xc0d49c, 0xaec488, 0xd0dcac, 0xa0b880, 0xdcd4a8]), 0, 0, h * 1.6, h, wob(low ? 0.4 : 0.9) + (rand() < 0.5 ? P : 0), 1, 0.4);
    }
  });
}

// Pines and a few roofs. Straight ahead they are low, so that the light and the windows of the hospital shine through.
const horizon = ({ row, rand, wob }) => {
  const low = (x) => 0.42 + 0.58 * Math.min(1, Math.max(0, Math.abs(x - 1060) - 90) / 330);
  const pines = (c, w, h, n, high) => {
    for (let i = 0; i < n; i++) {
      const x = ((i + rand()) / n) * w, H = h * (high + rand() * 0.3) * low(x), y = h * 0.96, r = H * (0.13 + rand() * 0.06);
      c.fillRect(x - 2, y - H, 4, H);
      for (let k = 0; k < 7; k++) { const u = 0.1 + (k / 7) * 0.84, q = r * (1.1 - u), b = y - H * u; c.beginPath(); c.moveTo(x - q, b + wob(6)); c.lineTo(x, b - H * 0.2); c.lineTo(x + q, b + wob(6)); c.lineTo(x, b - H * 0.045); c.fill(); }
    }
  };
  const roof = (c, h, x, w, high, flat) => {
    const y = h * 0.96, t = y - h * high, d = h * 0.11;
    c.beginPath(); (flat ? [[x, y], [x, t], [x + w, t], [x + w, y]] : [[x + w * 0.06, y], [x + w * 0.06, t], [x, t], [x + w * 0.24, t - d], [x + w * 0.76, t - d], [x + w, t], [x + w * 0.94, t], [x + w * 0.94, y]]).forEach((p) => c.lineTo(...p)); c.fill();
    c.fillRect(x + w * 0.62, t - d * (flat ? 0.4 : 1.5), w * 0.07, d);
  };
  return [
    row(5, (c, w, h) => { pines(c, w, h, 118, 0.42); for (const [x, q, a, f] of [[300, 190, 0.52, 1], [640, 120, 0.44], [1330, 230, 0.55, 1], [1640, 130, 0.46]]) roof(c, h, x, q, a, f); }),
    row(9, (c, w, h) => { pines(c, w, h, 84, 0.34); for (const [x, q, a] of [[420, 170, 0.36], [610, 140, 0.33], [1420, 180, 0.37], [1610, 150, 0.33]]) roof(c, h, x, q, a); }),
  ];
};

// What nothing grows through: [x, m, half width, half length].
const FREE = [[6.9, 42, 1.6, 2.6], [-6.1, 82, 2, 3.4], [7.2, 110, 0.9, 2.2], [-6.7, 122.1, 2.2, 3], [-6.3, 127.6, 1, 1], [-8.7, 126.6, 0.8, 1.3], [8, 160, 2.9, 4.2], [-8.4, 167, 2.9, 4.2], [0, 214, 12, 22]];
export const hospital = {
  air: 0xa5bab2,
  drift: [0xc8b070, 0xb8944c, 0xdfe2da, 0x9ca270, 0xc88a48],
  sky: horizon,
  ground: { lane: ["asphalt", [1.02, 1.08, 1.1]], stones: ["gravel", [0.62, 0.66, 0.66]], field: ["straw", [0.42, 0.48, 0.3]], turf: [0.95, 1.05, 0.72], mix: 0.78, ruts: 0.82, middle: 0, edge: 3.9 },
  build(k) {
    const { b, put, fence, tree, bush, length } = k;
    // Both sides of a stretch go into one batch, they are always seen together.
    const near = (m, draw) => b.on({ name: "stretch" + Math.floor((m + 16) / 24) }, draw), mark = (name, hex, x, m, w, d, turn, alpha, y = 0.013) => near(m, () => b.at(x, -m).mark(name, hex, 0, 0, w, d, turn, alpha, y));
    for (let m = -16; m < length + 14; m += 24) near(m, () => verge(b, m, m + 24, 740, FREE));
    // What is left of the line in the middle, cracks, and papers that the wind has brought from the hospital.
    for (let m = -8; m < length + 8; m += 4.4) if (rand() < 0.8 && Math.abs(m - 185.5) > 2.6 && Math.abs(m - 117.4) > 1.5) mark("stripe", 0xf0f2ea, wob(0.05), m, 0.16, 1.9 + wob(0.4), wob(0.02), 0.3 + rand() * 0.35);
    for (let i = 0; i < 60; i++) { const q = 1.4 + rand() * 2.4; mark(i % 2 ? "crackA" : "crackB", 0xffffff, wob(6.6), rand() * (length + 10), q, q, rand() * 6, 0.5 + rand() * 0.3, 0.011); }
    for (const [x, m, q] of [[4.4, 39.6, 1.5], [-3.4, 84.6, 1.3], [-4.6, 124.4, 1.4], [3.2, 163, 1.6], [-3.6, 170, 1.5], [2.4, 178, 1.3]]) mark("papers", 0xffffff, x, m, q, q, rand() * 6, 0.95, 0.015);
    // The yellow edge of the bus stop, the line to stop at, the crossing before the gate.
    for (let i = 0; i < 4; i++) mark("yellow", 0xf4d468, -3.62, 78.6 + i * 2.1, 0.14, 2, 0, 0.7);
    for (let i = 0; i < 9; i++) mark("stripe", 0xf0f2ea, -3.4 + i * 0.85, 117.4, 0.34, 0.86, P / 2, 0.55);
    for (let i = 0; i < 7; i++) mark("stripe", 0xf4f6ee, -3.3 + i * 1.1, 185.5, 0.5, 2.6, 0, 0.62);
    // Masts on the right: metres, lean, whether the lamp still burns, and the crows on the cable to the next one.
    const masts = [[14, 0], [36, -0.1], [58, 0], [80, 0, true, [[0.5, 1.4], [0.53, 1.9], [0.56, -1.5], [0.66, 1.6]]], [102, 0], [124, 0], [146, 0.05, false, [[0.3, -1.7], [0.33, 1.3]]], [168, 0, true]], top = ([m, lean]) => [5.6 - lean * 6.35, m];
    masts.forEach((p, i) => near(p[0], () => { mast(b, 5.6, ...p); if (masts[i + 1]) cable(b, top(p), top(masts[i + 1]), p[3]); }));
    for (const m of [4, 16, 28, 40, 52, 64, 91, 142, 149, 178]) near(m, () => marker(b, -4.3, m, wob(0.1)));
    for (const m of [5, 70, 90, 100, 142, 176]) near(m, () => marker(b, 4.3, m, wob(0.1)));
    for (const [x, m, t, hex] of [[-17, 46, 0.5, 0xc4d4d8], [17.6, 76, -0.4, 0xc8d4b8], [-18.4, 98, 0.3, 0xe0d4b0]]) near(m, () => dacha(b, x, m, t, hex));

    near(4, () => { put("barrier", -5.5, 2, 0.5); put("cone", 4.7, 3.2, 0); board(b, -5.7, 14, 0.12, "hospital", 2.4, 0.47, null, 1.5); });
    near(42, () => {
      rail(b, [[4.7, 11.4, 0.02], [4.55, 14, 0.46], [4.55, 36.4], [4.7, 37.6, 0.44, 0.1], [5.2, 38.8, 0.34, 0.3], [5.5, 39.3, 0.16, 0.7]]); rail(b, [[5.9, 44.2, 0.1, 0.8], [5, 45, 0.3, 0.4], [4.6, 46.4, 0.44, 0.1], [4.55, 47.6, 0.46], [4.55, 64], [4.7, 66.6, 0.02]]);
      ambulance(b, 6.9, 42, P - 0.55); ditch(b, 8, 24, 62);
      for (const [x, m, t] of [[1.5, 30.6, -0.28], [2.9, 34.6, -0.42], [4.6, 38.2, -0.52]]) mark("tyres", 0xffffff, x, m, 1.75, 4.8, t, 0.5, 0.014);
      put("gurney", 5.9, 47.4, 0.6, { hex: 0x5a9aa0 }); put("drip", 5.5, 45.9);
    });
    near(52, () => washing(b, -11.4, 52, 0.25));
    near(82, () => { shelter(b, -6.1, 82, P / 2); board(b, -4.55, 81.2, 0, "bus", 0.52, 0.62, "bus", 2); put("bin", -4.9, 85.9, 0, { hex: 0x9ab0a4 }); put("teddy", -6.62, 82.9, 1.3, { lift: 0.56 }); put("suitcase", -5.6, 80.4, 0.5, { hex: 0xa8604a, lift: 0.15 }); put("suitcase", -5.2, 83.4, -0.8, { hex: 0x5a7a94, lift: 0.15 }); });
    // Somebody came this far with all he had. The soldiers did not let him through.
    near(104, () => { put("wheelchair", -4.9, 99, 0.9); put("car", 7.2, 110, P - 0.16, { kind: "hatch", hex: 0xa8c4cc, roof: true, open: true }); });
    near(122, () => {
      fence(-4.8, 110.6, -4.7, 114.6, "jersey"); fence(-5, 131.4, -5.3, 135.2, "jersey"); fence(4.8, 117.6, 4.7, 121.6, "jersey"); fence(4.9, 129, 5, 131, "jersey");
      nest(b, -6.9, 122.1); put("booth", -6.3, 127.6, 0.35); put("gatebar", -5.1, 130.2, 0, { up: 1.22 }); floodlight(b, -8.7, 126.4, P + 0.15); put("truck", -10.6, 132.4, 0.5, { cover: 0xffffff });
      board(b, -5.1, 108.6, 0.12, "stopsign", 1.5, 0.75, "noentry"); board(b, 5.2, 134, 0.1, "noentry", 1.3, 0.65, "stopsign"); put("barrier", 5.5, 126.2, -0.4, { lamp: true });
    });
    near(138, () => { wire(b, 4.9, 138, 4); wire(b, -4.9, 139, 4); for (const [x, m] of [[5.6, 136.6], [7.5, 137], [-5.6, 137.8], [-7.6, 137.4], [-9.8, 138]]) hedgehog(b, x, m); });
    near(162, () => {
      tent(b, 8, 160, 0.03, 5, 7.4); tent(b, -8.4, 167, -0.04, 5, 7.4); tent(b, 13.8, 169.4, 0.2, 5, 7.4);
      tape(b, [[4.6, 152.6], [4.7, 155.8], [4.6, 159.2]]); tape(b, [[-4.7, 157], [-4.6, 160.4], [-4.9, 163.4]]); tape(b, [[4.6, 167], [4.8, 170], [5.4, 173]]);
      for (const [x, m] of [[4.9, 164.6], [5.5, 165.1], [5, 165.7], [-5.2, 171.6], [-5.8, 172], [-5, 172.8], [9.8, 155]]) put("biobarrel", x, m); put("gurney", -5.2, 154, 0.3, { body: true }); put("aid", -5.4, 175, 0.2, { n: 2 });
    });
    // A flag with the cross stands higher than the tents.
    near(156, () => { b.at(-6.2, -157.6).rod("*metal", 0xd4dcda, 0, 0, 0, 0, 5.4, 0, 0.045, 6, 0.03).card("redcross", 0xffffff, 0.76, 4.1, 0, 1.44, 1.16, 0, { sway: 0.5 }).ball("*metal", 0xe0e4e0, 0, 5.44, 0, 0.07, 0.07, 0.07, 6, 4); });
    near(length, () => { gate(b, length + 1.8); board(b, 5.5, length - 8, -0.12, "quarantine", 1.5, 0.75, "stopsign"); put("gurney", -2.6, length + 6.4, 0.7); slabs(b, 5.2, length + 1.8, 10, 1); slabs(b, -5.2, length + 1.8, 10, -1); });

    for (const [x, m, o] of [[-10.6, 87, { tone: "olive", k: 1.15 }], [9.4, 91.5, { kind: "bare", h: 3.2, k: 1.25 }], [-12.2, 144, { kind: "birch", tone: "gold", k: 1.2 }], [-14.8, 149, { kind: "birch", tone: "gold", k: 1.05 }]]) near(m, () => tree(x, m, o));
    for (const [x, m, t] of [[7.8, 9, "olive"], [-8.2, 33, "olive"], [8.4, 69, "gold"], [-7.4, 103, "olive"], [8.2, 141, "olive"], [-8.4, 147, "dark"], [-6.8, 183, "olive"]]) near(m, () => bush(x, m, { tone: t, k: 0.8 + rand() * 0.5 }));
    k.leaves(60, 0, length, [0xd0ac58, 0xb89048, 0xa87c44, 0xc8a860]);
  },
};
