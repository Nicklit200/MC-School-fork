// Shapes for the pictures of things: everything turned, bent, cut and threaded that the drawings in smallthings.js and stuff.js need. All of
// it is fine enough to be looked at from close by; the game has its own light models of the same things.
import * as T from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { fbm, noise } from "./tracer.js";

export const PI = Math.PI, E = PI / 2, { abs, cos, floor, hypot, max, min, sin, sqrt } = Math;
export const V = (...a) => new T.Vector3(...a);
// The same chance every time: a picture painted again tomorrow is the same picture.
export const dice = (s = 1) => () => { s = (Math.imul(s ^ (s >>> 15), 1 | s) + 0x6d2b79f5) | 0; return ((s ^ (s >>> 14)) >>> 0) / 4294967296; };
// A skin over two numbers from 0 to 1. ring: its two ends across are one and the same line.
export function skin(nu, nv, f, { ring = false, round = false } = {}) {
  const g = new T.BufferGeometry(), U = ring ? nu : nu + 1, W = round ? nv : nv + 1, pos = new Float32Array(U * W * 3), uv = new Float32Array(U * W * 2), idx = [];
  for (let j = 0; j < W; j++) for (let i = 0; i < U; i++) { const p = f(i / nu, j / nv), k = j * U + i; pos.set(p, k * 3); uv.set([i / nu, j / nv], k * 2); }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * U + i, b = j * U + ((i + 1) % U), c = ((j + 1) % W) * U + i, d = ((j + 1) % W) * U + ((i + 1) % U); idx.push(a, b, d, a, d, c); }
  g.setAttribute("position", new T.BufferAttribute(pos, 3)); g.setAttribute("uv", new T.BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
  return g;
}
export const box = (w, h, d, r = 0.015, n = 3) => new RoundedBoxGeometry(w, h, d, n, min(r, w * 0.49, h * 0.49, d * 0.49));
// A block with round edges and many points on every side, so that f can bend and dent it.
export function block(w, h, d, r = 0.03, n = 36, f = (p) => p) {
  const H = [w / 2, h / 2, d / 2], pos = [], uv = [], idx = [], g = new T.BufferGeometry(), near = (t) => { const a = abs(t); return Math.sign(t) * (a * 0.45 + 0.55 * (1 - (1 - a) ** 2.2)); };
  for (const [a, b, c, s] of [[0, 1, 2, 1], [1, 2, 0, 1], [2, 0, 1, 1], [1, 0, 2, -1], [2, 1, 0, -1], [0, 2, 1, -1]]) {
    const at = pos.length / 3;
    for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) {
      const p = [0, 0, 0]; p[a] = near((i / n) * 2 - 1) * H[a]; p[b] = near((j / n) * 2 - 1) * H[b]; p[c] = s * H[c];
      const q = p.map((v, k) => min(H[k] - r, max(r - H[k], v))), e = p.map((v, k) => v - q[k]), l = hypot(...e) || 1;
      pos.push(...f(q.map((v, k) => v + (e[k] / l) * r), c, s)); uv.push(i / n, j / n);
    }
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const k = at + j * (n + 1) + i; idx.push(k, k + 1, k + n + 2, k, k + n + 2, k + n + 1); }
  }
  g.setAttribute("position", new T.Float32BufferAttribute(pos, 3)); g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
  return g;
}
export const ball = (r, n = 48) => new T.SphereGeometry(r, n, n >> 1);
export const torus = (R, r, n = 110, m = 28, arc = PI * 2) => new T.TorusGeometry(R, r, m, n, arc);
// Turned on a lathe: points [how far from the axis, how high]. Every corner is broken a little, so that it catches the light.
export function lathe(pts, { n = 96, edge = 0.008, closed = false, flat = 0 } = {}) {
  const out = [], m = pts.length;
  for (let i = 0; i < m; i++) {
    const b = pts[i], a = pts[(i + m - 1) % m], c = pts[(i + 1) % m];
    if (!closed && (i === 0 || i === m - 1)) { out.push(b); continue; }
    const p = hypot(a[0] - b[0], a[1] - b[1]) || 1, q = hypot(c[0] - b[0], c[1] - b[1]) || 1, e = min(edge, p * 0.4, q * 0.4), turn = ((b[0] - a[0]) * (c[0] - b[0]) + (b[1] - a[1]) * (c[1] - b[1])) / p / q;
    if (turn > 0.93) { out.push(b); continue; }
    const s = [b[0] + ((a[0] - b[0]) * e) / p, b[1] + ((a[1] - b[1]) * e) / p], t = [b[0] + ((c[0] - b[0]) * e) / q, b[1] + ((c[1] - b[1]) * e) / q], o = [(s[0] + t[0] + b[0] * 1.2) / 3.2, (s[1] + t[1] + b[1] * 1.2) / 3.2];
    // Close by the corner once more, so that the long sides stay straight in the light.
    out.push([mix2(b, a, min(e * 1.6, p * 0.45) / p), 0], [s, 0], [o, 0], [t, 0], [mix2(b, c, min(e * 1.6, q * 0.45) / q), 0]);
  }
  const line = out.map((p) => (Array.isArray(p[0]) ? p[0] : p));
  if (closed) line.push(line[0]);
  const g = new T.LatheGeometry(line.map(([r, y]) => new T.Vector2(max(r, 0.0001), y)), flat || n);
  if (!flat) return g;
  const h = g.toNonIndexed(); h.computeVertexNormals(); return h;
}
const mix2 = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
export const drum = (r, h, o) => lathe([[0, -h / 2], [r, -h / 2], [r, h / 2], [0, h / 2]], o);
export const hoop = (r, R, h, o) => lathe([[r, -h / 2], [R, -h / 2], [R, h / 2], [r, h / 2]], { closed: true, ...o });
// Six sides, like the head of a bolt, with its corners turned off. hole: how wide it is open.
export function hex(r, h, { hole = 0, edge = 0.014, sides = 6 } = {}) {
  const s = new T.Shape(Array.from({ length: sides }, (_, i) => new T.Vector2(cos((i / sides) * 2 * PI) * r, sin((i / sides) * 2 * PI) * r)));
  if (hole) s.holes.push(new T.Path().absarc(0, 0, hole, 0, 2 * PI, true));
  return new T.ExtrudeGeometry(s, { depth: h - edge * 2, bevelSize: edge, bevelThickness: edge, bevelSegments: 2, bevelOffset: -edge, curveSegments: 40 }).translate(0, 0, -h / 2 + edge).rotateX(-E);
}
export const slab = (pts, h, { edge = 0.012, holes = [], n = 24 } = {}) => {
  const s = pts instanceof T.Shape ? pts : new T.Shape(pts.map((p) => new T.Vector2(...p)));
  for (const [x, y, r] of holes) s.holes.push(new T.Path().absarc(x, y, r, 0, 2 * PI, true));
  return new T.ExtrudeGeometry(s, { depth: max(0.001, h - edge * 2), bevelSize: edge, bevelThickness: edge, bevelSegments: 2, bevelOffset: -edge, curveSegments: n }).translate(0, 0, -h / 2 + edge);
};
export const curve = (pts, closed = false, k = 0.5) => new T.CatmullRomCurve3(pts.map((p) => V(...p)), closed, "catmullrom", k);
export const pipe = (pts, r, { n = 160, m = 24, closed = false } = {}) => new T.TubeGeometry(pts instanceof T.Curve ? pts : curve(pts, closed), n, r, m, closed);
// A wire wound around the y axis.
export function coil(R, r, turns, high, { n = 0, m = 20, from = 0, squash = 0.35 } = {}) {
  class Coil extends T.Curve { getPoint(t, p = V()) { const a = from + t * turns * 2 * PI, s = (x) => x * x * (3 - 2 * x), e = squash / turns, y = t < e ? (s(t / e) * e) / 2 : t > 1 - e ? 1 - (s((1 - t) / e) * e) / 2 : t; return p.set(cos(a) * R, y * high, sin(a) * R); } }
  return new T.TubeGeometry(new Coil(), n || Math.round(turns * 56), r, m, false);
}
// The thread of a screw along y, from 0 to high.
export const thread = (r, high, pitch, deep = pitch * 0.55, n = 72) => skin(n, Math.round((high / pitch) * 14), (u, v) => { const a = u * 2 * PI, y = v * high, f = (((y / pitch - u) % 1) + 1) % 1, t = abs(f - 0.5) * 2, end = min(1, min(v, 1 - v) * (high / pitch) * 0.9), R = r - deep * (1 - end * min(1, max(0, (1 - t) * 1.7 - 0.2))); return [cos(a) * R, y, -sin(a) * R]; }, { ring: true });
// A piece of rock: planes cut off a ball, then weather. seed: which one.
export function rock(r, seed, { planes = 17, sharp = 26, rough = 0.05, fine = 0.016, n = 150, long = [1, 1, 1] } = {}) {
  const d = dice(seed * 7919 + 13), cuts = Array.from({ length: planes }, (_, i) => { const y = 1 - (2 * (i + 0.5)) / planes, a = i * 2.39996 + d() * 1.1, q = sqrt(1 - y * y); return [q * cos(a), y + (d() - 0.5) * 0.3, q * sin(a), 0.74 + d() * 0.3]; });
  return skin(n, n >> 1, (u, v) => {
    const a = u * 2 * PI, b = v * PI, x = sin(b) * cos(a), y = -cos(b), z = -sin(b) * sin(a);
    let s = 0;
    for (const c of cuts) { const q = (x * c[0] + y * c[1] + z * c[2]) / c[3]; if (q > 0.2) s += q ** sharp; }
    const R = r * s ** (-1 / sharp) * (1 + fbm(x * 2.2 + seed, y * 2.2, z * 2.2, 3) * rough * 2 + fbm(x * 9 + seed, y * 9, z * 9, 4) * fine * 2);
    return [x * R * long[0], y * R * long[1], z * R * long[2]];
  }, { ring: true });
}
// A pointed crystal with six (or so) flat sides, standing on y = 0.
export function shard(r, h, { tip = 0.32, sides = 6, tilt = 0, seed = 1 } = {}) {
  const d = dice(seed * 31 + 5), a = Array.from({ length: sides }, (_, i) => (i / sides) * 2 * PI + (d() - 0.5) * 0.35), q = a.map(() => r * (0.86 + d() * 0.28)), low = a.map((v, i) => V(cos(v) * q[i] * 0.9, 0, sin(v) * q[i] * 0.9)), mid = a.map((v, i) => V(cos(v) * q[i], h * (1 - tip) + (d() - 0.5) * h * 0.12, sin(v) * q[i])), top = V(tilt * r, h, (d() - 0.5) * r * 0.4), pts = [];
  for (let i = 0; i < sides; i++) { const j = (i + 1) % sides; pts.push(low[i], mid[j], low[j], low[i], mid[i], mid[j], mid[i], top, mid[j], low[i], low[j], V(0, 0, 0)); }
  const g = new T.BufferGeometry().setFromPoints(pts); g.computeVertexNormals(); return g;
}
export { T, fbm, noise };
