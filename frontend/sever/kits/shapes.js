// Shapes and steps that more than one kit needs: smooth lines, rings around them, cut ends, ground edges, a flash of light, and what
// happens once and never again. They are drawn with the brush of gunparts.js, see kits.js.
const P = Math.PI, { sin, cos, min, max, floor, hypot } = Math, PALE = 0xf0d6a2;
export const mix = (a, b, u) => a + (b - a) * u, span = (v, a, b) => max(0, min(1, (v - a) / (b - a))), hard = (u) => u * u, out = (u) => 1 - (1 - u) ** 3;
// A die that always falls the same way: a thing never changes its face.
export const die = (n) => { const v = sin(n * 91.7 + 3.1) * 43758.5453; return v - floor(v); };

// ---------- shapes ----------
// A smooth line through some points, every number of them is carried along: one place on it, from 0 to 1, and n + 1 of them.
export const place = (pts, t) => { const v = t * (pts.length - 1), k = max(0, min(pts.length - 2, floor(v))), u = v - k, [a, b, c, d] = [-1, 0, 1, 2].map((q) => pts[max(0, min(pts.length - 1, k + q))]); return b.map((_, j) => 0.5 * (2 * b[j] + (c[j] - a[j]) * u + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * u * u + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * u ** 3)); };
export const smooth = (pts, n) => Array.from({ length: n + 1 }, (_, i) => place(pts, i / n));
// Where such a line is at a point along the handle.
export const on = (line, a) => { let i = 1; while (i < line.length - 1 && line[i][0] < a) i++; const p = line[i - 1], q = line[i], u = span(a, p[0], q[0]); return p.map((c, k) => mix(c, q[k], u)); };
// Rings around a line of [along, down, how wide, how high]. They begin underneath, nobody sees where they close. cut: how far its ends
// lean, so that one looks onto the pale wood from above: everything that would stand out over the cut lies on it. turn: how far the rings are
// turned, so that a bar with six sides lies on one of them.
export const rings = (line, n = 12, { lump, cut, turn = 0 } = {}) => line.map(([a, b, r, h = r], i) => {
  const m = line.length - 1, p = line[max(0, i - 1)], q = line[min(m, i + 1)], l = hypot(q[0] - p[0], q[1] - p[1]) || 1, c = (q[0] - p[0]) / l, s = (q[1] - p[1]) / l;
  return Array.from({ length: n + 1 }, (_, j) => { const w = P * 1.5 - (2 * P * (j % n)) / n + turn, k = lump ? lump(i, j % n, a, w) : 1, u = cos(w) * r * k, up = sin(w) * h * k; return [cut ? max(line[0][0] + cut[0] * (up + h), min(line[m][0] - cut[1] * (up + h), i === 0 ? -9 : i === m ? 9 : a - s * u)) : a - s * u, b + c * u, up]; });
});
// The cut end of a stick with its year rings and the dark rim of the bark. The right one looks away from the lamp: it is painted
// warmer and brighter, or it would have the colour of the cloth.
export function cap(o, ring, left) {
  const mid = [0, 1, 2].map((c) => ring.slice(1).reduce((a, p) => a + p[c], 0) / (ring.length - 1)), rows = [0, 0.3, 0.36, 0.6, 0.66, 0.88, 1].map((q) => ring.map((p) => p.map((c, k) => mid[k] + (c - mid[k]) * q))), light = [1.06, 0.98, 0.72, 0.96, 0.7, 0.95, 0.4];
  return o.skin("plain", left ? PALE : 0xf6b466, left ? rows : rows.reverse(), { tone: (i) => (left ? light[i] : light[6 - i] * 1.7), worn: 0, fade: 0.1 });
}
export function stick(o, kind, hex, line, { n, lump, cut, ends = [1, 1], ...more } = {}) { const r = rings(line, n, { lump, cut }); o.skin(kind, hex, r, more); ends.forEach((yes, i) => yes && cap(o, i ? r.at(-1) : r[0], !i)); return o; }
// How bright ground stone is, from its edge, 0, to where the grinding ends, 1.
export const sheen = (v) => mix(1.2, 0.34, v ** 0.8);
// The light that flashes on something sharp: a star, only there for a moment.
export function star(o, name, a, b, up, big = 1) { const g = o.own(name, [a, b, -up]); for (const [w, l] of [[0, 0.075], [P / 2, 0.05], [P / 4, 0.022], [-P / 4, 0.022]]) g.mark(0xffffff, [[-1, 0], [0, -0.055], [1, 0], [0, 0.055]].map(([p, q]) => [a + (p * cos(w) - q * sin(w)) * l * big, b + (p * sin(w) + q * cos(w)) * l * big]), 0, { kind: "glow", x: -up, both: false }); return o; }
export const flash = (c, name, sec = 0.26, big = 1.2, at = c) => { const g = at.own(name); gone(at, name, false); c.move(sec, (v) => { c.grow(g, big * sin(P * v) ** 0.7); c.spin(g, v * 0.9); }, () => c.grow(g, 0)); };

// ---------- iron that can still be shaped ----------
// A few skins over closed rings of corners [along, down, up], three corners after the other, as net() takes them. at: which skin, which
// ring and which corner of it every one of them is.
export function flesh(skins) {
  const n = skins.reduce((s, r) => s + (r.length - 1) * (r[0].length - 1) * 6, 0), pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), at = new Int16Array(n * 3);
  let e = 0;
  skins.forEach((rows, k) => {
    const R = rows.length - 1, C = rows[0].length - 1, sum = new Float32Array((R + 1) * C * 3), spot = (i, j) => (i * C + (j % C)) * 3;
    for (let i = 0; i < R; i++) for (let j = 0; j < C; j++) {
      const a = rows[i][j], b = rows[i][j + 1], c = rows[i + 1][j + 1], d = rows[i + 1][j], ux = a[2] - c[2], uy = c[0] - a[0], uz = c[1] - a[1], vx = b[2] - d[2], vy = d[0] - b[0], vz = d[1] - b[1], x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx;
      for (const q of [spot(i, j), spot(i, j + 1), spot(i + 1, j + 1), spot(i + 1, j)]) { sum[q] += x; sum[q + 1] += y; sum[q + 2] += z; }
    }
    for (let q = 0; q < sum.length; q += 3) { const l = hypot(sum[q], sum[q + 1], sum[q + 2]) || 1; sum[q] /= l; sum[q + 1] /= l; sum[q + 2] /= l; }
    for (let i = 0; i < R; i++) for (let j = 0; j < C; j++) for (const [p, q] of [[i, j], [i, j + 1], [i + 1, j + 1], [i, j], [i + 1, j + 1], [i + 1, j]]) { const v = rows[p][q], m = spot(p, q); pos[e] = -v[2]; pos[e + 1] = v[0]; pos[e + 2] = v[1]; nor[e] = sum[m]; nor[e + 1] = sum[m + 1]; nor[e + 2] = sum[m + 2]; at[e] = k; at[e + 1] = p; at[e + 2] = q; e += 3; }
  });
  return { pos, nor, at };
}
// hue(skin, ring, corner, how much it looks up): the red, green and blue it has there.
export const clay = (o, kind, skins, hue) => { const f = flesh(skins); return o.net(kind, 0xffffff, f, { ink: (c, a, b, x, i) => c.setRGB(...hue(f.at[i * 3], f.at[i * 3 + 1], f.at[i * 3 + 2], -f.nor[i * 3])) }); };
// Other rings in the same skin: his blow has made a blade out of a bar. The group has to be drawn around [0, 0].
export function knead(g, skins, hue) {
  let m = null;
  g.traverse((o) => { if (o.isMesh) m = o; });
  if (!m) return;
  const f = flesh(skins), { position: p, normal: n, color: c } = m.geometry.attributes;
  p.array.set(f.pos); n.array.set(f.nor);
  for (let i = 0; i < p.count; i++) c.array.set(hue(f.at[i * 3], f.at[i * 3 + 1], f.at[i * 3 + 2], -f.nor[i * 3]), i * 3);
  p.needsUpdate = n.needsUpdate = c.needsUpdate = true;
}

// ---------- what happens ----------
// So much of a thing is done: something happens once, and never when a saved game is laid out.
export const beat = (c, key, yes, fn) => { if (yes && !c[key] && c.live) fn(); c[key] = yes; };
// The movement is done and everything that follows by itself is on its way: nobody disturbs it.
export const ends = (c, u) => { const on = c.live && u >= 1 && c.end; c.end = u >= 1; return on; };
// A group that is only there until his hand has taken it away. c: this part or another one, see part() in gestures.js.
export const gone = (c, name, yes) => { (c.q.gone ??= {})[name] = yes; c.own(name).visible = !yes; };
