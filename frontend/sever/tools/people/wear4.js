// Two of his five sets. The scout: strips, leaves and bands, nothing on him is one plain surface and nothing of him is hard. The rider: thick
// leather, a red scarf over his mouth, goggles of brass and a wolf on his back. Cages like those of man.js, see cage.js. What is small and
// there are many of (leaves, studs, links of a chain) is one piece: see many().
import { mix, smooth } from "../tracer.js";
import { eight, half, hue, over, point } from "./cage.js";
import { bonesArm, bonesFoot, bonesHead, bonesPants, bonesTrunk } from "./man.js";
import { ARMY, BACK, CORNER, FORK, FRONT, HIGH, KNEEROW, LOOSE, LOW, MID, PADS, SEAT, SIDE, TALL, TUCKED, add, arm, bar, bonesCoat, box, buckle, cuff, follows, girdle, into, lady, last, led, leg, legs, mouth, onto, shaft, shoe, short, sky, sole, strap, turned, under } from "./wear1.js";
import { SHOULDER, above, cloth, cube, fit, flat, head, inward, loop, neckEnd, open, pair, plate, ring, shell, shine, slab, sleeve, thin, tight } from "./wear2.js";

const { PI, abs, cos, floor, hypot, max, sign, sin } = Math, D = PI / 180;
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], unit = (a) => { const l = hypot(...a) || 1; return a.map((v) => v / l); };

// ---------- many small ones ----------
// Several bodies in one cage: every one of them begins and ends in a point, and from a point to the next one nothing is drawn.
export const many = (bodies) => bodies.flat();
// A leaf, or the end of a strip: where it is fastened, which way it lies, which way is out, how long and how wide, how far its tip stands off.
export const leaf = (p, along, out, long, wide, lift = 0.012) => {
  const l = unit(along), s = unit(cross(l, out)), o = cross(s, l), at = (a, b, c) => p.map((v, i) => v + l[i] * a * long + s[i] * b * wide * 0.5 + o[i] * c);
  return [point(4, at(0, 0, 0.003)), [at(0.42, -1, 0.004), at(0.46, 0, 0.015 + lift * 0.5), at(0.42, 1, 0.004), at(0.46, 0, -0.002)], point(4, at(1, 0, lift))];
};
// A strip with a pointed end, as they lie over each other like the feathers of a bird: as wide at its top, which nobody sees, as further down, and
// nearly flat.
export const tongue = (p, along, out, long, wide, lift = 0.01) => {
  const l = unit(along), s = unit(cross(l, out)), o = cross(s, l), at = (a, b, c) => p.map((v, i) => v + l[i] * a * long + s[i] * b * wide * 0.5 + o[i] * c), r = (a, w, high) => [at(a, -w, 0.002), at(a, 0.08, high), at(a, w, 0.002), at(a, 0, -0.003)];
  return [point(4, at(-0.04, 0, 0)), r(0, 0.8, 0.007), r(0.6, 1, 0.008 + lift * 0.5), point(4, at(1, 0.1, lift))];
};
// Something round on an axis: [how far along, how thick], it begins and ends with nothing.
export const spun = (p, along, list, n = 8, turn = 0.5) => {
  const l = unit(along), s = unit(cross(abs(l[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0], l)), t = cross(l, s), at = (d, r, a) => p.map((v, i) => v + l[i] * d + (s[i] * cos(a) + t[i] * sin(a)) * r);
  return list.map(([d, r]) => (r ? Array.from({ length: n }, (_, i) => at(d, r, ((i + turn) / n) * 2 * PI)) : point(n, at(d, 0, 0))));
};
// The head of a bolt or a stud.
export const stud = (p, out, r, high, n = 5) => spun(p, out, [[-0.004, 0], [-0.003, r * 1.1], [high, r * 0.62], [high, 0]], n);
// A link, a tooth, a buckle: a box around a point with its own axes, [across, along, deep].
export const brick = (p, across, along, [w, h, d]) => { const x = unit(across), z = unit(cross(x, along)), y = cross(z, x), at = (a, b, c) => p.map((v, i) => v + x[i] * a * w * 0.5 + y[i] * b * h * 0.5 + z[i] * c * d * 0.5), r = (b) => [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, c]) => at(a, b, c)); return [point(4, at(0, -1, 0)), r(-1), r(1), point(4, at(0, 1, 0))]; };
// Something sewn on that follows the cloth below it, its edge sunk into it. from: FRONT, BACK or SIDE, place(u, v): where a corner lies, u and v
// from -1 to 1.
export const lay = (R, bones, from, place, cols, rows, high) => {
  const at = (i, j, h) => { const q = onto(R, from(...place((i / (cols - 1)) * 2 - 1, (j / (rows - 1)) * 2 - 1)), bones); return led(add(q.p, q.n, h), q.w); }, near = (v, n) => Math.max(0, Math.min(n - 1, v));
  return Array.from({ length: rows + 2 }, (_, j) => Array.from({ length: cols + 2 }, (_, i) => at(near(i - 1, cols), near(j - 1, rows), i && j && i <= cols && j <= rows ? high : -0.004)));
};
// Which of the bodies a row belongs to, when each of them has so many.
const nth = (rows) => ({ j }) => floor(j / rows);

// ---------- trousers ----------
// Every pair has the same seat and the same thighs, and three ways to end, see LOW, MID and TALL. paint: of all of it.
export const trousers = (k, paint, { belt = 0x3e2c1f, metal = 0, tuck = TUCKED } = {}) => {
  const on = { for: "legs:" + k, bones: bonesPants, sides: true, soft: 0.3, paint, with: [k + "-*"] };
  return [
    { ...on, id: k + "-legs", size: [110, 100], rows: legs(PADS) },
    { ...on, id: k + "-seat", ring: false, away: [0.03, 0.92, 0], size: [90, 50], rows: legs(SEAT), paint: (s) => over(paint(s), [0, 0, 0], 0.5 * mouth(s.p)) },
    { ...on, id: k + "-hem", for: into(k, LOW), size: [80, 56], rows: legs(LOOSE), paint: (s) => (s.j < 1 ? [0.08, 0.08, 0.08] : paint(s)), with: [] },
    { ...on, id: k + "-tuck", for: into(k, MID), size: [80, 36], rows: legs(tuck), with: [] },
    { ...on, id: k + "-high", for: into(k, TALL), size: [80, 20], rows: legs(HIGH), with: [] },
    { id: k + "-belt", for: short(k), size: [110, 12], soft: 0.2, bones: bonesPants, rows: lady(girdle(0.955, 0.991, 0.0065)), paint: flat(belt), deep: 0.3 },
    ...(metal ? [{ id: k + "-buckle", for: short(k), size: [14, 12], soft: 0, bones: bonesPants, rows: lady(buckle(0.973, 0.026, 0.0175)), paint: ({ j }) => hue(j > 2 ? belt : metal), deep: 0.2 }] : []),
  ];
};

// ====================================================================================================================================
// The scout
// ====================================================================================================================================
const MOSS = 0x66743c, FERN = 0x8a9a4e, STRAW = 0xb79f5e, PINE = 0x47542f, BARK = 0x5b4d38, HEMP = 0xbcaa7c, HEMP2 = 0x96855c, HIDE = 0x75553a, BONE = 0xeae0c4, NET = 0x39432a;
const GREENS = [MOSS, PINE, FERN, MOSS, PINE, STRAW, MOSS, FERN], scraps = (i, j) => hue(GREENS[(i * 5 + j * 3) % GREENS.length]);
const LEAVES = [FERN, STRAW, 0x74863f, 0xa8b25c, HIDE].map(hue);

// ---------- hood ----------
// A row of the hood, from the edge of its opening around the back to the other edge, and inside of each edge the lining: [x, z, y].
const arc = (pts, [ix, iz, iy]) => [[-ix, iy, iz], ...pts.map(([x, z, y]) => [-x, y, z]), ...pts.slice(0, -1).reverse().map(([x, z, y]) => [x, y, z]), [ix, iy, iz]];
const HOOD = [
  arc([[0.03, 0.1, 1.47], [0.075, 0.088, 1.472], [0.112, 0.045, 1.48], [0.122, -0.01, 1.486], [0.112, -0.065, 1.488], [0.068, -0.118, 1.488], [0, -0.138, 1.488]], [0.03, 0.082, 1.472]),
  arc([[0.05, 0.1, 1.53], [0.086, 0.076, 1.532], [0.107, 0.03, 1.535], [0.113, -0.02, 1.536], [0.103, -0.076, 1.536], [0.063, -0.128, 1.535], [0, -0.149, 1.535]], [0.044, 0.078, 1.532]),
  arc([[0.078, 0.102, 1.6], [0.102, 0.068, 1.602], [0.115, 0.018, 1.604], [0.117, -0.03, 1.604], [0.105, -0.087, 1.602], [0.064, -0.141, 1.598], [0, -0.164, 1.595]], [0.068, 0.07, 1.602]),
  arc([[0.091, 0.124, 1.672], [0.112, 0.075, 1.675], [0.121, 0.016, 1.678], [0.12, -0.036, 1.677], [0.106, -0.096, 1.67], [0.064, -0.154, 1.66], [0, -0.182, 1.65]], [0.071, 0.068, 1.675]),
  arc([[0.068, 0.158, 1.738], [0.102, 0.098, 1.746], [0.114, 0.022, 1.75], [0.112, -0.04, 1.747], [0.099, -0.102, 1.736], [0.06, -0.166, 1.718], [0, -0.203, 1.702]], [0.055, 0.094, 1.742]),
  arc([[0.0006, 0.182, 1.77], [0.056, 0.116, 1.794], [0.08, 0.028, 1.806], [0.08, -0.04, 1.802], [0.07, -0.108, 1.788], [0.044, -0.178, 1.762], [0, -0.226, 1.736]], [0.0006, 0.108, 1.757]),
  arc([[0, 0.158, 1.8], [0, 0.09, 1.828], [0, 0.022, 1.84], [0, -0.042, 1.837], [0, -0.11, 1.82], [0, -0.18, 1.79], [0, -0.234, 1.752]], [0, 0.108, 1.757]),
];
// The net before his face: from the cheekbones over nose and mouth down to his neck, half a row from the middle outwards.
export const wide = (l) => [...l.slice(1).reverse().map(([x, z, y]) => [-x, y, z]), ...l.map(([x, z, y]) => [x, y, z])];
const NETTING = [
  wide([[0, 0.092, 1.47], [0.034, 0.088, 1.472], [0.068, 0.06, 1.476], [0.086, 0.016, 1.48]]), wide([[0, 0.124, 1.532], [0.032, 0.112, 1.533], [0.061, 0.079, 1.536], [0.078, 0.038, 1.54]]),
  wide([[0, 0.13, 1.582], [0.032, 0.117, 1.582], [0.063, 0.088, 1.583], [0.08, 0.043, 1.584]]), wide([[0, 0.15, 1.621], [0.025, 0.124, 1.621], [0.063, 0.092, 1.62], [0.082, 0.047, 1.618]]),
  wide([[0, 0.136, 1.651], [0.023, 0.118, 1.648], [0.06, 0.094, 1.643], [0.081, 0.051, 1.638]]), wide([[0, 0.118, 1.652], [0.022, 0.104, 1.649], [0.056, 0.084, 1.644], [0.074, 0.046, 1.639]]),
];
// A net of thin cords, knotted askew.
const mesh = ({ p, j }) => { const a = (p[0] * 0.9 + p[1]) / 0.0155, b = (p[0] * 0.9 - p[1]) / 0.0155, k = Math.min(abs(a - Math.round(a)), abs(b - Math.round(b))); return j > 3 ? hue(0x6c7846) : over(hue(0x7f8a56), hue(NET), smooth(0.1, 0.24, k)); };
const crown = (x, y, z) => unit([x, y - 1.68, z + 0.02]);
const ON_HOOD = [[0.03, 1.792, 0.128, 0.3, -0.34, 1, 0.085], [-0.036, 1.79, 0.12, -0.42, -0.26, 1, 0.092], [0.074, 1.776, 0.07, 0.9, -0.3, 0.55, 0.085], [-0.082, 1.772, 0.05, -1, -0.34, 0.3, 0.09], [0.112, 1.735, -0.01, 0.6, -0.9, -0.1, 0.085], [-0.113, 1.73, -0.03, -0.55, -0.9, -0.2, 0.09], [0.05, 1.786, -0.11, 0.45, -0.3, -1, 0.09], [-0.045, 1.78, -0.135, -0.4, -0.35, -1, 0.095], [0.085, 1.68, -0.115, 0.5, -1, -0.45, 0.085], [-0.08, 1.67, -0.122, -0.5, -1, -0.5, 0.085], [0.006, 1.71, -0.196, 0.15, -1, -0.5, 0.09]];
const hood = [
  head("hood-cloth", "hood", HOOD, ({ i, j, p }) => (i < 1 || i > 12 ? hue(0x1f2617) : i < 2 || i > 11 ? sky(hue(FERN), p[1], 1.5, 1.8) : sky(scraps(i, j), p[1], 1.45, 1.84)), { ring: false, away: [0, 1.66, -0.03], size: [130, 84], soft: 0.26, with: ["hood-*"] }),
  head("hood-net", "hood", NETTING, mesh, { ring: false, away: [0, 1.58, 0], size: [72, 66], soft: 0.35, deep: 0.5 }),
  head("hood-leaves", "hood", many(ON_HOOD.map(([x, y, z, a, b, c, l]) => leaf([x, y, z], [a, b, c], crown(x, y, z), l, 0.042, 0.016))), (s) => LEAVES[nth(3)(s) % 5], { away: [0, 1.68, 0], size: [30, 76], soft: 0.1, deep: 0.5 }),
];

// ---------- cloak ----------
// A ring of a cape in twenty corners: half as wide, in front, behind, how high in front, at the side and behind. zig: every second corner hangs
// lower, and the cloth ends in strips.
const TEN = Array.from({ length: 11 }, (_, k) => k * 18 * D);
const cape = ([X, F, B, yf, ys, yb], zig = 0) => half(ys, TEN.map((a, k) => { const c = cos(a), q = abs(c) ** 1.3; return [X * abs(sin(a)) ** 0.82, (c > 0 ? F : B) * sign(c) * abs(c) ** 0.86, mix(ys, c > 0 ? yf : yb, q) + (k % 2 ? zig * 0.7 : -zig)]; }));
const MANTLE = [cape([0.066, 0.074, 0.088, 1.47, 1.488, 1.498]), cape([0.132, 0.114, 0.132, 1.46, 1.485, 1.489]), cape([0.214, 0.152, 0.158, 1.422, 1.468, 1.457]), cape([0.286, 0.176, 0.182, 1.34, 1.4, 1.386]), cape([0.312, 0.192, 0.2, 1.245, 1.3, 1.262], 0.036), cape([0.288, 0.17, 0.178, 1.275, 1.322, 1.29], 0.02)];
// A darker one looks out below it.
const UNDER = [cape([0.27, 0.166, 0.17, 1.33, 1.378, 1.37]), cape([0.3, 0.184, 0.19, 1.2, 1.256, 1.22], -0.034), cape([0.28, 0.166, 0.172, 1.25, 1.3, 1.27], -0.02)];
// Over his shoulders it goes along with his arms, before his chest and behind his neck it stays.
const bonesCape = ([x, y]) => { const t = y > 1.47 ? 0 : 0.8 * smooth(0.12, 0.235, abs(x)); return [["torso", 1 - t], ["up", t]]; };
// Long behind him: so wide it is at a height, how far behind him at its sides and in the middle.
const FALL = [[1.45, 0.196, -0.06, -0.138], [1.36, 0.212, -0.078, -0.184], [1.18, 0.21, -0.084, -0.198], [1.0, 0.212, -0.09, -0.206], [0.86, 0.222, -0.097, -0.228], [0.72, 0.234, -0.103, -0.252]], SEVEN = [-1, -0.82, -0.42, 0, 0.42, 0.82, 1], round = (u) => 1 - abs(u) ** 3.2;
const fall = ([y, w, zs, zb], j) => [...SEVEN.map((u, i) => [u * w, y + (j > 4 ? (i % 2 ? 0.045 : -0.035) : 0), mix(zs, zb, round(u))]), ...[0.88, 0.42, 0, -0.42, -0.88].map((u) => [u * w * 0.97, y + (j > 4 ? 0.02 : 0), mix(zs, zb, round(u)) + 0.013])];
const bonesFall = ([x, y]) => { if (y > 1) return bonesTrunk([0, y]); const t = 0.55 * smooth(0.95, 0.7, y) * smooth(0, 0.12, abs(x)); return [["hips", 1 - t], ["thigh", t]]; };
// A place on it, by how far to the side and how high.
const behindHim = (u, y) => { let j = 0; while (j < FALL.length - 2 && y < FALL[j + 1][0]) j++; const a = FALL[j], b = FALL[j + 1], t = (a[0] - y) / (a[0] - b[0]); return [u * mix(a[1], b[1], t), y, mix(mix(a[2], b[2], t), mix(a[3], b[3], t), round(u)) - 0.002]; };
const SHINGLES = [[1.262, [-0.66, -0.34, 0, 0.34, 0.66]], [1.16, [-0.82, -0.5, -0.17, 0.17, 0.5, 0.82]], [1.05, [-0.7, -0.35, 0, 0.35, 0.7]], [0.945, [-0.84, -0.52, -0.18, 0.18, 0.52, 0.84]]].flatMap(([y, l], j) => l.map((u, i) => tongue(behindHim(u, y + (i % 2 ? 0.012 : -0.01)), [u * 0.1 + ((i * 3 + j) % 3) * 0.05 - 0.05, -1, -0.07], [u * 0.35, 0, -1], 0.168 + ((i * 2 + j) % 3) * 0.02, 0.068, 0.012)));
// Around the cape, near its edge: at which angle and how far down between its two last rings.
const ON_MANTLE = [24, 52, 78, 104, 130, 158].flatMap((a, k) => [[a, 1, k % 2 ? 0.1 : 0.42], [a + 9, -1, k % 2 ? 0.45 : 0.14]]).map(([a, s, t], k) => { const at = ([X, F, B, yf, ys, yb]) => { const c = cos(a * D), q = abs(c) ** 1.3; return [s * X * abs(sin(a * D)) ** 0.82, mix(ys, c > 0 ? yf : yb, q), (c > 0 ? F : B) * sign(c) * abs(c) ** 0.86]; }, p = at([0.286, 0.176, 0.182, 1.34, 1.4, 1.386]), q = at([0.312, 0.192, 0.2, 1.245, 1.3, 1.262]), v = add(q, p, -1); return leaf(add(p, v, t), [v[0], v[1], v[2]], [p[0], 0.06, p[2]], k % 2 ? 0.13 : 0.108, k % 2 ? 0.058 : 0.046, 0.012); });
// The long shirt below it, its edge cut into strips as well.
const strips = (r, d) => r.map(([x, y, z], i) => [x, y + (i % 2 ? d : -d), z]);
const TABARD = [ring(0.93, 0.004), strips(ring(0.868, 0.05), 0.026), ring(0.93, 0.044), ring(0.985, 0.024), ring(1.06, 0.019), ring(1.2, 0.021), ring(1.32, 0.018), ring(1.44, 0.014), neckEnd];
const bonesTabard = (p) => (p[1] < 0.965 ? bonesCoat(p) : bonesTrunk(p));
// His forearms are wound with bands up to the elbow.
const WOUND = [0.834, 0.868, 0.902, 0.938, 0.976].flatMap((y, i) => [sleeve(y, 0.008 + i * 0.001), sleeve(y + 0.005, 0.015 + i * 0.001), sleeve(y + 0.03, 0.014 + i * 0.001)]);
const scout = { for: "body:cloak" };
const cloak = [
  { ...scout, id: "cloak-shirt", size: [110, 90], soft: 0.3, bones: bonesTabard, rows: (l) => fit(l)(TABARD), paint: ({ p, i, j }) => (j < 1 ? hue(0x1f2617) : sky(hue([PINE, 0x55632f, PINE, MOSS][(i + j * 2) % 4]), p[1], 0.8, 1.3)), with: ["cloak-shirt", "cloak-mantle", "cloak-belt", "cloak-fall"] },
  { ...scout, id: "cloak-sleeve", sides: true, size: [64, 130], soft: 0.3, bones: bonesArm, rows: (l) => thin(l)([sleeve(0.846, -0.004), ...WOUND, sleeve(1.046, [0.012, 0.014, 0.013, 0.018]), sleeve(1.09, [0.014, 0.016, 0.02, 0.014]), sleeve(1.13, [0.009, 0.009, 0.008, 0.011]), sleeve(1.25, 0.011), sleeve(1.36, 0.006), point(8, [0.15, 1.44, 0])]), paint: ({ p, j }) => (j < 1 ? hue(0x2a2118) : j < 15 ? over(hue(HEMP), hue(HEMP2), j % 3 === 0 ? 1 : floor(j / 3) % 2 ? 0.55 : 0.1) : sky(hue(BARK), p[1], 1.0, 1.4)) },
  { ...scout, id: "cloak-belt", size: [110, 14], soft: 0.15, bones: bonesTrunk, rows: (l) => fit(l)([ring(0.972, 0.026), ring(0.97, 0.04), ring(1.008, 0.035), ring(1.01, 0.02)]), paint: ({ j }) => hue(j === 1 ? HIDE : 0x4f3522), deep: 0.3 },
  { ...scout, id: "cloak-fall", size: [130, 120], soft: 0.3, bones: bonesFall, rows: lady(FALL.map(fall)), paint: ({ i, j, p }) => (i > 5 && i < 11 ? hue(0x242c19) : over(sky(hue([MOSS, PINE, 0x5c6936, PINE, MOSS, 0x6f7d40][(i * 2 + j) % 6]), p[1], 0.7, 1.4), hue(0x3a4226), 0.45 * smooth(0.95, 0.72, p[1]))), with: ["cloak-fall", "cloak-mantle"] },
  { ...scout, id: "cloak-mantle", size: [170, 80], soft: 0.28, bones: bonesCape, rows: lady(MANTLE), paint: ({ i, j, p }) => (j > 3 ? hue(0x242c19) : sky(scraps(i, j), p[1], 1.2, 1.48)), with: ["cloak-mantle", "cloak-cowl"] },
  { ...scout, id: "cloak-under", size: [150, 30], soft: 0.25, bones: bonesCape, rows: lady(UNDER), paint: ({ i, j }) => (j > 0 ? hue(0x1f2617) : hue([PINE, 0x4f5c33, 0x3e4a29][i % 3])), with: ["cloak-under", "cloak-mantle"] },
  { ...scout, id: "cloak-leaves", size: [34, 170], soft: 0.1, bones: (p) => (p[1] < 1.235 ? bonesFall(p) : bonesCape(p)), away: [0, 1.2, 0], rows: lady(many([...ON_MANTLE, ...SHINGLES])), paint: (s) => {
      // The small ones on the mantle have three rows, the strips below it four. Where one lies under the next it is dark.
      const m = ON_MANTLE.length * 3, low = s.j < m, k = low ? floor(s.j / 3) : ON_MANTLE.length + floor((s.j - m) / 4), row = low ? s.j % 3 : (s.j - m) % 4;
      return low ? over(LEAVES[(k * 2) % 5], [0, 0, 0], s.b < 0.5 && row < 1 ? 0.18 : 0) : over(hue([MOSS, FERN, PINE, 0x6d7a3e, 0x8a8a4a, PINE, 0x5f6d38][(k * 3) % 7]), [0, 0, 0], 0.42 * max(0, 1 - (row + s.b) / 2));
    }, deep: 0.6 },
  // Rolled up around his neck.
  { ...scout, id: "cloak-cowl", size: [110, 40], soft: 0.3, bones: () => [["torso", 1]], rows: lady([loop(1.448, 1.48, 0.126, 0.116, 0.132), loop(1.464, 1.502, 0.148, 0.136, 0.154), loop(1.49, 1.528, 0.138, 0.124, 0.145), loop(1.486, 1.52, 0.106, 0.092, 0.114)]), paint: ({ i, j }) => hue(j > 1 ? 0x55632f : [STRAW, 0xa38c50][i % 2]), deep: 0.6 },
  // A tooth of an animal holds it together.
  { ...scout, id: "cloak-clasp", size: [16, 24], soft: 0, bones: bonesTrunk, rows: lady(many([spun([-0.034, 1.452, 0.148], [1, -0.28, 0.04], [[0, 0], [0.002, 0.009], [0.03, 0.0105], [0.066, 0.006], [0.082, 0]], 6), spun([0.0, 1.462, 0.142], [0, -1, 0.3], [[0, 0], [0.001, 0.008], [0.012, 0.01], [0.024, 0.008], [0.026, 0]], 6)])), paint: ({ j }) => hue(j < 5 ? BONE : HIDE), deep: 0.2 },
  { ...scout, id: "cloak-toggle", size: [18, 18], soft: 0, bones: () => [["hips", 1]], rows: (l) => fit(l)(many([cube([0.012, 0.99, 0.149], [0.05, 0.05, 0.012]), cube([0.012, 0.99, 0.156], [0.022, 0.062, 0.01], 0, 0.1)])), paint: ({ j }) => hue(j < 4 ? 0x4f3522 : BONE), deep: 0.2 },
  ...pair("cloak", 0x5a4632, HEMP),
];

// ---------- soft trousers, wrapped boots ----------
const SOFT = hue(0x75724c), SOFT2 = hue(0x5d5b3c), PATCH = hue(HIDE), softly = ({ p, i }) => over(sky(SOFT, p[1], 0.1, 0.95), SOFT2, i % 3 === 1 ? 0.5 : 0);
const inSoft = { for: "legs:softpants", bones: follows, sides: true, soft: 0 };
const softpants = [
  ...trousers("softpants", softly, { belt: HEMP2 }),
  // Patches of hide on his knees and where he sits, sewn on with large stitches.
  { ...inSoft, id: "softpants-knee", size: [44, 44], ring: false, away: [0.095, 0.48, 0], rows: legs(lay(PADS, bonesPants, FRONT, (u, v) => [0.097 + u * (0.05 - 0.007 * abs(v)), 0.49 + v * 0.066 - 0.008 * (1 - abs(u)) * sign(v)], 5, 4, 0.006)), paint: ({ a, b, i, j }) => over(PATCH, hue(0xd0a878), (i === 1 && a < 0.35) || (i === 4 && a > 0.65) || (j === 1 && b < 0.3) || (j === 3 && b > 0.7) ? 0.55 : 0), deep: 0.4 },
  { ...inSoft, id: "softpants-seatpatch", size: [34, 34], ring: false, away: [0.07, 0.9, 0], rows: legs(lay(SEAT, bonesPants, BACK, (u, v) => [0.07 + u * 0.042, 0.907 + v * 0.041], 4, 3, 0.005)), paint: () => PATCH, deep: 0.4 },
  // A cord, wound twice around his thigh.
  ...[0.655, 0.684].map((y, i) => ({ ...inSoft, id: "softpants-cord" + i, sides: false, ring: false, away: [0.097, y, 0], size: [60, 8], soft: 0.2, bones: bonesPants, rows: legs(strap(y, 0.098, -0.001, 0.077, 0.087, 0.092, 0.089, 0.0085)), paint: () => hue(i ? HEMP2 : HEMP), deep: 0.3 })),
  { ...inSoft, id: "softpants-pouch", size: [32, 40], rows: legs(box(PADS, bonesPants, SIDE, [[-0.046, 0.56], [0.044, 0.56], [0.048, 0.7], [-0.048, 0.7]], 0.016)), paint: () => hue(0x6b6842), deep: 0.6 },
  { ...inSoft, id: "softpants-flap", size: [32, 20], rows: legs(box(PADS, bonesPants, SIDE, [[-0.05, 0.662], [0, 0.644], [0.048, 0.662], [0.051, 0.714], [-0.052, 0.714]], 0.022, 0.05)), paint: () => PATCH, deep: 0.3 },
];
// Bands from the ankle to below the knee, each of them a little askew over the one below it.
const TURNS = [[0.116, 0.043, 0.066, 0.056], [0.152, 0.044, 0.057, 0.056], [0.188, 0.047, 0.052, 0.059], [0.226, 0.051, 0.051, 0.064], [0.264, 0.056, 0.053, 0.07]];
const BOUND = [sole(0.02, -0.005), sole(0.05, -0.004, -0.002), ARMY[2], ARMY[3], ...TURNS.flatMap(([y, w, f, b], i) => { const t = i % 2 ? 0.01 : -0.01; return [shaft(y, w, f, b, t), shaft(y + 0.005, w + 0.007, f + 0.007, b + 0.007, t), shaft(y + 0.034, w + 0.006, f + 0.006, b + 0.006, t)]; }), shaft(0.305, 0.058, 0.055, 0.073), shaft(0.306, 0.046, 0.043, 0.06)];
const inWraps = { for: "feet:wraps", bones: bonesFoot, sides: true };
const wraps = [
  { ...inWraps, id: "wraps-upper", size: [100, 110], soft: 0.22, rows: shoe(BOUND), paint: ({ j, p }) => (j < 3 ? sky(hue(0x624a35), p[1], 0, 0.1) : j < 4 ? hue(HEMP2) : over(hue(HEMP), hue(HEMP2), (j - 4) % 3 === 0 ? 1 : floor((j - 4) / 3) % 2 ? 0.5 : 0)), with: ["wraps-*"] },
  { ...inWraps, id: "wraps-sole", size: [90, 20], soft: 0.1, rows: shoe(under(0.022, 0.003)), paint: () => hue(0x33261b), deep: 0.3 },
  { ...inWraps, id: "wraps-over", size: [20, 30], soft: 0, rows: shoe(many([0.084, 0.104].map((y) => [point(4, bar(ARMY, y, 0.03, 0.011)[0].reduce((a, v) => add(a, v, 0.25), [0, 0, 0])), ...bar(ARMY, y, 0.04, 0.0105)]))), paint: ({ j }) => hue(j < 4 ? HEMP : 0xa5946a), deep: 0.3 },
  // The ends of the last band, knotted on the outside.
  { ...inWraps, id: "wraps-knot", size: [20, 40], soft: 0.1, rows: shoe(many([leaf([0.157, 0.29, 0.012], [0.28, -1, 0.12], [1, 0, 0], 0.1, 0.03, 0.02), leaf([0.157, 0.29, 0.004], [0.3, -1, -0.5], [1, 0, 0], 0.08, 0.028, 0.02)])), paint: ({ j }) => hue(j < 3 ? HEMP : HEMP2), deep: 0.3 },
];

// ====================================================================================================================================
// The rider
// ====================================================================================================================================
const BLACK = 0x453b3c, COAL = 0x2c2728, WORN = 0x6b5e60, CREAM = 0xe8dcc2, NAVY = 0x2c4a70, SEA = 0x4f86bd, SCARLET = 0xb2301f, BRASS = 0xc99a4a, CHROME = 0xc9d2d6, TAR = 0x1d1b1b;
// Leather: lighter towards the sky, and rubbed along the folds.
const hideOf = (hex = BLACK, low = 0.84, high = 1.46) => { const c = hue(hex), w = hue(WORN); return ({ p, b }) => over(sky(c, p[1], low, high), w, 0.35 * smooth(0.25, 0, Math.min(b, 1 - b))); };

// ---------- goggles and scarf ----------
const bonesScarf = ([, y]) => { const t = smooth(1.49, 1.57, y); return [["torso", 1 - t], ["head", t]]; };
const SCARF = [
  loop(1.45, 1.47, 0.112, 0.112, 0.12, -0.004), loop(1.446, 1.468, 0.132, 0.13, 0.14, -0.004), loop(1.484, 1.502, 0.137, 0.138, 0.146, -0.004), loop(1.502, 1.52, 0.118, 0.122, 0.126, -0.004), loop(1.512, 1.53, 0.126, 0.138, 0.133, -0.002), loop(1.546, 1.562, 0.116, 0.144, 0.126, -0.002), loop(1.561, 1.578, 0.102, 0.136, 0.117),
  half(1.6, [[0, 0.149, 1.6], [0.045, 0.129, 1.598], [0.084, 0.079, 1.596], [0.1, 0.01, 1.59], [0.094, -0.055, 1.588], [0.056, -0.107, 1.588], [0, -0.124, 1.588]]),
  half(1.64, [[0, 0.151, 1.642], [0.036, 0.125, 1.64], [0.077, 0.078, 1.638], [0.094, 0.016, 1.628], [0.088, -0.05, 1.612], [0.053, -0.102, 1.606], [0, -0.12, 1.604]]),
  half(1.64, [[0, 0.12, 1.643], [0.03, 0.104, 1.641], [0.066, 0.068, 1.639], [0.082, 0.014, 1.629], [0.076, -0.048, 1.612], [0.046, -0.092, 1.606], [0, -0.108, 1.604]]),
];
// Small white dots on red cloth, two to a facet.
const dotted = ({ a, b, j, i }) => { const r = Math.min(hypot((a - 0.27) * 1.7, b - 0.5), hypot((a - 0.77) * 1.7, b - (i % 2 ? 0.3 : 0.7))); return over(over(hue(SCARLET), [0, 0, 0], j === 2 || j === 5 || j === 0 ? 0.35 : 0), hue(0xf2e4cc), 0.85 * smooth(0.2, 0.12, r)); };
const LENS = [0.0405, 1.6655, 0.088], AWAY = [0.24, 0.02, 1];
const BANDAGE = [[0.066, 0.1, 1.664], [0.091, 0.066, 1.668], [0.112, 0.01, 1.676], [0.111, -0.06, 1.684], [0.07, -0.13, 1.69], [0, -0.152, 1.692]].map(([x, z, y]) => [x, y, z]);
const around = (line, rows) => rows.map(([dy, d]) => [...line.slice(0, -1).map(([x, y, z]) => [-x, y, z]), ...[...line].reverse()].map(([x, y, z]) => { const l = hypot(x, z) || 1; return [x + (x / l) * d, y + dy, z + (z / l) * d]; }));
const goggles = [
  { id: "goggles-scarf", for: "head:goggles", size: [150, 90], soft: 0.3, bones: bonesScarf, rows: () => SCARF, paint: dotted, reach: 0.06 },
  // Its two ends fly behind him.
  { id: "goggles-ends", for: "head:goggles", size: [44, 66], soft: 0.15, bones: bonesScarf, rows: () => many([leaf([-0.05, 1.548, -0.118], [-0.42, -0.8, -0.55], [-0.2, 0.3, -1], 0.24, 0.085, 0.03), leaf([-0.03, 1.548, -0.126], [0.12, -0.9, -0.5], [0, 0.3, -1], 0.2, 0.075, 0.03), leaf([-0.075, 1.56, -0.1], [0.9, -0.25, -0.5], [-0.4, 0.2, -1], 0.07, 0.05, 0.012)]), paint: dotted, deep: 0.4 },
  head("goggles-frame", "goggles", many([spun(LENS, AWAY, [[-0.006, 0], [-0.006, 0.04], [0.009, 0.042], [0.0095, 0.035], [0.024, 0.0385], [0.036, 0.037], [0.037, 0.029], [0.032, 0.0285], [0.032, 0]], 10)]), ({ j }) => hue(j < 3 ? 0x4a3020 : j > 5 ? 0x6e4f22 : BRASS), { sides: true, size: [46, 40], soft: 0.12, deep: 0.4 }),
  head("goggles-glass", "goggles", spun(LENS, AWAY, [[0.031, 0], [0.031, 0.0288], [0.0375, 0.017], [0.0395, 0]], 10), ({ p }) => { const c = over(hue(0x8a3f14), hue(0xf7b548), smooth(1.645, 1.685, p[1])); return over(c, [1, 0.97, 0.86], 0.9 * smooth(0.006, 0.003, abs(p[1] - 1.672 - (p[0] - 0.03) * 0.8)) * smooth(0.004, 0.012, p[0] - 0.018)); }, { sides: true, size: [30, 16], soft: 0.3, deep: 0 }),
  head("goggles-bridge", "goggles", cube([0, 1.668, 0.1245], [0.022, 0.014, 0.01]), flat(BRASS), { size: [10, 10], soft: 0, deep: 0.2 }),
  head("goggles-band", "goggles", around(BANDAGE, [[-0.0115, -0.006], [-0.0115, 0.003], [0.0115, 0.003], [0.0115, -0.006]]), ({ j }) => hue(j === 1 ? 0x5b4030 : 0x3a281d), { ...open, away: [0, 1.68, 0], size: [90, 10], soft: 0.1, deep: 0.2 }),
  head("goggles-clasp", "goggles", many([[0.107, 1.68, -0.02]].map((p) => brick(p, [0, 0, 1], [0, 1, 0], [0.018, 0.03, 0.012]))), flat(BRASS), { sides: true, size: [12, 12], soft: 0, deep: 0.2 }),
];

// ---------- leather jacket ----------
const JACKET = [
  [0.985, [[0, 0.108], [0.05, 0.109], [0.098, 0.096], [0.142, 0.054], [0.158, 0], [0.144, -0.055], [0.096, -0.1], [0, -0.104]]],
  [0.95, [[0, 0.122], [0.056, 0.126], [0.11, 0.112], [0.158, 0.064], [0.177, 0], [0.161, -0.065], [0.108, -0.118], [0, -0.123]]],
  [1.012, [[0, 0.124], [0.058, 0.129], [0.111, 0.114], [0.157, 0.064], [0.174, 0], [0.159, -0.063], [0.107, -0.115], [0, -0.12]]],
  [1.03, [[0, 0.136], [0.062, 0.143], [0.12, 0.129], [0.168, 0.073], [0.186, 0.001], [0.17, -0.07], [0.113, -0.124], [0, -0.128]]],
  [1.2, [[0, 0.139], [0.064, 0.152], [0.128, 0.141], [0.178, 0.083], [0.195, 0.004], [0.18, -0.073], [0.121, -0.135], [0, -0.136]]],
  [1.35, [[0, 0.143, 1.356], [0.066, 0.164, 1.352], [0.137, 0.154, 1.35], [0.194, 0.098, 1.346], [0.211, 0.005], [0.196, -0.079], [0.13, -0.149], [0, -0.149]]],
  [1.45, [[0, 0.106], [0.056, 0.12, 1.452], [0.126, 0.108, 1.456], [0.186, 0.064, 1.448], [0.207, 0, 1.446], [0.188, -0.06, 1.45], [0.122, -0.126, 1.456], [0, -0.131, 1.456]]],
  [1.49, [[0, 0.076, 1.48], [0.046, 0.084, 1.486], [0.1, 0.073, 1.493], [0.154, 0.037, 1.484], [0.175, -0.003, 1.482], [0.154, -0.043, 1.485], [0.096, -0.088, 1.494], [0, -0.108, 1.496]]],
  [1.505, [[0, 0.055], [0.034, 0.057], [0.062, 0.044], [0.076, 0.018], [0.08, -0.012], [0.074, -0.042], [0.054, -0.066], [0, -0.08]]],
].map(([y, r]) => half(y, r));
// Its edge, where the belt lies.
const HEM = [[0, 0.123], [0.057, 0.1275], [0.1105, 0.113], [0.1575, 0.064], [0.1755, 0], [0.16, -0.064], [0.1075, -0.1165], [0, -0.1215]];
// Two white lines and a blue one around his arm.
const RINGED = [[1.196, CREAM], [1.214, SEA], [1.24, CREAM]];
const WING = [
  [0.822, 0.212, 0.008, 0.026, 0.027, 0.031, 0.031], [0.81, 0.212, 0.008, 0.036, 0.037, 0.042, 0.042], [0.866, 0.212, 0.007, 0.041, 0.042, 0.047, 0.047], [0.869, 0.212, 0.007, 0.046, 0.048, 0.053, 0.053],
  [1.03, 0.212, 0.004, 0.053, 0.059, 0.069, 0.056, 0, 0.006, -0.014], [1.062, 0.212, -0.002, 0.046, 0.053, 0.045, 0.061, 0, 0.012, 0.004], [1.1, 0.212, 0, 0.053, 0.06, 0.066, 0.059, 0, 0.004, 0.014],
  [1.196, 0.212, 0, 0.0565, 0.0655, 0.0712, 0.0655, 0.02], [1.214, 0.212, 0, 0.0572, 0.0665, 0.0722, 0.0667, 0.026], [1.24, 0.212, 0, 0.058, 0.068, 0.0735, 0.0682, 0.034], [1.258, 0.212, 0, 0.059, 0.0695, 0.0745, 0.0695, 0.04],
  [1.305, 0.213, 0, 0.061, 0.075, 0.079, 0.075, 0.06], [1.372, 0.213, 0, 0.069, 0.081, 0.083, 0.079, 0.42], [1.404, 0.202, 0, 0.073, 0.076, 0.079, 0.076, 0.85], [1.405, 0.166, -0.001, 0.078, 0.077, 0.064, 0.064, 1.3],
].map(cuff);
// The collar stands up behind his neck and falls open into two points: columns from the middle of his back to the lower end, each of them from
// the inside over the rim to the outside.
const REVERS = [
  [[0, 1.488, -0.09], [0, 1.55, -0.151], [0, 1.552, -0.163], [0, 1.468, -0.157], [0, 1.46, -0.13]],
  [[0.054, 1.488, -0.07], [0.092, 1.548, -0.119], [0.1, 1.55, -0.13], [0.1, 1.464, -0.139], [0.09, 1.458, -0.112]],
  [[0.076, 1.488, -0.01], [0.142, 1.534, -0.012], [0.152, 1.536, -0.013], [0.152, 1.487, -0.015], [0.14, 1.472, -0.014]],
  [[0.06, 1.488, 0.03], [0.118, 1.515, 0.067], [0.128, 1.516, 0.077], [0.143, 1.474, 0.085], [0.13, 1.46, 0.068]],
  [[0.04, 1.454, 0.074], [0.07, 1.476, 0.119], [0.08, 1.474, 0.133], [0.145, 1.424, 0.133], [0.132, 1.416, 0.112]],
  [[0.022, 1.405, 0.112], [0.026, 1.414, 0.138], [0.038, 1.412, 0.153], [0.094, 1.398, 0.158], [0.086, 1.394, 0.142]],
  [[0.014, 1.358, 0.134], [0.015, 1.364, 0.153], [0.026, 1.362, 0.17], [0.128, 1.372, 0.162], [0.118, 1.364, 0.146]],
  [[0.022, 1.262, 0.14], [0.022, 1.262, 0.153], [0.027, 1.263, 0.164], [0.05, 1.262, 0.166], [0.046, 1.262, 0.15]],
];
const COLLAR = [0, 1, 2, 3, 4].map((r) => [...REVERS.slice(1).reverse().map((c) => c[r]).map(([x, y, z]) => [-x, y, z]), ...REVERS.map((c) => c[r])]);
// What lies on his back: a round badge, and the head of a wolf on it, half of its outline.
const BACKAT = (x, y) => onto(JACKET, BACK(x, y), bonesTrunk), disc = (r, high, y0 = 1.262) => { const c = BACKAT(0, y0), at = (k, h) => Array.from({ length: 14 }, (_, i) => { const a = ((i + 0.5) / 14) * 2 * PI, q = BACKAT(sin(a) * r * k, y0 + cos(a) * r * k); return led([q.p[0], q.p[1], Math.min(q.p[2], c.p[2] + 0.004) - h], q.w); }), m = led([0, y0, c.p[2] - high], c.w); return [at(1, -0.004), at(1, high), at(0.94, high + 0.001), Array.from({ length: 14 }, () => led([...m], m.w))]; };
export const WOLF = [[[0, -0.06], [0.013, -0.057]], [[0, -0.034], [0.021, -0.028]], [[0, -0.008], [0.052, -0.006]], [[0, 0.018], [0.049, 0.03]], [[0.013, 0.025], [0.046, 0.066]]];
const onBack = (rows, high, y0 = 1.258) => rows.map((r) => r.map(([x, y]) => { const q = BACKAT(x, y0 + y); return led([x, y0 + y, q.p[2] - high], q.w); }));
// A line that runs over the jacket: from one place on his chest to another.
const seam = (pts, w, high) => pts.map(([x, y]) => [-w, w].map((d) => { const h = onto(JACKET, FRONT(x + d, y), bonesTrunk); return led(add(h.p, h.n, high), h.w); }));
const rides = { for: "body:leather", bones: bonesTrunk };
const leather = [
  { ...rides, id: "leather-body", size: [170, 140], soft: 0.3, rows: lady(JACKET), with: ["leather-body", "leather-collar", "leather-belt"], paint: (s) => (s.j < 1 ? hue(TAR) : s.j > 6 || (s.j > 3 && s.p[2] > 0.03 && abs(s.p[0]) < 0.055 && s.p[1] > 1.27) ? hue(0xd9d2bf) : hideOf(s.j === 2 ? COAL : BLACK, 0.95, 1.46)(s)) },
  { ...rides, id: "leather-sleeve", sides: true, size: [90, 170], soft: 0.3, rows: arm(WING), bones: bonesArm, paint: (s) => (s.j < 3 ? hue(COAL) : s.j > 6 && s.j < 10 ? hue(RINGED[s.j - 7][1]) : hideOf()(s)) },
  { ...rides, id: "leather-collar", ring: false, away: [0, 1.46, 0.02], size: [150, 60], soft: 0.14, rows: lady(COLLAR), paint: ({ j, p }) => (j < 2 ? sky(hue(NAVY), p[1], 1.3, 1.55) : over(hue(BLACK), hue(WORN), 0.35)), reach: 0.06, deep: 0.5 },
  { ...rides, id: "leather-zip", ring: false, away: [0, 1.2, 0], size: [8, 50], soft: 0.1, rows: lady(seam([[-0.03, 0.952], [-0.02, 1.012], [-0.018, 1.03], [0.0, 1.12], [0.016, 1.2], [0.034, 1.27]], 0.006, 0.0035)), bones: follows, paint: () => hue(CHROME), deep: 0.1 },
  // Two pockets that lie askew, each with a zip of its own, and a small one before his heart.
  { ...rides, id: "leather-pocket", sides: true, size: [14, 30], soft: 0, rows: lady(box(JACKET, bonesTrunk, FRONT, [[0.074, 1.074], [0.086, 1.07], [0.126, 1.15], [0.114, 1.155]], 0.006)), bones: follows, paint: () => hue(CHROME), deep: 0.2 },
  { ...rides, id: "leather-belt", size: [120, 14], soft: 0.15, rows: lady([[0.956, -0.002], [0.954, 0.009], [0.994, 0.0085], [0.996, -0.002]].map(([y, d]) => half(y, HEM.map(([x, z]) => { const l = hypot(x, z); return [x * (1 + d / l), z * (1 + d / l)]; })))), paint: () => hue(TAR), deep: 0.3 },
  { ...rides, id: "leather-buckle", size: [14, 14], soft: 0, rows: lady(buckle(0.974, 0.024, 0.02, 0.128).map((r) => r.map(([x, y, z]) => [x + 0.03, y, z]))), bones: () => [["hips", 0.9], ["torso", 0.1]], paint: ({ j }) => hue(j > 2 ? TAR : CHROME), deep: 0.2 },
  // Hard caps on his shoulders and his elbows.
  slab("leather-plate-shoulder", "body:leather", shell([[1.296, 1.318, 0.213, 0.088, 0.087], [1.386, 1.384, 0.212, 0.098, 0.097], [1.45, 1.436, 0.204, 0.078, 0.089], [1.5, 1.476, 0.146, 0.034, 0.066]]), inward(0.84, [0.205, 1.35, 0]), shine(0x4a4346, CREAM, { wide: 0.0075, k: 0.9 }), { ...SHOULDER, size: [54, 54] }),
  slab("leather-plate-elbow", "body:leather", [[1.02, 0.064, 0.05], [1.07, 0.074, 0.064], [1.13, 0.066, 0.052]].map(([y, r, w]) => [[-0.6, 0.6], [-0.1, 1], [0.72, 0.86], [1, 0.2]].map(([a, b]) => [0.212 + a * w, y, -0.002 - b * r])), inward(0.78, [0.212, null, 0]), shine(0x4a4346, CREAM, { wide: 0.006, k: 0.8 }), { sides: true, fit: thin, away: [0.212, 1.08, 0], size: [30, 30], bones: () => [["low", 0.5], ["up", 0.5]] }),
  { ...rides, id: "leather-disc", size: [60, 20], soft: 0, rows: lady(disc(0.088, 0.005)), bones: follows, paint: ({ j }) => hue(j < 2 ? CREAM : NAVY), deep: 0.3 },
  { ...rides, id: "leather-wolf", sides: true, ring: false, away: [0, 1.26, 0], size: [20, 40], soft: 0, rows: lady(onBack(WOLF, 0.0085)), bones: follows, paint: ({ j }) => hue(j > 2 ? 0xd3dde6 : 0xf2f5f8), deep: 0 },
  { ...rides, id: "leather-eye", sides: true, ring: false, away: [0, 1.26, 0], size: [10, 8], soft: 0, rows: lady(onBack([[[0.013, -0.002], [0.031, 0.008]], [[0.014, 0.006], [0.033, 0.016]]], 0.0105)), bones: follows, paint: () => hue(0xd8482a), deep: 0 },
  // Above and below it a band, bent like the edge of the badge.
  ...[1, -1].map((s) => ({ ...rides, id: "leather-rocker" + (s > 0 ? 0 : 1), ring: false, away: [0, 1.26, 0], size: [50, 12], soft: 0, rows: lady([0.1, 0.122].map((r) => [-50, -30, -10, 10, 30, 50].map((a) => { const q = BACKAT(sin(a * D) * r * (s > 0 ? 1 : 0.86), 1.262 + s * cos(a * D) * r); return led([q.p[0], q.p[1], q.p[2] - 0.005], q.w); }))), bones: follows, paint: () => hue(CREAM), deep: 0 })),
  ...pair("leather", TAR, 0x574b4c),
];

// ---------- leather trousers ----------
const LEAN = [...[[0.413, 0.095, 0, 0.057, 0.06, 0.063, 0.071], [0.465, 0.095, 0.001, 0.058, 0.062, 0.073, 0.065], [0.533, 0.0955, 0.001, 0.061, 0.067, 0.077, 0.068], [0.71, 0.099, -0.002, 0.079, 0.089, 0.094, 0.092]].map(leg), ...FORK];
const inChaps = { for: "legs:chaps", bones: follows, sides: true, soft: 0 }, darkly = hideOf(0x433a3a, 0.1, 0.95);
const beside = (a0, a1, high) => [0.43, 0.5, 0.6, 0.7, 0.775].map((y) => [a0, a1].map((a) => { const h = onto(LEAN, SIDE(a, y), bonesPants); return led(add(h.p, h.n, high), h.w); }));
const chaps = [
  ...trousers("chaps", darkly, { belt: TAR, metal: BRASS }).map((p) => (p.id === "chaps-legs" ? { ...p, rows: legs(LEAN) } : p)),
  // His knees are quilted: three ribs across, and a dark shell under them.
  { ...inChaps, id: "chaps-plate-knee", size: [34, 44], rows: legs(box(LEAN, bonesPants, FRONT, [[0.043, 0.424], [0.095, 0.416], [0.148, 0.424], [0.147, 0.552], [0.095, 0.562], [0.045, 0.552]], 0.007, 0.06)), paint: () => hue(TAR), deep: 0.4 },
  ...[0.436, 0.474, 0.512].map((y, i) => ({ ...inChaps, id: "chaps-rib" + i, size: [34, 12], rows: legs(box(LEAN, bonesPants, FRONT, [[0.05, y], [0.095, y - 0.006], [0.141, y], [0.141, y + 0.029], [0.095, y + 0.023], [0.05, y + 0.029]], 0.017, 0.12)), paint: () => hue(0x5d5152), deep: 0.5 })),
  // Down the outside of each leg a white stripe with a blue one in it.
  { ...inChaps, id: "chaps-stripe", ring: false, away: [0.095, 0.6, 0], size: [16, 60], soft: 0.1, rows: legs(beside(-0.022, 0.022, 0.003)), paint: () => hue(CREAM), deep: 0.1 },
  { ...inChaps, id: "chaps-stripe-blue", ring: false, away: [0.095, 0.6, 0], size: [10, 60], soft: 0.1, rows: legs(beside(-0.0085, 0.0085, 0.0055)), paint: () => hue(SEA), deep: 0.1 },
  // A chain from his belt to his pocket.
  { ...inChaps, id: "chaps-chain", sides: false, size: [20, 110], bones: bonesPants, away: [0.1, 0.9, 0], rows: lady(many([[0.118, 0.948, 0.098], [0.13, 0.915, 0.099], [0.145, 0.885, 0.093], [0.162, 0.862, 0.077], [0.178, 0.85, 0.052], [0.189, 0.853, 0.024], [0.193, 0.87, -0.004], [0.19, 0.9, -0.026], [0.18, 0.932, -0.042]].map((p, i, l) => { const a = l[Math.max(0, i - 1)], b = l[Math.min(l.length - 1, i + 1)]; return brick(p, i % 2 ? [p[0], 0, p[2]] : cross([p[0], 0, p[2]], add(b, a, -1)), add(b, a, -1), [0.014, 0.036, 0.007]); }))), paint: ({ j }) => hue(floor(j / 4) % 2 ? 0xaab6bc : CHROME), deep: 0.2 },
];

// ---------- high boots ----------
const KNEEHIGH = [
  sole(0.034, -0.005), sole(0.062, -0.004, -0.002), last([[-0.017, 0.086, -0.08], [-0.037, 0.086, -0.06], [-0.041, 0.092, 0.004], [-0.038, 0.084, 0.1], [-0.031, 0.077, 0.166], [-0.015, 0.075, 0.186], [0.018, 0.075, 0.184], [0.037, 0.077, 0.162], [0.042, 0.083, 0.096], [0.038, 0.092, 0.004], [0.035, 0.086, -0.06], [0.017, 0.086, -0.08]]),
  last([[-0.016, 0.116, -0.071], [-0.037, 0.116, -0.051], [-0.043, 0.116, 0.002], [-0.036, 0.11, 0.05], [-0.027, 0.108, 0.088], [-0.014, 0.11, 0.1], [0.016, 0.11, 0.098], [0.03, 0.108, 0.084], [0.039, 0.11, 0.048], [0.039, 0.116, 0.002], [0.035, 0.116, -0.051], [0.016, 0.116, -0.071]]),
  shaft(0.15, 0.044, 0.061, 0.053, -0.004), shaft(0.21, 0.049, 0.053, 0.06), shaft(0.29, 0.061, 0.06, 0.077), shaft(0.352, 0.068, 0.067, 0.084), shaft(0.356, 0.074, 0.074, 0.09), shaft(0.404, 0.077, 0.078, 0.092), shaft(0.406, 0.064, 0.063, 0.079),
];
// A belt around the boot, with its buckle outside.
const belted = (y, w, f, b) => [[-0.011, 0.001], [-0.011, 0.006], [0.011, 0.006], [0.011, 0.001]].map(([h, d]) => shaft(y + h, w + d, f + d, b + d)), BELTS = [[0.166, 0.0455, 0.059, 0.0545], [0.238, 0.053, 0.055, 0.065], [0.322, 0.0647, 0.0636, 0.0805]];
const SHIN = [[0.196, 0.034, 0.06, 0.07], [0.25, 0.042, 0.06, 0.073], [0.332, 0.048, 0.064, 0.083]].map(([y, w, z0, z1]) => [[-1, 0], [0, 1], [1, 0]].map(([a, k]) => [0.095 + a * w + 0.007, y, k ? z1 : z0 - 0.018]));
const inHigh = { for: "feet:highboots", bones: bonesFoot, sides: true };
const highboots = [
  { ...inHigh, id: "highboots-upper", size: [110, 130], soft: 0.22, rows: shoe(KNEEHIGH), paint: (s) => (s.j > 7 ? hue(0x66585a) : hideOf(0x443a3a, 0, 0.4)(s)), with: ["highboots-*"] },
  { ...inHigh, id: "highboots-sole", size: [100, 24], soft: 0.1, rows: shoe(under(0.038, 0.006)), paint: () => hue(TAR), deep: 0.3 },
  ...BELTS.map((v, i) => ({ ...inHigh, id: "highboots-belt" + i, size: [70, 10], soft: 0.15, rows: shoe(belted(...v)), paint: () => hue(0x211d1d), deep: 0.3 })),
  { ...inHigh, id: "highboots-buckles", size: [16, 30], soft: 0, rows: shoe(many(BELTS.map(([y, w]) => brick([0.095 + w * 0.985 + 0.007, y, 0.012], [0.12, 0, 1], [0, 1, 0], [0.026, 0.03, 0.009])))), paint: () => hue(CHROME), deep: 0.2 },
  // A guard before the shin.
  { ...inHigh, ...open, id: "highboots-plate-shin", away: [0.1, 0.27, 0], size: [26, 40], paint: shine(0x4a4346, CREAM, { wide: 0.0055, k: 0.8 })(SHIN), rows: shoe(plate(SHIN, ([x, y, z]) => [x, y, z - 0.018])) },
];

export const PIECES = [...hood, ...cloak, ...softpants, ...wraps, ...goggles, ...leather, ...chaps, ...highboots];
