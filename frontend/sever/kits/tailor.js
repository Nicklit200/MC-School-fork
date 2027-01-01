// How his new clothes are cut for the table: a few big clean faces, as on himself, see tools/people. A thing is told as rows of points
// of his own body, [to the side, up, to the front] in metres, for any state it can be in; a stage lays it down on the paper. Only
// numbers here. What is soft and round still comes from skin.js.
import { hull, mix, row } from "../skin.js";

const { cos, floor, hypot, max, min, sign, sin, PI: P } = Math;

// ---------- where it lies ----------
// From his body to the paper: k: so large, y: what lies in the middle, yaw and pitch: from where one looks at it. It is pressed flat to so
// much of its depth, z, but lit as if it were so much deeper than it is, deep, like the picture on a coin. low: the deepest point of all of it,
// this touches the table.
export function stage({ k = 1, x = 0, y = 0, z = 0.24, low = -0.14, yaw = 0, pitch = 0, deep: far = 1.25 }) {
  const cy = cos(yaw), sy = sin(yaw), cp = cos(pitch), sp = sin(pitch);
  return ([a, u, f], more = 0) => { const p = a * cy + f * sy, d = f * cy - a * sy, q = u - y, deep = q * sp + d * cp; return [(p - x) * k, (d * sp - q * cp) * k, -(0.009 + (deep - low) * z * k + more), -deep * k * far]; };
}
// The other side of him.
export const other = (rows) => rows.map((r) => [...r].reverse().map(([x, ...p]) => [-x, ...p]));
// The same on both sides of his middle: rows of [x, z, y], from there outwards.
export const both = (y, l) => [...l.map(([x, z, h = y]) => [-x, h, z]).reverse(), ...l.map(([x, z, h = y]) => [x, h, z])];
// Numbers as they stand in the files of his clothes, in millimetres: so many points in a row, three numbers each.
export const cage = (n, list) => Array.from({ length: list.length / n / 3 }, (_, i) => Array.from({ length: n }, (_, j) => [0, 1, 2].map((c) => list[(i * n + j) * 3 + c] / 1000)));

// ---------- faces ----------
// A place between the corners of a cage: v down its rows, u across.
export const spot = (rows, v, u, ring = false) => { const n = rows[0].length, i = max(0, min(rows.length - 2, floor(v))), j = ring ? floor(u) : max(0, min(n - 2, floor(u))), p = v - i, q = u - j, a = rows[i], b = rows[i + 1], l = ((j % n) + n) % n, r = ring ? (l + 1) % n : l + 1; return a[l].map((_, c) => mix(mix(a[l][c], a[r][c], q), mix(b[l][c], b[r][c], q), p)); };
// The same cage in finer steps: n down and m across in each of its fields. fn(point, v, u) moves it.
export function finer(rows, n, m, { ring = false, fn = (p) => p } = {}) { const R = (rows.length - 1) * n, C = (ring ? rows[0].length : rows[0].length - 1) * m; return Array.from({ length: R + 1 }, (_, i) => Array.from({ length: ring ? C : C + 1 }, (_, j) => fn(spot(rows, i / n, j / m, ring), i / n, j / m))); }

// Every field between four points is one plane, its edges only a little soft. Rows from above downwards, from the left to the right, as in
// hull(). low: how soft, 0 is a cut stone, 1 is round.
export function faces(rows, { ring = false, flip = false, low = 0.3 } = {}) {
  const R = rows.length - 1, C = rows[0].length, W = ring ? C : C - 1, F = new Float64Array(R * W * 3), V = new Float64Array((R + 1) * C * 3), pos = new Float32Array(R * W * 18), nor = new Float32Array(R * W * 18), s = flip ? 1 : -1;
  const at = (i, j) => rows[i][j % C], deep = (p) => p[3] ?? p[2];
  for (let i = 0; i < R; i++) for (let j = 0; j < W; j++) {
    const a = at(i, j), b = at(i, j + 1), c = at(i + 1, j + 1), d = at(i + 1, j), ux = deep(c) - deep(a), uy = c[0] - a[0], uz = c[1] - a[1], vx = deep(d) - deep(b), vy = d[0] - b[0], vz = d[1] - b[1], x = (uy * vz - uz * vy) * s, y = (uz * vx - ux * vz) * s, z = (ux * vy - uy * vx) * s, l = hypot(x, y, z) || 1, o = (i * W + j) * 3;
    F[o] = x / l; F[o + 1] = y / l; F[o + 2] = z / l;
    for (const q of [i * C + j, i * C + ((j + 1) % C), (i + 1) * C + ((j + 1) % C), (i + 1) * C + j]) { V[q * 3] += x; V[q * 3 + 1] += y; V[q * 3 + 2] += z; }
  }
  for (let q = 0; q < V.length; q += 3) { const l = hypot(V[q], V[q + 1], V[q + 2]) || 1; V[q] /= l; V[q + 1] /= l; V[q + 2] /= l; }
  const order = flip ? [0, 1, 2, 0, 2, 3] : [0, 3, 2, 0, 2, 1];
  let e = 0;
  for (let i = 0; i < R; i++) for (let j = 0; j < W; j++) {
    const f = (i * W + j) * 3, l = [[i, j], [i, j + 1], [i + 1, j + 1], [i + 1, j]];
    for (const q of order) {
      const [a, b] = l[q], p = at(a, b), v = (a * C + (b % C)) * 3, x = mix(F[f], V[v], low), y = mix(F[f + 1], V[v + 1], low), z = mix(F[f + 2], V[v + 2], low), n = hypot(x, y, z) || 1;
      pos[e] = p[2]; pos[e + 1] = p[0]; pos[e + 2] = p[1]; nor[e] = x / n; nor[e + 1] = y / n; nor[e + 2] = z / n;
      e += 3;
    }
  }
  return { pos, nor };
}
const ORDER = [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]];

// Something hard: the outside of it, a narrow edge that catches the light all around, and then it goes back to the cloth. rim: how broad
// this edge is, in metres, back: how deep it goes, n and m: in so many steps every field of it, for what gives way.
export function plate(rows, { rim = 0.007, back = 0.035, drop = 0.005, wide = 0.004, n = 1, m = 1 } = {}) {
  const R = rows.length - 1, C = rows[0].length - 1, far = (a, b) => hypot(...a.map((v, c) => v - b[c])), mean = (l) => l.reduce((a, b) => a + b, 0) / l.length, e = (n) => min(0.4, rim / (n || 1));
  const top = e(mean(rows[0].map((p, j) => far(p, rows[1][j])))), low = e(mean(rows[R].map((p, j) => far(p, rows[R - 1][j])))), left = e(mean(rows.map((r) => far(r[0], r[1])))), right = e(mean(rows.map((r) => far(r[C], r[C - 1]))));
  const steps = (a, b, all, q) => { const l = [a, ...Array.from({ length: all - 1 }, (_, i) => i + 1), all - b]; return [-1, 0, ...l.slice(1).flatMap((v, i) => Array.from({ length: q }, (_, k) => mix(l[i], v, k / q))), all - b, all, all + 1]; }, vs = steps(top, low, R, n), us = steps(left, right, C, m), mid = mean(rows.flat().map((p) => p[0]));
  return vs.map((v) => us.map((u) => { const [x, y, z] = spot(rows, max(0, min(R, v)), max(0, min(C, u))), out = v < 0 || v > R || u < 0 || u > C, on = v <= 0 || v >= R || u <= 0 || u >= C; return [x + (out ? sign(x - mid) * wide : 0), y, z - (out ? back : on ? drop : 0)]; }));
}
// What is below it, never seen: without it the light would shine through it, and all it throws is the shadow of a frame.
export const below = (rows, hex = 0x404040) => ["plain", hex, rows.map((r) => [r[0], r[r.length - 1]]), { flip: true, low: 1, fine: true }];
// What closes something hollow, a leg or a helmet, at this row of it. Without it the lamp shines through, and its shadow has a hole.
export const lid = (ring, hex = 0x1d1f18) => { const mid = [0, 1, 2, 3].map((i) => ring.reduce((a, p) => a + p[i], 0) / ring.length); return ["plain", hex, [ring, ring.map(() => mid)], { ring: true, low: 0, fine: true }]; };
// Which part of such a plate a corner of it belongs to: 2 its edge, 1 its side, 0 its face. R and C: the last of its rows and columns.
export const part = (i, j, R, C) => { const a = min(i, j, R - i, C - j); return a === 0 ? 1 : a === 1 ? 2 : 0; };

// ---------- a list of skins ----------
// [kind, colour, rows, more], as in skin.js. low: faces instead of a round skin. paint(i, j): the colour of a corner, by its row and its
// column. lit([x, along, down]): the colour of a corner by where it looks, for what is polished: there stands the lamp. fine: too small for
// the page with the drawing, lines: what the pen draws of it there. weave: so many times finer than usual are its threads.
const form = (rows, how) => (how?.low !== undefined ? faces(rows, how) : hull(rows, how)), family = (kind) => (["wood", "bark", "rock", "canvas"].includes(kind) ? "atlas" : kind);
export function lay(o, list) {
  for (const [kind, hex, rows, how = {}] of list) {
    const { paint, lit, ring, fine, thin, lines, weave = 2.1, fade = 0.16, worn = 0 } = how, W = ring ? rows[0].length : rows[0].length - 1, all = (rows.length - 1) * W * 6, f = form(rows, how);
    let ink = lit ? (c, a, b, x, i) => c.setHex(lit([0, 1, 2].map((q) => f.nor[i * 3 + q]))) : how.ink;
    if (paint) { const old = how.ink, hue = []; ink = (c, a, b, x, i) => { const q = floor(i / 6) % (all / 6), [di, dj] = ORDER[i % 6], v = i < all ? paint(floor(q / W) + di, ((q % W) + dj) % rows[0].length) : undefined; if (v !== undefined) c.multiply((hue[v] ??= c.clone().setHex(v))); old?.(c, a, b, x, i); }; }
    o.net(kind, hex, f, { fade, worn, ink, thin, fine: weave, lines: fine ? [] : lines });
  }
}
// The same skins once more for another state, as in skin.js: only the corners move, and how it is before and after a step is kept.
export function bend(group, skins, more) {
  const now = Object.assign((group.userData.now ??= {}), more), old = (group.userData.old ??= new Map()), whole = Object.values(now).flat().every((v) => v === 0 || v === 1), key = whole && JSON.stringify(now), meshes = group.children[0].children;
  let list = whole && old.get(key);
  if (!list) {
    const kinds = new Map();
    for (const [kind, , rows, how] of skins(now)) { const k = family(kind); if (!kinds.has(k)) kinds.set(k, []); kinds.get(k).push(form(rows, how)); }
    list = [...kinds.values()].map((l) => { const all = l.reduce((n, q) => n + q.pos.length, 0), pos = new Float32Array(all), nor = new Float32Array(all); let k = 0; for (const q of l) { pos.set(q.pos, k); nor.set(q.nor, k); k += q.pos.length; } return { pos, nor }; });
    if (whole) old.set(key, list);
  }
  list.forEach(({ pos, nor }, i) => { const m = meshes[i], { position: p, normal: n } = m.geometry.attributes; p.array.set(pos); n.array.set(nor); p.needsUpdate = n.needsUpdate = true; m.frustumCulled = false; });
}
// Another colour creeps away over it along a line, from a to b on the paper: behind it stands the one it was drawn in. Light and shade stay.
const bright = (hex) => [16, 8, 0].map((s) => { const v = ((hex >> s) & 255) / 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; });
export function wipe(group, hex, u, [a, b], soft = 0.16) {
  const to = bright(hex), dx = b[0] - a[0], dy = b[1] - a[1], l = dx * dx + dy * dy || 1;
  group?.traverse((m) => {
    const c = m.geometry?.attributes.color, p = m.geometry?.attributes.position, d = m.userData;
    if (!c) return;
    if (!d.clean) { d.clean = c.array.slice(); d.far = Float32Array.from({ length: p.count }, (_, i) => ((p.getY(i) - a[0]) * dx + (p.getZ(i) - a[1]) * dy) / l); let s = 0; for (let i = 0; i < d.clean.length; i += 3) s += d.clean[i] * 0.3 + d.clean[i + 1] * 0.59 + d.clean[i + 2] * 0.11; d.mean = s / p.count || 1; }
    for (let i = 0; i < c.count; i++) { const j = i * 3, h = d.clean, v = max(0, min(1, (u * (1 + soft) - d.far[i]) / soft)), k = min(1.8, (h[j] * 0.3 + h[j + 1] * 0.59 + h[j + 2] * 0.11) / d.mean); for (let q = 0; q < 3; q++) c.array[j + q] = mix(to[q] * k, h[j + q], v); }
    c.needsUpdate = true;
  });
}

// ---------- kevlar ----------
// A roll of kevlar, yellow outside, its dark face inside: w: half of its length, r: how thick it is, at(x): its middle there.
export function bolt({ w, r, at: way, turn = 0, tape }) {
  // One that has run out is nowhere any more, not even as a line: all of it is one point in the cloth.
  const at = r > 0.001 ? way : () => way(w * 0.45), n = 14, m = 12, rows = row(m, -w, w).map((x) => { const c = at(x); return row(n - 1, 0, 2 * P - (2 * P) / n).map((v) => { const a = v + turn; return [c[0], c[1] - sin(a) * r, c[2] - cos(a) * r, -cos(a) * r]; }); });
  return [["cloth", 0xffffff, rows, { ring: true, low: 0.5, fade: 0, paint: (i, j) => ((i + j) % 2 ? 0xe9bf45 : 0xd09f28) }], ...[-1, 1].map((e) => { const c = at(e * w); return ["plain", 0xffffff, [0.02, 0.24, 0.25, 0.46, 0.47, 0.72, 0.73, 0.999].map((q) => row(n - 1, 0, 2 * P - (2 * P) / n).map((v) => [c[0] + e * 0.0005, c[1] - sin(v) * q * r, c[2] - cos(v) * q * r, c[2] - cos(v) * q * r])), { ring: true, flip: e > 0, fine: true, fade: 0, paint: (i) => (i < 2 ? 0x2a2c20 : i < 4 ? 0xd9ac3a : i < 6 ? 0x4b4f38 : 0xe0b440) }]; }), ...(tape !== undefined ? [-1, 1].map((e) => ["shiny", 0x2f6fb0, row(2, -0.016, 0.016).map((x) => { const c = at(e * w * 0.5 + x); return row(n - 1, 0, 2 * P - (2 * P) / n).map((v) => [c[0], c[1] - sin(v) * (r + 0.004) * (tape || 0.001), c[2] - cos(v) * (r + 0.004) * (tape || 0.001), -cos(v) * r]); }), { ring: true, low: 0.8, fine: true }]) : [])];
}
