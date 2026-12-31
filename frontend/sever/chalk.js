// Lines around things, as if somebody had gone around them with a piece of chalk. A thing is a heap of triangles: seen from
// above it covers some squares of a fine grid, and the line runs along the border of these squares. The chalk on the cloth, the
// glow of a free place and the spark that runs around a part all come from here. Numbers only, no picture.

// tris: x and z of the corners, one after the other. cell: how fine the grid is, more: so much further out than the thing itself.
export function mask(tris, cell = 0.005, more = 0) {
  if (!tris.length) return { on: new Uint8Array(0), w: 0, h: 0, x0: 0, z0: 0, cell };
  let x0 = 1e9, z0 = 1e9, x1 = -1e9, z1 = -1e9;
  for (let i = 0; i < tris.length; i += 2) { x0 = Math.min(x0, tris[i]); x1 = Math.max(x1, tris[i]); z0 = Math.min(z0, tris[i + 1]); z1 = Math.max(z1, tris[i + 1]); }
  const pad = Math.ceil(more / cell) + 2, w = Math.ceil((x1 - x0) / cell) + 2 * pad, h = Math.ceil((z1 - z0) / cell) + 2 * pad, on = new Uint8Array(w * h);
  x0 -= pad * cell; z0 -= pad * cell;
  for (let i = 0; i < tris.length; i += 6) {
    const ax = (tris[i] - x0) / cell, az = (tris[i + 1] - z0) / cell, bx = (tris[i + 2] - x0) / cell, bz = (tris[i + 3] - z0) / cell, cx = (tris[i + 4] - x0) / cell, cz = (tris[i + 5] - z0) / cell, all = (bx - ax) * (cz - az) - (bz - az) * (cx - ax);
    if (Math.abs(all) < 1e-9) continue;
    const s = Math.sign(all), a = Math.max(0, Math.floor(Math.min(ax, bx, cx))), b = Math.min(w - 1, Math.ceil(Math.max(ax, bx, cx))), c = Math.max(0, Math.floor(Math.min(az, bz, cz))), d = Math.min(h - 1, Math.ceil(Math.max(az, bz, cz)));
    // What lies on something else adds nothing: stitches, buckles, ropes.
    let bare = false;
    for (let z = c; z <= d && !bare; z++) for (let x = a; x <= b; x++) if (!on[z * w + x]) { bare = true; break; }
    if (!bare) continue;
    // A square counts when its middle lies in the triangle or just beside it: thin things must not fall through the grid.
    const near = (u, v) => -0.35 * Math.hypot(u, v), n0 = near(bx - ax, bz - az), n1 = near(cx - bx, cz - bz), n2 = near(ax - cx, az - cz);
    for (let z = c; z <= d; z++) for (let x = a; x <= b; x++) {
      const u = x + 0.5, v = z + 0.5;
      if (((bx - ax) * (v - az) - (bz - az) * (u - ax)) * s >= n0 && ((cx - bx) * (v - bz) - (cz - bz) * (u - bx)) * s >= n1 && ((ax - cx) * (v - cz) - (az - cz) * (u - cx)) * s >= n2) on[z * w + x] = 1;
    }
  }
  const m = { on, w, h, x0, z0, cell };
  return more > 0 ? grow(m, more / cell) : m;
}
// Everything nearer than r squares belongs to it as well.
function grow(m, r) {
  const out = new Uint8Array(m.on), n = Math.ceil(r), disc = [];
  for (let z = -n; z <= n; z++) for (let x = -n; x <= n; x++) if (x * x + z * z <= r * r) disc.push([x, z]);
  for (let z = 0; z < m.h; z++) for (let x = 0; x < m.w; x++) {
    if (!m.on[z * m.w + x]) continue;
    // Only from the border on: inside there is nothing to add.
    if (x && z && x < m.w - 1 && z < m.h - 1 && m.on[z * m.w + x - 1] && m.on[z * m.w + x + 1] && m.on[(z - 1) * m.w + x] && m.on[(z + 1) * m.w + x]) continue;
    for (const [a, b] of disc) { const u = x + a, v = z + b; if (u >= 0 && v >= 0 && u < m.w && v < m.h) out[v * m.w + u] = 1; }
  }
  return { ...m, on: out };
}
// Does this point belong to it?
export const covers = (m, x, z) => { const u = Math.floor((x - m.x0) / m.cell), v = Math.floor((z - m.z0) / m.cell); return u >= 0 && v >= 0 && u < m.w && v < m.h && !!m.on[v * m.w + u]; };

// The lines around it: closed rings of points [x, z], long ones first, soft at the corners. holes: those around its holes too.
export function rings(m, holes = false) {
  const { on, w, h } = m, at = (x, z) => x >= 0 && z >= 0 && x < w && z < h && on[z * w + x], next = new Map(), key = (x, z) => z * (w + 1) + x, out = [];
  const add = (a, b, c, d) => { const k = key(a, b); if (next.has(k)) next.get(k).push([c, d]); else next.set(k, [[c, d]]); };
  // Every border goes around with the thing on its right.
  for (let z = 0; z < h; z++) for (let x = 0; x < w; x++) {
    if (!at(x, z)) continue;
    if (!at(x, z - 1)) add(x, z, x + 1, z);
    if (!at(x + 1, z)) add(x + 1, z, x + 1, z + 1);
    if (!at(x, z + 1)) add(x + 1, z + 1, x, z + 1);
    if (!at(x - 1, z)) add(x, z + 1, x, z);
  }
  while (next.size) {
    const [first] = next.keys(), ring = [];
    for (let k = first; next.has(k); ) { const list = next.get(k), p = list.pop(); if (!list.length) next.delete(k); ring.push(p); k = key(...p); }
    if (ring.length < 8) continue;
    const size = ring.reduce((a, [x, z], i) => { const [u, v] = ring[(i + 1) % ring.length]; return a + x * v - u * z; }, 0) / 2;
    if (size < 0 && !holes) continue;
    out.push(soft(even(thin(soft(ring, 2), 0.42), 3), 1).map(([x, z]) => [m.x0 + x * m.cell, m.z0 + z * m.cell]));
  }
  return out.sort((a, b) => b.length - a.length);
}
// Each point in the middle between its neighbours: the steps of the grid are gone.
const soft = (l, times) => { for (; times > 0; times--) l = l.map(([x, z], i) => { const a = l[(i || l.length) - 1], b = l[(i + 1) % l.length]; return [(a[0] + 2 * x + b[0]) / 4, (a[1] + 2 * z + b[1]) / 4]; }); return l; };
// Leaves out the points that lie on a straight line anyway. Halves first, or a ring would have no two ends.
function thin(l, off) {
  const cut = (a, b) => {
    let far = 0, at = 0;
    const [x, z] = l[a], u = l[b][0] - x, v = l[b][1] - z, n = Math.hypot(u, v) || 1;
    for (let i = a + 1; i < b; i++) { const d = Math.abs((l[i][0] - x) * v - (l[i][1] - z) * u) / n; if (d > far) { far = d; at = i; } }
    return far > off ? [...cut(a, at), ...cut(at, b)] : [l[a]];
  };
  if (l.length < 6) return l;
  const mid = l.length >> 1;
  return [...cut(0, mid), ...cut(mid, l.length - 1), l.at(-1)];
}
// Long sides get points in between again, or a corner would be cut off as far as the next one.
const even = (l, step) => l.flatMap((p, i) => { const q = l[(i + 1) % l.length], n = Math.max(1, Math.round(Math.hypot(q[0] - p[0], q[1] - p[1]) / step)); return Array.from({ length: n }, (_, j) => [p[0] + ((q[0] - p[0]) * j) / n, p[1] + ((q[1] - p[1]) * j) / n]); });
// How long a ring is.
export const long = (l) => l.reduce((a, [x, z], i) => { const [u, v] = l[(i + 1) % l.length]; return a + Math.hypot(u - x, v - z); }, 0);
// A flat band along the rings, y above the ground: positions, and for every corner how far along it is (from 0 to 1 and in its
// own length) and on which side of the line.
export function band(list, wide, y = 0) {
  const pos = [], at = [], idx = [];
  for (const l of list) {
    const all = long(l), n = l.length, first = pos.length / 3;
    let far = 0;
    for (let i = 0; i <= n; i++) {
      const p = l[i % n], a = l[(i + n - 1) % n], b = l[(i + 1) % n], u = b[0] - a[0], v = b[1] - a[1], d = Math.hypot(u, v) || 1, x = (-v / d) * wide * 0.5, z = (u / d) * wide * 0.5;
      pos.push(p[0] + x, y, p[1] + z, p[0] - x, y, p[1] - z);
      at.push(far / all, far, 1, far / all, far, -1);
      if (i < n) { const k = first + i * 2; idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); far += Math.hypot(b[0] - p[0], b[1] - p[1]); }
    }
  }
  return { pos, at, idx };
}
