// The dead, as they get up: thin, bent forward, the jaw hanging, claws for hands. The same joints as the man in man.js, only everything on them is
// leaner. Everything here is painted bright and grey, the game gives every piece its colour (tint): so one shirt is a hundred shirts. What a
// cage is: cage.js. Who wears what: crowdkinds.js. Slots: skin (dead or living), body, legs, feet, head, hair, hands.
import { clamp, mix, smooth } from "../tracer.js";
import { blot, eight, half, over, point, stroke } from "./cage.js";
import { bonesArm, bonesFoot, bonesHand, bonesHead, bonesLeg, bonesPants, bonesTrunk, foot, tube } from "./man.js";

const { abs, cos, sin } = Math;
const flat = (l) => l.map((r) => eight(r)), mirror = (rows) => rows.map((r) => r.map(([x, y, z]) => [-x, y, z])), left = (f) => ([x, y, z]) => f([-x, y, z]);
// Her measures against his: narrower in the shoulders and the waist.
const HER = [[0, 0.94], [0.9, 1.02], [1.0, 1.02], [1.1, 0.88], [1.25, 0.86], [1.45, 0.84], [1.52, 0.9], [1.8, 0.95]];
const thin = (rows) => rows.map((r) => r.map(([x, y, z]) => { let i = 0; while (i < HER.length - 2 && y > HER[i + 1][0]) i++; const [a, b] = [HER[i], HER[i + 1]], k = mix(a[1], b[1], clamp((y - a[0]) / (b[0] - a[0]))); return [x * k, y, z * mix(1, k, 0.5)]; }));
export const both = (rows) => (lady) => (lady ? thin(rows) : rows);

// ---------- skin ----------
// Stains like those of old fruit: a few large ones, no two of them alike. The colour of the skin comes from the game.
const PALE = [0.9, 0.9, 0.88], STAIN = [0.6, 0.52, 0.5], WOUND = [0.42, 0.1, 0.08], BONE = [1, 0.98, 0.9];
const spots = (p, seed) => { let v = 0; for (let i = 0; i < 9; i++) { const a = i * 2.4 + seed, y = (i * 0.618 + seed * 0.37) % 1; v = Math.max(v, blot(p, [sin(a) * 0.13, 0.1 + y * 1.6, cos(a) * 0.1], [0.07 + (i % 3) * 0.03, 0.05 + (i % 4) * 0.03, 0.09])); } return v; };
const skin = (p, more = 0, seed = 1) => over(PALE, STAIN, clamp(0.55 * spots(p, seed) + more));

// ---------- the trunk ----------
// From the hips to the neck, seven points from the middle in front round to the middle at the back. The belly is hollow, the ribs end in an
// edge above it, the back is round and the neck leans forward.
const TRUNK = [
  [0.955, [[0, 0.062], [0.05, 0.058], [0.092, 0.034], [0.104, -0.004], [0.09, -0.044], [0.045, -0.068], [0, -0.066]]],
  [1.012, [[0, 0.074], [0.058, 0.09], [0.12, 0.06], [0.138, 0], [0.12, -0.054], [0.052, -0.084], [0, -0.078]]],
  [1.1, [[0, 0.05], [0.045, 0.056], [0.09, 0.042], [0.108, 0.002], [0.097, -0.048], [0.046, -0.08], [0, -0.072]]],
  [1.19, [[0, 0.062], [0.05, 0.074], [0.104, 0.06], [0.128, 0.006], [0.118, -0.06], [0.056, -0.106], [0, -0.098]]],
  [1.23, [[0, 0.102, 1.278], [0.054, 0.116, 1.246], [0.12, 0.09, 1.218], [0.148, 0.01], [0.138, -0.066], [0.062, -0.122], [0, -0.114]]],
  [1.33, [[0, 0.116], [0.058, 0.13], [0.126, 0.104], [0.163, 0.014], [0.153, -0.074], [0.068, -0.142], [0, -0.136]]],
  [1.42, [[0, 0.112], [0.057, 0.118], [0.128, 0.09], [0.174, 0.016], [0.16, -0.066], [0.07, -0.138], [0, -0.138]]],
  [1.475, [[0, 0.09], [0.05, 0.092], [0.108, 0.068], [0.146, 0.016], [0.134, -0.05], [0.064, -0.11], [0, -0.114]]],
  [1.508, [[0, 0.082], [0.036, 0.078], [0.066, 0.054], [0.084, 0.018], [0.078, -0.026], [0.042, -0.064], [0, -0.07]]],
  [1.545, [[0, 0.086], [0.028, 0.081], [0.046, 0.058], [0.054, 0.028], [0.049, -0.006], [0.028, -0.03], [0, -0.036]]],
  [1.6, [[0, 0.084], [0.026, 0.08], [0.044, 0.058], [0.05, 0.03], [0.047, -0.004], [0.028, -0.026], [0, -0.032]]],
];
const trunkPaint = ({ p }) => {
  const [x, y, z] = p, X = abs(x), q = [X, y, z], front = smooth(0, 0.05, z), back = smooth(0, -0.05, z);
  let d = 0;
  // Four ribs on each side, the breastbone, the spine.
  for (let i = 0; i < 4; i++) d = Math.max(d, 0.7 * front * stroke(q, [[0.024, 1.3 + i * 0.034, 0.12], [0.085, 1.285 + i * 0.034, 0.115], [0.15, 1.262 + i * 0.036, 0.04]], 0.0095));
  d = Math.max(d, 0.6 * front * stroke(q, [[0, 1.44, 0.1], [0, 1.29, 0.11]], 0.012), 0.8 * back * stroke(q, [[0, 1.47, -0.12], [0, 1.0, -0.08]], 0.014), 0.5 * back * stroke(q, [[0.05, 1.27, -0.12], [0.12, 1.3, -0.1], [0.14, 1.41, -0.07]], 0.016), 0.55 * front * stroke(q, [[0.02, 1.468, 0.09], [0.1, 1.478, 0.066]], 0.012));
  // One of the wounds is old: dark in the middle, no blood runs any more.
  return over(skin(p, 0.7 * d, 1), WOUND, 0.95 * blot(p, [0.075, 1.18, 0.07], [0.05, 0.065, 0.08]));
};

// ---------- arms, hands ----------
const ARM = [
  [1.02, 0.212, 0.004, 0.028, 0.032, 0.033, 0.03], [1.085, 0.212, -0.002, 0.029, 0.034, 0.029, 0.041], [1.14, 0.212, 0, 0.029, 0.032, 0.036, 0.034], [1.26, 0.212, 0.001, 0.034, 0.039, 0.044, 0.043], [1.35, 0.212, 0.002, 0.044, 0.054, 0.054, 0.052], [1.41, 0.203, 0.003, 0.046, 0.049, 0.052, 0.05],
];
const FOREARM = [[0.806, 0.212, 0.008, 0.017, 0.018, 0.021, 0.021], [0.86, 0.212, 0.007, 0.019, 0.02, 0.024, 0.023], [0.95, 0.212, 0.005, 0.027, 0.03, 0.032, 0.029], [1.022, 0.212, 0.004, 0.029, 0.033, 0.034, 0.031]];
const armPaint = ({ p }) => skin(p, 0.5 * stroke([abs(p[0]) - 0.212, p[1], p[2]], [[0.02, 1.25, 0.03], [0.012, 1.0, 0.03], [0, 0.84, 0.02]], 0.01) + 0.4 * smooth(0.9, 0.8, p[1]), 3);
// The palm, and what grows out of it: three fingers and a thumb, long, bent, with a dark end.
const PALM = [[0.744, 0.21, 0.018, 0.013, 0.011, 0.034, 0.032], [0.776, 0.213, 0.014, 0.017, 0.015, 0.037, 0.034], [0.822, 0.212, 0.008, 0.015, 0.016, 0.022, 0.022]];
const finger = ([x, z, dx, dz, l, r]) => { const at = (t, y, k, f) => { const X = x + dx * t, Z = z + dz * t + f; return [[X - r * k, y, Z], [X, y + r * 0.4 * k, Z + r * k], [X + r * k, y, Z], [X, y - r * 0.4 * k, Z - r * k]]; }; return [at(0, 0.752, 1.05, 0), at(0.55, 0.752 - l * 0.5, 0.95, 0.012), at(0.8, 0.752 - l * 0.82, 0.62, 0.004), point(4, [x + dx * 0.72, 0.752 - l, z + dz * 0.72 - 0.012])]; };
const FINGERS = [[0.208, 0.046, -0.004, 0.026, 0.108, 0.0105], [0.21, 0.018, 0.002, 0.004, 0.122, 0.0115], [0.211, -0.01, 0.004, -0.022, 0.108, 0.0105]], THUMB = [[0.196, 0.046, -0.024, 0.036, 0.086, 0.011]];
const clawPaint = ({ p, v }) => over(skin(p, 0.35, 5), [0.24, 0.2, 0.18], smooth(0.62, 0.74, v));
const mitts = [
  { id: "palm", size: [60, 40], rows: () => flat(PALM), paint: ({ p }) => skin(p, 0.3, 5) },
  ...[...FINGERS, ...THUMB].map((f, i) => ({ id: "finger" + i, size: [28, 44], rows: () => finger(f), paint: clawPaint })),
].map((p) => ({ ...p, for: "hands:claw", sides: true, soft: 0.25, bones: bonesHand, tint: "skin" }));

// ---------- legs, feet ----------
const LEG = [[0.075, 0.095, -0.004, 0.026, 0.027, 0.03, 0.031], [0.18, 0.095, -0.004, 0.028, 0.03, 0.034, 0.036], [0.31, 0.095, -0.003, 0.038, 0.041, 0.038, 0.056], [0.42, 0.095, 0.002, 0.037, 0.039, 0.046, 0.044], [0.48, 0.095, 0.005, 0.042, 0.044, 0.056, 0.044], [0.54, 0.095, 0.001, 0.041, 0.044, 0.052, 0.046], [0.66, 0.097, 0, 0.052, 0.058, 0.064, 0.06], [0.76, 0.098, -0.002, 0.052, 0.058, 0.062, 0.06], [0.79, 0.098, -0.003, 0.038, 0.044, 0.046, 0.046]];
const legPaint = ({ p }) => skin(p, 0.4 * stroke([abs(p[0]) - 0.095, p[1], p[2]], [[0, 0.42, 0.045], [0.004, 0.12, 0.034]], 0.012) + 0.35 * smooth(0.18, 0.06, p[1]), 7);
const TOES = 0.14, splay = (rows) => rows.map((r) => r.map(([x, y, z]) => { const X = x - 0.095, c = cos(TOES), s = sin(TOES); return [0.095 + X * c + z * s, y, z * c - X * s]; }));
const FOOT = [[0.198, 0.103, 0.018, 0.022, 0.014], [0.17, 0.103, 0.036, 0.038, 0.03], [0.1, 0.1, 0.037, 0.039, 0.056], [0.036, 0.096, 0.032, 0.034, 0.098], [-0.03, 0.095, 0.03, 0.031, 0.116], [-0.06, 0.095, 0.02, 0.022, 0.07]];
const SHOE = [[0.216, 0.104, 0.026, 0.03, 0.036], [0.19, 0.104, 0.043, 0.046, 0.05], [0.11, 0.1, 0.044, 0.046, 0.074], [0.04, 0.096, 0.041, 0.043, 0.122], [-0.036, 0.095, 0.039, 0.041, 0.128], [-0.076, 0.095, 0.027, 0.029, 0.09]];

// ---------- the head ----------
// Down to the upper teeth. Hollow cheeks, deep sockets below a heavy brow.
const HEAD = [
  [1.586, [[0, 0.13], [0.023, 0.126], [0.047, 0.1], [0.059, 0.054], [0.059, 0.004], [0.04, -0.04], [0, -0.05]]],
  [1.612, [[0, 0.136], [0.025, 0.129], [0.045, 0.094], [0.058, 0.05], [0.063, 0.002], [0.045, -0.05], [0, -0.064]]],
  [1.642, [[0, 0.132], [0.026, 0.129], [0.063, 0.107], [0.075, 0.058], [0.072, 0], [0.053, -0.06], [0, -0.078]]],
  [1.662, [[0, 0.123], [0.033, 0.1], [0.058, 0.094], [0.071, 0.052], [0.074, -0.003], [0.056, -0.063], [0, -0.082]]],
  [1.686, [[0, 0.139], [0.031, 0.139], [0.064, 0.109], [0.074, 0.052], [0.075, -0.006], [0.057, -0.063], [0, -0.082]]],
  [1.716, [[0, 0.13], [0.03, 0.125], [0.059, 0.097], [0.071, 0.046], [0.074, -0.008], [0.055, -0.06], [0, -0.078]]],
  [1.747, [[0, 0.103], [0.028, 0.098], [0.05, 0.072], [0.061, 0.032], [0.062, -0.012], [0.046, -0.052], [0, -0.066]]],
  [1.765, [[0, 0.06], [0.02, 0.056], [0.035, 0.037], [0.041, 0.014], [0.041, -0.012], [0.029, -0.036], [0, -0.044]]],
];
const headPaint = ({ p }) => {
  const [x, y, z] = p, X = abs(x), front = smooth(0.03, 0.06, z);
  return over(skin(p, front * (0.75 * blot([X, y, 0], [0.056, 1.614, 0], [0.026, 0.024, 1]) + 0.4 * stroke([X, y, 0], [[0, 1.715, 0], [0.04, 1.712, 0]], 0.006)), 2), [0.14, 0.09, 0.09], front * 0.92 * blot([X, y, 0], [0.036, 1.662, 0], [0.028, 0.019, 1]));
};
// The jaw hangs from both ears: one bow from there to the chin, square like a beam. Behind it the dark, before it teeth.
const JAW = [[0.062, 1.62, 0.016, 0.006, 0.014], [0.055, 1.566, 0.05, 0.0085, 0.016], [0.035, 1.533, 0.096, 0.01, 0.015], [0, 1.526, 0.117, 0.01, 0.016]];
const bow = JAW.map(([x, y, z, r, h], i) => { const out = i === 3 ? [0, 1] : [0.8, 0.6]; return [[x - out[0] * r, y + h, z - out[1] * r], [x + out[0] * r, y + h, z + out[1] * r], [x + out[0] * r * 0.8, y - h, z + out[1] * r * 0.6], [x - out[0] * r, y - h, z - out[1] * r]]; });
const teeth = (y0, long, l) => { const n = l.length; return [l.map(([x, z]) => [x, y0, z]), l.map(([x, z], i) => [x, y0 + long * (i % 2 ? 1 : 0.25) * (i === 3 ? 0.4 : 1), z + (i % 2 ? 0.002 : 0)])].map((r) => r.slice(0, n)); };
const ROW = [-0.044, -0.034, -0.0245, -0.015, -0.005, 0.005, 0.015, 0.0245, 0.034, 0.044].map((x) => [x, 0.131 - x * x * 14]);
const face = [
  { id: "skull", size: [180, 150], soft: 0.3, rows: () => [point(12, [0, 1.588, 0.03]), ...HEAD.map(([y, q]) => half(y, q)), point(12, [0, 1.773, 0.01])], paint: headPaint, tint: "skin", reach: 0.06 },
  { id: "jaw", sides: true, size: [40, 60], soft: 0.15, rows: () => bow, paint: ({ p }) => skin(p, 0.35, 4), tint: "skin", away: [0, 1.56, 0.05] },
  { id: "throat", ring: false, size: [40, 40], soft: 0, away: [0, 1.56, 0], rows: () => [[[-0.036, 1.532, 0.086], [0, 1.526, 0.104], [0.036, 1.532, 0.086]], [[-0.053, 1.572, 0.066], [0, 1.566, 0.098], [0.053, 1.572, 0.066]], [[-0.052, 1.604, 0.082], [0, 1.6, 0.116], [0.052, 1.604, 0.082]]], paint: () => [0.2, 0.05, 0.05] },
  { id: "teeth-up", ring: false, size: [70, 14], soft: 0, away: [0, 1.58, 0], rows: () => teeth(1.592, -0.021, ROW), paint: () => BONE, tint: "bone" },
  { id: "teeth-low", ring: false, size: [60, 14], soft: 0, away: [0, 1.55, 0], rows: () => teeth(1.538, 0.017, ROW.slice(1, 9).map(([x, z]) => [x * 0.92, z - 0.013])), paint: () => BONE, tint: "bone" },
  { id: "snout", ring: false, size: [28, 36], soft: 0.1, away: [0, 1.64, 0], rows: () => [[1.616, 0.013, 0.132, 0.139], [1.627, 0.016, 0.13, 0.152], [1.664, 0.01, 0.121, 0.137], [1.684, 0.009, 0.136, 0.141]].map(([y, w, a, b]) => [[-w, y, a], [0, y, b], [w, y, a]]), paint: ({ v }) => skin([0.2, 0.2, 0.2], 0.55 * smooth(0.35, 0, v), 2), tint: "skin" },
  { id: "eye", sides: true, ring: false, size: [16, 12], soft: 0, away: [0.03, 1.66, 0], rows: () => [[[0.026, 1.655, 0.1155], [0.037, 1.6535, 0.1145], [0.048, 1.6565, 0.1075]], [[0.024, 1.664, 0.1155], [0.037, 1.6685, 0.115], [0.05, 1.666, 0.107]]], paint: () => [1, 1, 1], tint: "eyes" },
  { id: "auricle", sides: true, size: [24, 28], soft: 0.2, rows: () => [[1.632, 0.082, 0.004], [1.648, 0.09, 0.012], [1.672, 0.094, 0.012], [1.684, 0.084, 0.004]].map(([y, x, d]) => [[0.068, y, -d], [0.07, y, d], [x, y, d * 0.4 - 0.004], [x, y, -d * 0.8 - 0.006]]), paint: ({ p }) => skin(p, 0.3, 6), tint: "skin" },
].map((p) => ({ for: "skin:dead", bones: bonesHead, reach: 0.05, ...p }));

// ---------- hair ----------
// What is left of it: a cap with an edge in rags. Every second corner of the lowest row hangs down.
const hairPaint = ({ n, i, j }) => { const v = 0.74 + 0.22 * smooth(-0.2, 0.9, n[1]) + ((((i * 7 + j * 13) % 5) / 4) - 0.5) * 0.14; return [v, v, v]; };
const rough = (i) => [0.4, 1, 0.1, 0.75, 0.3, 0.95, 0.2, 0.85, 0.5, 1, 0.15, 0.7][i % 12];
const crown = (low, d, rag) => { const l = Math.hypot; const out = ([x, z], k) => { const v = l(x, z - 0.02) || 1; return [x + (x / v) * k, z + ((z - 0.02) / v) * k]; }, rows = [[...HEAD[4][1]], [...HEAD[5][1]], [...HEAD[6][1]], [...HEAD[7][1]]], ys = [1.69, 1.722, 1.756, 1.777];
  return [low.map(([x, y, z], i) => [x, y - rag * rough(i), z]), ...rows.map((r, j) => half(ys[j], r.map((q) => out(q, d * (j === 3 ? 0.6 : 1))))), point(12, [0, 1.786 + d * 0.3, 0.006])]; };
const NAPE = half(1.7, [[0, 0.136, 1.722], [0.032, 0.131, 1.72], [0.064, 0.106, 1.7], [0.079, 0.05, 1.668], [0.081, -0.008, 1.64], [0.062, -0.068, 1.61], [0, -0.088, 1.6]]), LONG = half(1.7, [[0, 0.136, 1.728], [0.034, 0.133, 1.722], [0.072, 0.108, 1.68], [0.094, 0.054, 1.54], [0.1, -0.012, 1.47], [0.074, -0.082, 1.44], [0, -0.108, 1.43]]);
const locks = [
  { id: "locks-short", for: ["hair:short&head:none"], size: [110, 80], rows: () => crown(NAPE, 0.007, 0.03), away: [0, 1.7, 0.02] },
  { id: "locks-long", for: ["hair:long&head:none"], size: [120, 130], rows: () => { const r = crown(LONG, 0.012, 0.09), mid = LONG.map(([x, y, z]) => [x * 0.98, Math.max(y, mix(y, 1.7, 0.55)), z * 0.98]); return [r[0], mid, ...r.slice(1)]; }, away: [0, 1.66, 0.02] },
  // Three strands over a bald head.
  ...[[-0.034, 0.1, 0.1], [0.012, 0.07, -0.3], [0.04, -0.06, 0.4]].map(([x, z, a], i) => ({ id: "strand" + i, for: "hair:strands&head:none", size: [20, 50], rows: () => [[1.758, -0.01, 0.012], [1.775, 0.018, 0.014], [1.742, 0.05, 0.011], [1.682, 0.064, 0.005]].map(([y, o, w]) => { const X = x + sin(a + 1.2) * o * 1.1, Z = z * 0.4 + cos(a + 1.2) * o * 1.2; return [[X - w, y, Z], [X, y + 0.006, Z + 0.006], [X + w, y, Z], [X, y - 0.006, Z - 0.006]]; }) })),
].map((p) => ({ soft: 0.1, bones: bonesHead, paint: hairPaint, tint: "hair", reach: 0.05, ...p }));

// ---------- clothes ----------
// Bright grey cloth: the seams are lines, the edges are rags. What has been a hem hangs in points, every one of another length.
const CLOTH = [0.93, 0.93, 0.92], SEAM = [0.6, 0.6, 0.6], OLD = [0.52, 0.42, 0.38];
const rag = (r, long, seed = 0) => r.map(([x, y, z], i) => [x, y - long * rough(i + seed), z]);
const cloth = (p, more = 0, blood = 0) => over(over(over(CLOTH, SEAM, more), OLD, 0.7 * blot(p, [0.1, 1.0, 0.1], [0.12, 0.09, 0.2]) + 0.45 * smooth(0.5, 0.1, p[1])), [0.36, 0.07, 0.06], blood);
// A shirt that has become too large for him.
const SHIRT = [
  rag(half(0.93, [[0, 0.106], [0.06, 0.112], [0.124, 0.082], [0.152, 0.004], [0.132, -0.07], [0.06, -0.106], [0, -0.1]]), 0.075),
  half(1.0, [[0, 0.1], [0.06, 0.108], [0.124, 0.08], [0.15, 0.004], [0.13, -0.068], [0.06, -0.106], [0, -0.1]]),
  half(1.07, [[0, 0.092], [0.056, 0.098], [0.114, 0.074], [0.138, 0.004], [0.122, -0.066], [0.058, -0.106], [0, -0.1]]),
  half(1.19, [[0, 0.112], [0.058, 0.122], [0.126, 0.092], [0.152, 0.008], [0.14, -0.072], [0.064, -0.126], [0, -0.12]]),
  half(1.32, [[0, 0.13], [0.062, 0.144], [0.134, 0.114], [0.172, 0.014], [0.162, -0.084], [0.072, -0.154], [0, -0.15]]),
  half(1.42, [[0, 0.122], [0.06, 0.13], [0.134, 0.1], [0.182, 0.016], [0.17, -0.074], [0.074, -0.15], [0, -0.15]]),
  half(1.478, [[0, 0.1], [0.052, 0.102], [0.114, 0.076], [0.153, 0.016], [0.142, -0.056], [0.068, -0.12], [0, -0.124]]),
  half(1.516, [[0, 0.092, 1.5], [0.042, 0.088, 1.508], [0.072, 0.058], [0.09, 0.018], [0.082, -0.034], [0.046, -0.076], [0, -0.082]]),
];
const shirtPaint = ({ p }) => cloth(p, 0.7 * smooth(0, 0.05, p[2]) * stroke([p[0], p[1], 0], [[0.008, 1.48, 0], [0.004, 0.9, 0]], 0.005), 0.92 * blot(p, [-0.05, 1.3, 0.13], [0.08, 0.13, 0.12]));
const SLEEVE = [
  [0.838, 0.212, 0.007, 0.034, 0.036, 0.038, 0.036], [0.93, 0.212, 0.005, 0.038, 0.042, 0.045, 0.041], [1.04, 0.212, 0.002, 0.042, 0.047, 0.047, 0.046], [1.086, 0.212, -0.001, 0.039, 0.045, 0.041, 0.054], [1.13, 0.212, 0, 0.042, 0.047, 0.05, 0.047], [1.26, 0.212, 0.001, 0.046, 0.051, 0.056, 0.055], [1.355, 0.212, 0.002, 0.056, 0.064, 0.065, 0.063], [1.42, 0.2, 0.003, 0.052, 0.055, 0.058, 0.056],
];
const cap = (rows, x = 0.112, y = 1.476) => [...rows, point(8, [x, y, 0])];
// The other sleeve ends above the elbow.
const STUMP = (() => { const r = flat(SLEEVE.slice(4)); return [rag(r[0], 0.055, 3), ...cap(r)]; })();
const PANTS = [
  tube(0.6, [0.092, -0.082], [[0.036, -0.03], [0.036, 0.03]], [0.092, 0.084], [[0.124, 0.07], [0.156, 0.03], [0.156, -0.032], [0.124, -0.07]]),
  tube(0.75, [0.05, -0.09], [[0.014, -0.036], [0.014, 0.034]], [0.05, 0.092], [[0.112, 0.094], [0.166, 0.044], [0.166, -0.046], [0.112, -0.096]]),
  tube(0.82, [-0.002, -0.088], [[0.0005, -0.04], [0.0005, 0.035]], [-0.002, 0.094], [[0.1, 0.095], [0.162, 0.044], [0.162, -0.048], [0.1, -0.106]]),
  tube(0.91, [-0.003, -0.104], [[0, -0.04], [0, 0.035]], [-0.003, 0.1], [[0.094, 0.095], [0.152, 0.04], [0.152, -0.048], [0.094, -0.108]]),
  tube(1.0, [-0.003, -0.088], [[0, -0.04], [0, 0.035]], [-0.003, 0.092], [[0.086, 0.09], [0.134, 0.042], [0.134, -0.044], [0.086, -0.09]]),
];
const SHIN = [
  tube(0.095, [0.095, -0.06], [[0.05, -0.02], [0.05, 0.022]], [0.095, 0.05], [[0.12, 0.046], [0.144, 0.02], [0.144, -0.024], [0.12, -0.052]]),
  tube(0.3, [0.095, -0.074], [[0.044, -0.024], [0.044, 0.022]], [0.095, 0.056], [[0.124, 0.05], [0.15, 0.022], [0.15, -0.03], [0.124, -0.064]]),
  tube(0.42, [0.095, -0.062], [[0.044, -0.022], [0.044, 0.026]], [0.095, 0.064], [[0.124, 0.056], [0.15, 0.024], [0.15, -0.026], [0.124, -0.052]]),
  tube(0.475, [0.095, -0.058], [[0.044, -0.02], [0.044, 0.03]], [0.095, 0.076], [[0.126, 0.064], [0.152, 0.028], [0.152, -0.024], [0.126, -0.05]]),
];
const pantsPaint = ({ p }) => cloth(p, 0.6 * stroke([abs(p[0]), p[1], abs(p[2])], [[0.155, 0.98, 0], [0.156, 0.1, 0]], 0.006) + 0.5 * stroke([abs(p[0]), p[1], 0], [[0, 0.985, 0], [0.14, 0.985, 0]], 0.005) + 0.5 * smooth(0.02, 0, abs(p[0])) * smooth(0.8, 0.84, p[1]));
const clothes = [
  { id: "shirt", for: "body:shirt", size: [150, 130], soft: 0.35, rows: both(SHIRT), bones: bonesTrunk, paint: shirtPaint, tint: "body" },
  { id: "shirt-sleeve", for: "body:shirt", size: [70, 130], soft: 0.3, rows: both(mirror([rag(flat(SLEEVE)[0], 0.03), ...cap(flat(SLEEVE)).slice(1)])), bones: left(bonesArm), paint: ({ p }) => cloth(p, 0.4 * smooth(0.012, 0, abs(p[1] - 0.86))), tint: "body" },
  { id: "shirt-stump", for: "body:shirt", size: [70, 80], soft: 0.3, rows: both(STUMP), bones: bonesArm, paint: ({ p }) => cloth(p), tint: "body" },
  { id: "pants", for: "legs:pants", sides: true, size: [100, 90], soft: 0.3, rows: both(PANTS), bones: bonesPants, paint: pantsPaint, tint: "legs" },
  { id: "pants-long", for: "legs:pants", size: [80, 110], soft: 0.3, rows: both(mirror([rag(SHIN[0], 0.03, 2), ...SHIN.slice(1), PANTS[0]])), bones: left(bonesPants), paint: pantsPaint, tint: "legs" },
  { id: "pants-torn", for: "legs:pants", size: [80, 60], soft: 0.3, rows: both([rag(SHIN[1], 0.1, 5), ...SHIN.slice(2), PANTS[0]]), bones: bonesPants, paint: pantsPaint, tint: "legs" },
  // One shoe is enough.
  ...["shoe-left", "shoe-right"].map((id, i) => ({ id, for: i ? "feet:shoes" : ["feet:shoes", "feet:shoe"], size: [70, 70], soft: 0.2, rows: () => { const r = splay([...SHOE.map((v) => foot(v)), point(8, [0.095, 0.04, -0.082])]); return i ? r : mirror(r); }, bones: bonesFoot, paint: ({ p }) => over(cloth([0, 1, 0], 0.5 * stroke([0, p[1], p[2]], [[0, 0.07, 0.14], [0, 0.1, 0.07]], 0.006)), [0.2, 0.19, 0.18], smooth(0.026, 0.02, p[1])), tint: "feet" })),
];

const body = [
  { id: "ribs", for: "body:none", size: [150, 130], soft: 0.35, rows: both(TRUNK.map(([y, r]) => half(y, r))), bones: bonesTrunk, paint: trunkPaint, tint: "skin" },
  { id: "gullet", for: ["body:shirt"], size: [60, 40], soft: 0.35, rows: both(TRUNK.slice(6).map(([y, r]) => half(y, r))), bones: bonesTrunk, paint: trunkPaint, tint: "skin" },
  { id: "bare-arm", for: "body:none", sides: true, size: [60, 90], soft: 0.3, rows: both([...flat(ARM), point(8, [0.112, 1.462, 0.004])]), bones: bonesArm, paint: armPaint, tint: "skin" },
  { id: "bare-forearm", for: ["skin:dead"], sides: true, size: [60, 70], soft: 0.3, rows: both([...flat(FOREARM), ...flat(ARM.slice(1, 3))]), bones: bonesArm, paint: armPaint, tint: "skin" },
  { id: "bare-leg", for: "legs:none", sides: true, size: [70, 150], soft: 0.3, rows: both(flat(LEG)), bones: bonesLeg, paint: legPaint, tint: "skin" },
  // Below torn trousers.
  { id: "bare-shin", for: ["legs:pants"], size: [60, 80], soft: 0.3, rows: both(flat(LEG.slice(0, 5))), bones: bonesLeg, paint: legPaint, tint: "skin" },
  ...["bare-foot-left", "bare-foot-right"].map((id, i) => ({ id, for: i ? ["feet:none", "feet:shoe"] : ["feet:none"], size: [60, 60], soft: 0.25, rows: () => { const r = splay([...FOOT.map((v) => foot(v)), point(8, [0.095, 0.03, -0.068])]); return i ? r : mirror(r); }, bones: bonesFoot, paint: ({ p }) => skin(p, 0.3 + 0.4 * smooth(0.012, 0, p[1]), 8), tint: "skin" })),
];

export const PIECES = [...body, ...mitts, ...face, ...locks, ...clothes].map((p) => ({ deep: 0.75, ...p }));
