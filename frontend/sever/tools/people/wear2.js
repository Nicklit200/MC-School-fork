// What protects him: four kinds of armour, the gloves that come with three of them, and what he puts on his head. The cages are like those
// of man.js, see cage.js. What lies on his trunk is measured from his skin, so nothing of him comes through. Whatever is hard is a plate: a
// few clean planes, and an edge all around that goes back to the cloth and catches the light.
import { clamp, mix, smooth } from "../tracer.js";
import { eight, facets, half, hue, over, point, stroke } from "./cage.js";
import { PIECES as MAN, bonesArm, bonesHand, bonesHead, bonesPants, bonesTrunk, her, slim } from "./man.js";

const { abs, cos, hypot, max, min, sin, PI } = Math, D = PI / 180;
const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], unit = (a) => add([0, 0, 0], a, 1 / (hypot(...a) || 1));
const own = (id) => MAN.find((p) => p.id === id);

// ---------- where his skin is ----------
const SKIN = facets(own("trunk")).fields.flatMap(({ q: [a, b, c, d] }) => [[a, b, c], [a, c, d]]);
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
// Around his trunk: seven places from the middle in front to the middle at the back, so far over his skin, one number or one for each of
// them. set: places that are given by hand, [x, z, y].
const TURN = [0, 36, 62, 90, 112, 140, 180].map((a) => a * D);
const ring = (y, d, set = {}) => half(y, TURN.map((a, k) => { if (set[k]) return set[k]; const [x, , z] = skin([0, y, -0.005], [sin(a), 0, cos(a)], d[k] ?? d); return [x, z]; }));
// Around his neck, y: how high in front and how high behind.
const NECK = [0, 30, 60, 90, 120, 150, 180].map((a) => a * D);
const nape = (front, back, r, deep = r, z = -0.012) => half(front, NECK.map((a) => [sin(a) * r, z + cos(a) * deep, mix(front, back, (1 - cos(a)) / 2)]));
// Around his arm: over his skin by d, or by [inside, outside, in front, behind].
const ARM = own("arm").rows(0), ROUND = eight([0, 0, 0, 1, 1, 1, 1]);
function sleeve(y, d) {
  let j = 0;
  while (j < ARM.length - 2 && y > ARM[j + 1][0][1]) j++;
  const a = ARM[j], b = ARM[j + 1], t = (y - a[0][1]) / (b[0][1] - a[0][1]), [i, o, f, k] = d.length ? d : [d, d, d, d];
  return ROUND.map(([c, , s], n) => [mix(a[n][0], b[n][0], t) + c * (c > 0 ? o : i), y, mix(a[n][2], b[n][2], t) + s * (s > 0 ? f : k)]);
}

// ---------- plates ----------
// The outside of a plate, rows from below upwards. back: where the edge ends for a point of it. The edge goes all around.
function plate(rows, back) {
  const H = rows.length, W = rows[0].length, near = (v, n) => max(0, min(n - 1, v));
  return Array.from({ length: H + 2 }, (_, j) => Array.from({ length: W + 2 }, (_, i) => (j && i && j <= H && i <= W ? rows[j - 1][i - 1] : back(rows[near(j - 1, H)][near(i - 1, W)]))));
}
// One row of something that is the same on both sides, from the middle outwards: [x, z, y].
const both = (y, l) => [...l.filter(([x]) => x > 0).reverse().map(([x, z, h = y]) => [-x, h, z]), ...l.map(([x, z, h = y]) => [x, h, z])];
const rim = (rows) => [...rows[0], ...rows.slice(1).map((r) => r.at(-1)), ...rows.at(-1).slice(0, -1).reverse(), ...rows.slice(1, -1).reverse().map((r) => r[0]), rows[0][0]];
// Its paint: lighter above than below, and lighter along its edge, so wide.
const shine = (rows, hex, light, { wide = 0.006, k = 0.6, low = 0.88, more = (c) => c } = {}) => {
  const l = rim(rows), ys = l.map((p) => p[1]), a = min(...ys), b = max(...ys), c = hue(hex), e = hue(light);
  return (s) => more(over(over(over([0, 0, 0], c, low), c, smooth(a, b, s.p[1])), e, k * stroke(s.p, l, wide)), s);
};
const slab = (id, on, rows, back, paint, more = {}) => ({ id, for: on, ring: false, away: [0, 1.28, 0], size: [80, 80], soft: 0.1, rows: (l) => (more.fit || fit)(l)(plate(rows, back)), bones: bonesTrunk, paint, ...more });

// ---------- cloth ----------
const fit = (l) => (l ? her : (r) => r), thin = (l) => (l ? (r) => slim(r, 0.206, 0.86) : (r) => r);
const share = (a, b, t) => [[a, 1 - t], [b, t]];
// Cloth over the shoulder goes half with his arm, and so does the top of the sleeve: they never part.
const bonesCoat = (p) => (p[1] < 1.25 ? bonesTrunk(p) : share("torso", "up", 0.5 * smooth(0.13, 0.22, abs(p[0])) * smooth(1.28, 1.4, p[1])));
const bonesSleeve = (p) => (p[1] > 1.25 ? share("torso", "up", mix(1, 0.5, smooth(1.3, 1.42, p[1]))) : bonesArm(p));
// What hangs down over his trousers goes with his legs, but in the middle it stays between them.
const bonesFlap = ([x, y]) => (y > 0.965 ? bonesTrunk([x, y]) : share("hips", "thigh", smooth(0.965, 0.83, y) * smooth(0, 0.07, abs(x))));
const cloth = (hex, low = 0.82) => { const c = hue(hex); return ({ p }) => over(over([0, 0, 0], c, low), c, smooth(1.0, 1.4, p[1])); };

// ---------- the bulletproof vest ----------
const VEST = "body:vest", SHIRT = 0x4a5257, SAND = 0xa9a072, SANDY = 0xcfc79a, EARTH = 0x857d56, INK = 0x22272a;
const forward = (d, w = 0.004) => ([x, y, z]) => [x + Math.sign(x) * w, y, z - d], behind = (d, w = 0.004) => ([x, y, z]) => [x + Math.sign(x) * w, y, z + d];
const VESTFRONT = [
  both(1.082, [[0.066, 0.139], [0.108, 0.127]]), both(1.112, [[0.078, 0.146], [0.135, 0.12]]), both(1.302, [[0.084, 0.173], [0.144, 0.133]]), both(1.384, [[0.078, 0.16], [0.12, 0.134]]), both(1.428, [[0.064, 0.14], [0.094, 0.121]]),
];
const VESTBACK = [
  both(1.082, [[0.066, -0.128], [0.108, -0.112]]), both(1.112, [[0.078, -0.13], [0.135, -0.1]]), both(1.29, [[0.084, -0.158], [0.144, -0.118]]), both(1.386, [[0.078, -0.156], [0.12, -0.134]]), both(1.432, [[0.064, -0.142], [0.094, -0.126]]),
];
// Over his shoulder from the front to the back: how wide, how thick.
const STEPS = [8, 38, 62, 88, 116, 142, 172].map((a) => a * D);
const strap = (a, b, d) => STEPS.map((s) => [[a - 0.003, 0.004], [a, d], [b, d], [b + 0.003, 0.004]].map(([x, k]) => skin([x, 1.37, 0], [0, sin(s), cos(s)], k)));
// A pouch: a box with a lid that stands out a little. at: the middle of its back below, turned outwards by a.
function pouch([x, y, z], a, w, h, d) {
  const c = cos(a), s = sin(a), at = (u, v, o) => [x + u * c + o * s, y + v, z + o * c - u * s];
  return [[0.004, 0, 1], [0.008, d - 0.004, 1], [h * 0.58, d, 1], [h * 0.56, d + 0.007, 1.08], [h * 0.97, d + 0.004, 1.08], [h, 0, 1.04]].map(([v, o, k]) => [at(-w * k, v, 0), at(-w * k, v, o), at(w * k, v, o), at(w * k, v, 0)]);
}
const pouchPaint = (hex, lid) => { const c = hue(hex), l = hue(lid); return ({ j }) => (j > 2 ? l : c); };
const vest = [
  { id: "vest-shirt", for: VEST, size: [150, 130], soft: 0.45, bones: bonesCoat, paint: cloth(SHIRT), with: ["vest-shirt", "vest-plate*", "vest-belt", "vest-strap"],
    rows: (l) => fit(l)([ring(0.955, -0.003), ring(1.008, -0.002), ring(1.026, 0.004), ring(1.036, 0.015), ring(1.064, 0.017), ring(1.095, 0.008), ring(1.225, 0.008), ring(1.31, 0.008), ring(1.385, 0.008, { 3: [0.216, 0] }), ring(1.436, 0.008, { 2: [0.178, 0.078], 3: [0.232, 0], 4: [0.186, -0.068] }), ring(1.472, 0.009), nape(1.478, 1.5, 0.078, 0.071), nape(1.497, 1.527, 0.071, 0.068), nape(1.496, 1.526, 0.064, 0.061), nape(1.486, 1.51, 0.054, 0.052)]) },
  { id: "vest-sleeve", for: VEST, sides: true, size: [80, 170], soft: 0.3, bones: bonesSleeve, paint: cloth(SHIRT, 0.9),
    rows: (l) => thin(l)([sleeve(0.84, -0.005), sleeve(0.82, 0.006), sleeve(0.852, 0.01), sleeve(0.858, 0.006), sleeve(0.91, 0.012), sleeve(1.0, 0.009), sleeve(1.056, [0.008, 0.009, 0.007, 0.014]), sleeve(1.088, [0.012, 0.014, 0.016, 0.01]), sleeve(1.116, [0.007, 0.007, 0.004, 0.009]), sleeve(1.17, 0.013), sleeve(1.3, 0.01), sleeve(1.36, 0.009), sleeve(1.404, 0.006), sleeve(1.436, -0.004)]) },
  { id: "vest-belt", for: VEST, size: [150, 40], soft: 0.3, bones: bonesTrunk, paint: () => hue(EARTH), rows: (l) => fit(l)([ring(1.092, 0.008), ring(1.09, 0.018), ring(1.212, 0.018), ring(1.214, 0.008)]) },
  slab("vest-plate-front", VEST, VESTFRONT, forward(0.035), shine(VESTFRONT, SAND, SANDY), { size: [110, 110], with: ["vest-plate*", "vest-strap", "vest-pouch*"] }),
  slab("vest-plate-back", VEST, VESTBACK, behind(0.035), shine(VESTBACK, SAND, SANDY), { size: [110, 110] }),
  { id: "vest-strap", for: VEST, sides: true, ring: false, away: [0.1, 1.37, 0], size: [36, 110], soft: 0.15, bones: bonesCoat, paint: ({ p }) => over(hue(SAND), hue(EARTH), 0.25 + 0.5 * smooth(1.46, 1.4, p[1])), rows: (l) => fit(l)(strap(0.068, 0.124, 0.022)) },
  ...[[-0.084, -0.42, 0.134], [0, 0, 0.142], [0.084, 0.42, 0.134]].map(([x, a, z], i) => ({ id: "vest-pouch" + i, for: VEST, ring: false, away: [0, 1.1, 0], size: [44, 56], soft: 0.08, bones: bonesTrunk, paint: pouchPaint(EARTH, 0x9a9164), rows: (l) => fit(l)(pouch([x, 1.076, z], a, 0.034, 0.1, 0.032)) })),
];

// ---------- plates on shoulders and arms ----------
// Over a shoulder, from its outer rim up to the neck: [x, y in the middle, x, y at its front and back edge, how far to the front, to the back].
const shell = (list) => list.map(([x, y, xe, ye, f, b]) => [[xe, ye, f], [x, y, f * 0.52], [x, y, -b * 0.52], [xe, ye, -b]]);
const JOINT = [0.212, 1.35, 0], inward = (k, [cx, cy, cz] = JOINT) => ([x, y, z]) => [mix(cx, x, k), mix(cy, y, k), mix(cz, z, k)];
const shoulder = (id, on, list, paint, up, more = {}) => slab(id, on, shell(list), inward(0.86), paint(shell(list)), { sides: true, fit: thin, away: [0.2, 1.33, 0], size: [70, 70], bones: () => share("torso", "up", up), ...more });
// On the outside of his forearm.
const bracer = (id, on, list, paint, more = {}) => { const rows = list.map(([y, d]) => sleeve(y, d).slice(4)); return slab(id, on, rows, ([x, y, z]) => [mix(0.212, x, 0.74), y, mix(0.004, z, 0.74)], paint(rows), { sides: true, fit: thin, away: [0.212, 0.95, 0], size: [40, 70], bones: () => [["low", 1]], ...more }); };

// ---------- the heavy vest ----------
const ARMOR = "body:armor", STEEL = 0x56634f, PALE = 0x8d9a80, DUSK = 0x2b322f, WEB = 0x3b453c;
const ARMORFRONT = [both(1.15, [[0.07, 0.158], [0.116, 0.138]]), both(1.19, [[0.088, 0.17], [0.146, 0.132]]), both(1.318, [[0.092, 0.203], [0.162, 0.148]]), both(1.4, [[0.082, 0.18], [0.142, 0.14]]), both(1.446, [[0.066, 0.152], [0.104, 0.128]])];
const ARMORBACK = [both(1.13, [[0.07, -0.138], [0.116, -0.116]]), both(1.17, [[0.088, -0.146], [0.146, -0.11]]), both(1.312, [[0.092, -0.182], [0.162, -0.132]]), both(1.4, [[0.082, -0.174], [0.142, -0.136]]), both(1.452, [[0.066, -0.156], [0.104, -0.128]])];
const FLAP = [both(0.79, [[0.05, 0.142], [0.074, 0.137]]), both(0.815, [[0.06, 0.146], [0.09, 0.137]]), both(0.91, [[0.066, 0.15], [0.106, 0.134]]), both(1.02, [[0.066, 0.146], [0.106, 0.128]])];
const shaded = (hex, light, more) => (rows) => shine(rows, hex, light, more);
const armor = [
  { id: "armor-cloth", for: ARMOR, size: [130, 110], soft: 0.45, bones: bonesCoat, paint: cloth(DUSK), with: ["armor-cloth", "armor-front", "armor-back", "armor-belt", "armor-collar"],
    rows: (l) => fit(l)([ring(0.955, -0.003), ring(1.02, -0.001), ring(1.03, 0.01), ring(1.225, 0.01), ring(1.31, 0.01), ring(1.385, 0.01, { 3: [0.216, 0] }), ring(1.438, 0.01, { 2: [0.18, 0.08], 3: [0.234, 0], 4: [0.188, -0.07] }), ring(1.474, 0.011), nape(1.48, 1.506, 0.076, 0.07), nape(1.486, 1.51, 0.054, 0.052)]) },
  { id: "armor-sleeve", for: ARMOR, sides: true, size: [80, 170], soft: 0.3, bones: bonesSleeve, paint: cloth(DUSK, 0.95),
    rows: (l) => thin(l)([sleeve(0.84, -0.005), sleeve(0.83, 0.005), sleeve(0.9, 0.012), sleeve(1.0, 0.01), sleeve(1.056, [0.009, 0.01, 0.008, 0.015]), sleeve(1.088, [0.013, 0.015, 0.017, 0.011]), sleeve(1.116, [0.008, 0.008, 0.005, 0.01]), sleeve(1.17, 0.014), sleeve(1.3, 0.012), sleeve(1.36, 0.01), sleeve(1.404, 0.007), sleeve(1.436, -0.004)]) },
  { id: "armor-belt", for: ARMOR, size: [150, 60], soft: 0.3, bones: bonesTrunk, paint: ({ p }) => over(hue(WEB), hue(0x20251f), 0.8 * smooth(1.052, 1.046, p[1])), with: ["armor-belt", "armor-front", "armor-back", "armor-flap", "armor-pouch*"], rows: (l) => fit(l)([ring(1.002, 0.006), ring(1.0, 0.026), ring(1.045, 0.028), ring(1.05, 0.022), ring(1.19, 0.024), ring(1.195, 0.01)]) },
  slab("armor-front", ARMOR, ARMORFRONT, forward(0.05), shine(ARMORFRONT, STEEL, PALE), { size: [110, 100] }),
  slab("armor-back", ARMOR, ARMORBACK, behind(0.045), shine(ARMORBACK, STEEL, PALE), { size: [110, 100] }),
  slab("armor-flap", ARMOR, FLAP, forward(0.018), shine(FLAP, STEEL, PALE, { low: 0.8 }), { size: [70, 70], away: [0, 0.9, 0], bones: bonesFlap }),
  { id: "armor-collar", for: ARMOR, size: [120, 44], soft: 0.12, bones: () => [["torso", 1]], paint: ({ j }) => (j === 1 ? hue(PALE) : j ? hue(DUSK) : hue(STEEL)),
    rows: (l) => fit(l)([half(1.45, [[0, 0.128, 1.44], [0.066, 0.12, 1.448], [0.108, 0.078, 1.474], [0.122, 0, 1.488], [0.106, -0.075, 1.476], [0.06, -0.122, 1.458], [0, -0.13, 1.452]]), half(1.5, [[0, 0.112, 1.482], [0.052, 0.107, 1.5], [0.092, 0.066, 1.545], [0.106, -0.006, 1.562], [0.096, -0.07, 1.566], [0.056, -0.11, 1.57], [0, -0.118, 1.571]]), half(1.5, [[0, 0.098, 1.484], [0.046, 0.093, 1.502], [0.08, 0.057, 1.547], [0.092, -0.006, 1.564], [0.083, -0.061, 1.568], [0.048, -0.096, 1.572], [0, -0.103, 1.573]]), nape(1.47, 1.5, 0.07, 0.066)]) },
  shoulder("armor-shoulder", ARMOR, [[0.306, 1.27, 0.27, 1.285, 0.088, 0.088], [0.314, 1.37, 0.28, 1.37, 0.102, 0.102], [0.276, 1.452, 0.252, 1.432, 0.098, 0.098], [0.2, 1.49, 0.188, 1.466, 0.084, 0.086], [0.15, 1.494, 0.146, 1.474, 0.066, 0.07]], shaded(STEEL, PALE), 0.65),
  bracer("armor-bracer", ARMOR, [[0.876, 0.018], [0.9, 0.024], [1.0, 0.024], [1.036, 0.018]], shaded(STEEL, PALE)),
  ...[[-0.088, -0.4, 0.13], [0.088, 0.4, 0.13]].map(([x, a, z], i) => ({ id: "armor-pouch" + i, for: ARMOR, ring: false, away: [0, 1.1, 0], size: [44, 56], soft: 0.08, bones: bonesTrunk, paint: pouchPaint(0x4a5444, 0x606c55), rows: (l) => fit(l)(pouch([x, 1.05, z], a, 0.042, 0.096, 0.04)) })),
];

// ---------- titanium ----------
const TITAN = "body:titanarmor", NIGHT = 0x252d33, DEEP = 0x5b93b8, BLUE = 0x74aed0, SKY = 0x8cc3e2, ICE = 0xdff1fb, GOLD = 0xd9ab45;
const lames = [
  [both(1.258, [[0, 0.178], [0.07, 0.176, 1.268], [0.124, 0.152, 1.288], [0.15, 0.112, 1.312]]), both(1.322, [[0, 0.204], [0.072, 0.198, 1.326], [0.132, 0.166, 1.336], [0.164, 0.116, 1.348]]), both(1.4, [[0, 0.176], [0.07, 0.17, 1.404], [0.128, 0.144, 1.41], [0.156, 0.102, 1.406]]), both(1.446, [[0, 0.14], [0.06, 0.134, 1.452], [0.106, 0.11, 1.46], [0.132, 0.084, 1.456]])],
  [both(1.142, [[0, 0.158], [0.06, 0.156, 1.148], [0.114, 0.132, 1.164], [0.142, 0.092, 1.184]]), both(1.2, [[0, 0.17], [0.062, 0.167, 1.204], [0.12, 0.142, 1.214], [0.15, 0.098, 1.226]]), both(1.29, [[0, 0.158], [0.062, 0.156, 1.292], [0.12, 0.134, 1.3], [0.15, 0.094, 1.31]])],
  [both(1.026, [[0, 0.146], [0.056, 0.144, 1.032], [0.104, 0.122, 1.048], [0.13, 0.084, 1.066]]), both(1.084, [[0, 0.158], [0.058, 0.155, 1.088], [0.11, 0.13, 1.098], [0.138, 0.09, 1.11]]), both(1.172, [[0, 0.146], [0.058, 0.144, 1.174], [0.11, 0.122, 1.182], [0.138, 0.084, 1.192]])],
];
// A line of gold along the lower edge of the breast.
const line = (pts, w, hex, k = 0.9) => (c, s) => over(c, hue(hex), k * stroke(s.p, pts, w));
const blade = (rows) => rows.map((r) => r.map(([x, z, y]) => [x, y, z]));
const BLADES = [blade([[[0.05, -0.15, 1.226], [0.118, -0.138, 1.232], [0.146, -0.106, 1.25]], [[0.052, -0.172, 1.32], [0.128, -0.156, 1.324], [0.16, -0.112, 1.33]], [[0.05, -0.164, 1.404], [0.116, -0.148, 1.406], [0.146, -0.11, 1.4]], [[0.046, -0.142, 1.448], [0.09, -0.13, 1.45], [0.112, -0.11, 1.446]]]), blade([[[0.044, -0.126, 1.06], [0.094, -0.114, 1.066], [0.122, -0.084, 1.076]], [[0.046, -0.14, 1.14], [0.106, -0.128, 1.142], [0.138, -0.09, 1.146]], [[0.046, -0.142, 1.236], [0.11, -0.13, 1.24], [0.14, -0.096, 1.246]]])];
const SPINE = [[1.05, 0.128, 0.03], [1.128, 0.136, 0.033], [1.21, 0.15, 0.036], [1.296, 0.17, 0.039], [1.384, 0.168, 0.036]];
const HIP = [[[0.174, 0.79, 0.074], [0.21, 0.784, 0.036], [0.21, 0.784, -0.036], [0.176, 0.79, -0.074]], [[0.176, 0.88, 0.1], [0.226, 0.878, 0.046], [0.226, 0.878, -0.05], [0.178, 0.88, -0.104]], [[0.16, 0.99, 0.098], [0.196, 0.992, 0.046], [0.196, 0.992, -0.048], [0.162, 0.99, -0.102]]];
const titan = [
  { id: "titan-cloth", for: TITAN, size: [130, 110], soft: 0.45, bones: bonesCoat, paint: cloth(NIGHT), with: ["titan-cloth", "titan-front*", "titan-blade*", "titan-collar"],
    rows: (l) => fit(l)([ring(0.955, -0.003), ring(1.02, -0.001), ring(1.03, 0.01), ring(1.225, 0.01), ring(1.31, 0.01), ring(1.385, 0.01, { 3: [0.216, 0] }), ring(1.438, 0.01, { 2: [0.18, 0.08], 3: [0.234, 0], 4: [0.188, -0.07] }), ring(1.474, 0.011), nape(1.48, 1.506, 0.076, 0.07), nape(1.486, 1.51, 0.054, 0.052)]) },
  { id: "titan-sleeve", for: TITAN, sides: true, size: [80, 170], soft: 0.3, bones: bonesSleeve, paint: cloth(NIGHT, 0.95), rows: (l) => thin(l)([sleeve(0.84, -0.005), sleeve(0.83, 0.005), sleeve(0.9, 0.01), sleeve(1.0, 0.009), sleeve(1.056, [0.008, 0.009, 0.007, 0.014]), sleeve(1.088, [0.012, 0.014, 0.015, 0.01]), sleeve(1.116, [0.007, 0.007, 0.004, 0.009]), sleeve(1.17, 0.012), sleeve(1.3, 0.01), sleeve(1.36, 0.009), sleeve(1.404, 0.006), sleeve(1.436, -0.004)]) },
  { id: "titan-belt", for: TITAN, size: [140, 30], soft: 0.2, bones: bonesTrunk, paint: ({ p }) => (abs(p[0]) < 0.026 && p[2] > 0 ? hue(GOLD) : hue(0x161b1f)), rows: (l) => fit(l)([ring(0.992, 0.006), ring(0.99, 0.024), ring(1.032, 0.024), ring(1.036, 0.006)]) },
  ...lames.map((rows, i) => slab("titan-front" + i, TITAN, rows, forward(i ? 0.034 : 0.046), shine(rows, [SKY, BLUE, DEEP][i], ICE, { low: 0.9, more: i ? undefined : line(rows[0].map((p) => add(p, [0, 0.012, 0.004])), 0.006, GOLD) }), { size: [110, 60], with: ["titan-front*"] })),
  ...BLADES.map((rows, i) => slab("titan-blade" + i, TITAN, rows, behind(0.036), shine(rows, [BLUE, DEEP][i], ICE), { sides: true, size: [60, 70], away: [0.05, 1.28, 0], with: ["titan-blade*"] })),
  ...SPINE.map(([y, z, w], i) => { const rows = [both(y, [[0, -z - 0.016, y - 0.008], [w * 0.6, -z]]), both(y + 0.05, [[0, -z - 0.024], [w, -z - 0.004]]), both(y + 0.088, [[0, -z - 0.014], [w * 0.8, -z + 0.002]])]; return slab("titan-spine" + i, TITAN, rows, behind(0.026), shine(rows, SKY, ICE), { size: [40, 44] }); }),
  { id: "titan-collar", for: TITAN, size: [110, 44], soft: 0.12, bones: () => [["torso", 1]], paint: ({ j }) => (j === 1 ? hue(ICE) : j ? hue(NIGHT) : hue(BLUE)),
    rows: (l) => fit(l)([half(1.45, [[0, 0.128, 1.44], [0.066, 0.12, 1.448], [0.108, 0.078, 1.474], [0.122, 0, 1.488], [0.106, -0.075, 1.476], [0.06, -0.122, 1.458], [0, -0.13, 1.452]]), half(1.5, [[0, 0.106, 1.486], [0.052, 0.1, 1.492], [0.09, 0.06, 1.518], [0.102, -0.008, 1.535], [0.092, -0.068, 1.54], [0.054, -0.104, 1.543], [0, -0.112, 1.544]]), half(1.5, [[0, 0.094, 1.488], [0.046, 0.088, 1.494], [0.079, 0.052, 1.52], [0.09, -0.008, 1.537], [0.081, -0.06, 1.542], [0.047, -0.091, 1.545], [0, -0.098, 1.546]]), nape(1.47, 1.5, 0.07, 0.066)]) },
  shoulder("titan-shoulder-low", TITAN, [[0.304, 1.21, 0.27, 1.225, 0.078, 0.078], [0.318, 1.3, 0.28, 1.305, 0.096, 0.096], [0.302, 1.39, 0.27, 1.385, 0.092, 0.092]], shaded(DEEP, ICE), 1),
  shoulder("titan-shoulder", TITAN, [[0.336, 1.336, 0.3, 1.346, 0.1, 0.1], [0.334, 1.42, 0.3, 1.414, 0.114, 0.114], [0.284, 1.492, 0.262, 1.468, 0.106, 0.106], [0.2, 1.516, 0.19, 1.49, 0.09, 0.092], [0.146, 1.508, 0.142, 1.488, 0.066, 0.07]], (rows) => shine(rows, SKY, ICE, { more: line(rows[0].map((p) => add(p, [0.002, 0.014, 0])), 0.006, GOLD) }), 0.55),
  bracer("titan-bracer", TITAN, [[0.868, 0.02], [0.89, 0.026], [0.99, 0.03], [1.044, 0.02]], shaded(BLUE, ICE)),
  slab("titan-hip", TITAN, HIP, ([x, y, z]) => [x - 0.018, y, z * 0.94], shine(HIP, BLUE, ICE), { sides: true, fit, away: [0.1, 0.88, 0], size: [70, 70], bones: () => share("hips", "thigh", 0.5) }),
];

// ---------- the suit of a sapper ----------
const SUIT = "body:suit", MOSS = 0x566640, LEAF = 0x6d7d50, SEAM = 0x353e2a, OCHRE = 0xc9a23c;
const SUITFRONT = [both(1.13, [[0.084, 0.186], [0.13, 0.158]]), both(1.17, [[0.1, 0.2], [0.158, 0.154]]), both(1.33, [[0.1, 0.218], [0.166, 0.168]]), both(1.41, [[0.09, 0.2], [0.138, 0.162]])];
const APRON = [both(0.67, [[0.06, 0.158], [0.086, 0.15]]), both(0.7, [[0.074, 0.166], [0.108, 0.15]]), both(0.86, [[0.084, 0.176], [0.126, 0.15]]), both(1.0, [[0.084, 0.176], [0.126, 0.15]])];
// Sleeves of thick rings, one over the other: [from, to, how thick below, above].
const RINGS = [[0.838, 0.93, 0.026, 0.02], [0.92, 1.035, 0.032, 0.022], [1.03, 1.125, 0.034, 0.024], [1.115, 1.25, 0.036, 0.026]];
const suit = [
  { id: "suit-coat", for: SUIT, size: [150, 120], soft: 0.6, bones: (p) => (p[1] < 0.965 ? bonesFlap(p) : bonesCoat(p)), paint: cloth(MOSS), with: ["suit-coat", "suit-front", "suit-collar", "suit-apron"],
    rows: (l) => fit(l)([ring(0.93, 0.004), ring(0.9, 0.028), ring(0.93, 0.036), ring(1.02, 0.038), ring(1.03, 0.028), ring(1.12, 0.042), ring(1.24, 0.042), ring(1.35, 0.036, { 3: [0.226, 0] }), ring(1.43, 0.034, { 2: [0.196, 0.104], 3: [0.25, 0], 4: [0.2, -0.094] }), ring(1.485, 0.028), nape(1.5, 1.52, 0.09, 0.09)]) },
  { id: "suit-sleeve", for: SUIT, sides: true, size: [90, 190], soft: 0.45, bones: bonesSleeve, paint: cloth(MOSS, 0.9), rows: (l) => thin(l)([sleeve(0.846, -0.004), ...RINGS.flatMap(([a, b, lo, hi]) => [sleeve(a, lo - 0.006), sleeve(a + 0.012, lo), sleeve(b, hi)]), sleeve(1.24, 0.032), sleeve(1.256, 0.04), sleeve(1.35, 0.034), sleeve(1.41, 0.026), sleeve(1.45, 0.0)]) },
  { id: "suit-collar", for: SUIT, size: [130, 60], soft: 0.4, bones: () => [["torso", 1]], paint: ({ j }) => (j === 1 ? hue(LEAF) : j > 1 ? hue(SEAM) : hue(MOSS)),
    rows: (l) => fit(l)([half(1.45, [[0, 0.176, 1.41], [0.088, 0.158, 1.42], [0.138, 0.098, 1.45], [0.154, 0, 1.474], [0.136, -0.09, 1.462], [0.08, -0.146, 1.446], [0, -0.156, 1.44]]), half(1.5, [[0, 0.17, 1.55], [0.08, 0.152, 1.552], [0.124, 0.088, 1.572], [0.137, -0.004, 1.59], [0.12, -0.086, 1.598], [0.07, -0.134, 1.602], [0, -0.144, 1.603]]), half(1.5, [[0, 0.148, 1.556], [0.07, 0.132, 1.558], [0.106, 0.076, 1.578], [0.117, -0.004, 1.596], [0.102, -0.074, 1.604], [0.06, -0.114, 1.608], [0, -0.123, 1.609]]), nape(1.47, 1.5, 0.08, 0.078)]) },
  slab("suit-front", SUIT, SUITFRONT, forward(0.04), shine(SUITFRONT, LEAF, 0x94a374, { more: (c, { p }) => over(c, hue(OCHRE), abs(p[0]) < 0.07 && p[1] > 1.35 && p[1] < 1.376 ? 1 : 0) }), { size: [110, 90] }),
  slab("suit-apron", SUIT, APRON, forward(0.022), shine(APRON, LEAF, 0x94a374, { low: 0.75 }), { size: [90, 100], away: [0, 0.85, 0], bones: bonesFlap }),
];

// ---------- gloves ----------
// His hands again, a little thicker, with a cuff over the end of the sleeve.
const thick = (rows, d) => rows.map((r) => { const n = r.length, x = r.reduce((a, p) => a + p[0], 0) / n, z = r.reduce((a, p) => a + p[2], 0) / n; return r.map((p) => { const l = hypot(p[0] - x, p[2] - z) || 1; return [p[0] + ((p[0] - x) / l) * d, p[1], p[2] + ((p[2] - z) / l) * d]; }); });
const CUFF = { armor: [DUSK, STEEL], titanarmor: [NIGHT, BLUE], suit: [0x3a432e, MOSS] };
const gloves = Object.entries(CUFF).flatMap(([k, [palm, back]]) => [["hand-open", "no"], ["thumb-open", "no"], ["hand-fist", "yes"], ["thumb-fist", "yes"], ["hand-right"], ["thumb-right"]].map(([id, hold]) => {
  const o = own(id), right = id.endsWith("right"), wide = id.startsWith("hand"), a = hue(palm), b = hue(back);
  return { id: "glove-" + k + id.slice(4), for: "hands:gloves&body:" + k + (hold ? "&hold:" + hold : ""), size: wide ? [48, 60] : [20, 24], soft: 0.3, bones: o.bones, rows: () => { const r = thick(o.rows(0), k === "suit" ? 0.006 : 0.004); return wide ? [...r.slice(0, -1), ...[[0.836, 0.014], [0.866, 0.02], [0.87, 0.01]].map(([y, d]) => sleeve(y, d).map(([x, h, z]) => [right ? -x : x, h, z]))] : r; }, paint: ({ p }) => over(a, b, wide ? smooth(0.223, 0.227, abs(p[0])) * smooth(0.74, 0.746, p[1]) : 0) };
}));

// ---------- on his head ----------
const crown = (rows) => rows.map((r) => half(1.7, r));
// Around his head: [y, x, front, back] become seven places.
const brim = ([y, x, f, b, yf = y, yb = y]) => half(y, NECK.map((a) => [sin(a) * x, (cos(a) > 0 ? f : b) * cos(a), mix(yf, yb, (1 - cos(a)) / 2)]));
const REDS = [0xa83b2a, 0xb94836], NAVY = 0x30415f, ROPE = 0xd9b878;
const head = (id, on, rows, paint, more = {}) => ({ id, for: "head:" + on, size: [110, 80], soft: 0.15, rows: () => rows, bones: bonesHead, paint, reach: 0.06, ...more });
const VISOR = (() => { const s = [-1, -0.72, -0.36, 0, 0.36, 0.72, 1], row = (k, dy) => s.map((v) => { const a = v * 74 * D, x = mix(sin(a) * 0.096, sin(v * PI / 2) * 0.092, k), z = mix(cos(a) * 0.118, 0.03 + 0.2 * cos(v * PI / 2) ** 0.7, k); return [x, 1.703 - 0.03 * v * v - 0.022 * k * (1 - 0.3 * v * v) + dy, z]; }); return [row(0, 0.006), row(0.1, 0.006), row(1, 0.002), row(1, -0.006), row(0, -0.004)]; })();
const heads = [
  head("cap-crown", "cap", [brim([1.69, 0.084, 0.11, 0.114, 1.7, 1.676]), brim([1.688, 0.095, 0.121, 0.125, 1.698, 1.672]), brim([1.735, 0.098, 0.122, 0.127, 1.744, 1.722]), brim([1.782, 0.083, 0.1, 0.106, 1.786, 1.776]), brim([1.812, 0.046, 0.054, 0.062]), point(12, [0, 1.822, -0.004])], ({ i, j, a }) => over(hue(REDS[((i + 1) >> 1) % 2]), hue(0x7e2a1e), 0.35 * (j < 1 ? 1 : 0))),
  head("cap-visor", "cap", VISOR, ({ j }) => (j === 0 ? hue(ROPE) : hue(NAVY)), { ring: false, away: [0, 1.68, 0.1], size: [90, 40] }),
  head("cap-button", "cap", [half(1.82, [[0, 0.016], [0.014, 0.008], [0.014, -0.012], [0, -0.022]]), half(1.829, [[0, 0.01], [0.009, 0.004], [0.009, -0.01], [0, -0.016]]), point(6, [0, 1.831, -0.003])], () => hue(NAVY), { size: [16, 12] }),
  head("helmet", "helmet", [brim([1.69, 0.088, 0.112, 0.118]), brim([1.672, 0.122, 0.146, 0.152, 1.684, 1.664]), brim([1.678, 0.126, 0.152, 0.158, 1.69, 1.67]), brim([1.7, 0.113, 0.136, 0.142, 1.708, 1.694]), brim([1.706, 0.117, 0.139, 0.146, 1.713, 1.7]), brim([1.73, 0.116, 0.138, 0.144, 1.736, 1.724]), brim([1.734, 0.111, 0.132, 0.139, 1.741, 1.729]), brim([1.784, 0.094, 0.11, 0.118]), brim([1.818, 0.056, 0.064, 0.072]), point(12, [0, 1.83, -0.004])], ({ j }) => (j === 4 ? hue(0x8a8460) : j < 2 ? hue(0x3e4a39) : hue(0x57664e))),
  head("visor-shell", "visor", [crown([[[0, 0.104, 1.724], [0.055, 0.092, 1.72], [0.088, 0.05, 1.63], [0.094, 0, 1.606], [0.086, -0.06, 1.604], [0.05, -0.11, 1.602], [0, -0.12, 1.6]]])[0], crown([[[0, 0.134, 1.722], [0.07, 0.116, 1.718], [0.112, 0.056, 1.626], [0.12, 0, 1.602], [0.108, -0.07, 1.6], [0.062, -0.13, 1.598], [0, -0.142, 1.596]]])[0], crown([[[0, 0.138, 1.75], [0.074, 0.118, 1.748], [0.117, 0.056, 1.72], [0.124, 0, 1.7], [0.112, -0.074, 1.69], [0.066, -0.136, 1.684], [0, -0.15, 1.682]]])[0], brim([1.79, 0.102, 0.114, 0.126]), brim([1.824, 0.06, 0.066, 0.076]), point(12, [0, 1.836, -0.004])], ({ j }) => hue(j < 1 ? 0x1a2228 : 0x3a4c5c)),
  head("visor-pane", "visor", [[1.562, 0.092, 0.136], [1.6, 0.104, 0.156], [1.7, 0.112, 0.166], [1.728, 0.112, 0.164]].map(([y, x, z]) => [-1, -0.5, 0.5, 1].map((s) => [s * x * (abs(s) < 1 ? 1.1 : 1), y, abs(s) < 1 ? z : z - 0.075])), ({ p }) => over(hue(0x4f86a8), hue(0xa9d6ee), smooth(1.57, 1.72, p[1])), { ring: false, away: [0, 1.65, 0], size: [70, 60], soft: 0.5 }),
];

export const PIECES = [...vest, ...armor, ...titan, ...suit, ...gloves, ...heads];
