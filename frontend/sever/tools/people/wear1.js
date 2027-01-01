// What he wears, part one: the field jacket, the jacket of a pilot, jeans, field trousers, leather boots, army boots. Where something is
// worn the body below is gone (man.js), so cloth only has to keep clear of other cloth, of his neck and his hands. Metres, rows from below
// upwards, see cage.js.
import { mix, smooth } from "../tracer.js";
import { blot, eight, half, hue, over, point, stroke } from "./cage.js";
import { BODIES, bonesArm, bonesFoot, bonesPants, bonesTrunk, her, slim, tube } from "./man.js";

const { PI, abs, cos, hypot, sin } = Math;
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], unit = (a) => { const l = hypot(...a) || 1; return a.map((v) => v / l); };
// For her the same cages with her measures. Her shoulders are narrow but her arms hang as far out as his: a jacket has to reach them, and
// the end of a sleeve goes further in.
const lady = (rows) => (l) => (l ? her(rows).map((r) => r.map(([x, y, z]) => [x * (1 + 0.1 * smooth(1.28, 1.4, y) * smooth(0.09, 0.16, abs(x))), y, z])) : rows);
const arm = (rows, k = 0.86) => (l) => (l ? slim(rows, 0.206, k).map((r, j) => r.map(([x, y, z]) => [x - (j === rows.length - 1 ? 0.014 : 0), y, z])) : rows);
// The cloth is a little lighter where the sky reaches it.
const sky = (c, y, low = 0.84, high = 1.46) => { const k = mix(0.88, 1.06, smooth(low, high, y)); return c.map((v) => v * k); };

// ---------- what lies on cloth ----------
// Where a line from o along d leaves a cage for the last time, where the cloth looks to there, and whom it follows: what lies on cloth has to
// move like the three corners around it, not like the place itself, or it would sink in as soon as he bends.
function onto(R, [o, d], bones) {
  let best = { t: -1 };
  for (let j = 0; j < R.length - 1; j++) for (let i = 0, w = R[j].length; i < w; i++) {
    const q = [R[j][i], R[j][(i + 1) % w], R[j + 1][(i + 1) % w], R[j + 1][i]];
    for (const l of [[q[0], q[1], q[2]], [q[0], q[2], q[3]]]) {
      const [a, b, c] = l, e = sub(b, a), f = sub(c, a), p = cross(d, f), det = dot(e, p), v = sub(o, a), u = dot(v, p) / det, r = cross(v, e), s = dot(d, r) / det, t = dot(f, r) / det;
      if (abs(det) > 1e-12 && u > -1e-6 && s > -1e-6 && u + s < 1.000001 && t > best.t) best = { t, l, k: [1 - u - s, u, s], n: unit(cross(e, f)) };
    }
  }
  if (best.t < 0) throw new Error("nothing there at " + o);
  return { p: add(o, d, best.t), n: dot(best.n, d) < 0 ? best.n.map((v) => -v) : best.n, w: bones ? blend(best.l.map(bones), best.k) : null };
}
const blend = (lists, k) => { const sum = {}; lists.forEach((l, i) => { for (const [name, w] of l) sum[name] = (sum[name] || 0) + w * k[i]; }); return Object.entries(sum); };
// Every point of such a piece keeps whom it follows with it.
const led = (v, w) => Object.assign(v, { w }), follows = (v) => v.w;
const FRONT = (a, y) => [[a, y, 0], [0, 0, 1]], BACK = (a, y) => [[a, y, 0], [0, 0, -1]], SIDE = (a, y) => [[0.12, y, a], [1, 0, 0]], TOP = (a, z) => [[a, 1.38, z], [0, 1, 0]], CORNER = (a, y) => [[0.212 + a * 0.707, y, -a * 0.707], [0.707, 0, 0.707]];
// A flat box on it: a pocket, its flap, a patch. pts: its corners, seen from there: [to the side, height], either all on one plane of the
// cloth, or six of them: along the lower edge and back along the upper one, and in the middle it is folded like the cloth below it. It
// begins a little inside of the cloth and stands out as far as high; slope: how much smaller the face is than the foot.
const box = (R, bones, from, pts, high, slope = 0.1) => {
  const hits = pts.map(([a, y]) => onto(R, from(a, y), bones)), n = unit(hits.reduce((s, h) => add(s, h.n), [0, 0, 0])), mean = (l) => led(l.reduce((s, v) => add(s, v, 1 / l.length), [0, 0, 0]), blend(l.map((v) => v.w), l.map(() => 1 / l.length)));
  const foot = hits.map((h) => led(add(h.p, n, -0.004), h.w)), top = hits.map((h) => led(add(h.p, n, high), h.w)), mid = mean(top), face = top.map((v) => led(add(v, sub(mid, v), slope), v.w)), end = mean(face);
  return [foot, face, face.map((v, i) => (pts.length === 6 ? mean([v, face[5 - i]]) : led([...end], end.w)))];
};
// A narrow band down the middle: a zip.
const strip = (R, bones, w, high, ys) => ys.map((y) => [-w, w].map((x) => { const h = onto(R, FRONT(abs(x), y), bones); return led([x, y, h.p[2] + high], h.w); }));

// ---------- sleeves ----------
// Eight corners around an arm like eight(), and turned: with a the outside goes up, so the last ring looks to the neck and the cloth runs
// over the shoulder. b and c: how much the ring rises to the outside and to the front, for a fold that goes across.
const cuff = ([y, x, z, ri, ro, rf, rb, a = 0, b = 0, c = 0]) => eight([0, 0, 0, ri, ro, rf, rb]).map(([X, , Z]) => [x + X * cos(a), y + X * sin(a) + (X / 0.05) * b + (Z / 0.05) * c, z + Z]);

// ---------- the field jacket ----------
const OLIVE = hue(0x5c6145), MOSS = hue(0x454a34), PALE = hue(0x6a6f50), FLEECE = hue(0x9b8560), INK = hue(0x25261f), GLOOM = hue(0x17181a), VEST = hue(0x9c937c);
// A skirt goes with his thighs, as the trousers below it do, and in the middle with both of them, or it would hang between his knees.
const bonesCoat = ([x, y, z]) => {
  if (y > 0.985) return bonesTrunk([x, y, z]);
  const t = smooth(0.965, 0.83, y), k = smooth(0, 0.05, abs(x)), both = (z > 0 ? 0.5 : 0.36) * t * (1 - k);
  return abs(x) < 1e-6 ? [["hips", 1 - both], ["thigh", both / 2], ["thigh-", both / 2]] : [["hips", 1 - t * k - both], ["thigh", t * k + both]];
};
// The first row is the lining: from the front one sees it behind his legs when he crouches.
const COAT = [
  [0.95, [[0, 0.118], [0.042, 0.122], [0.112, 0.109], [0.16, 0.061], [0.177, -0.001], [0.16, -0.064], [0.108, -0.116], [0.043, -0.123], [0, -0.123]]],
  [0.838, [[0, 0.117], [0.042, 0.121], [0.114, 0.11], [0.165, 0.064], [0.188, 0], [0.167, -0.072], [0.112, -0.126], [0.045, -0.133], [0, -0.133]]],
  [0.83, [[0, 0.13], [0.046, 0.135], [0.126, 0.123], [0.182, 0.072], [0.207, 0], [0.183, -0.08], [0.122, -0.14], [0.048, -0.148], [0, -0.148]]],
  [0.912, [[0, 0.13], [0.046, 0.136], [0.124, 0.123], [0.178, 0.072], [0.199, -0.001], [0.179, -0.078], [0.119, -0.138], [0.046, -0.146], [0, -0.146]]],
  [1.022, [[0, 0.115], [0.04, 0.119], [0.106, 0.102], [0.148, 0.057], [0.161, 0], [0.147, -0.055], [0.099, -0.099], [0.038, -0.105], [0, -0.105]]],
  [1.055, [[0, 0.112], [0.04, 0.117], [0.106, 0.101], [0.148, 0.056], [0.161, 0.001], [0.148, -0.054], [0.099, -0.097], [0.038, -0.102], [0, -0.102]]],
  [1.071, [[0, 0.127, 1.081], [0.043, 0.137, 1.073], [0.12, 0.123, 1.057], [0.168, 0.07, 1.067], [0.184, 0.002, 1.075], [0.169, -0.066, 1.065], [0.114, -0.114, 1.067], [0.045, -0.119, 1.08], [0, -0.119, 1.085]]],
  [1.35, [[0, 0.143, 1.356], [0.044, 0.158, 1.352], [0.134, 0.149, 1.35], [0.186, 0.094, 1.346], [0.203, 0.005], [0.188, -0.075], [0.126, -0.142], [0.048, -0.147], [0, -0.147]]],
  [1.445, [[0, 0.11, 1.446], [0.043, 0.122, 1.449], [0.125, 0.107, 1.45], [0.18, 0.062, 1.44], [0.2, 0, 1.437], [0.182, -0.058, 1.442], [0.121, -0.122, 1.45], [0.046, -0.13, 1.452], [0, -0.13, 1.452]]],
  [1.484, [[0, 0.079, 1.476], [0.04, 0.088, 1.482], [0.1, 0.073, 1.487], [0.15, 0.037, 1.476], [0.17, -0.003, 1.474], [0.15, -0.043, 1.477], [0.098, -0.086, 1.488], [0.04, -0.106, 1.492], [0, -0.108, 1.492]]],
  [1.503, [[0, 0.056], [0.032, 0.058], [0.062, 0.044], [0.076, 0.018], [0.08, -0.012], [0.074, -0.042], [0.056, -0.064], [0.024, -0.078], [0, -0.08]]],
].map(([y, r]) => half(y, r));
const SLEEVE = [
  [0.82, 0.212, 0.008, 0.026, 0.027, 0.031, 0.031], [0.812, 0.212, 0.008, 0.036, 0.037, 0.042, 0.042], [0.862, 0.212, 0.007, 0.038, 0.039, 0.044, 0.044], [0.864, 0.212, 0.007, 0.046, 0.048, 0.053, 0.053],
  [1.03, 0.212, 0.004, 0.052, 0.058, 0.069, 0.055, 0, 0.006, -0.014], [1.062, 0.212, -0.002, 0.045, 0.051, 0.044, 0.06, 0, 0.012, 0.004], [1.1, 0.212, 0, 0.052, 0.058, 0.064, 0.058, 0, 0.004, 0.014],
  [1.3, 0.212, 0, 0.058, 0.069, 0.074, 0.071, 0.06], [1.366, 0.211, 0, 0.066, 0.074, 0.078, 0.075, 0.42], [1.397, 0.2, 0, 0.07, 0.07, 0.075, 0.073, 0.85], [1.4, 0.164, -0.001, 0.076, 0.071, 0.062, 0.062, 1.3],
].map(cuff);
// Fleece is no smooth ring: every second corner stands out a little.
const RUFF = [
  half(1.48, [[0, 0.092, 1.458], [0.036, 0.105, 1.458], [0.083, 0.086, 1.466], [0.114, 0.045, 1.478], [0.127, -0.008, 1.482], [0.112, -0.056, 1.482], [0.079, -0.098, 1.48], [0, -0.113, 1.478]]),
  half(1.51, [[0, 0.092, 1.476], [0.041, 0.115, 1.486], [0.09, 0.093, 1.504], [0.123, 0.05, 1.514], [0.13, -0.01, 1.524], [0.12, -0.063, 1.522], [0.079, -0.102, 1.528], [0, -0.121, 1.526]]),
  half(1.54, [[0, 0.083, 1.484], [0.039, 0.101, 1.508], [0.08, 0.082, 1.534], [0.107, 0.043, 1.548], [0.111, -0.01, 1.56], [0.103, -0.056, 1.56], [0.068, -0.089, 1.57], [0, -0.106, 1.566]]),
  half(1.54, [[0, 0.07, 1.482], [0.033, 0.079, 1.5], [0.063, 0.062, 1.524], [0.082, 0.03, 1.54], [0.086, -0.01, 1.55], [0.079, -0.046, 1.552], [0.055, -0.074, 1.558], [0, -0.086, 1.556]]),
  half(1.5, [[0, 0.056, 1.474], [0.028, 0.056, 1.486], [0.054, 0.044], [0.067, 0.018], [0.07, -0.012], [0.065, -0.042], [0.047, -0.064], [0, -0.074]]),
];
const HIP = [[0.056, 0.862], [0.123, 0.862], [0.162, 0.862], [0.156, 0.965], [0.118, 0.965], [0.056, 0.965]], HIPFLAP = [[0.051, 0.932], [0.12, 0.916], [0.166, 0.932], [0.16, 0.978], [0.117, 0.978], [0.051, 0.978]];
const CHEST = [[0.047, 1.236], [0.12, 1.236], [0.122, 1.34], [0.048, 1.34]], CHESTFLAP = [[0.043, 1.316], [0.084, 1.3], [0.124, 1.316], [0.126, 1.354], [0.044, 1.354]];
// The strap on a shoulder: it runs over the ridge from the collar to the sleeve.
const STRAP = [0.1, 0.136, 0.17, 0.171].map((x, k) => [[0.021, -0.004], [0.019, 0.0085], [-0.003, 0.0085], [-0.024, 0.0085], [-0.026, -0.004]].map(([z, d]) => { const h = onto(COAT, TOP(x, z), bonesCoat); return led(add(h.p, h.n, k < 3 ? d : -0.004), h.w); }));
const on = { for: "body:jacket", bones: bonesCoat };
const jacket = [
  { ...on, id: "jacket-body", size: [200, 190], soft: 0.34, rows: lady(COAT), with: ["jacket-ruff", "jacket-hip*", "jacket-chest*"], paint: ({ p, j }) => (j < 1 ? GLOOM : p[1] > 1.482 && p[2] > 0.04 && abs(p[0]) < 0.06 ? VEST : sky(j === 4 ? MOSS : OLIVE, p[1])) },
  { ...on, id: "jacket-sleeve", sides: true, size: [96, 190], soft: 0.3, rows: arm(SLEEVE), bones: bonesArm, paint: ({ p, j }) => sky(j < 3 ? MOSS : OLIVE, p[1]) },
  { ...on, id: "jacket-ruff", size: [150, 60], soft: 0.26, rows: lady(RUFF), paint: ({ p }) => sky(FLEECE, p[1], 1.46, 1.54), reach: 0.06 },
  { ...on, id: "jacket-zip", ring: false, away: [0, 1.2, 0], size: [8, 60], soft: 0.1, rows: lady(strip(COAT, bonesCoat, 0.0055, 0.0025, [0.832, 0.912, 1.022, 1.055, 1.081, 1.356, 1.446, 1.47])), bones: follows, paint: () => INK, deep: 0.2 },
  { ...on, id: "jacket-hip", sides: true, size: [40, 40], soft: 0, rows: lady(box(COAT, bonesCoat, FRONT, HIP, 0.009)), bones: follows, paint: ({ p }) => sky(PALE, p[1]), with: ["jacket-hipflap", "jacket-body"] },
  { ...on, id: "jacket-hipflap", sides: true, size: [40, 20], soft: 0, rows: lady(box(COAT, bonesCoat, FRONT, HIPFLAP, 0.015, 0.05)), bones: follows, paint: ({ p }) => sky(MOSS, p[1]), deep: 0.3 },
  { ...on, id: "jacket-strap", sides: true, ring: false, away: [0.14, 1.4, 0], size: [16, 20], soft: 0, rows: lady(STRAP), bones: follows, paint: () => PALE, deep: 0.3 },
  { ...on, id: "jacket-chest", sides: true, size: [36, 40], soft: 0, rows: lady(box(COAT, bonesCoat, FRONT, CHEST, 0.007)), bones: follows, paint: ({ p }) => sky(PALE, p[1]), with: ["jacket-chestflap", "jacket-body"] },
  { ...on, id: "jacket-chestflap", sides: true, size: [36, 20], soft: 0, rows: lady(box(COAT, bonesCoat, FRONT, CHESTFLAP, 0.013, 0.05)), bones: follows, paint: ({ p }) => sky(MOSS, p[1]), deep: 0.3 },
];

// ---------- the jacket of a pilot ----------
const HIDE = hue(0x66472e), TAN = hue(0x4f3220), LAMB = hue(0xe4d2a4), KNIT = hue(0x372a21), ZIP = hue(0xdcc88c), NAVY = hue(0x34495e), GOLD = hue(0xd9a441);
// Short and wide: the leather hangs over a narrow knitted band.
const FLIGHT = [
  [0.99, [[0, 0.108], [0.05, 0.109], [0.098, 0.096], [0.142, 0.054], [0.158, 0], [0.144, -0.055], [0.096, -0.1], [0, -0.104]]],
  [0.982, [[0, 0.12], [0.056, 0.122], [0.108, 0.108], [0.156, 0.061], [0.173, 0], [0.158, -0.062], [0.106, -0.114], [0, -0.119]]],
  [1.03, [[0, 0.116], [0.055, 0.119], [0.106, 0.105], [0.151, 0.058], [0.167, 0], [0.151, -0.058], [0.101, -0.106], [0, -0.109]]],
  [1.028, [[0, 0.128, 1.034], [0.062, 0.134, 1.026], [0.12, 0.121, 1.018], [0.171, 0.069, 1.026], [0.189, 0, 1.032], [0.172, -0.068, 1.024], [0.114, -0.12, 1.02], [0, -0.123, 1.032]]],
  [1.075, [[0, 0.135], [0.064, 0.145], [0.127, 0.132], [0.181, 0.075], [0.199, 0.002], [0.183, -0.073], [0.121, -0.13], [0, -0.132]]],
  [1.35, [[0, 0.143, 1.356], [0.066, 0.164, 1.352], [0.137, 0.154, 1.35], [0.194, 0.098, 1.346], [0.211, 0.005], [0.196, -0.079], [0.13, -0.149], [0, -0.149]]],
  [1.45, [[0, 0.106], [0.056, 0.12, 1.452], [0.126, 0.108, 1.456], [0.186, 0.064, 1.448], [0.207, 0, 1.446], [0.188, -0.06, 1.45], [0.122, -0.126, 1.456], [0, -0.131, 1.456]]],
  [1.49, [[0, 0.076, 1.48], [0.046, 0.084, 1.486], [0.1, 0.073, 1.493], [0.154, 0.037, 1.484], [0.175, -0.003, 1.482], [0.154, -0.043, 1.485], [0.096, -0.088, 1.494], [0, -0.108, 1.496]]],
  [1.505, [[0, 0.055], [0.034, 0.057], [0.062, 0.044], [0.076, 0.018], [0.08, -0.012], [0.074, -0.042], [0.054, -0.066], [0, -0.08]]],
].map(([y, r]) => half(y, r));
const WING = [
  [0.822, 0.212, 0.008, 0.026, 0.027, 0.031, 0.031], [0.812, 0.212, 0.008, 0.034, 0.035, 0.039, 0.039], [0.868, 0.212, 0.007, 0.036, 0.037, 0.042, 0.042], [0.862, 0.212, 0.007, 0.047, 0.05, 0.055, 0.055, 0, 0, -0.003],
  [0.905, 0.212, 0.006, 0.053, 0.057, 0.061, 0.06], [1.03, 0.212, 0.004, 0.054, 0.061, 0.071, 0.057, 0, 0.006, -0.014], [1.062, 0.212, -0.002, 0.047, 0.054, 0.046, 0.062, 0, 0.012, 0.004], [1.1, 0.212, 0, 0.054, 0.061, 0.067, 0.06, 0, 0.004, 0.014],
  [1.305, 0.213, 0, 0.061, 0.075, 0.079, 0.075, 0.06], [1.372, 0.213, 0, 0.069, 0.081, 0.083, 0.079, 0.42], [1.404, 0.202, 0, 0.073, 0.076, 0.079, 0.076, 0.85], [1.405, 0.166, -0.001, 0.078, 0.077, 0.064, 0.064, 1.3],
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
const WELT = [[0.07, 1.09], [0.088, 1.084], [0.138, 1.168], [0.12, 1.176]], SHIELD = [[-0.026, 1.222], [0, 1.2], [0.026, 1.222], [0.026, 1.274], [-0.026, 1.274]], FEATHER = [[-0.02, 1.252], [0, 1.23], [0.02, 1.252], [0.02, 1.263], [0, 1.241], [-0.02, 1.263]];
const flown = { for: "body:flightjacket", bones: bonesTrunk };
const flight = [
  // Where it lies open one sees his shirt.
  { ...flown, id: "flight-body", size: [200, 170], soft: 0.34, rows: lady(FLIGHT), with: ["flight-*"], paint: ({ p, j }) => (j < 2 ? KNIT : j > 6 || (j > 4 && p[2] > 0.03 && abs(p[0]) < 0.05 && p[1] > 1.36) ? VEST : sky(HIDE, p[1], 0.98, 1.46)) },
  { ...flown, id: "flight-sleeve", sides: true, size: [100, 190], soft: 0.3, rows: arm(WING), bones: bonesArm, paint: ({ p, j }) => (j < 3 ? KNIT : sky(HIDE, p[1])) },
  { ...flown, id: "flight-collar", ring: false, away: [0, 1.46, 0.02], size: [170, 70], soft: 0.24, rows: lady(COLLAR), paint: ({ p }) => sky(LAMB, p[1], 1.32, 1.52), reach: 0.06, deep: 0.6 },
  { ...flown, id: "flight-zip", ring: false, away: [0, 1.2, 0], size: [8, 50], soft: 0.1, rows: lady(strip(FLIGHT, bonesTrunk, 0.0065, 0.003, [0.984, 1.03, 1.034, 1.075, 1.356, 1.374])), bones: follows, paint: () => ZIP, deep: 0.1 },
  { ...flown, id: "flight-welt", sides: true, size: [16, 30], soft: 0, rows: lady(box(FLIGHT, bonesTrunk, FRONT, WELT, 0.007)), bones: follows, paint: () => TAN, deep: 0.3 },
  { ...flown, id: "flight-patch", size: [16, 16], soft: 0, rows: arm(box(WING, bonesArm, CORNER, SHIELD, 0.004)), bones: follows, paint: () => NAVY, deep: 0.2 },
  { ...flown, id: "flight-stripe", size: [16, 16], soft: 0, rows: arm(box(WING, bonesArm, CORNER, FEATHER, 0.007, 0)), bones: follows, paint: () => GOLD, deep: 0.1 },
];

// ---------- trousers ----------
// Below the crotch a leg of trousers has the eight sides of the leg below, and three corners more on its broad planes: so it goes over
// into the eleven of tube(). [y, middle x, middle z, inside, outside, front, back], b and c as in cuff().
const leg = ([y, x, z, ri, ro, rf, rb, b = 0, c = 0]) => { const [bi, ib, jf, fi, fo, of, ob, bo] = cuff([y, x, z, ri, ro, rf, rb, 0, b, c]), m = (p, q) => p.map((v, i) => (v + q[i]) / 2); return [bi, ib, jf, fi, m(fi, fo), fo, of, m(of, ob), ob, bo, m(bo, bi)]; };
// Her hips are those of her body, below them every leg gets thinner around its own bone, or it would leave her shoe.
const herLegs = (rows) => { const a = her(rows), b = slim(rows, 0.096, 0.93); return rows.map((r, j) => r.map(([, y], i) => { const t = smooth(0.7, 0.86, y); return a[j][i].map((v, k) => mix(b[j][i][k], v, t)); })); };
const legs = (rows) => (l) => (l ? herLegs(rows) : rows);
// Where both legs have met: the rows up to there belong to the tube of a leg.
const FORK = [
  tube(0.785, [0.032, -0.09], [[0.012, -0.036], [0.012, 0.034]], [0.034, 0.093], [[0.068, 0.099], [0.116, 0.097], [0.164, 0.061], [0.187, -0.002], [0.166, -0.066], [0.118, -0.105], [0.071, -0.112]]),
  tube(0.816, [-0.002, -0.09], [[0.0005, -0.04], [0.0005, 0.035]], [-0.002, 0.099], [[0.054, 0.103], [0.112, 0.097], [0.163, 0.059], [0.185, -0.003], [0.166, -0.067], [0.113, -0.111], [0.055, -0.121]]),
];
// From there to the waist every side is half a shell, open towards the other one: a wall between them would shine through in single dots,
// however much lies over it. From the middle in front around the outside to the middle at the back.
const SEAT = [FORK[1].slice(3).concat([FORK[1][0]]), ...[
  [0.862, [[-0.003, 0.105], [0.05, 0.109], [0.109, 0.097], [0.16, 0.055], [0.18, -0.004], [0.165, -0.067], [0.111, -0.116], [0.048, -0.127], [-0.003, -0.106]]],
  [0.912, [[-0.003, 0.1055], [0.049, 0.1095], [0.106, 0.096], [0.155, 0.054], [0.174, -0.004], [0.16, -0.065], [0.108, -0.114], [0.046, -0.125], [-0.003, -0.108]]],
  [0.955, [[-0.003, 0.105], [0.048, 0.109], [0.103, 0.094], [0.149, 0.053], [0.166, -0.003], [0.153, -0.06], [0.102, -0.107], [0.042, -0.116], [-0.003, -0.107]]],
  [1.002, [[-0.003, 0.104], [0.046, 0.107], [0.099, 0.093], [0.141, 0.053], [0.156, 0], [0.144, -0.053], [0.096, -0.095], [0.038, -0.102], [-0.003, -0.095]]],
  [1.003, [[0, 0.096], [0.045, 0.098], [0.092, 0.086], [0.131, 0.049], [0.145, 0], [0.133, -0.048], [0.088, -0.085], [0.035, -0.092], [0, -0.085]]],
].map(([y, r]) => r.map(([x, z]) => [x, y, z]))];
// A belt between two heights, d metres above the cloth.
const girdle = (y0, y1, d) => [[y0, -0.004], [y0 - 0.001, d], [y1, d - 0.001], [y1 + 0.001, -0.004]].map(([y, e]) => half(y, [[0, 0.108], [0.052, 0.108], [0.1015, 0.0935], [0.1455, 0.053], [0.162, -0.002], [0.149, -0.057], [0.1, -0.102], [0, -0.11]].map(([x, z]) => { const l = hypot(x, z), k = 1 - (y - 0.955) * 1.3 * smooth(0.05, 0.14, abs(x)); return [x * k * (1 + e / l), z * (1 + e / l)]; })));
// A buckle: a frame, and the belt in it. w, h: half of its size.
const buckle = (y, w, h, z = 0.112) => [[z, 1], [z + 0.0065, 1], [z + 0.0065, 0.6], [z + 0.004, 0.55]].map(([d, k]) => [[-w * k, y - h * k, d], [w * k, y - h * k, d], [w * k, y + h * k, d], [-w * k, y + h * k, d]]).concat([point(4, [0, y, z + 0.004])]);
const DENIM = hue(0x44566c), INDIGO = hue(0x253142), WORN = hue(0x667a90), TURNUP = hue(0x7489a0), BELT = hue(0x3e2c1f), BRASS = hue(0xb39a5e);
// Whoever runs shows the inside of his hem: it is closed there, and dark.
const inside = (n) => point(n, [0.095, 0.108, -0.002]);
const JEANS = [inside(11), ...[
  [0.094, 0.095, -0.002, 0.056, 0.059, 0.061, 0.066, 0, 0.004], [0.09, 0.095, -0.002, 0.063, 0.066, 0.069, 0.074, 0, 0.004], [0.132, 0.095, -0.003, 0.062, 0.065, 0.068, 0.073, 0, 0.004], [0.134, 0.095, -0.003, 0.054, 0.057, 0.06, 0.065, 0, 0.004],
  [0.162, 0.095, -0.004, 0.061, 0.064, 0.071, 0.07, 0.007, -0.009], [0.197, 0.095, -0.004, 0.054, 0.057, 0.054, 0.071, -0.008, 0.004], [0.236, 0.095, -0.004, 0.061, 0.065, 0.065, 0.078, 0.008, -0.004],
  [0.415, 0.095, -0.001, 0.059, 0.062, 0.064, 0.075], [0.465, 0.095, 0.001, 0.059, 0.062, 0.074, 0.064], [0.525, 0.0955, 0.001, 0.061, 0.065, 0.075, 0.066], [0.71, 0.099, -0.002, 0.079, 0.088, 0.094, 0.091],
].map(leg), ...FORK];
// Folded across, where the seat is.
const BACKPOCKET = [[0.043, 0.866], [0.038, 0.912], [0.036, 0.946], [0.107, 0.946], [0.105, 0.912], [0.1, 0.866]];
// The mouth of a front pocket: one line.
const mouth = ([x, y, z]) => (z > 0 && y > 0.85 ? 0.8 * stroke([x, y, 0], [[0.07, 0.96, 0], [0.088, 0.925, 0], [0.148, 0.897, 0]], 0.006) : 0);
const worn = ({ p, j }) => { const [x, y, z] = p, out = x - 0.096; return y < 0.2 && j < 4 ? (j < 1 ? GLOOM : TURNUP) : over(over(sky(DENIM, y, 0.1, 0.95), INDIGO, mouth(p)), WORN, 0.7 * blot([out, y, z], [0, 0.48, 0.07], [0.1, 0.13, 0.12]) + 0.4 * blot([out, y, z], [0.004, 0.7, 0.095], [0.07, 0.2, 0.09])); };
// What the field jacket covers is not drawn below it.
const LONG = ["jacket", "cloak", "leather"], short = (legs) => ["none", ...Object.keys(BODIES).filter((k) => !LONG.includes(k))].map((k) => "legs:" + legs + "&body:" + k);
// Shoes are low, go up to the calf or up to the knee. Over low ones trousers hang, into the others they are tucked.
const LOW = ["none", "boots"], MID = ["berets", "assault", "ironboots", "wraps"], TALL = ["highboots"], into = (legs, feet) => feet.map((k) => "legs:" + legs + "&feet:" + k);
const inJeans = { for: "legs:jeans", bones: bonesPants };
// Below the knee they go into what reaches up to the calf, over its edge they puff out, or into the top of a boot for a rider.
const PUFF = [[0.255, 0.095, -0.005, 0.046, 0.048, 0.043, 0.06], [0.284, 0.095, -0.005, 0.049, 0.052, 0.047, 0.066], [0.302, 0.095, -0.004, 0.068, 0.072, 0.07, 0.089, 0.004, -0.006], [0.334, 0.095, -0.004, 0.068, 0.073, 0.07, 0.09, -0.006, 0.004]], DEEP = [[0.345, 0.095, -0.003, 0.046, 0.048, 0.048, 0.06], [0.385, 0.095, -0.001, 0.056, 0.058, 0.06, 0.068]];
const jeans = [
  { ...inJeans, id: "jeans-legs", for: into("jeans", [...LOW, "berets", "assault"]), sides: true, size: [130, 220], soft: 0.3, rows: legs(JEANS), paint: worn, with: ["jeans-*"] },
  { ...inJeans, id: "jeans-tuck", for: into("jeans", ["ironboots", "wraps"]), sides: true, size: [110, 170], soft: 0.3, rows: legs([...PUFF.map(leg), ...JEANS.slice(8)]), paint: worn, with: ["jeans-tuck", "jeans-seat"] },
  { ...inJeans, id: "jeans-high", for: into("jeans", TALL), sides: true, size: [110, 150], soft: 0.3, rows: legs([...DEEP.map(leg), ...JEANS.slice(8)]), paint: worn, with: ["jeans-high", "jeans-seat"] },
  { ...inJeans, id: "jeans-seat", sides: true, ring: false, away: [0.03, 0.92, 0], size: [100, 60], soft: 0.3, rows: legs(SEAT), paint: worn, with: ["jeans-*"] },
  { ...inJeans, id: "jeans-belt", for: short("jeans"), size: [130, 14], soft: 0.2, rows: lady(girdle(0.957, 0.99, 0.006)), paint: () => BELT, deep: 0.3 },
  { ...inJeans, id: "jeans-buckle", for: short("jeans"), size: [16, 16], soft: 0, rows: lady(buckle(0.973, 0.022, 0.021)), paint: ({ j }) => (j > 2 ? BELT : BRASS), deep: 0.2 },
  { ...inJeans, id: "jeans-back", for: short("jeans"), sides: true, size: [30, 36], soft: 0, rows: legs(box(SEAT, bonesPants, BACK, BACKPOCKET, 0.006)), bones: follows, paint: () => over(DENIM, WORN, 0.45), deep: 0.4 },
];
const FIELD = hue(0x4c5342), SHADY = hue(0x3a4033), WEB = hue(0x1f211e), HARD = hue(0x1d201f), PLATE = hue(0x373b38), STEEL = hue(0x6d706a);
// Wide on the thighs. Below the knee they hang over a low shoe, or they puff out over the edge of a high boot and go into it.
const KNEEROW = [0.413, 0.095, 0, 0.06, 0.063, 0.067, 0.073];
const PADS = [...[KNEEROW, [0.465, 0.095, 0.001, 0.061, 0.065, 0.076, 0.067], [0.533, 0.0955, 0.001, 0.065, 0.071, 0.08, 0.071], [0.71, 0.099, -0.002, 0.081, 0.092, 0.097, 0.095]].map(leg), ...FORK];
const TUCKED = [...PUFF, KNEEROW].map(cuff), HIGH = [...DEEP, KNEEROW].map(cuff);
const LOOSE = [inside(8), ...[[0.1, 0.095, -0.002, 0.054, 0.057, 0.059, 0.064, 0, 0.004], [0.095, 0.095, -0.002, 0.06, 0.063, 0.066, 0.071, 0, 0.004], [0.146, 0.095, -0.004, 0.059, 0.062, 0.068, 0.071, 0.006, -0.009], [0.184, 0.095, -0.004, 0.054, 0.057, 0.053, 0.073, -0.008, 0.004], [0.226, 0.095, -0.004, 0.061, 0.065, 0.065, 0.079, 0.006, -0.004], KNEEROW].map(cuff)];
// The strap of a knee pad, over the cloth: it goes from the inside around the back to the outside, before the leg lies the pad.
const strap = (y, x, z, ri, ro, rf, rb, h = 0.011) => [[y - h, -0.003], [y - h, 0.0045], [y + h, 0.0045], [y + h, -0.003]].map(([a, d]) => { const r = cuff([a, x, z, ri + d, ro + d, rf + d, rb + d]); return [r[3], r[2], r[1], r[0], r[7], r[6], r[5], r[4]]; });
// The shell before the knee: its foot on the cloth, a rim that runs back to the sides, and a flat plate in the middle.
const KNEE = (() => {
  const rim = [[-0.034, 0.404], [0.034, 0.404], [0.057, 0.438], [0.057, 0.503], [0.038, 0.538], [-0.038, 0.538], [-0.055, 0.503], [-0.055, 0.438]], shin = leg([0.334, ...KNEEROW.slice(1)]), foot = rim.map(([x, y]) => onto([shin, ...PADS], FRONT(0.095 + x, y)).p), out = (v, d) => { const x = v[0] - 0.095, l = hypot(x, v[2]); return [0.095 + (x * (l + d)) / l, v[1], (v[2] * (l + d)) / l]; };
  return [foot.map((v) => out(v, -0.008)), foot.map((v) => out(v, 0.009)), rim.map(([x, y]) => [0.095 + x * 0.64, 0.47 + (y - 0.47) * 0.68, 0.0965 - abs(y - 0.47) * 0.08]), point(8, [0.095, 0.47, 0.0965])];
})();
const POUCH = [[-0.05, 0.598], [0.046, 0.598], [0.05, 0.738], [-0.052, 0.738]], POUCHFLAP = [[-0.055, 0.7], [-0.002, 0.684], [0.051, 0.7], [0.054, 0.752], [-0.056, 0.752]];
const inPads = { for: "legs:pads", bones: bonesPants };
const pads = [
  { ...inPads, id: "pads-legs", sides: true, size: [130, 120], soft: 0.3, rows: legs(PADS), paint: ({ p }) => sky(FIELD, p[1], 0.1, 0.95), with: ["pads-legs", "pads-seat", "pads-pouch*", "pads-knee", "pads-strap*"] },
  { ...inPads, id: "pads-seat", sides: true, ring: false, away: [0.03, 0.92, 0], size: [100, 60], soft: 0.3, rows: legs(SEAT), paint: ({ p }) => over(sky(FIELD, p[1], 0.1, 0.95), SHADY, mouth(p)), with: ["pads-legs", "pads-seat", "pads-belt"] },
  { ...inPads, id: "pads-tuck", for: into("pads", MID), sides: true, size: [96, 40], soft: 0.3, rows: legs(TUCKED), paint: ({ p }) => sky(FIELD, p[1], 0.1, 0.95), with: ["pads-tuck", "berets-upper"] },
  { ...inPads, id: "pads-high", for: into("pads", TALL), sides: true, size: [90, 24], soft: 0.3, rows: legs(HIGH), paint: ({ p }) => sky(FIELD, p[1], 0.1, 0.95) },
  { ...inPads, id: "pads-hem", for: into("pads", LOW), sides: true, size: [96, 70], soft: 0.3, rows: legs(LOOSE), paint: ({ p, j }) => (j < 1 ? GLOOM : sky(FIELD, p[1], 0.1, 0.95)) },
  { ...inPads, id: "pads-belt", for: short("pads"), size: [130, 14], soft: 0.2, rows: lady(girdle(0.955, 0.991, 0.0065)), paint: () => WEB, deep: 0.3 },
  { ...inPads, id: "pads-buckle", for: short("pads"), size: [16, 12], soft: 0, rows: lady(buckle(0.973, 0.027, 0.0165)), paint: () => STEEL, deep: 0.2 },
  { ...inPads, id: "pads-pouch", sides: true, size: [40, 50], soft: 0, rows: legs(box(PADS, bonesPants, SIDE, POUCH, 0.014)), bones: follows, paint: ({ p }) => sky(FIELD, p[1], 0.4, 0.8), deep: 0.6 },
  { ...inPads, id: "pads-pouchflap", sides: true, size: [40, 24], soft: 0, rows: legs(box(PADS, bonesPants, SIDE, POUCHFLAP, 0.02, 0.05)), bones: follows, paint: () => SHADY, deep: 0.3 },
  ...[[0.413, 0.095, 0, 0.06, 0.063, 0.067, 0.073], [0.533, 0.0955, 0.001, 0.065, 0.071, 0.08, 0.071]].map((v, i) => ({ ...inPads, id: "pads-strap" + i, sides: true, ring: false, away: [0.095, v[0], 0], size: [70, 10], soft: 0.2, rows: legs(strap(...v)), paint: () => WEB, deep: 0.3 })),
  // Hard as it is, it lies between thigh and shin and turns by half of the angle, only its rim gives way.
  { ...inPads, id: "pads-knee", sides: true, size: [60, 40], soft: 0, rows: legs(KNEE), bones: ([, y, z]) => { const t = 0.5 + (z < 0.088 ? 0.36 * mix(-1, 1, smooth(0.4, 0.54, y)) : 0); return [["shin", 1 - t], ["thigh", t]]; }, paint: ({ j }) => (j > 1 ? PLATE : HARD), deep: 0.3 },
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
  last([[-0.017, 0.078, -0.082], [-0.036, 0.078, -0.061], [-0.038, 0.084, 0.004], [-0.037, 0.076, 0.096], [-0.03, 0.07, 0.16], [-0.014, 0.069, 0.178], [0.018, 0.069, 0.176], [0.036, 0.069, 0.156], [0.041, 0.075, 0.092], [0.037, 0.084, 0.004], [0.034, 0.078, -0.061], [0.017, 0.078, -0.082]]),
  last([[-0.016, 0.106, -0.073], [-0.036, 0.106, -0.052], [-0.041, 0.106, 0.002], [-0.035, 0.1, 0.05], [-0.026, 0.098, 0.09], [-0.014, 0.1, 0.103], [0.016, 0.1, 0.101], [0.03, 0.098, 0.086], [0.038, 0.1, 0.048], [0.039, 0.106, 0.002], [0.035, 0.106, -0.052], [0.016, 0.106, -0.073]]),
  shaft(0.136, 0.043, 0.063, 0.054, -0.004), shaft(0.176, 0.046, 0.052, 0.056), shaft(0.19, 0.05, 0.055, 0.061), shaft(0.191, 0.04, 0.043, 0.05),
];
const ARMY = [
  sole(0.03, -0.006), sole(0.058, -0.005, -0.002),
  last([[-0.016, 0.082, -0.078], [-0.036, 0.082, -0.058], [-0.039, 0.088, 0.004], [-0.034, 0.078, 0.098], [-0.027, 0.072, 0.16], [-0.013, 0.071, 0.178], [0.016, 0.071, 0.176], [0.033, 0.071, 0.156], [0.037, 0.077, 0.094], [0.036, 0.088, 0.004], [0.034, 0.082, -0.058], [0.016, 0.082, -0.078]]),
  last([[-0.015, 0.11, -0.069], [-0.036, 0.11, -0.05], [-0.041, 0.11, 0.002], [-0.032, 0.104, 0.05], [-0.024, 0.102, 0.088], [-0.013, 0.104, 0.1], [0.015, 0.104, 0.098], [0.027, 0.102, 0.084], [0.034, 0.104, 0.048], [0.036, 0.11, 0.002], [0.033, 0.11, -0.05], [0.015, 0.11, -0.069]]),
  shaft(0.142, 0.041, 0.059, 0.051, -0.004), shaft(0.2, 0.045, 0.049, 0.057), shaft(0.256, 0.056, 0.051, 0.071), shaft(0.272, 0.059, 0.055, 0.075), shaft(0.273, 0.047, 0.043, 0.062),
];
const under = (thick, k) => [turned(point(12, [0.1, 0, 0.06])), sole(0, k - 0.002), sole(thick, k), sole(thick + 0.003, -0.008)];
// A bar across the tongue at a height: half its length, half its breadth.
const bar = (R, y, w, h = 0.0045) => { const a = onto(R, [[0.0967, y, 0], [sin(TOES), 0, cos(TOES)]]), t = [cos(TOES), 0, -sin(TOES)], up = unit(cross(a.n, t)), at = (s, u, k) => add(add(add(a.p, t, s * w), up, u), a.n, k), ring = (k) => [at(-1, -h, k), at(1, -h, k), at(1, h, k), at(-1, h, k)]; return [ring(-0.004), ring(0.0045), point(4, at(0, 0, 0.0045))]; };
const laces = (name, on, R, ys, colour, w) => ys.map((y, i) => ({ id: name + "-lace" + i, for: on, sides: true, size: [16, 8], soft: 0, rows: shoe(bar(R, y, w(y))), bones: bonesFoot, paint: () => colour, deep: 0.2 }));
const boots = [
  { id: "boots-upper", for: "feet:boots", sides: true, size: [110, 80], soft: 0.25, rows: shoe(BOOT), bones: bonesFoot, paint: ({ p }) => sky(LEATHER, p[1], 0, 0.18), with: ["boots-*"] },
  { id: "boots-sole", for: "feet:boots", sides: true, size: [110, 24], soft: 0.1, rows: shoe(under(0.028, 0.005)), bones: bonesFoot, paint: () => RUBBER, deep: 0.3 },
  { id: "boots-sock", for: "feet:boots", sides: true, size: [60, 12], soft: 0.3, rows: shoe([shaft(0.18, 0.043, 0.046, 0.052), shaft(0.21, 0.047, 0.05, 0.058), shaft(0.213, 0.036, 0.038, 0.046)]), bones: bonesFoot, paint: () => SOCK, deep: 0.4 },
  ...laces("boots", "feet:boots", BOOT, [0.092, 0.12, 0.152], LACE, () => 0.02),
];
const berets = [
  { id: "berets-upper", for: "feet:berets", sides: true, size: [110, 100], soft: 0.22, rows: shoe(ARMY), bones: bonesFoot, paint: ({ p }) => sky(BLACK, p[1], 0, 0.27), with: ["berets-*"] },
  { id: "berets-sole", for: "feet:berets", sides: true, size: [110, 24], soft: 0.1, rows: shoe(under(0.033, 0.004)), bones: bonesFoot, paint: () => over(RUBBER, [0, 0, 0], 0.25), deep: 0.3 },
  ...laces("berets", "feet:berets", ARMY, [0.09, 0.118, 0.148, 0.18, 0.212, 0.244], CORD, () => 0.017),
];

export const PIECES = [...jacket, ...flight, ...jeans, ...pads, ...boots, ...berets];
// What a tailor needs, for whoever else is dressed here: plain.js.
export { ARMY, BACK, CORNER, FORK, FRONT, HIGH, KNEE, KNEEROW, LOOSE, LOW, MID, PADS, SEAT, SIDE, SLEEVE, TALL, TOP, TUCKED, add, arm, bar, blend, bonesCoat, box, buckle, cuff, follows, girdle, into, lady, last, led, leg, legs, mouth, onto, shaft, shoe, short, sky, sole, strap, strip, turned, under };
