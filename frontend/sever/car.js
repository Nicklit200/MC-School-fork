// «Гром»: the old two-door beside which the hero wakes up. Long bonnet, short tail, wide shoulders over the rear wheels, a
// dark grille with four round lamps set back in it. A drawing of its own, no maker's sign is on it. The same drawing serves
// from the wreck in the grass to the day when it runs again: `rust` goes from 1 to 0, `kit` hangs the armour on it.
// Seen from the middle of the car on the ground: +z is the nose, +x the side of the driver.
import * as T from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { apart, rand } from "./dice.js";
import { around, facesOf, plainer, slim, spare, swell } from "./spare.js";

const { sin, cos, abs, min, max, hypot, sqrt, exp, sign, floor, PI: P } = Math, E = P / 2;
const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v), mix = (a, b, t) => a + (b - a) * t, ease = (t) => { t = clamp(t); return t * t * (3 - 2 * t); };
const wob = (n) => (rand() - 0.5) * 2 * n;

// ---------- its measures ----------
// Half as wide and half as long as the ground it takes.
export const HALF = [0.98, 2.5];
export const AXLE = { front: 1.5, rear: -1.36, y: 0.345, x: 0.815 };
// Where the driver sits, the hinge of his door, and the hinge of the boot.
export const SEAT = [0.36, 0.36, -0.3], HINGE = [0.875, 0, 0.7], LID = [0, 0.972, -1.6];
// The middle of the thin wheel in his hands.
export const WHEEL = [0.36, 0.86, 0.15];
const D0 = -0.58, D1 = HINGE[2], NOSE = 2.46, TAIL = -2.42, ARCH = 0.425;
// What lies in the boot: the floor of the tub and its middle.
export const TUB = [0, 0.56, -1.98];

// A soft line through points.
const curve = (pts) => (z) => {
  let i = 1;
  while (i < pts.length - 1 && z > pts[i][0]) i++;
  const a = pts[i - 1], b = pts[i], h = b[0] - a[0], t = clamp((z - a[0]) / h), t2 = t * t, t3 = t2 * t;
  const m = (j) => { const p = pts[j - 1] || pts[j], q = pts[j + 1] || pts[j]; return (q[1] - p[1]) / (q[0] - p[0] || 1); };
  return (2 * t3 - 3 * t2 + 1) * a[1] + (t3 - 2 * t2 + t) * h * m(i - 1) + (3 * t2 - 2 * t3) * b[1] + (t3 - t2) * h * m(i);
};
// Half its width, its shoulder, the line that runs along its flank, and its lower edge.
const WIDE = curve([[TAIL, 0.87], [-2.33, 0.91], [-2.1, 0.94], [-1.75, 0.97], [-1.36, 0.992], [-0.95, 0.965], [-0.5, 0.922], [0, 0.9], [0.5, 0.908], [1, 0.934], [1.5, 0.955], [1.95, 0.945], [2.25, 0.92], [2.38, 0.9], [NOSE, 0.86]]);
const EDGE = curve([[TAIL, 0.905], [-2.1, 0.945], [-1.75, 0.974], [-1.36, 0.988], [-0.95, 0.965], [-0.5, 0.915], [0, 0.885], [0.5, 0.882], [1, 0.89], [1.5, 0.902], [1.95, 0.892], [2.25, 0.868], [NOSE, 0.84]]);
const LINE = curve([[TAIL, 0.73], [-1.9, 0.745], [-1.36, 0.752], [-0.9, 0.715], [-0.4, 0.675], [0.2, 0.658], [0.9, 0.664], [1.5, 0.686], [2, 0.69], [NOSE, 0.68]]);
const SILL = curve([[TAIL, 0.44], [-2.1, 0.37], [-1.85, 0.29], [-1, 0.235], [0, 0.23], [1, 0.235], [2, 0.27], [2.3, 0.33], [NOSE, 0.41]]);
const ROUND = 0.05;
const arch = (z) => { const d = min(abs(z - AXLE.front), abs(z - AXLE.rear)); return d < ARCH ? AXLE.y + sqrt(ARCH * ARCH - d * d) : -1; };
// How far the flank reaches out at this height, with a lip around the wheels.
function flank(z, y) {
  const w = WIDE(z), c = LINE(z), e = EDGE(z) - ROUND, r = min(hypot(z - AXLE.front, y - AXLE.y), hypot(z - AXLE.rear, y - AXLE.y)) - ARCH, far = z < 0 ? 0.034 : 0.026;
  const x = y < c ? w - 0.11 * clamp((c - 0.07 - y) / 0.38) ** 1.7 : w - 0.062 * clamp((y - c) / (e - c)) ** 0.62;
  return x + (r > -0.02 && y > 0.3 ? far * exp(-((max(0, r) / 0.075) ** 2)) : 0);
}
const brim = (z) => flank(z, EDGE(z) - ROUND) - ROUND * 0.9;
// The bonnet: a raised middle between two valleys, higher again over the wheels.
const deck = (x, z) => { const w = brim(z), u = clamp(abs(x) / w), mid = 1 - ease((abs(x) - 0.36) / 0.09); return EDGE(z) + 0.016 * (1 - u * u) - 0.02 * exp(-(((abs(x) - w + 0.17) / 0.09) ** 2)) + (z > 0 ? 0.03 * mid * ease((NOSE + 0.1 - z) / 0.7) : 0.012 * (1 - u ** 4) + 0.045 * ease((-2.16 - z) / 0.17)); };
// The nose and the tail seen from above: a soft arrow.
const FORE = NOSE - 0.075, BACK = TAIL + 0.07;
const front = (x) => { const u = abs(x) / 0.89; return NOSE - 0.028 * u * u - 0.047 * u ** 8; }, rear = (x) => { const u = abs(x) / 0.9; return TAIL + 0.025 * u * u + 0.045 * u ** 8; };
// From flank to flank at this height.
const span = (z, y, n) => { const w = flank(z, y); return Array.from({ length: n + 1 }, (_, i) => mix(-w, w, i / n)); };

// ---------- surfaces ----------
const pos = [], up3 = new T.Vector3(0, 1, 0), v1 = new T.Vector3(), v2 = new T.Vector3(), q1 = new T.Quaternion(), m4 = new T.Matrix4(), eul = new T.Euler(), hue = new T.Color();
// In the yard it is seen from far away, and nobody misses a row that bends by less than a centimetre: so few of them are left of a skin there. Which ones, see skin().
const SLACK = 0.011;
function lines(rows) {
  const pick = (n, m, at) => {
    const keep = new Set([0, n - 1]), go = (a, b) => {
      let far = SLACK, k = -1;
      for (let r = a + 1; r < b; r++) for (let c = 0; c < m; c++) { const p = at(a, c), q = at(b, c), o = at(r, c), dx = q[0] - p[0], dy = q[1] - p[1], dz = q[2] - p[2], ex = o[0] - p[0], ey = o[1] - p[1], ez = o[2] - p[2], l = dx * dx + dy * dy + dz * dz, u = l > 1e-12 ? clamp((ex * dx + ey * dy + ez * dz) / l) : 0, d = hypot(ex - u * dx, ey - u * dy, ez - u * dz); if (d > far) { far = d; k = r; } }
      if (k > 0) { keep.add(k); go(a, k); go(k, b); }
    };
    go(0, n - 1);
    return [...keep].sort((a, b) => a - b);
  };
  return [pick(rows.length, rows[0].length, (r, c) => rows[r][c]), pick(rows[0].length, rows.length, (r, c) => rows[c][r])];
}
// A skin over rows of points, bent softly everywhere. The rows are given so that its outside looks at whoever sees row after
// row from below and the points from left to right. turn: the other way round. whole: with every row, also from far away. from: in the
// skin, which of the points that were given every one of its own is.
function skin(rows, turn = false, whole = false) {
  let from = null;
  if (spare() && !whole && rows.length * rows[0].length > 4) { const [down, across] = lines(rows), n = rows[0].length; if (down.length < rows.length || across.length < n) { from = down.flatMap((j) => across.map((i) => j * n + i)); rows = down.map((j) => across.map((i) => rows[j][i])); } }
  pos.length = 0;
  const n = rows[0].length, idx = [];
  for (const row of rows) for (const p of row) pos.push(p[0], p[1], p[2]);
  for (let j = 0; j < rows.length - 1; j++) for (let i = 0; i < n - 1; i++) {
    const a = j * n + i, b = a + 1, c = a + n, d = c + 1;
    if (turn) idx.push(a, c, b, b, c, d); else idx.push(a, b, c, b, d, c);
  }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(pos.slice(), 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  g.userData.from = from;
  return g;
}
const seq = (n, f) => Array.from({ length: n + 1 }, (_, i) => f(i / n, i));
// A band along a path on the ground plan: [x, z] points, profile: [out, y] points from below to the top.
function band(path, profile) {
  const out = path.map((p, i) => { const a = path[max(0, i - 1)], b = path[min(path.length - 1, i + 1)], l = hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[1] - a[1]) / l, -(b[0] - a[0]) / l]; });
  return skin(profile.map(([o, y]) => path.map((p, i) => [p[0] + out[i][0] * o, y, p[1] + out[i][1] * o])));
}
// A tube through points in space.
function tube(pts, r, n = 5) {
  const list = [], few = spare();
  // From far away: as many bends as one sees, as many sides as it is thick, and no lids.
  if (few) { pts = lines(pts.map((p) => [p]))[0].map((i) => pts[i]); n = min(n, around(r)); r *= n < 5 ? 1.12 : 1; }
  for (let i = 1; i < pts.length; i++) {
    v1.set(...pts[i - 1]); v2.set(...pts[i]);
    const l = v1.distanceTo(v2), g = new T.CylinderGeometry(r, r, l + r * 0.5, n, 1, few);
    q1.setFromUnitVectors(up3, v2.clone().sub(v1).normalize());
    list.push(g.applyMatrix4(m4.compose(v1.add(v2).multiplyScalar(0.5), q1, new T.Vector3(1, 1, 1))));
  }
  return join(list);
}
// Everything that is joined has the same attributes and an index.
function plainly(g) {
  if (!g.index) g.setIndex([...Array(g.attributes.position.count).keys()]);
  for (const k of Object.keys(g.attributes)) if (!["position", "normal"].includes(k)) g.deleteAttribute(k);
  return g;
}
const join = (list) => { const g = mergeGeometries(list.map(plainly)); list.forEach((o) => o.dispose()); return g; };
const soft = (w, h, d, r = 0.03, n = 1) => (spare() ? new T.BoxGeometry(w, h, d) : new RoundedBoxGeometry(w, h, d, n, min(r, w * 0.48, h * 0.48, d * 0.48)));
// The same with sharp edges, where nobody gets near it.
const plain = (w, h, d) => new T.BoxGeometry(w, h, d);
const rod = (r, h, n = 10, top = r) => new T.CylinderGeometry(top, r, h, n);
const turnOf = (pts, n = 18) => { if (spare()) { const few = min(n, around(max(...pts.map(([r]) => r)))), f = swell(few, n); pts = plainer(pts, 0.007).map(([r, y]) => [r * f, y]); n = few; } return new T.LatheGeometry(pts.map(([r, y]) => new T.Vector2(r, y)), n); };

// ---------- paint and rust ----------
// One picture for all of the painted metal: the car from above, its left side, its right one. So many points to a metre.
const N = 1024, K = N / 5.2, TOP = 4, LEFT = 414, RIGHT = 660, ENDS = 904;
const X = (z) => (z + 2.6) * K, above = (x) => TOP + (x + 1.02) * K, beside = (y, s) => (s > 0 ? LEFT : RIGHT) + (1.36 - y) * K;
// Nose and tail look forwards and backwards: a strip of their own, the nose at its beginning, the tail behind it.
const AFT = 430, end = (y) => ENDS + 2 + (0.91 - clamp(y, 0.32, 0.9)) * K;
const ORANGE = 0x9c3509, INK = "#121010";
// Soft noise that is the same in every game.
const lattice = Float32Array.from({ length: 4096 }, (_, i) => { const v = sin(i * 127.1 + 311.7) * 43758.5453; return v - floor(v); });
function noise(x, y) {
  const i = floor(x), j = floor(y), u = x - i, v = y - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v), at = (p, q) => lattice[((p * 57 + q * 131) & 4095)];
  return mix(mix(at(i, j), at(i + 1, j), a), mix(at(i, j + 1), at(i + 1, j + 1), a), b);
}
const cloud = (x, y) => noise(x, y) * 0.5 + noise(x * 2.1 + 7, y * 2.1 + 3) * 0.27 + noise(x * 4.3 + 1, y * 4.3 + 9) * 0.15 + noise(x * 8.9, y * 8.9) * 0.08;
// Where it began to rust: [z, x or y, how far, how much]. The rest is at every edge.
const SPOTS = { top: [[-0.52, 0.46, 0.34, 0.5], [2.12, -0.6, 0.4, 0.5], [1.05, 0.72, 0.26, 0.4], [-2.1, -0.5, 0.36, 0.46], [-1.5, 0.66, 0.28, 0.44], [1.75, 0.34, 0.2, 0.3]], left: [[2.12, 0.66, 0.32, 0.46], [-0.35, 0.3, 0.36, 0.42], [-2, 0.6, 0.32, 0.42], [0.95, 0.38, 0.26, 0.36], [-1.2, 1.04, 0.26, 0.36]], right: [[1.9, 0.5, 0.4, 0.42], [0.2, 0.4, 0.5, 0.36], [-2, 0.6, 0.4, 0.36]] };
function canvas(w, h = w) { const c = document.createElement("canvas"); c.width = w; c.height = h; return [c, c.getContext("2d", { willReadFrequently: true })]; }

// The bolt along its flank: from the front wheel back over the door, and up over the rear one.
const BOLT = [[1.12, 0.615], [-0.5, 0.63], [-0.42, 0.7], [-0.98, 0.785], [-0.9, 0.835], [-1.86, 0.93], [-1.22, 0.815], [-1.3, 0.765], [-0.72, 0.7], [-0.82, 0.585], [1.12, 0.575]];
function drawPaint(c, { hex, rust, ink }) {
  const base = hue.setHex(hex).getHSL({}), tint = (l, s = 0) => "#" + new T.Color().setHSL(base.h, clamp(base.s + s), clamp(base.l + l)).getHexString();
  c.fillStyle = tint(0);
  c.fillRect(0, 0, N, N);
  // What years of sun make of it: paler on top, uneven everywhere.
  if (rust) {
    c.fillStyle = "rgba(186,112,62," + 0.16 * rust + ")";
    c.fillRect(0, TOP, N, 402);
    for (let i = 0; i < 60; i++) {
      const x = rand() * N, y = rand() * 940, r = 30 + rand() * 90, g = c.createRadialGradient(x, y, 0, x, y, r), pale = i % 3;
      g.addColorStop(0, pale ? "rgba(196,120,72," + 0.2 * rust + ")" : "rgba(70,24,8," + 0.24 * rust + ")");
      g.addColorStop(1, pale ? "rgba(196,120,72,0)" : "rgba(70,24,8,0)");
      c.fillStyle = g;
      c.fillRect(x - r, y - r, r * 2, r * 2);
    }
  }
  // Two broad stripes from the nose to the tail, each with a thin one beside it.
  c.fillStyle = ink;
  for (const s of [-1, 1]) {
    c.fillRect(0, above(s > 0 ? 0.055 : -0.285), N, 0.23 * K);
    c.fillRect(0, above(s > 0 ? 0.31 : -0.327), N, 0.017 * K);
  }
  // The bolt on both flanks.
  for (const s of [1, -1]) {
    const line = (grow, fill) => { c.beginPath(); BOLT.forEach(([z, y], i) => c[i ? "lineTo" : "moveTo"](X(z), beside(y, s))); c.closePath(); c.fillStyle = fill; c.strokeStyle = fill; c.lineWidth = grow; c.lineJoin = "miter"; if (grow) c.stroke(); else c.fill(); };
    line(0, ink);
  }
  // Seams: bonnet, boot, doors, wings.
  c.strokeStyle = "rgba(20,10,6,.85)";
  c.lineWidth = 2.2;
  const seam = (...pts) => { c.beginPath(); pts.forEach(([a, b], i) => c[i ? "lineTo" : "moveTo"](a, b)); c.stroke(); };
  for (const s of [-1, 1]) {
    seam([X(0.84), above(s * 0.74)], [X(1.6), above(s * 0.775)], [X(2.37), above(s * 0.74)]);
    seam([X(0.7), above(s * 0.95)], [X(0.7), above(s * 0.78)]);
    
  }
  seam([X(0.84), above(-0.74)], [X(0.8), above(0)], [X(0.84), above(0.74)]);
  seam([X(2.385), above(-0.74)], [X(2.41), above(0)], [X(2.385), above(0.74)]);
  seam([X(LID[2]), above(-0.68)], [X(LID[2]), above(0.68)]);
  for (const s of [1, -1]) {
    seam([X(D1), beside(0.9, s)], [X(D1), beside(0.27, s)], [X(D0), beside(0.27, s)], [X(D0), beside(0.95, s)]);
    seam([X(D1 + 0.02), beside(0.27, s)], [X(1.06), beside(0.27, s)]);
    // A shadow under the line of the flank, a pale edge on it.
    for (const [d, w, col] of [[0.012, 5, "rgba(40,12,4,.30)"], [-0.006, 2, "rgba(255,206,160,.28)"]]) { c.strokeStyle = col; c.lineWidth = w; c.beginPath(); for (let z = -2.4; z < 2.45; z += 0.05) c[z > -2.4 ? "lineTo" : "moveTo"](X(z), beside(LINE(z) - d, s)); c.stroke(); }
    c.strokeStyle = "rgba(20,10,6,.85)";
    c.lineWidth = 2.2;
  }
}
// Rust, dust and mud over it, point by point in half the size, and beside it a map of how dull every point is.
function weather(c, gloss, { rust }) {
  const H = N / 2, [mask, m] = canvas(H), img = m.createImageData(H, H), dull = gloss.createImageData(H, H), px = img.data, dl = dull.data;
  // A soft hill: how much is left of it at this distance, by the square of the distance.
  const hill = (q, r) => { const v = q / (r * r); return v > 6 ? 0 : exp(-v); }, near = (d, r) => hill(d * d, r);
  for (let j = 0; j < H; j++) {
    const row = j * 2 + 1, part = row < LEFT - 4 ? "top" : row < RIGHT - 4 ? "left" : row < ENDS - 2 ? "right" : "ends", spots = SPOTS[part] || [], shift = part === "right" ? 90 : part === "left" ? 60 : 30;
    const t = part === "top" ? (row - TOP) / K - 1.02 : part === "ends" ? 0.92 - (row - ENDS) / K : 1.36 - (row - (part === "left" ? LEFT : RIGHT)) / K;
    // What depends on the height or the side alone is the same for the whole row.
    const x = abs(t), low = clamp((0.5 - t) / 0.26), sky = clamp((t - 0.7) * 3), rowOn = part === "top" ? 0.1 * near(x - 0.92, 0.05) : part === "ends" ? 0.3 * near(t - 0.32, 0.08) + 0.16 * near(t - 0.62, 0.05) : 0.42 * near(t - 0.24, 0.09) + 0.16 * near(t - 0.93, 0.03), rim = near(x - 0.78, 0.06), side = near(x - 0.74, 0.08);
    for (let i = 0; i < H; i++) {
      const o = (j * H + i) * 4, z = (i * 2 + 1) / K - 2.6;
      let R = 0, dust = 0, mud = 0;
      if (rust > 0.01) {
        let on = -0.99 + 0.36 * rust + rowOn;
        for (const [a, b, r, k] of spots) on += k * hill((z - a) * (z - a) + (t - b) * (t - b), r);
        if (part === "top") {
          on += 0.2 * near(z - 2.44, 0.12) + 0.12 * near(z + 2.42, 0.1) + (z > -1.6 && z < 0.86 ? 0.2 * rim : 0) + 0.22 * near(z - 0.8, 0.06) + 0.24 * near(z + 1.56, 0.07);
          dust = 0.5 + 0.35 * near(z - 0.82, 0.1) + 0.2 * near(z + 1.6, 0.12) + 0.2 * side;
        } else if (part === "ends") { dust = 0.3; mud = clamp((0.5 - t) / 0.2) * (0.3 + 0.7 * noise(z * 8, t * 9)); }
        else {
          const u = t - AXLE.y, a = z - AXLE.front, b = z - AXLE.rear, away = sqrt(min(a * a, b * b) + u * u) - ARCH;
          on += 0.3 * near(away, 0.05) + (t < 0.5 ? 0.2 * near(z - D1, 0.03) : 0);
          // Water has drawn it down from every spot.
          if (t < 0.62) on += 0.1 * noise(z * 26, 3) * noise(z * 9, 8);
          dust = 0.26 + 0.2 * sky;
          if (low) mud = low * (0.35 + 0.65 * noise(z * 7, t * 9));
        }
        // Most of it is clean: there the finer noise is not asked for.
        const n = on > -0.86 ? cloud(z * 5.2 + 40, t * 5.2 + shift) : 0;
        R = clamp((n + on - 0.1) / 0.17);
        dust *= (0.55 + 0.9 * noise(z * 3.1 + 5, t * 3.1)) * (0.6 + 0.4 * noise(z * 14, t * 14));
      }
      // From the edge of a spot to its middle: blistered paint, orange, brown, nearly black.
      const n2 = R ? noise(z * 34, t * 34) : 0.5, deep = R > 0.45 ? clamp((R - 0.45) * 1.8) * (0.5 + noise(z * 11 + 3, t * 11) * 0.7) : 0, D = clamp(dust * 0.46 * rust), M = clamp(mud * 0.7 * rust);
      let a = clamp(R * 2.2) * 0.96, r = mix(142, 50, deep) + n2 * 34, g = mix(72, 27, deep) + n2 * 20, b = mix(38, 18, deep) + n2 * 11;
      // Dust lies over all of it, less on the rust, and mud below.
      const d = D * (1 - a * 0.65), e = a * (1 - d), q = 1 - (1 - a) * (1 - d) || 1, w = 1 - (1 - q) * (1 - M) || 1, f = q * (1 - M);
      r = ((r * e + 168 * d) / q * f + 96 * M) / w; g = ((g * e + 136 * d) / q * f + 76 * M) / w; b = ((b * e + 98 * d) / q * f + 54 * M) / w; a = w;
      px[o] = r; px[o + 1] = g; px[o + 2] = b; px[o + 3] = a * 255;
      dl[o] = 128 + (R > 0.1 ? (n2 - 0.6) * 90 * R : 0); dl[o + 1] = 255 * clamp(mix(0.2, 0.46, rust) + R * 0.5 + D * 0.7 + M * 0.5, 0, 0.97); dl[o + 3] = 255;
    }
  }
  m.putImageData(img, 0, 0);
  gloss.putImageData(dull, 0, 0);
  c.imageSmoothingEnabled = true;
  c.imageSmoothingQuality = "high";
  if (rust > 0.01) c.drawImage(mask, 0, 0, N, N);
}
// What fell onto it: leaves and needles, scratches down to the metal.
function litter(c, { rust }) {
  if (rust < 0.35) return;
  for (let i = 0; i < 46 * rust; i++) {
    const s = i % 2 ? 1 : -1, z = -2.3 + rand() * 4.6, y = 0.35 + rand() * 0.5, l = 6 + rand() * 40;
    c.strokeStyle = rand() < 0.5 ? "rgba(226,214,200,.34)" : "rgba(50,20,10,.4)";
    c.lineWidth = 0.7 + rand();
    c.beginPath();
    c.moveTo(X(z), i % 3 ? beside(y, s) : above(wob(0.85)));
    c.lineTo(X(z) + l, (i % 3 ? beside(y, s) : c.canvas.height * 0) + wob(6) + (i % 3 ? 0 : above(wob(0.85))));
    if (i % 3) c.stroke();
  }
  const heap = [[0.82, 0, 0.7, 34], [-1.62, 0, 0.6, 22], [1.2, 0.55, 0.3, 10], [2, 0.3, 0.5, 9], [-0.3, 0, 0.5, 12], [-2, 0.3, 0.5, 9]];
  for (const [z, x, w, n] of heap) for (let i = 0; i < n * rust; i++) {
    const a = X(z + wob(z > 0.7 && z < 0.9 ? 0.05 : 0.22)), b = above(x + wob(w)), t = rand() * 6.3, l = 5 + rand() * 5;
    c.save();
    c.translate(a, b);
    c.rotate(t);
    if (i % 4 === 3) { c.strokeStyle = "#5a4424"; c.lineWidth = 1.2; c.beginPath(); c.moveTo(-l, 0); c.quadraticCurveTo(0, 2, l, 0); c.stroke(); }
    else { c.fillStyle = "rgba(20,10,4,.35)"; c.beginPath(); c.ellipse(1.5, 2, l * 0.8, l * 0.42, 0, 0, 7); c.fill(); c.fillStyle = ["#d99a34", "#b9682a", "#8e7a34", "#c8842e", "#a8552a"][i % 5]; c.beginPath(); c.moveTo(-l, 0); c.quadraticCurveTo(-l * 0.2, -l * 0.62, l, 0); c.quadraticCurveTo(-l * 0.2, l * 0.62, -l, 0); c.fill(); c.strokeStyle = "rgba(80,40,10,.5)"; c.lineWidth = 0.7; c.beginPath(); c.moveTo(-l, 0); c.lineTo(l, 0); c.stroke(); }
    c.restore();
  }
}

// ---------- glass ----------
// The windscreen in the upper half of its picture, cracked where something hit it, with the two arcs the wipers once
// kept clean; the other panes below it, only dusty.
function drawGlass(c, n, { rust, crack }) {
  c.clearRect(0, 0, n, n);
  const h = n / 2;
  const film = (y0, y1, k) => { for (let i = 0; i < 90; i++) { const x = rand() * n, y = y0 + rand() * (y1 - y0), r = 10 + rand() * 34, g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, "rgba(196,176,140," + k * (0.1 + rand() * 0.16) + ")"); g.addColorStop(1, "rgba(196,176,140,0)"); c.fillStyle = g; c.fillRect(x - r, max(y0, y - r), r * 2, min(y1, y + r) - max(y0, y - r)); } };
  if (rust > 0.05) {
    c.fillStyle = "rgba(150,132,100," + 0.13 * rust + ")";
    c.fillRect(0, 0, n, n);
    film(0, h, rust * 0.8);
    c.save();
    c.beginPath();
    c.rect(0, 0, n, h);
    c.clip();
    c.globalCompositeOperation = "destination-out";
    for (const x of [0.3, 0.72]) { c.fillStyle = "rgba(0,0,0,.72)"; c.beginPath(); c.arc(n * x, h * 1.06, h * 0.86, P * 1.12, P * 1.86); c.arc(n * x, h * 1.06, h * 0.3, P * 1.86, P * 1.12, true); c.fill(); }
    c.restore();
    const low = c.createLinearGradient(0, h, 0, n);
    low.addColorStop(0, "rgba(150,130,98," + 0.05 * rust + ")"); low.addColorStop(0.5, "rgba(150,130,98," + 0.1 * rust + ")"); low.addColorStop(1, "rgba(150,130,98," + 0.42 * rust + ")");
    c.fillStyle = low;
    c.fillRect(0, h, n, h);
    film(h, n, rust * 0.35);
  }
  if (!crack) return;
  // Rays from the point of the blow, rings between them: in the windscreen, and in the glass behind him.
  for (const [X0, Y0, x0, y0, w0, wide] of [[n * 0.68, h * 0.42, 0, 0, n, 1.5], [n * 0.17, h * 1.55, 0, h, h, 0.8]]) {
    const ray = [];
    for (let i = 0; i < 15; i++) { let a = (i / 15) * 6.28 + wob(0.16), x = X0, y = Y0; const line = [[x, y]]; for (let k = 0; k < 5; k++) { a += wob(0.16); const l = (6 + k * 13) * (0.6 + rand() * 0.9); x += cos(a) * l * wide; y += sin(a) * l; line.push([x, y]); } ray.push(line); }
    c.save();
    c.beginPath();
    c.rect(x0, y0, w0, h);
    c.clip();
    c.lineCap = "round";
    for (const [w, col] of [[2.4, "rgba(20,24,24,.45)"], [1.1, "rgba(238,244,240,.9)"]]) {
      c.strokeStyle = col;
      for (const line of ray) { c.lineWidth = w; c.beginPath(); line.forEach((p, i) => c[i ? "lineTo" : "moveTo"](...p)); c.stroke(); }
      for (const k of [1, 2, 3]) ray.forEach((line, i) => { const next = ray[(i + 1) % ray.length]; if ((i * 7 + k * 3) % 5 === 0) return; c.lineWidth = w * 0.7; c.beginPath(); c.moveTo(...line[k]); c.lineTo(...next[k]); c.stroke(); });
    }
    const g = c.createRadialGradient(X0, Y0, 0, X0, Y0, 26);
    g.addColorStop(0, "rgba(244,248,246,.95)"); g.addColorStop(0.35, "rgba(236,242,240,.55)"); g.addColorStop(1, "rgba(236,242,240,0)");
    c.fillStyle = g;
    c.fillRect(X0 - 30, Y0 - 30, 60, 60);
    c.restore();
  }
}

// ---------- materials ----------
// Metal and glass mirror a sky that is not there: a bright line at the horizon, pale blue above it.
const SKY = `
  { vec3 eye = normalize(vViewPosition), away = inverseTransformDirection(reflect(-eye, normal), viewMatrix);
    float up = away.y, rim = pow(1. - clamp(dot(normal, eye), 0., 1.), 4.);
    vec3 sky = mix(vec3(1., .82, .62), vec3(.46, .6, .82), smoothstep(.05, .62, up));
    sky = mix(vec3(.10, .085, .06), sky, smoothstep(-.1, .06, up)) + vec3(1., .9, .74) * smoothstep(.90, .985, dot(away, normalize(vec3(-.62, .62, .48)))) * 1.6;
    totalEmissiveRadiance += sky * GLOSS; }`;
const mirror = (m, gloss, name) => {
  m.onBeforeCompile = (sh) => { sh.fragmentShader = sh.fragmentShader.replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\n" + SKY.replace("GLOSS", gloss)); };
  m.customProgramCacheKey = () => "car:" + name;
  return m;
};
let parts = null;
// Everything that is not painted: every point has its colour and, as its fourth number, how much it shines.
const PARTS = () => (parts ??= mirror(new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.62, metalness: 0.05 }), "vColor.a * (.16 + rim) * mix(vec3(1.), diffuseColor.rgb * 1.6, .55) * 1.25", "parts"));
const looks = new Map();
function look(o) {
  const key = [o.hex, o.rust, +o.crack, o.ink].join();
  if (looks.has(key)) return looks.get(key);
  // With every part that is mounted it gets another one. The pictures of those nobody sees any more leave the memory of the
  // phone; should one of them be needed after all, it is sent there again by itself.
  if (looks.size > 2) { const [old, l] = looks.entries().next().value; looks.delete(old); for (const m of [l.paint, l.glass, l.thin]) { m.map?.dispose(); m.roughnessMap?.dispose(); m.dispose(); } }
  const [c, x] = canvas(N), [d, y] = canvas(N / 2), [g, z] = canvas(512);
  apart(4711, () => { drawPaint(x, o); weather(x, y, o); litter(x, o); drawGlass(z, 512, o); });
  const map = new T.CanvasTexture(c), dull = new T.CanvasTexture(d), pane = new T.CanvasTexture(g);
  map.colorSpace = pane.colorSpace = T.SRGBColorSpace;
  for (const m of [map, dull, pane]) m.anisotropy = 4;
  const paint = mirror(new T.MeshStandardMaterial({ map, roughnessMap: dull, roughness: 1, bumpMap: dull, bumpScale: 0.6 * o.rust }), "(1. - roughnessFactor) * (1. - roughnessFactor) * (.12 + rim * .9) * mix(vec3(1.), diffuseColor.rgb * 3., .55)", "paint");
  const glass = mirror(new T.MeshStandardMaterial({ map: pane, transparent: true, depthWrite: false, roughness: 0.2, side: T.DoubleSide }), "(1. - pic.a * .8) * (.12 + rim * .8)", "glass");
  // Between the dust one looks through dark glass.
  const old = glass.onBeforeCompile;
  glass.onBeforeCompile = (sh) => { old(sh); sh.fragmentShader = sh.fragmentShader.replace("#include <map_fragment>", "vec4 pic = texture2D(map, vMapUv); diffuseColor = vec4(mix(vec3(.018, .03, .034), pic.rgb, pic.a), mix(.5, .97, pic.a));"); };
  // Whoever sits inside is seen through the roof.
  const thin = paint.clone();
  Object.assign(thin, { transparent: true, opacity: 0.2, depthWrite: false });
  const l = { paint, glass, thin };
  looks.set(key, l);
  return l;
}

// A box from far away: see facesOf(). A crumb is not there at all.
function bare(g) {
  const { width: a, height: b, depth: c } = g.parameters, own = facesOf([a, b, c]), all = [...g.index.array];
  return !own.length ? null : own.length === 6 ? g : g.clone().setIndex(own.flatMap((f) => all.slice(f * 6, f * 6 + 6)));
}

// ---------- a part of the car in the making ----------
// Three heaps: painted metal, everything else, glass. mesh() makes one mesh of each.
class Heap {
  constructor(l) { this.look = l; this.paint = []; this.rest = []; this.glass = []; }
  // Painted: every point finds its place in the picture by where it is. side: 0 from above, 1 the left flank, -1 the right,
  // 2 the nose, 3 the tail.
  skin(g, side = 0, at = null) {
    g = plainly(g);
    const p = g.attributes.position, uv = new Float32Array(p.count * 2);
    const { from } = g.userData;
    for (let i = 0; i < p.count; i++) { const [x, y, z] = at ? at(from ? from[i] : i) : [p.getX(i), p.getY(i), p.getZ(i)]; uv[i * 2] = (side > 1 ? (x + 1.02) * K + (side > 2 ? AFT : 0) : X(z)) / N; uv[i * 2 + 1] = 1 - (side > 1 ? end(y) : side ? beside(y, side) : above(x)) / N; }
    g.setAttribute("uv", new T.BufferAttribute(uv, 2));
    this.paint.push(g);
    return this;
  }
  add(g, hex, shine = 0, at, turn, size) {
    if (spare()) { const less = g.type === "BoxGeometry" ? bare(g) : slim(g, size); if (!less) return this; if (less !== g) g = less.clone(); }
    g = plainly(g);
    if (at || turn || size) g.applyMatrix4(m4.compose(v1.set(...(at || [0, 0, 0])), q1.setFromEuler(eul.set(...(turn || [0, 0, 0]), "YXZ")), v2.set(...(size || [1, 1, 1]))));
    const n = g.attributes.position.count, co = new Float32Array(n * 4);
    hue.setHex(hex);
    for (let i = 0; i < n; i++) { hue.toArray(co, i * 4); co[i * 4 + 3] = shine; }
    g.setAttribute("color", new T.BufferAttribute(co, 4));
    this.rest.push(g);
    return this;
  }
  // Glass: rows of points like a skin. half: 0 the windscreen, 1 the one behind, 2 the dusty other ones.
  pane(rows, half = 2, turn = false) {
    const g = skin(rows, turn, true), n = rows[0].length, m = rows.length, uv = [];
    for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) uv.push(half ? (half - 1 + i / (n - 1)) * 0.5 : i / (n - 1), (half ? 0 : 0.5) + (j / (m - 1)) * 0.5);
    g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
    this.glass.push(g);
    return this;
  }
  mesh(g = new T.Group()) {
    const make = (list, mat, name) => {
      if (!list.length) return null;
      const m = new T.Mesh(mergeGeometries(list), mat);
      list.forEach((o) => o.dispose());
      m.name = name;
      m.castShadow = true;
      m.receiveShadow = name !== "glass";
      if (name === "glass") { m.castShadow = false; m.renderOrder = 3; }
      g.add(m);
      return m;
    };
    make(this.paint, this.look.paint, "paint");
    make(this.rest, PARTS(), "parts");
    make(this.glass, this.look.glass, "glass");
    return g;
  }
}

// ---------- the body ----------
const CHROME = 0x6f7475, DARK = 0x131416, RUBBER = 0x1a1a1b, LEATHER = 0x6e4024, SEAM = 0x9a6a3c;
// Points along the car: closer together where the wheels are.
function stations(a, b) {
  const list = [a];
  for (let z = a; z < b - 1e-6;) {
    const d = min(abs(abs(z - AXLE.front) - ARCH), abs(abs(z - AXLE.rear) - ARCH)), inside = min(abs(z - AXLE.front), abs(z - AXLE.rear)) < ARCH;
    z += d < 0.06 ? 0.016 : inside ? 0.05 : z > 1.9 || z < -2.2 ? 0.055 : 0.1;
    if (b - z < 0.012) z = b;
    list.push(min(z, b));
  }
  return list;
}
const LOW = [0, 0.1, 0.24, 0.42, 0.6, 0.76, 0.9, 1], HIGH = [0, 0.07, 0.2, 0.42, 0.68, 1];
// One flank from a to b. s: 1 the side of the driver. lift: its lower edge is that much higher.
function side(h, a, b, s, { lift = 0, from = null } = {}) {
  const zs = stations(a, b), rows = [], put = (list, turn) => { const at = list.flat(), g = skin(list.map((row) => row.map(([x, y, z]) => [x * s, y, z])), turn); if (from) g.translate(-from[0], -from[1], -from[2]); h.skin(g, s, (i) => at[i]); };
  // Below the line of the flank, above it, and round to the top.
  put(LOW.map((t) => zs.map((z) => { const y = max(mix(SILL(z) + lift, LINE(z), t), arch(z)); return [flank(z, y), y, z]; })), s > 0);
  for (const t of HIGH) rows.push(zs.map((z) => { const y = max(mix(LINE(z), EDGE(z) - ROUND, t), arch(z)); return [flank(z, y), y, z]; }));
  for (const t of [0.3, 0.6, 0.85, 1]) rows.push(zs.map((z) => { const w = brim(z), q = t * E; return [w + ROUND * 0.9 * cos(q), EDGE(z) - ROUND + ROUND * sin(q), z]; }));
  put(rows, s > 0);
}
// Dark inside of the wheel arches, and their edge.
function wells(h, s) {
  for (const za of [AXLE.front, AXLE.rear]) {
    const ring = seq(16, (t) => { const a = -0.12 + t * (P + 0.24), z = za + cos(a) * ARCH, y = max(0.26, AXLE.y + sin(a) * ARCH); return [z, y]; });
    const x0 = (z, y) => flank(z, y) - 0.002;
    h.add(skin([ring.map(([z, y]) => [s * x0(z, y), y, z]), ring.map(([z, y]) => [s * (x0(z, y) - 0.03), y + 0.004, z]), ring.map(([z, y]) => [s * 0.52, y, z])], s > 0), 0x0b0b0c, 0);
  }
}
const LAMPS = [0.7, 0.468];
// e: where everything goes that is not painted.
function face(h, { gone, rust }, e = h) {
  const chrome = rust > 0.4 ? 0x5d5750 : CHROME, bright = 1 - rust * 0.45;
  const lip = (z, y) => span(FORE, 0.8 + y * 0.4, 26).map((x) => [x, deck(min(brim(FORE), abs(x)), FORE) + y - 0.012 * ease((abs(x) - 0.78) / 0.1), front(x) + z]);
  // The edge of the bonnet hangs over a little: it frowns.
  h.skin(skin([lip(-0.05, -0.085), lip(0.004, -0.07), lip(0.02, -0.045), lip(0.014, -0.014), lip(-0.02, 0.002)], false), 0);
  // Below the bumper, and the corners beside the grille.
  const low = (z, y) => span(FORE, y, 26).map((x) => [x, y, front(x) + z * (1 - ease((abs(x) - 0.8) / 0.09) * 0.7)]);
  h.skin(skin([low(-0.13, 0.27), low(-0.06, 0.32), low(-0.02, 0.4), low(-0.015, 0.5), low(-0.05, 0.515)], false), 2);
  for (const s of [-1, 1]) h.skin(skin([0.47, 0.6, 0.7, 0.8].map((y) => [0.785, 0.8, 0.84, flank(FORE, y)].map((x, i) => [s * x, y, front(x) - (i ? 0.008 : 0.06)])), s < 0), 2);
  // The dark hole, slats across it, a thin bright frame around it.
  e.add(soft(1.62, 0.34, 0.06, 0.01), 0x0a0a0b, 0, [0, 0.645, 2.255]);
  for (const [y, t] of [[0.505, 0.35], [0.785, -0.35]]) e.add(new T.PlaneGeometry(1.6, 0.17), 0x0e0e0f, 0, [0, y, 2.34], [y < 0.6 ? -E + t : E + t, 0, 0]);
  for (let i = 0; i < 7; i++) e.add(new T.BoxGeometry(1.58, 0.009, 0.02), 0x4b4d4d, 0.25, [0, 0.535 + i * 0.037, 2.318]);
  for (let i = -2; i <= 2; i++) e.add(new T.BoxGeometry(0.012, 0.25, 0.02), 0x3a3c3c, 0.2, [i * 0.14, 0.648, 2.322]);
  const edge = (y) => seq(14, (t) => { const x = mix(-0.79, 0.79, t); return [x, y, front(x) - 0.008]; });
  e.add(tube([...edge(0.775), [0.8, 0.65, front(0.8) - 0.02], ...edge(0.518).reverse(), [-0.8, 0.65, front(0.8) - 0.02], [-0.79, 0.775, front(0.79) - 0.008]], 0.0095), chrome, bright);
  // Four round lamps.
  for (const s of [-1, 1]) for (const [i, x] of LAMPS.entries()) {
    const z = 2.352 - i * 0.004, dead = gone && s > 0 && !i;
    e.add(new T.TorusGeometry(0.098, 0.014, 6, 20), chrome, bright, [s * x, 0.648, z]);
    if (dead) {
      // One is gone: a rusty bowl with a wire hanging out.
      e.add(new T.SphereGeometry(0.092, 14, 6, 0, P * 2, 0, E), 0x4a2a1a, 0, [s * x, 0.648, z - 0.02], [-E, 0, 0], [1, 0.8, 1]);
      e.add(tube([[s * x, 0.65, z - 0.02], [s * x + 0.02, 0.62, z + 0.05], [s * x + 0.035, 0.52, z + 0.07]], 0.007, 4), 0x8a2a1c).add(soft(0.03, 0.04, 0.03, 0.008), 0xb8b0a0, 0.2, [s * x + 0.036, 0.5, z + 0.07]);
      continue;
    }
    e.add(new T.SphereGeometry(0.092, 16, 6, 0, P * 2, 0, E), 0xd8d2b8, 0.75, [s * x, 0.648, z - 0.008], [E, 0, 0], [1, 0.36, 1]);
    e.add(new T.CircleGeometry(0.03, 10), 0xfff4d0, 0.6, [s * x, 0.648, z + 0.027]);
  }
  // The bumper: a bright blade around the corners, on the driver's side it was pulled down.
  const run = seq(30, (t) => { const u = mix(-1, 1, t), x = u * 0.98, k = clamp((abs(u) - 0.92) / 0.08); return k ? [sign(u) * mix(0.905, 0.955, sqrt(k)), mix(front(0.88) + 0.045, 2.16, k * k)] : [x, front(x) + 0.055]; });
  e.add(band(run.reverse(), [[-0.035, 0.45], [0.012, 0.442], [0.03, 0.462], [0.034, 0.488], [0.026, 0.516], [0.006, 0.532], [-0.04, 0.53]]), chrome, bright);
  for (const s of [-1, 1]) e.add(soft(0.06, 0.15, 0.07, 0.02), 0x24262a, 0.2, [s * 0.36, 0.487, front(0.36) + 0.1]).add(soft(0.17, 0.05, 0.03, 0.01), 0xd8842a, 0.5, [s * 0.62, 0.385, front(0.62) + 0.0]);
}
// Three long red lamps on each side of its tail, and the two pipes below it.
export const TAILS = [-1, 1].flatMap((s) => [0.3, 0.5, 0.7].map((x) => [s * x, 0.703, rear(x)])), PIPES = [[-0.5, 0.285, TAIL - 0.02], [0.5, 0.285, TAIL - 0.02]];
function stern(h, { rust, gone }) {
  const chrome = rust > 0.4 ? 0x5a5149 : CHROME, bright = 1 - rust * 0.45, at = (z, y) => span(BACK, y, 24).reverse().map((x) => [x, y, rear(x) + z]);
  const top = span(BACK, 0.86, 24).reverse().map((x) => [x, deck(min(brim(BACK), abs(x)), BACK) - 0.002 - 0.012 * ease((abs(x) - 0.78) / 0.1), rear(x) + 0.02]);
  h.skin(skin([at(0.16, 0.3), at(0.05, 0.36), at(0, 0.44), at(-0.005, 0.6)], false), 3);
  h.skin(skin([at(0.012, 0.8), at(-0.012, 0.86), top.map(([x, y, z]) => [x, y - 0.018, z - 0.03]), top], false), 3);
  // A dark band with a long red lamp on each side.
  h.add(skin([at(0.0, 0.595), at(0.03, 0.62), at(0.03, 0.785), at(0.008, 0.805)], false), DARK, 0.25);
  TAILS.forEach(([x, y, z], i) => h.add(soft(0.18, 0.105, 0.03, 0.012), gone && i < 3 ? 0x2a100c : i % 3 === 2 ? 0xc42a18 : 0xa81f14, gone && i < 3 ? 0.1 : 0.55, [x, y, z + 0.012]));
  for (const [x, y, z] of PIPES) for (const q of [-0.05, 0.05]) h.add(rod(0.036, 0.3, 9), chrome, bright, [x + q, y, z + 0.15], [E, 0, 0]).add(new T.CircleGeometry(0.029, 9), 0x0a0908, 0, [x + q, y, z - 0.001], [0, P, 0]);
  h.add(tube([[-0.84, 0.812, rear(0.84) - 0.004], ...seq(8, (t) => { const x = mix(-0.8, 0.8, t); return [x, 0.812, rear(x) - 0.006]; }), [0.84, 0.812, rear(0.84) - 0.004]], 0.008), chrome, bright);
  const run = seq(30, (t) => { const u = mix(-1, 1, t), x = u * 0.98, k = clamp((abs(u) - 0.92) / 0.08); return k ? [sign(u) * mix(0.905, 0.972, sqrt(k)), mix(rear(0.88) - 0.04, -2.1, k * k)] : [x, rear(x) - 0.05]; });
  h.add(band(run, [[-0.035, 0.47], [0.012, 0.462], [0.03, 0.482], [0.034, 0.508], [0.026, 0.536], [0.006, 0.552], [-0.04, 0.55]]), chrome, bright);
  // A plate without a word on it.
  h.add(soft(0.46, 0.12, 0.012, 0.006), 0xd8d2be, 0.1, [0, 0.4, rear(0) - 0.012], [0.12, 0, 0]);
}
// What one sees through the doors and the glass.
function cabin(h, { rust }) {
  const hide = rust > 0.5 ? LEATHER : 0x7c4526, dark = 0x1d1a18;
  h.add(new T.BoxGeometry(1.62, 0.04, 2.5), 0x1c1916, 0, [0, 0.3, -0.3]).add(soft(0.26, 0.16, 1.9, 0.05), 0x26211d, 0, [0, 0.38, -0.05]);
  for (const s of [-1, 1]) {
    // Two seats with low backs, as they were built then: whoever looks in from behind sees the shoulders of the one who drives.
    h.add(soft(0.5, 0.17, 0.52, 0.06), hide, 0.12, [s * 0.36, 0.44, -0.28], [-0.08, 0, 0]).add(soft(0.48, 0.46, 0.15, 0.06), hide, 0.12, [s * 0.36, 0.67, -0.55], [-0.2, 0, 0]);
    for (const x of [-0.12, 0, 0.12]) h.add(new T.BoxGeometry(0.012, 0.3, 0.012), SEAM, 0, [s * 0.36 + x, 0.66, -0.468], [-0.2, 0, 0]).add(new T.BoxGeometry(0.012, 0.012, 0.38), SEAM, 0, [s * 0.36 + x, 0.528, -0.26], [-0.08, 0, 0]);
    h.add(soft(0.05, 0.5, 1.2, 0.02), dark, 0, [s * 0.83, 0.6, -0.95]);
  }
  h.add(soft(1.3, 0.16, 0.4, 0.06), hide, 0.12, [0, 0.45, -0.92]).add(soft(1.3, 0.42, 0.14, 0.06), hide, 0.12, [0, 0.7, -1.13], [-0.32, 0, 0]);
  h.add(soft(1.34, 0.03, 0.3, 0.01), dark, 0, [0, 0.93, -1.32], [-0.1, 0, 0]);
  // The board: a hood over the dials, a glove box, a thin wheel with three spokes.
  h.add(soft(1.56, 0.2, 0.3, 0.06), 0x2a2420, 0.1, [0, 0.82, 0.62]).add(soft(0.5, 0.09, 0.22, 0.035), 0x1c1a19, 0.1, [0.36, 0.93, 0.58]).add(soft(1.5, 0.07, 0.02, 0.008), 0x7a5230, 0.3, [0, 0.8, 0.468]);
  for (const x of [0.25, 0.36, 0.47]) h.add(new T.CircleGeometry(0.042, 12), 0xd8d0b0, 0.3, [x, 0.905, 0.467], [0.1, P, 0]);
  const [wx, wy, wz] = WHEEL;
  h.add(new T.TorusGeometry(0.185, 0.014, 6, 22), 0x2a1a12, 0.35, WHEEL, [0.38, 0, 0]).add(tube([WHEEL, [wx, 0.76, 0.5]], 0.02), 0x2a2a2a, 0.3);
  for (const a of [0, 2.09, 4.19]) h.add(soft(0.03, 0.18, 0.008, 0.003), CHROME, 0.7, [wx + sin(a) * 0.09, wy + cos(a) * 0.084, wz + cos(a) * 0.034], [0.38, 0, -a]);
  h.add(tube([[0.03, 0.44, 0.22], [0.05, 0.64, 0.12]], 0.011), CHROME, 0.7).add(new T.SphereGeometry(0.03, 8, 6), 0x1a1a1a, 0.6, [0.05, 0.655, 0.115]);
}
// A low scoop on the bonnet, its mouth in front. from: the hinge of what it stands on. full: the engine breathes through it, a
// bright filter can be seen in its mouth.
function scoop(h, from = [0, 0, 0], full = false) {
  const own = h.paint.length, rest = h.rest.length;
  const z0 = 1.02, z1 = 1.74, wide = (t) => mix(0.17, 0.31, ease(t * 1.3)), high = (t) => 0.1 * ease(t * 1.05), rows = seq(8, (t) => {
    const z = mix(z0, z1, t), w = wide(t), y = deck(0, z) - 0.004;
    return [[-w - 0.045, 0], [-w - 0.02, 0.45], [-w + 0.02, 0.9], [-w * 0.5, 1], [0, 1.04], [w * 0.5, 1], [w - 0.02, 0.9], [w + 0.02, 0.45], [w + 0.045, 0]].map(([x, k]) => [x, y + high(t) * k, z]);
  });
  const at0 = rows.flat();
  h.skin(skin(rows, true), 0, (i) => at0[i]);
  const y = deck(0, z1), w = wide(1);
  if (full) for (let i = 0; i < 9; i++) h.add(new T.BoxGeometry(0.012, 0.07, 0.012), 0xc9cfd1, 0.8, [-0.22 + i * 0.055, y + 0.045, z1 - 0.004]);
  if (full) h.add(tube([[-w - 0.022, y + 0.004, z1], [-w + 0.004, y + 0.094, z1], [0, y + 0.106, z1], [w - 0.004, y + 0.094, z1], [w + 0.022, y + 0.004, z1]], 0.0085, 5), 0xc9cfd1, 0.85);
  h.add(skin([[[-w - 0.03, y, z1 - 0.004], [w + 0.03, y, z1 - 0.004]], [[-w, y + 0.09, z1 - 0.006], [w, y + 0.09, z1 - 0.006]]], true), 0x070707, 0);
  h.add(skin([[[-w - 0.03, y, z1 - 0.004], [w + 0.03, y, z1 - 0.004]], [[-w, y + 0.09, z1 - 0.006], [w, y + 0.09, z1 - 0.006]]], false), 0x070707, 0);
  h.add(soft(0.016, 0.09, 0.05, 0.004), 0x3a3c3c, 0.3, [0, y + 0.045, z1 - 0.02]);
  for (const s of [-1, 1]) h.add(soft(w - 0.05, 0.008, 0.02, 0.003), 0x55585a, 0.4, [s * w * 0.5, y + 0.045, z1 - 0.008]);
  for (const g of [...h.paint.slice(own), ...h.rest.slice(rest)]) g.translate(-from[0], -from[1], -from[2]);
}

// ---------- under the bonnet ----------
// The hinge of the bonnet before the glass, how far it reaches to the sides and to the front, and what can be seen below it.
export const HOOD = [0, 0.925, 0.85], BAY = [0, 0.4, 1.5];
const WING = 0.735, H0 = 0.852, H1 = 2.366;
function bay(h, { v8 = false, radiator = false, battery = false } = {}) {
  const wall = 0x1b1a19, [, y] = BAY;
  h.add(new T.BoxGeometry(1.48, 0.03, 1.56), 0x141312, 0, [0, y - 0.03, 1.58]).add(new T.BoxGeometry(1.5, 0.5, 0.03), wall, 0.1, [0, 0.62, 0.86]).add(new T.BoxGeometry(1.5, 0.42, 0.03), wall, 0.1, [0, 0.6, 2.24]);
  for (const s of [-1, 1]) h.add(new T.BoxGeometry(0.03, 0.46, 1.4), wall, 0.1, [s * 0.735, 0.63, 1.56]).add(tube([[s * 0.5, y + 0.03, 0.9], [s * 0.46, y + 0.05, 2.2]], 0.035, 6), 0x33363a, 0.2);
  if (v8) {
    // Two banks with red covers, the intake between them, a round bright filter that fills the scoop, manifolds, a belt.
    const red = 0xa8281a, iron = 0x5c6265, bright = 0xc9cfd1;
    h.add(soft(0.34, 0.26, 0.62, 0.03), iron, 0.3, [0, y + 0.16, 1.44]).add(soft(0.26, 0.1, 0.46, 0.02), 0x8f979a, 0.5, [0, y + 0.36, 1.44]).add(rod(0.075, 0.08, 14), DARK, 0.2, [0, y + 0.42, 1.44]).add(rod(0.165, 0.07, 24), bright, 0.85, [0, y + 0.475, 1.44]).add(rod(0.168, 0.036, 24), 0x1c1e20, 0.1, [0, y + 0.475, 1.44]);
    for (const s of [-1, 1]) {
      h.add(soft(0.19, 0.2, 0.6, 0.02), iron, 0.3, [s * 0.225, y + 0.26, 1.44], [0, 0, s * -0.76]).add(soft(0.16, 0.075, 0.57, 0.028), red, 0.6, [s * 0.315, y + 0.355, 1.44], [0, 0, s * -0.76]);
      for (let i = 0; i < 3; i++) h.add(soft(0.012, 0.01, 0.46, 0.003), bright, 0.8, [s * (0.306 + i * 0.03), y + 0.415 - i * 0.03, 1.44], [0, 0, s * -0.76]);
      for (let i = 0; i < 4; i++) h.add(tube([[s * 0.36, y + 0.2, 1.24 + i * 0.133], [s * 0.45, y + 0.12, 1.25 + i * 0.133]], 0.022, 6), 0x8a7f74, 0.5);
      h.add(tube([[s * 0.45, y + 0.11, 1.2], [s * 0.46, y + 0.1, 1.7]], 0.032, 7), 0x8a7f74, 0.5);
    }
    for (const [x, yy, r] of [[0, 0.12, 0.08], [-0.16, 0.32, 0.05], [0.15, 0.27, 0.055], [0, 0.29, 0.05]]) h.add(rod(r, 0.04, 14), bright, 0.6, [x, y + yy, 1.78], [E, 0, 0]);
    h.add(tube([[-0.21, y + 0.32, 1.79], [-0.08, y + 0.11, 1.79]], 0.008, 4), 0x0f1011).add(tube([[0.205, y + 0.27, 1.79], [0.08, y + 0.11, 1.79]], 0.008, 4), 0x0f1011).add(tube([[-0.14, y + 0.37, 1.79], [0.14, y + 0.325, 1.79]], 0.008, 4), 0x0f1011);
  }
  if (radiator) {
    h.add(soft(0.72, 0.36, 0.05, 0.01), 0x24282a, 0.2, [0, y + 0.2, 2.14]).add(soft(0.76, 0.06, 0.08, 0.02), 0x4a5054, 0.5, [0, y + 0.4, 2.14]).add(rod(0.03, 0.03, 10), 0xc9a24a, 0.7, [0.14, y + 0.445, 2.14]);
    for (let i = 0; i < 16; i++) h.add(new T.BoxGeometry(0.008, 0.33, 0.056), 0x7d8588, 0.5, [-0.33 + i * 0.044, y + 0.2, 2.14]);
    h.add(tube([[-0.22, y + 0.38, 2.1], [-0.2, y + 0.4, 1.95], [-0.1, y + 0.36, 1.8]], 0.03, 7), RUBBER, 0.1);
  }
  if (battery) { h.add(soft(0.24, 0.19, 0.17, 0.015), 0x202427, 0.2, [-0.56, y + 0.12, 2.0]).add(soft(0.2, 0.05, 0.004, 0.002), 0xc8342a, 0.2, [-0.56, y + 0.13, 2.087]); for (const [x, c] of [[-0.63, 0xc8342a], [-0.49, 0x3a4a5a]]) h.add(rod(0.018, 0.035, 8), c, 0.5, [x, y + 0.225, 1.97]).add(tube([[x, y + 0.24, 1.97], [x + 0.1, y + 0.26, 1.8], [-0.3, y + 0.2, 1.6]], 0.01, 4), c, 0.1); }
}

// ---------- roof and glass ----------
// The roof ends behind his head. From there the glass comes down between its two rails, so that from behind one sees who drives: u from -1 to 1 across the roof.
const RT = 1.285, BELT = 0.93, AFTER = -0.5, INNER = 0.8;
const ROOF = curve([[-0.77, 0.59], [-0.3, 0.625], [0.2, 0.6]]), over = (u, z) => [u * ROOF(z), RT + 0.064 * (1 - abs(u) ** 2.7) - 0.03 * ease((z - 0.02) / 0.18) - 0.03 * ease((-0.6 - z) / 0.17), z];
const RAIL = [[0.605, RT, 0.17], [0.62, RT + 0.004, -0.25], [0.6, RT, -0.7]], FOOT = [0.79, BELT, 0.735];
const post = (h, a, b, w, d, s) => {
  // A flat bar between two points with its broad side outside.
  const rows = [[-1, -1], [1, -1], [1, 1], [-1, 1], [-1, -1]], g = skin([a, b].map((p) => rows.map(([i, j]) => [s * (p[0] + i * w * 0.5), p[1], p[2] + j * d])), s > 0);
  h.skin(g, s);
};
function roof(h) {
  h.skin(skin(seq(8, (t) => seq(16, (u) => over(mix(-1, 1, u), mix(AFTER, 0.2, t)))), true), 0);
  for (const s of [-1, 1]) {
    post(h, [FOOT[0], FOOT[1] - 0.02, FOOT[2]], [0.6, RT + 0.005, 0.18], 0.045, 0.034, s);
    // The broad rear pillar, and its inner edge down to the glass.
    const quad = (u, v) => { const top = [mix(0.6, 0.565, u), RT + 0.006 - 0.012 * u, mix(-0.62, -0.79, u)], low = [mix(0.8, 0.735, u), mix(0.945, 1.0, u), mix(-0.98, -1.56, u)], k = 0.03 * sin(v * P); return [s * (mix(low[0], top[0], v) + k), mix(low[1], top[1], v) + k * 0.4, mix(low[2], top[2], v)]; };
    h.skin(skin(seq(8, (v) => seq(6, (u) => quad(1 - u, v))), s > 0), s);
    h.skin(skin(seq(8, (v) => [quad(1, v), behind(s * 1.01, v * 0.72)].reverse()), s > 0), s);
    // The rail of the roof beside the glass, and its inner edge.
    h.skin(skin(seq(3, (t) => seq(2, (u) => over(s * mix(s > 0 ? INNER : 1, s > 0 ? 1 : INNER, u), mix(-0.77, AFTER, t)))), true), 0);
    h.add(tube(seq(8, (v) => behind(s, mix(0.7, 1, v))), 0.012, 4), 0x202224, 0.3);
    h.add(tube([[s * 0.8, BELT + 0.004, 0.72], ...RAIL.map(([x, y, z]) => [s * (x + 0.012), y, z]), [s * 0.79, 0.95, -0.97]], 0.0085, 4), CHROME, 0.55);
    // The rail between the two side windows.
    h.add(tube([[s * 0.8, 0.93, -0.46], [s * 0.63, RT - 0.005, -0.42]], 0.011, 4), 0x2a2c2c, 0.3);
  }
}
const windscreen = () => seq(6, (v) => seq(12, (t) => { const u = mix(1, -1, t), bow = 0.024 * sin(v * P); return [u * mix(0.755, 0.572, v), mix(0.94, RT + 0.012, v) + 0.014 * (1 - u * u) + bow, mix(0.8 - 0.075 * u * u, 0.215 - 0.03 * u * u, v) + bow]; }));
// The glass behind him, u across it, v from the lid of the boot up to the roof: it bends over from the one to the other.
const behind = (u, v) => { const [x, y] = over(u * INNER, AFTER); return [mix(u * 0.655, x, v), mix(0.985 + 0.012 * (1 - u * u), y, v) + 0.045 * sin(v * P), mix(-1.53 + 0.02 * u * u, AFTER, v)]; };
const rearGlass = () => seq(8, (v) => seq(10, (t) => behind(mix(-1, 1, t), v)));
function glass(h, { drop }) {
  h.pane(windscreen(), 0, true).pane(rearGlass(), 1, true);
  for (const s of [-1, 1]) {
    const side = (a, b, c, d) => seq(3, (v) => seq(3, (u) => { const low = mix(a, b, u), top = mix(c, d, u); return [s * (mix(0.79, 0.612, v) + 0.012 * sin(v * P)), mix(BELT - 0.01, RT - 0.004, v), mix(low, top, v)]; }));
    // windows: which corners of all the glass are the one in the door, on the side of the driver, 1, and on the other one, -1: for the moment when it bursts.
    (h.windows ??= {})[s] = [h.glass.reduce((n, g) => n + g.index.count, 0), 54];
    if (!(drop && s > 0)) h.pane(side(-0.45, 0.68, -0.41, 0.19), 2, s > 0);
    h.pane(side(-0.96, -0.47, -0.64, -0.43), 2, s > 0);
  }
  h.add(tube(windscreen()[0], 0.011, 4), 0x202224, 0.3).add(tube(windscreen()[6].map(([x, y, z]) => [x, y + 0.002, z]), 0.009, 4), CHROME, 0.5).add(tube(rearGlass()[0], 0.01, 4), CHROME, 0.4).add(tube(rearGlass()[8], 0.01, 4), CHROME, 0.4);
}

// ---------- wheels ----------
// The tyre stands still, only the rim turns: nobody sees a round thing turn. low: how flat it is.
function tyre(h, at, wide, { low = 0, turn = 0, rust = 1, round = 26 }) {
  const g = turnOf([[0.225, -0.44], [0.29, -0.5], [0.326, -0.46], [0.345, -0.36], [0.345, 0.36], [0.326, 0.46], [0.29, 0.5], [0.225, 0.44]].map(([r, x]) => [r, x * wide]), round).rotateZ(-E), line = turnOf([[0.272, wide * 0.494], [0.284, wide * 0.505]], round).rotateZ(-E * at[3]);
  const flat = (q) => { if (!low) return q; const p = q.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i), down = clamp((-y - 0.19) / 0.15); if (y < -0.345 + low) p.setY(i, -0.345 + low + (y + 0.345 - low) * 0.12); p.setX(i, p.getX(i) * (1 + down * 0.34)); } q.computeVertexNormals(); return q; };
  const put = (q, hex, k) => { flat(q).rotateY(turn).translate(at[0], at[1] - low, at[2]); h.add(q, hex, k); };
  put(g, RUBBER, 0.05);
  put(line, rust > 0.4 ? 0x9a8f7c : 0xe8e2d2, 0);
}
// far: nobody gets near it, so its edges are plain and its bolts are missing.
function rim(h, rust, wide, s, far = false) {
  const metal = rust > 0.4 ? 0x57524c : 0x7a7f80, k = 0.9 - rust * 0.55, x = wide * 0.44;
  const ring = turnOf([[0.232, x], [0.226, x + 0.008], [0.214, x], [0.2, x - 0.06], [0.05, x - 0.085], [0.001, x - 0.085]], far ? 16 : 22).rotateZ(-E);
  h.add(ring, metal, k);
  h.add(turnOf([[0.198, x - 0.058], [0.05, x - 0.078], [0.001, x - 0.078]], far ? 10 : 18).rotateZ(-E), 0x17181a, 0.1);
  for (let i = 0; i < 5; i++) { const a = (i / 5) * P * 2; h.add(far ? new T.BoxGeometry(0.03, 0.155, 0.075) : soft(0.03, 0.155, 0.075, 0.012), metal, k, [x - 0.045, cos(a) * 0.125, sin(a) * 0.125], [a, 0, 0]); }
  h.add(rod(0.05, 0.05, 12, 0.042), rust > 0.4 ? 0x9c6a48 : CHROME, k, [x - 0.03, 0, 0], [0, 0, -E]);
  if (!far) for (let i = 0; i < 5; i++) { const a = ((i + 0.5) / 5) * P * 2; h.add(rod(0.011, 0.02, 5), 0x5a5654, 0.3, [x - 0.058, cos(a) * 0.075, sin(a) * 0.075], [0, 0, -E]); }
  if (s < 0) h.rest.forEach((g) => { g.scale(-1, 1, 1); const i = g.index; for (let j = 0; j < i.count; j += 3) { const q = i.getX(j); i.setX(j, i.getX(j + 1)); i.setX(j + 1, q); } g.computeVertexNormals(); });
}

// ---------- the armour of later days ----------
const STEELY = 0x6d747a, PLATE = 0x59606a;
// h: where it goes, edge: how a plate is made, e: where everything goes that one does not see from behind.
const KITS = {
  // A plough of pipes and spikes before the grille.
  ram(h, edge = soft, e = h) {
    const y0 = 0.3, y1 = 0.82, z = 2.68;
    for (const y of [y0, 0.47, 0.64, y1]) (y < y1 ? e : h).add(tube(seq(8, (t) => { const x = mix(-0.94, 0.94, t); return [x, y, z - 0.2 * (x / 0.94) ** 2]; }), 0.032, 6), STEELY, 0.35);
    for (const x of [-0.8, -0.42, 0, 0.42, 0.8]) e.add(tube([[x, y0 - 0.02, z - 0.2 * (x / 0.94) ** 2], [x, y1 + 0.02, z - 0.2 * (x / 0.94) ** 2]], 0.036, 6), STEELY, 0.35);
    for (const x of [-0.6, -0.2, 0.2, 0.6]) for (const y of [0.4, 0.72]) e.add(rod(0.035, 0.26, 6, 0.002), 0xb4babc, 0.5, [x, y, z + 0.1 - 0.2 * (x / 0.94) ** 2], [E, 0, 0]);
    for (const x of [-0.5, 0.5]) e.add(tube([[x, 0.36, 2.3], [x, 0.44, z - 0.05]], 0.04, 6), 0x3a3f43, 0.2);
    // A hoop over the bonnet: that is what one sees of it from behind.
    h.add(tube([[-0.56, y1, z - 0.07], [-0.5, 1.0, z - 0.1], [-0.4, 1.05, z - 0.11], [0.4, 1.05, z - 0.11], [0.5, 1.0, z - 0.1], [0.56, y1, z - 0.07]], 0.034, 6), STEELY, 0.35);
    for (const x of [-0.26, 0, 0.26]) h.add(rod(0.03, 0.17, 6, 0.002), 0xb4babc, 0.5, [x, 1.14, z - 0.11]);
  },
  // Riveted plates on the flanks and before the glass.
  plates(h, edge = soft) {
    for (const s of [-1, 1]) {
      for (const [a, b] of [[-0.52, 0.04], [0.1, 0.66], [-2.16, -1.86]]) { const z = (a + b) / 2, w = b - a; h.add(edge(0.022, 0.4, w, 0.008), PLATE, 0.25, [s * (flank(z, 0.55) + 0.02), 0.52, z], [0, 0, s * 0.05]); for (const i of [-1, 1]) for (const j of [-1, 1]) h.add(new T.SphereGeometry(0.014, 6, 4), 0xaab0b4, 0.5, [s * (flank(z, 0.55) + 0.034), 0.52 + j * 0.165, z + i * (w / 2 - 0.04)]); }
      h.add(edge(0.02, 0.2, 0.9, 0.006), PLATE, 0.25, [s * 0.735, 1.05, 0.02], [0, 0, s * 0.46]);
    }
    for (let i = 0; i < 6; i++) h.add(edge(0.05, 0.02, 0.62, 0.008), PLATE, 0.25, [-0.55 + i * 0.22, 1.13, 0.53], [0.54, 0, 0]);
    h.add(edge(1.3, 0.05, 0.03, 0.01), PLATE, 0.25, [0, 1.0, 0.78], [0.54, 0, 0]);
  },
  // Spikes that turn with nobody: along the sills and on the bonnet.
  spikes(h) { for (const s of [-1, 1]) for (let i = 0; i < 7; i++) h.add(rod(0.03, 0.2, 6, 0.002), 0xb4babc, 0.5, [s * (flank(-0.5 + i * 0.2, 0.3) + 0.09), 0.3, -0.5 + i * 0.2], [0, 0, -s * E]); for (const s of [-1, 1]) for (let i = 0; i < 4; i++) h.add(rod(0.024, 0.13, 6, 0.002), 0xb4babc, 0.5, [s * 0.8, EDGE(1.2 + i * 0.3) + 0.055, 1.2 + i * 0.3], [0, 0, -s * 0.4]); },
  // A rack with what he takes along.
  rack(h) {
    for (const s of [-1, 1]) h.add(tube([[s * 0.52, 1.42, 0.12], [s * 0.52, 1.42, -0.72]], 0.016, 5), STEELY, 0.4);
    for (const z of [0.12, -0.16, -0.44, -0.72]) h.add(tube([[-0.52, 1.42, z], [0.52, 1.42, z]], 0.014, 5), STEELY, 0.4);
    for (const s of [-1, 1]) for (const z of [0.05, -0.65]) h.add(tube([[s * 0.52, 1.42, z], [s * 0.57, RT + 0.02, z]], 0.014, 5), STEELY, 0.4);
    h.add(soft(0.42, 0.2, 0.56, 0.03), 0x5f7050, 0.1, [-0.24, 1.53, -0.3]).add(soft(0.2, 0.32, 0.34, 0.03), 0xa83a2c, 0.3, [0.16, 1.59, -0.16]).add(new T.TorusGeometry(0.17, 0.06, 6, 16), RUBBER, 0, [0.28, 1.49, -0.52], [E, 0, 0]);
  },
  // A row of lamps on the roof.
  lamps(h) { h.add(tube([[-0.5, 1.4, 0.14], [0.5, 1.4, 0.14]], 0.016, 5), 0x24272a, 0.3); for (let i = 0; i < 4; i++) h.add(rod(0.075, 0.08, 14, 0.085), 0x24272a, 0.4, [-0.39 + i * 0.26, 1.43, 0.16], [E, 0, 0]).add(new T.CircleGeometry(0.07, 14), 0xfff0c0, 0.7, [-0.39 + i * 0.26, 1.43, 0.203]); },
  // Two pipes along each sill that end before the rear wheels, and two through the bonnet.
  pipes(h) { for (const s of [-1, 1]) { for (const y of [0.24, 0.31]) h.add(tube([[s * 0.86, y, 1.02], [s * 0.96, y, 0.8], [s * 0.96, y, -0.7], [s * 1.03, y, -0.86]], 0.034, 7), 0xb8b2a6, 0.7); for (let i = 0; i < 3; i++) h.add(tube([[s * 0.5, 0.92, 1.24 + i * 0.16], [s * 0.6, 1.06, 1.22 + i * 0.16], [s * 0.66, 1.18, 1.12 + i * 0.16]], 0.028, 7), 0xb8b2a6, 0.7); } },
};
export const ARMOUR = Object.keys(KITS);
// A piece of it alone: for its picture in the window, and for the moment it is hung on.
export const piece = (k) => { const h = new Heap({}); KITS[k](h); return h.mesh(); };
// The same for a small picture, where a row of spikes alone says nothing: a wheel with them, a riveted plate with bars above it,
// three pipes that spit fire.
export function emblem(k) {
  const h = new Heap({}), g = new T.Group();
  if (k === "spikes") {
    tyre(h, [0, 0, 0, 1], 0.26, { rust: 0 });
    rim(h, 0, 0.26, 1);
    h.add(rod(0.06, 0.3, 7, 0.003), 0xd4dadc, 0.6, [0.24, 0, 0], [0, 0, -E]);
    for (let i = 0; i < 8; i++) { const a = (i / 8) * P * 2; h.add(rod(0.03, 0.17, 6, 0.002), 0xd4dadc, 0.6, [0.17, cos(a) * 0.27, sin(a) * 0.27], [0, 0, -E]); }
  } else if (k === "plates") {
    h.add(soft(0.05, 0.42, 0.86, 0.02), 0x7a8288, 0.35, [0, 0.21, 0]).add(soft(0.03, 0.34, 0.4, 0.015), 0x5c6468, 0.3, [0.035, 0.24, 0.12], [0.12, 0, 0]);
    for (const y of [0.06, 0.36]) for (const z of [-0.36, -0.12, 0.12, 0.36]) h.add(new T.SphereGeometry(0.026, 8, 6), 0xd4dadc, 0.6, [0.035, y, z]);
    for (const y of [0.46, 0.8]) h.add(soft(0.04, 0.04, 0.86, 0.012), 0x9aa2a8, 0.5, [0, y, 0]);
    for (let i = 0; i < 7; i++) h.add(rod(0.017, 0.34, 6), 0xb8c0c4, 0.6, [0, 0.63, -0.39 + i * 0.13]);
  } else if (k === "turbo") {
    for (let i = 0; i < 3; i++) { const z = (i - 1) * 0.2; h.add(tube([[-0.3, 0, z], [-0.06, 0.05, z], [0.08, 0.24, z], [0.16, 0.44, z]], 0.066, 10), 0xd8d2c4, 0.8).add(new T.TorusGeometry(0.068, 0.014, 6, 14), 0x8a8478, 0.6, [0.162, 0.445, z], [0, E, 0.4 - E]); for (const [r, l, hex] of [[0.062, 0.3, 0xff6a1c], [0.036, 0.19, 0xffd65a]]) h.add(new T.ConeGeometry(r, l, 9), hex, 0, [0.162 + (l / 2) * 0.36, 0.445 + (l / 2) * 0.93, z + (hex & 1 ? 0 : 0.0)], [0, 0, -0.37]); }
    h.add(soft(0.12, 0.14, 0.7, 0.03), 0x3a3f43, 0.3, [-0.32, 0, 0]);
  } else for (const v of k === "rack" ? ["rack", "lamps"] : [k]) KITS[v](h);
  h.mesh(g);
  return g;
}
// The same body once more, for its picture in a window: what belongs to the rules stays with the one in the yard.
export function twin(o) { const { userData } = o; o.userData = {}; const c = o.clone(false); o.userData = userData; for (const k of o.children) c.add(twin(k)); return c; }

// ---------- the whole of it ----------
// Where something has hit it: the front wing on the side of the driver, the corner behind on the other side, and the tail. The metal is pushed in there and thrown
// into folds. [where], how far around, [how far it is pushed].
const HITS = [[[0.93, 0.74, 2.13], 0.24, [-0.1, -0.03, -0.05]], [[-0.9, 0.8, -2.22], 0.34, [0.17, -0.07, 0.12]], [[0.34, 0.78, -2.4], 0.3, [0, -0.03, 0.1]], [[-0.3, 0.97, -2], 0.26, [0, -0.06, 0]]];
// g: one piece of it, from: where its own middle is on the car. The bumper behind has come off on that side and hangs down there.
export function crumple(g, from = [0, 0, 0], tin = true) {
  const p = g.attributes.position;
  let hit = false;
  for (let i = 0; i < p.count; i++) {
    let x = p.getX(i) + from[0], y = p.getY(i) + from[1], z = p.getZ(i) + from[2];
    const fold = sin((z * 1.3 + y * 0.8 + x * 0.5) * 34) * 0.012 + sin((z * 0.6 - y * 1.6) * 21) * 0.012, a = x, b = y, c = z;
    for (const [[u, v, w], r, [dx, dy, dz]] of HITS) { const k = exp(-(((a - u) ** 2 + ((b - v) * 1.15) ** 2 + (c - w) ** 2) / (r * r))); if (k < 0.01) continue; x += k * (dx + sign(dx) * fold); y += k * dy - abs(fold) * k; z += k * (dz + sign(dz) * fold); hit = true; }
    if (!tin && y > 0.44 && y < 0.565 && (c < -2.38 || (abs(a) > 0.88 && c < -2.05))) { y -= 0.24 * clamp((0.75 - a) / 1.7) ** 1.3; z -= 0.05 * clamp((0.75 - a) / 1.7); hit = true; }
    p.setXYZ(i, x - from[0], y - from[1], z - from[2]);
  }
  if (!hit) return;
  p.needsUpdate = true;
  if (tin) g.computeVertexNormals();
}

// rust: 1 as it stood in the grass for years, 0 new. kit: { ram, plates, spikes, rack, lamps, pipes }. flat: a wheel without
// air, gone: a lamp that is missing, crack: the windscreen, dent: the wing. door: how far his door stands open. ink: the colour
// of the stripes. worn: how old the wheels are. under: what lies under the bonnet, lit: it runs, so its lamps are clear. ride: on the road
// every wheel is one piece with its tyre, so that it can turn and steer, and what nobody sees from behind is a piece of its own, see outcar.js.
export function car({ rust = 1, kit = {}, hex = ORANGE, ink = INK, flat = rust > 0.5, gone = rust > 0.5, crack = rust > 0.5, dent = rust > 0.5, drop = rust > 0.5, door = rust > 0.5 ? 0.42 : 0, worn = rust, bay: under = {}, lit = false, ride = false } = {}) {
  return apart(9100, () => {
    const o = { rust, hex, ink, crack: !!crack, gone, drop, lit }, l = look(o), root = new T.Group(), body = new T.Group();
    root.name = "grom";
    root.add(body);
    // The body: what never moves by itself.
    const h = new Heap(l);
    side(h, BACK, D0 - 0.007, 1); side(h, D1 + 0.007, FORE, 1); side(h, BACK, FORE, -1);
    wells(h, 1); wells(h, -1);
    const width = (n, w) => seq(n, (t) => mix(-w, w, t)), flatRow = (z, w = brim(z), n = 28) => width(n, w).map((x) => [x, deck(x, z), z]);
    // Before the bonnet and behind it a narrow strip, beside it the tops of the wings.
    const plate = (zs, xs, to = h, from = null) => {
      const at = zs.map((z) => xs(z).map((x) => [x, deck(x, z), z])), was = at.flat(), g = skin(at, true);
      if (from) g.translate(-from[0], -from[1], -from[2]);
      to.skin(g, 0, (i) => was[i]);
      return was;
    };
    plate([0.8, H0], (z) => width(28, brim(z)));
    plate([H1, FORE + 0.012], (z) => width(28, brim(z)));
    const zw = seq(18, (t) => mix(H0, H1, t));
    for (const s of [-1, 1]) plate(zw, (z) => { const w = brim(z), row = seq(7, (t) => s * mix(WING, w, t)); return s > 0 ? row : row.reverse(); });
    // Before the glass a dark slot, beside the cabin a narrow shelf, behind the glass a piece before the lid.
    h.add(skin([flatRow(0.735, 0.8, 12).map(([x, y, z]) => [x, y - 0.012, z]), flatRow(0.805, 0.8, 12).map(([x, y, z]) => [x, y - 0.012, z])], true), 0x151413, 0);
    for (let i = 0; i < 11; i++) h.add(new T.BoxGeometry(0.05, 0.006, 0.05), 0x34322f, 0.1, [-0.6 + i * 0.12, 0.905, 0.775]);
    for (const s of [-1, 1]) {
      const zs = seq(18, (t) => mix(-1.62, 0.82, t)), inner = (z) => (z > -1 ? 0.775 : mix(0.775, 0.66, ease((-1 - z) / 0.5)));
      h.skin(skin(zs.map((z) => { const w = brim(z), a = inner(z), row = [a, mix(a, w, 0.5), w].map((x) => [s * x, EDGE(z) + 0.004 + (x === a ? 0.012 : 0), z]); return s > 0 ? row : row.reverse(); }), true), 0);
    }
    h.skin(skin([-1.6, -1.56, -1.5].map((z) => flatRow(z, 0.68, 12)), true), 0);
    // Left and right of the lid.
    const zs = seq(12, (t) => mix(BACK - 0.028, LID[2] - 0.005, t));
    for (const s of [-1, 1]) h.skin(skin(zs.map((z) => { const w = brim(z), row = [0.683, mix(0.683, w, 0.5), w].map((x) => [s * x, deck(x, z), z]); return s > 0 ? row : row.reverse(); }), true), 0);
    const e = ride ? new Heap(l) : h;
    face(h, o, e); stern(h, o); cabin(h, o); glass(h, o); bay(e, under);
    h.add(new T.BoxGeometry(1.6, 0.1, 4.1), 0x100f0e, 0, [0, 0.27, 0]);
    // What nobody sees as long as it stands on its wheels: gearbox and shaft, the axle behind, the tank, two long pipes.
    if (!spare()) e.add(soft(0.34, 0.14, 0.8, 0.04), 0x4a4f52, 0.2, [0, 0.2, 0.75]).add(rod(0.04, 1.7, 7), 0x5c6164, 0.3, [0, 0.19, -0.45], [E, 0, 0]).add(rod(0.05, 1.5, 8), 0x4a4f52, 0.3, [0, 0.24, AXLE.rear], [0, 0, E]).add(new T.SphereGeometry(0.15, 9, 6), 0x565b5e, 0.3, [0, 0.24, AXLE.rear]).add(soft(0.9, 0.12, 0.44, 0.04), 0x6a5a48, 0.15, [0, 0.2, -1.95]);
    if (!spare()) for (const s of [-1, 1]) e.add(tube([[s * 0.3, 0.2, 1.3], [s * 0.5, 0.18, 0.6], [s * 0.5, 0.18, -1], [s * 0.5, 0.24, -2.2]], 0.034, 6), 0x8a8276, 0.4).add(soft(0.17, 0.09, 0.5, 0.04), 0x7a746a, 0.35, [s * 0.5, 0.18, -0.35]);
    // The sill under his door, and the frame he sees when it is open.
    h.add(soft(0.12, 0.08, D1 - D0 + 0.1, 0.02), 0x5a2a14, 0.1, [0.8, 0.29, (D0 + D1) / 2]).add(soft(0.06, 0.6, 0.05, 0.015), 0x4a2210, 0.1, [0.86, 0.6, D0 - 0.035]).add(soft(0.1, 0.56, 0.05, 0.015), 0x3a1c10, 0.1, [0.83, 0.58, D1 + 0.03]);
    // The tub of the boot.
    const [, ty, tz] = TUB, wall = 0x1b1917;
    h.add(new T.BoxGeometry(1.34, 0.02, 0.78), 0x2a2623, 0, [0, ty - 0.01, tz]).add(new T.BoxGeometry(1.34, 0.34, 0.02), wall, 0, [0, ty + 0.16, tz + 0.385]).add(new T.BoxGeometry(1.34, 0.3, 0.02), wall, 0, [0, ty + 0.14, tz - 0.36]);
    for (const s of [-1, 1]) h.add(new T.BoxGeometry(0.02, 0.34, 0.78), wall, 0, [s * 0.67, ty + 0.16, tz]);
    // Small things: mirror, wipers, the cap of the tank, a crooked aerial, handles.
    h.add(soft(0.12, 0.09, 0.06, 0.028), rust > 0.4 ? 0x6a645c : CHROME, 0.6, [-0.93, 0.985, 0.5]).add(tube([[-0.87, 0.9, 0.53], [-0.92, 0.96, 0.51]], 0.011, 5), CHROME, 0.5);
    for (const [x, a] of [[0.36, 0.5], [-0.2, 0.42]]) h.add(tube([[x, 0.93, 0.79], [x - 0.36, 1.03 + a * 0.02, 0.655]], 0.0075, 4), 0x17181a, 0.2);
    h.add(rod(0.075, 0.022, 16, 0.068), rust > 0.4 ? 0x77716a : CHROME, 0.75, [0.79, 0.985, -1.78], [0, 0, -0.1]).add(rod(0.03, 0.02, 8), 0x7d7f80, 0.5, [0.79, 0.998, -1.78]);
    h.add(tube([[-0.82, 0.89, 0.98], [-0.86, 1.1, 0.94], [-0.98, 1.32, 0.8]], 0.005, 4), 0x5a5e5e, 0.4);
    h.add(soft(0.02, 0.028, 0.17, 0.008), CHROME, 0.6, [-0.915, 0.78, -0.42]);
    for (const [k, on] of Object.entries(kit)) if (on && k !== "rack" && k !== "lamps") KITS[k](h, ride ? plain : soft, e);
    const hit = (heap, from) => { if (dent) { heap.paint.forEach((g) => crumple(g, from)); heap.rest.forEach((g) => crumple(g, from, false)); } };
    hit(h);
    h.mesh(body);
    const front = ride ? e.mesh() : null;
    if (front) body.add(front);

    // The bonnet, seen from its hinge before the glass: with the scoop, dark from below.
    const n = new Heap(l), nj = new T.Group(), top0 = plate(seq(16, (t) => mix(H0 + 0.004, H1 - 0.004, t)), () => width(18, WING - 0.004), n, HOOD), inner = [];
    for (let j = 0; j < 17; j++) inner.push(top0.slice(j * 19, j * 19 + 19).map(([x, y, z]) => [x - HOOD[0], y - 0.02 - HOOD[1], z - HOOD[2]]));
    n.add(skin(inner, false), 0x2a2320, 0.05);
    scoop(n, HOOD, !!under.v8);
    hit(n, HOOD);
    n.mesh(nj);
    nj.position.set(...HOOD);
    body.add(nj);

    // The roof by itself: it turns to glass for whoever sits inside.
    const top = new Heap(l);
    roof(top);
    for (const k of ["rack", "lamps"]) if (kit[k]) KITS[k](top);
    const lidOf = top.mesh();
    body.add(lidOf);

    // The door of the driver, seen from its hinge.
    const d = new Heap(l), dj = new T.Group(), tune = (g) => g.translate(-HINGE[0], 0, -HINGE[2]);
    side(d, D0, D1, 1, { lift: 0.03, from: HINGE });
    d.add(tune(skin(seq(1, (v) => seq(6, (t) => { const z = mix(D0 + 0.01, D1 - 0.01, t); return [flank(z, 0.6) - 0.085, mix(0.27, EDGE(z) - 0.01, v), z]; })), true)), 0x33261d, 0.05);
    for (const z of [D0 + 0.004, D1 - 0.004]) d.add(tune(skin(seq(5, (v) => { const y = mix(SILL(z) + 0.035, EDGE(z) - 0.01, v), x = flank(z, y); return [[x - 0.002, y, z], [min(x, flank(z, 0.6) - 0.085), y, z]]; }), z < 0)), 0x7a3416, 0.1);
    d.add(tune(skin(seq(8, (t) => { const z = mix(D0, D1, t); return [[flank(z, 0.6) - 0.09, EDGE(z) + 0.003, z], [brim(z) + 0.012, EDGE(z) - 0.002, z]]; }), false)), 0x1a1a1a, 0.1);
    d.add(tune(soft(0.03, 0.07, 0.6, 0.014)), LEATHER, 0.1, [flank(0, 0.6) - 0.1, 0.62, 0.02]).add(tune(soft(0.02, 0.2, 0.7, 0.01)), 0x4a3020, 0, [flank(0, 0.6) - 0.095, 0.42, 0.06]).add(tune(rod(0.014, 0.05, 6)), CHROME, 0.6, [flank(0, 0.6) - 0.115, 0.7, 0.3], [0, 0, E]);
    d.add(tune(soft(0.02, 0.028, 0.17, 0.008)), CHROME, 0.6, [0.908, 0.78, -0.42]).add(tune(soft(0.12, 0.09, 0.06, 0.028)), rust > 0.4 ? 0x6a645c : CHROME, 0.6, [0.95, 0.985, 0.5]).add(tune(tube([[0.88, 0.89, 0.53], [0.93, 0.96, 0.51]], 0.011, 5)), CHROME, 0.5);
    d.mesh(dj);
    dj.position.set(...HINGE);
    dj.rotation.y = -door;
    body.add(dj);

    // The lid of the boot, seen from its hinge.
    const b = new Heap(l), bj = new T.Group(), rows = zs.map((z) => flatRow(z, 0.678, 12)), flatAt = rows.flat();
    b.skin(skin(rows, true).translate(-LID[0], -LID[1], -LID[2]), 0, (i) => flatAt[i]);
    b.add(skin(rows.map((r) => r.map(([x, y, z]) => [x, y - 0.03, z])), false).translate(-LID[0], -LID[1], -LID[2]), 0x3a1d12, 0.05);
    b.add(skin([rows[0], rows[0].map(([x, y, z]) => [x, y - 0.045, z + 0.012])], true).translate(-LID[0], -LID[1], -LID[2]), 0x6a2c12, 0.1);
    hit(b, LID);
    b.mesh(bj);
    bj.position.set(...LID);
    body.add(bj);

    // Wheels. The front ones look a little to the side: nobody straightened them any more.
    const w = new Heap(l), rims = [], steer = flat && !ride ? 0.24 : 0;
    for (const s of [1, -1]) for (const z of [AXLE.front, AXLE.rear]) {
      const fore = z > 0, wide = fore ? 0.235 : 0.29, low = flat && !ride && fore && s > 0 ? 0.075 : 0, at = [s * (fore ? AXLE.x : AXLE.x + 0.005), AXLE.y, z, s], r = new Heap(l);
      rim(r, worn, wide, s, ride);
      if (ride) tyre(r, [0, 0, 0, s], wide, { rust: worn, round: 18 }); else tyre(w, at, wide, { low, turn: fore ? steer : 0, rust: worn });
      // The spikes turn with them.
      if (kit.spikes) { r.add(rod(0.05, 0.22, 7, 0.003), 0xb4babc, 0.6, [s * (wide * 0.44 + 0.09), 0, 0], [0, 0, -s * E]); for (let i = 0; i < 5; i++) { const a = ((i + 0.5) / 5) * P * 2; r.add(rod(0.022, 0.12, 6, 0.002), 0xb4babc, 0.6, [s * (wide * 0.44 + 0.04), cos(a) * 0.17, sin(a) * 0.17], [0, 0, -s * E]); } }
      const spin = r.mesh(), axle = new T.Group();
      spin.traverse((m) => (m.castShadow = false));
      spin.rotation.x = rand() * 6;
      axle.add(spin);
      axle.position.set(at[0], at[1] - low, at[2]);
      axle.rotation.y = fore ? steer : 0;
      root.add(axle);
      rims.push(spin);
    }
    w.mesh(root);
    // Without air in one wheel it hangs to that side.
    if (flat) { body.rotation.set(0.018, 0, -0.022); body.position.y = -0.03; }
    // The handles for the rules, see cars.js.
    Object.assign(root.userData, { kind: "grom", hex, body, door: { j: dj, open: -1.12, rest: -door }, lids: [{ j: bj, axis: "x", shut: 0, open: 1.5 }], hood: { j: nj, shut: 0, open: -1.02 }, roof: lidOf.children.slice(), thin: l.thin, rims, seat: SEAT, lamps: [[-0.7, 0.65, 2.4], [-0.47, 0.65, 2.4], [0.47, 0.65, 2.4], ...(gone ? [] : [[0.7, 0.65, 2.4]])], nose: 2.45, tub: TUB, windows: h.windows, front });
    return root;
  });
}
