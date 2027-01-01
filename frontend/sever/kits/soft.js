// Rope, cloth, bandage, first aid: what he twists, weaves and rolls, see kits.js. All of it is soft, and soft things bend under his hand.
// So nothing here is a stiff piece that is pushed about: threads and cloth are worked out anew in every picture, from how much of the
// work is done. Their corners always come in the same order, so the new ones are simply laid over the old ones: tubes() and sheet() write
// into what is there already, see cornersOf().
import { steps } from "../brushes.js";

const P = Math.PI, { sin, cos, min, max, abs, hypot, floor, sqrt, sign } = Math;
const clamp = (v, a = 0, b = 1) => max(a, min(b, v)), mix = (a, b, u) => a + (b - a) * u, span = (v, a, b) => clamp((v - a) / (b - a)), soft = (u) => u * u * (3 - 2 * u), out = (u) => 1 - (1 - u) ** 3;
// A die of its own, so that a thing looks the same every time.
const dice = (seed) => () => { seed = (seed * 16807 + 11) % 2147483647; return seed / 2147483647; };
const TAPE = 0x2f6fb0;

// ---------- threads ----------
// Where the corners around a rope lie, three strands beside each other: [angle, how far out, how much its face leans, how light].
const STRANDS = [0, 1, 2].flatMap((s) => [[-60, 0.6, 0, 0.36], [-21, 0.99, -17, 0.92], [21, 0.99, 17, 1.04]].map(([a, r, w, l]) => [((s * 120 + a) * P) / 180, r, (w * P) / 180, l]));
const around = (n) => Array.from({ length: n }, (_, j) => [(j / n) * 2 * P, 1, 0, 1]);
// Stalks, threads, rope: a tube along every line. Its points: [along, down, x, how thick, how far it is twisted there]. form: the corners
// around it. to: the corners that are there already.
function tubes(lines, form, to) {
  const n = form.length, all = lines.reduce((a, l) => a + (l.length - 1) * n * 18, 0), { pos, nor } = to || { pos: new Float32Array(all), nor: new Float32Array(all) };
  let k = 0;
  const v = [], put = (q) => { pos[k] = v[q + 2]; nor[k++] = v[q + 5]; pos[k] = v[q]; nor[k++] = v[q + 3]; pos[k] = v[q + 1]; nor[k++] = v[q + 4]; };
  for (const l of lines) {
    // The side of the tube goes along with it: at every point it is only set upright again.
    let s = [0, 0, -1], d = [1, 0, 0];
    l.forEach((p, i) => {
      const a = l[max(0, i - 1)], b = l[min(l.length - 1, i + 1)], e = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], long = hypot(...e);
      if (long > 1e-7) d = e.map((c) => c / long);
      const lean = s[0] * d[0] + s[1] * d[1] + s[2] * d[2], m = s.map((c, j) => c - d[j] * lean), wide = hypot(...m);
      s = wide > 1e-4 ? m.map((c) => c / wide) : abs(d[2]) > 0.7 ? [1, 0, 0] : [0, 0, -1];
      const t = [d[1] * s[2] - d[2] * s[1], d[2] * s[0] - d[0] * s[2], d[0] * s[1] - d[1] * s[0]];
      form.forEach(([w0, far, lie], j) => { const w = w0 + (p[4] || 0), c = cos(w), o = sin(w), r = p[3] * far, f = cos(w + lie), g = sin(w + lie), q = (i * n + j) * 6; for (let h = 0; h < 3; h++) { v[q + h] = p[h] + (s[h] * c + t[h] * o) * r; v[q + 3 + h] = s[h] * f + t[h] * g; } });
    });
    for (let i = 0; i < l.length - 1; i++) for (let j = 0; j < n; j++) { const a = (i * n + j) * 6, b = (i * n + ((j + 1) % n)) * 6, c = a + n * 6, e = b + n * 6; put(a); put(b); put(c); put(b); put(e); put(c); }
  }
  return { pos, nor };
}
// What belongs to every corner of such a tube, in the same order: fn(which line, which point, which side).
function each(lines, form, fn) {
  const n = form.length, l = [];
  lines.forEach((p, k) => { for (let i = 0; i < p.length - 1; i++) for (let j = 0; j < n; j++) { const a = fn(k, i, j), b = fn(k, i, (j + 1) % n), c = fn(k, i + 1, j), e = fn(k, i + 1, (j + 1) % n); l.push(a, b, c, b, e, c); } });
  return l;
}
// The corners of what was drawn as the only thing of its group, for whoever bends it.
const cornersOf = (g) => { const a = g.children[0].children[0].geometry.attributes; a.position.needsUpdate = a.normal.needsUpdate = true; return { pos: a.position.array, nor: a.normal.array }; };

// ---------- cloth ----------
// A net of so many meshes, i to the right and j down, at(i, j) says where each knot of it lies: [along, down, x]. It is as thick as
// thick(i, j) says, on both sides of the net, and closed around its edge. Its corners: first what looks into his eyes, then the back.
const cache = {}, big = ([nu, nv]) => (nu * nv + nu + nv) * 36;
function sheet(nu, nv, at, thick, to, c = 0) {
  const w = nv + 1, n = (nu + 1) * w, all = big([nu, nv]), { pos, nor } = to || { pos: new Float32Array(all), nor: new Float32Array(all) }, { K, N, H } = (cache[nu + "x" + nv] ??= { K: new Float32Array(n * 3), N: new Float32Array(n * 3), H: new Float32Array(n) });
  for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) { const k = i * w + j; K.set(at(i, j), k * 3); H[k] = thick(i, j) / 2; }
  for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) {
    const k = (i * w + j) * 3, l = max(0, i - 1) * w * 3 + j * 3, r = min(nu, i + 1) * w * 3 + j * 3, t = (i * w + max(0, j - 1)) * 3, b = (i * w + min(nv, j + 1)) * 3;
    const ux = K[r] - K[l], uy = K[r + 1] - K[l + 1], uz = K[r + 2] - K[l + 2], vx = K[b] - K[t], vy = K[b + 1] - K[t + 1], vz = K[b + 2] - K[t + 2], x = vy * uz - vz * uy, y = vz * ux - vx * uz, z = vx * uy - vy * ux, d = hypot(x, y, z);
    if (d > 1e-12) { N[k] = x / d; N[k + 1] = y / d; N[k + 2] = z / d; } else { N[k] = N[k + 1] = 0; N[k + 2] = -1; }
  }
  const put = (k, s, m = s, e = 0, f = 0) => { const q = k * 3, h = H[k] * s; pos[c] = K[q + 2] + N[q + 2] * h; nor[c++] = N[q + 2] * m; pos[c] = K[q] + N[q] * h; nor[c++] = N[q] * m + e; pos[c] = K[q + 1] + N[q + 1] * h; nor[c++] = N[q + 1] * m + f; };
  for (const s of [1, -1]) for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const a = i * w + j, b = a + 1, d = a + w, e = d + 1; for (const k of s > 0 ? [a, b, d, b, e, d] : [a, d, b, b, d, e]) put(k, s); }
  // The edge: a narrow band from the front to the back, all the way round.
  const edge = (a, b, e, f) => { put(a, 1, 0.5, e, f); put(a, -1, -0.5, e, f); put(b, 1, 0.5, e, f); put(b, 1, 0.5, e, f); put(a, -1, -0.5, e, f); put(b, -1, -0.5, e, f); };
  for (let i = 0; i < nu; i++) { edge((i + 1) * w, i * w, 0, -1); edge(i * w + nv, (i + 1) * w + nv, 0, 1); }
  for (let j = 0; j < nv; j++) { edge(j, j + 1, -1, 0); edge(nu * w + j + 1, nu * w + j, 1, 0); }
  return { pos, nor };
}
// Several of them as one thing: [[how many meshes, at, thick], ...].
function sheets(list, to) { const all = list.reduce((a, q) => a + big(q), 0), t = to || { pos: new Float32Array(all), nor: new Float32Array(all) }; list.reduce((c, q) => (sheet(...q, t, c), c + big(q)), 0); return t; }
// What belongs to every corner of such a net, in the same order: fn(i, j, 1 in front and -1 behind, whether it is the edge).
function knots(nu, nv, fn) {
  const l = [], q = (i, j, s, rim) => l.push(fn(i, j, s, rim));
  for (const s of [1, -1]) for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) for (const [a, b] of s > 0 ? [[0, 0], [0, 1], [1, 0], [0, 1], [1, 1], [1, 0]] : [[0, 0], [1, 0], [0, 1], [0, 1], [1, 0], [1, 1]]) q(i + a, j + b, s);
  const edge = (a, b, c, d) => { q(a, b, 1, 1); q(a, b, -1, 1); q(c, d, 1, 1); q(c, d, 1, 1); q(a, b, -1, 1); q(c, d, -1, 1); };
  for (let i = 0; i < nu; i++) { edge(i + 1, 0, i, 0); edge(i, nv, i + 1, nv); }
  for (let j = 0; j < nv; j++) { edge(0, j, 0, j + 1); edge(nu, j + 1, nu, j); }
  return l;
}

// A colour as the light counts it, and the colours of a thing laid on anew: fn(corner, where to put them).
const light = (hex) => [16, 8, 0].map((n) => { const v = ((hex >> n) & 255) / 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; });
const paint = (g, fn) => { const a = g.children[0].children[0].geometry.attributes.color, l = a.array, q = [0, 0, 0]; for (let i = 0; i < a.count; i++) { fn(i, q); l[i * 3] = q[0]; l[i * 3 + 1] = q[1]; l[i * 3 + 2] = q[2]; } a.needsUpdate = true; };

// ---------- the rope ----------
// Five loops: three on the table, two in the grooves between them. thick: half of the rope, tied: where the knot sits, on the lower right.
// It is laid double, so two of them grow side by side behind his finger: the first goes from lane 0 to 2, the other from 1 over 3 to 4.
const COIL = { thick: 0.0196, mid: 0.156, tied: 0.72 }, LAY = 0.122, LANES = [[-2, 0], [0, 0], [2, 0], [-1, 1], [1, 1]].map(([p, q]) => [COIL.mid + p * COIL.thick * 0.98, q * COIL.thick * 1.72]);
const CUTS = [96, 134], onRing = (r, w, h) => [cos(w) * r, sin(w) * r, -h], turnOf = (w) => ((w % (2 * P)) + 2 * P) % (2 * P);
// How far out this rope lies after so many radians, and how high. Where it changes its lane the one that was there has left already.
function lane(k, t) {
  const go = (a, b, u) => [mix(a[0], b[0], u), mix(a[1], b[1], u)];
  return k ? go(go(LANES[1], LANES[3], soft(span(t, 2 * P - 1.5, 2 * P - 0.75))), LANES[4], soft(span(t, 4 * P - 2, 4 * P - 1.2))) : go(LANES[0], LANES[2], soft(span(t, 2 * P - 1, 2 * P - 0.05)));
}
// Where they end: the first is tucked in, the other one runs on to the place where it is tied, and there it becomes the knot.
const endOf = (k, { from, way }) => (k ? 4 * P + clamp(turnOf((COIL.tied - from) * way), 0.1, 2 * P - 1.95) : 4 * P - 0.78);
// From the table over all five of them and down to the table again, as tight as it goes: [how far out, how high].
const ARCH = (() => { const T = COIL.thick, r = T * 1.62, l = [[-2 * T, -T]]; for (let i = 0; i <= 30; i++) { const w = P - (i / 30) * P, c = cos(w), s = sin(w), q = LANES.map(([m, h]) => [m - COIL.mid, h]).reduce((m, k) => (k[0] * c + k[1] * s > m[0] * c + m[1] * s ? k : m)); l.push([q[0] + r * c, q[1] + r * s]); } l[0] = [l[1][0], -T]; l.push([l.at(-1)[0], -T]); return steps(l, 0.0104); })();
// The knot: three turns beside each other, then the free end, which runs out over the table to the right.
const KNOT = (() => {
  const l = [], n = ARCH.length - 1, T = COIL.thick, on = (j, i) => onRing(COIL.mid + ARCH[i][0], COIL.tied + 0.25 - j * 0.25 - (i / n - 0.5) * 0.13, ARCH[i][1]);
  for (let j = 0; j < 3; j++) for (let i = 0; i <= (j < 2 ? n : n - 4); i++) { const p = on(j, i); if (!i) l.push([...p, 0]); l.push([...p, T]); if (i === n) l.push([...p, 0]); }
  const a = l.at(-1), q = [a, [a[0] + 0.022, a[1] + 0.024, 0.004], [0.25, 0.1, 0], [0.262, 0.19, 0], [0.315, 0.2, 0], [0.348, 0.162, 0]];
  for (let i = 1; i <= 16; i++) { const m = q.map((v) => [...v]); for (let k = m.length - 1; k > 0; k--) for (let j = 0; j < k; j++) m[j] = m[j].map((c, h) => mix(c, m[j + 1][h], i / 16)); l.push([m[0][0], m[0][1], min(0, m[0][2]), T]); }
  let far = 0;
  return l.map((v, i) => { if (i) far += hypot(v[0] - l[i - 1][0], v[1] - l[i - 1][1], v[2] - l[i - 1][2]) * (v[3] && l[i - 1][3] ? 1 : 0); return [...v, (far * 2 * P) / LAY]; });
})();
// turned: so many radians of rope lie there, tie: how much of the knot. from, way: where he has begun, and which way round he goes.
function rope(turned, tie, how) {
  const T = COIL.thick, { from, way } = how;
  // How far it is twisted goes by the way along the rope itself.
  const loops = [0, 1].map((k) => { const end = endOf(k, how); let far = 0, was = 0; return Array.from({ length: CUTS[k] + 1 }, (_, i) => { const t = min(turned, (i / CUTS[k]) * end), [r, h] = lane(k, t), tip = turned >= end ? 1 : sqrt(span(turned - t, 0, 0.42)); return [...onRing(r, from + way * t, h), turned > 0 ? T * tip * mix(0.3, 1, soft(span(t, 0, 0.3))) * mix(1, 0.3, soft(span(t, end - 0.25, end))) : 0, ((far += (t - was) * r), (was = t), (far * 2 * P) / LAY)]; }); });
  const last = tie * (KNOT.length - 1), wide = 1 + 0.4 * (1 - soft(span(tie, 0.55, 0.95)));
  return [...loops, KNOT.map((_, i) => { const u = min(i, last), k = min(KNOT.length - 2, floor(u)), [a, b] = [KNOT[k], KNOT[k + 1]], m = a.map((c, j) => mix(c, b[j], u - k)); return [m[0], m[1], m[2] < 0 ? m[2] * wide : m[2], tie > 0 ? m[3] * sqrt(span(last - i, -1, 2)) : 0, m[4]]; })];
}

// ---------- the grass it is made of ----------
// Every stalk lies in the bundle first, then in the wreath, and at the end it is part of the rope: mid, half: where it lies along the
// bundle and how long it is, p, q: how far out and how high, spun: the rope and the loop into which it is spun.
const STALKS = 52, JOINTS = 6, TIE = -0.3;
const grass = (() => { const r = dice(77), of = (a, b) => mix(a, b, r()); return Array.from({ length: STALKS }, (_, i) => { const w = r() * 2 * P, far = sqrt(r()), p = of(-0.04, 0.05); return { mid: ((i + r()) / STALKS) * 2 - 1, half: of(0.2, 0.33), p, q: of(-0.012, 0.055), lean: of(-0.028, 0.034), wave: of(-0.008, 0.008), spun: [[0, 0], [1, 0], [0, 1], [1, 1], [1, 2]][i % 5], thick: of(0.0026, 0.0046), ear: r() < 0.42, side: cos(w) * far, up: sin(w) * far, off: of(-0.06, 0.06), long: of(0.86, 1), hue: r(), light: of(0.8, 1.14) }; }); })();
const STRAW = [0xdcc371, 0xc9a855, 0xb08f45, 0x9c8a4a, 0xe6d391];
// round: how far the bundle has bent itself into a wreath. The rest as in rope().
function stalks(round, turned, how) {
  const { from, way } = how, ends = [endOf(0, how), endOf(1, how)], R = COIL.mid, arc = max(0.002, round) * 2 * P * 0.99, long = mix(0.42, 2 * P * R, round), r0 = long / arc, middle = [mix(0.07, 0, round), mix(0, R, round) - r0];
  return grass.map((g) => Array.from({ length: JOINTS + 1 }, (_, i) => {
    const s = (i / JOINTS) * 2 - 1, open = mix(0.36, s > TIE ? 1.15 : 0.95, soft(span(abs(s - TIE), 0, 0.9)));
    // Along the bundle from -1 to 1, then the same around the ring.
    const t = mix(s * g.long + g.off, g.mid + s * g.half, round), fray = abs(s) ** 3 * (g.p > -0.01 ? 0.032 : -0.012);
    const p = mix(g.side * 0.062 * open, g.p + s * g.lean + fray + g.wave * sin(s * 5), round), q = mix(g.up * 0.05 * open + 0.024, g.q + 0.02 * s * s, round);
    const w = P / 2 - (t * arc) / 2;
    let a = middle[0] + cos(w) * (r0 + p), b = middle[1] + sin(w) * (r0 + p), h = q, thick = g.thick * (1 - 0.45 * abs(s)) * (g.ear && i === JOINTS - 1 ? 3 : g.ear && i === JOINTS - 2 ? 1.5 : i === JOINTS ? 0.3 : 1);
    if (turned > 0) {
      // As the end of the rope comes by, it takes the stalk with it: closer and closer around it, and then it is rope.
      const over = turnOf((w - from) * way), at = g.spun[1] * 2 * P + over, k = soft(span(turned - at, -0.6, 0.18));
      if (k > 0) { const [r, up] = lane(g.spun[0], min(at, ends[g.spun[0]])), dr = R + p - r, dh = q - up, spin = k * 3.4, c = cos(spin) * (1 - k), o = sin(spin) * (1 - k), far = r + dr * c - dh * o; a = cos(w) * far; b = sin(w) * far; h = up + dr * o + dh * c; thick *= k >= 1 ? 0 : 1 - 0.4 * k; }
    }
    return [a, b, -h, thick];
  }));
}
// Small hairs that stand out from it, each of them somewhere on one of the ropes.
const HAIRS = (() => { const r = dice(19); return Array.from({ length: 52 }, (_, i) => ({ k: i % 5 < 2 ? 0 : 1, t: r(), w: r() * 2 * P, lie: (r() - 0.5) * 2.4, far: mix(0.7, 1.5, r()) })); })();
function hairs(turned, how) {
  const { from, way } = how;
  return HAIRS.map(({ k, t, w, lie, far }) => { const at = t * (endOf(k, how) - 0.5) + 0.2, [r, h] = lane(k, at), T = COIL.thick, long = turned > at + 0.3 ? T * far : 0, p = r + cos(w) * T * 0.9, q = h + abs(sin(w)) * T * 0.9, v = from + way * at; return [[...onRing(p, v, q), long ? 0.0014 : 0], [...onRing(p + cos(w) * long, v + (way * lie * long) / r, q + abs(sin(w)) * long * 0.6), long ? 0.0007 : 0]]; });
}
const START = { from: COIL.tied + 1.95, way: 1 }, THIN = around(3);
// All of it as it is at one moment.
function twine(c, round, turned, tie, how = START) {
  tubes(stalks(round, turned, how), THIN, cornersOf(c.own("grass")));
  tubes(rope(turned, tie, how), STRANDS, cornersOf(c.own("+rope")));
  // The hairs are too thin for the chalk line: they are only there while he works on it.
  tubes(hairs(c.live ? turned : 0, how), THIN, cornersOf(c.own("+hair")));
  c.grow(c.own("+end"), span(tie, 0.9, 1));
  c.slide(c.own("+end"), tie > 0.5 ? 0 : -0.3, tie > 0.5 ? 0 : -0.16);
}

// ---------- the cloth ----------
// Woven from the far edge towards him, a hand's breadth with every stroke. Then the far half comes over and lies down on the near one.
// All of it is told on the open cloth: a from -w to w, d from the far edge (0) to the near one (long), the threads are a little longer.
const LOOM = { w: 0.215, long: 0.37, ends: 0.036, fold: 0.18, round: 0.015 }, WARP = 33, NODES = 12, FAR = -0.283;
const COLS = [-1, -0.93, -0.82, -0.7, -0.57, -0.43, -0.29, -0.14, 0, 0.14, 0.28, 0.41, 0.53, 0.63, 0.71, 0.78, 0.84, 0.9, 0.95, 1].map((v) => v * LOOM.w);
// Rows of knots: how far down, and how much of it is raw thread, for two thin stripes near both ends. Where two bands can meet, with three
// strokes or with two, there are two rows at the same place: one ends there, the other one begins.
const EDGE = [[0, 0], [0.012, 0], [0.023, 0], [0.027, 1], [0.037, 1], [0.041, 0], [0.049, 0], [0.052, 1], [0.055, 0]], AT = (k) => (LOOM.long * k) / 6;
const ROWS = [...EDGE, ...[0.069, 0.083, 0.097, 0.11, AT(2), AT(2), 0.137, 0.15, 0.158, 0.166, 0.173, 0.18, AT(3), AT(3), 0.193, 0.203, 0.216, 0.231, AT(4), AT(4), 0.262, 0.279, 0.297].map((d) => [d, 0]), ...EDGE.map(([d, q]) => [LOOM.long - d, q]).reverse()].map(([d, q], j, l) => ({ d, q, first: j > 0 && l[j - 1][0] === d }));
// Soft creases: [where: a, d, which way they run, how long, how wide, how high].
const CREASES = [[-0.15, 0.05, 0.7, 0.13, 0.017, 0.008], [-0.03, 0.09, 1.25, 0.1, 0.021, 0.007], [0.07, 0.11, 2.2, 0.12, 0.018, 0.0075], [-0.2, 0.13, 0.2, 0.09, 0.016, 0.006], [0.02, 0.02, 0.35, 0.1, 0.015, 0.005], [0.16, 0.08, 1.1, 0.07, 0.016, 0.006], [-0.1, 0.33, 0.5, 0.1, 0.015, 0.006], [0.12, 0.32, 2.7, 0.1, 0.014, 0.006]];
const ready = (list) => list.map(([a, d, w, long, wide, up]) => [a, d, cos(w), sin(w), 1 / long ** 2, 1 / wide ** 2, up]), CREASED = ready(CREASES);
function creased(list, a, d) {
  let h = 0;
  for (const q of list) { const x = a - q[0], y = d - q[1], t = x * q[2] + y * q[3], o = y * q[2] - x * q[3], e = o * o * q[5] + t * t * q[4]; if (e < 7) h += q[6] * Math.exp(-e); }
  return h;
}
const crease = (a, d) => creased(CREASED, a, d);
// Where a point of the open cloth lies when it is folded so far, from 0 to 1. The far edge comes a little later than the rest.
function folded(a, d, over) {
  const { fold, round: r, w } = LOOM, up = fold - d, wave = 0.003 * sin(a * 17 + d * 9) * sin(d * 21 + 1) + 0.0018 * sin(a * 31 - d * 14), soften = over ** 3;
  let b = d, h = max(0.0115, 0.0125 + wave) + 0.003 * (a / w) ** 2 + crease(a, d) * soften * 1.35;
  if (up > 0 && over > 0) {
    const turn = over * P, bend = (-1.7 * sin(over * P)) / fold, n = 14, step = up / n, low = d > 0.06 ? 0 : 1;
    b = fold; h = max(0.0115, 0.0125 + wave * (1 - over));
    for (let i = 0; i < n; i++) { const s = (i + 0.5) * step, v = min(turn, s / r) + bend * max(0, s - r * turn) * 0.9; b -= cos(v) * step; h += sin(v) * step; }
    // On top it lies softly: high at the fold, flat towards its edge, a little askew, and one corner has turned over.
    h += soften * (wave * 1.4 + crease(a, d) * 1.5 - 0.015 * span(up, 0.04, fold));
    a += over * (0.006 - up * 0.045) + soften * 0.004 * sin(d * 40) * (abs(a) / w) ** 3;
    b += soften * 0.006 * sin(a * 11 + 1);
    const far = (a - w - d * 1.05 + 0.074) / 1.45, q = low * far, ear = soft(span(over, 0.8, 1)) * 2.72, r2 = 0.0095;
    if (q > 0 && ear > 0) { const v = min(ear, q / r2), rest = max(0, q - r2 * ear), go = (r2 * sin(v) + rest * cos(ear) - q) / 1.414; a += go; b += go; h += r2 * (1 - cos(v)) + rest * sin(ear) * 0.8; }
  }
  return [a, b + FAR + (a / w) ** 2 * 0.0025 - 0.001, -h];
}
// hank: how far the threads have come out of their skein. hum: how much they still swing.
const strands = (() => { const r = dice(23); return Array.from({ length: WARP }, (_, i) => { const w = r() * 2 * P, far = sqrt(r()); return { a: -LOOM.w + 0.006 + (i / (WARP - 1)) * (2 * LOOM.w - 0.012), side: cos(w) * far, up: sin(w) * far, top: mix(0.6, 1.15, r()), end: mix(0.6, 1.15, r()), bow: mix(-0.0075, 0.0075, r()), bow2: mix(-0.0075, 0.0075, r()), light: mix(0.84, 1.12, r()), beat: r() * 6, slip: mix(-0.02, 0.02, r()) }; }); })();
function warp(hank, over, hum) {
  const { long, ends } = LOOM;
  return strands.map((g) => Array.from({ length: NODES + 1 }, (_, i) => {
    // The last three pieces at each end are the fringe: it hangs down to the table, every thread with a bend of its own.
    const near = i > NODES / 2, out3 = max(0, (near ? i - NODES + 3 : 3 - i) / 3), t = (i / NODES) * 2 - 1, u = out3 ? (near ? long + ends * g.end * out3 : -ends * g.top * out3) : ((i - 3) / (NODES - 6)) * long;
    const p = folded(g.a + (near ? g.bow2 : g.bow) * out3 * (0.4 + out3) + hum * 0.012 * sin((t + 1) * P * 0.5) * sin(g.beat + hum * 40), u, over), thin = i === 0 || i === NODES;
    p[2] = p[2] + 0.0028 * (1 - out3) - min(0, p[2] + 0.002) * 0.55 * out3 ** 2;
    if (hank < 1) {
      // A twisted skein, tied before both its ends, and there it runs out into tassels.
      const s = t * 0.165 + g.slip * 0.6, neck = abs(s) / 0.13, wide = neck < 1 ? mix(0.016, 0.046, sqrt(1 - neck ** 3)) : mix(0.016, 0.036, span(neck, 1, 1.4)), w = Math.atan2(g.up, g.side) + s * 15, f = hypot(g.side, g.up) * wide, q = [s, cos(w) * f + 0.012 * sin(s * 13), -(0.034 + sin(w) * f * 0.8)];
      for (let k = 0; k < 3; k++) p[k] = mix(q[k], p[k], hank);
    }
    // Where the finished cloth covers them they are part of it.
    return [...p, thin ? 0.002 : over > 0 && !out3 && i !== 3 && i !== NODES - 3 ? 0 : 0.0029];
  }));
}
// wove: how many bands of it are woven, of so many. way: from which side the last one comes, 1 is from the left.
function woven(wove, over, bands = 3, way = 1) {
  const { w, long } = LOOM, band = min(bands - 1, floor(wove)), done = wove >= bands ? 1 : wove - band, high = long / bands, from = band * high;
  // As long as nothing is woven all of it is one single point.
  if (wove <= 0) return () => [0, FAR + LOOM.fold + 0.1, -0.004];
  return (i, j) => {
    const { d, first } = ROWS[j], a = COLS[i], t = (d - from) / high;
    if (wove >= bands || t < -1e-9 || (abs(t) < 1e-9 && !first && j)) return folded(a, d, over);
    if (t > 1 + 1e-9 || (abs(t - 1) < 1e-9 && first)) return folded(-way * w, from + high, over);
    // Behind the shuttle: closed in the middle of the band first, round like the stroke of a brush.
    const front = -w + 2 * w * 1.24 * done - 0.1 * ((t - 0.45) / 0.55) ** 2 - 0.004;
    return folded(way > 0 ? min(a, max(-w, front)) : max(a, min(w, -front)), d, over);
  };
}
// The shuttle: pointed wood at both ends and white yarn between them.
const SHUTTLE = 15, spindle = (a, b, x, big) => [Array.from({ length: SHUTTLE + 1 }, (_, i) => { const t = (i / SHUTTLE) * 2 - 1, yarn = abs(t) < 0.5; return [a + t * 0.082, b, x, big * (yarn ? 0.0175 * (1 - 0.5 * t * t) + (i % 2) * 0.0008 : 0.013 * (1 - ((abs(t) - 0.5) / 0.5) ** 2) + 0.0005)]; })], ROUND = around(8);
const NU = COLS.length - 1, NV = ROWS.length - 1, hem = (i, j) => (i === 0 || j === 0 || i === NU || j === NV ? 0.0036 : 0.0058);
// All of it at one moment. at: where the shuttle is, from -1 to 1.
function loom(c, { hank = 1, wove = 0, over = 0, hum = 0, shuttle = 0, at = -1, bands = 3, way = 1 }) {
  tubes(warp(hank, over, hum), THIN, cornersOf(c.own("threads")));
  sheet(NU, NV, woven(wove, over, bands, way), wove > 0 ? hem : () => 0, cornersOf(c.own("+cloth")));
  tubes(spindle(shuttle ? at * 0.262 : 0, FAR + ((min(bands - 1, floor(wove)) + 0.45) * LOOM.long) / bands, shuttle ? -0.03 : -0.008, shuttle), ROUND, cornersOf(c.own("+shuttle")));
}

// ---------- the bandage ----------
// A strip, so long and half so wide. So much of it goes into the roll, which gets so thick, and each turn lies so far outside the one before.
const GAUZE = { long: 1, half: 0.1, into: 0.7, core: 0.011, turn: 0.0212, left: -0.5 }, NS = 102, NB = 8, BERRY = 0.485, MID = -0.035;
// Folded four times it lies there at first: [along, how high] after so much of it.
const PACK = (() => { const l = [[-0.115, 0]], fold = [0.23, 0.46, 0.69, 0.92], r = 0.0068, n = 400, step = GAUZE.long / n; for (let i = 0; i < n; i++) { const s = (i + 0.5) * step; let w = 0; fold.forEach((f, k) => { const u = clamp((s - f) / (P * r) + 0.5); w += (k % 2 ? -1 : 1) * u * P; }); const [a, h] = l.at(-1); l.push([a + cos(w) * step, h + sin(w) * step]); } return l; })();
const rip = (() => { const r = dice(61); return Array.from({ length: NS + 1 }, () => [mix(-0.004, 0.003, r()), mix(-0.003, 0.004, r())]); })();
// open: how far the packet has unfolded, rolled: how much of the winding is done, flap: how high the free end is still in the air.
function strip(s, v, { open = 1, rolled = 0, flap = 0 }) {
  const { half, into, core, turn, left } = GAUZE, long = GAUZE.long, k = clamp(floor((s / long) * NS), 0, NS), in2 = into * rolled, b0 = v * half + (abs(v) > 0.99 ? rip[k][v > 0 ? 1 : 0] * (s < in2 ? 0.3 : 1) : 0), wave = 0.0022 * sin(s * 23 + v) * sin(v * 2.4 + s * 7);
  let a = left + s - 0.5 * in2, h = 0.0095 + wave, b = b0;
  if (open < 1) {
    const q = PACK[clamp(Math.round((s / long) * (PACK.length - 1)), 0, PACK.length - 1)], back = floor(s / 0.23) % 2, t = (s % 0.23) / 0.23;
    a = mix(MID + q[0], a, open); h = mix(0.004 + q[1] * 1.15 + wave * 0.6, h, open) + sin(open * P) * (0.02 + 0.075 * back * sin(t * P));
    b = b0 * mix(1 + 0.03 * sin(q[1] * 60), 1, open);
  }
  if (rolled > 0) {
    const R = sqrt(core ** 2 + (turn * in2) / P), at = left + 0.5 * in2;
    if (s < in2) { const r = sqrt(core ** 2 + (turn * max(0, s)) / P), w = (2 * P * (R - r)) / turn; a = at - r * sin(w); h = 0.0095 + R - r * cos(w); b = b0 + 0.0045 * sin(w * 0.8 + 1) * rolled; }
    else { const t = (s - in2) / max(0.05, long - in2), free = rolled ** 2; b = b0 + free * 0.04 * t ** 2; a -= free * 0.02 * t * v; h += free * (0.011 * sin(t * P * 1.6) ** 2 * (1 + 0.5 * v) + flap * 0.11 * sin(t * P * 0.75) * t); }
  }
  return [a, b, -h];
}
const puffed = (how) => (i, j) => { const s = (i / NS) * GAUZE.long, in2 = GAUZE.into * (how.rolled || 0), r = sqrt(GAUZE.core ** 2 + (GAUZE.turn * s) / P), e = j === 0 || j === NB ? 0.86 : 1; return e * mix(0.0062, min(0.0178, r * 1.6), how.rolled ? soft(span(in2 - s, 0, 0.05)) : 0); };
const ragged = (() => { const r = dice(12); return Array.from({ length: 22 }, (_, i) => ({ end: i < 15 ? 1 : 0, v: i < 15 ? ((i + 0.5) / 15) * 2 - 1 : ((i - 14.5) / 7) * 2 - 1, long: mix(0.012, 0.03, r()), bow: mix(-0.01, 0.01, r()) })); })();
// The finished roll as the pen draws it: both edges of the strip, from the core outwards, its back and its free end.
const rollLines = (to) => { const how = { rolled: 1 }, long = GAUZE.long, at = (s, v) => to(strip(s, v, how)).slice(0, 2), run = (v, from) => Array.from({ length: 90 }, (_, i) => at(mix(from, long, i / 89), v)); return [run(1, 0), run(-1, 0.55), [at(long, -1), at(long, 1)], ...[0.3, 0.52].map((s) => [at(s, -1), at(s, 1)])]; };
// The torn threads at both its ends.
const torn = (how) => ragged.map(({ end, v, long, bow }) => [0, 0.5, 1].map((t) => { const p = strip(end ? GAUZE.long : 0, v, how), q = strip(end ? GAUZE.long - 0.01 : 0.01, v, how), w = Math.atan2(p[1] - q[1], p[0] - q[0]), gone = !end && how.rolled > 0; return [p[0] + cos(w) * long * t * (gone ? 0 : 1), p[1] + sin(w) * long * t * (gone ? 0 : 1) + bow * t * t, p[2] * (1 - 0.6 * t), gone ? 0 : 0.0023 * (1 - 0.5 * t)]; }));
// The juice: one big spot where the berries lie and drops where it has splashed: [where on the strip, across, how big, how many meshes,
// when it comes]. A skin as thick as the strip and a little more, so it is seen on both sides of it and goes round with the roll.
const SPOTS = [[BERRY, 0.004, 0.046, 10, 0], [0.855, 0.016, 0.029, 6, 0.3], [0.6, 0.056, 0.0125, 3, 0.35], [0.36, -0.05, 0.014, 3, 0.3], [0.915, -0.05, 0.013, 3, 0.45], [0.795, -0.058, 0.0095, 3, 0.5], [0.655, -0.03, 0.009, 3, 0.4]];
// One spot: a square net, its corners pulled in to a circle and its edge as uneven as juice runs. on(along, across): where that is.
const spot = (p, q, r, n, k, on, thick) => [n, n, (i, j) => { const x = (i / n) * 2 - 1, y = (j / n) * 2 - 1, u = x * sqrt(1 - (y * y) / 2), v = y * sqrt(1 - (x * x) / 2), w = Math.atan2(v, u), edge = r * (n > 4 ? 1 + 0.11 * sin(w * 3 + k) + 0.1 * sin(w * 5 + 2) + 0.07 * sin(w * 8 + k) : 1 + 0.1 * sin(w * 2 + k)); return on(p + u * edge, q + v * edge); }, thick];
// Deep in the middle, and paler where it has only soaked on. soaks: on cloth its edge runs out.
const stain = (list, soaks) => { const far = list.flatMap(([n]) => knots(n, n, (i, j) => max(abs((i / n) * 2 - 1), abs((j / n) * 2 - 1)))); return (c, a, b, x, i) => { const v = far[i], pale = soaks ? 0.42 * span(v, 0.7, 1) : 0; c.multiplyScalar(mix(0.72, 1.08, v)); c.setRGB(mix(c.r, 0.86, pale), mix(c.g, 0.6, pale), mix(c.b, 0.5, pale)); }; };
const juice = (how, grown) => SPOTS.map(([p, q, r, n, late], k) => { const thick = puffed(how)((p / GAUZE.long) * NS, 1) + 0.0026; return spot(p, q, r * soft(span(grown, late, late + (1 - late) * 0.9)) + 0.0001, n, k, (l, m) => strip(clamp(l, 0, GAUZE.long), clamp(m / GAUZE.half, -0.97, 0.97), how), () => thick); });
// Round things: berries. [along, down, how high its middle is, how thick, how many corners around it and from pole to pole].
function globes(list) {
  const pos = [], nor = [];
  for (const [a, b, h, r, n = 12, m = 8] of list) for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) for (const [k, l] of [[0, 0], [1, 0], [0, 1], [1, 0], [1, 1], [0, 1]]) { const w = ((i + k) / n) * 2 * P, v = ((j + l) / m) * P, q = [-cos(v), sin(v) * cos(w), sin(v) * sin(w)]; pos.push(q[0] * r * 0.94 - h, a + q[1] * r, b + q[2] * r); nor.push(...q); }
  return { pos, nor };
}
// Three berries on a twig with two leaves, around a point as high as up.
function sprig(o, m, n, up) {
  const spots = [[-0.036, 0.012], [0.034, 0.02], [-0.002, -0.038]].map(([a, b]) => [m + a, n + b]), leaf = ([w, l], d, side) => [m + 0.004 + cos(w) * d * l - sin(w) * side * 0.021 * sin(P * (0.08 + 0.92 * d) ** 0.8), n - 0.07 + sin(w) * d * l + cos(w) * side * 0.021 * sin(P * (0.08 + 0.92 * d) ** 0.8)], both = [[-2.5, 0.074], [-0.55, 0.068]];
  const stems = [[[m - 0.034, n + 0.006, -0.05 - up], [m - 0.012, n - 0.05, -0.06 - up], [m + 0.008, n - 0.086, -0.052 - up]], [[m + 0.032, n + 0.012, -0.05 - up], [m + 0.012, n - 0.04, -0.062 - up], [m, n - 0.07, -0.056 - up]]];
  spots.forEach(([a, b], i) => { const g = o.own("berry" + i, [a, b, -0.004 - up]), eye = [a + 0.008, b + 0.007, 0.063 + up, 0.0068, 6, 4]; g.net("shiny", 0xffffff, globes([[a, b, 0.036 + up, 0.034], eye]), { lines: [], ink: (c, p, q, x, k) => c.setHex(k < 576 ? 0xc3202c : 0x4d0e14) }); });
  const t = o.own("twig", [m, n - 0.05, -0.03 - up]);
  t.net("plain", 0xffffff, (() => { const l = tubes(stems.map((s) => s.map((p) => [...p, 0.0036])), around(5)), g = sheets(both.map((q) => [5, 4, (i, j) => { const u = i / 5, e = (j / 4) * 2 - 1, [a, b] = leaf(q, u, e); return [a, b, -(0.052 + up + 0.012 * sin(u * P) - 0.007 * abs(e) - 0.016 * u * u)]; }, () => 0.002])); return { pos: [...l.pos, ...g.pos], nor: [...l.nor, ...g.nor] }; })(), { lines: [], ink: (c, a, b, x, i) => c.setHex(i < 120 ? 0x6a5230 : 0x5f8f45) });
  const ring = ([a, b]) => Array.from({ length: 19 }, (_, i) => [a + cos((i / 9) * P) * 0.034, b + sin((i / 9) * P) * 0.034]);
  o.own("_page").net("plain", 0, { pos: [] }, { lines: [...stems.map((l) => l.map((p) => p.slice(0, 2))), ...both.map((q) => [...[0, 0.2, 0.4, 0.6, 0.8, 1].map((d) => leaf(q, d, 1)), ...[1, 0.8, 0.6, 0.4, 0.2, 0].map((d) => leaf(q, d, -1))]), ...spots.map(ring)] });
}
// They get flat and wide under their own fall and burst, twig and leaves hop aside.
function burst(c, u) {
  const flat = soft(span(u, 0, 0.35)), v = (1 - span(u, 0.4, 1)) ** 0.7, t = c.own("twig");
  for (let i = 0; i < 3; i++) { const g = c.own("berry" + i); g.visible = v > 0.02; g.scale.set(max(0.01, mix(1, 0.16, flat) * v), max(0.01, mix(1, 1.75, flat) * v), max(0.01, mix(1, 1.6, flat) * v)); }
  c.slide(t, -0.05 * out(u), -0.1 * out(u), -0.12 * sin(u * P));
  c.grow(t, 1 - span(u, 0.55, 1));
  t.rotation.x = -1.4 * u;
}
const WHITE = light(0xfff4e0).map((v) => v * 1.08), RAW = light(0xc6a56c);
let kept = null;
// What stays the same about a corner of the strip: how far along it is, which side, whether it is the edge, how light, and the woven stripes at its end.
const flax = () => (kept ??= (() => { const r = dice(31), rows = Array.from({ length: NS + 1 }, () => mix(0.94, 1.03, r())); return knots(NS, NB, (i, j, side, rim) => { const s = (i / NS) * GAUZE.long, e = GAUZE.long - s; return [s, side, rim ? 1 : 0, rows[i] * (0.97 + 0.03 * ((j * 7) % 3)), (e > 0.025 && e < 0.043) || (e > 0.055 && e < 0.065) ? 0.85 : 0]; }); })());
// Inside the roll it is dark, so at its end one sees turn after turn.
const shade = (how) => { const l = flax(), in2 = GAUZE.into * (how.rolled || 0); return (i, q) => { const [s, side, rim, tone, raw] = l[i], inn = how.rolled ? span(in2 - s, 0, 0.03) : 0, dark = tone * (1 - inn * (rim ? (side < 0 ? -0.1 : -0.95) : side > 0 ? 0.66 : 0)); for (let k = 0; k < 3; k++) q[k] = dark * mix(WHITE[k], RAW[k], raw); }; };
// c: the strip, wet: what the berries leave behind.
function gauze(c, wet, how, grown) {
  // Its threads run along the strip itself: laid once, and then they bend with it.
  const web = c.own("strip").children[0].children[0], uv = web.geometry.attributes.uv;
  if (!web.userData.laid) { const l = knots(NS, NB, (i, j) => [((i / NS) * GAUZE.long) * 7.1, ((j / NB) * 2 - 1) * GAUZE.half * 7.1]); l.forEach(([a, b], i) => uv.setXY(i, a, b)); uv.needsUpdate = web.userData.laid = true; }
  sheet(NS, NB, (i, j) => strip((i / NS) * GAUZE.long, (j / NB) * 2 - 1, how), puffed(how), cornersOf(c.own("strip")));
  paint(c.own("strip"), shade(how));
  tubes(torn(how), THIN, cornersOf(c.own("torn")));
  if (wet) sheets(juice(how, grown), cornersOf(wet.own("+juice")));
}

// ---------- the first aid bag ----------
// A soft body, told by u from its left side (-1) to its right (1) and v from its upper edge (-1) to its lower one (1). high: its belly.
const BAG = { w: 0.25, mid: 0.02, half: 0.178, high: 0.082 }, BUMPS = ready([[-0.17, 0.12, 0.8, 0.07, 0.016, 0.006], [0.18, 0.13, 2.3, 0.07, 0.016, 0.006], [-0.19, -0.07, 2.2, 0.06, 0.014, 0.005], [0.2, -0.05, 0.9, 0.06, 0.014, 0.005], [-0.06, 0.165, 0.2, 0.06, 0.012, 0.004], [0.1, 0.17, 2.9, 0.05, 0.012, 0.004]]);
const full = (t) => sqrt(max(0, 1 - abs(t) ** 2.8));
// A square whose corners are round: so far each of its points has to come in, on the way to the middle.
const round = (u, v, n = 4.6) => { const m = max(abs(u), abs(v)) || 1; return ((abs(u) / m) ** n + (abs(v) / m) ** n) ** (-1 / n); };
const place = (u, v) => { const k = round(u, v); return [BAG.w * u * k, BAG.mid + BAG.half * v * k]; };
const belly = (u, v, up = 0) => { const [a, b] = place(u, v); return [a, b, -((BAG.high + creased(BUMPS, a, b)) * full(u) * full(v) + 0.004 + up)]; };
const front = (a, b, up = 0) => { const p = a / BAG.w, q = (b - BAG.mid) / BAG.half, k = round(p, q); return belly(clamp(p / k, -1, 1), clamp(q / k, -1, 1), up); };
// The zip runs across it near the upper edge. As far as z it is closed, beyond that its lower lip hangs open.
// Its line is a smooth bend on the bag itself, looked for once in every column.
const ZIP = Array.from({ length: 101 }, (_, i) => { const u = i / 50 - 1; let v = -0.79; for (let n = 0; n < 9; n++) { const [a, b] = place(u, v); v += (BAG.mid + BAG.half * (0.17 * (a / BAG.w) ** 2 - 0.79) - b) / BAG.half; } return v; });
const zipAt = (u) => { const t = clamp((u + 1) * 50, 0, 99.999), i = floor(t); return mix(ZIP[i], ZIP[i + 1], t - i); }, SHUT = 0.86, mouth = (u, z) => { const t = (u - z) / max(0.02, SHUT - z); return z >= SHUT || t <= 0 || t >= 1 ? 0 : 0.4 * sin(P * t ** 0.85) ** 0.75 * sqrt((SHUT - z) / (2 * SHUT)); };
const SIDE = Array.from({ length: 23 }, (_, i) => sin(((i / 22) * 2 - 1) * P * 0.5) * 0.4 + ((i / 22) * 2 - 1) * 0.6), DOWN = [0, 0.03, 0.036, 0.1, 0.22, 0.36, 0.5, 0.64, 0.76, 0.86, 0.93, 0.98, 1], BACK = [0, 0.06, 0.2, 0.45, 0.8, 0.84, 1];
// Its flap with the round corners, sewn on along its upper edge.
const FLAP = { w: 0.186, top: -0.05, low: 0.136 }, FI = 16, FJ = 10, flapAt = (i, j) => { const u = (i / FI) * 2 - 1, t = j / FJ, v = max(0, t * 2 - 1), k = v ? round(u, v, 6) : 1, m = (FLAP.top + FLAP.low) / 2; return front(FLAP.w * u * k, v ? m + (FLAP.low - m) * v * k : mix(FLAP.top, FLAP.low, t), mix(0.003, 0.0105, soft(span(t, 0, 0.3)))); };
const hull = (z) => [[SIDE.length - 1, DOWN.length - 1, (i, j) => { const u = SIDE[i], g = mouth(u, z), v = mix(zipAt(u) + g, 1, DOWN[j]), p = belly(u, v); p[2] -= g * 0.05 * (1 - DOWN[j]) ** 3; return p; }, () => 0.004], [SIDE.length - 1, BACK.length - 1, (i, j) => belly(SIDE[i], mix(-1, zipAt(SIDE[i]), BACK[j]), j === BACK.length - 1 ? 0.0015 : 0), () => 0.004], [FI, FJ, flapAt, () => 0.011]];
// The teeth: one row on each lip, they only meet where it is closed.
const TEETH = Array.from({ length: 31 }, (_, i) => (i / 30) * 2 * SHUT - SHUT), teeth = (z) => TEETH.flatMap((u, i) => [0, 1].map((k) => { const x = u + (k ? 0.028 : 0), g = mouth(x, z), v = zipAt(x) + (k ? g : 0), p = belly(x, v - 0.02 + k * 0.012, 0.003 + (k ? g * 0.05 : 0)), q = belly(x, v + 0.002 + k * 0.022, 0.003 + (k ? g * 0.05 : 0)); return [[...p, 0.0034], [...q, 0.0034]]; }));
// The colour: his finger takes the juice with it. First way: the middle, second way back: everything else.
const wetAt = (a, b) => { const second = abs(b - 0.045 - 0.014 * sin(a * 21)) > 0.078 + 0.012 * sin(a * 34 + 1); return (second ? 1 : 0) + ((second ? BAG.w - a : a + BAG.w) / (2 * BAG.w)) * 0.84 + 0.03 * sin(b * 90 + a * 40); }, soaked = (when, u) => soft(span(u * 2.12 - when, 0, 0.13));
const CREAM = light(0xf0e9d8), BERRYRED = light(0xb5322b), TAPING = light(0x3b2c28);
let cloth = null, rim = null;
const weaveOf = () => (cloth ??= (() => { const r = dice(47), slub = Array.from({ length: 40 }, () => mix(0.9, 1.06, r())), list = hull(SHUT); return list.flatMap(([nu, nv, at], k) => knots(nu, nv, (i, j, side, edge) => { const [a, b] = at(i, j); return [wetAt(a, b), slub[(j * 3 + k * 11 + (i >> 1)) % 40] * (k === 2 && edge ? 0.66 : 1), (k === 0 && j < 2) || (k === 1 && j > 4) ? 1 : 0]; })); })());
const PIPING = around(6), PIPE = (() => { const l = []; for (let i = 0; i <= 52; i++) { const t = (i / 52) * 4, k = floor(t) % 4, e = (t % 1) * 2 - 1, [u, v] = [[e, -1], [1, e], [-e, 1], [-1, -e]][k], [a, b] = place(u, v); l.push([a, b, -0.011, 0.0072]); } return l; })();
// z: how far the zip is closed, from 0 to 1. wet: how much of it he has coloured, from 0 to 1.
const coloured = (list, u) => (i, q) => { const [when, tone, tape] = list[i], m = soaked(when, u); for (let k = 0; k < 3; k++) q[k] = tone * (tape ? TAPING[k] : mix(CREAM[k], BERRYRED[k], m)); };
const pipeOf = () => (rim ??= each([PIPE], PIPING, (k, i) => [wetAt(PIPE[i][0], PIPE[i][1]), 0.74, 0]));
function zipper(c, z) { const bag = c.part("bag"), at = mix(-SHUT, SHUT, z); sheets(hull(z >= 1 ? SHUT : at), cornersOf(bag.own("cloth"))); tubes(teeth(z >= 1 ? SHUT : at), THIN, cornersOf(bag.own("teeth"))); const p = belly(at, zipAt(at)), q = belly(SHUT, zipAt(SHUT)); c.slide(bag.own("slider"), p[0] - q[0], p[1] - q[1], p[2] - q[2]); }
function colour(c, u) { paint(c.own("cloth"), coloured(weaveOf(), u)); paint(c.own("pipe"), coloured(pipeOf(), u)); }

// ---------- the cross ----------
const CROSS = { b: 0.036, half: 0.079, arm: 0.0285 }, bars = (m) => { const { b, half, arm } = CROSS, h = half + m, w = arm + m; return [[-w, w, b - h, b + h, 3, 12], [-h, -w, b - w, b + w, 5, 3], [w, h, b - w, b + w, 5, 3]]; };
const white = () => bars(0).map(([a0, a1, b0, b1, nu, nv]) => [nu, nv, (i, j) => front(mix(a0, a1, i / nu), mix(b0, b1, j / nv), 0.0168), () => 0.0016]);
// The tape over it. laid: how much of it sticks, first down, then across. peel: how far it has come off, fly: how far it is gone.
const WAY = [0.8, 0.6], tape = ({ laid = 1, peel = 0, fly = 0 }) => bars(0.0025).map(([a0, a1, b0, b1, nu, nv], k) => [nu, nv, (i, j) => {
  const { b: m, half } = CROSS, down = span(laid, 0, 0.5), over = span(laid, 0.5, 1), top = m - half, a = k ? min(mix(a0, a1, i / nu), mix(-half - 0.003, half + 0.003, over)) : mix(a0, a1, i / nu), b = k ? mix(b0, b1, j / nv) : min(mix(b0, b1, j / nv), mix(top - 0.003, m + half + 0.003, down)), p = front(a, b, 0.0205);
  if (peel > 0) {
    // As when one pulls off a plaster: a fold runs through it, and what is off lies upside down over the rest.
    const d = a * WAY[0] + (b - m) * WAY[1], r = 0.019, c = mix(-0.09, 0.168, peel), e = c - d;
    if (e > 0) { const go = (e < P * r ? c - r * sin(e / r) : c + e - P * r) - d; p[0] += go * WAY[0]; p[1] += go * WAY[1]; p[2] -= r * (1 - cos(min(e / r, P))) + 0.02 * span(e, P * r, 0.3); }
  }
  if (fly > 0) { const q = [0.1 + fly * 0.3, m + 0.06 + fly * 0.2, -0.1 - fly * 0.16], v = fly >= 1 ? 1 : fly ** 2; for (let n = 0; n < 3; n++) p[n] = fly >= 1 ? [0, m, -0.09][n] : mix(p[n] + [fly * 0.26, fly * 0.18, -fly * 0.1][n], q[n], v); }
  return p;
}, () => 0.0024]);
// His bandage from before, only smaller.
const SMALL = 0.62, rolled = (m, n, up) => { const how = { rolled: 1 }, small = ([a, b, x]) => [m + (a - MID) * SMALL, n + b * SMALL, x * SMALL - up]; return { cloth: [44, 2, (i, j) => small(strip((i / 44) * GAUZE.long, j - 1, how)), (i) => puffed(how)((i / 44) * NS, 1) * SMALL], juice: [[BERRY, 0.004, 0.046, 6], [0.855, 0.016, 0.029, 4]].map(([p, q, r, k], i) => spot(p, q, r, k, i, (l, b) => small(strip(clamp(l, 0, GAUZE.long), clamp(b / GAUZE.half, -0.97, 0.97), how)), () => puffed(how)((p / GAUZE.long) * NS, 1) * SMALL + 0.003)) }; };

export const KIT = {
  // ---------------------------------------------------------------- a bundle of grass, and behind his circling finger it is rope
  rope: {
    where: "hand", scale: 460, at: [30, -6], show: "sway", left: "fiber",
    parts: [
      {
        id: "sheaf", name: "Пучок", at: [-198, 97, -8], from: [-0.06, 0.05], sound: "rope",
        draw(o) {
          const done = stalks(1, 99, START), bundle = stalks(0, 0, START), r = dice(5), lines = rope(99, 1, START), T = COIL.thick, [ea, eb] = KNOT.at(-1), [fa, fb] = KNOT.at(-4), run = Math.atan2(eb - fb, ea - fa);
          // It lies there tied with a stalk. The page shows it like that.
          o.own("_tie").net("plain", 0x7c6a34, tubes([Array.from({ length: 25 }, (_, i) => { const w = (i / 24) * 4.4 * P; return [0.07 + TIE * 0.21 + (i / 24 - 0.5) * 0.02, cos(w) * 0.03, -0.024 - sin(w) * 0.024, 0.0052]; })], around(5)), { lines: bundle.filter((_, i) => i % 3 === 0).map((l) => l.map((p) => p.slice(0, 2))) });
          const hue = each(done, THIN, (k) => grass[k]);
          o.own("grass").net("plain", 0xffffff, tubes(done, THIN), { lines: [], ink: (c, a, b, x, i) => c.setHex(STRAW[floor(hue[i].hue * 4.99)]).multiplyScalar(hue[i].light) });
          // Dark between the strands, every piece of them a little different, and darker where the loops touch.
          const spots = Array.from({ length: 251 }, () => mix(0.8, 1.14, r())), tone = each(lines, STRANDS, (k, i, j) => STRANDS[j][3] * (STRANDS[j][3] < 0.5 ? 1 : spots[(i + floor(j / 3) * 83 + (j % 3) * 31 + k * 47) % 251]));
          o.own("+rope").net("plain", 0xd2b987, tubes(lines, STRANDS), { ink: (c, a, b, x, i) => c.multiplyScalar(tone[i] * mix(0.62, 1, span(-x, -T * 0.9, T * 1.1))) });
          o.own("+hair").net("plain", 0xead7a6, tubes(hairs(99, START), THIN), { lines: [] });
          // Its end is bound with thread, and what stands out of it is loose again.
          const e = o.own("+end", [ea, eb, 0]), at = (d, side = 0, x = 0) => [ea + cos(run) * d - sin(run) * side, eb + sin(run) * d + cos(run) * side, x];
          e.net("plain", 0x6b4a2c, tubes([Array.from({ length: 27 }, (_, i) => { const w = (i / 26) * 5 * P; return [...at(-0.012 + (i / 26) * 0.022, cos(w) * T * 0.92, -sin(w) * T * 0.92), 0.0036]; })], around(5)), { thin: true });
          e.net("plain", 0xe2cb98, tubes(Array.from({ length: 13 }, (_, i) => { const w = i * 2.4, f = sqrt(i / 13) * T * 0.9, l = mix(0.03, 0.05, r()); return [[...at(0.004, cos(w) * f, sin(w) * f), 0.0042], [...at(0.004 + l * 0.5, cos(w) * f * 1.25, sin(w) * f * 1.1), 0.0034], [...at(0.004 + l, cos(w) * f * 2, min(T * 0.9, sin(w) * f * 1.6)), 0.0012]]; }), THIN), { lines: [] });
        },
        act: { sec: 0.34, show(u, c) { twine(c, out(u), 0, 0); } },
      },
    ],
    last: {
      do: "turn", text: "Скрутите верёвку", at: [0, 0], r: 0.154, turns: 2, sound: "desk-wind",
      show(u, c) {
        const q = c.q;
        // Where he has put his finger down, there the rope begins, and it grows the way he goes.
        if (!c.live || u < 0.05) { const w = c.live && c.tool ? Math.atan2(c.tool[1], c.tool[0]) : null; if (w === null) q.twist = START; else if (!q.twist || q.twist === START) q.twist = { from: w, way: 1 }; else { const d = w - q.twist.from, e = d - Math.round(d / (2 * P)) * 2 * P; if (abs(e) > 0.01) q.twist.way = sign(e); } }
        const how = q.twist || START;
        if (u < 1) {
          const at = floor(u * 26);
          // Bits of straw fly off, and the ring gives way a little under his finger.
          if (at > (q.bit || 0)) { const w = how.from + how.way * u * 4 * P; c.push(cos(w) * 20, sin(w) * 20, how.way * 0.03); c.chip(cos(w) * COIL.mid, sin(w) * COIL.mid, 1, STRAW[at % 5], { far: 0.2, size: 4, long: 3.6 }); }
          q.bit = at;
          return twine(c, 1, u * 4 * P, 0, how);
        }
        if (!c.live) return twine(c, 1, 99, 1, how);
        // He has done his part: the last loop, the knot and the free end run around by themselves.
        twine(c, 1, 4 * P, 0, how);
        c.play("desk-rope");
        c.move(0.46, (v) => twine(c, 1, v < 0.55 ? 4 * P + 2 * P * out(v / 0.55) : 99, span(v, 0.4, 1), how), () => { c.play("desk-press", 1, 1); c.push(40, 40, 0.12); c.chip(0.13, 0.12, 3, STRAW[0], { far: 0.3, size: 4, long: 3.6 }); });
      },
    },
  },
  // ---------------------------------------------------------------- threads side by side, and with every stroke a hand's breadth of cloth
  cloth: {
    where: "hand", scale: 500, at: [22, 38], show: "sway", left: "fiber",
    parts: [
      {
        id: "warp", name: "Нити", at: [-214, 96, -7], from: [-0.05, 0.02], sound: "string",
        draw(o) {
          const end = warp(1, 1, 0), skein = warp(0, 0, 0), light = each(end, THIN, (k) => strands[k].light), r = dice(9), slub = ROWS.map(() => mix(0.93, 1.04, r()));
          // Every row of threads a little different, the back in the shade, and where one half lies on the other it is darker beside its edge.
          const tone = knots(NU, NV, (i, j, side) => [1.1 * slub[j] * (side < 0 ? 0.95 : 1) * (i === 0 || i === NU ? 0.93 : 1) * (1 - 0.16 * Math.exp(-(((ROWS[j].d - LOOM.fold * 2 + 0.05) / 0.012) ** 2))), ROWS[j].q]);
          o.own("_ties").net("plain", 0xa8432e, tubes([-1, 1].map((s) => Array.from({ length: 22 }, (_, i) => { const w = (i / 21) * 6 * P; return [s * 0.127 + (i / 21 - 0.5) * 0.017, cos(w) * 0.0225 + 0.012 * sin(s * 0.127 * 13), -0.034 - sin(w) * 0.0205, 0.0036]; })), around(5)), { lines: skein.filter((_, i) => i % 3 === 0).map((l) => l.map((p) => p.slice(0, 2))) });
          o.own("+page").net("plain", 0, { pos: [] }, { lines: end.filter((_, i) => i % 2).flatMap((l) => [l.slice(0, 4), l.slice(-4)].map((q) => q.map((p) => p.slice(0, 2)))) });
          o.own("threads").net("plain", 0xe9d8ab, tubes(end, THIN), { lines: [], ink: (c, a, b, x, i) => c.multiplyScalar(light[i]) });
          o.own("+cloth").net("cloth", 0xfff4de, sheet(NU, NV, woven(3, 1), hem), { fine: 2.2, ink: (c, a, b, x, i) => { const [l, stripe] = tone[i]; c.setRGB(c.r * mix(1, 0.62, stripe) * l, c.g * mix(1, 0.44, stripe) * l, c.b * mix(1, 0.24, stripe) * l); } });
          o.own("+shuttle").net("plain", 0xffffff, tubes(spindle(0, 0, -0.008, 0), ROUND), { lines: [], ink: (() => { const wood = each(spindle(0, 0, 0, 1), ROUND, (k, i) => i > 3 && i < SHUTTLE - 3); return (c, a, b, x, i) => c.setHex(wood[i] ? 0xfbf6e6 : 0x9a6234); })() });
        },
        // The skein opens, every thread jumps to its place and swings there like a string.
        act: { sec: 0.42, show(u, c) { const v = span(u, 0, 0.62); loom(c, { hank: out(v), hum: u > 0.45 && u < 1 ? (1 - span(u, 0.45, 1)) ** 2 : 0, shuttle: soft(span(u, 0.55, 1)), at: -1 }); } },
      },
    ],
    last: {
      do: "rub", text: "Сотките ткань", tool: "hand", path: [[-0.17, FAR + 0.185], [0.17, FAR + 0.185]], times: 3, sound: "desk-cloth",
      show(u, c) {
        // Every stroke of his is one band, and it comes from the side from which he comes. Who knows how it goes needs fewer of them.
        const all = this.times, bands = Math.ceil(all - 0.01), gone = u * all, last = bands - 1, wove = gone < last ? gone : last + min(1, (gone - last) / (all - last)), q = c.q, at = c.live && c.tool ? clamp(c.tool[0] / 0.17, -1, 1) : -1, k = min(last, floor(wove));
        if (!u) { q.beat = 0; q.way = 1; }
        if (c.live && u < 1 && k > q.beat) { q.beat = k; q.way = at > 0 ? -1 : 1; c.play("desk-wood", 0.35); c.push(0, 26, 0.03); }
        if (u < 1) return loom(c, { wove, shuttle: 1, at, bands, way: q.way });
        if (!c.live) return loom(c, { wove: 3, over: 1 });
        // The last thread is in: the shuttle flies away, and the cloth folds itself.
        loom(c, { wove: 3, shuttle: 1, at });
        c.wait(0.1, () => c.play("desk-cloth", 0.9));
        c.move(0.44, (v) => { const w = span(v, 0.12, 0.92); loom(c, { wove: 3, over: w < 1 ? soft(w) ** 0.9 : 1, shuttle: 1 - span(v, 0, 0.3), at: at + sign(at || 1) * v * 3 }); }, () => { c.play("desk-lay", 0.9); c.push(0, 60, 0.05); });
      },
    },
  },
  // ---------------------------------------------------------------- a strip, berries that burst on it, and it rolls itself up
  bandage: {
    where: "hand", scale: 470, at: [18, -10], show: "sway", left: "berry",
    parts: [
      {
        id: "strip", name: "Ткань", at: [-222, 112, -6], from: [0, -0.05], sound: "cloth",
        draw(o) {
          const how = { rolled: 1 }, hue = shade(how), q = [0, 0, 0];
          const pack = [[-0.115, -0.1], [0.115, -0.1], [0.115, 0.1], [-0.115, 0.1], [-0.115, -0.1]].map(([p, q]) => [p + MID, q]), edge = [[0.055, -0.1], [0.055, 0.1]].map(([p, q]) => [p + MID, q]);
          o.own("strip").net("cloth", 0xffffff, sheet(NS, NB, (i, j) => strip((i / NS) * GAUZE.long, (j / NB) * 2 - 1, how), puffed(how)), { lines: [], fine: 1.7, ink: (c, a, b, x, i) => { hue(i, q); c.setRGB(...q); } });
          o.own("+page").net("plain", 0, { pos: [] }, { lines: rollLines((p) => p) });
          o.own("torn").net("plain", 0xefe6cf, tubes(torn(how), THIN), { lines: [] });
          o.own("_page").net("plain", 0, { pos: [] }, { lines: [pack, edge, ...[-0.08, -0.05, -0.02, 0.01, 0.04, 0.07].map((q) => [[0.055 + MID, q], [0.035 + MID, q + 0.004]])] });
        },
        // It unfolds from its middle to both sides.
        act: { sec: 0.3, show(u, c) { gauze(c, null, { open: u < 1 ? out(u) : 1 }); } },
      },
      {
        id: "berries", name: "Ягоды", at: [236, 118, 0], from: [0, -0.1], sound: "splash",
        draw(o) {
          sprig(o, GAUZE.left + BERRY, 0, 0);
          const wet = juice({ rolled: 1 }, 1);
          o.own("+juice").net("cloth", 0xae3a3c, sheets(wet), { thin: true, fine: 1.7, ink: stain(wet, true) });
        },
        // They burst as they land, the leaves hop aside and the juice runs into the cloth.
        act: {
          sec: 0.36,
          show(u, c) {
            burst(c, u);
            sheets(juice({ open: 1 }, out(span(u, 0.12, 1))), cornersOf(c.own("+juice")));
            if (u > 0.15 && !c.q.burst) { c.q.burst = 1; c.chip(GAUZE.left + BERRY, 0, 7, 0xb8283a, { far: 0.5, size: 3.4, long: 1.1, up: 1.3 }); }
            if (!u) c.q.burst = 0;
          },
        },
      },
    ],
    last: {
      do: "turn", text: "Скатайте бинт", on: "strip", at: [-0.26, 0], turns: 1.5, sound: "desk-cloth",
      show(u, c) {
        const wet = c.part("berries"), at = floor(u * 9);
        if (c.live && u < 1 && at > (c.q.bit || 0)) c.push(16, 0, 0.03);
        c.q.bit = at;
        if (u < 1 || !c.live) return gauze(c, wet, { rolled: u }, 1);
        // The free end is still in the air and comes down.
        gauze(c, wet, { rolled: 1, flap: 1 }, 1);
        c.play("desk-lay", 0.8);
        c.move(0.42, (v) => gauze(c, wet, { rolled: 1, flap: v < 1 ? (1 - v) ** 2 * cos(v * 9) : 0 }, 1));
      },
    },
  },
  // ---------------------------------------------------------------- white, a cross of tape, red all over, and off with the tape
  med: {
    where: "bench", scale: 420, at: [44, 2], show: "sway", left: "berry",
    parts: [
      {
        id: "bag", name: "Сумка", at: [-206, 74, 0], from: [-0.08, 0.04], sound: "cloth", act: "press",
        draw(o) {
          const list = hull(SHUT), l = weaveOf(), hue = coloured(l, 1), q = [0, 0, 0], pipe = coloured(pipeOf(), 1);
          o.net("plain", 0x241812, sheet(12, 4, (i, j) => { const u = ((i / 12) * 2 - 1) * 0.9; return belly(u, mix(-0.86, -0.3, j / 4), -0.03); }, () => 0.002), { lines: [] });
          o.own("cloth").net("cloth", 0xffffff, sheets(list), { fine: 2, ink: (c, a, b, x, i) => { hue(i, q); c.setRGB(...q); } });
          o.own("pipe").net("plain", 0xffffff, tubes([PIPE], PIPING), { lines: [], ink: (c, a, b, x, i) => { pipe(i, q); c.setRGB(...q); } });
          o.own("teeth").net("shiny", 0xb9a98a, tubes(teeth(SHUT), THIN), { lines: [TEETH.map((u) => belly(u, zipAt(u)).slice(0, 2))], thin: true });
          // The seam of the flap, the strap with its buckle, the handle: brown leather, and a red grip around its middle.
          const seam = Array.from({ length: 27 }, (_, k) => { const t = k / 26, [i, j] = t < 0.3 ? [1.1, mix(0.6, 8.6, t / 0.3)] : t < 0.7 ? [mix(1.3, FI - 1.3, (t - 0.3) / 0.4), FJ - 0.9] : [FI - 1.1, mix(8.6, 0.6, (t - 0.7) / 0.3)], p = flapAt(i, j); return [p[0], p[1], p[2] - 0.0062]; });
          o.net("plain", 0xe9cfa4, tubes(seam.map((p, k) => { const n = seam[min(26, k + 1)], m = seam[max(0, k - 1)], d = [0, 1, 2].map((h) => (n[h] - m[h]) * 0.17); return [[p[0] - d[0], p[1] - d[1], p[2] - d[2], 0.0023], [p[0] + d[0], p[1] + d[1], p[2] + d[2], 0.0023]]; }), THIN), { lines: [seam.map((p) => p.slice(0, 2))], thin: true });
          o.net("leather", 0x5a3a28, sheets([[3, 9, (i, j) => { const b = mix(0.121, 0.196, j / 9); return front(((i / 3) * 2 - 1) * 0.021, b, 0.019 - 0.013 * span(j, 1, 6)); }, () => 0.006]]));
          const [ba, bb, bx] = front(0, 0.158, 0.017);
          o.slab("shiny", 0xaab0ae, [[ba - 0.031, bb - 0.021, 0.006], [ba + 0.031, bb - 0.021, 0.006], [ba + 0.031, bb + 0.021, 0.006], [ba - 0.031, bb + 0.021, 0.006]], 0.008, { x: bx, bevel: 0.003, hole: [[[ba - 0.0215, bb - 0.0125], [ba + 0.0215, bb - 0.0125], [ba + 0.0215, bb + 0.0125], [ba - 0.0215, bb + 0.0125]]] }).line(0xd8dcd8, [ba, bb - 0.018], [ba, bb + 0.012], 0.0055, 0.012, { x: bx - 0.001, both: false });
          const arch = Array.from({ length: 17 }, (_, i) => { const t = (i / 16) * 2 - 1, w = t * P * 0.5; return [sin(w) * 0.098, -0.146 - cos(w) ** 0.8 * 0.077, -0.028 - 0.016 * cos(w)]; });
          o.net("leather", 0x4f3325, tubes([arch.map((p, i) => [...p, i < 1 || i > 15 ? 0.008 : 0.0095])], ROUND));
          o.net("cloth", 0xb5322b, tubes([arch.slice(4, 13).map((p, i) => [...p, i === 0 || i === 8 ? 0.0105 : 0.0145])], ROUND), { thin: true, fine: 2 });
          for (const d of [-1, 1]) o.slab("shiny", 0xaab0ae, [[d * 0.098 - 0.013, -0.158, 0.004], [d * 0.098 + 0.013, -0.158, 0.004], [d * 0.098 + 0.013, -0.14, 0.004], [d * 0.098 - 0.013, -0.14, 0.004]], 0.012, { x: -0.03, bevel: 0.004 });
          const [sa, sb, sx] = belly(SHUT, zipAt(SHUT)), z = o.own("slider", [sa, sb, sx]);
          z.slab("shiny", 0xc9b382, [[sa - 0.014, sb - 0.01, 0.005], [sa + 0.012, sb - 0.012, 0.005], [sa + 0.012, sb + 0.012, 0.005], [sa - 0.014, sb + 0.01, 0.005]], 0.012, { x: sx - 0.009, bevel: 0.004 }).slab("shiny", 0xc9b382, [[sa - 0.007, sb + 0.006, 0.004], [sa + 0.007, sb + 0.006, 0.004], [sa + 0.009, sb + 0.043, 0.006], [sa - 0.009, sb + 0.043, 0.006]], 0.005, { x: sx - 0.015, bevel: 0.002, hole: [[[sa - 0.004, sb + 0.028], [sa + 0.004, sb + 0.028], [sa + 0.004, sb + 0.036], [sa - 0.004, sb + 0.036]]] });
        },
      },
      {
        id: "roll", name: "Бинт", at: [254, -74, -8], from: [0, -0.12], sound: "cloth",
        draw(o) {
          const r = rolled(0.01, -0.085, 0.05), tone = knots(44, 2, (i, j, side, edge) => (edge ? (side < 0 ? 0.9 : 1.5) : side > 0 && i < 31 ? 0.45 : 1)), g = o.own("roll", [0.01, -0.085, -0.05]);
          g.net("cloth", 0xfff4e0, sheets([r.cloth]), { lines: [], fine: 2.6, ink: (c, a, b, x, i) => c.multiplyScalar(tone[i]) });
          g.net("plain", 0xae3a3c, sheets(r.juice), { lines: [], ink: stain(r.juice, true) });
          o.own("_page").net("plain", 0, { pos: [] }, { lines: rollLines(([a, b, x]) => [0.01 + (a - MID) * SMALL, -0.085 + b * SMALL, x]) });
        },
        // It falls into the open mouth, and the zip runs shut behind it.
        act: {
          sec: 0.5,
          show(u, c) {
            const g = c.own("roll"), v = span(u, 0, 0.36);
            c.slide(g, 0, 0.01 * v, 0.05 * v ** 2);
            c.grow(g, mix(1, 0.74, v) * (u > 0.8 ? 0 : 1));
            zipper(c, soft(span(u, 0.34, 1)));
            if (u > 0.34 && !c.q.zip) { c.q.zip = 1; c.play("desk-tape", 0.7); }
            if (!u) c.q.zip = 0;
          },
        },
      },
      {
        id: "tape", name: "Изолента", at: [262, 22, 0], from: [0, -0.1], sound: "tape",
        draw(o) {
          const b = CROSS.b, all = tape({}), face = all.flatMap(([nu, nv]) => knots(nu, nv, (i, j, side) => side));
          o.own("_reel", [0, b, 0]).dish("shiny", TAPE, [[0.0755, 0], [0.0755, 0.047], [0.073, 0.05], [0.052, 0.05]], 0, b, { seg: 26 }).dish("plain", 0xc8a873, [[0.0525, 0.049], [0.0515, 0.053], [0.045, 0.053], [0.043, 0.051], [0.043, 0]], 0, b, { seg: 26 }).dish("shiny", 0x255a90, [[0.0605, 0.0505], [0.0585, 0.0505]], 0, b, { seg: 26 }).dish("shiny", 0x255a90, [[0.068, 0.0505], [0.0665, 0.0505]], 0, b, { seg: 26 });
          o.own("+cross").net("cloth", 0xffffff, sheets(white()), { fine: 2, ink: (c) => c.multiplyScalar(1.18) });
          o.own("+tape").net("shiny", 0xffffff, sheets(tape({ fly: 1 })), { lines: [], ink: (c, x, y, z, i) => c.setHex(face[i] > 0 ? TAPE : 0x4c7db4) });
        },
        act: { sec: 0.4, show(u, c) { sheets(tape({ laid: u }), cornersOf(c.own("+tape"))); if (u >= 0.5 && !c.q.second) { c.q.second = 1; c.play("desk-tape", 0.7); } if (!u) c.q.second = 0; } },
      },
      {
        id: "berries", name: "Ягоды", at: [252, 122, 0], from: [0, -0.1], sound: "splash",
        draw(o) {
          sprig(o, -0.13, 0.05, 0.062);
          const l = [spot(-0.13, 0.05, 0.001, 8, 1, (a, b) => front(a, b, 0.0185), () => 0.003)];
          o.own("+juice").net("plain", 0x9a1a26, sheets(l), { lines: [], ink: stain(l) });
        },
        act: { sec: 0.3, show(u, c) { burst(c, u); sheets([spot(-0.13, 0.05, 0.066 * out(span(u, 0.15, 1)) + 0.0002, 8, 1, (a, b) => front(a, b, 0.0185), () => 0.003)], cornersOf(c.own("+juice"))); if (u > 0.15 && !c.q.burst) { c.q.burst = 1; c.chip(-0.13, 0.05, 6, 0xb8283a, { far: 0.5, size: 3.6, long: 1.1, up: 1.3 }); } if (!u) c.q.burst = 0; } },
        then: {
          do: "rub", text: "Покрасьте сумку", tool: "hand", path: [[-0.17, 0.05], [0.17, 0.05]], times: 2, sound: "desk-stir",
          show(u, c) {
            // The splash goes with his finger and leaves the colour behind.
            const all = this.times, t = u * all, way = t % 2 > 1 ? 2 - (t % 2) : t % 2, at = c.live && c.tool ? c.tool[0] : mix(-0.17, 0.17, way);
            colour(c.part("bag"), t < 1 ? t / 2 : 0.5 + min(1, (t - 1) / (all - 1)) / 2);
            sheets([spot(mix(-0.13, at, min(1, u * 9)), 0.05 + 0.02 * sin(at * 30), 0.066 * (1 - 0.35 * u) * (u < 1 ? 1 : 0) + 0.0002, 8, 1 + at * 6, (a, b) => front(clamp(a, -0.235, 0.235), b, 0.024), () => 0.003)], cornersOf(c.own("+juice")));
          },
        },
      },
    ],
    last: {
      do: "pull", text: "Снимите изоленту", on: "tape", tool: "hand", from: [-0.1, -0.03], to: [0.15, 0.155], sound: "desk-tape",
      show(u, c) {
        const g = () => cornersOf(c.own("+tape"));
        if (u < 1) return sheets(tape({ peel: u * 0.66 }), g());
        if (!c.live) return sheets(tape({ fly: 1 }), g());
        // The rest comes off by itself.
        c.move(0.34, (v) => sheets(tape(v < 1 ? { peel: 0.66 + 0.34 * out(span(v, 0, 0.45)), fly: span(v, 0.3, 0.99) } : { fly: 1 }), g()));
        c.quake(0.4);
        c.sparks(0, CROSS.b, 7, 0xffffff);
      },
    },
  },
};
