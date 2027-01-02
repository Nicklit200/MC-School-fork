// The road from home to the quarry: over a dry field, past boulders and a dead power line, down between walls of orange rock.
import { Batch } from "../batch.js";
import { rand, reseed } from "../models.js";
import { P, pick, wob } from "./kit.js";

const { min, max, abs, sin, cos, hypot, atan2, sqrt } = Math;
const mix = (a, b, t) => a + (b - a) * t, dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], sub = (a, b) => a.map((v, i) => v - b[i]);
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const times = (n, draw) => { for (let i = 0; i < n; i++) draw(i, i / max(1, n - 1)); }, both = (draw) => { draw(-1); draw(1); }, side = () => (rand() < 0.5 ? -1 : 1);
// Everything stands against the light, so all colours are lighter than the things they mean.
const DUST = 0xffe0c4, GRAVEL = 0xfff0e0, CLAY = 0xffc090, STONE = [0xf4d0a8, 0xecc098, 0xf8dcb8, 0xe0c0a0, 0xf0bc8c], STEEL = 0xd0c4b8, RUST = 0xd49468, YELLOW = 0xf4bc58, OCHRE = 0xe8b050, WOOD = 0xf0d8c0, BASE = 0xe8dccc;

// A flat face in any direction. Its picture lies along the two axes that are best seen from the front, so it is never smeared.
const facing = (pts) => { const N = cross(sub(pts[1], pts[0]), sub(pts[2], pts[0])), l = hypot(...N) || 1; return N.map((v) => v / l); };
function plate(b, hex, pts, tile = "metal", light = 1) {
  const [x, y, z] = facing(pts).map(abs);
  b.face(tile, hex, pts, x > max(y, z) ? 2 : 0, y > max(x, z) ? 2 : 1, light);
}

// ---------- plants ----------
const HAY = [0xe8dcb8, 0xd0ccc8, 0xc0c0c8, 0xf0e4bc, 0xc8b8a0, 0xd8d0c0], ASH = [0xc8c8d8, 0xb8bccc, 0xd8d0c8, 0xc4c0c0, 0xe0d8c8];
// Thin dry grass, here and there a bush of grey twigs. In the pit it is greyer, and no corn has ever grown there.
function weed(b, x, z, h, y = 0, pit = false) {
  const dry = rand() < (pit ? 0.3 : 0.14);
  b.on({ vary: 0.2 }, () => (dry ? b.plant("twigs", pick([0xf0e4d8, 0xd8ccc4]), x, z, h * 1.5, h * 1.6, rand() * 3, 2, 0.3, y) : b.plant(pit || rand() < 0.7 ? "hay" : "wheat", pick(pit ? ASH : HAY), x, z, h * 1.25, h, rand() * 3, 2, 0.4, y)));
}
function weeds(b, from, to, step, pit) {
  for (let m = from; m < to; m += step) { const q = 3.8 + rand() ** 1.5 * 8.5; b.at(0, -m); weed(b, side() * q, 0, (q < 4.7 ? 0.28 + rand() * 0.25 : 0.4 + rand() * 0.5) * (pit ? 0.85 : 1), 0, pit); }
}
// A tree that died long ago: the trunk forks into crooked limbs, and each of them ends in fine twigs.
function dead(b, x, m, h, turn) {
  const bark = 0xf4e8dc, grow = (p, a, up, l, r, n) => {
    const q = [p[0] + sin(a) * cos(up) * l, p[1] + sin(up) * l, p[2] + cos(a) * cos(up) * l];
    b.rod("wood", bark, ...p, ...q, r, r > 0.06 ? 7 : 4, r * 0.7);
    // Two cards across each other, so that the twigs have a body from every side. Their own trunk is cut off.
    if (!n) return times(rand() < 0.5 ? 2 : 1, (i) => b.card("twigs", 0xf4e8dc, q[0], q[1] - h * 0.03, q[2], h * 0.4, h * 0.3, a - P / 2 + i * 1.5, { roll: (up - P / 2) * (i ? 0.4 : 0.9), part: [0, 0.38, 1, 1], sway: 0.1, up: 0.4 }));
    grow(q, a + wob(0.8), min(1.4, up + 0.12 + wob(0.4)), l * 0.78, r * 0.7, n - 1);
    grow(q, a + (n % 2 ? 1 : -1) * (0.9 + rand() * 0.5), up * 0.75 + wob(0.3), l * 0.66, r * 0.55, n - 1);
  };
  b.at(x, -m, turn).shade(1.4, 1.4, 0.45);
  times(5, (i) => { const a = i * 1.3 + 0.4; b.rod("wood", bark, 0, h * 0.07, 0, sin(a) * h * 0.13, -0.03, cos(a) * h * 0.13, h * 0.02, 5, 0.02); });
  const fork = [h * 0.05, h * 0.36, 0];
  b.rod("wood", bark, 0, 0, 0, ...fork, h * 0.045, 9, h * 0.034);
  for (const [a, up, l, r] of [[1.4, 1.2, 0.24, 0.028], [4.4, 0.9, 0.22, 0.022], [3, 0.75, 0.17, 0.016]]) grow(fork, a, up, h * l, h * r, 2);
}

// ---------- rock ----------
// The part of a flat face that lies below a plane. The new corners also go to `edge`.
const clip = (f, N, far, edge) => f.flatMap((p, j) => {
  const q = f[(j + 1) % f.length], u = dot(p, N) - far, v = dot(q, N) - far, out = u <= 0 ? [p] : [];
  if (u * v < 0) { const c = p.map((e, k) => mix(e, q[k], u / (u - v))); out.push(c); if (u < 0) edge.push(c); }
  return out;
});
// Cuts a body along a plane and closes the hole with a new face.
function cut(faces, N, far) {
  const edge = [], rest = faces.map((f) => clip(f, N, far, edge)).filter((f) => f.length > 2);
  if (edge.length < 3) return rest;
  // The corners of the new face have to follow each other around its middle.
  const mid = [0, 1, 2].map((k) => edge.reduce((s, c) => s + c[k], 0) / edge.length), U = cross(N, abs(N[1]) > 0.8 ? [1, 0, 0] : [0, 1, 0]), V = cross(N, U), at = (c) => { const e = sub(c, mid); return atan2(dot(e, V), dot(e, U)); };
  return [...rest, edge.sort((p, q) => at(p) - at(q))];
}
const BLOCK = [0, 1, 2].flatMap((a) => [-1, 1].map((s) => [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([u, v]) => { const p = [0, 0, 0]; p[a] = s; p[(a + 1) % 3] = u * s; p[(a + 2) % 3] = v; return p; })));
// A block that loses its corners to n cuts from all sides. Every cut leaves a flat face.
function hull(n) {
  let faces = BLOCK;
  times(n, (i) => { const a = i * 2.4 + wob(1.2), up = max(-1, min(1, 1 - (2 * i + 1) / n + wob(0.3))), r = sqrt(1 - up * up); faces = cut(faces, [cos(a) * r, up, sin(a) * r], 0.74 + rand() * 0.3); });
  return faces;
}
// Such a body in its place. A fifth of it is in the ground when y is 0, dust lies on top.
function stone(b, faces, x, y, z, w, h, d, { hex = pick(STONE), top = DUST, turn = rand() * 6.3 } = {}) {
  const s = sin(turn), c = cos(turn);
  for (const f of faces) {
    const pts = f.map(([px, py, pz]) => { const u = (px * w) / 2, v = (pz * d) / 2; return [x + u * c + v * s, y + ((py + 0.6) * h) / 1.6, z - u * s + v * c]; });
    const up = facing(pts)[1];
    // Nobody ever sees the underside.
    if (up > -0.6) plate(b, up > 0.75 ? top : hex, pts, "concrete", 0.86 + rand() * 0.14);
  }
}
const rock = (b, x, y, z, w, h = w * 0.7, d = w, { n = 12, ...o } = {}) => stone(b, hull(n), x, y, z, w, h, d, o);
// A boulder that the frost has split. The smaller half has slipped and leans away.
function split(b, x, z, w, h, d, turn, gap) {
  const whole = hull(36), half = (N, far, at, lean) => b.frame(...at, 0, 0, lean, () => stone(b, cut(whole, N, far), 0, 0, 0, w, h, d, { hex: 0xf8d8b0, turn: 0 }));
  b.frame(x, 0, z, 0, turn, 0, () => { half([1, 0.1, 0.12], 0.2, [0, 0, 0], 0.03); half([-1, -0.1, -0.12], -0.2, [gap, -0.25, 0.5], -0.24); });
}
// Ore as it is mined here: a block of stone with lumps of colour in it.
const IRON = [0xf8a468, 0xe88848, 0xffb880], COPPER = [0xa8e4c0, 0x8cd0ac, 0xf0b088], COAL = [0x7c7a84, 0x6c6a74, 0x8e8a94];
const lump = (b, x, y, z, w, tones) => { const hex = pick(tones); rock(b, x, y, z, w, w * 0.8, w, { n: 5, hex, top: hex }); };
function ore(b, x, tones, hex = 0xf0dcc4) {
  b.shade(2, 1.6, 0.5, x);
  rock(b, x, 0, 0, 1.4, 1.05, 1.25, { hex, top: hex }); rock(b, x - 0.75, 0, 0.35, 0.8, 0.55, 0.8, { n: 8, hex, top: hex });
  times(9, (i) => { const a = i * 0.7, y = 0.1 + (i % 3) * 0.3; lump(b, x + cos(a) * (0.72 - y * 0.34), y, sin(a) * (0.64 - y * 0.3), 0.34 + rand() * 0.12, tones); });
}
// A heap that somebody has tipped out: steep, a little uneven, with stones around its foot.
function heap(b, x, z, r, h, { tile = "gravel", hex = GRAVEL, n = 18, stones = 8 } = {}) {
  const lumps = Array.from({ length: n }, () => 0.93 + rand() * 0.14);
  b.loft(tile, hex, [[1.06, 0], [0.8, 0.2], [0.56, 0.45], [0.32, 0.71], [0.14, 0.92], [0.03, 1]].map(([q, y]) => lumps.map((v, j) => { const a = (j / n) * 2 * P, u = r * q * v * (1 + wob(0.05)); return [x + cos(a) * u, y * h * (1 + wob(0.05)), z - sin(a) * u]; })), { crease: 0.75 });
  times(stones, () => { const a = rand() * 6.3, q = r * (0.92 + rand() * 0.25), k = 0.2 + rand() ** 2 * 0.5; rock(b, x + cos(a) * q, 0, z + sin(a) * q, k, k * 0.7, k, { n: 5 }); });
}
// A strip of ground or rock along the road, from rows of points that start at the near end. s says on which side it lies.
const strip = (b, tile, hex, s, rows) => b.loft(tile, hex, s < 0 ? rows.map((r) => [...r].reverse()) : rows, { closed: false, caps: false, crease: 1 });
// A wall of the pit along the road on the side s. path: metres, how far from the middle its foot stands, how high it is, how
// high the second step behind it is, and how deep somebody has dug into the rock below the first edge. Rubble lies at its foot,
// the rock shows its layers. The field goes on over the TOPS as far as `field`: there the road cuts through a hill.
const LAYERS = [["dirt", DUST], ["concrete", 0xf0b488], ["rock", 0xffe4c8], ["concrete", 0xf4c8a0], ["concrete", 0xe8a878], ["dirt", DUST], ["concrete", 0xf4c090], ["rock", 0xffc898], ["concrete", 0xf0b890], ["dirt", DUST], ["dirt", DUST]], TOPS = [5, 9, 10];
function wall(b, s, path, field = 0) {
  const rings = [];
  for (let m = path[0][0]; m <= path.at(-1)[0] + 0.01; m += 1.4) {
    const i = max(1, path.findIndex(([q]) => q >= m - 0.01)), [p, q] = [path[i - 1], path[i]], [x0, h0, up, dig] = [1, 2, 3, 4].map((j) => mix(p[j] || 0, q[j] || 0, (m - p[0]) / (q[0] - p[0])));
    const x = x0 + sin(m * 0.9) * 0.3 + wob(0.4), h = h0 * (0.95 + rand() * 0.1), low = 0.42 + sin(m * 0.13) * 0.06, seam = 0.05 + 0.06 * abs(sin(m * 0.37)), deep = min(1, up), top = h + 0.1;
    const line = [[-1.4 - rand() * 0.6, 0], [0, h * 0.17], [0.2 + wob(0.25), h * low], [0.34 + wob(0.2), h * (low + seam)], [0.62 + wob(0.35), h * 0.8], [1.1 + wob(0.4), h], [3.6 + wob(0.6), top],
      [3.6 + deep * (0.4 + wob(0.4)), top + up * 0.45], [3.6 + deep * (0.6 + wob(0.4)), top + up * (0.5 + seam)], [3.6 + deep * (1.3 + wob(0.5)), top + up], [9, h * 0.94 + up], [9 + h * (m < field ? 5 : 2.2) + up * 2, -0.05]];
    rings.push([m, line.map(([u, v], j) => [s * (x + u * min(1, h / 1.4) + (j < 4 ? dig : 0)), v])]);
  }
  for (let i = 0; i < rings.length - 1; i += 8) {
    const part = rings.slice(i, i + 9), m0 = part[0][0] + 5, green = part[0][0] < field;
    b.frame(0, 0, -m0, 0, 0, 0, () => {
      LAYERS.forEach(([tile, hex], j) => strip(b, ...(green && TOPS.includes(j) ? ["straw", 0xf0ece8] : [tile, hex]), s, part.map(([m, p]) => [j, j + 1].map((q) => [...p[q], m0 - m]))));
      for (const [m, p] of part) {
        // Dry grass hangs on the edges of the steps, blocks that broke off lie on the rubble.
        for (const [x, y] of [p[5], p[9]]) if (y > 2 && rand() < 0.42) weed(b, x + s * 0.15, m0 - m + wob(2.4), 0.3 + rand() * 0.55, y - 0.05, !green);
        if (green) times(5, () => { const t = rand() ** 1.5; weed(b, mix(p[5][0], p[10][0], t), m0 - m + wob(1.4), 0.4 + rand() * 0.5, mix(p[5][1], p[10][1], t) - 0.04); });
        if (p[5][1] > 1.6 && rand() < 0.38) { const t = rand() * 0.7, k = 0.35 + rand() ** 2 * 1.1; rock(b, mix(p[0][0], p[1][0], t), mix(p[0][1], p[1][1], t) - 0.1 * k, m0 - m + wob(1), k, k * 0.7, k * 1.1, { n: 8 }); }
      }
    });
  }
}
// The dry field lies over the orange ground and draws back where the pit begins. Less than this and the two would flicker.
const STRAW = 0.02;
function field(b) {
  const edge = (m) => min(54, 4.1 + sin(m * 1.3) * 0.22 + sin(m * 3.1) * 0.2 + max(0, m - 78) ** 2 * 0.06);
  both((s) => { for (let m = -64; m < 96; m += 16) { b.at(0, -m - 8); strip(b, "straw", 0xf0ece8, s, Array.from({ length: 13 }, (_, i) => { const q = (i * 16) / 12; return [[s * edge(m + q), STRAW, 8 - q], [s * 55, STRAW, 8 - q]]; })); } });
}

// ---------- steel ----------
// A bent sheet between -w and w around the middle x: the points of its line are [height, along].
const sheet = (b, hex, line, w, x = 0) => line.forEach((p, i) => { const q = line[(i + 1) % line.length]; plate(b, hex, [[x - w, ...p], [x + w, ...p], [x + w, ...q], [x - w, ...q]]); });
// A beam along a line of points: along, up and half its thickness there. w is half its width, x its middle.
function beam(b, hex, path, w, x = 0) {
  const edge = (s) => path.map(([z, y, t], i) => { const p = path[max(0, i - 1)], q = path[min(path.length - 1, i + 1)], k = (s * t) / hypot(q[0] - p[0], q[1] - p[1]); return [y + (q[0] - p[0]) * k, z - (q[1] - p[1]) * k]; }), low = edge(-1), high = edge(1);
  sheet(b, hex, [...[...high].reverse(), ...low], w, x);
  times(path.length - 1, (i) => both((s) => { const j = i + 1, side = [low[i], high[i], high[j], low[j]]; plate(b, hex, (s > 0 ? side : side.reverse()).map((p) => [x + s * w, ...p])); }));
}
// A ram: a thick pipe with a bright rod that comes out of it.
const ram = (b, x, [z, y], [Z, Y], [z2, y2], r) => b.rod("metal", 0xe0b880, x, y, z, x, Y, Z, r, 8).rod("*metal", 0xf0ece4, x, Y, Z, x, y2, z2, r * 0.55, 7);
// A wheel with its axle along x.
const disc = (b, tile, hex, x, y, z, r, w, n = 12) => b.cyl(tile, hex, x, y - w / 2, z, r, w, n, r, 0, 0, P / 2);
// A box with sloping sides: half its width, half its length and the height, below and above.
function tub(b, hex, [w, l, y], [W, L, Y], lid = true) {
  both((s) => {
    const turn = (pts) => (s < 0 ? pts.reverse() : pts);
    plate(b, hex, turn([[s * w, y, l], [s * w, y, -l], [s * W, Y, -L], [s * W, Y, L]])); plate(b, hex, turn([[-w, y, s * l], [w, y, s * l], [W, Y, s * L], [-W, Y, s * L]]));
  });
  if (lid) plate(b, hex, [[-W, Y, L], [W, Y, L], [W, Y, -L], [-W, Y, -L]]);
}
// A long frame of steel bars from here along +z, n fields long.
function truss(b, l, w, h, n, t = 0.07) {
  const q = l / n, x = w / 2;
  both((s) => {
    for (const y of [0, h]) b.box("metal", RUST, s * x, y - t / 2, l / 2, t, t, l);
    times(n + 1, (i) => b.box("metal", RUST, s * x, 0, i * q, t * 0.8, h, t * 0.8));
    times(n, (i) => b.bar("metal", RUST, s * x, i % 2 ? h : 0, i * q, s * x, i % 2 ? 0 : h, (i + 1) * q, t * 0.7));
  });
  times(n + 1, (i) => b.box("metal", RUST, 0, -t / 2, i * q, w, t * 0.8, t * 0.8));
}
// Two legs under the height y at the place z, spread at the foot and tied to each other.
function legs(b, y, z) {
  const wide = (q) => 0.58 + (y - q) * 0.09, at = (q) => z - 0.25 * (1 - q / y), bar = (x, q, X, p, t) => b.bar("metal", RUST, x, q, at(q), X, p, at(p), t);
  both((s) => { bar(s * 0.58, y, s * wide(0), 0, 0.13); b.box("concrete", BASE, s * wide(0), 0, at(0), 0.5, 0.16, 0.5); });
  for (let q = 0.4; q < y - 0.6; q += 1.35) { const p = min(y - 0.1, q + 1.35); both((s) => bar(-s * wide(q), q, s * wide(p), p, 0.06)); bar(-wide(q), q, wide(q), q, 0.07); }
}
// The conveyor starts low at the hopper and carries the gravel up along +z.
function conveyor(b, l = 12.6, tilt = 0.38) {
  b.frame(0, 1.15, 0, -tilt, 0, 0, () => {
    truss(b, l, 1.15, 0.62, 12);
    b.box("metal", 0xb8aca0, 0, 0.1, l / 2, 0.82, 0.03, l).box("plain", 0x9a8c80, 0, 0.7, l / 2, 0.86, 0.04, l + 0.2);
    both((s) => b.box("metal", STEEL, s * 0.5, 0.7, l / 2, 0.03, 0.16, l));
    times(13, (i, t) => b.rod("*metal", 0xb0a498, -0.46, 0.63, t * l, 0.46, 0.63, t * l, 0.06, 6));
    // What was on its way when the power went out.
    b.loft("gravel", GRAVEL, Array.from({ length: 14 }, (_, i) => { const z = 0.2 + (i / 13) * (l - 0.5), y = 0.76 + 0.16 * abs(sin(i * 1.7)); return [[0.4, 0.74, z], [0.16, y + 0.03, z], [-0.16, y, z], [-0.4, 0.74, z]]; }), { crease: 0.7 });
    for (const z of [0, l]) disc(b, "metal", 0xa89888, 0, 0.62, z, 0.2, 1);
    // A walkway with a rail on one side, the motor at the top.
    b.box("metal", 0xc0b0a0, 0.95, 0.42, l / 2, 0.62, 0.04, l - 0.6);
    times(8, (i, t) => b.box("metal", STEEL, 1.24, 0.42, 0.4 + t * (l - 0.8), 0.04, 1, 0.04));
    for (const y of [0.92, 1.4]) b.rod("metal", STEEL, 1.24, y, 0.4, 1.24, y, l - 0.4, 0.022, 5);
    b.soft("metal", YELLOW, -0.85, 0.5, l - 0.5, 0.5, 0.45, 0.7, 0.06).cyl("metal", RUST, -0.85, 0.5, l - 1.1, 0.2, 0.5, 10, 0.2, P / 2);
  });
  for (const u of [0.3, 0.62, 0.92]) legs(b, 1.15 + u * l * sin(tilt), u * l * cos(tilt));
  // The hopper that feeds it.
  tub(b, YELLOW, [0.42, 0.42, 1.95], [1.2, 1.1, 2.95], false); tub(b, YELLOW, [1.2, 1.1, 2.95], [1.2, 1.1, 3.25], false);
  both((s) => { both((q) => b.bar("metal", RUST, s * 1.12, 3, q * 1.02, s * 1.2, 0, q * 1.12, 0.12)); both((q) => b.bar("metal", RUST, -q * 1.16, 0.3, s * 1.1, q * 1.14, 2.2, s * 1.05, 0.06)); });
  heap(b, 0, 0, 1.1, 0.35, { stones: 0, n: 10 });
}

// ---------- the power line ----------
const CUPS = [[-0.95, 6.5], [0.95, 6.5], [-0.62, 7.2], [0.62, 7.2]];
// A pole from the height `low` on: two arms with cups that carry the wires.
function pole(b, low = 0) {
  b.rod("wood", WOOD, 0, low, 0, 0, 7.6, 0, 0.13, 8, 0.1);
  for (const [y, w] of [[6.3, 1.15], [7, 0.8]]) { b.box("wood", 0xf4e0c8, 0, y, 0.12, w * 2, 0.13, 0.1); both((s) => b.bar("metal", STEEL, s * w * 0.7, y + 0.04, 0.12, 0, y - 0.55, 0.1, 0.04)); }
  for (const [x, y] of CUPS) b.lathe("*plain", 0xf0f4ec, [[0.03, -0.12], [0.03, 0], [0.075, 0.02], [0.065, 0.15], [0, 0.21]], x, y - 0.02, 0.12, 6);
}
const splinters = (b, x, y, l) => times(6, () => b.rod("wood", 0xfff0d8, x + wob(0.14), y, wob(0.14), x + wob(0.22), y + l * (0.6 + rand() * 0.4), wob(0.2), 0.04, 4, 0.006));
// A wire that hangs through between two points.
function wire(b, p, q, sag, n = 6) {
  let a = p;
  times(n, (i) => { const t = (i + 1) / n, c = [mix(p[0], q[0], t), mix(p[1], q[1], t) - sin(t * P) * sag, mix(p[2], q[2], t)]; b.rod("plain", 0x8a8078, ...a, ...c, 0.016, 3); a = c; });
}
// Posts with wires along the border of the quarry and up on its rim. Some of them lean, some wires are gone.
function posts(b, x0, m0, x1, m1, y0 = 0, y1 = 0, high = [0.35, 0.65, 0.95]) {
  const n = Math.round(hypot(x1 - x0, m1 - m0) / 2.5), list = Array.from({ length: n + 1 }, (_, i) => [mix(x0, x1, i / n), mix(y0, y1, i / n), ((m0 - m1) * i) / n, wob(0.22), wob(0.16)]), at = ([x, y, z, a, c], u) => [x + a * u, y + 1.45 * u, z + c * u];
  b.at(0, -m0);
  list.forEach((p, i) => { b.rod("wood", WOOD, ...at(p, -0.2), ...at(p, 1), 0.065, 6, 0.055); if (i) for (const u of high) if (rand() < 0.86) wire(b, at(list[i - 1], u), at(p, u), 0.05 + rand() * 0.12, 2); });
}
function line(b) {
  // Where the poles stand: x, metres, lean. The third one is broken: its head hangs in the wires over the point HEAD.
  const poles = [[17, 47, 0.04], [6.4, 58, -0.03], [6.2, 72.5, 0.62], [6.5, 87, 0.05], [17, 98, -0.05]], HEAD = [5.4, 5.7, 72.1];
  const tips = poles.map(([x, m, a], i) => CUPS.map(([u, v]) => (i === 2 ? [HEAD[0] + u * cos(a) - (v - 7) * sin(a), HEAD[1] + u * sin(a) + (v - 7) * cos(a), HEAD[2]] : [x + u * cos(a) - v * sin(a), u * sin(a) + v * cos(a) + 0.12, m])));
  poles.forEach(([x, m, a], i) => {
    b.at(0, -m).shade(0.8, 0.8, 0.5, x, 0);
    if (i === 2) {
      b.frame(HEAD[0], HEAD[1], m - HEAD[2], 0, 0, a, () => b.frame(0, -7, 0, 0, 0, 0, () => { pole(b, 2.6); splinters(b, 0, 2.7, -0.45); }));
      b.rod("wood", WOOD, x, 0, 0, x + 0.12, 2.1, 0, 0.15, 8, 0.13); splinters(b, x + 0.12, 1.95, 0.7);
    } else b.frame(x, 0, 0, 0, 0, a, () => pole(b));
    // Every pole is tied to a foot of concrete.
    b.box("concrete", BASE, x + 0.22, 0, 0, 0.2, 1.7, 0.22, 0, 0, i === 2 ? 0 : a).box("concrete", BASE, x, 0, 0, 0.7, 0.12, 0.6);
    for (const y of [0.8, 1.3]) b.ring("*metal", 0xb0a498, x + 0.1, y, 0, 0.23, 0.014, 0, 0, 0, 10, 3);
  });
  times(4, (i) => CUPS.forEach((_, j) => {
    const p = tips[i][j], q = tips[i + 1][j], mid = (p[2] + q[2]) / 2, to = ([x, y, m]) => [x, y, mid - m];
    b.at(0, -mid);
    // One wire is torn and lies in the grass.
    if (i === 2 && j === 1) { wire(b, to(p), to([7.4, 0.05, 76]), -0.4, 6); wire(b, to([7.4, 0.05, 76]), to([8.6, 0.05, 79]), 0, 3); }
    else wire(b, to(p), to(q), i % 3 ? 0.7 + j * 0.06 : 0.9);
  }));
}

// ---------- the excavator ----------
// Its front looks along +z. The arm stands up high, the bucket hangs in the air.
function digger(b) {
  b.shade(3.6, 4.8, 0.6);
  both((s) => {
    // The tracks: a long loop with shoes on it, wheels on the outside.
    const X = s * 1.3, loop = Array.from({ length: 16 }, (_, i) => { const a = ((i + 0.5) / 16) * 2 * P; return [0.5 - cos(a) * 0.46, -sin(a) * 0.46 - Math.sign(sin(a)) * 1.62]; }), shoe = (y, z, a) => b.box("metal", 0xb89880, X, y, z, 0.68, 0.07, 0.26, a);
    b.loft("metal", RUST, [X - 0.3, X + 0.3].map((x) => loop.map(([y, z]) => [x, y, z])), { crease: 0.8 });
    times(9, (i, t) => shoe(0.95, mix(-1.62, 1.62, t), 0));
    both((e) => {
      times(4, (i) => { const a = 0.35 + i * 0.62; shoe(0.465 + cos(a) * 0.49, e * (1.62 + sin(a) * 0.49), e * a); });
      disc(b, "metal", YELLOW, s * 1.6, 0.5, e * 1.62, 0.33, 0.1); disc(b, "metal", RUST, s * 1.63, 0.5, e * 1.62, 0.14, 0.12, 8);
    });
    times(5, (i, t) => disc(b, "metal", 0xc0a088, s * 1.6, 0.24, mix(-1.05, 1.05, t), 0.17, 0.08, 9));
  });
  b.box("metal", RUST, 0, 0.45, 0, 2.2, 0.4, 1.5).cyl("metal", 0xb8a898, 0, 0.85, 0, 0.85, 0.32, 16).box("metal", 0xd8a860, 0, 1.15, -0.65, 2.75, 0.2, 3.9);
  // The house of the engine with its slits, the weight at the back.
  b.soft("metal", YELLOW, 0, 1.35, -1.25, 2.7, 1.15, 2.1, 0.08).soft("metal", 0xe8a848, 0, 1.05, -2.62, 2.75, 1.25, 0.6, 0.16).soft("metal", YELLOW, -0.92, 1.35, 0.6, 0.85, 0.75, 1.35, 0.07);
  both((s) => { times(6, (i) => b.box("plain", 0x8a6a48, s * 1.352, 1.65 + i * 0.1, -1.55, 0.012, 0.05, 0.8)); b.box("metal", OCHRE, s * 1.36, 1.5, -0.62, 0.02, 0.85, 0.5); });
  b.cyl("metal", RUST, 0.7, 2.5, -1.7, 0.09, 0.75, 8).cyl("metal", 0xc8b8a0, -0.5, 2.5, -1.5, 0.2, 0.3, 10);
  cab(b, 0.86, 1.35, 0.55, 1.5);
  b.soft("canvas", 0xf0e0c0, 0.86, 2, 0.2, 0.5, 0.75, 0.14, 0.05, -0.12);
  // Boom, stick and bucket with their rams.
  const x = -0.12;
  beam(b, YELLOW, [[0.7, 1.7, 0.2], [1.6, 3.2, 0.34], [2.6, 4.75, 0.38], [3.7, 5.65, 0.32], [5.1, 6.15, 0.18]], 0.2, x);
  beam(b, OCHRE, [[4.4, 7, 0.1], [5.05, 6.2, 0.26], [5.8, 5, 0.2], [6.35, 4, 0.1]], 0.16, x);
  both((s) => ram(b, x + s * 0.32, [1.2, 1.5], [2.15, 3.3], [2.75, 4.5], 0.085));
  ram(b, x, [2.6, 5.35], [3.6, 6.3], [4.4, 6.95], 0.09); ram(b, x, [5.14, 6.5], [6, 5.3], [6.8, 4.06], 0.07);
  b.box("metal", OCHRE, x, 6.32, 5.12, 0.2, 0.3, 0.2, 0.6).frame(x, 4, 6.35, 0.35, 0, 0, () => bucket(b));
}
// A cab that has lost its windows: a low body, thin posts, a roof. y is its floor, l its length.
function cab(b, x, y, z, l) {
  b.box("metal", YELLOW, x, y, z, 1, 0.75, l).box("metal", YELLOW, x, y + 0.75, z - l / 2 + 0.03, 1, 0.98, 0.05).soft("metal", OCHRE, x, y + 1.7, z - 0.05, 1.12, 0.12, l + 0.2, 0.05).box("metal", STEEL, x, y + 1.2, z + l / 2, 1, 0.05, 0.05);
  both((s) => { for (const q of [0.04, 0.55, 0.96]) b.box("metal", YELLOW, x + s * 0.46, y + 0.75, z - l / 2 + q * l, 0.08, 0.98, 0.08); });
}
// It hangs from the point where the stick ends, full of earth, its teeth look back to the machine.
function bucket(b) {
  const curve = (r) => Array.from({ length: 7 }, (_, i) => [-0.42 - sin(i * 0.56) * r, cos(i * 0.56) * r]);
  sheet(b, 0xf0bc98, [...curve(0.6).reverse(), ...curve(0.54)], 0.52); b.lathe("dirt", DUST, [[0.5, 0], [0.34, 0.14], [0, 0.24]], 0, -0.46, 0, 10);
  both((s) => {
    const side = (r, x, out) => plate(b, out ? 0xe0b498 : 0xb89880, (s > 0 === out ? curve(r) : curve(r).reverse()).map((p) => [s * x, ...p]));
    side(0.61, 0.53, true); side(0.6, 0.5, false);
    b.bar("metal", YELLOW, s * 0.2, 0.05, 0, s * 0.2, -0.42, 0.25, 0.09).bar("metal", RUST, s * 0.2, 0.2, 0.42, s * 0.2, -0.4, 0.5, 0.07);
  });
  times(5, (i, t) => b.box("metal", STEEL, mix(-0.44, 0.44, t), -0.5, -0.62, 0.11, 0.1, 0.3, 0.1));
  b.rod("metal", STEEL, -0.3, 0, 0, 0.3, 0, 0, 0.07, 8).rod("metal", STEEL, -0.28, 0.2, 0.42, 0.28, 0.2, 0.42, 0.05, 7);
}

// ---------- things that were left behind ----------
// A cart on rails with ore in it. The rails run along z.
function cart(b, tones) {
  b.shade(1.1, 1.8, 0.6).box("metal", RUST, 0, 0.32, 0, 0.72, 0.14, 1.75);
  tub(b, 0xe0b498, [0.36, 0.6, 0.46], [0.6, 0.85, 1.12]); tub(b, STEEL, [0.64, 0.89, 1.08], [0.64, 0.89, 1.18]);
  both((s) => { for (const z of [-0.45, 0, 0.45]) b.bar("metal", STEEL, s * 0.38, 0.46, z * 0.8, s * 0.63, 1.1, z, 0.07); for (const z of [-0.5, 0.5]) disc(b, "metal", 0xc8b4a4, s * 0.4, 0.27, z, 0.21, 0.09); b.box("metal", STEEL, 0, 0.34, s * 0.98, 0.16, 0.1, 0.26); });
  times(9, (i) => { const a = i * 2.4, r = sqrt(i) * 0.2, k = 0.42 - i * 0.012; (i % 3 ? lump : rock)(b, cos(a) * r * 0.75, 1.14, sin(a) * r * 1.15, k, ...(i % 3 ? [tones] : [])); });
}
// Rails on sleepers from here along z. They lie so deep in the dust that nobody trips over them.
function rails(b, z0, z1) {
  both((s) => b.box("metal", 0xc0a490, s * 0.4, 0, (z0 + z1) / 2, 0.07, 0.1, z1 - z0));
  for (let z = z0 + 0.3; z < z1; z += 0.75) b.box("wood", pick([WOOD, 0xe0c8b0]), wob(0.06), 0, z, 1.35, 0.055, 0.2, 0, wob(0.08));
}
// A warning on a board between two posts, at the height y.
function notice(b, y, w) {
  both((s) => b.box("grain", 0xb09070, s * w * 0.4, 0, -0.05, 0.09, y + w * 0.62, 0.07));
  b.box("grain", 0xd8bc98, 0, y, 0, w + 0.1, w / 2 + 0.1, 0.05).sign("noentry", 0, y + 0.05, 0.03, w);
}
// The mouth of an old gallery: two frames of heavy timber, packed stones over them, and behind them the dark. It looks along +z.
function gallery(b) {
  const board = () => pick([WOOD, 0xe0c8b0, 0xd8c0a8]);
  b.box("plain", 0x5c4c3e, 0, 0, -1.7, 3.2, 3.2, 0.1).smear("soot", 0xffffff, 0, -0.3, -1.64, 3.2, 3.1, 0, 0.9);
  for (const z of [0, -1.35]) { both((s) => b.box("wood", WOOD, s * 1.22, 0, z, 0.32, 2.35, 0.32, 0, 0, s * 0.05)); b.box("wood", 0xf4e0c8, 0, 2.3, z, 3.3, 0.34, 0.36); }
  both((s) => times(5, (i) => b.box("wood", board(), s * 1.4, 0.02 + i * 0.47, -0.7, 0.07, 0.42, 1.7)));
  times(9, (i) => rock(b, -1.5 + (i % 5) * 0.75 + (i > 4 ? 0.38 : 0), i > 4 ? 3.05 : 2.72, -0.25, 0.8, 0.5, 0.7, { n: 8 }));
  // Rubble lies on both sides of it.
  heap(b, -2.6, -0.3, 1.5, 1.1, { tile: "dirt", hex: DUST, n: 12, stones: 5 }); heap(b, 2.6, -0.4, 1.4, 0.9, { tile: "dirt", hex: DUST, n: 12, stones: 4 });
  b.bar("wood", board(), -1.45, 1.05, 0.2, 1.45, 0.75, 0.2, 0.2, 0.05).box("wood", 0xe8d4bc, 0.1, 1.62, 0.22, 1.3, 0.7, 0.05, 0, 0, 0.05).sign("noentry", 0.1, 1.67, 0.25, 1.2, undefined, 0, { roll: 0.05 });
}
// The wooden drum of the cable for the poles.
function drum(b) {
  b.shade(1.5, 1.2, 0.5);
  both((s) => {
    disc(b, "grain", 0xe0c8a8, s * 0.43, 0.82, 0, 0.82, 0.08, 18); disc(b, "metal", STEEL, s * 0.48, 0.82, 0, 0.24, 0.04, 12); disc(b, "plain", 0x6a5c50, s * 0.505, 0.82, 0, 0.09, 0.01, 8);
    for (const z of [-0.4, 0.4]) b.box("grain", 0xc09c78, s * 0.49, 0.14, z, 0.05, 1.36, 0.18);
  });
  disc(b, "plain", 0x7c7068, 0, 0.82, 0, 0.5, 0.8, 14);
  times(5, (i) => b.ring("plain", 0x8a7c70, -0.31 + i * 0.155, 0.82, 0, 0.5, 0.08, 0, 0, P / 2, 14, 4));
}
// Pipes of concrete, two below and one on top. They lie along z.
function pipes(b, r = 0.55, l = 2.4) {
  b.shade(2.6, 2.4, 0.5);
  for (const [x, y] of [[-r - 0.02, r], [r + 0.02, r], [0, r * 2.74]]) b.lathe("concrete", pick([0xf4e8d8, BASE]), [[r * 0.8, -l / 2], [r, -l / 2], [r, l / 2], [r * 0.8, l / 2], [r * 0.8, -l / 2]], x, y, wob(0.2), 14, P / 2);
}
// The tyre of a dump truck, as high as a man when it stands. Heavy lugs run over its tread, earth has filled its middle.
function tyre(b, x, y, z, rx = 0, rz = 0, k = 1, n = 16) {
  b.frame(x, y, z, rx, 0, rz, () => {
    b.lathe("plain", 0x7a7066, [[0.5, -0.22], [0.56, -0.29], [0.8, -0.33], [0.95, -0.29], [0.95, 0.29], [0.8, 0.33], [0.56, 0.29], [0.5, 0.22], [0.5, -0.22]], 0, 0, 0, n).lathe("dirt", DUST, [[0, -0.18], [0.51, -0.1], [0.51, 0.1], [0, 0.18]], 0, 0, 0, 10);
    times(n * 2, (i) => { const a = (i / n) * P, s = i % 2 ? 1 : -1; b.box("plain", 0x6e645a, sin(a) * 0.96, s * 0.15 - 0.17, cos(a) * 0.96, 0.17, 0.34, 0.12, 0, a, s * 0.5); });
  }, k);
}

// ---------- the end of the road ----------
// The tower of the crusher: steel legs, a house of tin on top, a funnel below it, a lamp that still burns.
function crusher(b) {
  b.shade(5.4, 5.4, 0.5);
  both((x) => both((z) => b.box("metal", RUST, x * 2, 0, z * 2, 0.3, 4.7, 0.3).box("concrete", BASE, x * 2, 0, z * 2, 0.8, 0.35, 0.8)));
  for (const [x, z, X, Z] of [[-2, 2, 2, 2], [-2, -2, 2, -2], [-2, -2, -2, 2], [2, -2, 2, 2]]) b.bar("metal", RUST, x, 0.5, z, X, 4.4, Z, 0.1).bar("metal", RUST, X, 0.5, Z, x, 4.4, z, 0.1).bar("metal", RUST, x, 2.4, z, X, 2.4, Z, 0.14);
  b.box("metal", STEEL, 0, 4.6, 0.3, 5.4, 0.18, 5.4).box("sheet", 0xf4dcc4, 0, 4.78, 0, 4.2, 3.5, 4.2).box("sheet", 0xe8c4a4, 0, 8.4, 0, 4.7, 0.12, 5, 0.14);
  b.box("sheet", 0xf0d0b0, 0.7, 8.4, -0.6, 1.8, 1.7, 1.8).box("sheet", 0xe8c4a4, 0.7, 10.1, -0.6, 2.2, 0.1, 2.2, 0, 0, 0.12);
  tub(b, YELLOW, [0.5, 0.5, 2.7], [1.7, 1.7, 4.6]); heap(b, 0, 0, 1.7, 1, { stones: 5 });
  // The band that feeds it runs in a tunnel of tin, up from a heap of ore on the right.
  b.frame(2.1, 6.3, -0.4, 0.6, P / 2, 0, () => { truss(b, 9.6, 1.5, 0.3, 8, 0.12); b.box("sheet", 0xf0d4b8, 0, 0.3, 4.8, 1.5, 1.3, 9.6).box("sheet", 0xe0bc9c, 0, 1.6, 4.8, 1.8, 0.08, 9.8); });
  b.frame(6, 0, -0.4, 0, P / 2, 0, () => legs(b, 3.4, 0)); heap(b, 10.4, 0.4, 3.4, 2.3, { tile: "rock", hex: 0xffd8bc, stones: 5 });
  // Windows, a door, the rail of the platform, the lamp. Somebody has left the light on.
  both((s) => b.box("metal", STEEL, s * 1.25, 6.1, 2.1, 1.1, 1.1, 0.08).box(s < 0 ? "!plain" : "plain", s < 0 ? 0xff9a38 : 0x8a8880, s * 1.25, 6.2, 2.12, 0.9, 0.9, 0.08).box("metal", STEEL, s * 1.25, 6.2, 2.15, 0.06, 0.9, 0.06).box("metal", STEEL, s * 1.25, 6.62, 2.15, 0.9, 0.06, 0.06)); b.box("metal", RUST, 0, 4.78, 2.1, 0.9, 1.9, 0.08);
  times(7, (i, t) => b.box("metal", STEEL, mix(-2.6, 2.6, t), 4.78, 2.95, 0.05, 1, 0.05)); for (const y of [5.25, 5.75]) b.rod("metal", STEEL, -2.6, y, 2.95, 2.6, y, 2.95, 0.03, 5);
  b.rod("metal", STEEL, -1.9, 8.2, 2.2, -1.9, 8, 3, 0.05, 6).lathe("metal", STEEL, [[0.32, 0], [0.12, 0.2], [0, 0.22]], -1.9, 7.75, 3, 10).ball("!plain", 0xffa848, -1.9, 7.72, 3, 0.17, 0.13, 0.17, 9, 6);
}
// A dump truck with its body raised. Its front looks along +z.
function truck(b) {
  b.shade(3.6, 6.4, 0.6);
  both((s) => { for (const [x, z] of [[1.4, 1.75], [1.5, -1.65]]) { tyre(b, s * x, 0.95, z, 0, P / 2, 0.94, 14); disc(b, "metal", YELLOW, s * (x + 0.06), 0.95, z, 0.5, 0.5); disc(b, "metal", RUST, s * (x + 0.1), 0.95, z, 0.2, 0.5, 8); } disc(b, "plain", 0x8a7e72, s * 0.86, 0.95, -1.65, 0.93, 0.56, 14); });
  b.box("metal", RUST, 0, 1, -0.2, 1.3, 0.5, 5.4).box("metal", YELLOW, 0, 1.05, 2.9, 3.1, 0.6, 0.5).soft("metal", YELLOW, -0.55, 1.6, 2.25, 1.9, 1.25, 1.6, 0.08);
  times(5, (i) => b.box("metal", STEEL, -0.55, 1.75 + i * 0.2, 3.06, 1.5, 0.07, 0.04).box("metal", STEEL, 0.64, 0.45 + i * 0.27, 3.2, 0.46, 0.05, 0.1));
  both((s) => b.soft("*plain", 0xf0ead8, s * 1.25, 1.2, 3.15, 0.34, 0.3, 0.1, 0.05).box("metal", STEEL, 0.64 + s * 0.23, 0.4, 3.2, 0.05, 1.3, 0.07));
  cab(b, 1, 1.6, 2.1, 1.5);
  // The body turns around its hinge at the back. Its roof once kept stones off the cab.
  b.frame(0, 1.55, -2.7, -0.72, 0, 0, () => {
    const half = (w, y) => [[w * 0.8, y], [w, y + 0.35], [w, 1.55], [w - 0.1, 1.55], [w * 0.9 - 0.1, y + 0.4], [w * 0.75 - 0.05, y + 0.1]];
    b.loft("metal", OCHRE, [[-0.5, 0.5, 1.2], [0.2, 0, 1.55], [3.6, 0, 1.6], [4.5, 0.85, 1.6]].map(([z, y, w]) => [...half(w, y).map(([x, v]) => [x, v, z]), ...half(w, y).reverse().map(([x, v]) => [-x, v, z])]), { crease: 0.9 });
    b.box("metal", OCHRE, 0, 0.8, 4.5, 3.2, 0.8, 0.12).box("metal", YELLOW, 0, 1.52, 5.3, 3.3, 0.1, 1.8);
    times(5, (i, t) => { const z = mix(0.3, 4, t); both((s) => b.box("metal", RUST, s * 1.64, 0.3, z, 0.12, 1.25, 0.14)); b.box("metal", RUST, 0, -0.12, z, 2.7, 0.14, 0.14); });
  });
  both((s) => ram(b, s * 0.45, [0.3, 1.4], [-0.1, 2.7], [-0.35, 3.5], 0.12));
}
// Something at the end of the road, x to the right and z metres behind it. See ends.js, which needs this file, so its own
// helper cannot be used here. The shape in the fog is made of all faces of the real thing, as they are seen from 40 m before
// the end: so nothing jumps when the one turns into the other. For that both have to be drawn with the same random numbers.
const own = (x, z, build) => ({
  t: "own", x, z, draw(b) { reseed(z * 9 + 1); build(b); },
  get outline() {
    const b = new Batch().at(0, 0), list = [];
    this.draw(b);
    for (const { solid: q } of b.squares.values()) for (let i = 0; q && i < q.i; i += 3) {
      const [p, r, s] = [0, 1, 2].map((j) => { const [X, Y, Z] = q.pos.subarray(q.idx[i + j] * 3), k = (40 + z) / (40 + z - Z); return [(x + X) * k - x, 1.65 + (Y - 1.65) * k]; });
      if ((r[0] - p[0]) * (s[1] - p[1]) - (s[0] - p[0]) * (r[1] - p[1]) < 0.01) continue;
      // Each one is a little larger than it should be, or thin lines of light would show between them.
      const c = [0, 1].map((j) => (p[j] + r[j] + s[j]) / 3);
      list.push([p, r, s].map((v) => { const l = 1 + 0.04 / hypot(v[0] - c[0], v[1] - c[1]); return [mix(c[0], v[0], l), mix(c[1], v[1], l)]; }));
    }
    return list;
  },
});
// What stands at this place, for everybody who comes out of the fog there.
export const end = {
  wide: 70, at: 0, list: [
    own(12.6, 11, crusher), own(-11.2, 8, (b) => b.frame(0, 0, 0, 0, 1.2, 0, () => truck(b))),
    own(-18, 11, (b) => heap(b, 0, 0, 5, 4)), own(-25.4, 15, (b) => heap(b, 0, 0, 6.4, 5.2, { tile: "dirt", hex: DUST })),
    // The wall goes around the whole place. It dips in the middle, there the road leads into the light.
    own(0, 22, (b) => b.frame(0, 0, 0, 0, P / 2, 0, () => wall(b, 1, [[-36, -7, 0.2, 0], [-30, -6, 3, 1.4], [-24, -3, 3.8, 2.8], [-20, -1, 3.4, 1.4], [-13, 0, 2.4, 0], [0, 1, 1.7, 0], [14, 0, 2.6, 0], [20, -2, 3.4, 1.4], [25, -4, 3.8, 2.8], [31, -7, 3, 1.4], [37, -8, 0.2, 0]]))),
  ],
};

// ---------- the horizon ----------
// Steps of the pit that go down from the edge of the picture. Grey lines are the ways on the steps.
function steps(c, h, x, y, dir, n) {
  const from = x, line = [[x, y]];
  times(n, () => { x += dir * (50 + rand() * 110); line.push([x, y + rand() * 4]); const d = 22 + rand() * 26; x += dir * d * 0.35; y += d; line.push([x, y]); });
  c.fillStyle = "#fff"; c.beginPath(); c.moveTo(from, h); line.forEach((p) => c.lineTo(...p)); c.lineTo(x + dir * 90, h); c.fill();
  c.strokeStyle = "#999"; c.lineWidth = 3;
  line.forEach(([p, q], i) => { if (i % 2 || !i) return; c.beginPath(); c.moveTo(p, q); for (let u = p; abs(u - from) > 60; u -= dir * 50) c.lineTo(u, q + rand() * 4); c.stroke(); });
}
// A heap of waste rock, more or less flat on top.
function spoil(c, h, x, y, r, flat = 0.1) {
  c.fillStyle = "#fff"; c.beginPath(); c.moveTo(x - r, h);
  for (const [u, v] of [[-0.55, mix(h, y, 0.5) + rand() * 8], [-flat, y], [flat, y + 3 + rand() * 8], [0.5, mix(h, y, 0.52)], [1, h]]) c.lineTo(x + r * u, v);
  c.fill();
}
const stroke = (c, w, ...pts) => { c.strokeStyle = "#fff"; c.lineWidth = w; c.beginPath(); pts.forEach((p) => c.lineTo(...p)); c.stroke(); };
function mast(c, x, y, high, w, arms = 0) {
  const at = (s, u) => [x + s * w * (1 - u * 0.86), y - high * u];
  both((s) => { stroke(c, 4, at(s, 0), at(s, 1)); times(7, (i) => stroke(c, 2.5, at(s, i / 7), at(-s, (i + 1) / 7))); });
  times(arms, (i) => { const v = y - high * (0.74 + i * 0.13), u = w * (1.5 - i * 0.3); stroke(c, 4, [x - u, v], [x + u, v]); });
}
const sky = (paint) => [
  paint.row(5, (c, w, h) => { for (const [x, y, r, flat] of [[700, 0.5, 260, 0.3], [1000, 0.62, 230, 0.4], [1330, 0.52, 270, 0.34]]) spoil(c, h, x, h * y, r, flat); steps(c, h, 0, h * 0.24, 1, 6); steps(c, h, w, h * 0.2, -1, 6); }),
  paint.row(9, (c, w, h) => {
    for (const [x, y, r, flat] of [[120, 0.4, 330, 0.2], [470, 0.55, 230], [740, 0.68, 190], [1360, 0.66, 200], [1600, 0.5, 260, 0.06], [1930, 0.38, 330, 0.25]]) spoil(c, h, x, h * y, r, flat);
    mast(c, 300, h * 0.62, 230, 20, 3); mast(c, 1760, h * 0.62, 210, 18, 3);
    // The tower of an old shaft with its wheel and its slanted leg, and a band that throws waste on top of a heap.
    mast(c, 1455, h * 0.68, 170, 17); stroke(c, 6, [1456, h * 0.68 - 160], [1530, h * 0.72]); c.lineWidth = 4; c.beginPath(); c.ellipse(1455, h * 0.68 - 176, 11, 22, 0, 0, 7); c.stroke();
    stroke(c, 6, [590, h * 0.76], [462, h * 0.5]);
  }),
];

export const quarry = {
  sky, air: 0xc0b8a4, drift: [0xc8a878, 0xb89060, 0xd8c098, 0xa87848],
  // The ground of the pit lies under the whole road, the field is laid over it.
  ground: { lane: ["dirt", [1, 0.76, 0.56]], stones: ["gravel", [1, 0.8, 0.62]], field: ["dirt", [1.3, 1, 0.78]], turf: [1.9, 0.98, 0.7], middle: 0.4, mix: 0.35 },
  build(k) {
    const { b, put, length } = k, far = (from, to) => from + (to - from) * sqrt(rand());
    b.still = b.loose = true; field(b); b.still = b.loose = false;
    // Everything in the field stands on the straw, and so does its shadow.
    b.base = STRAW;
    put("barrier", -5.4, 2, 0.5); put("cone", 4.7, 3.2); put("tires", 5.4, 4); k.fence(-5, 8, -4.8, 24); put("plough", 6.4, 17, 0.7);
    dead(b, -8.8, 18, 5.4, 0.4); dead(b, 9.6, 45, 5, 2.6);
    // 38 m: the boulders. The frost has split the biggest one, and somebody steps out from behind them.
    // Their shapes do not depend on what was built before.
    reseed(11); b.at(0, -38);
    split(b.shade(5.6, 4.4, 0.6, -8.4, -0.4), -8.4, -0.4, 4.6, 3.3, 4.2, 0.35, 0.9);
    for (const [x, m, w, h, d, hex] of [[-6.8, 33.2, 3, 1.7, 2.6, 0xf4d0a8], [-6.7, 43.6, 2.8, 1.8, 3, 0xf0c498], [-11.6, 34.4, 3.6, 2.5, 3.2, 0xecc098], [-11.8, 42.6, 4, 2.8, 3.6, 0xf4cca0]]) rock(b.shade(w, d, 0.6, x, 38 - m), x, 0, 38 - m, w, h, d, { n: 30, hex });
    for (const [x, m, w] of [[-5.2, 35.6, 0.8], [-5.4, 31.6, 0.6], [-8.8, 32.6, 1], [-5.3, 41.4, 0.9], [-8.8, 45, 1.1], [-4.9, 45.8, 0.5], [6.3, 40.5, 0.9], [7, 41.4, 0.6]]) rock(b, x, 0, 38 - m, w, w * 0.7, w * 1.1, { n: 10 });
    // 53 m: here the ground of the quarry begins.
    posts(b, -5.2, 53, -15.4, 56); posts(b, 5.3, 53, 15.4, 50); b.at(-5.4, -51.4, 0.2); notice(b, 1, 0.9);
    // 72 m: the poles, and the drum their cable came on.
    line(b); b.at(-6.3, -64, 0.5); drum(b);
    // The way is still one between fields: straw hides the edge of the field and grows between the ruts.
    weeds(b, -14, 84, 0.135);
    const straw = (x, m, w, d) => b.at(0, -m).mark("sand", pick([0xf4ecb4, 0xe8dca4]), x, 0, w, d, wob(0.4), 0.85);
    both((s) => { for (let m = -8; m < 82; m += 1.7) straw(s * (4.1 + wob(0.4)), m, 1.3 + rand() * 0.8, 2.4 + rand() * 1.4); });
    times(40, () => straw(wob(0.7), 80 * rand() ** 1.3, 0.9 + rand() * 0.9, 1.6 + rand() * 2.4));
    times(46, () => { b.at(0, -2 - 84 * rand() ** 1.2); weed(b, wob(0.8), 0, 0.13 + rand() * 0.12); });
    b.base = 0;
    // The road cuts through a hill and is in the pit. The walls make room for the excavator, the gallery and the conveyor.
    b.at(0, 0);
    wall(b, -1, [[75.6, 11, 0.05, 0], [82, 9.4, 0.8, 0], [89, 8.4, 1.6, 0], [96, 7.9, 2.5, 0.2], [104, 7.9, 3, 1.6], [120.4, 7.9, 3.4, 2.2], [121.8, 8.1, 3.5, 2.2, 2.6], [124.6, 8.1, 3.5, 2.3, 2.6], [126, 7.9, 3.4, 2.3], [132, 9, 3.4, 2.6], [135, 14, 3.5, 2.6], [138, 20, 3.6, 2.8], [150, 22, 4, 3], [165, 24, 4, 3], [175, 26, 3.4, 2], [182, 31, 0.3, 0]], 97);
    wall(b, 1, [[75.6, 12, 0.05, 0], [82, 10, 0.8, 0], [90, 8.8, 1.6, 0], [95, 9.4, 2.2, 0.2], [101, 14.8, 2.8, 0.6], [107, 15.6, 3.4, 1.2], [112, 14.8, 3.4, 1.6], [118, 8.2, 3.2, 1.9], [121, 7.8, 3.2, 2], [140, 7.9, 3.6, 2.6], [154, 8.5, 3.8, 2.8], [159, 13, 4, 3], [163, 21, 4.2, 3], [168, 30, 4, 2.6], [173, 37, 0.3, 0]], 97);
    posts(b, 13.4, 124, 13.6, 149, 5.4, 6.4, [0.5, 0.92]); posts(b, -13.2, 106, -13.6, 129, 4.7, 5.6, [0.5, 0.92]);
    // In some places the wall has given way.
    for (const [x, m, r, h, clay] of [[-9, 101, 2.6, 2], [-9.2, 113, 2.8, 2.2, 1], [9, 126, 2.4, 1.7, 1], [9.2, 137, 3, 2.3], [9.4, 151, 2.8, 2, 1], [16, 104, 3, 2.2]]) { b.at(0, -m); heap(b, x, 0, r, h, { ...(clay ? { hex: CLAY } : { tile: "dirt", hex: DUST }), stones: 5, n: 14 }); }
    b.at(-6.3, -91).shade(2, 2, 0.5); tyre(b, 0, 0.3, 0); tyre(b, 0.2, 0.93, 0.14, 0.05, 0.03);
    b.at(6.4, -92.6, 0.5).shade(1.2, 2, 0.5); tyre(b, 0, 0.78, 0, P / 2, 0.12);
    // 107 m: the excavator.
    b.at(10.6, -107, -P / 2 + 0.22); digger(b);
    // 123 m: rails come out of an old gallery and cross the road.
    b.at(-8.2, -123.2, P / 2); gallery(b); rails(b, -1.6, 15.2); b.at(6.1, -123.2, P / 2 + 0.02); cart(b, IRON);
    // 142 m: the conveyor and the heap below its end.
    b.at(-7.1, -144.2, -1.24); conveyor(b); b.at(-15, -140); heap(b, -3, 0, 5.2, 4.3, { stones: 14 });
    b.at(-7.4, -157, 1.1); pipes(b); put("crates", 6.8, 161, -1.2);
    for (const [x, m, hex] of [[6.6, 133, RUST], [7.2, 133.8, 0x9cb0b0], [6.2, 162.6, RUST]]) put("barrel", x, m, x, { hex });
    for (const [x, m, tones, hex] of [[6.9, 127.6, COPPER], [-6.6, 127, COAL, 0xa09488], [-6.4, 104, IRON], [7, 149, IRON]]) { b.at(0, -m); ore(b, x, tones, hex); }
    k.gate("quarry");
    weeds(b, 84, length + 16, 0.5, true);
    // Tracks of the machines, dust and broken stone, more and more of it.
    for (const [x, m, t] of [[4.6, 100, 0.7], [6.6, 103.6, 1.1], [-5, 136, -0.5], [-8, 138.6, -0.95], [5.4, 158, 0.6], [8, 161, 0.9], [-4.6, 164, -0.4], [-6.4, 168, -0.45]]) b.at(0, -m).mark("tyres", 0xb89070, x, 0, 2.3, 4.6, -t, 0.55, 0.026);
    times(55, () => b.at(0, -far(30, length + 10)).mark("rubble", pick([0xd8e4d8, 0xc4d0c4, 0xe8e8dc]), wob(15), 0, 1.4 + rand() * 2, undefined, rand() * 6, 0.9, 0.024 + rand() * 0.01));
    times(50, () => { const m = far(60, length + 10), w = 1.5 + rand() * (m < 92 ? 0.6 : 2.6); b.at(0, -m).mark("sand", pick([0xffc890, 0xffd8b0, 0xf0b888]), side() * (1.4 + w / 2 + rand() * (m < 92 ? 0.3 : 4.5)), 0, w, 3 + rand() * 4, wob(0.3), 0.7, 0.022); });
    // Stones lie along the way, but not on the rails.
    times(80, () => { const m = far(8, length + 4), w = 0.12 + rand() ** 3 * 0.6, x = side() * (4.35 + w / 2 + rand() ** 2 * 3.4); if (abs(m - 123.2) > 1.6) { b.at(0, -m); rock(b, x, 0, 0, w, w * 0.7, w * 1.1, { n: 5 }); } });
  },
};
// Some of it also lies in the field between the edges.
export { cart, conveyor, crusher, dead, digger, disc, drum, gallery, heap, hull, ore, pipes, plate, pole, posts, rails, rock, RUST, split, stone, tub, truck, truss, tyre, weed, wire };
