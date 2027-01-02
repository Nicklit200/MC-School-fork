// The ground of the mines: an open pit in steps, rails with tubs, a quarry that has filled with water, heaps of spoil, a tower over
// a shaft, a road through the rock. They are laid out on the same sheet as the woods, see grounds.js and layout.js. Only the walls
// of rock are placed by the points of the compass: they stand in the north or in the west, or one would look at their backs.
import { rand } from "./dice.js";
import { kit } from "./props.js";
import { line } from "./layout.js";
import { cart, conveyor, crusher, digger, drum, gallery, heap, pipes, posts, rails, rock, truck, tyre, weed } from "./roadside/quarry.js";
import { warning } from "./roadside/bunker.js";

const P = Math.PI, { pick, wob } = kit, { sin, cos, hypot, abs, max, min, round, atan2 } = Math;
const times = (n, draw) => { for (let i = 0; i < n; i++) draw(i, i / max(1, n - 1)); }, both = (draw) => { draw(-1); draw(1); };
// Rust and sand near by, slate farther out.
const TONES = {
  2: { dirt: 0xc8a684, face: [0xd09c70, 0xc08858, 0xd8ac80], rock: 0xe0c0a0, dust: 0xd0b090, stones: [0xc8a888, 0xb8987c, 0xd8bc9c], heap: 0xc8b49c, water: 0x1c5a58, road: 0xb8a08a },
  10: { dirt: 0x9c9488, face: [0x98908c, 0x847c7c, 0xa8a09a], rock: 0xb8b4b0, dust: 0xa8a098, stones: [0xa09a94, 0x8c8884, 0xb4aea6], heap: 0x8c8884, water: 0x163e44, road: 0x8e867c },
};
const tones = (w) => TONES[w.zone] || TONES[2];
const FLOOR = { 2: [["gravel", 0xb4a894], ["concrete", 0xc2a27e], ["dirt", 0x9ca49c]], 10: [["gravel", 0x9c9894], ["concrete", 0x918c88], ["gravel", 0x8c8278]] };
const GROUND = (o) => ({ paint: FLOOR[2], floor: FLOOR, herbs: [["hay", 0xe0d0b0, 0.5, 0.4], ["twigs", 0xd0c4b8, 0.7, 0.5], ["grass", 0xc8c498, 0.5, 0.34]], tufts: 420, mine: true, ...o });

// ---------- walls of rock ----------
// A wall along the north ("n") or the west ("w") side, from a to b, d metres away from the middle. Its face looks into the place, in
// two steps, and behind it the ground falls off again. It gets low at both ends, so that one can walk around it.
const LAYERS = [["dirt", "dust"], ["concrete", 1], ["rock", "rock"], ["concrete", 0], ["concrete", 1], ["dirt", "dust"], ["concrete", 2], ["rock", "rock"], ["concrete", 0], ["dirt", "dust"], ["dirt", "dirt"]];
function cliff(L, w, side, a, b2, d, { h = 2.7, up = 1.7, bay = 0 } = {}) {
  const { b, W, E } = L, T = tones(w), n = max(5, round((b2 - a) / 1.3)), north = side === "n", p0 = rand() * 9, rings = [], [SX, SZ] = L.to(...L.start), gone = (along) => (north ? hypot(along - SX, max(0, -d - SZ, SZ + d - 7)) : hypot(along - SZ, max(0, -d - SX, SX + d - 7)));
  for (let i = 0; i <= n; i++) {
    const t = i / n, along = a + (b2 - a) * t, k = min(1, sin(min(1, t * 3.4) * P * 0.5), sin(min(1, (1 - t) * 3.4) * P * 0.5), max(0, (gone(along) - 5) / 4)), H = h * (0.02 + 0.98 * k) * (0.94 + rand() * 0.12), U = up * max(0, k * 1.25 - 0.25), out = sin(i * 0.8 + p0) * 0.45 + wob(0.35) - bay * sin(t * P), D = 0.12 + 0.88 * Math.sqrt(k);
    const prof = [[-0.9 - rand() * 0.5, 0], [0, H * 0.17], [0.22 + wob(0.2), H * 0.44], [0.36, H * 0.52], [0.62 + wob(0.3), H * 0.82], [1.05 + wob(0.3), H], [2.7 + wob(0.4), H + 0.08], [3 + wob(0.2), H + 0.08 + U * 0.5], [3.2 + wob(0.2), H + 0.08 + U * 0.58], [3.7 + wob(0.3), H + 0.1 + U], [5.2, H * 0.94 + U], [7.2, -0.05]];
    rings.push({ along, k, H, out, D, pts: prof.map(([u, v]) => { const q = -d + out - u * D; return north ? [along, v, q] : [q, v, along]; }) });
  }
  b.at(0, 0);
  LAYERS.forEach(([tile, tone], j) => { const rows = rings.map((r) => [r.pts[j], r.pts[j + 1]]); b.loft(tile, typeof tone === "number" ? T.face[tone] : T[tone], north ? rows.map((q) => [...q].reverse()) : rows, { closed: false, caps: false, crease: 0.86 }); });
  for (let i = 0; i < n; i++) {
    const p = rings[i], q = rings[i + 1], deep = 6.6 * min(p.D, q.D), mid = (p.along + q.along) / 2, foot = -d + max(p.out, q.out) + 0.15, half = (q.along - p.along) / 2 + 0.05, tall = min(p.H, q.H) > 1.3;
    if (max(p.H, q.H) < 0.5) continue;
    W.solids.push(north ? { x: mid, z: foot - deep / 2, hw: half, hd: deep / 2, turn: 0, tall, h: p.H } : { x: foot - deep / 2, z: mid, hw: deep / 2, hd: half, turn: 0, tall, h: p.H });
    // Grass on its steps, blocks that have broken off at its foot.
    const at = (u, v) => (north ? [mid + wob(1), v, -d + p.out - u] : [-d + p.out - u, v, mid + wob(1)]);
    if (rand() < 0.45) { const [X, Y, Z] = at(1.4 + rand(), p.H + 0.05); b.at(X, Z, 0, 0); weed(b, 0, 0, 0.4 + rand() * 0.4, Y, true); }
    if (rand() < 0.4) {
      const k = 0.35 + rand() ** 2 * 0.9, big = k > 0.75; let [X, , Z] = at(-0.7 - rand() * 0.8, 0);
      // A big one has rolled no further than the foot of the wall: between both of them nobody could get through.
      if (big) { const u = Math.max(mid - half + k * 0.45, min(mid + half - k * 0.45, north ? X : Z)), v = foot + k * 0.36 - 0.04; [X, Z] = north ? [u, v] : [v, u]; }
      b.at(X, Z); rock(b, 0, 0, 0, k, k * 0.7, k * 0.9, { n: 8, hex: pick(T.stones), top: T.dust }); if (big) W.solids.push({ x: X, z: Z, hw: k * (north ? 0.4 : 0.36), hd: k * (north ? 0.36 : 0.4), turn: 0, h: k * 0.6 });
    }
    b.at(0, 0);
  }
  W.chart.push({ t: "area", hex: "#6e5c4cd0", pts: [...rings.map((r) => (north ? [r.along, -d + r.out] : [-d + r.out, r.along])), ...rings.map((r) => (north ? [r.along, -d + r.out - 6 * r.D] : [-d + r.out - 6 * r.D, r.along])).reverse()] });
  (L.walls ||= []).push({ side, a: a + 2, b: b2 - 2, d });
  return rings;
}
// How well ore lies at a point of the sheet: best a few steps from the foot of a wall or the rim of a pit.
function veins(L, more = []) {
  return (x, z) => {
    const [X, Z] = L.to(x, z);
    let best = 0.22;
    for (const q of L.walls || []) { const [u, v] = q.side === "n" ? [X, Z] : [Z, X], far = v + q.d; if (u > q.a - 1 && u < q.b + 1 && far > 0.6 && far < 5.5) best = 1; }
    for (const [cx, cz, r0] of more) { const g = hypot(x - cx, z - cz) - r0; if (g > 0.4 && g < 4.4) best = max(best, 0.9); }
    return best;
  };
}
// The few firs stand at the rim, and none where he comes in: there he shall see where he is.
const edges = (L) => (x, z) => (hypot(x - L.sx, z - L.E) < 9 ? 0 : max(abs(x), abs(z)) > L.E * 0.6 ? 1 : 0.05);
// Where his way in does not lie: walls stand in the north and in the west, but never where he comes from.
const free = (L) => (L.q === 3 ? ["n"] : L.q === 2 ? ["w"] : ["n", "w"]);
const dusty = (L, a = 0.9) => {
  if (L.mood.dark || L.mood.rain) post(L, L.sx + (L.sx > 0 ? -3.4 : 3.4), L.E - 6);
  times(17, () => L.paint.blob(1, wob(L.E * 1.8), wob(L.E * 1.8), 6 + rand() * 4, a)); L.paint.blob(1, ...L.to(L.sx, L.E - 5), 7, a);
  // Cracks, dust and small stones, or so much bare ground would look like a floor.
  times(26, () => L.at(wob(L.E * 1.9), wob(L.E * 1.9), rand() * 6).mark(pick(["crackA", "crackB", "rubble", "sand", "rubble"]), pick([0x5c4a3a, 0x6e5a48, 0xd8c4a8]), 0, 0, 2 + rand() * 2.4, 2 + rand() * 2.4, 0, 0.7, 0.012));
};
const post = (L, x, z) => { L.at(x, z).on({ tall: true }, () => L.b.rod("wood", 0xb89c84, 0, 0, 0, 0, 4.6, 0, 0.1, 7, 0.08).bar("wood", 0xb89c84, 0, 4.4, 0, 0.7, 4.5, 0, 0.07).lathe("*metal", 0x5a6266, [[0.26, 0], [0.08, 0.16], [0, 0.18]], 0.66, 4.2, 0, 10)); L.round(x, z, 0.16); if (L.mood?.dark || L.mood?.rain) { L.at(x, z).ball("!plain", 0xffc070, 0.66, 4.2, 0, 0.12, 0.09, 0.12, 8, 5); L.glow(x + 0.7, 3.8, z + 0.3, 0xffb868, 24, 12, rand() < 0.4 ? 0.3 : 0); } };
const spill = (L, x, z, hex, r0 = 1) => times(round(r0 * 9), () => { const a = rand() * 6.3, q = Math.sqrt(rand()) * r0; L.at(x + cos(a) * q, z + sin(a) * q, rand() * 6); const k = 0.1 + rand() * 0.2; rock(L.b, 0, 0, 0, k * 2, k * 1.4, k * 1.8, { n: 6, hex, top: hex }); });
const mound = (L, x, z, r0, h, hex, tile = "gravel") => { L.at(x, z, rand() * 6).shade(r0 * 1.9, r0 * 1.9, 0.5); heap(L.b, 0, 0, r0, h, { tile, hex, n: 20, stones: 7 }); L.round(x, z, r0 * 0.9, { tall: h > 1.6, h }); };

export const MINES = {
  // The open pit goes down in steps, and green water stands at its bottom.
  pit: GROUND({
    build(L, w) {
      const { E, r, sx, b, W, paint } = L, T = tones(w), R0 = r(7.4, 8.4), cx = sx * 0.4 + r(-2.4, 2.4), cz = E - R0 - r(8.4, 9.8), [X, Z] = L.to(cx, cz), p1 = r(0, 6), R = (a) => R0 * (1 + 0.1 * sin(2 * a + p1) + 0.05 * sin(5 * a + p1 * 2)), n = 44;
      dusty(L);
      const walls = free(L); cliff(L, w, walls[0], -E + 3, r(4, 9), E - 5.4, { h: 2.8, up: 1.9 }); if (walls[1]) cliff(L, w, walls[1], -6, E - 5, E - 5.2, { h: 2.2, up: 1.2 });
      L.path([[sx, E + 8], [sx, E - 4], [cx + 4, cz + R0 + 3], [cx + R0 + 3, cz + 2], [cx + R0 + 2.6, cz - 5], [cx + 2, cz - R0 - 3.4], [-E - 8, -10]], 3, { ch: 2 });
      L.path([[cx + 3, cz + R0 + 3], [cx - 6, cz + R0 + 1.4], [cx - R0 - 3, cz], [cx - R0 - 2, cz - 6], [cx, cz - R0 - 3.4]], 2);
      // The steps: walls of rock with a ledge of dust on every one of them.
      paint.cut(Array.from({ length: n }, (_, i) => { const a = (i / n) * 2 * P; return [X + cos(a) * (R(a) + 0.1), Z + sin(a) * (R(a) + 0.1)]; }));
      const jag = Array.from({ length: n }, () => wob(0.35)), ring = (k, y, j = 1) => Array.from({ length: n }, (_, i) => { const e = n - 1 - i, a = (e / n) * 2 * P, q = R(a) * k + jag[(e * j) % n]; return [X + cos(a) * q, y, Z + sin(a) * q]; }), steps = [[1.05, -0.04], [0.99, -0.1], [0.965, -1.3], [0.78, -1.4], [0.755, -2.6], [0.56, -2.7], [0.535, -3.9], [0.02, -4]];
      steps.forEach(([k, y], i) => { if (!i) return; const [q, v] = steps[i - 1], wall = i % 2 === 0; b.at(0, 0).loft(wall ? "rock" : "dirt", wall ? [T.rock, T.face[1], T.face[2]][i % 3] : i === 1 ? T.dust : T.dirt, [ring(q, v, i), ring(k, y, i + (wall ? 0 : 1))], { closed: true, caps: false, crease: 0.9 }); });
      // Each ring of a wall begins where the ledge above it ends: the same teeth on both, so no gap is seen.
      W.water(X, Z, (a) => R(a) * 0.56, -3.5, T.water);
      W.solids.push({ x: X, z: Z, hw: R0 * 1.2, hd: R0 * 1.2, turn: 0, h: 0.05, test: (x, z, q) => hypot(x - X, z - Z) < R(atan2(z - Z, x - X)) + 0.1 + q });
      W.chart.push({ t: "area", hex: "#4c4036d8", pts: Array.from({ length: 30 }, (_, i) => { const a = (i / 30) * 2 * P; return [X + cos(a) * R(a), Z + sin(a) * R(a)]; }) });
      // A ramp of planks and rubble down to the first ledge, posts with a rope around the rim, and the excavator that dug it all.
      times(18, (i) => { const a = (i / 18) * 2 * P + 0.1, q = R(a) + 0.55; if (rand() < 0.2) return; b.at(X + cos(a) * q, Z + sin(a) * q).rod("wood", 0xb89c84, 0, 0, 0, wob(0.16), 0.95, wob(0.16), 0.05, 6); });
      const s = r() < 0.5 ? -1 : 1, dx = cx + s * (R0 + 3.2), dz = cz - 3.4;
      L.at(dx, dz, -s * P / 2 + 0.3).on({ dark: 0.78 }, () => digger(b)); L.box(dx, dz, 1.7, 2.6, -s * P / 2 + 0.3, { tall: true, h: 2.6 }); L.keep(dx, dz, 3.4);
      L.at(cx - s * (R0 + 1.8), cz + 5.4, 0.4 * s).on({ dark: 0.8 }, () => tyre(b, 0, 0.33, 0, 0, 0, 1)); L.round(cx - s * (R0 + 1.8), cz + 5.4, 0.95);
      L.raw(warning, sx + (sx > 0 ? -2.8 : 2.8), E - 6.6, 0.15, "halt");
      post(L, cx + 5.4, cz + R0 + 1.4); post(L, cx - s * (R0 + 2.4), cz - 3);
      L.veins = veins(L, [[cx, cz, R0]]); L.trees = edges(L);
      L.nook(dx + s * 2.6, dz + 3.4); L.nook(cx - 5, cz + R0 + 3); L.nook(cx + 5, cz - R0 - 3);
      L.site = { x: 0, z: E - 9 };
    },
  }),
  // Rails run out of an old gallery to the place where the tubs were tipped.
  tubs: GROUND({
    build(L, w) {
      const { E, r, sx, b, W } = L, T = tones(w), walls = free(L), gx = L.q === 1 ? r(E - 11, E - 9) : L.q ? -r(E - 11, E - 9) : L.to(sx, 0)[0] * 0.6 + r(-2, 2), d = E - 6.4, ore = [[0xb87848, 0xa86a3c, 0xc88a58], [0x78a890, 0x5c9078, 0xb08868], [0x44424a, 0x38363e, 0x504e58], [0xc8b850, 0xd8c858, 0xb0a040]];
      dusty(L);
      cliff(L, w, walls[0], -E + 3, E - 3, d, { h: 3.2, up: 1.6 }); if (walls[1]) cliff(L, w, walls[1], 0, E - 6, E - 5, { h: 2, up: 1 });
      // The gallery is drawn in the world, like the wall it leads into.
      const north = walls[0] === "n", at = (u, v, t = 0) => (north ? b.at(u, v, t) : b.at(v, u, t + P / 2)), box = (u, v, hw, hd, o = {}) => W.solids.push(north ? { x: u, z: v, hw, hd, turn: 0, h: 1, ...o } : { x: v, z: u, hw: hd, hd: hw, turn: 0, h: 1, ...o });
      at(gx, -d + 1.15).on({ dark: 0.8 }, () => gallery(b)); box(gx, -d + 0.6, 2, 1.1, { tall: true, h: 3 });
      const end = E - 12.5, bend = gx > 0 ? -7 : 7;
      at(gx, 0).on({ dark: 0.85 }, () => rails(b, -d + 0.4, end)); at(gx + bend, 0).on({ dark: 0.85 }, () => rails(b, -d + 6, end - 3.5));
      // Between both a crossing of rails that lies askew.
      b.frame(0, 0, 0, 0, 0, 0, () => 0); at(gx + bend / 2, -d + 8.2, bend > 0 ? 1.02 : -1.02).on({ dark: 0.85 }, () => rails(b, -4, 4));
      const tub = (u, v, i, tip) => { at(u, v, tip ? 0.5 : wob(0.04)).on({ dark: 0.82 }, () => (tip ? b.frame(0, 0.55, 0, 0, 0, 1.45, () => b.frame(0, -0.5, 0, 0, 0, 0, () => cart(b, ore[i % 4]))) : cart(b, ore[i % 4]))); box(u, v, tip ? 0.85 : 0.62, 0.95, { h: 1.2 }); };
      tub(gx, -d + 4.4, 0); tub(gx, -d + 6.5, 1); tub(gx, end - 4.4, 2); tub(gx + bend, -d + 10.4, w.zone === 10 ? 3 : 0); tub(gx + bend + (bend > 0 ? 1.7 : -1.7), end - 6, 1, true);
      // Where they were tipped: heaps of what they carried, and a stop of timber.
      for (const [u, q, hex] of [[gx, 0, T.heap], [gx + bend, -3.5, w.zone === 10 ? 0xb8ac58 : 0x9a6c4c]]) { at(u, end + q + 0.5).box("wood", 0xa88c74, 0, 0, 0, 1.8, 0.7, 0.3).box("wood", 0xb89c84, -0.6, 0, 0.3, 0.22, 1, 0.22).box("wood", 0xb89c84, 0.6, 0, 0.3, 0.22, 1, 0.22); box(u, end + q + 0.6, 0.9, 0.3); const [x, z] = L.back(...(north ? [u + 0.6, end + q + 3.3] : [end + q + 3.3, u + 0.6])); if (hypot(x - sx, z - E + 2.6) > 5.2) mound(L, x, z, 2.1, 1.25, hex, "dirt"); }
      const [px, pz] = L.back(...(north ? [gx - 3, -d + 5] : [-d + 5, gx - 3])); post(L, px, pz); const [qx, qz] = L.back(...(north ? [gx + bend * 0.5, end - 1] : [end - 1, gx + bend * 0.5])); post(L, qx, qz);
      L.path([[sx, E + 8], [sx, E - 4], [sx * 0.4, 5], [r(-5, 5), -3], [r(-8, 8), -E - 8]], 2.4, { ch: 2 });
      L.keep(...L.back(...(north ? [gx, -d + 3.4] : [-d + 3.4, gx])), 2.6);
      L.veins = veins(L); L.trees = edges(L);
      L.at(px + 1.6, pz + 2, 0.4).on({ dark: 0.85 }, () => drum(b)); L.box(px + 1.6, pz + 2, 0.55, 0.85, 0.4);
      L.nook(px - 1.4, pz + 3); L.nook(qx + 2.4, qz); L.nook(-12, -4);
      L.site = { x: 0, z: E - 9 };
    },
  }),
  // The quarry has filled with water. What they could not get out in time still stands in it.
  lake: GROUND({
    herbs: [["reed", 0xd8d0a8, 0.5, 0.7], ["hay", 0xe0d0b0, 0.5, 0.4], ["grass", 0xc8c498, 0.5, 0.34]], wet: true,
    build(L, w) {
      const { E, r, sx, b } = L, T = tones(w), R0 = r(7.2, 8.4), cx = -abs(sx) * 0.5 - r(2.4, 4), cz = E - R0 - r(8.6, 9.8), walls = free(L);
      dusty(L);
      cliff(L, w, walls[0], -E + 2.6, r(8, 13), E - 5.4, { h: 3, up: 1.4 }); if (walls[1]) cliff(L, w, walls[1], -2, E - 6, E - 5, { h: 2.4, up: 1.4 });
      const [px, pz] = L.pond(cx, cz, R0, { hex: T.water, pier: 1, reeds: 0.25, stones: 1, deep: 1.6 });
      L.path([[sx, E + 8], [sx, E - 4], [cx + R0 + 3.6, cz + 6], [cx + R0 + 3.2, cz - 2], [cx + 4, cz - R0 - 3], [r(-10, 0), -E - 8]], 2.8, { ch: 2 });
      // The excavator went down with the water up to its cab.
      L.at(cx - 1.4, cz - 1.6, r(0, 6), -1.7).on({ dark: 0.7 }, () => digger(b));
      // A pump on the jetty, its pipes run up to the wall.
      L.at(px + 1.4, pz + 0.2, 0.2).shade(1.4, 1.8, 0.5).box("*metal", 0x4a5054, 0, 0, 0, 1.1, 0.2, 1.7).soft("*plain", 0xb8862c, 0, 0.2, -0.1, 0.9, 0.75, 1.1, 0.06).cyl("*metal", 0x7a8488, 0, 0.35, 0.72, 0.26, 0.4, 12, 0.26, P / 2).rod("*metal", 0x8a9294, 0, 0.55, 0.6, -2.8, 0.36, 0.4, 0.09, 8).rod("*metal", 0x8a9294, -2.8, 0.36, 0.4, -4.4, -0.4, 0.3, 0.09, 8); L.box(px + 1.4, pz + 0.2, 0.6, 0.95, 0.2);
      L.at(px + 4.6, pz - 4.4, 0.3).on({ dark: 0.84 }, () => pipes(b)); L.box(px + 4.6, pz - 4.4, 1.2, 1.25, 0.3); L.keep(px + 4.6, pz - 4.4, 2);
      post(L, px + 2.2, pz + 2.8); post(L, cx + 3, cz - R0 - 2);
      times(3, (i) => mound(L, 9 + i * 3.4, 6 - i * 5 + wob(2), r(1.5, 2.2), r(0.9, 1.4), i % 2 ? T.heap : T.dirt, i % 2 ? "gravel" : "dirt"));
      L.veins = veins(L, [[cx, cz, R0 + 0.6]]); L.trees = edges(L);
      L.nook(px + 2.6, pz - 1.6); L.nook(13, -10); L.nook(-4, E - 8);
      L.site = { x: 6, z: E - 9 };
    },
  }),
  // Heaps of what nobody wanted, a belt that carried it up, and a lorry as high as a house.
  heaps: GROUND({
    build(L, w) {
      const { E, r, sx, b } = L, T = tones(w), s = r() < 0.5 ? -1 : 1, walls = free(L);
      dusty(L);
      cliff(L, w, walls[0], r(-14, -8), E - 3, E - 5.4, { h: 2.4, up: 1.4 });
      L.path([[sx, E + 8], [sx, E - 4], [s * 2, 6], [-s * 1, -4], [r(-6, 6), -E - 8]], 3.4, { ch: 2 }); L.path([[s * 1, 4], [s * 12, 1], [s * (E + 8), r(-6, 6)]], 2.6, { ch: 2 });
      // The belt goes up to the highest heap.
      const cx = -s * 5 + sx * 0.5, cz = E - 9.6, t = P + s * 0.16, len = 12.6;
      L.at(cx, cz, t).on({ dark: 0.8 }, () => conveyor(b)); L.box(cx, cz, 1.25, 1.25, t, { h: 3.2 });
      const p = (u) => [cx + sin(t) * u, cz + cos(t) * u]; for (const u of [0.3, 0.62, 0.92]) { const [x, z] = p(u * len * cos(0.38)); L.box(x, z - 0.1, 0.9, 0.3, t, { h: 2 }); }
      const [hx, hz] = p(14.2); mound(L, hx, hz, 3.8, 3.1, T.heap); mound(L, hx - s * 4.8, hz + 5.4, 2.7, 1.9, T.dirt, "dirt"); mound(L, s * 9.4, -6.6, 3.2, 2.4, w.zone === 10 ? 0x6c6a6c : 0xb08468, "dirt"); mound(L, s * 14.6, -11, 2.4, 1.7, T.heap); mound(L, s * 11.6, 8.4, 2.2, 1.5, T.dirt, "dirt");
      const tx = s * 6.8 + sx * 0.5, tz = E - 4.6 + r(-0.6, 0.6), tt = s * 1.9; L.at(tx, tz - 4.4, tt).on({ dark: 0.8 }, () => truck(b)); L.box(tx, tz - 4.4, 1.75, 3, tt, { tall: true, h: 3 }); L.keep(tx, tz - 4.4, 3.8);
      L.at(-s * 12, -1, 0).on({ dark: 0.8 }, () => { tyre(b, 0, 0.33, 0); tyre(b, 0.15, 0.98, 0.1, 0.04, 0.05, 0.98); }); L.round(-s * 12, -1, 1);
      post(L, s * 3.6, 7.4); post(L, -s * 3.4, -5.4);
      L.veins = veins(L, [[hx, hz, 3.8], [s * 9.4, -6.6, 3.2]]); L.trees = edges(L);
      L.nook(tx + s * 3.4, tz); L.nook(cx - s * 2.6, cz + 1); L.nook(-s * 9, -13);
      L.site = { x: 0, z: E - 9 };
    },
  }),
  // The tower over the shaft: two wheels against the sky. The cage hangs somewhere far below.
  tower: GROUND({
    slab: ["paving", 0xb0aca2],
    build(L, w) {
      const { E, r, sx, b, W } = L, T = tones(w), s = r() < 0.5 ? -1 : 1, walls = free(L), hx = sx * 0.5 + s * r(1, 3), hz = E - r(13.6, 15);
      dusty(L);
      cliff(L, w, walls[0], -E + 3, r(2, 8), E - 5.4, { h: 2.6, up: 1.6 });
      L.paint.area(0, ...L.rect(hx - 5.4, hz - 5, hx + 5.4, hz + 5), 0.9);
      L.path([[sx, E + 8], [sx, E - 4], [hx - s * 7, 8], [hx - s * 7.4, -4], [r(-6, 6), -E - 8]], 2.8, { ch: 2 }); L.path([[hx - s * 6, 8], [hx, hz + 7], [E + 8, r(4, 9)]], 2, { ch: 2 });
      headframe(L, hx, hz, 0);
      // The house of the winch: from its wall two ropes go up to the wheels.
      const wx = hx + s * 9.4, wz = hz; shed(L, wx, wz, 4.4, 5.4, 0xb8806c);
      const top = [[-0.35, 9.6], [0.35, 9.6]]; for (const [u, y] of top) { const [X1, Z1] = L.to(hx, hz + u), [X2, Z2] = L.to(wx - s * 2.2, hz + u); b.at(0, 0).on({ tall: true }, () => b.rod("*metal", 0x3a3e40, X1, y + 0.7, Z1, X2, 2.2, Z2, 0.028, 4)); }
      shed(L, hx - s * 1.6, hz - 9.4, 5, 3.6, 0x8c9a94, true);
      // Tubs in front of the shaft, a bin for the ore, a wall of sacks.
      L.at(hx, 0).on({ dark: 0.85 }, () => b.frame(0, 0, 0, 0, 0, 0, () => 0)); const a = [L.to(hx, hz + 2.2), L.to(hx, hz + 8.4)];
      L.at(hx, hz + 5.3, 0).on({ dark: 0.85 }, () => rails(b, -3.1, 3.1)); L.at(hx, hz + 4.4).on({ dark: 0.82 }, () => cart(b, [0x504e58, 0x44424a, 0x5c5a64])); L.box(hx, hz + 4.4, 0.62, 0.95, 0, { h: 1.2 }); L.at(hx - s * 2, hz + 7.4, 1.2).on({ dark: 0.82 }, () => cart(b, w.zone === 10 ? [0xc8b850, 0xd8c858] : [0xb87848, 0xc88a58])); L.box(hx - s * 2, hz + 7.4, 0.62, 0.95, 1.2, { h: 1.2 });
      mound(L, hx - s * 11.4, hz - 1.4, 2.6, 1.8, T.heap); mound(L, hx - s * 12.6, hz + 5, 1.9, 1.2, w.zone === 10 ? 0x58565a : 0xa87450, "dirt");
      post(L, hx - s * 5.6, hz + 5.4); post(L, hx + s * 5.4, hz - 5.2); post(L, hx + s * 6.2, hz + 6);
      L.veins = veins(L, [[hx - s * 11.4, hz - 1.4, 2.6]]); L.trees = edges(L);
      L.nook(hx + s * 4.6, hz + 3.6); L.nook(hx - s * 5, hz - 8.6); L.nook(wx, wz + 5);
      L.site = { x: 0, z: E - 9 };
    },
  }),
  // A road blasted through the rock. On both sides it is steep, and what comes along it can be seen from above.
  canyon: GROUND({
    build(L, w) {
      const { E, r, sx, b, W } = L, T = tones(w), walls = free(L), north = walls[0] === "n", d = L.q ? r(7.4, 8.6) - L.to(...L.start)[north ? 1 : 0] : r(-7.4, -5.6);
      dusty(L);
      const hi = cliff(L, w, walls[0], -E + 2.4, E - 2.4, d, { h: 3.4, up: 2, bay: 0.8 });
      // The road lies along the foot of the wall, in the world and not on the sheet.
      const road = -d + 4.6, pts = north ? [[-E - 10, road + 1], [-10, road], [0, road + 0.6], [10, road], [E + 10, road + 1]] : [[road + 1, -E - 10], [road, -10], [road + 0.6, 0], [road, 10], [road + 1, E + 10]];
      L.path(pts.map((p) => L.back(...p)), 4.4, { ch: 2, soft: 1.4, keep: 2.9 }); L.path(pts.map((p) => L.back(...p)), 2.6, { ch: 0, soft: 1 });
      L.path([[sx, E + 8], [sx, E - 5], ...(L.q ? [[sx * 0.4, 6]] : []), L.back(...(north ? [r(-6, 6), road + 3] : [road + 3, r(-6, 6)]))], 2.6, { ch: 2 });
      // On the other side a bank of rubble with gaps, and behind it what they used for blasting.
      const at = (u, v) => L.back(...(north ? [u, v] : [v, u]));
      for (let u = -E + 5; u < E - 4; u += 3.1) { if (abs(u) < 3 || rand() < 0.26) continue; const [x, z] = at(u + wob(1), road + 5 + wob(1)); L.boulder(x, z, r(1.3, 2.4), { hex: pick(T.stones), moss: T.dust }); }
      const [gx, gz] = at(r(8, 11) * (r() < 0.5 ? -1 : 1), road + 8.6); drill(L, gx, gz, r(0, 6)); L.nook(gx + 2.8, gz + 1);
      const [kx, kz] = at(-gx * 0.6 - 2, road + 9.4); times(3, (i) => { L.at(kx + (i % 2) * 1.2 - 0.6, kz + (i > 1 ? 0.75 : 0), wob(0.2), i === 2 ? 0.44 : 0).box("wood", 0xb8483a, 0, 0, 0, 1, 0.42, 0.6).box("wood", 0x8c3428, 0, 0.36, 0, 1.04, 0.07, 0.64).smear("skull", 0xf0e4d0, 0, 0.06, 0.305, 0.26, 0.26, 0, 0.9); }); L.box(kx, kz + 0.2, 1.1, 0.7); L.nook(kx + 2.2, kz + 1.4);
      L.raw(warning, sx + (sx > 0 ? -2.8 : 2.8), E - 6.6, 0.15, "mines");
      const [p1, p2] = [at(-9, road + 3), at(9, road + 3)]; post(L, ...p1); post(L, ...p2);
      L.veins = veins(L); L.trees = (x, z) => { const [X, Z] = L.to(x, z), v = north ? Z : X; return v > road + 9 || v < -d - 7 ? 1 : 0.05; };
      const site = at(0, road + 0.3); L.site = { x: site[0], z: site[1], turn: null, along: north ? "x" : "z", road, north, at };
      if (w.event !== "convoy" && rand() < 0.75) { const [x, z] = at(r(-12, -6), road + 0.4), t = L.q ? 0 : P / 2; W.solids.push({ x: L.to(x, z)[0], z: L.to(x, z)[1], hw: north ? 3 : 1.75, hd: north ? 1.75 : 3, turn: 0, tall: true, h: 3 }); b.at(...L.to(x, z), north ? P / 2 : 0).on({ dark: 0.8 }, () => truck(b)); L.keep(x, z, 3.8); }
    },
  }),
  // Where the goods trains were loaded: a railway under a bunker on legs. The train that left its rails came from here.
  siding: GROUND({
    build(L, w) {
      const { E, r, sx, b } = L, T = tones(w), z0 = E - r(9.8, 11.4), cross = sx + r(-1.5, 1.5), walls = free(L), s = cross > 0 ? -1 : 1;
      dusty(L);
      if (walls.includes("n") && L.q !== 0) cliff(L, w, "w", -E + 4, -4, E - 5, { h: 2.4, up: 1.4 }); else cliff(L, w, walls[0], -E + 3, r(2, 9), E - 5.2, { h: 2.8, up: 1.8 });
      L.track(z0, -E - 10, E + 10);
      L.path([[sx, E + 8], [sx, E - 4], [cross, z0 + 3], [cross, z0 - 3], [r(-6, 6), -9], [r(-7, 7), -E - 8]], 2.6, { ch: 2 });
      const cx = -s * -1 * r(9, 12), cz = z0 - 7.4;
      // Where a train lies across everything there is no room for the bunker.
      if (w.event === "train") { mound(L, cx, cz - 2, 3, 2.2, T.heap); mound(L, cx + 6, cz + 1, 2.2, 1.4, T.dirt, "dirt"); } else { L.at(cx, cz).on({ dark: 0.8, tall: true }, () => crusher(b)); both((p) => both((q) => L.box(cx + p * 2, cz + q * 2, 0.4, 0.4, 0, { tall: true, h: 4 }))); L.round(cx, cz, 1.7, { h: 1 }); L.box(cx + (L.m > 0 ? 6 : 6), cz - 0.4, 0.7, 0.9); L.round(cx + 10.4, cz - 0.4, 3); L.keep(cx + 8, cz, 5.4); L.keep(cx, cz, 3.4); }
      mound(L, -s * -1 * -10, z0 - 6.4, 2.7, 1.9, w.zone === 10 ? 0x58565a : 0xa87450, "dirt"); mound(L, s * 13, z0 + 7, 2.2, 1.4, T.heap);
      post(L, cross + s * 2.6, z0 + 3); post(L, cross - s * 6, z0 - 3.4);
      L.veins = veins(L, [[-s * -1 * -10, z0 - 6.4, 2.7]]); L.trees = (x, z) => (max(abs(x), abs(z)) > E * 0.62 && abs(z - z0) > 3 ? 1 : 0.04); L.small = (x, z) => (abs(z - z0) < 1.8 ? 0 : 1);
      L.site = { x: 0, z: z0, cross };
      L.nook(cross + s * 4, z0 - 4); L.nook(-cross, z0 + 4); L.nook(cx - 4, cz - 3);
    },
  }),
};

// ---------- what stands there ----------
// Legs that lean against each other, and two wheels on top with the ropes over them.
function headframe(L, x, z) {
  const { b } = L, C = 0x9c5a44, D = 0x7c4a3a, H = 10;
  L.at(x, z).shade(5, 5, 0.45).box("concrete", 0xb8b4aa, 0, 0, 0, 3.6, 0.3, 3.6).box("plain", 0x0b0b0c, 0, 0.3, 0, 2.2, 0.01, 2.2);
  both((s) => b.box("*metal", 0xc8a040, s * 1.2, 0.3, 0, 0.08, 1, 2.4).box("*metal", 0xc8a040, 0, 0.3, s * -1.2, 2.4, 1, 0.08)); times(5, (i) => b.box("*metal", 0x8a8478, -0.88 + i * 0.44, 0.3, 1.2, 0.05, 1.5, 0.05)); b.box("*metal", 0x8a8478, 0, 1.75, 1.2, 2, 0.07, 0.07).box("*metal", 0x8a8478, 0, 0.9, 1.2, 2, 0.07, 0.07);
  L.at(x, z).on({ tall: true }, () => {
    const at = (s, q, y) => { const k = 1.6 - y * 0.085; return [s * k, y, q * k]; };
    both((s) => both((q) => b.bar("*metal", C, ...at(s, q, 0), ...at(s, q, H), 0.2)));
    times(5, (i) => { const y = 0.6 + i * 1.95, y2 = min(H, y + 1.95); for (const [p, q, u, v] of [[-1, 1, 1, 1], [1, 1, 1, -1], [1, -1, -1, -1], [-1, -1, -1, 1]]) { b.bar("*metal", D, ...at(p, q, y), ...at(u, v, y2), 0.08).bar("*metal", D, ...at(p, q, y2), ...at(u, v, y), 0.08).bar("*metal", C, ...at(p, q, y2), ...at(u, v, y2), 0.1); } });
    // The long legs that take the pull of the winch.
    both((s) => b.bar("*metal", C, 5, 0, s * 1.7, 0.7, H - 0.3, s * 0.6, 0.22)); times(4, (i) => { const t = (i + 0.5) / 4, X = 5 - 4.3 * t, Y = (H - 0.3) * t, w2 = 1.7 - 1.1 * t; b.bar("*metal", D, X, Y, -w2, X, Y, w2, 0.1); });
    b.box("plank", 0x9a8a78, 0, H, 0, 2.2, 0.12, 2.6); both((s) => { b.box("*metal", C, -0.9, H + 0.1, s * 0.75, 0.12, 1.3, 0.12).box("*metal", C, 0.9, H + 0.1, s * 0.75, 0.12, 1.3, 0.12); });
    both((s) => { b.ring("*metal", 0x54585a, 0, H + 1.05, s * 0.36, 1, 0.07, P / 2, 0, 0, 26, 6); times(6, (i) => { const a = (i / 6) * P; b.rod("*metal", 0x54585a, cos(a), H + 1.05 + sin(a), s * 0.36, -cos(a), H + 1.05 - sin(a), s * 0.36, 0.028, 4); }); b.cyl("*metal", 0x3a3e40, 0, H + 0.95, s * 0.36, 0.14, 0.2, 10, 0.14, P / 2); b.rod("*metal", 0x3a3e40, -0.98, H + 1, s * 0.36, -0.98 + 0.4, 0.4, s * 0.36, 0.024, 4); });
    b.box("sheet", 0x9aa4a4, 0, H + 2.3, 0, 2.8, 0.08, 2.4, 0, 0, 0.1);
  });
  L.box(x, z, 1.85, 1.85, 0, { h: 1.3 }); both((s) => L.box(x + 5, z + s * 1.7, 0.25, 0.25)); L.keep(x, z, 4.2); L.keep(x + 3.6, z, 2.6);
  if (L.mood?.dark) { L.at(x, z).on({ tall: true }, () => b.ball("!plain", 0xff3a20, 0, H + 2.5, 0, 0.12)); L.glow(x, 3, z + 2, 0xffb868, 22, 11, 0.2); }
}
// A house one cannot enter: brick or tin, a dark window, a door with a lock.
function shed(L, x, z, w, d, hex, tin = false) {
  const { b } = L, m = tin ? "sheet" : "brick", h = tin ? 2.5 : 2.9;
  L.at(x, z).shade(w, d, 0.6).on({ tall: true }, () => {
    b.box(m, hex, 0, 0, 0, w, h, d).box("concrete", 0xa8a49c, 0, 0, 0, w + 0.12, 0.3, d + 0.12).box("sheet", 0xa89080, 0, h + 0.18, 0, w + 0.7, 0.09, d + 0.7, 0, 0, 0.1).box(m, hex, 0, h, 0, w, 0.2, d);
    for (const t of [0, P / 2, P, -P / 2]) b.frame(0, 0, 0, 0, t, 0, () => { const q = (abs(sin(t)) > 0.5 ? w : d) / 2, l = abs(sin(t)) > 0.5 ? d : w; b.box("*plain", rand() < 0.3 && L.mood?.dark ? 0xd89848 : 0x1c2428, l * 0.22, 1.15, q + 0.01, 1, 0.9, 0.02).box("grain", 0xb8a898, l * 0.22, 1.1, q + 0.02, 1.2, 0.08, 0.08).box("grain", 0xb8a898, l * 0.22, 1.56, q + 0.025, 0.06, 0.5, 0.04); if (!t) b.box("metal", 0x6a7276, -l * 0.24, 0.1, q + 0.02, 1, 1.95, 0.05).box("*metal", 0x3a3e40, -l * 0.24 + 0.36, 1, q + 0.06, 0.06, 0.2, 0.05); b.smear("soot", 0xffffff, -l * 0.1, h * 0.4, q + 0.015, l * 0.7, h * 0.6, 0, 0.35); });
  });
  L.box(x, z, w / 2 + 0.05, d / 2 + 0.05, 0, { tall: true, h }); L.keep(x, z, max(w, d) / 2 + 0.8);
}
// It bored the holes for the charges.
function drill(L, x, z, t) {
  const { b } = L, Y = 0xc8902c;
  L.at(x, z, t).shade(2.2, 3.4, 0.55);
  both((s) => b.soft("*metal", 0x4a4e50, s * 0.8, 0, 0, 0.5, 0.62, 3, 0.2)); b.box("*metal", 0x5a6266, 0, 0.45, 0, 1.3, 0.25, 2.6).soft("*plain", Y, 0, 0.7, -0.6, 1.4, 0.95, 1.5, 0.08).cyl("*metal", 0x3a3e40, 0.4, 1.65, -0.9, 0.07, 0.5, 8);
  b.on({ tall: true }, () => { b.bar("*plain", Y, 0, 0.4, 1.25, 0, 5, 0.9, 0.34, 0.26).rod("*metal", 0x9aa2a4, 0, 0, 1.55, 0, 4.4, 1.2, 0.055, 7).box("*metal", 0x5a6266, 0, 3.6, 1.2, 0.5, 0.6, 0.4).bar("*metal", 0x9aa2a4, 0, 1.2, 0.2, 0, 2.6, 1.05, 0.1); });
  L.box(x, z, 1.1, 1.75, t, { h: 1.7 }); L.keep(x, z, 2.6);
}
export { cliff, mound, post, shed, spill, tones };
