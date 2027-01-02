// The low models of people. A piece is a cage: rows of points from below upwards, set by hand like in a modelling program, and every field
// between four of them is one flat facet. Nothing is rough or patterned: the facets catch the light, and the sheet holds only soft
// colours and the soft darkness in the corners. Here is what turns cages into the files of the game (their format: write() below) and what
// paints them. The people themselves: man.js and what he wears. The script: low.js.
import { clamp, mix, smooth } from "../tracer.js";

const { PI, abs, cos, floor, hypot, max, min, round, sin, sqrt } = Math;
export const SHEET = 1024, RIM = 3, UNIT = 16384, LIMBS = 5;
// A limb without a sign is the one on the side of the point, with - the one at x < 0, with + behind its name the one at x > 0, wherever the point is.
// The last three are joints that only some of the dead have: a sack, a belly, a shield. Where they are says crowdkinds.js.
export const BONES = ["hips", "torso", "head", "up", "low", "hand", "thigh", "shin", "up-", "low-", "hand-", "thigh-", "shin-", "x1", "x2", "x3"];

// ---------- rows ----------
// Around a body: half a ring from the middle in front to the middle at the back, [x, z] each, the other half is its mirror. The ring begins
// at the back and goes over the side of -x to the front.
export const half = (y, pts) => { const n = pts.length - 1, at = ([x, z, h = y], s) => [s * x, h, z]; return [at(pts[n], 1), ...pts.slice(1, n).reverse().map((p) => at(p, -1)), at(pts[0], 1), ...pts.slice(1, n).map((p) => at(p, 1))]; };
// Around a limb: eight corners with a flat side in front, inside, outside and behind. [y, middle x, middle z, how far to the inside, to the
// outside, to the front, to the back].
const EIGHT = [-112.5, -157.5, -202.5, -247.5, -292.5, -337.5, -382.5, -427.5].map((a) => [cos((a * PI) / 180) / 0.924, sin((a * PI) / 180) / 0.924]);
export const eight = ([y, cx, cz, ri, ro, rf, rb], lean = 0) => EIGHT.map(([c, s]) => [cx + c * (c > 0 ? ro : ri), y + s * lean, cz + s * (s > 0 ? rf : rb)]);
export const point = (n, [x, y, z]) => Array.from({ length: n }, () => [x, y, z]);

// ---------- facets ----------
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], unit = (a) => { const l = hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const lerp = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];
// p.rows(lady) gives the cage. Returns its fields: { i, j, q: the four corners, n: the flat normal, s: their four soft normals } and where the
// columns and rows lie in the rectangle, by their length.
export function facets(p, lady = 0) {
  const R = p.rows(lady), H = R.length, W = R[0].length, ring = p.ring !== false, cols = ring ? W : W - 1, P = (i, j) => R[j][ring ? i % W : i], fields = [], soft = Array.from({ length: H }, () => Array.from({ length: W }, () => [0, 0, 0]));
  for (const r of R) if (r.length !== W) throw new Error(p.id + ": a row of " + r.length + " instead of " + W);
  for (let j = 0; j < H - 1; j++) for (let i = 0; i < cols; i++) {
    const q = [P(i, j), P(i + 1, j), P(i + 1, j + 1), P(i, j + 1)], n = cross(sub(q[2], q[0]), sub(q[3], q[1])), l = hypot(...n);
    if (l < 1e-9) continue;
    fields.push({ i, j, q, n: unit(n) });
    for (const [a, b] of [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]]) { const s = soft[b][ring ? a % W : a]; for (let c = 0; c < 3; c++) s[c] += n[c]; }
  }
  // A cage that was drawn inside out is turned round: whoever sets the points need not think of it.
  let vol = 0, mid = [0, 0, 0], many = 0;
  for (const f of fields) for (const v of f.q) { mid = [mid[0] + v[0], mid[1] + v[1], mid[2] + v[2]]; many++; }
  mid = mid.map((v) => v / many);
  const out = p.away || mid;
  for (const { q, n } of fields) { const c = lerp(lerp(q[0], q[1], 0.5), lerp(q[2], q[3], 0.5), 0.5), a = hypot(...cross(sub(q[2], q[0]), sub(q[3], q[1]))); vol += (n[0] * (c[0] - out[0]) + n[1] * (c[1] - out[1]) + n[2] * (c[2] - out[2])) * a; }
  const flip = vol < 0;
  if (flip) { for (const f of fields) f.n = f.n.map((v) => -v); for (const r of soft) for (const s of r) for (let c = 0; c < 3; c++) s[c] = -s[c]; }
  // Rows that run together in one point share their soft normal.
  for (let j = 0; j < H; j++) if (R[j].every((v) => hypot(...sub(v, R[j][0])) < 1e-5)) { const s = soft[j].reduce((a, v) => [a[0] + v[0], a[1] + v[1], a[2] + v[2]], [0, 0, 0]); soft[j] = soft[j].map(() => s); }
  for (const f of fields) f.s = [[f.i, f.j], [f.i + 1, f.j], [f.i + 1, f.j + 1], [f.i, f.j + 1]].map(([a, b]) => unit(soft[b][ring ? a % W : a]));
  const steps = (n, len) => { const l = [0]; for (let i = 0; i < n; i++) l.push(l[i] + max(0.004, len(i))); return l.map((v) => v / l[n]); };
  const gu = steps(cols, (i) => { let m = 0; for (let j = 0; j < H; j++) m = max(m, hypot(...sub(P(i + 1, j), P(i, j)))); return m; }), gv = steps(H - 1, (j) => { let m = 0; for (let i = 0; i < W; i++) m += hypot(...sub(R[j + 1][i], R[j][i])) / W; return m; });
  return { fields, gu, gv, flip, W: cols, H };
}

// ---------- the soft darkness ----------
// Short rays from every point: none goes further than ten centimetres. An arm never darkens the body and a leg not the other one: group.
const BOX = 0.04;
function room(tris) {
  const cells = new Map(), key = (x, y, z) => (floor(x / BOX) + 64) * 65536 + (floor(y / BOX) + 64) * 256 + floor(z / BOX) + 64;
  tris.forEach((t) => {
    const lo = [0, 1, 2].map((c) => min(t[0][c], t[1][c], t[2][c])), hi = [0, 1, 2].map((c) => max(t[0][c], t[1][c], t[2][c]));
    for (let x = floor(lo[0] / BOX); x <= floor(hi[0] / BOX); x++) for (let y = floor(lo[1] / BOX); y <= floor(hi[1] / BOX); y++) for (let z = floor(lo[2] / BOX); z <= floor(hi[2] / BOX); z++) { const k = (x + 64) * 65536 + (y + 64) * 256 + z + 64; (cells.get(k) || cells.set(k, []).get(k)).push(t); }
  });
  return (o, d, far) => {
    const seen = new Set();
    for (let s = 0; s <= far + BOX; s += BOX * 0.5) for (const t of cells.get(key(o[0] + d[0] * s, o[1] + d[1] * s, o[2] + d[2] * s)) || []) {
      if (seen.has(t)) continue;
      seen.add(t);
      const e1 = sub(t[1], t[0]), e2 = sub(t[2], t[0]), p = cross(d, e2), det = e1[0] * p[0] + e1[1] * p[1] + e1[2] * p[2];
      if (abs(det) < 1e-12) continue;
      const v = sub(o, t[0]), u = (v[0] * p[0] + v[1] * p[1] + v[2] * p[2]) / det;
      if (u < 0 || u > 1) continue;
      const q = cross(v, e1), w = (d[0] * q[0] + d[1] * q[1] + d[2] * q[2]) / det;
      if (w < 0 || u + w > 1) continue;
      const l = (e2[0] * q[0] + e2[1] * q[1] + e2[2] * q[2]) / det;
      if (l > 0.0015 && l < far) return l;
    }
    return far;
  };
}
const LOOKS = Array.from({ length: 40 }, (_, i) => { const u = (i + 0.5) / 40, a = i * 2.39996, r = sqrt(u); return [r * cos(a), r * sin(a), sqrt(1 - u)]; });

// ---------- painting ----------
// p.paint({ p, n, u, v, i, j, a, b, dark }) returns [r, g, b] from 0 to 1 as one sees it on a screen; tinted pieces are painted bright and
// grey, the game multiplies them with the colour he has chosen. dark: 1 in the open, towards 0 in a corner; it is worked in here, softly.
export function paint(p, r, others) {
  const F = facets(p), { gu, gv, fields } = F, W = r.w + RIM * 2, H = r.h + RIM * 2, out = new Uint8Array(W * H * 3), by = new Map(fields.map((f) => [f.j * 1000 + f.i, f])), tris = [];
  for (const o of others) for (const side of o.sides ? [1, -1] : [1]) for (const { q } of facets(o).fields) { const m = q.map(([x, y, z]) => [x * side, y, z]); tris.push([m[0], m[1], m[2]], [m[0], m[2], m[3]]); }
  const hit = room(tris), reach = p.reach ?? 0.1, coarse = 4, GW = Math.ceil(W / coarse) + 1, GH = Math.ceil(H / coarse) + 1, dim = new Float32Array(GW * GH), find = (g, t) => { let k = 0; while (k < g.length - 2 && t >= g[k + 1]) k++; return k; };
  const spot = (x, y) => {
    const u = clamp((x - RIM + 0.5) / r.w, 0.0005, 0.9995), v = clamp(1 - (y - RIM + 0.5) / r.h, 0.0005, 0.9995), i = find(gu, u), j = find(gv, v), a = (u - gu[i]) / (gu[i + 1] - gu[i]), b = (v - gv[j]) / (gv[j + 1] - gv[j]), f = by.get(j * 1000 + i) || by.get((j + 1) * 1000 + i) || by.get((j - 1) * 1000 + i) || fields[0], q = f.q;
    return { p: lerp(lerp(q[0], q[1], a), lerp(q[3], q[2], a), b), n: f.n, s: unit(lerp(lerp(f.s[0], f.s[1], a), lerp(f.s[3], f.s[2], a), b)), u, v, i, j, a, b };
  };
  for (let y = 0; y < GH; y++) for (let x = 0; x < GW; x++) {
    const s = spot(x * coarse, y * coarse), n = unit(lerp(s.n, s.s, 0.6)), t = abs(n[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0], ex = unit(cross(t, n)), ey = cross(n, ex), o = [s.p[0] + n[0] * 0.003, s.p[1] + n[1] * 0.003, s.p[2] + n[2] * 0.003];
    let sum = 0;
    for (const [a, b, c] of LOOKS) { const l = hit(o, [ex[0] * a + ey[0] * b + n[0] * c, ex[1] * a + ey[1] * b + n[1] * c, ex[2] * a + ey[2] * b + n[2] * c], reach); sum += (l / reach) ** 0.8; }
    dim[y * GW + x] = sum / LOOKS.length;
  }
  // Twice over it with a broad brush: no spots.
  for (let k = 0; k < 2; k++) { const d = dim.slice(); for (let y = 0; y < GH; y++) for (let x = 0; x < GW; x++) { let s = 0, w = 0; for (let b = -1; b < 2; b++) for (let a = -1; a < 2; a++) { const X = p.ring === false ? clamp(x + a, 0, GW - 1) : (x + a + GW) % GW, Y = clamp(y + b, 0, GH - 1), g = a && b ? 1 : a || b ? 2 : 4; s += d[Y * GW + X] * g; w += g; } dim[y * GW + x] = s / w; } }
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const s = spot(x, y), gx = x / coarse, gy = y / coarse, X = min(GW - 2, floor(gx)), Y = min(GH - 2, floor(gy)), fx = gx - X, fy = gy - Y, dark = mix(mix(dim[Y * GW + X], dim[Y * GW + X + 1], fx), mix(dim[(Y + 1) * GW + X], dim[(Y + 1) * GW + X + 1], fx), fy);
    s.dark = clamp(dark);
    const c = p.paint(s), k = mix(1, 0.36 + 0.64 * s.dark, p.deep ?? 0.8) * (0.965 + 0.045 * s.s[1]), o = (y * W + x) * 3, warm = 1 - s.dark;
    // Corners are not grey: some warmth stays in them.
    out[o] = clamp(c[0] * k * (1 + warm * 0.1)) * 255; out[o + 1] = clamp(c[1] * k) * 255; out[o + 2] = clamp(c[2] * k * (1 - warm * 0.08)) * 255;
  }
  return out;
}
// A soft stroke along a line of points: 1 on it, nothing a width away.
export const stroke = (p, pts, w) => { let d = 9; for (let i = 0; i < pts.length - 1; i++) { const a = pts[i], e = sub(pts[i + 1], a), v = sub(p, a), t = clamp((v[0] * e[0] + v[1] * e[1] + v[2] * e[2]) / (e[0] ** 2 + e[1] ** 2 + e[2] ** 2 || 1)); d = min(d, hypot(v[0] - e[0] * t, v[1] - e[1] * t, v[2] - e[2] * t)); } return 1 - smooth(0, w, d); };
export const blot = (p, [x, y, z], [rx, ry, rz]) => 1 - smooth(0.25, 1, hypot((p[0] - x) / rx, (p[1] - y) / ry, (p[2] - z) / rz));
export const hue = (hex) => [(hex >> 16) / 255, ((hex >> 8) & 255) / 255, (hex & 255) / 255];
export const over = (a, b, t) => lerp(a, b, clamp(t));

// ---------- the places in the sheet ----------
export function places(list, sheet = SHEET) {
  for (let s = 1.6; s > 0.15; s *= 0.985) {
    const q = list.map((p, i) => ({ i, w: max(8, round((p.size[0] * s) / 4) * 4), h: max(8, round((p.size[1] * s) / 4) * 4) })).sort((a, b) => b.h - a.h || b.w - a.w), out = [];
    let x = 0, y = 0, tall = 0, fine = true;
    for (const r of q) { const w = r.w + RIM * 2, h = r.h + RIM * 2; if (x + w > sheet) { x = 0; y += tall; tall = 0; } if (y + h > sheet) { fine = false; break; } out[r.i] = { x, y, w: r.w, h: r.h }; x += w; tall = max(tall, h); }
    if (fine) return { out, s };
  }
  throw new Error("the sheet is too small");
}

// ---------- the files ----------
// The cages themselves go to the game, it folds them into facets as facets() does here: so the file stays small.
// people.json: { v, sheet, unit, bones, pieces: [{ id, for: when it is worn, at: byte in people.bin, w: points in a row, h: rows, open: the row does
// not close, turned: 1 his facets look inwards as they are drawn, 2 hers, soft: 0 to 1, place: [x, y, w, h] in the sheet, m: three times its
// triangles, sides, lady, tint }] }.
// people.bin, little endian, for every piece: its points w * h * 3 Int16 / unit in metres, row by row from below, the same for the woman if lady,
// joints w * h * 3 Uint8 (in bones), weights w * h * 3 Uint8, together 255, and without soft in the list how soft every point is, w * h Uint8 / 255,
// then up to a multiple of four. sides: only the side of +x is in the file, the other one is its mirror. people.webp: the colours.
export function write(list, where, sheet = SHEET) {
  const parts = [], table = [];
  let at = 0;
  const put = (a) => { parts.push(Buffer.from(Buffer.from(a.buffer, a.byteOffset, a.byteLength))); at += a.byteLength; }, short = (l) => Int16Array.from(l.flat(), (v) => clamp(round(v * UNIT), -32767, 32767));
  list.forEach((p, k) => {
    const cages = [0, 1].map((lady) => p.rows(lady)), [his, hers] = cages.map((c) => c.flat()), H = cages[0].length, W = cages[0][0].length, forms = [0, 1].map((lady) => facets(p, lady)), [{ fields }] = forms, r = where[k], own = new Uint8Array(his.length * 3), w = new Uint8Array(his.length * 3), other = hers.length === his.length && hers.some((v, i) => v.some((x, c) => abs(x - his[i][c]) > 2e-4));
    his.forEach((v, c) => {
      const l = p.bones(v).filter((b) => b[1] > 0.004).sort((a, b) => b[1] - a[1]).slice(0, 3), sum = l.reduce((a, b) => a + b[1], 0);
      let left = 255;
      l.forEach(([name, share], o) => { let b = BONES.indexOf(name.replace("+", "")); if (b < 0) throw new Error(p.id + ": no joint " + name); if (!p.sides && !name.endsWith("+") && b > 2 && b < 8 && v[0] < 0) b += LIMBS; const t = o === l.length - 1 ? left : min(left, round((share / sum) * 255)); own[c * 3 + o] = b; w[c * 3 + o] = t; left -= t; });
    });
    const q = { id: p.id, for: [p.for].flat(), at, w: W, h: H, place: [r.x + RIM, r.y + RIM, r.w, r.h], m: 3 * fields.reduce((n, f) => n + [[1, 2], [2, 3]].filter(([a, b]) => hypot(...cross(sub(f.q[a], f.q[0]), sub(f.q[b], f.q[0]))) > 1e-9).length, 0) }, turned = (forms[0].flip ? 1 : 0) + (forms[1].flip ? 2 : 0);
    if (p.ring === false) q.open = 1;
    if (turned) q.turned = turned;
    if (typeof p.soft !== "function") q.soft = p.soft ?? 0.3;
    if (p.sides) q.sides = 1;
    if (other) q.lady = 1;
    if (p.tint) q.tint = p.tint;
    table.push(q);
    put(short(his)); if (other) put(short(hers));
    put(own); put(w);
    if (typeof p.soft === "function") put(Uint8Array.from(his, (v) => clamp(p.soft(v)) * 255));
    if (at % 4) put(new Uint8Array(4 - (at % 4)));
  });
  return { bin: Buffer.concat(parts), json: { v: 3, sheet, unit: UNIT, bones: BONES, pieces: table } };
}
