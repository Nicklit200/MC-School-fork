// What he wears, part one: the field jacket, the jacket of a pilot, jeans, field trousers, leather boots, army boots. Where something is
// worn the body below is gone (man.js), so cloth only has to keep clear of other cloth, of his neck and his hands. Metres, rows from below
// upwards, see cage.js.
import { clamp, mix, smooth } from "../tracer.js";
import { blot, eight, half, hue, over, point, stroke } from "./cage.js";
import { bonesArm, bonesFoot, bonesLeg, bonesPants, bonesTrunk, her, slim, tube } from "./man.js";

const { PI, abs, cos, hypot, max, sin } = Math;
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], unit = (a) => { const l = hypot(...a) || 1; return a.map((v) => v / l); };

// ---------- what lies on cloth ----------
// Where a line from o along d leaves a cage for the last time, and where the cloth looks to there.
function onto(R, [o, d]) {
  let best = { t: -1 };
  for (let j = 0; j < R.length - 1; j++) for (let i = 0, w = R[j].length; i < w; i++) {
    const q = [R[j][i], R[j][(i + 1) % w], R[j + 1][(i + 1) % w], R[j + 1][i]];
    for (const [a, b, c] of [[q[0], q[1], q[2]], [q[0], q[2], q[3]]]) {
      const e = sub(b, a), f = sub(c, a), p = cross(d, f), det = dot(e, p), v = sub(o, a), u = dot(v, p) / det, r = cross(v, e), s = dot(d, r) / det, t = dot(f, r) / det;
      if (abs(det) > 1e-12 && u > -1e-6 && s > -1e-6 && u + s < 1.000001 && t > best.t) { const n = unit(cross(e, f)); best = { t, n: dot(n, d) < 0 ? n.map((k) => -k) : n }; }
    }
  }
  if (best.t < 0) throw new Error("nothing there at " + o);
  return { p: add(o, d, best.t), n: best.n };
}
const FRONT = (a, y) => [[a, y, 0], [0, 0, 1]], BACK = (a, y) => [[a, y, 0], [0, 0, -1]], SIDE = (a, y) => [[0.12, y, a], [1, 0, 0]];
// A flat box on it: a pocket, its flap, a patch. pts: its corners, seen from there: [to the side, height]. It begins a little inside of the
// cloth and stands out as far as high; slope: how much smaller its face is than its foot.
const box = (R, from, pts, high, slope = 0.12) => {
  const hits = pts.map(([a, y]) => onto(R, from(a, y))), n = unit(hits.reduce((s, h) => add(s, h.n), [0, 0, 0])), foot = hits.map((h) => add(h.p, n, -0.004)), top = hits.map((h) => add(h.p, n, high)), mid = top.reduce((s, v) => add(s, v, 1 / top.length), [0, 0, 0]);
  return [foot, top.map((v) => add(v, sub(mid, v), slope)), point(pts.length, add(mid, n, 0.001))];
};

// ---------- sleeves ----------
// Eight corners around an arm like eight(), and turned: with a the outside goes up, so the last ring looks to the neck and the cloth runs
// over the shoulder. b and c: how much the ring rises to the outside and to the front, for a fold that goes across.
const cuff = ([y, x, z, ri, ro, rf, rb, a = 0, b = 0, c = 0]) => eight([0, 0, 0, ri, ro, rf, rb]).map(([X, , Z]) => [x + X * cos(a), y + X * sin(a) + (X / 0.05) * b + (Z / 0.05) * c, z + Z]);

// ---------- the field jacket ----------
const OLIVE = hue(0x5a6142), MOSS = hue(0x474d34), FLEECE = hue(0x8a7656), INK = hue(0x26271f), PALE = hue(0x686f4d);
// The cloth is a little lighter where the sky reaches it.
const sky = (c, y, low = 0.84, high = 1.46) => { const k = mix(0.88, 1.06, smooth(low, high, y)); return c.map((v) => v * k); };
// Its skirt goes with his thighs, as the trousers below it do.
const bonesCoat = (p) => (p[1] > 0.985 ? bonesTrunk(p) : bonesPants([abs(p[0]), max(p[1], 0.83), p[2]]));
const COAT = [
  [0.85, [[0, 0.112], [0.056, 0.116], [0.112, 0.106], [0.163, 0.062], [0.186, 0], [0.165, -0.07], [0.106, -0.124], [0, -0.128]]],
  [0.842, [[0, 0.124], [0.06, 0.129], [0.122, 0.118], [0.178, 0.07], [0.203, 0], [0.18, -0.078], [0.116, -0.137], [0, -0.141]]],
  [0.93, [[0, 0.122], [0.06, 0.127], [0.12, 0.114], [0.173, 0.067], [0.194, -0.002], [0.174, -0.075], [0.112, -0.132], [0, -0.135]]],
  [1.0, [[0, 0.116], [0.058, 0.12], [0.112, 0.105], [0.158, 0.06], [0.174, 0], [0.158, -0.062], [0.104, -0.11], [0, -0.112]]],
  [1.02, [[0, 0.108], [0.054, 0.111], [0.104, 0.097], [0.147, 0.055], [0.161, 0], [0.147, -0.055], [0.098, -0.097], [0, -0.099]]],
  [1.052, [[0, 0.108], [0.054, 0.112], [0.104, 0.098], [0.147, 0.055], [0.161, 0.001], [0.148, -0.054], [0.098, -0.096], [0, -0.097]]],
  [1.07, [[0, 0.123, 1.076], [0.06, 0.131, 1.07], [0.116, 0.119, 1.06], [0.166, 0.068, 1.066], [0.183, 0.002, 1.072], [0.168, -0.065, 1.066], [0.112, -0.113, 1.07], [0, -0.113, 1.078]]],
  [1.16, [[0, 0.128], [0.061, 0.136], [0.12, 0.122], [0.17, 0.072], [0.186, 0.004], [0.174, -0.066], [0.118, -0.118], [0, -0.119]]],
  [1.3, [[0, 0.142], [0.064, 0.158], [0.128, 0.148], [0.18, 0.095], [0.197, 0.006], [0.183, -0.075], [0.122, -0.138], [0, -0.135]]],
  [1.39, [[0, 0.134], [0.064, 0.149], [0.13, 0.137], [0.186, 0.088], [0.204, 0.004], [0.188, -0.074], [0.122, -0.14], [0, -0.138]]],
  [1.445, [[0, 0.108], [0.056, 0.119], [0.122, 0.109], [0.176, 0.067], [0.196, 0], [0.18, -0.06], [0.118, -0.122], [0, -0.127]]],
  [1.484, [[0, 0.078], [0.046, 0.086], [0.1, 0.075], [0.143, 0.044], [0.158, -0.003], [0.143, -0.047], [0.094, -0.09], [0, -0.108]]],
  [1.503, [[0, 0.056], [0.034, 0.058], [0.062, 0.044], [0.076, 0.018], [0.08, -0.012], [0.074, -0.042], [0.054, -0.066], [0, -0.08]]],
].map(([y, r]) => half(y, r));
const SLEEVE = [
  [0.82, 0.212, 0.008, 0.026, 0.027, 0.031, 0.031], [0.813, 0.212, 0.008, 0.035, 0.036, 0.041, 0.041], [0.86, 0.212, 0.007, 0.037, 0.038, 0.043, 0.043], [0.866, 0.212, 0.007, 0.044, 0.046, 0.051, 0.051],
  [0.94, 0.212, 0.005, 0.046, 0.05, 0.052, 0.052], [1.035, 0.212, 0.003, 0.051, 0.057, 0.063, 0.055, 0, 0.004, -0.008], [1.066, 0.212, -0.001, 0.045, 0.051, 0.046, 0.058, 0, 0.008, 0.006], [1.105, 0.212, 0, 0.051, 0.057, 0.06, 0.057, 0, 0.002, 0.006],
  [1.2, 0.212, 0.001, 0.054, 0.06, 0.068, 0.064], [1.3, 0.212, 0, 0.058, 0.068, 0.072, 0.07, 0.06], [1.366, 0.21, 0, 0.066, 0.074, 0.077, 0.074, 0.42], [1.4, 0.194, 0, 0.072, 0.07, 0.075, 0.073, 0.9], [1.402, 0.158, -0.001, 0.076, 0.066, 0.066, 0.066, 1.35],
].map(cuff);
const RUFF = [
  half(1.5, [[0, 0.06, 1.476], [0.03, 0.06, 1.49], [0.056, 0.046], [0.07, 0.02], [0.074, -0.012], [0.068, -0.042], [0.05, -0.066], [0, -0.078]]),
  half(1.48, [[0, 0.09, 1.462], [0.036, 0.101, 1.462], [0.08, 0.084, 1.468], [0.114, 0.044, 1.478], [0.124, -0.008, 1.484], [0.112, -0.056, 1.482], [0.075, -0.094, 1.48], [0, -0.112, 1.478]]),
  half(1.51, [[0, 0.09, 1.478], [0.04, 0.111, 1.488], [0.087, 0.092, 1.502], [0.119, 0.048, 1.514], [0.128, -0.01, 1.52], [0.116, -0.06, 1.522], [0.078, -0.1, 1.524], [0, -0.118, 1.526]]),
  half(1.54, [[0, 0.082, 1.486], [0.038, 0.098, 1.508], [0.079, 0.081, 1.53], [0.104, 0.042, 1.548], [0.11, -0.01, 1.556], [0.1, -0.054, 1.56], [0.068, -0.089, 1.564], [0, -0.104, 1.566]]),
  half(1.54, [[0, 0.07, 1.484], [0.033, 0.078, 1.5], [0.063, 0.062, 1.522], [0.082, 0.03, 1.54], [0.086, -0.01, 1.548], [0.079, -0.046, 1.552], [0.055, -0.074, 1.555], [0, -0.086, 1.556]]),
  half(1.5, [[0, 0.056, 1.474], [0.028, 0.056, 1.486], [0.054, 0.044], [0.067, 0.018], [0.07, -0.012], [0.065, -0.042], [0.047, -0.064], [0, -0.074]]),
];
const lady = (rows) => (l) => (l ? her(rows) : rows), arm = (rows, k = 0.86) => (l) => (l ? slim(rows, 0.206, k) : rows);
const strip = (R, w, high, ys) => ys.map((y) => [-w, w].map((x) => { const h = onto(R, FRONT(x, y)); return [x, y, h.p[2] + high]; }));
const HIP = [[0.052, 0.864], [0.146, 0.864], [0.142, 0.96], [0.052, 0.96]], HIPFLAP = [[0.048, 0.934], [0.099, 0.924], [0.15, 0.934], [0.145, 0.97], [0.048, 0.97]];
const CHEST = [[0.046, 1.262], [0.116, 1.262], [0.119, 1.346], [0.047, 1.346]], CHESTFLAP = [[0.043, 1.325], [0.082, 1.314], [0.121, 1.325], [0.122, 1.355], [0.044, 1.355]];
const jacket = [
  { id: "jacket-body", for: "body:jacket", size: [200, 190], soft: 0.34, rows: lady(COAT), bones: bonesCoat, with: ["jacket-ruff", "jacket-hip*", "jacket-chest*"], paint: ({ p, j }) => (j === 4 ? sky(MOSS, p[1]) : sky(OLIVE, p[1])) },
  { id: "jacket-sleeve", for: "body:jacket", sides: true, size: [96, 190], soft: 0.3, rows: arm(SLEEVE), bones: bonesArm, paint: ({ p, j }) => sky(j < 3 ? MOSS : OLIVE, p[1]) },
  { id: "jacket-ruff", for: "body:jacket", size: [150, 60], soft: 0.3, rows: lady(RUFF), bones: bonesTrunk, paint: ({ p }) => sky(FLEECE, p[1], 1.46, 1.54), reach: 0.06 },
  { id: "jacket-zip", for: "body:jacket", ring: false, away: [0, 1.2, 0], size: [8, 120], soft: 0.1, rows: lady(strip(COAT, 0.0055, 0.003, [0.846, 0.93, 1.0, 1.02, 1.052, 1.076, 1.16, 1.3, 1.39, 1.445, 1.47])), bones: bonesCoat, paint: () => INK, deep: 0.2 },
  { id: "jacket-hip", for: "body:jacket", sides: true, size: [40, 40], soft: 0.08, rows: lady(box(COAT, FRONT, HIP, 0.012)), bones: bonesCoat, paint: ({ p }) => sky(PALE, p[1]), with: ["jacket-hipflap", "jacket-body"] },
  { id: "jacket-hipflap", for: "body:jacket", sides: true, size: [40, 20], soft: 0.08, rows: lady(box(COAT, FRONT, HIPFLAP, 0.018, 0.06)), bones: bonesCoat, paint: ({ p }) => sky(MOSS, p[1]), deep: 0.3 },
  { id: "jacket-chest", for: "body:jacket", sides: true, size: [36, 40], soft: 0.08, rows: lady(box(COAT, FRONT, CHEST, 0.01)), bones: bonesCoat, paint: ({ p }) => sky(PALE, p[1]), with: ["jacket-chestflap", "jacket-body"] },
  { id: "jacket-chestflap", for: "body:jacket", sides: true, size: [36, 20], soft: 0.08, rows: lady(box(COAT, FRONT, CHESTFLAP, 0.015, 0.06)), bones: bonesCoat, paint: ({ p }) => sky(MOSS, p[1]), deep: 0.3 },
];


// ---------- trousers ----------
// Below the crotch a leg of trousers has the eight sides of the leg below, and three corners more on its broad planes: so it goes over
// into the eleven of tube(). [y, middle x, middle z, inside, outside, front, back], b and c as in cuff().
const leg = ([y, x, z, ri, ro, rf, rb, b = 0, c = 0]) => { const [bi, ib, jf, fi, fo, of, ob, bo] = cuff([y, x, z, ri, ro, rf, rb, 0, b, c]), m = (p, q) => p.map((v, i) => (v + q[i]) / 2); return [bi, ib, jf, fi, m(fi, fo), fo, of, m(of, ob), ob, bo, m(bo, bi)]; };
// Her hips are those of her body, below them every leg gets thinner around its own bone, or it would leave her shoe.
const herLegs = (rows) => { const a = her(rows), b = slim(rows, 0.096, 0.93); return rows.map((r, j) => r.map(([, y], i) => { const t = smooth(0.7, 0.86, y); return a[j][i].map((v, k) => mix(b[j][i][k], v, t)); })); };
const legs = (rows) => (l) => (l ? herLegs(rows) : rows);
const seat = (y, back, inside, front, rest) => tube(y, back, inside, front, rest);
const DENIM = hue(0x3d4e63), WORN = hue(0x63778c), CUFF = hue(0x8496a6), BELT = hue(0x3e2c1f), BRASS = hue(0xb39a5e);
const JEANS = [
  ...[
    [0.094, 0.095, -0.002, 0.056, 0.059, 0.061, 0.066, 0, 0.004], [0.09, 0.095, -0.002, 0.063, 0.066, 0.069, 0.074, 0, 0.004], [0.132, 0.095, -0.003, 0.062, 0.065, 0.068, 0.073, 0, 0.004], [0.134, 0.095, -0.003, 0.054, 0.057, 0.06, 0.065, 0, 0.004],
    [0.168, 0.095, -0.004, 0.06, 0.063, 0.068, 0.07, 0.006, -0.01], [0.196, 0.095, -0.004, 0.054, 0.057, 0.055, 0.07, -0.008, 0.006], [0.232, 0.095, -0.004, 0.058, 0.062, 0.062, 0.074, 0.006, -0.004],
    [0.33, 0.095, -0.003, 0.06, 0.064, 0.06, 0.081], [0.43, 0.095, 0, 0.058, 0.061, 0.067, 0.069], [0.5, 0.095, 0.001, 0.06, 0.063, 0.074, 0.065], [0.6, 0.097, 0, 0.069, 0.076, 0.083, 0.074], [0.71, 0.099, -0.002, 0.079, 0.088, 0.094, 0.09],
  ].map(leg),
  seat(0.785, [0.032, -0.088], [[0.012, -0.036], [0.012, 0.034]], [0.034, 0.092], [[0.068, 0.098], [0.116, 0.096], [0.164, 0.061], [0.187, -0.002], [0.166, -0.066], [0.118, -0.104], [0.071, -0.111]]),
  seat(0.816, [-0.002, -0.09], [[0.0005, -0.04], [0.0005, 0.035]], [-0.002, 0.1], [[0.054, 0.103], [0.112, 0.097], [0.163, 0.059], [0.185, -0.003], [0.166, -0.067], [0.113, -0.111], [0.055, -0.121]]),
  seat(0.88, [-0.003, -0.108], [[0, -0.04], [0, 0.035]], [-0.003, 0.108], [[0.053, 0.108], [0.108, 0.096], [0.158, 0.054], [0.178, -0.004], [0.163, -0.067], [0.109, -0.116], [0.047, -0.127]]),
  seat(0.955, [-0.003, -0.107], [[0, -0.04], [0, 0.035]], [-0.003, 0.108], [[0.052, 0.108], [0.103, 0.094], [0.149, 0.053], [0.166, -0.003], [0.153, -0.06], [0.102, -0.107], [0.042, -0.116]]),
  seat(1.002, [-0.003, -0.095], [[0, -0.04], [0, 0.035]], [-0.003, 0.106], [[0.05, 0.106], [0.099, 0.093], [0.141, 0.053], [0.156, 0], [0.144, -0.053], [0.096, -0.095], [0.038, -0.102]]),
  seat(1.003, [0, -0.085], [[0, -0.04], [0, 0.035]], [0, 0.098], [[0.047, 0.098], [0.092, 0.086], [0.131, 0.049], [0.145, 0], [0.133, -0.048], [0.088, -0.085], [0.035, -0.092]]),
];
const girdle = (y0, y1, d) => [[y0, -0.004], [y0 - 0.001, d], [y1, d - 0.001], [y1 + 0.001, -0.004]].map(([y, e]) => half(y, [[0, 0.108], [0.052, 0.108], [0.1015, 0.0935], [0.1455, 0.053], [0.162, -0.002], [0.149, -0.057], [0.1, -0.102], [0, -0.11]].map(([x, z]) => { const l = hypot(x, z), k = 1 - (y - 0.955) * 1.3 * smooth(0.05, 0.14, abs(x)); return [x * k * (1 + e / l), z * (1 + e / l)]; })));
const BACKPOCKET = [[0.04, 0.862], [0.071, 0.85], [0.102, 0.862], [0.105, 0.93], [0.038, 0.93]];
const worn = ({ p, j }) => { const [x, y, z] = p, out = x - 0.096; if (j < 3) return CUFF; return over(sky(DENIM, y, 0.1, 0.95), WORN, 0.85 * blot([out, y, z], [0, 0.49, 0.075], [0.075, 0.1, 0.09]) + 0.5 * blot([out, y, z], [0.004, 0.7, 0.095], [0.05, 0.17, 0.06])); };
const jeans = [
  { id: "jeans-legs", for: "legs:jeans", sides: true, size: [130, 270], soft: 0.3, rows: legs(JEANS), bones: bonesPants, paint: worn, with: ["jeans-*"] },
  { id: "jeans-belt", for: "legs:jeans", size: [130, 14], soft: 0.2, rows: lady(girdle(0.957, 0.99, 0.006)), bones: bonesPants, paint: () => BELT, deep: 0.3 },
  { id: "jeans-buckle", for: "legs:jeans", size: [16, 16], soft: 0.05, rows: () => [[0.112, 1], [0.119, 1], [0.119, 0.55], [0.1165, 0.5]].map(([z, k]) => [[-0.021 * k, 0.973 - 0.021 * k, z], [0.021 * k, 0.973 - 0.021 * k, z], [0.021 * k, 0.973 + 0.021 * k, z], [-0.021 * k, 0.973 + 0.021 * k, z]]).concat([point(4, [0, 0.973, 0.1165])]), bones: () => [["hips", 1]], paint: ({ j }) => (j > 2 ? BELT : BRASS), deep: 0.2 },
  { id: "jeans-back", for: "legs:jeans", sides: true, size: [30, 36], soft: 0.08, rows: legs(box(JEANS, BACK, BACKPOCKET, 0.007)), bones: bonesPants, paint: ({ p }) => over(DENIM, WORN, 0.4 + 0.25 * smooth(0.86, 0.93, p[1])), deep: 0.4 },
];

// ---------- shoes ----------
// Twelve corners around a shoe, from the heel over the inside to the toes and back on the outside: between the two in front lies the tongue.
// Turned outwards around the heel like his bare feet.
const TOES = 0.12, turned = (r) => r.map(([x, y, z]) => { const X = x - 0.095, c = cos(TOES), s = sin(TOES); return [0.095 + X * c + z * s, y, z * c - X * s]; });
const sole = (y, k = 0, front = 0, rise = 0) => turned([[-0.018, -0.082], [-0.036, -0.062], [-0.036, 0.0], [-0.046, 0.108], [-0.034, 0.182], [-0.012, 0.212], [0.018, 0.21], [0.042, 0.178], [0.052, 0.104], [0.04, 0.0], [0.037, -0.062], [0.018, -0.082]].map(([x, z]) => { const l = hypot(x, z - 0.05); return [0.098 + x + (x / l) * k, y + rise * smooth(0.12, 0.21, z), Math.min(z + ((z - 0.05) / l) * k, 0.3 - front)]; }));
// The shaft: angles from the front, + is the outside.
const AROUND = [-165, -138, -108, -78, -50, -19, 19, 50, 78, 108, 138, 165].map((a) => [sin((a * PI) / 180), cos((a * PI) / 180)]);
const shaft = (y, x, z, w, f, b, lean = 0) => turned(AROUND.map(([s, c]) => [x + s * w, y + c * lean, z + c * (c > 0 ? f : b)]));
const shoe = (rows) => (l) => (l ? rows.map((r) => r.map(([x, y, z]) => [0.095 + (x - 0.095) * 0.9, y, z * 0.93])) : rows);
const between = (a, b, t) => a.map((v, i) => v.map((c, k) => mix(c, b[i][k], Array.isArray(t) ? t[i] : t)));
const LEATHER = hue(0x5e4028), RUBBER = hue(0x1f1c19), LACE = hue(0xd8c8a0), SOCK = hue(0xcabf9f);
// From the sole up: the height of every corner while the foot goes over into the shaft.
const upper = (list) => list.map(([y, x, z, w, f, b, side = 0]) => shaft(y, x, z, w, f, b, side));
const BOOT = [
  sole(0.018, -0.004), sole(0.05, -0.004, 0, -0.004),
  turned([[-0.017, 0.072, -0.082], [-0.034, 0.072, -0.06], [-0.034, 0.078, 0.0], [-0.036, 0.07, 0.098], [-0.026, 0.063, 0.168], [-0.012, 0.062, 0.186], [0.016, 0.062, 0.184], [0.032, 0.062, 0.162], [0.04, 0.069, 0.094], [0.036, 0.078, 0.0], [0.034, 0.072, -0.06], [0.017, 0.072, -0.082]].map(([x, y, z]) => [0.098 + x, y, z])),
  turned([[-0.016, 0.1, -0.072], [-0.034, 0.1, -0.052], [-0.038, 0.1, 0.0], [-0.034, 0.095, 0.05], [-0.024, 0.092, 0.092], [-0.013, 0.094, 0.104], [0.015, 0.094, 0.102], [0.028, 0.092, 0.088], [0.037, 0.095, 0.048], [0.038, 0.1, 0.0], [0.034, 0.1, -0.052], [0.016, 0.1, -0.072]].map(([x, y, z]) => [0.097 + x, y, z])),
  shaft(0.132, 0.096, -0.004, 0.042, 0.062, 0.054, -0.004), shaft(0.172, 0.095, -0.005, 0.044, 0.05, 0.054), shaft(0.186, 0.095, -0.005, 0.047, 0.052, 0.056), shaft(0.187, 0.095, -0.005, 0.038, 0.042, 0.046),
];
const under = [turned(point(12, [0.1, 0, 0.06])), sole(0), sole(0.022, 0.004), sole(0.026, -0.006)];
const lace = (y, z, w, tilt, x = 0.0965) => [[-1, 0], [-1, 1], [1, 1], [1, 0]].map(([a, b]) => [x + a * w, y, z]);
// A bar across the tongue, between two points of its middle line.
const bar = (R, y, w, h = 0.0045) => { const a = onto(R, [[0.098, y, 0], [sin(TOES), 0, cos(TOES)]]), t = [cos(TOES), 0, -sin(TOES)], up = unit(cross(a.n, t)), at = (s, u, k) => add(add(add(a.p, t, s * w), up, u), a.n, k), ring = (k, e) => [at(-1, -h, k), at(1, -h, k), at(1, h, k), at(-1, h, k)].map((v) => v); return [ring(-0.004), ring(0.0045), point(4, at(0, 0, 0.005))]; };
const boots = [
  { id: "boots-upper", for: "feet:boots", sides: true, size: [110, 80], soft: 0.25, rows: shoe(BOOT), bones: bonesFoot, paint: ({ p }) => sky(LEATHER, p[1], 0, 0.18), with: ["boots-*"] },
  { id: "boots-sole", for: "feet:boots", sides: true, size: [110, 24], soft: 0.1, rows: shoe(under), bones: bonesFoot, paint: () => RUBBER, deep: 0.3 },
  { id: "boots-sock", for: "feet:boots", sides: true, size: [60, 12], soft: 0.3, rows: shoe([shaft(0.18, 0.095, -0.005, 0.037, 0.041, 0.045), shaft(0.204, 0.095, -0.005, 0.043, 0.047, 0.051), shaft(0.207, 0.095, -0.005, 0.034, 0.036, 0.042)]), bones: bonesFoot, paint: () => SOCK, deep: 0.4 },
  ...[0.09, 0.116, 0.146].map((y, i) => ({ id: "boots-lace" + i, for: "feet:boots", sides: true, size: [16, 8], soft: 0.1, rows: shoe(bar(BOOT, y, 0.021 - i * 0.001)), bones: bonesFoot, paint: () => LACE, deep: 0.2 })),
];

export const PIECES = [...jacket, ...jeans, ...boots];
