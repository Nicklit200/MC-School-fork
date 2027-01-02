// The brush for what he strikes with. It knows every word of the one for guns (gunforge.js) and some that no gun has a use for: a handle that bends and is not quite round, a strip of leather or a
// cord wound around it, a blade that gets thinner to its edge and is ground there, a lump of forged iron, rope, a nail that stands at a slant. What things are made of: gunmetal.js.
// As everywhere a handle points up along y, his fist closes around it at the origin, and what is sharp looks to +z. So [along, down] means what it means with a gun: along the handle, down to the edge.
import * as T from "three";
import { smith, turned } from "./gunforge.js";
import { laid, skinned } from "./gunmetal.js";
import { shape } from "./gunwire.js";
import { brushes } from "./brushes.js";
import { die, mix, on, place, smooth, span } from "./kits/shapes.js";
export { die, mix, on, place, smooth, span };

const P = Math.PI, { abs, acos, atan2, ceil, cos, floor, hypot, max, min, sign, sin, sqrt } = Math;
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const unit = (a) => { const l = hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }, middle = (l) => [0, 1, 2].map((c) => l.reduce((s, p) => s + p[c], 0) / l.length);

// ---------- a net of corners ----------
// Everything here is such a net: rows of corners one after the other, [x, y, z, how much it is rubbed, how much dirt is there]. What lies so nearly on a straight line between its neighbours that
// nobody sees it is left out: first whole rows, then whole columns. eps: how far off it may be. So the same drawing has few corners for far away.
function kept(list, closed, eps, mind) {
  const n = list.length, far = (a, b) => hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]), q = closed ? [...list, list[0]] : list, run = [0];
  for (let i = 1; i < q.length; i++) run.push(run[i - 1] + q[i].reduce((s, p, j) => s + far(p, q[i - 1][j]), 0) / q[i].length + 1e-9);
  const stays = new Set([0, q.length - 1, ...(closed ? [n >> 2, n >> 1, (3 * n) >> 2] : [])]), look = (a, b) => {
    if (b - a < 2) return;
    let worst = eps, at = -1;
    for (let i = a + 1; i < b; i++) { const u = (run[i] - run[a]) / (run[b] - run[a]); let d = 0; for (let j = 0; j < q[i].length; j++) { const p = q[i][j], r = q[a][j], s = q[b][j]; d = max(d, hypot(p[0] - r[0] - (s[0] - r[0]) * u, p[1] - r[1] - (s[1] - r[1]) * u, p[2] - r[2] - (s[2] - r[2]) * u) + eps * mind * (abs((p[3] || 0) - mix(r[3] || 0, s[3] || 0, u)) + abs((p[4] || 0) - mix(r[4] || 0, s[4] || 0, u)))); } if (d > worst) { worst = d; at = i; } }
    if (at < 0) return;
    stays.add(at); look(a, at); look(at, b);
  };
  const fixed = [...stays].sort((a, b) => a - b);
  for (let i = 1; i < fixed.length; i++) look(fixed[i - 1], fixed[i]);
  return [...stays].filter((i) => i < n).sort((a, b) => a - b);
}
const turnedRound = (rows) => rows[0].map((_, j) => rows.map((r) => r[j]));
// round: the last corner of every row is joined to the first one. crease: two fields that meet at a sharper angle than that have an edge between them, and it is rubbed by itself, or dirty where it goes in.
// out: which way it looks, for a net that is not closed, or (middle of a field) => which way. wear: so many times as much it is rubbed. lie: the grain follows it around instead of being laid on from the side, as threads of a rope do when it says how far they are twisted.
export function woven(rows, { round = false, crease = 0.6, out = [0, 0, 0], wear = 1, lie = false, eps = 0.0002 } = {}) {
  const mind = eps > 0.001 ? 0.7 : 2, r0 = kept(rows, false, eps, mind); rows = r0.map((i) => rows[i]);
  const c0 = kept(turnedRound(rows), round, eps, mind); rows = rows.map((r) => c0.map((j) => r[j]));
  const R = rows.length - 1, n = rows[0].length, C = round ? n : n - 1, J = (j) => (round ? (j + n) % n : j), N = [], U = [], mid = [];
  let turn = 0;
  const heart = round && rows.map(middle);
  for (let i = 0; i < R; i++) for (let j = 0; j < C; j++) {
    const a = rows[i][j], b = rows[i][J(j + 1)], c = rows[i + 1][J(j + 1)], d = rows[i + 1][j], v = cross(sub(c, a), sub(d, b)), m = middle([a, b, c, d]);
    N.push(v); mid.push(m);
    turn += dot(v, round ? sub(m, middle([heart[i], heart[i + 1]])) : typeof out === "function" ? out(m) : out);
  }
  const s = turn < 0 ? -1 : 1, field = (i, j) => (i < 0 || i >= R || (!round && (j < 0 || j >= C)) ? -1 : i * C + ((j + C) % C)), least = cos(crease);
  for (const v of N) { const l = hypot(...v); U.push(l > 1e-12 ? [(s * v[0]) / l, (s * v[1]) / l, (s * v[2]) / l] : null); }
  // How sharply two fields meet: more than nothing where it stands out, less where it goes in.
  const bend = (p, q) => { if (p < 0 || q < 0 || !U[p] || !U[q]) return 0; const w = acos(max(-1, min(1, dot(U[p], U[q])))); return dot(sub(mid[q], mid[p]), U[p]) < 0 ? w : -w; };
  const worn = rows.map((r, i) => r.map((p, j) => {
    const all = [bend(field(i, j - 1), field(i, j)), bend(field(i - 1, j - 1), field(i - 1, j)), bend(field(i - 1, j), field(i, j)), bend(field(i - 1, j - 1), field(i, j - 1))], most = max(...all), least2 = min(...all);
    return [min(1, max(p[3] || 0, p[3] < 0 ? 0 : wear * 0.92 * span(most, 0.4, 0.74))), min(1, (p[4] || 0) + 0.6 * span(-least2, 0.3, 0.9))];
  }));
  const pos = [], nor = [], uv = [], edge = [], dirt = [], across = [0], along = [rows[0][0][1]];
  if (lie) {
    const wide = rows.reduce((a, r) => { const l = r.reduce((t, p, j) => t + hypot(...sub(r[(j + 1) % n], p)), 0); return l > a[0] ? [l, r] : a; }, [0, rows[0]])[1];
    for (let j = 0; j < C; j++) across.push(across[j] + hypot(...sub(wide[J(j + 1)], wide[j])));
    for (let i = 0; i < R; i++) along.push(along[i] + rows[i].reduce((t, p, j) => t + hypot(...sub(rows[i + 1][j], p)), 0) / n);
  }
  for (let i = 0; i < R; i++) for (let j = 0; j < C; j++) {
    const own = U[i * C + j];
    if (!own) continue;
    const four = [[0, 0], [0, 1], [1, 1], [1, 0]].map(([p, q]) => {
      const sum = [0, 0, 0];
      for (const f of [field(i + p - 1, j + q - 1), field(i + p - 1, j + q), field(i + p, j + q - 1), field(i + p, j + q)]) if (f >= 0 && U[f] && dot(U[f], own) > least) for (let c = 0; c < 3; c++) sum[c] += s * N[f][c];
      return { p: rows[i + p][J(j + q)], n: unit(sum), w: worn[i + p][J(j + q)], uv: [across[j + q] || 0, (along[i + p] || 0) + (lie === true ? 0 : lie * (across[j + q] || 0))] };
    });
    for (const t of s > 0 ? [[0, 1, 2], [0, 2, 3]] : [[0, 2, 1], [0, 3, 2]]) {
      const [a, b, c] = t.map((k) => four[k]);
      if (hypot(...cross(sub(b.p, a.p), sub(c.p, a.p))) < 1e-10) continue;
      for (const v of [a, b, c]) { pos.push(v.p[0], v.p[1], v.p[2]); nor.push(...v.n); uv.push(...v.uv); edge.push(v.w[0]); dirt.push(v.w[1]); }
    }
  }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(pos, 3)); g.setAttribute("normal", new T.Float32BufferAttribute(nor, 3));
  if (lie) g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  Object.assign(g.userData, { edge, dirt, wound: !!lie });
  return g;
}

// ---------- around a handle ----------
// line: [along, down, half as thick as it is across, and to the edge, how square it is: 2 round, 4 nearly a box], one place after the other. w: 0 is the side of the edge, a quarter on is +x.
export const around = (line, y, w, more = 0) => { const [, z, a, b = a, q = 2] = on(line, y), c = cos(w), s = sin(w), k = q === 2 ? 1 : (abs(c) ** q + abs(s) ** q) ** (-1 / q); return [s * k * (a + more), y, z + c * k * (b + more)]; };
const radial = (line) => (m) => [m[0], 0, m[2] - on(line, m[1])[1]];
// A cut through a lump of iron that runs from its back to its edge: at z, from y0 up to y1, half as thick as h, its corners broken by b. bow: how far its middle lies before both its ends, n: so many
// corners on each side between them. dent(y, z): how far it is beaten in there. calm: beside every edge it has corners that nobody rubs: a flat side between two bright edges stays as it was.
export function slice(z, y0, y1, h, { b = 0.004, bow = 0, n = 6, band = 0.005, dent, calm = false } = {}) {
  const c = min(b, h * 0.72, (y1 - y0) * 0.24), e = min(band, (y1 - y0) * 0.16), q = (y) => { const v = (2 * (y - y0)) / (y1 - y0) - 1; return z + bow * (1 - v * v) - bow; }, a = y0 + c + e, d = y1 - c - e;
  const still = calm ? [-1] : [], inner = max(h * 0.3, h - c - e), side = [...(calm ? [[inner, y0, 0, -1]] : []), [h - c, y0], [h, y0 + c], ...Array.from({ length: n + 1 }, (_, i) => [h, mix(a, d, i / n), 1, ...(i % n ? [] : still)]), [h, y1 - c], [h - c, y1], ...(calm ? [[inner, y1, 0, -1]] : [])].map(([x, y, in2, ...rub]) => [x - (in2 && dent ? min(h * 0.4, dent(y, q(y))) : 0), y, q(y), ...rub]);
  return [...side, ...side.map(([x, ...more]) => [-x, ...more]).reverse()];
}
// Where a hammer has hit: round hollows that meet in ridges. size: how far they are apart, deep: how deep.
export const dents = (size, deep, seed = 1) => (y, z) => {
  const a = y / size, b = z / size, i = floor(a), j = floor(b);
  let d = 9;
  for (let p = -1; p < 2; p++) for (let q = -1; q < 2; q++) { const k = (i + p) * 57 + (j + q) * 131 + seed * 7; d = min(d, hypot(i + p + 0.5 + 0.7 * (die(k) - 0.5) - a, j + q + 0.5 + 0.7 * (die(k + 0.37) - 0.5) - b)); }
  return deep * (1 - min(1, d * d * 1.5));
};

// The same triangles cut in half until none of them has a side longer than that: then they can be bent around something.
function finer(g, most) {
  const all = Object.entries(g.attributes), list = [], rows = all.map(([, a]) => Array.from({ length: a.count }, (_, i) => Array.from({ length: a.itemSize }, (_, c) => a.array[i * a.itemSize + c]))), at = all.findIndex(([name]) => name === "position"), corner = (i) => rows.map((r) => r[i]), half = (a, b) => a.map((v, k) => v.map((c, j) => (c + b[k][j]) / 2));
  const cut = (a, b, c, deep = 0) => { const d = [[a, b], [b, c], [c, a]].map(([p, q]) => hypot(...sub(p[at], q[at]))), k = d.indexOf(max(...d)); if (d[k] <= most || deep > 9) return void list.push(a, b, c); const t = [a, b, c], [p, q, o] = [t[k], t[(k + 1) % 3], t[(k + 2) % 3]], m = half(p, q); cut(p, m, o, deep + 1); cut(m, q, o, deep + 1); };
  for (let i = 0; i < g.attributes.position.count; i += 3) cut(corner(i), corner(i + 1), corner(i + 2));
  const out = new T.BufferGeometry();
  all.forEach(([name, a], k) => { const l = new a.array.constructor(list.length * a.itemSize); list.forEach((v, i) => l.set(v[k], i * a.itemSize)); out.setAttribute(name, new T.BufferAttribute(l, a.itemSize, a.normalized)); });
  return out;
}
const area = (l) => l.reduce((a, [x, y], i) => a + x * l[(i + 1) % l.length][1] - l[(i + 1) % l.length][0] * y, 0) / 2;
// A place on a line, which is a list of places or knows it itself.
const way = (l, u) => (typeof l === "function" ? l(u) : place(l, u));

// ---------- the brush ----------
// From so far nothing is left of what has less surface than this.
const SMALL = 0.0007;
// k: where it goes into, with a list "parts" like a Kit. own, top, bent, far: as with smith() in gunforge.js.
export function hewer(k, own, top, bent, far = false) {
  let many = 7;
  const o = smith(k, own, top, bent, far), eps = far ? 0.0042 : 0.0005;
  // Onto the piece what it is made of. The same as in gunforge.js, and tone(x, y, z): how bright it is at a place, or [red, green, blue]. soil: [[along, how far from there on, how much], ...]: dirt. fine: so many times smaller its pattern is.
  const put = (kind, g, hex, { relief = "none", rub = 1, dirt = 0, soil = [], soot, down = false, tone, fine = 1 } = {}) => {
    const n = g.attributes.position.count, { edge, dirt: dust, wound } = g.userData, c = new Float32Array(n * 3), tint = new T.Color(hex), p = g.attributes.position;
    if (!n) return o;
    if (!wound) laid(g, ++many + n * 0.013);
    const uv = g.attributes.uv;
    if (down) for (let i = 0; i < n; i++) if (abs(g.attributes.normal.getX(i)) > 0.5) uv.setXY(i, uv.getY(i), uv.getX(i));
    if (fine !== 1) for (let i = 0; i < n; i++) uv.setXY(i, uv.getX(i) * fine, uv.getY(i) * fine);
    for (let i = 0; i < n; i++) { const q = tone ? tone(p.getX(i), p.getY(i), p.getZ(i)) : 1; c[i * 3] = tint.r * (q[0] ?? q); c[i * 3 + 1] = tint.g * (q[1] ?? q); c[i * 3 + 2] = tint.b * (q[2] ?? q); }
    g.setAttribute("color", new T.BufferAttribute(c, 3));
    const wet = (i) => { const y = p.getY(i); return soil.reduce((s, [at, reach, much]) => s + much * max(0, 1 - abs(y - at) / reach), 0) + (soot ? soot[2] * span(y, soot[0], soot[1]) : 0); };
    skinned(g, kind, relief, Float32Array.from({ length: n }, (_, i) => edge[i] * rub), Float32Array.from({ length: n }, (_, i) => min(1, dust[i] + dirt + wet(i))));
    g.userData = {};
    (k.parts.arms ??= []).push(g);
    return o;
  };
  const size = (g) => { const p = g.attributes.position.array; let a = 0; for (let i = 0; i < p.length; i += 9) a += hypot(...cross([p[i + 3] - p[i], p[i + 4] - p[i + 1], p[i + 5] - p[i + 2]], [p[i + 6] - p[i], p[i + 7] - p[i + 1], p[i + 8] - p[i + 2]])) / 2; return a; };
  // From far away its corners stand so wide apart that what is rubbed at the edge would run over all of it.
  const web = (kind, hex, rows, { round, crease, out, wear, lie, ...more } = {}) => { const g = woven(rows, { round, crease, out, wear, lie, eps }); return far && size(g) < SMALL ? o : put(kind, g, hex, far && kind !== "bare" ? { ...more, rub: 0.55 * (more.rub ?? 1) } : more); };
  // Struck from a stone, flake by flake: the brush for kits knows how, here it is of the stuff that weapons are made of. The ridges between the flakes are pale.
  const split = brushes({ shape, area, round: (l) => l, self: () => o, put(kind, g, hex, { hue, rub, dirt } = {}) { const n = g.attributes.position.count; g.userData = { edge: Float32Array.from({ length: n }, (_, i) => span(hue[i * 3], 1.02, 1.3)), dirt: new Float32Array(n) }; let i = 0; return put("flint", g, hex, { rub, dirt, tone: () => hue[3 * i++] }); } });
  // So many sides something round has. He sees it from half a metre at the table, and from twenty in the yard.
  const few = (n, least = 5) => (far ? max(least, ceil(n * 0.3)) : n > 10 ? ceil(n * 0.62) : n);
  // Cut out of a plate: from far away without its round corners, and without those that lie nearly on a line.
  const cutOut = o.slab, lean = (l) => kept(l.map(([a, b]) => [[0, a, b]]), true, 0.0045, 0).map((i) => l[i].slice(0, 2));
  return Object.assign(o, {
    slab: (kind, hex, pts, thick, { steps, hole, pocket, ...more } = {}) => (far ? cutOut(kind, hex, lean(pts), thick, more) : cutOut(kind, hex, pts, thick, { steps: min(2, steps ?? 2), hole, pocket, ...more })),
    far, web,
    // The same on both sides of it: rows of corners with x above 0.
    both: (kind, hex, rows, more) => { for (const s of [1, -1]) web(kind, hex, s > 0 ? rows : rows.map((r) => r.map(([x, ...q]) => [-x, ...q])), { out: [s, 0, 0], ...more }); return o; },
    // A handle along such a line, see around(). swell(y, w): how much thicker it is there, stops: where it needs corners of its own. ends: of which colour its ends are, where the grain looks out.
    haft(kind, hex, line, { n = 18, every = 0.013, from = line[0][0], to = line.at(-1)[0], swell, stops = [], ends = [hex, hex], brim = 0.0035, wear, crease, ...more } = {}) {
      const m = few(n, 6), count = max(1, ceil((to - from) / (every * (far ? 3 : 1)))), ys = [...Array.from({ length: count + 1 }, (_, i) => mix(from + brim, to - brim, i / count)), ...(far ? [] : stops)].filter((y) => y >= from + brim && y <= to - brim).sort((a, b) => a - b), ring = (y, less = 0) => Array.from({ length: m }, (_, j) => { const w = ((j + 0.5) / m) * 2 * P, v = max(from, min(to, y)); return around(line, v, w, (swell ? swell(v, w) : 0) - less); });
      web(kind, hex, [...(ends[0] === null ? [] : [ring(from, brim)]), ...ys.map((y) => ring(y)), ...(ends[1] === null ? [] : [ring(to, brim)])], { round: true, lie: true, wear, crease, ...more });
      // Year rings in both its ends.
      for (const [i, y, s] of [[0, from, -1], [1, to, 1]]) if (ends[i] !== null) { const r = ring(y, brim), c = middle(r), cut = (u) => r.map((q) => [0, 1, 2].map((v) => mix(c[v], q[v], u))); web(kind, ends[i], [1, 0].map(cut), { round: true, out: [0, s, 0], tone: (x, yy, z) => { const u = hypot(x - c[0], z - c[2]) * 900; return 0.82 + 0.3 * sin(u) ** 2; }, rub: 0.4 }); }
      return o;
    },
    // A strip wound around it, one turn over the edge of the one before. wide: so much of it is seen, high: how thick it is, hand: -1: the other way round.
    strip(kind, hex, line, from, to, { wide = 0.021, high = 0.0028, hand = 1, n = 9, ...more } = {}) {
      if (far) return o.haft(kind, hex, line, { from, to, n: 14, swell: () => high * 0.8, ends: [null, null], brim: 0, ...more });
      const turns = (to - from) / wide, steps = ceil(turns * n), T0 = [[-0.06, 0.1, 0.55], [0.02, 1.08, 0], [1.05, 0.5, 0.1]];
      const rows = Array.from({ length: steps + 1 }, (_, i) => { const t = (i / steps) * turns, slack = 1 + 0.16 * (die(floor(t * 2.3) + 3) - 0.5); return T0.map(([v, h, d]) => { const y = max(from, min(to, from + (t + v - 0.5) * wide)); return [...around(line, y, hand * t * 2 * P, high * h * slack), v === 0.02 ? 0.5 : 0, d]; }); });
      return web(kind, hex, rows, { crease: 0.9, wear: 0.5, out: radial(line), ...more });
    },
    // A cord wound around it, turn beside turn. Its turns and its threads are in the stuff itself, see worked() in gunmetal.js: here is only what it covers. r: half as thick as the cord is, swell: so high over
    // the handle.
    cord(hex, line, from, to, { r = 0.0042, hand = 1, kind = "cord", swell = 0, n = 18, ...more } = {}) {
      const m = few(n, 5), ring = (y, h) => Array.from({ length: m }, (_, j) => around(line, y, ((j + 0.5) / m) * 2 * P, swell + h)), d = min(r, (to - from) * 0.3), mid = far ? [] : [mix(from, to, 0.34), mix(from, to, 0.67)], around2 = 2 * P * on(line, (from + to) / 2)[2];
      return web(kind, hex, [ring(from, 0), ring(from + d, r * 1.5), ...mid.map((y) => ring(y, r * 1.5)), ring(to - d, r * 1.5), ring(to, 0)], { round: true, lie: (hand * 2 * r) / around2, crease: 1.2, wear: 0, fine: 0.0046 / r, ...more });
    },
    // Rope, wire, a strap: something round along a line of points [x, y, z]. flat: how thick it is the other way, r may change: (u) => r.
    cable(kind, hex, pts, r, { n = 7, flat = 1, twist = 0, ends = true, ...more } = {}) {
      if (far && typeof r === "number" && r < 0.0022) return o;
      const m = pts.length, q = far ? pts.filter((_, i) => !(i % 3) || i === m - 1) : pts, seg = far ? 3 : n, R = typeof r === "function" ? r : () => r;
      let a = null;
      const rows = q.map((p, i) => { const d = unit(sub(q[min(q.length - 1, i + 1)], q[max(0, i - 1)])); a = unit(a ? sub(a, d.map((v) => v * dot(a, d))) : cross(d, abs(d[0]) < 0.8 ? [1, 0, 0] : [0, 1, 0])); const b = cross(d, a), u = i / (q.length - 1); return Array.from({ length: seg }, (_, j) => { const w = (j / seg) * 2 * P + twist * u, x = R(u) * cos(w), y = R(u) * flat * sin(w); return [0, 1, 2].map((c) => p[c] + a[c] * x + b[c] * y); }); });
      if (ends) { rows.unshift(rows[0].map(() => middle(rows[0]))); rows.push(rows.at(-1).map(() => middle(rows.at(-1)))); }
      return web(kind, hex, rows, { round: true, lie: kind === "cord" ? 0.9 : true, crease: 1, ...more });
    },
    // Turned on a lathe and then set down where it belongs: at a place, looking that way. pts: [how thick, how far along], as everywhere.
    spike(kind, hex, at, way, pts, { seg = 10, cut, ...more } = {}) {
      const g = turned(pts, far ? 4 : seg, { cut }), q = new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), new T.Vector3(...unit(way)));
      if (far && 2 * max(...pts.map((p) => p[0])) * (pts.at(-1)[1] - pts[0][1]) < SMALL) return o;
      g.applyQuaternion(q).translate(...at); g.userData.wound = true;
      return put(kind, g, hex, more);
    },
    // A lump of iron, cut after cut, see slice(). lids: how its two ends are closed: null: not at all.
    billet(kind, hex, cuts, { lids = [1, 1], ...more } = {}) {
      const shut = (r) => { const c = middle(r); return r.map(() => c); };
      return web(kind, hex, [...(lids[0] ? [shut(cuts[0])] : []), ...cuts, ...(lids[1] ? [shut(cuts.at(-1))] : [])], { round: true, ...more });
    },
    // A blade. back, edge: both its sides as lines of [along, down] from the hand to the point, with as many places each. thick(u): half as thick as its back is, u: how far along, from 0 to 1. grind(u), keen(u):
    // so far from the edge the slope begins, and the bright band in which it ends. grooves: [{ from, to: how far along, in: [from the back, so wide], deep }]. hue: { flat, slope, keen }. spine: false:
    // there is none, it is one half of something with two edges. dent: see slice(). notch(u): how deep the back is cut in there, for a saw. nick(u): how much is broken out of the edge.
    ground({ back, edge, thick, grind, keen = () => 0.004, grooves = [], notch = () => 0, n = 46, bevel = 0.0016, hue, stuff = {}, spine = true, dent, nick, stops = [], dirty = 0, hollow = 0.1, slopes = {}, flats = {}, keens = {} }) {
      if (far) { grooves = []; notch = nick = () => 0; stops = []; n = 24; }
      const P0 = way(back, 0), P1 = way(back, 1), LONG = hypot(P1[0] - P0[0], P1[1] - P0[1]), us = [...new Set([...Array.from({ length: n + 1 }, (_, i) => i / n), 0.985, 0.993, ...stops, ...grooves.flatMap((g) => [0, 0.08, 0.2, 0.4, 0.7, 1].flatMap((v) => [g.from + v * 0.03, g.to - v * 0.03]))])].filter((u) => u >= 0 && u <= 1).sort((a, b) => a - b);
      const cut = us.map((u) => {
        const A = way(back, u), B0 = way(edge, u), L0 = hypot(B0[0] - A[0], B0[1] - A[1]) || 1e-6, d = [(B0[0] - A[0]) / L0, (B0[1] - A[1]) / L0], L = max(1e-6, L0 - (nick ? min(L0 * 0.3, nick(u)) : 0)), h = thick(u), g = min(grind(u), L * 0.84), w = min(keen(u), g * 0.6), b = spine ? min(bevel, L * 0.1, h * 0.8) : 0, thin = min(h * 0.5, 0.0009 + w * 0.16), q0 = min(notch(u), L * 0.3);
        const at = (q, x, rub, dust) => [max(0, x), A[0] + d[0] * q, A[1] + d[1] * q, rub, dust], flat = L - g, half = (q, x, rub, dust = 0) => at(min(q, flat), x - (dent && q > b + 0.004 && q < flat - 0.001 ? min(h * 0.3, dent(A[0] + d[0] * q, A[1] + d[1] * q)) : 0), rub, dust + dirty);
        const face = [at(q0, h - b * 0.9), at(q0 + b, h), half(min(q0 + b + 0.004, flat * 0.5), h)];
        for (const { from, to, in: [far2, wide], deep } of grooves) {
          // It runs out round at both its ends.
          const end = min(u - from, to - u), reach = wide * 1.1, v = span(end * LONG, 0, reach), k = end <= 0 ? 0 : sqrt(1 - (1 - v) ** 2), m = far2 + wide / 2;
          for (const t of far ? [-1, 0, 1] : [-1, -0.62, 0, 0.62, 1]) face.push(half(m + (t * wide * k) / 2, h - deep * k * sqrt(max(0, 1 - t * t)) ** 1.2, abs(t) === 1 ? 0.55 * k : 0, abs(t) === 1 ? 0 : 0.28 * k));
        }
face.push(half(mix(grooves.length ? max(...grooves.map((g2) => g2.in[0] + g2.in[1])) : b + 0.005, flat, 0.4), h));
        face.push(at(flat, h, 0.3, dirty));
        const slope = (far ? [0, 1] : [0, 0.5, 1]).map((t) => at(mix(flat, L - w, t), mix(h, thin, t) - hollow * h * sin(P * t), t ? 0 : 0.42)), sharp = [at(L - w, thin, 0.4), at(L, 0.0001, 0.9)];
        return { face, slope, sharp, wall: [1, -1].map((s) => [s * (h - b * 0.9), A[0] + d[0] * q0, A[1] + d[1] * q0]) };
      });
      const { flat: hf, slope: hs = hf, keen: hk } = hue;
      o.both(stuff.flat || "steel", hf, cut.map((q) => q.face), { crease: 0.42, ...flats }).both(stuff.slope || "steel", hs, cut.map((q) => q.slope), { crease: 0.5, wear: 0, down: true, ...slopes }).both(stuff.keen || "bare", hk, cut.map((q) => q.sharp), { crease: 0.5, wear: 0, down: true, ...keens });
      if (spine) web(stuff.flat || "steel", hf, cut.map((q) => q.wall), { out: [0, 0, -1], ...flats });
      return o;
    },
    // Split stone. line: its outline, [along, down], high(along, down): half as thick as it is there. size, spots, seed, tilt, scoop: see flint() in brushes.js.
    knap: (hex, line, high, { size = () => 0.04, spots, ...more } = {}) => split.flint("flint", hex, far ? line.filter((_, i) => i % 8 === 0) : line, high, { ...(far ? { size: (a, c) => size(a, c) * 2.4 } : { size, spots }), ...more }),
    // What is drawn by "draw" in the words for a flat face is laid onto one that is not: high(along, down): half as thick as the thing is there. So letters lie on a slope. bend(along): so far down their line goes
    // there, on something that is bent.
    onto(high, draw, lift = 0.0006, bend = () => 0) {
      if (far) return o;
      const q = { parts: {} };
      draw(smith(q, () => smith(q)));
      for (const h of q.parts.arms || []) { const g = finer(h, 0.0095), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const z = p.getZ(i) + bend(p.getY(i)); p.setXYZ(i, sign(p.getX(i)) * (high(p.getY(i), z) + lift), p.getY(i), z); } (k.parts.arms ??= []).push(g); }
      return o;
    },
  });
}

// The same words for the pen that draws the page with the parts, see blueprint.js: only the line around a thing, and a few across where something is wound around it. add(how high, line, more), self: the pen.
export const penned = ({ add, self }) => {
  const sides = (line, from, to, more = 0) => { const ys = Array.from({ length: 25 }, (_, i) => mix(from, to, i / 24)); return [...ys.map((y) => [y, on(line, y)[1] - (on(line, y)[3] ?? on(line, y)[2]) - more]), ...ys.reverse().map((y) => [y, on(line, y)[1] + (on(line, y)[3] ?? on(line, y)[2]) + more])]; };
  const turns = (line, from, to, pitch, more, lean) => { const n = min(14, max(2, floor((to - from) / pitch))), high = (y) => on(line, y)[3] ?? on(line, y)[2]; add(on(line, from)[2] + more, sides(line, from, to, more)); for (let i = 1; i < n; i++) { const y = mix(from, to, i / n), z = on(line, y)[1], h = high(y) + more; add(on(line, y)[2] + more + 0.001, [[y - lean, z - h], [y + lean, z + h]], { thin: true, open: true }); } return self(); };
  const around2 = (rows) => { const low = rows.map((r) => r.reduce((a, p) => (p[1] < a[1] ? p : a))), top = rows.map((r) => r.reduce((a, p) => (p[1] > a[1] ? p : a))); return [...low.map((p) => [p[1], p[2]]), ...top.reverse().map((p) => [p[1], p[2]])]; };
  return {
    // What goes all around something has two sides, seen from above: on every cut the two corners that lie farthest from its middle line.
    web(kind, hex, rows, { round } = {}) { if (!round || rows.length < 3) return self(); const mid = rows.map(middle), pick = (r, i, s) => { const a = mid[max(0, i - 1)], b = mid[min(rows.length - 1, i + 1)], n = [-(b[2] - a[2]), b[1] - a[1]]; return r.reduce((p, q) => (s * (q[1] * n[0] + q[2] * n[1]) > s * (p[1] * n[0] + p[2] * n[1]) ? q : p)).slice(1, 3); }; return add(0.02, [...rows.map((r, i) => pick(r, i, 1)), ...rows.map((r, i) => pick(r, i, -1)).reverse()]); },
    both: () => self(), onto: () => self(),
    haft: (kind, hex, line, { from = line[0][0], to = line.at(-1)[0] } = {}) => add(0.02, sides(line, from, to)),
    strip: (kind, hex, line, from, to, { wide = 0.021, high = 0.0028, hand = 1 } = {}) => turns(line, from, to, wide, high, 0.005 * hand),
    cord: (hex, line, from, to, { r = 0.0042, hand = 1 } = {}) => turns(line, from, to, r * 3, r, 0.002 * hand),
    cable: (kind, hex, pts) => add(0.02, pts.map((p) => [p[1], p[2]]), { open: true }),
    spike: (kind, hex, at, way, pts) => { const d = unit(way), p = (v) => [at[1] + d[1] * v, at[2] + d[2] * v]; return add(0.03, [p(pts[0][1]), p(pts.at(-1)[1])], { open: true }); },
    billet: (kind, hex, cuts) => add(0.026, around2(cuts)),
    ground: ({ back, edge }) => { const l = (q) => Array.from({ length: 41 }, (_, i) => way(q, i / 40).slice(0, 2)); return add(0.01, [...l(back), ...l(edge).reverse()]); },
    knap: (hex, line) => add(0.02, line.map((p) => p.slice(0, 2))),
  };
};
