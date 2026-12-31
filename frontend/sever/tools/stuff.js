// The materials as they are painted for the windows, see pictures.js. No two of them have the same outline: wood carries the leaf of its
// tree, every metal is cast in its own form, every ore grows in its own way.
import { E, PI, T, V, abs, ball, block, box, coil, cos, curve, dice, drum, fbm, hex, hoop, hypot, lathe, max, min, noise, pipe, rock, shard, sin, skin, slab, sqrt, thread, torus } from "./forms.js";
import { blend, crystal, dull, glass, metal, paint, rubber, set, smoothly, stone, wood } from "./surfaces.js";
import { C, cells, clamp, lin, mix, rnd, smooth } from "./tracer.js";
import { ALU, BRASS, BRIGHT, DARK, IRON, MIRROR, STEEL } from "./smallthings.js";

// ---------- wood ----------
const PINE = { light: 0xcf8f54, dark: 0x7a3d14, rings: 17, coat: 0.15, fibre: 0.36, pale: 0xf6cf94 }, OAK = { light: 0x8c5a30, dark: 0x3c1f0c, rings: 24, pores: 0.5, fibre: 0.42, coat: 0.2, pale: 0xb88a5a }, BIRCH = { light: 0xf0d9ae, dark: 0xb98a50, rings: 15, fibre: 0.24, coat: 0.3 }, MAPLE = { light: 0xcf7e4c, dark: 0x8a3a1c, late: 0x702a14, rings: 14, fibre: 0.22, pale: 0xf0b088, curl: 0.55, coat: 0.6, rough: 0.35 };
// A sawn board, its grain along z: a little bent, never quite even.
const board = (s, o, w, h, l, at, turn, seed, holes = []) => {
  s.at(at, turn, () => {
    s.add(wood({ end: l / 2, ...o, pith: [(seed % 3) * 0.16 - 0.14, -0.42 - (seed % 4) * 0.13] }), block(w, h, l, 0.014, 40, ([x, y, z]) => [x + fbm(z * 2.2 + seed, y * 3, seed, 2) * 0.014, y + fbm(x * 3, z * 1.6 + seed * 3, seed, 2) * 0.02 + noise(x * 30, y * 9, z * 4 + seed) * 0.0035, z + (abs(z) > l * 0.49 ? noise(x * 16, y * 16, seed) * 0.012 : 0)]));
    for (const [x, z] of holes) { s.add(dull({ hex: 0x120a06 }), drum(0.017, 0.01, { n: 20 }), [x, h / 2 + 0.003, z]); s.add(metal({ hex: 0x7c7a78, rough: 0.5, rust: 0.4 }), drum(0.024, 0.012, { n: 24 }), [x + 0.001, h / 2 + 0.007, z]); }
  });
};
// Leaves: half of the outline from the tip down to the stalk; veins run into every point.
const MAPLES = [[0, 1], [0.115, 0.76], [0.25, 0.85], [0.2, 0.47], [0.37, 0.655], [0.425, 0.55], [0.655, 0.595], [0.575, 0.37], [0.665, 0.315], [0.36, 0.075], [0.41, -0.035], [0.035, 0.02]];
const leaf = (s, hexa, second, half, veins, heart, bend = 0.12) => {
  const pts = [...half, ...half.slice(1, -1).reverse().map(([x, y]) => [-x, y])], n = pts.length, ray = (a) => { let far = 0.02; const dx = sin(a), dy = cos(a); for (let i = 0; i < n; i++) { const p = [pts[i][0], pts[i][1] - heart], q = [pts[(i + 1) % n][0], pts[(i + 1) % n][1] - heart], ex = q[0] - p[0], ey = q[1] - p[1], d = dx * ey - dy * ex; if (abs(d) < 1e-9) continue; const t = (p[0] * ey - p[1] * ex) / d, u = (p[0] * dy - p[1] * dx) / d; if (t > 0 && u >= -0.001 && u <= 1.001) far = max(far, t); } return far; };
  const lift = (x, y) => -bend * (x * x * 1.6 + (y - heart) ** 2 * 0.6) + noise(x * 5, y * 5, 2) * 0.03, A = lin(hexa), B = lin(second), PALE = lin(0xe8c878), seg = veins.map(([x, y]) => [x, y - heart]);
  const m = { shade(S, x, y) {
    const yy = y - heart; let near = 9; for (const [vx, vy] of seg) { const l = vx * vx + vy * vy, t = clamp((x * vx + yy * vy) / l), d = hypot(x - vx * t, yy - vy * t) / (1.15 - t * 0.8); near = min(near, d); const side = abs((x * vy - yy * vx) / sqrt(l)), run = (x * vx + yy * vy) / sqrt(l); if (t > 0.05 && t < 1) near = min(near, 0.006 + abs(((run - side * 0.75) * 9) % 1 - 0.5) * 0.09 + side * 0.09); }
    set(S, A); blend(S, B, clamp(0.45 + fbm(x * 5, y * 5, 1, 3) * 1.5)); const v = 1 - smooth(0.006, 0.019, near); blend(S, PALE, v * 0.6); S.rough = 0.5; S.coat = 0.12; if (S.first) blend(S, [0.02, 0.015, 0.01], S.dirt * 0.4);
  } };
  for (const d of [0, -0.008]) s.add(m, (() => { const g = skin(260, 14, (u, v) => { const a = u * 2 * PI, r = ray(a) * v, x = sin(a) * r, y = cos(a) * r + heart; return [x, y, lift(x, y) + d]; }, { ring: true }); return g; })());
  s.add(dull({ hex: 0x8a5a2c }), pipe([[0, heart, lift(0, heart)], [0, 0, lift(0, 0) + 0.004], [0.02, -0.2, 0.03], [0.07, -0.4, 0.08]], 0.016, { n: 30, m: 10 }));
};
const mapleLeaf = (s, at, turn, size) => s.at(at, turn, () => leaf(s, 0xb81c0a, 0xdc4c12, MAPLES, [[0, 0.97], [0.64, 0.58], [-0.64, 0.58], [0.4, -0.02], [-0.4, -0.02], [0.24, 0.83], [-0.24, 0.83]], 0.1), size);
// The leaf of an oak: round lobes on both sides of a straight vein. t runs from the stalk to the tip.
const oakLeaf = (s, at, turn, size, hexa = 0x437a24, second = 0x86881e) => s.at(at, turn, () => {
  const lobes = 4.5, wide = (t) => 0.38 * sin(PI * t ** 1.25) ** 0.75 * (0.52 + 0.48 * abs(sin(PI * lobes * t)) ** 0.7), lift = (x, y) => -0.35 * x * x - 0.12 * (y - 0.5) ** 2 + noise(x * 6, y * 6, 4) * 0.025, A = lin(hexa), B = lin(second), PALE = lin(0xd8cc78);
  const m = { shade(S, x, y) {
    const k = (y - abs(x) * 0.62) * lobes, vein = abs(((k % 1) + 1) % 1 - 0.5) / lobes; set(S, A); blend(S, B, clamp(0.4 + fbm(x * 5, y * 5, 1, 3) * 1.6)); blend(S, PALE, 0.65 * max(1 - smooth(0.008, 0.018, abs(x)), (1 - smooth(0.003, 0.012, vein)) * 0.8)); S.rough = 0.5; S.coat = 0.15; if (S.first) blend(S, [0.02, 0.015, 0.01], S.dirt * 0.4);
  } };
  for (const d of [0, -0.008]) s.add(m, skin(14, 160, (u, v) => { const x = (u * 2 - 1) * wide(v * 0.998 + 0.001), y = v; return [x, y, lift(x, y) + d]; }));
  s.add(dull({ hex: 0x8a7a3c }), pipe([[0, 0.6, lift(0, 0.6)], [0, 0.2, lift(0, 0.2) + 0.003], [0, -0.02, lift(0, 0)], [0.03, -0.22, 0.03]], 0.014, { n: 30, m: 10 }));
}, size);
const acorn = (s, at, turn, size) => s.at(at, turn, () => {
  s.add(smoothly({ hex: 0xb8742c, coat: 1, fade: 0.25, rough: 0.3 }), lathe([[0, -0.62], [0.03, -0.6], [0.05, -0.54], [0.2, -0.44], [0.29, -0.25], [0.31, -0.02], [0.3, 0.1]], { edge: 0.05 }));
  s.add(dull({ hex: 0x8a6a44, second: 0x5a4024, pale: 0xc0a070 }), skin(120, 60, (u, v) => { const a = u * 2 * PI, b = v * 1.72, k = 1 + 0.09 * max(0, sin(a * 12 + Math.floor(v * 10) * PI)) * sin(((v * 10) % 1) * PI), r = 0.37 * k; return [sin(b) * cos(a) * r, 0.03 + cos(b) * 0.26 * k, sin(b) * sin(a) * r]; }, { ring: true }));
  s.add(dull({ hex: 0x6a4c2c }), pipe([[0, 0.26, 0], [0.01, 0.42, 0], [0.05, 0.54, 0.02]], 0.035, { n: 20, m: 12 }));
}, size);
// Three trunks, their bark, and a rope around them as on the picture of the pine.
const logs = (s, { bark, high, skinny = 1, cut, twine = 0xc9a468, l = 1.35 }) => {
  const R = 0.245, END = wood({ ...cut, pith: [0.02, 0.01], end: l / 2 });
  [[-0.255, 0, 0.03], [0.255, 0.0, -0.03], [0.0, 0.43, 0.02]].forEach(([x, y, z], i) => {
    s.at([x, y, z], [0, 0, i * 1.9 + 0.4], () => {
      s.add(bark, skin(260, 150, (u, v) => { const a = u * 2 * PI, q = (v * 2 - 1) * l * 0.5, r = R * (1 + fbm(cos(a) * 1.2 + i * 5, sin(a) * 1.2, q * 1.3, 2) * 0.07) + high(a, q + i * 3) * skinny * min(1, min(v, 1 - v) * 40); return [cos(a) * r, sin(a) * r, q]; }, { ring: true }));
      for (const e of [-1, 1]) s.add(END, skin(140, 18, (u, v) => { const a = u * 2 * PI, q = e * l * 0.5, r = (R * (1 + fbm(cos(a) * 1.2 + i * 5, sin(a) * 1.2, q * 1.3, 2) * 0.07) - 0.006) * v; return [cos(a) * r, sin(a) * r, q + e * (0.004 - 0.012 * v ** 8) + noise(cos(a) * r * 20, sin(a) * r * 20, i) * 0.003]; }, { ring: true }));
    });
  });
  if (twine) {
    const ROPE = dull({ hex: twine, second: 0x9a7440, fade: 0.25 });
    for (const z of [0.1, 0.19]) { const path = curve([[-0.53, 0.02, z], [-0.45, -0.18, z], [-0.255, -0.275, z], [0.255, -0.275, z], [0.45, -0.18, z], [0.53, 0.02, z], [0.43, 0.24, z], [0.2, 0.62, z], [0.0, 0.71, z], [-0.2, 0.62, z], [-0.43, 0.24, z]], true); for (let k = 0; k < 3; k++) s.add(ROPE, new T.TubeGeometry(new (class extends T.Curve { getPoint(t, p = V()) { path.getPointAt(t % 1, p); const a = t * 2 * PI * 30 + (k * 2 * PI) / 3, q = path.getTangentAt(t % 1); return p.set(p.x - q.y * cos(a) * 0.016, p.y + q.x * cos(a) * 0.016, p.z + sin(a) * 0.016); } })(), 620, 0.018, 8, true)); }
  }
};
const furrow = (a, z, n, f) => { const k = fbm(cos(a) * n, sin(a) * n, z * f, 3); return 1 - min(1, abs(k) * 3.4); };

// ---------- ore ----------
const heap = (s, m, list, o = {}) => list.forEach(([x, y, z, r, seed, turn = 0]) => s.add(typeof m === "function" ? m(seed) : m, rock(r, seed, { n: r > 0.3 ? 190 : 120, ...o }), [x, y, z], 1, [turn * 0.7, turn, turn * 0.4]));
const PILE = [[-0.14, 0.4, -0.12, 0.47, 3, 0.4], [0.36, 0.25, 0.2, 0.36, 5, 1.7], [-0.5, 0.15, 0.32, 0.22, 8, 2.2], [0.04, 0.12, 0.52, 0.17, 12, 0.9]];

// ---------- metal in bars ----------
// Cast in a mould: narrower at the top, with a hollow where it shrank.
const loaf = (w, h, l, { seed = 1, rough = 0, hollow = 0.02, r = 0.035, thin = 0.72 } = {}) => block(w, h, l, r, 46, ([x, y, z]) => { const t = y / h + 0.5, k = mix(1, thin, t), e = mix(1, 0.94, t), d = t > 0.9 ? hollow * smooth(0.78, 0.5, abs(x) / (w * 0.5)) * smooth(0.9, 0.78, abs(z) / (l * 0.5)) : 0; return [x * k + fbm(x * 6, y * 6, z * 4 + seed, 3) * rough, y - d + fbm(x * 5 + seed, y * 5, z * 5, 3) * rough, z * e + fbm(x * 6, y * 6 + seed, z * 4, 2) * rough]; });

export const STUFF = {
  plank: { turn: [0.66, -0.86, 0], draw(s) {
    const L = 1.22, one = (o, x, y, z, t, seed, knots) => board(s, { ...PINE, ...o, knots }, 0.37, 0.115, L, [x, y, z], [0, t, 0], seed, [[-0.1, L / 2 - 0.09], [0.1, L / 2 - 0.09], [-0.1, 0.09 - L / 2], [0.1, 0.09 - L / 2]]);
    one({}, -0.2, 0, 0.03, 0.02, 1, [[0.05, 0.22, 0.05]]); one({}, 0.2, 0, -0.03, -0.02, 6, [[-0.07, -0.3, 0.04]]); one({ light: 0xc58248 }, 0.0, 0.12, 0.0, E + 0.05, 4, [[0.05, 0.4, 0.045]]); one({ light: 0xdca068 }, 0.02, 0.24, 0.03, 0.22, 3, [[0.06, 0.24, 0.05], [-0.07, -0.26, 0.036]]);
  } },
  // White bark was left on the edges of these.
  birchplank: { turn: [0.66, -0.86, 0], expose: 0.92, draw(s) {
    const L = 1.22, BARK = { shade(S, x, y, z) { set(S, lin(0xf2efe8)); S.rough = 0.7; const n = fbm(x * 3, y * 3, z * 9, 3), t = noise(y * 7 + 3, z * 14, x * 3); if (t > 0.26 || n > 0.42) set(S, lin(0x1c1917)); else if (n > 0.2) blend(S, lin(0xd9a878), 0.5); if (S.first) blend(S, lin(0x100d0a), S.dirt * 0.7); } };
    const one = (x, y, z, t, seed) => { board(s, BIRCH, 0.38, 0.13, L, [x, y, z], [0, t, 0], seed); s.at([x, y, z], [0, t, 0], () => { for (const i of [-1, 1]) s.add(BARK, block(0.05, 0.142, L - 0.01, 0.014, 24, ([a, b, c]) => [a + fbm(c * 4, b * 5, seed + i, 2) * 0.022, b, c]), [i * 0.2, 0.0, 0]); }); };
    one(-0.235, 0, 0.03, 0.02, 2); one(0.235, 0, -0.03, -0.02, 5); one(0, 0.14, 0, E - 0.12, 7); one(0.0, 0.28, 0.0, 0.16, 9);
  } },
  // Heavy ones, with a leaf and acorns of their tree.
  oakplank: { turn: [0.66, -0.86, 0], expose: 1.1, draw(s) {
    const L = 1.22; board(s, OAK, 0.42, 0.19, L, [-0.225, 0, 0.03], [0, 0.03, 0], 1); board(s, { ...OAK, light: 0x966036 }, 0.42, 0.19, L, [0.225, 0, -0.03], [0, -0.03, 0], 6); board(s, { ...OAK, light: 0xa0683c }, 0.44, 0.18, L * 0.98, [0.0, 0.19, 0.0], [0, -0.2, 0], 11);
    oakLeaf(s, [0.2, 0.31, 0.46], [-E + 0.12, 0.75, 0], 0.82); acorn(s, [0.17, 0.39, 0.42], [1.3, 0.7, 0.0], 0.29); acorn(s, [0.03, 0.385, 0.5], [1.4, 2.0, 0.0], 0.27);
  } },
  // Smooth and red, with a red leaf.
  mapleplank: { turn: [0.66, -0.86, 0], draw(s) {
    const L = 1.22, one = (o, x, y, z, t, seed) => board(s, { ...MAPLE, ...o }, 0.38, 0.1, L, [x, y, z], [0, t, 0], seed);
    one({}, -0.21, 0, 0.0, 0.01, 2); one({ light: 0xd98a58 }, 0.21, 0, 0.02, -0.02, 4); one({}, 0.0, 0.105, 0.0, E - 0.03, 5); one({ light: 0xdc905c }, -0.2, 0.21, 0.0, 0.03, 8); one({ light: 0xd48450 }, 0.21, 0.21, -0.02, -0.02, 12);
    mapleLeaf(s, [-0.06, 0.29, 0.24], [-E + 0.1, 0.9, 0], 0.66);
  } },
  birchlog: { turn: [0.36, -0.66, 0], expose: 0.92, draw(s) {
    const A = lin(0xf0ede5), K = lin(0x1d1a18), O = lin(0xd8a070), bark = { shade(S, x, y, z) { set(S, A); S.rough = 0.65; const a = Math.atan2(y, x), t = noise(a * 2.2 + 4, z * 19, 1.5), n = fbm(cos(a) * 2, sin(a) * 2, z * 4, 3), eye = fbm(cos(a) * 2.5 + 7, sin(a) * 2.5, z * 3.1, 2); if (t > 0.36 && n > -0.25) set(S, K); else if (eye > 0.36) set(S, K); else { blend(S, O, clamp(n - 0.12) * 1.7); const k = 1 + noise(a * 3, z * 40, 2) * 0.12; S.r *= k; S.g *= k; S.b *= k; } if (S.first) blend(S, K, S.dirt * 0.8); } };
    logs(s, { bark, high: (a, z) => (noise(a * 2.2 + 4, z * 19, 1.5) > 0.36 ? -0.006 : 0.002), cut: { ...BIRCH, light: 0xf2cfa6, dark: 0xb47c4a, rings: 34 }, twine: 0xb58a50 });
  } },
  oaklog: { turn: [0.36, -0.66, 0], expose: 1.1, draw(s) {
    const A = lin(0x3e2c1e), B = lin(0x7a6148), M = lin(0x5d7030), bark = { shade(S, x, y, z) { const a = Math.atan2(y, x), k = furrow(a, z, 3.4, 1.5); set(S, B); blend(S, A, k * 1.25); const n = fbm(x * 5, y * 5, z * 5, 3); if (n > 0.16) blend(S, M, (n - 0.16) * 2.6 * (1 - k)); const g = 1 + noise(x * 40, y * 40, z * 26) * 0.4; S.r *= g; S.g *= g; S.b *= g; S.rough = 0.95; if (S.first) { blend(S, lin(0xa58c6c), S.wear * 0.35); blend(S, lin(0x0c0805), S.dirt * 0.9); } } };
    logs(s, { bark, high: (a, z) => -furrow(a, z, 3.4, 1.5) * 0.034 + noise(cos(a) * 14, sin(a) * 14, z * 10) * 0.006, cut: { ...OAK, light: 0xc08a4c, dark: 0x643410, rings: 40 }, twine: 0 });
    oakLeaf(s, [0.12, 0.44, 0.62], [-0.8, 0.35, -0.72], 0.74, 0x3f7a22, 0x7a8a22); acorn(s, [0.18, 0.34, 0.74], [0.2, 0.2, 0.35], 0.33); acorn(s, [0.36, 0.3, 0.7], [0.3, 0.8, -0.5], 0.3);
  } },
  maplelog: { turn: [0.36, -0.66, 0], draw(s) {
    const A = lin(0x6a5a4e), B = lin(0xa39280), bark = { shade(S, x, y, z) { const a = Math.atan2(y, x), k = furrow(a, z, 5.5, 0.9); set(S, B); blend(S, A, k * 1.3); const g = 1 + noise(x * 40, y * 40, z * 20) * 0.35 + fbm(x * 4, y * 4, z * 4, 2) * 0.3; S.r *= g; S.g *= g; S.b *= g; S.rough = 0.95; if (S.first) { blend(S, lin(0xcabba6), S.wear * 0.3); blend(S, lin(0x0c0805), S.dirt * 0.9); } } };
    logs(s, { bark, high: (a, z) => -furrow(a, z, 5.5, 0.9) * 0.02 + noise(cos(a) * 16, sin(a) * 16, z * 9) * 0.004, cut: { ...MAPLE, light: 0xeab888, dark: 0xa45c2c, late: 0xc07a48, rings: 34, curl: 0 }, twine: 0 });
    mapleLeaf(s, [0.26, 0.4, 0.55], [-0.5, 0.3, -0.35], 0.72); mapleLeaf(s, [-0.42, 0.2, 0.75], [-0.25, -0.2, 0.7], 0.42);
  } },

  // Green crusts and bare red metal in brown stone.
  copper: { turn: [0.34, -0.45, 0], draw(s) {
    const G = [lin(0x1f8f74), lin(0x3fc4a0), lin(0x0f5a4c)], N = [lin(0x4a3a30), lin(0x7a604c)], K = lin(0xe08a58);
    heap(s, (q) => stone({ grain: 0.7, tell(S, x, y, z, n) { const v = fbm(x * 2.4 + q, y * 2.4, z * 2.4, 4), fine = noise(x * 22, y * 22, z * 22); set(S, N[0]); blend(S, N[1], clamp(0.5 + n + fine * 0.5)); if (abs(v) < 0.075 && n > -0.3) { set(S, K); S.metal = 1; S.rough = 0.3; S.amp *= 0.5; if (fine > 0.35) blend(S, lin(0x5a2a18), 0.7); } else if (v > 0.075) { const t = clamp(0.5 + fine * 0.6 + n); set(S, G[2]); blend(S, G[0], t * 1.6); blend(S, G[1], (t - 0.45) * 1.5); S.rough = 0.6; } } }), PILE);
  } },
  // Black, with edges as sharp and shining as glass.
  coal: { turn: [0.36, -0.4, 0], expose: 0.95, draw(s) {
    const m = { shade(S, x, y, z) {
      cells(x * 4.4, y * 4.4, z * 4.4); const t = C.id, rim = C.b - C.a, n = fbm(x * 9, y * 9, z * 9, 3);
      set(S, lin(0x17181b)); blend(S, lin(0x2e3037), clamp(n + 0.2)); S.coat = t > 0.5 ? 0.45 : 0.08; S.rough = t > 0.5 ? 0.35 : 0.85;
      S.bump = (a, b, c) => { cells(a * 4.4, b * 4.4, c * 4.4); return (C.id - 0.5) * (a * 1.9 + b * 1.3 - c * 1.7) + fbm(a * 26, b * 26, c * 26, 2) * 0.014; }; S.amp = 0.5;
      if (S.first) { if (S.wear) blend(S, lin(0x8a93a6), 0.45); if (rim < 0.05) { blend(S, lin(0x060607), 0.8); S.coat = 0; } blend(S, lin(0x040404), S.dirt * 0.85); }
    } };
    heap(s, m, [[-0.12, 0.38, -0.12, 0.45, 21, 0.2], [0.38, 0.25, 0.18, 0.35, 22, 1.1], [-0.48, 0.18, 0.3, 0.25, 23, 2.0], [0.05, 0.13, 0.5, 0.18, 24, 0.5], [0.5, 0.09, 0.56, 0.12, 25, 1.5]], { planes: 13, sharp: 60, rough: 0.04, fine: 0.006 });
  } },
  // Heavy cubes that have grown into each other.
  lead: { turn: [0.44, -0.6, 0], draw(s) {
    const L = metal({ hex: 0x8e98a8, rough: 0.27, shine: 0xe4ecf6, smudge: 0.22, dirty: 0.85, brush: [40, 6, 40], lines: 0.12, grime: 0x10131a }), d = dice(17);
    heap(s, stone({ tell(S, x, y, z, n) { set(S, lin(0x4a4a50)); blend(S, lin(0x77767c), clamp(0.5 + n + noise(x * 24, y * 24, z * 24) * 0.5)); } }), [[-0.05, 0.2, 0, 0.42, 31, 0], [0.42, 0.14, 0.22, 0.24, 32, 1], [-0.48, 0.13, 0.22, 0.22, 33, 2]], { long: [1.25, 0.62, 1.05] });
    const cube = (x, y, z, k, t) => s.at([x, y, z], [t[0], t[1], t[2]], () => { s.add(L, block(k, k, k, 0.012, 16)); if (k > 0.2) { s.add(L, block(k * 0.72, 0.03, k * 0.72, 0.008, 8), [k * 0.05, k / 2 + 0.008, -k * 0.04]); s.add(L, block(k * 0.6, k * 0.62, 0.03, 0.008, 8), [-k * 0.06, k * 0.04, k / 2 + 0.008]); } });
    cube(-0.1, 0.5, -0.08, 0.58, [0.1, 0.25, 0.08]); cube(0.36, 0.36, 0.08, 0.42, [0.28, 0.95, -0.2]); cube(-0.46, 0.3, 0.14, 0.34, [-0.1, 0.1, 0.35]); cube(0.02, 0.24, 0.4, 0.3, [0.4, 0.2, 0.25]);
    for (let i = 0; i < 6; i++) cube(d() * 1.2 - 0.6, 0.2 + d() * 0.1, 0.2 + d() * 0.34, 0.08 + d() * 0.09, [d() * 2, d() * 2, d()]);
  } },
  // Yellow crystals, like frozen light.
  sulfur: { turn: [0.36, -0.4, 0], draw(s) {
    const Y = crystal({ hex: 0xffe838, deep: 0xc88a08, glint: 0xffffd8, glowing: 0.12, rough: 0.2 }), d = dice(29);
    heap(s, stone({ tell(S, x, y, z, n) { set(S, lin(0xa89454)); blend(S, lin(0xf0d040), clamp(0.55 + n * 1.6 + noise(x * 20, y * 20, z * 20) * 0.5)); } }), [[-0.04, 0.2, -0.05, 0.42, 41, 0], [0.42, 0.13, 0.24, 0.23, 42, 1], [-0.5, 0.12, 0.2, 0.21, 43, 2]], { long: [1.2, 0.7, 1.05] });
    // Short and blunt, pointed on both ends.
    const gem = (x, y, z, r, h, t) => s.at([x, y, z], t, () => { s.add(Y, shard(r, h, { tip: 0.62, sides: 4, seed: Math.round(x * 90 + 50) })); });
    for (const [x, y, z, r, h, a, b] of [[-0.1, 0.32, -0.05, 0.27, 0.66, 0.05, 0.1], [0.26, 0.28, 0.02, 0.22, 0.52, 0.3, -0.5], [-0.42, 0.22, 0.05, 0.2, 0.48, 0.2, 0.55], [0.08, 0.2, 0.3, 0.19, 0.42, 0.6, -0.1], [-0.24, 0.16, 0.34, 0.15, 0.33, 0.6, 0.35], [0.46, 0.14, 0.26, 0.13, 0.3, 0.3, -0.6]]) gem(x, y, z, r, h, [a, d() * 1.5, b]);
    for (let i = 0; i < 12; i++) gem(d() * 1.15 - 0.58, 0.14 + d() * 0.1, 0.08 + d() * 0.42, 0.05 + d() * 0.05, 0.13 + d() * 0.13, [d() * 0.9, d() * 3, (d() - 0.5) * 1.2]);
  } },
  // Long blue needles out of dark stone.
  titan: { turn: [0.3, -0.35, 0], draw(s) {
    const B = crystal({ hex: 0x9fe2ff, deep: 0x2a6ea8, glowing: 0.13 }), d = dice(53);
    heap(s, stone({ tell(S, x, y, z, n) { set(S, lin(0x23252c)); blend(S, lin(0x4c505a), clamp(0.4 + n + noise(x * 24, y * 24, z * 24) * 0.6)); if (noise(x * 34, y * 34, z * 34) > 0.42) { set(S, lin(0xb8c8d8)); S.metal = 1; S.rough = 0.25; } } }), [[-0.05, 0.16, 0, 0.42, 51, 0], [0.42, 0.12, 0.2, 0.25, 52, 1], [-0.48, 0.12, 0.2, 0.24, 53, 2], [0.05, 0.09, 0.46, 0.16, 54, 1]], { long: [1.2, 0.66, 1.05] });
    for (const [x, y, z, r, h, a, b] of [[-0.05, 0.22, -0.06, 0.14, 0.98, 0.02, 0.04], [0.2, 0.2, 0.0, 0.115, 0.76, 0.12, -0.42], [-0.3, 0.2, 0.0, 0.12, 0.72, 0.1, 0.44], [0.08, 0.16, 0.2, 0.095, 0.55, 0.5, -0.16], [-0.18, 0.15, 0.22, 0.085, 0.46, 0.55, 0.3], [0.4, 0.14, 0.14, 0.075, 0.46, 0.3, -0.75], [-0.48, 0.12, 0.14, 0.075, 0.42, 0.25, 0.85]]) s.at([x, y, z], [a, d(), b], () => s.add(B, shard(r, h, { tip: 0.26, seed: Math.round(x * 100 + 70), tilt: 0.4 })));
    for (let i = 0; i < 9; i++) s.at([d() - 0.5, 0.18 + d() * 0.06, 0.1 + d() * 0.36], [0.2 + d() * 0.7, d() * 3, (d() - 0.5) * 1.6], () => s.add(B, shard(0.03 + d() * 0.03, 0.14 + d() * 0.18, { seed: i + 3 })));
  } },

  // Iron: rough loaves out of sand, brown where they got wet.
  ingot: { turn: [0.56, -0.72, 0], draw(s) { const m = metal({ hex: 0x74777a, rough: 0.42, cast: 0.2, grain: 34, rust: 0.26, shine: 0xe2e4e5 }), g = (q) => loaf(0.44, 0.27, 1.2, { seed: q, rough: 0.012, hollow: 0.05, r: 0.045 }); s.add(m, g(1), [-0.25, 0, 0.04], 1, [0, 0.04, 0]); s.add(m, g(5), [0.25, 0, -0.04], 1, [0, -0.03, 0]); s.add(m, g(9), [0.0, 0.25, 0.02], 1, [0, 0.1, 0]); } },
  // Copper: shining, with green in its corners.
  copperbar: { turn: [0.56, -0.72, 0], draw(s) {
    const V1 = lin(0x4fae94), m = metal({ hex: 0xe2824c, shine: 0xffd0a8, rough: 0.2, grime: 0x3c1a0c, smudge: 0.2, lines: 0.03, cast: 0.05, grain: 16, tint(S, x, y, z) { if (!S.first) return; const n = fbm(x * 4, y * 4, z * 4 + 2, 3) + S.dirt * 0.34; if (n > 0.42) { blend(S, V1, clamp((n - 0.42) * 5)); if (n > 0.52) { S.metal = 0; S.rough = 0.8; } } } }), g = (q) => loaf(0.44, 0.22, 1.12, { seed: q, rough: 0.008, hollow: 0.0, r: 0.028, thin: 0.66 });
    const one = (at, t, q) => s.at(at, [0, t, 0], () => { s.add(m, g(q)); s.add(m, block(0.2, 0.02, 0.5, 0.009, 14), [0, 0.112, 0]); });
    for (const x of [-0.46, 0, 0.46]) one([x, 0, x * 0.03], x * 0.05, 1 + x); one([-0.23, 0.225, 0.01], 0.02, 4); one([0.23, 0.225, -0.01], -0.03, 6); one([0.0, 0.45, 0.0], 0.05, 8);
  } },
  // Steel: long bars with sharp edges, sawn off and laid across each other.
  steel: { turn: [0.6, -0.66, 0], draw(s) {
    const m = metal({ hex: 0xa9bfd4, shine: 0xffffff, rough: 0.17, smudge: 0.12, brush: [60, 60, 3], lines: 0.012, grime: 0x0e1218, dirty: 0.9 }), CUT = metal({ hex: 0xc4d2de, rough: 0.3, brush: [4, 90, 90], lines: 0.22 }), bar = (at, turn) => s.at(at, turn, () => { s.add(m, box(0.25, 0.25, 1.42, 0.02)); for (const e of [-1, 1]) s.add(CUT, box(0.222, 0.222, 0.012, 0.005), [0, 0, e * 0.709]); });
    bar([-0.36, 0, 0], [0, 0, 0]); bar([-0.03, 0, 0.03], [0, 0.02, 0]); bar([0.31, 0, -0.03], [0, -0.02, 0]); bar([-0.02, 0.255, 0.22], [0, E + 0.05, 0]); bar([-0.02, 0.255, -0.2], [0, E - 0.08, 0]);
  } },
  // Titanium: one great bar, blue, violet and gold from the heat.
  titanbar: { turn: [0.6, -0.74, 0], draw(s) {
    const K = [0xbfd4e4, 0x7fb4ee, 0x4f7ff0, 0x8a62e6, 0xd070b8, 0xf0b860, 0xe8dcc0].map(lin), m = metal({ hex: 0xc8d2da, rough: 0.16, smudge: 0.1, lines: 0.03, brush: [70, 70, 6], grime: 0x101420, tint(S, x, y, z) { const t = clamp((z + 0.62 + x * 0.35 + fbm(x * 2, y * 2, z * 2, 2) * 0.35) / 1.24) * 5.99, i = Math.floor(t); set(S, K[i]); blend(S, K[i + 1], t - i); } }), MARK = metal({ hex: 0xf2f6fa, rough: 0.1 });
    s.add(m, loaf(0.66, 0.36, 1.24, { r: 0.05, hollow: 0, thin: 0.7 }));
    // Ti, its sign, stands out on the top.
    s.at([0, 0.18, 0.04], [0, E, 0], () => { s.add(MARK, block(0.27, 0.036, 0.06, 0.012, 10), [-0.1, 0, -0.12]); s.add(MARK, block(0.065, 0.036, 0.27, 0.012, 10), [-0.1, 0, 0.0]); s.add(MARK, block(0.058, 0.036, 0.17, 0.012, 10), [0.12, 0, 0.05]); s.add(MARK, drum(0.036, 0.036, { n: 32, edge: 0.01 }), [0.12, 0, -0.1]); });
  } },

  // A sheet with raised grains, as on the step of a lorry.
  plate: { turn: [0.74, -0.7, 0], draw(s) {
    const m = metal({ hex: 0xb2bcc2, rough: 0.24, rust: 0.05, brush: [60, 60, 8] }), d = dice(4), grain = new T.SphereGeometry(1, 14, 8);
    const sheet = (at, turn, top) => s.at(at, turn, () => {
      s.add(m, block(1.3, 0.055, 1.02, 0.012, 34, ([x, y, z]) => [x, y + 0.02 * fbm(x * 2, z * 2, at[1] * 9, 2), z]));
      if (top) for (let i = 0; i < 9; i++) for (let j = 0; j < 7; j++) { const x = (i - 4) * 0.142, z = (j - 3) * 0.142, f = (i + j) % 2 ? 1 : -1; s.add(m, grain, [x, 0.03 + 0.02 * fbm(x * 2, z * 2, at[1] * 9, 2), z], [0.075, 0.026, 0.02], [0, (f * PI) / 4, 0]); }
      for (const [x, z] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) s.add(dull({ hex: 0x0c0c0c }), drum(0.03, 0.062, { n: 24 }), [x * 0.59, 0, z * 0.455]);
    });
    sheet([0.05, 0, -0.03], [0, -0.1, 0], false); sheet([-0.03, 0.075, 0.02], [0, 0.04, 0], false); sheet([0, 0.15, 0], [0, -0.03 + d() * 0.01, 0], true);
  } },
  // As thick as a hand, painted, bolted, and it has been hit.
  armorplate: { turn: [0.62, -0.62, 0], draw(s) {
    const m = paint({ hex: 0x55603c, chips: 0.72, under: 0xaab2b8, coat: 0.35, rough: 0.5, grain: 0.12 }), form = [[-0.68, -0.42], [-0.56, -0.54], [0.56, -0.54], [0.68, -0.42], [0.68, 0.42], [0.56, 0.54], [-0.56, 0.54], [-0.68, 0.42]];
    s.add(m, slab(form, 0.2, { edge: 0.035 }), [0.03, 0, -0.03], 1, [-E, 0.05, 0]); s.add(m, slab(form.map(([x, y]) => [x * 0.86, y * 0.84]), 0.13, { edge: 0.035 }), [0, 0.16, 0], 1, [-E, 0.02, 0]);
    for (const [x, z] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) s.at([x * 0.47, 0.235, z * 0.34], [0, x + z, 0], () => { s.add(STEEL, hoop(0.02, 0.095, 0.022, { edge: 0.006 })); s.add(BRIGHT, hex(0.07, 0.065), [0, 0.035, 0]); });
    for (const [x, z, r] of [[0.1, 0.06, 0.1], [-0.17, -0.12, 0.07]]) { s.add(BRIGHT, lathe([[0.002, 0.012], [r * 0.5, 0.008], [r * 0.8, 0.026], [r, 0.03], [r * 1.12, 0.008]], { edge: 0.01, n: 48 }), [x, 0.224, z]); s.add(DARK, drum(r * 0.45, 0.012, { n: 30 }), [x, 0.236, z]); }
  } },
  // The skin of an aeroplane: bent, a window in it, a blue stripe, rows of rivets, torn off on one side.
  dural: { turn: [0.16, -0.56, 0.1], draw(s) {
    const R = 1.0, A = 0.66, L = 0.72, BLUE = lin(0x1f5fae), GREEN = paint({ hex: 0x9aa838, chips: 0.4, coat: 0.2 }), base = metal({ hex: 0xd6dbdf, rough: 0.2, smudge: 0.2, brush: [8, 80, 80], lines: 0.05 }), OUT = { shade(S, x, y, z) { base.shade(S, x, y, z); const a = y - 0.02; if (abs(a) < 0.15 || abs(a + 0.24) < 0.03) { if (S.first && (S.wear || fbm(x * 9, y * 9, z * 9, 3) > 0.42)) return; set(S, BLUE); S.metal = 0; S.coat = 0.9; S.rough = 0.35; if (S.first) blend(S, [0.02, 0.02, 0.02], S.dirt * 0.7); } } };
    const at = (x, a, h) => [x, sin(a) * (R + h), cos(a) * (R + h) - R], torn = (v) => 0.16 * fbm(v * 5 + 3, 2, 0, 3), X = (u, v) => (u * 2 - 1) * L + (u > 0.75 ? torn(v * 2) * (u - 0.75) * 4 : 0), hole = (x, a) => (abs(x + 0.08) / 0.19) ** 4 + (abs(a - 0.05) / 0.25) ** 4 < 1, open = (g) => { const i = g.index.array, p = g.attributes.position, q = []; for (let k = 0; k < i.length; k += 3) { const x = (p.getX(i[k]) + p.getX(i[k + 1]) + p.getX(i[k + 2])) / 3, y = (p.getY(i[k]) + p.getY(i[k + 1]) + p.getY(i[k + 2])) / 3; if (!hole(x, Math.asin(y / R))) q.push(i[k], i[k + 1], i[k + 2]); } g.setIndex(q); return g; };
    for (const [m, h] of [[OUT, 0], [GREEN, -0.03]]) s.add(m, open(skin(150, 150, (u, v) => at(X(u, v), (v * 2 - 1) * A, h))));
    for (const v of [0, 1]) s.add(BRIGHT, skin(60, 2, (u, w) => at(X(u, v), (v * 2 - 1) * A, -0.03 * w))); for (const u of [0, 1]) s.add(BRIGHT, skin(2, 110, (w, v) => at(X(u, v), (v * 2 - 1) * A, -0.03 * w)));
    // The frame of the window with its own rivets.
    const round = (t, k) => { const c = cos(t), d = sin(t); return [-0.08 + Math.sign(c) * sqrt(abs(c)) * 0.19 * k, 0.05 + Math.sign(d) * sqrt(abs(d)) * 0.25 * k]; };
    s.add(metal({ hex: 0xe2e6e9, rough: 0.16 }), skin(160, 16, (u, v) => { const q = v * 2 * PI, [x, a] = round(u * 2 * PI, 1.02 * (1 + (cos(q) * 0.034) / 0.2)); return at(x, a, sin(q) * 0.024 + 0.002); }, { ring: true, round: true }));
    const rivet = (x, a) => { if (!hole(x, a)) s.at(at(x, a, 0.001), [E - a, 0, 0], () => s.add(base, ball(0.019, 14), [0, 0, 0], [1, 0.5, 1])); };
    for (let i = 0; i < 20; i++) rivet(...round((i / 20) * 2 * PI, 1.36)); for (const x of [-0.66, -0.36, 0.22, 0.52]) for (let i = 0; i < 15; i++) rivet(x, -0.61 + i * 0.087); for (const a of [-0.6, -0.36, 0.45, 0.61]) for (let i = 0; i < 14; i++) rivet(-0.64 + i * 0.093, a);
    s.add(DARK, skin(3, 60, (w, v) => at(0.37 + (w - 0.5) * 0.012, (v * 2 - 1) * A * 0.99, 0.003)));
    // What it was fastened to stands behind it.
    for (const a of [-0.36, 0.45]) s.add(GREEN, box(L * 1.8, 0.05, 0.09, 0.012), at(-0.06, a, -0.07), 1, [-a, 0, 0]);
  } },

  // Coloured sheets with the three arrows.
  plastic: { turn: [0.72, -0.62, 0], draw(s) {
    const sheet = (h, at, turn) => s.add(smoothly({ hex: h, rough: 0.22, coat: 1, dirty: 0.5, wear: 0xffffff, worn: 0.35 }), block(1.16, 0.12, 0.86, 0.045, 26), at, 1, turn);
    sheet(0xf06a1e, [0.05, 0, -0.02], [0, 0.2, 0]); sheet(0xf2f0ea, [-0.03, 0.125, 0.02], [0, -0.12, 0]); sheet(0x1f86d8, [0.02, 0.25, 0], [0, 0.06, 0]);
    const W = smoothly({ hex: 0xffffff, coat: 0.8, dirty: 0.2 });
    s.at([0.02, 0.312, 0.0], [-E, 0.06, 0], () => { for (let i = 0; i < 3; i++) s.at([0, 0, 0], [0, 0, (i * 2 * PI) / 3], () => { s.add(W, slab([[-0.24, -0.185], [0.02, -0.185], [0.02, -0.235], [0.13, -0.135], [0.02, -0.035], [0.02, -0.085], [-0.185, -0.085]], 0.02, { edge: 0.006 })); s.add(W, slab([[-0.24, -0.185], [-0.185, -0.085], [-0.225, -0.015], [-0.31, -0.065]], 0.02, { edge: 0.006 })); }); });
  } },
  // A roll of golden weave with a black edge.
  kevlar: { turn: [0.44, -0.66, 0], draw(s) {
    const A = lin(0xe8b63a), B = lin(0xa87414), K = lin(0x1e1f20), m = { shade(S, u, v) { const x = u, y = v, a = Math.floor(x), b = Math.floor(y), up = (((a + b) % 4) + 4) % 4 < 2, f = up ? x - a : y - b, g = up ? y - b : x - a, k = 1 - abs(f - 0.5) * 1.3; set(S, B); blend(S, A, k * (up ? 1 : 0.72) * (0.8 + 0.2 * sin(g * PI))); const n = 1 + fbm(x * 0.1, y * 0.1, 1, 3) * 0.35; S.r *= n; S.g *= n; S.b *= n; S.rough = 0.42; S.coat = 0.35; if (abs(y - 24) > 22.4) blend(S, K, 0.9); if (S.first) blend(S, lin(0x1a0e04), S.dirt * 0.8); } };
    // First the roll, then the free end that lies in front of it.
    const L = 0.56, w = 4.2 * 2 * PI, roll = (u) => { if (u < 0.78) { const a = -E - (1 - u / 0.78) * w, r = 0.12 + ((u / 0.78) * w * 0.036) / (2 * PI) * 1.25; return [cos(a) * r, sin(a) * r]; } const r = 0.12 + (w * 0.036 * 1.25) / (2 * PI), t = (u - 0.78) / 0.22; return [t * 0.72, -r + 0.03 * sin(t * PI * 1.6) * t]; };
    for (const d of [0, 1]) s.add(m, skin(900, 48, (u, v) => { const p = roll(u), q = roll(min(1, u + 0.001)), dx = q[0] - p[0], dy = q[1] - p[1], l = hypot(dx, dy) || 1; return [p[0] - (dy / l) * d * 0.016, p[1] + (dx / l) * d * 0.016, (v * 2 - 1) * L]; }), [0, 0, 0], 1, [0, 0, 0], { uv: [150, 48] });
  } },

  // Copper windings behind ribs, a shaft that turns.
  motor: { turn: [0.36, 0.72, 0], draw(s) {
    const BLUE = paint({ hex: 0x2f78b4, chips: 0.5 }), lie = [E, 0, 0], N = 24, pts = [];
    for (let i = 0; i < N; i++) for (const [t, r] of [[-0.3, 0.4], [-0.2, 0.49], [0.2, 0.49], [0.3, 0.4]]) { const a = ((i + t) / N) * 2 * PI; pts.push([cos(a) * r, sin(a) * r]); }
    s.add(BLUE, slab(pts, 0.78, { edge: 0.012, holes: [[0, 0, 0.33]] })); s.add(BLUE, hoop(0.3, 0.5, 0.1, { edge: 0.02 }), [0, 0, 0.36], 1, lie); s.add(BLUE, drum(0.5, 0.12, { edge: 0.03 }), [0, 0, -0.42], 1, lie);
    // The open front: coils of copper between the arms of the shield.
    const COIL = metal({ hex: 0xe07a3c, shine: 0xffc79a, rough: 0.26, grime: 0x2c0e04 });
    for (let i = 0; i < 9; i++) { const a = (i / 9) * 2 * PI; s.at([cos(a) * 0.235, sin(a) * 0.235, 0.36], [0, 0, a], () => { for (let k = 0; k < 5; k++) s.add(COIL, torus(0.05 + k * 0.001, 0.0125, 36, 10), [0, 0, 0.055 - k * 0.022], [0.95, 1.45, 1]); }); }
    s.add(metal({ hex: 0x3c4044, rough: 0.5 }), drum(0.17, 0.1, { edge: 0.01 }), [0, 0, 0.36], 1, lie);
    for (let i = 0; i < 3; i++) { const a = (i / 3) * 2 * PI + 0.52; s.add(BLUE, box(0.09, 0.34, 0.05, 0.015), [cos(a) * 0.24, sin(a) * 0.24, 0.43], 1, [0, 0, a - E]); }
    s.add(BLUE, hoop(0.075, 0.15, 0.09, { edge: 0.014 }), [0, 0, 0.44], 1, lie); s.add(BRIGHT, drum(0.066, 0.5, { edge: 0.014 }), [0, 0, 0.58], 1, lie); s.add(BRASS, box(0.034, 0.03, 0.2, 0.006), [0, 0.066, 0.7]);
    // The box for the wires, the feet.
    s.add(paint({ hex: 0x25608f }), box(0.34, 0.17, 0.36, 0.03), [0, 0.55, -0.05]); for (const [x, z] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) s.add(BRIGHT, hex(0.026, 0.03), [x * 0.125, 0.64, -0.05 + z * 0.135]);
    for (const x of [-1, 1]) s.add(BLUE, box(0.26, 0.07, 0.62, 0.02), [x * 0.36, -0.49, -0.02]); s.add(smoothly({ hex: 0x17181a }), pipe([[0.17, 0.55, -0.05], [0.3, 0.56, -0.05], [0.46, 0.44, -0.04], [0.54, 0.2, -0.02]], 0.04, { n: 50 }));
  } },
  // The engine of a saw: orange, a fan behind bars, fins, a plug, a silencer.
  engine: { turn: [0.36, -0.62, 0], draw(s) {
    const O = smoothly({ hex: 0xee6418, coat: 0.9, wear: 0xffc090, dirty: 0.7 }), K = smoothly({ hex: 0x232527, rough: 0.5, coat: 0.3 });
    s.add(O, block(0.86, 0.6, 0.42, 0.1, 30, ([x, y, z]) => [x * (1 - (y + 0.3) * 0.16), y, z]), [-0.06, 0, 0.12]); s.add(K, block(0.94, 0.14, 0.56, 0.05, 16), [-0.02, -0.33, 0.04]);
    // The starter with its slots and the pull cord.
    s.add(K, drum(0.255, 0.05, { edge: 0.016 }), [-0.09, 0.0, 0.335], 1, [E, 0, 0]); for (let i = 0; i < 12; i++) { const a = (i / 12) * 2 * PI; s.add(O, box(0.03, 0.15, 0.05, 0.01), [-0.09 + cos(a) * 0.165, sin(a) * 0.165, 0.352], 1, [0, 0, a - E + 0.35]); } s.add(O, hoop(0.225, 0.275, 0.07, { edge: 0.014 }), [-0.09, 0, 0.345], 1, [E, 0, 0]); s.add(BRIGHT, drum(0.07, 0.07, { edge: 0.012 }), [-0.09, 0, 0.35], 1, [E, 0, 0]);
    s.add(K, box(0.25, 0.07, 0.08, 0.03), [-0.3, 0.37, 0.22], 1, [0, 0, 0.12]);
    // The cylinder.
    for (let i = 0; i < 6; i++) s.add(ALU, block(0.52 - (i > 3 ? (i - 3) * 0.05 : 0), 0.03, 0.44, 0.012, 10), [0.12, 0.33 + i * 0.064, -0.08]); s.add(ALU, drum(0.15, 0.42), [0.12, 0.46, -0.08]);
    s.at([0.12, 0.7, -0.08], [0, 0, -0.25], () => { s.add(BRIGHT, hex(0.07, 0.07), [0, 0.02, 0]); s.add(smoothly({ hex: 0xf2f0ea, coat: 1 }), drum(0.04, 0.12, { edge: 0.012 }), [0, 0.1, 0]); s.add(BRIGHT, drum(0.026, 0.05), [0, 0.18, 0]); });
    s.add(metal({ hex: 0x9a9da0, rough: 0.36, rust: 0.16 }), block(0.26, 0.32, 0.36, 0.045, 16), [0.52, 0.1, 0.04]); for (let i = 0; i < 4; i++) s.add(K, box(0.012, 0.026, 0.2, 0.004), [0.652, 0.0 + i * 0.062, 0.06]);
    s.add(BRIGHT, drum(0.05, 0.3, { edge: 0.012 }), [-0.09, 0, 0.45], 1, [E, 0, 0]);
  } },
  // A battery with a bolt of lightning.
  battery: { turn: [0.44, -0.55, 0], draw(s) {
    const K = smoothly({ hex: 0x26282c, rough: 0.42, coat: 0.5, wear: 0x7c8086, worn: 0.35 }), Y = smoothly({ hex: 0xf5bd1a, rough: 0.4, coat: 0.6, fade: 0.14, spots: 0.16 }), RED = smoothly({ hex: 0xd42a1c, coat: 1 }), BLUE = smoothly({ hex: 0x1f62c4, coat: 1 });
    s.add(K, block(1.16, 0.68, 0.62, 0.035, 20), [0, 0, 0]); s.add(K, block(1.22, 0.13, 0.68, 0.03, 16), [0, 0.36, 0]); s.add(K, block(1.2, 0.06, 0.66, 0.02, 12), [0, -0.33, 0]);
    for (let i = 0; i < 5; i++) s.add(K, box(0.03, 0.5, 0.03, 0.01), [0.585, -0.02, -0.22 + i * 0.11]);
    for (let i = 0; i < 6; i++) s.add(smoothly({ hex: 0x3a3d42, coat: 0.6 }), drum(0.055, 0.03, { edge: 0.01 }), [-0.36 + i * 0.145, 0.435, -0.16]);
    s.add(Y, box(0.98, 0.44, 0.02, 0.008), [0, -0.03, 0.312]); s.add(smoothly({ hex: 0x1b1c1f, coat: 0.6 }), slab([[0.07, 0.19], [-0.13, -0.03], [-0.015, -0.03], [-0.07, -0.19], [0.13, 0.04], [0.015, 0.04]], 0.014, { edge: 0.003 }), [0, -0.03, 0.326]);
    s.add(RED, box(0.13, 0.036, 0.012, 0.003), [-0.33, -0.03, 0.325]); s.add(RED, box(0.036, 0.13, 0.012, 0.003), [-0.33, -0.03, 0.325]); s.add(BLUE, box(0.13, 0.036, 0.012, 0.003), [0.33, -0.03, 0.325]);
    for (const [x, m] of [[-0.4, RED], [0.4, BLUE]]) { s.add(m, lathe([[0.075, 0], [0.115, 0], [0.115, 0.06], [0.075, 0.07]], { closed: true, edge: 0.01 }), [x, 0.42, 0.1]); s.add(BRIGHT, lathe([[0, 0], [0.072, 0], [0.06, 0.15], [0, 0.15]], { edge: 0.012 }), [x, 0.42, 0.1]); }
    s.add(rubber({ hex: 0x2c2e31, dust: 0.05 }), pipe([[-0.46, 0.4, -0.02], [-0.44, 0.5, -0.05], [0, 0.56, -0.06], [0.44, 0.5, -0.05], [0.46, 0.4, -0.02]].map(([x, y, z]) => [x, y, z - 0.0]), 0.03, { n: 60 }));
  } },

  // A barrel seen from its mouth, with the turns inside.
  tube: { turn: [0.36, -0.86, 0.12], expose: 1.35, draw(s) {
    const B = metal({ hex: 0x4f5a66, rough: 0.2, shine: 0xc8d2dc, smudge: 0.14, brush: [70, 70, 6], lines: 0.05, grime: 0x07090c }), lie = [E, 0, 0], L = 0.78;
    s.add(B, lathe([[0.07, L], [0.125, L], [0.135, L - 0.03], [0.135, L - 0.13], [0.112, L - 0.15], [0.115, 0.16], [0.15, -0.3], [0.155, -0.46], [0.2, -0.48], [0.2, -L + 0.12], [0.17, -L + 0.1], [0.17, -L], [0.07, -L]], { closed: true, edge: 0.012, n: 110 }), [0, 0, 0], 1, lie);
    // Four lands wind along the bore.
    s.add(metal({ hex: 0x8a949c, rough: 0.18 }), skin(96, 90, (u, v) => { const a = u * 2 * PI, q = a * 5 + v * 7, r = 0.071 - 0.013 * smooth(-0.15, 0.25, sin(q)); return [cos(a) * r, sin(a) * r, L - 0.004 - v * 0.9]; }, { ring: true }));
    s.add(STEEL, thread(0.18, 0.1, 0.026, 0.012), [0, 0, -L - 0.09], 1, lie); s.add(DARK, drum(0.12, 0.06), [0, 0, -L - 0.09], 1, lie);
    // The sight on its ring.
    s.add(B, hoop(0.112, 0.15, 0.13, { edge: 0.012 }), [0, 0, L - 0.26], 1, lie); s.add(B, slab([[-0.09, 0], [0.07, 0], [0.02, 0.15], [-0.03, 0.15]], 0.035, { edge: 0.008 }), [0, 0.13, L - 0.26], 1, [0, -E, 0]);
    s.add(B, hoop(0.12, 0.165, 0.14, { edge: 0.012 }), [0, 0, 0.02], 1, lie); s.add(B, box(0.07, 0.09, 0.14, 0.02), [0, -0.18, 0.02]);
  } },
  // The bolt of a rifle: a polished cylinder, its lugs, and the handle with a ball.
  receiver: { turn: [0.42, -0.42, 0.42], draw(s) {
    const P = metal({ hex: 0xc4cad0, rough: 0.14, brush: [6, 80, 80], lines: 0.06, grime: 0x101215 }), lie = [0, 0, E], B = metal({ hex: 0x59636e, rough: 0.24, grime: 0x07090c });
    s.add(P, lathe([[0, -0.86], [0.03, -0.86], [0.1, -0.84], [0.13, -0.8], [0.135, 0.42], [0.12, 0.44], [0, 0.44]], { edge: 0.01 }), [0, 0, 0], 1, lie);
    // Grooves along it, an ejector, two lugs that lock.
    for (let i = 0; i < 7; i++) { const a = i * 0.898; s.add(B, box(0.62, 0.022, 0.02, 0.008), [0.12, sin(a) * 0.131, cos(a) * 0.131]); }
    for (const a of [-1, 1]) s.add(P, box(0.17, 0.075, 0.12, 0.016), [0.68, a * 0.145, 0]); s.add(B, box(0.74, 0.03, 0.055, 0.01), [0.38, 0.05, 0.128]); s.add(BRASS, drum(0.05, 0.02, { n: 40 }), [0.868, 0, 0], 1, lie);
    // The sleeve at the back and the handle.
    s.add(B, lathe([[0, 0.4], [0.165, 0.4], [0.18, 0.44], [0.18, 0.6], [0.15, 0.66], [0.15, 0.8], [0.09, 0.86], [0, 0.86]], { edge: 0.016 }), [0, 0, 0], 1, lie); for (let i = 0; i < 16; i++) { const a = (i / 16) * 2 * PI; s.add(B, box(0.12, 0.02, 0.02, 0.006), [-0.73, sin(a) * 0.152, cos(a) * 0.152]); }
    s.add(P, pipe([[-0.5, -0.02, 0.12], [-0.5, -0.1, 0.28], [-0.48, -0.26, 0.42], [-0.46, -0.44, 0.5]], 0.05, { n: 60 })); s.add(MIRROR, ball(0.115, 56), [-0.455, -0.51, 0.53]);
  } },
  spring: { turn: [0.34, -0.3, -0.5], draw(s) { const m = metal({ hex: 0xa8bccb, rough: 0.12, smudge: 0.1, grime: 0x0c1014 }); s.add(m, coil(0.34, 0.066, 6.2, 1.5, { squash: 1.05, m: 26 }), [0, -0.75, 0]); } },
  // Nails: some lie, some stand, one is bent.
  nails: { turn: [0.86, 0.1, 0], draw(s) {
    const m = metal({ hex: 0xb6bcc0, rough: 0.2, rust: 0.07 }), O = metal({ hex: 0x9a8f86, rough: 0.4, rust: 0.34 }), one = (q, l = 1.15, r = 0.031) => { s.add(q, lathe([[0, l], [0.105, l], [0.112, l - 0.012], [0.1, l - 0.034], [r * 1.3, l - 0.05], [r, l - 0.1], [r, 0.12], [0, 0]], { edge: 0.006, n: 40 })); for (let i = 0; i < 4; i++) s.add(q, torus(r, 0.004, 32, 6), [0, l - 0.12 - i * 0.022, 0], 1, [E, 0, 0]); };
    const d = dice(12), list = [[0.05, 0.05, 0.52], [0.9, 0.08, 0.5], [1.75, 0.1, 0.55], [2.6, 0.06, 0.5], [3.5, 0.12, 0.52], [4.35, 0.09, 0.5], [5.3, 0.13, 0.54]];
    list.forEach(([a, y, l], i) => s.at([-sin(a) * l * 0.95, y, -cos(a) * l * 0.95], [E - 0.06, a + (d() - 0.5) * 0.2, 0], () => one(i === 2 || i === 5 ? O : m)));
    s.at([-0.22, 0.2, 0.35], [E - 0.2, 2.35, 0], () => one(m)); s.at([0.3, 0.22, 0.42], [E - 0.25, -2.9, 0], () => one(m, 1.0));
  } },
  // A bolt with a real thread, its nut and a washer.
  bolts: { turn: [0.5, -0.5, 0], draw(s) {
    const Z = metal({ hex: 0xc2c6c4, rough: 0.2, grime: 0x14120c }), G = metal({ hex: 0xd2b878, shine: 0xfff0c8, rough: 0.22, grime: 0x2a1c08 });
    s.at([-0.52, 0.27, 0.18], [0.0, 0.42, -1.38], () => { s.add(Z, hex(0.31, 0.21, { edge: 0.028 })); s.add(Z, hoop(0.02, 0.255, 0.03, { edge: 0.008 }), [0, 0.112, 0]); s.add(Z, drum(0.135, 0.3), [0, 0.24, 0]); s.add(Z, thread(0.146, 0.78, 0.066, 0.034), [0, 0.38, 0]); s.add(Z, lathe([[0, 1.18], [0.09, 1.18], [0.12, 1.13]], { edge: 0.01 }), [0, 0, 0]); });
    s.at([0.36, 0.13, 0.52], [0.1, 0.3, 0.05], () => { s.add(G, hex(0.27, 0.22, { hole: 0.14, edge: 0.024 })); s.add(G, skin(72, 60, (u, v) => { const a = u * 2 * PI, y = v * 0.2 - 0.1, f = (((y / 0.05 - u) % 1) + 1) % 1, r = 0.142 - 0.024 * (1 - abs(f - 0.5) * 2); return [cos(a) * r, y, -sin(a) * r]; }, { ring: true })); });
    s.at([-0.26, 0.03, 0.74], [0.0, 0, 0], () => s.add(Z, hoop(0.125, 0.26, 0.04, { edge: 0.01 }))); s.at([0.42, 0.13, -0.3], [0.0, 0.7, 0], () => { s.add(Z, hex(0.24, 0.17, { edge: 0.022 })); s.add(Z, thread(0.115, 0.36, 0.06, 0.03), [0, 0.08, 0]); s.add(Z, drum(0.09, 0.02), [0, 0.44, 0]); });
  } },
  // Blue tape on its core, the end hangs down.
  tape: { turn: [0.3, -0.72, 0], draw(s) {
    const B = smoothly({ hex: 0x1d6fc8, rough: 0.2, coat: 1, dirty: 0.4 }), W = 0.2, lie = [E, 0, 0], SIDE = { shade(S, x, y, z) { B.shade(S, x, y, z); const r = hypot(x, y), k = 1 + 0.28 * sin(r * 420) + noise(x * 8, y * 8, 1) * 0.12; S.r *= k; S.g *= k; S.b *= k; S.coat *= 0.35; S.rough = 0.5; } };
    s.add(B, lathe([[0.56, -W + 0.004], [0.575, -W + 0.02], [0.575, W - 0.02], [0.56, W - 0.004]], { edge: 0.01, n: 160 }), [0, 0, 0], 1, lie);
    for (const z of [-1, 1]) s.add(SIDE, skin(160, 24, (u, v) => { const a = u * 2 * PI, r = 0.345 + v * 0.226; return [cos(a) * r, sin(a) * r, z * (W - 0.004 * sin(v * 20) - 0.004)]; }, { ring: true }));
    s.add(dull({ hex: 0xd2ae78, second: 0xb8925c, pale: 0xf0dcb4 }), hoop(0.29, 0.346, W * 2 + 0.03, { edge: 0.008, n: 120 }), [0, 0, 0], 1, lie);
    for (const d of [0, 0.012]) s.add(B, skin(60, 30, (u, v) => { const t = u * 0.62, b = -0.35, c = t * t * 0.62 + d; return [cos(b) * (0.578 + c) + sin(b) * t, sin(b) * (0.578 + c) - cos(b) * t, (v * 2 - 1) * W * 0.985 + (u > 0.985 ? 0.012 * sin(v * 60) : 0)]; }));
  } },

  // A pelt: fox red with a pale edge, hair by hair.
  hide: { turn: [1.0, 0.0, 0.12], draw(s) {
    const d = dice(77), half = [[0, 0.78], [0.1, 0.8], [0.17, 0.7], [0.2, 0.56], [0.36, 0.6], [0.54, 0.72], [0.62, 0.64], [0.52, 0.46], [0.4, 0.3], [0.4, 0.05], [0.43, -0.2], [0.55, -0.4], [0.66, -0.58], [0.58, -0.68], [0.42, -0.58], [0.28, -0.5], [0.12, -0.56], [0.07, -0.76], [0, -0.9]], pts = [...half, ...half.slice(1, -1).reverse().map(([x, y]) => [-x, y])], line = curve(pts.map(([x, y]) => [x * 1.12, y, 0]), true, 0.5).getPoints(220);
    const ray = (a) => { const dx = sin(a), dy = cos(a); let far = 0; for (let i = 0; i < line.length; i++) { const p = line[i], q = line[(i + 1) % line.length], ex = q.x - p.x, ey = q.y - p.y, k = dx * ey - dy * ex; if (abs(k) < 1e-9) continue; const t = (p.x * ey - p.y * ex) / k, u = (p.x * dy - p.y * dx) / k; if (t > 0 && u >= 0 && u <= 1) far = max(far, t); } return far; }, RAY = Array.from({ length: 721 }, (_, i) => ray((i / 720) * 2 * PI)), edge = (a) => { const f = ((((a / (2 * PI)) % 1) + 1) % 1) * 720, i = Math.floor(f); return RAY[i] + (RAY[min(720, i + 1)] - RAY[i]) * (f - i); };
    const rise = (x, y) => 0.05 * fbm(x * 2, y * 2, 5, 2) + 0.1 * Math.exp(-x * x * 9) - 0.05 * (x * x + y * y), place = (a, v) => { const r = edge(a) * v, x = sin(a) * r, y = cos(a) * r; return [x, rise(x, y), -y]; };
    s.add(dull({ hex: 0x6a3c1e }), skin(300, 20, (u, v) => place(u * 2 * PI, v), { ring: true }), [0, 0, 0]); s.add(dull({ hex: 0xe0c090, second: 0xc8a070 }), skin(300, 20, (u, v) => { const p = place(u * 2 * PI, v * 1.012); return [p[0], p[1] - 0.03, p[2]]; }, { ring: true }));
    // Hair lies from the neck to the tail and a little outwards.
    const n = 46000, pos = new Float32Array(n * 9), nor = new Float32Array(n * 9), uv = new Float32Array(n * 6);
    for (let i = 0; i < n; i++) {
      const a = d() * 2 * PI, v = sqrt(d()), p = place(a, v), x = p[0], z = p[2], l = 0.07 + d() * 0.05, w = 0.0042 + d() * 0.002, gx = x * 0.7 + (d() - 0.5) * 0.7, gz = 0.9 + (d() - 0.5) * 0.6, g = hypot(gx, gz), up = 0.3 + d() * 0.35, tx = (gx / g) * l, tz = (gz / g) * l, sx = (gz / g) * w, sz = (-gx / g) * w;
      pos.set([x - sx, p[1], z - sz, x + sx, p[1], z + sz, x + tx, p[1] + up * l, z + tz], i * 9); const N = V((d() - 0.5) * 1.1, 1, (d() - 0.5) * 1.1 - 0.2).normalize(); for (let k = 0; k < 3; k++) { nor.set([N.x, N.y, N.z], i * 9 + k * 3); uv.set([v, i], i * 6 + k * 2); }
    }
    const g = new T.BufferGeometry(); g.setAttribute("position", new T.BufferAttribute(pos, 3)); g.setAttribute("normal", new T.BufferAttribute(nor, 3)); g.setAttribute("uv", new T.BufferAttribute(uv, 2));
    const A = lin(0xb8622a), B = lin(0x7c3a18), W = lin(0xf0d8ae), K = lin(0x3a1c0e); s.add({ clean: true, shade(S, x, y, z) { const e = hypot(x, z) / edge(Math.atan2(x, -z)), t = noise(x * 90, z * 90, 3), n1 = fbm(x * 3, z * 3, 1, 2); set(S, A); blend(S, B, clamp(0.35 + n1 + t * 0.6)); blend(S, K, Math.exp(-x * x * 90) * 0.75); blend(S, W, smooth(0.76, 0.97, e + t * 0.05)); S.rough = 0.55; S.coat = 0.12; } }, g);
  } },
  // Dry stalks, tied in the middle.
  fiber: { turn: [0.3, -0.3, 0.42], draw(s) {
    const d = dice(31), F = [0xd8bc68, 0xb89c48, 0xe8d490, 0x98983e, 0xc8a850].map((h) => dull({ hex: h, fade: 0.3, grain: 0.1, coat: 0.25, rough: 0.6, dirty: 0.75 }));
    for (let i = 0; i < 230; i++) { const r = sqrt(d()) * 0.13, a = d() * 2 * PI, x = cos(a) * r, z = sin(a) * r, t = 0.72 + d() * 0.3, b = 0.62 + d() * 0.24, k = 2.3 + d() * 0.8, q = 1.9 + d() * 0.7, wx = (d() - 0.5) * 0.18, wz = (d() - 0.5) * 0.18; s.add(F[i % 5], pipe([[x * q + wx * 0.4, -b, z * q], [x * 1.25, -b * 0.45, z * 1.25], [x, -0.04, z], [x * 1.25, t * 0.4, z * 1.25], [x * k + wx, t, z * k + wz]], i % 4 ? 0.0095 : 0.014, { n: 26, m: 6 })); if (i % 7 === 0) s.add(F[2], ball(0.02, 10), [x * k + wx, t + 0.02, z * k + wz], [0.8, 2.2, 0.8]); }
    const TIE = dull({ hex: 0x9a6a34, second: 0x6a4420, fade: 0.3 }); for (let i = 0; i < 5; i++) s.add(TIE, torus(0.146, 0.02, 80, 12), [0, -0.085 + i * 0.036, 0], 1, [E + (i % 2 ? 0.07 : -0.06), 0, 0]); s.add(TIE, pipe([[0.12, 0, 0.1], [0.2, 0.02, 0.17], [0.24, -0.1, 0.2], [0.27, -0.26, 0.19]], 0.018, { n: 40, m: 10 })); s.add(TIE, pipe([[0.12, -0.02, 0.1], [0.17, -0.09, 0.19], [0.15, -0.22, 0.23]], 0.018, { n: 40, m: 10 }));
  } },
  // A little keg with iron hoops, black grains run out of it.
  powder: { turn: [0.44, -0.5, 0], draw(s) {
    const W = wood({ ...PINE, light: 0xc88a4c, dark: 0x8a5024, rings: 20 }), n = 16, d = dice(13), GRAIN = { shade(S, x, y, z) { set(S, lin(0x222326)); const t = noise(x * 60, y * 60, z * 60); blend(S, lin(0x4a4c52), clamp(t)); S.rough = 0.4; S.coat = 0.5; if (S.first) blend(S, [0.002, 0.002, 0.002], S.dirt * 0.6); } };
    const bow = (y) => 0.4 - 0.11 * (y / 0.52) ** 2 + 0.02;
    s.at([-0.12, 0.52, -0.1], [0, 0.2, 0], () => {
      for (let i = 0; i < n; i++) { const a0 = ((i + 0.03) / n) * 2 * PI, a1 = ((i + 0.97) / n) * 2 * PI; s.add(W, skin(10, 40, (u, v) => { const a = a0 + (a1 - a0) * u, y = (v * 2 - 1) * 0.52, r = bow(y) - (u < 0.05 || u > 0.95 ? 0.012 : 0); return [cos(a) * r, y, sin(a) * r]; })); }
      s.add(DARK, lathe([[0.27, -0.5], [0.3, -0.5], [0.39, 0], [0.305, 0.5], [0.27, 0.5]], { n: 80 }));
      s.add(W, hoop(0.255, 0.312, 0.05, { edge: 0.01, n: 90 }), [0, 0.51, 0]);
      for (const y of [-0.4, -0.2, 0.2, 0.4]) s.add(IRON, lathe([[bow(y - 0.035) - 0.004, y - 0.035], [bow(y - 0.035) + 0.014, y - 0.035], [bow(y + 0.035) + 0.014, y + 0.035], [bow(y + 0.035) - 0.004, y + 0.035]], { closed: true, edge: 0.006, n: 110 }));
      // Full to the rim.
      s.add(GRAIN, skin(80, 30, (u, v) => { const a = u * 2 * PI, r = v * 0.262; return [cos(a) * r, 0.49 + 0.075 * (1 - v * v) + noise(cos(a) * r * 40, sin(a) * r * 40, 1) * 0.012, sin(a) * r]; }, { ring: true }));
    });
    s.at([0.36, 0, 0.3], [0, 0, 0], () => { const H = (r) => 0.3 * (1 - r) ** 1.15; s.add(GRAIN, skin(120, 40, (u, v) => { const a = u * 2 * PI, r = v * (0.4 + 0.04 * sin(a * 3)); return [cos(a) * r, H(v) + noise(cos(a) * r * 40, sin(a) * r * 40, 7) * 0.014 * (1 - v * 0.6), sin(a) * r * 0.85]; }, { ring: true })); const bit = new T.IcosahedronGeometry(1, 0); for (let i = 0; i < 700; i++) { const a = d() * 2 * PI, v = sqrt(d()) * 1.12, r = v * 0.41, k = 0.009 + d() * 0.011; s.add(GRAIN, bit, [cos(a) * r, (v < 1 ? H(v) : 0) + k * 0.4, sin(a) * r * 0.85], [k, k * 0.8, k], [d() * 3, d() * 3, 0]); } });
  } },

  // A steak: fat around it, veins through it, a piece of bone.
  meat: { turn: [0.86, -0.25, 0.0], draw(s) { steak(s, false); } },
  roast: { turn: [0.86, -0.25, 0.0], draw(s) { steak(s, true); } },
  // A disc that cuts through bars: segments along the rim, an orange label.
  disc: { turn: [0.3, -0.62, 0], draw(s) {
    const n = 14, R = 0.64, D = metal({ hex: 0x9aa2a8, rough: 0.24, brush: [50, 50, 50] }), DIAMOND = metal({ hex: 0x6f7376, rough: 0.55, cast: 0.5, grain: 60 }), O = smoothly({ hex: 0xf0801c, rough: 0.4, coat: 0.6, spots: 0.2 }), shape = new T.Shape().absarc(0, 0, R - 0.05, 0, 2 * PI, false);
    shape.holes.push(new T.Path().absarc(0, 0, 0.085, 0, 2 * PI, true)); for (let i = 0; i < n; i++) { const a = ((i + 0.5) / n) * 2 * PI; shape.holes.push(new T.Path().absarc(cos(a) * (R - 0.15), sin(a) * (R - 0.15), 0.026, 0, 2 * PI, true)); }
    s.add(D, slab(shape, 0.04, { edge: 0.006, n: 90 })); for (let i = 0; i < n; i++) { const a0 = ((i + 0.55) / n) * 2 * PI, a1 = ((i + 1.45) / n) * 2 * PI, q = new T.Shape(); for (let k = 0; k <= 10; k++) { const a = a0 + ((a1 - a0) * k) / 10; k ? q.lineTo(cos(a) * R, sin(a) * R) : q.moveTo(cos(a) * R, sin(a) * R); } for (let k = 10; k >= 0; k--) { const a = a0 + ((a1 - a0) * k) / 10; q.lineTo(cos(a) * (R - 0.1), sin(a) * (R - 0.1)); } s.add(DIAMOND, slab(q, 0.07, { edge: 0.01 })); }
    s.add(O, hoop(0.15, 0.4, 0.052, { edge: 0.004, n: 110 }), [0, 0, 0], 1, [E, 0, 0]); s.add(smoothly({ hex: 0x17181a, coat: 0.5 }), hoop(0.335, 0.37, 0.056, { edge: 0.003, n: 110 }), [0, 0, 0], 1, [E, 0, 0]); s.add(BRIGHT, hoop(0.084, 0.15, 0.062, { edge: 0.01, n: 80 }), [0, 0, 0], 1, [E, 0, 0]);
    // An arrow shows which way it turns.
    const K = smoothly({ hex: 0x17181a, coat: 0.5 }); for (const o of [0, PI]) { s.add(K, skin(40, 2, (u, v) => { const a = o + 0.5 + u * 1.5, r = 0.235 + v * 0.035; return [cos(a) * r, sin(a) * r, 0.029]; })); s.at([cos(o + 2.0) * 0.252, sin(o + 2.0) * 0.252, 0.029], [0, 0, o + 2.0], () => s.add(K, slab([[-0.062, -0.005], [0.062, -0.005], [0, 0.11]], 0.006, { edge: 0.002 }))); }
  } },
  // Thick oak in straps of iron.
  beam: { turn: [0.42, -0.66, 0], expose: 1.1, draw(s) {
    const O = { ...OAK, light: 0x9c6c40 }, one = (x, y, z, seed) => { board(s, O, 0.44, 0.4, 1.66, [x, y, z], [0, 0, 0], seed); for (const q of [-0.55, 0.42]) { s.add(DARK, block(0.462, 0.422, 0.13, 0.012, 10), [x, y, z + q]); for (const u of [-0.12, 0.12]) { s.add(STEEL, ball(0.034, 24), [x + u, y + 0.21, z + q], [1, 0.62, 1]); s.add(STEEL, ball(0.034, 24), [x + 0.231, y + u, z + q], [0.62, 1, 1]); s.add(STEEL, ball(0.034, 24), [x - 0.231, y + u, z + q], [0.62, 1, 1]); } } };
    one(-0.24, 0, 0.05, 2); one(0.24, 0, -0.05, 5); one(0.0, 0.42, 0.02, 9);
  } },

  // ---------- what he finds in kitchens ----------
  // Beans: a tin that is still shut, beans on its label.
  can: { turn: [0.42, -0.4, 0], draw(s) {
    const TIN = metal({ hex: 0xc6cbce, rough: 0.2, dirty: 0.7 }), R = 0.44, BEAN = lin(0x8a2f18), A = lin(0xd8451c), Y = lin(0xf3c04a), W = lin(0xf6ead0), label = { shade(S, x, y, z) {
      const a = Math.atan2(x, z), u = a * R; set(S, A); S.rough = 0.5; S.coat = 0.5; if (abs(y) > 0.27) set(S, Y); if (abs(abs(y) - 0.27) < 0.012) set(S, W);
      // Three beans in a pale circle.
      const r = hypot(u, y); if (r < 0.215) set(S, W); if (abs(r - 0.215) < 0.012) set(S, Y);
      for (const [bx, by, t] of [[-0.07, 0.05, 0.5], [0.08, 0.04, -0.6], [0.0, -0.09, 0.1]]) { const p = (u - bx) * cos(t) + (y - by) * sin(t), q = -(u - bx) * sin(t) + (y - by) * cos(t) + p * p * 3.2; const d = hypot(p / 0.085, q / 0.05); if (d < 1) { set(S, BEAN); blend(S, lin(0xe08a60), max(0, 1 - hypot((p + 0.02) / 0.04, (q - 0.016) / 0.016))); } }
      if (!S.first) return; const n = fbm(x * 5, y * 5, z * 5, 3); if (n > 0.5 || (S.wear && n > 0.1)) blend(S, W, 0.6); blend(S, lin(0x2a1408), S.dirt * 0.5);
    } };
    s.add(TIN, lathe([[0, -0.52], [R - 0.02, -0.52], [R + 0.012, -0.505], [R + 0.012, -0.475], [R - 0.012, -0.46], [R - 0.012, 0.46], [R + 0.012, 0.475], [R + 0.012, 0.52], [R - 0.02, 0.525], [R - 0.03, 0.485], [0.3, 0.485], [0.28, 0.475], [0, 0.475]], { edge: 0.008, n: 130 }));
    s.add(label, new T.CylinderGeometry(R - 0.004, R - 0.004, 0.86, 130, 1, true));
    // The ring to pull.
    s.at([0.05, 0.505, 0.08], [0.1, 0.5, 0], () => { s.add(BRIGHT, torus(0.105, 0.017, 60, 12), [0, 0.006, 0.02], [1, 1, 1], [E, 0, 0]); s.add(BRIGHT, block(0.1, 0.02, 0.13, 0.009, 10), [0, 0.0, -0.13]); s.add(BRIGHT, ball(0.032, 24), [0, 0.012, -0.15], [1, 0.6, 1]); });
  } },
  // Stewed meat: a flat tin, cut open.
  stew: { turn: [0.66, -0.3, 0], draw(s) {
    const TIN = metal({ hex: 0xc6cbce, rough: 0.2, dirty: 0.6 }), R = 0.56, G = lin(0x4d6b3c), W = lin(0xefe4c4), K = lin(0xb03020), label = { shade(S, x, y, z) { const a = Math.atan2(x, z) * R; set(S, G); S.rough = 0.55; S.coat = 0.35; if (abs(y) < 0.085) set(S, W); if (abs(abs(y) - 0.115) < 0.01) set(S, W); if (abs(y) < 0.085) { const q = ((a + 0.42) / 0.3) % 1, t = q < 0 ? q + 1 : q, r = hypot((t - 0.5) * 0.3, y), b = Math.atan2(y, (t - 0.5) * 0.3), star = 0.062 * (0.62 + 0.38 * abs(((((b - E) / (2 * PI)) * 5) % 1 + 1) % 1 - 0.5) * 2); if (r < star) set(S, K); } if (!S.first) return; const n = fbm(x * 5, y * 5, z * 5, 3); if (n > 0.52 || (S.wear && n > 0.1)) blend(S, W, 0.5); blend(S, lin(0x14100a), S.dirt * 0.5); } };
    s.add(TIN, lathe([[0, -0.27], [R - 0.02, -0.27], [R + 0.012, -0.255], [R + 0.012, -0.225], [R - 0.012, -0.21], [R - 0.012, 0.21], [R + 0.012, 0.225], [R + 0.012, 0.265], [R - 0.012, 0.27], [R - 0.02, 0.2], [R - 0.024, 0], [0, 0]], { edge: 0.008, n: 130 })); s.add(label, new T.CylinderGeometry(R - 0.004, R - 0.004, 0.4, 130, 1, true));
    // Chunks of meat in their jelly.
    const MEAT = { shade(S, x, y, z) { const n = fbm(x * 7, y * 7, z * 7, 3), f = noise(x * 30, y * 9, z * 30); set(S, lin(0x8a4422)); blend(S, lin(0x54240f), clamp(0.4 + n * 1.5)); blend(S, lin(0xd8a070), max(0, f - 0.25) * 1.2); S.coat = 0.9; S.rough = 0.4; S.bump = (a, b, c) => fbm(a * 16, b * 16, c * 16, 3); S.amp = 0.02; if (S.first) blend(S, lin(0x1c0a04), S.dirt * 0.6); } }, d = dice(8);
    s.add(MEAT, skin(90, 30, (u, v) => { const a = u * 2 * PI, r = v * (R - 0.022); return [cos(a) * r, 0.12 + fbm(cos(a) * r * 5, sin(a) * r * 5, 2, 2) * 0.05, sin(a) * r]; }, { ring: true }));
    for (let i = 0; i < 18; i++) { const a = i * 2.4, r = sqrt((i + 0.5) / 18) * 0.44; s.add(MEAT, rock(0.095 + d() * 0.04, 60 + i, { n: 60, planes: 9, sharp: 12 }), [cos(a) * r, 0.135 + d() * 0.02, sin(a) * r], [1.25, 0.75, 1], [d() * 3, d() * 3, 0]); }
    s.add(smoothly({ hex: 0xf0e6cc, coat: 0.8 }), ball(0.045, 20), [0.12, 0.225, 0.12], [1.6, 0.5, 1]);
    // The lid is bent back, its edge is ragged from the opener.
    s.at([0, 0.26, -R + 0.01], [-1.32, 0, 0], () => s.add(smoothly({ hex: 0xb9bfc3, rough: 0.35, coat: 1, dirty: 0.3, wear: 0xffffff }), skin(150, 24, (u, v) => { const a = u * 2 * PI, r = v * (R - 0.035) * (1 + 0.012 * sin(a * 41) * smooth(0.9, 1, v)), y = v > 0.62 && v < 0.7 ? 0.012 : 0; return [cos(a) * r, y - 0.09 * (sin(a) * r / R) ** 2, sin(a) * r + (R - 0.03)]; }, { ring: true })));
  } },
  // Hard biscuits, stacked, with rows of holes.
  crackers: { turn: [0.6, -0.52, 0], draw(s) {
    const D = { shade(S, x, y, z) { const n = fbm(x * 5, y * 5, z * 5, 4), e = max(abs(x), abs(z)) / 0.5; set(S, lin(0xdca050)); blend(S, lin(0xa8641e), clamp(0.2 + n * 1.3 + smooth(0.78, 1.02, e) * 0.9)); blend(S, lin(0xf4d494), clamp(-n * 1.4)); S.rough = 0.85; S.bump = (a, b, c) => fbm(a * 34, b * 34, c * 34, 3); S.amp = 0.012; if (S.first) { if (S.wear) blend(S, lin(0xf2cc88), 0.35); blend(S, lin(0x3a1c08), S.dirt * 0.85); } } };
    const one = (at, turn, seed) => s.at(at, turn, () => { s.add(D, block(1, 0.1, 1, 0.035, 64, ([x, y, z]) => { const hole = (v) => (((v + 0.5) * 5) % 1) - 0.5, hx = hole(x), hz = hole(z), in1 = abs(x) < 0.47 && abs(z) < 0.47 ? max(0, 1 - hypot(hx, hz) * 5.5) : 0, wave = 0.02 * cos((abs(x) > abs(z) ? z : x) * 2 * PI * 7), k = 1 + (max(abs(x), abs(z)) > 0.46 ? wave : 0); return [x * k, y - Math.sign(y) * in1 * 0.04 + Math.sign(y) * 0.014 * cos(x * 3) * cos(z * 3) + fbm(x * 3, y, z * 3 + seed, 2) * 0.012, z * k]; })); });
    for (let i = 0; i < 5; i++) one([[0, 0.02, -0.03, 0.03, 0][i], i * 0.122, [0, -0.02, 0.02, 0, -0.02][i]], [0, [0.05, -0.06, 0.1, -0.02, 0.07][i], 0], i);
    one([0.16, 0.24, 0.62], [1.12, 0.12, 0], 9);
  } },
  // Chocolate, half out of its silver paper.
  choco: { turn: [0.78, -0.5, 0.0], draw(s) {
    const CH = smoothly({ hex: 0x55280f, rough: 0.3, coat: 0.7, wear: 0x9a6038, worn: 0.4, dirty: 0.6, fade: 0.2 }), FOIL = metal({ hex: 0xe4e8ea, rough: 0.16, cast: 0.5, grain: 7, dirty: 0.4 }), RED = smoothly({ hex: 0xb01c24, coat: 0.7, wear: 0xe8a090, fade: 0.14 }), GOLD = metal({ hex: 0xf0c050, rough: 0.2 });
    s.add(CH, block(0.62, 0.07, 1.3, 0.016, 20)); for (let i = 0; i < 3; i++) for (let j = 0; j < 6; j++) s.add(CH, block(0.182, 0.07, 0.192, 0.022, 14, ([x, y, z]) => { const k = y > 0 ? 0.88 : 1; return [x * k, y, z * k]; }), [(i - 1) * 0.202, 0.052, (j - 2.5) * 0.212]);
    // Foil, torn, then the paper with a golden band.
    s.add(FOIL, block(0.68, 0.16, 0.72, 0.02, 60, ([x, y, z]) => [x * (z < -0.2 ? 1.04 + fbm(z * 9, x * 9, 1, 2) * 0.1 : 1) + fbm(x * 9, y * 9, z * 9, 3) * 0.012, y + fbm(x * 8, y * 4, z * 8, 3) * 0.022, z + (z < -0.3 ? fbm(x * 9, y * 9, 5, 3) * 0.16 : 0)]), [0, 0.02, 0.36]);
    s.add(RED, block(0.71, 0.18, 0.6, 0.02, 40, ([x, y, z]) => [x, y + fbm(x * 4, 1, z * 4, 2) * 0.01, z + (z < -0.27 ? fbm(x * 12, y * 5, 2, 3) * 0.05 : 0)]), [0, 0.02, 0.44]); s.add(GOLD, block(0.718, 0.186, 0.05, 0.012, 14), [0, 0.02, 0.3]); s.add(GOLD, block(0.718, 0.186, 0.05, 0.012, 14), [0, 0.02, 0.62]); s.add(GOLD, slab(Array.from({ length: 10 }, (_, i) => { const a = (i / 10) * 2 * PI + E, r = i % 2 ? 0.045 : 0.105; return [cos(a) * r, sin(a) * r]; }), 0.012, { edge: 0.003 }), [0, 0.116, 0.46], 1, [-E, 0, 0]);
    // A piece that is broken off.
    s.at([0.38, 0.0, -0.62], [0, 0.6, 0.1], () => { s.add(CH, block(0.21, 0.07, 0.2, 0.012, 10)); s.add(CH, block(0.182, 0.07, 0.19, 0.022, 14, ([x, y, z]) => [x * (y > 0 ? 0.88 : 1), y, z * (y > 0 ? 0.88 : 1)]), [0, 0.052, 0]); });
  } },
  // Jam under a cloth with a string, and berries beside it.
  jam: { turn: [0.32, -0.3, 0], draw(s) {
    const JAM = { shade(S, x, y, z) { const n = fbm(x * 6, y * 6, z * 6, 3); cells(x * 7, y * 7, z * 7); set(S, lin(0xa00c18)); blend(S, lin(0x4a040c), clamp(0.4 + n)); if (C.a < 0.32) blend(S, lin(0xe0303c), 0.6); S.coat = 0.5; S.rough = 0.3; if (rnd.next() < 0.1) S.glow = 1.2; } }, W = lin(0xf2ece0), R1 = lin(0xc8202a), CLOTH = { shade(S, u, v) { const a = (((u * 14) % 1) + 1) % 1 < 0.5, b = (((v * 14) % 1) + 1) % 1 < 0.5; set(S, W); if (a && b) set(S, R1); else if (a || b) blend(S, R1, 0.5); S.rough = 0.95; const t = noise(u * 260, v * 260, 1); S.r *= 1 + t * 0.2; S.g *= 1 + t * 0.2; S.b *= 1 + t * 0.2; if (S.first) blend(S, lin(0x180808), S.dirt * 0.6); } };
    s.add(glass({ hex: 0xffffff, haze: 0.03 }), lathe([[0, -0.52], [0.34, -0.52], [0.4, -0.47], [0.41, -0.4], [0.41, 0.2], [0.38, 0.3], [0.32, 0.36], [0.31, 0.46]], { edge: 0.03, n: 120 })); s.add(JAM, lathe([[0, -0.49], [0.33, -0.49], [0.385, -0.44], [0.392, 0.18], [0.36, 0.28], [0, 0.285]], { edge: 0.03, n: 120 }));
    s.add(CLOTH, skin(260, 60, (u, v) => { const a = u * 2 * PI, k = v * 0.66, f = 1 + 0.13 * sin(a * 11 + sin(a * 3)) * smooth(0.52, 1, v); if (k < 0.33) return [cos(a) * k, 0.5 - 0.02 * (k / 0.33) ** 6 + 0.01 * fbm(cos(a) * k * 9, sin(a) * k * 9, 1, 2), sin(a) * k]; const t = (k - 0.33) / 0.33, r = (0.335 + (t < 0.32 ? -0.01 * sin((t / 0.32) * PI) : (t - 0.32) * 0.2)) * f; return [cos(a) * r, 0.48 - t * 0.29, sin(a) * r]; }, { ring: true }), [0, 0, 0], 1, [0, 0, 0], { uv: [0, 0] });
    // The squares follow the cloth, so they are told where they lie.
    const last = s.list.at(-1); for (let i = 0; i < last.pos.length; i += 3) { const x = last.pos[i], y = last.pos[i + 1], z = last.pos[i + 2], r = hypot(x, z) || 1, k = r < 0.33 && y > 0.47 ? r : 0.33 + (0.48 - y); last.loc[i] = (x / r) * k; last.loc[i + 1] = (z / r) * k; }
    s.add(dull({ hex: 0xb8925a, second: 0x8a6434 }), torus(0.345, 0.017, 120, 12), [0, 0.405, 0], 1, [E, 0, 0]); s.add(dull({ hex: 0xb8925a }), torus(0.345, 0.017, 120, 12), [0, 0.378, 0], 1, [E + 0.04, 0, 0]); for (const i of [-1, 1]) { s.add(dull({ hex: 0xb8925a }), pipe([[0, 0.39, 0.35], [i * 0.1, 0.45, 0.4], [i * 0.15, 0.39, 0.42], [i * 0.07, 0.37, 0.4], [0, 0.39, 0.36]], 0.014, { n: 50, m: 10 })); s.add(dull({ hex: 0xb8925a }), pipe([[0, 0.39, 0.36], [i * 0.06, 0.32, 0.42], [i * 0.1, 0.22, 0.44]], 0.014, { n: 30, m: 10 })); }
    s.add(smoothly({ hex: 0xf4ead0, coat: 0.1, rough: 0.8, fade: 0.14 }), skin(40, 12, (u, v) => { const a = (u - 0.5) * 1.15; return [sin(a) * 0.416, (v - 0.5) * 0.3 - 0.14, cos(a) * 0.416]; })); s.at([0, -0.14, 0.42], [0, 0, 0], () => { const B = smoothly({ hex: 0xc01828, coat: 0.8 }); for (const [x, y] of [[-0.05, 0.02], [0.05, 0.02], [0, -0.055], [0, 0.03]]) s.add(B, ball(0.045, 24), [x, y, 0], [1, 1, 0.4]); s.add(smoothly({ hex: 0x4a8a2c }), ball(0.03, 16), [0.02, 0.085, 0], [1.8, 0.7, 0.4], [0, 0, 0.4]); });
  } },
  // Honey: gold in a jar, the wooden spoon in it.
  honey: { turn: [0.34, -0.3, 0], draw(s) {
    const H = { shade(S, x, y, z) { const n = fbm(x * 3, y * 3, z * 3, 3); set(S, lin(0xf09a10)); blend(S, lin(0xffd050), clamp(0.35 + n + y * 0.6)); blend(S, lin(0xa85004), clamp(-0.2 - y * 0.8 - n * 0.4)); S.coat = 1; S.rough = 0.3; if (rnd.next() < 0.3) { S.glow = 0.95; S.coat = 0; } } }, W = wood({ ...PINE, light: 0xd8a468, dark: 0x9a6430, rings: 30 });
    s.add(glass({ hex: 0xffffff, haze: 0.03 }), lathe([[0, -0.46], [0.36, -0.46], [0.44, -0.4], [0.46, -0.3], [0.46, 0.08], [0.43, 0.2], [0.36, 0.27], [0.35, 0.33], [0.375, 0.345], [0.375, 0.39], [0.34, 0.4], [0.33, 0.3]], { edge: 0.03, n: 120 })); s.add(H, lathe([[0, -0.42], [0.35, -0.42], [0.425, -0.37], [0.44, -0.29], [0.44, 0.07], [0.41, 0.18], [0.35, 0.24], [0, 0.245]], { edge: 0.03, n: 120 }));
    // The dipper stands in the open jar, a drop runs down the side.
    s.at([0.05, 0.2, -0.02], [0.12, 0, -0.42], () => { s.add(W, lathe([[0, -0.3], [0.05, -0.3], [0.11, -0.2], ...[0, 1, 2, 3, 4].flatMap((i) => [[0.13, -0.17 + i * 0.062], [0.13, -0.145 + i * 0.062], [0.085, -0.138 + i * 0.062], [0.085, -0.118 + i * 0.062]]), [0.05, 0.17], [0.032, 0.22], [0.03, 0.72], [0.045, 0.78], [0.04, 0.84], [0, 0.86]], { edge: 0.008, n: 60 })); s.add(H, ball(0.12, 40), [0, 0.0, 0], [1.05, 1.1, 1.05]); });
    s.add(H, pipe([[0.18, 0.4, 0.33], [0.2, 0.36, 0.4], [0.21, 0.2, 0.45], [0.215, 0.02, 0.455], [0.215, -0.08, 0.455]], 0.03, { n: 40 })); s.add(H, ball(0.044, 24), [0.216, -0.09, 0.455], [1, 1.3, 0.8]);
    s.add(smoothly({ hex: 0xf6ecd0, coat: 0.1, rough: 0.8, fade: 0.14 }), skin(40, 12, (u, v) => { const a = (u - 0.5) * 0.95 - 0.25; return [sin(a) * 0.466, (v - 0.5) * 0.3 - 0.13, cos(a) * 0.466]; })); const K = smoothly({ hex: 0x7a4a10, coat: 0.3 }), at = (a, y) => [sin(a - 0.25) * 0.468, y - 0.13, cos(a - 0.25) * 0.468]; for (const [a, y] of [[0, 0], [0.2, 0], [-0.2, 0], [0.1, 0.075], [-0.1, 0.075], [0.1, -0.075], [-0.1, -0.075]]) s.at(at(a, y), [0, a - 0.25, 0], () => s.add(K, hoop(0.032, 0.045, 0.008, { flat: 6 }), [0, 0, 0], 1, [E, 0, 0]));
  } },

  // ---------- what opens doors and what is worth much ----------
  bluecard: { turn: [0.5, -0.45, 0.24], draw(s) { pass(s, 0x1f7fe0, 0x0c3c78); } },
  redcard: { turn: [0.5, -0.45, 0.24], draw(s) { pass(s, 0xd8241c, 0x6e0c0a); } },
  // Cut stones, red, blue and green.
  gem: { turn: [0.5, -0.2, 0], draw(s) {
    const stone1 = (hexa, deep, at, turn, r, n = 8) => { const M1 = { shade(S, x, y, z) { const t = noise(S.nx * 4.1 + 3, S.ny * 4.1, S.nz * 4.1 + 7), k = clamp(0.38 + t * 1.5); set(S, lin(deep)); blend(S, lin(hexa), k); if (t > 0.42) blend(S, [1, 1, 1], 0.45); S.coat = 1; S.rough = 0.05; if (S.first && S.wear) blend(S, [1, 1, 1], 0.5); if (rnd.next() < 0.24) { S.glow = 1.7; S.coat = 0; } } };
      const ring = (q, y, o = 0) => Array.from({ length: n }, (_, i) => V(cos(((i + o) / n) * 2 * PI) * q, y, sin(((i + o) / n) * 2 * PI) * q)), top = ring(0.56, 0.36), mid = ring(0.86, 0.22, 0.5), edge = ring(1, 0.05), low = ring(1, -0.02), deepest = V(0, -0.72, 0), belly = ring(0.55, -0.36, 0.5), pts = [], c = V(0, 0.36, 0);
      for (let i = 0; i < n; i++) { const j = (i + 1) % n; pts.push(c, top[j], top[i], top[i], top[j], mid[i], top[j], mid[j], mid[i], mid[i], mid[j], edge[j], mid[i], edge[j], edge[i], edge[i], edge[j], low[j], edge[i], low[j], low[i], low[i], low[j], belly[i], low[j], belly[j], belly[i], belly[i], belly[j], deepest); }
      const g = new T.BufferGeometry().setFromPoints(pts); g.computeVertexNormals(); s.add(M1, g, at, r, turn); };
    stone1(0xff2a3c, 0x7a0010, [-0.34, 0.2, 0.06], [0.42, 0.2, 0.3], 0.42); stone1(0x2e86ff, 0x0a1e8a, [0.42, 0.12, -0.12], [0.5, 0.5, -0.32], 0.36, 10); stone1(0x2ee07a, 0x005a34, [0.18, 0.04, 0.5], [0.55, 0.9, 0.1], 0.28, 8); stone1(0xffd23c, 0xb06a00, [-0.08, 0.02, -0.5], [0.4, 0.2, 0.0], 0.24, 8);
  } },
  // A chain, two rings, one of them with a stone.
  gold: { turn: [0.72, -0.2, 0], draw(s) {
    const AU = metal({ hex: 0xf4bc3e, shine: 0xfff2c0, rough: 0.12, smudge: 0.08, grime: 0x4a2606, dirty: 0.85 }), c = curve([[-0.6, 0.05, 0.12], [-0.5, 0.05, -0.3], [-0.12, 0.06, -0.48], [0.32, 0.05, -0.42], [0.6, 0.05, -0.12], [0.5, 0.05, 0.24], [0.14, 0.05, 0.2], [-0.16, 0.05, 0.42], [-0.45, 0.05, 0.42]], true), n = 26;
    for (let i = 0; i < n; i++) { const p = c.getPointAt(i / n), t = c.getTangentAt(i / n); s.at(p.toArray(), [0, Math.atan2(t.x, t.z), 0], () => s.add(AU, torus(0.066, 0.0235, 40, 14), [0, 0, 0], [0.8, 1.35, 1], [E, i % 2 ? 0 : 0, 0].map((v, k) => (k === 2 ? (i % 2 ? 0.75 : -0.75) : v)))); }
    // Rings: one lies, one stands against it.
    s.at([-0.02, 0.2, -0.06], [0.45, 0.35, 0], () => { s.add(AU, lathe([[0.2, -0.065], [0.245, -0.055], [0.258, 0], [0.245, 0.055], [0.2, 0.065], [0.19, 0]], { closed: true, edge: 0.012, n: 110 }), [0, 0, 0], 1, [E, 0, 0]); });
    s.at([0.27, 0.07, 0.46], [0.1, 0, 0], () => { s.add(AU, torus(0.2, 0.042, 110, 18), [0, 0, 0], [1, 1, 1], [E - 0.1, 0, 0]); s.at([0, 0.06, 0.21], [0.7, 0, 0], () => { s.add(AU, lathe([[0.04, -0.03], [0.09, 0.02], [0.1, 0.06], [0.085, 0.06]], { edge: 0.006, n: 40 })); s.add(crystal({ hex: 0xff3040, deep: 0x8a0010, glowing: 0.2 }), new T.OctahedronGeometry(0.1, 0), [0, 0.07, 0], [1, 0.7, 1]); }); });
    s.at([-0.33, 0.07, 0.68], [0.05, 0.3, 0], () => s.add(AU, lathe([[0.15, -0.055], [0.198, -0.055], [0.198, 0.055], [0.15, 0.055]], { closed: true, edge: 0.014, n: 100 })));
  } },
};
// A pass on a clip: the head of an officer, a chip of gold, the black strip.
function pass(s, hexa, deep) {
  const W = lin(0xf2efe6), A = lin(hexa), D = lin(deep), K = lin(0x17181b), SKIN = lin(0xd8a884), CAP = lin(0x3c4a34), front = { shade(S, x, y) {
    set(S, W); S.rough = 0.35; S.coat = 0.9;
    if (y > 0.13) { set(S, A); blend(S, D, clamp((x + 0.7) / 1.6) * 0.7); if (abs(y - 0.13) < 0.016) set(S, W); }
    if (y < -0.3) set(S, K);
    // His picture.
    const px = x + 0.44, py = y + 0.075; if (abs(px) < 0.17 && abs(py) < 0.19 && y < 0.115) { set(S, lin(0xa8b8c4)); if (hypot(px / 0.15, (py + 0.21) / 0.13) < 1) set(S, CAP); if (hypot(px / 0.062, (py - 0.0) / 0.082) < 1) set(S, SKIN); if (py > 0.03 && hypot(px / 0.088, (py - 0.045) / 0.055) < 1) set(S, CAP); if (abs(px) > 0.158 || abs(py) > 0.178) set(S, K); }
    // Lines of writing.
    for (const [ly, l] of [[0.05, 0.42], [-0.03, 0.34], [-0.11, 0.4], [-0.19, 0.26]]) if (abs(y - ly) < 0.017 && x > -0.2 && x < -0.2 + l && noise(x * 34, ly * 40, 1) > -0.28) set(S, lin(0x4a5058));
    for (const [ly, l, h] of [[0.3, 0.52, 0.034]]) if (abs(y - ly) < h && x > -0.56 && x < -0.56 + l && noise(x * 24, ly * 40, 1) > -0.25) set(S, W);
    if (!S.first) return; const n = fbm(x * 6, y * 6, 1, 4); if (n > 0.55) blend(S, lin(0x8a8478), 0.4); if (abs(noise(x * 3 + y * 40, y * 3 - x * 2, 3)) < 0.012) blend(S, W, 0.35);
  } };
  const shape = new T.Shape(), w = 0.66, h = 0.43, r = 0.06; shape.moveTo(-w + r, -h).lineTo(w - r, -h).absarc(w - r, -h + r, r, -E, 0, false).lineTo(w, h - r).absarc(w - r, h - r, r, 0, E, false).lineTo(-w + r, h).absarc(-w + r, h - r, r, E, PI, false).lineTo(-w, -h + r).absarc(-w + r, -h + r, r, PI, PI * 1.5, false);
  s.add(smoothly({ hex: 0xe8e6de, coat: 0.8 }), slab(shape, 0.035, { edge: 0.008, n: 16 })); s.add(front, new T.ShapeGeometry(shape, 16), [0, 0, 0.0182], [0.986, 0.98, 1]);
  // The chip.
  s.add(metal({ hex: 0xf0c050, rough: 0.2 }), slab([[-0.09, -0.075], [0.09, -0.075], [0.09, 0.075], [-0.09, 0.075]], 0.012, { edge: 0.004 }), [0.46, -0.08, 0.021]); for (const y of [-0.03, 0.03]) s.add(DARK, box(0.18, 0.006, 0.004, 0.001), [0.46, -0.08 + y, 0.028]); s.add(DARK, box(0.006, 0.15, 0.004, 0.001), [0.46, -0.08, 0.028]);
  // Clip and strap.
  s.add(BRIGHT, block(0.13, 0.2, 0.05, 0.016, 12), [0.42, 0.5, 0.01]); s.add(STEEL, drum(0.032, 0.02, { n: 32 }), [0.42, 0.49, 0.045], 1, [E, 0, 0]); s.add(BRIGHT, torus(0.06, 0.015, 48, 12), [0.42, 0.63, 0.01]);
  s.add(dull({ hex: hexa, fade: 0.2 }), skin(60, 6, (u, v) => { const p = curve([[0.42, 0.66, 0.0], [0.36, 0.78, -0.03], [0.1, 0.84, -0.06], [-0.24, 0.74, -0.05], [-0.5, 0.66, -0.06]]).getPoint(u), t = curve([[0.42, 0.66, 0.0], [0.36, 0.78, -0.03], [0.1, 0.84, -0.06], [-0.24, 0.74, -0.05], [-0.5, 0.66, -0.06]]).getTangent(u); return [p.x - t.y * (v - 0.5) * 0.075, p.y + t.x * (v - 0.5) * 0.075, p.z + 0.008 * sin(v * PI)]; }));
}
function steak(s, done) {
  const out = (a) => 0.56 + 0.13 * cos(a - 0.5) + 0.06 * cos(a * 2 + 0.8) + 0.03 * cos(a * 3), H = 0.2, bone = [-0.27, 0.12, 0.125];
  const RAW = [0xb5222a, 0x7c1218, 0xf6dccb], FIT = [0x7a3412, 0x3f1a08, 0xc98a3e], [A, B, F] = (done ? FIT : RAW).map(lin), K = lin(0x1c0c05), BONE = lin(0xf2e6cc);
  const m = { shade(S, x, y, z) {
    const a = Math.atan2(z, x), r = hypot(x, z) / out(a), b = hypot(x - bone[0], z - bone[1]) / bone[2], n = fbm(x * 4, y * 4, z * 4, 3), fine = noise(x * 26, y * 10, z * 26);
    set(S, A); blend(S, B, clamp(0.45 + n * 1.4 + fine * 0.35)); S.rough = done ? 0.42 : 0.3; S.coat = done ? 0.4 : 0.85;
    // White threads in the meat, thick along the edge.
    const v = abs(fbm(x * 3.4 + 4, y * 2, z * 3.4, 3)), w = abs(fbm(x * 7 + 1, 3, z * 7, 2)); if (v < 0.034 || w < 0.022) blend(S, F, done ? 0.4 : 0.8);
    if (r > 0.86 + n * 0.07) { set(S, F); const k = 1 + fine * 0.12 + n * 0.3; S.r *= k; S.g *= k; S.b *= k; }
    if (b < 1) { set(S, b < 0.5 ? lin(done ? 0x6a3820 : 0xb86a50) : BONE); S.coat = 0.3; } else if (b < 1.18) blend(S, F, 0.8);
    if (done && b > 1) { const q = (x * 0.8 + z * 0.6) * 5.2, c = abs((((q % 1) + 1) % 1) - 0.5); const c2 = abs(((((x * 0.6 - z * 0.8) * 5.2) % 1) + 1) % 1 - 0.5); if (y > 0) blend(S, K, max(1 - smooth(0.07, 0.13, c), 1 - smooth(0.07, 0.13, c2)) * 0.94); blend(S, K, clamp(n * 1.3 + 0.1) * 0.8); }
    S.bump = (p, q, o) => fbm(p * 13, q * 13, o * 13, 3) + 0.4 * noise(p * 40, q * 20, o * 40); S.amp = done ? 0.012 : 0.02;
    if (S.first) blend(S, lin(0x2a0606), S.dirt * 0.5);
  } };
  s.add(m, skin(240, 90, (u, v) => { const a = -u * 2 * PI, q = v < 0.3 ? v / 0.3 : v > 0.7 ? (1 - v) / 0.3 : 1, e = v < 0.3 || v > 0.7 ? 1 - 0.13 * (1 - sqrt(max(0, 1 - (1 - q) ** 2))) : 1, r = out(a) * (q < 1 ? q ** 0.5 * 0.94 + 0.06 * q : 1) * e, y = v < 0.3 ? -H / 2 : v > 0.7 ? H / 2 : ((v - 0.5) / 0.4) * H, puff = v > 0.7 ? 0.05 * sin(min(1, (1 - r / out(a)) * 3.2) * E) : 0; return [cos(a) * r, y + puff + fbm(cos(a) * r * 3, y * 3, sin(a) * r * 3, 3) * 0.035, sin(a) * r]; }, { ring: true }));
}
