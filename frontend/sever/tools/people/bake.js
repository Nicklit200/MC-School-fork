// The painter of the two sheets: every point of the rectangle of a piece asks the exact surface where it is, how it is bent and what lies
// around it, and then its material. One worker paints piece after piece, see people.js.
import { clamp, mix, rnd, smooth } from "../tracer.js";
import { DRESS, lines, moved, posed, when, worn } from "./look.js";
import { RIM, SHEET, mill } from "./mill.js";

const { PI, abs, ceil, cos, exp, floor, hypot, max, min, round, sin, sqrt } = Math;

// ---------- who stands in the light of whom ----------
// Short rays through boxes of 3 centimetres: none of them goes further than 8.
const BOX = 0.03, FROM = [-1.15, -0.1, -0.6], N = [77, 72, 40];
class Around {
  constructor(tri) {
    this.tri = tri;
    const n = tri.length / 9, count = new Uint32Array(N[0] * N[1] * N[2] + 1), each = (f) => { for (let t = 0; t < n; t++) { const lo = [], hi = []; for (let c = 0; c < 3; c++) { const a = tri[t * 9 + c], b = tri[t * 9 + 3 + c], d = tri[t * 9 + 6 + c]; lo[c] = clamp(floor((min(a, b, d) - FROM[c]) / BOX), 0, N[c] - 1); hi[c] = clamp(floor((max(a, b, d) - FROM[c]) / BOX), 0, N[c] - 1); } for (let x = lo[0]; x <= hi[0]; x++) for (let y = lo[1]; y <= hi[1]; y++) for (let z = lo[2]; z <= hi[2]; z++) f((z * N[1] + y) * N[0] + x, t); } };
    each((b) => count[b + 1]++);
    for (let i = 1; i < count.length; i++) count[i] += count[i - 1];
    const fill = count.slice(), list = new Uint32Array(count[count.length - 1]);
    each((b, t) => (list[fill[b]++] = t));
    this.count = count; this.list = list;
  }
  // How far until something is met, at most L.
  ray(ox, oy, oz, dx, dy, dz, L) {
    const { tri, count, list } = this, o = [ox, oy, oz], d = [dx, dy, dz], at = [0, 0, 0], step = [0, 0, 0], next = [0, 0, 0], jump = [0, 0, 0];
    for (let c = 0; c < 3; c++) { const q = (o[c] - FROM[c]) / BOX; at[c] = floor(q); if (at[c] < 0 || at[c] >= N[c]) return L; step[c] = d[c] > 0 ? 1 : -1; jump[c] = abs(BOX / (d[c] || 1e-9)); next[c] = (d[c] > 0 ? at[c] + 1 - q : q - at[c]) * jump[c]; }
    let best = L;
    for (;;) {
      const b = (at[2] * N[1] + at[1]) * N[0] + at[0];
      for (let i = count[b]; i < count[b + 1]; i++) {
        const t = list[i] * 9, ax = tri[t + 3] - tri[t], ay = tri[t + 4] - tri[t + 1], az = tri[t + 5] - tri[t + 2], bx = tri[t + 6] - tri[t], by = tri[t + 7] - tri[t + 1], bz = tri[t + 8] - tri[t + 2], px = dy * bz - dz * by, py = dz * bx - dx * bz, pz = dx * by - dy * bx, det = ax * px + ay * py + az * pz;
        if (det > -1e-14 && det < 1e-14) continue;
        const f = 1 / det, sx = ox - tri[t], sy = oy - tri[t + 1], sz = oz - tri[t + 2], u = (sx * px + sy * py + sz * pz) * f;
        if (u < 0 || u > 1) continue;
        const qx = sy * az - sz * ay, qy = sz * ax - sx * az, qz = sx * ay - sy * ax, v = (dx * qx + dy * qy + dz * qz) * f;
        if (v < 0 || u + v > 1) continue;
        const w = (bx * qx + by * qy + bz * qz) * f;
        if (w > 1e-4 && w < best) best = w;
      }
      const c = next[0] < next[1] ? (next[0] < next[2] ? 0 : 2) : next[1] < next[2] ? 1 : 2;
      if (next[c] >= best) return best;
      at[c] += step[c]; next[c] += jump[c];
      if (at[c] < 0 || at[c] >= N[c]) return best;
    }
  }
}
// For the darkness he stands with his arms and legs away from himself: an arm that hangs down never leaves its shadow on the body.
const APART = posed((r) => { r.arms[1].up.rotation.z = 0.5; r.arms[0].up.rotation.z = -0.5; r.legs[1].up.rotation.z = 0.13; r.legs[0].up.rotation.z = -0.13; });
// What else he wears while he wears this piece: the plain things, so that nothing is painted dark that may lie open.
const USUAL = { ...DRESS, legs: "jeans", feet: "boots" };
export function outfit(p) {
  const f = when(p)[0], on = { ...USUAL };
  if (f !== "always") for (const q of f.split("&")) { const [k, v] = q.split(":"); on[k] = v; }
  if (p.with) Object.assign(on, p.with);
  return on;
}
const rooms = new Map();
function around(all, on) {
  const key = JSON.stringify(on);
  if (rooms.has(key)) return rooms.get(key);
  const out = [];
  for (const p of all) {
    if (!worn(p, on) || p.ghost) continue;
    const [gu, gv] = lines(p.grid), nu = (gu.length - 1) * 2, nv = (gv.length - 1) * 2, half = (g, i) => (i & 1 ? (g[i >> 1] + g[(i >> 1) + 1]) / 2 : g[i >> 1]), o = { lady: +(on.sex === "lady") }, pts = [];
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const u = half(gu, i), v = half(gv, j), q = p.at(p.ring ? u % 1 : u, v, o); pts.push([q, p.bones(u, v, q)]); }
    for (const side of p.sides ? [1, -1] : [1]) {
      const P = pts.map(([q, b]) => moved([q[0] * side, q[1], q[2]], b, p.sides ? side : q[0], APART));
      for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, b = a + 1, c = a + nu + 1, d = c + 1; for (const k of [a, b, d, a, d, c]) out.push(P[k][0], P[k][1], P[k][2]); }
    }
  }
  const room = new Around(Float32Array.from(out));
  if (rooms.size > 3) rooms.delete(rooms.keys().next().value);
  rooms.set(key, room);
  return room;
}

// ---------- one piece ----------
// What a material finds, the same names as in tracer.js, and more: worn (how much of an edge), deep (how far in a corner), high (relief in
// metres that is only painted), pt (how large a point is, in metres).
const S = {};
const DARK = [0.2, 0.15, 0.13], UP = 0.1, FAR = 0.075;
export function paint(p, r, all, { looks = 4, rays = 20 } = {}) {
  const { w, h } = r, M = 9, W = w + M * 2, H = h + M * 2, P = new Float32Array(W * H * 3), Q = new Float32Array(W * H * 3), o = { lady: 0 }, ring = p.ring, wrap = (u) => (ring ? u - floor(u) : clamp(u)), U = (i) => (i - M + 0.5) / w, V = (j) => clamp(1 - (j - M + 0.5) / h, 0.0002, 0.9998);
  // Where a point has no neighbour it takes itself: outside of an open piece there is nothing.
  const left = (i, k) => (ring ? max(0, i - k) : max(M, i - k)), right = (i, k) => (ring ? min(W - 1, i + k) : min(W - 1 - M, i + k)), low = (j, k) => max(M, j - k), high = (j, k) => min(H - 1 - M, j + k), I = (i, j) => (j * W + i) * 3;
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) P.set(p.at(wrap(U(i)), V(j), o), I(i, j));
  const normals = (P, Q) => {
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
      const I0 = ring ? i : clamp(i, M, W - 1 - M), J0 = clamp(j, M, H - 1 - M), a = I(left(I0, 1), J0), b = I(right(I0, 1), J0), c = I(I0, high(J0, 1)), d = I(I0, low(J0, 1)), ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], vx = P[d] - P[c], vy = P[d + 1] - P[c + 1], vz = P[d + 2] - P[c + 2], x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx, l = 1 / (hypot(x, y, z) || 1), n = I(i, j);
      Q[n] = x * l; Q[n + 1] = y * l; Q[n + 2] = z * l;
    }
  };
  normals(P, Q);
  // How large a point is here, on average, across and along.
  let su = 0, sv = 0, m = 0;
  for (let j = M; j < H - M; j += 5) for (let i = M; i < W - M; i += 5) { const a = I(i, j), b = I(right(i, 1), j), c = I(i, high(j, 1)); su += hypot(P[a] - P[b], P[a + 1] - P[b + 1], P[a + 2] - P[b + 2]); sv += hypot(P[a] - P[c], P[a + 1] - P[c + 1], P[a + 2] - P[c + 2]); m++; }
  su /= m; sv /= m;
  // The edges that stand out and the grooves: how much the surface turns within some millimetres.
  const near = p.near || 0.0055, ku = clamp(round(near / su), 1, M - 1), kv = clamp(round(near / sv), 1, M - 1), bent = new Float32Array(W * H);
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    const J = clamp(j, M, H - 1 - M), a = I(left(i, ku), J), b = I(right(i, ku), J), c = I(i, low(J, kv)), d = I(i, high(J, kv)), turn = (a, b) => { const x = P[b] - P[a], y = P[b + 1] - P[a + 1], z = P[b + 2] - P[a + 2], l = hypot(x, y, z); return l < 1e-6 ? 0 : (((Q[b] - Q[a]) * x + (Q[b + 1] - Q[a + 1]) * y + (Q[b + 2] - Q[a + 2]) * z) / l) * min(1, l / near); }, s = turn(a, b), t = turn(c, d);
    bent[j * W + i] = abs(s) > abs(t) ? s + t * 0.4 : t + s * 0.4;
  }
  // The soft darkness, asked at every second point.
  const room = around(all, outfit(p)), dw = ceil(W / 2), dh = ceil(H / 2), D = new Float32Array(dw * dh), reach = p.reach || FAR;
  rnd.s = 77 + w * 31 + h;
  for (let j = 0; j < dh; j++) for (let i = 0; i < dw; i++) {
    const a = min(W - 1, i * 2), b = min(H - 1, j * 2), n = I(a, b), q = [P[n], P[n + 1], P[n + 2]], bones = p.bones(wrap(U(a)), V(b), q), t = moved(q, bones, 1 * (p.sides ? 1 : q[0] >= 0 ? 1 : -1), APART), e = moved([q[0] + Q[n] * 0.05, q[1] + Q[n + 1] * 0.05, q[2] + Q[n + 2] * 0.05], bones, p.sides ? 1 : q[0] >= 0 ? 1 : -1, APART);
    let nx = e[0] - t[0], ny = e[1] - t[1], nz = e[2] - t[2];
    const l = 1 / (hypot(nx, ny, nz) || 1); nx *= l; ny *= l; nz *= l;
    const s = nz >= 0 ? 1 : -1, k = -1 / (s + nz), c = nx * ny * k, start = rnd.next(), turn = rnd.next(), off = 0.0035;
    let dark = 0;
    for (let g = 0; g < rays; g++) {
      const f = (g + start) / rays, rr = sqrt(f), ph = (g * 0.618034 + turn) * 2 * PI, x = rr * cos(ph), y = rr * sin(ph), z = sqrt(1 - f), dx = x * (1 + s * nx * nx * k) + y * c + z * nx, dy = x * s * c + y * (s + ny * ny * k) + z * ny, dz = -x * s * nx - y * ny + z * nz, far = room.ray(t[0] + nx * off, t[1] + ny * off, t[2] + nz * off, dx, dy, dz, reach);
      dark += 1 - far / reach;
    }
    D[j * dw + i] = dark / rays;
  }
  // Once over it with a soft brush: the few rays leave grains.
  const soft = new Float32Array(dw * dh);
  for (let j = 0; j < dh; j++) for (let i = 0; i < dw; i++) { let a = 0, b = 0; for (let y = -1; y < 2; y++) for (let x = -1; x < 2; x++) { const I0 = i + x, J0 = j + y; if (I0 < 0 || J0 < 0 || I0 >= dw || J0 >= dh) continue; const g = (x ? 1 : 2) * (y ? 1 : 2); a += D[J0 * dw + I0] * g; b += g; } soft[j * dw + i] = a / b; }
  const deepAt = (i, j) => { const x = min(dw - 1.001, i / 2), y = min(dh - 1.001, j / 2), a = x | 0, b = y | 0, f = x - a, g = y - b, k = b * dw + a; return mix(mix(soft[k], soft[k + 1], f), mix(soft[k + dw], soft[k + dw + 1], f), g); };
  // Colour and shine, some looks for every point; the fine relief once.
  const X = w + RIM * 2, Y = h + RIM * 2, rgb = new Float32Array(X * Y * 3), shine = new Float32Array(X * Y), T = Float32Array.from(P), L = M - RIM, spot = [[0.125, 0.625], [0.625, 0.125], [0.375, 0.875], [0.875, 0.375]], at = [0, 0, 0], n3 = [0, 0, 0];
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    const n = I(i, j), inX = i - L, inY = j - L, seen = inX >= 0 && inY >= 0 && inX < X && inY < Y;
    // The relief is needed one point further than the colour.
    if (inX < -1 || inY < -1 || inX > X || inY > Y) continue;
    const deep = deepAt(i, j) * (1 - 0.5 * smooth(0.25, 0.9, Q[n + 1])), turn = bent[j * W + i], out = smooth(0.12, 0.75, turn), cave = smooth(0.1, 0.8, -turn), nx = Q[n], ny = Q[n + 1], nz = Q[n + 2], I1 = I(right(i, 1), j), I0 = I(left(i, 1), j), J1 = I(i, high(j, 1)), J0 = I(i, low(j, 1));
    let cr = 0, cg = 0, cb = 0, cs = 0;
    for (let k = 0; k < (seen ? looks : 1); k++) {
      const [a, b] = looks > 1 ? spot[k & 3] : [0.5, 0.5], fa = (a - 0.5) / 2, fb = (b - 0.5) / 2;
      for (let c = 0; c < 3; c++) at[c] = P[n + c] + (P[I1 + c] - P[I0 + c]) * fa + (P[J1 + c] - P[J0 + c]) * fb;
      n3[0] = nx; n3[1] = ny; n3[2] = nz;
      S.r = S.g = S.b = 0.5; S.metal = S.coat = S.glow = S.thin = S.amp = S.high = 0; S.rough = 0.8; S.bump = null; S.first = true; S.nx = nx; S.ny = ny; S.nz = nz; S.up = ny; S.pt = (su + sv) / 2;
      S.worn = out; S.deep = max(deep, cave * 0.6); S.wear = out > (k + 0.5) / looks ? 1 : 0; S.dirt = min(1, deep * 1.1 + cave * 0.45);
      const u = wrap((i - M + a) / w), v = clamp(1 - (j - M + b) / h);
      p.shade(S, at, n3, u, v);
      if (k === 0) { let q = S.high; if (S.amp && S.bump) q += S.amp * S.bump(P[n], P[n + 1], P[n + 2], u, v); T[n] += nx * q; T[n + 1] += ny * q; T[n + 2] += nz * q; if (!seen) break; }
      let R = max(0, S.r), G = max(0, S.g), B = max(0, S.b);
      if (S.metal > 0) {
        // Bare metal shows the sky above, a dark line where the ground begins and a lamp: painted in, he stands in no room.
        const e = 0.42 + 0.7 * smooth(-0.15, 0.95, ny) + 0.75 * exp(-(((ny - 0.42 - nx * 0.25) / 0.16) ** 2)) + 0.25 * exp(-(((ny + 0.55) / 0.25) ** 2)), k2 = mix(1, e, S.metal);
        R *= k2; G *= k2; B *= k2;
      }
      const k3 = clamp(S.deep * 1.15), up = 1 + UP * (ny - 0.1);
      cr += R * mix(1, DARK[0], k3) * up; cg += G * mix(1, DARK[1], k3) * up; cb += B * mix(1, DARK[2], k3) * up;
      const rough = S.coat ? mix(S.rough, 0.15, S.coat * 0.6) : S.rough;
      cs += (S.metal > 0.5 ? 1 - rough * 0.3 : clamp(1 - rough) * 0.8) * (1 - k3 * 0.7);
    }
    if (!seen) continue;
    const q = inY * X + inX;
    rgb[q * 3] = cr / looks; rgb[q * 3 + 1] = cg / looks; rgb[q * 3 + 2] = cb / looks; shine[q] = cs / looks;
  }
  normals(T, Q);
  // From the exact normal to what has to be added to the one of the light mesh, in the frame the shader finds for itself.
  const L2 = mill(p), { gu, gv, pos, nor, cut } = L2, color = new Uint8Array(X * Y * 3), fine = new Uint8Array(X * Y * 3), byte = (v) => clamp(round(clamp(v) ** (1 / 2.2) * 255), 0, 255), E = new Float64Array(9), sums = new Float64Array(9);
  const cell = (g, v) => { let a = 0, b = g.length - 2; while (a < b) { const m = (a + b + 1) >> 1; if (g[m] <= v) a = m; else b = m - 1; } return a; };
  for (let j = 0; j < Y; j++) for (let i = 0; i < X; i++) {
    const q = j * X + i, u = wrap((i - RIM + 0.5) / w), v = clamp(1 - (j - RIM + 0.5) / h), a = cell(gu, u), b = cell(gv, v), f = (u - gu[a]) / (gu[a + 1] - gu[a]), g = (v - gv[b]) / (gv[b + 1] - gv[b]), k00 = b * L2.W + a, k10 = k00 + 1, k01 = k00 + L2.W, k11 = k01 + 1, du = ((gu[a + 1] - gu[a]) * w) / SHEET, dv = ((gv[b + 1] - gv[b]) * h) / SHEET;
    let A, B, C, wa, wb, wc, Pu, Pv;
    if (cut[k00]) { if (f + g <= 1) { [A, B, C] = [k00, k10, k01]; wb = f; wc = g; wa = 1 - f - g; Pu = [k10, k00]; Pv = [k01, k00]; } else { [A, B, C] = [k11, k10, k01]; wb = 1 - g; wc = 1 - f; wa = f + g - 1; Pu = [k11, k01]; Pv = [k11, k10]; } }
    else if (g <= f) { [A, B, C] = [k00, k10, k11]; wa = 1 - f; wb = f - g; wc = g; Pu = [k10, k00]; Pv = [k11, k10]; } else { [A, B, C] = [k00, k01, k11]; wa = 1 - g; wb = g - f; wc = f; Pu = [k11, k01]; Pv = [k01, k00]; }
    let nx = 0, ny = 0, nz = 0;
    nx = nor[A * 3] * wa + nor[B * 3] * wb + nor[C * 3] * wc; ny = nor[A * 3 + 1] * wa + nor[B * 3 + 1] * wb + nor[C * 3 + 1] * wc; nz = nor[A * 3 + 2] * wa + nor[B * 3 + 2] * wb + nor[C * 3 + 2] * wc;
    let l = 1 / (hypot(nx, ny, nz) || 1); nx *= l; ny *= l; nz *= l;
    const sx = (pos[Pu[0] * 3] - pos[Pu[1] * 3]) / du, sy = (pos[Pu[0] * 3 + 1] - pos[Pu[1] * 3 + 1]) / du, sz = (pos[Pu[0] * 3 + 2] - pos[Pu[1] * 3 + 2]) / du, tx = (pos[Pv[0] * 3] - pos[Pv[1] * 3]) / dv, ty = (pos[Pv[0] * 3 + 1] - pos[Pv[1] * 3 + 1]) / dv, tz = (pos[Pv[0] * 3 + 2] - pos[Pv[1] * 3 + 2]) / dv;
    const J = (sy * tz - sz * ty) * nx + (sz * tx - sx * tz) * ny + (sx * ty - sy * tx) * nz < 0 ? -1 : 1;
    let Tx = J * (ty * nz - tz * ny), Ty = J * (tz * nx - tx * nz), Tz = J * (tx * ny - ty * nx), Bx = J * (ny * sz - nz * sy), By = J * (nz * sx - nx * sz), Bz = J * (nx * sy - ny * sx);
    l = 1 / (sqrt(max(Tx * Tx + Ty * Ty + Tz * Tz, Bx * Bx + By * By + Bz * Bz)) || 1); Tx *= l; Ty *= l; Tz *= l; Bx *= l; By *= l; Bz *= l;
    const n = I(i + L, j + L), ex = Q[n], ey = Q[n + 1], ez = Q[n + 2];
    // Both axes lie in the plane of the soft normal: two equations for them, the third is the normal itself.
    const c = ex * nx + ey * ny + ez * nz, tt = Tx * Tx + Ty * Ty + Tz * Tz, bb = Bx * Bx + By * By + Bz * Bz, tb = Tx * Bx + Ty * By + Tz * Bz, et = ex * Tx + ey * Ty + ez * Tz, eb = ex * Bx + ey * By + ez * Bz, det = tt * bb - tb * tb;
    let mx = det > 1e-9 ? (et * bb - eb * tb) / det : 0, my = det > 1e-9 ? (eb * tt - et * tb) / det : 0, mz = max(0.12, c);
    l = 1 / hypot(mx, my, mz); mx *= l; my *= l;
    const e = hypot(mx, my); if (e > 0.93) { mx *= 0.93 / e; my *= 0.93 / e; }
    fine[q * 3] = clamp(round(mx * 127 + 128), 0, 255); fine[q * 3 + 1] = clamp(round(my * 127 + 128), 0, 255); fine[q * 3 + 2] = round(clamp(shine[q]) * 255);
    for (let k = 0; k < 3; k++) color[q * 3 + k] = byte(rgb[q * 3 + k]);
  }
  return { color, fine, w: X, h: Y, size: [su, sv] };
}
