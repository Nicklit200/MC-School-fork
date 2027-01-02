// What he fights and works with, as he holds it and as it lies about in the world: low models in large flat facets, like he himself is one,
// see tools/people/cage.js. No picture lies on them, every facet has one clean colour and the light does the rest. The pictures in the
// windows are painted and come from somewhere else, see item() in models.js; what he holds while he builds is in handtools.js.
// Every handle points up, along y, the hand lies at the origin, what is sharp looks to +z.
import * as T from "three";
import { running } from "./saw.js";
import { metal } from "./titan.js";
import { blade as forged, isBlade, portrait } from "./blades.js";

const { PI: P, abs, cos, hypot, max, min, sin } = Math;
const WOOD = 0x935d31, PALE = 0xcfa068, ASH = 0xc99a5e, HIDE = 0x4a2c20, THONG = 0x6e4630, IRON = 0x56616a, STEEL = 0x7a8890, BRIGHT = 0xb2bec4, KEEN = 0xe6eef1, RED = 0xb02a20, BRASS = 0xc9983c, ROPE = 0xbf9c62, TITAN = 0x9ccbe6, BLUE = 0x4f94c4, FROST = 0xeaf7ff;

// ---------- facets ----------
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const middle = (l) => [0, 1, 2].map((c) => l.reduce((s, p) => s + p[c], 0) / l.length), ink = new T.Color();
class Cage {
  at = []; to = []; tint = []; tri = [];
  // One flat facet. tone: how bright every corner of it is, so a corner where two things meet can be a little darker.
  facet(pts, hex, out, tone) {
    let n = pts.length > 3 ? cross(sub(pts[2], pts[0]), sub(pts[3], pts[1])) : cross(sub(pts[1], pts[0]), sub(pts[2], pts[0])), l = hypot(...n);
    if (l < 1e-9) return;
    const first = this.at.length / 3, turned = dot(n, sub(middle(pts), out)) < 0;
    n = n.map((v) => (turned ? -v : v) / l);
    ink.setHex(hex);
    for (const p of pts) { const k = tone ? tone(p) : 1; this.at.push(...p); this.to.push(...n); this.tint.push(ink.r * k, ink.g * k, ink.b * k); }
    for (let i = 2; i < pts.length; i++) this.tri.push(first, first + (turned ? i : i - 1), first + (turned ? i - 1 : i));
  }
  // Rings of corners one after the other, closed at both ends. hex: one colour or (row, corner) => colour, ends: the colours of both ends, null for
  // one that nobody sees, false for both.
  // Every field looks away from the line through the middles of its two rings: so a bent thing never turns inside out.
  body(rows, hex, { ends, tone, open = false } = {}) {
    const m = rows[0].length, of = typeof hex === "function" ? hex : () => hex, mid = rows.map(middle);
    for (let j = 0; j < rows.length - 1; j++) for (let i = 0; i < (open ? m - 1 : m); i++) {
      const k = (i + 1) % m, q = [rows[j][i], rows[j][k], rows[j + 1][k], rows[j + 1][i]].filter((p, a, l) => hypot(...sub(p, l[(a + 1) % l.length])) > 1e-6);
      if (q.length > 2) this.facet(q, of(j, i), [0, 1, 2].map((c) => (mid[j][c] + mid[j + 1][c]) / 2), tone);
    }
    if (!open && ends !== false) [[0, 1], [rows.length - 1, rows.length - 2]].forEach(([a, b], e) => { const r = rows[a], own = ends?.[e]; if (own !== null && r.some((p) => hypot(...sub(p, r[0])) > 1e-6)) this.facet(r, own ?? of(e ? rows.length - 2 : 0, 0), mid[b], tone); });
    return this;
  }
}
// A ring around the handle: how high, how thick across and to the front, where its middle is, how far it leans to the front.
const ring = (n, [y, rx, rz = rx, z = 0, lean = 0], x = 0) => Array.from({ length: n }, (_, i) => { const a = ((i + 0.5) / n) * 2 * P, c = cos(a), s = sin(a); return [x + s * rx, y + c * lean, z + c * rz]; });
const stem = (n, list, x) => list.map((v) => ring(n, v, x));
// A ring around a line that bends in the plane of the blade: [y, z, half across, half in the plane].
const bent = (n, line, x = 0) => line.map(([y, z, w, h], i) => { const a = line[max(0, i - 1)], b = line[min(line.length - 1, i + 1)], l = hypot(b[0] - a[0], b[1] - a[1]) || 1, u = (b[0] - a[0]) / l, v = (b[1] - a[1]) / l; return Array.from({ length: n }, (_, k) => { const t = ((k + 0.5) / n) * 2 * P, c = cos(t) / cos(P / n), s = sin(t) / cos(P / n); return [x + s * w, y - v * c * h, z + u * c * h]; }); });
// Something flat with one sharp side. Every row: [y, back, where the grinding begins, edge, half as thick as it is], y may be another one at the edge.
const blade = (rows) => rows.map(([y, back, grind, edge, t, y2 = y, y3 = (y + y2) / 2]) => [[t * 0.8, y, back], [t, y3, grind], [0, y2, edge], [-t, y3, grind], [-t * 0.8, y, back]]);
const ground = (flat, keen, spine = flat) => (_, i) => [flat, keen, keen, flat, spine][i];
export { Cage, bent, ring, stem };
// Darker just above and below some heights: there one thing sits on the other.
const near = (...list) => ([, y]) => list.reduce((k, [at, reach, much = 0.4]) => k * (1 - much * max(0, 1 - abs(y - at) / reach)), 1);

// ---------- handles ----------
// Leather around the grip: turn over turn, each a little askew.
const wrap = (g, from, to, rx, rz, { turns = 3, z = 0, hex = HIDE, other = THONG, n = 6, lean = 0.008 } = {}) => g.body(stem(n, Array.from({ length: turns * 2 + 1 }, (_, i) => [from + ((to - from) * i) / (turns * 2), rx * (i % (turns * 2) ? (i % 2 ? 1.12 : 0.98) : 0.82), rz * (i % (turns * 2) ? (i % 2 ? 1.12 : 0.98) : 0.82), typeof z === "function" ? z(i / (turns * 2)) : z, lean])), (j) => (j % 4 > 1 ? other : hex), { ends: false });
// A handle of ash: a foot that keeps it in the hand, then slender, thicker again where it goes into the iron.
const shaft = (g, top, { hex = WOOD, dark = [], end = PALE } = {}) => g.body(stem(6, [[-0.135, 0.016, 0.024, -0.014], [-0.126, 0.0225, 0.034, -0.013], [-0.088, 0.0215, 0.029, -0.006], [0.42, 0.019, 0.0245, 0.005], [top, 0.021, 0.027, 0]]), hex, { ends: [end, end], tone: near([-0.08, 0.05], [0.12, 0.05], ...dark) });

// ---------- the things ----------
const nails = [[0.38, 0.35, 0.095], [0.43, 2.6, 0.085], [0.565, -0.55, 0.12], [0.585, 1.5, 0.1], [0.615, 0.3, 0.14], [0.66, -2.1, 0.1], [0.69, 1, 0.12], [0.725, -0.35, 0.125], [0.735, 2.6, 0.095]];
const club = [[-0.133, 0.03], [-0.122, 0.0475], [-0.098, 0.051], [-0.074, 0.034], [0.155, 0.032], [0.172, 0.0335], [0.35, 0.05], [0.53, 0.071], [0.69, 0.079], [0.765, 0.07], [0.797, 0.036]];
const TOOLS = {
  // A dark blade that gets broader to its end, ground bright, and a grip bound with cord.
  machete(g) {
    g.body(blade([[0.085, -0.028, 0.02, 0.036, 0.008], [0.13, -0.034, 0.024, 0.046, 0.009], [0.34, -0.037, 0.03, 0.062, 0.0085], [0.53, -0.04, 0.046, 0.088, 0.0075], [0.635, -0.043, 0.048, 0.094, 0.007, 0.62], [0.711, -0.045, -0.04, -0.034, 0.003, 0.706]]), ground(IRON, KEEN, STEEL), { tone: near([0.09, 0.07, 0.35]) });
    g.body(bent(6, [[-0.128, -0.034, 0.0165, 0.02], [-0.114, -0.029, 0.0225, 0.0315], [-0.082, -0.012, 0.0205, 0.026]]), WOOD);
    g.body(bent(6, [[-0.09, -0.0155], [-0.063, -0.007], [-0.036, -0.0015], [-0.009, 0], [0.018, 0], [0.045, 0], [0.072, 0.001], [0.099, 0.003]].map(([y, z], i) => [y, z, i % 2 ? 0.0245 : 0.021, i % 2 ? 0.031 : 0.027])), (j) => (j % 4 > 1 ? 0xa57c50 : 0x7f5836));
    g.body(bent(4, [[-0.112, -0.024], [-0.128, -0.006], [-0.166, 0.004], [-0.2, -0.018], [-0.196, -0.052], [-0.158, -0.062], [-0.116, -0.04]].map(([y, z]) => [y, z, 0.0065, 0.0065])), RED);
  },
  // A broad head with a beard: the edge hangs lower than the neck.
  axe(g) {
    shaft(g, 0.8, { dark: [[0.59, 0.09]] });
    wrap(g, -0.075, 0.115, 0.0245, 0.0315, { z: (u) => -0.006 + 0.0045 * u });
    const row = ([t, z1, y1, z2, y2, z3, y3]) => [[t, y1, z1], [t, y2, z2], [t, y3, z3], [-t, y3, z3], [-t, y2, z2], [-t, y1, z1]];
    g.body([[0.027, -0.074, 0.618, -0.074, 0.672, -0.074, 0.728], [0.036, -0.062, 0.6, -0.062, 0.672, -0.062, 0.745], [0.036, 0.046, 0.596, 0.046, 0.672, 0.046, 0.75], [0.02, 0.072, 0.592, 0.075, 0.672, 0.072, 0.755], [0.016, 0.15, 0.545, 0.165, 0.668, 0.15, 0.772], [0.011, 0.212, 0.452, 0.262, 0.655, 0.232, 0.796], [0, 0.236, 0.418, 0.308, 0.65, 0.262, 0.822]].map(row), (j) => [IRON, IRON, IRON, STEEL, STEEL, KEEN][j]);
  },
  // Two long points in one curve through an iron collar.
  pick(g) {
    shaft(g, 0.815, { dark: [[0.65, 0.08]] });
    wrap(g, -0.075, 0.115, 0.0245, 0.0315, { z: (u) => -0.006 + 0.0045 * u });
    sickle(g, [0.045, 0.12, 0.2, 0.27], { y: 0.742, drop: 1.45, h: 0.036, w: 0.028, hex: STEEL, low: IRON, keen: BRIGHT });
    collar(g, 0.668, 0.802, 0.037, 0.048, IRON);
  },
  // Longer, of titanium: pale blue, with a ridge like frost, and dark leather between two blue rings.
  titanpick(g, titan) {
    shaft(g, 0.845, { hex: ASH, dark: [[0.66, 0.08]] });
    wrap(g, -0.08, 0.14, 0.0275, 0.034, { hex: 0x2b2320, other: 0x3d322d, turns: 2 });
    for (const y of [-0.094, 0.128]) titan.body(stem(6, [[y, 0.03, 0.037], [y + 0.026, 0.03, 0.037]]), BLUE);
    sickle(titan, [0.06, 0.2, 0.35, 0.49], { y: 0.79, drop: 1.05, h: 0.05, w: 0.036, hex: TITAN, low: BLUE, keen: FROST });
    collar(g, 0.678, 0.832, 0.05, 0.068, 0x36434d, BLUE, titan);
  },
  // Flint and wood with a white cord between them, as he makes it at the table.
  knife(g) {
    const row = ([y, back, ridge, grind, edge, t]) => [[0, y, back], [t, y, ridge], [t * 0.62, y, grind], [0, y, edge], [-t * 0.62, y, grind], [-t, y, ridge]];
    g.body([[0.1, -0.034, -0.008, 0.028, 0.044, 0.014], [0.19, -0.044, -0.01, 0.048, 0.076, 0.019], [0.32, -0.05, -0.012, 0.064, 0.099, 0.02], [0.44, -0.045, -0.012, 0.055, 0.089, 0.017], [0.545, -0.028, -0.008, 0.026, 0.051, 0.012], [0.612, 0, 0, 0, 0, 0]].map(row), (j, i) => [j % 2 ? 0x5b6870 : 0x66747c, j % 2 ? 0x4c585f : 0x56636a, KEEN, KEEN, j % 2 ? 0x4c585f : 0x56636a, j % 2 ? 0x5b6870 : 0x66747c][i], { tone: near([0.12, 0.09, 0.35]) });
    g.body(bent(6, [[-0.146, -0.036, 0.018, 0.022], [-0.134, -0.032, 0.0235, 0.031], [-0.08, -0.013, 0.023, 0.028], [0, 0, 0.0225, 0.029], [0.09, 0, 0.0225, 0.034]]), ASH, { ends: [PALE, PALE], tone: near([0.08, 0.05]) });
    g.body(stem(6, [0.066, 0.079, 0.092, 0.105, 0.118, 0.131, 0.144].map((y, i) => [y, i % 2 ? 0.031 : 0.0265, i % 2 ? 0.045 : 0.0405, 0.002, 0.004])), (j) => (j === 2 || j === 3 ? RED : 0xd9cfb2));
  },
  // Dark steel with a point that is clipped, teeth along the back, a bright edge, a guard across, and a grip of leather rings with a steel end.
  armyknife(g) {
    const DULL = 0x3c464d, LIT = 0x55626a;
    g.body(blade([[0.112, -0.036, 0.016, 0.046, 0.0135], [0.2, -0.039, 0.018, 0.053, 0.0145], [0.36, -0.039, 0.02, 0.056, 0.0135], [0.455, -0.033, 0.022, 0.053, 0.0115, 0.445], [0.54, -0.002, 0.02, 0.036, 0.0085, 0.525], [0.598, 0.018, 0.0185, 0.0195, 0.003, 0.596]]), ground(DULL, KEEN, LIT), { tone: near([0.112, 0.05, 0.35]) });
    // The saw: each tooth a small wedge that stands out over the back.
    for (let i = 0; i < 6; i++) { const y = 0.165 + i * 0.033; g.body([[[-0.0095, y - 0.014, -0.034], [0.0095, y - 0.014, -0.034], [0, y - 0.003, -0.0535]], [[-0.0095, y + 0.014, -0.034], [0.0095, y + 0.014, -0.034], [0, y + 0.01, -0.0535]]], LIT); }
    // The groove along the middle.
    for (const s of [-1, 1]) g.facet([[s * 0.0152, 0.15, -0.014], [s * 0.0152, 0.15, 0.004], [s * 0.0145, 0.4, 0.004], [s * 0.0145, 0.4, -0.014]], 0x262e33, [0, 0.27, 0]);
    const slab = (y, x, z0, z1) => [[-x, y, z0], [x, y, z0], [x, y, z1], [-x, y, z1]];
    g.body([slab(0.086, 0.021, -0.068, 0.076), slab(0.094, 0.0245, -0.073, 0.082), slab(0.104, 0.0245, -0.073, 0.082), slab(0.112, 0.021, -0.068, 0.076)], STEEL, { tone: near([0.086, 0.02]) });
    const grip = Array.from({ length: 13 }, (_, i) => [-0.098 + i * 0.0153, i % 2 ? 0.0235 : 0.027, i % 2 ? 0.031 : 0.0355]);
    g.body(stem(6, grip), (j) => (j % 4 > 1 ? 0x6e4630 : 0x55331f), { tone: near([0.086, 0.03], [-0.098, 0.03]) });
    g.body(stem(6, [[-0.134, 0.019, 0.026], [-0.128, 0.027, 0.036], [-0.108, 0.029, 0.0385], [-0.096, 0.026, 0.034]]), STEEL, { ends: [BRIGHT, null] });
  },
  // A long stick, not quite straight, and a leaf of steel tied into it.
  spear(g) {
    g.body(stem(6, [[-0.125, 0.0195], [-0.112, 0.0245], [0.35, 0.0235, 0.0235, 0.005], [0.85, 0.0225, 0.0225, -0.003], [1.39, 0.0205]]), WOOD, { ends: [PALE, PALE], tone: near([-0.05, 0.05], [0.1, 0.05], [1.22, 0.07]) });
    wrap(g, -0.055, 0.1, 0.0275, 0.0275);
    wrap(g, 1.23, 1.4, 0.0275, 0.0275, { hex: 0xa27d48, other: ROPE, turns: 2 });
    const row = ([y, w, t]) => [[0, y, w], [t * 0.55, y, w * 0.58], [t, y, 0], [t * 0.55, y, -w * 0.58], [0, y, -w], [-t * 0.55, y, -w * 0.58], [-t, y, 0], [-t * 0.55, y, w * 0.58]];
    g.body([[1.375, 0.012, 0.014], [1.405, 0.017, 0.015], [1.447, 0.06, 0.015], [1.51, 0.044, 0.0125], [1.612, 0, 0]].map(row), (_, i) => (i % 4 === 1 || i % 4 === 2 ? STEEL : KEEN));
  },
  bat(g) { g.body(stem(8, club), (j) => (j < 3 ? 0xc9985c : j === 3 ? 0x452a1d : j === 4 ? 0x7a4a2c : 0xd8ab70), { ends: [PALE, PALE], tone: near([-0.074, 0.03], [0.172, 0.05, 0.25]) }); },
  // Older wood, a band of iron so that it does not split, and nails to all sides.
  nailbat(g) {
    g.body(stem(7, club), (j) => (j < 3 ? 0x8f6238 : j === 3 ? 0x3b241a : j === 4 ? 0x5f3a24 : 0x9c6c3e), { ends: [ASH, ASH], tone: near([-0.074, 0.03], [0.172, 0.05, 0.25]) });
    g.body(stem(7, [[0.485, 0.0685], [0.53, 0.0745]]), IRON);
    for (const [y, a, l] of nails) { const r = 0.05 + (y - 0.35) * 0.08, s = sin(a), c = cos(a), q = (o, u, v) => [s * o + c * u, y + v, c * o - s * u], base = [[0.0115, 0.0115], [-0.0115, 0.0115], [-0.0115, -0.0115], [0.0115, -0.0115]].map(([u, v]) => q(r - 0.012, u, v)); g.body([base, base.map(() => q(r + l, 0, 0.012))], BRIGHT); }
  },
  // One bar, red, bent like the handle of a stick, bright where it bites.
  crowbar(g) {
    g.body(bent(6, [[-0.221, 0.036, 0.034, 0.0025], [-0.18, 0.024, 0.033, 0.0085], [-0.118, 0, 0.0265, 0.0245], [-0.105, 0, 0.027, 0.027], [0.69, 0, 0.027, 0.027], [0.768, 0.013, 0.027, 0.027], [0.815, 0.05, 0.027, 0.027], [0.824, 0.1, 0.0275, 0.024], [0.822, 0.112, 0.028, 0.0225], [0.795, 0.152, 0.033, 0.012]]), (j) => (j < 2 || j > 7 ? BRIGHT : j === 2 || j === 7 ? STEEL : RED));
    for (const s of [-1, 1]) g.body(bent(4, [[0.797, 0.149, 0.011, 0.0115], [0.772, 0.17, 0.0105, 0.007], [0.748, 0.187, 0.008, 0.0015]], s * 0.022), KEEN);
  },
  // A block of iron as heavy as he can swing, worn bright on both faces.
  sledge(g) {
    shaft(g, 0.895, { dark: [[0.69, 0.1]] });
    wrap(g, -0.075, 0.125, 0.0265, 0.0335, { turns: 2 });
    const row = ([z, k]) => { const w = 0.083 * k, h = 0.088 * k, c = 0.031 * k; return [[w, h - c], [w, c - h], [w - c, -h], [c - w, -h], [-w, c - h], [-w, h - c], [c - w, h], [w - c, h]].map(([x, y]) => [x, 0.79 + y, z]); };
    g.body([[-0.199, 0.84], [-0.178, 1], [-0.118, 1], [-0.1, 0.88], [0.1, 0.88], [0.118, 1], [0.178, 1], [0.199, 0.84]].map(row), (j) => (j === 0 || j === 6 ? KEEN : j === 1 || j === 5 ? STEEL : IRON), { ends: [BRIGHT, BRIGHT] });
  },
  // An old one of the cavalry: a long bent blade, a bow of brass around the hand.
  sabre(g) {
    const at = (u) => 0.012 + 0.128 * sin(u * 1.35) - 0.022 * u;
    g.body(blade([0, 0.2, 0.4, 0.6, 0.8, 0.93, 1].map((u) => { const z = at(u), w = 0.033 - 0.011 * u; return u === 1 ? [1.041, z + 0.002, z + 0.004, z + 0.006, 0.001] : [0.1 + 0.941 * u, z - w, z + w * 0.15, z + w, 0.0085 - 0.0035 * u]; })), ground(BRIGHT, KEEN, STEEL), { tone: near([0.1, 0.06, 0.3]) });
    g.body(bent(6, [[-0.15, 0.006, 0.02, 0.022], [-0.06, -0.004, 0.0215, 0.026], [0.02, 0, 0.0215, 0.027], [0.085, 0.006, 0.02, 0.024]]), (j) => (j % 2 ? 0x3a251c : 0x2c1b15));
    g.body(stem(6, [[-0.19, 0.016, 0.016, 0.006], [-0.176, 0.03, 0.032, 0.006], [-0.15, 0.028, 0.03, 0.006], [-0.142, 0.022, 0.024, 0.006]]), BRASS);
    g.body([[-0.062, 0.013, 0.01], [-0.05, 0.024, 0.014], [0.03, 0.034, 0.013], [0.1, 0.018, 0.012]].map(([z, w, h]) => [[w, 0.093 + h, z], [w, 0.093 - h, z], [-w, 0.093 - h, z], [-w, 0.093 + h, z]]), BRASS);
    g.body(bent(4, [[0.09, 0.09, 0.011, 0.009], [0.055, 0.108, 0.013, 0.008], [-0.045, 0.106, 0.013, 0.008], [-0.125, 0.066, 0.012, 0.008], [-0.166, 0.018, 0.011, 0.008]]), BRASS);
  },
  // Four tines on a long handle. The hand takes it at a third of its length.
  fork(g) {
    g.body(stem(6, [[-0.385, 0.021], [-0.372, 0.0275], [0.3, 0.0255], [1.05, 0.0245]]), WOOD, { ends: [PALE, PALE], tone: near([1.03, 0.09]) });
    g.body(stem(6, [[1.03, 0.031], [1.16, 0.0275], [1.215, 0.019]]), IRON);
    const bar = [[-0.157, 1.262], [-0.13, 1.226], [0, 1.21], [0.13, 1.226], [0.157, 1.262]];
    g.body(bar.map(([x, y]) => [[x, y + 0.018, 0.013], [x, y - 0.018, 0.013], [x, y - 0.018, -0.013], [x, y + 0.018, -0.013]]), STEEL);
    for (const x of [-0.145, -0.049, 0.049, 0.145]) g.body(bent(4, [[1.225, 0, 0.0125, 0.0125], [1.36, 0.017, 0.0115, 0.0115], [1.5, 0.012, 0.0095, 0.0095], [1.63, -0.026, 0.001, 0.001]], x), (j) => [STEEL, BRIGHT, KEEN][j]);
  },
  // Grey steel with a red field in the handle, the lower jaw runs on a screw.
  wrench(g) {
    const slab = (rows, hex, more) => g.body(rows.map(([y, z1, z2, t, y2 = y]) => [[t, y, z1], [t, y2, z2], [-t, y2, z2], [-t, y, z1]]), hex, more);
    slab([[-0.195, -0.018, 0.018, 0.012], [-0.182, -0.034, 0.034, 0.017], [-0.125, -0.036, 0.036, 0.017], [-0.09, -0.029, 0.029, 0.0165], [0.42, -0.034, 0.034, 0.019], [0.5, -0.062, 0.05, 0.026]], (j) => (j < 3 ? BRIGHT : STEEL));
    for (const s of [-1, 1]) { const f = (z, y, x) => [s * x, y, z]; g.body([[f(-0.016, -0.05, 0.0185), f(0.016, -0.05, 0.0185), f(0.019, 0.37, 0.0205), f(-0.019, 0.37, 0.0205)], [f(-0.012, -0.043, 0.0215), f(0.012, -0.043, 0.0215), f(0.015, 0.362, 0.0235), f(-0.015, 0.362, 0.0235)]], RED, { ends: [null] }); g.facet([0, 1, 2, 3, 4, 5].map((i) => f(0.013 * cos(i * 1.047), -0.153 + 0.013 * sin(i * 1.047), 0.0176)), 0x1c2226, [0, -0.153, 0]); }
    // The jaw that stays, bent over like a hook, and the other one with a gap between them.
    slab([[0.49, -0.066, 0.058, 0.027], [0.545, -0.092, 0.084, 0.031, 0.535], [0.592, -0.112, 0.092, 0.031, 0.57]], STEEL);
    slab([[0.585, -0.114, -0.03, 0.031, 0.578], [0.66, -0.125, -0.034, 0.03, 0.655], [0.722, -0.112, -0.03, 0.027, 0.715], [0.752, -0.078, -0.026, 0.021, 0.728]], (j) => (j < 2 ? STEEL : BRIGHT));
    slab([[0.572, 0.022, 0.098, 0.026, 0.566], [0.61, 0.026, 0.108, 0.026, 0.605], [0.668, 0.028, 0.104, 0.024, 0.655], [0.69, 0.03, 0.07, 0.019, 0.682]], (j) => (j < 1 ? STEEL : BRIGHT));
    // In a dark window the thread of the screw.
    for (const s of [-1, 1]) {
      g.body([[[-0.022, 0.515], [0.076, 0.515], [0.076, 0.572], [-0.022, 0.572]].map(([z, y]) => [s * 0.026, y, z]), [[-0.018, 0.519], [0.072, 0.519], [0.072, 0.568], [-0.018, 0.568]].map(([z, y]) => [s * 0.0322, y, z])], 0x1b2126, { ends: [null] });
      g.body([-0.012, 0.0075, 0.027, 0.0465, 0.066].map((z, i) => [[0.031, 0.523], [0.039, 0.535], [0.039, 0.552], [0.031, 0.564]].map(([x, y]) => [s * x, y + (i % 2 ? 0.0015 : -0.0015), z])), (j) => (j % 2 ? STEEL : KEEN), { open: true });
    }
  },
  // Its chain runs around the bar, see saw.js: there is also where he holds it, so everything has to stay at its place. -z is its upper side.
  chainsaw(g) {
    const orange = (_, i) => [0xf27a2c, 0xe5641f, 0xd9561a, 0xd9561a, 0xb84614, 0xd9561a, 0xd9561a, 0xe5641f][i], black = 0x262b2f, grey = 0x4a545b;
    // The tank, the housing, a pale stripe on it.
    g.body(block([[0.06, -0.09, 0.09, -0.04, 0.15], [0.085, -0.105, 0.105, -0.06, 0.165], [0.125, -0.105, 0.105, -0.06, 0.165]]), grey);
    g.body(block([[0.115, -0.108, 0.108, -0.085, 0.172, 0.03], [0.15, -0.125, 0.125, -0.112, 0.18, 0.036], [0.31, -0.125, 0.125, -0.122, 0.18, 0.036], [0.392, -0.112, 0.112, -0.085, 0.168, 0.034], [0.425, -0.088, 0.088, -0.05, 0.145, 0.03]]), orange);
    g.body([[-0.05, 0.17, -0.112], [0.05, 0.17, -0.112], [0.05, 0.3, -0.1225], [-0.05, 0.3, -0.1225]].map(([x, y, z]) => [[x, y, z + 0.01], [x * 0.94, y, z - 0.005]]).reduce(([a, b], [p, q]) => [[...a, p], [...b, q]], [[], []]), 0xeee6d2);
    // Behind: the grip with its trigger, closed below by the guard.
    g.body(bent(6, [[0.1, 0.004, 0.027, 0.027], [-0.055, 0, 0.0265, 0.028], [-0.105, 0.02, 0.026, 0.026], [-0.122, 0.08, 0.025, 0.02], [-0.095, 0.132, 0.025, 0.02], [0.1, 0.142, 0.026, 0.018]]), black);
    g.body([[0.062, 0.026], [0.052, 0.05], [0.02, 0.046], [0.012, 0.026]].map(([y, z]) => [[-0.011, y, z], [0.011, y, z]]).reduce(([a, b], [p, q]) => [[...a, p], [...b, q]], [[], []]), RED);
    // On the left the starter, on the right the cover of the clutch.
    g.body(lid(-1, disc(8, 0.265, 0.05, 0.092), 0.12, 0.146, 0.86), black, { ends: [null] }); g.body(lid(-1, disc(6, 0.265, 0.05, 0.036), 0.14, 0.155, 0.8), BRIGHT, { ends: [null] });
    g.body(lid(1, [[-0.03, 0.235], [0.135, 0.215], [0.16, 0.24], [0.16, 0.41], [0.13, 0.44], [-0.005, 0.44], [-0.03, 0.4]], 0.108, 0.149, 0.86), grey, { ends: [null] });
    // In front the exhaust, the hoop for the other hand and the shield before it.
    g.body(block([[0.4, -0.1, 0.0, -0.05, 0.06, 0.012], [0.47, -0.092, -0.006, -0.042, 0.052, 0.012]]), 0x77838a);
    g.body(tube(5, [[-0.112, 0.29, 0.06], [-0.158, 0.29, 0.02], [-0.158, 0.29, -0.1], [-0.1, 0.29, -0.164], [0.1, 0.29, -0.164], [0.158, 0.29, -0.1], [0.158, 0.29, 0.02], [0.112, 0.29, 0.06]], 0.0205, [0, 1, 0]), black);
    g.body([[0.392, -0.1, 0.085], [0.412, -0.15, 0.112], [0.452, -0.205, 0.1]].map(([y, z, w]) => [[w, y - 0.009, z - 0.006], [w, y + 0.009, z + 0.006], [-w, y + 0.009, z + 0.006], [-w, y - 0.009, z - 0.006]]), black);
    // The bar, and a dark field on both sides of it.
    const x = 0.02, z = 0.058;
    g.body([[0.4, 0.066], [0.965, 0.067], [1.005, 0.053], [1.03, 0.024]].map(([y, w]) => [[x + 0.011, y, z - w], [x + 0.011, y, z + w], [x - 0.011, y, z + w], [x - 0.011, y, z - w]]), BRIGHT);
    for (const s of [-1, 1]) { const flat = (y0, y1, w, hex) => g.body([0.0105, 0.0125].map((d) => [[x + s * d, y0, z - w], [x + s * d, y0, z + w], [x + s * d, y1, z + w], [x + s * d, y1, z - w]]), hex); flat(0.52, 0.72, 0.021, black); flat(0.75, 0.79, 0.021, 0xf27a2c); }
  },
  // For bars and grilles: a yellow motor behind a black grip, the disc at its right, its guard on the side of his hand.
  cutter(g) {
    const yellow = 0xdb9a26, black = 0x262b2f, y = 0.72, z = 0.02;
    g.body(stem(6, [[-0.17, 0.026], [-0.155, 0.034], [0.06, 0.0305], [0.115, 0.042]]), black);
    g.body(block([[0.1, -0.056, 0.056, -0.056, 0.056, 0.022], [0.135, -0.082, 0.082, -0.082, 0.082, 0.03], [0.3, -0.086, 0.086, -0.086, 0.086, 0.03], [0.33, -0.078, 0.078, -0.078, 0.078, 0.028], [0.36, -0.086, 0.086, -0.086, 0.086, 0.03], [0.425, -0.062, 0.062, -0.062, 0.062, 0.024]]), (j) => (j === 2 || j === 3 ? black : yellow));
    g.body(block([[0.41, -0.05, 0.05, -0.055, 0.055, 0.018], [0.56, -0.054, 0.054, z - 0.062, z + 0.062, 0.02], [0.75, -0.05, 0.056, z - 0.06, z + 0.06, 0.02], [0.79, -0.03, 0.04, z - 0.04, z + 0.04, 0.014]]), IRON);
    g.body(tube(5, [[0, 0.5, -0.03], [0, 0.505, -0.1], [0, 0.52, -0.2], [0, 0.535, -0.3]], 0.0235, [1, 0, 0]), black);
    // Steel with a bright rim, a red label, the nut.
    g.body(lid(1, disc(12, y, z, 0.27), 0.076, 0.098, 0.985), KEEN, { ends: [STEEL, STEEL] });
    g.body(lid(1, disc(8, y, z, 0.112), 0.096, 0.103, 0.94), RED, { ends: [null] }); g.body(lid(1, disc(6, y, z, 0.034), 0.1, 0.122, 0.86), KEEN, { ends: [null] });
    g.body([0, 1, 2, 3, 4, 5].map((i) => { const a = P * (0.56 + (0.88 * i) / 5); return [[0.06, 0.2], [0.06, 0.292], [0.116, 0.292], [0.116, 0.281]].map(([x, r]) => [x, y + r * cos(a), z + r * sin(a)]); }), 0x8f231b);
  },
};
// Around something: a bar through some points that lie in one plane. axis: straight up from that plane.
const tube = (n, pts, r, axis) => pts.map((p, i) => { const d = sub(pts[min(pts.length - 1, i + 1)], pts[max(0, i - 1)]), l = hypot(...d), s = cross(d, axis).map((v) => v / l); return Array.from({ length: n }, (_, k) => { const a = ((k + 0.5) / n) * 2 * P; return p.map((v, c) => v + (axis[c] * sin(a) + s[c] * cos(a)) * r); }); });
// A box that stands along y, its corners broken: [height, left, right, top, bottom, how much is cut off].
const block = (list) => list.map(([y, x0, x1, z0, z1, c = 0.02]) => [[x0 + c, z0], [x1 - c, z0], [x1, z0 + c], [x1, z1 - c], [x1 - c, z1], [x0 + c, z1], [x0, z1 - c], [x0, z0 + c]].map(([x, z]) => [x, y, z]));
// Something flat on one side of a thing, s: on which one: its outline [z, y], how far out it begins and ends, and how much smaller it is there.
const lid = (s, line, x0, x1, k = 0.88) => { const m = [0, 1].map((c) => line.reduce((a, p) => a + p[c], 0) / line.length); return [[x0, 1], [x1, k]].map(([x, q]) => line.map(([z, y]) => [s * x, m[1] + (y - m[1]) * q, m[0] + (z - m[0]) * q])); };
const disc = (n, y, z, r) => Array.from({ length: n }, (_, i) => [z + r * sin(((i + 0.5) / n) * 2 * P), y + r * cos(((i + 0.5) / n) * 2 * P)]);
// The head of a pick: a square bar on its edge that gets thinner to both points. half: where its rows are, on one side.
function sickle(g, half, { y, drop, h, w, hex, low, keen }) {
  const far = half.at(-1), z = [...half.slice().reverse().map((v) => -v), ...half], n = z.length;
  g.body(z.map((v) => { const k = 1 - 0.93 * (abs(v) / far) ** 1.7, m = y - drop * v * v, tip = abs(v) === far, up = tip ? 0 : h * k, side = tip ? 0 : w * (0.35 + 0.65 * k); return [[0, m + up, v], [side, m, v], [0, m - up, v], [-side, m, v]]; }), (j, i) => (j === 0 || j === n - 2 ? keen : i === 0 || i === 3 ? hex : low));
}
// The iron around the end of a handle, its corners broken, with a stud on both sides if it has a colour of its own.
function collar(g, from, to, w, d, hex, stud, of = g) {
  const c = min(w, d) * 0.45, at = (y, k) => [[w, d - c], [w, c - d], [w - c, -d], [c - w, -d], [-w, c - d], [-w, d - c], [c - w, d], [w - c, d]].map(([x, z]) => [x * k, y, z * k]);
  g.body([at(from, 1), at(to - 0.014, 1), at(to, 0.86)], hex);
  if (stud) for (const s of [-1, 1]) of.body([0.98, 1.22].map((k, i) => [0, 1, 2, 3].map((j) => [s * w * k, (from + to) / 2 + (i ? 0.014 : 0.03) * sin((j * P) / 2), (i ? 0.014 : 0.03) * cos((j * P) / 2)])), stud, { ends: [null] });
}
export const isTool = (k) => Object.hasOwn(TOOLS, k);

// ---------- in his hand ----------
// Wood and iron share one stuff: half as shiny as metal is, or a facet would be a mirror, and one thing is one mesh. Only titanium is another
// one, it shines a little by itself.
let stuff = null;
// As item() gives them: mesh(where) hangs a new one there.
// What has been drawn anew comes from blades.js.
// The chain of the saw has a picture of its own that runs, see saw.js.
// picture: for a small one of it.
export const tool = (k, picture = false) => (k === "chainsaw" ? { mesh(at) { const g = new T.Group(); (picture ? portrait : forged)(k).mesh(g); g.add(running()); at?.add(g); return g; } } : isBlade(k) ? (picture ? portrait : forged)(k) : {
  mesh(at) {
    const all = [new Cage(), new Cage()], root = new T.Group();
    TOOLS[k](...all);
    all.forEach((c, i) => {
      if (!c.tri.length) return;
      const g = new T.BufferGeometry();
      for (const [name, list] of [["position", c.at], ["normal", c.to], ["color", c.tint]]) g.setAttribute(name, new T.Float32BufferAttribute(list, 3));
      g.setIndex(c.tri);
      const m = new T.Mesh(g, i ? metal() : (stuff ??= new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.62, metalness: 0.12 })));
      m.castShadow = m.receiveShadow = true;
      root.add(m);
    });
    if (k === "chainsaw") root.add(running());
    at?.add(root);
    return root;
  },
});
