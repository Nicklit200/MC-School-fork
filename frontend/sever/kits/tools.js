// Tools he makes out of a log and a stone, wherever he is: see kits.js. The first number goes along the handle, the second down to him;
// the finished drawing is also what he holds in his hand. Each of them has one moment: the axe gets its bright edge, the stone of the
// pick swings through the wood, the crooked branch of the spear snaps straight.
const P = Math.PI, { sin, cos, min, max, abs, hypot, floor, atan2, exp } = Math;
const WOOD = 0xf0c48c, PALE = 0xf0d6a2, DARK = 0x241710, BAST = 0x4a2f22, CORD = 0x9a7148, ROCK = 0xffffff, KEEN = 0xe3ebee, FLINT = 0x6a7883, ROPE = 0xcaa768;
const mix = (a, b, u) => a + (b - a) * u, span = (v, a, b) => max(0, min(1, (v - a) / (b - a))), hard = (u) => u * u, out = (u) => 1 - (1 - u) ** 3;
// A die that always falls the same way: a thing never changes its face.
const die = (n) => { const v = sin(n * 91.7 + 3.1) * 43758.5453; return v - floor(v); };

// ---------- shapes ----------
// A smooth line through some points, every number of them is carried along: one place on it, from 0 to 1, and n + 1 of them.
const place = (pts, t) => { const v = t * (pts.length - 1), k = max(0, min(pts.length - 2, floor(v))), u = v - k, [a, b, c, d] = [-1, 0, 1, 2].map((q) => pts[max(0, min(pts.length - 1, k + q))]); return b.map((_, j) => 0.5 * (2 * b[j] + (c[j] - a[j]) * u + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * u * u + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * u ** 3)); };
const smooth = (pts, n) => Array.from({ length: n + 1 }, (_, i) => place(pts, i / n));
// Where such a line is at a point along the handle.
const on = (line, a) => { let i = 1; while (i < line.length - 1 && line[i][0] < a) i++; const p = line[i - 1], q = line[i], u = span(a, p[0], q[0]); return p.map((c, k) => mix(c, q[k], u)); };
// Rings around a line of [along, down, how wide, how high]. They begin underneath, nobody sees where they close. cut: how far its ends
// lean, so that one looks onto the pale wood from above: everything that would stand out over the cut lies on it.
const rings = (line, n = 12, { lump, cut } = {}) => line.map(([a, b, r, h = r], i) => {
  const m = line.length - 1, p = line[max(0, i - 1)], q = line[min(m, i + 1)], l = hypot(q[0] - p[0], q[1] - p[1]) || 1, c = (q[0] - p[0]) / l, s = (q[1] - p[1]) / l;
  return Array.from({ length: n + 1 }, (_, j) => { const w = P * 1.5 - (2 * P * (j % n)) / n, k = lump ? lump(i, j % n, a, w) : 1, u = cos(w) * r * k, up = sin(w) * h * k; return [cut ? max(line[0][0] + cut[0] * (up + h), min(line[m][0] - cut[1] * (up + h), i === 0 ? -9 : i === m ? 9 : a - s * u)) : a - s * u, b + c * u, up]; });
});
// The cut end of a stick with its year rings. The right one looks away from the lamp.
function cap(o, ring, left, hex = PALE) {
  const mid = [0, 1, 2].map((c) => ring.slice(1).reduce((a, p) => a + p[c], 0) / (ring.length - 1)), rows = [0, 0.3, 0.36, 0.62, 0.68, 1].map((q) => ring.map((p) => p.map((c, k) => mid[k] + (c - mid[k]) * q)));
  return o.skin("plain", hex, left ? rows : rows.reverse(), { tone: (i) => [1.06, 0.98, 0.8, 0.96, 0.78, 0.92][left ? i : 5 - i] * (left ? 1 : 1.55), worn: 0, fade: 0.1 });
}
function stick(o, kind, hex, line, { n, lump, cut, ends = [1, 1], ...more } = {}) { const r = rings(line, n, { lump, cut }); o.skin(kind, hex, r, more); ends.forEach((on2, i) => on2 && cap(o, i ? r.at(-1) : r[0], !i)); return o; }
// What is left of a twig: a stump that leans up to him, so that he sees its pale cut. side: over the far edge, -1, or over the near one, 1.
function stump(o, a, b, side, r) {
  const ring = (t, q) => { const d = r * (0.62 + 0.92 * t), w0 = 0.72, k = 0.0118 * (1.2 - 0.3 * t) * q; return Array.from({ length: 11 }, (_, j) => { const w = (side * 2 * P * (j % 10)) / 10; return [a + 0.008 * t + cos(w) * k, b + side * (cos(w0) * d - sin(w0) * sin(w) * k), sin(w0) * d + cos(w0) * sin(w) * k]; }); };
  o.skin("bark", 0xffffff, [ring(0, 1.25), ring(0.55, 1.05), ring(1, 1)], { grain: [6, 8], worn: 0.1 });
  return o.skin("plain", PALE, [1, 0.62, 0.54, 0.3, 0.22, 0.01].map((q) => ring(1, q)), { tone: (i) => [0.95, 1, 0.76, 1, 0.78, 0.9][i], worn: 0, fade: 0 });
}
// A piece of bark that still sits on it, ragged at both ends. w0, w1: from where to where it goes around, 90 is the side he sees.
function bark(o, line, from, to, w0, w1, seed) {
  const N = 9, C = 8;
  return o.skin("bark", 0xffffff, Array.from({ length: N + 1 }, (_, i) => Array.from({ length: C + 1 }, (_, j) => { const rag = (i === 0 ? 1 : i === N ? -1 : 0) * 0.022 * die(seed + j * 3 + i), a = mix(from, to, i / N) + rag, [, b, r] = on(line, a), w = (mix(w1, w0, j / C) * P) / 180, edge = i === 0 || i === N || j === 0 || j === C, R = r * (edge ? 1.03 : 1.17 + 0.09 * die(seed * 3 + i * 7 + j * 13)); return [a, b + cos(w) * R, sin(w) * R]; })), { grain: [3.2, 6], seed, tone: () => 1.1, worn: 0.1 });
}
// How bright ground stone is, from its edge, 0, to where the grinding ends, 1.
const sheen = (v) => mix(1.2, 0.34, v ** 0.8);
// The light that flashes on something sharp: a star, only there for a moment.
function star(o, name, a, b, up, big = 1) { const g = o.own(name, [a, b, -up]); for (const [w, l] of [[0, 0.075], [P / 2, 0.05], [P / 4, 0.022], [-P / 4, 0.022]]) g.mark(0xffffff, [[-1, 0], [0, -0.055], [1, 0], [0, 0.055]].map(([p, q]) => [a + (p * cos(w) - q * sin(w)) * l * big, b + (p * sin(w) + q * cos(w)) * l * big]), 0, { kind: "glow", x: -up, both: false }); return o; }
const flash = (c, name, sec = 0.26, big = 1.2) => { const g = c.own(name); gone(c, name, false); c.move(sec, (v) => { c.grow(g, big * sin(P * v) ** 0.7); c.spin(g, v * 0.9); }, () => c.grow(g, 0)); };
// Dark bast around the grip, strip over strip, and a cord crosswise over it.
function wrap(o, line, from, to, { pitch = 0.03, n = 12 } = {}) {
  const m = Math.round((to - from) / 0.0055), at = Array.from({ length: m + 1 }, (_, i) => { const a = mix(from, to, i / m), [, b, r] = on(line, a); return [a, b, r + (i && i < m ? 0.004 : 0)]; }), saw = (a, w) => { const v = (a - from) / pitch + w / (2 * P) + 5; return v - floor(v); };
  o.skin("plain", BAST, rings(at, n, { lump: (i, j, a, w) => (i && i < m ? 1 + 0.12 * saw(a, w) : 1) }), { tone: (i, j, p) => 0.62 + 0.75 * saw(p[0], P * 1.5 - (2 * P * j) / n), worn: 0.15 });
  for (const s of [-1, 1]) { const k = 40, turns = (to - from) / 0.058; o.wire("plain", CORD, Array.from({ length: k + 1 }, (_, i) => { const u = i / k, a = mix(from + 0.008, to - 0.008, u), [, b, r] = on(line, a), w = s * u * turns * 2 * P + P / 2; return [-sin(w) * (r + 0.0085), a, b + cos(w) * (r + 0.0085)]; }), 0.0032, 4); }
  return o;
}
// One turn of twisted rope around a stick: three strands around each other, closed underneath.
function loop(o, a, r, thick, down = 0) {
  for (let s = 0; s < 3; s++) o.wire("plain", [ROPE, 0xb08c50, 0xdcbd84][s], Array.from({ length: 23 }, (_, i) => { const w = (i / 22) * 2 * P - P / 2, v = w * 4 + (s * 2 * P) / 3, R = r + cos(v) * thick * 0.42; return [-sin(w) * R, a + sin(v) * thick * 0.42 + 0.004 * cos(w), down + cos(w) * R]; }), thick * 0.62, 4);
  return o;
}
// So much of a thing is done: something happens once, and never when a saved game is laid out.
const beat = (c, key, yes, fn) => { if (yes && !c[key] && c.live) fn(); c[key] = yes; };
// The movement is done and everything that follows by itself is on its way: nobody disturbs it.
const ends = (c, u) => { const on = c.live && u >= 1 && c.end; c.end = u >= 1; return on; };
// A group that is only there until his hand has taken it away.
const gone = (c, name, yes) => { (c.q.gone ??= {})[name] = yes; c.hide(c.own(name), yes); };

// ---------- the axe ----------
const HAFT = smooth([[-0.135, 0.02, 0.034], [-0.112, 0.016, 0.036], [-0.06, 0.004, 0.031], [0.02, -0.005, 0.0265], [0.16, -0.008, 0.025], [0.36, -0.003, 0.025], [0.54, 0.001, 0.0265], [0.66, 0, 0.0262], [0.752, 0, 0.0255]], 28);
// The head from above: its two sides from the back to the tips, and the edge between them.
const LEFT = [[0.574, -0.064], [0.564, -0.03], [0.562, 0.02], [0.558, 0.07], [0.54, 0.12], [0.5, 0.172], [0.42, 0.244]], RIGHT = [[0.692, -0.066], [0.703, -0.03], [0.705, 0.02], [0.711, 0.07], [0.728, 0.12], [0.757, 0.163], [0.806, 0.196]];
const EDGE = smooth([LEFT.at(-1), [0.505, 0.291], [0.612, 0.307], [0.722, 0.275], RIGHT.at(-1)], 40);
// How far a place on the edge lies inwards: v 0 is the edge itself, 1 the inner line of the ground band, below 0 is rough stone that still stands out.
const rim = (s, v) => { const p = place(EDGE, s), a = place(EDGE, max(0, s - 0.02)), b = place(EDGE, min(1, s + 0.02)), l = hypot(b[0] - a[0], b[1] - a[1]), w = 0.054 * sin(P * s) ** 0.5 * v; return [p[0] + ((b[1] - a[1]) / l) * w, p[1] - ((b[0] - a[0]) / l) * w]; };
const COLS = Array.from({ length: 31 }, (_, i) => i / 30), GRIND = [0.12, 0.3, 0.5, 0.7, 0.88].map((s) => rim(s, 0.5)), ALONG = [[0.42, 0.25], [0.806, 0.25]], BACK = [ALONG[1], ALONG[0]];
const HEAD = [...smooth(LEFT, 14).reverse(), ...smooth([[0.6, -0.071], [0.64, -0.073], [0.672, -0.07]], 4), ...smooth(RIGHT, 14), ...COLS.slice(1, -1).map((s) => rim(s, 1)).reverse()];
// Both tips run out thin: how much of its thickness is left there.
const tipped = (a, b) => min(1, 0.1 + min(...[LEFT.at(-1), RIGHT.at(-1)].map((p) => hypot(p[0] - a, p[1] - b))) / 0.065);
// Thick around the handle, thinner and thinner towards the edge, its sides broken.
const thick = (a, b) => { const mid = on([[-0.075, 0.03], [-0.03, 0.05], [0.035, 0.05], [0.09, 0.037], [0.17, 0.026], [0.25, 0.018], [0.32, 0.014]], b)[1], l = on(LEFT_BY, b)[1], r = on(RIGHT_BY, b)[1], side = min(a - l, r - a, b + 0.075); return (b > 0.2 ? max(0.0168, mid) : mid * (0.64 + 0.36 * out(span(side, 0, 0.03)))) * tipped(a, b); };
const LEFT_BY = smooth(LEFT, 24).map(([a, b]) => [b, a]), RIGHT_BY = smooth(RIGHT, 24).map(([a, b]) => [b, a]);

// ---------- the pick ----------
const HELVE = smooth([[-0.13, 0.014, 0.034, 0.034], [-0.108, 0.011, 0.036, 0.036], [-0.05, 0.002, 0.03, 0.03], [0.05, -0.004, 0.0265, 0.0265], [0.25, -0.006, 0.026, 0.026], [0.45, -0.002, 0.028, 0.028], [0.57, 0, 0.032, 0.032], [0.625, 0, 0.048, 0.043], [0.66, 0, 0.063, 0.05], [0.7, 0, 0.067, 0.052], [0.745, 0, 0.066, 0.052], [0.785, 0, 0.059, 0.049], [0.815, 0, 0.047, 0.042]], 48);
// The stone sickle: an arc around a point of the handle, on which it swings. It is drawn straight, [along the arc, inwards], and bent afterwards.
const HUB = [0.42, 0], BOW = 0.3, HALF = 1.0, OPEN = -0.66, LONG = BOW * HALF, bend = (u, v) => { const w = u / BOW; return [HUB[0] + (BOW - v) * cos(w), HUB[1] + (BOW - v) * sin(w), w + P / 2]; }, horn = (w) => bend(w * BOW, 0).slice(0, 2);
const outer = (u) => 0.047 * (1 - abs(u / LONG) ** 2.5), inner = (u) => 0.051 * (1 - abs(u / LONG) ** 1.75), roof = (u, v) => 0.0012 + 0.037 * (1 - abs(u / LONG) ** 2.1) * max(0, 1 - (v < 0 ? -v / (outer(u) + 1e-4) : v / (inner(u) + 1e-4)) ** 1.5);
const ARC = Array.from({ length: 41 }, (_, i) => 0.86 * LONG * sin(((i - 20) / 40) * P)), SICKLE = [...ARC.map((u) => [u, -outer(u)]), ...ARC.map((u) => [u, inner(u)]).reverse()];

// ---------- the spear ----------
const SHAFT = smooth([[-0.125, 0, 0.0245], [-0.1, 0, 0.027], [-0.03, 0.001, 0.0255], [0.12, 0, 0.024], [0.3, 0.001, 0.0232], [0.47, 0, 0.023], [0.58, 0, 0.0222], [0.625, 0, 0.018]], 44), TURNS = [0.548, 0.567, 0.586, 0.605, 0.624];
// Its point: a leaf with a ridge down its middle, struck from both edges.
const LEAF = smooth([[0.6, 0.016], [0.63, 0.021], [0.65, 0.042], [0.676, 0.06], [0.706, 0.063], [0.75, 0.052], [0.8, 0.034], [0.85, 0.0145], [0.892, 0.0008]], 26), leaf = (a) => on(LEAF, a)[1], ridge = (a, b) => 0.0012 + on([[0.6, 0.013], [0.64, 0.023], [0.7, 0.028], [0.77, 0.022], [0.84, 0.011], [0.892, 0.001]], a)[1] * max(0, 1 - abs(b) / (leaf(a) + 1e-4)) ** 0.85;
const A0 = -0.125, A1 = 0.6, arch = (a) => { const s = span(a, A0, A1); return -(0.086 * sin(P * s) - 0.018 * sin(2 * P * s)); }, lean = (a) => { const s = span(a, A0, A1); return (-P * (0.086 * cos(P * s) - 0.036 * cos(2 * P * s))) / (A1 - A0); };
// A point of the straight spear, [along, down], as it lies in the crooked one, and how far it is turned there. k: how crooked it still is.
const bow = (a, b, k) => { const w = atan2(lean(a) * k, 1), over = a - max(A0, min(A1, a)); return [a - sin(w) * b, k * (arch(a) + over * lean(a)) + cos(w) * b, w]; };
// slack: how loose the point sits in it, and every turn of the rope around it, from the last one to the first.
function crook(c, k, slack = [0, 0, 0, 0, 0], off = 0) {
  const { q } = c, tip = c.part("tip");
  q.body.traverse((m) => {
    if (!m.isMesh) return;
    let o = m.parent;
    while (o !== q.body && !o.userData.at) o = o.parent;
    const at = o.userData.at, [y, z] = [q.c.y + (at?.y || 0), q.c.z + (at?.z || 0)], { position: p, normal: n } = m.geometry.attributes, was = (m.userData.straight ??= [p.array.slice(), n.array.slice()]);
    for (let i = 0; i < p.count * 3; i += 3) { const [a, b, w] = bow(was[0][i + 1] + y, was[0][i + 2] + z, k), u = was[1][i + 1], v = was[1][i + 2]; p.array[i + 1] = a - y; p.array[i + 2] = b - z; n.array[i + 1] = u * cos(w) - v * sin(w); n.array[i + 2] = u * sin(w) + v * cos(w); }
    p.needsUpdate = n.needsUpdate = true;
  });
  const lay = (g, a, far = 0, turn = 0) => { const [x, b, w] = bow(a, 0, k); c.slide(g, x - a + cos(w) * far, b + sin(w) * far); c.spin(g, w + turn); };
  lay(tip.own("point"), 0.64, 0.024 * off, 0.13 * off);
  TURNS.forEach((a, i) => { const g = tip.own("turn" + i), v = 1 + 0.6 * slack[i]; lay(g, a, 0.012 * off, 0.1 * slack[i] * (i % 2 ? 1 : -1)); g.scale.set(v, 1 + (v - 1) * 0.35, v); });
}
// He leans on it: it gives way, cracks, sticks, and then it jumps.
const strain = (u) => 1 - 0.3 * span(u, 0, 0.3) - 0.08 * hard(span(u, 0.3, 0.34)) - 0.2 * span(u, 0.34, 0.6) - 0.08 * hard(span(u, 0.6, 0.64)) - 0.06 * span(u, 0.64, 0.88) - 0.28 * hard(span(u, 0.88, 1)), BARKS = [[0.125, 0.235, 30, 200, 2], [0.225, 0.33, -20, 130, 5], [0.32, 0.43, 40, 205, 8], [0.42, 0.52, -10, 140, 11], [0.13, 0.22, -50, 20, 14]], LOOSE = [1, 1, 1, 1, 1];

export const KIT = {
  // ---------------------------------------------------------------- a stick, a stone with its wedge, and an edge that shines
  axe: {
    where: "hand", scale: 415, at: [-18, -4], show: "roll", held: true, left: "stone",
    parts: [
      {
        id: "haft", name: "Рукоять", at: [-84, 140, -2], from: [-0.06, 0], sound: "wood", act: "rest",
        draw(o) { stick(o, "wood", WOOD, HAFT, { cut: [0.8, 0.9], n: 16, tone: (i, j) => 1.25 + 0.16 * sin(j * 2.3 + sin(i * 0.4)) }); wrap(o, HAFT, -0.085, 0.1); },
      },
      {
        id: "head", name: "Камень", at: [230, 82, 0], from: [0.26, 0], sound: "stone",
        draw(o) {
          o.flint("metal", FLINT, HEAD, thick, { size: (a, b) => (b > 0.2 ? 0.03 : b > 0.12 ? 0.04 : 0.047), stretch: [1, 0.78], seed: 3 + (globalThis.__look || 0), tilt: 0.2 });
          // Ground hollow: steel blue at its inner line, white at the edge, the marks of the whetstone across, and a light that lies on it.
          const keen = (from, to) => COLS.slice(1).flatMap((s, i) => [COLS[i], s - 1e-4].map((v) => [from, (from + to) / 2, to].map((q) => { const p = rim(v, q); return [...p, 0.001 + q * 0.0158 * tipped(...p)]; }))), shine = (from, to) => (i, j) => sheen(mix(from, to, j / 2)) * (0.86 + 0.28 * die(floor(i / 2) * 3)) * (1 + 0.3 * cos((i / 60) * 11 - 2.6));
          o.own("edge", [...rim(0.5, 0.2), 0]).skin("shiny", KEEN, keen(0.46, 0), { both: true, worn: 0, fade: 0, tone: shine(0.46, 0) });
          o.own("band", [...rim(0.5, 0.7), 0]).skin("shiny", KEEN, keen(1, 0.46), { both: true, worn: 0, fade: 0, tone: shine(1, 0.46) });
          // The rough stone that still stands out over it: his first stroke takes the outer half of it, the second one the rest.
          const raw = (from, to) => [...COLS.map((s) => rim(s, from)), ...COLS.map((s) => rim(s, typeof to === "number" ? to : to(s))).reverse()], over = (a, b) => { let d = 9, i = 0; EDGE.forEach((p, k) => { const v = hypot(p[0] - a, p[1] - b); if (v < d) [d, i] = [v, k]; }); return 0.0055 + 0.0158 * min(1.1, d / (0.054 * sin((P * i) / 40) ** 0.5 + 0.002)) * tipped(a, b); };
          o.own("_dull", [...rim(0.5, 0.2), 0]).flint("metal", 0x5a656e, raw(0.48, (s) => -0.07 - (0.15 + 0.13 * sin(s * 47 + 2 * sin(s * 13))) * sin(P * s)), over, { size: () => 0.024, seed: 9, tilt: 0.3 });
          o.own("_rough", [...rim(0.5, 0.7), 0]).flint("metal", 0x5a656e, raw(1.1, 0.46), over, { size: () => 0.026, seed: 11, tilt: 0.3 });
          // What flies while he grinds, three pictures of it that take turns, and the light that runs along the edge at the end.
          for (const n of [0, 1, 2]) { const f = o.own("_spray" + n, [0.612, 0.2, -0.05]); for (let i = 0; i < 13; i++) { const w = (i - 6) * 0.12 + (die(i + n * 20) - 0.5) * 0.2, r = 0.026 + 0.06 * die(i * 3 + n), l = 0.022 + 0.05 * die(i * 7 + n), k = 0.0014 + 0.0009 * die(i), at = (d, e) => [0.612 + cos(w) * d - sin(w) * e, 0.2 + sin(w) * d + cos(w) * e]; f.mark([0xffffff, 0xffe08a, 0xffb347][i % 3], [at(r, 0), at(r + l * 0.7, k), at(r + l, 0), at(r + l * 0.7, -k)], 0, { kind: "glow", x: -0.05, both: false }); } }
          star(o, "_glint", 0.612, 0.2, 0.05);
          o.own("wedge", [0.74, 0, 0]).slab("plain", 0xc48a4e, [[0.655, -0.0025], [0.758, -0.0125, 0.003], [0.758, 0.0125, 0.003], [0.655, 0.0025]], 0.046, { bevel: 0.003 });
        },
        // It hangs crooked, and the wedge in it drives itself home.
        act: {
          sec: 0.46,
          show(u, c) {
            const slack = out(span(u, 0, 0.16)), one = hard(span(u, 0.3, 0.44)), two = hard(span(u, 0.76, 0.9)), left = slack * (1 - 0.6 * one - 0.4 * two), rings = (at) => (u < at ? 0 : 0.03 * exp(-(u - at) * 16) * sin((u - at) * 60));
            c.slide(c.own("wedge"), 0.075 * left, 0);
            c.spin(c.body, u < 1 ? 0.15 * left + rings(0.44) : 0);
            beat(c, "k1", u >= 0.44, () => { c.play("tool-peg", 0.8); c.push(-40, 0, -0.2); c.quake(0.4); c.dust(0.72, 0, 1, 0xcfc4b0); });
            beat(c, "k2", u >= 0.9, () => { c.play("tool-jam", 0.8); c.push(-70, 0, 0.2); c.quake(0.8); c.dust(0.72, 0, 1, 0xcfc4b0); c.dust(0.57, 0, 1, 0xcfc4b0); c.chip(0.74, 0, 4, PALE, { size: 4 }); });
          },
        },
      },
    ],
    last: {
      do: "rub", text: "Наточите топор", tool: "stone", on: "head", path: GRIND, times: 2, x: -0.012,
      show(u, c) {
        if (ends(c, u)) return;
        // So many lengths he has gone. Once he can do it in his sleep one of them is enough, and takes all of it at once.
        const far = u * this.times, once = this.times < 1.5, one = span(far, 0, 1), two = once ? one : span(far, 1, 2), glint = c.own("_glint"), spray = [0, 1, 2].map((n) => c.own("_spray" + n));
        c.go(c.own("_dull"), one, ALONG); gone(c, "_dull", one >= 1);
        c.go(c.own("_rough"), two, once ? ALONG : BACK); gone(c, "_rough", two >= 1);
        for (const g of spray) c.grow(g, 0);
        c.grow(glint, 0);
        if (!c.live) return;
        // The way it flies is the way the stone goes, a little down to him.
        const [a, b] = c.tool || GRIND[0], way = Math.sign(a - (c.was ?? a)) || 1, n = (c.n = ((c.n || 0) + 1) % 3), g = spray[n], mine = (c.turn = (c.turn || 0) + 1);
        c.was = a;
        if (u < 1) { gone(c, "_spray" + n, false); c.grow(g, 0.8 + 0.7 * Math.random()); c.slide(g, a - 0.612 + way * 0.05, b - 0.19); c.spin(g, (way > 0 ? 0.55 : P - 0.55) + (Math.random() - 0.5) * 0.3); c.sparks(a + way * 0.06, b + 0.02, 2); c.wait(0.05, () => { if (c.turn === mine) c.grow(g, 0); }); }
        else { gone(c, "_glint", false); c.play("tool-ring"); c.move(0.34, (v) => { const [p, q] = place(EDGE, 0.04 + 0.92 * v); c.slide(glint, p - 0.612, q - 0.2); c.grow(glint, 1.25 * sin(P * min(1, v * 1.02)) ** 0.6); c.spin(glint, v * 0.9); }, () => c.grow(glint, 0)); }
              },
    },
  },

  // ---------------------------------------------------------------- a handle with a slot, and the stone sickle that is pulled through it
  pick: {
    where: "hand", scale: 425, at: [-10, -14], show: "roll", held: true, left: "log",
    parts: [
      {
        id: "haft", name: "Рукоять", at: [-80, 143, -1.5], from: [-0.06, 0], sound: "wood", act: "rest",
        draw(o) {
          const square = (a, w) => mix(1, (abs(cos(w)) ** 4 + abs(sin(w)) ** 4) ** -0.25, span(a, 0.58, 0.68)) * (1 - 0.09 * span(abs(a - 0.713), 0.06, 0.044) * span(abs(cos(w)), 0.5, 0.9));
          stick(o, "wood", WOOD, HELVE, { cut: [0.8, 0.22], n: 20, lump: (i, j, a, w) => square(a, w), tone: (i, j, p) => (1.25 + 0.14 * sin(j * 2.1 + sin(i * 0.35))) * (1 - 0.5 * max(0, 1 - abs(p[0] - 0.618) / 0.012) - 0.45 * max(0, 1 - abs(p[0] - 0.79) / 0.012)) });
          wrap(o, HELVE, -0.08, 0.1);
          o.pin("plain", DARK, 0.72, 0, 0.027, 0.1055, { seg: 20 });
          const p = o.own("peg", [0.72, 0, -0.03]).dish("plain", PALE, [[0.016, -0.05], [0.018, 0.03], [0.022, 0.05], [0.022, 0.063], [0.018, 0.069]], 0.72, 0, { seg: 18 });
          for (const [r, hex] of [[0.018, 0xf6e2b8], [0.0125, 0xd9b67c], [0.0095, 0xf6e2b8], [0.004, 0xc89a5e]]) p.pin("plain", hex, 0.72, 0, r, 0.139 - r * 0.05, { seg: 14 });
        },
      },
      {
        id: "stone", name: "Камень", at: [260, 30, 40], from: [-0.04, -0.17], sound: "stone", act: "slip",
        draw(o) {
          star(o, "_up", ...horn(-HALF), 0.03, 0.9); star(o, "_low", ...horn(HALF), 0.03, 0.9);
          const s = o.own("sickle", [...HUB, 0]);
          s.flint("metal", FLINT, SICKLE, roof, { map: bend, size: (u) => 0.047 - 0.024 * abs(u / LONG), stretch: [0.85, 1], seed: 5 + (globalThis.__look || 0), tilt: 0.2, ridge: 0.36 });
          // Both points are ground, wider and wider towards their ends.
          for (const e of [-1, 1]) for (const [side, f] of [[-1, outer], [1, inner]]) {
            const rows = Array.from({ length: 19 }, (_, i) => { const t = mix(0.46, 1, i / 18), u = e * t * LONG, w = f(u), wide = min(w, 0.021 * span(t, 0.46, 0.76)), at = (v, up) => [...bend(u, side * v).slice(0, 2), up]; return [at(w + 0.001, 0.0012), at(w - wide * 0.5, roof(u, side * (w - wide * 0.5)) + 0.0024), at(w - wide, roof(u, side * (w - wide)) + 0.0022)]; });
            s.skin("shiny", KEEN, rows, { both: true, worn: 0, fade: 0, tone: (i, j) => sheen(j / 2) * (0.88 + 0.24 * die(i * 3)) });
          }
        },
      },
    ],
    last: {
      do: "pull", text: "Протяните камень", tool: "hand", on: "stone", from: horn(HALF + OPEN + 0.02), to: horn(HALF),
      show(u, c) {
        if (ends(c, u)) return;
        const sickle = c.own("sickle"), peg = c.part("haft").own("peg"), up = (h, w = 0) => { c.slide(peg, 0, 0, -h); c.spin(peg, w, "down"); };
        c.spin(sickle, OPEN * (1 - u));
        for (const n of ["_up", "_low"]) c.grow(c.own(n), 0);
        // The peg rides on the stone that slides by underneath, until the hole of the one lies under the hole of the other.
        if (u < 1) up(0.05 + 0.007 * abs(sin(u * 31)), 0.13 * sin(u * 22)); else up(0);
        if (!c.live) return;
        if (u < 1) {
          const n = floor(u * 22);
          if (n > (c.n ?? 0)) { c.dust(0.713, n % 2 ? 0.075 : -0.075, 1, 0xc9c4b8); c.chip(0.7 + 0.03 * Math.random(), 0.07, 2, n % 3 ? 0xe0b27a : 0x8d9aa2, { far: 0.3, size: 4 }); if (n % 3 === 0) c.play("tool-grind", 0.8, u); }
          c.n = n;
          return;
        }
        c.n = 0;
        // It jams, everything jumps, and the peg falls in.
        c.play("tool-jam"); c.quake(1); c.push(-30, 130, 0.35); c.dust(0.713, 0.08, 2, 0xc9c4b8); c.dust(0.713, -0.08, 1, 0xc9c4b8); c.chip(0.713, 0.075, 5, 0xe0b27a);
        c.move(0.24, (v) => c.spin(sickle, 0.07 * exp(-v * 4) * sin(v * 9)), () => c.spin(sickle, 0));
        up(0.05);
        c.move(0.11, (v) => up(0.05 + 0.05 * out(v), 0.1 * (1 - v)), () => c.move(0.1, (v) => up(0.1 * (1 - hard(v))), () => {
          up(0); c.play("tool-peg"); c.quake(0.7); c.push(0, 46, -0.15); c.sparks(0.72, 0, 9, 0xffe6b0); c.dust(0.72, 0.01, 1, PALE);
          flash(c, "_up", 0.24); c.wait(0.05, () => flash(c, "_low", 0.26));
        }));
      },
    },
  },

  // ---------------------------------------------------------------- a crooked branch, a stone point with its rope, and one long press
  spear: {
    where: "hand", scale: 440, at: [0, -26], show: "roll", held: { from: 0.12, to: 0.52, more: 0.72 }, left: "log",
    parts: [
      {
        id: "shaft", name: "Древко", at: [-104, 142, 0], from: [-0.06, -0.03], sound: "wood", act: "settle",
        draw(o) {
          stick(o, "wood", WOOD, SHAFT, { cut: [0.8, 0], n: 12, ends: [1, 0], tone: (i, j) => 1.22 + 0.15 * sin(j * 2.2 + sin(i * 0.4)) });
          wrap(o, SHAFT, -0.02, 0.1);
          stump(o, 0.2, 0, -1, 0.0236); stump(o, 0.405, 0, 1, 0.0228);
          BARKS.forEach((b, i) => bark(o.own("_bark" + i), SHAFT, ...b));
        },
      },
      {
        id: "tip", name: "Остриё", at: [220, 98, -16], from: [0.14, 0.074], sound: "stone", act: "tap",
        draw(o) {
          star(o, "_glint", 0.88, 0, 0.03);
          const s = o.own("point", [0.64, 0, 0]), n = 9, side = (d) => Array.from({ length: n }, (_, i) => { const a = mix(0.625, 0.875, (i + (d > 0 ? 0.3 : 0.62)) / n) + 0.006 * (die(i + d * 9) - 0.5); return [a, d * leaf(a) * 0.5]; });
          s.flint("metal", FLINT, [...LEAF.map(([a, b]) => [a, -b]), ...LEAF.slice(0, -1).map(([a, b]) => [a, b]).reverse()], ridge, { spots: [...side(-1), ...side(1)], seed: 4, tilt: 0.12, flat: 0.12, scoop: 0.42, ridge: 0.42, tone: () => 1.1 });
          for (const d of [-1, 1]) { const rows = LEAF.slice(7).map(([a, b]) => { const w = min(b, 0.0088 * span(a, 0.65, 0.7) + 0.0006); return [[a, d * (b - w), ridge(a, b - w) + 0.0014], [a, d * (b + 0.0012), 0.0002]]; }); s.skin("shiny", KEEN, rows, { both: true, worn: 0, fade: 0, tone: (i, j) => sheen(1 - j) * (0.9 + 0.2 * die(i)) }); }
          TURNS.forEach((a, i) => loop(o.own("turn" + i, [a, 0, 0]), a, 0.0285 - i * 0.0008, 0.0098));
        },
      },
    ],
    last: {
      do: "hold", text: "Выпрямите копьё", tool: "hand", on: "shaft", at: [0.26, -0.066], sec: 0.8,
      show(u, c) {
        if (ends(c, u)) return;
        crook(c, u < 1 ? strain(u) + 0.02 * u * sin(u * 190) * (u > 0.62 ? 1 : 0.3) : 0, u < 1 ? LOOSE : undefined, u < 1 ? 1 : 0);
        // What has once come off stays off, even if he lets go.
        if (c.live) c.most = max(c.most || 0, u);
        BARKS.forEach((_, i) => { const at = [1, 0.34, 1, 0.64, 1][i]; gone(c, "_bark" + i, u >= at || c.most >= at); });
        c.grow(c.part("tip").own("_glint"), 0);
        for (const [n, at, a] of [[1, 0.34, 0.28], [2, 0.64, 0.47]]) beat(c, "crack" + n, u >= at, () => { c.play("tool-crack", 0.8); c.quake(0.5); c.chip(a, -0.05, 9, 0x5a3b26, { far: 0.5, long: 2.8 }); c.dust(a, -0.05, 1, 0xb59a78); });
        if (!c.live) return;
        const n = floor(u * 9);
        if (n > (c.n ?? -1) && u < 1) c.play("tool-creak", 0.7, u);
        c.n = u < 1 ? n : -1;
        if (u < 1) return;
        // Straight as an arrow: the rest of the bark flies off, it hums, and turn after turn the rope draws tight.
        c.play("tool-snap"); c.quake(1); c.push(0, 120, 0.2);
        for (const a of [0.16, 0.26, 0.38, 0.48]) c.chip(a, 0, 6, 0x5a3b26, { far: 0.75, long: 3 });
        c.dust(0.2, 0, 1, 0xb59a78); c.dust(0.42, 0, 1, 0xb59a78);
        const tight = (i, t) => 1 - span(t, 0.1 + (4 - i) * 0.055, 0.16 + (4 - i) * 0.055);
        crook(c, 0.12, LOOSE, 1);
        c.move(0.5, (v) => { const t = v * 0.5; crook(c, 0.13 * exp(-v * 4.5) * cos(v * 34), LOOSE.map((_, i) => tight(i, t)), 1 - out(span(t, 0.08, 0.3))); LOOSE.forEach((_, i) => { if (t > 0.15 + (4 - i) * 0.055) beat(c, "tight" + i, true, () => { c.play("tool-zip", 0.8, 1 - i / 5); c.push(-14, 0, 0); }); }); }, () => { crook(c, 0); LOOSE.forEach((_, i) => { c["tight" + i] = false; }); });
        c.wait(0.36, () => { const g = c.part("tip").own("_glint"); (c.part("tip").q.gone ??= {})._glint = false; g.visible = true; c.play("tool-ring", 0.5); c.move(0.28, (v) => { c.grow(g, 1.3 * sin(P * v) ** 0.7); c.spin(g, v * 0.9); }, () => c.grow(g, 0)); });
      },
    },
  },
};
