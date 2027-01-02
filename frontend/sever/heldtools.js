// What he fights and works with, as he holds it and as it lies about in the world: each of them is drawn in a file of its own, see blades.js. What he holds while he builds is in handtools.js.
// And what is left of the brush they once had: large flat facets, each of one clean colour. The beasts and what he carries on his back are still made with it, see beasts3d.js and gearup.js.
// Every handle points up, along y, the hand lies at the origin, what is sharp looks to +z.
import * as T from "three";
import { running } from "./saw.js";
import { blade, isBlade, portrait } from "./blades.js";

const { PI: P, cos, hypot, max, min, sin } = Math;

// ---------- facets ----------
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const middle = (l) => [0, 1, 2].map((c) => l.reduce((s, p) => s + p[c], 0) / l.length), ink = new T.Color();
class Cage {
  at = []; to = []; tint = []; tri = [];
  // One flat facet. tone: how bright every corner of it is, so a corner where two things meet can be a little darker.
  facet(pts, hex, out, tone) {
    let n = pts.length > 3 ? cross(sub(pts[2], pts[0]), sub(pts[3], pts[1])) : cross(sub(pts[1], pts[0]), sub(pts[2], pts[0])), l = hypot(...n);
    if (l < 1e-9) return;
    const first = this.at.length / 3, turned = dot(n, sub(middle(pts), out)) < 0;
    n = n.map((v) => (turned ? -v : v) / l);
    ink.setHex(hex);
    for (const p of pts) { const k = tone ? tone(p) : 1; this.at.push(...p); this.to.push(...n); this.tint.push(ink.r * k, ink.g * k, ink.b * k); }
    for (let i = 2; i < pts.length; i++) this.tri.push(first, first + (turned ? i : i - 1), first + (turned ? i - 1 : i));
  }
  // Rings of corners one after the other, closed at both ends. hex: one colour or (row, corner) => colour, ends: the colours of both ends, null for
  // one that nobody sees, false for both.
  // Every field looks away from the line through the middles of its two rings: so a bent thing never turns inside out.
  body(rows, hex, { ends, tone, open = false } = {}) {
    const m = rows[0].length, of = typeof hex === "function" ? hex : () => hex, mid = rows.map(middle);
    for (let j = 0; j < rows.length - 1; j++) for (let i = 0; i < (open ? m - 1 : m); i++) {
      const k = (i + 1) % m, q = [rows[j][i], rows[j][k], rows[j + 1][k], rows[j + 1][i]].filter((p, a, l) => hypot(...sub(p, l[(a + 1) % l.length])) > 1e-6);
      if (q.length > 2) this.facet(q, of(j, i), [0, 1, 2].map((c) => (mid[j][c] + mid[j + 1][c]) / 2), tone);
    }
    if (!open && ends !== false) [[0, 1], [rows.length - 1, rows.length - 2]].forEach(([a, b], e) => { const r = rows[a], own = ends?.[e]; if (own !== null && r.some((p) => hypot(...sub(p, r[0])) > 1e-6)) this.facet(r, own ?? of(e ? rows.length - 2 : 0, 0), mid[b], tone); });
    return this;
  }
}
// A ring around the handle: how high, how thick across and to the front, where its middle is, how far it leans to the front.
const ring = (n, [y, rx, rz = rx, z = 0, lean = 0], x = 0) => Array.from({ length: n }, (_, i) => { const a = ((i + 0.5) / n) * 2 * P, c = cos(a), s = sin(a); return [x + s * rx, y + c * lean, z + c * rz]; });
const stem = (n, list, x) => list.map((v) => ring(n, v, x));
// A ring around a line that bends in the plane of the blade: [y, z, half across, half in the plane].
const bent = (n, line, x = 0) => line.map(([y, z, w, h], i) => { const a = line[max(0, i - 1)], b = line[min(line.length - 1, i + 1)], l = hypot(b[0] - a[0], b[1] - a[1]) || 1, u = (b[0] - a[0]) / l, v = (b[1] - a[1]) / l; return Array.from({ length: n }, (_, k) => { const t = ((k + 0.5) / n) * 2 * P, c = cos(t) / cos(P / n), s = sin(t) / cos(P / n); return [x + s * w, y - v * c * h, z + u * c * h]; }); });
export { Cage, bent, stem };

// ---------- in his hand ----------
// As item() gives them: mesh(where) hangs a new one there. picture: for a small one of it. The chain of the saw has a picture of its own that runs, see saw.js.
export function tool(k, picture = false) {
  const own = (picture ? portrait : blade)(k);
  return k !== "chainsaw" ? own : { mesh(at) { const g = new T.Group(); own.mesh(g); g.add(running()); at?.add(g); return g; } };
}
export const isTool = isBlade;
