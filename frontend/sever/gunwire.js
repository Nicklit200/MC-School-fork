// Two shapes that both brushes know, the one for the table and the one for weapons (gunparts.js, gunforge.js). They have a file of their own so that neither brush has to be loaded
// before the other one: weapons measure and draw while they are being loaded.
import * as T from "three";

const { PI: P, abs, cos, max, min, sin } = Math;
// The grain of wood runs along the barrel, and a piece is as large on the picture as it is long.
export function shape(pos, nor, idx) {
  const g = new T.BufferGeometry(), n = pos.length / 3, uv = new Float32Array(n * 2), lo = [1e9, 1e9], hi = [-1e9, -1e9];
  for (let i = 0; i < n; i++) for (const c of [0, 1]) { const v = pos[i * 3 + 1 + c]; lo[c] = min(lo[c], v); hi[c] = max(hi[c], v); }
  const l = max(hi[0] - lo[0], hi[1] - lo[1], 0.2), off = (1 - (hi[1] - lo[1]) / l) * (abs(lo[0] * 7.3 + hi[1] * 3.1) % 1);
  for (let i = 0; i < n; i++) uv.set([(pos[i * 3 + 2] - lo[1]) / l + off, (pos[i * 3 + 1] - lo[0]) / l], i * 2);
  g.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
  g.setAttribute("normal", new T.Float32BufferAttribute(nor, 3));
  g.setAttribute("uv", new T.BufferAttribute(uv, 2));
  if (idx) g.setIndex(idx);
  return g;
}
// Wire along a line of points, for springs and strings.
export function wire(points, r, seg = 6) {
  const pos = [], nor = [], idx = [], n = points.length, d = new T.Vector3(), a = new T.Vector3(), b = new T.Vector3(), v = points.map((p) => new T.Vector3(...p));
  for (let i = 0; i < n; i++) {
    d.subVectors(v[min(n - 1, i + 1)], v[max(0, i - 1)]).normalize();
    a.set(0, 1, 0);
    if (abs(d.y) > 0.9) a.set(1, 0, 0);
    a.cross(d).normalize();
    b.crossVectors(d, a);
    for (let j = 0; j < seg; j++) { const w = (j / seg) * 2 * P, c = cos(w), s = sin(w), m = [a.x * c + b.x * s, a.y * c + b.y * s, a.z * c + b.z * s]; pos.push(v[i].x + m[0] * r, v[i].y + m[1] * r, v[i].z + m[2] * r); nor.push(...m); }
    if (i) for (let j = 0; j < seg; j++) { const p = (i - 1) * seg + j, q = (i - 1) * seg + ((j + 1) % seg); idx.push(p, q, p + seg, q, q + seg, p + seg); }
  }
  return shape(pos, nor, idx);
}
