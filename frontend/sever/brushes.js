// More brushes for whoever draws something that is no weapon: cloth and leather, pots and bowls, stones and meat, rope, a ground
// edge, a bundle of grass. They belong to the tools of gunparts.js and speak the same language: [along, down] on the paper, x is
// depth, and minus is towards his eyes. pens() are the same ones for the drawing on the page, see blueprint.js.
import * as T from "three";
import { mask, rings } from "./chalk.js";

const P = Math.PI, { sin, cos, max, min, hypot, round: whole, ceil } = Math;
// A die of its own, so that a thing looks the same every time.
const dice = (seed) => () => { seed = (seed * 16807 + 11) % 2147483647; return seed / 2147483647; };
// How far every corner has to go inwards: [normal of the corner], long enough that both its sides move by one.
function inwards(l) {
  const N = l.length, edge = l.map((p, i) => { const q = l[(i + 1) % N], d = hypot(q[0] - p[0], q[1] - p[1]) || 1; return [(q[1] - p[1]) / d, (p[0] - q[0]) / d]; });
  return l.map((p, i) => { const a = edge[(i || N) - 1], c = edge[i], k = 1 / max(0.45, 1 + a[0] * c[0] + a[1] * c[1]); return [(a[0] + c[0]) * k, (a[1] + c[1]) * k]; });
}
const inset = (l, n, d) => l.map((p, i) => [p[0] - n[i][0] * d, p[1] - n[i][1] * d]);
// Points at equal distances along a line, open or closed: [along, down, x, direction].
export function steps(pts, gap, closed = false) {
  const l = closed ? [...pts, pts[0]] : pts, long = l.slice(1).map((p, i) => hypot(p[0] - l[i][0], p[1] - l[i][1])), all = long.reduce((a, b) => a + b, 0), n = max(1, whole(all / gap)), out = [];
  for (let i = 0; i < n + (closed ? 0 : 1); i++) {
    let d = (all * i) / n, j = 0;
    while (j < long.length - 1 && d > long[j]) d -= long[j++];
    const u = long[j] ? min(1, d / long[j]) : 0, a = l[j], b = l[j + 1] || a;
    out.push([a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, (a[2] || 0) + ((b[2] || 0) - (a[2] || 0)) * u, Math.atan2(b[1] - a[1], b[0] - a[0])]);
  }
  return out;
}

// A skin through rows of points [along, down, x], all of them equally long: { pos, nor }, always in the same order, so whoever bends it
// later only has to lay new rows over the old ones. Rows from the left to the right, one below the other, look into his eyes, flip: the
// other way. ring: every row closes. thick: a plate on both sides of the rows with a round edge. A fourth number is how deep a point lies
// in truth: what is pressed flat on the table is lit as if it were as deep as that, like the picture on a coin.
export function hull(rows, { thick = 0, ring = false, flip = false } = {}) {
  const n = rows.length, m = rows[0].length, s = flip ? 1 : -1, pos = [], nor = [], at = (l, i, j) => l[max(0, min(n - 1, i))][ring ? (j + m) % m : max(0, min(m - 1, j))];
  const way = (i, j, k, l) => { const a = at(rows, i, j), b = at(rows, k, l); return [(a[3] ?? a[2] ?? 0) - (b[3] ?? b[2] ?? 0), a[0] - b[0], a[1] - b[1]]; }, cross = (u, v) => [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], unit = (v, k = 1) => { const l = k / (hypot(v[0], v[1], v[2]) || 1); return [v[0] * l, v[1] * l, v[2] * l]; };
  // Where a row shrinks to a point, the one beside it knows in which direction it goes.
  const N = rows.map((r, i) => r.map((_, j) => { let u = way(i, j + 1, i, j - 1), v = way(i + 1, j, i - 1, j); if (hypot(u[0], u[1], u[2]) < 1e-5) { const k = i ? i - 1 : 1; u = way(k, j + 1, k, j - 1); } if (hypot(v[0], v[1], v[2]) < 1e-5) { const k = j ? j - 1 : 1; v = way(i + 1, k, i - 1, k); } return unit(cross(u, v), s); }));
  const add = (p, q) => { pos.push(p[0], p[1], p[2]); nor.push(q[0], q[1], q[2]); }, on = (i, j, d) => { const p = at(rows, i, j), q = at(N, i, j); return [[(p[2] || 0) + q[0] * d, p[0] + q[1] * d, p[1] + q[2] * d], d < 0 ? [-q[0], -q[1], -q[2]] : q]; }, tri = (a, b, c) => { add(...a); add(...b); add(...c); };
  for (const d of thick ? [thick / 2, -thick / 2] : [0]) for (let i = 0; i < n - 1; i++) for (let j = 0; j < (ring ? m : m - 1); j++) { const a = on(i, j, d), b = on(i, j + 1, d), c = on(i + 1, j + 1, d), e = on(i + 1, j, d); if (d < 0 !== flip) { tri(a, b, c); tri(a, c, e); } else { tri(a, e, c); tri(a, c, b); } }
  if (!thick) return { pos, nor };
  // Once around its edge.
  const top = rows[0].map((_, j) => [0, j]), low = top.map(([, j]) => [n - 1, m - 1 - j]);
  for (const l of ring ? [top, low] : [[...top, ...rows.slice(1).map((_, i) => [i + 1, m - 1]), ...low.slice(1), ...rows.slice(2).map((_, i) => [n - 2 - i, 0])]]) {
    const edge = l.map(([i, j], k) => { const a = l[(k || l.length) - 1], b = l[(k + 1) % l.length], q = N[i][j], o = unit(cross(q, way(b[0], b[1], a[0], a[1])), -s), p = at(rows, i, j), d = thick * 0.35, half = (e) => { const [v, w] = on(i, j, (e * thick) / 2); return [v, unit([w[0] + o[0], w[1] + o[1], w[2] + o[2]])]; }; return [half(1), [[(p[2] || 0) + o[0] * d, p[0] + o[1] * d, p[1] + o[2] * d], o], half(-1)]; });
    edge.forEach((a, k) => { const b = edge[(k + 1) % edge.length]; for (const e of [0, 1]) { if (flip) { tri(a[e], b[e + 1], b[e]); tri(a[e], a[e + 1], b[e + 1]); } else { tri(a[e], b[e], b[e + 1]); tri(a[e], b[e + 1], a[e + 1]); } } });
  }
  return { pos, nor };
}

// put(kind, geometry, colour, { worn, fade, ink }) and the rest come from gunparts.js, self() is the whole brush: everything can be chained.
export const brushes = ({ put, shape, round, wire, area, turned, stones, self }) => ({
  // Cloth, leather, dough: full like a cushion, its edges run out to nothing. puff: how far in from the edge it goes on rising.
  // seam: the colour of the stitches along its edge, deep: how far in they lie.
  soft(kind, hex, pts, thick, { x = 0, puff = min(0.05, thick * 1.1), seam, deep = 0.018, gap = 0.034, worn = 0.12, fade = 0.35 } = {}) {
    let l = round(pts);
    if (area(l) < 0) l = [...l].reverse();
    const n = inwards(l), R = 5, half = thick / 2, pos = [], nor = [], N = l.length, tri = (list) => { for (const [p, m] of list) { pos.push(...p); nor.push(...m); } };
    const ring = (s, side) => { const a = ((s / R) * P) / 2, d = puff * (1 - cos(a)); return inset(l, n, d).map((p, i) => { const e = hypot(...n[i]) || 1; return [[side * half * sin(a), p[0], p[1]], [side * sin(a), (n[i][0] / e) * cos(a), (n[i][1] / e) * cos(a)]]; }); };
    for (const side of [-1, 1]) {
      const all = Array.from({ length: R + 1 }, (_, s) => ring(s, side));
      for (let s = 0; s < R; s++) for (let i = 0; i < N; i++) { const j = (i + 1) % N, [a, b, c, d] = [all[s][i], all[s][j], all[s + 1][j], all[s + 1][i]]; tri(side < 0 ? [a, c, b] : [a, b, c]); tri(side < 0 ? [a, d, c] : [a, c, d]); }
      const top = all[R].map(([p]) => new T.Vector2(p[1], p[2]));
      for (const f of T.ShapeUtils.triangulateShape(top, [])) tri((side < 0 ? [f[0], f[2], f[1]] : f).map((i) => [[side * half, top[i].x, top[i].y], [side, 0, 0]]));
    }
    put(kind, shape(pos, nor).translate(x, 0, 0), hex, { worn, fade });
    if (seam !== undefined) self().stitches(seam, inset(l, n, deep), { closed: true, gap, x: x - half * 0.9, back: x + half * 0.9 });
    return self();
  },
  // Any form at all, told by rows of points, see hull(). ink(colour, along, down, x): paints on it, corner by corner. On the page
  // it is its outline, thin: a thin one, fine: too small to be seen there.
  skin(kind, hex, rows, { worn = 0, fade = 0.2, ink, ...more } = {}) { const { pos, nor } = hull(rows, more); return put(kind, shape(pos, nor), hex, { worn, fade, ink }); },
  // A row of stitches. back: the same ones on the other side.
  stitches(hex, pts, { closed = false, gap = 0.034, x = 0, back, r = 0.0032, share = 0.62 } = {}) {
    for (const [a, b, h, w] of steps(pts, gap, closed)) { const d = (gap * share) / 2; for (const at of back === undefined ? [x + h] : [x + h, back]) put("plain", wire([[at, a - cos(w) * d, b - sin(w) * d], [at + (at < 0 ? -1 : 1) * r * 0.7, a, b], [at, a + cos(w) * d, b + sin(w) * d]], r, 5), hex, { worn: 0, fade: 0 }); }
    return self();
  },
  // Turned around the line that looks into his eyes: pots, pans, bowls, jars from above. pts: [how wide, how high].
  dish: (kind, hex, pts, a, b, { x = 0, seg = 28, worn = 0.25, fade = 0.18 } = {}) => put(kind, turned(pts.map(([r, h]) => [r, h]), seg).rotateZ(P / 2).translate(x, a, b), hex, { worn, fade }),
  // A stone, a piece of meat, a clod of earth: never the same one twice. size: [along, down, high].
  lump: (kind, hex, a, b, [w, h, up], { x = 0, turn = 0, seed = 0, worn = 0.3, fade = 0.35 } = {}) => put(kind, stones()[((seed % 4) + 4) % 4].clone().rotateX(seed * 1.7).rotateY(seed * 0.9).scale(up, w, h).rotateX(turn).translate(x, a, b), hex, { worn, fade }),
  // Smooth and round: a berry, an egg, an apple.
  egg: (kind, hex, a, b, [w, h, up], { x = 0, turn = 0, seg = 16 } = {}) => put(kind, new T.SphereGeometry(0.5, seg, ceil(seg * 0.7)).scale(up, w, h).rotateX(turn).translate(x, a, b), hex, { worn: 0, fade: 0.3 }),
  // Three strands around each other.
  rope(hex, pts, r, { pale = 0.86, twist = 5.2 } = {}) {
    const l = steps(pts.map((p) => [p[0], p[1], p[2] || 0]), r * 1.25), c = new T.Color(hex);
    for (let s = 0; s < 3; s++) put("plain", wire(l.map(([a, b, x, w], i) => { const v = (i * r * 1.25 * P) / (r * twist) + (s * 2 * P) / 3, o = cos(v) * r * 0.5; return [x + sin(v) * r * 0.5, a - sin(w) * o, b + cos(w) * o]; }), r * 0.56, 5), s ? hex : c.clone().multiplyScalar(pale).getHex(), { worn: 0, fade: 0 });
    return self();
  },
  // Steel with a ground edge that shines. edge: its points in order, wide: how far the grinding goes in.
  blade(hex, pts, thick, edge, { x = 0, wide = 0.02, bright = 0xe6eef2, bevel = 0.004 } = {}) {
    self().slab("shiny", hex, pts, thick, { x, bevel });
    for (let i = 1; i < edge.length; i++) self().line(bright, edge[i - 1], edge[i], wide, thick, { x });
    return self();
  },
  // Grass, fibres, bristles: n of them from one point, long, leaning apart.
  tuft(hex, a, b, n, long, { x = 0, turn = 0, wide = 0.5, r = 0.006, seed = 5, kind = "plain" } = {}) {
    const die = dice(seed + n * 7), c = new T.Color(hex);
    for (let i = 0; i < n; i++) { const w = turn + (die() - 0.5) * wide, l = long * (0.75 + die() * 0.25), up = -die() * 0.03, bend = (die() - 0.5) * 0.3, s = (die() - 0.5) * r * n * 0.7, p = [a - sin(turn) * s, b + cos(turn) * s]; put(kind, wire([0, 0.35, 0.7, 1].map((u) => [x + up * u, p[0] + cos(w + bend * u) * l * u, p[1] + sin(w + bend * u) * l * u]), r * (1 - (i % 3) * 0.18), 4), c.clone().multiplyScalar(0.8 + die() * 0.35).getHex(), { worn: 0, fade: 0 }); }
    return self();
  },
});

// What his hand leaves behind on a thing, for whoever draws the finished one: stitches, and turns of rope, tape or leather.
export function remains(o, step) {
  if (step?.do === "sew") { const x = step.x ?? -0.03, l = steps(step.path, 0.01), long = l.length * 0.01; o.stitches(step.hex ?? 0xf2e6c8, step.path, { gap: long / (step.n || 8), x, r: step.r || 0.0045 }); }
  if (step?.do === "wind") {
    const [a, b] = [step.path[0], step.path.at(-1)], [rb, rx] = [step.r].flat().length > 1 ? step.r : [step.r, step.r], thick = step.thick || 0.016, turns = step.turns || 4, w = Math.atan2(b[1] - a[1], b[0] - a[0]), n = turns * 14, mid = step.x ?? 0;
    if ((step.what || "rope") === "rope") o.wire("plain", step.hex ?? 0xc9a566, Array.from({ length: n + 1 }, (_, i) => { const v = (i / n) * turns * 2 * P + P / 2, side = cos(v) * (rb + thick / 2), u = i / n; return [mid - sin(v) * (rx + thick / 2), a[0] + (b[0] - a[0]) * u - sin(w) * side, a[1] + (b[1] - a[1]) * u + cos(w) * side]; }), thick * 0.55, 5);
    else if (Math.abs(sin(w)) < 0.1) { const [p, q] = [min(a[0], b[0]), max(a[0], b[0])], r = max(rb, rx) + 0.003; o.lathe(step.what === "tape" ? "shiny" : "plain", step.hex ?? (step.what === "tape" ? 0x2f6fb0 : 0x6b4326), [[r - 0.004, p], [r, p + 0.002], ...Array.from({ length: turns * 2 - 1 }, (_, i) => [r - (i % 2 ? 0 : 0.0022), p + ((q - p) * (i + 1)) / (turns * 2)]), [r, q - 0.002], [r - 0.004, q]], a[1], { x: mid }); }
  }
  step?.ready?.(o);
}

// The same as lines on paper. add(how high, path, { thin, open, fat }), ring(along, down, r).
export const pens = ({ add, ring, round, self }) => ({
  soft: (kind, hex, pts, thick, { x = 0, seam, deep = 0.018 } = {}) => { let l = round(pts); if (l.reduce((a, [p, q], i) => a + p * l[(i + 1) % l.length][1] - l[(i + 1) % l.length][0] * q, 0) < 0) l = [...l].reverse(); add(thick / 2 - x, l); return seam === undefined ? self() : add(thick / 2 - x + 0.0005, inset(l, inwards(l), deep), { thin: true }); },
  skin: (kind, hex, rows, { thin, fine } = {}) => { if (fine) return self(); const { pos } = hull(rows), l = []; let top = 1e9; for (let i = 0; i < pos.length; i += 3) { l.push(pos[i + 1], pos[i + 2]); top = min(top, pos[i]); } const [path] = rings(mask(l, 0.004)); return path ? add(-top, path, { thin }) : self(); },
  stitches: (hex, pts, { closed = false, x = 0 } = {}) => add(-x, pts.map(([a, b]) => [a, b]), { thin: true, open: !closed }),
  dish: (kind, hex, pts, a, b, { x = 0 } = {}) => add(max(...pts.map(([, h]) => h)) - x, ring(a, b, max(...pts.map(([r]) => r)))),
  lump: (kind, hex, a, b, [w, h, up], { x = 0, turn = 0, seed = 0 } = {}) => add(up / 2 - x, Array.from({ length: 11 }, (_, i) => { const v = (i / 11) * 2 * P, r = 0.44 + 0.07 * sin(i * 2.7 + seed), p = cos(v) * w * r, q = sin(v) * h * r; return [a + p * cos(turn) - q * sin(turn), b + p * sin(turn) + q * cos(turn)]; })),
  egg: (kind, hex, a, b, [w, h, up], { x = 0, turn = 0 } = {}) => add(up / 2 - x, Array.from({ length: 16 }, (_, i) => { const v = (i / 16) * 2 * P, p = (cos(v) * w) / 2, q = (sin(v) * h) / 2; return [a + p * cos(turn) - q * sin(turn), b + p * sin(turn) + q * cos(turn)]; })),
  rope: (hex, pts, r) => add(r - (pts[0][2] || 0), pts.map(([a, b]) => [a, b]), { open: true, fat: true }),
  blade: (hex, pts, thick, edge, { x = 0 } = {}) => { add(thick / 2 - x, round(pts)); return add(thick / 2 - x + 0.0005, edge, { thin: true, open: true }); },
  tuft: (hex, a, b, n, long, { x = 0, turn = 0, wide = 0.5 } = {}) => { for (let i = 0; i < min(n, 7); i++) { const w = turn + (i / 6 - 0.5) * wide; add(0.01 - x, [[a, b], [a + cos(w) * long, b + sin(w) * long]], { open: true }); } return self(); },
});
