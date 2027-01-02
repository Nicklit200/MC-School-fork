// The sheet a wood or a mine is laid out on, and the tools for it: ways, water, clefts, rails, and in the end everything that
// grows, walks and lies about. On the sheet he always comes in at the bottom and goes up; to() turns it into the world by a
// quarter or two and mirrors it, so that one idea gives eight places. Numbers come from the seed, so the sheet is always the same.
import * as T from "three";
import { rand, apart } from "./dice.js";
import { kit, bush } from "./props.js";
import { waterMat } from "./places.js";
import { random } from "./loot.js";
import { LIE, lies } from "./wheels.js";
import { boulder, mushrooms, sapling, windfall } from "./woodprops.js";
import { rock, weed } from "./roadside/quarry.js";

const P = Math.PI, { pick, wob } = kit, { sin, cos, hypot, abs, max, min, floor, ceil, round, atan2 } = Math;
const times = (n, draw) => { for (let i = 0; i < n; i++) draw(i, i / max(1, n - 1)); }, both = (draw) => { draw(-1); draw(1); };
const QUARTER = [[1, 0], [0, 1], [-1, 0], [0, -1]], CELL = 0.5, BODY = 0.34;
// From which side he comes: from below most often, that is where one sees farthest.
const SIDES = [0, 0, 0, 1, 1, 3, 3, 2];
// How much room everything needs, measured from its middle, and what a hand has to reach.
const BIG = { tree: 0.44, birch: 0.36, oak: 0.6, maple: 0.5, rock: 0.95, ore: 0.9, copper: 0.9, coal: 0.9, lead: 0.9, sulfur: 0.9, titan: 0.9, crate: 0.6 }, WIDE = { tree: 2.3, birch: 2.2, oak: 3, maple: 2.7 };

// Between two things he either walks with ease or there is no gap at all: closer than SHUT it is one piece, and nothing may lie between
// that and EASY. HALF: how far what grows or lies there reaches from its middle at most. severRoom.test.ts measures all of it.
const SHUT = 0.1, EASY = 0.97, HALF = { tree: 0.4, birch: 0.33, oak: 0.56, maple: 0.47, rock: 0.99, ore: 0.75, copper: 0.82, coal: 0.87, lead: 0.94, sulfur: 0.88, titan: 0.94, crate: 0.51 };

// The sheet before anything stands on it. sx: where he comes in, metres from the middle of the lower edge.
export function lay(w, E) {
  const dice = random(w.seed), q = SIDES[floor(dice() * SIDES.length)], m = dice() < 0.5 ? -1 : 1, [c, s] = QUARTER[q], sx = dice() * 11 - 5.5;
  const to = (x, z) => [m * x * c + z * s, -m * x * s + z * c], back = (X, Z) => [m * (X * c - Z * s), X * s + Z * c];
  const sheet = { E, sx, q, m, to, back, turn: (t = 0) => (q * P) / 2 + m * t, way: (x, z) => to(x, z), open: (W, paint, wood, state, mood) => open(sheet, W, paint, wood, state, mood) };
  return sheet;
}

// A smooth line through points, the same one as the brush draws: [x, z, where it goes].
export function line(pts, step = 0.8) {
  const out = [], add = (p, c, q) => { const n = max(1, ceil(hypot(q[0] - p[0], q[1] - p[1]) / step)); for (let i = 0; i < n; i++) { const t = i / n, u = 1 - t; out.push([u * u * p[0] + 2 * u * t * c[0] + t * t * q[0], u * u * p[1] + 2 * u * t * c[1] + t * t * q[1]]); } };
  let at = pts[0];
  for (let i = 1; i < pts.length - 1; i++) { const q = [(pts[i][0] + pts[i + 1][0]) / 2, (pts[i][1] + pts[i + 1][1]) / 2]; add(at, pts[i], q); at = q; }
  const end = pts.at(-1); add(at, [(at[0] + end[0]) / 2, (at[1] + end[1]) / 2], end); out.push([...end]);
  out.forEach((p, i) => { const a = out[max(0, i - 1)], b = out[min(out.length - 1, i + 1)]; p.push(atan2(b[0] - a[0], b[1] - a[1])); });
  return out;
}

function open(sheet, W, paint, w, s, mood = {}) {
  const { E, sx, to, turn } = sheet, b = W.batch, dice = random(w.seed ^ 0x5a5a5a), r = (a = 0, c = 1) => a + dice() * (c - a);
  const ways = [], kept = [], nooks = [], placed = [], start = [sx, E - 2.6], wild = (W.wild = { smokes: [], mood });
  const L = {
    ...sheet, W, b, paint, r, line, mood, trees: () => 1, small: () => 1, veins: null, site: null, stage: null, start,
    // ---------- drawing ----------
    at(x, z, t = 0, y = 0, k = 1) { const [X, Z] = to(x, z); return b.at(X, Z, turn(t), y, k); },
    on: (o, draw) => b.on(o, draw),
    // The turn on the sheet for something that shall look at the camera. And how far a direction on the sheet points to it.
    front: sheet.m * (0.62 - (sheet.q * P) / 2), toward(x, z) { const [X, Z] = to(x, z); return (X * 0.58 + Z * 0.81) / (hypot(x, z) || 1); },
    // Drawings that count metres along a road: they take the way as minus z.
    raw(draw, x, z, t = 0, ...more) { const [X, Z] = to(x, z); draw(b, X, -Z, turn(t), ...more); },
    put(name, x, z, t = 0, o = {}) { const [X, Z] = to(x, z); W.put(name, X, Z, turn(t), o); },
    // Somebody can sit here, on something that is drawn elsewhere.
    seat(name, x, z, t = 0, o = {}) { W.seat(name, ...to(x, z), turn(t), o); },
    rect(x0, z0, x1, z1) { const [a, c] = to(x0, z0), [d, e] = to(x1, z1); return [min(a, d), min(c, e), max(a, d), max(c, e)]; },
    floor(x0, z0, x1, z1, y, wood = true) { W.floor(...this.rect(x0, z0, x1, z1), y, wood); },
    strip([x0, z0, x1, z1], a) { paint.area(2, ...this.rect(x0, z0, x1, z1), a); },
    fence(x0, z0, x1, z1, type, o) { const [a, c] = to(x0, z0), [d, e] = to(x1, z1); W.fence(a, c, d, e, type, o); },
    bush(x, z, o) { if (this.free(x, z, 0.4)) W.bush(...to(x, z), o); },
    glow(x, y, z, hex, power, far, flicker = 0) { const [X, Z] = to(x, z); return W.lamp(X, y, Z, hex, power, far, flicker); },
    // A lantern on its stick, only when it is dark enough for it.
    lamp(x, z, y = 1.5) {
      if (!wild.mood?.dark) return;
      this.at(x, z).rod("bark", 0xc0a088, 0, 0, 0, 0.03, y + 0.1, 0, 0.045, 6).bar("*metal", 0x4a4e50, 0, y + 0.06, 0, 0.26, y + 0.06, 0, 0.025).frame(0.26, y - 0.24, 0, 0, 0, 0, () => W.draw("lantern", b));
      this.glow(x + 0.3, y, z + 0.3, 0xffb060, 14, 8.5, 0.25);
    },
    smoke(x, z, k = 1, dark = false, y = 0.3) { const [X, Z] = to(x, z); wild.smokes.push({ x: X, y, z: Z, k, dark }); },
    // ---------- what stops somebody ----------
    box(x, z, hw, hd, t = 0, o = {}) { const [X, Z] = to(x, z); W.solids.push({ x: X, z: Z, hw, hd, turn: turn(t), h: 0.9, ...o }); },
    round(x, z, q, o = {}) { const [X, Z] = to(x, z); W.solids.push({ x: X, z: Z, hw: q, hd: q, turn: 0, h: 1.2, ...o, round: q, test: (a, c, e) => hypot(a - X, c - Z) < q + e }); },
    // ---------- ways ----------
    // keep: so far from its middle nothing big grows.
    path(pts, wide, { ch = 2, soft = 1, keep = wide / 2 + 0.5 } = {}) { paint.road(ch, pts.map((p) => to(...p)), wide, soft); ways.push({ list: line(pts, 0.9), r: keep }); },
    clear: (x, z, q = 0) => !ways.some((v) => v.list.some((p) => hypot(p[0] - x, p[1] - z) < v.r + q)),
    keep(x, z, q) { kept.push([x, z, q]); },
    nook(x, z, sure = 0) { nooks.push([x, z, sure]); },
    // Here they have sat and lain: so far from its middle nothing grows at all, and no stone and no branch lies about.
    tread(x, z, q) { const [X, Z] = to(x, z); W.trod.push({ x: X, z: Z, r: q }); },
    free: (x, z, q) => { const [X, Z] = to(x, z); return abs(x) < E - 0.4 && abs(z) < E - 0.4 && !kept.some((k) => hypot(k[0] - x, k[1] - z) < k[2] + q) && !placed.some((k) => hypot(k[0] - x, k[1] - z) < k[2] + q) && !W.solids.some((o) => gapTo(o, X, Z) < q) && !W.walls.some((o) => gapTo(o, X, Z) < q); },
    // ---------- cuts in the ground ----------
    hole(pts) { paint.cut(pts.map((p) => to(...p))); },
    // Something that runs through the whole place from side to side: a brook, a cleft, a trench. half: half its width, a number or
    // for every point, gaps: [where on it one can cross, half of that width]. Returns the height of its middle on the sheet for an x.
    cutting(pts, half, gaps, { rim = 0.34, wall = 0, fill = 0.02 } = {}) {
      const mid = line(pts, 0.7), wide = mid.map((p, i) => half * (1 + sin(i * 0.55 + pts[0][1]) * 0.09)), side = (i, k) => [mid[i][0] + cos(mid[i][2]) * k, mid[i][1] - sin(mid[i][2]) * k];
      this.hole([...mid.map((_, i) => side(i, wide[i] + rim)), ...mid.map((_, i) => side(i, -wide[i] - rim)).reverse()]);
      // A crossing is as wide as it says: the line gets a point of its own where each of them begins and ends.
      const open2 = (p) => gaps.some(([x, q]) => abs(p[0] - x) < q - 1e-6), edge = mid.flatMap((p, i) => { const n = mid[i + 1], cuts = n ? gaps.flatMap(([x, q]) => [x - q, x + q]).filter((v) => (v - p[0]) * (v - n[0]) < 0).sort((u, v) => abs(u - p[0]) - abs(v - p[0])) : []; return [[p[0], p[1], wide[i]], ...cuts.map((v) => [v, p[1] + ((n[1] - p[1]) * (v - p[0])) / (n[0] - p[0]), wide[i]])]; });
      for (let i = 0; i < edge.length - 1; ) {
        if (open2(edge[i])) { i++; continue; }
        let j = i + 1;
        while (j < edge.length - 1 && j < i + 3 && !open2(edge[j]) && !gaps.some(([x]) => (edge[j - 1][0] - x) * (edge[j][0] - x) < 0)) j++;
        const a = edge[i], c = edge[j], l = hypot(c[0] - a[0], c[1] - a[1]);
        // From one side of a crossing to the other there is nothing.
        if (open2(c) || gaps.some(([x]) => (a[0] - x) * (c[0] - x) < 0)) { i = j; continue; }
        if (abs(a[0]) < E + 2 || abs(c[0]) < E + 2) this.box((a[0] + c[0]) / 2, (a[1] + c[1]) / 2, max(a[2], c[2]) + fill, l / 2 + 0.12, atan2(c[0] - a[0], c[1] - a[1]), { h: 0.05 });
        i = j;
      }
      const run = (x) => { let k = 0; for (let i = 0; i < mid.length; i++) if (abs(mid[i][0] - x) < abs(mid[k][0] - x)) k = i; return mid[k][1]; };
      // Rows of points across it: [how far from its middle in parts of its width, plus so many metres, height].
      const rows = (list) => mid.map((_, i) => list.map(([q, plus, y]) => { const [x, z] = side(i, wide[i] * q + plus), [X, Z] = to(x, z); return [X, y + (wall ? wob(0.06) : 0), Z]; }));
      W.chart.push({ t: "area", hex: wall ? "#5a4a3ac0" : "#4a8a92b0", pts: [...mid.map((_, i) => to(...side(i, wide[i]))), ...mid.map((_, i) => to(...side(i, -wide[i]))).reverse()] });
      return { run, mid, wide, side, rows };
    },
    loft(tile, hex, rows, crease = 0.5) { b.at(0, 0).loft(tile, hex, sheet.m < 0 ? rows : rows.map((q) => [...q].reverse()), { closed: false, caps: false, crease }); },
    stream(pts, half, { gaps = [], hex = 0x182e2a } = {}) {
      const { run, mid, wide, side, rows } = this.cutting(pts, half, gaps), y = -0.24;
      this.loft("dirt", 0x9c8a74, rows([[-1, -0.7, -0.03], [-1, -0.16, -0.06], [-1, 0.12, -0.36], [-0.5, 0, -0.62], [0.5, 0, -0.62], [1, -0.12, -0.36], [1, 0.16, -0.06], [1, 0.7, -0.03]]), 0.3);
      const pos = [], shore = [], deep = [], idx = [], tone = new T.Color(hex), cols = [-1, -0.72, 0, 0.72, 1];
      mid.forEach((_, i) => cols.forEach((k, j) => { const [X, Z] = to(...side(i, (wide[i] + 0.06) * k)); pos.push(X, y, Z); shore.push([1, 0.86, 0.5, 0.86, 1][j]); deep.push(tone.r, tone.g, tone.b); if (i && j) { const p = i * 5 + j; idx.push(p - 6, p - 1, p, p - 6, p, p - 5); } }));
      water(W, pos, shore, deep, idx);
      mid.forEach((p, i) => { if (abs(p[0]) > E) return; both((q) => { if (rand() < 0.42 && !gaps.some(([x, g]) => abs(p[0] - x) < g + 0.4)) { const [x, z] = side(i, q * (wide[i] + 0.12 + rand() * 0.4)); this.stone(x, z, 0.14 + rand() * 0.24, rand() < 0.4 ? -0.14 : -0.03); } if (rand() < 0.34 && !gaps.some(([x, g]) => abs(p[0] - x) < g + 0.5)) { const [x, z] = side(i, q * (wide[i] + 0.3 + rand() * 0.4)); this.at(x, z).on({ vary: 0.2 }, () => b.plant("reed", 0xe0ecd0, 0, 0, 0.6, 0.9 + rand() * 0.5, rand() * 3, 2, 0.5)); } }); });
      return run;
    },
    gorge(pts, half, gaps) {
      const { run, mid, wide, side, rows } = this.cutting(pts, half, gaps, { rim: 0.2, wall: 1, fill: 0.12 });
      for (const q of [-1, 1]) {
        const R = (list) => { const v = rows(list.map(([k, y]) => [q, q * k, y])); return q > 0 ? v.map((o) => o.reverse()) : v; };
        this.loft("dirt", 0x94866e, R([[0.95, -0.03], [0.1, -0.12], [0.02, -0.5]]), 0.4);
        this.loft("rock", 0xb8b0a6, R([[0.02, -0.48], [-0.22, -1.3], [-0.1, -1.5], [-0.42, -2.6], [-0.3, -2.8], [-0.7, -4]]), 0.96);
      }
      this.loft("dirt", 0x3c352e, rows([[-1, 0.62, -3.9], [0, 0, -4.1], [1, -0.62, -3.9]]), 0.4);
      mid.forEach((p, i) => { if (abs(p[0]) > E || i % 2) return; const q = pick([-1, 1]), [x, z] = side(i, q * (wide[i] + 0.4 + rand() * 0.7)); if (!gaps.some(([v, g]) => abs(p[0] - v) < g + 0.8)) { if (rand() < 0.5) this.stone(x, z, 0.2 + rand() * 0.4); else this.at(x, z).plant(pick(["fern", "grass", "hay"]), 0xd0dcb8, 0, 0, 0.7, 0.5, rand() * 3, 2, 0.4); } });
      return run;
    },
    trench(pts, gaps) {
      const { run, mid, side, rows } = this.cutting(pts, 0.62, gaps, { rim: 0.12, wall: 1, fill: 0.1 });
      // Boards hold the earth on both sides, its floor is mud, and the earth that came out of it lies along its edges.
      for (const q of [-1, 1]) { const v = rows([[q, q * 0.14, 0.02], [q, q * 0.1, -1.3]]); this.loft("~plank", 0xa08c74, q > 0 ? v.map((o) => o.reverse()) : v, 0.9); const e = rows([[q, q * 1.15, -0.02], [q, q * 0.7, 0.3], [q, q * 0.25, 0.24], [q, q * 0.12, -0.05]]); this.loft("dirt", 0x9c8a72, q > 0 ? e.map((o) => o.reverse()) : e, 0.4); }
      this.loft("dirt", 0x5c4c3e, rows([[-1, -0.12, -1.25], [1, 0.12, -1.25]]), 0.4);
      mid.forEach((p, i) => { if (abs(p[0]) < E && i % 3 === 0) both((q) => { const [x, z] = side(i, q * 0.66); this.at(x, z).box("wood", 0x8c7864, 0, -1.25, 0, 0.12, 1.36, 0.12); }); });
      for (const [x, q] of gaps) { const z = run(x); this.floor(x - q, z - 1.3, x + q, z + 1.3, 0.14); this.at(x, z).shade(2, 2.4, 0.5); times(5, (i) => b.box("wood", pick([0xb8a084, 0x9c866e]), -q * 0.78 + i * q * 0.39, 0.09, wob(0.1), q * 0.36, 0.07, 2.7, 0, wob(0.03))); both((g) => this.box(x + g * (q + 0.1), z, 0.05, 0.62)); }
      return run;
    },
    // Still water. keep: dry ground inside of it. pier: a jetty that goes out from its right side; returns where it begins.
    pond(x, z, R0, { hex = 0x16302c, reeds = 0.6, stones = 0.6, deep = 0.7, pier = 0, keep = null } = {}) {
      const [X, Z] = to(x, z), p1 = rand() * 6, p2 = rand() * 6, R = (a) => R0 * (1 + 0.13 * sin(2 * a + p1) + 0.07 * sin(3 * a + p2) + 0.03 * sin(5 * a)), n = max(16, round(R0 * 8)), pt = (i, k, plus = 0) => { const a = (i / n) * 2 * P, q = R(a) * k + plus; return [X + cos(a) * q, Z + sin(a) * q]; };
      paint.cut(Array.from({ length: n }, (_, i) => pt(i, 1, 0.16)));
      const ring = (k, plus, y) => Array.from({ length: n }, (_, i) => { const [a, c] = pt(n - 1 - i, k, plus); return [a, y, c]; });
      b.at(0, 0).loft("dirt", 0x8c7c68, [ring(1, 0.75, -0.04), ring(1, 0.1, -0.07), ring(1, -0.2, -0.3), ring(0.6, 0, -deep), ring(0.02, 0, -deep - 0.1)], { closed: true, caps: false, crease: 0.3 });
      W.water(X, Z, (a) => R(a) + 0.02, -0.19, hex);
      W.chart.push({ t: "area", hex: "#4a8a92b0", pts: Array.from({ length: 24 }, (_, i) => { const a = (i / 24) * 2 * P; return [X + cos(a) * R(a), Z + sin(a) * R(a)]; }) });
      // The jetty lies along the sheet, so that it is a box in the world as well.
      const jet = pier ? [x + R0 - 3.4, z - 0.75, x + R0 + 1.6, z + 0.75] : null, J = jet && this.rect(...jet), dry = (a, c, q) => (J && a > J[0] + q * 0.6 && a < J[2] - q * 0.6 && c > J[1] + q * 0.6 && c < J[3] - q * 0.6) || (keep && keep(...sheet.back(a, c), q));
      W.solids.push({ x: X, z: Z, hw: R0 * 1.25, hd: R0 * 1.25, turn: 0, h: 0.05, test: (a, c, q) => !dry(a, c, q) && hypot(a - X, c - Z) < R(atan2(c - Z, a - X)) - 0.1 + q });
      const near = (a, c) => J && a > J[0] - 0.4 && a < J[2] + 0.4 && c > J[1] - 0.4 && c < J[3] + 0.4;
      times(round(R0 * 7), () => { const a = rand() * 2 * P, q = R(a), [u, v] = [X + cos(a) * (q + wob(0.4)), Z + sin(a) * (q + wob(0.4))]; if (near(u, v) || dry(u, v, -0.4)) return; if (rand() < stones) W.rock(u, v, 0.16 + rand() * 0.3); if (rand() < reeds) b.at(X + cos(a) * (q - 0.1 + wob(0.5)), Z + sin(a) * (q - 0.1 + wob(0.5)), 0, -0.1).on({ vary: 0.2 }, () => b.plant("reed", 0xffffff, 0, 0, 0.9, 1.4 + wob(0.5), rand() * 3, 2, 0.6)); });
      if (jet) {
        const l = jet[2] - jet[0]; this.floor(...jet, 0.2); this.at((jet[0] + jet[2]) / 2, z, P / 2).shade(1.4, l, 0.4);
        times(round(l / 0.22), (i, t) => b.box("wood", pick([0xc8b49c, 0xb09a82, 0xd8c4aa]), wob(0.05), 0.15, -l / 2 + t * l, 1.5 + wob(0.08), 0.05, 0.19, 0, wob(0.02)));
        both((q) => { b.box("wood", 0x9a8470, q * 0.6, 0.04, 0, 0.1, 0.12, l); for (const u of [-l * 0.36, 0.2, l * 0.4]) b.cyl("bark", 0xc8b09c, q * 0.74, -0.6, u, 0.085, u < 0 ? 1.4 : 1.1, 8); });
        return [jet[2], z];
      }
      return [x, z];
    },
    // Rails on a bank of stones, along the sheet from x0 to x1.
    track(z, x0, x1) {
      const l = x1 - x0;
      paint.road(0, [to(x0, z), to((x0 + x1) / 2, z), to(x1, z)], 3.6, 0.6);
      this.floor(max(x0, -E - 3), z - 1.35, min(x1, E + 3), z + 1.35, 0.13, false);
      const row = (x, k) => [[-1.9, 0], [-1.3, 0.13], [1.3, 0.13], [1.9, 0]].map(([q, y]) => { const [X, Z] = to(x, z + q * k); return [X, y, Z]; });
      this.loft("gravel", 0xc8c0b4, [row(x0, 1), row(x0 + l / 2, 1), row(x1, 1)], 0.3);
      for (let x = x0 + 0.4; x < x1; x += 0.72) this.at(x + wob(0.05), z).box("wood", pick([0xb09a86, 0x9c8874, 0xa89280]), 0, 0.1, 0, sheet.q % 2 ? 0.24 : 0.24, 0.1, 2.5, 0, wob(0.03));
      for (const q of [-1, 1]) for (let x = x0; x < x1; x += 8) { const x2 = min(x1, x + 8); this.at((x + x2) / 2, z + q * 0.76).box("*metal", 0x9c7a62, 0, 0.19, 0, x2 - x, 0.13, 0.075).box("*metal", 0xc8c4bc, 0, 0.32, 0, x2 - x, 0.012, 0.05); }
      ways.push({ list: line([[x0, z], [0, z], [x1, z]], 0.9), r: 2.2 });
    },
    stone(x, z, k, y = 0) { this.at(x, z, rand() * 6, y); rock(b, 0, -k * 0.2, 0, k * 2, k * 1.3, k * 1.7, { n: 7, hex: pick([0xb4b0aa, 0xa29e98, 0xc0b8ac]), top: pick([0xb8b4a8, 0x9c9c80]) }); },
    boulder(x, z, k, o) { if (!this.free(x, z, k * 0.62) || !this.clear(x, z, k * 0.5) || hypot(x - sx, z - start[1]) < k + 2.4) return false; const h = k * (0.62 + rand() * 0.3), d = k * (0.75 + rand() * 0.3), t = rand() * 6; this.at(x, z, t); boulder(b, k * 1.15, h, d * 1.15, { n: 12 + floor(k * 3), ...o, ...(mood.snow ? { moss: 0xeef4fa } : {}) }); this.round(x, z, k * 0.52, { tall: h > 1.35, h }); return true; },
    // A tree that lies there: turn 0 has its roots at the lower end of the sheet.
    windfall(x, z, t, l = 6.5, q = 0.25) { this.at(x, z, t); windfall(b, l, q, w.zone === 11 ? 0 : 1); this.box(x, z, q + 0.06, l / 2 - 0.2, t); this.keep(x, z, l * 0.32); },
    // Barbed wire between posts that lean.
    wire(x0, z0, x1, z1) {
      const l = hypot(x1 - x0, z1 - z0), n = max(1, round(l / 2.3)), t = atan2(z0 - z1, x1 - x0);
      times(n + 1, (i) => { const u = i / n; this.at(x0 + (x1 - x0) * u, z0 + (z1 - z0) * u).rod("wood", 0xb8a28c, 0, 0, 0, wob(0.14), 1.05, wob(0.14), 0.045, 6); if (i < n) this.at(x0 + ((x1 - x0) * (i + 0.5)) / n, z0 + ((z1 - z0) * (i + 0.5)) / n, t).card("wire", 0xd8d0c4, 0, 0.02, 0, l / n + 0.1, 0.94, 0, { flip: i % 2 > 0 }); });
      this.box((x0 + x1) / 2, (z0 + z1) / 2, l / 2, 0.14, t, { h: 1 });
    },
    // ---------- who is there ----------
    foe(kind, x, z, o = {}) { const [X, Z] = to(x, z); W.foe(kind, X, Z, o); },
    // Is there room for somebody, whatever was meant to be kept free there?
    bare: (x, z, q) => { const [X, Z] = to(x, z); return max(abs(x), abs(z)) < E - 1 && !placed.some((k) => hypot(k[0] - x, k[1] - z) < k[2] + q) && !W.solids.some((v) => gapTo(v, X, Z) < q) && !W.walls.some((v) => gapTo(v, X, Z) < q) && !W.rooms.some((R) => X > R.r[0] && X < R.r[2] && Z > R.r[1] && Z < R.r[3]); },
    // Those who keep watch around a point: each on a free spot of his own.
    guard(list, x, z, q, o = {}) {
      list.forEach((kind, i) => { for (let k = 0; k < 40; k++) { const a = i * 2.4 + k * 0.7 + r(0, 0.5), d = q * (0.75 + (k % 5) * 0.16), u = x + sin(a) * d, v = z + cos(a) * d; if (this.bare(u, v, 0.42) && hypot(u - sx, v - start[1]) > 9) { placed.push([u, v, 0.5]); return this.foe(kind, u, v, { guard: true, ...o }); } } });
    },
    prize(name, x, z, t, o) { this.put(name, x, z, t, { ...o, prize: 1 }); },
    settle(land, look) {
      // In the dark a lamp burns where he comes in, and he sees at once what kind of place it is.
      wedge(L, w);
      if (mood.dark && !look.mine) for (const q of [2.4, -2.8, 3.4]) if (this.bare(sx + q, start[1] - 2.8, 0.3)) { this.lamp(sx + q, start[1] - 2.8, 1.6); break; }
      fill(L, land, look, { ways, kept, nooks, placed, s, w });
    },
  };
  return L;
}

// A sheet of water of any shape, see water() in places.js for a round one.
function water(W, pos, shore, deep, idx) {
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
  g.setAttribute("shore", new T.Float32BufferAttribute(shore, 1));
  g.setAttribute("deep", new T.Float32BufferAttribute(deep, 3));
  g.setAttribute("normal", new T.Float32BufferAttribute(pos.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
  // The sheet may be mirrored: what looks down is turned over.
  const [a, b, c] = idx, at = (i) => [pos[i * 3], pos[i * 3 + 2]], [p, q, r] = [at(a), at(b), at(c)];
  if ((q[0] - p[0]) * (r[1] - p[1]) - (r[0] - p[0]) * (q[1] - p[1]) > 0) for (let i = 0; i < idx.length; i += 3) [idx[i + 1], idx[i + 2]] = [idx[i + 2], idx[i + 1]];
  g.setIndex(idx);
  const m = new T.Mesh(g, waterMat);
  m.receiveShadow = true;
  m.renderOrder = 2;
  W.root.add(m);
}
// How far a point is from the edge of something that stops him.
function gapTo(o, X, Z) {
  if (o.l) return 99;
  if (o.test) { if (o.test(X, Z, 0)) return 0; for (const q of [0.3, 0.6, 1, 1.5, 2.2, 3.2]) if (o.test(X, Z, q)) return q * 0.85; return 99; }
  const c = cos(o.turn || 0), s = sin(o.turn || 0), dx = X - o.x, dz = Z - o.z;
  return hypot(max(0, abs(dx * c - dz * s) - o.hw), max(0, abs(dx * s + dz * c) - o.hd));
}

// Where two things leave a gap in which he would only get stuck a few stones lie, as if they had rolled there. Not in a house, not where
// one goes in, and never across a brook or a trench: there it is a ford.
function wedge(L, w) {
  const { W, back } = L, list = [...W.solids.filter((o) => !o.l && !o.pass), ...W.walls.filter((o) => !o.l)], size = new Map(), much = (o) => size.get(o) ?? (size.set(o, Math.sqrt(o.hw * o.hw + o.hd * o.hd)), size.get(o)), ditch = (o) => o.h === 0.05;
  // How far a point is from it, as exactly as it can be asked.
  const gap = (o, x, z) => { if (o.round) return max(0, Math.sqrt((x - o.x) * (x - o.x) + (z - o.z) * (z - o.z)) - o.round); if (!o.test) return gapTo(o, x, z); if (!o.test(x, z, EASY)) return 9; let a = 0, c = EASY; for (let i = 0; i < 7; i++) { const m = (a + c) / 2; if (o.test(x, z, m)) c = m; else a = m; } return c; };
  const rim = (o) => {
    if (o.round) return Array.from({ length: 16 }, (_, i) => [o.x + cos(i * P / 8) * o.round, o.z + sin(i * P / 8) * o.round]);
    if (o.test) return Array.from({ length: 40 }, (_, i) => { const a = i * P / 20; let q = much(o) + 0.2; while (q > 0 && !o.test(o.x + cos(a) * q, o.z + sin(a) * q, 0)) q -= 0.1; return [o.x + cos(a) * q, o.z + sin(a) * q]; });
    const c = cos(o.turn || 0), s = sin(o.turn || 0), out = [], side = (x0, z0, x1, z1) => { const n = max(1, ceil(hypot(x1 - x0, z1 - z0) / 0.3)); for (let i = 0; i < n; i++) { const u = x0 + ((x1 - x0) * i) / n, v = z0 + ((z1 - z0) * i) / n; out.push([o.x + u * c + v * s, o.z - u * s + v * c]); } };
    side(-o.hw, -o.hd, o.hw, -o.hd); side(o.hw, -o.hd, o.hw, o.hd); side(o.hw, o.hd, -o.hw, o.hd); side(-o.hw, o.hd, -o.hw, -o.hd);
    return out;
  };
  const rims = new Map(), of = (o) => rims.get(o) || (rims.set(o, rim(o)), rims.get(o)), laid = [];
  const drop = (X, Z, r) => { const [x, z] = back(X, Z); laid.push([X, Z, r]); apart((w.seed % 9973) + 31 + laid.length, () => L.stone(x, z, r * 1.12)); L.round(x, z, r, { h: 0.6 }); list.push(W.solids.at(-1)); };
  // A stone may come to lie too close to something else: then there is another one between them.
  const close = (from) => { for (let turn = 0; turn < 9 && from < list.length; turn++) {
    const all = list.length;
    for (let i = 0; i < all; i++) for (let j = max(i + 1, from); j < all; j++) {
      const a = list[i], c = list[j], dx = a.x - c.x, dz = a.z - c.z, A = much(a) + EASY, C = much(c) + EASY;
      if (dx * dx + dz * dz > (A + C) * (A + C) || (ditch(a) && ditch(c)) || (a.line && a.line === c.line) || (!c.test && gapTo(c, a.x, a.z) > A) || (!a.test && gapTo(a, c.x, c.z) > C)) continue;
      // Most of them touch or are far enough apart: only what is neither is looked at closely.
      const ways = []; let least = 9;
      for (const [p, q, R] of [[a, c, C], [c, a, A]]) for (const [x, z] of of(p)) {
        if (least <= SHUT) break;
        if ((x - q.x) * (x - q.x) + (z - q.z) * (z - q.z) > R * R) continue;
        const d = gap(q, x, z); if (d < least) least = d; if (d < EASY) ways.push([d, x, z, q]);
      }
      if (least <= SHUT || least >= EASY) continue;
      ways.sort((p, q) => p[0] - q[0]);
      for (const [d, x, z, o] of ways) {
        if (d > least + 0.04) break;
        // Half way from the one to the other.
        const e = 0.02, u = gap(o, x + e, z) - gap(o, x - e, z), v = gap(o, x, z + e) - gap(o, x, z - e), n = hypot(u, v) || 1, X = x - (u / n) * d / 2, Z = z - (v / n) * d / 2;
        // It never comes through a wall.
        const r = min(d / 2 + 0.05, ...W.rooms.filter((R) => !R.l).map((R) => hypot(max(0, R.r[0] - X, X - R.r[2]), max(0, R.r[1] - Z, Z - R.r[3])) + 0.1));
        if (laid.some((q) => hypot(q[0] - X, q[1] - Z) < q[2]) || W.roomAt(X, Z, 0) || W.doors.some((q) => !q.l && hypot(q.x - X, q.z - Z) < 1.3)) continue;
        // Something else lies between them, the wall of a wagon for example.
        if (list.some((q) => { if (q !== a && q !== c && hypot(q.x - X, q.z - Z) < much(q) + d) for (let k = 0.1; k < 1; k += 0.1) if (q.test ? q.test(x - (u / n) * d * k, z - (v / n) * d * k, 0) : gapTo(q, x - (u / n) * d * k, z - (v / n) * d * k) === 0) return true; return false; })) continue;
        drop(X, Z, r);
      }
    }
    from = all;
  } };
  close(0);
  if (!laid.length) return;
  // What is shut in by them now fills up as well: no corner he can look into and never get to. In quarters of a metre, for a body like his.
  const E = L.E + 0.5, N = ceil(E * 8), at = (i) => -E + (i + 0.5) / 4, cell = (v) => max(0, min(N - 1, floor((v + E) * 4))), free = new Float32Array(N * N).fill(1), near = (o) => { const q = much(o) + 1.3; for (let j = cell(o.z - q); j <= cell(o.z + q); j++) for (let i = cell(o.x - q); i <= cell(o.x + q); i++) { const n = j * N + i; if (free[n] > 0) free[n] = min(free[n], gap(o, at(i), at(j)) - 0.25); } };
  for (const o of list) near(o);
  const seen = new Uint8Array(N * N), flood = (n) => { const out = [], go = [n]; while (go.length) { const c = go.pop(), x = c % N; if (seen[c] || free[c] <= 0) continue; seen[c] = 1; out.push(c); if (x) go.push(c - 1); if (x < N - 1) go.push(c + 1); if (c >= N) go.push(c - N); if (c < N * N - N) go.push(c + N); } return out; };
  const [S0, S1] = L.to(...L.start), before = list.length;
  flood(cell(S1) * N + cell(S0));
  for (let n = 0; n < N * N; n++) if (!seen[n] && free[n] > 0) {
    let shut = flood(n);
    // What lies behind a wall of rock, towards the border, is none of his business.
    if (shut.length > 120 || W.roomAt(at(n % N), at(floor(n / N)), 0) || shut.some((c) => max(abs(at(c % N)), abs(at(floor(c / N)))) > L.E - 0.8)) continue;
    for (let k = 0; k < 9 && shut.length; k++) { const c = shut.reduce((p, q) => (free[q] > free[p] ? q : p)); drop(at(c % N), at(floor(c / N)), min(0.9, free[c] + 0.3)); near(W.solids.at(-1)); shut = shut.filter((q) => free[q] > 0); }
  }
  close(before);
}

// ---------- what grows, who walks about, where the boxes lie ----------
function fill(L, land, { mine, dark, snow }, { kept, nooks, placed, s, w }) {
  const { W, E, b, r, sx, start, to, back } = L, N = ceil(((E + 1) * 2) / CELL), half = E + 1, room = new Float32Array(N * N).fill(9), open = new Uint8Array(N * N), mid = (i) => -half + (i + 0.5) * CELL, cell = (v) => max(0, min(N - 1, floor((v + half) / CELL)));
  // How much room there is around every half metre, once for all things together.
  const shut = [...W.solids.filter((o) => !o.l), ...W.walls.filter((o) => !o.l), ...W.doors.map((d) => { const along = abs(cos(d.turn)) > 0.5; return { x: d.x, z: d.z, hw: along ? d.w / 2 : 0.09, hd: along ? 0.09 : d.w / 2 }; })];
  for (const o of shut) {
    const q = hypot(o.hw, o.hd) + 3.2;
    for (let j = cell(o.z - q); j <= cell(o.z + q); j++) for (let i = cell(o.x - q); i <= cell(o.x + q); i++) { const n = j * N + i; if (room[n] > 0) room[n] = min(room[n], gapTo(o, mid(i), mid(j))); }
  }
  // Where he can walk to from the way in.
  const [S0, S1] = to(...start), todo = [cell(S1) * N + cell(S0)];
  open[todo[0]] = 1;
  while (todo.length) { const c = todo.pop(), x = c % N; for (const n of [x && c - 1, x < N - 1 && c + 1, c - N, c + N]) if (n > 0 && n < N * N && !open[n] && room[n] >= BODY) { open[n] = 1; todo.push(n); } }
  const look = (x, z) => { const [X, Z] = to(x, z); return cell(Z) * N + cell(X); }, there = (x, z, q) => { const n = look(x, z); return !!open[n] && room[n] >= q; };
  const far = (x, z, q) => hypot(x - start[0], z - start[1]) > q, apart2 = (x, z, q) => !placed.some((k) => hypot(k[0] - x, k[1] - z) < k[2] + q) && !kept.some((k) => hypot(k[0] - x, k[1] - z) < k[2] + q * 0.6);
  const node = (t, x, z, q) => { placed.push([x, z, q]); const [X, Z] = to(x, z); W.node(t, X, Z); };
  const anywhere = (m = 1.2) => [r(-E + m, E - m), r(-E + m, E - m)];
  // What he came on needs its room beside him, and so does the box at the path on his first trip.
  placed.push([sx, start[1], 2], [sx + 1.9, start[1] + 0.5, 1.5]);
  // The box stands beside him, wherever there is room for it: he may come back for it when a train lies there.
  const gift = [[-2.3, -2], [-2.6, -4], [2.4, -3.8], [-3.6, -0.6], [3, -5.6]].map(([x, z]) => [sx + x, start[1] + z]).find((p) => there(...p, 0.75)) || [sx - 2.3, start[1] - 2];
  if (w.zone === 1) { placed.push([...gift, 0.8]); W.gift = to(...gift); }

  // A part of the motorcycle or of the car that lies in this kind of place. Its spot is always the same, whether it is still
  // there or not, so nothing else moves when he takes it.
  for (const k of Object.keys(LIE).filter((v) => LIE[v].zone === w.zone)) {
    // Where somebody has crashed they lie beside his motorcycle, see eventprops.js.
    let at = L.partSpots?.find((p) => there(...p, 0.7) && !placed.some((q) => hypot(q[0] - p[0], q[1] - p[1]) < q[2] + 0.6)) || null;
    for (let i = 0; i < 400 && !at; i++) { const [x, z] = anywhere(3.4); if (far(x, z, i < 300 ? 15 : 9) && there(x, z, i < 250 ? 1.7 : 1.1) && apart2(x, z, 1.6) && L.clear(x, z, 0.4)) at = [x, z]; }
    if (!at) continue;
    placed.push([...at, 1.5]);
    if (lies(s, k)) apart(w.seed % 9973 + 11, () => { L.put("part", ...at, r2(w.seed, 3) * 6, { part: k }); for (const [i, kind] of (LIE[k].car ? ["heavy", "walker", "walker"] : ["walker", "walker"]).entries()) { const a = i * 2.1 + 0.6; L.foe(kind, at[0] + sin(a) * 1.7, at[1] + cos(a) * 1.7, { guard: true }); } });
  }

  // Boxes: at the spots a place has for them, then anywhere. Never two close together, never at the way in.
  let left = land.crates;
  // Its corners stick out: here the exact distance counts, not the one of the half metres.
  // So far from everything that one walks past it with ease. Corners stick out: here the exact distance counts, not the one of the half metres.
  const ease = (t, x, z) => { const [X, Z] = to(x, z), q = HALF[t]; return shut.every((o) => (o.test ? !o.test(X, Z, q + EASY) : gapTo(o, X, Z) > q + EASY)); };
  const box = (x, z, q) => { if (!there(x, z, max(q, 0.72)) || !ease("crate", x, z) || !far(x, z, 6) || !apart2(x, z, 0.8) || placed.some((k) => k[3] && hypot(k[0] - x, k[1] - z) < 7)) return false; placed.push([x, z, HALF.crate + EASY / 2, 1]); W.node("crate", ...to(x, z)); left--; return true; };
  for (const [x, z] of nooks.sort((a, c) => c[2] - a[2])) for (let k = 0; left && k < 9; k++) if (box(x + (k ? wob(0.4 * k) : 0), z + (k ? wob(0.4 * k) : 0), 0.62)) break;
  for (let i = 0; left > 0 && i < 500; i++) box(...anywhere(2), i < 300 ? 0.9 : 0.6);

  // First what stands and stops him, the biggest first. Groves, not rows: a slow noise says where it is thick.
  const p0 = r(0, 99), noise = (x, z) => 0.5 + 0.25 * sin(x * 0.42 + p0) * cos(z * 0.37 - p0) + 0.25 * sin(x * 0.19 - z * 0.23 + p0 * 2);
  const big = Object.entries(land.grows).filter(([t]) => BIG[t]).sort((a, c) => BIG[c[0]] - BIG[a[0]]);
  if (land.titan && s.folk?.smelter) big.push(["titan", land.titan]);
  for (const [t, n] of big) {
    const q = BIG[t], tree = !!WIDE[t], want = tree ? L.trees : L.veins || L.trees;
    for (let i = 0, k = 0; k < n && i < 900; i++) {
      const [x, z] = anywhere(1.4), loose = i > 520;
      if (!loose && r() > (want(x, z) * (tree ? min(1, max(0, noise(x, z) * 2.4 - 0.7)) : 1))) continue;
      if (loose && want(x, z) < 0.02 && i < 800) continue;
      if (!there(x, z, q + (loose ? 0.5 : 0.75)) || !ease(t, x, z) || !L.clear(x, z, q * 0.7) || !far(x, z, 3.4) || !apart2(x, z, max(HALF[t] + EASY / 2, tree ? WIDE[t] / 2 : 0))) continue;
      node(t, x, z, max(HALF[t] + EASY / 2, tree ? WIDE[t] / 2 : 0));
      k++;
    }
  }
  for (const [t, n] of Object.entries(land.grows)) if (!BIG[t]) for (let i = 0, k = 0; k < n && i < 700; i++) {
    const [x, z] = anywhere(1);
    if ((i < 400 && r() > L.small(x, z)) || !there(x, z, 0.5) || !far(x, z, 2.6) || !apart2(x, z, 0.5)) continue;
    node(t, x, z, 0.55);
    k++;
  }

  // Who walks about: deer and wolves keep together, the others come by ones and twos. Nobody near the way in, and nobody where
  // something has happened: those there are told by the drawing of it.
  // Where the wolves have their den all of them are there.
  const st = L.stage, list = Object.entries(land.foes).filter(([k]) => k !== "wolf" || w.event !== "den").flatMap(([k, n]) => { const pack = { deer: 3, wolf: 3, walker: 2, citizen: 2, soldier: 2 }[k] || 1, out = []; for (let i = 0; i < n; i += pack) out.push([k, min(pack, n - i)]); return out; }), camps = [];
  for (const [kind, n] of list) {
    let at = null;
    for (let i = 0; i < 500 && !at; i++) { const [x, z] = anywhere(2.6); if (there(x, z, 0.7) && far(x, z, kind === "deer" ? 8 : i < 300 ? 11.5 : 9.5) && !camps.some((c) => hypot(c[0] - x, c[1] - z) < (i < 250 ? 6 : 3.4)) && !(st && hypot(st.at[0] - x, st.at[1] - z) < (st.hush || st.r + 4))) at = [x, z]; }
    if (!at) continue;
    camps.push(at);
    for (let i = 0; i < n; i++) for (let k = 0; k < 30; k++) { const a = i * 2.3 + k * 0.8, d = i ? 1.3 + (k % 6) * 0.4 : k * 0.2, x = at[0] + sin(a) * d, z = at[1] + cos(a) * d; if (there(x, z, 0.4) && far(x, z, kind === "deer" ? 7.6 : 9) && !placed.some((q) => hypot(q[0] - x, q[1] - z) < q[2] * 0.6 + 0.2)) { L.foe(kind, x, z); break; } }
  }

  // And what is only to be looked at. None of it stops anybody.
  // m: so much room it needs. What needs none is only a stain on the ground.
  const trod = (x, z) => { const [X, Z] = to(x, z); return W.trod.some((q) => hypot(X - q.x, Z - q.z) < q.r); };
  const loose = (n, need, fn, m = 0.4) => { for (let i = 0, k = 0; k < n && i < n * 14; i++) { const [x, z] = anywhere(0.8); if (!need(x, z) || room[look(x, z)] < m || !far(x, z, 2)) continue; if (m && trod(x, z)) b.unseen(() => fn(x, z, k)); else fn(x, z, k); k++; } };
  if (!mine) {
    loose(dark ? 34 : 38, (x, z) => L.clear(x, z, 0.5) && r() < L.trees(x, z) * noise(x, z) * 1.3 && apart2(x, z, 0.35), (x, z) => { L.at(x, z, rand() * 6); sapling(b, 0.42 + rand() ** 1.5 * 0.7, dark ? 0 : 1); });
    loose(13, (x, z) => L.clear(x, z, 0.2) && L.trees(x, z) > 0.3, (x, z) => { L.at(x, z, rand() * 6); mushrooms(b, pick([0xb8402c, 0xc89048, 0x9a6a44])); }, 0.3);
    loose(18, (x, z) => L.clear(x, z, 0.4) && apart2(x, z, 0.5) && r() < noise(x, z), (x, z) => bush(b, ...to(x, z), { tone: pick(dark ? ["dark", "olive"] : ["dark", "green", "olive", "gold"]), k: 0.6 + rand() * 0.8 }));
    loose(8, (x, z) => L.clear(x, z, 0.4), (x, z) => L.stone(x, z, 0.16 + rand() * 0.2), 0.5);
    loose(16, () => true, (x, z) => L.at(x, z, rand() * 6).mark("moss", pick([0x9aa868, 0x86985a, 0x788c50]), 0, 0, 1.4 + rand() * 1.6, 1.2 + rand() * 1.4, 0, 0.75, 0.012), 0);
    loose(7, (x, z) => L.clear(x, z, 0.3), (x, z) => L.at(x, z, rand() * 6).rod("bark", 0xc0a088, -0.8, 0.08, 0, 0.8 + rand() * 0.6, 0.07, 0.2, 0.09, 6, 0.05), 0.7);
  } else {
    loose(40, (x, z) => L.clear(x, z, -0.3), (x, z) => L.stone(x, z, 0.08 + rand() ** 2 * 0.3), 0.3);
    loose(30, (x, z) => L.clear(x, z, 0), (x, z) => { L.at(x, z); weed(b, 0, 0, 0.35 + rand() * 0.4, 0, true); }, 0.25);
  }
  if (snow) loose(26, () => true, (x, z) => L.at(x, z, rand() * 6).mark("sand", 0xffffff, 0, 0, 1.6 + rand() * 1.8, 1.4 + rand() * 1.4, 0, 0.8, 0.014), 0);
}
const r2 = (seed, i) => random(seed + i * 77)();
