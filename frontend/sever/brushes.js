// More brushes for whoever draws something that is no weapon: cloth and leather, pots and bowls, stones and meat, rope, a ground
// edge, a bundle of grass. They belong to the tools of gunparts.js and speak the same language: [along, down] on the paper, x is
// depth, and minus is towards his eyes. pens() are the same ones for the drawing on the page, see blueprint.js.
import * as T from "three";
import { mask, rings } from "./chalk.js";

const P = Math.PI, { sin, cos, abs, max, min, hypot, round: whole, ceil } = Math;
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

// Three numbers for every corner: how much of the red, the green and the blue is left there, or how much brighter it is.
const painted = (hue) => (c, along, down, x, i) => { c.r *= hue[i * 3]; c.g *= hue[i * 3 + 1]; c.b *= hue[i * 3 + 2]; };

// put(kind, geometry, colour, { worn, fade }) and the rest come from gunparts.js, self() is the whole brush: everything can be chained.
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
  // Whatever somebody has worked out himself, three corners after the other: { pos: [x, along, down, ...], nor }. It keeps their order, so
  // it can be bent later. lines: what the pen draws of it, instead of the line around it.
  net: (kind, hex, { pos, nor }, { worn = 0, fade = 0, ink } = {}) => put(kind, shape(pos, nor), hex, { worn, fade, ink }),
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
  // A skin over rows of corners [along, down, up]: branches, horns, split stone. The rows follow each other along the thing, the corners
  // of a row go over it from its far side to his; a row that ends where it began goes all the way round. both: the same again underneath.
  // flat: every face by itself, by so much lighter or darker than its neighbour, with a piece of the picture of its own, and hollow by
  // "scoop" like a place where something has split off. grain: how often the picture lies on a metre, along and across. tone(row,
  // corner, point): how bright it is there, one number or three. Around a stick the grain follows its shape.
  skin(kind, hex, rows, { x = 0, both = false, flat = 0, scoop = 0.3, grain = kind === "wood" ? [1.3, 5] : [4.5, 4.5], seed = 1, tone, worn = 0.2, fade = 0.25 } = {}) {
    // Of a sheet with two sides it is always the upper one that was meant, whichever way the rows go.
    const lies = both && rows.slice(1).reduce((s, r, i) => s + r.slice(1).reduce((q, p, j) => { const [a, b, c] = [rows[i][j], r[j], rows[i][j + 1]]; return q + (p[0] - a[0]) * (b[1] - c[1]) - (p[1] - a[1]) * (b[0] - c[0]); }, 0), 0) > 0;
    if (lies) { const n = rows[0].length - 1, old = tone; rows = rows.map((r) => [...r].reverse()); if (old) tone = (i, j, p) => old(i, n - j, p); }
    const R = rows.length - 1, C = rows[0].length - 1, die = dice(seed * 131 + R), at = rows.map((r) => r.map((p) => new T.Vector3(-p[2], p[0], p[1]))), ring = rows.every((r) => r[0].every((c, q) => abs(c - r[C][q]) < 1e-6)), none = new T.Vector3(), light = rows.map((r, i) => r.map((p, j) => { const v = tone ? tone(i, j, p) : 1; return v.length ? v : [v, v, v]; })), pos = [], nor = [], uv = [], hue = [];
    const faces = at.slice(1).map((r, i) => r.slice(1).map((p, j) => p.clone().sub(at[i][j]).cross(r[j].clone().sub(at[i][j + 1])))), face = (i, j) => faces[i]?.[ring ? (j + C) % C : j] || none, go = (list) => list.reduce((a, p, i) => [...a, i ? a[i - 1] + p.distanceTo(list[i - 1]) : 0], []), fold = (u) => { const w = abs(u) % 2; return w > 1 ? 2 - w : w; };
    const put3 = (list) => { for (const s of both ? [1, -1] : [1]) for (const [p, m, u, h] of s > 0 ? list : [list[0], list[2], list[1]]) { pos.push(p.x * s, p.y, p.z); nor.push(m.x * s, m.y, m.z); uv.push(...u); hue.push(...h); } }, quad = (i, j) => [[i, j], [i, j + 1], [i + 1, j + 1], [i + 1, j]];
    if (flat) for (let i = 0; i < R; i++) for (let j = 0; j < C; j++) {
      const l = quad(i, j).map(([a, b]) => at[a][b]), n = face(i, j).clone().normalize(), mid = l.reduce((a, p) => a.add(p), new T.Vector3()).multiplyScalar(0.25), own = 1 + (die() - 0.5) * 2 * flat, e = l[1].clone().sub(l[0]).normalize(), f = n.clone().cross(e), far = l.map((p) => [p.clone().sub(mid).dot(e) * grain[0], p.clone().sub(mid).dot(f) * grain[1]]), room = max(...far.flat().map(abs)), k = min(1, 0.48 / (room || 1)), [u0, v0] = [0, 1].map(() => 0.5 + (die() - 0.5) * 2 * max(0, 0.49 - room * k));
      const heart = [mid, n, [u0, v0], light[i][j].map((h) => h * own * (1 - 0.3 * scoop))], rim = l.map((p, q) => { const [a, b] = quad(i, j)[q]; return [p, n.clone().addScaledVector(mid.clone().sub(p).normalize(), scoop).normalize(), [u0 + far[q][0] * k, v0 + far[q][1] * k], light[a][b].map((h) => h * own * (1 + 0.3 * scoop))]; });
      for (let q = 0; q < 4; q++) if (l[q].distanceToSquared(l[(q + 1) % 4]) > 1e-10) put3([heart, rim[q], rim[(q + 1) % 4]]);
    } else {
      const soft = at.map((r, i) => r.map((_, j) => face(i, j).clone().add(face(i - 1, j)).add(face(i, j - 1)).add(face(i - 1, j - 1)).normalize())), far = go(at.map((r) => r[C >> 1])), turn = ring ? at.reduce((s, r) => s + go(r)[C], 0) / (R + 1) / C : 0, wide = at.map((r) => (ring ? r.map((_, j) => j * turn) : go(r))), point = ([a, b]) => [at[a][b], soft[a][b], [fold(wide[a][b] * grain[1] + seed * 0.31), fold(far[a] * grain[0] + seed * 0.17)], light[a][b]];
      for (let i = 0; i < R; i++) for (let j = 0; j < C; j++) { const [a, b, c, d] = quad(i, j).map(point); put3([a, b, c]); put3([a, c, d]); }
    }
    const g = shape(pos, nor);
    g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
    put(kind, g.translate(x, 0, 0), hex, { worn, fade, ink: painted(hue) });
    return self();
  },
  // Split stone: struck into shape, flake by flake, every one of them a shallow hollow with a sharp ridge around it. line: its outline,
  // high(along, down): half of how thick it is there, also at its rim. size(along, down): how far the flakes are apart there, stretch: how
  // much narrower they are along and down; spots: or exactly these. map: from here to where it really lies, [along, down, turned], for
  // whatever is bent. tone(along, down): how bright it is there.
  flint(kind, hex, line, high, { size = () => 0.05, stretch = [1, 1], calm = 1, spots, seed = 1, x = 0, flat = 0.16, tilt = 0.16, scoop = 0.34, ridge = 0.3, grain = 5, map, tone, worn = 0.12, fade = 0.2 } = {}) {
    let l = round(line);
    if (area(l) < 0) l = [...l].reverse();
    const die = dice(seed * 977 + 5), [mx, my] = stretch.map((v) => v * v), pos = [], nor = [], uv = [], hue = [], lo = [0, 1].map((c) => min(...l.map((p) => p[c]))), hi = [0, 1].map((c) => max(...l.map((p) => p[c])));
    const inside = ([a, b]) => { let c = false; for (let i = 0, j = l.length - 1; i < l.length; j = i++) if (l[i][1] > b !== l[j][1] > b && a < ((l[j][0] - l[i][0]) * (b - l[i][1])) / (l[j][1] - l[i][1]) + l[i][0]) c = !c; return c; };
    // Whatever is nearer to this flake than to any other.
    const cell = (p, all) => all.reduce((poly, q) => { if (q === p || !poly.length) return poly; const u = (q[0] - p[0]) * mx, v = (q[1] - p[1]) * my, d = ((q[0] + p[0]) * u + (q[1] + p[1]) * v) / 2, far = (z) => z[0] * u + z[1] * v - d; return poly.flatMap((z, i) => { const o = poly[(i || poly.length) - 1], a = far(o), b = far(z), k = a / (a - b || 1), on = [o[0] + (z[0] - o[0]) * k, o[1] + (z[1] - o[1]) * k]; return b <= 0 ? (a > 0 ? [on, z] : [z]) : a <= 0 ? [on] : []; }); }, l);
    let at = spots || [];
    for (let i = 0; i < 1600 && !spots; i++) { const p = [0, 1].map((c) => lo[c] + die() * (hi[c] - lo[c])), r = size(...p); if (inside(p) && at.every((q) => hypot((p[0] - q[0]) * stretch[0], (p[1] - q[1]) * stretch[1]) > r)) at.push(p); }
    const heart = (poly) => { const a = area(poly) || 1e-9; return [0, 1].map((c) => poly.reduce((s, p, i) => { const q = poly[(i + 1) % poly.length]; return s + (p[c] + q[c]) * (p[0] * q[1] - q[0] * p[1]); }, 0) / (6 * a)); };
    for (let i = 0; i < calm && !spots; i++) at = at.map((p) => { const c = cell(p, at); return c.length > 2 ? heart(c) : p; });
    const spot = map || ((a, b) => [a, b, 0]), corner = (a, b, up, n, u, v, h) => { const [p, q, w] = spot(a, b); return { p: [-up, p, q], n: [n[0], n[1] * cos(w) - n[2] * sin(w), n[1] * sin(w) + n[2] * cos(w)], u: [u, v], h }; };
    const tri = (list) => { for (const s of [1, -1]) for (const c of s < 0 ? list : [list[0], list[2], list[1]]) { pos.push(c.p[0] * s, c.p[1], c.p[2]); nor.push(c.n[0] * s, c.n[1], c.n[2]); uv.push(...c.u); hue.push(...c.h); } };
    for (const p of at) {
      const poly = cell(p, at);
      if (poly.length < 3) continue;
      const c = heart(poly), e = 0.006, up = high(...c), ga = (high(c[0] + e, c[1]) - high(c[0] - e, c[1])) / (2 * e), gb = (high(c[0], c[1] + e) - high(c[0], c[1] - e)) / (2 * e), n = [-1, -ga + (die() - 0.5) * 2 * tilt, -gb + (die() - 0.5) * 2 * tilt], own = 1 + (die() - 0.5) * 2 * flat, wide = max(...poly.map((z) => hypot(z[0] - c[0], z[1] - c[1]))), k = min(grain, 0.46 / wide), [u0, v0] = [0, 1].map(() => 0.5 + (die() - 0.5) * 2 * max(0, 0.49 - wide * k)), light = [tone ? tone(...c) : 1].flat(), [r, g, b] = [light[0], light[1] ?? light[0], light[2] ?? light[0]];
      const ring = (q, deep, bright, bent) => poly.map((z) => { const a = c[0] + (z[0] - c[0]) * q, d = c[1] + (z[1] - c[1]) * q, w = hypot(z[0] - c[0], z[1] - c[1]) || 1, m = [n[0], n[1] - ((z[0] - c[0]) / w) * bent, n[2] - ((z[1] - c[1]) / w) * bent], long = hypot(...m), h = high(...z); return corner(a, d, up + (h - up) * q - deep, m.map((v) => v / long), u0 + (a - c[0]) * k, v0 + (d - c[1]) * k, [r, g, b].map((v) => v * own * bright)); });
      const sink = wide * scoop * 0.16, mid = corner(...c, up - sink, n.map((v) => v / hypot(...n)), u0, v0, [r, g, b].map((v) => v * own * 0.9)), one = ring(0.74, sink * 0.7, 0.95, scoop * 0.7), two = ring(1, 0, 1 + ridge, scoop);
      for (let i = 0; i < poly.length; i++) { const j = (i + 1) % poly.length; tri([mid, one[i], one[j]]); tri([one[i], two[i], two[j]]); tri([one[i], two[j], one[j]]); }
    }
    // Its rim, where it is not thin like a blade.
    l.forEach((p, i) => { const q = l[(i + 1) % l.length], a = high(...p), b = high(...q); if (max(a, b) < 0.0015) return; const w = hypot(q[0] - p[0], q[1] - p[1]) || 1, n = [0, (q[1] - p[1]) / w, (p[0] - q[0]) / w], h = [0.8, 0.8, 0.8], [c, d, e, f] = [[p, a], [q, b], [q, -b], [p, -a]].map(([z, up]) => corner(...z, up, n, z[0] * grain % 1, up * grain, h)); for (const t of [[c, d, e], [c, e, f]]) for (const o of t) { pos.push(...o.p); nor.push(...o.n); uv.push(...o.u); hue.push(...o.h); } });
    const g = shape(pos, nor);
    g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
    put(kind, g.translate(x, 0, 0), hex, { worn, fade, ink: painted(hue) });
    return self();
  },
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
  net: (kind, hex, { pos }, { lines, thin } = {}) => { let top = 1e9; const l = []; for (let i = 0; i < pos.length; i += 3) { l.push(pos[i + 1], pos[i + 2]); top = min(top, pos[i]); } if (lines) { for (const path of lines) add(-top, path, { open: true, thin }); return self(); } const [path, ...holes] = rings(mask(l, 0.004), true); return path ? add(-top, path, { holes, thin }) : self(); },
  stitches: (hex, pts, { closed = false, x = 0 } = {}) => add(-x, pts.map(([a, b]) => [a, b]), { thin: true, open: !closed }),
  dish: (kind, hex, pts, a, b, { x = 0 } = {}) => add(max(...pts.map(([, h]) => h)) - x, ring(a, b, max(...pts.map(([r]) => r)))),
  lump: (kind, hex, a, b, [w, h, up], { x = 0, turn = 0, seed = 0 } = {}) => add(up / 2 - x, Array.from({ length: 11 }, (_, i) => { const v = (i / 11) * 2 * P, r = 0.44 + 0.07 * sin(i * 2.7 + seed), p = cos(v) * w * r, q = sin(v) * h * r; return [a + p * cos(turn) - q * sin(turn), b + p * sin(turn) + q * cos(turn)]; })),
  egg: (kind, hex, a, b, [w, h, up], { x = 0, turn = 0 } = {}) => add(up / 2 - x, Array.from({ length: 16 }, (_, i) => { const v = (i / 16) * 2 * P, p = (cos(v) * w) / 2, q = (sin(v) * h) / 2; return [a + p * cos(turn) - q * sin(turn), b + p * sin(turn) + q * cos(turn)]; })),
  // Its two outer sides: of every row the corner that is furthest out to the left and to the right of the way it goes.
  skin: (kind, hex, rows, { x = 0 } = {}) => { const n = rows.length - 1, mid = rows.map((r) => [0, 1].map((c) => r.reduce((a, p) => a + p[c], 0) / r.length)), side = (s) => rows.map((r, i) => { const a = mid[max(0, i - 1)], b = mid[min(n, i + 1)], far = (p) => s * ((p[1] - mid[i][1]) * (b[0] - a[0]) - (p[0] - mid[i][0]) * (b[1] - a[1])); return r.reduce((q, p) => (far(p) > far(q) ? p : q)).slice(0, 2); }); return add(max(...rows.flat().map((p) => p[2])) - x, [...side(1), ...side(-1).reverse()]); },
  flint: (kind, hex, line, high, { x = 0, map = (a, b) => [a, b] } = {}) => { const l = round(line); return add(max(...l.map((p) => high(...p))) + 0.01 - x, l.map((p) => map(...p).slice(0, 2))); },
  rope: (hex, pts, r) => add(r - (pts[0][2] || 0), pts.map(([a, b]) => [a, b]), { open: true, fat: true }),
  blade: (hex, pts, thick, edge, { x = 0 } = {}) => { add(thick / 2 - x, round(pts)); return add(thick / 2 - x + 0.0005, edge, { thin: true, open: true }); },
  tuft: (hex, a, b, n, long, { x = 0, turn = 0, wide = 0.5 } = {}) => { for (let i = 0; i < min(n, 7); i++) { const w = turn + (i / 6 - 0.5) * wide; add(0.01 - x, [[a, b], [a + cos(w) * long, b + sin(w) * long]], { open: true }); } return self(); },
});
