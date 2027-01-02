// Everything he can shoot with, drawn with few corners and in the paper of the houses: for the wall of his storehouse, for a rack, a shelf, the ground. From far above one knows it by its outline,
// and it may cost next to nothing there. How it is drawn for his hands: gunforge.js. How it hangs in the storehouse: storegoods.js. Where it lies in a strange house: finds.js.
import * as T from "three";
import { tileOf } from "./batch.js";
import { isBlade, shapeOf } from "./blades.js";
import { fewer, gunwords } from "./gunforge.js";
import { STUFF, aged, isStuff } from "./gunmetal.js";
import { drawsOf } from "./gunparts.js";
import { sizeOf } from "./inhand.js";

const P = Math.PI, E = P / 2, { abs, atan2, cos, floor, hypot, max, min, sin } = Math;

// ---------- what can be seen of it ----------
// He is looked at from one side only, steeply from above: what looks away from there nobody ever sees, and it is left out.
const EYES = [[0.02, 0.95], [0.02, 0.62], [0.35, 1.15], [0.62, 0.62], [0.62, 0.93], [0.95, 0.6], [1.2, 0.58], [1.45, 0.95]].map(([a, h]) => [sin(a) * cos(h), sin(h), cos(a) * cos(h)]);
export const shows = (x, y, z) => EYES.some(([a, b, c]) => x * a + y * b + z * c > 0.015);

// ---------- triangles in that paper ----------
// Triangles with a colour each and what they are made of: once for every tool and every gun.
const CODE = (name, shine, glow) => tileOf(name).layer + (shine ? 32 : 0) + (glow ? 64 : 0), tint = new T.Color();
export const PLAIN = tileOf("plain").layer, SHINY = PLAIN + 32;
export class Soup {
  p = []; n = []; c = []; k = [];
  // A flat piece with these corners. tone: how bright each of them is.
  flat(pts, hex, code = PLAIN, tone) {
    const [a, b, d] = pts, u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [d[0] - a[0], d[1] - a[1], d[2] - a[2]], n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = hypot(...n);
    if (l < 1e-9) return;
    tint.setHex(hex);
    for (let i = 2; i < pts.length; i++) for (const q of [pts[0], pts[i - 1], pts[i]]) { const t = tone ? tone(q) : 1; this.p.push(...q); this.n.push(n[0] / l, n[1] / l, n[2] / l); this.c.push(tint.r * t, tint.g * t, tint.b * t); this.k.push(code); }
  }
}
// Into the frame of the batch. seen: says of everything whether anybody can see what looks that way, and what nobody sees is left out.
export function pour(b, s, seen = null) {
  const n = s.p.length / 3, q = b.buffer("solid"), size = tileOf("plain").size, R = b.R;
  q.need(n, n);
  for (let t = 0; t < n; t += 3) {
    const [x, y, z] = [0, 1, 2].map((c) => s.n[t * 3 + c]);
    if (seen && !seen(R[0] * x + R[1] * y + R[2] * z, R[3] * x + R[4] * y + R[5] * z, R[6] * x + R[7] * y + R[8] * z)) continue;
    for (let i = t; i < t + 3; i++) { const j = i * 3; q.idx[q.i++] = b.vert(q, s.p[j], s.p[j + 1], s.p[j + 2], s.n[j], s.n[j + 1], s.n[j + 2], s.p[j + 2] / size + 0.3, s.p[j + 1] / size, [s.c[j], s.c[j + 1], s.c[j + 2]], s.k[i], 1); }
  }
}
// What he strikes with says at every corner what it is made of, see gunmetal.js and blades.js: the same colours as the guns beside it, and a little paler where it is rubbed. Under the warm lamps dark steel would be brown like wood, so it is a little bluer there.
export function ironOf(g) {
  const s = new Soup(), { position: p, normal: n, color: c, skin } = g.attributes, names = Object.keys(STUFF);
  for (const v of g.index.array) {
    const what = names[Math.round(skin.getX(v) * 255)], bright = BRIGHT.includes(what), much = PALER[what] || 1.15, rub = bright || ["steel", "paint"].includes(what) ? 0.07 * skin.getZ(v) : 0;
    s.p.push(p.getX(v), p.getY(v), p.getZ(v)); s.n.push(n.getX(v), n.getY(v), n.getZ(v)); s.c.push(...[c.getX(v), c.getY(v), c.getZ(v)].map((h, i) => min(1, h * (what === "steel" ? COOL[i] : 1) * much + (0.26 - h * much) * rub))); s.k.push(bright ? SHINY : what === "oiled" ? CODE("grain") : PLAIN);
  }
  return s;
}

// ---------- guns from far away ----------
// The very parts he puts together at his table, drawn by another brush: outlines without broken edges, tubes with five sides, and nothing
// of what is smaller than a finger.
// What they are made of is another word there, see gunmetal.js. Beside the one in his hand they must not look as if they were of another kind: dark steel stays dark, only what is rubbed
// bare shines.
const COOL = [0.84, 1, 1.16], BRIGHT = ["bare", "brass", "lens"], PALER = { oiled: 1.5, steel: 1.25, bare: 0.8, lens: 1.2 }, paper = new T.Color();
function coarse(s, to = (v) => v, lost = false) {
  const code = (kind) => (kind === "glow" ? PLAIN + 64 : BRIGHT.includes(stuffOf(kind, 0x444444)[0]) ? SHINY : stuffOf(kind, 0x444444)[0] === "oiled" ? CODE("grain") : PLAIN);
  const stuffOf = (kind, hex) => (isStuff(kind) || kind === "glow" ? [kind, hex] : aged(kind, hex)), hue = (kind, hex) => { const [what, c] = stuffOf(kind, hex); return what === "glow" ? c : paper.setHex(c).multiplyScalar(PALER[what] || 1.15).getHex(); };
  // Turned the right way round: everything looks away from its own middle.
  const face = (pts, mid, hex, k, tone) => { const a = pts.map(to), [p, q, r] = a, n = [(q[1] - p[1]) * (r[2] - p[2]) - (q[2] - p[2]) * (r[1] - p[1]), (q[2] - p[2]) * (r[0] - p[0]) - (q[0] - p[0]) * (r[2] - p[2]), (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0])], m = to(mid), c = [0, 1, 2].map((i) => a.reduce((t, v) => t + v[i], 0) / a.length - m[i]); if (!lost) s.flat(n[0] * c[0] + n[1] * c[1] + n[2] * c[2] < 0 ? a.reverse() : a, hex, k, tone); };
  const bounds = (l) => [0, 1].map((c) => { const v = l.map((p) => p[c]); return [min(...v), max(...v)]; });
  const corners = (pts) => pts.flatMap((p, i) => { const r = p[2] || 0; if (r < 0.02) return [[p[0], p[1]]]; const a = pts[(i || pts.length) - 1], b = pts[(i + 1) % pts.length]; return [a, b].map((q) => { const l = hypot(q[0] - p[0], q[1] - p[1]) || 1, d = min(r, l * 0.4) / l; return [p[0] + (q[0] - p[0]) * d, p[1] + (q[1] - p[1]) * d]; }); });
  // Something round around a line from a to c, with two ends.
  const tube = (kind, hex, a, c, r1, r2, n) => {
    hex = hue(kind, hex);
    const d = [c[0] - a[0], c[1] - a[1], c[2] - a[2]], l = hypot(...d) || 1, e = d.map((v) => v / l), u = abs(e[1]) > 0.9 ? [1, 0, 0] : [e[2], 0, -e[0]], m = hypot(...u), p = u.map((v) => v / m), w = [e[1] * p[2] - e[2] * p[1], e[2] * p[0] - e[0] * p[2], e[0] * p[1] - e[1] * p[0]];
    const ring = (o, r) => Array.from({ length: n }, (_, i) => { const t = ((i + 0.5) / n) * 2 * P, x = cos(t) * r, y = sin(t) * r; return [0, 1, 2].map((j) => o[j] + p[j] * x + w[j] * y); }), A = ring(a, r1), B = ring(c, r2), mid = [0, 1, 2].map((j) => (a[j] + c[j]) / 2), k = code(kind);
    for (let i = 0; i < n; i++) { const j = (i + 1) % n; face([A[i], A[j], B[j], B[i]], mid, hex, k); }
    face(A, mid, hex, k); face(B, mid, hex, k);
  };
  const o = {
    far: true,
    slab(kind, hex, pts, thick, { x = 0, hole = [], pocket = [] } = {}) {
      const line = corners(pts), [[a0, a1], [b0, b1]] = bounds(line);
      if (max(a1 - a0, b1 - b0) < 0.05 || (a1 - a0) * (b1 - b0) < 0.0006) return o;
      hex = hue(kind, hex);
      const holes = hole.map(corners).filter((h) => { const [[c, d], [e, f]] = bounds(h); return (d - c) * (f - e) > 0.002; }), all = [...line, ...holes.flat()], k = code(kind), half = thick / 2, tone = (q) => 1.12 - 0.3 * ((q[2] - b0) / (b1 - b0 || 1)), v2 = (l) => l.map((p) => new T.Vector2(...p)), plain = to([0, 0, 1])[2] === 1;
      for (const t of T.ShapeUtils.triangulateShape(v2(line), holes.map(v2))) for (const side of [-1, 1]) face(t.map((i) => [x + side * half, ...all[i]]), [x, ...[0, 1].map((c) => t.reduce((m, i) => m + all[i][c], 0) / 3)], hex, k, plain ? tone : undefined);
      // Around its edge: every stretch looks away from a point just inside of it.
      const area = line.reduce((m, p, i) => { const q = line[(i + 1) % line.length]; return m + p[0] * q[1] - q[0] * p[1]; }, 0);
      line.forEach((p, i) => { const q = line[(i + 1) % line.length], l = hypot(q[0] - p[0], q[1] - p[1]) || 1, n = [((q[1] - p[1]) / l) * Math.sign(area), ((p[0] - q[0]) / l) * Math.sign(area)]; face([[x - half, ...p], [x + half, ...p], [x + half, ...q], [x - half, ...q]], [x, (p[0] + q[0]) / 2 - n[0] * 0.01, (p[1] + q[1]) / 2 - n[1] * 0.01], hex, k); });
      // What is cut into its faces is a dark spot, if it is large enough for that.
      for (const q of pocket) { const l = corners(q.pts || q), [[c, d], [e, f]] = bounds(l); if ((d - c) * (f - e) > 0.0009 && min(d - c, f - e) > 0.008) for (const side of q.side ? [q.side] : [-1, 1]) face(l.map((v) => [x + side * (half + 0.002), ...v]), [x, (c + d) / 2, (e + f) / 2], q.hex !== undefined ? hue(q.kind || kind, q.hex) : paper.setHex(hex).multiplyScalar(0.45).getHex(), k); }
      return o;
    },
    // What runs along the barrel with the same cut, or from cut to cut.
    bar(kind, hex, from, to, cut, { x = 0 } = {}) {
      const rows = Array.isArray(from) ? from : [[from, cut], [to, cut]], all = rows.flatMap((r) => r[1]), [[a, b], [c, d]] = bounds(all), k = code(kind), at = ([y, l]) => l.map((v) => [x + v[0], y, v[1]]);
      if (rows.at(-1)[0] - rows[0][0] < 0.03 || (b - a) + (d - c) < 0.03) return o;
      hex = hue(kind, hex);
      rows.slice(1).forEach((r, i) => { const A = at(rows[i]), B = at(r), mid = [x + (a + b) / 2, (rows[i][0] + r[0]) / 2, (c + d) / 2]; A.forEach((_, j) => { const n = (j + 1) % A.length; face([A[j], A[n], B[n], B[j]], mid, hex, k); }); if (!i) face(A, mid, hex, k); if (i === rows.length - 2) face(B, mid, hex, k); });
      return o;
    },
    // What is carved or sewn: few rings with six points.
    hull(kind, hex, rings, { x = 0, loop, over } = {}) {
      const all = fewer(rings, over ? 0.004 : 0.008, { most: over ? 8 : 6, loop, over, even: over }).map((l) => l.map(([a, b, c]) => [a + x, b, c])), flat = all.flat(), wide = [0, 1, 2].map((c) => { const v = flat.map((p) => p[c]); return max(...v) - min(...v); }).sort((a, b) => b - a), k = code(kind), mid = (l) => [0, 1, 2].map((c) => l.reduce((m, p) => m + p[c], 0) / l.length);
      if (wide[0] < 0.05 || wide[0] * wide[1] < 0.0012) return o;
      hex = hue(kind, hex);
      for (let r = 1; r < all.length + (loop ? 1 : 0); r++) { const A = all[r - 1], B = all[r % all.length], m = mid([...A, ...B]); A.forEach((_, i) => { const j = (i + 1) % A.length; face([A[i], A[j], B[j], B[i]], m, hex, k); }); }
      if (!loop) { const m = mid(flat); face(all[0], m, hex, k); face(all.at(-1), m, hex, k); }
      return o;
    },
    rod(kind, hex, from, end, z, r, { x = 0, r2 = r } = {}) { if (r > 0.006 || abs(end - from) > 0.1) tube(kind, hex, [x, from, z], [x, end, z], max(r, 0.01), max(r2, 0.01), r > 0.03 ? 7 : 5); return o; },
    lathe(kind, hex, pts, z, { x = 0 } = {}) {
      const r = max(...pts.map((p) => p[0])), ys = pts.map((p) => p[1]), a = min(...ys), c = max(...ys);
      // A slim one is a stick.
      if (r <= 0.017 && c - a > 0.1) return o.rod(kind, hex, a, c, z, r, { x });
      if (r > 0.017 && (c - a > 0.03 || r > 0.05)) { const near = (y) => max(...pts.filter((p) => abs(p[1] - y) < (c - a) * 0.3 + 0.004).map((p) => p[0])); tube(kind, hex, [x, a, z], [x, c, z], near(a), near(c), r > 0.04 ? 8 : 6); }
      return o;
    },
    bore(y, z, r, x = 0) { if (r > 0.011) face(Array.from({ length: 6 }, (_, i) => [x + cos((i / 6) * 2 * P) * r, y + 0.002, z + sin((i / 6) * 2 * P) * r]), [x, y - 1, z], 0x161b1e, SHINY); return o; },
    pin(kind, hex, y, z, r, thick, { x = 0 } = {}) { if (r > 0.02) tube(kind, hex, [x - thick / 2, y, z], [x + thick / 2, y, z], r, r, 7); return o; },
    screw: () => o,
    mark(hex, pts, thick, { x = 0, both = true } = {}) {
      const [[a, b], [c, d]] = bounds(pts);
      if ((b - a) * (d - c) < 0.0009 || min(b - a, d - c) < 0.012) return o;
      for (const side of both ? [-1, 1] : [-1]) face(corners(pts).map((p) => [x + side * (thick / 2 + 0.003), ...p]), [x, (a + b) / 2, (c + d) / 2], hue("shiny", hex), SHINY);
      return o;
    },
    line: () => o, coil: (hex, from, end, z, R, r, turns, { x = 0 } = {}) => (R > 0.02 && tube("shiny", hex, [x, from, z], [x, end, z], R, R, 6), o),
    wire(kind, hex, pts, r) { const n = min(4, pts.length - 1); for (let i = 0; i < n; i++) tube(kind, hex, pts[floor((i * (pts.length - 1)) / n)], pts[floor(((i + 1) * (pts.length - 1)) / n)], max(r, 0.007), max(r, 0.007), 3); return o; },
    ball(kind, hex, y, z, r, { x = 0 } = {}) { if (r > 0.014) tube(kind, hex, [x, y - r * 0.7, z], [x, y + r * 0.7, z], r * 0.8, r * 0.8, 6); return o; },
    // The halves of a bow are bent towards each other. What hangs loose on the table is not there.
    own(name, at = [0, 0, 0], drawn = 0) { const c = cos(0.21 * drawn), n = sin(0.21 * drawn); return coarse(s, drawn ? ([x, y, z]) => to([x * c - (y - at[0]) * n, x * n + (y - at[0]) * c + at[0], z]) : to, lost || name[0] === "_"); },
    top: () => coarse(s, ([x, y, z]) => to([-z, y, x]), lost),
  };
  // A rail is a bar from there, and nobody reads what is stamped on it or sees its screws.
  return Object.assign(o, gunwords(() => o, true), {
    // Of what is wound around it one sees only where it is.
    winding: (kind, hex, turns, more) => o.hull(kind, hex, [turns[0][0], turns[0][1], turns.at(-1)[2], turns.at(-1)[3]], { ...more, over: true }),
    bolt: () => o, seam: () => o, stamp: () => o });
}
const ROUGH = new Map(), SPAN = new Map();
// look: what it is, and what is on it if he has worked on it. What he strikes with has a drawing for far away of its own.
export function rough(look) {
  let s = ROUGH.get(look);
  if (!s && isBlade(look)) ROUGH.set(look, (s = ironOf(shapeOf(look, true))));
  if (!s) { s = new Soup(); const brush = coarse(s); for (const p of drawsOf(look)) if (!p.inside) p.draw(brush, true); ROUGH.set(look, s); }
  return s;
}
// From where to where it reaches: across, along the barrel, down to the grip.
function spanOf(look) {
  if (!SPAN.has(look)) { const { p } = rough(look), r = [0, 1, 2].map(() => [1e9, -1e9]); for (let i = 0; i < p.length; i++) { const q = r[i % 3]; q[0] = min(q[0], p[i]); q[1] = max(q[1], p[i]); } SPAN.set(look, r); }
  return SPAN.get(look);
}

// ---------- where others have left it ----------
// As large as in his hand, so that nobody wonders when he takes it. b.still: what it lies on never moves, so what looks away from him is never seen. Otherwise only its underside is left out.
const seen = (b) => (b.still ? shows : (x, y) => y > -0.5);
// It lies on its side, the muzzle to the right, and shows what he sees of it in his hand. The bow would fall over, it stands on its grip.
export function lay(b, look) {
  const k = sizeOf(look), [[, x], [a, c], [d, e]] = spanOf(look), mid = -(a + c) / 2;
  if (isBow(look)) b.frame(0, e * k, 0, E, E, 0, () => b.frame(0, mid, 0, 0, 0, 0, () => pour(b, rough(look), seen(b))), k);
  else b.frame(0, x * k, 0, 0, 0, -E, () => b.frame(0, mid, -(d + e) / 2, 0, 0, 0, () => pour(b, rough(look), seen(b))), k);
}
// In a rack it stands on its butt, its barrel against the bar, with its side to whoever stands before it: so one knows it at once, and its neighbour has room. The bow shows him its belly,
// and what is short hangs on the bar. From where its butt stands: up: so high is the bar, back: so far behind is the front of it.
export function stand(b, look, [up, back]) {
  const k = sizeOf(look), [[, x], [a, c], [d, e]] = spanOf(look), turn = isBow(look) ? 0.3 : 1.2, z = BUTT * k * cos(turn);
  if ((c - a) * k < 0.6) return void b.frame(0, up + 0.03, x * k + 0.012 - back, E, E, 0, () => b.frame(0, -(a + c) / 2, 0, 0, 0, 0, () => pour(b, rough(look), seen(b))), k);
  b.frame(0, 0, 0, -atan2(max(0, back - 0.015 - z), up), 0, 0, () => b.frame(isBow(look) ? 0 : (-(d + e) / 2) * k * sin(turn), -a * k, -z, 0, turn, 0, () => pour(b, rough(look), seen(b)), k));
}
// So far below the barrel is the middle of a butt.
const BUTT = 0.1, isBow = (look) => look.startsWith("crossbow");
