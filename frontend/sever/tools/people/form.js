// The bare body of the man, and with o.lady (0 to 1) of the woman: every piece of cloth is a function of it. Metres, he looks to +z, his
// feet at y = 0, the arms hang down. Arms, legs, hands and feet: the side with x > 0.
//   u goes around: 0.5 in front (+z), 0.75 on the side of +x, 0 and 1 meet at the back. v goes UP: 0 below, 1 above (arm: 0 at the
//   wrist, 1 inside of the shoulder; leg: 0 at the ankle, 1 inside of the hip; foot and shoe: 0 at the toes, 1 at the ankle).
//   Like that u, v and the outside belong together as in skin() of forms.js. Keep it so in your own pieces.
// torsoAt(u, v, puff, o): puff is how far the cloth lies away from the skin, along its normal.
// torsoV(y), armV(y), legV(y): which v lies at a height. bonesTorso(p), bonesArm(p) ...: the weights for whatever is worn there.
import { clamp, mix, smooth } from "../tracer.js";

const { PI, abs, cos, exp, hypot, max, min, sin } = Math;
export const TAU = PI * 2;
export const JOINTS = { hips: [0, 0.92, 0], torso: [0, 0.92, 0], head: [0, 1.52, 0.015], up: [0.212, 1.355, 0], low: [0.212, 1.085, 0], hand: [0.212, 0.815, 0.01], hold: [0.212, 0.785, 0.04], thigh: [0.095, 0.89, 0], shin: [0.095, 0.46, 0] };

// A smooth line through rows [where, a, b, c ...] that never swings beyond them, kept as a table. Gives an array, always the same one.
const FINE = 2048;
export function rows(list, list2 = null) {
  const lo = list[0][0], hi = list.at(-1)[0], k = list[0].length - 1, A = fill(list, lo, hi, k), B = list2 && fill(list2, lo, hi, k), out = new Float64Array(k);
  return (x, lady = 0) => {
    const t = clamp((x - lo) / (hi - lo)) * FINE, i = min(FINE - 1, t | 0), f = t - i;
    for (let c = 0, a = i * k; c < k; c++, a++) { out[c] = A[a] + (A[a + k] - A[a]) * f; if (B && lady) out[c] += (B[a] + (B[a + k] - B[a]) * f - out[c]) * lady; }
    return out;
  };
}
function fill(list, lo, hi, k) {
  const n = list.length, T = new Float64Array((FINE + 1) * k), x = list.map((r) => r[0]);
  for (let c = 0; c < k; c++) {
    const y = list.map((r) => r[c + 1]), d = y.slice(1).map((v, i) => (v - y[i]) / (x[i + 1] - x[i])), s = [d[0]];
    for (let i = 1; i < n - 1; i++) { const a = x[i] - x[i - 1], b = x[i + 1] - x[i], p = 2 * b + a, q = b + 2 * a; s[i] = d[i - 1] * d[i] <= 0 ? 0 : (p + q) / (p / d[i - 1] + q / d[i]); }
    s[n - 1] = d[n - 2];
    for (let j = 0, i = 0; j <= FINE; j++) {
      const X = mix(lo, hi, j / FINE);
      while (i < n - 2 && X > x[i + 1]) i++;
      const h = x[i + 1] - x[i], t = clamp((X - x[i]) / h), a = t * t, b = a * t;
      T[j * k + c] = y[i] * (2 * b - 3 * a + 1) + s[i] * h * (b - 2 * a + t) + y[i + 1] * (3 * a - 2 * b) + s[i + 1] * h * (b - a);
    }
  }
  return T;
}
// A round hill or hollow: 1 in its middle.
export const hill = (x, y, sx, sy = sx) => exp(-(x * x) / (sx * sx) - (y * y) / (sy * sy));
// The normal of any surface, outwards. Steps are large enough to pass over the last digits.
const N = [0, 0, 1];
export function normalOf(at, u, v, o, d = 0.004) {
  const a = at(u - d, v, o), b = at(u + d, v, o), v0 = max(0, v - d), v1 = min(1, v + d), c = at(u, v0, o), e = at(u, v1, o), ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], wx = e[0] - c[0], wy = e[1] - c[1], wz = e[2] - c[2];
  const x = uy * wz - uz * wy, y = uz * wx - ux * wz, z = ux * wy - uy * wx, l = hypot(x, y, z) || 1;
  N[0] = x / l; N[1] = y / l; N[2] = z / l;
  return N;
}
// A surface, moved outwards. puff may also be a function (u, v, o) of the place.
export function lift(at, u, v, puff, o) {
  const p = at(u, v, o), h = typeof puff === "function" ? puff(u, v, o) : puff;
  if (!h) return p;
  const n = normalOf(at, u, v, o);
  return [p[0] + n[0] * h, p[1] + n[1] * h, p[2] + n[2] * h];
}

// ---------- the trunk, from between the legs up to the chin ----------
//                 y     wide   front  back   how square
const TRUNK = rows([
  [0.8, 0.15, 0.094, 0.104, 2.3], [0.86, 0.168, 0.107, 0.122, 2.35], [0.92, 0.172, 0.112, 0.127, 2.35], [0.98, 0.164, 0.109, 0.113, 2.35], [1.04, 0.15, 0.105, 0.102, 2.3], [1.08, 0.146, 0.104, 0.101, 2.3],
  [1.14, 0.151, 0.109, 0.106, 2.3], [1.2, 0.162, 0.118, 0.115, 2.35], [1.28, 0.177, 0.126, 0.124, 2.4], [1.34, 0.186, 0.122, 0.126, 2.4], [1.37, 0.196, 0.111, 0.122, 2.3], [1.392, 0.197, 0.101, 0.115, 2.2], [1.412, 0.186, 0.092, 0.109, 2.1],
  [1.432, 0.165, 0.084, 0.102, 2], [1.453, 0.138, 0.076, 0.093, 2], [1.478, 0.102, 0.067, 0.082, 2], [1.503, 0.074, 0.061, 0.069, 2], [1.53, 0.062, 0.06, 0.059, 2], [1.58, 0.058, 0.062, 0.05, 2],
], [
  [0.8, 0.155, 0.09, 0.106, 2.2], [0.86, 0.174, 0.104, 0.126, 2.2], [0.92, 0.176, 0.107, 0.13, 2.2], [0.98, 0.163, 0.102, 0.113, 2.2], [1.04, 0.138, 0.094, 0.096, 2.15], [1.08, 0.127, 0.09, 0.09, 2.15],
  [1.14, 0.129, 0.092, 0.092, 2.15], [1.2, 0.138, 0.098, 0.1, 2.2], [1.28, 0.153, 0.104, 0.11, 2.3], [1.34, 0.165, 0.102, 0.112, 2.3], [1.37, 0.174, 0.094, 0.109, 2.2], [1.392, 0.175, 0.086, 0.103, 2.1], [1.412, 0.165, 0.079, 0.096, 2],
  [1.432, 0.143, 0.072, 0.089, 2], [1.453, 0.113, 0.065, 0.079, 2], [1.478, 0.079, 0.056, 0.067, 2], [1.503, 0.06, 0.05, 0.056, 2], [1.53, 0.051, 0.05, 0.05, 2], [1.58, 0.049, 0.053, 0.043, 2],
]);
export const TORSO = [0.8, 1.58], torsoV = (y) => (y - TORSO[0]) / (TORSO[1] - TORSO[0]);
// How far the middle of the neck stands in front: it leans, the chest does not.
const nape = (y) => 0.012 * smooth(1.46, 1.57, y) - 0.006 * hill(y - 1.42, 0, 0.09);
export function trunk(u, v, o) {
  const y = mix(TORSO[0], TORSO[1], v), L = o?.lady || 0, [w, front, back, k] = TRUNK(y, L), t = (u - 0.5) * TAU, s = sin(t), c = cos(t), q = (abs(s) ** k + abs(c) ** k) ** (-1 / k), f = smooth(-0.35, 0.55, c), b = 1 - f;
  // The front and the back half are of a different depth and still one round line.
  const d = mix(back, front, smooth(-1, 1, c)), x = w * s * q, X = abs(x);
  // o.cloth: what lies over it goes straight across the hollows of the body.
  const G = o?.cloth ? 0.12 : 1;
  let h = 0;
  if (f > 0) h += f * ((1 - L) * (0.013 * hill(X - 0.078, y - 1.3, 0.062, 0.05) - 0.005 * G * hill(x, y - 1.3, 0.016, 0.07) + 0.004 * hill(X - 0.045, y - 1.12, 0.03, 0.09) - 0.004 * G * hill(x, y - 1.1, 0.012, 0.11)) + L * (0.05 * hill(X - 0.072, y - 1.268, 0.056, 0.05) + 0.018 * hill(X - 0.07, y - 1.33, 0.05, 0.05)) + 0.004 * hill(y - 1.437 - X * 0.08, X - 0.09, 0.012, 0.06) - 0.006 * hill(x, y - 1.445, 0.016, 0.016));
  if (b > 0) h += b * (0.009 * hill(X - 0.085, y - 1.315, 0.05, 0.055) - 0.01 * G * hill(x, y - 1.2, 0.02, 0.2) + (0.02 + 0.006 * L) * hill(X - 0.078, y - 0.895, 0.06, 0.055) - 0.012 * G * hill(x, y - 0.89, 0.018, 0.05));
  // The two strong cords of the neck run down to the collar bones.
  h += (0.005 - 0.002 * L) * hill(X - mix(0.018, 0.05, smooth(1.45, 1.57, y)), y - 1.51, 0.012, 0.05) * f;
  return [x * (1 + h / hypot(w, d)), y, d * c * q + nape(y) + h * c];
}
export const torsoAt = (u, v, puff = 0, o) => lift(trunk, u, v, puff, o);

// ---------- the seat of trousers: like the trunk above, closed between the legs. v 0: below, 1: at the waist ----------
export const SEAT = [0.79, 1.04], seatV = (y) => (y - SEAT[0]) / (SEAT[1] - SEAT[0]);
export function seat(u, v, o) {
  const y = mix(SEAT[0], SEAT[1], v), p = trunk(u, torsoV(max(0.862, y)), o), k = clamp((0.872 - y) / (0.872 - SEAT[0]));
  // In front it slips softly below the thighs, behind it keeps its round.
  if (p[2] > 0) p[2] *= 1 - 0.15 * smooth(0.955, 0.865, y) * smooth(0, 0.05, p[2]);
  p[0] *= 1 - 0.05 * smooth(0.95, 0.865, y);
  if (k <= 0) return p;
  // Below the hips it runs together like a bowl, a little longer from front to back than across.
  const r = Math.sqrt(max(0, 1 - k * k));
  return [p[0] * mix(r, r * r, 0.5), y, p[2] * r - 0.006 * k];
}
export const seatAt = (u, v, puff = 0, o) => lift(seat, u, v, puff, o);

// ---------- the arm: straight up from the wrist, over the shoulder in a bow and on into the trunk ----------
const BOW = 0.054, TURN = 1.308, ARC = (BOW * PI) / 2;
//             along  outer  inner  front  back
const LIMB = rows([
  [0.85, 0.026, 0.024, 0.031, 0.029], [0.9, 0.031, 0.028, 0.034, 0.032], [0.95, 0.039, 0.034, 0.04, 0.037], [1, 0.045, 0.038, 0.045, 0.041], [1.045, 0.046, 0.04, 0.045, 0.042], [1.085, 0.042, 0.041, 0.042, 0.044],
  [1.13, 0.043, 0.043, 0.047, 0.047], [1.2, 0.049, 0.047, 0.054, 0.053], [1.26, 0.053, 0.049, 0.056, 0.055], [1.31, 0.057, 0.05, 0.058, 0.058], [1.35, 0.055, 0.05, 0.06, 0.06], [1.37, 0.0515, 0.05, 0.059, 0.06], [TURN + ARC, 0.047, 0.049, 0.056, 0.058], [1.45, 0.028, 0.045, 0.047, 0.05],
], [
  [0.85, 0.022, 0.021, 0.026, 0.025], [0.9, 0.025, 0.024, 0.028, 0.027], [0.95, 0.031, 0.029, 0.033, 0.031], [1, 0.036, 0.032, 0.037, 0.034], [1.045, 0.037, 0.034, 0.037, 0.035], [1.085, 0.035, 0.034, 0.035, 0.036],
  [1.13, 0.036, 0.036, 0.039, 0.039], [1.2, 0.04, 0.039, 0.044, 0.044], [1.26, 0.043, 0.041, 0.047, 0.047], [1.31, 0.047, 0.043, 0.05, 0.05], [1.35, 0.046, 0.043, 0.052, 0.052], [1.37, 0.043, 0.043, 0.051, 0.051], [TURN + ARC, 0.039, 0.042, 0.048, 0.049], [1.45, 0.022, 0.039, 0.04, 0.042],
]);
// Heights below TURN are real ones, above it counts the way along the bow.
export const ARM = [0.85, 1.45], armV = (y) => (y - ARM[0]) / (ARM[1] - ARM[0]);
export function limb(u, v, o) {
  const h = mix(ARM[0], ARM[1], v), L = o?.lady || 0, [out, inn, front, back] = LIMB(h, L), t = (u - 0.5) * TAU, s = sin(t), c = cos(t), X = 0.212 - 0.016 * L, a = clamp((h - TURN) / ARC) * (PI / 2), on = max(0, h - TURN - ARC);
  const px = h < TURN ? X : X - BOW + BOW * cos(a) - on, py = h < TURN ? h : TURN + BOW * sin(a), r = mix(inn, out, smooth(-1, 1, s)), z = mix(back, front, smooth(-1, 1, c));
  let k = 0;
  // In front the biceps, behind it the long one, outside the muscle over the shoulder and that of the forearm; the bone of the elbow.
  k += (1 - L * 0.7) * (0.006 * hill(h - 1.2, t - 0.1, 0.045, 0.75) + 0.005 * hill(h - 1.235, abs(t) - PI + 0.2, 0.06, 0.6) + 0.005 * hill(h - 1.325, t - 1.5, 0.05, 0.9) + 0.004 * hill(h - 1.02, t - 0.95, 0.045, 0.6)) + 0.005 * hill(h - 1.08, abs(t) - PI, 0.02, 0.42);
  const ro = (r + k) * s;
  return [px + ro * cos(a), py + ro * sin(a), (z + k) * c + 0.01 * clamp((1.085 - h) / 0.27)];
}
export const armAt = (u, v, puff = 0, o) => lift(limb, u, v, puff, o);

// ---------- the leg, from the ankle up into the hip ----------
//             y     outer  inner  front  back   middle: z, x
const SHANK = rows([
  [0.05, 0.034, 0.034, 0.041, 0.043, -0.02, 0.093], [0.11, 0.035, 0.034, 0.04, 0.042, -0.019, 0.093], [0.17, 0.042, 0.04, 0.045, 0.05, -0.017, 0.093], [0.24, 0.053, 0.05, 0.05, 0.064, -0.013, 0.093], [0.3, 0.058, 0.055, 0.052, 0.071, -0.01, 0.093], [0.36, 0.057, 0.055, 0.053, 0.067, -0.007, 0.0935],
  [0.42, 0.054, 0.053, 0.055, 0.057, -0.002, 0.094], [0.46, 0.056, 0.055, 0.059, 0.053, 0.002, 0.0945], [0.5, 0.058, 0.057, 0.06, 0.056, 0.003, 0.095], [0.56, 0.065, 0.062, 0.067, 0.064, 0.003, 0.0955], [0.66, 0.076, 0.071, 0.079, 0.074, 0.003, 0.096], [0.76, 0.085, 0.08, 0.088, 0.084, 0.001, 0.097], [0.86, 0.09, 0.086, 0.092, 0.092, -0.002, 0.098], [0.92, 0.088, 0.083, 0.089, 0.094, -0.003, 0.096], [0.98, 0.075, 0.072, 0.078, 0.082, -0.002, 0.092],
], [
  [0.05, 0.03, 0.03, 0.037, 0.039, -0.02, 0.09], [0.11, 0.031, 0.03, 0.036, 0.038, -0.019, 0.09], [0.17, 0.037, 0.035, 0.04, 0.045, -0.017, 0.09], [0.24, 0.046, 0.044, 0.045, 0.057, -0.013, 0.09], [0.3, 0.051, 0.049, 0.047, 0.063, -0.01, 0.09], [0.36, 0.051, 0.049, 0.048, 0.06, -0.007, 0.0905],
  [0.42, 0.049, 0.048, 0.049, 0.052, -0.002, 0.091], [0.46, 0.05, 0.05, 0.053, 0.048, 0.002, 0.092], [0.5, 0.053, 0.052, 0.055, 0.052, 0.003, 0.093], [0.56, 0.061, 0.059, 0.062, 0.06, 0.003, 0.094], [0.66, 0.074, 0.07, 0.074, 0.072, 0.003, 0.096], [0.76, 0.085, 0.08, 0.084, 0.084, 0.001, 0.098], [0.86, 0.092, 0.087, 0.089, 0.095, -0.002, 0.1], [0.92, 0.09, 0.084, 0.086, 0.098, -0.003, 0.098], [0.98, 0.076, 0.072, 0.075, 0.085, -0.002, 0.094],
]);
export const LEG = [0.05, 0.98], legV = (y) => (y - LEG[0]) / (LEG[1] - LEG[0]);
export function shank(u, v, o) {
  const y = mix(LEG[0], LEG[1], v), L = o?.lady || 0, [out, inn, front, back, cz, cx] = SHANK(y, L), t = (u - 0.5) * TAU, s = sin(t), c = cos(t), r = mix(inn, out, smooth(-1, 1, s)), z = mix(back, front, smooth(-1, 1, c)), M = 1 - 0.6 * L;
  // The knee cap and what holds it, the edge of the shin, the two halves of the calf, the drop of muscle above the knee.
  let k = 0.008 * hill(y - 0.468, t, 0.026, 0.5) + 0.004 * hill(y - 0.415, t, 0.016, 0.4) - 0.004 * hill(y - 0.445, abs(t) - 0.62, 0.02, 0.2) - 0.005 * hill(y - 0.46, abs(t) - PI, 0.03, 0.5);
  k += M * (0.003 * hill(y - 0.28, t + 0.1, 0.1, 0.22) + 0.006 * hill(y - 0.318, abs(t) - 2.5, 0.05, 0.4) - 0.003 * hill(y - 0.3, abs(t) - PI, 0.06, 0.2) + 0.007 * hill(y - 0.525, t + 0.75, 0.03, 0.42) + 0.004 * hill(y - 0.54, t - 0.7, 0.045, 0.45) + 0.004 * hill(y - 0.7, t - 0.1, 0.12, 0.5));
  return [cx + (r + k) * s, y, cz + (z + k) * c];
}
export const legAt = (u, v, puff = 0, o) => lift(shank, u, v, puff, o);

// ---------- feet, shoes, the hand: rings between two lines in the plane of z and y ----------
// Rows [v, z and y of the upper or front line, z and y of the lower or back line, half as wide, x of the middle, how square].
export function loft(list, list2) {
  const R = rows(list, list2);
  return (u, v, o) => { const [az, ay, bz, by, w, x, k] = R(v, o?.lady || 0), t = (u - 0.5) * TAU, s = sin(t), c = cos(t), q = (abs(s) ** k + abs(c) ** k) ** (-1 / k); return [x + w * s * q, (ay + by) / 2 + ((ay - by) / 2) * c * q, (az + bz) / 2 + ((az - bz) / 2) * c * q]; };
}
const SOLE = loft([
  [0, 0.184, 0.014, 0.184, 0.01, 0.001, 0.09, 2], [0.03, 0.183, 0.024, 0.181, 0.003, 0.026, 0.09, 2.6], [0.09, 0.168, 0.03, 0.165, 0.001, 0.044, 0.092, 2.7], [0.2, 0.135, 0.041, 0.128, 0.001, 0.049, 0.096, 2.6], [0.34, 0.098, 0.057, 0.082, 0.005, 0.044, 0.096, 2.4], [0.48, 0.064, 0.077, 0.034, 0.007, 0.037, 0.094, 2.3],
  [0.6, 0.041, 0.096, -0.012, 0.003, 0.033, 0.093, 2.3], [0.7, 0.03, 0.11, -0.052, 0.001, 0.033, 0.093, 2.5], [0.79, 0.024, 0.122, -0.078, 0.013, 0.034, 0.093, 2.5], [0.88, 0.022, 0.136, -0.081, 0.046, 0.034, 0.093, 2.3], [0.95, 0.021, 0.15, -0.07, 0.085, 0.034, 0.093, 2.1], [1, 0.022, 0.165, -0.063, 0.12, 0.035, 0.093, 2],
]);
// The big toe is on the side of the other foot. Between the toes run short grooves.
export function foot(u, v, o) {
  const p = SOLE(u, v, o), L = o?.lady || 0, x = p[0] - 0.092, t = (u - 0.5) * TAU, up = smooth(-0.2, 0.5, cos(t)), far = smooth(0.13, 0.17, p[2]);
  // Outwards the row of the toes runs back.
  p[2] -= smooth(0.08, 0.18, p[2]) * smooth(-0.012, 0.05, x) * 0.034;
  if (far * up > 0) { const g = [-0.017, 0.001, 0.0165, 0.031]; for (const q of g) p[1] -= 0.009 * far * up * hill(x - q, 0, 0.0032); p[1] += 0.003 * far * up; }
  p[0] += 0.007 * hill(p[1] - 0.088, p[2] + 0.02, 0.014, 0.016) * Math.sign(x);
  if (L) { p[0] = 0.09 + x * (1 - 0.1 * L); p[2] = -0.02 + (p[2] + 0.02) * (1 - 0.07 * L); }
  return p;
}
export const footAt = (u, v, puff = 0, o) => lift(foot, u, v, puff, o);

// The hand is half closed around what stands in it: a stick along z through [0.212, 0.785]. Its wrist is at y 0.865.
const PALM = loft([
  [0, 0.03, 0.766, 0.018, 0.767, 0.002, 0.24, 2], [0.05, 0.056, 0.769, -0.01, 0.773, 0.0115, 0.24, 2.4], [0.18, 0.064, 0.782, -0.02, 0.787, 0.0155, 0.2385, 2.6], [0.45, 0.059, 0.812, -0.0225, 0.817, 0.017, 0.2325, 2.6], [0.7, 0.048, 0.838, -0.0205, 0.841, 0.0185, 0.2255, 2.4], [0.87, 0.0395, 0.858, -0.0195, 0.859, 0.0215, 0.219, 2.2], [1, 0.036, 0.885, -0.018, 0.885, 0.0225, 0.2145, 2.1],
]);
export function palm(u, v, o) {
  const p = PALM(u, v, o), t = (u - 0.5) * TAU, inner = smooth(0.1, -0.6, sin(t)), outer = smooth(0.1, 0.7, sin(t));
  // The ball of the thumb and the heel of the hand; outside the cords that run to the knuckles.
  p[0] -= inner * (0.012 * hill(p[1] - 0.825, p[2] - 0.036, 0.024, 0.02) + 0.006 * hill(p[1] - 0.825, p[2] + 0.008, 0.026, 0.014) - 0.004 * hill(p[1] - 0.806, p[2] - 0.016, 0.018, 0.018));
  for (let i = 0; i < 4; i++) p[0] += outer * (0.0045 * hill(p[1] - 0.782, p[2] - KNUCKLE[i], 0.009, 0.0075) + 0.0014 * hill(p[1] - 0.81, p[2] - mix(KNUCKLE[i], 0.012, 0.25), 0.02, 0.0035));
  if (o?.lady) { p[0] = 0.226 + (p[0] - 0.226) * (1 - 0.14 * o.lady); p[2] = 0.018 + (p[2] - 0.018) * (1 - 0.12 * o.lady); }
  return p;
}
const KNUCKLE = [-0.0115, 0.0085, 0.0295, 0.0505];
export const palmAt = (u, v, puff = 0, o) => lift(palm, u, v, puff, o);
// i: 0 the little finger to 3 the forefinger, 4 the thumb. v 0: the tip, 1: in the palm.
const LONG = [[2.95, 0.0077, 0.0262], [3.4, 0.0088, 0.0282], [3.5, 0.0092, 0.0288], [3.2, 0.0092, 0.028]], THUMB = rows([[0, 0.1815, 0.788, 0.05], [0.3, 0.1895, 0.803, 0.062], [0.55, 0.203, 0.8145, 0.0655], [0.8, 0.2165, 0.828, 0.0585], [1, 0.233, 0.848, 0.03]]);
export function finger(i, u, v, o) {
  const t = (u - 0.5) * TAU, tip = Math.sqrt(1 - max(0, 1 - v / 0.13) ** 2), slim = 1 - 0.14 * (o?.lady || 0);
  if (i === 4) {
    const q = 0.004, a = THUMB(max(0, v - q)).slice(), b = THUMB(min(1, v + q)).slice(), D = unit(b[0] - a[0], b[1] - a[1], b[2] - a[2]), F = unit(...cross(D, [0.55, -0.6, -0.4])), S = cross(D, F), r = (0.0098 + 0.0016 * hill(v - 0.5, 0, 0.12) + 0.0016 * smooth(0.6, 1, v) + 0.0008 * hill(v - 0.17, 0, 0.1)) * tip * slim, c = cos(t) * r, s = sin(t) * r, m = v < 0.03 ? a : THUMB(v);
    return [m[0] + F[0] * c + S[0] * s, m[1] + F[1] * c + S[1] * s, m[2] + F[2] * c + S[2] * s];
  }
  // A bow around the stick with three corners, where the joints are.
  const [far, r0, R0] = LONG[i], a = 0.3 - (1 - v) * far, ca = cos(a), sa = sin(a), q = (abs(ca) ** 3 + abs(sa) ** 3) ** (-1 / 3), R = R0 * mix(1, q, 0.75), r = r0 * (1 + 0.1 * hill(v - 0.33, 0, 0.05) + 0.12 * hill(v - 0.67, 0, 0.06) - 0.1 * smooth(0.3, 0, v)) * tip * slim, k = R + r * cos(t) * (cos(t) < 0 ? 0.86 : 1);
  return [0.212 + k * ca, 0.785 + k * sa, KNUCKLE[i] + 0.002 * (i - 1.5) * v - sin(t) * r * 1.04];
}
const unit = (x, y, z) => { const l = hypot(x, y, z) || 1; return [x / l, y / l, z / l]; }, cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const fingerAt = (i, u, v, puff = 0, o) => lift((a, b, q) => finger(i, a, b, q), u, v, puff, o);

// ---------- the weights ----------
const pair = (a, b, t) => (t <= 0 ? [[a, 1]] : t >= 1 ? [[b, 1]] : [[a, 1 - t], [b, t]]);
// The trunk bends in the waist. What hangs lower than the hips is moved by the thighs below it, so that no knee comes through.
export const bonesTorso = ([x, y]) => { if (y < 0.9) { const t = smooth(0.9, 0.78, y) * 0.55 * smooth(0.015, 0.07, abs(x)); return t > 0 ? [["hips", 1 - t], ["thigh", t]] : [["hips", 1]]; } return y > 1.47 ? pair("torso", "head", smooth(1.475, 1.565, y)) : pair("hips", "torso", smooth(0.9, 1.07, y)); };
// The sleeve: whatever reaches into the trunk stays with it.
export const bonesArm = ([x, y]) => (y > 1.25 ? pair("torso", "up", smooth(0.128, 0.176, x)) : y > 0.95 ? pair("low", "up", smooth(1.03, 1.14, y)) : pair("hand", "low", smooth(0.8, 0.86, y)));
export const bonesLeg = ([, y]) => (y > 0.7 ? pair("thigh", "hips", smooth(0.82, 0.975, y)) : pair("shin", "thigh", smooth(0.385, 0.535, y)));
export const bonesHand = ([, y]) => pair("hand", "low", smooth(0.8, 0.87, y));
export const bonesFoot = () => [["shin", 1]];
export const bonesHead = () => [["head", 1]];

// ---------- whatever is sewn on. parent: a surface at(u, v, o), the shirt itself and not the skin ----------
// From the outside to the middle of something flat with a round edge: 0 to 1. edge: how wide the rounding is, both in the same unit.
export const rim = (d, edge) => { const t = clamp(d / edge); return Math.sqrt(1 - (1 - t) * (1 - t)); };
// A pocket, a flap, a knee pad: lies on the surface between [u0, u1] and [v0, v1], its edges dive into it. round: how much its corners are
// rounded (0 to 1), belly: how much more it stands out in the middle, form(a, b): something more to add. a, b: 0 to 1 on the patch itself.
export function patch(parent, [u0, u1], [v0, v1], thick, { round = 0.12, edge = 0.09, belly = 0, sink = 0.004, form = null } = {}) {
  return (a, b, o) => {
    // How large it is in metres decides how its corners are.
    const x = abs(a - 0.5) * 2, y = abs(b - 0.5) * 2, k = round * 0.5 + 0.0001, qx = max(0, x - 1 + k) / k, qy = max(0, y - 1 + k) / k, d = min(1 - max(x, y), k * (1 - hypot(qx, qy)) + (qx && qy ? 0 : 1));
    const h = (thick + sink) * rim(max(0, d), edge) - sink + belly * (1 - x * x) * (1 - y * y) + (form ? form(a, b, o) : 0);
    return lift(parent, mix(u0, u1, a), mix(v0, v1, b), h, o);
  };
}
// A belt, a hem, a cuff: all the way around between v0 and v1. ring: true. form(u, b): something more to add.
export const band = (parent, [v0, v1], thick, { edge = 0.3, sink = 0.004, form = null } = {}) => (u, b, o) => lift(parent, u, mix(v0, v1, b), (thick + sink) * rim(min(b, 1 - b), edge) - sink + (form ? form(u, b, o) : 0), o);
// A strap along a line of points [u, v] on the surface. Here v runs along the line and u across it (0 to 1), wide in metres. high: how far
// it stands off, may be a function of v. bend: the round of what is below it.
export function strap(parent, pts, wide, thick, { edge = 0.2, sink = 0.004, high = 0, bend = 0.16 } = {}) {
  const line = rows(pts.map(([a, b], i) => [i / (pts.length - 1), a, b]));
  return (u, v, o) => {
    const d = 0.01, a = line(max(0, v - d)).slice(), b = line(min(1, v + d)).slice(), [cu, cv] = line(v), p = parent(cu, cv, o), n = normalOf(parent, cu, cv, o).slice(), A = parent(a[0], a[1], o), B = parent(b[0], b[1], o), D = unit(B[0] - A[0], B[1] - A[1], B[2] - A[2]), S = unit(...cross(D, n)), s = (u - 0.5) * wide, h = (typeof high === "function" ? high(v) : high) + (thick + sink) * rim(min(u, 1 - u), edge) - sink - (s * s) / (2 * bend);
    return [p[0] + S[0] * s + n[0] * h, p[1] + S[1] * s + n[1] * h, p[2] + S[2] * s + n[2] * h];
  };
}
// Something small and hard (a button, a buckle, a rivet) that sits at (u, v) of the surface: gives the frame [place, right, up, out].
export function seatOf(parent, u, v, o) { const p = parent(u, v, o), n = normalOf(parent, u, v, o).slice(), S = unit(...cross([0, 1, 0], n)), U = cross(n, S); return [p, S, U, n]; }
// Rows of a light mesh that are close at both ends, for patches: edges(6) gives 0, 0.05, 0.12, 0.5, 0.88, 0.95, 1.
export const edges = (n = 6, a = 0.05, b = 0.12) => { const m = max(1, n - 4), out = [0, a, b]; for (let i = 1; i < m; i++) out.push(mix(b, 1 - b, i / m)); out.push(1 - b, 1 - a, 1); return out; };
