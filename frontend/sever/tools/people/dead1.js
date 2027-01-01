// What the common dead wear: whoever lived here before. One wardrobe for all of them: a jacket, a coat, a skirt, a cap are made once and painted
// bright and grey, the colours come from crowd1.js. The body below all of it: dead.js. Garments are words of the slot body and have the colour
// body, what lies on top of them (vest, apron, bag ...) has a slot and a colour of its own.
import { clamp, mix, smooth } from "../tracer.js";
import { blot, eight, half, over, point } from "./cage.js";
import { PIECES as DEAD, both } from "./dead.js";
import { bonesArm, bonesHead, bonesLeg, bonesPants, bonesTrunk } from "./man.js";

const { PI, abs, cos, floor, hypot, sin } = Math, D = PI / 180;
const made = (id) => DEAD.find((p) => p.id === id), flat = (l) => l.map((r) => eight(r)), mirror = (rows) => rows.map((r) => r.map(([x, y, z]) => [-x, y, z]));
const only = (name) => () => [[name, 1]], left = (f) => ([x, y, z]) => f([-x, y, z]);

// ---------- what is there already ----------
// Skin that looks out of what is made here: the pieces of dead.js are worn with these words as well. All words and names here are its own, the
// other files of pieces have others: one that means two things would put two hats on one head.
const also = (id, ...on) => { const p = made(id); p.for = [...[p.for].flat(), ...on]; };
also("ribs", "chest:bare"); also("bare-arm", "arms:whole");
// Below long sleeves nobody sees his arms: hands without them.
for (const id of ["palm", "finger0", "finger1", "finger2", "finger3"]) also(id, "hands:sleeved");
made("bare-forearm").for = ["skin:dead&hands:claw"];

const looksOut = [
  // Above a collar, below a short sleeve, below a skirt: no more of him than one sees.
  { ...made("gullet"), id: "neck", for: "neck:bare", size: [60, 30], rows: both(made("gullet").rows(0).slice(1)) },
  { ...made("bare-arm"), id: "arm-low", for: "arms:half", size: [50, 40], rows: both([...made("bare-arm").rows(0).slice(0, 4)]) },
  { ...made("bare-leg"), id: "leg-low", for: ["legs:skirt", "legs:short"], size: [60, 110], rows: both([...made("bare-leg").rows(0).slice(0, 7)]) },
];

// ---------- where something lies ----------
// A place on a cage: u counts its columns (0 is the middle of a back, 6 the middle in front, 9 the side of +x), y is how high, d how far above it.
const lay = (R, u, y, d = 0) => {
  const W = R[0].length, line = (i) => { const k = ((i % W) + W) % W; let j = 0; while (j < R.length - 2 && y > R[j + 1][k][1]) j++; const a = R[j][k], b = R[j + 1][k], t = clamp((y - a[1]) / (b[1] - a[1] || 1), -0.6, 1.6); return [mix(a[0], b[0], t), mix(a[2], b[2], t)]; };
  const all = R[0].map((_, i) => line(i)), cx = all.reduce((s, p) => s + p[0], 0) / W, cz = all.reduce((s, p) => s + p[1], 0) / W, i = floor(u), a = line(i), b = line(i + 1), x = mix(a[0], b[0], u - i), z = mix(a[1], b[1], u - i), l = hypot(x - cx, z - cz) || 1;
  return [x + ((x - cx) / l) * d, y, z + ((z - cz) / l) * d];
};
// Something that lies flat on it: rows of [y, its columns, how far above], and an edge that goes down to the cloth all around.
const slab = (R, rows, d, sink = -0.004) => { const H = rows.length, W = rows[0][1].length, near = (v, n) => clamp(v, 0, n - 1); return Array.from({ length: H + 2 }, (_, j) => Array.from({ length: W + 2 }, (_, i) => { const [y, us, e = d] = rows[near(j - 1, H)], k = near(i - 1, W); return lay(R, us[k], y, j && i && j <= H && i <= W ? e[k] ?? e : sink); })); };
// A band all around it, from y0 to y1, each of them a height or one for every column.
const girdle = (R, y0, y1, d, sink = -0.004) => [[y0, sink], [y0, d], [y1, d], [y1, sink]].map(([y, e]) => R[0].map((_, i) => lay(R, i, y[i] ?? y, e)));
// A ribbon along places [u, y] of it, so wide, upright or lying.
const ribbon = (R, l, w, d, down = false) => [-1, 1].map((s) => l.map(([u, y, e = d]) => (down ? lay(R, u + s * w, y, e) : lay(R, u, y + s * w, e))));

// The same over a shoulder: up the front at the columns u, over the ridge x wide beside the neck, and down the back: at the heights y.
const across = (R, front, rear, x, w, d) => [-1, 1].map((s) => [...front.map(([u, y]) => lay(R, u + s * (w / 0.066), y, d)), [x + s * w, 1.497 - s * 0.004, 0.084 + d], [x + s * w, 1.524 - s * 0.006 + d * 0.6, 0.016], [x + s * w, 1.507 - s * 0.004, -0.054 - d], ...rear.map(([u, y]) => lay(R, u - s * (w / 0.066), y, d))]);

// ---------- whom it follows ----------
// What hangs down over his legs goes with them, each side with its own leg and the middle with both: so no step cuts through a skirt.
const bonesSkirt = ([x, y]) => { if (y > 0.985) return bonesTrunk([x, y]); const t = smooth(0.975, 0.78, y), k = smooth(0, 0.065, abs(x)); return abs(x) < 1e-6 ? [["hips", 1 - t], ["thigh", t / 2], ["thigh-", t / 2]] : [["hips", 1 - t * k], ["thigh", t * k]]; };

// ---------- paint ----------
const CLOTH = [0.93, 0.93, 0.92], OLD = [0.52, 0.42, 0.38], BLOOD = [0.34, 0.07, 0.06], DARK = [0.3, 0.28, 0.27];
// Dirt from the ground upwards, and where he has bled.
const wool = (p, dirt = 0, blood = 0) => over(over(CLOTH, OLD, clamp(0.45 * smooth(0.5, 0.1, p[1]) + dirt)), BLOOD, blood), plain = (v) => () => [v, v, v * 0.99];
const rough = (i) => [0.4, 1, 0.1, 0.75, 0.3, 0.95, 0.2, 0.85, 0.5, 1, 0.15, 0.7][i % 12], rag = (r, long, seed = 0) => r.map(([x, y, z], i) => [x, y - long * rough(i + seed), z]);

// ---------- jackets, closed ----------
// Cut for somebody who has eaten: it hangs straight down from his shoulders. Without anything on it a sweater, with a collar, a hood, bands or a
// belt everything else.
const TOP = [
  rag(half(0.905, [[0, 0.122], [0.062, 0.13], [0.136, 0.096], [0.17, 0.004], [0.148, -0.08], [0.064, -0.124], [0, -0.118]]), 0.03, 4),
  half(1.0, [[0, 0.112], [0.06, 0.12], [0.128, 0.09], [0.158, 0.004], [0.138, -0.075], [0.061, -0.118], [0, -0.112]]),
  half(1.14, [[0, 0.118], [0.061, 0.13], [0.132, 0.1], [0.16, 0.006], [0.144, -0.078], [0.065, -0.13], [0, -0.126]]),
  half(1.3, [[0, 0.142], [0.064, 0.156], [0.142, 0.122], [0.18, 0.014], [0.168, -0.09], [0.074, -0.164], [0, -0.162]]),
  half(1.42, [[0, 0.13], [0.062, 0.138], [0.14, 0.106], [0.19, 0.016], [0.177, -0.08], [0.076, -0.16], [0, -0.162]]),
  half(1.484, [[0, 0.106], [0.054, 0.108], [0.118, 0.08], [0.158, 0.016], [0.146, -0.058], [0.07, -0.126], [0, -0.132]]),
  half(1.52, [[0, 0.096, 1.502], [0.043, 0.092, 1.51], [0.074, 0.06], [0.092, 0.018], [0.084, -0.036], [0.047, -0.08], [0, -0.086]]),
];
const SLEEVE = flat([
  [0.822, 0.212, 0.007, 0.036, 0.038, 0.041, 0.039], [0.872, 0.212, 0.006, 0.042, 0.045, 0.049, 0.045], [1.035, 0.212, 0.002, 0.046, 0.052, 0.056, 0.05], [1.082, 0.212, -0.001, 0.042, 0.048, 0.044, 0.058], [1.128, 0.212, 0, 0.046, 0.051, 0.057, 0.051],
  [1.3, 0.212, 0.001, 0.053, 0.061, 0.066, 0.063], [1.376, 0.212, 0.002, 0.059, 0.07, 0.069, 0.067], [1.43, 0.197, 0.003, 0.055, 0.058, 0.061, 0.059],
]).concat([point(8, [0.108, 1.482, 0])]);
const SHORT = [rag(flat([[1.205, 0.212, 0.001, 0.056, 0.064, 0.068, 0.066]])[0], 0.035, 6), ...SLEEVE.slice(5)];
const wear = (...l) => l.map((k) => "body:" + k), LONG = wear("hoodie", "track", "uniform", "blouse", "work", "suit", "overcoat");
const jackets = [
  { id: "top", for: wear("hoodie", "track", "uniform", "blouse", "ward", "tee"), size: [140, 110], soft: 0.32, rows: both(TOP), bones: bonesSkirt, tint: "body", paint: ({ p }) => wool(p, 0.5 * blot(p, [0.1, 1.0, 0.1], [0.12, 0.1, 0.2]), 0.85 * blot(p, [-0.06, 1.33, 0.13], [0.07, 0.14, 0.12])) },
  { id: "sleeve", for: LONG, sides: true, size: [60, 110], soft: 0.28, rows: both(SLEEVE), bones: bonesArm, tint: "body", paint: ({ p, j }) => over(wool([0, 1, 0]), OLD, (j < 1 ? 0.45 : 0) + 0.3 * smooth(0.95, 0.85, p[1])) },
  { id: "sleeve-short", for: wear("ward", "tee", "rag"), sides: true, size: [60, 50], soft: 0.3, rows: both(SHORT), bones: bonesArm, tint: "body", paint: ({ p }) => wool(p) },
  // A collar that stands, open in front.
  { id: "collar-stand", for: wear("track", "uniform"), size: [90, 30], soft: 0.15, bones: bonesTrunk, tint: "trim", paint: plain(0.9), rows: both([half(1.5, [[0, 0.1, 1.478], [0.046, 0.1, 1.49], [0.08, 0.066, 1.5], [0.097, 0.018, 1.508], [0.089, -0.038, 1.51], [0.05, -0.084, 1.512], [0, -0.09, 1.513]]), half(1.55, [[0, 0.118, 1.5], [0.05, 0.116, 1.545], [0.085, 0.076, 1.556], [0.097, 0.018, 1.562], [0.088, -0.038, 1.566], [0.05, -0.084, 1.57], [0, -0.092, 1.572]]), half(1.54, [[0, 0.1, 1.496], [0.04, 0.1, 1.53], [0.066, 0.064], [0.074, 0.018], [0.068, -0.028], [0.038, -0.062], [0, -0.068]])]) },
  { id: "zip", for: wear("track", "hoodie"), ring: false, away: [0, 1.2, 0], size: [8, 60], soft: 0, bones: bonesSkirt, paint: () => [0.1, 0.1, 0.1], rows: both([0.9, 1.0, 1.14, 1.3, 1.42, 1.484].map((y) => [-0.006, 0.006].map((x) => [x, y, lay(TOP, 6, y, 0.003)[2]]))) },
  { id: "pocket", for: wear("hoodie"), ring: false, away: [0, 1, 0], size: [60, 30], soft: 0.1, bones: bonesSkirt, tint: "body", paint: plain(0.78), rows: both(slab(TOP, [[0.965, [4.6, 6, 7.4]], [1.03, [4.5, 6, 7.5]], [1.11, [5.05, 6, 6.95]]], 0.011)) },
];

// ---------- jackets and coats that are open ----------
// Six points from the edge in front to the middle of the back, and before them one on his side: from the edge the lining goes back to there, so
// nobody looks through between the jacket and him.
const open = (rows) => rows.map(([y, l, long = 0]) => { const r = [...l.slice(1).reverse().map(([x, z, h = y]) => [-x, h, z]), ...l.slice(1).map(([x, z, h = y]) => [x, h, z])], n = l.length - 1, back = l[n], mid = [0, back[2] ?? y, back[1]], lin = ([x, z, h = y], s) => [s * x, h, z]; return rag([lin(l[0], -1), ...l.slice(1, n).map((p) => lin(p, -1)), mid, ...l.slice(1, n).reverse().map((p) => lin(p, 1)), lin(l[0], 1)], long, 2); });
const OPEN = open([
  [0.9, [[0.11, 0.05], [0.096, 0.13], [0.146, 0.1], [0.184, 0.004], [0.16, -0.086], [0.07, -0.134], [0, -0.13]], 0.04],
  [1.03, [[0.1, 0.03], [0.09, 0.128], [0.138, 0.1], [0.172, 0.004], [0.151, -0.083], [0.068, -0.132], [0, -0.128]]],
  [1.16, [[0.1, 0.03], [0.08, 0.138], [0.138, 0.11], [0.172, 0.008], [0.155, -0.088], [0.07, -0.146], [0, -0.144]]],
  [1.3, [[0.1, 0.085], [0.07, 0.154], [0.142, 0.126], [0.186, 0.014], [0.174, -0.094], [0.076, -0.168], [0, -0.166]]],
  [1.42, [[0.06, 0.1], [0.062, 0.137], [0.14, 0.11], [0.192, 0.016], [0.179, -0.082], [0.078, -0.162], [0, -0.164]]],
  [1.486, [[0.045, 0.085], [0.054, 0.108], [0.118, 0.083], [0.16, 0.016], [0.148, -0.06], [0.071, -0.128], [0, -0.134]]],
  [1.536, [[0.046, 0.07], [0.06, 0.096], [0.086, 0.066], [0.098, 0.018], [0.09, -0.042], [0.051, -0.088], [0, -0.096]]],
]);
// The long part of a coat, a little wider than the jacket it hangs on.
const TAILS = open([
  [0.45, [[0.12, 0.07], [0.118, 0.158], [0.188, 0.122], [0.238, 0], [0.208, -0.116], [0.094, -0.186], [0, -0.18]], 0.05],
  [0.66, [[0.12, 0.07], [0.108, 0.152], [0.174, 0.118], [0.22, 0.002], [0.192, -0.106], [0.086, -0.168], [0, -0.164]]],
  [0.84, [[0.12, 0.065], [0.1, 0.144], [0.162, 0.11], [0.204, 0.004], [0.177, -0.098], [0.079, -0.152], [0, -0.148]]],
  [0.985, [[0.11, 0.05], [0.094, 0.134], [0.144, 0.104], [0.18, 0.004], [0.158, -0.088], [0.072, -0.137], [0, -0.133]]],
]);
const lining = ({ i, p }) => (i === 0 || i === 11 ? DARK : null) || wool(p, 0.5 * blot(p, [-0.12, 1.0, 0.1], [0.1, 0.1, 0.14]), 0.8 * blot(p, [0.12, 1.24, 0.12], [0.06, 0.1, 0.08]));
const SHIRT = made("shirt").rows(0);
const opened = [
  { id: "open", for: wear("work", "suit", "overcoat", "rag"), ring: false, away: [0, 1.2, 0], size: [140, 110], soft: 0.3, rows: both(OPEN), bones: bonesSkirt, tint: "body", paint: lining },
  { id: "tails", for: wear("overcoat"), ring: false, away: [0, 0.7, 0], size: [140, 80], soft: 0.3, rows: both(TAILS), bones: bonesSkirt, tint: "body", paint: lining },
  // Its inside, seen from in front behind his legs.
  { id: "tails-inside", for: wear("overcoat"), ring: false, away: [0, 0.7, -1], size: [40, 30], soft: 0.2, rows: both(TAILS.map((r) => [3, 4, 5, 6, 7, 8, 9].map((i) => { const [x, y, z] = r[i]; return [x * 0.94, y + 0.004, z * 0.93]; }))), bones: bonesSkirt, tint: "body", paint: plain(0.42), deep: 0.3 },
  { id: "lapel", for: wear("suit", "overcoat"), sides: true, ring: false, away: [0, 1.38, 0], size: [20, 50], soft: 0, bones: bonesTrunk, tint: "body", paint: plain(0.74), rows: both([[1.2, 0.078, 0.082], [1.35, 0.064, 0.118], [1.43, 0.058, 0.132], [1.455, 0.056, 0.1], [1.53, 0.056, 0.082]].map(([y, a, b]) => [[a - 0.004, y, lay(SHIRT, 7, y, 0.022)[2] + 0.006], [b, y + 0.006, lay(SHIRT, 7 + (b - 0.06) / 0.068, y, 0.022)[2]]])) },
  // Of the shirt below it only what one sees, its lowest row is in his trousers.
  { id: "front", for: wear("suit", "overcoat"), ring: false, away: [0, 1.2, -0.05], size: [70, 80], soft: 0.3, bones: bonesTrunk, tint: "under", paint: ({ p }) => wool(p, 0, 0.9 * blot(p, [0.03, 1.24, 0.13], [0.06, 0.13, 0.1])), rows: both([0.96, ...SHIRT.slice(1).map((r) => r[6][1])].map((y, j) => [3.4, 4, 5, 6, 7, 8, 8.6].map((u) => (j ? lay(SHIRT, u, Math.min(y, 1.5)) : lay(SHIRT, u, 0.97, -0.02))))) },
  { id: "tie", for: "tie:yes", ring: false, away: [0, 1.3, 0], size: [16, 60], soft: 0, bones: bonesTrunk, tint: "tie", paint: plain(0.92), rows: both([[1.1, 0.002, 0.03], [1.14, 0.03, 0.01], [1.3, 0.021, 0.006], [1.43, 0.014, 0], [1.455, 0.02, 0], [1.485, 0.018, 0]].map(([y, w, dx]) => [-1, 0, 1].map((s) => [dx * 1.6 + s * w, y, lay(SHIRT, 6, y, s ? 0.012 : 0.02)[2]]))) },
];

// ---------- skirts ----------
const SKIRT = [
  rag(half(0.55, [[0, 0.19], [0.09, 0.2], [0.194, 0.152], [0.238, 0.004], [0.21, -0.122], [0.092, -0.192], [0, -0.182]]), 0.07),
  half(0.7, [[0, 0.17], [0.082, 0.18], [0.176, 0.136], [0.216, 0.004], [0.19, -0.108], [0.083, -0.17], [0, -0.162]]),
  half(0.87, [[0, 0.148], [0.072, 0.157], [0.157, 0.118], [0.192, 0.004], [0.169, -0.094], [0.074, -0.148], [0, -0.141]]),
  half(0.99, [[0, 0.124], [0.063, 0.132], [0.137, 0.1], [0.169, 0.004], [0.148, -0.081], [0.066, -0.127], [0, -0.121]]),
  half(1.06, [[0, 0.113], [0.06, 0.121], [0.127, 0.093], [0.156, 0.005], [0.138, -0.076], [0.063, -0.122], [0, -0.117]]),
];
const skirts = [
  { id: "skirt", for: "legs:skirt", size: [120, 80], soft: 0.3, rows: both(SKIRT), bones: bonesSkirt, tint: "legs", paint: ({ p }) => wool(p, 0.4 * smooth(0.64, 0.5, p[1]), 0.7 * blot(p, [0.12, 0.72, 0.16], [0.1, 0.13, 0.12])) },
];

// ---------- belts, vests ----------
const belts = [
  { id: "waist-belt", for: "waist:belt", size: [90, 12], soft: 0.05, bones: bonesTrunk, tint: "belt", paint: plain(0.9), rows: both(girdle(TOP, 0.972, 1.018, 0.011)) },
  { id: "waist-clasp", for: "waist:belt", ring: false, away: [0, 1, 0], size: [12, 12], soft: 0, bones: bonesTrunk, tint: "metal", paint: plain(0.95), rows: both(slab(TOP, [[0.974, [5.62, 6.38]], [1.016, [5.62, 6.38]]], 0.019)) },
];
// Without sleeves: in front and behind it reaches up to the neck, at the sides it ends below the arm.
const EDGE = [1.45, 1.452, 1.42, 1.262, 1.385, 1.45, 1.446], brim = (i) => EDGE[i <= 6 ? 6 - i : i - 6], VEST = [[1.045, -0.004], [1.045, 0.02], [1.16, 0.021], [1.3, 0.022], [9, 0.016], [9, -0.006]].map(([y, d]) => TOP[0].map((_, i) => lay(TOP, i, Math.min(y, brim(i)), d)));
const vests = [
  { id: "vest-body", for: ["vest:plate", "vest:soft"], size: [140, 90], soft: 0.12, bones: bonesTrunk, tint: "vest", paint: ({ p, j }) => over(wool([0, 1, 0], 0.4 * smooth(1.14, 1.04, p[1])), DARK, j === 0 || j === 4 ? 0.5 : 0), rows: both(VEST) },
  { id: "vest-strap", for: ["vest:plate", "vest:soft"], sides: true, ring: false, away: [0.1, 1.4, 0], size: [16, 40], soft: 0, bones: bonesTrunk, tint: "vest", paint: plain(0.82), rows: both([[1.43, 0.16], [1.478, 0.116], [1.51, 0.06], [1.528, 0.006], [1.514, -0.05], [1.48, -0.118], [1.42, -0.176]].map(([y, z]) => [[0.064, y + 0.004, z], [0.108, y - 0.006, z]])) },
  { id: "pouches", for: "vest:plate", ring: false, away: [0, 1.1, 0], size: [90, 30], soft: 0, bones: bonesTrunk, tint: "pouch", paint: ({ v }) => over([0.92, 0.92, 0.9], [0.66, 0.66, 0.64], v > 0.62 ? 1 : 0), rows: both(slab(TOP, [1.062, 1.142, 1.16].map((y, k) => [y, [4.1, 5.3, 5.42, 6.58, 6.7, 7.9], k === 1 ? [0.056, 0.056, 0.022, 0.056, 0.056, 0.056].map((v, i) => (i === 2 || i === 3 ? 0.06 : v)) : 0.052]), 0.05)) },
  // What shines of it in the dark: a field on the chest and a broader one between the shoulders.
  { id: "patch", for: "vest:plate", ring: false, away: [0, 1.3, 0], size: [20, 10], soft: 0, bones: bonesTrunk, tint: "patch", paint: plain(1), deep: 0, rows: both(ribbon(VEST.slice(1, 5), [[4.3, 1.33], [5, 1.33], [5.6, 1.33]], 0.02, 0.006)) },
  { id: "patch-back", for: "vest:plate", ring: false, away: [0, 1.3, 0], size: [40, 12], soft: 0, bones: bonesTrunk, tint: "patch", paint: plain(1), deep: 0, rows: both(ribbon(VEST.slice(1, 5), [[-1.6, 1.36], [-1, 1.36], [0, 1.36], [1, 1.36], [1.6, 1.36]], 0.024, 0.006)) },
];

// ---------- dungarees ----------
const back = (x, y, u) => [x, y, lay(SHIRT, u, y, 0.012)[2]];
const bib = [
  // One corner has come off and hangs forward.
  { id: "bib", for: "bib:yes", ring: false, away: [0, 1.1, 0], size: [90, 60], soft: 0.12, bones: bonesTrunk, tint: "legs", paint: ({ p }) => wool(p, 0.35 * blot(p, [0.02, 1.08, 0.1], [0.1, 0.06, 0.1]), 0.6 * blot(p, [-0.05, 1.2, 0.12], [0.05, 0.08, 0.1])), rows: both(slab(SHIRT, [[0.975, [3.6, 5, 6, 7, 8.4]], [1.1, [3.9, 5, 6, 7, 8.1]], [1.3, [4.55, 5, 6, 7, 7.45]]], 0.013).map((r, j) => (j < 3 ? r : r.map(([x, y, z], i) => (i > 4 ? [x + 0.01, y - 0.07, z + 0.034] : i === 4 ? [x, y - 0.02, z + 0.012] : [x, y, z]))))) },
  { id: "bib-hips", for: "bib:yes", size: [90, 24], soft: 0.2, bones: bonesSkirt, tint: "legs", paint: ({ p, j }) => over(wool(p, 0.3 * blot(p, [-0.13, 0.9, 0.08], [0.07, 0.07, 0.1])), DARK, j ? 0.5 : 0), rows: both([[0.835, 0.026], [1.02, 0.014], [1.022, -0.004]].map(([y, d]) => SHIRT[1].map((_, i) => lay(SHIRT.slice(1), i, y < 0.9 && i % 6 === 0 ? y - 0.05 : y, d)))) },
  { id: "bib-strap", for: "bib:yes", ring: false, away: [-0.06, 1.35, 0], size: [80, 16], soft: 0, bones: bonesTrunk, tint: "legs", paint: plain(0.8), rows: both(mirror(across(SHIRT, [[7.4, 1.26], [7.42, 1.34], [7.35, 1.42], [7.3, 1.465]], [[-1.1, 1.44], [-0.7, 1.33], [-0.1, 1.2], [0.6, 1.1], [1.1, 1.02]], 0.092, 0.018, 0.01))) },
  { id: "bib-strap-loose", for: "bib:yes", ring: false, away: [0.06, 1.2, 0], size: [12, 50], soft: 0, bones: bonesTrunk, tint: "legs", paint: plain(0.8), rows: both([[0.066, 1.02, -1], [0.092, 1.1, -1.3], [0.1, 1.2, -1.5], [0.112, 1.12, -1.7], [0.13, 1.0, -2]].map(([x, y, u], i) => back(x, y, u).map((v, c) => (c === 2 ? v - (i > 2 ? 0.022 : 0) : v))).map(([x, y, z]) => [[x - 0.015, y, z], [x + 0.015, y, z]])) },
];

// ---------- trousers, shoes ----------
const PANTS = made("pants").rows(0), SHIN = mirror(made("pants-long").rows(0)), stripe = (R, ys, d) => ribbon(R, ys.map((y) => [5.5, y]), 0.34, d, true);
const legs = [
  // Two whole legs, for whoever has had boots on.
  { id: "pants-whole", for: "legs:whole", sides: true, size: [80, 90], soft: 0.3, rows: both(SHIN), bones: bonesPants, tint: "legs", paint: ({ p }) => wool(p) },
  { id: "pants-stripe", for: "stripe:yes", sides: true, ring: false, away: [0.095, 0.8, 0], size: [10, 50], soft: 0, rows: both(stripe(PANTS, [0.61, 0.75, 0.82, 0.91, 0.99], 0.004)), bones: bonesPants, tint: "trim", paint: plain(0.95) },
  { id: "pants-stripe-low", for: "stripe:yes", ring: false, away: [-0.095, 0.3, 0], size: [10, 50], soft: 0, rows: both(mirror(stripe(SHIN, [0.1, 0.3, 0.42, 0.475, 0.61], 0.004))), bones: left(bonesPants), tint: "trim", paint: plain(0.95) },
  { id: "sleeve-stripe", for: "stripe:yes", sides: true, ring: false, away: [0.212, 1.1, 0], size: [10, 60], soft: 0, rows: both(stripe(SLEEVE, [0.85, 1.035, 1.082, 1.128, 1.3, 1.376, 1.43], 0.004)), bones: bonesArm, tint: "trim", paint: plain(0.95) },
  { id: "shaft", for: "feet:shaft", sides: true, size: [60, 50], soft: 0.15, rows: both(flat([[0.09, 0.095, -0.004, 0.051, 0.055, 0.06, 0.068], [0.2, 0.095, -0.006, 0.057, 0.061, 0.066, 0.08], [0.285, 0.095, -0.008, 0.063, 0.068, 0.07, 0.088], [0.283, 0.095, -0.008, 0.05, 0.055, 0.056, 0.07]])), bones: bonesLeg, tint: "feet", paint: ({ j, p }) => over(wool(p), DARK, j > 1 ? 0.6 : 0) },
];
// The trousers of dead.js go with them from the knee upwards.
made("pants").for = ["legs:pants", "legs:whole"];

// ---------- on his head ----------
// Around it: how high in front and behind, how far to the side, to the front and to the back.
const TURN = [0, 30, 60, 90, 120, 150, 180].map((a) => a * D), lap = (front, rear, x, f, b) => half(front, TURN.map((a) => [sin(a) * x, cos(a) * (cos(a) > 0 ? f : b), mix(front, rear, (1 - cos(a)) / 2)]));
const askew = (rows, a) => rows.map((r) => r.map(([x, y, z]) => [x * cos(a) + (z - 0.02) * sin(a), y, 0.02 + (z - 0.02) * cos(a) - x * sin(a)]));
const head = (id, on, rows, tint, paint, more = {}) => ({ id, for: on, size: [90, 60], soft: 0.14, rows: () => rows, bones: bonesHead, tint, paint, reach: 0.05, ...more });
// Six points from deep inside over the rim to the middle of the back. Above his brow it closes and hangs forward: his face lies in the dark.
const HOOD = open([
  [1.46, [[0.03, 0.07], [0.056, 0.116], [0.112, 0.09], [0.158, 0.012], [0.122, -0.096], [0.06, -0.158], [0, -0.168]].map(([x, z], i) => [x, z, [1.48, 1.484, 1.468, 1.47, 1.452, 1.43, 1.415][i]])],
  [1.54, [[0.036, 0.06], [0.064, 0.118], [0.096, 0.08], [0.108, 0.01], [0.086, -0.078], [0.046, -0.122], [0, -0.132]]],
  [1.61, [[0.058, 0.05], [0.084, 0.112], [0.104, 0.066], [0.112, 0], [0.092, -0.08], [0.05, -0.122], [0, -0.134]]],
  [1.69, [[0.072, 0.05], [0.086, 0.134], [0.104, 0.076], [0.112, 0], [0.094, -0.086], [0.052, -0.132], [0, -0.146]]],
  [1.75, [[0.05, 0.09], [0.056, 0.164], [0.092, 0.09], [0.1, 0.002], [0.084, -0.08], [0.048, -0.128], [0, -0.148]]],
  [1.8, [[0.01, 0.1], [0.016, 0.176], [0.054, 0.096], [0.062, 0.004], [0.052, -0.062], [0.034, -0.1], [0, -0.136]].map(([x, z], i) => [x, z, [1.76, 1.772, 1.806, 1.812, 1.808, 1.798, 1.79][i]])],
  [1.82, [[0, 0.1, 1.76], [0, 0.178, 1.778], [0, 0.1, 1.826], [0, 0.01, 1.838], [0, -0.05, 1.832], [0, -0.09, 1.82], [0, -0.13, 1.802]]],
]);
const bonesHood = ([, y]) => { const t = smooth(1.48, 1.6, y); return [["torso", 1 - t], ["head", t]]; };
const CAP = [lap(1.708, 1.672, 0.08, 0.134, 0.084), lap(1.702, 1.666, 0.09, 0.147, 0.097), lap(1.75, 1.726, 0.091, 0.14, 0.098), lap(1.79, 1.782, 0.07, 0.102, 0.08), lap(1.811, 1.809, 0.034, 0.048, 0.042), point(12, [0, 1.817, 0.004])];
// The cap of an officer: a stiff band and above it a plate that stands out all around.
const PEAK = [lap(1.702, 1.672, 0.084, 0.136, 0.088), lap(1.7, 1.67, 0.091, 0.147, 0.097), lap(1.74, 1.716, 0.092, 0.146, 0.098), lap(1.79, 1.766, 0.128, 0.176, 0.132), lap(1.808, 1.782, 0.122, 0.166, 0.126), point(12, [0, 1.816, 0.014])];
const VISOR = [[[-0.084, 1.694, 0.052], [-0.054, 1.704, 0.118], [0, 1.708, 0.143], [0.054, 1.704, 0.118], [0.084, 1.694, 0.052]], [[-0.088, 1.67, 0.078], [-0.064, 1.68, 0.18], [0, 1.688, 0.22], [0.064, 1.68, 0.18], [0.088, 1.67, 0.078]]], visor = [...VISOR, ...VISOR.map((r) => r.map(([x, y, z]) => [x * 0.98, y - 0.009, z - 0.003])).reverse()];
// Straw: its brim is broken, one piece is gone and another one hangs down.
const RIM = [[0.225, -0.012], [0.232, -0.024], [0.225, 0.004], [0.235, 0.012], [0.246, -0.02], [0.228, -0.062], [0.215, -0.03], [0.14, 0.004], [0.232, 0.018], [0.246, 0.01], [0.236, -0.026], [0.222, -0.02]], brimmed = (dy) => RIM.map(([r, y], i) => { const a = (180 - 30 * i) * D; return [-sin(a) * r, 1.716 + y + dy, 0.022 + cos(a) * r]; });
const STRAW = [lap(1.712, 1.7, 0.082, 0.136, 0.086), brimmed(-0.006), brimmed(0.004), lap(1.724, 1.712, 0.094, 0.148, 0.1), lap(1.748, 1.736, 0.09, 0.14, 0.096), lap(1.806, 1.8, 0.07, 0.108, 0.074), lap(1.792, 1.794, 0.03, 0.05, 0.03), point(12, [0, 1.79, 0.01])];
const HELMET = [half(1.7, [[0, 0.13, 1.71], [0.05, 0.118, 1.702], [0.085, 0.06, 1.664], [0.095, 0, 1.646], [0.086, -0.055, 1.632], [0.05, -0.09, 1.624], [0, -0.098, 1.62]]), half(1.7, [[0, 0.162, 1.7], [0.06, 0.142, 1.694], [0.106, 0.068, 1.656], [0.117, 0, 1.638], [0.105, -0.064, 1.624], [0.06, -0.108, 1.616], [0, -0.12, 1.612]]), lap(1.752, 1.724, 0.11, 0.146, 0.116), lap(1.8, 1.79, 0.09, 0.114, 0.096), lap(1.828, 1.826, 0.046, 0.058, 0.05), point(12, [0, 1.837, 0.004])];
const heads = [
  head("hood-up", "head:hooded", HOOD, "body", ({ i, p }) => (i === 0 || i === 11 ? DARK.map((v) => v * 0.5) : wool(p, 0.4 * blot(p, [-0.08, 1.74, -0.06], [0.08, 0.07, 0.1]))), { ring: false, away: [0, 1.66, 0], size: [120, 90], bones: bonesHood, soft: 0.26 }),
  head("cap", "head:cap", askew(CAP, 0.3), "head", ({ p }) => wool([0, 1, 0], 0.5 * blot(p, [-0.05, 1.75, 0.08], [0.06, 0.05, 0.08]))),
  head("cap-visor", "head:cap", askew(visor, 0.3), "brim", ({ j }) => over(CLOTH, DARK, j ? 0.6 : 0), { ring: false, away: [0, 1.69, 0.1], size: [50, 30] }),
  head("peak", "head:peak", PEAK, "head", ({ j }) => (j < 2 ? [0.42, 0.42, 0.42] : j < 3 ? [0.8, 0.8, 0.8] : CLOTH)),
  head("peak-visor", "head:peak", visor, "brim", ({ j }) => over(CLOTH, DARK, j ? 0.6 : 0), { ring: false, away: [0, 1.69, 0.1], size: [50, 30] }),
  head("peak-badge", "head:peak", [[1.728, 0.014, 0.151], [1.752, 0.02, 0.158], [1.772, 0.012, 0.168]].map(([y, w, z]) => [[-w, y, z - 0.004], [0, y, z + 0.004], [w, y, z - 0.004]]), "metal", plain(1), { ring: false, away: [0, 1.74, 0], size: [10, 12], soft: 0, deep: 0 }),
  head("straw", "head:strawhat", STRAW, "head", ({ j, p }) => (j === 3 ? [0.42, 0.26, 0.2] : over([0.95, 0.94, 0.9], [0.62, 0.52, 0.4], j < 1 ? 0.8 : 0.5 * blot(p, [0.1, 1.72, -0.1], [0.12, 0.05, 0.1]))), { size: [120, 90], soft: 0.08 }),
  head("helmet", "head:helmet", HELMET, "head", ({ j }) => (j < 2 ? [0.6, 0.6, 0.6] : CLOTH), { size: [90, 70] }),
  head("helmet-band", "cover:yes", girdle(HELMET, HELMET[0].map((_, i) => 1.722 + 0.014 * cos((i / 6 - 1) * PI)), HELMET[0].map((_, i) => 1.75 + 0.014 * cos((i / 6 - 1) * PI)), 0.005), "trim", plain(1), { size: [90, 8], soft: 0, deep: 0.3 }),
  // A band of cloth over the hair.
  head("sweatband", "band:yes", girdle(made("locks-short").rows(0), 1.694, 1.73, 0.007), "trim", plain(0.95), { size: [90, 14], deep: 0.3 }),
];

// ---------- hair below a hat ----------
const UNDER = ["cap", "peak", "strawhat", "helmet", "hardhat"], below = (k) => UNDER.map((h) => "hair:" + k + "&head:" + h), lower = (id, top) => made(id).rows(0).slice(0, 3).map((r) => r.map(([x, y, z]) => [x * 0.97, Math.min(y, top), z > 0.07 ? Math.min(z, 0.1) : z * 0.97]));
const tufts = [
  { ...made("locks-short"), id: "tufts-short", for: below("short"), size: [90, 30], rows: () => lower("locks-short", 1.7) },
  { ...made("locks-long"), id: "tufts-long", for: below("long"), size: [90, 70], rows: () => lower("locks-long", 1.7) },
];

// ---------- a hard hat, ears, a mask ----------
const HARD = [lap(1.702, 1.69, 0.084, 0.138, 0.09), lap(1.694, 1.682, 0.114, 0.196, 0.114), lap(1.703, 1.691, 0.109, 0.188, 0.109), lap(1.708, 1.698, 0.095, 0.15, 0.1), lap(1.768, 1.758, 0.089, 0.13, 0.096), lap(1.808, 1.804, 0.06, 0.084, 0.064), point(12, [0, 1.821, 0.004])];
// Around a place, looking to dir: rows of [how far along it, how wide]. Six corners.
const plug = ([x, y, z], [a, b, c], l, n = 6) => l.map(([t, r]) => Array.from({ length: n }, (_, i) => { const w = (i / n) * 2 * PI, u = abs(b) > 0.9 ? [1, 0, 0] : [c / hypot(a, c), 0, -a / hypot(a, c)], v = [b * u[2] - c * u[1], c * u[0] - a * u[2], a * u[1] - b * u[0]]; return [x + a * t + (u[0] * cos(w) + v[0] * sin(w)) * r, y + b * t + (u[1] * cos(w) + v[1] * sin(w)) * r, z + c * t + (u[2] * cos(w) + v[2] * sin(w)) * r]; }));
// Half a face from the middle outwards, and the other half.
const face = (rows) => rows.map(([y, l]) => [...l.slice(1).reverse().map(([x, z, h = y]) => [-x, h, z]), ...l.map(([x, z, h = y]) => [x, h, z])]), slip = (rows, k) => rows.map((r) => r.map(([x, y, z]) => [x, y + x * k, z]));
const GAS = face([[1.5, [[0, 0.118], [0.034, 0.104], [0.056, 0.05]]], [1.54, [[0, 0.158], [0.046, 0.132], [0.074, 0.04]]], [1.62, [[0, 0.166], [0.054, 0.142], [0.086, 0.026]]], [1.668, [[0, 0.15], [0.058, 0.138], [0.088, 0.018]]], [1.718, [[0, 0.152], [0.054, 0.126], [0.084, 0.016]]], [1.72, [[0, 0.13], [0.05, 0.106], [0.07, 0.016]]]]), FILTER = [-0.5, -0.24, 0.834];
const SKULL = made("skull").rows(0), WOUND = Array.from({ length: 12 }, (_, i) => 1.696 - 0.036 * sin(((i - 1.5) / 6) * PI)), GAUZE = [0.86, 0.8, 0.68];
const masks = [
  head("hardhat", "head:hardhat", HARD, "head", ({ j, p }) => (j < 1 ? [0.4, 0.4, 0.4] : wool([0, 1, 0], 0.45 * blot(p, [0.06, 1.77, -0.05], [0.07, 0.05, 0.08])))),
  head("hardhat-ridge", "head:hardhat", [[1.728, 0.146], [1.784, 0.118], [1.828, 0.05], [1.834, 0], [1.816, -0.06], [1.754, -0.103]].map(([y, z]) => [-1, 0, 1].map((s) => [s * 0.017, y - abs(s) * 0.013, z])), "head", plain(1), { ring: false, away: [0, 1.7, 0], size: [16, 50], soft: 0 }),
  // Two cups, and the bow that holds them goes over the hat.
  head("ears", "ears:yes", plug([0.082, 1.66, 0.006], [1, 0, 0], [[0, 0.04], [0.03, 0.043], [0.05, 0.03], [0.052, 0]]), "ears", ({ j }) => plain(j ? 1 : 0.4)(), { sides: true, size: [30, 20], soft: 0 }),
  head("mask-cloth", "mask:cloth", slip(face([[1.506, [[0, 0.136], [0.03, 0.116], [0.05, 0.066]]], [1.556, [[0, 0.154], [0.044, 0.126], [0.068, 0.054]]], [1.618, [[0, 0.164], [0.046, 0.128], [0.077, 0.044]]], [1.65, [[0, 0.15], [0.04, 0.12], [0.078, 0.03, 1.656]]]]), 0.2), "mask", ({ p }) => over(CLOTH, BLOOD, 0.9 * blot(p, [0.012, 1.556, 0.15], [0.036, 0.034, 0.1])), { ring: false, away: [0, 1.58, 0], size: [60, 40], soft: 0.1 }),
  head("gasmask", "mask:gas", GAS, "mask", ({ j }) => (j > 3 ? [0.4, 0.4, 0.4] : CLOTH), { ring: false, away: [0, 1.6, -0.02], size: [70, 50], soft: 0.12 }),
  head("gasmask-rim", "mask:gas", plug([0.04, 1.664, 0.134], [0.35, 0, 0.937], [[0, 0.03], [0.018, 0.028], [0.018, 0.02]]), "metal", plain(0.7), { sides: true, size: [20, 8], soft: 0 }),
  head("gasmask-glass", "mask:gas", plug([0.04, 1.664, 0.134], [0.35, 0, 0.937], [[0.014, 0.021], [0.016, 0]]), "eyes", plain(0.8), { sides: true, size: [12, 8], soft: 0, deep: 0 }),
  head("gasmask-filter", "mask:gas", plug([-0.028, 1.552, 0.12], FILTER, [[0, 0.032], [0.05, 0.032], [0.05, 0.038], [0.094, 0.038], [0.094, 0]]), "metal", ({ j }) => plain([0.5, 0.5, 0.95, 0.35][j])(), { size: [30, 20], soft: 0 }),
  // Around the head and over one eye, and one end of it has come loose.
  head("bandage", "bandage:head", girdle(SKULL, WOUND.map((y) => y - 0.032), WOUND.map((y) => y + 0.03), 0.008), "gauze", ({ p }) => over(GAUZE, BLOOD, 0.95 * blot(p, [-0.045, 1.672, 0.12], [0.036, 0.03, 0.05])), { size: [100, 24], soft: 0.1 }),
  head("bandage-end", "bandage:head", [[1.69, 0.03, -0.094], [1.64, 0.044, -0.112], [1.57, 0.05, -0.12], [1.49, 0.072, -0.14]].map(([y, x, z]) => [[x - 0.016, y, z], [x + 0.016, y + 0.006, z]]), "gauze", () => GAUZE, { ring: false, away: [0.04, 1.6, 0], size: [12, 30], soft: 0 }),
  { id: "bandage-arm", for: "bandage:arm", size: [50, 40], soft: 0.1, bones: bonesArm, tint: "gauze", rows: both(flat([[0.846, 0.028], [0.852, 0.034], [0.91, 0.036], [0.914, 0.031], [0.97, 0.041], [1.03, 0.043], [1.034, 0.034]].map(([y, r]) => [y, 0.212, 0.005, r, r * 1.05, r * 1.08, r]))), paint: ({ p }) => over(GAUZE, BLOOD, 0.9 * blot(p, [0.23, 0.95, 0.04], [0.04, 0.05, 0.05])) },
  head("bun", "hair:bun&head:none", plug([0, 1.716, -0.066], [0, 0.3, -0.954], [[0, 0.022], [0.024, 0.04], [0.05, 0.036], [0.066, 0.014], [0.068, 0]]), "hair", ({ i }) => plain(0.76 + 0.1 * (i % 2))(), { size: [30, 20], soft: 0.1 }),
];
also("locks-short", "hair:bun&head:none");

// ---------- bands that shine ----------
// So low or so high around a jacket or a vest. On a vest two more go over the shoulders.
const loop = (R, y, h, d) => [y, y + h].map((v) => R[0].map((_, i) => lay(R, i, v, d))), glows = { soft: 0, tint: "bands", deep: 0, paint: plain(1) }, FIT = VEST.slice(1, 5);
const bands = [
  ...[1.075, 1.185].map((y, k) => ({ ...glows, id: "band-vest" + k, for: "vest:soft", size: [60, 8], bones: bonesTrunk, rows: both(loop(FIT, y, 0.045, 0.005)) })),
  ...[1.06, 1.2].map((y, k) => ({ ...glows, id: "band-coat" + k, for: "bands:yes", size: [60, 8], bones: bonesTrunk, rows: both(loop(TOP, y, 0.05, 0.004)) })),
  { ...glows, id: "band-sleeve", for: "bands:yes", sides: true, size: [40, 8], bones: bonesArm, rows: both(loop(SLEEVE, 1.19, 0.045, 0.003)) },
  { ...glows, id: "band-brace", for: "vest:soft", sides: true, ring: false, away: [0.1, 1.3, 0], size: [50, 8], bones: bonesTrunk, rows: both(across(FIT, [[7.3, 1.225], [7.3, 1.31], [7.3, 1.38], [7.3, 1.455]], [[-1.25, 1.44], [-1.25, 1.34], [-1.25, 1.225]], 0.087, 0.013, 0.007).map((r) => r.map(([x, y, z], k) => (k > 3 && k < 7 ? [x, y + 0.011, z + (k === 4 ? 0.018 : k === 6 ? -0.018 : 0)] : [x, y, z])))) },
];

// ---------- what they carried ----------
// A bag or a box of six corners around it, rows of [height, half of the width, from where to where it goes behind him].
const bagged = (rows, x = 0) => rows.map(([y, w, z0, z1, r = 0.03]) => [[x - w, y, z0], [x - w, y, z1 + r], [x - w + r, y, z1], [x + w - r, y, z1], [x + w, y, z1 + r], [x + w, y, z0]]), stiff = (...l) => () => l;
const box = ([x, y, z], [w, h, d]) => { const r = (v, k) => [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => [x + (a * w * k) / 2, v, z + (b * d * k) / 2]); return [point(4, [x, y - h / 2, z]), r(y - h / 2, 1), r(y + h / 2, 1), point(4, [x, y + h / 2, z])]; };
const SASH = [[0, 1.31], [1, 1.4], [2, 1.465], [3, 1.507], [4, 1.462], [5, 1.38], [6, 1.28], [7, 1.17], [8, 1.07], [9, 0.985], [10, 1.08], [11, 1.2]];
const things = [
  { id: "sash", for: "sash:yes", size: [60, 10], soft: 0, bones: bonesSkirt, tint: "sash", paint: plain(0.9), rows: both([-0.017, 0.017].map((h) => SASH.map(([u, y]) => lay(TOP, u, y + h, 0.01)))) },
  // It hangs at his side and swings with the leg below it.
  { id: "bag", for: "bag:yes", size: [50, 40], soft: 0.06, bones: stiff(["hips", 0.6], ["thigh", 0.4]), tint: "bag", paint: ({ j, v }) => over(CLOTH, DARK, j === 3 ? 0.35 : 0.3 * (1 - v)), rows: both([[0.77, 0.06, 0.03], [0.776, 0.1, 0.045], [0.87, 0.115, 0.05], [0.89, 0.12, 0.056], [0.965, 0.1, 0.046], [0.97, 0.04, 0.02]].map(([y, w, d]) => [[0.2 - d * 0.3, y, 0.02 - w], [0.2 + d, y, 0.02 - w * 0.9], [0.2 + d, y, 0.02 + w * 0.9], [0.2 - d * 0.3, y, 0.02 + w]])) },
  { id: "pack", for: "pack:yes", size: [90, 60], soft: 0.16, bones: only("torso"), tint: "pack", paint: ({ j, p }) => over(wool([0, 1, 0], 0.4 * smooth(1.16, 1.04, p[1])), DARK, j === 2 ? 0.4 : 0), rows: both([...bagged([[1.03, 0.1, -0.12, -0.2], [1.06, 0.135, -0.12, -0.262, 0.04], [1.25, 0.15, -0.14, -0.29, 0.045], [1.265, 0.145, -0.14, -0.275, 0.045], [1.4, 0.135, -0.14, -0.27, 0.045], [1.47, 0.1, -0.13, -0.215]]), point(6, [0, 1.48, -0.16])]) },
  { id: "pack-pocket", for: "pack:yes", size: [30, 20], soft: 0, bones: only("torso"), tint: "pack", paint: ({ v }) => plain(v > 0.7 ? 1 : 0.7)(), rows: both(bagged([[1.07, 0.085, -0.25, -0.318], [1.18, 0.092, -0.26, -0.328], [1.215, 0.08, -0.27, -0.31]]).concat([point(6, [0, 1.215, -0.28])])) },
  { id: "pack-strap", for: "pack:yes", sides: true, ring: false, away: [0.1, 1.3, 0], size: [60, 12], soft: 0, bones: bonesTrunk, tint: "sash", paint: plain(0.9), rows: both(across(TOP, [[8.1, 1.1], [7.85, 1.2], [7.6, 1.3], [7.5, 1.38], [7.4, 1.455]], [[-1.2, 1.42], [-1.2, 1.3]], 0.096, 0.019, 0.011)) },
  // A pillow for the neck, open in front.
  { id: "pillow", for: "pillow:yes", size: [90, 40], soft: 0.3, bones: only("torso"), tint: "pillow", paint: ({ p }) => wool([0, 1, 0], 0.4 * blot(p, [0.1, 1.54, 0.04], [0.06, 0.06, 0.08])), rows: () => { const l = [-146, -138, -104, -70, -35, 0, 35, 70, 104, 138, 146].map((a, i) => { const end = i < 1 || i > 9, x = sin(a * D), z = -cos(a * D), r = end ? 0 : i < 2 || i > 8 ? 0.9 : 1, m = [x * 0.1, 1.535 - z * 0.022, 0.012 + z * 0.09]; return Array.from({ length: 6 }, (_, k) => { const w = (k / 6) * 2 * PI + 0.52; return [m[0] + x * cos(w) * 0.043 * r, m[1] + sin(w) * 0.041 * r, m[2] + z * cos(w) * 0.043 * r]; }); }); return l; } },
  { id: "camera", for: "camera:yes", size: [24, 20], soft: 0, bones: bonesTrunk, paint: () => [0.1, 0.1, 0.11], rows: both(box([0.014, 1.185, 0.164], [0.11, 0.072, 0.05])) },
  { id: "camera-lens", for: "camera:yes", size: [24, 12], soft: 0, bones: bonesTrunk, paint: ({ j }) => (j < 2 ? [0.3, 0.32, 0.34] : [0.5, 0.68, 0.76]), rows: both(plug([0.014, 1.183, 0.186], [0.1, -0.1, 0.99], [[0, 0.029], [0.034, 0.026], [0.034, 0.019], [0.03, 0]])) },
  { id: "camera-strap", for: "camera:yes", ring: false, away: [0, 1.35, 0], size: [30, 20], soft: 0, bones: bonesTrunk, paint: () => [0.14, 0.12, 0.11], rows: both(ribbon(TOP, [[4.1, 1.49], [4.55, 1.42], [5.1, 1.32], [5.6, 1.22], [6.5, 1.22], [6.9, 1.32], [7.45, 1.42], [7.9, 1.49]], 0.007, 0.006)) },
];

// ---------- the butcher ----------
// A belly that hangs, in a shirt without sleeves.
const GUT = [
  half(0.93, [[0, 0.15], [0.072, 0.15], [0.136, 0.104], [0.164, 0.006], [0.142, -0.074], [0.062, -0.112], [0, -0.106]]), half(0.99, [[0, 0.19], [0.082, 0.184], [0.152, 0.124], [0.178, 0.01], [0.152, -0.076], [0.066, -0.118], [0, -0.112]]),
  half(1.09, [[0, 0.214], [0.09, 0.206], [0.16, 0.138], [0.184, 0.012], [0.158, -0.08], [0.068, -0.128], [0, -0.122]]), half(1.2, [[0, 0.19], [0.084, 0.19], [0.154, 0.132], [0.18, 0.012], [0.163, -0.086], [0.071, -0.144], [0, -0.14]]),
  ...[3, 4, 5, 6].map((j) => TOP[j]),
];
// It hangs from his neck over the belly and from there straight down: rows of [height, from the middle outwards].
const APRON = face([
  [0.46, [[0, 0.212], [0.1, 0.208], [0.206, 0.148]]], [0.66, [[0, 0.214], [0.1, 0.208], [0.204, 0.142]]], [0.86, [[0, 0.222], [0.1, 0.212], [0.2, 0.136]]], [1.0, [[0, 0.222], [0.096, 0.21], [0.19, 0.118]]], [1.09, [[0, 0.232], [0.094, 0.22], [0.182, 0.122]]], [1.22, [[0, 0.202], [0.086, 0.198], [0.148, 0.152]]], [1.37, [[0, 0.156], [0.066, 0.162], [0.088, 0.152]]],
]).map((r, j) => r.map(([x, y, z], i) => [x + (j < 1 ? 0.012 : 0), y - (j < 1 ? [0, 0.05, 0.02, 0.07, 0.03][i] : 0), z]));
// One sees it from behind as well, between his legs: the same points once more a little further back.
const twoSided = (rows, d) => { const r = rows.map((r) => [...r, ...r.slice().reverse().map(([x, y, z]) => [x * 0.97, y, z - d])]), top = r.at(-1); return [...r, top.map((_, i) => top[i < top.length / 2 ? i : top.length - 1 - i])]; };
const butcher = [
  { id: "gut", for: wear("gut"), size: [140, 110], soft: 0.34, rows: both(GUT), bones: bonesSkirt, tint: "body", paint: ({ p }) => wool(p, 0.5 * blot(p, [0.14, 1.3, 0.06], [0.08, 0.12, 0.12])) },
  { id: "apron", for: "apron:yes", size: [150, 120], soft: 0.1, bones: bonesSkirt, tint: "apron", rows: both(twoSided(APRON, 0.016)), paint: ({ p, i }) => i > 4 && i < 9 ? plain(0.6)() : over(wool(p, 0.35 * smooth(0.7, 0.46, p[1])), BLOOD, clamp(0.96 * blot(p, [0.05, 1.08, 0.2], [0.13, 0.2, 0.3]) + 0.9 * blot(p, [-0.1, 0.72, 0.2], [0.1, 0.15, 0.3]) + 0.8 * blot(p, [0.14, 0.56, 0.2], [0.08, 0.1, 0.3]))) },
  { id: "apron-string", for: "apron:yes", size: [60, 8], soft: 0, bones: bonesTrunk, tint: "apron", paint: plain(0.72), rows: both(loop(GUT, 1.03, 0.032, 0.006)) },
  { id: "apron-neck", for: "apron:yes", sides: true, ring: false, away: [0.06, 1.4, 0], size: [8, 30], soft: 0, bones: bonesTrunk, tint: "apron", paint: plain(0.72), rows: both([[0.078, 1.36, 0.16], [0.084, 1.43, 0.148], [0.09, 1.492, 0.106], [0.092, 1.526, 0.056], [0.09, 1.54, 0.008], [0.078, 1.538, -0.046], [0.044, 1.53, -0.086], [0, 1.526, -0.096]].map(([x, y, z]) => [[x - 0.011, y, z], [x + 0.011, y - 0.002, z]])) },
  // Somebody has fought back: his own cleaver, deep in the shoulder.
  { id: "cleaver", for: "cleaver:yes", size: [30, 40], soft: 0, bones: bonesTrunk, tint: "metal", paint: ({ j }) => plain([0.6, 0.9, 1][j] ?? 1)(), rows: () => [[0.118, 1.43, -0.02, 0.09], [0.17, 1.512, -0.03, 0.096], [0.232, 1.588, -0.042, 0.092]].map(([x, y, z, w]) => [[x - 0.006, y + 0.005, z - w], [x + 0.006, y - 0.005, z - w], [x + 0.006, y - 0.005, z + w], [x - 0.006, y + 0.005, z + w]]).concat([point(4, [0.233, 1.59, -0.042])]) },
  { id: "cleaver-grip", for: "cleaver:yes", size: [20, 30], soft: 0, bones: bonesTrunk, paint: () => [0.3, 0.18, 0.11], rows: () => plug([0.212, 1.562, -0.118], [0.12, 0.3, -0.946], [[0, 0.015], [0.03, 0.017], [0.16, 0.022], [0.165, 0]], 5) },
];

// ---------- who was the first ----------
const ARM = made("bare-arm").rows(0), LOWARM = made("bare-forearm").rows(0), LEG = made("bare-leg").rows(0), RIBS = made("ribs").rows(0);
// A vein: a narrow line along places of his skin, thin at its end. He shines from inside.
const vein = (R, l, w = 0.0065, d = 0.0035) => [-1, 1].map((s) => l.map(([u, y], i) => { const k = (w * (i === l.length - 1 ? 0.25 : i ? 1 : 0.6)) / hypot(...[0, 2].map((c) => lay(R, u + 0.5, y)[c] - lay(R, u - 0.5, y)[c])); return lay(R, u + s * k, y, d); })), shines = { ring: false, soft: 0, tint: "veins", deep: 0, paint: plain(1), size: [8, 30] };
const LINES = [["chest0", RIBS, [[7.1, 1.33], [6.6, 1.38], [6.75, 1.44], [6.4, 1.5], [6.9, 1.56]], bonesTrunk], ["chest1", RIBS, [[7.1, 1.33], [6.3, 1.29], [5.7, 1.32], [5.2, 1.4], [5.3, 1.47]], bonesTrunk], ["chest2", RIBS, [[7.1, 1.33], [7.3, 1.25], [6.7, 1.18], [6.9, 1.09], [6.5, 1.0]], bonesTrunk], ["chest3", RIBS, [[7.1, 1.33], [7.8, 1.37], [8.1, 1.44]], bonesTrunk], ["skull0", SKULL, [[9.6, 1.6], [9.2, 1.66], [8.6, 1.7], [8.9, 1.74], [8.2, 1.764]], bonesHead], ["skull1", SKULL, [[2.4, 1.6], [2.9, 1.67], [2.2, 1.72], [1.4, 1.755]], bonesHead]], LIMBS = [["arm", ARM, [[3.2, 1.36], [4.2, 1.26], [3.6, 1.17], [4.3, 1.08], [4, 1.04]], bonesArm], ["forearm", LOWARM, [[4, 1.1], [4.9, 1.0], [4.1, 0.93], [4.6, 0.86], [4.2, 0.82]], bonesArm], ["thigh", LEG, [[4, 0.7], [4.7, 0.6], [3.9, 0.52], [4.3, 0.42], [3.7, 0.3], [4.1, 0.2], [3.8, 0.1]], bonesLeg]];
const GROWN = [[-0.05, 0.095], [0.02, 0.138], [0.09, 0.142], [0.15, 0.112], [0.192, 0.058], [0.205, 0]], LUMPS = [1, 0.84, 1.08, 0.93, 1.1, 0.88, 1.04, 0.95];
const swollen = (more = 0) => { const at = [-0.15, 1.4, -0.03], R = plug(at, [-0.34, 0.9, -0.27], GROWN.map(([t, r]) => [t + more, r + more]), 8); return R.map((r, j) => { const c = r.reduce((q, v) => q.map((w, k) => w + v[k] / 8), [0, 0, 0]); return r.map((v, i) => v.map((w, k) => c[k] + (w - c[k]) * LUMPS[(i + j * 3) % 8])); }); };
const first = [
  ...LINES.map(([id, R, l, bones]) => ({ ...shines, id: "vein-" + id, for: "veins:yes", bones, away: [0, lay(R, 0, l[1][1])[1], 0.02], rows: both(vein(R, l, id.startsWith("skull") ? 0.005 : 0.0075)) })),
  ...LIMBS.map(([id, R, l, bones]) => ({ ...shines, id: "vein-" + id, for: "veins:yes", sides: true, bones, away: [id === "thigh" ? 0.095 : 0.212, l[1][1], 0], rows: both(vein(R, l, 0.006)) })),
  { ...shines, id: "vein-heart", for: "veins:yes", bones: bonesTrunk, away: [0, 1.33, 0], size: [20, 20], rows: both([[1.295, 7.0, 7.25], [1.32, 6.72, 7.42], [1.345, 6.85, 7.5], [1.368, 7.05, 7.2]].map(([y, a, b]) => [a, b].map((u) => lay(RIBS, u, y, 0.005)))) },
  // It has burst out of one shoulder, higher than his head is wide: nobody else has this outline.
  { id: "growth", for: "growth:yes", size: [70, 50], soft: 0.3, bones: bonesTrunk, tint: "skin", rows: () => swollen(), paint: ({ p, j }) => over([0.9, 0.9, 0.88], [0.6, 0.5, 0.5], clamp((j < 1 ? 0.7 : 0) + 0.7 * blot(p, [-0.24, 1.5, 0.05], [0.07, 0.06, 0.1]))) },
  { id: "growth-small", for: "growth:yes", size: [30, 20], soft: 0.3, bones: bonesTrunk, tint: "skin", rows: () => plug([-0.05, 1.46, -0.08], [-0.2, 0.72, -0.66], [[-0.03, 0.06], [0.03, 0.078], [0.075, 0.052], [0.09, 0]]).map((r, j) => r.map(([x, y, z], i) => [x + ((i + j) % 2) * 0.008, y, z])), paint: () => [0.84, 0.8, 0.78] },
  ...[[[0, 1], [0.6, 2], [0.2, 3], [0.9, 4]], [[3, 1], [3.5, 2], [3, 3]], [[5.5, 1], [5.2, 2], [5.8, 3]]].map((l, i) => ({ ...shines, id: "vein-growth" + i, for: "growth:yes", bones: bonesTrunk, away: [-0.2, 1.48, -0.05], rows: () => { const R = swollen(0.004), at = (u, j, d) => { const r = R[j], k = floor(u), a = r[k % 8], b = r[(k + 1) % 8], f = u - k + d; return [0, 1, 2].map((c) => mix(a[c], b[c], f)); }; return [-1, 1].map((q) => l.map(([u, j], n) => at(u, j, q * (n && n < l.length - 1 ? 0.07 : 0.03)))); } })),
  // Two bags of the infusion hang on his back, and what is in them shines as he does.
  ...[[0.062, 1.27, 0.03], [-0.055, 1.2, -0.05]].map(([x, y, a], i) => ({ id: "drip" + i, for: "drips:yes", size: [30, 24], soft: 0.1, tint: "veins", deep: 0.2, bones: bonesTrunk, paint: ({ v }) => plain(v > 0.72 ? 0.42 : 0.9)(), rows: () => { const r = (h, w, d) => [[-w, 0], [-w * 0.6, -d], [w * 0.6, -d], [w, 0]].map(([q, z]) => [x + q + h * a, y + h, -0.168 + z + h * (h > 0 ? 0.02 : 0.12)]); return [r(-0.1, 0.02, 0.012), r(-0.07, 0.044, 0.036), r(0.05, 0.048, 0.032), r(0.085, 0.03, 0.01), r(0.11, 0.012, 0.006)]; } })),
  // The straps that have held him, torn: around the chest and the hips, and from both wrists they hang down as he comes with his arms lifted.
  ...[[1.345, 0.046, 0.016, "chest"], [1.05, 0.046, 0.012, "hips"]].map(([y, h, d, id]) => ({ id: "strap-" + id, for: "straps:yes", size: [80, 12], soft: 0, bones: bonesTrunk, tint: "straps", paint: plain(0.9), rows: both(girdle(TOP, TOP[0].map((_, i) => y + 0.012 * sin(i)), TOP[0].map((_, i) => y + h + 0.012 * sin(i)), d)) })),
  ...[[1.345, 5.1, 0.016, "chest"], [1.05, 7.2, 0.012, "hips"]].map(([y, u, d, id]) => ({ id: "strap-buckle-" + id, for: "straps:yes", ring: false, away: [0, y, 0], size: [14, 14], soft: 0, bones: bonesTrunk, tint: "metal", paint: plain(1), rows: both(slab(TOP, [[y - 0.012, [u - 0.42, u + 0.42]], [y + 0.056, [u - 0.42, u + 0.42]]], d + 0.01, d - 0.004)) })),
  { id: "strap-loose", for: "straps:yes", ring: false, away: [0, 1, 0], size: [12, 50], soft: 0, bones: bonesSkirt, tint: "straps", paint: plain(0.8), rows: both([[0.12, 1.07, 0.128], [0.135, 0.98, 0.142], [0.13, 0.86, 0.172], [0.145, 0.74, 0.19], [0.14, 0.64, 0.204]].map(([x, y, z]) => [[x - 0.022, y - 0.004, z], [x + 0.022, y + 0.004, z]])) },
  { id: "strap-wrist", for: "straps:yes", sides: true, size: [40, 12], soft: 0, bones: bonesArm, tint: "straps", paint: plain(0.9), rows: both(girdle(LOWARM, 0.845, 0.892, 0.009)) },
  { id: "strap-tail", for: "straps:yes", size: [24, 50], soft: 0, bones: only("low"), tint: "straps", paint: plain(0.8), rows: () => [[0.868, -0.026, 0], [0.86, -0.12, 0.008], [0.884, -0.22, -0.006], [0.868, -0.33, 0.012]].map(([y, z, x]) => [[-0.234, y - 0.005], [-0.19, y - 0.005], [-0.19, y + 0.005], [-0.234, y + 0.005]].map(([a, b]) => [a + x, b, z])) },
];

// ---------- the overseer ----------
// The lamp of a signalman at his belt. It is still on.
const LAMP = [0.2, 0.85, 0.05], swings = stiff(["hips", 0.55], ["thigh", 0.45]);
const overseer = [
  { id: "lamp", for: "lamp:yes", size: [40, 30], soft: 0, bones: swings, tint: "metal", paint: ({ j }) => plain([0.7, 0.7, 0.9, 0.5, 0.5][j] ?? 0.6)(), rows: () => plug([LAMP[0], LAMP[1] - 0.075, LAMP[2]], [0, 1, 0], [[0, 0], [0, 0.056], [0.1, 0.056], [0.13, 0.03], [0.155, 0.02], [0.155, 0]]) },
  { id: "lamp-light", for: "lamp:yes", size: [20, 16], soft: 0, bones: swings, tint: "lamp", deep: 0, paint: plain(1), rows: () => plug([LAMP[0] + 0.01, LAMP[1] - 0.025, LAMP[2] + 0.042], [0.25, 0, 0.968], [[0, 0.046], [0.018, 0.038], [0.026, 0]]) },
  { id: "lamp-bow", for: "lamp:yes", ring: false, away: [0.2, 0.9, 0.05], size: [8, 20], soft: 0, bones: swings, tint: "metal", paint: plain(0.8), rows: () => [[0.922, 0.012], [0.975, 0.014], [0.998, 0.05], [0.975, 0.086], [0.922, 0.088]].map(([y, z], i) => [-0.009, 0.009].map((d) => [0.2 - (i % 4 ? 0.012 : 0) + d, y, z])) },
];

// ---------- gloves, shorts ----------
const rest = [
  // Worn through: his claws look out of them.
  ...["palm", "finger0", "finger1", "finger2", "finger3"].map((id) => ({ ...made(id), id: "glove-" + id, for: "hands:glove", tint: "gloves" })),
  { id: "shorts-torn", for: "legs:short", sides: true, size: [90, 70], soft: 0.3, bones: bonesPants, tint: "legs", paint: ({ p }) => wool([0, 1, 0], 0.4 * blot(p, [0.14, 0.7, 0.08], [0.08, 0.1, 0.1])), rows: both([PANTS[0].map(([x, , z], i) => [0.098 + (x - 0.098) * 1.22, 0.53 - 0.03 * rough(i), z * 1.2]), ...PANTS.slice(1)]) },
];

export const PIECES = [...looksOut, ...jackets, ...opened, ...skirts, ...belts, ...vests, ...bib, ...legs, ...heads, ...tufts, ...masks, ...bands, ...things, ...butcher, ...first, ...overseer, ...rest].map((p) => ({ deep: 0.75, ...p }));
