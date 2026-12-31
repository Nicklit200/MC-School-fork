// What he is made of below the head and what he wears every day, as pieces for people.js: skin and hands, the shirt and the shorts he
// wakes up in, the field jacket, the jeans and the boots. The bare form of the body is in form.js.
import { clamp, fbm, lin, mix, noise, smooth } from "../tracer.js";
import { blend, set } from "../surfaces.js";
import { TAU, armAt, armV, band, bonesArm, bonesFoot, bonesHand, bonesLeg, bonesTorso, edges, finger, foot, footAt, hill, legAt, legV, lift, limb, loft, normalOf, palm, patch, seatAt, seatV, shank, torsoAt, torsoV, trunk } from "./form.js";

const { PI, abs, atan2, cos, exp, floor, hypot, max, min, sin, sqrt } = Math;
// The angle around a body: 0 in front, a quarter of the way to +x.
const ang = (u) => (u - 0.5) * TAU, wrap = (t) => t - TAU * Math.round(t / TAU), span = (a, b, n) => Array.from({ length: n + 1 }, (_, i) => a + ((b - a) * i) / n);
const tone = (S, c, t) => { t = clamp(t); S.r *= 1 + (c[0] - 1) * t; S.g *= 1 + (c[1] - 1) * t; S.b *= 1 + (c[2] - 1) * t; }, dim = (S, k) => { S.r *= k; S.g *= k; S.b *= k; };

// ---------------------------------------------------------------- cloth
// Folds: ridges that begin and end by chance. a: along them, b: across, in metres; wide: from one to the next.
const folds = (a, b, wide, seed, long = 3.2) => { const n = noise(a / (wide * long) + seed, b / wide + 0.7 * noise(a / (wide * 2.3) + 5, b / (wide * 2.6), seed + 7), seed * 1.7), r = max(0, 1 - abs(n) * 2.7); return r * r * 0.75 + n * 0.55; };
// Cloth goes straight over the hollows of the body, see form.js.
const OVER = [{ lady: 0, cloth: 1 }, { lady: 1, cloth: 1 }], over = (o) => OVER[o?.lady ? 1 : 0];
// Large and slow: how cloth hangs.
const hang = (x, y, z, seed = 0) => fbm(x * 9 + seed, y * 6, z * 9, 2);
const DUST = lin(0x8d8066), SOOT = lin(0x14100c), MUD = lin(0x5a4630);
// The look of woven stuff: faded in some places, rubbed pale where it stands out, dirt in the folds and lower down. pale: its colour where
// it is worn; grain: how much the threads can be told apart; dusty: how much of the ground is on it; twill: slanted lines.
function cloth(S, p, u, { hex, pale, deep = null, fade = 0.2, worn = 0.7, grain = 0.12, dusty = 0.25, twill = 0, thick = 0.0005, seed = 0 }) {
  const [x, y, z] = p, slow = fbm(x * 6 + seed, y * 6, z * 6, 4), mid = fbm(x * 26, y * 26 + seed, z * 26, 3), fine = noise(x * 310, y * 310, z * 310) + 0.6 * noise(x * 170 + 9, y * 170, z * 170);
  set(S, lin(hex));
  dim(S, 1 + slow * fade * 1.3 + mid * fade * 0.7 + fine * grain);
  if (deep) blend(S, lin(deep), clamp(-slow * 0.8 + 0.1 - mid * 0.4));
  // The threads on top of every ridge have lost their colour.
  blend(S, lin(pale), clamp(S.worn * worn * (0.75 + mid * 0.9) + smooth(0.25, 0.7, slow + mid * 0.5) * 0.3 * worn));
  blend(S, DUST, dusty * smooth(0.05, 0.6, slow * 0.6 - mid * 0.5 + 0.1) * 0.8);
  tone(S, [0.42, 0.36, 0.3], S.deep * 0.75);
  S.rough = 0.93; S.coat = 0;
  const way = twill ? (atan2(x, z) * 0.1 * twill + y) * 900 : 0;
  S.bump = twill ? (a, b, c) => sin((atan2(a, c) * 0.1 * twill + b) * 900) * 0.5 + noise(a * 260, b * 260, c * 260) * 0.7 : (a, b, c) => noise(a * 300, b * 300, c * 300) + 0.5 * noise(a * 150, b * 150, c * 150);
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
  at(u, v, o) { const y = mix(1.385, 1.496, v), k = smooth(1.455, 1.496, y); return torsoAt(u, torsoV(y), -0.001 - 0.024 * k, o); },
  shade(S, p, n, u) { skin(S, p, n, { red: 0.22 * smooth(0.5, 1.4, abs(ang(u))) + 0.1, dirt: 0.45, sweat: 0.25 }); tone(S, [1.0, 0.8, 0.7], 0.3); } };
const arm = { id: "arm", for: "body:none", tint: "skin", grid: { u: 12, v: [0, 0.07, 0.16, 0.25, 0.32, 0.38, 0.44, 0.52, 0.62, 0.74, 0.88, 1] }, size: [208, 256], ring: true, sides: true, bones: (u, v, p) => bonesArm(p),
  at: (u, v, o) => armAt(u, armV(mix(0.852, 1.235, v)), 0, o),
  shade(S, p, n, u, v) {
    const t = ang(u), y = p[1];
    skin(S, p, n, { red: 0.5 * hill(y - 1.082, abs(t) - PI, 0.03, 0.6), vein: 0.6 * smooth(1.06, 0.95, y) * smooth(0.4, -0.6, cos(t - 2.6)), hair: 0.5 * smooth(1.08, 1.02, y) * smooth(-0.2, 0.6, sin(t) - cos(t) * 0.3), dirt: 0.35 + 0.25 * smooth(0.98, 0.88, y) });
    // The crook of the arm: two fine lines.
    for (const q of [1.083, 1.092]) { const d = y - q - 0.006 * cos(t * 2), k = hill(d, t, 0.0015, 0.9); dim(S, 1 - 0.3 * k); S.high -= k * 0.0008; }
  } };
const leg = { id: "leg", for: "legs:none", tint: "skin", grid: { u: 14, v: [0, 0.07, 0.15, 0.24, 0.33, 0.42, 0.5, 0.56, 0.61, 0.66, 0.71, 0.77, 0.86, 1] }, size: [256, 416], ring: true, sides: true, bones: (u, v, p) => bonesLeg(p),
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
const neckline = (t) => mix(1.472, 1.431, smooth(-0.55, 0.95, cos(t)) ** 1.3);
const shirtY = (u, v) => mix(0.872, neckline(ang(u)), v);
export const shirtPuff = (u, y) => {
  const t = ang(u), x = 0.17 * sin(t), c = cos(t), side = abs(sin(t)), s = t * 0.15;
  let h = 0.009 + 0.004 * smooth(1.2, 1.0, y) + 0.011 * smooth(1.0, 0.9, y) + 0.003 * hang(x, y, c * 0.1, 3);
  // It bunches up in the waist, is drawn from the arm pits over the chest, and hangs down from the breast.
  h += 0.0046 * folds(s, y + 0.12 * abs(x) * (c > 0 ? 1 : -1), 0.03, 11) * hill(y - 0.985, 0, 0.07) * (0.55 + 0.45 * side);
  h += 0.004 * folds((abs(x) + y) * 0.7, (y - abs(x) * 0.9) * 0.75, 0.026, 23 + (x > 0 ? 4 : 0)) * hill(abs(x) - 0.13, y - 1.28, 0.05, 0.075);
  h += 0.0032 * folds(y, s + 0.1 * (y - 1.1) * Math.sign(x), 0.034, 37, 4) * smooth(1.26, 1.12, y) * smooth(0.93, 1.02, y);
  return h;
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
const shirtSleeve = { id: "shirt-sleeve", for: "body:none", grid: { u: 14, v: [0, 0.03, 0.14, 0.27, 0.39, 0.48, 0.56, 0.64, 0.72, 0.8, 0.88, 1] }, size: [272, 192], ring: true, sides: true, bones: (u, v, p) => bonesArm(p),
  at(u, v, o) {
    const h = mix(1.158, 1.45, v), t = ang(u), low = smooth(0.022, 0, v), s = t * 0.06, inner = smooth(0.2, -0.9, sin(t));
    let k = 0.0115 + 0.006 * smooth(0.5, 0, v) + 0.0025 * hang(s * 4, h, t, 9);
    k += 0.0042 * folds(s + h * 0.4, h * 0.8 + s * 0.75, 0.024, 51) * (0.35 + 0.65 * inner) * smooth(0, 0.12, v) * smooth(1, 0.7, v);
    return armAt(u, armV(h), k * (1 - smooth(0.72, 0.95, v) * 0.45) * (1 - low) - 0.003 * low, o);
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
const shortsLeg = { id: "shorts-leg", for: "legs:none", grid: { u: 16, v: [0, 0.03, 0.13, 0.26, 0.39, 0.52, 0.65, 0.78, 0.9, 1] }, size: [352, 256], ring: true, sides: true, bones: (u, v, p) => bonesLeg(p),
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

export const PIECES = [neck, arm, leg, toes, back, ...digits, shirt, shirtSleeve, shortsSeat, shortsLeg];
