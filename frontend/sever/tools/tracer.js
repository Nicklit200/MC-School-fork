// Paints the pictures of things for pictures.js: a small path tracer. Light from soft boxes, real shadows and reflections inside of a
// thing, edges that are rubbed bright and dirt that stays in the corners. Only a tool, nothing of it is loaded by the game.
import * as T from "three";

const { abs, cos, floor, hypot, imul, max, min, PI, sin, sqrt } = Math;
export const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v), mix = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
export const lin = (hex) => [hex >> 16, (hex >> 8) & 255, hex & 255].map((v) => (v / 255) ** 2.2);

// ---------- noise ----------
const PERM = new Uint8Array(512), GRAD = new Float32Array(48);
{
  const a = Array.from({ length: 256 }, (_, i) => i);
  let s = 7;
  for (let i = 255; i > 0; i--) { s = (imul(s ^ (s >>> 15), 0x2c1b3c6d) + 0x9e3779b9) | 0; const j = (s >>> 0) % (i + 1); [a[i], a[j]] = [a[j], a[i]]; }
  for (let i = 0; i < 512; i++) PERM[i] = a[i & 255];
  [[1, 1, 0], [-1, 1, 0], [1, -1, 0], [-1, -1, 0], [1, 0, 1], [-1, 0, 1], [1, 0, -1], [-1, 0, -1], [0, 1, 1], [0, -1, 1], [0, 1, -1], [0, -1, -1], [1, 1, 0], [-1, 1, 0], [0, -1, 1], [0, -1, -1]].forEach((g, i) => GRAD.set(g, i * 3));
}
const corner = (h, x, y, z) => { const i = (h & 15) * 3; return GRAD[i] * x + GRAD[i + 1] * y + GRAD[i + 2] * z; };
export function noise(x, y, z) {
  const X = floor(x), Y = floor(y), Z = floor(z), a = X & 255, b = Y & 255, c = Z & 255;
  x -= X; y -= Y; z -= Z;
  const u = x * x * x * (x * (x * 6 - 15) + 10), v = y * y * y * (y * (y * 6 - 15) + 10), w = z * z * z * (z * (z * 6 - 15) + 10);
  const A = PERM[a] + b, B = PERM[a + 1] + b, AA = PERM[A] + c, AB = PERM[A + 1] + c, BA = PERM[B] + c, BB = PERM[B + 1] + c;
  return mix(
    mix(mix(corner(PERM[AA], x, y, z), corner(PERM[BA], x - 1, y, z), u), mix(corner(PERM[AB], x, y - 1, z), corner(PERM[BB], x - 1, y - 1, z), u), v),
    mix(mix(corner(PERM[AA + 1], x, y, z - 1), corner(PERM[BA + 1], x - 1, y, z - 1), u), mix(corner(PERM[AB + 1], x, y - 1, z - 1), corner(PERM[BB + 1], x - 1, y - 1, z - 1), u), v), w);
}
export function fbm(x, y, z, n = 4) {
  let v = 0, a = 0.6;
  for (; n > 0; n--) { v += a * noise(x, y, z); x = x * 2.03 + 17.1; y = y * 2.03 + 9.7; z = z * 2.03 + 3.3; a *= 0.5; }
  return v;
}
export const hash3 = (x, y, z) => { let h = imul(x, 374761393) ^ imul(y, 668265263) ^ imul(z, 2147483647 - 58); h = imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
// The nearest and the second nearest seed around a point, and which one it is.
export const C = { a: 0, b: 0, id: 0 };
export function cells(x, y, z) {
  const X = floor(x), Y = floor(y), Z = floor(z);
  let a = 9, b = 9, id = 0;
  for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) for (let k = -1; k < 2; k++) {
    const p = X + i, q = Y + j, r = Z + k, d = hypot(p + hash3(p, q, r) - x, q + hash3(p + 71, q, r) - y, r + hash3(p, q + 37, r) - z);
    if (d < a) { b = a; a = d; id = hash3(p, q, r + 113); } else if (d < b) b = d;
  }
  C.a = a; C.b = b; C.id = id;
  return b - a;
}

// ---------- what stands on the stage ----------
const euler = new T.Euler(), quat = new T.Quaternion(), vec = (a) => new T.Vector3(...(typeof a === "number" ? [a, a, a] : a));
const place = (at, turn, size) => new T.Matrix4().compose(vec(at), quat.setFromEuler(euler.set(...turn, "YXZ")).clone(), vec(size));
export class Stage {
  list = [];
  m = new T.Matrix4();
  // Whatever draw() puts down stands in a frame of its own.
  at(at, turn, draw, size = 1) { const old = this.m; this.m = old.clone().multiply(place(at, turn, size)); draw(this); this.m = old; return this; }
  // o.uv: [across, along] the pattern follows the surface instead of the room, for cloth and leaves.
  add(mat, geo, at = [0, 0, 0], size = 1, turn = [0, 0, 0], o = {}) {
    const g = geo.index ? geo.toNonIndexed() : geo, m = this.m.clone().multiply(place(at, turn, size)), n = g.attributes.position.count, k = vec(size).toArray();
    if (!g.attributes.normal) g.computeVertexNormals();
    const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), loc = new Float32Array(n * 3), nm = new T.Matrix3().getNormalMatrix(m), v = new T.Vector3(), P = g.attributes.position, N = g.attributes.normal, U = g.attributes.uv;
    for (let i = 0; i < n; i++) {
      v.fromBufferAttribute(P, i);
      if (o.uv) loc.set([U.getX(i) * o.uv[0], U.getY(i) * o.uv[1], 0], i * 3); else loc.set([v.x * k[0], v.y * k[1], v.z * k[2]], i * 3);
      v.applyMatrix4(m).toArray(pos, i * 3);
      v.fromBufferAttribute(N, i).applyMatrix3(nm).normalize().toArray(nor, i * 3);
    }
    this.list.push({ pos, nor, loc, n: n / 3, mat, rot: new T.Matrix4().extractRotation(m) });
    return this;
  }
  // Turned to its best side and as large as the picture allows. fill: how much of it.
  finish(turn, fill, far, shift = [0, 0]) {
    const n = this.list.reduce((a, q) => a + q.n, 0), q = { n, pos: new Float32Array(n * 9), nor: new Float32Array(n * 9), loc: new Float32Array(n * 9), part: new Uint16Array(n), parts: [] };
    const R = new T.Matrix4().makeRotationFromEuler(new T.Euler(...turn, "XYZ")), v = new T.Vector3();
    let at = 0;
    for (const { pos, nor, loc, n: m, mat, rot } of this.list) {
      for (let i = 0; i < m * 3; i++) { v.fromArray(pos, i * 3).applyMatrix4(R).toArray(q.pos, (at * 3 + i) * 3); v.fromArray(nor, i * 3).applyMatrix4(R).toArray(q.nor, (at * 3 + i) * 3); }
      q.loc.set(loc, at * 9);
      q.part.fill(q.parts.length, at, at + m);
      q.parts.push({ mat, rot: R.clone().multiply(rot).elements });
      at += m;
    }
    q.up = v.set(0, 1, 0).applyMatrix4(R).toArray();
    // Large as seen from the camera, which stands `far` away from the plane it looks at.
    let k = 1, x = 0, y = 0, z = 0;
    { let lo = 1e9, hi = -1e9; for (let i = 2; i < q.pos.length; i += 3) { lo = min(lo, q.pos[i]); hi = max(hi, q.pos[i]); } z = -(lo + hi) / 2; }
    for (let turn = 0; turn < 6; turn++) {
      let l = 1e9, r = -1e9, t = -1e9, b = 1e9;
      for (let i = 0; i < q.pos.length; i += 3) { const s = far / (far - (q.pos[i + 2] + z) * k), X = (q.pos[i] + x) * k * s, Y = (q.pos[i + 1] + y) * k * s; l = min(l, X); r = max(r, X); t = max(t, Y); b = min(b, Y); }
      x -= (l + r) / 2 / k; y -= (t + b) / 2 / k; k *= (2 * fill) / max(r - l, t - b);
    }
    for (let i = 0; i < q.pos.length; i += 3) { q.pos[i] = (q.pos[i] + x) * k + shift[0]; q.pos[i + 1] = (q.pos[i + 1] + y) * k + shift[1]; q.pos[i + 2] = (q.pos[i + 2] + z) * k; }
    q.scale = k;
    return q;
  }
}

// ---------- the tree of boxes ----------
function tree(pos, n) {
  const lo = new Float32Array(n * 3), hi = new Float32Array(n * 3), mid = new Float32Array(n * 3), order = new Uint32Array(n), F = new Float32Array(n * 16 + 16), I = new Int32Array(F.buffer);
  for (let i = 0; i < n; i++) {
    order[i] = i;
    for (let c = 0; c < 3; c++) { const a = pos[i * 9 + c], b = pos[i * 9 + 3 + c], d = pos[i * 9 + 6 + c]; lo[i * 3 + c] = min(a, b, d); hi[i * 3 + c] = max(a, b, d); mid[i * 3 + c] = (lo[i * 3 + c] + hi[i * 3 + c]) / 2; }
  }
  let used = 1;
  const BINS = 14, count = new Int32Array(BINS), bl = new Float32Array(BINS * 3), bh = new Float32Array(BINS * 3), right = new Float32Array(BINS), L = [0, 0, 0], H = [0, 0, 0], area = (l, h) => { const x = h[0] - l[0], y = h[1] - l[1], z = h[2] - l[2]; return x < 0 ? 0 : x * y + y * z + z * x; };
  const todo = [[0, 0, n]];
  while (todo.length) {
    const [node, from, to] = todo.pop(), l = [1e9, 1e9, 1e9], h = [-1e9, -1e9, -1e9], cl = [1e9, 1e9, 1e9], ch = [-1e9, -1e9, -1e9];
    for (let i = from; i < to; i++) { const t = order[i] * 3; for (let c = 0; c < 3; c++) { if (lo[t + c] < l[c]) l[c] = lo[t + c]; if (hi[t + c] > h[c]) h[c] = hi[t + c]; if (mid[t + c] < cl[c]) cl[c] = mid[t + c]; if (mid[t + c] > ch[c]) ch[c] = mid[t + c]; } }
    const at = node * 8;
    for (let c = 0; c < 3; c++) { F[at + c] = l[c]; F[at + 4 + c] = h[c]; }
    let best = (to - from) * area(l, h), axis = -1, cut = 0;
    if (to - from > 2) for (let c = 0; c < 3; c++) {
      const k = BINS / (ch[c] - cl[c]);
      if (!isFinite(k)) continue;
      count.fill(0); bl.fill(1e9); bh.fill(-1e9);
      for (let i = from; i < to; i++) { const t = order[i] * 3, b = min(BINS - 1, ((mid[t + c] - cl[c]) * k) | 0); count[b]++; for (let e = 0; e < 3; e++) { if (lo[t + e] < bl[b * 3 + e]) bl[b * 3 + e] = lo[t + e]; if (hi[t + e] > bh[b * 3 + e]) bh[b * 3 + e] = hi[t + e]; } }
      L.fill(1e9); H.fill(-1e9);
      for (let b = BINS - 1, m = 0; b > 0; b--) { m += count[b]; for (let e = 0; e < 3; e++) { L[e] = min(L[e], bl[b * 3 + e]); H[e] = max(H[e], bh[b * 3 + e]); } right[b] = m * area(L, H); }
      L.fill(1e9); H.fill(-1e9);
      for (let b = 0, m = 0; b < BINS - 1; b++) { m += count[b]; for (let e = 0; e < 3; e++) { L[e] = min(L[e], bl[b * 3 + e]); H[e] = max(H[e], bh[b * 3 + e]); } const cost = m * area(L, H) + right[b + 1] + area(l, h) * 0.7; if (m && m < to - from && cost < best) { best = cost; axis = c; cut = b + 1; } }
    }
    if (axis < 0) { I[at + 3] = from; I[at + 7] = to - from; continue; }
    const k = BINS / (ch[axis] - cl[axis]);
    let i = from, j = to - 1;
    while (i <= j) { if (min(BINS - 1, ((mid[order[i] * 3 + axis] - cl[axis]) * k) | 0) < cut) i++; else { const t = order[i]; order[i] = order[j]; order[j--] = t; } }
    I[at + 3] = used; I[at + 7] = 0;
    todo.push([used, from, i], [used + 1, i, to]);
    used += 2;
  }
  return { F, I, order };
}

// ---------- the studio ----------
// from: where the box hangs as seen from the thing (x right, y up, z to the one who looks), wide, high: half of its size at a distance of one.
export const LAMPS = [
  { from: [-0.62, 0.8, 0.66], wide: 0.5, high: 0.42, hex: [1, 0.93, 0.82], power: 8.4 },
  { from: [0.98, 0.2, 0.42], wide: 0.16, high: 0.7, hex: [0.86, 0.94, 1], power: 3 },
  { from: [0.62, 0.42, -0.72], wide: 0.42, high: 0.5, hex: [0.74, 0.92, 1], power: 7 },
  { from: [-0.86, 0.12, -0.52], wide: 0.2, high: 0.6, hex: [1, 0.9, 0.78], power: 3.4 },
];
const SKY = { top: [0.62, 0.68, 0.74], mid: [0.3, 0.32, 0.33], low: [0.085, 0.078, 0.07] };

// Nothing in the world is as white as its paint on the tin.
const PALE = 0.7;
// What a surface tells about itself, filled by its material for every ray.
const S = { r: 0, g: 0, b: 0, metal: 0, rough: 0.5, coat: 0, glow: 0, thin: 0, bump: null, amp: 0, wear: 0, dirt: 0, first: true, nx: 0, ny: 0, nz: 1, up: 0 };
export const rnd = { s: 1, next() { let x = this.s; x ^= x << 13; x ^= x >>> 17; x ^= x << 5; this.s = x; return (x >>> 0) / 4294967296; } };

export function render(q, { size, spp, far = 6.5, lamps = LAMPS, sky = SKY, dirtAt = 0.14, wearAt = 0.035, light = 1, seed = 1 }) {
  const { F, I, order } = tree(q.pos, q.n), n = q.n, tri = new Float32Array(n * 9), STACK = new Int32Array(96);
  for (let i = 0; i < n; i++) { const t = order[i] * 9, p = q.pos; for (let c = 0; c < 3; c++) { tri[i * 9 + c] = p[t + c]; tri[i * 9 + 3 + c] = p[t + 3 + c] - p[t + c]; tri[i * 9 + 6 + c] = p[t + 6 + c] - p[t + c]; } }
  let HT = 0, HU = 0, HV = 0, HI = -1;
  function hit(ox, oy, oz, dx, dy, dz, best, any) {
    const ix = 1 / (dx || 1e-12), iy = 1 / (dy || 1e-12), iz = 1 / (dz || 1e-12);
    let sp = 0, node = 0;
    HI = -1;
    for (;;) {
      const at = node * 8, c = I[at + 7];
      if (c > 0) {
        for (let i = I[at + 3], e = i + c; i < e; i++) {
          const t = i * 9, ax = tri[t + 3], ay = tri[t + 4], az = tri[t + 5], bx = tri[t + 6], by = tri[t + 7], bz = tri[t + 8], px = dy * bz - dz * by, py = dz * bx - dx * bz, pz = dx * by - dy * bx, det = ax * px + ay * py + az * pz;
          if (det > -1e-12 && det < 1e-12) continue;
          const f = 1 / det, sx = ox - tri[t], sy = oy - tri[t + 1], sz = oz - tri[t + 2], u = (sx * px + sy * py + sz * pz) * f;
          if (u < 0 || u > 1) continue;
          const qx = sy * az - sz * ay, qy = sz * ax - sx * az, qz = sx * ay - sy * ax, v = (dx * qx + dy * qy + dz * qz) * f;
          if (v < 0 || u + v > 1) continue;
          const w = (bx * qx + by * qy + bz * qz) * f;
          if (w > 1e-5 && w < best) { best = w; HI = i; HU = u; HV = v; if (any) return true; }
        }
      } else {
        const l = I[at + 3] * 8, r = l + 8;
        let a = (F[l] - ox) * ix, b = (F[l + 4] - ox) * ix, lo = a < b ? a : b, hi = a < b ? b : a;
        a = (F[l + 1] - oy) * iy; b = (F[l + 5] - oy) * iy; if (a > b) { const t = a; a = b; b = t; } if (a > lo) lo = a; if (b < hi) hi = b;
        a = (F[l + 2] - oz) * iz; b = (F[l + 6] - oz) * iz; if (a > b) { const t = a; a = b; b = t; } if (a > lo) lo = a; if (b < hi) hi = b;
        const L = hi >= lo && hi > 0 && lo < best, near = lo;
        a = (F[r] - ox) * ix; b = (F[r + 4] - ox) * ix; lo = a < b ? a : b; hi = a < b ? b : a;
        a = (F[r + 1] - oy) * iy; b = (F[r + 5] - oy) * iy; if (a > b) { const t = a; a = b; b = t; } if (a > lo) lo = a; if (b < hi) hi = b;
        a = (F[r + 2] - oz) * iz; b = (F[r + 6] - oz) * iz; if (a > b) { const t = a; a = b; b = t; } if (a > lo) lo = a; if (b < hi) hi = b;
        const Q = hi >= lo && hi > 0 && lo < best;
        if (L && Q) { const first = near < lo; STACK[sp++] = (first ? r : l) >> 3; node = (first ? l : r) >> 3; continue; }
        if (L) { node = l >> 3; continue; }
        if (Q) { node = r >> 3; continue; }
      }
      if (!sp) break;
      node = STACK[--sp];
    }
    HT = best;
    return HI >= 0;
  }
  // The lamps, each with its own two axes.
  const boxes = lamps.map((o) => { const z = new T.Vector3(...o.from).normalize(), u = new T.Vector3(0, 1, 0).cross(z).normalize(), v = z.clone().cross(u); return { z, u, v, w: o.wide, h: o.high, r: o.hex[0] * o.power * light, g: o.hex[1] * o.power * light, b: o.hex[2] * o.power * light, sum: o.power * o.wide * o.high }; }), all = boxes.reduce((a, b) => a + b.sum, 0);
  const soft = (x, y) => (1 - smooth(0.72, 1, abs(x))) * (1 - smooth(0.72, 1, abs(y)));
  const E = [0, 0, 0];
  function env(dx, dy, dz, lampsToo) {
    const t = dy > 0 ? sqrt(dy) : -sqrt(-dy);
    // A pale wall behind the one who looks, and for whatever shines a pale table: flat steel that faces him is bright and not black.
    const wall = (dz > 0 ? dz * dz * (0.3 + 0.34 * dy) : 0) + (lampsToo && dy < 0 ? 0.24 * -dy * (dz > 0 ? 1 : 0.4) : 0);
    for (let c = 0; c < 3; c++) E[c] = ((t > 0 ? mix(sky.mid[c], sky.top[c], t) : mix(sky.mid[c], sky.low[c], min(1, -t * 1.5))) + wall) * light;
    if (lampsToo) for (const b of boxes) { const a = dx * b.z.x + dy * b.z.y + dz * b.z.z; if (a <= 0) continue; const x = (dx * b.u.x + dy * b.u.y + dz * b.u.z) / a / b.w, y = (dx * b.v.x + dy * b.v.y + dz * b.v.z) / a / b.h; if (abs(x) < 1 && abs(y) < 1) { const k = soft(x, y); E[0] += b.r * k; E[1] += b.g * k; E[2] += b.b * k; } }
  }
  const out = new Float32Array(size * size * 4), R = rnd, parts = q.parts, nor = q.nor, loc = q.loc, up = q.up;
  let X = 0, Y = 0, Z = 0;
  // A direction around the normal, more often along it.
  const around = (nx, ny, nz, a, b) => { const r = sqrt(a), p = b * 2 * PI, x = r * cos(p), y = r * sin(p), z = sqrt(max(0, 1 - a)), s = nz >= 0 ? 1 : -1, k = -1 / (s + nz), m = nx * ny * k; X = x * (1 + s * nx * nx * k) + y * m + z * nx; Y = x * s * m + y * (s + ny * ny * k) + z * ny; Z = -x * s * nx - y * ny + z * nz; };
  const PHI = [0.8191725134, 0.6710436067, 0.5497004779, 0.4503023197, 0.3688767, 0.3021749];
  for (let py = 0; py < size; py++) for (let px = 0; px < size; px++) {
    let r = 0, g = 0, b = 0, cover = 0;
    R.s = (imul(px + 1, 73856093) ^ imul(py + 1, 19349663) ^ imul(seed, 83492791)) | 1;
    for (let i = 0; i < 6; i++) R.next();
    const s0 = R.next(), s1 = R.next(), s2 = R.next(), s3 = R.next(), s4 = R.next(), s5 = R.next();
    let k = 0, sum = 0, square = 0;
    for (; k < spp; k++) {
      // Nothing there after a few looks: nothing will be there.
      if (k === 6 && !cover && r === 0) break;
      // Where nothing changes any more it is quiet enough.
      if (k > 15 && k % 6 === 0) { const m = sum / k, v = (square / k - m * m) / k; if (v < 0.0012 * (m + 0.08) ** 2) break; }
      const jx = (s0 + k * PHI[0]) % 1, jy = (s1 + k * PHI[1]) % 1, sx = ((px + jx) / size) * 2 - 1, sy = 1 - ((py + jy) / size) * 2, len = hypot(sx, sy, far);
      let ox = 0, oy = 0, oz = far, dx = sx / len, dy = sy / len, dz = -far / len, tr = 1, tg = 1, tb = 1, sr = 0, sg = 0, sb = 0, seen = false, lampsToo = false, passed = 0;
      for (let depth = 0; depth < 7; depth++) {
        if (!hit(ox, oy, oz, dx, dy, dz, 1e9, false)) { if (seen) { env(dx, dy, dz, lampsToo); sr += tr * E[0]; sg += tg * E[1]; sb += tb * E[2]; } break; }
        const i = HI, u = HU, v = HV, w = 1 - u - v, t = order[i] * 9, part = parts[q.part[order[i]]], e = i * 9;
        const x = ox + dx * HT, y = oy + dy * HT, z = oz + dz * HT;
        // Flat normal, then the round one.
        let gx = tri[e + 4] * tri[e + 8] - tri[e + 5] * tri[e + 7], gy = tri[e + 5] * tri[e + 6] - tri[e + 3] * tri[e + 8], gz = tri[e + 3] * tri[e + 7] - tri[e + 4] * tri[e + 6], l = 1 / hypot(gx, gy, gz);
        gx *= l; gy *= l; gz *= l;
        let nx = nor[t] * w + nor[t + 3] * u + nor[t + 6] * v, ny = nor[t + 1] * w + nor[t + 4] * u + nor[t + 7] * v, nz = nor[t + 2] * w + nor[t + 5] * u + nor[t + 8] * v;
        l = 1 / (hypot(nx, ny, nz) || 1); nx *= l; ny *= l; nz *= l;
        if (gx * nx + gy * ny + gz * nz < 0) { gx = -gx; gy = -gy; gz = -gz; }
        if (gx * dx + gy * dy + gz * dz > 0) { gx = -gx; gy = -gy; gz = -gz; nx = -nx; ny = -ny; nz = -nz; }
        const lx = loc[t] * w + loc[t + 3] * u + loc[t + 6] * v, ly = loc[t + 1] * w + loc[t + 4] * u + loc[t + 7] * v, lz = loc[t + 2] * w + loc[t + 5] * u + loc[t + 8] * v;
        const first = !seen, near = depth - passed < 2;
        S.wear = S.dirt = 0;
        if (first && !part.mat.clean) {
          around(gx, gy, gz, (s2 + k * PHI[2]) % 1, (s3 + k * PHI[3]) % 1);
          const wx = X, wy = Y, wz = Z;
          if (hit(x + gx * 2e-4, y + gy * 2e-4, z + gz * 2e-4, X, Y, Z, dirtAt, false)) S.dirt = 1 - (0.5 * HT) / dirtAt;
          if (hit(x - gx * 2e-4, y - gy * 2e-4, z - gz * 2e-4, -wx, -wy, -wz, wearAt, false)) { const f = HI * 9; let ax = tri[f + 4] * tri[f + 8] - tri[f + 5] * tri[f + 7], ay = tri[f + 5] * tri[f + 6] - tri[f + 3] * tri[f + 8], az = tri[f + 3] * tri[f + 7] - tri[f + 4] * tri[f + 6]; if (ax * wx + ay * wy + az * wz < 0 && (ax * gx + ay * gy + az * gz) / hypot(ax, ay, az) > -0.62) S.wear = 1; }
        }
        S.metal = S.coat = S.glow = S.thin = S.amp = 0; S.rough = 0.6; S.bump = null; S.first = first; S.nx = nx; S.ny = ny; S.nz = nz; S.up = nx * up[0] + ny * up[1] + nz * up[2];
        part.mat.shade(S, lx, ly, lz);
        if (S.glow) { sr += tr * S.r * S.glow; sg += tg * S.g * S.glow; sb += tb * S.b * S.glow; seen = true; break; }
        if (S.amp && near) {
          // The surface leans the way its fine relief does.
          const h = S.bump, d = 0.003, h0 = h(lx, ly, lz), a = ((h(lx + d, ly, lz) - h0) / d) * S.amp, c = ((h(lx, ly + d, lz) - h0) / d) * S.amp, f = ((h(lx, ly, lz + d) - h0) / d) * S.amp, m = part.rot;
          const bx = m[0] * a + m[4] * c + m[8] * f, by = m[1] * a + m[5] * c + m[9] * f, bz = m[2] * a + m[6] * c + m[10] * f, k2 = bx * nx + by * ny + bz * nz;
          nx -= bx - nx * k2; ny -= by - ny * k2; nz -= bz - nz * k2;
          l = 1 / hypot(nx, ny, nz); nx *= l; ny *= l; nz *= l;
        }
        let facing = -(nx * dx + ny * dy + nz * dz);
        if (facing < 0.02) { const m = 0.02 - facing; nx -= dx * m; ny -= dy * m; nz -= dz * m; l = 1 / hypot(nx, ny, nz); nx *= l; ny *= l; nz *= l; facing = max(0.02, -(nx * dx + ny * dy + nz * dz)); }
        const F5 = (1 - facing) ** 5;
        // Thin glass: it throws back a little, most goes straight through.
        if (S.thin) {
          const back = 0.09 + 0.91 * F5;
          if (R.next() < back) { const m = 2 * facing; dx += nx * m; dy += ny * m; dz += nz * m; ox = x + gx * 3e-4; oy = y + gy * 3e-4; oz = z + gz * 3e-4; seen = true; lampsToo = true; continue; }
          if (R.next() < S.thin) { tr *= S.r; tg *= S.g; tb *= S.b; ox = x + dx * 4e-4; oy = y + dy * 4e-4; oz = z + dz * 4e-4; passed++; if (depth > 5) break; continue; }
        }
        seen = true;
        // Which of the layers answers: the coat, the shine or the colour.
        const coat = S.coat * (0.045 + 0.955 * F5);
        let shine = 1, rough = S.rough, fr = 1, fg = 1, fb = 1, how = 0;
        // The weak shine is asked more often than it is strong, and counts less each time: that keeps dark things free of specks.
        const pc = coat ? 0.22 + coat * 0.7 : 0;
        if (coat && R.next() < pc) { rough = 0.09; how = 1; fr = fg = fb = coat / pc; } else {
          const left = coat ? (1 - coat) / (1 - pc) : 1;
          if (R.next() < S.metal) { how = 1; fr = (S.r + (1 - S.r) * F5) * left; fg = (S.g + (1 - S.g) * F5) * left; fb = (S.b + (1 - S.b) * F5) * left; } else {
            const f = 0.04 + 0.96 * F5 * (1 - rough * 0.75), pf = 0.2 + f * 0.7;
            if (R.next() < pf) { how = 1; fr = fg = fb = (f / pf) * left; } else { const m = ((1 - f) / (1 - pf)) * left; tr *= m; tg *= m; tb *= m; }
          }
        }
        if (how) {
          const a = max(0.002, rough * rough), s = nz >= 0 ? 1 : -1, k1 = -1 / (s + nz), m = nx * ny * k1, tx = 1 + s * nx * nx * k1, ty = s * m, tz = -s * nx, bx = m, by = s + ny * ny * k1, bz = -ny;
          let vx = -(dx * tx + dy * ty + dz * tz) * a, vy = -(dx * bx + dy * by + dz * bz) * a, vz = facing;
          l = 1 / hypot(vx, vy, vz); vx *= l; vy *= l; vz *= l;
          const L2 = vx * vx + vy * vy, il = L2 > 1e-9 ? 1 / sqrt(L2) : 0, t1x = il ? -vy * il : 1, t1y = il ? vx * il : 0, t2x = -vz * t1y, t2y = vz * t1x, t2z = vx * t1y - vy * t1x;
          const r0 = sqrt(R.next()), ph = R.next() * 2 * PI, p1 = r0 * cos(ph), ss = 0.5 * (1 + vz), p2 = (1 - ss) * sqrt(1 - p1 * p1) + ss * r0 * sin(ph), p3 = sqrt(max(0, 1 - p1 * p1 - p2 * p2));
          let hx = (p1 * t1x + p2 * t2x + p3 * vx) * a, hy = (p1 * t1y + p2 * t2y + p3 * vy) * a, hz = max(1e-6, p2 * t2z + p3 * vz);
          l = 1 / hypot(hx, hy, hz); hx *= l; hy *= l; hz *= l;
          const mx = hx * tx + hy * bx + hz * nx, my = hx * ty + hy * by + hz * ny, mz = hx * tz + hy * bz + hz * nz, c = 2 * (dx * mx + dy * my + dz * mz);
          dx -= mx * c; dy -= my * c; dz -= mz * c;
          const down = dx * gx + dy * gy + dz * gz;
          if (down < 0) { dx -= 2 * down * gx; dy -= 2 * down * gy; dz -= 2 * down * gz; }
          const cl = max(1e-4, dx * nx + dy * ny + dz * nz), a2 = a * a;
          shine = min(1, (2 * cl) / (cl + sqrt(a2 + (1 - a2) * cl * cl)));
          tr *= fr * shine; tg *= fg * shine; tb *= fb * shine;
          lampsToo = true;
        } else {
          tr *= S.r * PALE; tg *= S.g * PALE; tb *= S.b * PALE;
          // One of the lamps, straight from here.
          let pick = R.next() * all, m = 0;
          while (m < boxes.length - 1 && pick > boxes[m].sum) pick -= boxes[m++].sum;
          const B = boxes[m], a = (depth ? R.next() : (s4 + k * PHI[4]) % 1) * 2 - 1, c = (depth ? R.next() : (s5 + k * PHI[5]) % 1) * 2 - 1, p = a * B.w, h = c * B.h;
          let vx = B.z.x + B.u.x * p + B.v.x * h, vy = B.z.y + B.u.y * p + B.v.y * h, vz = B.z.z + B.u.z * p + B.v.z * h;
          const d = hypot(vx, vy, vz); vx /= d; vy /= d; vz /= d;
          const cs = vx * nx + vy * ny + vz * nz;
          if (cs > 0 && vx * gx + vy * gy + vz * gz > 0 && !hit(x + gx * 3e-4, y + gy * 3e-4, z + gz * 3e-4, vx, vy, vz, 1e9, true)) { const f = (((soft(a, c) * cs) / PI) * 4 * B.w * B.h * all) / (d * d * d * B.sum); sr += tr * B.r * f; sg += tg * B.g * f; sb += tb * B.b * f; }
          around(nx, ny, nz, R.next(), R.next());
          dx = X; dy = Y; dz = Z;
          const down = dx * gx + dy * gy + dz * gz;
          if (down < 0) { dx -= 2 * down * gx; dy -= 2 * down * gy; dz -= 2 * down * gz; }
          lampsToo = false;
        }
        ox = x + gx * 3e-4; oy = y + gy * 3e-4; oz = z + gz * 3e-4;
        if (depth > 1) { const m = max(tr, tg, tb); if (m < 0.02 || R.next() > min(0.95, m + 0.25)) break; const f = 1 / min(0.95, m + 0.25); tr *= f; tg *= f; tb *= f; }
      }
      if (seen) { sr = min(sr, 12); sg = min(sg, 12); sb = min(sb, 12); cover++; r += sr; g += sg; b += sb; const l = min(3, sr * 0.3 + sg * 0.59 + sb * 0.11); sum += l; square += l * l; }
    }
    const at = (py * size + px) * 4, f = cover ? 1 / cover : 0;
    out[at] = r * f; out[at + 1] = g * f; out[at + 2] = b * f; out[at + 3] = k ? cover / k : 0;
  }
  return out;
}
// From light to a picture: soft in the highlights, deep and warm in the shadows, like the painted ones of the first sheet.
export function develop(rgba, exposure = 1) {
  const n = rgba.length / 4, out = new Uint8Array(n * 4), TONE = [0.79, 0.765, 0.735], film = (x) => { const v = clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14)) ** (1 / 2.2); return (v + (v * v * (3 - 2 * v) - v) * 0.34) * 255 + 0.5; };
  for (let i = 0; i < n; i++) {
    const l = (rgba[i * 4] * 0.3 + rgba[i * 4 + 1] * 0.59 + rgba[i * 4 + 2] * 0.11) * 0.76 * exposure;
    // A little more colour than there is.
    for (let c = 0; c < 3; c++) { const v = rgba[i * 4 + c] * TONE[c] * exposure; out[i * 4 + c] = film(Math.max(0, l + (v - l) * 1.1)); }
    out[i * 4 + 3] = clamp(rgba[i * 4 + 3]) * 255 + 0.5;
  }
  return out;
}
