// Those who live: the neighbours at home, whoever sits behind a locked door, the traders on the roof. They have the head, the hair and the hands
// of the man in man.js and clothes cut like his (wear1.js, wear2.js), in fewer and larger facets: one sees them from above and never undressed.
// Everything is painted bright and grey, everybody brings his colours: who wears what says folk3d.js. What a cage is: cage.js.
// Slots: body, arm (rolled, long), collar, over (what lies on it: a bib, an apron, braces ...), coat, legs, feet, head, hair, beard, eyes.
import { clamp, mix, smooth } from "../tracer.js";
import { eight, half, hue, over, point, stroke } from "./cage.js";
import { PIECES as MAN, bonesArm, bonesFoot, bonesHead, bonesLeg, bonesPants, bonesTrunk, foot, her, slim, tube } from "./man.js";
import { BACK, FRONT, PIECES as FIRST, TOP, add, arm, bonesCoat, box, cuff, follows, lady, led, onto, strip } from "./wear1.js";
import { PIECES as SECOND, loop } from "./wear2.js";
import { PIECES as THIRD } from "./wear3.js";

const { PI, abs, cos, hypot, max, min, sin } = Math, D = PI / 180;
const his = (id) => [MAN, FIRST, SECOND, THIRD].flat().find((p) => p.id === id);
// Only some of his rows.
const rowsOf = (id, keep) => (l) => his(id).rows(l).filter((_, j) => !keep || keep.includes(j));

// ---------- paint ----------
// Grey: what is cloth gets a little lighter towards the sky. k: how bright, low and high: between which heights.
const grey = (v) => [v, v * 0.995, v * 0.985], cloth = (k = 0.95, low = 0.9, high = 1.45) => ({ p }) => grey(k * mix(0.88, 1.03, smooth(low, high, p[1])));
const plain = (v) => () => grey(v), own = (hex) => { const c = hue(hex); return () => c; };
// One of his garments without its colour: main is the colour it has on the whole.
const bleach = (id, main, k = 0.9) => { const f = his(id).paint, c = hue(main); return (s) => f(s).map((v, i) => clamp((v / c[i]) * k)); };
// Checks as large as the facets: every second column and every second row is dark, where both meet it is darkest. No pattern to shimmer.
const CHECK = [0.98, 0.62, 0.36], checked = (from, to) => ({ p, i, j }) => grey(CHECK[(i % 2) + (j >= from && j <= to ? (j - from) % 2 : 0)] * mix(0.9, 1.03, smooth(0.95, 1.45, p[1])));
// Broad stripes across: bright ones, and dark blue ones between them.
const striped = (from, to) => ({ j }) => (j >= from && j <= to && (j - from) % 2 ? grey(0.97) : [0.4, 0.45, 0.53]);

// ---------- skin and hands ----------
const skull = (id, size) => ({ ...his(id), size, for: his(id).for });
const body = [
  skull("head", [190, 150]), skull("head-lady", [190, 150]), skull("nose", [30, 40]), skull("ear", [26, 30]), skull("brow", [30, 12]),
  { ...his("neck"), size: [60, 36], for: "always" },
  // Somebody who sleeps: a lid over each eye.
  { id: "lid", for: "eyes:shut", sides: true, ring: false, away: [0.03, 1.66, 0], size: [16, 12], soft: 0.3, bones: bonesHead, tint: "skin", deep: 0, paint: ({ v }) => over([0.84, 0.76, 0.72], [0.34, 0.24, 0.22], smooth(0.34, 0.06, v)), rows: () => [[0.0178, 1.6535, 0.1045], [0.0345, 1.6505, 0.0985], [0.0525, 1.6535, 0.088]].map(([x, y, z]) => [[x, y, z], [x, y + 0.0105, z + 0.0016]]).reduce((r, [a, b]) => [[...r[0], a], [...r[1], b]], [[], []]) },
  // Where his sleeves are rolled up. It has no corner at the elbow: that one would come through the cloth when he bends it.
  { ...his("arm"), id: "forearm", for: "arm:rolled", size: [50, 70], rows: rowsOf("arm", [0, 2, 3, 6]) },
  // His hands are open, or closed around what he holds: hold is the hand that has the tool, grip the other one. Gloves are the same hands in another colour.
  ...["hand-open", "thumb-open", "hand-fist", "thumb-fist", "hand-right", "thumb-right", "hand-right-fist", "thumb-right-fist"].map((id) => ({ ...his(id), tint: "hands", size: id.startsWith("hand") ? [44, 44] : [16, 20], rows: id === "hand-open" || id === "hand-right" ? rowsOf(id, [0, 1, 2, 3, 5]) : his(id).rows, paint: (s) => over(his(id).paint(s), [0.9, 0.88, 0.86], 0.45) })),
  { id: "gauntlet", for: "glove:long", sides: true, size: [40, 30], soft: 0.3, bones: bonesArm, tint: "hands", paint: ({ j }) => grey(j > 1 ? 0.99 : 0.86), rows: arm([[0.806, 0.212, 0.01, 0.022, 0.023, 0.029, 0.029], [0.84, 0.212, 0.008, 0.036, 0.038, 0.044, 0.044], [0.935, 0.212, 0.005, 0.052, 0.057, 0.061, 0.06], [0.93, 0.212, 0.005, 0.042, 0.046, 0.05, 0.049]].map((r) => eight(r))) },
];

// ---------- hair and beards ----------
const bare = (k, ...hats) => ["none", ...hats].map((h) => "hair:" + k + "&head:" + h), HATS = ["beanie", "visor", "brim", "straw", "steel", "toque"];
const beards = (id, k, size, more = {}) => ({ ...his(id), for: "beard:" + k, size, ...more });
const hairs = [
  { ...his("hair-short"), for: bare("cut", "mask"), size: [90, 60] }, { ...his("hair-fringe"), for: bare("cut"), size: [50, 44] },
  // Cropped hair is so thin that it also lies below every hat.
  { ...his("hair-stubble"), for: bare("crop", "mask", ...HATS), size: [90, 60] }, { ...his("hair-shaved"), for: bare("crest"), size: [90, 60] },
  ...[0, 1, 2, 3, 4, 5].map((i) => ({ ...his("hair-crest" + i), for: bare("crest"), size: [20, 20] })),
  { ...his("hair-back"), for: bare("tail"), size: [90, 60] }, { ...his("hair-tail"), for: ["hair:tail"], size: [24, 50] },
  { ...his("hair-long"), for: bare("mane"), size: [100, 90] },
  { ...his("hair-below"), for: HATS.flatMap((h) => ["cut", "tail", "mane"].map((k) => "hair:" + k + "&head:" + h)), size: [80, 30] },
  { ...his("hair-below-long"), for: HATS.map((h) => "hair:mane&head:" + h), size: [70, 60] },
  beards("beard-stubble", "stubble", [70, 40]), beards("beard-full", "full", [80, 60]),
  // As broad as a brush, over the corners of his mouth.
  beards("beard-tash", "tash", [44, 26], { rows: () => his("beard-tash").rows(0).map((r, j) => r.map(([x, y, z]) => [x * 1.34, y - 0.008 * abs(x / 0.036) - (j < 2 ? 0.006 : 0), z + 0.007])) }),
];
// From his full beard down to his chest: like a shovel, or long and pointed.
const grown = (id, k, drop, wide, tip) => beards("beard-full", k, [80, 80], { id, rows: () => { const r = his("beard-full").rows(0), low = (a, b, y, z) => r[a].map(([x, y0, z0]) => [x * b, y0 + y - 0.3 * abs(x), z0 + z]); return [low(0, tip, -drop, 0.036), low(1, tip * 1.12, -drop + 0.006, 0.038), low(2, wide, -drop * 0.45, 0.026), low(2, wide * 1.04, 0.004, 0.012), ...r.slice(3)]; } });
hairs.push(grown("beard-shovel", "shovel", 0.1, 1.04, 0.84), grown("beard-long", "long", 0.17, 0.86, 0.3));

// ---------- the shirt ----------
// Tucked in, it hangs a little over the belt. Rows as far apart as the columns: so checks are square.
const SHIRT = [
  [0.965, [[0, 0.096], [0.05, 0.096], [0.094, 0.083], [0.134, 0.048], [0.148, 0], [0.135, -0.048], [0.09, -0.086], [0, -0.09]]],
  [1.0, [[0, 0.116], [0.054, 0.12], [0.106, 0.106], [0.15, 0.06], [0.166, 0], [0.152, -0.059], [0.102, -0.105], [0, -0.11]]],
  [1.055, [[0, 0.117], [0.055, 0.122], [0.109, 0.108], [0.154, 0.061], [0.169, 0.001], [0.155, -0.058], [0.103, -0.102], [0, -0.106]]],
  [1.12, [[0, 0.114], [0.054, 0.12], [0.108, 0.107], [0.153, 0.062], [0.168, 0.002], [0.155, -0.058], [0.104, -0.103], [0, -0.104]]],
  [1.18, [[0, 0.116], [0.055, 0.123], [0.112, 0.113], [0.158, 0.068], [0.173, 0.004], [0.161, -0.062], [0.108, -0.112], [0, -0.112]]],
  [1.24, [[0, 0.12], [0.057, 0.131], [0.118, 0.122], [0.166, 0.077], [0.181, 0.005], [0.168, -0.068], [0.113, -0.121], [0, -0.121]]],
  [1.3, [[0, 0.126], [0.059, 0.144], [0.125, 0.135], [0.173, 0.087], [0.19, 0.006], [0.176, -0.073], [0.118, -0.129], [0, -0.128]]],
  [1.36, [[0, 0.127], [0.059, 0.148], [0.128, 0.138], [0.179, 0.091], [0.196, 0.005], [0.182, -0.075], [0.122, -0.134], [0, -0.13]]],
  [1.42, [[0, 0.113], [0.058, 0.128], [0.126, 0.117], [0.18, 0.072], [0.198, 0.002], [0.182, -0.066], [0.121, -0.13], [0, -0.127]]],
  [1.468, [[0, 0.083, 1.462], [0.05, 0.094, 1.466], [0.108, 0.08, 1.47], [0.158, 0.043, 1.464], [0.178, -0.002, 1.46], [0.158, -0.046, 1.464], [0.106, -0.094, 1.47], [0, -0.112, 1.472]]],
  [1.5, [[0, 0.045, 1.49], [0.03, 0.047, 1.494], [0.054, 0.035], [0.064, 0.013], [0.0665, -0.012], [0.063, -0.038], [0.047, -0.061], [0, -0.075]]],
].map(([y, r]) => half(y, r));
// What lies over it covers some of its rows: they need not be there.
const FEWER = SHIRT.filter((_, j) => ![3, 5].includes(j));
const ROLLED = [
  [1.078, 0.212, 0.001, 0.036, 0.04, 0.042, 0.042], [1.066, 0.212, 0.001, 0.05, 0.055, 0.057, 0.057], [1.12, 0.212, 0, 0.053, 0.058, 0.06, 0.059], [1.123, 0.212, 0, 0.046, 0.051, 0.054, 0.053],
  [1.185, 0.212, 0, 0.049, 0.055, 0.061, 0.057], [1.25, 0.212, 0, 0.051, 0.06, 0.064, 0.062], [1.315, 0.212, 0, 0.056, 0.066, 0.069, 0.067, 0.1], [1.37, 0.21, 0, 0.062, 0.068, 0.071, 0.068, 0.45], [1.384, 0.16, -0.001, 0.066, 0.06, 0.056, 0.056, 1.25],
].map(cuff);
const LONG = [
  [0.826, 0.212, 0.008, 0.026, 0.027, 0.031, 0.031], [0.815, 0.212, 0.008, 0.034, 0.035, 0.039, 0.039], [0.866, 0.212, 0.007, 0.036, 0.037, 0.042, 0.042], [0.87, 0.212, 0.007, 0.042, 0.044, 0.049, 0.049],
  [1.035, 0.212, 0.004, 0.046, 0.051, 0.06, 0.05, 0, 0.005, -0.012], [1.068, 0.212, -0.002, 0.042, 0.047, 0.042, 0.055, 0, 0.01, 0.004], [1.108, 0.212, 0, 0.046, 0.051, 0.057, 0.053, 0, 0.004, 0.012], [1.3, 0.212, 0, 0.055, 0.065, 0.068, 0.066, 0.08], [1.37, 0.21, 0, 0.062, 0.068, 0.071, 0.068, 0.45], [1.384, 0.16, -0.001, 0.066, 0.06, 0.056, 0.056, 1.25],
].map(cuff);
const top = { bones: bonesTrunk, tint: "body", soft: 0.3 }, sleeve = { bones: bonesArm, tint: "body", sides: true, soft: 0.28 };
// Two points that lie on his chest. Columns from the middle of his back to the point, each from the inside over the edge to the outside.
const pointed = (cols) => [0, 1, 2].map((r) => [...cols.slice(1).reverse().map((c) => c[r]).map(([x, y, z]) => [-x, y, z]), ...cols.map((c) => c[r])]);
const FOLD = pointed([
  [[0, 1.494, -0.079], [0, 1.536, -0.086], [0, 1.494, -0.121]], [[0.05, 1.494, -0.063], [0.055, 1.534, -0.069], [0.078, 1.488, -0.102]], [[0.069, 1.494, -0.012], [0.077, 1.526, -0.012], [0.112, 1.481, -0.012]],
  [[0.054, 1.49, 0.033], [0.062, 1.514, 0.039], [0.1, 1.468, 0.068]], [[0.016, 1.474, 0.054], [0.018, 1.49, 0.066], [0.066, 1.412, 0.135]],
]);
const shirts = [
  { ...top, id: "linen", for: "body:linen", size: [120, 90], rows: lady(FEWER), paint: cloth() }, { ...sleeve, id: "linen-rolled", for: "body:linen&arm:rolled", size: [56, 60], rows: arm(ROLLED), paint: ({ p, j }) => grey((j < 3 ? 1 : 0.94) * mix(0.9, 1.02, smooth(1.0, 1.4, p[1]))) },
  { ...sleeve, id: "linen-long", for: "body:linen&arm:long", size: [56, 90], rows: arm(LONG), paint: ({ p, j }) => grey((j < 3 ? 0.84 : 0.95) * mix(0.9, 1.02, smooth(0.9, 1.4, p[1]))) },
  { ...top, id: "plaid", for: "body:plaid", size: [150, 110], rows: lady(SHIRT), paint: checked(1, 8) }, { ...sleeve, id: "plaid-rolled", for: "body:plaid&arm:rolled", size: [60, 70], rows: arm(ROLLED), paint: checked(3, 7) },
  { ...top, id: "stripes", for: "body:stripes", size: [100, 110], rows: lady(SHIRT), paint: striped(1, 9) }, { ...sleeve, id: "stripes-rolled", for: "body:stripes&arm:rolled", size: [50, 70], rows: arm(ROLLED), paint: striped(2, 7) },
  { ...top, id: "collar-fold", for: "collar:fold", ring: false, away: [0, 1.46, 0], size: [80, 20], soft: 0.15, rows: lady(FOLD), paint: plain(1), deep: 0.5 },
  // Open at the neck, and a strip with its buttons below.
  { ...top, id: "collar-skin", for: "collar:fold", ring: false, away: [0, 1.4, 0], size: [24, 20], soft: 0, tint: "skin", deep: 0.3, bones: follows, paint: () => [0.88, 0.76, 0.72], rows: lady([[-0.004, 0.004], [-0.022, 0.022], [-0.032, 0.032]].map(([a, b], j) => [a, b].map((x) => { const h = onto(SHIRT, FRONT(x, [1.405, 1.45, 1.484][j]), bonesTrunk); return led(add(h.p, h.n, 0.004), h.w); }))) },
  { ...top, id: "buttons", for: "collar:fold&over:none", ring: false, away: [0, 1.2, 0], size: [10, 50], soft: 0, bones: follows, rows: lady(strip(SHIRT, bonesTrunk, 0.012, 0.004, [1.0, 1.055, 1.18, 1.3, 1.36, 1.41])), paint: plain(0.74), deep: 0.2 },
  { ...top, id: "pocket", for: "collar:fold&over:none", size: [30, 30], soft: 0, bones: follows, rows: lady(box(SHIRT, bonesTrunk, FRONT, [[0.062, 1.262], [0.088, 1.25], [0.116, 1.262], [0.116, 1.34], [0.088, 1.34], [0.062, 1.34]], 0.007)), paint: plain(0.84), deep: 0.4 },
];

// ---------- jackets ----------
// His two jackets with fewer rows. Hem and cuffs are pieces of their own: trim is their colour.
const OLIVE = 0x5c6145, HIDE = 0x66472e, WING = (from, to) => (l) => his("flight-sleeve").rows(l).slice(from, to);
const jackets = [
  { ...top, id: "parka", for: "body:parka", size: [130, 110], rows: rowsOf("jacket-body", [0, 2, 3, 4, 6, 7, 8, 9, 10]), bones: bonesCoat, paint: ({ p, j }) => (j < 1 ? grey(0.25) : grey((j === 3 ? 0.66 : 0.94) * mix(0.86, 1.03, smooth(0.84, 1.46, p[1])))) },
  { ...sleeve, id: "parka-sleeve", for: "body:parka", size: [60, 90], rows: rowsOf("jacket-sleeve", [1, 3, 4, 5, 6, 7, 8, 10]), paint: cloth(0.94, 0.85, 1.4) },
  { ...sleeve, id: "parka-cuff", for: "body:parka", size: [40, 14], tint: "trim", rows: rowsOf("jacket-sleeve", [0, 1, 2]), paint: plain(0.9) },
  { ...his("jacket-zip"), for: ["body:parka&over:none", "body:parka&over:pack"], size: [8, 50], paint: own(0x25261f) },
  { ...his("jacket-hip"), for: "body:parka", size: [30, 30], tint: "trim", paint: plain(0.92) },
  { ...his("jacket-chest"), for: ["body:parka&over:none", "body:parka&over:pack"], size: [28, 30], tint: "trim", paint: plain(0.92) },
  { ...top, id: "bomber", for: "body:bomber", size: [130, 90], rows: rowsOf("flight-body", [2, 3, 4, 5, 6, 7, 8]), paint: bleach("flight-body", HIDE), soft: 0.34 },
  { ...top, id: "bomber-hem", for: "body:bomber", size: [100, 16], tint: "trim", rows: rowsOf("flight-body", [0, 1, 2]), paint: plain(0.9) },
  { ...sleeve, id: "bomber-sleeve", for: "body:bomber", size: [60, 90], rows: (l) => WING(2, 12)(l).filter((_, j) => j !== 2 && j !== 8), paint: cloth(0.94, 0.85, 1.4) },
  { ...sleeve, id: "bomber-cuff", for: "body:bomber", size: [40, 14], tint: "trim", rows: WING(0, 3), paint: plain(0.9) },
  { ...his("flight-zip"), for: "body:bomber&over:none", size: [8, 40] },
  { ...top, id: "collar-ruff", for: "collar:ruff", size: [100, 40], tint: "trim", soft: 0.24, reach: 0.06, rows: (l) => his("jacket-ruff").rows(l).slice(0, 4), paint: bleach("jacket-ruff", 0x9b8560, 0.96) },
  { ...his("flight-collar"), id: "collar-lapel", for: "collar:lapel", size: [110, 44], tint: "trim", paint: bleach("flight-collar", 0xe4d2a4, 0.96) },
];

// ---------- what lies over it ----------
// Cloth on cloth: rows of places on the cage R, [height, x, x, ...], so far above it, and its rim sunk in.
const patch = (R, bones, from, rows, d, sink = 0.006) => {
  const at = (x, y, k) => { const h = onto(R, from(x, y), bones); return led(add(h.p, h.n, k), h.w); }, edge = ([y, ...xs]) => [xs[0], ...xs, xs.at(-1)].map((x) => at(x, y, -sink));
  return [edge(rows[0]), ...rows.map(([y, ...xs]) => [at(xs[0], y, -sink), ...xs.map((x) => at(x, y, d)), at(xs.at(-1), y, -sink)]), edge(rows.at(-1))];
};
// A strap along places on it: [from where, x, height or depth], w: half as wide.
const tape = (R, bones, path, w, d) => path.map(([from, x, v, k = w]) => [[-k - 0.002, -0.004], [-k, d], [k, d], [k + 0.002, -0.004]].map(([u, e]) => { const h = onto(R, from(x + u, v), bones); return led(add(h.p, h.n, e), h.w); }));
// From his chest over the shoulder to his back: a place on every edge of the shirt that lies on the way, or a strap would dive under it there.
const OVER = (x) => [[FRONT, x - 0.001, 1.36], [FRONT, x, 1.42], [FRONT, x + 0.002, 1.453], [TOP, x + 0.004, 0.07], [TOP, x + 0.006, 0.025], [TOP, x + 0.005, -0.03], [TOP, x + 0.002, -0.08], [BACK, x - 0.004, 1.456], [BACK, x - 0.01, 1.42]];
const laid = { ring: false, away: [0, 1.2, 0], soft: 0.08, bones: follows, deep: 0.5 };
// What hangs down from the waist over the trousers. angles: from where to where around him, rows: [height, how far to the front, to the side].
// It has a back, or one would look through it from behind; what is in the middle goes with both legs.
const FALL = (angles, rows) => rows.map(([y, f, x, z = 0]) => [...angles.map((a) => [sin(a * D) * x, y, cos(a * D) * f + z]), ...[1, 0.5, 0].map((k) => angles[Math.round(k * (angles.length - 1))]).map((a) => [sin(a * D) * (x - 0.012), y, cos(a * D) * (f - 0.012) + z])]);
const APRON = FALL([-84, -56, -28, 0, 28, 56, 84], [[0.5, 0.182, 0.218], [0.72, 0.168, 0.212], [0.9, 0.148, 0.2], [1.0, 0.134, 0.179], [1.04, 0.13, 0.172]]);
// How it goes with the legs: each side with its own, the middle between them, over a hand's breadth: so an apron and the skirt below it move as
// one. Below the knee it goes a little with the shins as well, or they would come through.
const bonesFall = ([x, y, z]) => {
  if (y > 0.985) return bonesTrunk([x, y, z]);
  const t = smooth(0.965, 0.83, y), k = 0.5 + 0.5 * smooth(0, 0.13, abs(x)), low = z > 0 ? 0 : 0.45 * smooth(0.56, 0.36, y), split = (side, w) => [["thigh" + side, w * (1 - low)], ["shin" + side, w * low]];
  return [["hips", 1 - t], ...split("", t * k), ...split(x < 0 ? "+" : "-", t * (1 - k))];
};
// A skirt all around him: [height, to the front, to the side, to the back].
const around = (rows) => rows.map(([y, f, x, b, up = 0]) => half(y, [[0, f, y + up], [x * 0.34, f * 1.02, y + up * 0.4], [x * 0.66, f * 0.86], [x * 0.92, f * 0.46], [x, 0], [x * 0.92, -b * 0.48], [x * 0.62, -b * 0.9], [0, -b]]));
const TAILS = around([[0.62, 0.15, 0.19, 0.16, 0.14], [0.52, 0.17, 0.212, 0.184, 0.2], [0.72, 0.16, 0.208, 0.172, 0.05], [0.9, 0.144, 0.199, 0.156], [1.0, 0.126, 0.176, 0.118], [1.03, 0.124, 0.175, 0.112]]);
const overs = [
  // Braces: straight in front, crossed on his back.
  { ...laid, id: "braces", for: "over:braces", sides: true, size: [14, 100], tint: "strap", paint: plain(0.95), rows: lady(tape(SHIRT, bonesTrunk, [[FRONT, 0.084, 0.99], [FRONT, 0.085, 1.055], [FRONT, 0.086, 1.12], [FRONT, 0.087, 1.18], [FRONT, 0.088, 1.24], [FRONT, 0.089, 1.3], ...OVER(0.091), [BACK, 0.066, 1.36], [BACK, 0.04, 1.3], [BACK, 0.018, 1.24], [BACK, -0.002, 1.18], [BACK, -0.022, 1.12], [BACK, -0.042, 1.055], [BACK, -0.06, 0.99]], 0.017, 0.008)) },
  { ...laid, id: "braces-clip", for: "over:braces", sides: true, ring: true, size: [14, 14], soft: 0, paint: own(0xd8b45a), rows: lady(box(SHIRT, bonesTrunk, FRONT, [[0.064, 1.0], [0.104, 1.0], [0.104, 1.034], [0.064, 1.034]], 0.014)) },
  // The bib of his overall, its pocket with a spanner in it, and straps that meet behind him.
  { ...laid, id: "bib", for: "over:bib", size: [60, 70], tint: "bib", paint: cloth(0.96, 0.95, 1.4), rows: lady(patch(SHIRT, bonesTrunk, FRONT, [[0.985, -0.136, -0.1, -0.05, 0, 0.05, 0.1, 0.136], [1.004, -0.135, -0.1, -0.05, 0, 0.05, 0.1, 0.135], [1.055, -0.13, -0.1, -0.05, 0, 0.05, 0.1, 0.13], [1.12, -0.116, -0.1, -0.05, 0, 0.05, 0.1, 0.116], [1.24, -0.1, -0.09, -0.05, 0, 0.05, 0.09, 0.1], [1.335, -0.096, -0.088, -0.05, 0, 0.05, 0.088, 0.096]], 0.011)) },
  { ...laid, id: "bib-back", for: "over:bib", size: [50, 40], tint: "bib", paint: cloth(0.9, 0.95, 1.4), rows: lady(patch(SHIRT, bonesTrunk, BACK, [[0.985, -0.125, -0.06, 0, 0.06, 0.125], [1.004, -0.122, -0.06, 0, 0.06, 0.122], [1.055, -0.115, -0.06, 0, 0.06, 0.115], [1.18, -0.06, -0.03, 0, 0.03, 0.06]], 0.011)) },
  { ...laid, id: "bib-strap", for: "over:bib", sides: true, size: [14, 70], tint: "bib", paint: plain(0.8), rows: lady(tape(SHIRT, bonesTrunk, [[FRONT, 0.078, 1.3], ...OVER(0.086), [BACK, 0.06, 1.34], [BACK, 0.046, 1.26], [BACK, 0.03, 1.17]], 0.02, 0.01)) },
  { ...laid, id: "bib-button", for: "over:bib", sides: true, ring: true, size: [12, 12], soft: 0, paint: own(0xe0b048), rows: lady(box(SHIRT, bonesTrunk, FRONT, [[0.062, 1.292], [0.096, 1.292], [0.096, 1.326], [0.062, 1.326]], 0.022, 0.25)) },
  { ...laid, id: "bib-pocket", for: "over:bib", ring: true, size: [36, 36], soft: 0, tint: "bib", paint: plain(0.72), rows: lady(box(SHIRT, bonesTrunk, FRONT, [[-0.056, 1.12], [0, 1.11], [0.056, 1.12], [0.056, 1.215], [0, 1.215], [-0.056, 1.215]], 0.018, 0.05)) },
  { ...laid, id: "bib-tool", for: "over:bib", size: [14, 34], soft: 0, paint: own(0xc3ccd0), rows: lady(patch(SHIRT, bonesTrunk, FRONT, [[1.2, 0.018, 0.034], [1.252, 0.018, 0.034], [1.266, 0.006, 0.046], [1.292, 0.01, 0.042]], 0.026, -0.008)) },
  // An apron: a bib that hangs around his neck, and a broad skirt that reaches to his knees.
  { ...laid, id: "apron-bib", for: "over:apron", size: [56, 60], tint: "apron", paint: cloth(0.97, 0.9, 1.4), rows: lady(patch(SHIRT, bonesTrunk, FRONT, [[1.02, -0.13, -0.1, -0.05, 0, 0.05, 0.1, 0.13], [1.12, -0.128, -0.1, -0.05, 0, 0.05, 0.1, 0.128], [1.24, -0.112, -0.098, -0.05, 0, 0.05, 0.098, 0.112], [1.36, -0.096, -0.086, -0.05, 0, 0.05, 0.086, 0.096]], 0.018)) },
  { id: "apron-skirt", for: "over:apron", size: [100, 70], soft: 0.3, tint: "apron", bones: bonesFall, rows: lady(APRON), paint: ({ i, p }) => grey(i > 6 && i < 9 ? 0.5 : 0.95 * mix(0.82, 1, smooth(0.5, 0.95, p[1]))) },
  { ...laid, id: "apron-neck", for: "over:apron", sides: true, size: [12, 50], tint: "apron", paint: plain(0.66), rows: lady(tape(SHIRT, bonesTrunk, [[FRONT, 0.08, 1.32], ...OVER(0.082).slice(0, 7), [BACK, 0.05, 1.456], [BACK, 0.006, 1.43]], 0.013, 0.008)) },
  { id: "apron-tie", for: "over:apron", size: [90, 14], soft: 0.2, tint: "apron", bones: bonesTrunk, paint: plain(0.66), rows: lady([[1.006, -0.004], [1.005, 0.0095], [1.036, 0.0095], [1.037, -0.004]].map(([y, d]) => half(y, [[0, 0.117], [0.055, 0.122], [0.108, 0.108], [0.152, 0.061], [0.168, 0.001], [0.154, -0.059], [0.103, -0.104], [0, -0.108]].map(([x, z]) => { const l = hypot(x, z); return [x * (1 + d / l), z * (1 + d / l)]; })))) },
  { ...laid, id: "apron-knot", for: "over:apron", sides: true, ring: true, size: [14, 34], soft: 0, tint: "apron", paint: plain(0.72), rows: lady([[0.86, 0.05], [0.93, 0.036], [1.02, 0.014], [1.036, 0.01]].map(([y, x], j) => [[x - 0.014, y, -0.13], [x + 0.014, y, -0.13], [x + 0.014, y, -0.142], [x - 0.014, y, -0.142]].map(([a, b, c]) => led([a, b, c + (j > 1 ? 0.012 : 0)], [["hips", 1]])))) },
  // A pocket on it, for whoever wears it at the fire.
  { ...laid, id: "apron-pocket", for: "over:apron", ring: true, size: [40, 30], soft: 0, tint: "apron", paint: plain(0.78), rows: lady(box(SHIRT, bonesTrunk, FRONT, [[-0.07, 1.085], [0, 1.075], [0.07, 1.085], [0.07, 1.165], [0, 1.165], [-0.07, 1.165]], 0.028, 0.06)) },
  // A vest with pouches and a plate, or the same one harder.
  ...[["vest-belt", [28, 20]], ["vest-plate-front", [56, 56]], ["vest-plate-back", [56, 56]], ["vest-strap", [20, 50]], ["vest-pouch0", [22, 30]], ["vest-pouch1", [22, 30]], ["vest-pouch2", [22, 30]]].map(([id, size]) => ({ ...his(id), id: id.replace("vest", "rig"), for: "over:rig", size, tint: id.includes("pouch") ? "pouch" : "rig", paint: bleach(id, id.includes("pouch") ? 0x8b866c : id.includes("plate") ? 0x9f9a80 : 0x8e8a72, 0.94) })),
  // Quilted: five thick rolls, open in front.
  { id: "quilt", for: "over:quilt", ring: false, away: [0, 1.2, -0.01], size: [120, 70], soft: 0.22, tint: "quilt", bones: bonesTrunk, paint: ({ j }) => grey(j % 2 ? 0.98 : 0.66), rows: lady((() => {
    const at = (y, d) => { let j = 0; while (j < SHIRT.length - 2 && y > SHIRT[j + 1][3][1]) j++; const a = SHIRT[j], b = SHIRT[j + 1], t = clamp((y - a[3][1]) / (b[3][1] - a[3][1])), r = a.map((p, i) => p.map((v, c) => mix(v, b[i][c], t))), n = [8, 9, 10, 11, 12, 13, 0, 1, 2, 3, 4, 5, 6]; return n.map((i, k) => { const [x, , z] = r[i], l = hypot(x, z + 0.005), edge = k === 0 || k === n.length - 1 ? 0.5 : 1; return [x * (1 + (d * edge) / l), y, z * (1 + (d * edge) / l)]; }); };
    return [[0.975, 0.004], [0.975, 0.026], [1.03, 0.032], [1.055, 0.018], [1.085, 0.034], [1.115, 0.034], [1.14, 0.018], [1.17, 0.034], [1.2, 0.034], [1.225, 0.018], [1.255, 0.034], [1.29, 0.034], [1.315, 0.018], [1.35, 0.03], [1.41, 0.026], [1.455, 0.014], [1.462, 0.002]].map(([y, d]) => at(y, d));
  })()) },
  // Two bright bands that shine in any light: around him and over his shoulders, as they are worn beside rails.
  { id: "bands", for: "over:bands", size: [90, 12], soft: 0.2, tint: "hivis", bones: bonesTrunk, paint: plain(1), deep: 0.3, rows: lady([[1.085, 0.001], [1.085, 0.008], [1.128, 0.008], [1.128, 0.001]].map(([y, d]) => SHIRT[3].map(([x, , z]) => { const l = hypot(x, z); return [x * (1.008 + d / l), y, z * (1.008 + d / l)]; }))) },
  { ...laid, id: "bands-up", for: "over:bands", sides: true, size: [14, 80], tint: "hivis", paint: plain(1), deep: 0.3, rows: lady(tape(SHIRT, bonesTrunk, [[FRONT, 0.098, 1.12], [FRONT, 0.1, 1.24], [FRONT, 0.103, 1.3], ...OVER(0.106), [BACK, 0.094, 1.3], [BACK, 0.092, 1.24], [BACK, 0.09, 1.12]], 0.019, 0.008)) },
  // Gold along both edges of his coat, down to its hem.
  { ...laid, id: "stole", for: "sash:stole", sides: true, size: [12, 60], tint: "strap", paint: plain(1), deep: 0.3, rows: lady(tape(SHIRT, bonesTrunk, [[FRONT, 0.03, 1.0], [FRONT, 0.03, 1.12], [FRONT, 0.032, 1.24], [FRONT, 0.034, 1.33], [FRONT, 0.036, 1.4], [FRONT, 0.046, 1.455]], 0.011, 0.007)) },
  { ...laid, id: "stole-end", for: "sash:stole", sides: true, size: [12, 40], tint: "strap", paint: plain(1), deep: 0.3, rows: lady(tape(TAILS, bonesFall, [[FRONT, 0.09, 0.625], [FRONT, 0.05, 0.74], [FRONT, 0.034, 0.9], [FRONT, 0.03, 1.01]], 0.011, 0.007)) },
  // What a nurse listens with hangs around her neck.
  { ...laid, id: "ear-tube", for: "sash:tube", sides: true, size: [10, 60], paint: own(0x2f3a3e), deep: 0.2, rows: lady(tape(SHIRT, bonesTrunk, [[FRONT, 0.03, 1.2], [FRONT, 0.052, 1.27], [FRONT, 0.064, 1.34], ...OVER(0.074).slice(1, 7), [BACK, 0.05, 1.456], [BACK, 0.006, 1.445]], 0.0065, 0.016)) },
  { ...laid, id: "ear-disc", for: "sash:tube", ring: true, size: [14, 12], soft: 0, paint: own(0xc8d2d4), deep: 0.2, rows: lady(box(SHIRT, bonesTrunk, FRONT, [[0.008, 1.185], [0.026, 1.172], [0.046, 1.185], [0.046, 1.212], [0.026, 1.224], [0.008, 1.212]], 0.026, 0.2)) },
  // A belt of cartridges across his chest and his back.
  { ...laid, id: "bandolier", for: "sash:cartridges", size: [20, 120], tint: "strap", paint: ({ j }) => (j % 2 ? hue(0xd0a24a) : grey(0.9)), rows: lady(tape(SHIRT, bonesTrunk, [[FRONT, 0.13, 1.05], [FRONT, 0.095, 1.12], [FRONT, 0.06, 1.18], [FRONT, 0.025, 1.24], [FRONT, -0.012, 1.3], [FRONT, -0.05, 1.36], [FRONT, -0.085, 1.42], [TOP, -0.11, 0.03], [TOP, -0.11, -0.04], [BACK, -0.08, 1.4], [BACK, -0.02, 1.28], [BACK, 0.05, 1.16], [BACK, 0.125, 1.04]], 0.026, 0.044)) },
];

// ---------- trousers, skirts ----------
// Eight corners around a leg, as tube() has them where both meet.
const leg = ([y, x, z, ri, ro, f, b]) => [[x, y, z - b], [x - ri, y, z - b * 0.42], [x - ri, y, z + f * 0.42], [x, y, z + f], [x + ro * 0.64, y, z + f * 0.86], [x + ro, y, z + f * 0.34], [x + ro, y, z - b * 0.34], [x + ro * 0.64, y, z - b * 0.86]];
const SEAT = [
  tube(0.785, [0.034, -0.1], [[0.012, -0.036], [0.012, 0.034]], [0.036, 0.096], [[0.112, 0.103], [0.182, 0.045], [0.182, -0.05], [0.114, -0.112]]),
  tube(0.82, [-0.002, -0.092], [[0.0005, -0.04], [0.0005, 0.035]], [-0.002, 0.101], [[0.108, 0.103], [0.181, 0.045], [0.181, -0.05], [0.11, -0.117]]),
  tube(0.912, [-0.003, -0.11], [[0, -0.04], [0, 0.035]], [-0.003, 0.107], [[0.1, 0.103], [0.171, 0.042], [0.171, -0.05], [0.102, -0.12]]),
  tube(1.004, [-0.003, -0.097], [[0, -0.04], [0, 0.035]], [-0.003, 0.105], [[0.094, 0.097], [0.153, 0.042], [0.153, -0.044], [0.09, -0.101]]),
];
const KNEE = [[0.4, 0.095, -0.002, 0.055, 0.059, 0.06, 0.072], [0.467, 0.095, 0.001, 0.056, 0.06, 0.071, 0.061], [0.535, 0.096, 0.001, 0.059, 0.064, 0.072, 0.064], [0.7, 0.099, -0.002, 0.075, 0.085, 0.091, 0.088]].map(leg);
const TROUSERS = [point(8, [0.095, 0.11, -0.002]), ...[[0.086, 0.095, -0.002, 0.06, 0.063, 0.064, 0.072], [0.158, 0.095, -0.004, 0.056, 0.06, 0.069, 0.067], [0.205, 0.095, -0.004, 0.051, 0.055, 0.053, 0.07]].map(leg), ...KNEE, ...SEAT];
const TUCKED = [[0.3, 0.095, -0.004, 0.05, 0.053, 0.05, 0.066], [0.37, 0.095, -0.003, 0.064, 0.068, 0.066, 0.084]].map(leg).concat(KNEE.slice(1), SEAT);
// For her the legs below the hips get thinner around their own bones.
const legs = (rows) => (l) => (l ? rows.map((r, j) => { const a = her(rows)[j], b = slim(rows, 0.096, 0.93)[j]; return r.map(([, y], i) => { const t = smooth(0.7, 0.86, y); return a[i].map((v, k) => mix(b[i][k], v, t)); }); }) : rows);
const trousered = ({ p, j }) => { const [x, y, z] = p; return grey((j < 1 ? 0.3 : 1) * mix(0.8, 0.98, smooth(0.1, 0.9, y)) * (1 - 0.34 * (z > 0 && y > 0.85 ? stroke([x, y, 0], [[0.07, 0.96, 0], [0.09, 0.925, 0], [0.15, 0.897, 0]], 0.007) : 0))); };
const below = { bones: bonesPants, tint: "legs", sides: true, soft: 0.3 };
const SKIRT = around([[0.5, 0.13, 0.16, 0.145], [0.41, 0.162, 0.2, 0.185], [0.62, 0.145, 0.19, 0.166], [0.84, 0.129, 0.184, 0.148], [0.95, 0.118, 0.173, 0.128], [1.005, 0.108, 0.157, 0.104]]);
const lower = [
  { ...below, id: "trousers", for: "legs:trousers", size: [90, 130], rows: legs(TROUSERS), paint: trousered }, { ...below, id: "trousers-short", for: "legs:below", size: [60, 100], rows: legs(TROUSERS.slice(0, 8)), paint: trousered }, { ...below, id: "trousers-tucked", for: "legs:tucked", size: [90, 90], rows: legs(TUCKED), paint: trousered },
  { ...his("jeans-belt"), id: "belt", for: ["legs:trousers&coat:none&belt:none", "legs:tucked&coat:none&belt:none", "belt:tools"], size: [90, 12], tint: "belt", paint: plain(0.95) },
  { ...his("jeans-buckle"), id: "belt-buckle", for: ["legs:trousers&coat:none&belt:none&over:none", "belt:tools"], size: [14, 12], tint: undefined, paint: ({ j }) => hue(j > 2 ? 0x2a2018 : 0xb39a5e) },
  // A skirt down to her calves, the hem of a gown or a coat down to the knees: that one is open in front.
  { id: "skirt", for: "coat:skirt", size: [130, 70], soft: 0.3, tint: "coat", bones: bonesFall, rows: lady(SKIRT), paint: ({ i, j, p }) => grey(j < 1 ? 0.3 : (i % 2 ? 0.98 : 0.84) * mix(0.82, 1, smooth(0.4, 0.95, p[1]))) },
  { id: "tails", for: "coat:tails", size: [130, 60], soft: 0.3, tint: "coat", bones: bonesFall, rows: lady(TAILS), paint: ({ j, p }) => grey(j < 1 ? 0.3 : 0.95 * mix(0.84, 1, smooth(0.5, 0.95, p[1])) * (1 - 0.5 * (p[2] > 0 ? stroke([p[0], p[1], 0], [[0, 1.05, 0], [0, 0.6, 0]], 0.007) : 0))) },
  // Hammer and pouch on his belt.
  { id: "tool-pouch", for: "belt:tools", size: [30, 36], soft: 0, tint: "belt", bones: () => [["hips", 0.75], ["thigh-", 0.25]], paint: ({ j }) => grey(j > 1 ? 1 : 0.82), rows: lady([[0.845, 0.9], [0.95, 1], [0.962, 1.12], [0.985, 1.12], [0.986, 0.4]].map(([y, k]) => [[-0.168, 0.052 * k], [-0.168 - 0.05 * k, 0.046 * k], [-0.168 - 0.05 * k, -0.046 * k], [-0.168, -0.052 * k]].map(([x, z]) => [x, y, z + 0.012]))) },
  { id: "tool-shaft", for: "belt:tools", size: [12, 40], soft: 0.2, bones: () => [["hips", 0.75], ["thigh", 0.25]], paint: own(0xd0a468), rows: lady([0.73, 0.99].map((y) => [[0.186, 0], [0.202, 0.015], [0.216, 0], [0.202, -0.015]].map(([x, z]) => [x, y, z + 0.02])).concat([point(4, [0.202, 0.99, 0.02])])) },
  { id: "tool-head", for: "belt:tools", size: [24, 24], soft: 0, bones: () => [["hips", 0.75], ["thigh", 0.25]], paint: ({ j }) => hue(j > 1 ? 0xb8c4ca : 0x707e86), rows: lady([[-0.058, 0.35], [-0.05, 1], [0.055, 1], [0.062, 0.8]].map(([z, k]) => [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => [0.202 + a * 0.022 * k, 0.998 + b * 0.022 * k, z + 0.024])).concat([point(4, [0.202, 0.998, 0.086])])) },
];

// ---------- shoes ----------
const SHOE = [[0.204, 0.104, 0.027, 0.03, 0.036], [0.178, 0.104, 0.042, 0.045, 0.052], [0.11, 0.1, 0.045, 0.047, 0.074], [0.045, 0.096, 0.043, 0.045, 0.12], [-0.036, 0.095, 0.041, 0.043, 0.132], [-0.076, 0.095, 0.029, 0.031, 0.096]];
const TOES = 0.13, splay = (rows) => rows.map((r) => r.map(([x, y, z]) => { const X = x - 0.095, c = cos(TOES), s = sin(TOES); return [0.095 + X * c + z * s, y, z * c - X * s]; }));
const small = (rows) => (l) => (l ? rows.map((r) => r.map(([x, y, z]) => [0.095 + (x - 0.095) * 0.9, y, z * 0.93])) : rows);
const shod = { sides: true, soft: 0.18, tint: "feet", bones: bonesFoot };
const shoes = [
  // Toe and heel are one row each, the sole is dark.
  { ...shod, id: "shoe", for: ["feet:ankle", "feet:welly"], size: [60, 50], rows: small(splay([point(8, [0.104, 0.014, 0.21]), ...SHOE.map((v) => foot(v)), point(8, [0.095, 0.045, -0.084])])), paint: ({ p }) => over(grey(0.96), [0.2, 0.19, 0.18], smooth(0.03, 0.025, p[1])) },
  // Rubber boots up to the knee, their edge lighter.
  { ...shod, id: "welly", for: "feet:welly", size: [60, 60], bones: bonesLeg, paint: ({ j }) => grey(j > 2 ? 1 : 0.92), rows: small([[0.085, 0.095, -0.006, 0.045, 0.047, 0.056, 0.06], [0.16, 0.095, -0.006, 0.047, 0.05, 0.05, 0.062], [0.325, 0.095, -0.004, 0.064, 0.068, 0.062, 0.082], [0.327, 0.095, -0.004, 0.07, 0.074, 0.068, 0.088], [0.362, 0.095, -0.004, 0.071, 0.075, 0.069, 0.089], [0.358, 0.095, -0.004, 0.052, 0.055, 0.052, 0.066]].map(leg)) },
];

// ---------- on their heads ----------
const worn = (id, on, rows, paint, more = {}) => ({ id, for: [on].flat().map((h) => "head:" + h), size: [80, 44], soft: 0.16, rows: () => rows, bones: bonesHead, paint, reach: 0.06, tint: "head", ...more });
// The scarf of the farmer's wife: over her hair, along her cheeks, its point on her back.
const SHAWL = [
  half(1.7, [[0, 0.1, 1.738], [0.031, 0.098, 1.736], [0.063, 0.078, 1.7], [0.0785, 0.046, 1.628], [0.072, 0.03, 1.555], [0.066, -0.052, 1.5], [0.044, -0.096, 1.474], [0, -0.108, 1.462]]),
  half(1.7, [[0, 0.117, 1.742], [0.036, 0.114, 1.74], [0.075, 0.09, 1.702], [0.0935, 0.05, 1.626], [0.086, 0.026, 1.546], [0.083, -0.066, 1.485], [0.058, -0.124, 1.45], [0, -0.148, 1.385]]),
  half(1.7, [[0, 0.118, 1.766], [0.039, 0.113, 1.764], [0.08, 0.086, 1.738], [0.1, 0.038, 1.69], [0.102, -0.004, 1.64], [0.099, -0.07, 1.6], [0.068, -0.123, 1.58], [0, -0.141, 1.565]]),
  half(1.7, [[0, 0.094, 1.797], [0.034, 0.089, 1.796], [0.069, 0.064, 1.781], [0.09, 0.024, 1.757], [0.095, -0.012, 1.738], [0.091, -0.064, 1.72], [0.062, -0.108, 1.708], [0, -0.123, 1.702]]),
  half(1.7, [[0, 0.046, 1.814], [0.02, 0.042, 1.814], [0.042, 0.026, 1.808], [0.055, 0.004, 1.799], [0.058, -0.018, 1.793], [0.054, -0.046, 1.784], [0.036, -0.07, 1.777], [0, -0.079, 1.774]]),
  point(14, [0, 1.818, -0.014]),
];
// Flowers on it: five broad petals, a warm middle that stands out. Where they sit, seen from the middle of her head: around, up.
const flower = (i, [a, b, r], hex, mid = 0xf0a628) => {
  const d = [sin(a) * cos(b), sin(b), cos(a) * cos(b)], { p, n } = onto(SHAWL, [[0, 1.7, -0.012], d]), l = hypot(n[2], n[0]), u = [n[2] / l, 0, -n[0] / l], w = [n[1] * u[2] - n[2] * u[1], n[2] * u[0] - n[0] * u[2], n[0] * u[1] - n[1] * u[0]];
  const at = (t, q, out) => p.map((v, x) => v + (u[x] * cos(t) + w[x] * sin(t)) * q + n[x] * out), round = (k, q, out) => Array.from({ length: k }, (_, c) => at((c / k) * 2 * PI, q, out)), more = { soft: 0, tint: undefined, away: [0, 1.7, -0.012], deep: 0 };
  const petals = Array.from({ length: 15 }, (_, c) => at((Math.floor(c / 3) + [0, 0.27, 0.73][c % 3]) * 0.4 * PI + i, r * (c % 3 ? 1 : 0.6), c % 3 ? 0.007 : 0.004));
  return [worn("flower" + i, "shawl", [petals, point(15, at(0, 0, 0.006))], () => hue(hex), { ...more, size: [16, 8] }), worn("flower-mid" + i, "shawl", [round(6, r * 0.34, 0.005), point(6, at(0, 0, 0.014))], () => hue(mid), { ...more, size: [12, 8] })];
};
// A brim around a crown: [how far out, height in front and behind, height at the sides].
const brim = (rows) => rows.map(([x, f, b, y, side = y]) => Array.from({ length: 14 }, (_, i) => { const a = (i / 14) * 2 * PI, s = sin(a), c = cos(a); return [s * x, mix(y, side, s * s), c * (c > 0 ? f : b) - 0.006]; }));
const hats = [
  // Of wool, its edge turned up.
  worn("beanie", "beanie", [loop(1.742, 1.706, 0.096, 0.112, 0.125), loop(1.786, 1.77, 0.088, 0.1, 0.112), loop(1.822, 1.816, 0.053, 0.058, 0.07), point(12, [0, 1.834, -0.006])], ({ p, i }) => grey((i % 2 ? 0.98 : 0.84) * mix(0.9, 1, smooth(1.7, 1.8, p[1])))),
  worn("beanie-edge", "beanie", [loop(1.7, 1.652, 0.088, 0.106, 0.118), loop(1.694, 1.645, 0.1, 0.12, 0.132), loop(1.748, 1.706, 0.106, 0.1245, 0.1365), loop(1.75, 1.71, 0.094, 0.11, 0.122)], plain(0.96), { size: [80, 20], tint: "edge" }),
  // With a visor.
  worn("visor-crown", "visor", his("cap-crown").rows(0), ({ i, p }) => grey(((i >> 1) % 2 ? 0.98 : 0.86) * mix(0.9, 1, smooth(1.7, 1.8, p[1])))), { ...his("cap-visor"), id: "visor-shade", for: "head:visor", size: [40, 24], tint: "edge", paint: ({ j }) => grey(j ? 0.6 : 0.96) },
  { ...his("cap-rope"), id: "visor-band", for: "head:visor", size: [50, 8], tint: "band", paint: plain(0.95) },
  // A hat with a broad brim: one side of it goes up, the crown has a dent.
  worn("hat-brim", "brim", brim([[0.088, 0.106, 0.116, 1.706], [0.19, 0.2, 0.2, 1.69, 1.716], [0.192, 0.202, 0.202, 1.697, 1.725], [0.1, 0.118, 0.13, 1.72]]), ({ j }) => grey(j < 1 ? 0.5 : j > 1 ? 0.98 : 0.8), { size: [100, 30] }),
  worn("hat-crown", "brim", [loop(1.716, 1.716, 0.098, 0.118, 0.13), loop(1.762, 1.762, 0.096, 0.114, 0.125), loop(1.824, 1.818, 0.07, 0.088, 0.094), half(1.8, [[0, 0.03], [0.02, 0.026], [0.03, 0.01], [0.032, -0.005], [0.03, -0.02], [0.02, -0.036], [0, -0.042]]), point(12, [0, 1.8, -0.006])], cloth(0.96, 1.7, 1.82)),
  worn("hat-band", "brim", [loop(1.714, 1.714, 0.099, 0.119, 0.131), loop(1.714, 1.714, 0.103, 0.1235, 0.1355), loop(1.744, 1.744, 0.102, 0.1215, 0.133), loop(1.746, 1.746, 0.096, 0.114, 0.126)], plain(0.9), { size: [60, 10], tint: "band" }),
  // Of straw: the brim hangs a little, and every ring of it has its own tone.
  worn("straw-brim", "straw", brim([[0.088, 0.106, 0.116, 1.712], [0.226, 0.232, 0.232, 1.668, 1.676], [0.226, 0.232, 0.232, 1.675, 1.683], [0.162, 0.174, 0.18, 1.705, 1.709], [0.1, 0.118, 0.13, 1.726]]), ({ j }) => grey([0.5, 0.7, 0.98, 0.84, 1][j] ?? 1), { size: [110, 40] }),
  worn("straw-crown", "straw", [loop(1.72, 1.72, 0.1, 0.119, 0.131), loop(1.752, 1.752, 0.098, 0.116, 0.128), loop(1.79, 1.788, 0.09, 0.106, 0.116), loop(1.826, 1.822, 0.056, 0.066, 0.074), point(12, [0, 1.832, -0.005])], ({ j }) => grey([0.98, 0.84, 0.98, 0.9, 0.9][j] ?? 0.9)),
  worn("straw-band", "straw", [loop(1.718, 1.718, 0.1, 0.12, 0.132), loop(1.718, 1.718, 0.105, 0.125, 0.137), loop(1.75, 1.75, 0.103, 0.122, 0.134), loop(1.752, 1.752, 0.097, 0.114, 0.127)], plain(0.95), { size: [60, 10], tint: "band" }),
  // Of steel, for a soldier.
  worn("steel", "steel", his("helmet").rows(0).filter((_, j) => j !== 1 && j !== 3), ({ j }) => grey(j < 2 ? 0.72 : 0.95)), { ...his("helmet-band"), id: "steel-band", for: "head:steel", size: [50, 8], tint: "band", paint: plain(0.95) }, { ...his("helmet-strap"), id: "steel-strap", for: "head:steel", size: [8, 24] },
  // Low and white, for a cook.
  worn("toque", "toque", [loop(1.716, 1.69, 0.093, 0.11, 0.122), loop(1.756, 1.74, 0.092, 0.109, 0.121), loop(1.77, 1.756, 0.108, 0.127, 0.138), loop(1.812, 1.806, 0.098, 0.114, 0.125), loop(1.832, 1.83, 0.05, 0.056, 0.066), point(12, [0, 1.834, -0.006])], ({ i, j }) => grey(j < 1 ? 0.86 : i % 2 ? 1 : 0.9)),
  // The mask of a welder, pushed up.
  worn("mask", "mask", [[1.726, 0.118, 0.012], [1.732, 0.138, 0.026], [1.79, 0.158, 0.092], [1.862, 0.112, 0.116], [1.876, 0.06, 0.104]].map(([y, z, z1], j) => [[-1, 0], [-0.62, 1], [0.62, 1], [1, 0]].map(([s, k]) => [s * [0.07, 0.1, 0.108, 0.1, 0.06][j], y, k ? z : z1 - 0.03])), ({ j }) => grey(j > 2 ? 0.98 : 0.84), { ring: false, away: [0, 1.74, 0], size: [50, 50] }),
  worn("mask-pane", "mask", [[1.752, 0.15], [1.755, 0.158], [1.79, 0.167], [1.794, 0.157]].map(([y, z]) => [-0.046, 0.046].map((x) => [x, y, z])), ({ j }) => hue(j === 1 ? 0x4f9a72 : 0x1c2426), { ring: false, away: [0, 1.74, 0], size: [20, 12], soft: 0, tint: undefined, deep: 0 }),
  worn("mask-band", "mask", [loop(1.726, 1.69, 0.094, 0.116, 0.122), loop(1.726, 1.69, 0.1, 0.122, 0.129), loop(1.75, 1.714, 0.099, 0.12, 0.127), loop(1.752, 1.716, 0.092, 0.112, 0.118)], plain(0.9), { size: [60, 10], tint: "band" }),
  // A kerchief tied in the nape.
  worn("kerchief", "kerchief", [half(1.7, [[0, 0.103, 1.726], [0.03, 0.1, 1.724], [0.062, 0.081, 1.704], [0.0785, 0.03, 1.69], [0.079, -0.03, 1.66], [0.058, -0.084, 1.625], [0, -0.108, 1.61]]), half(1.7, [[0, 0.114, 1.73], [0.034, 0.11, 1.728], [0.07, 0.088, 1.706], [0.089, 0.032, 1.69], [0.089, -0.034, 1.66], [0.065, -0.096, 1.618], [0, -0.124, 1.6]]), loop(1.775, 1.72, 0.092, 0.105, 0.124), loop(1.806, 1.78, 0.062, 0.066, 0.086), point(12, [0, 1.814, -0.012])], ({ j, p }) => grey((j < 1 ? 0.7 : 0.95) * mix(0.88, 1.02, smooth(1.64, 1.8, p[1])))),
  ...[-1, 1].map((s) => worn("kerchief-end" + (s > 0 ? 1 : 0), "kerchief", [[1.62, 0.008, -0.118, 0.014], [1.606, 0.022, -0.15, 0.02], [1.545, 0.046, -0.166, 0.024], [1.49, 0.056, -0.158, 0.004]].map(([y, x, z, w]) => [[x - w, y, z], [x, y, z + 0.008], [x + w, y, z], [x, y, z - 0.012]].map(([a, b, c]) => [a * s, b, c])), ({ j }) => grey(j > 2 ? 0.8 : 1), { size: [16, 30], soft: 0.1, tint: "knot" })),
  // The scarf with flowers, tied under her chin.
  worn("shawl", "shawl", SHAWL, ({ j, p }) => grey((j < 1 ? 0.62 : 0.96) * mix(0.84, 1.02, smooth(1.5, 1.78, p[1]))), { size: [110, 80], bones: ([, y]) => { const t = smooth(1.42, 1.54, y); return [["torso", 1 - t], ["head", t]]; } }),
  worn("shawl-chin", "shawl", [[0.083, 1.575, 0.03, 0.03], [0.064, 1.542, 0.05, 0.022], [0.034, 1.527, 0.076, 0.017], [0.006, 1.523, 0.092, 0.015]].map(([x, y, z, h]) => [[x - 0.01, y - h, z - 0.004], [x + 0.006, y - h * 0.6, z + 0.012], [x + 0.006, y + h * 0.6, z + 0.014], [x - 0.01, y + h, z]]), plain(0.82), { sides: true, size: [20, 30] }),
  worn("shawl-knot", "shawl", [[1.5, 0.012, 0.006], [1.508, 0.02, 0.014], [1.532, 0.021, 0.015], [1.54, 0.011, 0.006]].map(([y, x, z]) => [[-x, y, 0.098], [0, y, 0.098 + z * 1.3], [x, y, 0.098], [0, y, 0.098 - z]]), plain(1), { size: [20, 16] }),
  worn("shawl-end", "shawl", [[1.522, 0.012, 0.1, 0.01], [1.5, 0.036, 0.122, 0.02], [1.452, 0.066, 0.143, 0.026], [1.43, 0.085, 0.145, 0.004]].map(([y, x, z, w]) => [[x - w, y - w * 0.3, z], [x, y, z + 0.008], [x + w, y + w * 0.3, z], [x, y, z - 0.008]]), ({ j }) => grey(j > 2 ? 0.8 : 1), { sides: true, size: [16, 30], soft: 0.1 }),
  ...[[2.75, 1.15, 0.05, 0xfff2e2], [0.62, 0.95, 0.042, 0xff9ab8], [-0.8, 0.85, 0.046, 0xffd25a, 0xd8602c], [1.95, 0.5, 0.045, 0xffd25a, 0xd8602c], [-2.05, 0.62, 0.047, 0xfff2e2], [3.14, 0.2, 0.046, 0xff9ab8]].flatMap(([a, b, r, hex, mid], i) => flower(i, [a, b, r], hex, mid)),
  // Her plait comes out of it and lies on her chest.
  { id: "plait", for: "head:shawl", size: [30, 70], soft: 0.12, tint: "hair", bones: ([, y]) => { const t = smooth(1.44, 1.56, y); return [["torso", 1 - t], ["head", t]]; }, paint: ({ i, j }) => grey((i + j) % 2 ? 0.98 : 0.74), rows: lady([[1.56, -0.06, 0.05, 0.014], [1.5, -0.083, 0.082, 0.024], [1.465, -0.09, 0.106, 0.018], [1.43, -0.094, 0.136, 0.026], [1.395, -0.096, 0.15, 0.019], [1.36, -0.096, 0.163, 0.025], [1.325, -0.095, 0.165, 0.018], [1.29, -0.093, 0.165, 0.022], [1.262, -0.092, 0.162, 0.012], [1.225, -0.091, 0.16, 0.017], [1.205, -0.09, 0.158, 0.004]].map(([y, x, z, r]) => [[x - r, y, z - 0.004], [x, y, z + r], [x + r, y, z - 0.004], [x, y, z - r]])) },
];

// ---------- on their eyes ----------
const ringed = (x, y, z, r, d, n = 8) => [[r, 0], [r * 1.02, d], [r * 0.7, d], [0, d * 0.7]].map(([k, o], j) => (j === 3 ? point(n, [x, y, z + o]) : Array.from({ length: n }, (_, i) => { const a = ((i + 0.5) / n) * 2 * PI; return [x + cos(a) * k, y + sin(a) * k, z + o]; })));
const eyewear = [
  // Goggles on his forehead, or on his cap.
  ...[["goggles", "eyes:goggles", 1.722, 0.108, 0.094], ["goggles-cap", "eyes:capped", 1.765, 0.118, 0.1]].flatMap(([id, on, y, z, x]) => [
    { id: id + "-band", for: on, size: [60, 10], soft: 0.1, bones: bonesHead, paint: own(0x2c2a28), rows: () => [loop(y - 0.012, y - 0.03, x - 0.014, z - 0.004, 0.11), loop(y - 0.012, y - 0.03, x - 0.005 + (id === "goggles" ? 0 : 0.008), z + 0.004, id === "goggles" ? 0.118 : 0.132), loop(y + 0.01, y - 0.008, x - 0.007 + (id === "goggles" ? 0 : 0.008), z + 0.002, id === "goggles" ? 0.116 : 0.131), loop(y + 0.011, y - 0.007, x - 0.016, z - 0.006, 0.108)] },
    { id: id + "-glass", for: on, sides: true, ring: true, size: [20, 16], soft: 0, bones: bonesHead, deep: 0, tint: undefined, paint: ({ j }) => hue(j < 2 ? 0x8a949a : j < 3 ? 0xf0b24a : 0xffd68a), rows: () => ringed(0.037, y - 0.002, z + 0.003, 0.03, 0.018).map((r) => r.map(([a, b, c]) => [a, b, c - abs(a) * 0.28 + 0.006])) },
  ]),
  // Round, of gold, on the nose of whoever reads maps.
  { id: "glasses", for: "eyes:glasses", sides: true, size: [20, 14], soft: 0, bones: bonesHead, deep: 0, paint: ({ j }) => hue(j < 2 ? 0xe0b848 : 0xf4e6b0), rows: () => ringed(0.0345, 1.659, 0.1185, 0.0235, 0.006).map((r) => r.map(([a, b, c]) => [a, b, c - abs(a) * 0.3 + 0.006])) },
  // A patch over one eye, its band goes askew around his head.
  { id: "eyepatch", for: "eyes:patch", ring: false, away: [0, 1.66, 0], size: [16, 16], soft: 0.1, bones: bonesHead, deep: 0, paint: own(0x1a1716), rows: () => [[1.632, 0.03, 0.044], [1.645, 0.016, 0.056], [1.672, 0.013, 0.06], [1.684, 0.018, 0.056]].map(([y, a, b]) => [a, (a + b) / 2, b].map((x, i) => [x, y, [0.1125, 0.1155, 0.098][i] - (x - 0.03) * 0.12])) },
  { id: "eyepatch-band", for: "eyes:patch", size: [60, 8], soft: 0.1, bones: bonesHead, deep: 0, paint: own(0x1a1716), rows: () => [[-0.006, -0.003], [-0.006, 0.0035], [0.006, 0.0035], [0.006, -0.003]].map(([h, d]) => [[0.06, 1.68, 0.089], [0.0765, 1.66, 0.04], [0.0795, 1.655, -0.02], [0.062, 1.665, -0.085], [0, 1.69, -0.11], [-0.061, 1.71, -0.084], [-0.0775, 1.72, -0.02], [-0.0725, 1.723, 0.044], [-0.044, 1.722, 0.089], [0.0, 1.709, 0.106], [0.03, 1.697, 0.1045]].map(([x, y, z]) => { const l = hypot(x, z); return [x * (1 + d / l), y + h, z * (1 + d / l)]; })) },
];

// ---------- on their backs ----------
const packs = [
  { ...his("pack-body"), size: [70, 50] }, { ...his("pack-flap"), size: [50, 40] }, { ...his("pack-pocket"), size: [40, 30] }, { ...his("bigpack-roll"), id: "pack-roll", size: [40, 40] },
].map((p, i) => ({ ...p, for: "over:pack", tint: i === 3 ? "roll" : "pack", paint: ({ p: q }) => grey((i === 1 ? 1 : i === 2 ? 0.86 : 0.92) * mix(0.84, 1, smooth(1.0, 1.4, q[1]))), bones: () => [["torso", 1]], rows: (l) => p.rows(l).map((v) => v.map(([x, y, z]) => [x, y, z + 0.02])) }));
packs.push({ ...his("strap-pack-jacket"), id: "pack-strap", for: "over:pack", size: [16, 70], tint: "strap", paint: plain(0.9) });

// Nothing of this is worn by the dead: every line of it asks for somebody who lives. And nothing of the dead by them: what they wear has an l-
// before its name, here and in folk3d.js, whoever else calls something of his own a straw hat.
// The whole crowd shares one sheet: what has one clean colour needs few dots on it, only faces, checks and stripes want sharp edges.
const FINE = /^(head|nose|brow|lid|plaid|stripes|quilt|flower|mask-pane|belt-buckle|goggles|glasses|eyepatch|beard-stubble|hair-stubble|hair-shaved|bandolier)/;
const theirs = (v) => (v === "always" ? "" : v.replace(/:(?!(none|yes|no|man|lady)(&|$))/g, ":l-") + "&") + "skin:living";
export const PIECES = [...body, ...hairs, ...shirts, ...jackets, ...overs, ...lower, ...shoes, ...hats, ...eyewear, ...packs].map((p) => ({ deep: 0.7, ...p, id: "l-" + p.id, with: undefined, for: [p.for].flat().map(theirs), size: FINE.test(p.id) ? p.size : p.size.map((v) => max(8, Math.round(v * 0.66))) }));
