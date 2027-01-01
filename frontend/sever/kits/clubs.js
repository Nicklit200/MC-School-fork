// The knife he wears at his belt and the bats he swings, made by hand: see kits.js. The first number goes along the handle, the second
// down to him, x is depth and minus is towards his eyes. Everything is drawn as it is when it is done, show(0) takes it back. All three
// are ordinary things: two parts, one movement, and in it one moment for which he comes back.
const { PI, sin, cos, sqrt, max, min, hypot, floor } = Math, TURN = 2 * PI;
const span = (u, a, b) => max(0, min(1, (u - a) / (b - a))), mix = (a, b, u) => a + (b - a) * u, out = (u) => 1 - (1 - u) ** 3;
// A die that always falls the same way: a thing never changes its face.
const die = (n) => { const v = sin(n * 91.7 + 3.1) * 43758.5453; return v - floor(v); };
const CUT = 0xf0cf98, NAIL = 0xd3dade;

// ---------- shapes ----------
// A smooth line through some points, every number of them is carried along: n + 1 places on it.
const smooth = (pts, n) => Array.from({ length: n + 1 }, (_, i) => { const v = (i / n) * (pts.length - 1), k = min(pts.length - 2, floor(v)), u = v - k, [a, b, c, d] = [-1, 0, 1, 2].map((q) => pts[max(0, min(pts.length - 1, k + q))]); return b.map((_, j) => 0.5 * (2 * b[j] + (c[j] - a[j]) * u + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * u * u + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * u ** 3)); });
// Rings around a line of [along, down, how wide, how high, how far up], for skin(). They begin underneath, where nobody sees how they
// close. lump(ring, corner, angle): how much thicker it is there. cut: how far both ends lean, so that one looks onto them from above.
const rings = (line, n = 14, { lump, cut = [0, 0] } = {}) => line.map(([a, b, r, h = r, up = 0], i) => {
  const m = line.length - 1, p = line[max(0, i - 1)], q = line[min(m, i + 1)], d = [q[0] - p[0], q[1] - p[1], (q[4] || 0) - (p[4] || 0)], l = hypot(...d) || 1, [x, y, z] = d.map((c) => c / l), f = hypot(x, y) || 1, lean = i < 3 ? cut[0] * [1, 0.5, 0.12][i] : m - i < 3 ? -cut[1] * [1, 0.5, 0.12][m - i] : 0;
  return Array.from({ length: n + 1 }, (_, j) => { const w = PI * 1.5 - (TURN * (j % n)) / n, k = lump ? lump(i, j % n, w) : 1, u = cos(w) * r * k, v = sin(w) * h * k; return [a - (y / f) * u - ((x * z) / f) * v + lean * (v + h), b + (x / f) * u - ((y * z) / f) * v, up + f * v]; });
});
// The cut end of a stick, with its year rings. n: so many of them.
function cap(o, ring, left, { hex = CUT, n = 2 } = {}) {
  const mid = [0, 1, 2].map((c) => ring.slice(1).reduce((a, p) => a + p[c], 0) / (ring.length - 1) + (c === 1 ? 0.05 * (ring[0][2] - ring[ring.length >> 1][2]) : 0)), at = [[0, 0.96], [0.05, 1.02], ...Array.from({ length: n }, (_, i) => { const q = (i + 0.85 + 0.25 * die(i + n)) / (n + 0.55); return [[q - 0.045, 1.02], [q, 0.84], [q + 0.03, 1]]; }).flat(), [0.95, 0.98], [1, 0.82]];
  const rows = at.map(([q]) => ring.map((p) => p.map((c, k) => mix(mid[k], c, q)))), m = at.length - 1;
  return o.skin("plain", hex, left ? rows : rows.reverse(), { tone: (i) => at[left ? i : m - i][1], worn: 0, fade: 0.1 });
}
// A light that flashes on something sharp: a star with four points. Until it is wanted it lies inside the thing, as small as a crumb.
const star = (o, name, a, b, r = 0.062) => o.own(name, [a, b, 0]).mark(0xffffff, Array.from({ length: 8 }, (_, i) => { const q = r * (i % 2 ? 0.11 : i % 4 ? 0.68 : 1), w = (i / 8) * TURN; return [a + cos(w) * q, b + sin(w) * q]; }), 0.02, { kind: "glow", both: false });

// ---------- the bat: drawn once, for the one he turns and for the one he drives nails into ----------
// How thick it is, from the hand to its round end: [along, down, how thick].
const BAT = smooth([[-0.07, 0, 0.0315], [-0.03, 0, 0.0305], [0.05, 0, 0.031], [0.13, 0, 0.0325], [0.22, 0, 0.0375], [0.32, 0, 0.047], [0.42, 0, 0.0585], [0.52, 0, 0.069], [0.61, 0, 0.0755], [0.69, 0, 0.0785], [0.745, 0, 0.0765], [0.779, 0, 0.066], [0.794, 0, 0.042], [0.797, 0, 0.001]], 34);
const KNOB = smooth([[-0.131, 0, 0.001], [-0.13, 0, 0.026], [-0.124, 0, 0.042], [-0.112, 0, 0.051], [-0.097, 0, 0.0525], [-0.083, 0, 0.046], [-0.074, 0, 0.0375], [-0.067, 0, 0.0325]], 12);
const thick = (a) => { let i = 1; while (i < BAT.length - 1 && BAT[i][0] < a) i++; const p = BAT[i - 1], q = BAT[i]; return mix(p[2], q[2], span(a, p[0], q[0])); };
// Fresh from the bark, and after a few honest fights.
const FRESH = [1.95, 1.72, 1.32], WORN = [1.34, 0.98, 0.66], SOOT = [0.36, 0.25, 0.19], times = (l, k) => l.map((c) => c * k);
const wood = (o, line, tone, seed, more) => o.skin("wood", 0xffffff, rings(line, 20), { grain: [1.15, 4], seed, tone, ...more });
// hits: where it has met something hard: [along, how far around, how bad], half around is on top.
const club = (o, hue, hits = []) => wood(o, BAT, (i, j) => times(hue, hits.reduce((k, [a, w, bad]) => k * (1 - bad * max(0, 1 - hypot((BAT[i][0] - a) / 0.05, ((j % 20) / 20 - w) / 0.09))), 0.95 + 0.1 * die(j % 20))), 6);
const knob = (o, hue) => wood(o, KNOB, () => times(hue, 0.97), 6);
// Where the hand lies the wood is dark from the heat of the turning, and a thin ring is burnt into it on both sides of that.
function grip(o) {
  const ring = (a, b, k) => [[a, 0, thick(a) + 0.0004], [a + 0.0012, 0, thick(a) + k], [b - 0.0012, 0, thick(b) + k], [b, 0, thick(b) + 0.0004]];
  wood(o, [[-0.055, 0, thick(-0.055)], ...ring(-0.053, -0.03, 0.0022), ...ring(-0.028, 0.004, 0.0014), ...ring(0.006, 0.038, 0.0014), ...ring(0.04, 0.072, 0.0014), ...ring(0.074, 0.106, 0.0014), ...ring(0.108, 0.13, 0.0022), [0.132, 0, thick(0.132)]], (i, j) => times(SOOT, (i % 4 === 1 || i % 4 === 0 ? 0.62 : 1.06) * (0.9 + 0.2 * die(j + (i >> 2) * 7))), 2);
  for (const a of [0.15, 0.166]) wood(o, ring(a, a + 0.006, 0.0007), () => SOOT, 2);
}

// ---------- the log it hides in, and what the turning needs ----------
const LOG = [-0.063, 0.832], TRUNK = 0.0985, rough = (a, w) => 1 + 0.035 * sin(w * 2 + a * 9) + 0.02 * sin(w * 5 - a * 21) + 0.018 * sin(w * 9 + a * 40);
const onLog = (a, w, more = 0) => { const r = TRUNK * rough(a, w) + more; return [a, cos(w) * r, sin(w) * r]; };
function trunk(o) {
  const n = 36, line = Array.from({ length: n + 1 }, (_, i) => [mix(...LOG, i / n), 0, TRUNK * (i && i < n ? 1 : 0.95)]), r = rings(line, 20, { lump: (i, j, w) => rough(line[i][0], w), cut: [0.02, 0.24] }), moss = (a, w) => max(0, sin(w * 1.0 - 0.9 + a * 2.2) * sin(a * 11 + 0.6) - 0.42) * 1.7;
  o.skin("bark", 0xffffff, r, { grain: [2.005, 3.2], seed: 50, tone: (i, j) => { const w = PI * 1.5 - (TURN * (j % 20)) / 20, m = moss(line[i][0], w), k = 1.02 + 0.3 * (die(i * 3 + (j % 20) * 11) - 0.5); return [mix(1.02, 0.66, m) * k, mix(0.94, 1.18, m) * k, mix(0.86, 0.42, m) * k]; }, worn: 0.1, fade: 0.2 });
  cap(o, r.at(-1), false, { n: 3 });
  // Two branches were here once.
  for (const [a, w, l, q] of [[0.6, 0.36, 0.046, 0.03], [0.17, 0.72, 0.03, 0.022]]) { const [, b, h] = onLog(a, PI * w, -0.012), stub = rings([0, 0.35, 0.8, 1].map((k) => [a + 0.014 * k, b + cos(PI * w) * l * k, q * (1.35 - 0.35 * min(1, k * 2)), undefined, h + sin(PI * w) * l * k]), 10); cap(o.skin("bark", 0xffffff, stub, { grain: [3, 6], seed: 5, tone: () => [0.95, 0.86, 0.78] }), stub.at(-1), false); }
  // On the bark he has drawn with chalk what is hidden in it, stroke by stroke. The page with the drawing shows it as well.
  const edge = (u, side) => { const a = mix(-0.036, 0.745, min(1, u)), d = side * thick(a) * (u > 1 ? 1.05 - (u - 1) * 5 : 1) * (0.985 + 0.05 * die(floor(u * 40))); return onLog(u > 1 ? a + 0.022 * sin(PI * min(0.5, (u - 1) * 4)) : a, Math.acos(d / TRUNK), 0.0012); };
  const strokes = [-1, 1].flatMap((side) => Array.from({ length: 19 }, (_, i) => [0, 0.3, 0.6].map((k) => edge(((i + k) * 1.16) / 19, side))));
  strokes.forEach((l, i) => o.wire("plain", 0xf2eee0, l.map(([a, b, up]) => [-up, a, b]), 0.0024 + 0.0008 * die(i), 4));
  o.net("plain", 0, { pos: [-0.12, 0.3, 0, -0.12, 0.3, 0, -0.12, 0.3, 0], nor: [-1, 0, 0, -1, 0, 0, -1, 0, 0] }, { lines: strokes.map((l) => l.map(([a, b]) => [a, b])), thin: true });
}
// The wood where the chisel is just now: a pale slope from the bark down to the bat.
const slope = (o, a) => o.skin("wood", 0xffffff, rings([[a - 0.012, 0, 0.099], [a, 0, 0.0965], [a + 0.012, 0, 0.083], [a + 0.024, 0, 0.069], [a + 0.038, 0, 0.053], [a + 0.05, 0, 0.028]], 18), { grain: [3, 5], seed: 47, tone: (i, j) => times([2.5, 2.2, 1.7], [0.55, 1.05, 0.9, 1.08, 0.94, 1][i] * (0.84 + 0.32 * die((j % 18) >> 1))), worn: 0, fade: 0.1 });
// A shaving: a ribbon that rolls itself up like a corkscrew. It is drawn from both sides.
function curl(o, turns, r, wide) {
  const row = Array.from({ length: 25 }, (_, i) => { const u = i / 24, w = u * turns * TURN, q = r * (1.15 - 0.4 * u); return [-0.5, 0.5].map((k) => [0.36 + k * wide * (0.35 + 0.65 * sin(PI * min(1, u * 1.15))) + u * turns * wide * 1.35, cos(w) * q, sin(w) * q]); });
  for (const l of [row, row.map((q) => [...q].reverse())]) o.skin("plain", 0xffe0a8, l, { tone: (i) => 0.92 + 0.22 * sin(i), worn: 0, fade: 0.1 });
}

// ---------- six long nails, two at every place ----------
// Every nail from its head: where that is, which way it goes, how far it is pulled out before he strikes, and where it breaks out below.
// The two of a pair stand close together at the top, so that one blow has them both, and spread below like the teeth of a trap.
const PLACES = [0.365, 0.535, 0.7], LONG = 0.27, NAILS = PLACES.flatMap((a, i) => [-1, 1].map((s) => {
  const r = thick(a), w = s * 0.075 + 0.22 * (die(i * 2 + s + 11) - 0.5), t = (i % 2 ? -s : s) * (0.12 + 0.16 * die(i * 3 + s)), l = hypot(sin(w), cos(w), t), way = [sin(w) / l, cos(w) / l, t / l], up = -t * r, from = [a + s * 0.0235, 0.001 - sqrt(r * r - up * up), up], deep = (2 * r) / way[1];
  return { from, way, out: LONG - deep + 0.012, exit: from.map((c, k) => c + way[k] * deep), tip: from.map((c, k) => c + way[k] * LONG) };
}));
const TALL = PLACES.map((a, i) => thick(a) + (NAILS[i * 2].out + NAILS[i * 2 + 1].out) / 2 + 0.006);
// A nail from its head on, a = [along, down, up], that way.
function nail(o, a, way, long, big = 1) {
  const at = (d, r) => [a[0] + way[0] * d, a[1] + way[1] * d, r * big, undefined, a[2] + way[2] * d];
  o.skin("shiny", 0xdfe6e9, rings([at(0.004, 0.0098), at(long - 0.08, 0.0098), at(long - 0.042, 0.0074), at(long, 0.0005)], 8), { tone: (i, j) => [0.85, 1.12, 1.3, 1.7][i] * (j % 2 ? 1 : 0.93), worn: 0.3, fade: 0.1 });
  return o.skin("shiny", 0xe9eef0, rings([at(-0.0081, 0.001), at(-0.008, 0.0215), at(-0.005, 0.025), at(0.0015, 0.025), at(0.0035, 0.01)], 14), { tone: (i) => [1.06, 1, 1.2, 0.8, 0.6][i], worn: 0.2, fade: 0.15 });
}
// Where it comes out the wood is torn open, pale and sharp.
function torn(o, { exit, way }, k) {
  for (let i = 0; i < 5; i++) { const w = (i / 5) * TURN + die(k + i) * 0.9, r = 0.0135 + 0.004 * die(k * 3 + i), l = 0.02 + 0.026 * die(k * 5 + i), b = [exit[0] + cos(w) * r, exit[1] - 0.008, exit[2] + sin(w) * r]; o.skin("plain", 0xf6d49c, rings([[...b.slice(0, 2), 0.0062, undefined, b[2]], [b[0] + way[0] * l + cos(w) * 0.012, b[1] + way[1] * l, 0.0004, undefined, b[2] + way[2] * l + sin(w) * 0.012]], 4), { flat: 0.12, seed: k + i, worn: 0, fade: 0 }); }
}

// A nail as it stands: w: how far it is in, from 0 to 1, up: so much further out than that.
function stand(c, i, w, up = 0) { const { way, out: far } = NAILS[i], d = far * (1 - w) + up; c.slide(c.own("+n" + i), -way[0] * d, -way[1] * d, way[2] * d); }
// One blow, two nails: they go in at once, and below they come out again.
function drive(c, k, was, w) {
  const two = [k * 2, k * 2 + 1], both = (v, up = 0) => two.forEach((i) => stand(c, i, v, up));
  c.body.userData.busy = k;
  both(was);
  two.forEach((i) => c.grow(c.own("+t" + i), 0));
  c.move(0.055, (v) => both(mix(was, w, v * v)), () => {
    if (w < 1) { c.body.userData.busy = -1; return; }
    c.quake(1);
    c.push(0, 150, 0.1);
    c.play("tool-crack");
    c.play("desk-steel", 0.5);
    for (const i of two) { const { exit: [a, b], way } = NAILS[i]; c.chip(a, b, 8, 0xf6d49c, { far: 0.5, size: 5, long: 3.2 }); c.sparks(a + way[0] * 0.1, b + way[1] * 0.1, 3, 0xffffff); }
    // They tremble for a moment, the wood gapes, and a light flashes on both points.
    c.move(0.26, (v) => {
      both(1, -0.016 * Math.exp(-v * 4) * cos(v * 15));
      two.forEach((i, k) => {
        const [a, b, up] = NAILS[i].tip, light = c.own("_flash" + k);
        c.grow(c.own("+t" + i), min(1, 0.4 + v * 3));
        c.grow(light, sin(PI * v) ** 0.7);
        c.slide(light, a - 0.54, b - 0.066, -up - 0.02);
        c.spin(light, v * 0.9 + k);
      });
    }, () => { both(1); for (const k of [0, 1]) c.grow(c.own("_flash" + k), 0); c.body.userData.busy = -1; });
  });
}

// ---------- the stone that was split, the shell around it, the handle and the strip of cloth ----------
const FLINT = 0x6f8190, KEEN = 0xe8f0f3, SPLIT = 0x8fa6b6, CHALK = 0xf4e8d0, LINEN = 0xf4e8c6, THREAD = [0.72, 0.17, 0.12];
// The blade is one piece with its tongue: its back, its belly, and between them the ridge on which the bites from both sides meet.
const BACK = smooth([[0.134, -0.034], [0.15, -0.05], [0.2, -0.0605], [0.29, -0.065], [0.39, -0.0625], [0.48, -0.0565], [0.55, -0.0445], [0.612, -0.022]], 28);
const BELLY = smooth([[0.134, 0.034], [0.154, 0.054], [0.2, 0.0765], [0.28, 0.096], [0.37, 0.0985], [0.45, 0.085], [0.52, 0.058], [0.576, 0.018], [0.612, -0.022]], 32);
const TONGUE = [[0.138, 0.034], [0.108, 0.03], [0.066, 0.026], [0.04, 0.012], [0.036, -0.008], [0.05, -0.022], [0.1, -0.03], [0.132, -0.034]];
// Where such a line is at a point along the handle.
const on = (line, a) => { let i = 1; while (i < line.length - 1 && line[i][0] < a) i++; return mix(line[i - 1][1], line[i][1], span(a, line[i - 1][0], line[i][0])); };
// Half of how thick it is at a place.
const HIGH = [[0.03, 0.016], [0.13, 0.021], [0.2, 0.028], [0.4, 0.03], [0.52, 0.023], [0.612, 0.0008]];
const full = (a, b) => { if (a < 0.14) return on(HIGH, a) * max(0.1, 1 - (b / 0.036) ** 2 * 0.8); const p = on(BACK, a), q = on(BELLY, a), m = mix(p, q, 0.42), t = min(1, b < m ? (m - b) / (m - p + 1e-4) : (b - m) / (q - m + 1e-4)); return 0.0012 + on(HIGH, a) * (1 - t ** 1.35); };
// The band that cuts: so far it reaches in from the belly. It is hollow: white at the edge, steel blue where it ends.
const KEENS = BELLY.slice(3), wide = (i) => 0.0175 * sin(PI * (i + 1.2) / (KEENS.length + 0.6)) ** 0.5 * (0.88 + 0.24 * die(i * 7)), sheen = (v) => mix(1.6, 0.46, v ** 0.75);
const keen = (i, v) => { const p = KEENS[max(0, i - 1)], q = KEENS[min(KEENS.length - 1, i + 1)], l = hypot(q[0] - p[0], q[1] - p[1]), w = i < KEENS.length - 1 ? wide(i) * v : 0; return [KEENS[i][0] + ((q[1] - p[1]) / l) * w, KEENS[i][1] - ((q[0] - p[0]) / l) * w]; };
function blade(o) {
  // Bite after bite from both edges, large ones and small ones, and a few where the tongue begins.
  const bites = (belly, n, k) => Array.from({ length: n }, (_, i) => { const a = mix(0.148, 0.59, (i + 0.5) / n) + 0.026 * (die(i + k) - 0.5), p = on(BACK, a), q = on(BELLY, a), m = mix(p, q, 0.42); return [a, mix(m, belly ? q : p, 0.3 + 0.42 * die(i * 3 + k))]; });
  o.flint("metal", FLINT, [...BACK, ...BELLY.slice(0, -1).reverse(), ...TONGUE], full, { spots: [...bites(0, 9, 4), ...bites(1, 10, 9), [0.12, -0.012], [0.116, 0.016], [0.082, 0.002], [0.052, 0.004]], seed: 6, tilt: 0.2, flat: 0.16, scoop: 0.44, ridge: 0.42, grain: 4.4, tone: (a, b) => mix(1.05, 1.62, span(b, -0.035, 0.03)) });
  o.skin("shiny", KEEN, KEENS.map((_, i) => [1, 0.55, 0.2, 0].map((v) => { const p = keen(i, v); return [...p, v ? full(...p) + 0.0012 : 0.0004]; })), { both: true, worn: 0, fade: 0, tone: (i, j) => sheen([1, 0.55, 0.2, 0][j]) * (0.9 + 0.2 * die(i * 3)) });
}
// The shell: a fat pebble, chalk outside. How high it is at a place: it rises from its rim as soft() draws it.
const ROUND = [[0.128, 0], [0.165, -0.066], [0.27, -0.098], [0.4, -0.107], [0.53, -0.088], [0.625, -0.04], [0.644, 0.012], [0.6, 0.07], [0.5, 0.112], [0.37, 0.128], [0.23, 0.112], [0.148, 0.062]];
const SHELL = smooth([ROUND.at(-1), ...ROUND, ...ROUND.slice(0, 2)], 42).slice(3, 39), FAT = 0.172, PUFF = 0.07;
const dome = (a, b) => { const d = min(...SHELL.map(([p, q], i) => { const [r, s] = SHELL[(i + 1) % SHELL.length], k = max(0, min(1, ((a - p) * (r - p) + (b - q) * (s - q)) / ((r - p) ** 2 + (s - q) ** 2))); return hypot(a - mix(p, r, k), b - mix(q, s, k)); })); return (FAT / 2) * sqrt(1 - (1 - min(1, d / PUFF)) ** 2); };
function egg(o) {
  o.soft("metal", CHALK, SHELL, FAT, { puff: PUFF });
  // At one place a piece has broken off long ago: there it is blue inside.
  const hole = (k, more, n = 10) => Array.from({ length: n + 1 }, (_, j) => { const v = (TURN * (j % n)) / n, r = k * (0.62 + 0.76 * die((j % n) + 3)), p = cos(v) * r * 0.062, q = sin(v) * r * 0.03, a = 0.305 + p + q * 0.5, b = -0.03 - p * 0.34 + q; return [a, b, dome(a, b) + more]; });
  o.skin("plain", 0xe6d6b8, [hole(0.94, 0.004), hole(1.15, 0.0004)], { flat: 0.2, scoop: 0, seed: 3, tone: (i) => (i ? 0.92 : 0.52), worn: 0, fade: 0 });
  o.flint("metal", SPLIT, hole(0.98, 0).slice(0, -1).map((p) => p.slice(0, 2)), (a, b) => dome(a, b) + 0.0036, { size: () => 0.024, seed: 5, tilt: 0.42, flat: 0.24, scoop: 0.4, ridge: 0.5, worn: 0, fade: 0 });
}
// Where it cracks when the blow was not quite right.
const CRACKS = [[[0.5, 0.01], [0.455, 0.028], [0.42, 0.004], [0.36, 0.036], [0.33, 0.018], [0.26, 0.05]], [[0.5, 0.01], [0.485, -0.03], [0.51, -0.052], [0.48, -0.092]], [[0.5, 0.01], [0.535, 0.036], [0.52, 0.066], [0.545, 0.094]], [[0.42, 0.004], [0.4, -0.03], [0.35, -0.046]]];
const SHARDS = [[[0.14, -0.04], [0.24, -0.095], [0.28, -0.02], [0.2, 0.02]], [[0.24, -0.095], [0.37, -0.1], [0.36, -0.01], [0.28, -0.02]], [[0.37, -0.1], [0.5, -0.085], [0.46, 0], [0.36, -0.01]], [[0.5, -0.085], [0.61, -0.03], [0.54, 0.02], [0.46, 0]], [[0.61, -0.03], [0.61, 0.055], [0.5, 0.1], [0.54, 0.02]], [[0.46, 0], [0.54, 0.02], [0.5, 0.1], [0.4, 0.12], [0.38, 0.04]], [[0.28, -0.02], [0.36, -0.01], [0.38, 0.04], [0.4, 0.12], [0.27, 0.118]], [[0.13, -0.03], [0.2, 0.02], [0.28, -0.02], [0.27, 0.118], [0.17, 0.09]]];
const middle = (l) => [0, 1].map((c) => l.reduce((a, p) => a + p[c], 0) / l.length);
// White outside, blue and sharp inside.
function shard(o, l, i) {
  const [a, b] = middle(l), ring = [...l, l[0]], row = (k, h) => ring.map(([p, q], j) => { const e = j % l.length, w = k * (0.94 + 0.12 * die(i * 9 + e)); return [mix(a, p, w), mix(b, q, w), h ? h + 0.008 * die(i * 7 + e) : 0.045]; });
  o.skin("plain", CHALK, [row(0, 0.082), row(0.62, 0.076), row(1, 0)], { flat: 0.1, seed: i + 1, tone: (k, j) => (die(i * 5 + k * 3 + j) > 0.86 ? [0.8, 0.62, 0.46] : 1), worn: 0, fade: 0.15 });
  o.skin("metal", SPLIT, [row(1, 0), row(0.5, 0.022), row(0, 0.018)], { flat: 0.22, seed: i + 3, worn: 0, fade: 0.1 });
}
// The handle: a carved piece of light wood that gets thick where the hand ends.
const GRIP = smooth([[-0.14, 0.036, 0.03, 0.026], [-0.122, 0.028, 0.042, 0.034], [-0.088, 0.011, 0.043, 0.038], [-0.03, -0.003, 0.036, 0.035], [0.04, -0.003, 0.037, 0.035], [0.1, 0, 0.042, 0.037], [0.138, 0, 0.043, 0.036]], 22);
// A strip of cloth around the neck: [so far along, how thick] from one side to the other, a red thread runs along one edge of every turn.
const LEAN = 0.007, band = (o, a, rim, red) => o.skin("cloth", LINEN, rim.map(([d, r]) => Array.from({ length: 19 }, (_, j) => { const w = PI * 1.5 - (TURN * (j % 18)) / 18; return [a + d + LEAN * cos(w), cos(w) * r, sin(w) * r * 0.94]; })), { tone: (i, j) => (red.includes(i) ? THREAD : (i === 0 || i === rim.length - 1 ? 0.55 : 1) * (0.94 + 0.12 * die(j + a * 99))), worn: 0, fade: 0.15 });
const TURN1 = [[0, 0.043], [0.0015, 0.0495], [0.009, 0.0522], [0.0195, 0.0525], [0.0205, 0.053], [0.0225, 0.053], [0.0242, 0.0522], [0.0275, 0.049], [0.0288, 0.043]];
const turn = (o, a) => band(o, a, TURN1, [4, 5]);
// The beginning of it: two turns side by side, and the end that lies loose on the wood.
function roll(o, a) {
  turn(turn(o, a), a + 0.027);
  o.skin("cloth", LINEN, [[-0.074, 0.043], [-0.05, 0.041], [-0.022, 0.044], [0.01, 0.052]].map(([d, r], i) => [0.72, 0.6, 0.46, 0.42, 0.3].map((v, j) => { const w = PI * (v + 0.045 * sin(i * 1.7)); return [a + d + (i ? 0 : 0.007 * (j % 2)), cos(w) * r, sin(w) * r * 0.94]; })), { tone: (i, j) => (i ? 0.92 : 0.74) + 0.14 * die(i * 3 + j), worn: 0, fade: 0.1 });
}

export const KIT = {
  // ---------------------------------------------------------------- a handle, and a stone that hides a blade
  knife: {
    where: "hand", scale: 540, at: [14, -24], show: "roll", held: true, left: "stone",
    parts: [
      {
        id: "haft", name: "Черенок", at: [176, 132, -5], from: [-0.06, 0], sound: "wood",
        draw(o) {
          const r = rings(GRIP, 14, { cut: [0.35, 0] });
          cap(o.skin("wood", 0xffffff, r, { grain: [1.5, 5], tone: () => [1.75, 1.7, 1.45], seed: 3 }), r[0], true);
          cap(o, r.at(-1), false, { hex: 0x8a6a44 });
          // The strip of cloth lies around its neck, thick and in a roll. At the end it runs on over the joint and gets thin.
          roll(o.own("roll", [0.08, 0, 0]), 0.053);
          for (let i = 0; i < 2; i++) turn(o.own("+turn" + i, [0.121 + i * 0.027, 0, 0]), 0.107 + i * 0.027);
        },
      },
      {
        id: "flint", name: "Кремень", at: [-146, 110, 3], from: [0.1, 0], sound: "stone", act: "settle",
        draw(o) {
          blade(o.own("blade", [0.15, 0, 0]));
          egg(o.own("_egg", [0.37, 0.012, 0]));
          const q = o.own("_crack", [0.48, 0.01, -0.08]);
          for (const l of CRACKS) q.wire("plain", 0x22303a, l.map(([a, b]) => [-dome(a, b) - 0.001, a, b]), 0.0024, 4);
          SHARDS.forEach((l, i) => shard(o.own("_s" + i, [...middle(l), -0.05]), l, i));
          star(o, "_glint", 0.37, 0.01);
        },
      },
    ],
    last: {
      do: "hit", text: "Расколите кремень", tool: "rock", on: "flint", at: [[0.5, 0.01]], falls: "_egg",
      show(u, c) {
        if (c.body.userData.open) return;
        const haft = c.part("haft"), strip = haft.own("roll"), wrap = (v) => { const big = 1.36 - 0.36 * v; strip.scale.set(big, 1, big); c.spin(strip, -TURN * 4 * v, "along"); for (let i = 0; i < 2; i++) c.come(haft.own("+turn" + i), span(v, i / 2, (i + 1) / 2), [[0, -1], [0, 1]]); };
        SHARDS.forEach((_, i) => c.grow(c.own("_s" + i), 0));
        c.grow(c.own("_glint"), 0);
        c.grow(c.own("_crack"), u > 0 && u < 1 ? 1 : 0);
        wrap(u < 1 ? 0 : 1);
        if (!c.live) return;
        if (u < 1) return c.chip(0.5, 0, 5, CHALK, { far: 0.5, size: 5 }), c.dust(0.46, 0, 1, CHALK);
        // The shell bursts and flies to all sides, the blade is white from the blow for a moment, then the strip runs around the joint.
        c.body.userData.open = true;
        c.quake(1); c.chip(0.42, 0, 22, CHALK, { far: 0.75, size: 6 }); c.chip(0.42, 0, 9, SPLIT, { far: 0.6, size: 5 }); c.dust(0.3, 0, 3, CHALK); c.play("desk-stone"); c.play("tool-crack");
        let said = 0, rang = false;
        const fly = (v) => {
          const w = span(v, 0, 0.6);
          SHARDS.forEach((l, i) => {
            const g = c.own("_s" + i), [a, b] = middle(l), way = Math.atan2(b - 0.005, a - 0.42), far = 0.34 * out(w);
            c.grow(g, w >= 1 ? 0 : 1 - span(w, 0.6, 1));
            c.slide(g, cos(way) * far * 1.25, sin(way) * far, -0.5 * w * (1 - w));
            g.rotation.set(w * 3 * (i % 2 ? 1 : -1), w * 4 * sin(i), w * 4 * cos(i));
          });
          c.tint(c.own("blade"), 0xffffff, 1 - span(v, 0.05, 0.4));
          wrap(span(v, 0.3, 1));
          // The light runs once along what cuts, up to the point.
          const k = span(v, 0.42, 0.95), at = mix(0.2, 0.606, k), light = c.own("_glint");
          c.grow(light, k < 1 ? 1.2 * sin(PI * k) : 0);
          c.slide(light, at - 0.37, on(BELLY, at) - 0.016, -0.06);
          c.spin(light, k * 1.2);
          if (v > 0.3 + said * 0.23 && said < 3) c.play("tool-zip", 0.7, said++ / 3);
          if (k > 0 && !rang) { rang = true; c.play("tool-ring", 0.8); }
        };
        fly(0);
        c.move(0.75, fly, () => { c.body.userData.open = false; });
      },
    },
  },

  // ---------------------------------------------------------------- the fattest log of all, and a slice of a branch
  bat: {
    where: "bench", scale: 420, at: [20, -24], show: "roll", held: true, left: "log",
    parts: [
      {
        id: "log", name: "Бревно", at: [-14, 130, 0], from: [0, -0.12], sound: "wood",
        // Once around, and it lies there so heavily that the table gives way.
        act: {
          sec: 0.36, sound: ["desk-rub", 1, 4],
          show(u, c) {
            for (const n of ["bat", "grip", "_bark"]) c.spin(c.own(n), TURN * out(u), "along");
            if (u >= 1) { c.quake(1); c.dust(0.36, 0.1, 2, 0xb09a78); }
          },
        },
        draw(o) {
          club(o.own("bat", [0.36, 0, 0]), FRESH);
          grip(o.own("grip", [0.03, 0, 0]));
          trunk(o.own("_bark", [0.36, 0, 0]));
          // What the turning needs lies in the log until it is wanted, there it is in nobody's way.
          slope(o.own("_slope", [0.36, 0, 0]), 0.36);
          const q = o.own("_chisel", [0.3, 0, 0]);
          q.skin("shiny", 0xdfe8ec, [[0.3, 0.012, 0.001], [0.306, 0.017, 0.003], [0.36, 0.015, 0.005], [0.42, 0.011, 0.007], [0.446, 0.009, 0.009]].map(([a, r, h]) => [[a, -r, 0], [a, -r * 0.6, h], [a, r * 0.6, h], [a, r, 0]]), { both: true, worn: 0.6 });
          const r = rings(smooth([[0.436, 0, 0.013], [0.45, 0, 0.015], [0.48, 0, 0.0125], [0.54, 0, 0.0195], [0.585, 0, 0.0165], [0.598, 0, 0.004]], 10), 10);
          q.lathe("shiny", 0xd8a848, [[0.012, 0.434], [0.016, 0.436], [0.016, 0.45], [0.012, 0.452]], 0, { seg: 12 }).skin("wood", 0xffffff, r, { grain: [2, 6], tone: () => [1.5, 0.92, 0.6] });
          for (let i = 0; i < 3; i++) curl(o.own("_curl" + i, [0.36, 0, 0]), 2.6 - i * 0.5, 0.018 + i * 0.004, 0.026);
        },
      },
      {
        id: "disc", name: "Кругляш", at: [-272, 60, 0], from: [-0.12, 0], lie: "round", sound: "wood",
        // Its two nails go in by themselves, one after the other. The slice stays as it is until the wood is turned, see "gone" in tabletop.js.
        act: {
          sec: 0.4,
          show(u, c) {
            const done = (c.body.userData.nails ??= {});
            (c.q.gone ??= {})._slice = false;
            for (const s of [-1, 1]) {
              const v = span(u, s < 0 ? 0.05 : 0.5, s < 0 ? 0.35 : 0.8);
              c.slide(c.own("+nail" + s), -0.1 * (1 - v * v), 0);
              if (v >= 1 && !done[s]) { c.play("desk-hit", 0.7); c.push(40, 0, 0.05 * s); c.sparks(-0.14, s * 0.024, 4); }
              done[s] = v >= 1;
            }
          },
        },
        draw(o) {
          knob(o, FRESH);
          for (const s of [-1, 1]) o.own("+nail" + s, [-0.13, s * 0.024, 0]).lathe("shiny", NAIL, [[0, -0.1335], [0.013, -0.133], [0.0145, -0.131], [0.0145, -0.129], [0.005, -0.127], [0.0045, -0.05], [0, -0.04]], s * 0.022, { seg: 12 });
          // As it lies there: a slice of a thick branch, with the knob still in it.
          const q = o.own("_slice", [-0.096, 0, 0]), n = 24, line = [[-0.134, 0, 0.0745], [-0.1305, 0, 0.0785], [-0.1, 0, 0.0795], [-0.0685, 0, 0.0785], [-0.065, 0, 0.0745]], r = rings(line, n, { lump: (i, j, w) => rough(0.3, w) * (1 + 0.03 * die(j)) });
          q.skin("bark", 0xffffff, r, { grain: [4, 4.2], seed: 7, tone: () => [1.05, 0.95, 0.86] });
          cap(q, r.at(-1), false, { n: 5 });
          q.wire("plain", 0x9a6c3c, [[-0.006, -0.0646, 0.01], [-0.032, -0.0643, 0.032], [-0.043, -0.0646, 0.055]], 0.0013, 3);
        },
      },
    ],
    last: {
      do: "turn", text: "Выточите биту", tool: "chisel", sound: "desk-stir", at: [0.36, 0], turns: 2, on: "log", falls: "_bark",
      show(u, c) {
        // The bark has to be gone before "falls" takes it away, at 0.7.
        const w = u * 5 * TURN, v = span(u, 0.02, 0.75), a = mix(0.856, -0.15, v), work = u > 0 && v < 1, slice = c.part("disc").own("_slice");
        for (const n of ["bat", "grip", "_bark", "_slope"]) c.spin(c.own(n), w, "along");
        c.part("disc").body.rotation.y = w;
        c.go(c.own("_bark"), span(a, LOG[1] + 0.012, LOG[0] - 0.012), [[1, 0], [0, 0]]);
        if (slice) slice.visible = a > -0.104;
        // What is not needed is as small as a crumb and lies in the middle of the log.
        const put = (name, on, size, ...to) => { const g = c.own(name); c.grow(g, on ? size : 0); c.slide(g, ...(on ? to : [0, 0])); return g; };
        put("_slope", work && a < LOG[1], a > LOG[0] ? 1 : 0.8, a - 0.36, 0);
        // The chisel comes from his side, trembles a little, and goes when it is done.
        const near = (a > LOG[0] ? 0.1 : 0.08) + 0.004 * sin(u * 400) + 0.2 * span(u, 0.76, 0.87);
        put("_chisel", u > 0 && u < 0.87, 1, a - 0.29, near, -0.02).rotation.x = PI / 2 - 0.16;
        // Behind it the shavings roll off, one after the other.
        for (let i = 0; i < 3; i++) { const k = (u * 7 + i / 3) % 1; put("_curl" + i, work, 0.35 + 0.9 * k, a - 0.34 + 0.09 * k, 0.09 + 0.17 * k * k, -0.05 - 0.12 * sin(PI * k)).rotation.set(k * 5 + i, k * 9, i); }
        // The heat of the last cut.
        c.come(c.own("grip"), span(u, 0.74, 0.97), [[1, 0], [0, 0]]);
        if (!c.live) return;
        // The log rumbles, the chisel hisses.
        const cuts = floor(u * 13);
        if (work && cuts !== c.body.userData.cuts) { c.body.userData.cuts = cuts; c.play("desk-rub", 0.8, 2); }
        if (work) c.chip(a + 0.01, 0.09, u < 0.4 ? 2 : 1, die(u * 999) < 0.14 ? 0x7a6046 : 0xffdca4, { far: 0.5, size: 5.4, long: 3.6 });
        if (work && die(u * 555) < 0.3) c.push(0, 26 * (die(u * 333) - 0.5), 0);
        if (u > 0.74 && u < 1 && die(u * 777) < 0.6) c.dust(mix(0.13, -0.06, span(u, 0.74, 0.97)), -0.03 * die(u * 91), 1, 0x5c5048);
        // It runs out: once more around, slower and slower.
        if (u < 1 || c.body.userData.out) return;
        c.body.userData.out = true;
        c.play("desk-rub", 0.8, 2);
        c.move(0.5, (v) => { for (const n of ["bat", "grip"]) c.spin(c.own(n), TURN * out(v), "along"); c.part("disc").body.rotation.y = TURN * out(v); }, () => { c.body.userData.out = false; });
      },
    },
  },

  // ---------------------------------------------------------------- his own bat, six long nails
  nailbat: {
    where: "hand", scale: 420, at: [2, -7], show: "roll", held: true, left: "nails",
    parts: [
      {
        id: "bat", name: "Бита", at: [-106, 148, -2], from: [-0.06, 0], sound: "wood",
        // It rolls to and fro, and lies still.
        act: { sec: 0.34, sound: ["desk-rub", 0.7, 4], show(u, c) { c.spin(c.own("spin"), 0.7 * (1 - u) ** 2 * sin(u * 9), "along"); } },
        draw(o) { const q = o.own("spin", [0.33, 0, 0]); club(q, WORN, [[0.63, 0.56, 0.5], [0.46, 0.44, 0.36], [0.735, 0.4, 0.42], [0.6, 0.1, 0.5]]); knob(q, WORN); grip(q); },
      },
      {
        id: "nails", name: "Гвозди", at: [236, 121, 0], from: [0, -0.1], sound: "steel",
        // They stand there, only their points in the wood, and pair after pair hops once and sits: tick, tick, tick.
        act: {
          sec: 0.42,
          show(u, c) {
            PLACES.forEach((_, k) => {
              const v = span(u, k * 0.27, k * 0.27 + 0.4), up = 0.036 * sin(PI * v);
              for (const i of [k * 2, k * 2 + 1]) stand(c, i, 0, up);
              if (c.live && v >= 1 && (c.body.userData.sat ?? -1) < k) { c.body.userData.sat = k; c.play("desk-click", 0.9); c.push(0, 26, 0); }
            });
          },
        },
        draw(o) {
          NAILS.forEach((q, i) => { nail(o.own("+n" + i, q.from), q.from, q.way, LONG); torn(o.own("+t" + i, q.exit), q, i * 7); });
          for (const i of [0, 1]) star(o, "_flash" + i, 0.54, 0.05, 0.07);
          // As they lie there: fanned out like a hand of cards.
          const q = o.own("_fan", [0.54, 0.05, 0]);
          for (let i = 0; i < 6; i++) { const w = (i - 2.5) * 0.17, l = 0.225; nail(q, [0.54 + sin(w) * (l + 0.03), 0.17 - cos(w) * (l + 0.03) + 0.008 * (i % 2), i * 0.005], [-sin(w), cos(w), 0], l, 0.95); }
        },
      },
    ],
    last: {
      do: "hit", text: "Забейте гвозди", on: "nails", at: PLACES.map((a, i) => [a, -TALL[i]]),
      show(u, c) {
        const b = (c.body.userData.in ??= [0, 0, 0]), busy = c.body.userData.busy ?? -1;
        if (busy < 0) for (const i of [0, 1]) c.grow(c.own("_flash" + i), 0);
        PLACES.forEach((_, k) => {
          const w = span(u * 3, k, k + 1), was = b[k];
          b[k] = w;
          if (c.live && w > was) return drive(c, k, was, w);
          if (c.live && busy === k) return;
          for (const i of [k * 2, k * 2 + 1]) { stand(c, i, w); c.grow(c.own("+t" + i), w < 1 ? 0 : 1); }
        });
      },
    },
  },
};
