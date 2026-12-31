// What he is made of below the head and what he wears every day, as pieces for people.js: skin and hands, the shirt and the shorts he
// wakes up in, the field jacket, the jeans and the boots. The bare form of the body is in form.js.
import { clamp, fbm, hash3, lin, mix, noise, smooth } from "../tracer.js";
import { blend, set } from "../surfaces.js";
import { TAU, armAt, armV, band, bonesArm, bonesFoot, bonesHand, bonesLeg, bonesTorso, edges, finger, foot, footAt, hill, legAt, legV, lift, limb, loft, normalOf, palm, patch, seatAt, seatV, shank, torsoAt, torsoV, trunk } from "./form.js";

const { PI, abs, atan2, cos, exp, floor, hypot, max, min, sin, sqrt } = Math;
// The angle around a body: 0 in front, a quarter of the way to +x.
const ang = (u) => (u - 0.5) * TAU, wrap = (t) => t - TAU * Math.round(t / TAU), span = (a, b, n) => Array.from({ length: n + 1 }, (_, i) => a + ((b - a) * i) / n);
const tone = (S, c, t) => { t = clamp(t); S.r *= 1 + (c[0] - 1) * t; S.g *= 1 + (c[1] - 1) * t; S.b *= 1 + (c[2] - 1) * t; }, dim = (S, k) => { S.r *= k; S.g *= k; S.b *= k; };

// ---------------------------------------------------------------- cloth
// Folds: strokes of cloth that rise softly on one side and fall into a crease on the other, each begins and ends by itself. a: along them,
// b: across, in metres; wide: from one to the next, long: how many times longer than that. Between -0.4 and about 1.2.
const folds = (a, b, wide, seed, long = 3.2) => {
  const A = a / (wide * long), B = b / wide, I = floor(A), J = floor(B);
  let h = 0;
  for (let i = I - 1; i <= I + 1; i++) for (let j = J - 1; j <= J + 1; j++) {
    const r = hash3(i, j, seed), q = hash3(i + 57, j, seed), w = hash3(i, j + 91, seed), e = (A - i - 0.5 - (r - 0.5) * 0.8) / (0.62 + 0.5 * q);
    if (e < -1 || e > 1) continue;
    const d = B - j - 0.5 - (q - 0.5) * 0.7 - (w - 0.5) * 0.9 * e - (r - 0.5) * 1.1 * e * e, k = 1 - e * e;
    h += k * k * (0.45 + 0.55 * w) * (d > 0 ? exp(-d * d * 4.2) : exp(-d * d * 15) - 0.42 * exp(-((d + 0.46) ** 2) * 22));
  }
  return h;
};
// Cloth goes straight over the hollows of the body, see form.js.
const OVER = [{ lady: 0, cloth: 1 }, { lady: 1, cloth: 1 }], over = (o) => OVER[o?.lady ? 1 : 0];
// Large and slow: how cloth hangs. around: the same on a sleeve or a leg, by its angle.
const hang = (x, y, z, seed = 0) => fbm(x * 9 + seed, y * 6, z * 9, 2), around = (t, y, seed) => fbm(sin(t) * 1.1 + seed, y * 9, cos(t) * 1.1, 2);
const DUST = lin(0x8d8066), SOOT = lin(0x14100c), MUD = lin(0x5a4630);
// The look of woven stuff: faded in some places, rubbed pale where it stands out, dirt in the folds and lower down. pale: its colour where
// it is worn; grain: how much the threads can be told apart; dusty: how much of the ground is on it; twill: slanted lines.
function cloth(S, p, u, { hex, pale, deep = null, fade = 0.2, worn = 0.7, grain = 0.12, dusty = 0.25, twill = 0, thick = 0.0005, seed = 0 }) {
  const [x, y, z] = p, slow = fbm(x * 6 + seed, y * 6, z * 6, 4), mid = fbm(x * 26, y * 26 + seed, z * 26, 3), g = 0.42 / S.pt, fine = noise(x * g, y * g, z * g) + 0.6 * noise(x * g * 0.47 + 9, y * g * 0.47, z * g * 0.47);
  set(S, lin(hex));
  dim(S, 1 + slow * fade * 1.3 + mid * fade * 0.7 + fine * grain);
  if (deep) blend(S, lin(deep), clamp(-slow * 0.8 + 0.1 - mid * 0.4));
  // The threads on top of every ridge have lost their colour.
  blend(S, lin(pale), clamp(S.worn * worn * (0.4 + mid * 0.9) + smooth(0.2, 0.75, slow + mid * 0.5) * 0.3 * worn));
  blend(S, DUST, dusty * smooth(0.05, 0.6, slow * 0.6 - mid * 0.5 + 0.1) * 0.8);
  tone(S, [0.42, 0.36, 0.3], S.deep * 0.75);
  S.rough = 0.93; S.coat = 0;
  const way = twill ? (atan2(x, z) * 0.1 * twill + y) * 900 : 0;
  S.bump = twill ? (a, b, c) => sin((atan2(a, c) * 0.1 * twill + b) * 900) * 0.5 + noise(a * g * 0.8, b * g * 0.8, c * g * 0.8) * 0.7 : (a, b, c) => noise(a * g * 0.8, b * g * 0.8, c * g * 0.8) + 0.5 * noise(a * g * 0.4, b * g * 0.4, c * g * 0.4);
  S.amp = thick;
  if (twill) dim(S, 1 + sin(way) * 0.05);
  return slow;
}
// A seam: d metres away from its line, s metres along it. Two rows of stitches (or one), the cloth is drawn in below them.
function seam(S, d, s, { thread = 0xb9a87c, rows = [-0.0045, 0.0045], deep = 0.0011, step = 0.0085, fat = 0.0017, line = true } = {}) {
  const a = abs(d);
  if (a > 0.018) return;
  S.high -= deep * exp(-((a / 0.0075) ** 2));
  if (line) { const k = exp(-((d / 0.0016) ** 2)); S.high -= k * 0.0012; dim(S, 1 - 0.55 * k); }
  dim(S, 1 - 0.16 * exp(-((a / 0.008) ** 2)));
  for (const r of rows) { const q = abs(d - r); if (q > fat * 2.2) continue; const f = abs((((s / step) % 1) + 1) % 1 - 0.5) * 2, on = smooth(0.86, 0.62, f), k = smooth(fat * 1.5, fat * 0.6, q); if (on * k > 0) { blend(S, lin(thread), on * k * 0.92); S.high += on * k * 0.0011; } else dim(S, 1 - 0.35 * k); if (f > 0.7) dim(S, 1 - 0.3 * k); }
}

// ---------------------------------------------------------------- skin
// Bright and nearly grey: the game multiplies it with his colour. Warm where bone lies below it, a little hair, dirt that does not wash off.
function skin(S, p, n, { red = 0, vein = 0, hair = 0, dirt = 0.3, sweat = 0.1 } = {}) {
  const [x, y, z] = p, slow = fbm(x * 21, y * 21, z * 21, 3), mid = fbm(x * 90, y * 90, z * 90, 3), fine = noise(x * 520, y * 520, z * 520);
  S.r = S.g = S.b = 0.84 * (1 + slow * 0.09 + mid * 0.08 + fine * 0.05);
  tone(S, [1.03, 0.86, 0.8], 0.55 + slow * 0.7);
  tone(S, [1.02, 0.7, 0.62], red + mid * 0.22);
  if (vein) tone(S, [0.86, 0.94, 0.98], vein * smooth(0.12, 0.02, abs(noise(x * 34 + 3, y * 13, z * 34))));
  if (hair) { const h = noise(x * 420, y * 90, z * 420); tone(S, [0.62, 0.5, 0.42], hair * smooth(0.25, 0.6, h)); }
  tone(S, [0.6, 0.47, 0.36], dirt * smooth(0.08, 0.55, fbm(x * 15 + 40, y * 15, z * 15, 4) + S.deep * 0.5));
  tone(S, [1.1, 1.1, 1.1], S.worn * 0.35);
  tone(S, [0.62, 0.42, 0.36], S.deep * 0.55);
  S.rough = 0.56 - sweat * 0.5 + mid * 0.1; S.coat = 0;
  S.bump = (a, b, c) => noise(a * 420, b * 420, c * 420); S.amp = 0.00022;
}
const neck = { id: "neck", for: "always", tint: "skin", grid: [24, 5], size: [320, 80], ring: true, bones: (u, v, p) => bonesTorso(p),
  at(u, v, o) { const y = mix(1.385, 1.503, v), k = smooth(1.468, 1.503, y); return torsoAt(u, torsoV(y), -0.001 - 0.026 * k, o); },
  shade(S, p, n, u) { skin(S, p, n, { red: 0.22 * smooth(0.5, 1.4, abs(ang(u))) + 0.1, dirt: 0.45, sweat: 0.25 }); tone(S, [1.0, 0.8, 0.7], 0.3); } };
const arm = { id: "arm", for: "body:none", tint: "skin", grid: { u: 12, v: [0, 0.07, 0.16, 0.25, 0.32, 0.38, 0.44, 0.52, 0.62, 0.74, 0.88, 1] }, size: [208, 256], ring: true, sides: true, bones: (u, v, p) => bonesArm(p),
  at: (u, v, o) => armAt(u, armV(mix(0.852, 1.235, v)), 0, o),
  shade(S, p, n, u, v) {
    const t = ang(u), y = p[1];
    skin(S, p, n, { red: 0.5 * hill(y - 1.082, abs(t) - PI, 0.03, 0.6), vein: 0.6 * smooth(1.06, 0.95, y) * smooth(0.4, -0.6, cos(t - 2.6)), hair: 0.5 * smooth(1.08, 1.02, y) * smooth(-0.2, 0.6, sin(t) - cos(t) * 0.3), dirt: 0.35 + 0.25 * smooth(0.98, 0.88, y) });
    // The crook of the arm: two fine lines.
    for (const q of [1.083, 1.092]) { const d = y - q - 0.006 * cos(t * 2), k = hill(d, t, 0.0015, 0.9); dim(S, 1 - 0.3 * k); S.high -= k * 0.0008; }
  } };
const leg = { id: "leg", for: "legs:none", tint: "skin", with: { feet: "none" }, grid: { u: 14, v: [0, 0.07, 0.15, 0.24, 0.33, 0.42, 0.5, 0.56, 0.61, 0.66, 0.71, 0.77, 0.86, 1] }, size: [256, 416], ring: true, sides: true, bones: (u, v, p) => bonesLeg(p),
  at: (u, v, o) => legAt(u, legV(mix(0.062, 0.7, v)), 0, o),
  shade(S, p, n, u, v) {
    const t = ang(u), y = p[1], knee = hill(y - 0.468, t, 0.035, 0.75);
    skin(S, p, n, { red: 0.55 * knee + 0.2 * hill(y - 0.3, t, 0.12, 0.3), hair: 0.55 * smooth(0.6, 0.45, y) * smooth(0.02, 0.1, y), dirt: 0.3 + 0.5 * knee + 0.35 * smooth(0.2, 0.07, y) });
    // Folds above and behind the knee, an old scar on the shin.
    for (const [q, w, b] of [[0.494, 0.55, 0.01], [0.501, 0.4, 0.012]]) { const k = hill(y - q - b * cos(t * 1.4) + b, t, 0.0018, w); dim(S, 1 - 0.25 * k); S.high -= k * 0.0009; }
    for (const q of [0.452, 0.466]) { const k = hill(y - q, abs(t) - PI, 0.0022, 0.7); dim(S, 1 - 0.3 * k); S.high -= k * 0.0011; }
    { const k = hill(y - 0.33 - t * 0.05, t + 0.25, 0.0024, 0.16); tone(S, [1.16, 0.95, 0.9], k); S.high += k * 0.0007; }
  } };
const toes = { id: "foot", for: "feet:none", tint: "skin", grid: { u: 16, v: [0, 0.025, 0.07, 0.14, 0.22, 0.32, 0.43, 0.54, 0.63, 0.71, 0.79, 0.87, 0.94, 1] }, size: [256, 224], ring: true, sides: true, bones: bonesFoot,
  at: (u, v, o) => footAt(u, v, 0, o),
  shade(S, p, n, u, v) {
    const x = p[0] - 0.092, top = smooth(0, 0.6, n[1]);
    skin(S, p, n, { red: 0.35 * smooth(0.13, 0.17, p[2]) + 0.4 * smooth(-0.05, -0.08, p[2]), vein: 0.5 * top, dirt: 0.45 + 0.4 * smooth(0.02, 0.004, p[1]) });
    tone(S, [0.55, 0.45, 0.36], smooth(0.012, 0.002, p[1]) * 0.8);
    // Nails, each in the middle of its toe.
    [[-0.026, 0.171, 0.0085], [-0.008, 0.1695, 0.0052], [0.0088, 0.165, 0.005], [0.0238, 0.156, 0.0047], [0.037, 0.147, 0.0044]].forEach(([a, b, r]) => { const d = hypot((x - a) / r, (p[2] - b) / (r * 1.05)); if (n[1] < 0.15 || d > 1.5) return; const k = smooth(1.05, 0.9, d); tone(S, [1.12, 1.04, 1], k); S.rough = mix(S.rough, 0.3, k); S.high += k * 0.0006; dim(S, 1 - 0.4 * exp(-(((d - 1.12) / 0.14) ** 2))); });
  } };
// ---------- the hand ----------
const back = { id: "hand", for: "hands:bare", tint: "skin", grid: { u: 14, v: [0, 0.05, 0.13, 0.25, 0.45, 0.66, 0.85, 1] }, size: [208, 128], ring: true, sides: true, bones: (u, v, p) => bonesHand(p), at: (u, v, o) => palm(u, v, o),
  shade(S, p, n, u, v) {
    const out = smooth(-0.2, 0.5, n[0]), k = smooth(0.8, 0.78, p[1]);
    skin(S, p, n, { red: 0.45 * k + 0.15, vein: 0.8 * out * (1 - k), hair: 0.3 * out * (1 - k), dirt: 0.5 + 0.2 * k });
    // The lines of the palm.
    if (n[0] < 0) for (const [a, b, c] of [[0.806, 0.14, 0.02], [0.818, -0.2, 0.01], [0.822, 0.55, 0.036]]) { const l = exp(-(((p[1] - a - b * (p[2] - c)) / 0.0013) ** 2)); dim(S, 1 - 0.32 * l); S.high -= l * 0.0008; }
  } };
const digits = [0, 1, 2, 3, 4].map((i) => ({ id: "finger-" + i, for: "hands:bare", tint: "skin", grid: { u: i === 4 ? 8 : 7, v: [0, 0.035, 0.11, 0.24, 0.36, 0.5, 0.64, 0.8, 1] }, size: [56, 104], ring: true, sides: true, bones: (u, v, p) => bonesHand(p), at: (u, v, o) => finger(i, u, v, o),
  shade(S, p, n, u, v) {
    const t = ang(u), out = smooth(0.2, 0.8, cos(t)), bend = i === 4 ? [0.5] : [0.33, 0.67];
    skin(S, p, n, { red: 0.3 + 0.35 * out * bend.reduce((a, q) => a + hill(v - q, 0, 0.05), 0) + 0.25 * smooth(0.12, 0.03, v), dirt: 0.5 });
    for (const q of bend) { for (const e of [-0.018, 0, 0.018]) { const l = hill(v - q - e, 0, 0.0055) * out; dim(S, 1 - 0.28 * l); S.high -= l * 0.0005; } const l = hill(v - q, 0, 0.008) * (1 - out); dim(S, 1 - 0.3 * l); S.high -= l * 0.0009; }
    // The nail: a flat shield with a pale edge.
    const a = t / 0.72, b = (v - 0.095) / 0.066, d = max(abs(a), abs(b), hypot(a, b) * 0.8), k = smooth(1, 0.85, d);
    if (d < 1.4) { tone(S, [1.13, 1.03, 1], k * 0.8); if (b < -0.62) tone(S, [1.14, 1.16, 1.12], k * 0.7); S.rough = mix(S.rough, 0.28, k); S.high += k * 0.0005; dim(S, 1 - 0.45 * exp(-(((d - 1.08) / 0.12) ** 2))); }
  } }));

// ---------------------------------------------------------------- the shirt: sand grey, washed a hundred times
const SHIRT = { hex: 0xb9b4a4, pale: 0xe2ddcd, deep: 0x938c79, fade: 0.14, worn: 0.45, grain: 0.09, dusty: 0.3, thick: 0.0005 };
// Dark where it is wet: below the neck, under the arms, along the back.
function sweat(S, t, y, x) {
  const n = fbm(x * 14 + 3, y * 14, t * 1.4, 4) * 0.05, front = smooth(0.05, -0.02, hypot(x * 0.95, (1.445 - y) * 0.52) - 0.052 + n) * smooth(0.2, 0.6, cos(t)), pits = smooth(0.025, -0.02, hypot((abs(x) - 0.175) * 0.8, (y - 1.325) * 0.72) - 0.05 + n), spine = smooth(0.03, -0.02, hypot(x * 1.05, (1.3 - y) * 0.36) - 0.055 + n) * smooth(-0.2, -0.6, cos(t)), k = max(front, pits, spine * 0.9);
  tone(S, [0.7, 0.67, 0.6], k * 0.85); S.rough -= k * 0.12;
}
const neckline = (t) => mix(1.489, 1.445, smooth(-0.35, 0.98, cos(t)) ** 1.6);
// In front it is stuck behind the belt, so that one sees the buckle.
const tuck = (t) => smooth(0.78, 0.27, abs(t + 0.03)), shirtY = (u, v) => mix(0.87 + 0.075 * tuck(ang(u)), neckline(ang(u)), v);
export const shirtPuff = (u, y) => {
  const t = ang(u), x = 0.17 * sin(t), c = cos(t), side = abs(sin(t)), s = t * 0.15;
  let h = 0.009 + 0.004 * smooth(1.2, 1.0, y) + 0.011 * smooth(1.0, 0.9, y) + 0.003 * hang(x, y, c * 0.1, 3);
  // It bunches up in the waist, is drawn from the arm pits over the chest, and hangs down from the breast.
  h += 0.006 * tuck(t) * hill(y - 0.985, 0, 0.03) + 0.004 * folds(y - 0.95 + abs(x), x * 1.6 + s, 0.022, 41) * smooth(0.75, 0.3, abs(t)) * hill(y - 0.99, 0, 0.05);
  h += 0.0046 * folds(s, y + 0.12 * abs(x) * (c > 0 ? 1 : -1), 0.03, 11) * hill(y - 0.985, 0, 0.07) * (0.55 + 0.45 * side);
  h += 0.004 * folds((abs(x) + y) * 0.7, (y - abs(x) * 0.9) * 0.75, 0.026, 23 + (x > 0 ? 4 : 0)) * hill(abs(x) - 0.13, y - 1.28, 0.05, 0.075);
  h += 0.0032 * folds(y, s + 0.1 * (y - 1.1) * Math.sign(x), 0.034, 37, 4) * smooth(1.26, 1.12, y) * smooth(0.93, 1.02, y);
  // Behind the belt it lies close.
  return mix(h, 0.003, tuck(t) * smooth(0.985, 0.968, y));
};
const shirt = { id: "shirt", for: "body:none", grid: { u: 28, v: [0, 0.018, 0.09, 0.17, 0.25, 0.33, 0.41, 0.49, 0.57, 0.64, 0.71, 0.77, 0.83, 0.88, 0.925, 0.955, 0.985, 1] }, size: [640, 336], ring: true, bones: (u, v, p) => bonesTorso(p),
  at(u, v, o) {
    const y = shirtY(u, v), rib = smooth(0.955, 0.965, v), end = smooth(0.988, 1, v), low = smooth(0.012, 0, v), hem = hill(v - 0.012, 0, 0.012);
    return torsoAt(u, torsoV(y), shirtPuff(u, y) * (1 - rib * 0.55) * (1 - low) + rib * 0.0028 + 0.0012 * hem - 0.007 * end - 0.004 * low, over(o));
  },
  shade(S, p, n, u, v) {
    const t = ang(u), y = p[1], s = t * 0.16;
    cloth(S, p, u, SHIRT); sweat(S, t, y, p[0]);
    // The rib at the neck: fine ribs that run up.
    if (v > 0.955) { const r = sin(t * 95); dim(S, 0.93 + 0.09 * r); S.high += r * 0.0005; S.amp = 0; }
    seam(S, (v - 0.952) * 0.58, s, { thread: 0xd8d2c0, rows: [-0.004], fat: 0.0012, step: 0.006 });
    seam(S, (v - 0.036) * 0.58, s, { thread: 0xd8d2c0, rows: [-0.0025, 0.0025], fat: 0.0012, step: 0.006, line: false });
    // A tear below the ribs that was sewn up by hand, and stains.
    const a = p[0] + 0.062, b = y - 1.075 - a * 0.5;
    if (p[2] > 0 && abs(a) < 0.03) { const k = exp(-((b / 0.0018) ** 2)) * smooth(0.03, 0.024, abs(a)); dim(S, 1 - 0.6 * k); S.high -= k * 0.001; const f = abs(((a / 0.0085) % 1 + 1) % 1 - 0.5); if (f < 0.13 && abs(b) < 0.0065) { set(S, lin(0x3a3530)); S.high += 0.001; } }
    tone(S, [0.62, 0.5, 0.36], 0.55 * smooth(0.12, 0.5, fbm(p[0] * 13 + 8, y * 13, p[2] * 13, 4) - 0.25 * smooth(0.95, 1.2, y)));
  } };
const shirtSleeve = { id: "shirt-sleeve", for: "body:none", grid: { u: 14, v: [0, 0.03, 0.14, 0.27, 0.39, 0.485, 0.545, 0.605, 0.665, 0.725, 0.79, 0.87, 1] }, size: [272, 192], ring: true, sides: true, bones: (u, v, p) => bonesArm(p),
  at(u, v, o) {
    const h = mix(1.158, 1.45, v), t = ang(u), low = smooth(0.022, 0, v), s = t * 0.06, inner = smooth(0.2, -0.9, sin(t));
    let k = 0.0095 + 0.004 * smooth(0.5, 0, v) + 0.0025 * around(t, h, 9);
    k += 0.0042 * folds(s + h * 0.4, h * 0.8 + s * 0.75, 0.024, 51) * (0.35 + 0.65 * inner) * smooth(0, 0.12, v) * smooth(1, 0.7, v);
    return armAt(u, armV(h), k * (1 - smooth(0.7, 0.95, v) * 0.3) * (1 - low) - 0.003 * low, o);
  },
  shade(S, p, n, u, v) {
    const t = ang(u);
    cloth(S, p, u, { ...SHIRT, seed: 5 });
    const wet = smooth(0.4, 0.75, v + fbm(t, v * 4, 2, 3) * 0.16) * smooth(-0.1, -0.75, sin(t)); tone(S, [0.7, 0.67, 0.6], wet * 0.8);
    seam(S, (v - 0.075) * 0.29, t * 0.065, { thread: 0xd8d2c0, rows: [-0.0025, 0.0025], fat: 0.0012, step: 0.006, line: false });
    seam(S, wrap(t + PI / 2 + 0.15) * 0.06, v * 0.29, { rows: [], deep: 0.0006 });
  } };

// ---------------------------------------------------------------- the shorts: red-brown, with a string
const SHORTS = { hex: 0x7d443a, pale: 0xb58273, deep: 0x5a3029, fade: 0.2, worn: 0.6, grain: 0.1, dusty: 0.3, thick: 0.0005 };
const shortsSeat = { id: "shorts-seat", for: "legs:none", grid: { u: 24, v: [0, 0.1, 0.22, 0.34, 0.46, 0.6, 0.74, 0.86, 0.91, 1] }, size: [448, 176], ring: true, bones: (u, v, p) => bonesTorso(p),
  at(u, v, o) { const y = mix(0.79, 1.0, v), t = ang(u), s = t * 0.16; let k = 0.008 + 0.0035 * folds(y, s, 0.026, 61, 3) * smooth(0.965, 0.93, y) * smooth(0.8, 0.86, y); k += 0.002 * sin(t * 60) * smooth(0.966, 0.972, y) * smooth(0.998, 0.992, y); return seatAt(u, seatV(y), k - 0.008 * smooth(0.985, 1, v), over(o)); },
  shade(S, p, n, u, v) {
    const t = ang(u), y = p[1];
    cloth(S, p, u, SHORTS);
    seam(S, y - 0.968, t * 0.17, { thread: 0xc98d7c, rows: [0.004, -0.004] });
    if (cos(t) > 0) seam(S, p[0], y, { thread: 0xc98d7c, rows: [0.0045] });
    // The string: a bow and two ends that hang down.
    if (cos(t) > 0.8) for (const i of [-1, 1]) {
      const x = p[0] - i * (0.011 + 0.004 * sin(y * 55 + i)), l = y < 0.957 && y > (i > 0 ? 0.835 : 0.85) ? abs(x) : 1, loop = abs(hypot((p[0] - i * 0.021) / 1.5, y - 0.957) - 0.0105), d = min(l, loop);
      if (d < 0.006) { const k = smooth(0.0036, 0.0022, d); blend(S, lin(0xd9cdb4), k); if (k > 0.3) dim(S, 0.85 + 0.2 * sin((y + p[0]) * 1500)); S.high += k * 0.0026; dim(S, 1 - 0.4 * hill(d - 0.0046, 0, 0.0014)); }
    }
  } };
const shortsLeg = { id: "shorts-leg", for: "legs:none", with: { feet: "none" }, grid: { u: 16, v: [0, 0.03, 0.13, 0.26, 0.39, 0.52, 0.65, 0.78, 0.9, 1] }, size: [352, 256], ring: true, sides: true, bones: (u, v, p) => bonesLeg(p),
  at(u, v, o) {
    const y = mix(0.575, 0.965, v), t = ang(u), s = t * 0.09, low = smooth(0.02, 0, v), wide = smooth(0.62, 0, v);
    let k = 0.009 + 0.017 * wide * (1 + 0.25 * sin(t * 3 + 1)) + 0.004 * folds(y, s, 0.036, 71, 4) * smooth(1, 0.7, v) + 0.004 * folds(s + y * 0.3, y * 0.9 - s * 0.5, 0.03, 77) * smooth(0.45, 0.8, v) * smooth(0.2, 0.9, cos(t + 0.6));
    return legAt(u, legV(y), k * (1 - low) - 0.002 * low, o);
  },
  shade(S, p, n, u, v) {
    const t = ang(u);
    cloth(S, p, u, { ...SHORTS, seed: 4 });
    seam(S, (v - 0.055) * 0.39, t * 0.1, { thread: 0xc98d7c, rows: [-0.003, 0.003], line: false });
    seam(S, wrap(t - PI / 2) * 0.09, p[1], { thread: 0xc98d7c, rows: [0.0045] });
    // Two pale stripes along the outer seam, as on sports things.
    const d = abs(abs(wrap(t - PI / 2)) * 0.1 - 0.0165); blend(S, lin(0xd8cdb4), smooth(0.0055, 0.0042, d) * (0.75 - S.deep * 0.4 + 0.3 * fbm(p[0] * 40, p[1] * 40, p[2] * 40, 2)));
  } };

// ---------------------------------------------------------------- the field jacket: olive, a collar of fleece
const OLIVE = { hex: 0x5a6142, pale: 0xa9a680, deep: 0x3f4630, fade: 0.17, worn: 0.8, grain: 0.1, dusty: 0.22, thick: 0.0006, twill: 0 }, YARN = 0xc2b684;
const jacketY = (u, v) => mix(0.818, 1.468, v), yoke = (t, x) => (cos(t) > 0 ? 1.352 - 0.12 * abs(x) : 1.338);
const jacketPuff = (u, y) => {
  const t = ang(u), c = cos(t), x = 0.19 * sin(t), s = t * 0.17, side = abs(sin(t)), front = smooth(0.1, 0.5, c);
  let h = 0.02 + 0.004 * hill(y - 1.24, 0, 0.1) + 0.007 * smooth(0.97, 0.87, y) - 0.005 * smooth(1.33, 1.39, y) + 0.0035 * hang(x, y, c * 0.1, 17);
  // Drawn together by the string in the waist: above it the cloth hangs over, small gathers run into it.
  h += -0.007 * hill(y - 1.045, 0, 0.018) + 0.006 * hill(y - 1.09, 0, 0.03) + 0.0022 * folds(y, s, 0.021, 81, 2.4) * hill(y - 1.045, 0, 0.045);
  h += 0.0062 * folds(s, y + 0.1 * abs(x), 0.036, 83, 3) * hill(y - 1.11, 0, 0.055) * (0.35 + 0.65 * side);
  h += 0.0055 * folds((abs(x) + y) * 0.7, (y - abs(x) * 1.0) * 0.72, 0.034, x > 0 ? 88 : 95) * hill(abs(x) - 0.165, y - 1.27, 0.055, 0.085);
  h += 0.0045 * folds(y, s + 0.15 * (y - 1.2) * Math.sign(x), 0.05, 99, 3.4) * smooth(1.0, 0.94, y) * (1 - front * 0.6) + 0.004 * folds(s * 0.8 + y * 0.5, y - s * 0.4, 0.045, 105) * smooth(-0.3, -0.8, c) * hill(y - 1.23, 0, 0.09);
  // The yoke is one more layer, the strips beside the zip are doubled, the hem as well.
  h += 0.0016 * smooth(-0.001, 0.001, y - yoke(t, x)) + 0.0028 * smooth(0.0335, 0.0315, abs(x)) * front + 0.0012 * smooth(0.842, 0.838, y);
  return h;
};
const jacketAt = (u, v, o) => { const y = jacketY(u, v), end = smooth(0.012, 0, v); return torsoAt(u, torsoV(y), jacketPuff(u, y) * (1 - end * 0.75), over(o)); };
const jacket = { id: "jacket", for: "body:jacket", grid: { u: 30, v: [0, 0.02, 0.08, 0.15, 0.22, 0.28, 0.33, 0.37, 0.41, 0.46, 0.52, 0.58, 0.64, 0.7, 0.76, 0.81, 0.85, 0.885, 0.915, 0.945, 0.975, 1] }, size: [896, 488], ring: true, bones: (u, v, p) => bonesTorso(p), at: jacketAt,
  shade(S, p, n, u, v) {
    const [x, y, z] = p, t = ang(u), s = t * 0.18, front = z > 0.03;
    cloth(S, p, u, OLIVE);
    tone(S, [0.93, 0.95, 0.92], smooth(-0.001, 0.001, y - yoke(t, 0.19 * sin(t))) * 0.6);
    seam(S, y - yoke(t, 0.19 * sin(t)), s, { thread: YARN, rows: [0.0042, 0.0092] });
    for (const q of [1.032, 1.058]) seam(S, y - q, s, { thread: YARN, rows: [0], line: false, deep: 0.0008 });
    seam(S, y - 0.842, s, { thread: YARN, rows: [0, 0.006], line: false });
    for (const q of [PI / 2, -PI / 2]) if (y < 1.3) seam(S, wrap(t - q) * 0.19, y, { thread: YARN, rows: [0.0045] });
    if (!front && y < 1.32) seam(S, x, y, { thread: YARN, rows: [0.0045] });
    // The ends of the string come out of two eyelets.
    if (front) for (const i of [-1, 1]) { const a = x - i * 0.058, r = hypot(a, y - 1.045); if (r < 0.007) { set(S, lin(0xb49a5a)); S.metal = r > 0.0028 ? 1 : 0; if (r < 0.0028) set(S, SOOT); S.rough = 0.3; S.high += 0.001; } const l = abs(a - 0.003 * sin(y * 90)), on = y < 1.044 && y > 1.044 - (i > 0 ? 0.085 : 0.07); if (on && l < 0.0045) { const k = smooth(0.003, 0.002, l); blend(S, lin(0x2e3224), k); dim(S, 1 + 0.18 * sin(y * 1700) * k); S.high += k * 0.0022; } if (on && y < 1.044 - (i > 0 ? 0.072 : 0.057) && l < 0.0045) { set(S, lin(0xc8b07a)); S.metal = 0.7; S.rough = 0.3; S.high += 0.0012; } }
    if (front && abs(x) < 0.045) {
      for (const i of [-1, 1]) seam(S, x - i * 0.0285, y, { thread: YARN, rows: [0], line: false, deep: 0.0006 });
      // The zip: dark tape, teeth of brass that take turns, the slider with its tag.
      const a = abs(x);
      if (a < 0.0105) { blend(S, lin(0x1c1e17), smooth(0.0105, 0.0092, a)); S.high -= 0.0016 * smooth(0.0105, 0.008, a); S.rough = 0.8; }
      if (a < 0.0048) { const f = (((y / 0.0058) % 1) + 1) % 1, on = x > 0 ? f < 0.5 : f >= 0.5; if (on || a < 0.0012) { set(S, lin(0xc9a862)); S.metal = 1; S.rough = 0.32; S.high += 0.0018; } else dim(S, 0.5); }
      const b = y - 1.402; if (abs(b) < 0.0085 && a < 0.0068) { set(S, lin(0xd8bc78)); S.metal = 1; S.rough = 0.25; S.high += 0.003; } if (b < -0.007 && b > -0.043 && a < 0.0046) { const hole = hypot(x, b + 0.036) < 0.0022; set(S, hole ? SOOT : lin(0xd8bc78)); S.metal = hole ? 0 : 1; S.rough = 0.25; S.high += hole ? 0 : 0.0028; }
    }
    // Under the arms and at the hem it is darker, a splash of mud at the back.
    tone(S, [0.66, 0.62, 0.55], 0.6 * smooth(0.89, 0.82, y + fbm(x * 18, y * 18, z * 18, 3) * 0.05));
    const m = fbm(x * 30 + 3, y * 30, z * 30 + 7, 4); if (y < 1.0) blend(S, MUD, 0.75 * smooth(0.3, 0.42, m - (y - 0.82) * 0.9));
  } };
// The sleeve. Inner side of the elbow: folds that run together, towards the shoulder they are drawn from the arm pit.
const sleevePuff = (u, h) => {
  const t = ang(u), s = t * 0.066, c = cos(t), inner = smooth(0.25, -0.9, sin(t)), cuff = smooth(0.912, 0.908, h);
  let k = 0.0125 + 0.003 * around(t, h, 31) + 0.003 * hill(h - 1.0, 0, 0.05) + 0.003 * hill(h - 0.94, 0, 0.022) - 0.001 * smooth(1.26, 1.37, h);
  k += 0.0072 * folds(s, h - 0.16 * abs(s) * 2, 0.027, 111, 2.6) * hill(h - 1.085, 0, 0.05) * (0.3 + 0.7 * smooth(-0.4, 0.7, c));
  k += 0.005 * folds(s - h * 0.35, h * 0.92 + s * 0.42, 0.033, 117) * hill(h - 0.985, 0, 0.055) + 0.0055 * folds(s + h * 0.6, h * 0.75 - s * 0.7, 0.032, 123) * hill(h - 1.24, 0, 0.085) * (0.35 + 0.65 * inner);
  k += 0.0026 * folds(h, s, 0.016, 129, 2.2) * hill(h - 0.925, 0, 0.018);
  // The cuff lies closer and is doubled; a patch behind on the elbow.
  const patchOn = smooth(1.03, 0.97, hypot(wrap(t - PI) / 0.95, (h - 1.085) / 0.066));
  return mix(k + 0.0016 * patchOn, 0.0125, cuff) + 0.002 * cuff * smooth(0.862, 0.866, h) * smooth(0.862, 0.87, h);
};
const jacketSleeve = { id: "jacket-sleeve", for: "body:jacket", grid: { u: 14, v: [0, 0.015, 0.075, 0.09, 0.15, 0.21, 0.27, 0.33, 0.38, 0.43, 0.49, 0.55, 0.61, 0.67, 0.72, 0.76, 0.795, 0.825, 0.855, 0.885, 0.925, 1] }, size: [368, 512], ring: true, sides: true, bones: (u, v, p) => bonesArm(p),
  at(u, v, o) { const h = mix(0.862, 1.45, v), low = smooth(0.012, 0, v); return armAt(u, armV(h), sleevePuff(u, h) * (1 - low) + 0.002 * low, o); },
  shade(S, p, n, u, v) {
    const t = ang(u), h = mix(0.862, 1.45, v), s = t * 0.07, w = wrap(t - PI), e = hypot(w / 0.95, (h - 1.085) / 0.066);
    cloth(S, p, u, { ...OLIVE, seed: 6 });
    if (e < 1.05) { const k = smooth(1.02, 0.98, e); tone(S, [0.84, 0.86, 0.78], k * 0.9); }
    if (abs(e - 0.93) < 0.4) seam(S, (e - 0.93) * 0.062, atan2(w, (h - 1.085) * 14) * 0.065, { thread: YARN, rows: [0], line: false, deep: 0.0007 });
    seam(S, h - 0.91, s, { thread: YARN, rows: [0.0045, -0.005] });
    seam(S, h - 0.869, s, { thread: YARN, rows: [0], line: false, deep: 0.0004 });
    if (h > 0.92) seam(S, wrap(t + PI / 2 + 0.35) * 0.066, h, { thread: YARN, rows: [0.0045] });
    if (h > 1.2) seam(S, p[0] - 0.2, atan2(p[2], p[1] - 1.35) * 0.075, { thread: YARN, rows: [0.0048], deep: 0.0018 });
    // The tab of the cuff and its button.
    const a = (t - 1.25) * 0.045, b = h - 0.888;
    if (abs(a) < 0.03 && abs(b) < 0.016) { const d = max(abs(a) - 0.021, abs(b) - 0.009); if (d < 0) S.high += 0.0018; dim(S, 1 - 0.4 * hill(d - 0.0012, 0, 0.0018)); if (abs(d + 0.0028) < 0.0009 && ((a + b) / 0.0072 % 1 + 1) % 1 < 0.62) blend(S, lin(YARN), 0.8); button(S, a - 0.011, b, 0.0062); }
    tone(S, [0.62, 0.57, 0.48], 0.55 * smooth(0.9, 0.865, h) + 0.3 * smooth(0.6, 0.95, 1 - e) * (0.6 + fbm(p[0] * 40, h * 40, p[2] * 40, 3)));
  } };
// A button of horn with four holes and its thread.
function button(S, a, b, r, hex = 0x3a2c1e) {
  const d = hypot(a, b) / r;
  if (d > 1.4) return;
  if (d > 1) { dim(S, 1 - 0.55 * smooth(1.4, 1, d)); return; }
  set(S, lin(hex)); dim(S, 1.15 + 0.5 * smooth(0.7, 0.92, d) * (b > 0 ? 1.4 : 0.4)); S.rough = 0.35; S.coat = 0.5; S.high += 0.0026 * sqrt(1 - d * d * 0.6) - 0.0007 * smooth(0.75, 0.6, d);
  if (hypot(abs(a) - r * 0.26, abs(b) - r * 0.26) < r * 0.15) set(S, SOOT); else if (abs(abs(a) - abs(b)) < r * 0.1 && d < 0.35) blend(S, lin(0xb8a878), 0.8);
}
// Pockets: a bag with a flap over it. v0, v1 on the jacket, flap: which part of the height it covers.
const pocket = (id, U, VV, thick, flap, size, w, h) => { const inner = patch(jacketAt, U, VV, thick, { round: 0.18, edge: 0.07, belly: 0.004, form: (a, b) => { const line = 1 - flap - 0.05 * (1 - abs(a - 0.5) * 2); return 0.0036 * smooth(line - 0.012, line + 0.012, b) * smooth(0, 0.02, a) * smooth(1, 0.98, a) + 0.002 * folds(b * h, a * w, 0.03, thick * 9e3, 3) * smooth(line, line - 0.2, b); } });
  return { id, for: "body:jacket", grid: { u: [0, 0.05, 0.13, 0.5, 0.87, 0.95, 1], v: [0, 0.05, 0.14, 1 - flap - 0.06, 1 - flap + 0.02, 0.88, 0.95, 1] }, sharp: true, size, sides: true, bones: (u, v, p) => bonesTorso(p), at: inner,
    shade(S, p, n, a, b) {
      const line = 1 - flap - 0.05 * (1 - abs(a - 0.5) * 2), x = (a - 0.5) * w, d = (b - line) * h, up = d > 0;
      cloth(S, p, a, { ...OLIVE, seed: 9 });
      if (up) tone(S, [0.95, 0.97, 0.93], 0.7);
      dim(S, 1 - 0.5 * hill(d + 0.002, 0, 0.0034));
      // Stitched all around, the flap once more along its edge.
      const e = min(a * w, (1 - a) * w), g = up ? min(d, (1 - b) * h) : b * h, k = min(e, g);
      if (abs(k - 0.007) < 0.003) seam(S, k - 0.007, e < g ? b * h : a * w, { thread: YARN, rows: [0], line: false, deep: 0.0005 });
      button(S, x, d - 0.0165, 0.0075);
      tone(S, [0.6, 0.55, 0.46], 0.5 * smooth(0.35, 0, b + fbm(p[0] * 40, p[1] * 40, p[2] * 40, 3) * 0.3));
    } };
};
const pocketBig = pocket("jacket-pocket", [0.535, 0.648], [0.075, 0.285], 0.0085, 0.36, [144, 152], 0.13, 0.137), pocketChest = pocket("jacket-chest", [0.538, 0.618], [0.605, 0.748], 0.006, 0.4, [112, 104], 0.095, 0.094);
// The collar: a thick roll of fleece that opens in front. v: from the shoulders up over its back and down to the neck.
const wool = (x, y, z) => { const a = noise(x * 95, y * 95, z * 95), b = noise(x * 190 + 7, y * 190, z * 190); return (1 - abs(a) * 1.9) * 0.7 + (1 - abs(b) * 1.9) * 0.4 - 0.5; };
const collarAt = (u, v, o) => {
  const t = ang(u), c = cos(t), L = o?.lady || 0, g = smooth(0.1, 0.42, abs(t)), high = mix(1.492, 1.542, smooth(0.75, -0.5, c)), low = mix(1.402, 1.44, smooth(0.95, 0.1, c)) - 0.02 * smooth(-0.3, -0.9, c), [r, k] = ROLL(v), y = mix(low, high, k);
  const X = mix(0.068, 0.137, r) * (1 - 0.1 * L), Z = c > 0 ? mix(0.071, 0.122, r) : mix(0.074, 0.13, r), q = mix(0.55, 1, g), f = wool(sin(t) * X, y, c * Z) * 0.0042 * g * smooth(0, 0.08, v);
  return [sin(t) * (X * q + f * 0.9), mix(1.425, y, g) + f * 0.6 * smooth(0.4, 0.7, v), c * (Z * mix(0.82, 1, g) + f * 0.9) + 0.004];
};
const ROLL = (v) => { const P = [[0, 0.98, -0.02], [0.14, 1.06, 0.16], [0.32, 1.02, 0.5], [0.48, 0.84, 0.84], [0.62, 0.55, 1], [0.76, 0.24, 0.93], [0.88, 0.06, 0.66], [1, -0.05, 0.2]]; let i = 0; while (i < P.length - 2 && v > P[i + 1][0]) i++; const a = P[max(0, i - 1)], b = P[i], d = P[i + 1], e = P[min(P.length - 1, i + 2)], f = (v - b[0]) / (d[0] - b[0]), h = (c) => 0.5 * (2 * b[c] + (d[c] - a[c]) * f + (2 * a[c] - 5 * b[c] + 4 * d[c] - e[c]) * f * f + (3 * b[c] - a[c] - 3 * d[c] + e[c]) * f * f * f); return [h(1), h(2)]; };
const collar = { id: "jacket-collar", for: "body:jacket", grid: { u: [0, 0.05, 0.1, 0.15, 0.2, 0.25, 0.3, 0.35, 0.4, 0.44, 0.47, 0.485, 0.5, 0.515, 0.53, 0.56, 0.6, 0.65, 0.7, 0.75, 0.8, 0.85, 0.9, 0.95, 1], v: [0, 0.14, 0.32, 0.48, 0.62, 0.78, 1] }, size: [544, 160], ring: true, bones: (u, v, p) => bonesTorso([p[0], min(p[1], 1.47), p[2]]), at: collarAt, near: 0.004,
  shade(S, p) {
    const w = wool(...p), slow = fbm(p[0] * 20, p[1] * 20, p[2] * 20, 3), fine = noise(p[0] * 400, p[1] * 400, p[2] * 400);
    set(S, lin(0xa58c62)); blend(S, lin(0xd9c79c), clamp(w * 0.9 + 0.15 + slow * 0.6)); blend(S, lin(0x54401f), smooth(0.0, -0.55, w) * 0.85); dim(S, 1 + fine * 0.12);
    tone(S, [0.7, 0.6, 0.46], smooth(0.1, 0.55, slow) * 0.6); S.rough = 0.96;
  } };

// ---------------------------------------------------------------- the jeans
const DENIM = { hex: 0x3d4e63, pale: 0x9fb0bf, deep: 0x232f42, fade: 0.2, worn: 0.85, grain: 0.13, dusty: 0.18, thick: 0.0006, twill: 1 }, ORANGE = 0xd08a3c;
const legPuff = (u, y) => {
  const t = ang(u), s = t * 0.08, c = cos(t), behind = smooth(0.1, -0.8, c), K = 0.012 + 0.003 * around(t, y, 41);
  // Wide over the knee, tight behind it; above the shoe the cloth lies in rolls.
  let k = K + 0.006 * hill(y - 0.44, t, 0.07, 1.1) + 0.008 * hill(y - 0.262, 0, 0.05);
  k += 0.0085 * folds(s, y + 0.05 * sin(t * 2 + 1), 0.029, 151, 3.4) * hill(y - 0.262, 0, 0.05) + 0.0032 * folds(s, y - 0.1 * s, 0.03, 155) * hill(y - 0.35, 0, 0.045);
  k += 0.0072 * folds(s, y + 0.35 * abs(wrap(t - PI)) * 0.07, 0.026, 161, 2.4) * hill(y - 0.462, 0, 0.055) * behind + 0.004 * folds(s, y - 0.04 * t * t, 0.03, 165) * hill(y - 0.52, 0, 0.04) * smooth(-0.1, 0.7, c);
  k += 0.0055 * folds(s * 0.7 + y * 0.7, y * 0.75 - s * 0.75, 0.031, 171) * hill(y - 0.84, 0, 0.075) * smooth(-0.2, 0.6, cos(t + 0.35)) + 0.0045 * folds(y, s + y * 0.12, 0.05, 175, 4) * hill(y - 0.68, 0, 0.1);
  k += 0.004 * folds(s, y - s * 0.3, 0.036, 181) * hill(y - 0.8, 0, 0.05) * behind;
  // Inside of the boot it lies close to the leg.
  return mix(0.0035, k, smooth(0.203, 0.226, y));
};
const jeansLeg = { id: "jeans-leg", for: "legs:jeans", grid: { u: 16, v: [0, 0.05, 0.11, 0.155, 0.185, 0.215, 0.245, 0.28, 0.33, 0.38, 0.42, 0.46, 0.51, 0.57, 0.64, 0.71, 0.78, 0.84, 0.89, 0.94, 1] }, size: [448, 760], ring: true, sides: true, bones: (u, v, p) => bonesLeg(p),
  at(u, v, o) { const y = mix(0.072, 0.968, v), low = smooth(0.008, 0, v); return legAt(u, legV(y), legPuff(u, y) * (1 - low * 0.8), o); },
  shade(S, p, n, u, v) {
    const t = ang(u), y = p[1], c = cos(t), s = t * 0.085, slow = cloth(S, p, u, DENIM);
    // Bleached where he kneels and where his hands wipe: thigh and knee, and pale lines in the bend of the hip.
    const wear = max(0.85 * hill(y - 0.7, t - 0.05, 0.16, 0.85), 0.95 * hill(y - 0.462, t, 0.065, 0.95), 0.55 * hill(y - 0.66, abs(t) - PI, 0.12, 0.6)); blend(S, lin(0x9db0c0), clamp(wear * (0.62 + slow * 0.8 + 0.5 * fbm(p[0] * 60, y * 60, p[2] * 60, 2))));
    for (const [q, b] of [[0.865, 0.18], [0.845, 0.22], [0.82, 0.24]]) { const d = y - q - b * (abs(t) - 0.2) * 0.09, k = hill(d, 0, 0.0045) * smooth(1.5, 0.5, abs(t)); blend(S, lin(0xa8b9c8), k * 0.5); }
    seam(S, wrap(t - PI / 2) * 0.085, y, { thread: ORANGE, rows: [0.004, 0.0085], deep: 0.0014 });
    seam(S, wrap(t + PI / 2) * 0.08, y, { thread: ORANGE, rows: [0.0042], deep: 0.0014 });
    seam(S, y - 0.088, s, { thread: ORANGE, rows: [0], line: false });
    // Torn over one knee and sewn up with a patch from inside; dust and mud below.
    tone(S, [0.7, 0.6, 0.47], 0.7 * smooth(0.36, 0.2, y + fbm(p[0] * 14, y * 14, p[2] * 14, 3) * 0.12)); const m = fbm(p[0] * 26 + 9, y * 26, p[2] * 26, 4); blend(S, MUD, 0.7 * smooth(0.28, 0.42, m - max(0, y - 0.25) * 0.7)); tone(S, [0.6, 0.54, 0.44], 0.6 * hill(y - 0.45, t, 0.035, 0.5) * smooth(-0.1, 0.35, m));
  } };
const jeansSeat = { id: "jeans-seat", for: "legs:jeans", grid: { u: 26, v: [0, 0.1, 0.22, 0.33, 0.43, 0.53, 0.64, 0.74, 0.83, 0.92, 1] }, size: [576, 224], ring: true, bones: (u, v, p) => bonesTorso(p),
  at(u, v, o) { const y = mix(0.79, 0.985, v), t = ang(u), s = t * 0.17, c = cos(t); let k = 0.0095 + 0.0016 * smooth(0.932, 0.936, y) - 0.006 * smooth(0.98, 1, v); k += 0.004 * folds(s * 0.7 + y, y * 0.8 + abs(s) * 0.5, 0.028, 191) * hill(y - 0.875, 0, 0.035) * smooth(0, 0.5, c) + 0.0028 * folds(s, y, 0.032, 195) * hill(y - 0.86, 0, 0.03) * smooth(0, -0.5, c); if (c < -0.2) { const [a, b, d] = backPocket(p2(s, t), y); if (d < 0.004) k += 0.0018 * smooth(0.001, -0.001, d); } return seatAt(u, seatV(y), k, over(o)); },
  shade(S, p, n, u, v) {
    const [x, y, z] = p, t = ang(u), s = t * 0.17, X = abs(x), slow = cloth(S, p, u, DENIM);
    blend(S, lin(0x9db0c0), clamp(0.5 * hill(X - 0.09, y - 0.86, 0.05, 0.05) * (0.7 + slow)));
    seam(S, y - 0.934, s, { thread: ORANGE, rows: [0.0042, -0.0042] });
    if (z > 0) {
      // The fly with its bow of stitches, the openings of the pockets with a rivet at each end.
      seam(S, x, y, { thread: ORANGE, rows: [] });
      const f = x > 0 ? (y > 0.862 ? x - 0.026 : hypot(x, (y - 0.862) * 1.1) - 0.026) : 1; if (y < 0.934) { seam(S, f, y, { thread: ORANGE, rows: [0, 0.0045], line: false, deep: 0.0006 }); }
      const d = hypot((X - 0.168) / 0.088, (y - 0.94) / 0.062); if (d < 1.25 && y < 0.934) { seam(S, (1 - d) * 0.07, atan2(X - 0.168, y - 0.94) * 0.07, { thread: ORANGE, rows: [-0.0042, -0.0088], deep: 0.0022 }); if (d < 0.97) dim(S, 0.82); }
      for (const [a, b] of [[0.083, 0.926], [0.155, 0.884]]) rivet(S, X - a, y - b, 0.0042);
    } else {
      seam(S, y - 0.907 - X * 0.12, x, { thread: ORANGE, rows: [0.0042, 0.0085] }); seam(S, x, y, { thread: ORANGE, rows: [0.0042] });
      const [a, b, d] = backPocket(p2(s, t), y); if (d < 0.006) { dim(S, 1 - 0.45 * hill(d - 0.001, 0, 0.002)); if (abs(d + 0.004) < 0.003) seam(S, d + 0.004, abs(a) > abs(b) ? y : x, { thread: ORANGE, rows: [0], line: false, deep: 0.0003 }); if (d < -0.008) { const w = b + 0.012 - 0.012 * cos(a * 90); if (abs(w) < 0.004) seam(S, w, a, { thread: ORANGE, rows: [0], line: false, deep: 0.0003 }); } for (const i of [-1, 1]) rivet(S, a - i * 0.04, b - 0.041, 0.0038); if (d < -0.004) blend(S, lin(0x9db0c0), 0.25 + slow * 0.4); }
    }
    // The loops of the belt.
    for (const q of [0.62, -0.62, 1.75, -1.75, PI]) { const d = abs(wrap(t - q)) * 0.17; if (d < 0.009 && y > 0.925) { const k = smooth(0.0075, 0.0065, d); S.high += k * 0.002; dim(S, 1 - 0.4 * hill(d - 0.0082, 0, 0.0014)); if (abs(d - 0.005) < 0.001 && ((y / 0.0075) % 1 + 1) % 1 < 0.6) blend(S, lin(ORANGE), 0.85); } }
    tone(S, [0.7, 0.62, 0.52], S.deep * 0.4);
  } };
// Where one is on the pocket behind: across, up, and how far outside of its edge.
const p2 = (s, t) => (abs(wrap(t - PI)) * 0.165), backPocket = (X, y) => { const a = X - 0.075, b = y - 0.868, w = 0.045 - max(0, -b - 0.012) * 0.12, low = -0.042 + abs(a) * 0.22; return [a, b, max(abs(a) - w, b - 0.046, low - b)]; };
function rivet(S, a, b, r) { const d = hypot(a, b) / r; if (d > 1.5) return; if (d > 1) { dim(S, 1 - 0.5 * smooth(1.5, 1, d)); return; } set(S, lin(0xc98a52)); S.metal = 1; S.rough = 0.35; S.high += 0.0016 * sqrt(1 - d * d * 0.8); if (d < 0.35) dim(S, 0.7); }
// Leather: creased, polished on its high places, scratched. dye: how much of the second colour runs through it.
function leather(S, p, { hex = 0x5e4028, pale = 0xb98a58, deep = 0x2c1b0e, shine = 0.45, worn = 0.8, close = 150, seed = 0 } = {}) {
  const [x, y, z] = p, slow = fbm(x * 12 + seed, y * 12, z * 12, 4), mid = fbm(x * 48, y * 48 + seed, z * 48, 3), fine = noise(x * 330, y * 330, z * 330);
  set(S, lin(hex)); blend(S, lin(deep), clamp(0.12 - slow * 0.9)); dim(S, 1 + mid * 0.3 + fine * 0.09);
  blend(S, lin(pale), clamp(S.worn * worn * (0.7 + mid) + smooth(0.2, 0.62, slow * 0.7 + mid * 0.6) * 0.4 * worn));
  // Scratches go in one direction.
  const cut = noise(x * 70 + y * 160, y * 40, z * 260 + seed); if (cut > 0.52) blend(S, lin(pale), (cut - 0.52) * 1.8);
  tone(S, [0.4, 0.3, 0.22], S.deep * 0.75);
  S.rough = 0.42 - slow * 0.15 + S.deep * 0.3; S.coat = shine * (1 - S.deep * 0.7);
  S.bump = (a, b, c) => { const n = noise(a * close, b * close, c * close); return (1 - abs(n) * 2.2) * 0.6 + noise(a * 330, b * 330, c * 330) * 0.5; }; S.amp = 0.0006;
  return slow;
}
const belt = { id: "belt", for: "legs:jeans", grid: [26, 3], size: [512, 40], ring: true, sharp: true, bones: (u, v, p) => bonesTorso(p),
  at(u, v, o) { const y = mix(0.938, 0.976, v), t = ang(u); return seatAt(u, seatV(y), (v < 0.01 || v > 0.99 ? 0.009 : 0.0155) + 0.001 * sin(t * 2.3), over(o)); },
  shade(S, p, n, u, v) {
    const t = ang(u), s = t * 0.175, y = p[1];
    leather(S, p, { hex: 0x4a2c1a, pale: 0xa8743f, deep: 0x26140a });
    for (const q of [0.16, 0.84]) if (abs(v - q) < 0.09) seam(S, (v - q) * 0.038, s, { thread: 0xb98d52, rows: [0], line: false, deep: 0.0006, step: 0.007, fat: 0.0012 });
    if (t > 0.12 && t < 0.62) { const f = (((s / 0.013) % 1) + 1) % 1 - 0.5; if (hypot(f * 0.013, y - 0.957) < 0.0026) { set(S, SOOT); S.high -= 0.002; } }
  } };
const buckle = { id: "belt-buckle", for: "legs:jeans", grid: { u: [0, 0.06, 0.18, 0.5, 0.82, 0.94, 1], v: [0, 0.07, 0.24, 0.5, 0.76, 0.93, 1] }, size: [80, 72], sharp: true, bones: (u, v, p) => bonesTorso(p),
  at: patch((u, v, o) => seatAt(u, seatV(mix(0.79, 0.985, v)), 0.0135, over(o)), [0.4715, 0.5285], [0.728, 0.98], 0.0065, { round: 0.3, edge: 0.14, sink: 0.003 }),
  shade(S, p, n, a, b) {
    const x = (a - 0.5) * 0.06, y = (b - 0.5) * 0.049, d = max(abs(x) - 0.0195, abs(y) - 0.0135);
    if (d < 0) { leather(S, p, { hex: 0x4a2c1a, pale: 0xa8743f }); S.high -= 0.004; dim(S, 0.8 - 0.4 * hill(d, 0, 0.004)); } else { set(S, lin(0xc9b98e)); S.metal = 1; S.rough = 0.3; const q = fbm(p[0] * 90, p[1] * 90, p[2] * 90, 3); dim(S, 1 + q * 0.5); S.high += 0.0014 * hill(d - 0.0045, 0, 0.004); if (q > 0.35) { blend(S, lin(0x6a4a22), 0.6); S.metal = 0.5; } }
    if (abs(y) < 0.0032 && x > -0.021 && x < 0.026) { set(S, lin(0xdccfa6)); S.metal = 1; S.rough = 0.25; S.high += 0.0045 * sqrt(max(0, 1 - (y / 0.0034) ** 2)); }
  } };

// ---------------------------------------------------------------- the boots
const UPPER = loft([
  [0, 0.189, 0.03, 0.189, 0.026, 0.002, 0.0905, 2], [0.03, 0.189, 0.045, 0.187, 0.018, 0.03, 0.0905, 2.5], [0.09, 0.176, 0.062, 0.172, 0.016, 0.05, 0.0925, 2.6], [0.17, 0.152, 0.074, 0.146, 0.016, 0.0555, 0.095, 2.6], [0.28, 0.119, 0.083, 0.104, 0.016, 0.0535, 0.0965, 2.5], [0.39, 0.087, 0.098, 0.052, 0.016, 0.0465, 0.0955, 2.4], [0.49, 0.062, 0.117, -0.004, 0.016, 0.0425, 0.094, 2.4],
  [0.58, 0.046, 0.134, -0.06, 0.016, 0.0425, 0.093, 2.6], [0.66, 0.039, 0.148, -0.094, 0.03, 0.044, 0.093, 2.6], [0.74, 0.036, 0.162, -0.099, 0.064, 0.0455, 0.093, 2.5], [0.83, 0.036, 0.18, -0.091, 0.106, 0.047, 0.093, 2.3], [0.92, 0.04, 0.2, -0.085, 0.16, 0.05, 0.0935, 2.15], [1, 0.043, 0.216, -0.085, 0.204, 0.052, 0.0935, 2.1],
]);
// Laces: where they cross, from the toes up. In the plane of the front: across x, along v.
const LACE = [0.36, 0.44, 0.52, 0.6, 0.68, 0.76, 0.84, 0.92];
const laceAt = (x, v) => { let best = 1, n = 0; for (let i = 0; i < LACE.length - 1; i++) for (const s of [-1, 1]) { const t = (v - LACE[i]) / (LACE[i + 1] - LACE[i]); if (t < -0.1 || t > 1.1) continue; const d = abs(x - s * (t * 2 - 1) * 0.0165) * 0.8; if (d < best) { best = d; n = i * 2 + (s > 0 ? 1 : 0); } } return [best, n]; };
const bootAt = (u, v, o) => {
  const p = UPPER(u, v, o), t = ang(u), c = cos(t), x = p[0] - 0.094, front = smooth(0.35, 0.8, c), side = abs(sin(t));
  let k = 0.0012 * hang(p[0] * 2, p[1] * 2, p[2] * 2, 5);
  // Cap over the toes, counter at the heel, the stays with the eyelets, the tongue between them, a padded edge.
  k += 0.0022 * smooth(0.012, -0.012, v - 0.2 - 0.05 * x * x * 300 * 0.2 + 0.02 * c) + 0.002 * smooth(0.01, -0.01, hypot((p[2] + 0.088) / 0.062, (p[1] - 0.04) / 0.062) - 1) * smooth(0.6, 0.58, abs(c) < 2 ? 0 : 1);
  const lane = v > 0.32 ? smooth(0.0145, 0.0165, abs(x)) : 1, stay = v > 0.31 ? smooth(0.036, 0.034, abs(x)) * front : 0;
  k += (0.0026 * lane - 0.002) * stay + 0.0035 * hill(v - 0.965, 0, 0.022);
  // Creases where the foot bends.
  k += -0.0034 * smooth(0.6, 1, 1 - abs(noise(v * 46, t * 0.9, 3)) * 2.4) * hill(v - 0.27, 0, 0.055) * smooth(-0.3, 0.5, c) - 0.0032 * smooth(0.6, 1, 1 - abs(noise(v * 34 + 9, t * 1.1, 5)) * 2.3) * hill(v - 0.68, 0, 0.09) * (0.4 + 0.6 * side);
  if (front > 0 && v > 0.33 && v < 0.95) { const [d] = laceAt(x, v); k += 0.0042 * sqrt(max(0, 1 - (d / 0.0036) ** 2)) * front; }
  return [p[0] + x * (k / 0.05), p[1] + k * (c > 0 ? c * 0.8 : c * 0.2), p[2] + k * (v > 0.4 ? c * 0.8 : c > 0 ? 0.3 : 0)];
};
const boot = { id: "boot", for: "feet:boots", grid: { u: [0, 0.07, 0.14, 0.21, 0.28, 0.34, 0.39, 0.43, 0.465, 0.5, 0.535, 0.57, 0.61, 0.66, 0.72, 0.79, 0.86, 0.93, 1], v: [0, 0.03, 0.08, 0.15, 0.22, 0.3, 0.39, 0.48, 0.57, 0.65, 0.73, 0.82, 0.91, 0.965, 1] }, size: [448, 384], ring: true, sides: true, bones: bonesFoot, at: bootAt, near: 0.0045,
  shade(S, p, n, u, v) {
    const t = ang(u), c = cos(t), x = p[0] - 0.094, cap = v - 0.2 - 0.003 * x * x * 1000 * 0.3 + 0.02 * c, heel = hypot((p[2] + 0.088) / 0.062, (p[1] - 0.04) / 0.062) - 1, front = c > 0.45;
    leather(S, p, { hex: cap < 0 ? 0x553821 : 0x64442a, seed: 2, shine: cap < 0 ? 0.65 : 0.45 });
    if (abs(cap) < 0.05) seam(S, cap * 0.3 + 0.002, t * 0.045, { thread: 0xc8a467, rows: [0.0042, 0.0084], step: 0.0075, fat: 0.0013 });
    if (v < 0.75 && abs(heel) < 0.3) seam(S, heel * 0.06, atan2(p[2] + 0.088, p[1] - 0.04) * 0.06, { thread: 0xc8a467, rows: [0.0042], step: 0.0075, fat: 0.0013 });
    if (v > 0.31 && front) {
      const a = abs(x), [d, i] = laceAt(x, v);
      if (abs(a - 0.034) < 0.008) seam(S, a - 0.034, p[1] + p[2], { thread: 0xc8a467, rows: [-0.004], step: 0.0075, fat: 0.0013 });
      if (a < 0.0155) { tone(S, [0.6, 0.55, 0.5], 0.8); }
      for (const q of LACE) { const r = hypot(a - 0.0195, (v - q) * 0.27); if (r < 0.0056) { set(S, lin(0xd0b070)); S.metal = 1; S.rough = 0.3; if (r < 0.0024) { set(S, SOOT); S.metal = 0; } S.high += 0.0012; } else if (r < 0.008) dim(S, 0.6); }
      if (d < 0.0044 && v > 0.33 && v < 0.95) { const k = smooth(0.0037, 0.0028, d); blend(S, lin(i % 2 ? 0xb39a68 : 0xa48a58), k); dim(S, 1 + 0.22 * sin((p[1] + p[2] + x * (i % 2 ? 1 : -1)) * 1500) * k - 0.25 * (1 - k)); S.rough = mix(S.rough, 0.9, k); S.coat *= 1 - k; }
      // The bow.
      const b = v - 0.945; for (const s of [-1, 1]) { const r = abs(hypot((x - s * 0.013) / 1.35, b * 0.24 - 0.002) - 0.0072); if (r < 0.0026) { set(S, lin(0xb8a070)); S.rough = 0.9; S.coat = 0; S.high += 0.0035; } }
    }
    if (v > 0.93) seam(S, (v - 0.935) * 0.25, t * 0.05, { thread: 0xc8a467, rows: [0], line: false, step: 0.0075, fat: 0.0013 });
    // Mud from below.
    const m = fbm(p[0] * 40 + 5, p[1] * 40, p[2] * 40, 4), low = smooth(0.06, 0.018, p[1] + m * 0.05); blend(S, MUD, low * 0.7); S.coat *= 1 - low * 0.8; S.rough = mix(S.rough, 0.95, low);
  } };
// The sole: around the foot (u) from the middle below (v 0) out to its edge and up. Blocks of tread, a pale welt with stitches on top.
const outline = (t) => { const s = sin(t), c = cos(t), z = c > 0 ? 0.142 * c ** 0.74 : -0.147 * abs(c) ** 0.76, q = z / 0.147, w = 0.0572 - 0.0135 * hill(q + 0.22, 0, 0.38) - 0.0085 * smooth(-0.3, -0.9, q); return [0.0945 + w * Math.sign(s) * abs(s) ** 0.78 - 0.0035 * smooth(0.3, 1, q), 0.046 + z]; };
const soleAt = (u, v) => {
  const t = ang(u), [x, z] = outline(t), cx = 0.0945, cz = 0.046, heel = smooth(0.012, 0.0, z) * smooth(-0.2, 0.0, 0), lug = smooth(-0.25, 0.25, sin(t * 21)), P = [[0, 0, 0.004], [0.3, 0.86, 0.002], [0.42, 0.98, 0.001], [0.55, 1.01, 0.006], [0.72, 1.005, 0.019], [0.8, 1.035, 0.0215], [0.92, 1.03, 0.0275], [1, 0.9, 0.0295]];
  let i = 0; while (i < P.length - 2 && v > P[i + 1][0]) i++; const f = (v - P[i][0]) / (P[i + 1][0] - P[i][0]), r = mix(P[i][1], P[i + 1][1], f), y = mix(P[i][2], P[i + 1][2], f), cut = 0.04 * (1 - lug) * smooth(0.25, 0.4, v) * smooth(0.76, 0.7, v);
  return [cx + (x - cx) * (r - cut), y + 0.003 * (1 - lug) * smooth(0.45, 0.3, v) * smooth(0.1, 0.3, v), cz + (z - cz) * (r - cut * 0.5)];
};
const sole = { id: "boot-sole", for: "feet:boots", grid: { u: 22, v: [0, 0.36, 0.55, 0.76, 0.86, 1] }, size: [512, 96], ring: true, sides: true, bones: bonesFoot, at: soleAt, near: 0.004,
  shade(S, p, n, u, v) {
    const t = ang(u), welt = v > 0.785, m = fbm(p[0] * 40, p[1] * 40, p[2] * 40, 4), s = t * 0.13;
    if (welt) { leather(S, p, { hex: 0x8a6238, pale: 0xcda56c, shine: 0.3 }); seam(S, (v - 0.89) * 0.05, s, { thread: 0xe0c48a, rows: [0], line: false, step: 0.0078, fat: 0.0015, deep: 0.0005 }); dim(S, 1 - 0.55 * hill(v - 0.785, 0, 0.018)); } else { set(S, lin(0x24211e)); dim(S, 1 + m * 0.4); blend(S, lin(0x6a645a), S.worn * 0.6); S.rough = 0.8; S.bump = (a, b, c) => noise(a * 260, b * 260, c * 260); S.amp = 0.0005; if (n[1] < -0.6) dim(S, 0.7 + 0.5 * (sin(p[2] * 420) > 0 ? 1 : 0.2)); }
    blend(S, MUD, clamp((welt ? 0.3 : 0.62) * smooth(-0.15, 0.4, m)) ); S.coat *= 0.6;
  } };
// The sock: thick grey wool, turned over the edge of the boot.
const sock = { id: "boot-sock", for: "feet:boots", grid: [14, 5], size: [208, 64], ring: true, sides: true, bones: (u, v, p) => bonesLeg(p),
  at(u, v, o) { const t = ang(u), [r, y] = [[0.02, 0.196], [0.0245, 0.2045], [0.0235, 0.218], [0.0175, 0.2275], [0.0085, 0.2255], [0.002, 0.212]].reduce((a, q, i, l) => { const k = v * 5, f = max(0, 1 - abs(k - i)); return [a[0] + q[0] * f, a[1] + q[1] * f]; }, [0, 0]), rib = 0.0012 * sin(t * 26) * smooth(0, 0.2, v) * smooth(1, 0.7, v); return legAt(u, legV(y + 0.004 * sin(t * 2 + 0.6)), r + rib + 0.0015 * around(t, y, 3), o); },
  shade(S, p, n, u, v) { const t = ang(u), r = sin(t * 26), k = abs((((v * 9 + r * 0.25) % 1) + 1) % 1 - 0.5) * 2; set(S, lin(0xb9ab8c)); dim(S, 1 + 0.16 * r - 0.22 * smooth(0.75, 1, k) + 0.2 * fbm(p[0] * 60, p[1] * 60, p[2] * 60, 3)); const b = abs(v - 0.36); if (b < 0.075) blend(S, lin(0x8a3a2c), 0.85); blend(S, MUD, 0.35 * smooth(0, 0.4, fbm(p[0] * 30, p[1] * 30, p[2] * 30, 3))); S.rough = 0.95; S.high += 0.0008 * (1 - smooth(0.6, 1, k)); } };

export const PIECES = [neck, arm, leg, toes, back, ...digits, shirt, shirtSleeve, shortsSeat, shortsLeg, jacket, jacketSleeve, pocketBig, pocketChest, collar, jeansSeat, jeansLeg, belt, buckle, boot, sole, sock];
