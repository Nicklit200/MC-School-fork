// What protects him: four kinds of armour, the gloves that come with three of them, and what he puts on his head. The cages are like those
// of man.js, see cage.js. What lies on his trunk is measured from his skin, so nothing of him comes through. Whatever is hard is a plate: a
// few clean planes, and an edge all around that goes back to the cloth and catches the light. Bands, buckles and lines of gold are pieces of
// their own: so their colour ends exactly where they end, however small the sheet gets.
import { mix, smooth } from "../tracer.js";
import { eight, facets, half, hue, over, point, stroke } from "./cage.js";
import { PIECES as MAN, bonesArm, bonesHead, bonesTrunk, her, slim } from "./man.js";

const { abs, cos, hypot, max, min, sign, sin, PI } = Math, D = PI / 180;
const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], unit = (a) => add([0, 0, 0], a, 1 / (hypot(...a) || 1));
const his = (id) => MAN.find((p) => p.id === id);

// ---------- where his skin is ----------
// His trunk, and his shorts below the waist: trousers lie as close as they do.
const SKIN = ["trunk", "shorts"].flatMap((id) => facets(his(id)).fields).flatMap(({ q: [a, b, c, d] }) => [[a, b, c], [a, c, d]]);
// From a point inside of him straight outwards: the place so far over his skin.
function skin(o, v, more = 0) {
  let far = 0;
  for (const [a, b, c] of SKIN) {
    const e = add(b, a, -1), f = add(c, a, -1), p = cross(v, f), det = dot(e, p);
    if (abs(det) < 1e-12) continue;
    const s = add(o, a, -1), u = dot(s, p) / det, q = cross(s, e), w = dot(v, q) / det;
    if (u > -1e-6 && w > -1e-6 && u + w < 1.000001) far = max(far, dot(f, q) / det);
  }
  return add(o, v, far + more);
}
// Around his trunk in ten corners: a broad flat plane in front and at the back, four planes on each side. So far over his skin, one number or
// one for each of the five corners from the front to the back.
const turn = (y, l) => [...l.map(([x, z, h = y]) => [-x, h, z]).reverse(), ...l.map(([x, z, h = y]) => [x, h, z])];
const FIVE = [36, 62, 90, 112, 140].map((a) => a * D);
const ring = (y, d) => turn(y, FIVE.map((a, k) => { const [x, , z] = skin([0, y, -0.005], [sin(a), 0, cos(a)], d[k] ?? d); return [x, z]; }));
// The same close around his neck: how high in front and behind, how wide, how far to the front and to the back.
const nape = (front, back, x, f, b) => turn(front, [30, 60, 90, 120, 150].map((a) => [sin(a * D) * x, cos(a * D) * (a < 90 ? f : b) - 0.012, mix(front, back, (1 - cos(a * D)) / 2)]));
// Around his neck or his head: how high in front and how high behind, how wide, how far to the front and to the back.
const NECK = [0, 30, 60, 90, 120, 150, 180].map((a) => a * D);
const loop = (front, back, x, f, b, z = 0) => half(front, NECK.map((a) => [sin(a) * x, z + (cos(a) > 0 ? f : b) * cos(a), mix(front, back, (1 - cos(a)) / 2)]));
// Around his arm: over his skin by d, or by [inside, outside, in front, behind].
const ARM = his("arm").rows(0), ROUND = eight([0, 0, 0, 1, 1, 1, 1]);
function sleeve(y, d) {
  let j = 0;
  while (j < ARM.length - 2 && y > ARM[j + 1][0][1]) j++;
  const a = ARM[j], b = ARM[j + 1], t = (y - a[0][1]) / (b[0][1] - a[0][1]), [i, o, f, k] = d.length ? d : [d, d, d, d];
  return ROUND.map(([c, , s], n) => [mix(a[n][0], b[n][0], t) + c * (c > 0 ? o : i), y, mix(a[n][2], b[n][2], t) + s * (s > 0 ? f : k)]);
}

// ---------- whom it follows ----------
const share = (a, b, t) => [[a, 1 - t], [b, t]], only = (name) => () => [[name, 1]];
// Cloth over the shoulder stays with his trunk, and so does the top of the sleeve below it (bonesArm): the bend is where his joint is.
const bonesCoat = (p) => (p[1] < 1.2 ? bonesTrunk(p) : [["torso", 1]]);
// What hangs down over his trousers goes with his legs, but in the middle it stays between them.
const bonesFlap = ([x, y]) => (y > 0.965 ? bonesTrunk([x, y]) : share("hips", "thigh", smooth(0.965, 0.83, y) * smooth(0, 0.07, abs(x))));
// A buckle or a pouch does not bend: all of it has the same share.
const stiff = (t) => () => share("hips", "torso", t);
const fit = (l) => (l ? her : (r) => r), thin = (l) => (l ? (r) => slim(r, 0.206, 0.86) : (r) => r);

// ---------- paint ----------
const cloth = (hex, low = 0.84) => { const c = hue(hex); return ({ p }) => over(over([0, 0, 0], c, low), c, smooth(1.0, 1.4, p[1])); };
// The same with a belt: its lowest rows have colours of their own.
const belted = (rows, hex) => { const l = rows.map(hue), rest = cloth(hex); return (s) => l[s.j] || rest(s); };
const flat = (hex) => { const c = hue(hex); return () => c; };
const rim = (rows) => [...rows[0], ...rows.slice(1).map((r) => r.at(-1)), ...rows.at(-1).slice(0, -1).reverse(), ...rows.slice(1, -1).reverse().map((r) => r[0]), rows[0][0]];
// A plate is lighter above than below, and lightest along its edge.
const shine = (hex, light, { wide = 0.0065, k = 0.75, low = 0.86 } = {}) => (rows) => {
  const l = rim(rows), ys = l.map((p) => p[1]), a = min(...ys), b = max(...ys), c = hue(hex), e = hue(light);
  return (s) => over(over(over([0, 0, 0], c, low), c, smooth(a, b, s.p[1])), e, k * smooth(0, 0.7, stroke(s.p, l, wide)));
};

// ---------- plates ----------
// rows: the outside of a plate from below upwards. back: where the edge ends for a point of it. The edge goes all around, but tuck: the upper
// one lies below the next plate and is left out.
function plate(rows, back, tuck = 0) {
  const H = rows.length, W = rows[0].length, near = (v, n) => max(0, min(n - 1, v));
  return Array.from({ length: H + 2 - tuck }, (_, j) => Array.from({ length: W + 2 }, (_, i) => (j && i && j <= H && i <= W ? rows[j - 1][i - 1] : back(rows[near(j - 1, H)][near(i - 1, W)]))));
}
const open = { ring: false, soft: 0.1 };
const slab = (id, on, rows, back, paint, more = {}) => ({ id, for: on, ...open, away: [0, 1.28, 0], size: [70, 70], bones: bonesTrunk, paint: paint(rows), ...more, rows: (l) => (more.fit || fit)(l)(plate(rows, back, more.tuck)) });
// One row of something that is the same on both sides, from the middle outwards: [x, z, y].
const both = (y, l) => [...l.filter(([x]) => x > 0).reverse().map(([x, z, h = y]) => [-x, h, z]), ...l.map(([x, z, h = y]) => [x, h, z])];
const forward = (d, w = 0.004) => ([x, y, z]) => [x + sign(x) * w, y, z - d], behind = (d, w = 0.004) => ([x, y, z]) => [x + sign(x) * w, y, z + d];
// A narrow band along a line of points: from so far below it to so far above, out by d. from: a place inside, the band looks away from it.
const band = (id, on, line, [lo, hi, d], hex, from, more = {}) => {
  const at = (p, y, k) => { const o = unit([p[0] - from[0], 0, p[2] - from[2]]); return [p[0] + o[0] * k, p[1] + y, p[2] + o[2] * k]; };
  return { id, for: on, ...open, away: from, size: [30, 8], bones: bonesTrunk, paint: flat(hex), ...more, rows: (l) => (more.fit || fit)(l)([[lo, d], [hi, d], [hi, -0.014]].map(([y, k]) => line.map((p) => at(p, y, k)))) };
};
// Around an arm or a leg, from the front over the outside to the back in three big planes: rows from the rim upwards, [how high outside, how
// high in front and behind, middle x, how far outwards, to the front, to the back].
const WRAP = [8, 62, 118, 172].map((a) => a * D);
const shell = (list, around = WRAP) => list.map(([y, e, x, o, f, b = f]) => around.map((a) => [x + sin(a) * o, mix(e, y, max(0, sin(a))), cos(a) > 0 ? cos(a) * f : cos(a) * b]));
const inward = (k, [cx, cy, cz]) => ([x, y, z]) => [mix(cx, x, k), cy === null ? y : mix(cy, y, k), mix(cz, z, k)];
// Her shoulders are narrower than his, but her arms hang where his do: what lies on a shoulder has to reach further in.
const onShoulder = (l) => (l ? (r) => thin(1)(r).map((q) => q.map(([x, y, z]) => [x - max(0, 0.2 - x) * 0.35, y, z])) : (r) => r);
// It bends with the sleeve below it: a stiff one would let the cloth through as soon as he raises his arm.
const SHOULDER = { sides: true, fit: onShoulder, away: [0.2, 1.33, 0], size: [60, 60], bones: bonesArm }, FOREARM = { sides: true, fit: thin, away: [0.212, 0.95, 0], size: [40, 56], bones: only("low") };
// A small box: its middle, how wide, how high, how deep, turned around itself by a and leaning back by b.
function box([x, y, z], [w, h, d], a = 0, b = 0) {
  const at = (u, v, o) => { const q = o * cos(b) - v * sin(b), r = v * cos(b) + o * sin(b); return [x + u * cos(a) + q * sin(a), y + r, z + q * cos(a) - u * sin(a)]; }, r = (v) => [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, o]) => at((i * w) / 2, v, (o * d) / 2));
  return [point(4, at(0, -h / 2, 0)), r(-h / 2), r(h / 2), point(4, at(0, h / 2, 0))];
}
const block = (id, on, o, size, hex, { a = 0, b = 0, ...more } = {}) => ({ id, for: on, size: [16, 16], soft: 0, bones: bonesTrunk, paint: flat(hex), rows: (l) => fit(l)(box(o, size, a, b)), ...more });

// ---------- the bulletproof vest ----------
const VEST = "body:vest", SHIRT = 0x4d5a66, SAND = 0x9f9a80, PALE = 0xb7b297, EARTH = 0x77735c, INK = 0x262c30;
const VESTFRONT = [both(1.08, [[0.07, 0.139], [0.108, 0.127]]), both(1.112, [[0.082, 0.146], [0.136, 0.12]]), both(1.302, [[0.088, 0.173], [0.146, 0.133]]), both(1.386, [[0.082, 0.16], [0.124, 0.134]]), both(1.43, [[0.07, 0.14], [0.1, 0.12]])];
const VESTBACK = [both(1.08, [[0.07, -0.128], [0.108, -0.112]]), both(1.112, [[0.082, -0.13], [0.136, -0.1]]), both(1.29, [[0.088, -0.158], [0.146, -0.118]]), both(1.388, [[0.082, -0.156], [0.124, -0.134]]), both(1.434, [[0.07, -0.142], [0.1, -0.124]])];
// Over his shoulder from the front to the back. Beside the neck it does not climb up on it.
const STEPS = [8, 40, 68, 96, 134, 172].map((a) => a * D);
// The same below a heavy plate: its ends go in behind it.
const FEW = [24, 66, 114, 158].map((a) => a * D), DIVE = [0.006, 0.026, 0.026, 0.006];
const strap = (a, b, thick, steps = STEPS) => steps.map((s, n) => {
  const v = [0, sin(s), cos(s)], [l, r] = [a, b].map((x) => skin([x, 1.37, 0], v)), y = (l[1] + r[1]) / 2, z = (l[2] + r[2]) / 2, lean = min(0.012, max(-0.012, (l[1] - r[1]) / 2)), d = thick[n] ?? thick;
  return [[a - 0.003, 0.002, lean], [a, d, lean], [b, d, -lean], [b + 0.003, 0.002, -lean]].map(([x, k, up]) => [x, y + v[1] * k + up, z + v[2] * k]);
});
// Something small on a strap: how far from the middle, how far up over the shoulder in degrees, how far over his skin.
const onStrap = (id, on, x, rise, d, size, hex, more = {}) => block(id, on, skin([x, 1.37, 0], [0, sin(rise * D), cos(rise * D)], d), size, hex, { a: 0.12, b: rise * D * 0.75, ...more });
// A pouch: a box with a lid that stands out a little. The first point: the middle of its back below. a: turned outwards.
function pouch([x, y, z], a, w, h, d) {
  const c = cos(a), s = sin(a), at = (u, v, o) => [x + u * c + o * s, y + v, z + o * c - u * s];
  return [[0.004, 0, 1], [0.008, d - 0.004, 1], [h * 0.58, d, 1], [h * 0.56, d + 0.007, 1.08], [h * 0.97, d + 0.004, 1.08], [h, 0, 1.04]].map(([v, o, k]) => [at(-w * k, v, 0), at(-w * k, v, o), at(w * k, v, o), at(w * k, v, 0)]);
}
const bag = (id, on, o, a, [w, h, d], low, lid) => ({ id, for: on, ...open, soft: 0.06, away: [0, 1.1, 0], size: [32, 44], bones: stiff(0.93), paint: ({ j }) => hue(j > 2 ? lid : low), rows: (l) => fit(l)(pouch(o, a, w, h, d)) });
// Cloth below the armour: its end is tucked deep into the trousers, then a belt or a fold, over the shoulders and close to the neck.
const TUCKED = -0.045;
// A belt over the one of his trousers: in front it is one flat plane, so its corners there stand out more. Its rows, from below.
const belt = [ring(0.955, TUCKED), ring(0.948, 0.004), ...[0.941, 1.006].map((y) => ring(y, [0.037, 0.025, 0.02, 0.02, 0.027]))];
const above = (d) => [ring(1.3, d), ring(1.436, d), ring(1.472, d)], neckEnd = nape(1.486, 1.51, 0.054, 0.058, 0.066);
// The sleeve from its elbow up: three rows around the elbow, or it would fold like a hose. Its cap lies over the shoulder and ends inside of the
// cloth beside the neck. top: its rows there, a few less where a shell covers it.
const upper = (d, top) => [sleeve(1.05, [d - 0.002, d - 0.001, d - 0.003, d + 0.004]), sleeve(1.088, [d + 0.002, d + 0.004, d + 0.006, d]), sleeve(1.12, [d - 0.003, d - 0.003, d - 0.005, d - 0.001]), ...top.map((y) => sleeve(y, d)), point(8, [0.12, 1.466 + d, 0])];
const vest = [
  { id: "vest-shirt", for: VEST, size: [130, 110], soft: 0.45, bones: bonesCoat, paint: cloth(SHIRT), with: ["vest-shirt", "vest-plate*", "vest-belt", "vest-strap"],
    rows: (l) => fit(l)([ring(0.955, TUCKED), ring(1.026, 0.004), ring(1.036, 0.015), ring(1.066, 0.017), ring(1.1, 0.008), ...above(0.008), nape(1.478, 1.5, 0.078, 0.079, 0.088), nape(1.497, 1.527, 0.071, 0.076, 0.085), nape(1.496, 1.526, 0.063, 0.068, 0.077), neckEnd]) },
  { id: "vest-sleeve", for: VEST, sides: true, size: [70, 150], soft: 0.3, bones: bonesArm, paint: cloth(SHIRT, 0.9), rows: (l) => thin(l)([sleeve(0.84, -0.005), sleeve(0.82, 0.006), sleeve(0.852, 0.01), sleeve(0.858, 0.007), ...upper(0.01, [1.33, 1.396, 1.431, 1.456])]) },
  // On both sides a band from the plate in front to the one at the back.
  { id: "vest-belt", for: VEST, sides: true, ...open, soft: 0.3, away: [0, 1.15, 0], size: [36, 24], bones: bonesTrunk, paint: flat(EARTH), rows: (l) => fit(l)([[1.096, 0.004], [1.094, 0.018], [1.206, 0.018], [1.208, 0.004]].map(([y, d]) => [44, 70, 98, 126].map((a) => skin([0, y, -0.005], [sin(a * D), 0, cos(a * D)], d)))) },
  slab("vest-plate-front", VEST, VESTFRONT, forward(0.035), shine(SAND, PALE), { size: [90, 90], with: ["vest-plate*", "vest-strap", "vest-pouch*"] }),
  slab("vest-plate-back", VEST, VESTBACK, behind(0.035), shine(SAND, PALE), { size: [90, 90] }),
  { id: "vest-strap", for: VEST, sides: true, ...open, soft: 0.15, away: [0.1, 1.37, 0], size: [28, 80], bones: bonesCoat, paint: flat(0x8e8a72), rows: (l) => fit(l)(strap(0.074, 0.13, 0.022)) },
  ...[[-0.086, -0.42, 0.134], [0, 0, 0.142], [0.086, 0.42, 0.134]].map(([x, a, z], i) => bag("vest-pouch" + i, VEST, [x, 1.074, z], a, [0.034, 0.1, 0.034], EARTH, 0x8b866c)),
  // A buckle on each strap, a radio on one of them.
  onStrap("vest-buckle", VEST, 0.102, 17, 0.026, [0.064, 0.02, 0.01], INK, { sides: true }),
  onStrap("vest-plate-radio", VEST, 0.1, 37, 0.036, [0.046, 0.082, 0.03], INK),
  onStrap("vest-plate-aerial", VEST, 0.112, 50, 0.064, [0.007, 0.13, 0.007], 0x14181a, { b: 0.12 }),
];

// ---------- the heavy vest ----------
const ARMOR = "body:armor", STEEL = 0x636f61, GLEAM = 0x838e7f, DUSK = 0x343b37, WEB = 0x3f4740;
const ARMORFRONT = [both(1.15, [[0.074, 0.158], [0.116, 0.138]]), both(1.19, [[0.092, 0.17], [0.148, 0.132]]), both(1.318, [[0.096, 0.203], [0.164, 0.146]]), both(1.4, [[0.086, 0.18], [0.144, 0.138]]), both(1.446, [[0.07, 0.152], [0.106, 0.128]])];
const ARMORBACK = [both(1.13, [[0.074, -0.138], [0.116, -0.116]]), both(1.17, [[0.092, -0.146], [0.148, -0.11]]), both(1.312, [[0.096, -0.182], [0.164, -0.13]]), both(1.4, [[0.086, -0.174], [0.144, -0.134]]), both(1.452, [[0.07, -0.156], [0.106, -0.128]])];
// What hangs before his hips is two plates side by side, and each of them goes with its own leg: one sheet over both of them would be torn
// askew whenever he runs. Rows of one of them: [y, then x and z of its edge in the middle, of the corner and of its outer edge].
const hang = (l) => l.map(([y, a, b, c]) => [a, b, c].map(([x, z]) => [x, y, z])), HANG = { sides: true, away: [0.06, 0.88, 0], bones: () => share("hips", "thigh", 0.85) };
// Behind the two of them a tongue of cloth hangs down from his belt.
const tongue = (id, on, low, w, z, hex) => ({ id, for: on, ...open, away: [0, 0.9, 0], size: [16, 24], bones: only("hips"), paint: flat(hex), rows: (l) => fit(l)(plate([both(low, [[w * 0.8, z]]), both(low + 0.03, [[w, z + 0.004]]), both(0.95, [[w, z - 0.026]])], forward(0.012))) });
const FLAP = hang([[0.742, [0.007, 0.15], [0.058, 0.148], [0.09, 0.137]], [0.776, [0.007, 0.156], [0.072, 0.152], [0.108, 0.137]], [0.884, [0.007, 0.152], [0.076, 0.147], [0.116, 0.128]], [0.95, [0.007, 0.104], [0.074, 0.1], [0.11, 0.084]]]);
const ARMSHELL = shell([[1.262, 1.29, 0.212, 0.092, 0.088], [1.372, 1.372, 0.212, 0.1, 0.099], [1.45, 1.436, 0.204, 0.076, 0.088], [1.516, 1.488, 0.132, 0.022, 0.062]]);
const ARMPLATE = shell([[0.872, 0.872, 0.212, 0.05, 0.054], [0.975, 0.975, 0.212, 0.074, 0.073], [1.046, 1.03, 0.212, 0.074, 0.074]]);
// A collar that stands up around his neck: its foot and its upper edge in seven places from the front to the back, [x, z, y].
const collar = (foot, top, thick, inner) => [half(1.45, foot), half(1.5, top), half(1.5, top.map(([x, z, y]) => { const l = hypot(x, z + 0.012) || 1; return [x * (1 - thick / l), z - ((z + 0.012) * thick) / l, y + 0.002]; })), inner];
const FOOT = [[0, 0.128, 1.44], [0.066, 0.12, 1.448], [0.108, 0.078, 1.474], [0.122, 0, 1.488], [0.106, -0.075, 1.476], [0.06, -0.122, 1.458], [0, -0.13, 1.452]];
const inside = loop(1.47, 1.5, 0.07, 0.066, 0.066, -0.012);
const tight = { sides: true, size: [70, 130], soft: 0.3, bones: bonesArm, rows: (l) => thin(l)([sleeve(0.84, -0.005), sleeve(0.83, 0.006), ...upper(0.011, [1.34, 1.404, 1.45])]) };
const armor = [
  // The belt and the broad band around his belly are rows of the cloth. The belt lies over the one of his trousers.
  { id: "armor-cloth", for: ARMOR, size: [100, 100], soft: 0.4, bones: bonesCoat, paint: belted([INK, INK, INK, INK, WEB], DUSK), with: ["armor-cloth", "armor-front", "armor-back", "armor-pouch*", "armor-collar"],
    rows: (l) => fit(l)([...belt, ring(1.008, 0.016), ring(1.19, 0.024), ...above(0.01), neckEnd]) },
  { id: "armor-sleeve", for: ARMOR, ...tight, paint: cloth(DUSK, 0.95) },
  block("armor-buckle", ARMOR, [0, 0.973, 0.13], [0.064, 0.046, 0.016], 0x8d8767, { bones: only("hips") }),
  slab("armor-front", ARMOR, ARMORFRONT, forward(0.05), shine(STEEL, GLEAM), { size: [90, 90] }),
  slab("armor-back", ARMOR, ARMORBACK, behind(0.045), shine(STEEL, GLEAM), { size: [90, 90] }),
  tongue("armor-tongue", ARMOR, 0.756, 0.058, 0.13, 0x3a423b),
  slab("armor-flap", ARMOR, FLAP, forward(0.02), shine(STEEL, GLEAM, { low: 0.8 }), { ...HANG, size: [40, 60], tuck: 1 }),
  { id: "armor-collar", for: ARMOR, size: [90, 36], soft: 0.12, bones: only("torso"), paint: ({ j }) => hue(j === 1 ? 0x919b8c : j ? DUSK : STEEL), rows: (l) => fit(l)(collar(FOOT, [[0, 0.112, 1.482], [0.052, 0.107, 1.5], [0.092, 0.066, 1.545], [0.106, -0.006, 1.562], [0.096, -0.07, 1.566], [0.056, -0.11, 1.57], [0, -0.118, 1.571]], 0.014, inside)) },
  { id: "armor-strap", for: ARMOR, sides: true, ...open, soft: 0.15, away: [0.1, 1.37, 0], size: [20, 50], bones: bonesCoat, paint: flat(WEB), rows: (l) => fit(l)(strap(0.096, 0.14, DIVE, FEW)) },
  slab("armor-shoulder", ARMOR, ARMSHELL, inward(0.8, [0.205, 1.35, 0]), shine(STEEL, GLEAM), SHOULDER),
  slab("armor-bracer", ARMOR, ARMPLATE, inward(0.7, [0.212, null, 0]), shine(STEEL, GLEAM), FOREARM),
  ...[[-0.09, -0.4, 0.13], [0.09, 0.4, 0.13]].map(([x, a, z], i) => bag("armor-pouch" + i, ARMOR, [x, 1.056, z], a, [0.04, 0.09, 0.04], 0x6f6950, 0x827b60)),
];

// ---------- titanium ----------
const TITAN = "body:titanarmor", NIGHT = 0x2b343d, DEEP = 0x4c86b0, BLUE = 0x5b97c2, SKY = 0x6fabd6, ICE = 0xd3ebf8, GOLD = 0xd6a53c;
// The breast in three plates, each of them two planes that meet in a ridge, and a side; the upper one stands out over the next.
const lame = (l) => l.map(([y, [z0, dy], [x1, z1], [x2, z2, up]]) => both(y, [[0, z0, y - dy], [x1, z1], [x2, z2, y + up]]));
const LAMES = [
  lame([[1.276, [0.184, 0.016], [0.088, 0.174], [0.15, 0.116, 0.028]], [1.334, [0.21, 0.004], [0.092, 0.19], [0.162, 0.122, 0.012]], [1.414, [0.18, 0.002], [0.086, 0.16], [0.15, 0.106, -0.004]], [1.458, [0.146, 0.006], [0.07, 0.132], [0.112, 0.102, -0.002]]]),
  lame([[1.16, [0.164, 0.014], [0.08, 0.152], [0.14, 0.098, 0.024]], [1.21, [0.176, 0.01], [0.082, 0.164], [0.153, 0.108, 0.02]], [1.3, [0.168, 0.006], [0.084, 0.158], [0.158, 0.112, 0.014]]]),
  lame([[1.03, [0.15, 0.014], [0.072, 0.138], [0.126, 0.09, 0.024]], [1.088, [0.162, 0.01], [0.074, 0.15], [0.136, 0.098, 0.02]], [1.186, [0.154, 0.006], [0.074, 0.142], [0.142, 0.1, 0.014]]]),
];
const blade = (rows) => rows.map((r) => r.map(([x, z, y]) => [x, y, z]));
const BLADES = [blade([[[0.03, -0.148, 1.214], [0.104, -0.14, 1.226], [0.15, -0.1, 1.25]], [[0.03, -0.17, 1.316], [0.114, -0.158, 1.32], [0.164, -0.108, 1.33]], [[0.03, -0.166, 1.404], [0.106, -0.15, 1.406], [0.15, -0.106, 1.4]], [[0.03, -0.146, 1.45], [0.084, -0.134, 1.452], [0.116, -0.112, 1.446]]]), blade([[[0.028, -0.126, 1.046], [0.092, -0.12, 1.056], [0.13, -0.084, 1.074]], [[0.028, -0.148, 1.236], [0.104, -0.138, 1.24], [0.148, -0.098, 1.246]]])];
// Down his back, every plate over the next one below it: [y, z of his back there].
const SPINE = [[1.04, 0.122], [1.118, 0.132], [1.2, 0.144], [1.284, 0.162], [1.368, 0.164]];
const scale = ([y, z], i) => { const w = 0.036 + i * 0.0035; return [both(y, [[0, -z - 0.032, y - 0.014], [w * 0.86, -z - 0.022, y + 0.006]]), both(y + 0.092, [[0, -z - 0.013], [w, -z - 0.001]])]; };
const UPPER = shell([[1.348, 1.364, 0.212, 0.112, 0.104], [1.424, 1.414, 0.21, 0.108, 0.108], [1.484, 1.462, 0.202, 0.076, 0.092], [1.526, 1.498, 0.13, 0.022, 0.064]]), LOWER = shell([[1.216, 1.246, 0.212, 0.093, 0.089], [1.392, 1.388, 0.212, 0.1, 0.096]]);
const BRACER = shell([[0.868, 0.868, 0.212, 0.05, 0.054], [0.98, 0.98, 0.212, 0.076, 0.074], [1.062, 1.034, 0.212, 0.078, 0.076]]);
const HIP = shell([[0.772, 0.752, 0.1, 0.112, 0.122], [0.86, 0.856, 0.1, 0.12, 0.134], [0.964, 0.96, 0.096, 0.068, 0.094]], [10, 52, 92, 122].map((a) => a * D));
const titan = [
  { id: "titan-cloth", for: TITAN, size: [100, 100], soft: 0.4, bones: bonesCoat, paint: belted(Array(4).fill(0x191e22), NIGHT), with: ["titan-cloth", "titan-front*", "titan-blade*", "titan-collar"],
    rows: (l) => fit(l)([...belt, ring(1.008, 0.008), ring(1.08, 0.008), ...above(0.01), neckEnd]) },
  { id: "titan-sleeve", for: TITAN, ...tight, paint: cloth(NIGHT, 0.95) },
  block("titan-buckle", TITAN, [0, 0.973, 0.13], [0.064, 0.044, 0.016], GOLD, { bones: only("hips") }),
  ...LAMES.map((rows, i) => slab("titan-front" + i, TITAN, rows, forward(i ? 0.034 : 0.046), shine([SKY, BLUE, DEEP][i], ICE, { low: 0.9 }), { size: [90, 50], with: ["titan-front*"], tuck: +!!i })),
  band("titan-gold", TITAN, LAMES[0][0], [-0.004, 0.012, 0.004], GOLD, [0, 1.28, -0.06]),
  ...BLADES.map((rows, i) => slab("titan-blade" + i, TITAN, rows, behind(0.036), shine([BLUE, DEEP][i], ICE), { sides: true, size: [50, 60], away: [0.05, 1.28, 0], with: ["titan-blade*", "titan-spine*"], tuck: i })),
  ...SPINE.map((v, i) => slab("titan-spine" + i, TITAN, scale(v, i), behind(0.022), shine(SKY, ICE, { wide: 0.005 }), { size: [30, 30], with: ["titan-spine*", "titan-blade*"], tuck: +(i < 4) })),
  { id: "titan-collar", for: TITAN, size: [90, 36], soft: 0.12, bones: only("torso"), paint: ({ j }) => hue(j === 1 ? ICE : j ? NIGHT : BLUE), rows: (l) => fit(l)(collar(FOOT, [[0, 0.106, 1.486], [0.052, 0.1, 1.492], [0.09, 0.06, 1.518], [0.102, -0.008, 1.535], [0.092, -0.068, 1.54], [0.054, -0.104, 1.543], [0, -0.112, 1.544]], 0.01, inside)) },
  { id: "titan-strap", for: TITAN, sides: true, ...open, soft: 0.1, away: [0.1, 1.37, 0], size: [20, 50], bones: bonesCoat, paint: flat(DEEP), rows: (l) => fit(l)(strap(0.092, 0.142, DIVE, FEW)) },
  slab("titan-shoulder-low", TITAN, LOWER, inward(0.82, [0.205, 1.35, 0]), shine(DEEP, ICE), { ...SHOULDER, tuck: 1 }),
  slab("titan-shoulder", TITAN, UPPER, inward(0.84, [0.2, 1.36, 0]), shine(SKY, ICE), SHOULDER),
  band("titan-shoulder-gold", TITAN, UPPER[0], [-0.004, 0.011, 0.003], GOLD, [0.205, 1.35, 0], { sides: true, fit: onShoulder, bones: bonesArm }),
  slab("titan-bracer", TITAN, BRACER, inward(0.7, [0.212, null, 0]), shine(BLUE, ICE), FOREARM),
  slab("titan-hip", TITAN, HIP, inward(0.84, [0.1, null, 0]), shine(BLUE, ICE), { ...HANG, size: [60, 60], tuck: 1 }),
];

// ---------- the suit of a sapper ----------
const SUIT = "body:suit", MOSS = 0x59614a, LEAF = 0x747c5c, SEAM = 0x3a4031, FERN = 0x8d946f, OCHRE = 0xc49c3e;
const SUITFRONT = [both(1.13, [[0.088, 0.186], [0.13, 0.158]]), both(1.17, [[0.104, 0.2], [0.158, 0.154]]), both(1.33, [[0.104, 0.218], [0.166, 0.166]]), both(1.412, [[0.094, 0.202], [0.138, 0.162]])];
const APRON = hang([[0.654, [0.006, 0.164], [0.062, 0.162], [0.094, 0.15]], [0.69, [0.006, 0.174], [0.082, 0.17], [0.118, 0.15]], [0.836, [0.006, 0.176], [0.094, 0.17], [0.134, 0.146]], [0.915, [0.006, 0.102], [0.09, 0.098], [0.126, 0.08]]]);
// Three broad plates down his back, each over the next one below it.
const SUITBACK = [[1.084, 0.14, 0.116], [1.186, 0.156, 0.13], [1.292, 0.17, 0.134]].map(([y, z, w]) => [both(y, [[w * 0.66, -z - 0.036, y - 0.004], [w, -z - 0.012, y + 0.012]]), both(y + 0.122, [[w * 0.7, -z - 0.02], [w * 1.06, -z + 0.004]])]);
// Sleeves of thick rings, one over the other: [from, to, how thick below, above].
const RINGS = [[0.838, 0.93, 0.026, 0.02], [0.921, 1.035, 0.032, 0.022], [1.026, 1.125, 0.034, 0.024], [1.116, 1.25, 0.036, 0.026]];
const sleeves = cloth(MOSS, 0.9), DARK = hue(0x232819), ringed = (s) => over(sleeves(s), DARK, 0.75 * max(...RINGS.map(([, b]) => (s.p[1] < b ? smooth(b - 0.028, b - 0.006, s.p[1]) : 0))));
const suit = [
  { id: "suit-coat", for: SUIT, size: [130, 110], soft: 0.6, bones: (p) => (p[1] < 0.965 ? bonesFlap(p) : bonesCoat(p)), paint: cloth(MOSS), with: ["suit-coat", "suit-plate-front", "suit-plate-back*", "suit-collar"],
    rows: (l) => fit(l)([ring(0.925, 0.004), ring(0.9, [0.038, 0.032, 0.03, 0.03, 0.03]), ring(0.925, [0.046, 0.04, 0.036, 0.036, 0.036]), ring(1.02, 0.042), ring(1.03, 0.028), ring(1.12, 0.042), ring(1.3, 0.04), ring(1.43, 0.034), ring(1.485, 0.028), nape(1.5, 1.52, 0.09, 0.09, 0.09)]) },
  // Every ring throws its shadow on the one below it.
  { id: "suit-sleeve", for: SUIT, sides: true, size: [80, 160], soft: 0.45, bones: bonesArm, paint: ringed, rows: (l) => thin(l)([sleeve(0.846, -0.004), ...RINGS.flatMap(([a, b, lo, hi]) => [sleeve(a, lo), sleeve(b, hi)]), sleeve(1.241, 0.04), sleeve(1.35, 0.034), sleeve(1.41, 0.029), sleeve(1.45, 0.022), point(8, [0.12, 1.492, 0])]) },
  { id: "suit-collar", for: SUIT, size: [110, 50], soft: 0.4, bones: only("torso"), paint: ({ j }) => hue([MOSS, MOSS, LEAF, SEAM][j]),
    rows: (l) => { const [a, ...r] = collar([[0, 0.182, 1.418], [0.088, 0.164, 1.424], [0.138, 0.1, 1.452], [0.154, 0, 1.474], [0.136, -0.09, 1.462], [0.08, -0.146, 1.446], [0, -0.156, 1.44]], [[0, 0.168, 1.548], [0.08, 0.15, 1.55], [0.124, 0.088, 1.57], [0.137, -0.004, 1.586], [0.12, -0.086, 1.594], [0.07, -0.134, 1.598], [0, -0.144, 1.599]], 0.021, loop(1.47, 1.5, 0.08, 0.078, 0.078, -0.012)); return fit(l)([a.map(([x, y, z]) => [x * 0.86, y - 0.012, z * 0.8]), a, ...r]); } },
  slab("suit-plate-front", SUIT, SUITFRONT, forward(0.045), shine(LEAF, FERN), { size: [90, 80] }),
  band("suit-stripe", SUIT, both(1.36, [[0.066, 0.2125]]), [-0.013, 0.013, 0.003], OCHRE, [0, 1.36, 0]),
  tongue("suit-tongue", SUIT, 0.68, 0.066, 0.142, 0x4b533d),
  slab("suit-plate-apron", SUIT, APRON, forward(0.024), shine(LEAF, FERN, { low: 0.75 }), { ...HANG, size: [44, 80], tuck: 1 }),
  ...SUITBACK.map((rows, i) => slab("suit-plate-back" + i, SUIT, rows, behind(0.03), shine(LEAF, FERN), { size: [70, 34], with: ["suit-plate-back*"], tuck: +(i < 2) })),
];

// ---------- gloves ----------
// His hands again, a little thicker, with a cuff over the end of the sleeve.
const thick = (rows, d) => rows.map((r) => { const n = r.length, x = r.reduce((a, p) => a + p[0], 0) / n, z = r.reduce((a, p) => a + p[2], 0) / n; return r.map((p) => { const l = hypot(p[0] - x, p[2] - z) || 1; return [p[0] + ((p[0] - x) / l) * d, p[1], p[2] + ((p[2] - z) / l) * d]; }); });
// Every bare hand of man.js gets one, worn when that hand would be seen. The colour of the armour lies on the back of the hand and around the
// cuff, field by field.
const PAIRS = { armor: [DUSK, STEEL], titanarmor: [NIGHT, BLUE], suit: [SEAM, MOSS] }, LINES = [-0.0165, 0.001, 0.0185], bare = (p) => [p.for].flat().some((v) => v.includes("hands:bare"));
const pair = (k, palm, back) => MAN.filter(bare).map((o) => {
  const hand = o.rows(0), right = hand[0][0][0] < 0, wide = o.id.startsWith("hand"), fist = o.id.endsWith("fist"), a = hue(palm), b = hue(back), dark = over(a, [0, 0, 0], 0.35), n = hand.length - 1;
  const gap = ([, y, z]) => max(...LINES.map((t) => (fist ? stroke([0, y, z], [[0, 0.785, 0.036 + t * 1.2], [0, 0.735, 0.036 + t * 1.2]], 0.005) : stroke([0, y, z], [[0, 0.757, 0.012 + t], [0, 0.65, 0.0145 + t * 0.75]], 0.0048))));
  return { id: "glove-" + k + "-" + o.id, for: [o.for].flat().map((v) => v.replace("hands:bare", "hands:gloves&body:" + k)), size: wide ? [52, 60] : [12, 16], soft: 0.3, bones: o.bones,
    rows: () => { const r = thick(hand, k === "suit" ? 0.006 : 0.004); return wide ? [...r.slice(0, -1), ...[[0.834, 0.016], [0.868, 0.021], [0.872, 0.01]].map(([y, d]) => sleeve(y, d).map(([x, h, z]) => [right ? -x : x, h, z]))] : r; },
    paint: ({ p, i, j }) => (!wide ? a : j >= n || (i > 3 && i < 7 && j > (fist ? 0 : 1)) ? b : over(a, dark, gap(p))) };
});
const gloves = Object.entries(PAIRS).flatMap(([k, [palm, back]]) => pair(k, palm, back));

// ---------- on his head ----------
const head = (id, on, rows, paint, more = {}) => ({ id, for: "head:" + on, size: [80, 60], soft: 0.15, rows: () => rows, bones: bonesHead, paint, reach: 0.06, ...more });
const RED = [0x9c3426, 0xb74734], NAVY = 0x3a4f78, ROPE = 0xd9b878;
// The front of the crown so far out, and the outline of the badge on it.
const brow = (x, y, d) => [x, y, (y < 1.744 ? 0.126 : mix(0.126, 0.103, (y - 1.744) / 0.044)) - abs(x) * 0.33 + d], SHIELD = [[-0.024, 1.772], [0, 1.777], [0.024, 1.772], [0.0245, 1.744], [0, 1.71], [-0.0245, 1.744]];
// The visor: s from his right to his left, k from the crown outwards.
const S = [-1, -0.7, -0.36, 0.36, 0.7, 1], SHADE = (k, dy, more = 0) => S.map((s) => { const a = s * 72 * D; return [mix(sin(a) * 0.1, sin((s * PI) / 2) * 0.098, k), 1.71 - 0.032 * s * s - 0.012 * k * (1 - 0.3 * s * s) + dy, mix(cos(a) * 0.122, 0.034 + 0.214 * max(0, cos((s * PI) / 2)) ** 0.62, k) + more]; });
const heads = [
  head("cap-crown", "cap", [loop(1.7, 1.676, 0.093, 0.114, 0.124), loop(1.698, 1.67, 0.104, 0.126, 0.137), loop(1.744, 1.722, 0.105, 0.126, 0.138), loop(1.788, 1.778, 0.087, 0.103, 0.114), loop(1.814, 1.812, 0.047, 0.054, 0.064), point(12, [0, 1.822, -0.004])], ({ i }) => hue(RED[(i >> 1) % 2])),
  head("cap-visor", "cap", [SHADE(0, 0.004), SHADE(1, 0.004), SHADE(1, -0.004, -0.002), SHADE(0, -0.004)], ({ j, b }) => over(hue(NAVY), hue(0x7189b4), j ? 0 : 0.8 * smooth(0.86, 0.94, b)), { ring: false, away: [0, 1.7, 0.12], size: [60, 36] }),
  // A rope along the seam, a button on top, and his badge: a shield with the head of a wolf.
  head("cap-rope", "cap", [[-0.006, 0], [-0.005, 0.008], [0.007, 0.007], [0.008, 0]].map(([dy, d]) => [-90, -60, -30, 0, 30, 60, 90].map((a) => [sin(a * D) * (0.104 + d), 1.708 - 0.018 * sin(a * D) ** 2 + dy, cos(a * D) * (0.1262 + d)])), flat(ROPE), { ...open, away: [0, 1.7, 0], size: [30, 8] }),
  head("cap-button", "cap", [loop(1.818, 1.818, 0.016, 0.014, 0.022), loop(1.83, 1.83, 0.01, 0.008, 0.016), point(12, [0, 1.832, -0.004])], flat(NAVY), { size: [12, 8] }),
  head("cap-badge", "cap", [[1, 0.001], [1, 0.006], [0.74, 0.008]].map(([k, d]) => SHIELD.map(([x, y]) => brow(x * k, 1.748 + (y - 1.748) * k, d))).concat([point(6, brow(0, 1.748, 0.0095))]), ({ j }) => hue(j < 2 ? ROPE : 0x24314b), { ...open, ring: true, away: [0, 1.748, 0], size: [18, 10], soft: 0 }),
  head("cap-badge-wolf", "cap", [[[0, 1.727], [0.0045, 1.728]], [[0, 1.742], [0.0145, 1.749]], [[0, 1.7555], [0.0125, 1.767]]].map((r) => r.map(([x, y]) => brow(x, y, 0.0115))), flat(0xe6ebf2), { ...open, sides: true, away: [0, 1.748, 0], size: [8, 8], soft: 0, deep: 0 }),
  head("helmet", "helmet", [loop(1.694, 1.68, 0.094, 0.116, 0.122), loop(1.682, 1.664, 0.122, 0.146, 0.154), loop(1.688, 1.67, 0.126, 0.152, 0.16), loop(1.708, 1.694, 0.112, 0.136, 0.144), loop(1.746, 1.734, 0.111, 0.133, 0.142), loop(1.79, 1.784, 0.094, 0.11, 0.12), loop(1.822, 1.82, 0.055, 0.062, 0.072), point(12, [0, 1.833, -0.004])], ({ j }) => hue(j < 3 ? 0x465043 : 0x596552)),
  head("helmet-band", "helmet", [loop(1.713, 1.7, 0.108, 0.132, 0.14), loop(1.714, 1.701, 0.117, 0.141, 0.149), loop(1.736, 1.724, 0.116, 0.1395, 0.1475), loop(1.738, 1.726, 0.108, 0.13, 0.14)], flat(0x8d8767), { size: [60, 8], deep: 0.4 }),
  head("helmet-strap", "helmet", [[0.089, 1.7, 0.026], [0.0815, 1.648, 0.03], [0.074, 1.6, 0.034], [0.058, 1.557, 0.05], [0.03, 1.5365, 0.064], [0, 1.533, 0.07]].map(([x, y, z], i) => [[x, y + (i > 2 ? 0.002 : 0), z - 0.0065], [x, y, z + 0.0065]]), flat(0x3a3428), { ...open, sides: true, away: [0, 1.62, 0.02], size: [8, 30], deep: 0.3 }),
  // Around his face it is open, over his ears and his nape it goes down.
  head("visor-shell", "visor", [half(1.7, [[0, 0.112, 1.728], [0.054, 0.1, 1.724], [0.092, 0.05, 1.63], [0.098, 0, 1.606], [0.09, -0.062, 1.604], [0.052, -0.116, 1.602], [0, -0.126, 1.6]]), half(1.7, [[0, 0.136, 1.726], [0.066, 0.115, 1.722], [0.107, 0.049, 1.626], [0.122, 0, 1.602], [0.11, -0.07, 1.6], [0.063, -0.132, 1.598], [0, -0.146, 1.596]]), half(1.7, [[0, 0.142, 1.754], [0.074, 0.122, 1.752], [0.118, 0.056, 1.724], [0.126, 0, 1.704], [0.114, -0.074, 1.694], [0.067, -0.138, 1.688], [0, -0.153, 1.686]]), loop(1.794, 1.79, 0.103, 0.116, 0.128), loop(1.826, 1.825, 0.06, 0.068, 0.078), point(12, [0, 1.838, -0.004])], ({ j }) => hue(j < 1 ? 0x1d252c : 0x3c4d5c)),
  // The pane hangs outside of it on two hinges, below a brow that closes the gap.
  head("visor-pane", "visor", plate([[1.556, 0.108, 0.034, 0.13], [1.602, 0.122, 0.03, 0.15], [1.736, 0.132, 0.022, 0.156]].map(([y, x, z0, z]) => [[-1, 0], [-0.62, 1], [0.62, 1], [1, 0]].map(([s, k]) => [s * x, y, k ? z : z0])), ([x, y, z]) => [x * 0.95, y, z - 0.01]), ({ p, i, j }) => (i && i < 4 && j && j < 3 ? over(hue(0x3f7ba4), hue(0x9fd0ec), smooth(1.585, 1.725, p[1])) : hue(0x2b3640)), { ...open, soft: 0.2, away: [0, 1.65, 0], size: [50, 50], deep: 0.3 }),
  head("visor-brow", "visor", plate([[1.724, 0.004], [1.754, 0]].map(([y, d]) => [[-0.137, 0.004], [-0.134, 0.03], [-0.084, 0.16], [0.084, 0.16], [0.134, 0.03], [0.137, 0.004]].map(([x, z]) => [x + sign(x) * d, y, z + d])), ([x, y, z]) => [x * 0.84, y + (y > 1.74 ? 0.008 : 0.002), z * 0.8]), flat(0x2e3a45), { ...open, away: [0, 1.74, 0], size: [40, 12] }),
  head("visor-hinge", "visor", [[0.116, 0.021], [0.143, 0.021], [0.146, 0.014]].map(([x, r]) => [0, 60, 120, 180, 240, 300].map((a) => [x, 1.728 + sin(a * D) * r, 0.008 + cos(a * D) * r])).concat([point(6, [0.146, 1.728, 0.008])]), ({ j }) => hue(j ? 0x7b8a96 : 0x46545f), { sides: true, size: [20, 12], soft: 0 }),
];

export const PIECES = [...vest, ...armor, ...titan, ...suit, ...gloves, ...heads];
// The same for plain.js.
export { FOOT, FOREARM, HANG, SHOULDER, above, band, behind, belt, belted, block, bag, both, box as cube, cloth, collar, fit, flat, forward, hang, head, inside, inward, lame, loop, nape, neckEnd, only, open, pair, plate, ring, shell, shine, slab, sleeve, stiff, strap as shoulder, thin, tight, tongue, turn, upper };
