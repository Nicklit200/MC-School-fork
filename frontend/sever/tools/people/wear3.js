// What he carries on his back: three bags, in the style of man.js, see cage.js. All of them are made for the thickest armour, 15 cm behind
// him: the game pushes them forward until they touch what he wears, see near() in people3d.js. Only their shoulder straps stay where they
// are drawn: there is a pair of them for everything he can wear on his body, laid upon it, and their ends run deep into the bag.
// x < 0 is the side one sees in his window: there hangs what hangs at a side.
import { clamp, mix, smooth } from "../tracer.js";
import { BODIES, PIECES as MAN, bonesTrunk } from "./man.js";
import { facets, hue, over, point } from "./cage.js";

const { abs, cos, hypot, max, min, sin } = Math, TURN = 2 * Math.PI;
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], unit = (a) => { const l = hypot(...a) || 1; return a.map((v) => v / l); };

// ---------- shapes ----------
// A bag from below upwards, its seam in the middle of the side that touches him: [height, half as wide, where it touches him, how far
// it stands out, how much its middle bulges, how much is cut off its corners, how much higher it is on the far side].
const sack = (list) => list.map(([y, w, a, b, belly = 0.018, c = 0.034, rise = 0]) => { const up = (z) => y + (rise * (z - a)) / (b - a || 1); return [[0, a], [w - c, a + 0.014], [w, a - c], [w, b + c], [w - c, b], [0, b - belly], [c - w, b], [-w, b + c], [-w, a - c], [c - w, a + 0.014]].map(([x, z]) => [x, up(z), z]); });
// A pocket: rings of eight around a middle. [height, x, z, half as wide, half as deep, cut corners].
const brick = (list) => list.map(([y, x, z, w, d, c = 0.012]) => [[-w, c - d], [-w, d - c], [c - w, d], [w - c, d], [w, d - c], [w, c - d], [w - c, -d], [c - w, -d]].map(([p, q]) => [x + p, y, z + q]));
// Something round, standing: [height, how thick], around a middle.
const round = (list, x, z, n = 8) => list.map(([y, r]) => Array.from({ length: n }, (_, i) => { const a = ((i + 0.5) / n) * TURN; return [x + r * sin(a), y, z + r * cos(a)]; }));
// A band that lies on something, open below, its edges sunk into it: [where, which way is out, half as wide]. Both ends go down as well.
const band = (pts, thick, sink = 0.012) => {
  const rows = pts.map(([p, n, w], i) => { const a = pts[max(0, i - 1)][0], b = pts[min(pts.length - 1, i + 1)][0], o = unit(n), s = unit(cross(b.map((v, c) => v - a[c]), o)), at = (k, h) => p.map((v, c) => v + s[c] * k * w + o[c] * h); return [at(-1, -sink), at(-1, thick), at(1, thick), at(1, -sink)]; });
  const down = (r) => [r[0], r[0], r[3], r[3]];
  return [down(rows[0]), ...rows, down(rows.at(-1))];
};
// A line [y, z] from his neck over the top of the bag and down behind: every point gets the way out of the bag there.
const along = (line) => line.map(([y, z], i) => { const a = line[max(0, i - 1)], b = line[min(line.length - 1, i + 1)], l = hypot(b[0] - a[0], b[1] - a[1]) || 1; return { y, z, n: [-(b[1] - a[1]) / l, (b[0] - a[0]) / l] }; });
// The flap that lies over it: its middle bulges, its sides hang down. rows: [y, z, half as wide, how far the sides hang, how much they are drawn up].
const flap = (rows, { belly = 0.014, thick = 0.014 } = {}) => {
  const line = along(rows), r = line.map(({ y, z, n }, i) => { const [, , w, drop = 0.035, lift = 0] = rows[i], at = (x, h, up = 0) => [x, y + n[0] * h + up, z + n[1] * h]; return [at(0.016 - w, -drop - 0.004, lift), at(-w, -drop, lift), at(0.034 - w, 0, lift * 0.3), at(0, belly), at(w - 0.034, 0, lift * 0.3), at(w, -drop, lift), at(w - 0.016, -drop - 0.004, lift)]; });
  // Its lower edge is as thick as felt.
  const { n } = line.at(-1);
  return [r[0].map(([x, y, z]) => [x * 0.96, y - 0.03, z]), ...r, r.at(-1).map(([x, y, z]) => [x * 0.985, y - n[0] * thick + 0.002, z - n[1] * thick])];
};
// A leather belt over that flap and down the bag, beside the middle: the same line, x and how far it lies over it.
const belt = (line, x, w, thick = 0.007, over = 0.006) => band(along(line).map(({ y, z, n }) => [[x, y + n[0] * over, z + n[1] * over], [0, ...n], w]), thick, 0.014);
// A buckle, or anything else that is a small flat box: around a point, facing where n points.
const plate = (p, n, w, h, t, cut = 0.8) => { const o = unit(n), s = unit(cross([0, 1, 0], o)), u = cross(o, s), at = (a, b, d) => p.map((v, c) => v + s[c] * a + u[c] * b + o[c] * d); return [[1, -0.012], [1, t * 0.7], [cut, t]].map(([k, d]) => [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => at(a * w * k, b * h * k, d))).concat([point(4, at(0, 0, t))]); };

// ---------- colours ----------
// Cloth gets darker towards the ground it is put down on, only not below: there it is dark by itself.
const cloth = (hex, low) => ({ p, n }) => over(over(hue(hex), hue(low), 0.75 * smooth(1.16, 0.98, p[1])), hue(hex), max(0, -n[1]));
const line = (c, hex, y, at, w) => over(c, hue(hex), 1 - smooth(w * 0.5, w, abs(y - at)));
const leather = (hex, edge) => ({ p, u }) => over(hue(hex), hue(edge), 0.7 * smooth(0.32, 0.5, abs(u - 0.5)) * (p ? 1 : 0));
// The frame of metal and what is seen in it.
const buckle = (x, y, w, h, metal, inside) => ({ p }) => over(hue(metal), hue(inside), smooth(1.05, 0.85, max(abs(abs(p[0]) - x) / w, abs(p[1] - y) / h)));
const load = () => [["torso", 1]];

// ---------- the shoulder straps ----------
// Everything that can be on his body when a strap comes over it. The clothes are drawn in files of their own; one that is not there yet is left out.
const CLOTHES = [MAN, ...(await Promise.all(["./wear1.js", "./wear2.js"].map((f) => import(f).then((m) => m.PIECES, () => []))))].flat();
const worn = (k, lady) => CLOTHES.filter((p) => [p.for].flat().some((v) => v.split("&").every((w) => ["body:" + k, lady ? "sex:lady" : "sex:man"].includes(w))));
// How far the outermost cloth is from a point on his skin, along the way out. Sleeves do not count, they move away with his arms. What stands
// out further than that is a plate, and the strap runs below it.
const FAR = 0.046, cages = {};
// Which fields of a piece hang on his trunk. Asked of the man, as the mill does: some clothes only know it of him.
const still = (o) => new Set(facets(o, 0).fields.filter(({ q }) => q.every((v) => !/up|low|hand/.test([...o.bones(v)].sort((a, b) => b[1] - a[1])[0][0]))).map(({ i, j }) => j * 1000 + i));
function height(k, lady, p, n) {
  const tris = (cages[k + lady] ??= worn(k, lady).flatMap((o) => { const trunk = still(o); return facets(o, lady).fields.filter(({ i, j }) => trunk.has(j * 1000 + i)).flatMap(({ q }) => [[q[0], q[1], q[2]], [q[0], q[2], q[3]]]); }));
  let far = 0;
  for (const [a, b, c] of tris) {
    const e = sub(b, a), f = sub(c, a), h = cross(n, f), det = dot(e, h);
    if (abs(det) < 1e-10) continue;
    const s = sub(p, a), u = dot(s, h) / det, q = cross(s, e), v = dot(n, q) / det, t = dot(f, q) / det;
    if (u > -0.01 && v > -0.01 && u + v < 1.01 && t > far && t < FAR) far = t;
  }
  return far;
}
// From the bag over the shoulder, down the chest beside the arm, below the arm and back into the bag: a line on his skin, which way is out, half as
// wide. aside: what has a broad collar sends it further out.
const STRAP = [
  [[0.09, 1.38, -0.185], [0, 0.3, -1], 0.024], [[0.094, 1.436, -0.122], [0, 0.5, -1], 0.026], [[0.102, 1.476, -0.076], [0.05, 0.85, -0.55], 0.028], [[0.108, 1.49, -0.012], [0.12, 1, 0.02], 0.029], [[0.111, 1.471, 0.056], [0.18, 0.8, 0.55], 0.029],
  [[0.115, 1.415, 0.114], [0.25, 0.35, 0.9], 0.028], [[0.12, 1.345, 0.135], [0.42, 0.04, 0.9], 0.027], [[0.127, 1.28, 0.108], [0.5, -0.12, 0.86], 0.024], [[0.138, 1.217, 0.073], [0.8, -0.08, 0.6], 0.014], [[0.151, 1.16, 0.004], [1, 0, 0], 0.012], [[0.132, 1.1, -0.066], [0.72, 0, -0.68], 0.012], [[0.114, 1.06, -0.16], [0.6, 0, -0.8], 0.012],
], THIN = 8, ASIDE = { flightjacket: 0.012, vest: 0.006, suit: 0.02, armor: 0.008, titanarmor: 0.008 };
const laid = {};
function strap(k, lady, wide, thick) {
  return (laid[[k, lady, wide, thick]] ??= (() => {
    const slim = lady ? 0.9 : 1, line = STRAP.map(([[x, y, z], n, w], i) => [[(x + (ASIDE[k] || 0) * smooth(1.3, 1.4, y)) * slim, y, z * slim], unit(n), i < THIN ? w * wide : w]);
    // The highest place below its whole width; then it is drawn tight: over a hollow it runs straight.
    const high = line.map(([p, n, w], i) => { const s = unit(cross(sub(line[min(i + 1, line.length - 1)][0], line[max(0, i - 1)][0]), n)); return max(...[-1, 0, 1].map((e) => height(k, lady, p.map((v, c) => v + s[c] * w * e - n[c] * 0.006), n) - 0.006)); });
    for (let t = 0; t < 12; t++) for (let i = 1; i < high.length - 1; i++) high[i] = max(high[i], (high[i - 1] + high[i + 1]) / 2);
    const rows = band(line, 0, 0), last = rows.length - 1;
    return rows.map((r, j) => { const i = clamp(j - 1, 0, line.length - 1), n = line[i][1]; return r.map((v, c) => { const h = high[i] + (j && j < last && c % 3 ? (i < THIN ? thick : 0.01) : -0.012); return v.map((q, a) => q + n[a] * h); }); });
  })());
}
// Inside the bag it goes where the bag goes, and not with his hips.
const bonesStrap = (p) => (p[2] < -0.09 ? [["torso", 1]] : bonesTrunk(p));
// bags: which of them have such straps. On his skin they are thick and soft, on a jacket a little flatter.
const WEARS = ["none", ...Object.keys(BODIES)], straps = (name, bags, wide, thick, hex, edge, thin) => WEARS.map((k) => ({ id: "strap-" + name + "-" + k, for: bags.map((b) => "back:" + b + "&body:" + k), sides: true, ring: false, away: [0.09, 1.3, 0], size: [20, 90], soft: 0.25, bones: bonesStrap, deep: 0.35, rows: (l) => strap(k, l, wide, k === "none" ? thick : thick * 0.7), paint: ({ p, u }) => over(over(hue(hex), hue(edge), 0.8 * smooth(0.27, 0.36, abs(u - 0.5))), hue(thin), smooth(1.262, 1.245, p[1])) }));
const all = (bag) => ({ for: "back:" + bag, bones: load, with: [bag + "-*"] });

// ---------- the first one ----------
// Olive canvas and a flap of sand, two leather belts, a pocket at one side: sewn from what there was.
const OLIVE = 0x686745, OLIVE2 = 0x494832, SAND = 0xb3996b, SAND2 = 0x8b734b, TAN = 0x6b4027, TAN2 = 0x8d5a38, METAL = 0xc3c2b4;
const LID = [[1.418, -0.158, 0.138, 0.03], [1.446, -0.196, 0.15, 0.034], [1.444, -0.268, 0.157, 0.036], [1.408, -0.327, 0.16, 0.036], [1.318, -0.356, 0.16, 0.036], [1.232, -0.366, 0.15, 0.034, 0.026]];
const pack = [
  { id: "pack-body", size: [150, 100], soft: 0.4, ...all("pack"), paint: cloth(OLIVE, OLIVE2), rows: () => [point(10, [0, 0.985, -0.245]), ...sack([[0.992, 0.118, -0.178, -0.3, 0.012], [1.03, 0.146, -0.156, -0.332], [1.12, 0.158, -0.153, -0.352, 0.024], [1.2, 0.153, -0.153, -0.34, 0.02], [1.33, 0.147, -0.153, -0.325], [1.42, 0.134, -0.156, -0.3]]), point(10, [0, 1.43, -0.23])] },
  { id: "pack-flap", size: [100, 90], soft: 0.4, ring: false, away: [0, 1.25, -0.24], ...all("pack"), rows: () => flap(LID), paint: ({ p, v }) => line(over(hue(SAND), hue(SAND2), 0.5 * smooth(1.36, 1.22, p[1])), SAND2, v, 0.9, 0.02) },
  { id: "pack-belt", size: [22, 100], soft: 0.2, sides: true, ring: false, away: [0.07, 1.2, -0.25], ...all("pack"), rows: () => belt([[1.452, -0.262], [1.412, -0.334], [1.318, -0.363], [1.225, -0.375], [1.19, -0.358], [1.115, -0.364], [1.075, -0.354]], 0.074, 0.0165), paint: leather(TAN, TAN2) },
  { id: "pack-buckle", size: [28, 28], soft: 0.1, sides: true, ...all("pack"), rows: () => plate([0.074, 1.196, -0.366], [0, 0, -1], 0.025, 0.021, 0.013), paint: buckle(0.074, 1.196, 0.014, 0.011, METAL, TAN) },
  // The pocket with a lid of its own.
  { id: "pack-pocket", size: [90, 60], soft: 0.3, ...all("pack"), paint: ({ p }) => (p[1] > 1.1475 ? line(hue(SAND), SAND2, p[1], 1.158, 0.005) : over(hue(OLIVE), hue(OLIVE2), 0.6 * smooth(1.1, 1.02, p[1]))),
    rows: () => [point(8, [-0.17, 1.022, -0.275]), ...brick([[1.026, -0.17, -0.275, 0.026, 0.038], [1.05, -0.172, -0.275, 0.034, 0.05], [1.148, -0.17, -0.275, 0.032, 0.049], [1.146, -0.172, -0.275, 0.038, 0.057], [1.19, -0.17, -0.275, 0.035, 0.055], [1.212, -0.164, -0.275, 0.022, 0.045]]), point(8, [-0.16, 1.216, -0.275])] },
  { id: "pack-grip", size: [40, 20], soft: 0.2, ring: false, away: [0, 1.4, -0.19], ...all("pack"), rows: () => band([[-0.036, 1.44], [-0.03, 1.472], [0, 1.482], [0.03, 1.472], [0.036, 1.44]].map(([x, y], i) => [[x, y, -0.19], [[-1, 0.2, 0], [-0.7, 0.7, 0], [0, 1, 0], [0.7, 0.7, 0], [1, 0.2, 0]][i], 0.011]), 0.006, 0.004), paint: leather(TAN, TAN2) },
];

// ---------- the big one ----------
// Taller, of warm brown canvas, for a long way: a red blanket rolled up on top of it, a pocket behind, a tin mug that hangs at its side.
const BROWN = 0x735238, BROWN2 = 0x4c3422, FAWN = 0x916b47, FAWN2 = 0x6b4a2f, DARK = 0x3a271b, DARK2 = 0x5a3e2a, WOOL = 0xa32a22, WOOL2 = 0x6e1a17, CREAM = 0xcdb892, TIN = 0xb9bfbc;
const LID2 = [[1.462, -0.159, 0.148, 0.03], [1.492, -0.2, 0.163, 0.036], [1.49, -0.288, 0.171, 0.038], [1.452, -0.35, 0.174, 0.038], [1.35, -0.384, 0.174, 0.038], [1.262, -0.395, 0.163, 0.036, 0.028]];
const ROLL = [1.543, -0.262, 0.056], coil = (x, r) => Array.from({ length: 8 }, (_, i) => { const a = ((i + 0.5) / 8) * TURN; return [x, ROLL[0] + r * cos(a), ROLL[1] + r * sin(a)]; });
const bigpack = [
  { id: "bigpack-body", size: [150, 120], soft: 0.4, ...all("bigpack"), paint: cloth(BROWN, BROWN2), rows: () => [point(10, [0, 0.957, -0.255]), ...sack([[0.963, 0.128, -0.18, -0.315, 0.012], [1.002, 0.16, -0.156, -0.354], [1.11, 0.172, -0.153, -0.376, 0.024], [1.2, 0.166, -0.153, -0.366, 0.02], [1.36, 0.161, -0.153, -0.352], [1.466, 0.146, -0.157, -0.32]]), point(10, [0, 1.476, -0.24])] },
  { id: "bigpack-flap", size: [110, 90], soft: 0.4, ring: false, away: [0, 1.25, -0.25], ...all("bigpack"), rows: () => flap(LID2), paint: ({ p, v }) => line(over(hue(FAWN), hue(FAWN2), 0.5 * smooth(1.4, 1.26, p[1])), FAWN2, v, 0.9, 0.02) },
  { id: "bigpack-belt", size: [22, 100], soft: 0.2, sides: true, ring: false, away: [0.12, 1.2, -0.25], ...all("bigpack"), rows: () => belt([[1.455, -0.352], [1.352, -0.385], [1.256, -0.397], [1.215, -0.374], [1.12, -0.38], [1.055, -0.37]], 0.128, 0.0165, 0.007, 0.002), paint: leather(DARK, DARK2) },
  { id: "bigpack-buckle", size: [28, 28], soft: 0.1, sides: true, ...all("bigpack"), rows: () => plate([0.128, 1.225, -0.382], [0, 0, -1], 0.025, 0.021, 0.013), paint: buckle(0.128, 1.225, 0.014, 0.011, 0xb08a4a, DARK) },
  { id: "bigpack-pocket", size: [100, 60], soft: 0.3, ...all("bigpack"), paint: ({ p }) => (p[1] > 1.1565 ? line(hue(FAWN), FAWN2, p[1], 1.168, 0.005) : over(hue(BROWN), hue(BROWN2), 0.7 * smooth(1.1, 1.0, p[1]))),
    rows: () => [point(8, [0, 1.004, -0.385]), ...brick([[1.008, 0, -0.387, 0.08, 0.026], [1.036, 0, -0.388, 0.1, 0.043, 0.018], [1.157, 0, -0.387, 0.098, 0.041, 0.018], [1.155, 0, -0.387, 0.106, 0.05, 0.018], [1.2, 0, -0.387, 0.103, 0.047, 0.018], [1.222, 0, -0.38, 0.088, 0.03]]), point(8, [0, 1.226, -0.37])] },
  // The blanket: its end shows how it is rolled up, a pale stripe runs around it near both ends.
  { id: "bigpack-roll", size: [120, 60], soft: 0.3, ...all("bigpack"), rows: () => [point(8, [-0.196, ROLL[0], ROLL[1]]), coil(-0.205, 0.046), coil(-0.196, 0.057), coil(-0.1, 0.0545), coil(0, 0.058), coil(0.1, 0.0545), coil(0.196, 0.057), coil(0.205, 0.046), point(8, [0.196, ROLL[0], ROLL[1]])],
    paint: ({ p }) => { const x = abs(p[0]), r = hypot(p[1] - ROLL[0], p[2] - ROLL[1]); return x > 0.194 && r < 0.05 ? over(hue(WOOL), hue(WOOL2), 1 - smooth(0.002, 0.006, abs(r - 0.026)) * 0.85) : over(hue(WOOL), hue(CREAM), smooth(0.014, 0.011, abs(x - 0.158))); } },
  { id: "bigpack-tie", size: [20, 90], soft: 0.2, sides: true, ring: false, away: [0.1, ROLL[0], ROLL[1]], ...all("bigpack"), paint: leather(DARK, DARK2), rows: () => band(Array.from({ length: 8 }, (_, i) => { const a = -2.15 + (i * 4.3) / 7; return [[0.1, ROLL[0] + 0.055 * cos(a), ROLL[1] - 0.055 * sin(a)], [0, cos(a), -sin(a)], 0.013]; }), 0.006) },
  { id: "bigpack-mug", size: [60, 40], soft: 0.25, ...all("bigpack"), rows: () => [point(8, [-0.216, 1.13, -0.3]), ...round([[1.13, 0.035], [1.206, 0.04], [1.212, 0.0425], [1.218, 0.04], [1.21, 0.035]], -0.216, -0.3), point(8, [-0.216, 1.15, -0.3])], paint: ({ p, j }) => (j > 4 ? hue(0x3b4040) : over(hue(TIN), hue(0x6d7473), 0.8 * smooth(1.204, 1.21, p[1]))) },
  { id: "bigpack-ear", size: [40, 16], soft: 0.2, ...all("bigpack"), paint: () => hue(TIN), rows: () => [[1.198, -0.335], [1.202, -0.362], [1.18, -0.373], [1.156, -0.364], [1.146, -0.335]].map(([y, z], i) => { const v = [[1, 0], [0.7, -0.7], [0, -1], [-0.7, -0.7], [-1, 0]][i]; return [[-0.008, 0.004], [0.008, 0.004], [0.008, -0.004], [-0.008, -0.004]].map(([x, h]) => [-0.216 + x, y + v[0] * h, z + v[1] * h]); }) },
  { id: "bigpack-loop", size: [16, 24], soft: 0.2, ring: false, away: [-0.15, 1.18, -0.33], ...all("bigpack"), paint: leather(DARK, DARK2), rows: () => band([[[-0.138, 1.262, -0.352], [-0.6, 0.8, 0], 0.009], [[-0.176, 1.246, -0.353], [-0.5, 0.86, 0], 0.009], [[-0.21, 1.212, -0.355], [-0.85, 0.5, 0], 0.009], [[-0.221, 1.182, -0.357], [-1, 0.1, 0], 0.009]], 0.005, 0.003) },
];

// ---------- the one of the army ----------
// Hard edges, dark grey green, black webbing: a lid like a box, two pouches behind with a rope between lid and pouches, a bottle at the side.
const MOSS = 0x4d5846, MOSS2 = 0x313a2d, POUCH = 0x5d6853, POUCH2 = 0x434d3b, COAL = 0x23271f, COAL2 = 0x3b4236, HEMP = 0xb09a72, HEMP2 = 0x77664a, ALU = 0x9aa39c;
// A long turn of rope that hangs behind him, of two strands: the groove between them is a corner of its own.
const turn = (a) => [[-1, -0.5], [-0.75, 0.75], [-0.3, 1], [0, 0.55], [0.3, 1], [0.75, 0.75], [1, -0.5]].map(([o, h]) => { const q = 0.021 * o; return [(0.046 + q) * sin(a), 1.304 + (0.073 + q) * cos(a), -0.372 - 0.026 * h]; });
const armypack = [
  { id: "armypack-body", size: [150, 120], soft: 0.12, ...all("armypack"), paint: cloth(MOSS, MOSS2), rows: () => [point(10, [0, 0.955, -0.255]), ...sack([[0.957, 0.146, -0.165, -0.333, 0.004, 0.022], [0.985, 0.168, -0.153, -0.353, 0.005, 0.026], [1.2, 0.173, -0.153, -0.362, 0.006, 0.026], [1.43, 0.168, -0.153, -0.352, 0.005, 0.026]]), point(10, [0, 1.432, -0.25])] },
  { id: "armypack-lid", size: [130, 60], soft: 0.1, ...all("armypack"), paint: ({ p }) => line(hue(p[1] > 1.485 ? POUCH : MOSS), COAL, p[1], 1.42, 0.004), rows: () => [point(10, [0, 1.41, -0.25]), ...sack([[1.404, 0.18, -0.151, -0.372, 0.008, 0.026], [1.462, 0.181, -0.151, -0.374, 0.008, 0.026, 0.012], [1.488, 0.158, -0.168, -0.345, 0.006, 0.026, 0.016]]), point(10, [0, 1.502, -0.265])] },
  { id: "armypack-pouch", size: [90, 60], soft: 0.12, sides: true, ...all("armypack"), paint: ({ p }) => (p[1] > 1.1315 ? line(hue(POUCH), POUCH2, p[1], 1.142, 0.004) : over(hue(MOSS), hue(MOSS2), 0.6 * smooth(1.08, 0.99, p[1]))),
    rows: () => [point(8, [0.086, 0.982, -0.385]), ...brick([[0.985, 0.086, -0.386, 0.06, 0.03, 0.01], [1.004, 0.086, -0.387, 0.072, 0.044, 0.012], [1.132, 0.086, -0.387, 0.072, 0.044, 0.012], [1.13, 0.086, -0.387, 0.078, 0.052, 0.012], [1.186, 0.086, -0.387, 0.077, 0.05, 0.012], [1.204, 0.086, -0.38, 0.066, 0.034, 0.01]]), point(8, [0.086, 1.206, -0.37])] },
  { id: "armypack-tab", size: [18, 40], soft: 0.1, sides: true, ring: false, away: [0.086, 1.15, -0.36], ...all("armypack"), paint: () => hue(COAL), rows: () => band(along([[1.2, -0.408], [1.184, -0.437], [1.134, -0.439], [1.096, -0.4325]]).map(({ y, z, n }) => [[0.086, y, z], [0, ...n], 0.012]), 0.005) },
  { id: "armypack-clip", size: [24, 24], soft: 0.1, sides: true, ...all("armypack"), rows: () => plate([0.086, 1.118, -0.436], [0, 0, -1], 0.018, 0.014, 0.01, 0.75), paint: () => hue(0x15181a) },
  // The webbing that holds the lid down, on both sides of the rope.
  { id: "armypack-web", size: [18, 60], soft: 0.1, sides: true, ring: false, away: [0.12, 1.3, -0.3], ...all("armypack"), paint: () => hue(COAL), rows: () => band(along([[1.478, -0.366], [1.46, -0.379], [1.402, -0.377], [1.392, -0.358], [1.19, -0.364]]).map(({ y, z, n }) => [[0.128, y, z], [0, ...n], 0.013]), 0.005) },
  { id: "armypack-snap", size: [24, 24], soft: 0.1, sides: true, ...all("armypack"), rows: () => plate([0.128, 1.336, -0.363], [0, 0, -1], 0.021, 0.019, 0.013, 0.75), paint: () => hue(0x15181a) },
  { id: "armypack-rope", size: [130, 40], soft: 0.3, ...all("armypack"), rows: () => Array.from({ length: 11 }, (_, i) => turn((i / 10) * TURN)), paint: ({ i, p }) => over(hue(HEMP), hue(HEMP2), (i === 2 || i === 3 ? 0.55 : 0) + 0.3 * smooth(1.3, 1.23, p[1])) },
  { id: "armypack-tie", size: [40, 16], soft: 0.1, ring: false, away: [0, 1.3, -0.37], ...all("armypack"), paint: () => hue(COAL), rows: () => band([[-0.082, -0.362, -1, -0.4], [-0.066, -0.394, -0.8, -0.8], [-0.045, -0.404, -0.2, -1], [0.045, -0.404, 0.2, -1], [0.066, -0.394, 0.8, -0.8], [0.082, -0.362, 1, -0.4]].map(([x, z, a, b]) => [[x, 1.316, z], [a, 0, b], 0.014]), 0.004) },
  { id: "armypack-bottle", size: [70, 70], soft: 0.3, ...all("armypack"), rows: () => [point(8, [-0.206, 0.998, -0.3]), ...round([[1.0, 0.034], [1.012, 0.0425], [1.1, 0.0425], [1.1, 0.0365], [1.17, 0.0365], [1.196, 0.021], [1.197, 0.0235], [1.226, 0.0225]], -0.206, -0.3), point(8, [-0.206, 1.23, -0.3])], paint: ({ j }) => hue(j < 3 ? POUCH2 : j === 3 ? COAL : j < 6 ? ALU : 0x1c2023) },
];

// From one strap of the army to the other across his chest, on everything he wears.
const chest = WEARS.map((k) => ({ id: "strap-chest-" + k, for: "back:armypack&body:" + k, sides: true, size: [30, 12], soft: 0.25, ring: false, away: [0, 1.35, 0], bones: bonesTrunk, deep: 0.35, paint: ({ p }) => over(hue(COAL), hue(0x15181a), smooth(0.022, 0.018, p[0])),
  rows: (l) => { const line = [[0, 0.115, 0], [0.05, 0.14, 0.12], [0.106, 0.14, 0.4]].map(([x, z, n]) => [[x * (l ? 0.9 : 1), 1.362 - x * 0.06, z * (l ? 0.9 : 1)], unit([n, 0, 1])]), high = line.map(([p, n]) => height(k, l, p.map((v, c) => v - n[c] * 0.012), n) - 0.012); high[1] = max(high[1], (high[0] + high[2]) / 2); high[0] = max(high[0], high[1] - 0.006); return band(line.map(([p, n], i) => [p.map((v, c) => v + n[c] * high[i]), i ? n : [0, 0, 1], 0.011]), 0.009).slice(1); } }));

// Leather for the first two, webbing for the third.
export const PIECES = [...pack, ...bigpack, ...armypack, ...straps("pack", ["pack", "bigpack"], 0.96, 0.017, 0x55341f, 0x84583a, DARK2), ...straps("armypack", ["armypack"], 1.08, 0.019, COAL2, COAL, COAL), ...chest];

