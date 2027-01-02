// How everything looks that stands in the storehouse, piece by piece: one log of a stack, one jar of a shelf, one rifle on its pegs. Where it
// stands: storeplan.js. Seen from far above, so the small things are larger than life and made of few large facets, in the colours of their
// pictures. Each piece is worked out once, at its own place, and then only copied: see storeroom.js.
import * as T from "three";
import { Batch, tileOf } from "./batch.js";
import { apart, rand } from "./dice.js";
import { ITEMS, WEARS } from "./data.js";
import { isTool, tool } from "./heldtools.js";
import { isBlade, shapeOf } from "./blades.js";
import { running } from "./saw.js";
import { drawsOf, isArm } from "./gunparts.js";
import { fewer, gunwords } from "./gunforge.js";
import { STUFF, aged, isStuff } from "./gunmetal.js";
import { read } from "./gunmods.js";
import { DECOR } from "./curios.js";
import { loose } from "./finds.js";
import { item } from "./models.js";
import { garment } from "./people3d.js";
import { ORDER, largeOf, single, sortOf } from "./storeplan.js";

const P = Math.PI, E = P / 2, { abs, cos, floor, hypot, max, min, sin } = Math;

// ---------- what can be seen of it ----------
// He is looked at from one side only, steeply from above: what looks away from there nobody ever sees, and it is left out.
const EYES = [[0.02, 0.95], [0.02, 0.62], [0.35, 1.15], [0.62, 0.62], [0.62, 0.93], [0.95, 0.6], [1.2, 0.58], [1.45, 0.95]].map(([a, h]) => [sin(a) * cos(h), sin(h), cos(a) * cos(h)]);
export const shows = (x, y, z) => EYES.some(([a, b, c]) => x * a + y * b + z * c > 0.015);
const scratch = Object.assign(new Batch(), { name: "goods", bare: true });
// Draws something and returns only what can be seen of it, ready to be copied into a larger drawing. whole: nothing is left out.
export function baked(draw, whole = false) {
  const q = scratch.at(0, 0).buffer("solid");
  q.v = q.i = 0;
  draw(scratch);
  const { pos, nor, uv, tint, idx } = q, at = new Int32Array(q.v).fill(-1), keep = [], list = [];
  for (let i = 0; i < q.i; i += 3) {
    const [a, b, c] = [idx[i] * 3, idx[i + 1] * 3, idx[i + 2] * 3], ux = pos[b] - pos[a], uy = pos[b + 1] - pos[a + 1], uz = pos[b + 2] - pos[a + 2], vx = pos[c] - pos[a], vy = pos[c + 1] - pos[a + 1], vz = pos[c + 2] - pos[a + 2];
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx, l = hypot(nx, ny, nz);
    if (l < 1e-8 || !(whole || shows(nx / l, ny / l, nz / l))) continue;
    for (const v of [idx[i], idx[i + 1], idx[i + 2]]) { if (at[v] < 0) { at[v] = keep.length; keep.push(v); } list.push(at[v]); }
  }
  const n = keep.length, o = { n, pos: new Float32Array(n * 3), nor: new Int8Array(n * 4), uv: new Float32Array(n * 2), tint: new Uint8Array(n * 4), idx: Uint32Array.from(list) };
  keep.forEach((v, i) => { for (let c = 0; c < 3; c++) o.pos[i * 3 + c] = pos[v * 3 + c]; for (let c = 0; c < 4; c++) { o.nor[i * 4 + c] = nor[v * 4 + c]; o.tint[i * 4 + c] = tint[v * 4 + c]; } o.uv[i * 2] = uv[v * 2]; o.uv[i * 2 + 1] = uv[v * 2 + 1]; });
  return o;
}

// ---------- ready models in the same paper ----------
// Triangles with a colour each and what they are made of: once for every tool and every gun.
const CODE = (name, shine, glow) => tileOf(name).layer + (shine ? 32 : 0) + (glow ? 64 : 0), PLAIN = tileOf("plain").layer, SHINY = PLAIN + 32, tint = new T.Color();
class Soup {
  p = []; n = []; c = []; k = [];
  // A flat piece with these corners. tone: how bright each of them is.
  flat(pts, hex, code = PLAIN, tone) {
    const [a, b, d] = pts, u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [d[0] - a[0], d[1] - a[1], d[2] - a[2]], n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = hypot(...n);
    if (l < 1e-9) return;
    tint.setHex(hex);
    for (let i = 2; i < pts.length; i++) for (const q of [pts[0], pts[i - 1], pts[i]]) { const t = tone ? tone(q) : 1; this.p.push(...q); this.n.push(n[0] / l, n[1] / l, n[2] / l); this.c.push(tint.r * t, tint.g * t, tint.b * t); this.k.push(code); }
  }
}
// Into the frame of the batch.
function pour(b, s) {
  const n = s.p.length / 3, q = b.buffer("solid"), from = q.v, size = tileOf("plain").size;
  q.need(n, n);
  for (let i = 0; i < n; i++) { const j = i * 3; b.vert(q, s.p[j], s.p[j + 1], s.p[j + 2], s.n[j], s.n[j + 1], s.n[j + 2], s.p[j + 2] / size + 0.3, s.p[j + 1] / size, [s.c[j], s.c[j + 1], s.c[j + 2]], s.k[i], 1); }
  for (let i = 0; i < n; i++) q.idx[q.i++] = from + i;
}
// What a model of its own has for corners. Bare metal shines, wood and leather do not.
function soupOf(m, bright = 1) {
  const s = new Soup(), p = new T.Vector3(), n = new T.Vector3(), turn = new T.Matrix3();
  m.updateMatrixWorld(true);
  m.traverse((o) => {
    if (!o.isMesh) return;
    const g = o.geometry, { position, normal, color } = g.attributes, I = g.index, hue = o.material.color || tint.setHex(0xffffff), many = I ? I.count : position.count;
    turn.getNormalMatrix(o.matrixWorld);
    for (let i = 0; i < many; i++) {
      const v = I ? I.getX(i) : i, r = (color ? color.getX(v) : 1) * hue.r * bright, e = (color ? color.getY(v) : 1) * hue.g * bright, a = (color ? color.getZ(v) : 1) * hue.b * bright;
      p.fromBufferAttribute(position, v).applyMatrix4(o.matrixWorld); n.fromBufferAttribute(normal, v).applyMatrix3(turn).normalize();
      s.p.push(p.x, p.y, p.z); s.n.push(n.x, n.y, n.z); s.c.push(min(1, r), min(1, e), min(1, a)); s.k.push(max(r, e, a) - min(r, e, a) < 0.07 + max(r, e, a) * 0.12 ? SHINY : PLAIN);
    }
  });
  return s;
}

// ---------- guns from far away ----------
// The very parts he puts together at his table, drawn by another brush: outlines without broken edges, tubes with five sides, and nothing
// of what is smaller than a finger.
// What they are made of is another word there, see gunmetal.js. Beside the one in his hand they must not look as if they were of another kind: dark steel stays dark, only what is rubbed
// bare shines.
const BRIGHT = ["bare", "brass", "lens"], PALER = { oiled: 1.5, steel: 1.25, bare: 0.8, lens: 1.2 }, paper = new T.Color();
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
    hull(kind, hex, rings, { x = 0, loop } = {}) {
      const all = fewer(rings, 6, 0.012, loop).map((l) => l.map(([a, b, c]) => [a + x, b, c])), flat = all.flat(), wide = [0, 1, 2].map((c) => { const v = flat.map((p) => p[c]); return max(...v) - min(...v); }).sort((a, b) => b - a), k = code(kind), mid = (l) => [0, 1, 2].map((c) => l.reduce((m, p) => m + p[c], 0) / l.length);
      if (wide[0] < 0.05 || wide[0] * wide[1] < 0.0012) return o;
      hex = hue(kind, hex);
      for (let r = 1; r < all.length + (loop ? 1 : 0); r++) { const A = all[r - 1], B = all[r % all.length], m = mid([...A, ...B]); A.forEach((_, i) => { const j = (i + 1) % A.length; face([A[i], A[j], B[j], B[i]], m, hex, k); }); }
      if (!loop) { const m = mid(flat); face(all[0], m, hex, k); face(all.at(-1), m, hex, k); }
      return o;
    },
    rod(kind, hex, from, end, z, r, { x = 0, r2 = r } = {}) { if (r > 0.006 || abs(end - from) > 0.1) tube(kind, hex, [x, from, z], [x, end, z], max(r, 0.01), max(r2, 0.01), r > 0.03 ? 7 : 5); return o; },
    lathe(kind, hex, pts, z, { x = 0 } = {}) {
      const r = max(...pts.map((p) => p[0])), ys = pts.map((p) => p[1]), a = min(...ys), c = max(...ys);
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
  return Object.assign(o, gunwords(() => o), { bolt: () => o, seam: () => o, stamp: () => o });
}
// What he strikes with says at every corner what it is made of, see gunmetal.js and blades.js: the same colours as the guns beside it, and a pale line where an edge is rubbed.
function ironOf(g) {
  const s = new Soup(), { position: p, normal: n, color: c, skin } = g.attributes, names = Object.keys(STUFF);
  for (const v of g.index.array) {
    const what = names[Math.round(skin.getX(v) * 255)], bright = BRIGHT.includes(what), much = PALER[what] || 1.15, rub = bright || ["steel", "paint"].includes(what) ? 0.45 * skin.getZ(v) : 0;
    s.p.push(p.getX(v), p.getY(v), p.getZ(v)); s.n.push(n.getX(v), n.getY(v), n.getZ(v)); s.c.push(...[c.getX(v), c.getY(v), c.getZ(v)].map((h) => min(1, h * much + (0.26 - h * much) * rub))); s.k.push(bright ? SHINY : what === "oiled" ? CODE("grain") : PLAIN);
  }
  return s;
}
const SOUPS = new Map();
// look: what it is, and what is on it if it is a gun he has worked on.
function ready(look) {
  let s = SOUPS.get(look);
  const { k } = read(look);
  if (!s) {
    if (isBlade(k)) {
      s = ironOf(shapeOf(k, true));
      // Around the bar of the chainsaw lies its chain, a thing of its own.
      if (k === "chainsaw") { const m = running(), c = soupOf(m, 0.12); for (const q of ["p", "n", "c", "k"]) s[q].push(...c[q]); m.geometry.dispose(); }
    }
    else if (isTool(k)) { const m = tool(k).mesh(); s = soupOf(m); m.traverse((o) => o.isMesh && o.geometry.dispose()); }
    else if (isArm(k)) { s = new Soup(); const brush = coarse(s); for (const p of drawsOf(look)) if (!p.inside) p.draw(brush); }
    else { const m = item(k).mesh(); s = soupOf(m, 0.6); }
    SOUPS.set(look, s);
  }
  return s;
}

// From where to where it reaches, and where the two pegs are on which it lies: [how far along it, how high they reach], one under its back half and one under the front one, each where it
// has the highest belly, so that no magazine and no ring for a finger is in the way. bow: that one lies with its back to the wall.
const REACH = new Map();
function reachOf(look, bow) {
  if (!REACH.has(look)) {
    const { p } = ready(look), high = (i) => (bow ? p[i - 1] : -p[i + 1]);
    let a = 1e9, z = -1e9;
    for (let i = 1; i < p.length; i += 3) { a = min(a, p[i]); z = max(z, p[i]); }
    // What lies between two corners counts as well: a long straight edge has none in its middle.
    const belly = (y) => { let low = 1e9; for (let t = 0; t < p.length; t += 9) for (let j = 0; j < 3; j++) { const b = t + 1 + j * 3, c = t + 1 + ((j + 1) % 3) * 3, u = p[c] === p[b] ? 0 : (y - p[b]) / (p[c] - p[b]); if (u >= 0 && u <= 1 && min(abs(y - p[b]), abs(y - p[c])) < 9) low = min(low, abs(p[c] - p[b]) < 1e-6 ? (abs(y - p[b]) < 0.01 ? min(high(b), high(c)) : 1e9) : high(b) + (high(c) - high(b)) * u); } return low; };
    const peg = (from, to) => { let best = [a + (z - a) * from, -1e9]; for (let i = 0; i <= 8; i++) { const y = a + (z - a) * (from + ((to - from) * i) / 8), h = min(belly(y - 0.012), belly(y), belly(y + 0.012)); if (h < 1e8 && h > best[1]) best = [y, h]; } return best; };
    REACH.set(look, { a, z, pegs: [peg(0.14, 0.4), peg(0.58, 0.84)] });
  }
  return REACH.get(look);
}

// ---------- how it hangs ----------
// Every handle points up along y, what is sharp looks to z. So the turns of a thing: on its side against the wall, its head up; lying on
// pegs with the muzzle to the right; a bow with its back to the wall; in a crate on its side. Rows: along the wall, up, away from it.
const TURNS = { up: [0, 0, 1, 0, 1, 0, -1, 0, 0], along: [0, 1, 0, 0, 0, -1, -1, 0, 0], flat: [0, 1, 0, 1, 0, 0, 0, 0, -1], lying: [0, 1, 0, -1, 0, 0, 0, 0, 1] };
const mul = (A, B) => [0, 1, 2].flatMap((r) => [0, 1, 2].map((c) => A[r * 3] * B[c] + A[r * 3 + 1] * B[c + 3] + A[r * 3 + 2] * B[c + 6]));
function turned(b, F, draw) { const old = b.R; b.R = mul(old, F); draw(b); b.R = old; }

// ---------- piles ----------
const mixed = (i, ...l) => l[i % l.length], wob = (v) => (rand() - 0.5) * v;
// Where the pieces of a heap in a crate lie: seven below, four on them, two on top, and so on.
const HEAP = [...[[0, 0], [1, 0.1], [0.5, 0.9], [-0.5, 0.85], [-1, -0.05], [-0.48, -0.9], [0.52, -0.86]].map(([x, z]) => [x, 0, z]), ...[[0.45, 0.45], [-0.5, 0.38], [0, -0.5]].map(([x, z]) => [x, 1, z]), [0.02, 2, 0.06], ...[[0.95, 0.8], [-0.95, 0.72], [0.98, -0.75]].map(([x, z]) => [x, 0.1, z])];
const heap = (i, w, d, r) => { const [x, y, z] = HEAP[i % HEAP.length]; return [x * (w / 2 - r), r * 0.8 + y * r * 1.35, z * (d / 2 - r)]; };
// In rows: n beside each other, m behind each other, then the next ones on top.
const grid = (i, n, m, dx, dz, dy) => { const j = i % (n * m); return [((j % n) - (n - 1) / 2) * dx, floor(i / (n * m)) * dy, (floor(j / n) - (m - 1) / 2) * -dz]; };
// Round ones on each other: n, n - 1, n ...
const logs = (i, n, r) => { let row = 0, left = i; while (left >= n - (row % 2)) left -= n - (row++ % 2); const here = n - (row % 2); return [(left - (here - 1) / 2) * r * 2.04, r + row * r * 1.76]; };
// A stone with large facets. A sphere with few corners, every facet flat.
const ROCK = (() => { const list = []; for (let n = 0; n < 4; n++) { const g = new T.IcosahedronGeometry(1, 0), p = g.attributes.position, s = new Soup(); const at = (i) => { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), v = 0.84 + 0.34 * abs(sin(x * 4.1 + n * 1.7) * cos(y * 3.3 + n) + sin(z * 4.7 - n * 2.3) * 0.4); return [x * v, y * v * 0.86, z * v]; }; for (let i = 0; i < p.count; i += 3) s.flat([at(i), at(i + 1), at(i + 2)], 0xffffff, 0, () => 1); list.push(s); } return list; })();
function rock(b, hex, x, y, z, r, i, mat = "rock") {
  const s = ROCK[i % 4], q = b.buffer("solid"), n = s.p.length / 3, from = q.v, { layer, size } = tileOf(mat.replace("*", "")), code = layer + (mat[0] === "*" ? 32 : 0), a = i * 2.4, c = cos(a), e = sin(a);
  tint.setHex(hex); q.need(n, n);
  for (let j = 0; j < n; j++) { const k = j * 3, X = s.p[k] * c + s.p[k + 2] * e, Z = s.p[k + 2] * c - s.p[k] * e, nx = s.n[k] * c + s.n[k + 2] * e, nz = s.n[k + 2] * c - s.n[k] * e; b.vert(q, x + X * r, y + s.p[k + 1] * r, z + Z * r, nx, s.n[k + 1], nz, (x + X * r + Z * r) / size + i * 0.3, (y + s.p[k + 1] * r) / size, [tint.r, tint.g, tint.b], code); }
  for (let j = 0; j < n; j++) q.idx[q.i++] = from + j;
}
const disc = (b, m, hex, x, y, z, r, n = 7) => b.face(m, hex, Array.from({ length: n }, (_, i) => { const a = ((i + 0.5) / n) * 2 * P; return [x + cos(a) * r, y + sin(a) * r, z]; }), 0, 1);
const BARK = { log: ["bark", 0xc8906a, 0xf2c98c, 0xc8935a], birchlog: ["plain", 0xe9e4d8, 0xe9cf9c, 0xc09a62], oaklog: ["bark", 0x94765e, 0xd0a066, 0x9a6c40], maplelog: ["bark", 0xb89a84, 0xf0cf9c, 0xc89058] };
const PLANK = { plank: [0xe2ae6c, 0xeec084, 0xf6d096], birchplank: [0xe6dcc2, 0xf2ead4, 0xfaf4e4], oakplank: [0x86603f, 0x946c49, 0xa47c56], mapleplank: [0xc8683a, 0xd67c4a, 0xe28f5c] };
const ORE = { stone: [0xc2bab4, 0xa8a29e, 0xd6cec6], iron: [0xb0603a, 0x8a5a44, 0xc8703c], copper: [0x35a486, 0x8a5c44, 0x2f8f78], coal: [0x2b2d33, 0x202227, 0x393b42], titan: [0x7ec0ec, 0x50545e, 0x9fdcff], lead: [0x8e9aac, 0x6f7a8c, 0xa4b0c2], sulfur: [0xf2d82e, 0xd8bc34, 0xffe84a] };
const BAR = { ingot: [0xa9b3b9, 0x99a4ab], copperbar: [0xe2824a, 0xd07040], steel: [0x8fb6d6, 0xa8cae6], titanbar: [0x8c9af0, 0xb48ae0] };
const tin = (b, x, y, z, r, h, body, band, top = 0xd4dade) => b.lathe("*plain", body, [[r, 0], [r, h]], x, y, z, 8).lathe("*plain", band, [[r * 1.02, h * 0.28], [r * 1.02, h * 0.72]], x, y, z, 8).lathe("*metal", top, [[r, h], [0, h]], x, y, z, 8);
const jar = (b, x, y, z, hex, lid, rim) => b.lathe("*plain", hex, [[0.05, 0], [0.056, 0.05], [0.05, 0.1]], x, y, z, 7).lathe("plain", lid, [[0.058, 0.098], [0.05, 0.13], [0, 0.134]], x, y, z, 7).lathe("plain", rim, [[0.066, 0.086], [0.054, 0.108]], x, y, z, 7);
const flask = (b, x, y, z, glass, label, top) => b.lathe("*plain", glass, [[0.036, 0], [0.037, 0.14], [0.015, 0.2], [0.015, 0.23]], x, y, z, 6).lathe("plain", label, [[0.039, 0.045], [0.039, 0.105]], x, y, z, 6).lathe("*plain", top, [[0.019, 0.22], [0.019, 0.25], [0, 0.25]], x, y, z, 6);
const ring = (b, m, hex, x, y, z, R, r, rx = 0, n = 9, k = 4) => b.ring(m, hex, x, y, z, R, r, rx, 0, 0, n, k);
// A bowl or a plate, and what lies in it: two beside each other, then two before them.
const dish = (i, draw) => (b) => { const [x, , z] = grid(i, 2, 2, 0.15, 0.13, 0); b.frame(x, 0, z + 0.005, 0, 0, 0, () => draw(b), 0.96); };
const bowl = (b, hex, food) => b.lathe("*plain", hex, [[0.035, 0], [0.072, 0.05], [0.066, 0.05]], 0, 0, 0, 8).lathe("*plain", food, [[0.066, 0.044], [0, 0.05]], 0, 0, 0, 8);
const plate = (b, hex = 0xe8e4da) => b.lathe("*plain", hex, [[0.045, 0], [0.078, 0.016], [0, 0.012]], 0, 0, 0, 8);
const bit = (b, hex, x, y, z, r = 0.02, m = "*plain") => b.ball(m, hex, x, y, z, r, r * 0.7, r, 5, 3);

// How wide and how deep a pile is as it is drawn here: on a narrow board it is smaller. And then every piece of it.
const ROOM = { log: [0.46, 0.92], plank: [0.36, 0.72], beam: [0.36, 0.72], big: [0.44, 0.42], food: [0.45, 0.28], box: [0.27, 0.27], soft: [0.4, 0.46], crate: [0.44, 0.36], metal: [0.44, 0.46], iron: [0.36, 0.36] };
const wood = (k) => (b, i) => {
  const [m, hex, cut, core] = BARK[k], [x, y] = logs(i, 3, 0.072), l = 0.44 + wob(0.03), r = 0.072;
  b.lathe(m, hex, [[r, -l], [r, l]], x, y, 0, 8, E, 0, 0); disc(b, "plain", cut, x, y, l + 0.001, r * 0.97, 8); disc(b, "plain", core, x, y, l + 0.003, r * 0.42, 6);
  if (k === "birchlog") for (let j = 0; j < 4; j++) b.box("plain", 0x2c2926, x + wob(0.05), y + r * 0.86, -0.33 + j * 0.21 + wob(0.08), 0.06, 0.012, 0.02);
};
const boards = (k) => (b, i) => { const [x, y, z] = grid(i, 3, 1, 0.118, 0, 0.042); b.box("grain", PLANK[k][(i * 2 + floor(i / 3)) % 3], x + wob(0.008), y + floor(i / 6) * 0.018, z + wob(0.03), 0.108, 0.04, 0.7, 0, wob(0.02)); };
const ore = (k) => (b, i) => { const [x, y, z] = heap(i, 0.4, 0.4, 0.082), hexes = ORE[k]; rock(b, hexes[i % 3], x, y + 0.02, z, 0.082 + (i % 3) * 0.008, i, k === "coal" || k === "titan" || k === "lead" ? "*plain" : "rock"); if (k === "copper" || k === "iron") rock(b, hexes[(i + 1) % 3], x + 0.03, y + 0.045, z + 0.02, 0.05, i + 1); };
// Bars with sloping sides, five in a row and then the next ones across.
const bars = (k) => (b, i) => { const [x, y] = grid(i, 5, 1, 0.082, 0, 0.056), across = floor(i / 5) % 2, [lit, dark] = BAR[k]; b.frame(0, y, 0, 0, across ? E : 0, 0, () => b.loft("*metal", i % 2 ? lit : dark, [[-0.2, 1], [0.2, 1]].map(([z]) => [[x - 0.038, 0, z], [x + 0.038, 0, z], [x + 0.027, 0.052, z], [x - 0.027, 0.052, z]]), { caps: true, crease: 2 })); };
const inBox = (i, r = 0.07) => { const [x, y, z] = [[0, 0, 0], [1, 0, 0.9], [-1, 0, 0.7], [0.9, 0, -0.9], [-0.95, 0, -0.85], [0.1, 1, 0.1]][i % 6]; return [x * r, y, z * r]; };
const small = (draw, lift = 0.04, r) => (b, i) => { const [x, y, z] = inBox(i, r); b.frame(x, y * lift, z, 0, i * 1.3 + 0.3, 0, () => draw(b, i), 1.25); };
const model = (k, scale, turn = 0.5, lay = 0) => (b, i) => b.frame(0, lay * i, 0, 0, turn + i * 0.4, 0, () => { const f = loose(k); if (f) f(b, 1); else pour(b, ready(k)); }, scale);
// A tyre on its rim, lying: y: how high, r: how large, h: how thick. star: a rim with five arms.
function tread(b, y, r, h, rim, star) {
  b.lathe("plain", 0x25272a, [[r * 0.9, y], [r, y + h * 0.2], [r, y + h * 0.8], [r * 0.9, y + h], [r * 0.62, y + h * 0.96]], 0, 0, 0, 14).lathe("*metal", star ? 0x3a4046 : 0x6a747a, [[r * 0.62, y + h * 0.9], [0, y + h * 0.7]], 0, 0, 0, 12);
  for (let j = 0; j < (star ? 5 : 3); j++) b.box("*metal", rim, 0, y + h * 0.8, 0, r * 1.2, 0.02, star ? 0.036 : 0.026, 0, (j * P) / (star ? 5 : 3) + 0.3);
  b.lathe("*metal", rim, [[r * 0.2, y + h * 0.8], [r * 0.18, y + h * 1.02], [0, y + h * 1.02]], 0, 0, 0, 8);
}
const PILES = {
  ...Object.fromEntries(Object.keys(BARK).map((k) => [k, wood(k)])), ...Object.fromEntries(Object.keys(PLANK).map((k) => [k, boards(k)])), ...Object.fromEntries(Object.keys(ORE).map((k) => [k, ore(k)])), ...Object.fromEntries(Object.keys(BAR).map((k) => [k, bars(k)])),
  beam(b, i) { const [x, y] = grid(i, 2, 1, 0.18, 0, 0.17); b.box("grain", 0x8c6440, x, y, 0, 0.165, 0.165, 0.7); for (const z of [-0.24, 0.24]) b.box("*metal", 0x59626a, x, y - 0.003, z, 0.172, 0.171, 0.05); },
  plate(b, i) { b.box("*metal", i % 2 ? 0xa2adb4 : 0xc2ccd2, wob(0.02), i * 0.024, wob(0.02), 0.38, 0.02, 0.36, 0, (i % 3) * 0.07 - 0.07); },
  dural(b, i) { b.box("*metal", 0xe2e8ea, 0, i * 0.022, 0, 0.36, 0.018, 0.42, 0, (i % 3) * 0.06 - 0.06).box("*plain", 0x2f6fc0, 0, i * 0.022 + 0.0181, 0, 0.36, 0.002, 0.1, 0, (i % 3) * 0.06 - 0.06); },
  section(b, i) { const z = 0.1 - i * 0.07; b.frame(0, 0, z, -0.1, 0, 0, () => { for (const y of [0.1, 0.72]) b.box("*metal", 0x4a545b, 0, y, 0, 0.36, 0.035, 0.03); for (let j = 0; j < 5; j++) b.box("*metal", 0x59646c, -0.16 + j * 0.08, 0.02, 0, 0.024, 0.86, 0.024); }); },
  armorplate(b, i) { const y = i * 0.056; b.box("*plain", i % 2 ? 0x66733f : 0x58643a, 0, y, 0, 0.34, 0.052, 0.3, 0, i * 0.05); for (const [x, z] of [[-1, 1], [1, 1], [1, -1]]) b.cyl("*metal", 0xc8d0d4, x * 0.12, y + 0.052, z * 0.1, 0.022, 0.012, 6); },
  cararmor(b, i) { b.frame(0, 0, 0.06 - i * 0.12, -0.3, 0, 0, () => b.box("*metal", 0x5a6971, 0, 0.02, 0, 0.36, 0.62, 0.035).box("*plain", 0xe0722c, 0, 0.3, 0.004, 0.37, 0.09, 0.036)); },
  rope(b, i) { ring(b, "fabric", mixed(i, 0xd8b67c, 0xc4a066), wob(0.01), 0.034 + i * 0.062, wob(0.01), 0.13, 0.036, 0, 10, 5); ring(b, "fabric", 0xb08c52, 0, 0.034 + i * 0.062, 0, 0.066, 0.03, 0, 8, 4); },
  cloth(b, i) { const [x, y] = logs(i, 4, 0.049), c = mixed(i, 0xf0e6c8, 0x6f95a8, 0xc8664e, 0x8aa46a, 0xe0b45c, 0xd8cfe0); b.lathe("fabric", c, [[0.049, -0.2], [0.049, 0.2]], x, y, 0, 8, E, 0, 0); for (const z of [-0.201, 0.201]) b.frame(0, 0, z, 0, z < 0 ? P : 0, 0, () => { disc(b, "fabric", c, z < 0 ? -x : x, y, 0, 0.048, 8); disc(b, "plain", 0x8a6a48, z < 0 ? -x : x, y, 0.002, 0.017, 6); }); },
  fiber(b, i) { const [x, z] = [[-0.11, 0.1], [0.02, 0.11], [0.13, 0.08], [-0.06, -0.02], [0.07, -0.03], [-0.12, -0.13], [0.03, -0.14]][i]; b.lathe("straw", 0xf0d68a, [[0.05, 0], [0.034, 0.13], [0.07, 0.36], [0, 0.33]], x, 0, z, 7, wob(0.2), 0, wob(0.2)).lathe("plain", 0x8a5a34, [[0.04, 0.11], [0.04, 0.15]], x, 0, z, 7); },
  hide(b, i) { b.soft("fabric", mixed(i, 0xb06a3c, 0x8a5230, 0xc08050), wob(0.02), i * 0.052, 0, 0.36, 0.05, 0.36, 0.022, 0, wob(0.12)).box("fabric", 0xe6cfa8, 0, i * 0.052 + 0.004, 0.172, 0.3, 0.04, 0.02); },
  kevlar(b, i) { const [x, y] = logs(i, 3, 0.062); b.lathe("fabric", 0xe0ac34, [[0.062, -0.2], [0.062, 0.2]], x, y, 0, 8, E, 0, 0); b.frame(0, 0, -0.201, 0, P, 0, () => disc(b, "plain", 0x26282a, -x, y, 0, 0.06, 8)); disc(b, "plain", 0x26282a, x, y, 0.201, 0.06, 8); },
  plastic(b, i) { b.box("*plain", mixed(i, 0xf06a1e, 0xf2f0ea, 0x1f86d8), wob(0.03), i * 0.034, wob(0.03), 0.34, 0.03, 0.32, 0, mixed(i, 0.12, -0.1, 0.04, -0.16)); },
  rubber(b, i) { const [x, y, z] = grid(i, 2, 1, 0.19, 0, 0.062); b.box("plain", 0x303236, x, y, z, 0.17, 0.05, 0.34, 0, wob(0.14)); for (let j = 0; j < 4; j++) b.box("plain", 0x1e2022, x, y + 0.05, -0.12 + j * 0.08, 0.16, 0.014, 0.05); },
  // ---------- food ----------
  gourd(b, i) { const [x, y, z] = [[-0.11, 0, 0.05], [0.11, 0, 0.04], [0, 0, -0.1], [-0.02, 0.15, 0], [0.13, 0.13, -0.08]][i]; b.ball("*plain", mixed(i, 0xe87c24, 0xd86a1a), x, y + 0.085, z, 0.115, 0.09, 0.11, 9, 5).box("plain", 0x6a7a3a, x, y + 0.165, z, 0.03, 0.05, 0.03, 0.2); },
  potato(b, i) { const [x, y, z] = heap(i, 0.4, 0.32, 0.056); b.ball("plain", mixed(i, 0xd2a662, 0xc0924e, 0xdcb476), x, y, z, 0.066, 0.046, 0.052, 6, 4); },
  cabbage(b, i) { const [x, y, z] = heap(i, 0.42, 0.34, 0.085); b.ball("plain", mixed(i, 0x86b84a, 0x9cc862), x, y, z, 0.09, 0.078, 0.088, 7, 4).ball("plain", 0xc8e29a, x + 0.01, y + 0.03, z + 0.014, 0.062, 0.056, 0.062, 6, 4); },
  apple(b, i) { const [x, y, z] = heap(i, 0.4, 0.32, 0.055); b.ball("*plain", mixed(i, 0xd23a28, 0xe0a030, 0xb82e24), x, y, z, 0.056, 0.052, 0.056, 7, 4); },
  corn(b, i) { const [x, y, z] = grid(i, 4, 1, 0.1, 0, 0.058); b.frame(x, y + 0.04, z, 0, wob(0.16), 0, () => b.lathe("*plain", 0xf2c23a, [[0.03, -0.1], [0.038, -0.02], [0.016, 0.14]], 0, 0, 0, 6, E, 0, 0).lathe("plain", 0x7fa444, [[0.02, -0.16], [0.041, -0.06], [0.036, -0.02]], 0, 0.001, 0, 6, E, 0, 0)); },
  water(b, i) { const [x, , z] = grid(i, 6, 2, 0.084, 0.11, 0); flask(b, x, 0.01, z, 0x8fd0f0, 0xe8f4fa, 0x1f66c8); },
  soda(b, i) { const [x, , z] = grid(i, 6, 2, 0.084, 0.11, 0); flask(b, x, 0.01, z, 0xf08a2a, 0xf6eed6, 0xd02c1e); },
  egg(b, i) { const [x, , z] = grid(i, 6, 2, 0.078, 0.1, 0); b.ball("*plain", mixed(i, 0xf4ead8, 0xe2b48c, 0xf8f2e6), x, 0.055, z, 0.033, 0.043, 0.033, 7, 4); },
  berry(b, i) { const [x, y, z] = heap(i, 0.34, 0.24, 0.036); b.ball("*plain", mixed(i, 0xc81e30, 0xe03a3a, 0xa8182c), x, y + 0.04, z, 0.04, 0.038, 0.04, 6, 4); },
  // A steak on a hook, with its white rim and its bone, as in the picture.
  meat(b, i, p) {
    const x = ((i % 6) - 2.5) * ((p?.w || 2) / 6);
    b.rod("*metal", 0xc8d0d4, x, 0.03, 0, x, -0.1, 0, 0.008, 4);
    b.frame(x, -0.24, 0, E, 0, 0, () => b.frame(0, 0, 0, 0, wob(0.5), 0, () => b.lathe("*plain", 0xf0dcc8, [[0.1, -0.022], [0.118, 0], [0.1, 0.022], [0, 0.022]], 0, 0, 0, 10, 0, 0, 0, 1, 1.34).lathe("*plain", 0xc8302e, [[0.088, 0.0225], [0, 0.03]], 0, 0, 0, 10, 0, 0, 0, 1, 1.34).lathe("plain", 0xf6ead8, [[0.03, 0.028], [0, 0.036]], -0.02, 0, -0.07, 7).box("plain", 0xe0665c, 0.03, 0.027, 0.04, 0.09, 0.004, 0.014, 0, 0.5)));
  },
  roast(b, i) { const [x, y, z] = grid(i, 3, 2, 0.145, 0.13, 0.05); b.frame(x, y, z, 0, wob(0.5), 0, () => b.lathe("*plain", 0x8a4a22, [[0.05, 0], [0.066, 0.026], [0.05, 0.048], [0, 0.05]], 0, 0, 0, 8, 0, 0, 0, 1, 0.78).box("plain", 0x3c1f12, 0, 0.049, 0.014, 0.08, 0.004, 0.012, 0, 0.5).box("plain", 0x3c1f12, 0, 0.049, -0.016, 0.08, 0.004, 0.012, 0, 0.5)); },
  can(b, i) { const [x, y, z] = grid(i, 4, 2, 0.108, 0.112, 0.118); tin(b, x, y, z, 0.048, 0.115, 0xd8281c, 0xf4c838); },
  stew(b, i) { const [x, y, z] = grid(i, 4, 2, 0.108, 0.112, 0.09); tin(b, x, y, z, 0.05, 0.086, 0x1f6a40, 0xf2ecd8); },
  jam(b, i) { const [x, y, z] = i < 8 ? grid(i, 4, 2, 0.112, 0.118, 0) : [0, 0.134, 0]; jar(b, x, y, z, 0xb01c2a, 0xf4f0ea, 0xd83a34); },
  honey(b, i) { const [x, y, z] = i < 8 ? grid(i, 4, 2, 0.112, 0.118, 0) : [0, 0.134, 0]; jar(b, x, y, z, 0xf2aa24, 0xf6ead0, 0xc88a2c); },
  choco(b, i) { const y = i * 0.026, a = i % 2; b.box("*plain", 0xc8202a, 0, y, 0, 0.2, 0.024, 0.11, 0, a ? 0.24 : -0.16).box("*plain", 0xf2c23c, 0, y + 0.0241, 0, 0.05, 0.001, 0.11, 0, a ? 0.24 : -0.16).box("plain", 0x4a2418, a ? -0.1 : 0.1, y, a ? 0.022 : 0.016, 0.05, 0.02, 0.09, 0, a ? 0.24 : -0.16); },
  crackers(b, i) { const [x, y, z] = grid(i, 4, 2, 0.108, 0.12, 0); b.box("*plain", 0xe09a2c, x, y, z, 0.094, 0.17, 0.06, 0, wob(0.16)).box("plain", 0xf8e6b4, x, y + 0.06, z + 0.031, 0.07, 0.07, 0.003).box("plain", 0xb8401e, x, y + 0.17, z, 0.096, 0.004, 0.062); },
  bandage(b, i) { const [x, y, z] = i < 8 ? grid(i, 4, 2, 0.105, 0.11, 0) : [0, 0.084, 0]; b.lathe("fabric", 0xfaf6ec, [[0.048, 0], [0.048, 0.082], [0, 0.082]], x, y, z, 8).lathe("plain", 0xb8ac98, [[0.02, 0.083], [0, 0.083]], x, y, z, 6).box("*plain", 0xd02a20, x, y + 0.03, z + 0.046, 0.034, 0.012, 0.006).box("*plain", 0xd02a20, x, y + 0.019, z + 0.046, 0.012, 0.034, 0.006); },
  med(b, i) { const [x, y, z] = grid(i, 2, 1, 0.215, 0, 0.13); b.box("*plain", 0xf4f2ec, x, y, z, 0.195, 0.125, 0.15).box("*plain", 0xd02a20, x, y + 0.045, z + 0.076, 0.085, 0.028, 0.004).box("*plain", 0xd02a20, x, y + 0.016, z + 0.076, 0.028, 0.085, 0.004).box("*plain", 0xd02a20, x, y + 0.125, z, 0.085, 0.003, 0.028).box("*plain", 0xd02a20, x, y + 0.125, z, 0.028, 0.003, 0.085); },
  kit(b, i) { const [x, y, z] = grid(i, 2, 1, 0.225, 0, 0.16); b.box("*plain", 0xc8241a, x, y, z, 0.205, 0.145, 0.17).box("*plain", 0xf6f2ea, x, y + 0.055, z + 0.086, 0.09, 0.03, 0.004).box("*plain", 0xf6f2ea, x, y + 0.025, z + 0.086, 0.03, 0.09, 0.004).box("plain", 0x2a2c2e, x, y + 0.145, z, 0.08, 0.02, 0.026).box("*metal", 0xc8d0d4, x - 0.07, y + 0.07, z + 0.086, 0.024, 0.04, 0.008).box("*metal", 0xc8d0d4, x + 0.07, y + 0.07, z + 0.086, 0.024, 0.04, 0.008); },
  skewer: (b, i) => dish(i, () => { plate(b); for (const z of [-0.024, 0.024]) b.box("*plain", 0x7a3c1c, 0, 0.014, z, 0.1, 0.024, 0.026, 0, 0.2); for (let j = 0; j < 4; j++) bit(b, 0xc81e30, -0.04 + j * 0.028, 0.032, (j % 2) * 0.03 - 0.015, 0.013); })(b),
  broth: (b, i) => dish(i, () => { bowl(b, 0x4a7a90, 0xc8822e); bit(b, 0xe8963a, 0.02, 0.05, 0.012); bit(b, 0x6f9a3a, -0.022, 0.05, -0.01); })(b),
  ragout: (b, i) => dish(i, () => { bowl(b, 0x8a4a34, 0x8a4418); bit(b, 0xf08a2a, 0.02, 0.052, 0.01); bit(b, 0xf08a2a, -0.02, 0.052, -0.014); bit(b, 0x5f8f45, 0, 0.056, 0.02, 0.014); })(b),
  porridge: (b, i) => dish(i, () => { bowl(b, 0xe0d6bc, 0xf4dc84); bit(b, 0xf0a020, 0, 0.05, 0, 0.03); })(b),
  pie: (b, i) => dish(i, () => { b.lathe("*plain", 0xc98a42, [[0.06, 0.004], [0.074, 0.04], [0, 0.05]], 0, 0, 0, 9); for (const a of [0.4, 0.4 + E]) for (const o of [-0.022, 0.022]) b.box("plain", 0xf0b85c, cos(a) * 0 + sin(a) * o, 0.046, cos(a) * o, 0.1, 0.008, 0.014, 0, a); })(b),
  omelet: (b, i) => dish(i, () => { plate(b); b.ball("*plain", 0xfff8e8, 0, 0.018, 0, 0.056, 0.01, 0.05, 7, 3); bit(b, 0xffb21e, -0.014, 0.026, 0, 0.018); bit(b, 0xffb21e, 0.024, 0.026, 0.01, 0.018); })(b),
  soup: (b, i) => dish(i, () => { bowl(b, 0xe8e2d4, 0xf0862a); bit(b, 0xfff2dc, 0.006, 0.05, 0.004, 0.022); })(b),
  // ---------- small parts, each sort in a box of its own ----------
  nails: small((b, i) => { for (let j = 0; j < 3; j++) b.box("*metal", 0xc2ccd2, 0, 0.014 + j * 0.01, j * 0.014 - 0.014, 0.13, 0.011, 0.011, 0, i + j * 0.9, 0.12); }, 0.05),
  bolts: small((b) => b.cyl("*metal", 0xc8d0d4, 0, 0, 0, 0.032, 0.022, 6).cyl("*metal", 0x9aa6ac, 0, 0.022, 0, 0.015, 0.05, 6), 0.05),
  tape: small((b, i) => b.lathe("*plain", mixed(i, 0x1f72d0, 0x22262a, 0xd02c1e), [[0.05, 0], [0.05, 0.038], [0.028, 0.038]], 0, 0, 0, 9).lathe("plain", 0xd8b27c, [[0.028, 0.038], [0.022, 0.034]], 0, 0, 0, 9), 0.042),
  spring: small((b) => b.lathe("*metal", 0xb9c8d2, [[0.03, 0], [0.019, 0.014], [0.03, 0.028], [0.019, 0.042], [0.03, 0.056], [0.019, 0.07], [0.03, 0.084]], 0, 0, 0, 7)),
  tube: small((b) => b.lathe("*metal", 0x4e5a62, [[0.018, 0], [0.018, 0.2]], 0, 0, 0, 6).lathe("*metal", 0x9aa8b0, [[0.023, 0.16], [0.023, 0.205], [0.011, 0.205]], 0, 0, 0, 6), 0),
  receiver: small((b) => b.box("*metal", 0xaab6bd, 0, 0, 0, 0.13, 0.04, 0.036).box("*metal", 0x20272b, 0.01, 0.04, 0, 0.06, 0.006, 0.022).box("*metal", 0xd2dade, -0.05, 0, 0.034, 0.014, 0.014, 0.04), 0.05),
  powder: small((b) => b.lathe("wood", 0xd09a5c, [[0.038, 0], [0.047, 0.045], [0.038, 0.09], [0, 0.09]], 0, 0, 0, 8).lathe("*metal", 0x4a5258, [[0.046, 0.028], [0.047, 0.04]], 0, 0, 0, 8).lathe("plain", 0x202226, [[0.03, 0.0905], [0, 0.096]], 0, 0, 0, 7), 0.09),
  seeds: small((b, i) => b.box("plain", 0xf0e4bc, 0, 0.004, 0, 0.084, 0.125, 0.018, -0.3).box("plain", mixed(i, 0xd05a34, 0x4f9a34, 0xe0a02c), 0, 0.095, -0.032, 0.086, 0.034, 0.02, -0.3).box("plain", 0x5fae3a, 0, 0.034, 0.003, 0.04, 0.05, 0.016, -0.3), 0.02),
  ...Object.fromEntries(["silencer", "longbarrel", "laser", "foregrip", "bigmag"].map((k) => [k, small((b) => loose(k)(b, 1), 0.085, 0.11)])),
  nightglass: small((b) => { b.box("plain", 0x1c2020, 0, 0.02, 0, 0.14, 0.045, 0.05); for (const s of [-1, 1]) b.cyl("plain", 0x2c3438, s * 0.045, 0.045, -0.03, 0.033, 0.12, 10, 0.033, Math.PI / 2).cyl("!plain", 0x4ae07a, s * 0.045, 0.045, 0.088, 0.026, 0.006, 10, 0.026, Math.PI / 2); }, 0.08),
  chip: small((b) => b.box("*plain", 0x1f8a48, 0, 0, 0, 0.12, 0.01, 0.09).box("plain", 0x14181a, 0.015, 0.01, 0, 0.042, 0.012, 0.036).box("*metal", 0xf0c04a, -0.05, 0.01, 0, 0.014, 0.006, 0.07), 0.014),
  wire: small((b, i) => ring(b, "*plain", mixed(i, 0xd02a20, 0x1f6ad0), 0, 0.014, 0, 0.048, 0.012, 0, 9, 4), 0.03, 0.06),
  bulb: small((b) => b.ball("!plain", 0xe0a84a, 0, 0.075, 0, 0.034, 0.038, 0.034, 7, 5).lathe("*metal", 0xe0b040, [[0.018, 0], [0.019, 0.042]], 0, 0, 0, 7)),
  fuse: small((b, i) => b.box("*plain", mixed(i, 0xd8281c, 0x1f66d8, 0xf2b81c), 0, 0.03, 0, 0.056, 0.034, 0.02).box("*metal", 0xc8d0d4, -0.016, 0, 0, 0.01, 0.034, 0.006).box("*metal", 0xc8d0d4, 0.016, 0, 0, 0.01, 0.034, 0.006), 0.03),
  plug: small((b) => b.lathe("*plain", 0xf2f2ee, [[0.014, 0.05], [0.016, 0.1]], 0, 0, 0, 7).lathe("*metal", 0xb0bac0, [[0.013, 0], [0.024, 0.024], [0.024, 0.05], [0.012, 0.05]], 0, 0, 0, 6).lathe("*metal", 0xc8d0d4, [[0.009, 0.1], [0.011, 0.124], [0, 0.124]], 0, 0, 0, 6), 0),
  gold: small((b, i) => (i % 2 ? ring(b, "*metal", 0xffc838, 0, 0.012, 0, 0.034, 0.01, 0, 9, 4) : b.box("*metal", 0xf8bc34, 0, 0, 0, 0.09, 0.026, 0.044)), 0.03),
  gem: small((b, i) => { const c = mixed(i, 0xf02a44, 0x2a80ff, 0x2ade78, 0xb050f0); b.lathe("*plain", c, [[0.004, 0], [0.04, 0.036], [0.026, 0.052], [0, 0.052]], 0, 0, 0, 6).lathe("!plain", c, [[0.026, 0.0525], [0, 0.0525]], 0, 0, 0, 6); }, 0.03),
  gasket: small((b, i) => ring(b, "plain", i === 1 ? 0xc8281e : 0x26282c, 0, 0.009, 0, 0.042 + (i % 3) * 0.008, 0.01, 0, 9, 4), 0.02, 0.06),
  spoke: small((b) => { for (let j = 0; j < 4; j++) b.box("*metal", 0xd4dce0, j * 0.011 - 0.016, 0, (j % 2) * 0.012, 0.007, 0.19, 0.007, 0.06 * (j - 1.5), 0, 0.08 * (j - 1.5)); b.box("plain", 0xc02a20, 0, 0.08, 0.006, 0.05, 0.02, 0.026); }, 0),
  lever: small((b) => b.box("*metal", 0xc8d0d4, 0, 0.008, 0, 0.15, 0.014, 0.02, 0, 0.1).box("plain", 0x1e2022, 0.03, 0.022, 0.03, 0.11, 0.032, 0.032), 0.05),
  hose: small((b) => b.ring("plain", 0x25282c, 0, 0.022, 0, 0.046, 0.021, 0, 0, 0, 9, 5).box("*metal", 0xc8d0d4, 0.046, 0.0, 0, 0.046, 0.046, 0.012), 0.044),
  bearing: small((b) => b.lathe("*metal", 0xc8d2d8, [[0.048, 0], [0.048, 0.03], [0.034, 0.03]], 0, 0, 0, 10).lathe("plain", 0x2a2e32, [[0.034, 0.026], [0.02, 0.026]], 0, 0, 0, 10).lathe("*metal", 0xa8b4ba, [[0.02, 0.03], [0.012, 0.03]], 0, 0, 0, 8), 0.032),
  belt: small((b) => b.lathe("plain", 0x202326, [[0.056, 0], [0.056, 0.036], [0.044, 0.036], [0.044, 0.004]], 0, 0, 0, 10, 0, 0, 0, 1, 0.6), 0.038),
  filter: small((b) => b.box("*metal", 0xc8d0d4, 0, 0, 0, 0.13, 0.036, 0.1).box("plain", 0xe06a20, 0, 0.036, 0, 0.108, 0.004, 0.078), 0.042),
  jet: small((b) => b.cyl("*metal", 0xf0c040, 0, 0, 0, 0.017, 0.042, 6).cyl("*metal", 0xffd45a, 0, 0.042, 0, 0.027, 0.018, 7), 0.04),
  float: small((b) => b.lathe("*metal", 0xf0c040, [[0.02, 0], [0.036, 0.012], [0.036, 0.056], [0.02, 0.068], [0, 0.068]], 0, 0, 0, 8).box("*metal", 0xd8a830, 0.03, 0.068, 0, 0.09, 0.006, 0.014), 0.05),
  valve: small((b) => b.lathe("*metal", 0xd2dade, [[0.036, 0], [0.033, 0.01], [0.009, 0.03], [0.008, 0.13]], 0, 0, 0, 7).lathe("*metal", 0x9ab0c0, [[0.02, 0.05], [0.02, 0.1]], 0, 0, 0, 7), 0),
  cog: small((b) => { for (const a of [0, 0.39]) b.frame(0, 0, 0, 0, a, 0, () => b.cyl("*metal", 0xb8c2c8, 0, 0, 0, 0.056, 0.028, 8)); b.lathe("plain", 0x33393e, [[0.03, 0.0285], [0, 0.0285]], 0, 0, 0, 8).lathe("*metal", 0xd8e0e4, [[0.016, 0], [0.016, 0.04], [0, 0.04]], 0, 0, 0, 7); }, 0.03),
  piston: small((b) => b.lathe("*metal", 0xd8e0e4, [[0.042, 0.02], [0.042, 0.085], [0, 0.09]], 0, 0, 0, 9).lathe("plain", 0x3a4046, [[0.043, 0.062], [0.043, 0.07]], 0, 0, 0, 9), 0.06),
  disc(b, i) { b.lathe("*metal", i % 2 ? 0x8a9298 : 0xb8c4ca, [[0.13, -0.006], [0.13, 0.006], [0, 0.006]], 0, -0.02, 0.012 + i * 0.016, 14, E, 0, 0).lathe("*plain", 0xf0841e, [[0.075, 0.007], [0, 0.007]], 0, -0.02, 0.012 + i * 0.016, 12, E, 0, 0); },
  // ---------- what is large ----------
  ...Object.fromEntries(["bluecard", "redcard"].map((k) => [k, (b) => b.box("*plain", k === "bluecard" ? 0x1f66c8 : 0xd02a20, 0, -0.13, 0.012, 0.13, 0.085, 0.01).box("plain", 0xf2ecdc, 0, -0.13, 0.014, 0.13, 0.045, 0.01).box("plain", 0x2a2c2e, 0, -0.045, 0.012, 0.014, 0.06, 0.008)])),
  fuel(b, i) { const [x, y, z] = grid(i, 2, 2, 0.21, 0.17, 0); b.frame(x, y, z, 0, 0.16, 0, () => loose("fuel")(b, 1), 1.5); },
  motor: (b, i) => b.frame(...[[-0.09, 0, 0.08], [0.1, 0, -0.07], [-0.1, 0, -0.1], [0, 0.22, 0]][i], 0, 0.5, 0, () => loose("motor")(b), 0.8),
  battery(b, i) { const [x, y, z] = grid(i, 1, 2, 0, 0.2, 0.22); b.frame(x, y, z, 0, 0.14, 0, () => loose("battery")(b), 0.95); },
  engine: (b, i) => b.frame(i * 0.1 - 0.03, 0, i * -0.14 + 0.03, 0, 0.4, 0, () => loose("engine")(b), 1.35),
  frame: model("frame", 1.35, 0), gastank: model("gastank", 1.25, 0.3), block: model("block", 1.25, 0.2), v8: model("v8", 1.5, 0.3), radiator: model("radiator", 1.3, 0.35), gearbox: model("gearbox", 1.4, 0.3), pump: model("pump", 1.4, 0.4), airradio: model("airradio", 1.4, 0.3), plan: model("plan", 1.1, 0.2), plan2: model("plan2", 1.1, 0.2), plan3: model("plan3", 1.1, 0.2),
  tyre: (b, i) => tread(b, i * 0.125, 0.18, 0.1, 0x9aa6ac, 0), bigwheel: (b, i) => tread(b, i * 0.145, 0.2, 0.13, 0xe4eaec, 1),
  // ---------- the bicycle ----------
  bikeframe(b, i) { const q = [[-0.25, 0.09], [-0.06, 0.06], [-0.12, 0.31], [0.16, 0.33], [0.175, 0.25], [0.25, 0.07]], rod = (c, d, hex, r = 0.016) => b.rod("*plain", hex, q[c][0], q[c][1], 0, q[d][0], q[d][1], 0, r, 5); b.frame(0, 0, i * -0.1, -0.12, 0.25, 0, () => { for (const [c, d] of [[0, 1], [0, 2], [1, 2], [2, 3], [1, 4], [3, 5]]) rod(c, d, 0x37b092); b.box("*metal", 0xe4e9ea, -0.12, 0.31, 0, 0.03, 0.05, 0.03).box("*metal", 0xe4e9ea, 0.16, 0.33, 0, 0.034, 0.04, 0.034); }, 1.1); },
  wheel(b, i) { b.frame(i * 0.05 - 0.04, 0.2, i * -0.055 + 0.06, -0.16, 0.35, 0, () => { b.ring("plain", 0x26282b, 0, 0, 0, 0.186, 0.017, E, 0, 0, 16, 4).ring("plain", 0xd8a860, 0, 0, 0.003, 0.168, 0.012, E, 0, 0, 14, 3).ring("*metal", 0xc8d2d4, 0, 0, 0.003, 0.153, 0.007, E, 0, 0, 12, 3); for (let j = 0; j < 5; j++) b.box("*metal", 0xd4dcde, 0, -0.15, 0.002, 0.006, 0.3, 0.004, 0, 0, (j * P) / 5); b.lathe("*metal", 0xe4e9ea, [[0.02, -0.02], [0.02, 0.02], [0, 0.02]], 0, 0, 0, 7, E, 0, 0); }); },
  chain(b, i) { for (let j = 0; j < 16; j++) { const a = (j / 16) * 2 * P; b.box("*metal", j % 2 ? 0x7c878d : 0xb4bec4, cos(a) * 0.15, i * 0.05, sin(a) * 0.1, 0.03, 0.034, 0.06, 0, -Math.atan2(cos(a) * 0.1, -sin(a) * 0.15) + E); } },
  bikebar(b, i) { const q = [[-0.21, 0.19, 0.06], [-0.1, 0.24, 0], [0, 0.2, -0.02], [0.1, 0.24, 0], [0.21, 0.19, 0.06]]; b.frame(0, 0, i * -0.08, 0, 0.3, 0, () => { for (let j = 0; j < 4; j++) b.rod("*metal", 0xe4e9ea, ...q[j], ...q[j + 1], 0.013, 5); b.rod("*metal", 0xc8d2d4, 0, 0, -0.02, 0, 0.2, -0.02, 0.016, 6); for (const e of [-1, 1]) b.rod("plain", 0x6a3a22, e * 0.14, 0.222, 0.025, e * 0.225, 0.184, 0.068, 0.02, 6); b.ball("*metal", 0xe8c04a, 0.06, 0.25, 0, 0.026, 0.026, 0.026, 7, 4); }, 1.1); },
  bikeseat(b, i) { b.frame(0, 0, i * -0.1, 0, 0.5, 0, () => b.rod("*metal", 0xc8d2d4, 0, 0, 0, 0, 0.14, 0, 0.018, 6).soft("plain", 0x9a4e26, 0, 0.14, -0.07, 0.22, 0.06, 0.14, 0.028).soft("plain", 0x8a4520, 0, 0.145, 0.07, 0.085, 0.052, 0.2, 0.026), 1.25); },
  pedals(b) { for (const [x, y, z] of [[-0.08, 0.02, 0.05], [0.09, 0.05, -0.04]]) b.box("plain", 0x26282b, x, y, z, 0.13, 0.034, 0.08).box("*metal", 0xe4e9ea, x, y + 0.002, z + 0.042, 0.134, 0.03, 0.008).box("*metal", 0xe4e9ea, x, y + 0.002, z - 0.042, 0.134, 0.03, 0.008).box("*plain", 0xf0922a, x + 0.03, y + 0.034, z, 0.03, 0.004, 0.06); b.bar("*metal", 0xc8d2d4, -0.02, 0.04, 0.05, 0.03, 0.07, -0.04, 0.024); },
  carrier(b) { for (const x of [-1, 1]) for (const z of [-1, 1]) b.box("plain", 0x6c7743, x * 0.13, 0, z * 0.09, 0.04, 0.12, 0.04); b.box("plank", 0xd8a664, 0, 0.1, 0, 0.36, 0.2, 0.26).box("plank", 0xc08e50, 0, 0.3, 0, 0.38, 0.035, 0.28); for (const x of [-0.1, 0.1]) b.box("plain", 0x6a3d22, x, 0.1, 0.001, 0.035, 0.24, 0.285); },
  ...Object.fromEntries(["gnome", "flamingo", "owl"].map((k) => [k, (b) => b.frame(0, 0, 0, 0, 0.5, 0, () => DECOR[k].draw(b), 0.62)])),
};
const roomFor = (k) => ROOM[k] || (BARK[k] ? ROOM.log : PLANK[k] ? ROOM.plank : ROOM[{ food: "food", parts: "box", soft: "soft", metal: "metal", iron: "iron", big: "big", tools: "box" }[sortOf(k)]] || ROOM.big);
const CRATED = ["gourd", "potato", "cabbage", "apple", "corn"];
// How large a pile is at this place.
export const scaleOf = (k, p) => { const [w, d] = CRATED.includes(k) ? ROOM.crate : roomFor(k); return min(1.25, p.w / w, p.d / d); };

// ---------- one piece at its place ----------
export const CLOTH = { jacket: 0x5f6a3e, flightjacket: 0x6b4126, vest: 0x46603c, armor: 0x3a4640, titanarmor: 0x4f94c4, suit: 0x8c8a5c, jeans: 0x42597a, pads: 0x4a5444, boots: 0x744d30, berets: 0x2e2a26, cap: 0xb01818, helmet: 0x4a5a44, visor: 0x2c3a46, pack: 0xa07a40, bigpack: 0xb8a468, armypack: 0x5a6a3a, hood: 0x66743c, cloak: 0x5c6936, softpants: 0x75724c, wraps: 0xbcaa7c, goggles: 0xb2301f, leather: 0x453b3c, chaps: 0x433a3a, highboots: 0x443a3a, mask: 0x87949c, platevest: 0x66727a, greaves: 0x574739, ironboots: 0x87949c, nvhelmet: 0xa89a72, platecarrier: 0x48524f, tacpants: 0x8c8260, assault: 0xa0865a };
const isCloth = (k) => WEARS.includes(ITEMS[k]?.slot);
// Clothes keep the picture that is painted on them, so they have a mesh of their own, see clothes(). Folded they are only cloth.
export const isWorn = (k, p) => isCloth(k) && p.form !== "folded";
const seed = (k, i) => 11 + ORDER.indexOf(k) * 97 + i * 13;
// Draws the i-th piece of a kind where it belongs. look: a gun with what is on it, see gunmods.js.
export function draw(b, k, i, p, look = k) {
  apart(seed(k, i), () => {
    rand(); rand();
    const lies = single(k) && (p.form === "along" || p.form === "flat" || (p.form === "lying" && isArm(k))), { a = 0, z = 0, pegs = [] } = lies ? reachOf(look, p.form === "flat") : {};
    // It lies in the middle of its place, a gun whatever is on it, and if that is too long for the place, it is drawn a little smaller.
    const large = largeOf(k, p) * (p.room ? min(1, p.room / ((z - a) * largeOf(k, p) || 1)) : 1);
    b.at(p.x, p.z, p.turn, p.y, large);
    // Folded, one on the other. Also when his pictures could not be loaded.
    if (isCloth(k)) {
      const c = CLOTH[k] || 0x8a8a70;
      b.soft("fabric", c, 0, 0, 0, 0.34, 0.066, 0.28, 0.026).box("fabric", c, 0, 0.006, 0.136, 0.3, 0.04, 0.012);
      return;
    }
    if (!single(k)) return void b.frame(0, 0, 0, 0, 0, 0, () => (PILES[k] || PILES.bolts)(b, i, p), p.form === "hooked" ? 1 : scaleOf(k, p));
    const put = () => pour(b, ready(look)), mid = (a + z) / 2;
    // In a barrel even a short one looks out for a hand's breadth.
    if (p.form === "stuck") { const top = isArm(k) ? reachOf(look).z : 9; b.frame(0, 0, 0, p.tip * cos(p.lean), 0, -p.tip * sin(p.lean), () => b.frame(0, max(0.1, 0.56 / large - top), 0, 0, p.lean * 1.7, 0, put)); }
    else if (TURNS[p.form]) b.frame(lies ? -mid : 0, 0, 0, 0, 0, 0, () => turned(b, TURNS[p.form], put));
    else put();
    // The pegs it lies on: out of the wall, under its belly, with a small knob in front.
    if (lies && p.form !== "lying") for (const [y, h] of pegs) { const r = 0.009 / large, back = p.form === "flat" ? -0.15 / large : -0.1 / large, u = y - mid; b.rod("*metal", 0x8a7040, u, h - r, back, u, h - r, 0.045 / large, r, 6).ball("*metal", 0xa88a50, u, h - r * 0.6, 0.048 / large, r * 1.7, r * 1.7, r * 1.7, 6, 4); }
  });
}
// The cloth of one thing at its place: { pos, nor, uv } without an index, and the stuff it is painted on.
const CUT = new Map(), m4 = new T.Matrix4(), q4 = new T.Quaternion(), up = new T.Vector3(0, 1, 0);
function cut(k) {
  if (!CUT.has(k)) {
    const h = garment(k);
    if (!h) return null;
    const m = h.children[0], g = m.geometry;
    g.computeBoundingBox();
    CUT.set(k, { g, stuff: m.material, box: g.boundingBox });
  }
  return CUT.get(k);
}
export const forget = () => { for (const c of CUT.values()) c.g.dispose(); CUT.clear(); };
export function clothes(k, p) {
  const c = cut(k);
  if (!c) return null;
  const { min: lo, max: hi } = c.box, { position, normal, uv } = c.g.attributes, hung = p.form === "worn", back = ITEMS[k].slot === "back", a = new T.Vector3(), n = new T.Vector3(), pos = [], nor = [], at = [], s = p.k || 1;
  q4.setFromAxisAngle(up, p.turn + (back ? P : 0));
  m4.compose(a.set(p.x, p.y, p.z), q4, n.set(s, s, s)).multiply(new T.Matrix4().makeTranslation(-(lo.x + hi.x) / 2, hung ? -hi.y : -lo.y, -(lo.z + hi.z) / 2));
  for (let i = 0; i < position.count; i += 3) {
    const tri = [0, 1, 2].map((j) => a.fromBufferAttribute(position, i + j).applyMatrix4(m4).toArray()), [u, v, w] = tri, e = [v[0] - u[0], v[1] - u[1], v[2] - u[2]], f = [w[0] - u[0], w[1] - u[1], w[2] - u[2]], N = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]], l = hypot(...N);
    if (l < 1e-9 || !shows(N[0] / l, N[1] / l, N[2] / l)) continue;
    for (let j = 0; j < 3; j++) { pos.push(...tri[j]); n.fromBufferAttribute(normal, i + j).applyQuaternion(q4); nor.push(n.x, n.y, n.z); at.push(uv.getX(i + j), uv.getY(i + j)); }
  }
  return { n: pos.length / 3, pos: Float32Array.from(pos), nor: Float32Array.from(nor), uv: Float32Array.from(at), stuff: c.stuff };
}
