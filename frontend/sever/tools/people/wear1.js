// What he wears, part one: the field jacket, the jacket of a pilot, jeans, field trousers, leather boots, army boots. Where something is
// worn the body below is gone (man.js), so cloth only has to keep clear of other cloth, of his neck and his hands. Metres, rows from below
// upwards, see cage.js.
import { mix, smooth } from "../tracer.js";
import { blot, eight, half, hue, over, point } from "./cage.js";
import { bonesArm, bonesFoot, bonesLeg, bonesPants, bonesTrunk, her, slim, tube } from "./man.js";

const { PI, abs, cos, hypot, max, min, sin } = Math;
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], unit = (a) => { const l = hypot(...a) || 1; return a.map((v) => v / l); };
const lady = (rows) => (l) => (l ? her(rows) : rows), arm = (rows, k = 0.86) => (l) => (l ? slim(rows, 0.206, k) : rows);
// The cloth is a little lighter where the sky reaches it.
const sky = (c, y, low = 0.84, high = 1.46) => { const k = mix(0.88, 1.06, smooth(low, high, y)); return c.map((v) => v * k); };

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
// cloth, its face is quite flat and stands out as far as high; slope: how much smaller the face is than the foot.
const box = (R, from, pts, high, slope = 0.1) => {
  const hits = pts.map(([a, y]) => onto(R, from(a, y))), n = unit(hits.reduce((s, h) => add(s, h.n), [0, 0, 0])), far = hits.map((h) => dot(h.p, n)), at = (max(...far) + far.reduce((a, b) => a + b, 0) / far.length) / 2 + high;
  const foot = hits.map((h) => add(h.p, n, -0.004)), top = hits.map((h, i) => add(h.p, n, at - far[i])), mid = top.reduce((s, v) => add(s, v, 1 / top.length), [0, 0, 0]);
  return [foot, top.map((v) => add(v, sub(mid, v), slope)), point(pts.length, mid)];
};
// A narrow band down the middle: a zip.
const strip = (R, w, high, ys) => ys.map((y) => { const z = onto(R, FRONT(0.0001, y)).p[2] + high; return [[-w, y, z], [w, y, z]]; });

// ---------- sleeves ----------
// Eight corners around an arm like eight(), and turned: with a the outside goes up, so the last ring looks to the neck and the cloth runs
// over the shoulder. b and c: how much the ring rises to the outside and to the front, for a fold that goes across.
const cuff = ([y, x, z, ri, ro, rf, rb, a = 0, b = 0, c = 0]) => eight([0, 0, 0, ri, ro, rf, rb]).map(([X, , Z]) => [x + X * cos(a), y + X * sin(a) + (X / 0.05) * b + (Z / 0.05) * c, z + Z]);

// ---------- the field jacket ----------
const OLIVE = hue(0x5c6145), MOSS = hue(0x454a34), PALE = hue(0x6a6f50), FLEECE = hue(0x8f7a58), INK = hue(0x25261f), VEST = hue(0x9c937c);
// A skirt goes with his thighs, as the trousers below it do.
const bonesCoat = (p) => (p[1] > 0.985 ? bonesTrunk(p) : bonesPants([abs(p[0]), max(p[1], 0.83), p[2]]));
const COAT = [
  [0.838, [[0, 0.116], [0.056, 0.12], [0.112, 0.11], [0.165, 0.064], [0.188, 0], [0.167, -0.072], [0.106, -0.126], [0, -0.13]]],
  [0.83, [[0, 0.129], [0.062, 0.134], [0.125, 0.122], [0.182, 0.072], [0.207, 0], [0.183, -0.08], [0.118, -0.14], [0, -0.144]]],
  [0.93, [[0, 0.129], [0.062, 0.134], [0.122, 0.12], [0.175, 0.07], [0.195, -0.002], [0.175, -0.076], [0.112, -0.133], [0, -0.136]]],
  [1.0, [[0, 0.126], [0.06, 0.13], [0.114, 0.114], [0.16, 0.064], [0.176, 0], [0.16, -0.063], [0.104, -0.112], [0, -0.114]]],
  [1.02, [[0, 0.114], [0.055, 0.117], [0.105, 0.102], [0.148, 0.057], [0.161, 0], [0.147, -0.055], [0.098, -0.098], [0, -0.1]]],
  [1.054, [[0, 0.112], [0.055, 0.116], [0.105, 0.101], [0.148, 0.056], [0.161, 0.001], [0.148, -0.054], [0.098, -0.096], [0, -0.097]]],
  [1.07, [[0, 0.127, 1.08], [0.061, 0.136, 1.072], [0.118, 0.123, 1.058], [0.168, 0.07, 1.066], [0.184, 0.002, 1.074], [0.169, -0.066, 1.064], [0.112, -0.114, 1.068], [0, -0.114, 1.08]]],
  [1.17, [[0, 0.13], [0.062, 0.14], [0.123, 0.127], [0.173, 0.075], [0.188, 0.004], [0.176, -0.068], [0.119, -0.12], [0, -0.121]]],
  [1.3, [[0, 0.142], [0.064, 0.158], [0.13, 0.148], [0.182, 0.095], [0.198, 0.006], [0.184, -0.075], [0.122, -0.138], [0, -0.135]]],
  [1.39, [[0, 0.134], [0.064, 0.15], [0.132, 0.137], [0.188, 0.087], [0.205, 0.004], [0.189, -0.073], [0.122, -0.14], [0, -0.138]]],
  [1.445, [[0, 0.108, 1.448], [0.056, 0.119, 1.45], [0.124, 0.106, 1.45], [0.18, 0.062, 1.44], [0.2, 0, 1.437], [0.182, -0.058, 1.442], [0.118, -0.122, 1.45], [0, -0.127, 1.452]]],
  [1.484, [[0, 0.078, 1.478], [0.046, 0.086, 1.484], [0.1, 0.073, 1.487], [0.15, 0.037, 1.476], [0.17, -0.003, 1.474], [0.15, -0.043, 1.477], [0.094, -0.088, 1.488], [0, -0.108, 1.492]]],
  [1.503, [[0, 0.056], [0.034, 0.058], [0.062, 0.044], [0.076, 0.018], [0.08, -0.012], [0.074, -0.042], [0.054, -0.066], [0, -0.08]]],
].map(([y, r]) => half(y, r));
const SLEEVE = [
  [0.82, 0.212, 0.008, 0.026, 0.027, 0.031, 0.031], [0.812, 0.212, 0.008, 0.036, 0.037, 0.042, 0.042], [0.862, 0.212, 0.007, 0.038, 0.039, 0.044, 0.044], [0.864, 0.212, 0.007, 0.046, 0.048, 0.053, 0.053],
  [0.94, 0.212, 0.005, 0.047, 0.051, 0.054, 0.053], [1.03, 0.212, 0.004, 0.052, 0.058, 0.069, 0.055, 0, 0.006, -0.014], [1.062, 0.212, -0.002, 0.045, 0.051, 0.044, 0.06, 0, 0.012, 0.004], [1.1, 0.212, 0, 0.052, 0.058, 0.064, 0.058, 0, 0.004, 0.014],
  [1.2, 0.212, 0.001, 0.054, 0.061, 0.069, 0.065], [1.3, 0.212, 0, 0.058, 0.069, 0.073, 0.071, 0.06], [1.366, 0.211, 0, 0.066, 0.074, 0.078, 0.075, 0.42], [1.397, 0.2, 0, 0.07, 0.07, 0.075, 0.073, 0.85], [1.4, 0.164, -0.001, 0.076, 0.071, 0.062, 0.062, 1.3],
].map(cuff);
// Fleece is no smooth ring: every second corner stands out a little.
const RUFF = [
  half(1.5, [[0, 0.06, 1.476], [0.03, 0.06, 1.49], [0.056, 0.046], [0.07, 0.02], [0.074, -0.012], [0.068, -0.042], [0.05, -0.066], [0, -0.078]]),
  half(1.48, [[0, 0.092, 1.458], [0.036, 0.105, 1.458], [0.083, 0.086, 1.466], [0.114, 0.045, 1.478], [0.127, -0.008, 1.482], [0.112, -0.056, 1.482], [0.079, -0.098, 1.48], [0, -0.113, 1.478]]),
  half(1.51, [[0, 0.092, 1.476], [0.041, 0.115, 1.486], [0.09, 0.093, 1.504], [0.123, 0.05, 1.514], [0.13, -0.01, 1.524], [0.12, -0.063, 1.522], [0.079, -0.102, 1.528], [0, -0.121, 1.526]]),
  half(1.54, [[0, 0.083, 1.484], [0.039, 0.101, 1.508], [0.08, 0.082, 1.534], [0.107, 0.043, 1.548], [0.111, -0.01, 1.56], [0.103, -0.056, 1.56], [0.068, -0.089, 1.57], [0, -0.106, 1.566]]),
  half(1.54, [[0, 0.07, 1.482], [0.033, 0.079, 1.5], [0.063, 0.062, 1.524], [0.082, 0.03, 1.54], [0.086, -0.01, 1.55], [0.079, -0.046, 1.552], [0.055, -0.074, 1.558], [0, -0.086, 1.556]]),
  half(1.5, [[0, 0.056, 1.474], [0.028, 0.056, 1.486], [0.054, 0.044], [0.067, 0.018], [0.07, -0.012], [0.065, -0.042], [0.047, -0.064], [0, -0.074]]),
];
const HIP = [[0.05, 0.85], [0.155, 0.85], [0.152, 0.965], [0.05, 0.965]], HIPFLAP = [[0.045, 0.93], [0.102, 0.916], [0.161, 0.93], [0.156, 0.976], [0.045, 0.976]];
const CHEST = [[0.035, 1.24], [0.121, 1.24], [0.124, 1.345], [0.036, 1.345]], CHESTFLAP = [[0.031, 1.318], [0.079, 1.304], [0.127, 1.318], [0.129, 1.358], [0.032, 1.358]];
const on = { for: "body:jacket", bones: bonesCoat };
const jacket = [
  { ...on, id: "jacket-body", size: [200, 190], soft: 0.34, rows: lady(COAT), with: ["jacket-ruff", "jacket-hip*", "jacket-chest*"], paint: ({ p, j }) => (j > 10 ? VEST : sky(j === 4 ? MOSS : OLIVE, p[1])) },
  { ...on, id: "jacket-sleeve", sides: true, size: [96, 190], soft: 0.3, rows: arm(SLEEVE), bones: bonesArm, paint: ({ p, j }) => sky(j < 3 ? MOSS : OLIVE, p[1]) },
  { ...on, id: "jacket-ruff", size: [150, 60], soft: 0.26, rows: lady(RUFF), paint: ({ p }) => sky(FLEECE, p[1], 1.46, 1.54), reach: 0.06 },
  { ...on, id: "jacket-zip", ring: false, away: [0, 1.2, 0], size: [8, 60], soft: 0.1, rows: lady(strip(COAT, 0.0055, 0.0025, [0.832, 0.93, 1.0, 1.02, 1.054, 1.08, 1.17, 1.3, 1.39, 1.448, 1.47])), paint: () => INK, deep: 0.2 },
  { ...on, id: "jacket-hip", sides: true, size: [40, 40], soft: 0, rows: lady(box(COAT, FRONT, HIP, 0.009)), paint: ({ p }) => sky(PALE, p[1]), with: ["jacket-hipflap", "jacket-body"] },
  { ...on, id: "jacket-hipflap", sides: true, size: [40, 20], soft: 0, rows: lady(box(COAT, FRONT, HIPFLAP, 0.015, 0.05)), paint: ({ p }) => sky(MOSS, p[1]), deep: 0.3 },
  { ...on, id: "jacket-chest", sides: true, size: [36, 40], soft: 0, rows: lady(box(COAT, FRONT, CHEST, 0.007)), paint: ({ p }) => sky(PALE, p[1]), with: ["jacket-chestflap", "jacket-body"] },
  { ...on, id: "jacket-chestflap", sides: true, size: [36, 20], soft: 0, rows: lady(box(COAT, FRONT, CHESTFLAP, 0.013, 0.05)), paint: ({ p }) => sky(MOSS, p[1]), deep: 0.3 },
];

// ---------- the jacket of a pilot ----------
const HIDE = hue(0x6b4126), TAN = hue(0x573319), LAMB = hue(0xe4d2a4), KNIT = hue(0x2b221c), ZIP = hue(0xdcc88c), NAVY = hue(0x34495e), GOLD = hue(0xd9a441);
// Short and wide: the leather hangs over a narrow knitted band.
const FLIGHT = [
  [0.99, [[0, 0.108], [0.05, 0.109], [0.098, 0.096], [0.142, 0.054], [0.158, 0], [0.144, -0.055], [0.096, -0.1], [0, -0.104]]],
  [0.982, [[0, 0.12], [0.056, 0.122], [0.108, 0.108], [0.156, 0.061], [0.173, 0], [0.158, -0.062], [0.106, -0.114], [0, -0.119]]],
  [1.03, [[0, 0.116], [0.055, 0.119], [0.106, 0.105], [0.151, 0.058], [0.167, 0], [0.151, -0.058], [0.101, -0.106], [0, -0.109]]],
  [1.028, [[0, 0.128, 1.034], [0.062, 0.134, 1.026], [0.12, 0.121, 1.018], [0.171, 0.069, 1.026], [0.189, 0, 1.032], [0.172, -0.068, 1.024], [0.114, -0.12, 1.02], [0, -0.123, 1.032]]],
  [1.075, [[0, 0.135], [0.064, 0.145], [0.127, 0.132], [0.181, 0.075], [0.199, 0.002], [0.183, -0.073], [0.121, -0.13], [0, -0.132]]],
  [1.18, [[0, 0.135], [0.064, 0.147], [0.129, 0.136], [0.182, 0.081], [0.198, 0.004], [0.185, -0.073], [0.124, -0.13], [0, -0.131]]],
  [1.3, [[0, 0.143], [0.066, 0.163], [0.134, 0.153], [0.189, 0.099], [0.206, 0.006], [0.192, -0.079], [0.128, -0.145], [0, -0.142]]],
  [1.39, [[0, 0.134], [0.066, 0.154], [0.137, 0.141], [0.196, 0.09], [0.213, 0.004], [0.197, -0.077], [0.128, -0.147], [0, -0.145]]],
  [1.45, [[0, 0.106], [0.056, 0.12, 1.452], [0.126, 0.108, 1.456], [0.186, 0.064, 1.448], [0.207, 0, 1.446], [0.188, -0.06, 1.45], [0.122, -0.126, 1.456], [0, -0.131, 1.456]]],
  [1.49, [[0, 0.076, 1.48], [0.046, 0.084, 1.486], [0.1, 0.073, 1.493], [0.154, 0.037, 1.484], [0.175, -0.003, 1.482], [0.154, -0.043, 1.485], [0.096, -0.088, 1.494], [0, -0.108, 1.496]]],
  [1.505, [[0, 0.055], [0.034, 0.057], [0.062, 0.044], [0.076, 0.018], [0.08, -0.012], [0.074, -0.042], [0.054, -0.066], [0, -0.08]]],
].map(([y, r]) => half(y, r));
const WING = [
  [0.822, 0.212, 0.008, 0.026, 0.027, 0.031, 0.031], [0.812, 0.212, 0.008, 0.034, 0.035, 0.039, 0.039], [0.868, 0.212, 0.007, 0.036, 0.037, 0.042, 0.042], [0.862, 0.212, 0.007, 0.047, 0.05, 0.055, 0.055, 0, 0, -0.003],
  [0.905, 0.212, 0.006, 0.053, 0.057, 0.061, 0.06], [1.03, 0.212, 0.004, 0.054, 0.061, 0.071, 0.057, 0, 0.006, -0.014], [1.062, 0.212, -0.002, 0.047, 0.054, 0.046, 0.062, 0, 0.012, 0.004], [1.1, 0.212, 0, 0.054, 0.061, 0.067, 0.06, 0, 0.004, 0.014],
  [1.2, 0.212, 0.001, 0.057, 0.065, 0.073, 0.069], [1.305, 0.213, 0, 0.061, 0.075, 0.078, 0.075, 0.06], [1.372, 0.213, 0, 0.069, 0.081, 0.083, 0.079, 0.42], [1.404, 0.202, 0, 0.073, 0.076, 0.079, 0.076, 0.85], [1.405, 0.166, -0.001, 0.078, 0.077, 0.064, 0.064, 1.3],
].map(cuff);
// The collar lies open: a thick band of fleece from one point on his chest around the neck to the other one. Columns from the middle of the
// back to the point, each from the inside over the rim and the outer edge back below.
const LAPEL = [
  [[0, 1.49, -0.08], [0, 1.548, -0.088], [0, 1.552, -0.12], [0, 1.462, -0.158], [0, 1.452, -0.122]],
  [[0.054, 1.49, -0.064], [0.058, 1.546, -0.074], [0.078, 1.55, -0.104], [0.104, 1.456, -0.142], [0.092, 1.45, -0.11]],
  [[0.076, 1.49, -0.01], [0.086, 1.538, -0.012], [0.113, 1.541, -0.014], [0.166, 1.492, -0.016], [0.15, 1.472, -0.014]],
  [[0.06, 1.49, 0.03], [0.072, 1.522, 0.042], [0.098, 1.526, 0.066], [0.152, 1.474, 0.082], [0.138, 1.458, 0.066]],
  [[0.034, 1.45, 0.074], [0.04, 1.476, 0.1], [0.064, 1.474, 0.132], [0.132, 1.412, 0.152], [0.118, 1.405, 0.13]],
  [[0.012, 1.37, 0.125], [0.013, 1.386, 0.146], [0.032, 1.388, 0.17], [0.092, 1.342, 0.178], [0.082, 1.342, 0.15]],
  [[0.03, 1.318, 0.146], [0.03, 1.318, 0.146], [0.031, 1.32, 0.17], [0.05, 1.308, 0.17], [0.045, 1.312, 0.146]],
];
const COLLAR = [0, 1, 2, 3, 4].map((r) => [...LAPEL.slice(1).reverse().map((c) => c[r]).map(([x, y, z]) => [-x, y, z]), ...LAPEL.map((c) => c[r])]);
const WELT = [[0.07, 1.09], [0.088, 1.084], [0.138, 1.168], [0.12, 1.176]], SHIELD = [[-0.028, 1.222], [0.001, 1.2], [0.03, 1.222], [0.03, 1.272], [-0.028, 1.272]];
const flown = { for: "body:flightjacket", bones: bonesTrunk };
const flight = [
  // Where it lies open one sees his shirt.
  { ...flown, id: "flight-body", size: [200, 170], soft: 0.34, rows: lady(FLIGHT), with: ["flight-*"], paint: ({ p, j }) => (j < 2 ? KNIT : j > 5 && p[2] > 0.03 && abs(p[0]) < 0.05 && p[1] > 1.362 ? VEST : sky(HIDE, p[1], 0.98, 1.46)) },
  { ...flown, id: "flight-sleeve", sides: true, size: [100, 190], soft: 0.3, rows: arm(WING), bones: bonesArm, paint: ({ p, j }) => (j < 3 ? KNIT : sky(HIDE, p[1])) },
  { ...flown, id: "flight-collar", ring: false, away: [0, 1.46, 0.02], size: [170, 70], soft: 0.24, rows: lady(COLLAR), paint: ({ p }) => sky(LAMB, p[1], 1.32, 1.52), reach: 0.06, deep: 0.6 },
  { ...flown, id: "flight-zip", ring: false, away: [0, 1.2, 0], size: [8, 50], soft: 0.1, rows: lady(strip(FLIGHT, 0.0065, 0.003, [0.984, 1.03, 1.034, 1.075, 1.18, 1.3, 1.37])), paint: () => ZIP, deep: 0.1 },
  { ...flown, id: "flight-welt", sides: true, size: [16, 30], soft: 0, rows: lady(box(FLIGHT, FRONT, WELT, 0.007)), paint: () => TAN, deep: 0.3 },
  { ...flown, id: "flight-badge", size: [24, 28], soft: 0, rows: arm(box(WING, SIDE, SHIELD, 0.005)), bones: bonesArm, paint: ({ p }) => (abs(p[1] - 1.246) < 0.0075 ? GOLD : NAVY), deep: 0.2 },
];

// ---------- trousers ----------
// Below the crotch a leg of trousers has the eight sides of the leg below, and three corners more on its broad planes: so it goes over
// into the eleven of tube(). [y, middle x, middle z, inside, outside, front, back], b and c as in cuff().
const leg = ([y, x, z, ri, ro, rf, rb, b = 0, c = 0]) => { const [bi, ib, jf, fi, fo, of, ob, bo] = cuff([y, x, z, ri, ro, rf, rb, 0, b, c]), m = (p, q) => p.map((v, i) => (v + q[i]) / 2); return [bi, ib, jf, fi, m(fi, fo), fo, of, m(of, ob), ob, bo, m(bo, bi)]; };
// Her hips are those of her body, below them every leg gets thinner around its own bone, or it would leave her shoe.
const herLegs = (rows) => { const a = her(rows), b = slim(rows, 0.096, 0.93); return rows.map((r, j) => r.map(([, y], i) => { const t = smooth(0.7, 0.86, y); return a[j][i].map((v, k) => mix(b[j][i][k], v, t)); })); };
const legs = (rows) => (l) => (l ? herLegs(rows) : rows);
const SEAT = [
  tube(0.785, [0.032, -0.09], [[0.012, -0.036], [0.012, 0.034]], [0.034, 0.093], [[0.068, 0.099], [0.116, 0.097], [0.164, 0.061], [0.187, -0.002], [0.166, -0.066], [0.118, -0.105], [0.071, -0.112]]),
  tube(0.816, [-0.002, -0.09], [[0.0005, -0.04], [0.0005, 0.035]], [-0.002, 0.1], [[0.054, 0.103], [0.112, 0.097], [0.163, 0.059], [0.185, -0.003], [0.166, -0.067], [0.113, -0.111], [0.055, -0.121]]),
  tube(0.88, [-0.003, -0.108], [[0, -0.04], [0, 0.035]], [-0.003, 0.108], [[0.053, 0.108], [0.108, 0.096], [0.158, 0.054], [0.178, -0.004], [0.163, -0.067], [0.109, -0.116], [0.047, -0.127]]),
  tube(0.955, [-0.003, -0.107], [[0, -0.04], [0, 0.035]], [-0.003, 0.108], [[0.052, 0.108], [0.103, 0.094], [0.149, 0.053], [0.166, -0.003], [0.153, -0.06], [0.102, -0.107], [0.042, -0.116]]),
  tube(1.002, [-0.003, -0.095], [[0, -0.04], [0, 0.035]], [-0.003, 0.106], [[0.05, 0.106], [0.099, 0.093], [0.141, 0.053], [0.156, 0], [0.144, -0.053], [0.096, -0.095], [0.038, -0.102]]),
  tube(1.003, [0, -0.085], [[0, -0.04], [0, 0.035]], [0, 0.098], [[0.047, 0.098], [0.092, 0.086], [0.131, 0.049], [0.145, 0], [0.133, -0.048], [0.088, -0.085], [0.035, -0.092]]),
];
const girdle = (y0, y1, d) => [[y0, -0.004], [y0 - 0.001, d], [y1, d - 0.001], [y1 + 0.001, -0.004]].map(([y, e]) => half(y, [[0, 0.108], [0.052, 0.108], [0.1015, 0.0935], [0.1455, 0.053], [0.162, -0.002], [0.149, -0.057], [0.1, -0.102], [0, -0.11]].map(([x, z]) => { const l = hypot(x, z), k = 1 - (y - 0.955) * 1.3 * smooth(0.05, 0.14, abs(x)); return [x * k * (1 + e / l), z * (1 + e / l)]; })));
// A buckle: a frame, and the belt in it. w, h: half of its size.
const buckle = (y, w, h, z = 0.112) => [[z, 1], [z + 0.0065, 1], [z + 0.0065, 0.6], [z + 0.004, 0.55]].map(([d, k]) => [[-w * k, y - h * k, d], [w * k, y - h * k, d], [w * k, y + h * k, d], [-w * k, y + h * k, d]]).concat([point(4, [0, y, z + 0.004])]);
const DENIM = hue(0x44566c), WORN = hue(0x667a90), TURNUP = hue(0x8797a6), BELT = hue(0x3e2c1f), BRASS = hue(0xb39a5e);
const JEANS = [
  ...[
    [0.094, 0.095, -0.002, 0.056, 0.059, 0.061, 0.066, 0, 0.004], [0.09, 0.095, -0.002, 0.063, 0.066, 0.069, 0.074, 0, 0.004], [0.132, 0.095, -0.003, 0.062, 0.065, 0.068, 0.073, 0, 0.004], [0.134, 0.095, -0.003, 0.054, 0.057, 0.06, 0.065, 0, 0.004],
    [0.164, 0.095, -0.004, 0.061, 0.064, 0.071, 0.07, 0.008, -0.014], [0.196, 0.095, -0.004, 0.054, 0.057, 0.054, 0.071, -0.01, 0.006], [0.234, 0.095, -0.004, 0.059, 0.063, 0.065, 0.074, 0.008, -0.006],
    [0.33, 0.095, -0.003, 0.059, 0.063, 0.058, 0.081], [0.43, 0.095, 0, 0.058, 0.061, 0.067, 0.069], [0.5, 0.095, 0.001, 0.06, 0.063, 0.075, 0.065], [0.6, 0.097, 0, 0.069, 0.076, 0.083, 0.074], [0.71, 0.099, -0.002, 0.079, 0.088, 0.094, 0.091],
  ].map(leg), ...SEAT,
];
const BACKPOCKET = [[0.04, 0.862], [0.071, 0.848], [0.102, 0.862], [0.105, 0.932], [0.038, 0.932]];
const worn = ({ p, j }) => { const [x, y, z] = p, out = x - 0.096; return j < 3 ? TURNUP : over(sky(DENIM, y, 0.1, 0.95), WORN, 0.7 * blot([out, y, z], [0, 0.48, 0.07], [0.1, 0.13, 0.12]) + 0.4 * blot([out, y, z], [0.004, 0.7, 0.095], [0.07, 0.2, 0.09])); };
const inJeans = { for: "legs:jeans", bones: bonesPants };
const jeans = [
  { ...inJeans, id: "jeans-legs", sides: true, size: [130, 270], soft: 0.3, rows: legs(JEANS), paint: worn, with: ["jeans-*"] },
  { ...inJeans, id: "jeans-belt", size: [130, 14], soft: 0.2, rows: lady(girdle(0.957, 0.99, 0.006)), paint: () => BELT, deep: 0.3 },
  { ...inJeans, id: "jeans-buckle", size: [16, 16], soft: 0, rows: lady(buckle(0.973, 0.022, 0.021)), paint: ({ j }) => (j > 2 ? BELT : BRASS), deep: 0.2 },
  { ...inJeans, id: "jeans-back", sides: true, size: [30, 36], soft: 0, rows: legs(box(JEANS, BACK, BACKPOCKET, 0.006)), paint: () => over(DENIM, WORN, 0.45), deep: 0.4 },
];
const FIELD = hue(0x4c5342), SHADY = hue(0x3a4033), WEB = hue(0x1f211e), HARD = hue(0x1d201f), PLATE = hue(0x2f3331), STEEL = hue(0x6d706a);
// Wide on the thighs, over the boots they hang out, below that they go into them.
const PADS = [
  ...[
    [0.24, 0.095, -0.004, 0.044, 0.047, 0.044, 0.06], [0.282, 0.095, -0.004, 0.061, 0.065, 0.064, 0.082, 0.004, -0.008], [0.318, 0.095, -0.004, 0.064, 0.069, 0.066, 0.086, -0.006, 0.006], [0.36, 0.095, -0.003, 0.058, 0.062, 0.057, 0.079],
    [0.43, 0.095, 0, 0.061, 0.064, 0.07, 0.072], [0.5, 0.095, 0.001, 0.063, 0.067, 0.078, 0.069], [0.6, 0.097, 0, 0.073, 0.081, 0.088, 0.08], [0.71, 0.099, -0.002, 0.081, 0.092, 0.097, 0.095],
  ].map(leg), ...SEAT,
];
const HEMS = [[0.1, 0.095, -0.002, 0.054, 0.057, 0.059, 0.064, 0, 0.004], [0.095, 0.095, -0.002, 0.06, 0.063, 0.066, 0.071, 0, 0.004], [0.15, 0.095, -0.004, 0.059, 0.062, 0.066, 0.071, 0.006, -0.012], [0.182, 0.095, -0.004, 0.054, 0.057, 0.053, 0.072, -0.008, 0.006], [0.215, 0.095, -0.004, 0.058, 0.062, 0.062, 0.075], [0.3, 0.095, -0.004, 0.056, 0.06, 0.056, 0.077]].map(cuff);
// A ring around the leg over the cloth: the strap of a knee pad.
const strap = (y, x, z, ri, ro, rf, rb, h = 0.011) => [[y - h, -0.003], [y - h, 0.0045], [y + h, 0.0045], [y + h, -0.003]].map(([a, d]) => cuff([a, x, z, ri + d, ro + d, rf + d, rb + d]));
// The shell before the knee: its foot on the cloth, a rim that runs back to the sides, and a flat plate in the middle.
const KNEE = (() => {
  const rim = [[-0.033, 0.398], [0.033, 0.398], [0.056, 0.436], [0.056, 0.508], [0.037, 0.548], [-0.037, 0.548], [-0.054, 0.508], [-0.054, 0.436]], foot = rim.map(([x, y]) => onto(PADS, FRONT(0.095 + x, y)).p), out = (v, d, k = 1, y0 = 0.472) => { const x = v[0] - 0.095, l = hypot(x, v[2]); return [0.095 + (x * k * (l + d)) / l, y0 + (v[1] - y0) * k, (v[2] * (l + d)) / l]; };
  return [foot.map((v) => out(v, -0.006)), foot.map((v) => out(v, 0.011)), rim.map(([x, y]) => [0.095 + x * 0.56, 0.472 + (y - 0.472) * 0.6, 0.105 - abs(y - 0.472) * 0.06]), point(8, [0.095, 0.472, 0.107])];
})();
const POUCH = [[-0.05, 0.598], [0.046, 0.598], [0.05, 0.738], [-0.052, 0.738]], POUCHFLAP = [[-0.055, 0.7], [-0.002, 0.684], [0.051, 0.7], [0.054, 0.752], [-0.056, 0.752]];
const inPads = { for: "legs:pads", bones: bonesPants };
const pads = [
  { ...inPads, id: "pads-legs", sides: true, size: [130, 230], soft: 0.3, rows: legs(PADS), paint: ({ p }) => sky(FIELD, p[1], 0.1, 0.95), with: ["pads-*"] },
  { ...inPads, id: "pads-hem", for: ["legs:pads&feet:none", "legs:pads&feet:boots"], sides: true, size: [96, 60], soft: 0.3, rows: legs(HEMS), paint: ({ p }) => sky(FIELD, p[1], 0.1, 0.95) },
  { ...inPads, id: "pads-belt", size: [130, 14], soft: 0.2, rows: lady(girdle(0.955, 0.991, 0.0065)), paint: () => WEB, deep: 0.3 },
  { ...inPads, id: "pads-buckle", size: [16, 12], soft: 0, rows: lady(buckle(0.973, 0.027, 0.0165)), paint: () => STEEL, deep: 0.2 },
  { ...inPads, id: "pads-pouch", sides: true, size: [40, 50], soft: 0, rows: legs(box(PADS, SIDE, POUCH, 0.014)), paint: ({ p }) => sky(FIELD, p[1], 0.4, 0.8), deep: 0.6 },
  { ...inPads, id: "pads-pouchflap", sides: true, size: [40, 24], soft: 0, rows: legs(box(PADS, SIDE, POUCHFLAP, 0.02, 0.05)), paint: () => SHADY, deep: 0.3 },
  ...[[0.413, 0.095, -0.001, 0.0605, 0.0635, 0.0665, 0.074], [0.533, 0.0955, 0.001, 0.066, 0.0715, 0.081, 0.0725]].map((v, i) => ({ ...inPads, id: "pads-strap" + i, sides: true, size: [96, 10], soft: 0.2, rows: legs(strap(...v)), paint: () => WEB, deep: 0.3 })),
  // Hard as it is, it lies between thigh and shin and turns by half of the angle.
  { ...inPads, id: "pads-knee", sides: true, size: [60, 40], soft: 0, rows: legs(KNEE), bones: () => [["shin", 0.5], ["thigh", 0.5]], paint: ({ j }) => (j > 1 ? PLATE : HARD), deep: 0.3 },
];

// ---------- shoes ----------
// Twelve corners around a shoe, from the heel over the inside to the toes and back on the outside: between the two in front lies the tongue.
// Turned outwards around the heel like his bare feet.
const TOES = 0.12, turned = (r) => r.map(([x, y, z]) => { const X = x - 0.095, c = cos(TOES), s = sin(TOES); return [0.095 + X * c + z * s, y, z * c - X * s]; });
const LAST = [[-0.018, -0.084], [-0.036, -0.064], [-0.037, 0.004], [-0.047, 0.106], [-0.04, 0.176], [-0.017, 0.207], [0.021, 0.205], [0.047, 0.172], [0.053, 0.102], [0.041, 0.004], [0.037, -0.064], [0.018, -0.084]];
// The edge of the sole at a height: k metres wider than the shoe itself, a little higher at the toes.
const sole = (y, k = 0, rise = 0, narrow = 1) => turned(LAST.map(([x, z]) => { const l = hypot(x, z - 0.05); return [0.098 + x * narrow + (x / l) * k, y + rise * smooth(0.11, 0.2, z), z + ((z - 0.05) / l) * k]; }));
// The shaft: angles from the front, + is the outside.
const AROUND = [-165, -138, -108, -78, -50, -19, 19, 50, 78, 108, 138, 165].map((a) => [sin((a * PI) / 180), cos((a * PI) / 180)]);
const shaft = (y, w, f, b, lean = 0, z = -0.005, x = 0.095) => turned(AROUND.map(([s, c]) => [x + s * w, y + c * lean, z + c * (c > 0 ? f : b)]));
const shoe = (rows) => (l) => (l ? rows.map((r) => r.map(([x, y, z]) => [0.095 + (x - 0.095) * 0.9, y, z * 0.93])) : rows);
const last = (rows) => turned(rows.map(([x, y, z]) => [0.098 + x, y, z]));
const LEATHER = hue(0x5e4028), RUBBER = hue(0x211d19), LACE = hue(0xd8c8a0), SOCK = hue(0xcabf9f), BLACK = hue(0x2a2925), CORD = hue(0x8f8b7a);
const BOOT = [
  sole(0.026, -0.004), sole(0.055, -0.003, -0.002),
  last([[-0.017, 0.078, -0.082], [-0.034, 0.078, -0.061], [-0.034, 0.084, 0.004], [-0.037, 0.076, 0.096], [-0.03, 0.07, 0.16], [-0.014, 0.069, 0.178], [0.018, 0.069, 0.176], [0.036, 0.069, 0.156], [0.041, 0.075, 0.092], [0.037, 0.084, 0.004], [0.034, 0.078, -0.061], [0.017, 0.078, -0.082]]),
  last([[-0.016, 0.106, -0.073], [-0.035, 0.106, -0.052], [-0.039, 0.106, 0.002], [-0.035, 0.1, 0.05], [-0.026, 0.098, 0.09], [-0.014, 0.1, 0.103], [0.016, 0.1, 0.101], [0.03, 0.098, 0.086], [0.038, 0.1, 0.048], [0.039, 0.106, 0.002], [0.035, 0.106, -0.052], [0.016, 0.106, -0.073]]),
  shaft(0.136, 0.043, 0.063, 0.054, -0.004), shaft(0.176, 0.045, 0.051, 0.054), shaft(0.19, 0.049, 0.055, 0.058), shaft(0.191, 0.038, 0.042, 0.046),
];
const ARMY = [
  sole(0.03, -0.006), sole(0.058, -0.005, -0.002),
  last([[-0.016, 0.082, -0.078], [-0.032, 0.082, -0.058], [-0.032, 0.088, 0.004], [-0.034, 0.078, 0.098], [-0.027, 0.072, 0.16], [-0.013, 0.071, 0.178], [0.016, 0.071, 0.176], [0.033, 0.071, 0.156], [0.037, 0.077, 0.094], [0.034, 0.088, 0.004], [0.032, 0.082, -0.058], [0.016, 0.082, -0.078]]),
  last([[-0.015, 0.11, -0.069], [-0.033, 0.11, -0.05], [-0.036, 0.11, 0.002], [-0.032, 0.104, 0.05], [-0.024, 0.102, 0.088], [-0.013, 0.104, 0.1], [0.015, 0.104, 0.098], [0.027, 0.102, 0.084], [0.034, 0.104, 0.048], [0.036, 0.11, 0.002], [0.033, 0.11, -0.05], [0.015, 0.11, -0.069]]),
  shaft(0.142, 0.04, 0.059, 0.051, -0.004), shaft(0.2, 0.044, 0.049, 0.056), shaft(0.258, 0.051, 0.05, 0.068), shaft(0.272, 0.054, 0.053, 0.071), shaft(0.273, 0.045, 0.043, 0.06),
];
const under = (thick, k) => [turned(point(12, [0.1, 0, 0.06])), sole(0, k - 0.002), sole(thick, k), sole(thick + 0.003, -0.008)];
// A bar across the tongue at a height: half its length, half its breadth.
const bar = (R, y, w, h = 0.0045) => { const a = onto(R, [[0.0967, y, 0], [sin(TOES), 0, cos(TOES)]]), t = [cos(TOES), 0, -sin(TOES)], up = unit(cross(a.n, t)), at = (s, u, k) => add(add(add(a.p, t, s * w), up, u), a.n, k), ring = (k) => [at(-1, -h, k), at(1, -h, k), at(1, h, k), at(-1, h, k)]; return [ring(-0.004), ring(0.0045), point(4, at(0, 0, 0.0045))]; };
const laces = (name, on, R, ys, colour, w) => ys.map((y, i) => ({ id: name + "-lace" + i, for: on, sides: true, size: [16, 8], soft: 0, rows: shoe(bar(R, y, w(y))), bones: bonesFoot, paint: () => colour, deep: 0.2 }));
const boots = [
  { id: "boots-upper", for: "feet:boots", sides: true, size: [110, 80], soft: 0.25, rows: shoe(BOOT), bones: bonesFoot, paint: ({ p }) => sky(LEATHER, p[1], 0, 0.18), with: ["boots-*"] },
  { id: "boots-sole", for: "feet:boots", sides: true, size: [110, 24], soft: 0.1, rows: shoe(under(0.028, 0.005)), bones: bonesFoot, paint: () => RUBBER, deep: 0.3 },
  { id: "boots-sock", for: "feet:boots", sides: true, size: [60, 12], soft: 0.3, rows: shoe([shaft(0.18, 0.037, 0.041, 0.045), shaft(0.208, 0.043, 0.047, 0.051), shaft(0.211, 0.034, 0.036, 0.042)]), bones: bonesFoot, paint: () => SOCK, deep: 0.4 },
  ...laces("boots", "feet:boots", BOOT, [0.092, 0.12, 0.152], LACE, () => 0.02),
];
const berets = [
  { id: "berets-upper", for: "feet:berets", sides: true, size: [110, 100], soft: 0.22, rows: shoe(ARMY), bones: bonesFoot, paint: ({ p }) => sky(BLACK, p[1], 0, 0.27), with: ["berets-*"] },
  { id: "berets-sole", for: "feet:berets", sides: true, size: [110, 24], soft: 0.1, rows: shoe(under(0.033, 0.004)), bones: bonesFoot, paint: () => over(RUBBER, [0, 0, 0], 0.25), deep: 0.3 },
  ...laces("berets", "feet:berets", ARMY, [0.09, 0.118, 0.148, 0.18, 0.212, 0.244], CORD, () => 0.017),
];

export const PIECES = [...jacket, ...flight, ...jeans, ...pads, ...boots, ...berets];
