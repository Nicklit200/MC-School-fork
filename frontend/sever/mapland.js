// The miniature of the district, like a model on a table: hills, water, woods and everything that stands in them, kneaded out of
// clay, see clay.js. It is made anew every time the map opens and thrown away when it closes. Nothing here needs a screen
// except the picture of the ground, that is painted on a canvas. How it is lit and moved is in mapview.js.
import { FIRE, GATES, PASSAGES, SHEDS, WELL, WINGS, WRECK, YARD as YARD_, passages } from "./plot.js";
import { RINGS, SITES, SPOTS, WAYS, spotOf } from "./atlas.js";
import { Clay, KIND } from "./clay.js";
import { apart, rand } from "./dice.js";

// So far the land goes, in metres of the map. Behind it there is only fog.
export const LAND = { x: -104, z: -92, w: 224, d: 212 };
const CELL = 1.35, NX = Math.round(LAND.w / CELL) + 1, NZ = Math.round(LAND.d / CELL) + 1, MESH = 0.75, BX = Math.ceil(LAND.w / MESH), BZ = Math.ceil(LAND.d / MESH);
const { sin, cos, hypot, max, min, exp, PI } = Math;
export const soft = (a, b, v) => { const t = max(0, min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
const mix = (a, b, t) => a + (b - a) * t;

// The river comes out of the hills in the north and is a lake for a moment.
const RIVER = curve([[38, -96], [31, -66], [25, -44], [21, -27], [21.5, -12], [22.5, 0], [26, 11], [25.5, 23], [15, 34.5], [5, 44], [2.5, 60], [8, 80], [14, 122]], 1.1);
const LAKE = [25.6, 11.5, 5.2];
export const WATER = -0.5;
// The old ore railway: from the west through the depot to the deep mine.
const RAILS = curve([[-106, -47], [-66, -44], [-34, -39.5], [-5, -34.6], [12, -31.6], [21, -25.6], [26, -17.6], [28.4, -12]], 0.75);

// A line through all of the points, one point every so many metres.
export function curve(points, step) {
  const out = [], n = points.length, p = (i) => points[max(0, min(n - 1, i))];
  for (let i = 0; i < n - 1; i++) {
    const [a, b, c, d] = [p(i - 1), p(i), p(i + 1), p(i + 2)], m = max(1, Math.round(hypot(c[0] - b[0], c[1] - b[1]) / step));
    for (let j = 0; j < m; j++) { const t = j / m; out.push([0, 1].map((k) => 0.5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t * t * t))); }
  }
  out.push(points[n - 1]);
  return out;
}
// How far it is along such a line to each of its points.
export const lengths = (line) => { let l = 0; return line.map((p, i) => (l += i ? hypot(p[0] - line[i - 1][0], p[1] - line[i - 1][1]) : 0)); };

// ---------- the shape of the land ----------
// Hills: where, how high, how wide.
const PEAKS = [[47.6, -24.4, 7, 4.9], [52.6, -22, 3.4, 4], [57, -30, 5, 8], [40, -37, 5, 9], [62, -52, 13, 15], [30, -78, 15, 17], [2, -70, 11, 16], [-30, -66, 13, 15], [-62, -58, 14, 17], [-78, -30, 10, 14], [-86, 2, 9, 15], [-70, 34, 8, 14], [-52, 58, 7, 14], [88, -14, 9, 13], [92, 46, 8, 15], [84, 78, 9, 17], [40, 72, 5, 13], [-40, 86, 8, 17], [-13, -46, 4, 8], [-27, 4, 2.6, 7], [31, 1, 2.2, 5], [-8, 44, 2.4, 7], [-58, -8, 5, 10], [6, 27, 1.7, 5]];
// Ground that somebody has made level: where, how wide, how high. The first ones are the places themselves.
const FLATS = [[0, 0, 8.6, 0.55], [SITES[3][0], SITES[3][1], 8.6, 0.6], [SITES[4][0], SITES[4][1], 9.6, 0.6], [SITES[5][0], SITES[5][1], 9.4, 0.7], [SITES[6][0], SITES[6][1], 8.4, 0.6], [SITES[7][0] - 0.4, SITES[7][1] + 4.6, 4.4, 0.8], [SITES[8][0], SITES[8][1], 10.4, 0.5], [SITES[12][0], SITES[12][1], 11, 0.5],
  ...SPOTS.map(({ zone, at }) => [at[0], at[1], { 1: 3, 2: 5.2, 9: 4, 10: 6, 11: 4 }[zone], { 1: 0.7, 2: 0.7, 9: 0.8, 10: 0.7, 11: 0.4 }[zone]])];
const [MINE1, MINE2, DEEP] = ["mine1", "mine2", "deep1"].map((id) => spotOf(id).at);
// An open pit goes down in steps.
const pit = (x, z, [px, pz], r, deep, n) => { const d = hypot(x - px, (z - pz) * 1.12) / r; return d >= 1 ? 0 : deep * min(1, Math.ceil((1 - d) * n * 1.25 - 0.12) / n); };
const PIT = [MINE1[0] + 1.1, MINE1[1] + 0.7];

// The land as numbers: how high it is at every corner of the net.
export function shapeLand() {
  const high = new Float32Array(NX * NZ), wet = new Float32Array(NX * NZ).fill(9);
  for (const [x, z] of RIVER) near(x, z, 7, (i, d) => { if (d < wet[i]) wet[i] = d; });
  near(LAKE[0], LAKE[1], LAKE[2] + 6, (i, d) => { wet[i] = min(wet[i], max(0, d - LAKE[2] + 1.4)); });
  for (let j = 0, i = 0; j < NZ; j++) { const z = LAND.z + j * CELL, c = cos(z * 0.11 - 0.7); for (let k = 0; k < NX; k++, i++) { const x = LAND.x + k * CELL, h = 0.95 + (sin(x * 0.13 + 1.3) * c + sin(x * 0.067 - z * 0.083 + 2) * 1.2 + sin(x * 0.23 + z * 0.19) * 0.32) * (0.42 + min(0.75, Math.sqrt(x * x + z * z) / 90)); high[i] = h < 0.4 ? 0.4 + (h - 0.4) * 0.2 : h; } }
  // First the hills, then what has been made level, then the bed of the river, and the pit last.
  for (const [x, z, top, r] of PEAKS) near(x, z, r * 2.45, (i, d) => { high[i] += top * exp(-(d * d) / (r * r)); });
  for (const [x, z, r, level] of FLATS) near(x, z, r * 1.45, (i, d) => { high[i] = mix(level, high[i], soft(r * 0.86, r * 1.45, d)); });
  for (let i = 0; i < wet.length; i++) if (wet[i] < 9) high[i] = mix(WATER - 0.75, max(high[i], 0.25), soft(0.9, 3.1, wet[i]));
  near(PIT[0], PIT[1], 5, (i) => { high[i] -= pit(LAND.x + (i % NX) * CELL, LAND.z + ((i / NX) | 0) * CELL, PIT, 4.3, 2.5, 3); });
  return { high, wet };
}
// Everything within reach of a point: the number of the corner and how far it is.
function near(x, z, r, fn) {
  const i0 = max(0, Math.ceil((x - r - LAND.x) / CELL)), i1 = min(NX - 1, Math.floor((x + r - LAND.x) / CELL)), j0 = max(0, Math.ceil((z - r - LAND.z) / CELL)), j1 = min(NZ - 1, Math.floor((z + r - LAND.z) / CELL));
  for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const u = LAND.x + i * CELL - x, v = LAND.z + j * CELL - z, d = Math.sqrt(u * u + v * v); if (d <= r) fn(j * NX + i, d); }
}

// ---------- everything on it ----------
const BARK = 0x5b4636, STEEL = 0x77858c, RUST = 0xa2583a, DARK = 0x1a1d1e, LIT = 0xffd98a, WHITE = 0xe9e6dc, CONCRETE = 0xb9b6ac;
// state: what is different in every game, see stateOf() in mapview.js: { ways: [{ road, key, how, rest }], town, estate, built, signs, here }.
export function build(state) {
  const { high, wet } = shapeLand(), m = new Clay(), bare = new Uint8Array(BX * BZ);
  // How high the ground is at any point, between the corners of the net just as it is drawn.
  const ground = (x, z) => {
    const u = max(0, min(NX - 1.001, (x - LAND.x) / CELL)), v = max(0, min(NZ - 1.001, (z - LAND.z) / CELL)), i = u | 0, j = v | 0, a = u - i, b = v - j, q = j * NX + i;
    return a + b < 1 ? high[q] + (high[q + 1] - high[q]) * a + (high[q + NX] - high[q]) * b : high[q + NX + 1] + (high[q + NX] - high[q + NX + 1]) * (1 - a) + (high[q + 1] - high[q + NX + 1]) * (1 - b);
  };
  // Where no tree grows.
  const keep = (x, z, r) => { const c = r / MESH, u = (x - LAND.x) / MESH, v = (z - LAND.z) / MESH; for (let j = max(0, Math.floor(v - c)); j <= min(BZ - 1, v + c); j++) for (let i = max(0, Math.floor(u - c)); i <= min(BX - 1, u + c); i++) if ((i + 0.5 - u) ** 2 + (j + 0.5 - v) ** 2 <= c * c) bare[j * BX + i] = 1; };
  const stand = (x, z, turn = 0, size = 1) => m.at(x, ground(x, z), z, turn, size), kit = { m, ground, stand, keep, state };

  floor(m, high, wet);
  m.quad([-600, -4, 600], [600, -4, 600], [600, -4, -600], [-600, -4, -600], 0x101010);
  for (const [x, z] of RIVER) keep(x, z, 2.7);
  keep(LAKE[0], LAKE[1], LAKE[2] + 1.8);
  for (const p of RAILS) keep(...p, 1.5);
  for (const w of WAYS) for (const [x, z] of curve(w.path, 0.7)) { keep(x, z, 1.15); keep(x, z + 1.2, 1); }
  // Behind the line of every ring one looks through the trees.
  for (const { edge } of RINGS.slice(0, 3)) for (let a = 0; a < PI * 2; a += 0.5 / edge) { const r = bend(a, edge); keep(sin(a) * r, cos(a) * r, 0.75); }

  apart(5005, () => {
    house(kit);
    depot(kit); farm(kit); town(kit); bunker(kit); hospital(kit); city(kit); airfield(kit);
    for (const { id, zone, at } of SPOTS) ({ 1: glade, 2: id === "mine1" ? quarry : adit, 9: oaks, 10: deep, 11: black })[zone](kit, at, id);
    railway(kit); bridges(kit);
    for (const sign of state.signs || []) { const at = spotOf(sign.spot)?.at, by = besideOf(sign.spot); if (at) happen(kit, sign.kind, at[0] + by[0], at[1] + by[1]); }
    woods(kit, bare);
  });
  roads(kit);
  return { ...m.done(), ground, spots: kit.spots || {} };
}
// A ring is no circle drawn with a compass: it follows the land a little.
export const bend = (a, r) => r * (1 + 0.022 * sin(a * 3 + 1) + 0.014 * sin(a * 7 + 2));

// The ground itself, one corner after the other, and the water in it.
function floor(m, high, wet) {
  m.room(NX * NZ, (NX - 1) * (NZ - 1) * 6);
  m.at(0, 0, 0);
  const at = (i, j) => high[max(0, min(NZ - 1, j)) * NX + max(0, min(NX - 1, i))];
  for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) {
    const nx = at(i - 1, j) - at(i + 1, j), nz = at(i, j - 1) - at(i, j + 1), l = hypot(nx, 2 * CELL, nz), h = at(i, j);
    // High up and where it is steep there is rock.
    const rock = max(soft(5.5, 9, h), soft(0.72, 0.5, (2 * CELL) / l));
    m.put(LAND.x + i * CELL, h, LAND.z + j * CELL, nx / l, (2 * CELL) / l, nz / l, 0xff0000 | (Math.round(rock * 255) << 8), 1, KIND.ground);
  }
  for (let j = 0; j < NZ - 1; j++) for (let i = 0; i < NX - 1; i++) { const q = j * NX + i; m.face(q, q + NX, q + 1); m.face(q + 1, q + NX, q + NX + 1); }
  // The water lies in the bed that has been dug for it.
  for (let i = 0; i < RIVER.length - 1; i++) {
    const [x, z] = RIVER[i], [x2, z2] = RIVER[i + 1], side = (k) => { const [a, b] = [RIVER[max(0, k - 1)], RIVER[min(RIVER.length - 1, k + 1)]], l = hypot(b[0] - a[0], b[1] - a[1]); return [(-(b[1] - a[1]) / l) * 2.4, ((b[0] - a[0]) / l) * 2.4]; };
    const [ax, az] = side(i), [bx, bz] = side(i + 1);
    m.quad([x + ax, WATER, z + az], [x2 + bx, WATER, z2 + bz], [x2 - bx, WATER, z2 - bz], [x - ax, WATER, z - az], 0x3f6f78, { kind: KIND.water });
  }
  m.drum(LAKE[0], WATER - 0.02, LAKE[1], LAKE[2] + 1.6, 0.02, 0x3f6f78, { sides: 20, kind: KIND.water });
}

// ---------- trees ----------
// Branches stand out from a spruce like the points of a star.
// fine: three tiers of nine points for the woods he sees from close by, two of seven for all the others.
function spruce(m, h, r, hue, light, fine) {
  const tiers = fine ? 3 : 2, points = fine ? 9 : 7, step = fine ? 1 : 1.5;
  m.room(30, 81);
  const turn = rand() * 6;
  for (let q = 0; q < tiers; q++) {
    const t = q * step, lo = h * (0.1 + t * 0.26), hi = h * (0.56 + t * 0.22 + (fine ? 0 : 0.11 * (1 - q))), w = r * (1 - t * 0.27), at = m.v, a = turn + t, ca = cos(a), sa = sin(a);
    for (let i = 0; i < points; i++) { const b = (i / points) * 2 * PI, c = cos(b), s = sin(b), k = w * (i % 2 ? 0.74 : 1.06), x = c * ca - s * sa, z = c * sa + s * ca; m.put(x * k, lo - (i % 2 ? 0 : h * 0.05), z * k, x * 0.82, 0.57, z * 0.82, hue, light * (0.5 + t * 0.14), KIND.leaf); }
    // The tips are young and light.
    const top = m.put(0, hi, 0, 0, 1, 0, hue, light * (1.16 + t * 0.14), KIND.leaf);
    for (let i = 0; i < points; i++) m.face(top, at + ((i + 1) % points), at + i);
  }
}
function crown(m, h, r, hue, light, fine) {
  if (fine) m.drum(0, 0, 0, 0.13, h * 0.5, BARK, { sides: 4, r2: 0.09, lid: false });
  for (let i = fine ? 0 : 1; i < 3; i++) { const a = i * 2.2 + rand() * 2, d = i ? r * 0.5 : 0; m.lump(cos(a) * d, h * (i ? 0.55 : 0.68), sin(a) * d, r * (i ? 0.7 : 0.92), hue, { flat: 0.82, low: 0.45, kind: KIND.leaf, rough: 0.16, seed: rand() * 9, by: light }); }
}
// No leaves, no birds.
function bone(m, h) {
  const b = (x, y, z, x2, y2, z2, w) => m.beam([x, y, z], [x2, y2, z2], w, 0x6a5c62);
  const lx = (rand() - 0.5) * 0.4, lz = (rand() - 0.5) * 0.4;
  b(0, 0, 0, lx, h, lz, 0.13);
  for (let i = 0; i < 4; i++) { const a = rand() * 6.3, y = h * (0.4 + i * 0.14), l = 0.7 - i * 0.1; b(lx * 0.5, y, lz * 0.5, cos(a) * l, y + 0.35 + rand() * 0.3, sin(a) * l, 0.07); }
}
const PINE = [0x47745a, 0x3d6853, 0x537e5c, 0x365e50, 0x65895c], OAK = [0x8a8a3c, 0xa08a38, 0x71803c, 0xb28a3a, 0x93702e], BIRCH = [0xc2a83e, 0xa8a848, 0xd2b04a], MAPLE = [0xc06a30, 0xd08038, 0xa8502c], GLOOM = [0x44565a, 0x3c4c56, 0x4c5a58, 0x464a58];
// 1 in the middle of one of two spots, 0 from b metres on.
const blob = (x, z, two, a, b) => { let v = 0; for (const p of two) { const dx = x - p[0], dz = z - p[1], d = dx * dx + dz * dz; if (d < b * b) v = max(v, 1 - soft(a, b, Math.sqrt(d))); } return v; };
function woods({ m, ground }, bare) {
  const at = (id) => spotOf(id).at, oak = [at("oak1"), at("oak2")], dark = [at("black1"), at("black2")], STEP = 1.62;
  for (let z = LAND.z + 2; z < LAND.z + LAND.d - 2; z += STEP) for (let x = LAND.x + 2; x < LAND.x + LAND.w - 2; x += STEP) {
    const px = x + (rand() - 0.5) * 1.25, pz = z + (rand() - 0.5) * 1.25, luck = rand(), which = rand(), far = Math.sqrt(px * px + pz * pz);
    if (bare[((pz - LAND.z) / MESH | 0) * BX + ((px - LAND.x) / MESH | 0)]) continue;
    // How thick the wood is: all around the house, then in patches with meadows between them, and at the edge again.
    const patch = sin(px * 0.16 + 3) * cos(pz * 0.19 + 1) + sin(px * 0.09 - pz * 0.12) * 0.8, o = blob(px, pz, oak, 6, 12), d = blob(px, pz, dark, 8, 14);
    const thick = max(1 - soft(20, 30, far), o, d, 0.2 + 0.72 * soft(-0.1, 0.7, patch), 0.8 * soft(74, 88, far)) * 0.93;
    if (luck > thick) continue;
    const y = ground(px, pz);
    if (y > 10.5 || y < 0.05) continue;
    m.at(px, y - 0.06, pz, 0, 1);
    const light = 0.92 + rand() * 0.36, fine = far < 33, big = 0.82 + rand() * 0.42, pick = (a) => a[(rand() * a.length) | 0];
    if (which < d) { if (rand() < 0.45) bone(m, 2.3 * big); else spruce(m, 3.1 * big, 0.8 * big, pick(GLOOM), light, false); }
    else if (which < o * 0.86) crown(m, 2.1 * big, 1.02 * big, pick(OAK), light, fine);
    else if (far < 30 && which > 0.93) crown(m, 1.9 * big, 0.66 * big, pick(BIRCH), light, fine);
    else if (far > 34 && which > 0.86) crown(m, 1.9 * big, 0.88 * big, pick(pz < 0 && px < 0 ? MAPLE : OAK), light, fine);
    else spruce(m, 2.75 * big, 0.86 * big, pick(PINE), light, fine);
  }
}

// ---------- his house ----------
// The great house as small as the yard is here, wing by wing as far as he has built it, see estate.js and plot.js.
const Y = 0.3, COAT = {
  // walls, roof, how high the walls and the roof are; by level.
  house: [[0x8d7d6b, 0x7a6a5c, 0.85, 0.75], [0x9a6e4a, 0x8a7a68, 0.85, 0.8], [0xe6d8bc, 0x4e5661, 0.9, 0.95], [0xb87a4a, 0x2c343a, 1.75, 0.85]],
  workshop: [0, [0xa88a68, 0x9a6a5a, 0.7, 0.15], [0x9a6e4a, 0x9a5c3c, 0.85, 0.65], [0xe6d8bc, 0x4e5661, 0.85, 0.65], [0xe6d8bc, 0x4e5661, 0.85, 0.65], [0x9a948c, 0x2c343a, 0.9, 0.7]],
  kitchen: [0, [0x9a6e4a, 0x9a5c3c, 0.85, 0.65], [0xe6d8bc, 0x4e5661, 0.85, 0.65]],
  tailor: [0, [0x9a6e4a, 0x9a5c3c, 0.85, 0.6], [0xe6d8bc, 0x4e5661, 0.85, 0.6], [0xb87a4a, 0x2c343a, 0.85, 0.6]],
  store: [0, 0, [0x9a6e4a, 0x9a5c3c, 0.8, 0.6], [0xa87a50, 0x9a5c3c, 0.95, 0.9], [0x8a3c2c, 0x4e5661, 1.2, 1]],
  smeltery: [0, [0x9a7060, 0x9a6a5a, 0.7, 0.15], [0xa8604a, 0x4e5661, 0.85, 0.7], [0xa8604a, 0x2c343a, 0.85, 0.75]],
  carpentry: [0, [0xa88a68, 0xa09484, 0.7, 0.15], [0x9a6e4a, 0x9a5c3c, 0.85, 0.7], [0xb87a4a, 0x4e5661, 0.85, 0.7]],
  garage: [0, [0xa88a68, 0x9a6a5a, 0.7, 0.15], [0x57636b, 0x2c343a, 0.85, 0.5], [0x57636b, 0x2c343a, 0.85, 0.5]],
};
function house({ m, stand, keep, state, ground }) {
  keep(0, 0, 7.7);
  const lv = state.estate || {}, strip = (x0, z0, x1, z1, h, d, hex, top) => { const l = Math.hypot(x1 - x0, z1 - z0) * Y; stand(((x0 + x1) / 2) * Y, ((z0 + z1) / 2) * Y, Math.abs(z1 - z0) > 0.1 ? PI / 2 : 0); m.box(0, 0, 0, l, h, d, hex, top ? { top } : undefined); };
  for (const [id, r] of Object.entries(WINGS)) {
    const l = lv[id] || 0, look = COAT[id][l], [x0, z0, x1, z1] = l === 1 && SHEDS[id] ? SHEDS[id] : id === "store" && l === 2 ? [-1.6, -15.2, 5, -11] : r;
    if (!look) { if (id !== "store" || !l) { stand(((x0 + x1) / 2) * Y, ((z0 + z1) / 2) * Y); for (const [u, v, w, d] of [[0, -1, 1, 0], [0, 1, 1, 0], [-1, 0, 0, 1], [1, 0, 0, 1]]) m.box((u * (x1 - x0) * Y) / 2, 0, (v * (z1 - z0) * Y) / 2, w ? (x1 - x0) * Y * 0.8 : 0.12, 0.1, d ? (z1 - z0) * Y * 0.8 : 0.12, 0x8a847c); } continue; }
    const [wall, roof, h, rise] = look, turned = ["store", "smeltery", "carpentry", "garage"].includes(id), w = (x1 - x0) * Y, d = (z1 - z0) * Y;
    stand(((x0 + x1) / 2) * Y, ((z0 + z1) / 2) * Y, turned ? PI / 2 : 0);
    const [a, b] = turned ? [d, w] : [w, d];
    m.box(0, 0, 0, a, h, b, wall).roof(0, h, 0, a, rise, b, roof, { wall, over: 0.1 });
    // Light in the windows on the side of the court.
    if (l > 1 || id === "house") for (const u of id === "house" ? [-0.9, 0.95] : [0]) glass(m, u, h > 1.5 ? 1.05 : 0.3, b / 2, 0.55, 0.36);
    if (id === "house" && h > 1.5) for (const u of [-0.7, 0.7]) glass(m, u, 0.3, b / 2, 0.7, 0.4);
  }
  // A low passage where a part is still missing.
  for (const id of passages(lv, state.site?.id)) { const [x0, z0, x1, z1] = PASSAGES[id], turned = ["smeltery", "back"].includes(id), w = (x1 - x0) * Y, d = (z1 - z0) * Y; stand(((x0 + x1) / 2) * Y, ((z0 + z1) / 2) * Y, turned ? PI / 2 : 0); m.box(0, 0, 0, turned ? d : w, 0.7, turned ? w : d, 0x9a6e4a).roof(0, 0.7, 0, turned ? d : w, 0.25, turned ? w : d, 0x9a5c3c, { wall: 0x9a6e4a, over: 0.05 }); }
  const pipe = (x, z, y, h, hex, r = 0.13) => { stand(x * Y, z * Y); m.box(0, y, 0, r * 2, h, r * 2, hex, { top: DARK }); };
  if (lv.house) { pipe(-0.6, -10.3, 1, 1.4 + (lv.house > 2 ? 0.9 : 0), 0x93564a); stand(-0.6 * Y, -10.3 * Y); m.smoke(0, 2.6 + (lv.house > 2 ? 0.8 : 0), 0, 2.2, 1, 0.2, [0xb9b6ae, 0xcac7c0, 0xdad8d2]); }
  if (lv.smeltery > 1) pipe(-15.8, -2.2, 0.8, lv.smeltery > 2 ? 2 : 1.3, 0xa8604a, 0.16);
  if (lv.kitchen) pipe(10.2, -8.2, 0.9, 0.9, 0x93564a);
  if (lv.farm > 2) { stand(9.9 * Y, -15.4 * Y); m.box(0, 0, 0, 2.1, 0.5, 1.8, 0xb8d4d0).roof(0, 0.5, 0, 2.1, 0.45, 1.8, 0xd4e8e4, { wall: 0xb8d4d0 }); }
  // The court: a well, a fire, the old car.
  stand(WELL[0] * Y, WELL[1] * Y); m.drum(0, 0, 0, 0.4, 0.36, 0x9f9aa0, { sides: 9, top: 0x20343c });
  stand(FIRE[0] * Y, FIRE[1] * Y); for (let i = 0; i < 7; i++) m.lump(cos(i * 0.9) * 0.42, 0.05, sin(i * 0.9) * 0.42, 0.15, 0x8f8b90); m.drum(0, 0, 0, 0.24, 0.62, 0xff9a3c, { sides: 5, r2: 0.02, kind: KIND.glow }).drum(0.05, 0, 0.03, 0.14, 0.8, 0xffd66a, { sides: 5, r2: 0.02, kind: KIND.glow });
  if (!(state.built || []).some((b) => b.car)) { stand(WRECK[0] * Y, WRECK[1] * Y, WRECK[2]); car(m, 0xd8662c); }
  // The fence with its two gates, or what is left of the old one.
  const [x0, z0, x1, z1] = YARD_, { path, drive } = GATES, l = lv.fence || 0;
  if (l) {
    const [h, d, hex, top] = [0, [0.62, 0.16, 0x86643f, 0xa9825a], [0.5, 0.1, 0x6a5a54, 0x3b464c], [0.66, 0.22, 0xb4aca0, 0xd0c8bc]][l];
    strip(x0, z0, x1, z0, h, d, hex, top); strip(x0, z0, x0, z1, h, d, hex, top); strip(x1, z0, x1, z1, h, d, hex, top);
    let at = x0; for (const g of [path, drive]) { strip(at, z1, g.x - g.w / 2, z1, h, d, hex, top); for (const s of [-1, 1]) { stand((g.x + (s * g.w) / 2) * Y, z1 * Y); m.box(0, 0, 0, 0.26, h + 0.4, 0.26, hex, { top }); } at = g.x + g.w / 2; } strip(at, z1, x1, z1, h, d, hex, top);
    for (const x of [x0, x1]) for (const z of [z0, z1]) { stand(x * Y, z * Y); m.box(0, 0, 0, 0.3, h + 0.3, 0.3, hex, { top }); }
  } else for (let i = 0; i < 26; i++) { const a = i * 0.2417 + 0.1, r = 6.4; if (i % 6 === 2 || i % 13 === 5) continue; stand(sin(a) * r, cos(a) * r, a); m.box(0, 0, 0, 0.1, 0.62, 0.1, 0x7a5c42); if (i % 3) { m.box(0.42, 0.22, 0, 0.8, 0.09, 0.05, 0x8d6c4c); m.box(0.42, 0.44, 0, 0.8, 0.09, 0.05, 0x8d6c4c); } }
  // What stands under the open sky.
  for (const b of state.built || []) { const draw = YARD[b.t]; if (!draw || (b.t === "field" && lv.farm > 2)) continue; const x = (b.x || 0) * Y, z = (b.z || 0) * Y; m.at(x, ground(x, z), z, b.rot || 0, 1); draw(m, b); }
}
const glass = (m, x, y, z, w, h, hex = LIT) => m.quad([x - w / 2, y, z + 0.02], [x + w / 2, y, z + 0.02], [x + w / 2, y + h, z + 0.02], [x - w / 2, y + h, z + 0.02], hex, { kind: hex === LIT ? KIND.glow : KIND.plain });
// What he has built, as small as the yard is here. Only what can be seen from above.
const YARD = {
  mine: (m) => { m.lump(0, 0, 0, 0.8, 0x7a716c, { flat: 0.7 }); m.box(0, 0, 0.62, 0.55, 0.6, 0.2, 0x5a4634); },
  field: (m) => { m.box(0, 0, 0, 0.78, 0.08, 0.54, 0x5c4432); for (let i = 0; i < 3; i++) m.box(0, 0.08, -0.18 + i * 0.18, 0.7, 0.12, 0.08, 0x7fa048); },
  coop: (m) => m.box(0, 0, 0, 0.7, 0.4, 0.5, 0xb08a5c).roof(0, 0.4, 0, 0.7, 0.3, 0.5, 0x9a4a38),
};
// A car from above: body, cabin, wheels.
function car(m, hex, long = 1) {
  m.box(0, 0.1, 0, 0.68, 0.26, 1.7 * long, hex, { low: 0.6 });
  m.box(0, 0.36, -0.08, 0.56, 0.24, 0.84 * long, 0x27343a, { top: hex });
  for (const x of [-0.32, 0.32]) for (const z of [-0.52, 0.52]) m.box(x, 0, z * long, 0.12, 0.24, 0.34, 0x17191a);
}
function truck(m, hex, load) {
  m.box(0, 0.2, 0.95, 0.86, 0.72, 0.7, hex); m.box(0, 0.6, 1.31, 0.7, 0.24, 0.02, 0x27343a);
  m.box(0, 0.24, -0.35, 0.9, 0.2, 1.8, 0x3c4140); m.box(0, 0.42, -0.35, 0.92, 0.66, 1.76, load);
  for (const x of [-0.4, 0.4]) for (const z of [-0.95, -0.4, 0.95]) m.box(x, 0, z, 0.16, 0.34, 0.36, 0x17191a);
}

// ---------- on foot ----------
// The three woods near the house: each has something of its own in its glade.
function glade({ m, stand, keep }, [x, z], id) {
  keep(x, z, 2.7);
  if (id === "pine1") {
    // A pond with a jetty and a hunter's stand.
    stand(x - 0.6, z + 0.1); m.drum(0, -0.03, 0, 1.5, 0.05, 0x47767c, { sides: 14, kind: KIND.water }); m.box(0.9, 0.05, 0.5, 1.2, 0.08, 0.34, 0x9c7a56);
    stand(x + 1.7, z - 0.9, 0.5); for (const u of [-0.3, 0.3]) for (const v of [-0.3, 0.3]) m.beam([u * 1.4, 0, v * 1.4], [u, 1.7, v], 0.1, 0x7a5c42); m.box(0, 1.6, 0, 0.9, 0.6, 0.9, 0x8d6c4c).roof(0, 2.2, 0, 0.9, 0.4, 0.9, 0x4f5a40); m.box(0, 1.8, 0.46, 0.5, 0.2, 0.02, DARK);
  } else if (id === "pine2") {
    // Logs that somebody has piled up, stumps around them.
    stand(x - 0.2, z - 0.5, 0.35); [[-0.5, 0], [0, 0], [0.5, 0], [-0.25, 0.42], [0.25, 0.42], [0, 0.84]].forEach(([u, v], i) => m.beam([-1.4, 0.24 + v, u], [1.4, 0.24 + v, u], 0.46, [0x9a7254, 0x8a6448, 0xa87e5c][i % 3]));
    for (const [u, v] of [[-1.6, 1.1], [1.4, 1.3], [0.3, 1.7], [-0.7, 1.5]]) { stand(x + u, z + v); m.drum(0, 0, 0, 0.27, 0.3, 0x8a6448, { sides: 7, top: 0xdcb27c }); }
  } else {
    // Great stones and a cold fire between them.
    for (const [u, v, r] of [[-0.9, -0.5, 1], [0.5, -0.9, 0.8], [1.4, -0.1, 0.62], [-1.6, 0.6, 0.5], [0.1, -0.2, 0.5]]) { stand(x + u, z + v, u); m.lump(0, r * 0.35, 0, r, 0x9a979c, { flat: 0.9, rough: 0.3, seed: u + 3 }); }
    stand(x + 0.2, z + 1.2); for (let i = 0; i < 6; i++) m.lump(cos(i) * 0.36, 0.04, sin(i) * 0.36, 0.13, 0x77747a);
  }
}
// A tower over a shaft: two legs with a wheel on top and two that hold against the pull of the rope.
function headframe(m, h, hex, wheels = 1) {
  const w = h * 0.2, b = h * 0.045;
  for (const x of [-w, w]) { m.beam([x, 0, 0.3], [x * 0.7, h, 0], b, hex); m.beam([x, 0, -0.5], [x * 0.7, h, 0], b, hex, { by: 0.85 }); m.beam([x * 1.15, 0, -h * 0.62], [x * 0.7, h * 0.96, -0.05], b * 1.15, hex, { by: 0.92 }); }
  for (let i = 1; i < 4; i++) { const y = (h * i) / 4, u = w * (1 - 0.075 * i); m.beam([-u, y, 0.1], [u, y, 0.1], b * 0.7, hex); if (i < 3) m.beam([-u, y, 0.1], [u, y + h / 4, 0.1], b * 0.6, hex, { by: 0.9 }); m.beam([-u, y * 0.9, -h * 0.3], [u, y * 0.9, -h * 0.3], b * 0.6, hex, { by: 0.8 }); }
  m.box(0, h - 0.08, 0, w * 1.9, 0.12, 0.7, hex);
  for (let k = 0; k < wheels; k++) { const x = wheels > 1 ? (k - 0.5) * w : 0, r = h * 0.15; for (let i = 0; i < 10; i++) { const p = (j) => [x, h + r * 0.85 + sin((j / 10) * 2 * PI) * r, cos((j / 10) * 2 * PI) * r]; m.beam(p(i), p(i + 1), b * 0.85, 0x2c3134); if (i < 5) m.beam(p(i), p(i + 5), b * 0.4, 0x2c3134); } }
}
const tub = (m, x, y, z, load) => { m.box(x, y + 0.1, z, 0.42, 0.34, 0.6, 0x6a4a3a, { top: load }); m.lump(x, y + 0.42, z, 0.22, load, { flat: 0.6 }); };
const heap = (m, x, z, r, h, hex) => m.drum(x, -0.1, z, r, h, hex, { sides: 9, r2: r * 0.12, low: 0.8 });
// Two rails and what they lie on, along points of the place itself.
function track(m, a, b) {
  const l = hypot(b[0] - a[0], b[2] - a[2]), ux = (b[0] - a[0]) / l, uz = (b[2] - a[2]) / l;
  for (let d = 0.2; d < l; d += 0.42) { const t = d / l, x = mix(a[0], b[0], t), y = mix(a[1], b[1], t), z = mix(a[2], b[2], t); m.beam([x - uz * 0.36, y, z + ux * 0.36], [x + uz * 0.36, y, z - ux * 0.36], 0.11, 0x5c4636); }
  for (const s of [-0.2, 0.2]) m.beam([a[0] - uz * s, a[1] + 0.09, a[2] + ux * s], [b[0] - uz * s, b[1] + 0.09, b[2] + ux * s], 0.07, 0x9aa4a8);
}
// The rusty quarry: an open pit in steps, a digger at its edge, the tower behind it.
function quarry({ m, stand, keep, ground }, [x, z]) {
  keep(x, z, 5.6);
  stand(x - 2.9, z - 2.1, 0.5); headframe(m, 3.7, RUST);
  stand(x - 1.2, z - 3.5, 0.1); m.box(0, 0, 0, 1.7, 0.95, 1.1, 0x7d6a5c).roof(0, 0.95, 0, 1.7, 0.5, 1.1, RUST, { wall: 0x7d6a5c });
  // The digger.
  stand(x + 4, z + 2.9, -0.7); for (const u of [-0.4, 0.4]) m.box(u, 0, 0, 0.26, 0.28, 1.3, 0x26292a); m.box(0, 0.28, 0, 0.85, 0.5, 0.95, 0xe0a52c); m.box(0.12, 0.78, 0.12, 0.42, 0.4, 0.5, 0x2c3a40, { top: 0xe0a52c }); m.beam([-0.2, 0.6, 0.4], [-0.2, 1.75, 1.3], 0.17, 0xe0a52c); m.beam([-0.2, 1.75, 1.3], [-0.2, 0.75, 2.05], 0.14, 0xe0a52c); m.box(-0.2, 0.42, 2.05, 0.42, 0.36, 0.34, 0x3a3f40);
  const deck = ground(x - 2.9, z - 2.1) + 0.06;
  m.at(0, 0, 0); track(m, [x - 2.6, deck, z - 1.4], [x - 1.8, deck, z + 3.6]);
  m.at(x - 2.3, deck, z + 0.6, -0.16); tub(m, 0, 0.05, 0, 0xc8683a); tub(m, 0, 0.05, 0.85, 0x8a8078);
  stand(x + 3.9, z - 2.7); heap(m, 0, 0, 1.15, 1, 0xb5683e); heap(m, 0.95, 0.6, 0.8, 0.7, 0x9a7460);
}
// The old mine: a hole in the hillside with timber around it, rails that come out of it, grey heaps.
function adit({ m, stand, keep, ground }, [x, z]) {
  keep(x, z, 5.2);
  stand(x + 1.1, z - 1.8); m.lump(0, 0.2, 0, 2.5, 0x7f7a6e, { flat: 0.92, rough: 0.2, seed: 4 }); m.lump(1.7, 0, -0.4, 1.7, 0x747063, { flat: 0.8, rough: 0.25, seed: 7 }); m.lump(-1.8, 0, -0.5, 1.5, 0x86806f, { flat: 0.7, rough: 0.25, seed: 2 });
  stand(x + 0.5, z + 0.15, 0.12); m.box(0, 0, 0, 1.5, 1.5, 0.7, 0x5a4634, { top: 0x7a5f45 }); m.box(0, 0, 0.36, 1, 1.18, 0.04, 0x0c0d0e); m.box(0, 1.5, 0.2, 1.8, 0.2, 0.6, 0x8d6c4c); for (const u of [-0.62, 0.62]) m.box(u, 0, 0.42, 0.2, 1.5, 0.2, 0x8d6c4c);
  m.lump(0.62, 1.12, 0.62, 0.11, LIT, { kind: KIND.glow });
  const y = ground(x, z) + 0.06; m.at(0, 0, 0); track(m, [x + 0.55, y, z + 0.5], [x + 0.1, y, z + 3.9]);
  m.at(x + 0.3, y, z + 2.2, -0.12); tub(m, 0, 0.05, 0, 0x4a4a50); tub(m, 0, 0.05, 0.85, 0x8c8a88);
  stand(x - 2.8, z - 0.2, 0.35); headframe(m, 3.9, 0x7b6249);
  stand(x + 3.1, z + 1.7); heap(m, 0, 0, 1.2, 1.05, 0x85837f); heap(m, 0.9, -0.8, 0.8, 0.75, 0x6c6a6a);
  stand(x - 2.3, z + 2.6, -0.3); m.box(0, 0, 0, 1.3, 0.8, 1, 0x86725a).roof(0, 0.8, 0, 1.3, 0.45, 1, 0x7a4a38, { wall: 0x86725a });
}

// ---------- by bicycle ----------
function depot({ m, stand, keep, ground }) {
  const [x, z] = SITES[3], y = ground(x, z) + 0.05, HUE = [0xb5482e, 0x35697c, 0x6c8a4a, 0xd0952e, 0x8f9a9c, 0x7c3a34];
  keep(x, z, 8.4);
  m.at(0, 0, 0); for (const dz of [-3.6, -2]) track(m, [x - 7.6, y, z + dz], [x + 7.6, y, z + dz]);
  // Goods wagons on the two tracks.
  [[-5.6, -3.6, 0x7a4436], [-2.7, -3.6, 0x58666c], [0.2, -3.6, 0x7a4436], [4.4, -2, 0x8a6a3a], [-6.2, -2, 0x4f6a52]].forEach(([dx, dz, hex]) => { m.at(x + dx, y, z + dz, PI / 2); m.box(0, 0.3, 0, 0.95, 0.95, 2.5, hex, { top: 0x4a4644 }); m.box(0.49, 0.4, 0, 0.02, 0.75, 0.7, 0x3c3430); m.box(0, 0.12, 0, 0.7, 0.2, 2.3, DARK); });
  // Containers, two and three high.
  const pile = (dx, dz, n, turn = 0) => { for (let i = 0; i < n; i++) { m.at(x + dx, y + i * 0.86, z + dz, turn); const hex = HUE[(dx * 3 + dz * 5 + i * 2 + 60 | 0) % 6]; m.box(0, 0, 0, 2.3, 0.84, 0.92, hex); for (let k = -3; k <= 3; k++) m.box(k * 0.33, 0.06, 0.47, 0.05, 0.72, 0.02, hex, { low: 0.55 }); } };
  pile(-5.6, 0.4, 2); pile(-5.6, 1.5, 3); pile(-5.4, 2.7, 1); pile(-2.9, 1.4, 1); pile(-2.9, 2.6, 2); pile(5.6, 1.7, 2, 0.2); pile(5.7, 3, 1, 0.1); pile(-5.2, 4.1, 1, 0.25);
  // The crane rides over all of it.
  m.at(x + 1.4, y, z + 0.4, 0);
  for (const u of [-2.6, 2.6]) { for (const v of [-1.5, 1.5]) m.beam([u, 0, v], [u * 0.86, 4.5, v * 0.3], 0.24, 0xe0a52c); m.beam([u * 0.94, 1.5, -1], [u * 0.94, 1.5, 1], 0.14, 0xe0a52c, { by: 0.85 }); }
  m.box(0, 4.4, 0, 7.4, 0.42, 0.62, 0xe8b038, { top: 0xf4c452 }); m.box(-0.8, 3.95, 0, 0.8, 0.5, 0.8, 0x3c4244); for (const u of [-1.4, -0.2]) m.beam([u, 4, 0], [u * 1.1, 2.7, 0], 0.05, 0x2a2e30); m.box(-0.8, 1.85, 0, 2.3, 0.84, 0.92, 0xb5482e);
  // The long shed with its light, two masts.
  stand(x + 1.2, z + 4.7, 0.03); m.box(0, 0, 0, 4.6, 1.3, 1.7, 0x8a8d86).roof(0, 1.3, 0, 4.6, 0.6, 1.7, 0x5a6a70, { wall: 0x8a8d86 }); for (const u of [-1.4, 0, 1.4]) m.box(u, 0, 0.86, 0.9, 0.95, 0.03, 0x3a4246);
  for (const [dx, dz] of [[-7.4, -0.6], [7.2, -0.2]]) { stand(x + dx, z + dz); m.beam([0, 0, 0], [0, 3.6, 0], 0.13, STEEL); m.box(0, 3.5, 0, 0.7, 0.18, 0.3, 0xffe7ae, { kind: KIND.glow }); }
}
function oaks({ m, stand, keep }, [x, z], id) {
  keep(x, z, 3);
  // The oldest of them stands alone.
  stand(x - 0.5, z - 0.9); m.drum(0, 0, 0, 0.42, 1.8, 0x6a5038, { sides: 7, r2: 0.28, lid: false });
  for (let i = 0; i < 7; i++) { const a = i * 0.9, d = i ? 1.1 : 0; m.lump(cos(a) * d, 2.5 + (i ? 0 : 0.6), sin(a) * d, i ? 0.85 : 1.15, OAK[i % 5], { flat: 0.8, low: 0.45, kind: KIND.leaf, rough: 0.16, seed: i }); }
  if (id === "oak1") { stand(x + 1.6, z + 0.9, 0.9); m.box(0, 0.12, 0, 0.7, 0.3, 1.7, 0x7a4a3a); m.box(0, 0.42, -0.1, 0.6, 0.25, 0.8, 0x2c3436, { top: 0x7a4a3a }); }
  else for (const [u, v, r] of [[1.5, 0.3, 0.75], [2.2, -0.5, 0.6], [1.1, 1.1, 0.4]]) { stand(x + u, z + v); m.lump(0, r * 0.3, 0, r, 0x8c898c, { rough: 0.3, seed: u }); }
}
// The deep mine: the highest tower of all, the house of its engine, a belt up to the bunker for the ore.
function deep({ m, stand, keep }, [x, z]) {
  keep(x, z, 6.4);
  stand(x - 0.6, z - 0.9, 0.42); m.drum(0, 0, 0.1, 1.25, 0.3, 0x8b8880, { sides: 12, top: 0x08090a }); headframe(m, 6, 0x5f7680, 2);
  stand(x - 2.6, z - 3.6, 0.42); m.box(0, 0, 0, 2.2, 1.3, 1.5, 0x9a6a54).roof(0, 1.3, 0, 2.2, 0.55, 1.5, 0x4c5659, { wall: 0x9a6a54 }); for (const u of [-0.6, 0.1, 0.8]) glass(m, u, 0.5, 0.75, 0.32, 0.42);
  stand(x + 3.1, z - 1.6); for (const u of [-0.5, 0.5]) for (const v of [-0.5, 0.5]) m.box(u, 0, v, 0.14, 1.1, 0.14, STEEL); m.drum(0, 1.1, 0, 0.95, 1.5, 0x7d8a8e, { sides: 10, top: 0x5a6468 });
  m.beam([-2.8, 0.5, 1.6], [-0.1, 2.75, 0.1], 0.42, 0x8a5a3e); m.beam([-1.5, 0, 0.9], [-1.5, 1.6, 0.9], 0.12, STEEL);
  stand(x + 1.7, z + 2.6); heap(m, 0, 0, 1.35, 1.25, 0x5f5f66); heap(m, 1.5, 0.3, 1.05, 0.95, 0xd2b83c); heap(m, 0.7, 1.2, 0.8, 0.65, 0x8a94a4);
  stand(x - 3.4, z + 1.9, 0.6); truck(m, 0xc8882c, 0x6a6460);
}

// ---------- by motorcycle ----------
function farm({ m, stand, keep, ground }) {
  const [x, z] = SITES[4];
  keep(x, z, 9.4); keep(x + 5, z + 3, 6); keep(x - 5, z + 3.4, 6);
  // Fields in rows: wheat, cabbage, bare soil, sunflowers.
  const field = (dx, dz, w, d, turn, hues, h, gap, wide) => {
    const n = Math.round(d / gap), k = Math.round(w / 0.5);
    stand(x + dx, z + dz, turn);
    for (let i = 0; i < n; i++) for (let j = 0; j < k; j++) { const v = -d / 2 + (i + 0.5) * (d / n), u = -w / 2 + (j + 0.5) * (w / k), y = ground(m.x + u * m.c + v * m.s, m.z + v * m.c - u * m.s) - m.y, up = h * (0.7 + rand() * 0.6); m.room(9, 24); m.box(u + (rand() - 0.5) * 0.12, y - 0.1, v + (rand() - 0.5) * 0.08, wide * (0.8 + rand() * 0.5), up + 0.1, gap * 0.52, hues[(rand() * hues.length) | 0], { low: 0.45, kind: KIND.leaf }); }
  };
  field(6.2, 4.6, 6, 4.4, 0.16, [0xe0b048, 0xd09a38, 0xecc260], 0.42, 0.44, 0.44); field(-5.4, 5, 5.4, 4.2, -0.12, [0x86a848, 0x6f9440, 0x9ab858], 0.24, 0.6, 0.34); field(7.8, -0.9, 3.8, 3.6, 0.16, [0x7a563c, 0x6a4a32], 0.1, 0.46, 0.5); field(0.6, 7.6, 4.6, 2.6, 0.03, [0xe8c83c, 0x7f9a3c, 0xf0d050], 0.5, 0.5, 0.26);
  // The barn: red, with a broken roof and white edges.
  stand(x - 2.6, z - 1.7, 0.42);
  const red = 0xa8382a, W = 1.7, L = 2.2;
  m.box(0, 0, 0, W * 2, 1.7, L * 2, red);
  const P = [[-W - 0.15, 1.6], [-W * 0.62, 2.75], [0, 3.35], [W * 0.62, 2.75], [W + 0.15, 1.6]];
  for (let i = 0; i < 4; i++) { const [a, b] = P[i], [c, d] = P[i + 1]; m.quad([a, b, L + 0.2], [c, d, L + 0.2], [c, d, -L - 0.2], [a, b, -L - 0.2], i % 3 ? 0x6b7378 : 0x7b848a); m.beam([a, b, L + 0.2], [c, d, L + 0.2], 0.12, WHITE); }
  for (const s of [1, -1]) { m.quad(...(s > 0 ? [[-W, 1.6, L], [W, 1.6, L], [W * 0.62, 2.75, L], [-W * 0.62, 2.75, L]] : [[W, 1.6, -L], [-W, 1.6, -L], [-W * 0.62, 2.75, -L], [W * 0.62, 2.75, -L]]), red); m.tri(...(s > 0 ? [[-W * 0.62, 2.75, L], [W * 0.62, 2.75, L], [0, 3.35, L]] : [[W * 0.62, 2.75, -L], [-W * 0.62, 2.75, -L], [0, 3.35, -L]]), red); }
  m.box(0, 0, L + 0.02, 1.5, 1.35, 0.05, WHITE); m.box(0, 0.08, L + 0.05, 1.3, 1.2, 0.04, 0x8a2c22); m.beam([-0.6, 0.12, L + 0.09], [0.6, 1.24, L + 0.09], 0.09, WHITE); m.beam([0.6, 0.12, L + 0.09], [-0.6, 1.24, L + 0.09], 0.09, WHITE); m.box(0, 2.05, L + 0.02, 0.5, 0.5, 0.05, WHITE);
  // Two silos, the house of the farmer, a wheel that pumps water.
  for (const [u, v, h] of [[-5.6, -2.2, 3.9], [-5.9, -0.5, 3.1]]) { stand(x + u, z + v); m.drum(0, 0, 0, 0.8, h, 0xc4cbcc, { sides: 12, low: 0.8 }); m.drum(0, h, 0, 0.84, 0.6, 0x8f9a9e, { sides: 12, r2: 0.1 }); for (let i = 1; i < 4; i++) m.drum(0, (h * i) / 4, 0, 0.83, 0.07, 0x98a2a4, { sides: 12, lid: false }); }
  stand(x + 2.3, z - 2.4, -0.3); m.box(0, 0, 0, 2.5, 1.2, 1.7, 0xd8cdb4).roof(0, 1.2, 0, 2.5, 0.95, 1.7, 0x9a4e38, { wall: 0xd8cdb4 }); m.box(0.7, 1.5, -0.3, 0.32, 0.95, 0.32, 0x93564a); m.box(0, 0, 0.86, 0.42, 0.8, 0.04, 0x5a3c2a); for (const u of [-0.8, 0.8]) glass(m, u, 0.45, 0.86, 0.4, 0.42, 0x3c5058);
  stand(x + 4.9, z - 3.6, 0.3); for (const u of [-0.45, 0.45]) for (const v of [-0.45, 0.45]) m.beam([u, 0, v], [u * 0.2, 3.3, v * 0.2], 0.09, STEEL); for (let i = 0; i < 8; i++) { const a = i * PI / 4; m.beam([0, 3.4, 0.2], [cos(a) * 0.95, 3.4 + sin(a) * 0.95, 0.24], 0.2, WHITE); }
  for (const [u, v] of [[0.2, 1.4], [0.9, 2], [-0.6, 2.2], [3.2, 0.6]]) { stand(x + u, z + v, u * 3); m.beam([-0.32, 0.3, 0], [0.32, 0.3, 0], 0.58, 0xdcb456); }
  stand(x + 0.5, z - 0.2, 1.1); m.box(0, 0.25, 0.1, 0.6, 0.45, 1.1, 0x3f7a4a); m.box(0, 0.7, -0.2, 0.5, 0.5, 0.5, 0x2a3638, { top: 0x3f7a4a }); for (const u of [-0.42, 0.42]) { m.beam([u - 0.09, 0.36, -0.35], [u + 0.09, 0.36, -0.35], 0.68, 0x1b1d1e); m.box(u, 0, 0.55, 0.16, 0.36, 0.36, 0x1b1d1e); }
}
const ROOF = [0x9c4a34, 0x7c4a3c, 0x5c6a72, 0x8a5a3a, 0x54705c, 0xa8603c], PAINT = [0xd8cbb0, 0xb9c4c0, 0xc8b08c, 0xdcd8cc, 0xa8b8bc, 0xccb49c];
function town({ m, stand, keep }) {
  const [x, z] = SITES[5];
  keep(x, z, 9.2);
  // A small house with a roof, and which way it looks.
  const home = (u, v, turn, w = 1.7, d = 1.35, h = 1, i = (u * 7 + v * 3 + 99) | 0) => { stand(x + u, z + v, turn); m.box(0, 0, 0, w, h, d, PAINT[i % 6]).roof(0, h, 0, w, 0.72, d, ROOF[(i * 5) % 6], { wall: PAINT[i % 6] }); for (const q of [-w * 0.26, w * 0.26]) glass(m, q, h * 0.42, d / 2, 0.3, 0.34, i % 4 ? 0x3a4a52 : LIT); if (i % 3 === 0) m.box(w * 0.3, h + 0.2, -d * 0.2, 0.22, 0.75, 0.22, 0x7c5046); };
  [[-7, -3.2, 0.1], [-4.6, -3.7, 0.05], [-2.2, -4.4, -0.1], [-7.2, 0.7, 0.1], [-4.9, 0.4, -0.05], [-7, 3.6, 0.15], [-4.7, 3.3, 0], [-2.4, 4.1, 0.12], [2.7, 4.3, -0.1], [5.1, 3.9, 0.08], [7.2, 3, 0.2], [7.3, -0.6, -0.1], [4.6, 0.9, 0.05], [5.8, -3.6, 0.1], [-2.6, 0.9, 0], [0.2, 6.4, 0.02], [-4.6, 6.3, 0.1], [4.4, 6.4, -0.1]].forEach(([u, v, t]) => home(u, v, t));
  // One house of the city has got lost here: four floors.
  stand(x + 2.9, z - 4.9, 0.06); m.box(0, 0, 0, 3.6, 2.5, 1.3, 0xb8b0a0, { top: 0x6a6a68 }); for (let f = 0; f < 4; f++) for (let i = 0; i < 7; i++) glass(m, -1.5 + i * 0.5, 0.2 + f * 0.58, 0.65, 0.26, 0.32, (i * 3 + f * 5) % 7 ? 0x33444c : LIT);
  // The church: white, with green roofs and golden domes.
  stand(x + 1, z - 0.6, -0.16);
  m.box(0, 0, 0, 1.9, 1.7, 2.3, 0xf0ece0).roof(0, 1.7, 0, 2.3, 0.7, 1.9, 0x4a7a62, { over: 0.05, wall: 0xf0ece0 });
  m.box(0, 1.7, -0.2, 0.95, 1.2, 0.95, 0xf0ece0); onion(m, 0, 2.9, -0.2, 0.62);
  m.box(0, 0, 1.7, 1.1, 3, 1.1, 0xf6f2e8); m.box(0, 2.1, 2.26, 0.4, 0.6, 0.02, 0x4a5a60); m.box(0.56, 2.1, 1.7, 0.02, 0.6, 0.4, 0x4a5a60); m.box(0, 3, 1.7, 1.25, 0.14, 1.25, 0x4a7a62); onion(m, 0, 3.14, 1.7, 0.54); m.box(0, 0, 2.27, 0.42, 0.9, 0.03, 0x5a3c2a);
  for (const [u, v, t, hex] of [[-1.2, -2, 1.5, 0x3f6a80], [3.2, 2.4, 1.62, 0xb8b4a8], [-5.8, 1.9, 1.5, 0x7a3a30]]) { stand(x + u, z + v, t, 0.8); car(m, hex); }
}
// A dome like an onion, with a cross on it.
function onion(m, x, y, z, r) {
  const gold = 0xe8b840;
  m.drum(x, y, z, r * 0.62, r * 0.5, WHITE, { sides: 8, lid: false }); m.drum(x, y + r * 0.45, z, r * 0.7, r * 0.55, gold, { sides: 9, r2: r, low: 0.85, lid: false }); m.drum(x, y + r, z, r, r * 0.55, gold, { sides: 9, r2: r * 0.62, low: 1, lid: false }); m.drum(x, y + r * 1.55, z, r * 0.62, r * 0.95, 0xf4cc5c, { sides: 9, r2: 0.03, low: 0.9 });
  const t = y + r * 2.4; m.box(x, t, z, 0.07, 0.62, 0.07, 0xf4cc5c); m.box(x, t + 0.32, z, 0.32, 0.07, 0.07, 0xf4cc5c);
}
// A door of steel in a hill, and everything that was to keep others away from it.
function bunker({ m, stand, keep }) {
  const [x, z] = SITES[7];
  keep(x, z + 2.4, 5.2); keep(x + 1, z - 2, 3);
  stand(x + 0.3, z - 0.6, 0.06);
  m.box(0, -0.2, -1.2, 5.6, 2.9, 2.8, CONCRETE, { top: 0x8f8f84 }); m.box(0, 2.6, 0.25, 6, 0.36, 0.5, 0xcac6ba); for (const u of [-3.1, 3.1]) { m.quad([u - (u > 0 ? 0 : 1.9), -0.2, 1.9], [u + (u > 0 ? 1.9 : 0), -0.2, 1.9], [u + (u > 0 ? 0.3 : 0), 2.4, 0.1], [u - (u > 0 ? 0 : 0.3), 2.4, 0.1], 0xa8a598); m.box(u * 0.98, -0.2, 0.7, 0.3, 2, 1.8, 0xb4b1a6); }
  // The door with its stripes, a lamp over it.
  m.box(0, 0, 0.24, 3, 2.35, 0.1, 0x2b3234); m.box(0, 0, 0.32, 2.6, 2.15, 0.1, 0x56707a); m.box(0, 0, 0.39, 0.1, 2.15, 0.04, 0x23292b); for (let i = 0; i < 7; i++) m.quad([-1.3 + i * 0.38, 0.05, 0.43], [-1.12 + i * 0.38, 0.05, 0.43], [-0.94 + i * 0.38, 0.4, 0.43], [-1.12 + i * 0.38, 0.4, 0.43], 0xf0b428); m.drum(-0.55, 1.05, 0.42, 0.26, 0.05, 0x9aa8ac, { sides: 8 }); m.drum(0.55, 1.05, 0.42, 0.26, 0.05, 0x9aa8ac, { sides: 8 });
  m.box(0, 2.42, 0.5, 0.5, 0.2, 0.2, 0xff4a30, { kind: KIND.glow });
  // Pipes and a dish on the hill.
  for (const [u, v] of [[-2.4, -3.1], [1.4, -3.6]]) { stand(x + u, z + v); m.drum(0, -0.3, 0, 0.32, 1.2, 0xa4a69c, { sides: 7, top: DARK }); m.drum(0, 0.9, 0, 0.46, 0.2, 0x8a8c84, { sides: 7 }); }
  stand(x + 3.4, z - 4, -0.5); m.beam([0, -0.2, 0], [0, 1.5, 0], 0.2, STEEL); m.drum(0, 1.5, 0.1, 0.2, 0.42, 0xd8dcd8, { sides: 11, r2: 1.05, top: 0xb8c0be }); m.beam([0, 1.9, 0.1], [0, 2.7, 0.1], 0.07, 0xd05a3c);
  stand(x - 4, z - 2.6); m.beam([0, -0.2, 0], [0, 4, 0], 0.1, 0xb04a38); m.beam([0, 2.4, 0], [1, 0, 0.6], 0.03, STEEL); m.beam([0, 2.4, 0], [-1, 0, 0.6], 0.03, STEEL); m.lump(0, 4.05, 0, 0.15, 0xff4a30, { kind: KIND.glow });
  // Crossed beams against tanks, a fence, a hut for the guard.
  for (const [u, v] of [[-3.6, 3.4], [-2.2, 4.3], [2.6, 4.4], [4, 3.5], [-4.7, 2.3]]) { stand(x + u, z + v, u); m.beam([-0.5, 0, -0.35], [0.5, 0.85, 0.35], 0.15, 0x6a4a3c); m.beam([0.5, 0, -0.35], [-0.5, 0.85, 0.35], 0.15, 0x6a4a3c); m.beam([0, 0, 0.5], [0, 0.85, -0.5], 0.15, 0x7a5444); }
  stand(x + 4.5, z + 1.4, -0.2); m.box(0, 0, 0, 1.1, 1.1, 1.1, 0x6a7258, { top: 0x4c5444 }); glass(m, 0, 0.55, 0.55, 0.7, 0.32, 0x2c3a3e);
}
// Under dark trees something looks out.
function black({ m, stand, keep }, [x, z], id) {
  keep(x, z, 2.5);
  if (id === "black1") {
    // Old crosses and a chapel without a roof.
    for (const [u, v, t] of [[-1.5, 0.6, 0.2], [-0.6, 1.3, -0.15], [0.5, 1, 0.1], [1.5, 1.5, -0.2], [-1.9, 1.7, -0.1]]) { stand(x + u, z + v, t); m.box(0, 0, 0, 0.1, 0.85, 0.09, 0x6c6660); m.box(0, 0.5, 0, 0.46, 0.1, 0.09, 0x6c6660); }
    stand(x + 0.3, z - 1, 0.3); m.box(0, 0, 0, 1.5, 1.35, 1.2, 0x5c5860, { top: 0x151518 }); m.box(0, 1.35, -0.5, 1.5, 0.75, 0.2, 0x5c5860); m.box(0, 0, 0.61, 0.5, 0.9, 0.02, 0x08080a);
  } else {
    // A tower that listens to nobody any more, over a swamp.
    stand(x, z + 0.6); m.drum(0, -0.04, 0, 1.7, 0.05, 0x34443c, { sides: 12, kind: KIND.water });
    stand(x + 0.4, z - 1.3, 0.4); for (const u of [-0.55, 0.55]) for (const v of [-0.55, 0.55]) m.beam([u, 0, v], [u * 0.25, 5, v * 0.25], 0.12, 0x5a4a48); for (let i = 1; i < 5; i++) { const w = 0.55 * (1 - i * 0.15); for (const v of [-w, w]) m.beam([-w, i, v], [w, i, v], 0.07, 0x5a4a48); for (const u of [-w, w]) m.beam([u, i, -w], [u, i, w], 0.07, 0x5a4a48); }
    m.box(0, 4.9, 0, 0.8, 0.12, 0.8, 0x4a4040);
  }
  for (const [u, v] of [[-3.1, -1.4], [2.9, 0.2], [-2.5, 2.7], [3.4, -2.6]]) { stand(x + u, z + v); for (const s of [-0.13, 0.13]) m.lump(s, 0.75, 0.3, 0.075, 0xff3a24, { kind: KIND.glow }); }
}

// ---------- by car ----------
function hospital({ m, stand, keep }) {
  const [x, z] = SITES[6], wall = 0xe4e4dc;
  keep(x, z, 8.6);
  stand(x, z - 1, -0.12);
  // A long house with two wings, three floors of windows, a cross that can be seen from everywhere.
  const wing = (u, v, w, h, d) => { m.box(u, 0, v, w, h, d, wall, { top: 0xa9aca6 }); m.box(u, h, v - d / 2 + 0.06, w, 0.2, 0.12, wall); m.box(u, h, v + d / 2 - 0.06, w, 0.2, 0.12, wall); for (const s of [-1, 1]) m.box(u + s * (w / 2 - 0.06), h, v, 0.12, 0.2, d, wall); for (let f = 0; f * 0.95 + 0.7 < h; f++) { for (let q = 0.45; q < w - 0.3; q += 0.62) glass(m, u - w / 2 + q, 0.28 + f * 0.95, v + d / 2, 0.36, 0.48, (q * 9 + f * 4 + v * 3 | 0) % 6 ? 0x3f5a66 : 0x9fd0c4); for (let q = 0.5; q < d - 0.3; q += 0.7) m.quad([u - w / 2 - 0.02, 0.28 + f * 0.95, v - d / 2 + q - 0.18], [u - w / 2 - 0.02, 0.28 + f * 0.95, v - d / 2 + q + 0.18], [u - w / 2 - 0.02, 0.76 + f * 0.95, v - d / 2 + q + 0.18], [u - w / 2 - 0.02, 0.76 + f * 0.95, v - d / 2 + q - 0.18], 0x3f5a66); } };
  wing(0, -1.6, 8.4, 2.9, 2.2); wing(-3.3, 0.9, 1.8, 1.95, 3); wing(3.3, 0.9, 1.8, 1.95, 3); wing(0, -0.1, 2.4, 3.8, 1.6);
  const cross = (y, zc, s, flat) => { const c = 0xe03a34; if (flat) { m.box(0, y, zc, s, 0.1, s * 0.34, c); m.box(0, y, zc, s * 0.34, 0.1, s, c); } else { m.box(0, y - s * 0.17, zc, s, s * 0.34, 0.1, c); m.box(0, y - s / 2, zc, s * 0.34, s, 0.1, c); } };
  m.box(0, 3.82, -0.1, 2, 0.06, 1.35, 0xf4f4ee); m.at(m.x, m.y, m.z, -0.12); cross(3.9, -0.1, 1.24, true); m.box(0, 2.35, 0.72, 1.3, 1.25, 0.05, 0xf4f4ee); cross(2.98, 0.77, 1, false);
  m.box(0, 0, 0.75, 1.5, 0.8, 0.5, 0x8fb8b4); m.box(0, 0.8, 1.05, 2, 0.12, 1.1, 0xd8d8d0);
  for (const [u, v, t] of [[-1.7, 3, 0.5], [1.5, 3.4, 1.3]]) { stand(x + u, z + v, t); m.box(0, 0.14, 0, 0.8, 0.75, 1.7, 0xf0f0ea); m.box(0, 0.42, 0, 0.82, 0.14, 1.72, 0xd83a32); m.box(0, 0.5, 0.86, 0.66, 0.3, 0.02, 0x2a3a40); m.box(0, 0.89, 0.3, 0.5, 0.12, 0.16, 0x4a90e8, { kind: KIND.glow }); for (const a of [-0.36, 0.36]) for (const b of [-0.52, 0.52]) m.box(a, 0, b, 0.12, 0.3, 0.32, 0x17191a); }
  // Where a helicopter comes down.
  stand(x + 5.8, z + 3.4, 0.2); m.drum(0, -0.02, 0, 1.55, 0.09, 0x6b7070, { sides: 16 }); m.drum(0, 0.07, 0, 1.3, 0.02, 0xd8d8cc, { sides: 16, top: 0x5c6262 }); for (const u of [-0.42, 0.42]) m.box(u, 0.1, 0, 0.2, 0.03, 1.3, WHITE); m.box(0, 0.1, 0, 0.8, 0.03, 0.2, WHITE);
}
function city({ m, stand, keep }) {
  const [x, z] = SITES[8];
  keep(x, z, 10.4);
  // Towers of glass and stone, with a net of windows, here and there one in which something still burns.
  const tower = (u, v, w, h, d, hex, pane, turn = 0) => {
    stand(x + u, z + v, turn); m.box(0, 0, 0, w, h, d, hex, { top: 0x5a6064, low: 0.6 }); m.box(0.15, h, -0.1, w * 0.45, 0.4, d * 0.4, 0x7a7f80);
    const nx = max(2, Math.round(w / 0.5)), nz = max(2, Math.round(d / 0.5)), ny = Math.floor((h - 0.3) / 0.56);
    for (let f = 0; f < ny; f++) { const y = 0.3 + f * 0.56; for (let i = 0; i < nx; i++) glass(m, -w / 2 + ((i + 0.5) * w) / nx, y, d / 2, (w / nx) * 0.66, 0.36, (i * 7 + f * 5 + (u | 0) * 3 + 99) % 11 ? pane : LIT); for (let i = 0; i < nz; i++) { const q = -d / 2 + ((i + 0.5) * d) / nz, k = (d / nz) * 0.33; m.quad([-w / 2 - 0.02, y, q - k], [-w / 2 - 0.02, y, q + k], [-w / 2 - 0.02, y + 0.36, q + k], [-w / 2 - 0.02, y + 0.36, q - k], pane); } }
  };
  tower(-6.4, -5.2, 2.2, 6.4, 2.2, 0xa8a294, 0x37505c); tower(-3.4, -6.4, 2, 8.6, 2, 0x6f8894, 0x9cc4cc); tower(-0.6, -6, 2.3, 7, 2, 0xb4a894, 0x3a4c54); tower(2.3, -6.8, 2.1, 10.2, 2.1, 0x5a7484, 0x8fb8c4); tower(5.2, -5.9, 2.4, 6.6, 2.2, 0xa07a64, 0x33434a); tower(7.6, -3, 2, 8.2, 2.2, 0x8a949a, 0x324a56, 0.1); tower(-7.8, -1.7, 1.9, 5, 2, 0xb0aca0, 0x3a4c54); tower(8, 0.6, 1.8, 4.6, 1.8, 0xa49a88, 0x3a4c54, 0.1);
  // The shopping centre: long, with a dome of glass and a sign that still glows, and on its roof the tents of the living.
  stand(x + 0.2, z + 0.3, 0.05); m.box(0, 0, 0, 9.4, 2, 4.4, 0xc8bca8, { top: 0x8a8880 }); m.box(0, 1.35, 2.22, 9.4, 0.62, 0.06, 0xb8402e); m.box(0, 0, 2.22, 6.8, 1.2, 0.05, 0x4a7480); for (let i = -6; i <= 6; i++) m.box(i * 0.52, 0, 2.26, 0.06, 1.25, 0.04, 0xd8d4c8);
  m.box(-3, 2, 2.2, 0.12, 0.6, 0.12, STEEL); m.box(3, 2, 2.2, 0.12, 0.6, 0.12, STEEL); m.box(0, 2.35, 2.2, 6.6, 0.95, 0.16, 0x8a2c22); [0xffd98a, 0xff8a5a, 0x7fe0c8, 0xffd98a, 0xff8a5a, 0x7fe0c8].forEach((hex, i) => m.box(-2.6 + i * 1.04, 2.55, 2.3, 0.62, 0.56, 0.05, hex, { kind: KIND.glow }));
  m.lump(-0.2, 1.95, -0.2, 1.35, 0x8fc4cc, { flat: 0.62, low: 0.75 });
  [[-3.6, 0.8, 0xd8603c], [-2.6, -0.9, 0x3f8a8a], [-4, -0.8, 0xe0b040], [2.3, 0.6, 0x4a7ab0], [3.4, -0.7, 0xd8603c], [4, 0.9, 0x6fa04a], [2.4, -1.1, 0xe0b040]].forEach(([u, v, hex]) => { m.drum(u, 2.35, v, 0.62, 0.5, hex, { sides: 4, r2: 0.05, low: 0.8 }); m.box(u, 2, v, 0.62, 0.36, 0.62, 0x5a5048); });
  for (let i = 0; i < 9; i++) m.lump(-4.2 + i * 1.05, 2.75 + sin(i * 1.4) * 0.1, 1.45, 0.075, 0xffd98a, { kind: KIND.glow });
  // Cars that nobody comes back to.
  const HUE = [0xb8b4a8, 0x3f6a80, 0x9a3a30, 0x54605a, 0xd0a040, 0x7a8288]; for (let i = 0; i < 15; i++) { if (i % 5 === 3) continue; stand(x - 5.6 + (i % 8) * 1.45, z + 4.4 + (i > 7 ? 2.1 : 0), PI / 2 * (i % 7 ? 0 : 0.3), 0.78); car(m, HUE[i % 6]); }
}
function airfield({ m, stand, keep, ground }) {
  const [x, z] = SITES[12], turn = -0.22, at = (u, v) => [x + u * cos(turn) + v * sin(turn), z + v * cos(turn) - u * sin(turn)];
  for (let u = -11; u <= 11; u += 2) { keep(...at(u, 1.6), 3); keep(...at(u * 0.7, -2.4), 3); }
  // The strip with its marks.
  const strip = (u, v, w, d, y, hex) => { const p = (a, b) => { const [c, e] = at(a, b); return [c, ground(c, e) + y, e]; }; m.at(0, 0, 0); const n = max(1, Math.round(w / 1.2)); for (let i = 0; i < n; i++) { const a = u - w / 2 + (w * i) / n, b = a + w / n; m.quad(p(a, v + d / 2), p(b, v + d / 2), p(b, v - d / 2), p(a, v - d / 2), hex); } };
  strip(0, 2, 21, 2.7, 0.08, 0x5c6062); for (let i = -4; i <= 4; i++) strip(i * 1.9, 2, 0.95, 0.16, 0.12, 0xe8e4d4); for (const s of [-1, 1]) for (let i = -2; i <= 2; i++) strip(s * 9.3, 2 + i * 0.44, 1.3, 0.2, 0.12, 0xe8e4d4);
  strip(1.6, -1, 9, 3, 0.07, 0x74746e);
  const put = (u, v, t = 0) => { const p = at(u, v); stand(...p, turn + t); };
  // The tower with its glass head.
  put(-5.6, -2.4); m.box(0, 0, 0, 1.3, 3, 1.3, 0xd8d2c0); m.box(0, 3, 0, 2, 0.2, 2, 0xb8402e); m.drum(0, 3.2, 0, 0.85, 0.85, 0x7fb4c0, { sides: 8, r2: 1.05, low: 0.8 }); m.drum(0, 4.05, 0, 1.2, 0.2, 0xd8d2c0, { sides: 8 }); m.beam([0, 4.2, 0], [0, 5.5, 0], 0.07, 0xc84a38); m.lump(0, 5.5, 0, 0.13, 0xff4a30, { kind: KIND.glow });
  // Two halls with round roofs.
  for (const [u, hex] of [[-1.6, 0x7a8a80], [2.6, 0x8a8f8c]]) { put(u, -4.2); for (let i = 0; i < 7; i++) { const p = (j) => [cos(PI - (j / 7) * PI) * 1.8, sin((j / 7) * PI) * 1.75]; const [a, b] = [p(i), p(i + 1)]; m.quad([a[0], a[1], 1.6], [b[0], b[1], 1.6], [b[0], b[1], -1.6], [a[0], a[1], -1.6], hex, { by: 0.82 + (i % 2) * 0.14 }); m.tri([0, 0, 1.55], [b[0], b[1], 1.55], [a[0], a[1], 1.55], 0x4a5456); } m.box(0, 0, 1.58, 2, 1.25, 0.03, 0x2c3436); }
  // An aeroplane that waits.
  put(3, 0, 0.7); plane(m, 0xe4e4de, 0xc8402e);
  put(8.6, -1.6); m.beam([0, 0, 0], [0, 2.2, 0], 0.08, STEEL); m.beam([0, 2.1, 0], [1.1, 1.95, 0.1], 0.26, 0xe8703a);
}
function plane(m, hex, trim, broken = 0) {
  m.beam([0, 0.55, -1.7], [0, 0.6, 1.3], 0.56, hex); m.beam([0, 0.6, 1.3], [0, 0.55, 1.8], 0.36, trim); m.box(0, 0.86, 0.75, 0.36, 0.2, 0.5, 0x2c4650);
  m.box(broken ? 0.95 : 1.5, 0.5, 0.35, broken ? 1.5 : 2.6, 0.09, 0.75, hex, { top: hex }); m.box(-1.5, 0.5, 0.35, 2.6, 0.09, 0.75, hex); m.box(0, 0.7, -1.55, 1.7, 0.08, 0.44, hex); m.box(0, 0.75, -1.6, 0.09, 0.85, 0.5, trim);
}

// ---------- the railway, the bridges, the roads ----------
function railway({ m, ground }) {
  m.at(0, 0, 0);
  const y = (p) => max(0.25, ground(...p)) + 0.1, far = lengths(RAILS);
  for (let i = 0; i < RAILS.length - 1; i++) {
    const a = RAILS[i], b = RAILS[i + 1], l = hypot(b[0] - a[0], b[1] - a[1]) || 1, ux = (b[0] - a[0]) / l, uz = (b[1] - a[1]) / l, ya = y(a), yb = y(b);
    if (hypot(a[0] - SITES[3][0], a[1] - SITES[3][1]) < 7.6 && a[1] > -37) continue;
    if (i % 1 === 0) m.beam([a[0] - uz * 0.4, ya - 0.03, a[1] + ux * 0.4], [a[0] + uz * 0.4, ya - 0.03, a[1] - ux * 0.4], 0.14, 0x5c4636);
    for (const s of [-0.22, 0.22]) m.beam([a[0] - uz * s, ya + 0.06, a[1] + ux * s], [b[0] - uz * s, yb + 0.06, b[1] + ux * s], 0.08, 0x98a2a6);
  }
  return far;
}
// Wherever a road or the railway crosses the water there is a bridge. long: the more aslant, the longer.
export function crossings(line) {
  const list = [];
  for (let i = 1; i < line.length; i++) {
    const ax = line[i - 1][0], az = line[i - 1][1], rx = line[i][0] - ax, rz = line[i][1] - az;
    for (let j = 1; j < RIVER.length; j++) {
      const ux = RIVER[j - 1][0] - ax, uz = RIVER[j - 1][1] - az;
      if (ux > 3 || ux < -3 || uz > 3 || uz < -3) continue;
      const sx = RIVER[j][0] - RIVER[j - 1][0], sz = RIVER[j][1] - RIVER[j - 1][1], q = rx * sz - rz * sx, t = (ux * sz - uz * sx) / q, u = (ux * rz - uz * rx) / q;
      if (q && t >= 0 && t < 1 && u >= 0 && u < 1) list.push({ x: ax + rx * t, z: az + rz * t, turn: Math.atan2(-rz, rx), long: min(11, 6.6 / max(0.5, Math.abs(q) / (hypot(rx, rz) * hypot(sx, sz)))) });
    }
  }
  return list;
}
export const DECK = 0.5;
function bridges({ m }) {
  for (const w of WAYS) for (const { x, z, turn, long } of crossings(curve(w.path, 0.7))) {
    m.at(x, 0, z, turn);
    m.box(0, DECK - 0.26, 0, long, 0.2, 1.3, 0x8d7358, { top: 0xa58a6a });
    for (const s of [-0.6, 0.6]) { m.box(0, DECK + 0.3, s, long, 0.09, 0.08, 0x7a5f45); for (let u = 0.2 - long / 2; u < long / 2; u += 1) m.box(u, DECK - 0.1, s, 0.1, 0.5, 0.1, 0x7a5f45); }
    for (const u of [-1.4, 1.4]) m.box(u, WATER - 0.6, 0, 0.4, 0.9, 1.1, 0x8a8680);
  }
  for (const { x, z, turn } of crossings(RAILS)) { m.at(x, 0, z, turn); m.box(0, -0.05, 0, 6.6, 0.24, 1.2, 0x6a4a3c); for (const s of [-0.62, 0.62]) for (let u = -3; u < 3; u += 1) { m.beam([u, 0.2, s], [u + 0.5, 1, s], 0.1, 0x7a4a38); m.beam([u + 0.5, 1, s], [u + 1, 0.2, s], 0.1, 0x7a4a38); m.beam([u, 1, s], [u + 1, 1, s], 0.1, 0x7a4a38); } }
}
// What is written on the ground for him: a green line where the road is free, dashes and a red bead for everybody who still
// waits where it has to be run, and only a few pale dots where it is closed.
export const LINE = { free: 0x32b446, open: 0xffa63c, shut: 0xa9b4b0, bead: 0xe02414, done: 0x4fc85e };
function roads({ m, ground, state }) {
  const over = (x, z) => { const y = ground(x, z); return (y < 0.24 ? DECK : y) + 0.15; };
  for (const w of state.ways || []) {
    const line = curve(WAYS.find((v) => v.key === w.key).path, 0.35), far = lengths(line), all = far.at(-1), { how, rest } = w, hex = LINE[how], wide = how === "free" ? 0.2 : how === "open" ? 0.17 : 0.1, [on, off] = { free: [9, 0], open: [0.8, 0.55], shut: [0.22, 0.75] }[how];
    m.at(0, 0, 0);
    const spot = (d) => { let i = 1; while (i < far.length - 1 && far[i] < d) i++; const t = (d - far[i - 1]) / (far[i] - far[i - 1] || 1), a = line[i - 1], b = line[i], l = hypot(b[0] - a[0], b[1] - a[1]) || 1; return { x: mix(a[0], b[0], t), z: mix(a[1], b[1], t), ux: (b[0] - a[0]) / l, uz: (b[1] - a[1]) / l }; };
    const strip = (from, to) => { for (let d = from; d < to - 0.02; d += 0.4) { const a = spot(d), b = spot(min(to, d + 0.4)), p = (v, s) => { const px = v.x - v.uz * s, pz = v.z + v.ux * s; return [px, over(px, pz), pz]; }; m.quad(p(a, wide), p(b, wide), p(b, -wide), p(a, -wide), hex, { kind: KIND.glow }); } };
    if (off) for (let d = 0; d < all; d += on + off) strip(d, min(all, d + on)); else strip(0, all);
    if (how === "open") rest.forEach((n, i) => { const v = spot(all * w.at[i]); m.at(v.x, over(v.x, v.z), v.z); m.bead(0, -0.02, 0, 0.46, n ? LINE.bead : LINE.done); });
  }
}

// ---------- what has happened ----------
// Beside the glade of the wood or the mine where it has happened: its name stands below it, so nothing covers it there.
export const besideOf = (id) => ({ pine1: [6, 1.6], pine3: [4.6, 1.2], mine1: [-4.6, 3.4], mine2: [4.4, 3.2], deep1: [5.2, 3.6] })[id] || [3.6, -1.7];
function happen({ m, stand, keep, ground }, kind, x, z) {
  keep(x, z, 3); keep(x, z + 2, 2.4);
  ({
    moto() { stand(x, z, 0.8); for (const v of [-0.62, 0.62]) for (let i = 0; i < 9; i++) { const p = (j) => [0, 0.4 + sin(j * 0.698) * 0.36, v + cos(j * 0.698) * 0.36]; m.beam(p(i), p(i + 1), 0.13, 0x17191a); } m.beam([0, 0.45, -0.6], [0, 0.85, 0.5], 0.17, 0xc8402e); m.box(0, 0.72, 0.1, 0.32, 0.26, 0.5, 0xc8402e); m.box(0, 0.78, -0.4, 0.26, 0.12, 0.5, 0x241c18); m.beam([-0.4, 1.1, 0.42], [0.4, 1.1, 0.42], 0.08, 0x9aa4a8); },
    camp() { [[-1.1, -0.5, 0.5, 0xd8803c], [0.9, -0.8, -0.4, 0x6a8a4c], [0.3, 1.1, 1.4, 0x4a7a90]].forEach(([u, v, t, hex]) => { stand(x + u, z + v, t); m.roof(0, 0.02, 0, 1.3, 1, 1.15, hex, { over: 0.05, wall: 0x2a2622 }); }); stand(x - 0.3, z + 0.3); m.drum(0, 0, 0, 0.2, 0.55, 0xff9a3c, { sides: 5, r2: 0.02, kind: KIND.glow }); },
    plane() { stand(x, z, 0.7, 1.35); m.at(m.x, m.y - 0.25, m.z, 0.7, 1.35); plane(m, 0xd4d6d2, 0x3f6a8a, 1); stand(x + 2, z + 1.2, 1.4, 1.35); m.box(0, 0.05, 0, 1.6, 0.09, 0.7, 0xd4d6d2); stand(x - 0.4, z + 0.3); m.drum(0, 0, 0, 0.36, 0.9, 0xff8a3c, { sides: 5, r2: 0.02, kind: KIND.glow }); m.smoke(0, 0.7, 0, 6.6, 2.4, 0.62, [0x2e2b2a, 0x3d3a39, 0x55514f, 0x716d6a, 0x8b8783]); },
    train() { const y = ground(x, z) + 0.06; m.at(0, 0, 0); track(m, [x - 3.4, y, z + 0.9], [x + 3.4, y, z - 0.9]); const t = 1.312; m.at(x + 1.9, y, z - 0.5, t); m.box(0, 0.24, 0, 0.9, 0.85, 1.7, 0x2f5a48, { top: 0x24443a }); m.box(0, 1.09, -0.45, 0.9, 0.42, 0.75, 0x2f5a48, { top: 0x9a3a30 }); m.box(0, 0.5, 0.86, 0.7, 0.24, 0.03, 0xf0b428); m.lump(0, 0.95, 0.88, 0.12, LIT, { kind: KIND.glow }); m.at(x - 0.2, y, z + 0.06, t + 0.14); m.box(0, 0.22, 0, 0.88, 0.86, 1.75, 0x8a4a38, { top: 0x4a4644 }); m.at(x - 2.4, y + 0.1, z + 0.9, t - 0.5); m.box(0, 0.12, 0, 0.88, 0.86, 1.75, 0x5a6a72, { top: 0x4a4644 }); },
    convoy() { [[-1.9, 0.9, 0], [0, 0.1, 0.06], [1.9, -0.8, -0.14]].forEach(([u, v, t]) => { stand(x + u, z + v, 1.2 + t, 0.92); truck(m, 0x5c6a44, 0x748058); }); },
    post() {
      stand(x, z, 0.5); for (const s of [-1, 1]) for (let r = 0; r < 2; r++) for (let i = 0; i < 3 - r; i++) m.box(s * (0.62 + i * 0.52 + r * 0.24), r * 0.27, 0, 0.5, 0.26, 0.42, [0xe0c898, 0xc8aa78, 0xd8bc88][i]);
      for (const [u, v] of [[-1, -0.55], [0.95, -0.6]]) { m.box(u, 0, v, 0.34, 0.66, 0.24, 0x5c6844); m.lump(u, 0.82, v, 0.2, 0x4c5638, { flat: 0.8 }); }
      for (let i = 0; i < 5; i++) m.beam([2.06 - i * 0.07, 0.2 + i * 0.46, 0], [1.99 - i * 0.07, 0.66 + i * 0.46, 0], 0.14, i % 2 ? 0xf0ece2 : 0xc8382a);
      stand(x - 0.5, z - 1.5); m.drum(0, 0, 0, 0.24, 0.42, 0x5a4a40); m.drum(0, 0.4, 0, 0.22, 0.6, 0xff8a3c, { sides: 5, r2: 0.02, kind: KIND.glow }); m.smoke(0, 0.95, 0, 3, 1, 0.3, [0x55514f, 0x716d6a, 0x8b8783]);
    },
    trailer() { stand(x, z, 0.6); m.box(0, 0.24, 0, 1.15, 1.05, 2.2, 0xe4e0d0, { top: 0xf0ece0 }); m.box(0, 0.6, 0, 1.17, 0.16, 2.22, 0x3f8a8a); m.box(-0.58, 0.3, 0.5, 0.02, 0.8, 0.42, 0x8a6a4a); m.box(-0.59, 0.72, -0.45, 0.02, 0.34, 0.6, 0x2c4650); m.beam([0, 0.2, 1.1], [0, 0.2, 1.75], 0.09, STEEL); for (const u of [-0.55, 0.55]) m.box(u, 0, 0, 0.14, 0.4, 0.4, 0x17191a); },
    den() { stand(x, z); m.lump(0, 0.3, -0.5, 1.6, 0x7c7a7c, { flat: 0.8, rough: 0.3, seed: 5 }); m.lump(1.4, 0.1, -0.3, 0.9, 0x8a878a, { rough: 0.3, seed: 2 }); m.lump(-1.4, 0.1, -0.2, 0.8, 0x727074, { rough: 0.3, seed: 8 }); m.drum(0, 0, 0.72, 0.5, 0.75, 0x0c0b0c, { sides: 8, r2: 0.3 }); for (const s of [-0.13, 0.13]) m.lump(s, 0.42, 1.18, 0.07, 0xffd040, { kind: KIND.glow }); for (const u of [-0.9, 0.7]) m.beam([u, 0.06, 1.5], [u + 0.5, 0.06, 1.7], 0.1, 0xe8e0cc); },
  })[kind]?.();
}

// ---------- the picture of the ground ----------
// Colours only, what grows on it and how rough it is comes from the soil of the yard. c: a canvas, n: how many points it has on
// each side.
export function paintGround(c, n, state = {}) {
  const kx = n / LAND.w, kz = n / LAND.d, X = (x) => (x - LAND.x) * kx, Z = (z) => (z - LAND.z) * kz;
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.fillStyle = "#7d8450";
  c.fillRect(0, 0, n, n);
  c.setTransform(kx, 0, 0, kz, -LAND.x * kx, -LAND.z * kz);
  // A soft patch of colour: where, how wide, which, how strong.
  const patch = (x, z, r, hex, a = 1, ry = r) => {
    c.save();
    c.translate(x, z);
    c.scale(1, ry / r);
    const g = c.createRadialGradient(0, 0, r * 0.25, 0, 0, r), rgb = [hex >> 16, (hex >> 8) & 255, hex & 255].join();
    g.addColorStop(0, "rgba(" + rgb + "," + a + ")");
    g.addColorStop(0.6, "rgba(" + rgb + "," + a * 0.72 + ")");
    g.addColorStop(1, "rgba(" + rgb + ",0)");
    c.fillStyle = g;
    c.fillRect(-r, -r, 2 * r, 2 * r);
    c.restore();
  };
  apart(77, () => { for (let i = 0; i < 130; i++) patch(LAND.x + rand() * LAND.w, LAND.z + rand() * LAND.d, 5 + rand() * 13, [0x5f7344, 0x8f8a4e, 0x6a7a46, 0x99854a][i % 4], 0.5); });
  // Under the trees around the house it is dark.
  patch(0, 0, 34, 0x46543a, 0.9);
  for (const id of ["oak1", "oak2"]) patch(...spotOf(id).at, 14, 0x7a6636, 0.9);
  for (const id of ["black1", "black2"]) { patch(...spotOf(id).at, 19, 0x23262c, 1); patch(...spotOf(id).at, 14, 0x191a22, 1); }
  // The clearing with its stones, his yard.
  patch(0, 0, 9.4, 0x9aa85a, 1); patch(0, 0, 7.4, 0xa4ae62, 1); patch(-2.6, 1.9, 2.6, 0xa090a8, 1); patch(0.6, 0.6, 1.8, 0xa090a8, 0.9);
  for (const { zone, at } of SPOTS) if (zone === 1) patch(...at, 3.9, 0x94a256, 1);
  // Red dust around the quarry, grey stone at the other mines.
  patch(...MINE1, 7.6, 0xb06a44, 1); patch(PIT[0], PIT[1], 4.6, 0xc87a4c, 1); patch(...MINE2, 7, 0x968c7c, 1); patch(...DEEP, 8.4, 0x86827c, 1); patch(DEEP[0] + 3, DEEP[1] + 3, 3.4, 0xb8a850, 0.7);
  patch(...SITES[3], 10.6, 0x8c8a84, 1); patch(...SITES[3], 7, 0x9c988e, 0.9);
  patch(...SITES[4], 12, 0xa8a050, 1); patch(SITES[4][0] - 1, SITES[4][1] - 1, 5, 0xb09468, 1);
  patch(...SITES[5], 12.4, 0x9a9468, 1); patch(...SITES[6], 11, 0x9aa07c, 1); patch(SITES[6][0], SITES[6][1] + 2.6, 5.6, 0xa4a49c, 1); patch(SITES[7][0], SITES[7][1] + 3, 6.4, 0xa29c84, 1);
  patch(...SITES[8], 15, 0x8e8c84, 1); patch(...SITES[8], 11, 0x8a8c8c, 1); patch(...SITES[12], 15, 0xa8a860, 1);
  // The banks of the river, sand first, then wet earth.
  c.lineCap = c.lineJoin = "round";
  const line = (list, w, colour, dash = []) => { c.strokeStyle = colour; c.lineWidth = w; c.setLineDash(dash); c.beginPath(); list.forEach(([x, z], i) => (i ? c.lineTo(x, z) : c.moveTo(x, z))); c.stroke(); c.setLineDash([]); };
  line(RIVER, 7, "rgba(178,162,112,.5)"); line(RIVER, 5, "rgba(120,116,84,.9)"); patch(LAKE[0], LAKE[1], LAKE[2] + 3.4, 0x9c946c, 1);
  line(RAILS, 1.7, "rgba(122,112,104,.9)");
  // The roads: earth near the house, asphalt where one drives.
  const EARTH = ["rgba(128,112,72,.5)", "#b49c74", "rgba(150,128,92,.9)"], TAR = ["rgba(116,110,84,.55)", "#85847e", "rgba(232,222,184,.8)"];
  for (const { road, path } of WAYS) {
    const list = curve(path, 0.8), tar = ["hospital", "city", "bunker", "air", "town"].includes(road), q = tar ? TAR : EARTH;
    line(list, tar ? 1.55 : 1.25, q[0]); line(list, tar ? 1.2 : 0.82, q[1]);
    if (tar) line(list, 0.1, q[2], [0.7, 0.7]); else line(list, 0.2, q[2]);
  }
  // Streets of the town and the city.
  const street = (x, z, list) => { for (const [a, b, d, e] of list) { line([[x + a, z + b], [x + d, z + e]], 1.5, "#7c7a74"); line([[x + a, z + b], [x + d, z + e]], 0.09, "rgba(230,220,180,.7)", [0.6, 0.6]); } };
  street(...SITES[5], [[-9, -1.6, 9, -1.8], [-9, 2, 9, 2.3], [-0.9, -7, -1.3, 7.6], [3.3, -2, 3.6, 7]]);
  street(...SITES[8], [[-9.6, 3.1, 9.6, 3.3], [-9.4, -3.9, 9.4, -4.2], [-5.6, -8, -5.7, 8], [6.6, -8.5, 6.4, 7.6]]);
  c.fillStyle = "#76787a"; c.fillRect(SITES[8][0] - 6.4, SITES[8][1] + 3.8, 12.4, 4);
  c.strokeStyle = "rgba(235,232,215,.75)"; c.lineWidth = 0.09; for (let i = 0; i < 9; i++) for (const v of [3.9, 6]) { c.beginPath(); c.moveTo(SITES[8][0] - 6.3 + i * 1.45, SITES[8][1] + v); c.lineTo(SITES[8][0] - 6.3 + i * 1.45, SITES[8][1] + v + 1.5); c.stroke(); }
  if (state.town) { patch(0, 0, 7, 0xb0a474, 0.6); }
  c.setTransform(1, 0, 0, 1, 0, 0);
}
