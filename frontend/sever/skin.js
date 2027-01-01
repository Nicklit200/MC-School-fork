// Skins for whatever is soft: cloth, leather, rope. A thing out of a sewing box is told as rows of points for any state it can be in, and
// his hand takes it from one state to the other: a visor bends, a sack is drawn together. Numbers only, no picture: the brush that paints
// them is "net" in brushes.js.
const { sin, cos, exp, hypot, max, min, abs, floor, atan2, PI: P } = Math;
export const clamp = (v, a = 0, b = 1) => max(a, min(b, v)), mix = (a, b, u) => a + (b - a) * u, soft = (u) => u * u * (3 - 2 * u), out = (u) => 1 - (1 - u) ** 3, hill = (v) => exp(-v * v);
// n steps from a to b, and a field of points: one row for every v.
export const row = (n, a = 0, b = 1) => Array.from({ length: n + 1 }, (_, i) => a + ((b - a) * i) / n), grid = (us, vs, fn) => vs.map((v) => us.map((u) => fn(u, v)));

// A skin through rows of points [along, down, x], all of them equally long: { pos, nor }, always in the same order, so whoever bends it
// later only has to lay new rows over the old ones. Rows from the left to the right, one below the other, look into his eyes, flip: the
// other way. ring: every row closes. thick: a plate on both sides of the rows with a round edge, front: its back is never seen and left out. A fourth number is how deep a point lies
// in truth: what is pressed flat on the table is lit as if it were as deep as that, like the picture on a coin.
export function hull(rows, { thick = 0, ring = false, flip = false, front = false } = {}) {
  const n = rows.length, m = rows[0].length, all = n * m, wide = ring ? m : m - 1, sides = !thick ? [0] : front ? [1] : [1, -1], X = new Float64Array(all), A = new Float64Array(all), B = new Float64Array(all), Z = new Float64Array(all), NX = new Float64Array(all), NA = new Float64Array(all), NB = new Float64Array(all);
  const at = (i, j) => (i < 0 ? 0 : i < n ? i : n - 1) * m + (ring ? (j + m) % m : j < 0 ? 0 : j < m ? j : m - 1), near = (a, b) => abs(Z[a] - Z[b]) + abs(A[a] - A[b]) + abs(B[a] - B[b]) < 1e-5;
  for (let i = 0, k = 0; i < n; i++) for (let j = 0; j < m; j++, k++) { const p = rows[i][j]; A[k] = p[0]; B[k] = p[1]; X[k] = p[2] || 0; Z[k] = p[3] ?? X[k]; }
  for (let i = 0, k = 0; i < n; i++) for (let j = 0; j < m; j++, k++) {
    let a = at(i, j + 1), b = at(i, j - 1), c = at(i + 1, j), d = at(i - 1, j);
    // Where a row shrinks to a point, the one beside it knows in which direction it goes.
    if (near(a, b)) { const r = i ? i - 1 : 1; a = at(r, j + 1); b = at(r, j - 1); }
    if (near(c, d)) { const r = j ? j - 1 : 1; c = at(i + 1, r); d = at(i - 1, r); }
    const u = Z[a] - Z[b], v = A[a] - A[b], w = B[a] - B[b], e = Z[c] - Z[d], f = A[c] - A[d], g = B[c] - B[d], x = v * g - w * f, y = w * e - u * g, z = u * f - v * e, l = (flip ? 1 : -1) / (hypot(x, y, z) || 1);
    NX[k] = x * l; NA[k] = y * l; NB[k] = z * l;
  }
  const top = row(m - 1).map((_, j) => j), low = top.map((j) => all - 1 - j), loops = !thick ? [] : ring ? [top, low] : [[...top, ...rows.slice(1).map((_, i) => (i + 2) * m - 1), ...low.slice(1), ...rows.slice(2).map((_, i) => (n - 2 - i) * m)]];
  const size = (sides.length * (n - 1) * wide * 6 + loops.reduce((q, l) => q + l.length * 12, 0)) * 3, pos = new Float32Array(size), nor = new Float32Array(size);
  let o = 0;
  const add = (x, a, b, u, v, w) => { pos[o] = x; pos[o + 1] = a; pos[o + 2] = b; nor[o] = u; nor[o + 1] = v; nor[o + 2] = w; o += 3; };
  for (const e of sides) { const d = (e * thick) / 2, t = e || 1, put = (k) => add(X[k] + NX[k] * d, A[k] + NA[k] * d, B[k] + NB[k] * d, NX[k] * t, NA[k] * t, NB[k] * t); for (let i = 0; i < n - 1; i++) for (let j = 0; j < wide; j++) { const a = i * m + j, b = at(i, j + 1), c = b + m, f = a + m; if (e < 0 !== flip) { put(a); put(b); put(c); put(a); put(c); put(f); } else { put(a); put(f); put(c); put(a); put(c); put(b); } } }
  // Once around its edge: the front of it, its middle a little further out, its back.
  for (const l of loops) {
    const edge = l.map((k, i) => {
      const a = l[(i || l.length) - 1], b = l[(i + 1) % l.length], u = Z[b] - Z[a], v = A[b] - A[a], w = B[b] - B[a], x = NA[k] * w - NB[k] * v, y = NB[k] * u - NX[k] * w, z = NX[k] * v - NA[k] * u, q = (flip ? -1 : 1) / (hypot(x, y, z) || 1), O = [x * q, y * q, z * q], d = thick * 0.35;
      const half = (e) => { const h = (e * thick) / 2, p = NX[k] * e + O[0], r = NA[k] * e + O[1], t = NB[k] * e + O[2], f = hypot(p, r, t) || 1; return [X[k] + NX[k] * h, A[k] + NA[k] * h, B[k] + NB[k] * h, p / f, r / f, t / f]; };
      return [half(1), [X[k] + O[0] * d, A[k] + O[1] * d, B[k] + O[2] * d, ...O], half(-1)];
    });
    edge.forEach((a, i) => { const b = edge[(i + 1) % edge.length]; for (const e of [0, 1]) for (const p of flip ? [a[e], b[e + 1], b[e], a[e], a[e + 1], b[e + 1]] : [a[e], b[e], b[e + 1], a[e], b[e + 1], a[e + 1]]) add(p[0], p[1], p[2], p[3], p[4], p[5]); });
  }
  return { pos, nor };
}

// ---------- what changes its form ----------
// Cloth, leather and rope change their form under his hand. Such a thing is told as a list of skins for every state it can be in: [kind,
// colour, rows, more], see hull(). It is drawn as it is at the very end. A point is [along, down, x, how deep in truth]. fine: too small for
// the page with the drawing.
export const lay = (o, list) => { for (const [kind, hex, rows, { fine, thin, ink, raw, ...how } = {}] of list) o.net(kind, hex, hull(rows, how), { fade: 0.2, ink, thin, lines: fine ? [] : undefined }); };
// The same skins once more for another state: only the corners move. now: every step knows no more than its own number of the state. How it
// is before and after a step is asked for again and again when the table is laid, so that is kept.
export function bend(group, skins, more) {
  const now = Object.assign((group.userData.now ??= {}), more), old = (group.userData.old ??= new Map()), whole = Object.values(now).flat().every((v) => v === 0 || v === 1), key = whole && JSON.stringify(now), meshes = group.children[0].children;
  let list = whole && old.get(key);
  if (!list) {
    const kinds = new Map();
    for (const [kind, , rows, how] of skins(now)) { const k = family(kind); if (!kinds.has(k)) kinds.set(k, []); kinds.get(k).push(hull(rows, how)); }
    list = [...kinds.values()];
    if (whole) { list = list.map((l) => { const all = l.reduce((n, q) => n + q.pos.length, 0), pos = new Float32Array(all), nor = new Float32Array(all); let k = 0; for (const q of l) { pos.set(q.pos, k); nor.set(q.nor, k); k += q.pos.length; } return [{ pos, nor }]; }); old.set(key, list); }
  }
  list.forEach((l, i) => { const m = meshes[i], { position: p, normal: n } = m.geometry.attributes; let k = 0; for (const { pos, nor } of l) { p.array.set(pos, k); n.array.set(nor, k); k += pos.length; } p.needsUpdate = n.needsUpdate = true; m.frustumCulled = false; });
}
// A row of n stitches along points: one long skin that shrinks to nothing between two of them. flat: without a back, where there are many.
export function stitch(pts, n, wide, { lift = 0.002, share = 0.64, flat = false } = {}) {
  const far = [0], all = () => far.at(-1), on = flat ? [-1, 1] : [-1, 0, 1], rows = on.map(() => []);
  for (let i = 1; i < pts.length; i++) far.push(far[i - 1] + hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  const at = (d) => { let i = 1; while (i < pts.length - 1 && far[i] < d) i++; const u = clamp((d - far[i - 1]) / (far[i] - far[i - 1] || 1)), a = pts[i - 1], b = pts[i], w = atan2(b[1] - a[1], b[0] - a[0]); return [...[0, 1, 2, 3].map((c) => mix(a[c], b[c], u)), w]; };
  for (let i = 0; i < n; i++) for (const [u, s] of [[0.5 - share / 2, 0], [0.5 - share * 0.36, 1], [0.5 + share * 0.36, 1], [0.5 + share / 2, 0]]) { const [a, b, x, z, w] = at(((i + u) / n) * all()); on.forEach((e, k) => rows[k].push([a - sin(w) * e * s * wide * 0.5, b + cos(w) * e * s * wide * 0.5, x - lift * (e && !flat ? 0.5 : 1), z - (e ? 0 : s * wide * 0.3)])); }
  return rows;
}
// A round cord along points.
export const tube = (pts, r, n = 5) => pts.map((p, i) => { const a = pts[max(0, i - 1)], b = pts[min(pts.length - 1, i + 1)], w = atan2(b[1] - a[1], b[0] - a[0]), k = typeof r === "function" ? r(i) : r; return Array.from({ length: n }, (_, j) => { const v = (j / n) * 2 * P, o = cos(v) * k, u = sin(v) * k; return [p[0] - sin(w) * o, p[1] + cos(w) * o, p[2] - u, (p[3] ?? p[2]) - u]; }); });
// Three strands around each other. n: so many sides each of them has.
export function twine(pts, r, turns, turn = 0, n = 5) { return [0, 1, 2].map((s) => tube(pts.map((p, i) => { const a = pts[max(0, i - 1)], b = pts[min(pts.length - 1, i + 1)], w = atan2(b[1] - a[1], b[0] - a[0]), v = (i / (pts.length - 1)) * turns * 2 * P + turn + (s * 2 * P) / 3, o = cos(v) * r * 0.5, u = sin(v) * r * 0.5; return [p[0] - sin(w) * o, p[1] + cos(w) * o, p[2] - u, (p[3] ?? p[2]) - u]; }), r * 0.58, n)); }

// ---------- paint ----------
const bright = (v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4), family = (kind) => (["wood", "bark", "rock", "canvas"].includes(kind) ? "atlas" : kind);
// Paint comes over a thing in two coats: the first from lo down to hi, the second from there back up. Only its skins of the kind "camo" are
// painted, raw: the colour they had before. list: all its skins as they are at the end. There has to be one of every look: cloth, how it
// was, "camo0" with the first coat, "camo" when it is ready, see dots().
export function coat(group, list, u, lo, hi) {
  const kinds = [...new Set(list.map(([k]) => family(k)))], mesh = (k) => group.children[0].children[kinds.indexOf(k)], m = mesh("camo"), geo = m.geometry, d = m.userData, hue = geo.attributes.color;
  if (!d.looks) {
    const far = [];
    d.looks = ["cloth", "camo0", "camo"].map((k) => mesh(k).material);
    d.full = hue.array.slice();
    d.bare = hue.array.slice();
    for (const [kind, , rows, how] of list) if (kind === "camo") { const { pos } = hull(rows, how), raw = [how.raw >> 16, (how.raw >> 8) & 255, how.raw & 255].map((v) => bright(v / 255)); for (let i = 0; i < pos.length; i += 9) { for (let c = 0; c < 9; c++) d.bare[far.length * 9 + c] *= raw[c % 3]; far.push((pos[i + 2] + pos[i + 5] + pos[i + 8]) / 3); } }
    // In this order the roller gets to them.
    d.order = [...far.keys()].sort((a, b) => far[a] - far[b]);
    d.far = d.order.map((k) => far[k]);
    geo.setIndex(d.order.flatMap((k) => [k * 3, k * 3 + 1, k * 3 + 2]));
  }
  const n = d.order.length, x = clamp(u) * 2, back = x >= 1, edge = back ? mix(hi, lo - 0.01, x - 1) : mix(lo, hi + 0.01, x);
  let k = u <= 0 ? 0 : d.far.findIndex((v) => v >= edge);
  if (k < 0) k = n;
  geo.clearGroups();
  if (k) geo.addGroup(0, k * 3, 1);
  if (k < n) geo.addGroup(k * 3, (n - k) * 3, back ? 2 : 0);
  m.material = d.looks;
  d.order.forEach((t, i) => { const from = back || i < k ? d.full : d.bare; for (let c = t * 9; c < t * 9 + 9; c++) hue.array[c] = from[c]; });
  hue.needsUpdate = true;
}
// One of every look, too small to be seen, somewhere in the thing.
export const dots = (p) => ["cloth", "camo0"].map((k) => [k, 0, [[p, p], [p, p]], { fine: true }]);

// ---------- small forms ----------
// A round thing seen from its top: a button, the head of a rivet. at: a point, wide and high.
export const knob = ([a, b, x, z], r, up, n = 9) => grid(row(n - 1, -P, P - (2 * P) / n), [0, 0.45, 0.8, 1], (w, t) => { const k = r * sin((t * P) / 2), h = up * cos((t * P) / 2); return [a + sin(w) * k, b + cos(w) * k, x - h, z - h * 1.4]; });
// A flat piece told by how wide it is at which height, or by its corners: strips from the left to the right. n: so many steps across.
export const strips = (list, n = 1) => list.map(([y, l, r = -l]) => row(n, min(l, r), max(l, r)).map((x) => [x, y]));
export const corners = (pts) => { const ys = [...new Set(pts.map((p) => p[1]))].sort((a, b) => a - b); return strips(ys.map((y) => { const x = []; pts.forEach((p, i) => { const q = pts[(i + 1) % pts.length]; if (min(p[1], q[1]) <= y && max(p[1], q[1]) >= y) { if (p[1] === q[1]) x.push(p[0], q[0]); else x.push(mix(p[0], q[0], (y - p[1]) / (q[1] - p[1]))); } }); return [y, min(...x), max(...x)]; })); };
// A band along points of the paper, seen from its flat side. at: how wide it is there.
export const strap = (pts, wide) => pts.map((p, i) => { const a = pts[max(0, i - 1)], b = pts[min(pts.length - 1, i + 1)], w = atan2(b[1] - a[1], b[0] - a[0]), k = (typeof wide === "function" ? wide(i / (pts.length - 1)) : wide) / 2; return [-1, 0, 1].map((e) => [p[0] + sin(w) * e * k, p[1] - cos(w) * e * k, p[2], p[3]]); });
// A smooth way through a few points.
export const through = (list, n) => row(n).map((u) => { const v = u * (list.length - 1), i = min(list.length - 2, floor(v)), k = v - i, q = (j) => list[max(0, min(list.length - 1, j))]; return list[0].map((_, c) => { const [a, b, d, e] = [q(i - 1)[c], q(i)[c], q(i + 1)[c], q(i + 2)[c]]; return b + 0.5 * k * (d - a + k * (2 * a - 5 * b + 4 * d - e + k * (3 * (b - d) + e - a))); }); });
