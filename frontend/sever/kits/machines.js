// What he builds of parts that run: pedals and the box for his bicycle, a keg of powder, petrol, the disc saw and the chainsaw. See kits.js:
// the first number goes along the handle, the second down to him, minus x is towards his eyes. Everything is drawn as it is when it is
// done, show(0) takes it back. All of it are toys with friendly shapes, nothing here tells how the real thing is made.
import { beat, clay, die, ends, gone, hard, knead, mix, on, out, rings, smooth, span } from "./shapes.js";

const P = Math.PI, { sin, cos, min, max, abs, hypot, floor, exp, sqrt, random } = Math, soft = (u) => u * u * (3 - 2 * u);
const RED = 0xc4301f, LIVE = 0xe2321f, YELLOW = 0xeaa82c, BLACK = 0x272b2f, IRON = 0x5a6870, STEEL = 0xb4bfc5, PALE = 0xdbe3e6, BRASS = 0xdcb45c, CREAM = 0xf3e6c8, PITCH = 0x15191c;
// A colour in the numbers the renderer counts with.
const lin = (hex) => [16, 8, 0].map((s) => { const v = ((hex >> s) & 255) / 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }), blend = (a, b, u) => a.map((v, i) => mix(v, b[i], u)), times = (c, k) => c.map((v) => v * k);
const circle = (a, b, r, n = 24, from = 0) => Array.from({ length: n }, (_, i) => [a + cos(from + (i / n) * 2 * P) * r, b + sin(from + (i / n) * 2 * P) * r]), box = (a, b, c, d, r = 0) => [[a, b, r], [c, b, r], [c, d, r], [a, d, r]];
// A piece of a ring, from one angle to the other.
const arc = (a, b, r, from, to, n) => Array.from({ length: n + 1 }, (_, i) => { const w = mix(from, to, i / n); return [a + cos(w) * r, b + sin(w) * r]; }), bow = (a, b, r0, r1, from, to, n = 16) => [...arc(a, b, r1, from, to, n), ...arc(a, b, r0, to, from, n)];
// Turned around [0, 0] and laid somewhere else.
const about = ([a, b], w) => [a * cos(w) - b * sin(w), a * sin(w) + b * cos(w)], moved = (pts, a = 0, b = 0, w = 0) => pts.map(([p, q, ...r]) => { const [x, y] = about([p, q], w); return [a + x, b + y, ...r]; });
// Light lies on flat steel in soft bands, askew. seed: every piece has its own.
const steel = (seed, { way = 0.35, deep = 0.3, many = 15 } = {}) => (c, a, b) => { const v = a * cos(way) + b * sin(way); c.multiplyScalar(1 + deep * (0.62 * sin(v * many + seed * 2.1) + 0.38 * sin(v * many * 2.6 + seed * 5))); };
// The head of a rivet, a nail, a screw: seen from above only, with few corners. up: how high it stands over the paper.
const stud = (o, hex, a, b, r, up, high = r * 0.6, seg = 8) => o.dish("shiny", hex, [[r, up - 0.002], [r * 0.84, up + high * 0.7], [0, up + high]], a, b, { seg, fade: 0 });
// Something flat that is only painted on, and only on the side he sees.
const paint = (o, hex, pts, up, kind = "plain") => o.mark(hex, pts, 0, { kind, x: 0.0008 - up, both: false });
// A tube along some points, [along, down, how thick], and a board between two corners, [along, down, up]: its grain runs along, or down if so said.
const tube = (o, kind, hex, pts, r, { x = 0, n = 8, tone } = {}) => o.skin(kind, hex, rings(pts.map(([a, b, q = r]) => [a, b, q]), n), { x, worn: 0.2, fade: 0.2, tone });
function plank(o, hex, [a0, b0, u0], [a1, b1, u1], { seed = 1, down, tone = 1, e = 0, under = 1 } = {}) {
  const [p0, p1] = down ? [a1, a0] : [b0, b1], s = Math.sign(p1 - p0), line = e ? [[p0, u0], [p0, u1 - e], [p0 + s * e, u1], [p1 - s * e, u1], [p1, u1 - e], [p1, u0], [p0, u0]] : [[p0, u0], [p0, u1], [p1, u1], [p1, u0], [p0, u0]], ring = line.flatMap((q) => [q, q]).slice(1, -1), [l0, l1] = down ? [b0, b1] : [a0, a1], mid = [(p0 + p1) / 2, (u0 + u1) / 2];
  return o.skin("wood", hex, [[l0, 1], [l0, 0], [l0, 0], [l1, 0], [l1, 0], [l1, 1]].map(([l, q]) => ring.map((r) => { const [p, u] = q ? mid : r; return down ? [p, l, u] : [l, p, u]; })), { seed, grain: [1.2, 3.4], tone: (i, j) => tone * (i < 2 || i > 3 ? 1.15 : 1) * (j > ring.length - 3 ? under : 1) });
}

// ---------- powder: a keg, a funnel, two tins ----------
const KEG = 0.262, belly = (a) => 0.168 - 0.05 * (a / KEG) ** 2;
// Sixteen staves, each from its own tree, with dark gaps between them, and hoops of iron around them.
function staves(o) {
  const n = 16, at = [-1, -0.97, -0.72, -0.4, 0, 0.4, 0.72, 0.97, 1].map((v) => v * KEG), across = [[0, -0.008], [0.06, 0], [0.5, 0.0014], [0.94, 0], [1, -0.008]];
  for (let k = 0; k < n; k++) o.skin("wood", 0xe2b07a, at.map((a, i) => across.map(([t, h]) => { const w = ((k + 1 - t) / n) * 2 * P, r = belly(a) + h - (i % 8 ? 0 : 0.01); return [a, cos(w) * r, sin(w) * r]; })), { seed: k * 7 + 2, grain: [1.1, 3], tone: (i, j) => (0.88 + 0.34 * die(k * 5 + 3)) * (j % 4 ? 1 : 0.3) });
  for (const s of [-1, 1]) {
    // Its two ends: the staves stand out over them.
    for (const [hex, ...l] of [[0xb98450, [0.1085, 0.002], [0.094, 0.002], [0.094, 0.02]], [0x8a5a34, [0.094, 0.02], [0, 0.02]]]) { const q = l.map(([r, d]) => [r, s * (KEG - d)]); o.lathe("plain", hex, s < 0 ? q.reverse() : q, 0, { seg: 24 }); }
    for (const [p, q] of [[0.243, 0.201], [0.17, 0.144]]) {
      const [a0, a1] = s < 0 ? [-p, -q] : [q, p], m = (a0 + a1) / 2, r = belly(m) + 0.005;
      o.lathe("shiny", IRON, [[belly(a0) - 0.002, a0], [belly(a0) + 0.005, a0 + 0.003], [belly(a1) + 0.005, a1 - 0.003], [belly(a1) - 0.002, a1]], 0, { seg: 28 });
      for (const w of [0.3, 0.7]) o.egg("shiny", PALE, m, cos(w * P) * r, [0.013, 0.013, 0.013], { x: -sin(w * P) * r, seg: 6 });
    }
  }
}
// What swims in the funnel, seen from above. fill: how high it stands, u: how far it is stirred. Yellow on the left, black on the right, then
// one spiral of both that gets finer and finer, then one dark powder with a few lights in it.
const LEMON = lin(0xffd52e), SOOT = lin(0x1a1b1f), DONE = lin(0x2c2e34), ROUND = 48, DEEP = 12;
const pool = (fill) => { const h = mix(0.216, 0.282, fill), R = 0.048 + ((h - 0.212) / 0.086) * 0.092; return Array.from({ length: DEEP + 1 }, (_, i) => { const q = i / DEEP; return Array.from({ length: ROUND + 1 }, (_, j) => { const w = (j % ROUND) * (2 * P) / ROUND; return [cos(w) * R * q, sin(w) * R * q, h - 0.02 * (1 - q) ** 2]; }); }); };
const swirl = (u) => (k, i, j) => { const q = i / DEEP, w = (j % ROUND) * (2 * P) / ROUND, v = cos(w - u * 4 * P + (1 + 26 * u) * u ** 0.4 * (1 - q) * 1.1), c = blend(LEMON, SOOT, soft(span(v, -0.45 - u * 0.5, 0.45 + u * 0.5))), d = die(i * 57 + (j % ROUND)); return blend(times(c, 0.86 + 0.28 * d), times(DONE, d > 0.96 ? 3.4 : 0.8 + 0.5 * d), soft(span(u, 0.5, 0.97))); };
// A tin with something in it, standing at [a, b] with its foot so high.
function tin(o, a, b, foot, hex, inside) {
  o.dish("shiny", hex, [[0.058, foot], [0.066, foot + 0.005], [0.066, foot + 0.1], [0.07, foot + 0.104], [0.069, foot + 0.112], [0.061, foot + 0.11], [0.058, foot + 0.012], [0, foot + 0.012]], a, b, { seg: 24 }).dish("shiny", CREAM, [[0.0668, foot + 0.03], [0.0668, foot + 0.078]], a, b, { seg: 24 });
  o.dish("plain", inside, [[0.0605, foot + 0.084], [0.03, foot + 0.1], [0, foot + 0.102]], a, b, { seg: 18 });
}
const FLAME = smooth([[0.002, 0.034], [-0.02, 0.022], [-0.024, 0], [-0.012, -0.017], [-0.003, -0.036], [0.008, -0.018], [0.013, -0.006], [0.019, -0.012], [0.024, 0.006], [0.018, 0.025], [0.002, 0.034]], 26).slice(0, -1);

// ---------- petrol: a red canister with a window like a drop ----------
// Half as wide as the drop is so far below its tip.
const TIP = -0.052, TALL = 0.175, FAT = 0.057, NECK = [0.112, -0.195], MOUTH = [0.13, -0.385], LID = [0.066, -0.203], FLAP = -2.3;
const wide = (h) => { const s = h / (TALL - FAT); return h <= 0 || h >= TALL ? 0 : s < 1 ? FAT * (s * s * (3 - 2 * s)) ** 0.85 : sqrt(max(0, FAT ** 2 - (h - TALL + FAT) ** 2)); };
const drop = (more = 0) => { const l = Array.from({ length: 14 }, (_, i) => (1 - cos((i / 13) * P)) / 2).map((v) => [wide(v * TALL) + (v > 0 && v < 1 ? more : 0), TIP + v * TALL + (v === 0 ? -1.9 * more : v === 1 ? more : 0)]); return [...l, ...l.slice(1, -1).reverse().map(([a, b]) => [-a, b])]; };
// The gold in the window: u: how high it stands, slosh: how far its surface leans. Everything above the surface lies on it.
const gold = (u, slosh = 0) => [Array.from({ length: 21 }, (_, i) => { const top = TALL * (1 - u), h = max(top, (i / 20) * TALL), w = wide(h) - 0.0006, k = (i / 20) * TALL <= top ? slosh * w : 0; return [[-w, TIP + h + k, 0.0812], [0, TIP + h, 0.0826], [w, TIP + h - k, 0.0812], [-w, TIP + h + k, 0.0812]].map((p) => (w > 0 ? p : [0, TIP + h, 0.081])); })];
const honey = (u) => (k, i, j) => { const v = i / 20, top = v <= 1 - u + 0.001 && u < 0.995; return top ? [1, 0.86, 0.46] : times(blend([1, 0.66, 0.1], [0.9, 0.3, 0.012], v), (j === 1 ? 1.12 : 0.94) * 1.1); };
// The bottle: how wide it is so far below its mouth, and what is in it. lie: 0 it stands, 1 it hangs over the funnel, pour: how much has run out.
const JAR = [[0, 0.026], [0.014, 0.03], [0.018, 0.0255], [0.045, 0.0265], [0.06, 0.037], [0.078, 0.061], [0.19, 0.064], [0.204, 0.055]], jarAt = [NECK[0], NECK[1] - 0.1];
const juice = (lie, pour) => { const from = mix(0.066, 0.02, lie), to = mix(0.198, from + 0.004, pour), l = Array.from({ length: 9 }, (_, i) => mix(from, to, i / 8)).map((h) => [jarAt[0], jarAt[1] + h, on(JAR, h)[1] - 0.005]); return [rings([[...l[0].slice(0, 2), 0.0005], ...l, [...l[8].slice(0, 2), 0.0005]], 14)]; };
const amber = (k, i, j, up) => times(blend([1, 0.62, 0.09], [1, 0.4, 0.03], i / 10), 0.78 + 0.4 * max(0, up));
// u: from where it stands loose to where it hangs over the funnel, flow: whether it runs now.
function lean(c, u, pour, flow) {
  const w = -u * (0.95 + 0.95 * pour) + (flow ? 0.04 * sin(pour * 60) : 0);
  for (const n of ["_jar", "_juice", "_cob"]) { const g = c.own(n); gone(c, n, false); c.slide(g, (MOUTH[0] - jarAt[0]) * u, (MOUTH[1] - jarAt[1]) * u, -0.04 * sin(u * P)); c.spin(g, w); }
  knead(c.own("_juice"), juice(u, pour).map((rows) => rows.map((r) => r.map(([a, b, up]) => [a - jarAt[0], b - jarAt[1], up]))), amber);
  c.fade(c.own("_jar"), 0.46);
  gone(c, "_flow", !flow);
  if (flow) { const f = c.own("_flow"), k = 1 + 0.16 * sin(pour * 90); f.scale.set(k, k, 1); }
}
const BOTTLE = ["_jar", "_juice", "_cob"];

// ---------- pedals: two cranks, two platforms, two bolts ----------
const ARM = 0.222, LEAN = -0.2, EYE = [-1, 1].map((s) => [s * ARM * cos(LEAN), s * ARM * sin(LEAN)]), SIDES = ["left", "right"];
const crank = (more = 0) => { const half = smooth([[0, 0.036], [0.028, 0.034], [0.055, 0.0235], [0.1, 0.0195], [0.165, 0.0185], [0.197, 0.0245], [0.222, 0.0275], [0.242, 0.022], [0.251, 0.008]], 13).map(([a, b]) => [a + (a > 0.1 ? more : 0), b + more]), side = [...half.slice(1).reverse().map(([a, b]) => [-a, b]), ...half]; return moved([...side.map(([a, b]) => [a, -b]), ...[...side].reverse()], 0, 0, LEAN); };
// A platform seen from above: black rubber with ridges in a frame of steel, an orange eye in front and behind.
function platform(o, a, b) {
  const x = -0.05;
  for (const s of [-1, 1]) {
    o.slab("plain", 0x24272b, box(a - 0.072, b + s * 0.0335 - 0.019, a + 0.072, b + s * 0.0335 + 0.019), 0.04, { x, bevel: 0.006 });
    for (let i = 0; i < 7; i++) o.slab("plain", 0x42484e, box(a - 0.0645 + i * 0.0197, b + s * 0.0335 - 0.0155, a - 0.0555 + i * 0.0197, b + s * 0.0335 + 0.0155), 0.047, { x, bevel: 0.0025, steps: 1 });
    o.slab("shiny", 0xff8a26, box(a - 0.036, b + s * 0.0575 - 0.0065, a + 0.036, b + s * 0.0575 + 0.0065), 0.028, { x, bevel: 0.004 });
    o.slab("shiny", PALE, box(a + s * 0.079 - 0.0075, b - 0.057, a + s * 0.079 + 0.0075, b + 0.057, 0.006), 0.05, { x, bevel: 0.004 });
  }
  o.slab("shiny", STEEL, box(a - 0.075, b - 0.0145, a + 0.075, b + 0.0145), 0.034, { x, bevel: 0.005 }).dish("shiny", PALE, [[0.034, 0.05], [0.034, 0.073], [0.031, 0.077], [0, 0.077]], a, b, { seg: 20 });
}
// Around they go: the cranks turn, the platforms and the bolts go with them, and the platforms stay level like gondolas.
function pedal(c, w) {
  const bolts = c.part("bolts");
  c.spin(c.part("arms").own("arm"), w);
  SIDES.forEach((n, i) => { const [a, b] = about(EYE[i], w), d = [a - EYE[i][0], b - EYE[i][1]]; c.slide(c.own(n), ...d); c.slide(bolts.own(n), ...d); bolts.own(n).rotation.set(w, 0, 0); });
}

// ---------- the box for the bicycle: a rack with boards, four walls, a lid ----------
const HALF = 0.27, SIDE = 0.18, HIGH = 0.095, PINE = [0xf4d29c, 0xe6c088, 0xffdcaa, 0xeac892], LEATHER = 0x5a3324, WALLS = ["front", "back", "left", "right"], OPEN = -1.8;
// How the four boards lie on each other before they stand: [along, down, up, turned on the paper], the long ones first.
const PILE = { front: [0.005, -0.045, 0, 0.035], back: [-0.01, 0.05, 0.022, -0.03], left: [-0.085, -0.02, 0.05, 1.5], right: [0.1, 0.012, 0.07, 1.64] };
function stand(c, u) {
  WALLS.forEach((name, i) => {
    const g = c.own(name), at = (g.userData.home ??= g.position.clone()), [a, b, up, w] = PILE[name], v = soft(span(u, i * 0.17, i * 0.17 + 0.46)), long = i < 2, k = 1 - v;
    g.position.set(at.x + (0.09 - up) * k - 0.12 * sin(v * P), at.y + (a - (long ? 0 : (i > 2 ? 1 : -1) * HALF)) * k, at.z + (b - (long ? (i ? -1 : 1) * SIDE : 0)) * k);
    g.rotation.set(w * k, long ? (i ? 1 : -1) * k * P / 2 : 0, long ? 0 : (i > 2 ? 1 : -1) * k * P / 2);
  });
}
// The four irons at the corners with a nail in each. v: how far each of them is driven in.
const drive = (c, v) => v.forEach((q, i) => c.slide(c.own("+iron" + i), 0, 0, -0.045 * (1 - q)));

// ---------- the disc saw ----------
const DISC = [0.585, 0], FAR = 0.203, OVER = 0.1, POLE = [0.118, 0.042], CLIP = [0.372, -0.052], KNOB = [0.03, 0], HILT = [0.345, -0.08];
const SHELL = [[0.058, -0.046, 0.02], [0.095, -0.084, 0.03], [0.3, -0.09, 0.03], [0.4, -0.077, 0.03], [0.428, -0.046], [0.428, 0.046], [0.4, 0.077, 0.03], [0.3, 0.09, 0.03], [0.095, 0.084, 0.03], [0.058, 0.046, 0.02]], HOLLOW = [[0.078, -0.04], [0.102, -0.07, 0.02], [0.3, -0.076], [0.394, -0.064, 0.02], [0.412, -0.04], [0.412, 0.04], [0.394, 0.064, 0.02], [0.3, 0.076], [0.102, 0.07, 0.02], [0.078, 0.04]];
// Its face is turned on a lathe: light lies on it like a fan, and stays where it is while the disc runs. hot: how much of it glows.
const FACES = [[0, 0.008], [0.078, 0.008], [0.1, 0.006], [0.12, 0.0068], [0.14, 0.006], [0.16, 0.0068], [0.18, 0.006], [0.196, 0.0055], [FAR, 0.001]], FANS = 40, face = [FACES.map(([r, h]) => Array.from({ length: FANS + 1 }, (_, j) => { const w = (j % FANS) * (2 * P) / FANS; return [DISC[0] + cos(w) * r, DISC[1] + sin(w) * r, h + OVER]; }))];
const fan = (hot = 0) => (k, i, j) => { const w = (j % FANS) * (2 * P) / FANS, v = 0.74 + 0.4 * cos(2 * (w + 0.75)) + 0.13 * cos(4 * w + 1.1), c = times(lin(0x8b979e), v * (i % 2 ? 1.12 : 0.92)); return hot > 0 ? blend(c, [1, 0.72, 0.3], hot * span(i, 2, 8) ** 2) : c; };
// The red wire: from the pole of the battery to where his finger is, v: how far that is on its way.
const LOOSE = [POLE[0] + 0.036, POLE[1] + 0.012];
const strand = (v) => { const a = POLE, e = [mix(LOOSE[0], CLIP[0], v), mix(LOOSE[1], CLIP[1], v)], l = hypot(e[0] - a[0], e[1] - a[1]) || 1, n = [-(e[1] - a[1]) / l, (e[0] - a[0]) / l]; return [rings(Array.from({ length: 13 }, (_, i) => { const u = i / 12, s = (0.05 * (1 - v) ** 2 + 0.014) * sin(u * P) + 0.012 * (1 - v) * sin(u * 3 * P); return [mix(a[0], e[0], u) + n[0] * s, mix(a[1], e[1], u) + n[1] * s, 0.0064]; }), 6)]; };
const crimson = (k, i, j, up) => times(lin(0xd8301f), 0.72 + 0.5 * max(0, up));
// Sparks fly along the edge where it touches: three bundles, never all of them at once.
const TOUCH = [DISC[0] - 0.06, FAR * 0.97], SPRAY = ["_sprayA", "_sprayB", "_sprayC"];
function spray(c, d, power) {
  const not = floor(random() * 3);
  SPRAY.forEach((n, i) => { const g = d.own(n), on = power > 0.02 && i !== not, s = (0.45 + 0.55 * power) * (0.8 + 0.36 * random()); gone(d, n, !on); if (!on) return; c.fade(g, min(1, power * (0.6 + 0.4 * random()))); g.scale.set(1, s, s); g.rotation.x = (random() - 0.5) * 0.14; });
}
// v: how fast the disc runs, w: how far it has turned, press: how deep the button is in. Single teeth, then a blur, then one ring of light.
function race(c, d, v, w, press) {
  const melt = span(v, 0.3, 0.55), light = span(v, 0.5, 0.92);
  c.slide(c.own("knob"), 0, 0, 0.011 * press);
  for (const n of ["teeth", "label", "nut"]) d.own(n).rotation.x = -w;
  c.fade(d.own("teeth"), 1 - melt);
  gone(d, "_blur", melt <= 0 || light >= 1); if (melt > 0 && light < 1) c.fade(d.own("_blur"), 0.75 * melt * (1 - light));
  gone(d, "_ring", light <= 0); if (light > 0) c.fade(d.own("_ring"), min(0.98, light));
  if (light !== c.hot) knead(d.own("plate"), face, fan((c.hot = light)));
  c.fire("halo", ...DISC, 0.9, 0.85 * light, 0xffc870);
}

// ---------- the chainsaw ----------
const ORANGE = 0xf26a20, COPPER = 0xe08a4c, HUB = [0.232, 0.014], CORD = 0.24, BAR = { a0: 0.4, a1: 0.782, b: 0.034, r: 0.053 }, CORE = [0.23, 0.022, -0.032], COIL = [0.146, 0.314], RUN = 2.65, ALL = ["frame", "engine", "hood", "bar", "chain"];
const HOOD = [[0.098, -0.07, 0.05], [0.15, -0.118, 0.05], [0.33, -0.118, 0.06], [0.4, -0.075, 0.05], [0.42, 0.03, 0.05], [0.408, 0.1, 0.04], [0.36, 0.13, 0.04], [0.12, 0.13, 0.05], [0.085, 0.08, 0.05]];
// The line of its bar, so far away from it.
const nose = (r) => arc(BAR.a1, BAR.b, r, -P / 2, P / 2, 12), around = (r0, r1, a) => [[a, BAR.b - r1], ...nose(r1), [a, BAR.b + r1], [a, BAR.b + r0], ...nose(r0).reverse(), [a, BAR.b - r0]];
// Once around the bar: along its upper side, around the nose, back below, and around the wheel under the hood: where so much of it is, and
// which way it goes there.
const LOOP = (() => { const { a0, a1, b, r } = BAR, l = a1 - a0, all = 2 * l + 2 * P * r; return { all, at(s) { s = ((s % all) + all) % all; if (s < l) return [a0 + s, b - r, 0]; s -= l; if (s < P * r) { const w = s / r - P / 2; return [a1 + cos(w) * r, b + sin(w) * r, w + P / 2]; } s -= P * r; if (s < l) return [a1 - s, b + r, P]; const w = (s - l) / r + P / 2; return [a0 + cos(w) * r, b + sin(w) * r, w + P / 2]; } }; })();
// Before that it lies there as one long loop, as somebody has dropped it: as long as the way around the bar.
const LAZY = (() => {
  const n = 120, l = Array.from({ length: n }, (_, i) => { const w = (i / n) * 2 * P - P / 2; const r = 1 + 0.16 * sin(w) ** 2 * cos(w) ** 2 + 0.05 * sin(3 * w + 1); return [0.1 * cos(w) * r + 0.016 * sin(2 * w), 0.18 * sin(w) * r]; }), far = [0];
  l.forEach((p, i) => { const q = l[(i + 1) % n]; far.push(far[i] + hypot(q[0] - p[0], q[1] - p[1])); });
  const k = LOOP.all / far[n];
  return (s) => { const d = ((((s / k) % far[n]) + far[n]) % far[n]), i = max(0, far.findIndex((v) => v > d) - 1), a = l[i], b = l[(i + 1) % n], u = (d - far[i]) / (far[i + 1] - far[i] || 1); return [0.59 + mix(a[0], b[0], u) * k, BAR.b + mix(a[1], b[1], u) * k, Math.atan2(b[1] - a[1], b[0] - a[0])]; };
})();
// Two kinds of links, every second one carries a tooth that looks outwards: three corners after the other, [along, out, up].
const LINKS = 42, TOOTH = 30, LINK = [0, 1].map((odd) => {
  const tri = [], brick = (x0, x1, y0, y1, z, k = 0) => { const [a, b, c, d, e, f, g, h] = [[x0, y0, z], [x1, y0, z], [x1 - k, y1, z], [x0, y1, z], [x0, y0, -z], [x1, y0, -z], [x1 - k, y1, -z], [x0, y1, -z]]; for (const [p, q, r, s] of [[a, d, c, b], [d, h, g, c], [a, b, f, e], [b, c, g, f], [a, e, h, d]]) tri.push(p, r, q, p, s, r); };
  if (odd) { brick(-0.0115, 0.0115, -0.009, 0.006, 0.011); brick(-0.0105, 0.0085, 0.006, 0.021, 0.0062, 0.011); } else brick(-0.0125, 0.0125, -0.0075, 0.0055, 0.0085);
  return tri;
}), WHOSE = Array.from({ length: LINKS }, (_, i) => LINK[i % 2].map((_, k) => [i, k])).flat();
// run: how far it has run around the bar, lie: how much of it lies there already.
function links(run, lie = 1) {
  const n = WHOSE.length * 3, pos = new Float32Array(n), nor = new Float32Array(n), step = LOOP.all / LINKS;
  let e = 0;
  for (let i = 0; i < LINKS; i++) {
    const first = ((i + 31) % LINKS) / LINKS, v = soft(span(lie, first * 0.5, first * 0.5 + 0.5)), [a1, b1, w1] = LOOP.at(i * step + run), [a0, b0, w0] = LAZY(i * step), w = w0 + ((((w1 - w0 + P) % (2 * P)) + 2 * P) % (2 * P) - P) * v, a = mix(a0, a1, v), b = mix(b0, b1, v), up = 0.055 + 0.07 * sin(v * P), c = cos(w), s = sin(w), l = LINK[i % 2];
    for (let k = 0; k < l.length; k += 3) {
      const p = [0, 1, 2].map((q) => { const [x, y, z] = l[k + q]; return [-(z + up), a + x * c + y * s, b + x * s - y * c]; }), u = p[1].map((q, j) => q - p[0][j]), q = p[2].map((q2, j) => q2 - p[0][j]), m = [u[1] * q[2] - u[2] * q[1], u[2] * q[0] - u[0] * q[2], u[0] * q[1] - u[1] * q[0]], d = hypot(...m) || 1;
      for (const z of p) for (let j = 0; j < 3; j++) { pos[e] = z[j]; nor[e++] = m[j] / d; }
    }
  }
  return { pos, nor };
}
// Its teeth are dull before the file has been there and white after it. sharp: how far that is, from the hood to the nose.
const DULL = lin(0x6b5440), WHITE = lin(0xf4f8fa), PLATES = [lin(0x20262a), lin(0x454f56)];
const tooth = (sharp) => (i, k, at) => (i % 2 && k >= TOOTH ? blend(DULL, WHITE, span(sharp * 1.15 - span(at, BAR.a0, BAR.a1 + 0.05), 0, 0.12)) : times(PLATES[i % 2], k % TOOTH < 6 ? 1.15 : 0.85));
function chained(g, run, lie, sharp) {
  let m = null;
  g.traverse((o) => { if (o.isMesh) m = o; });
  const f = links(run, lie), { position: p, normal: n, color: c } = m.geometry.attributes, hue = tooth(sharp);
  p.array.set(f.pos); n.array.set(f.nor);
  WHOSE.forEach(([l, k], i) => c.array.set(hue(l, k, f.pos[i * 3 + 1]), i * 3));
  p.needsUpdate = n.needsUpdate = c.needsUpdate = true;
}
// The handle of the cord is so far out, and everything of the saw trembles so much.
const tug = (c, v) => { const cord = c.own("_cord"); c.slide(c.own("grip"), 0, CORD * v, -0.02 * v); gone(c, "_cord", v <= 0.02); cord.scale.set(1, 1, max(0.02, v)); };
const tremble = (c, n) => { const a = (random() - 0.5) * n, b = (random() - 0.5) * n; for (const id of ALL) { const g = c.part(id).body; g.position.y = a; g.position.z = b; } };

export const KIT = {
  // ---------------------------------------------------------------- a keg with a funnel, two tins, and yellow and black go round and round
  powder: {
    where: "bench", scale: 372, at: [32, 4], show: "roll", left: "coal",
    parts: [
      {
        id: "keg", name: "Бочонок", at: [-204, 82, 0], from: [0, 0.07], sound: "wood", act: "settle",
        draw(o) {
          staves(o);
          // A collar of brass around the hole, and in the end its lid: red, and everybody knows what the flame on it means.
          o.dish("shiny", BRASS, [[0.079, 0.15], [0.079, 0.166], [0.075, 0.1705], [0.055, 0.1705], [0.051, 0.166], [0.051, 0.15]], 0, 0, { seg: 28 }).dish("plain", 0x100b08, [[0.052, 0.155], [0, 0.155]], 0, 0, { seg: 18 });
          for (let i = 0; i < 4; i++) stud(o, 0x8a6a2c, cos(0.8 + i * P / 2) * 0.065, sin(0.8 + i * P / 2) * 0.065, 0.006, 0.1705);
          paint(o.own("plug", [0, 0, -0.18]).dish("shiny", RED, [[0.044, 0.15], [0.05, 0.168], [0.056, 0.178], [0.057, 0.192], [0.053, 0.2], [0.046, 0.202], [0, 0.203]], 0, 0, { seg: 26 }), CREAM, FLAME, 0.2034);
          o.own("_funnel", [0, 0, -0.17]).dish("shiny", 0xb2bfc6, [[0.034, 0.15], [0.036, 0.19], [0.052, 0.205], [0.141, 0.285], [0.15, 0.291], [0.15, 0.299], [0.138, 0.298], [0.046, 0.212], [0.029, 0.195], [0.028, 0.15]], 0, 0, { seg: 32 });
        },
      },
      {
        id: "tins", name: "Банки", at: [240, 92, 0], from: [0, -0.06], sound: "lid",
        draw(o) {
          tin(o.own("_lemon", [-0.078, 0, -0.33]), -0.078, 0, 0.3, 0xe9b824, 0xffdc3a);
          tin(o.own("_soot", [0.078, 0, -0.33]), 0.078, 0, 0.3, 0x3f6175, 0x1b1c20);
          for (const [name, s, hex] of [["_flowA", -1, 0xffd52e], ["_flowB", 1, 0x202126]]) o.own(name, [0, 0, 0]).wire("plain", hex, [[-0.37, s * 0.13, -0.012], [-0.365, s * 0.1, -0.008], [-0.345, s * 0.075, -0.004], [-0.3, s * 0.058, 0], [-0.25, s * 0.05, 0]], 0.014, 7);
          clay(o.own("_pool", [0, 0, 0]), "plain", [pool(1)], swirl(0));
          // A little of it always goes beside.
          const q = o.own("+spill", [0, 0, 0]), high = (b) => sqrt(0.0282 - b * b) + 0.0012;
          q.skin("plain", 0xffffff, [0.08, 0.094, 0.108].map((r, i) => Array.from({ length: 29 }, (_, j) => { const w = (j / 28) * 2 * P, e = r + (i ? 0.008 * sin(w * 5 + i) + 0.005 * sin(w * 9) : 0); return [cos(w) * e, sin(w) * e, high(sin(w) * e)]; })), { worn: 0, fade: 0, tone: (i) => [lin(0x1f1b1a), lin(0x33231b), lin(0x5e3a20)][i] });
          for (let i = 0; i < 12; i++) { const w = i * 2.4, r = 0.09 + 0.04 * die(i + 2), b = sin(w) * r; q.egg("plain", 0x26272c, cos(w) * r, b, [0.012 + 0.008 * die(i), 0.01, 0.01], { x: -high(b), seg: 4 }); }
        },
        // They tip over by themselves, one from the left and one from the right.
        act: {
          sec: 0.8, sound: "mach-pour",
          show(u, c) {
            const go = out(span(u, 0, 0.3)), tip = soft(span(u, 0.2, 0.48)), off = span(u, 0.84, 1), fill = span(u, 0.42, 0.84);
            for (const [n, s] of [["_lemon", -1], ["_soot", 1]]) { const g = c.own(n); gone(c, n, off >= 1); c.slide(g, s * 0.105 * go, -0.012 * go, -0.07 * go); c.spin(g, s * -2.05 * tip, "down"); g.scale.setScalar(max(0.01, 1 - hard(off))); }
            for (const n of ["_flowA", "_flowB"]) gone(c, n, !c.live || u < 0.42 || u > 0.82);
            gone(c, "_pool", fill <= 0); gone(c, "+spill", u < 0.6);
            if (fill > 0) knead(c.own("_pool"), [pool(fill)], swirl(0));
          },
        },
      },
    ],
    last: {
      do: "turn", text: "Размешайте порох", tool: "scoop", on: "tins", at: [0, 0], r: 0.085, turns: 2, x: -0.276, sound: "mach-stir",
      show(u, c) {
        if (ends(c, u)) return;
        const keg = c.part("keg"), plug = keg.own("plug"), tube = keg.own("_funnel"), rest = (end) => { gone(keg, "_funnel", end); c.hide(plug, !end); gone(c, "_pool", end); };
        if (!c.live) rest(u >= 1);
        if (u < 1 || c.live) knead(c.own("_pool"), [pool(1)], swirl(u));
        if (!c.live || u < 1) return;
        // It runs down, the funnel is gone, and the lid shuts with a click.
        c.play("mach-sink");
        c.move(0.4, (v) => {
          const a = span(v, 0, 0.42), b = span(v, 0.36, 0.66), d = span(v, 0.6, 0.94);
          gone(c, "_pool", a >= 1); if (a < 1) knead(c.own("_pool"), [pool(1 - hard(a))], swirl(1));
          gone(keg, "_funnel", b >= 1); c.slide(tube, 0, -0.16 * hard(b), -0.1 * b); tube.scale.setScalar(max(0.01, 1 - 0.8 * b));
          c.hide(plug, d <= 0); c.slide(plug, 0, 0, -0.26 * (1 - hard(d)));
          beat(c, "shut", d >= 1, () => { c.play("mach-click"); c.quake(0.6); c.push(0, 70, 0.1); c.sparks(0, 0, 9, 0xffe0a0); for (const [p, q] of [[-0.08, 0.03], [0.08, 0.02], [0, -0.07]]) c.dust(p, q, 1, 0x3a3a40); });
        }, () => { rest(true); c.slide(plug, 0, 0); c.slide(tube, 0, 0); tube.scale.setScalar(1); });
      },
    },
  },

  // ---------------------------------------------------------------- a red canister, a bottle out of corn, a lid that snaps
  fuel: {
    where: "bench", scale: 388, at: [-6, 62], show: "sway", left: "corn",
    parts: [
      {
        id: "can", name: "Канистра", at: [-218, 80, 0], from: [0, 0.07], sound: "lid", act: "settle",
        draw(o) {
          o.slab("shiny", RED, box(-0.165, -0.14, 0.165, 0.24, 0.05), 0.15, { bevel: 0.03, steps: 3, fine: 0.03, worn: 0.45, fade: 0.35, ink: (c, a, b) => c.multiplyScalar(1 + 0.1 * sin(a * 31 + b * 17) * sin(b * 23 - 1)) });
          // The stamped cross, from corner to corner behind the window, and a fold below.
          for (const [a, b, r] of [[-1, -1, 0.05], [1, -1, 0.05], [-1, 1, 0.076], [1, 1, 0.076]]) o.slab("shiny", 0xd2412c, moved([[r, -0.0155], [0.186, -0.0155, 0.014], [0.186, 0.0155, 0.014], [r, 0.0155]], 0, 0.05, Math.atan2(b * 0.15, a * 0.128)), 0.164, { bevel: 0.009, worn: 0.8 });
          o.slab("shiny", 0xa8281a, box(-0.142, 0.2, 0.142, 0.216), 0.158, { bevel: 0.006 });
          for (const [x, h] of [[-0.047, 0.03], [0, 0.012], [0.047, -0.006]]) tube(o, "shiny", RED, smooth([[-0.118, -0.12], [-0.118, -0.15], [-0.113, -0.168 - h], [-0.095, -0.18 - h], [-0.04, -0.182 - h], [0.01, -0.18 - h], [0.027, -0.168 - h], [0.032, -0.15], [0.032, -0.12]], 14), 0.0115, { x });
          tube(o, "shiny", 0x94a1a8, [[NECK[0], -0.125, 0.038], [NECK[0], -0.15, 0.038], [NECK[0], -0.152, 0.034], [NECK[0], -0.183, 0.034], [NECK[0], -0.185, 0.04], [NECK[0], -0.2, 0.04]], 0.034, { n: 16 });
          o.slab("shiny", CREAM, drop(0.011), 0.174, { hole: [drop()], bevel: 0.004, worn: 0.3 });
          paint(o, 0x32110b, drop(0.002), 0.0766);
          clay(o.own("gold", [0, 0, 0]), "plain", gold(1), honey(1));
          paint(o.own("gleam", [0, 0, -0.09]), 0xfff3c8, smooth([[-0.036, 0.076], [-0.03, 0.053], [-0.017, 0.026], [-0.022, 0.054], [-0.028, 0.078], [-0.036, 0.076]], 12).slice(0, -1), 0.0845, "glow");
          tube(o.own("_funnel", [NECK[0], -0.2, 0]), "shiny", 0xb2bfc6, [[NECK[0], -0.17, 0.016], [NECK[0], -0.205, 0.02], [NECK[0], -0.222, 0.03], [NECK[0], -0.285, 0.088], [NECK[0], -0.29, 0.092], [NECK[0], -0.3, 0.092]], 0.02, { n: 22 });
        },
      },
      {
        id: "jar", name: "Бутыль", at: [212, -26, 0], from: [0.07, -0.07], sound: "glass",
        draw(o) {
          const [a, b] = jarAt;
          tube(o.own("+collar", [...NECK, 0]), "shiny", BRASS, [[NECK[0], -0.184, 0.0415], [NECK[0], -0.186, 0.043], [NECK[0], -0.198, 0.043], [NECK[0], -0.2, 0.0415]], 0.04, { n: 16 });
          clay(o.own("_juice", [a, b, 0]), "plain", juice(0, 0), amber);
          o.own("_jar", [a, b, 0]).skin("shiny", 0xdcefef, rings([...JAR.map(([h, r]) => [a, b + h, r]), [a, b + 0.205, 0.001]], 18), { worn: 0.3, fade: 0.1 });
          // A cob on it: so he sees what it is made of.
          const q = o.own("_cob", [a, b, 0]);
          for (const s of [-1, 1]) q.slab("plain", s < 0 ? 0x6da044 : 0x568a36, [[0, 0.05], [0.014, 0.02], [0.02, -0.02], [0.004, -0.035], [-0.002, 0.01]].map(([p, d]) => [a + s * p, b + 0.145 + d]), 0.008, { x: -0.064, bevel: 0.003, steps: 1 });
          q.skin("plain", 0xffd23a, Array.from({ length: 9 }, (_, i) => { const h = i / 8, r = 0.021 * sqrt(1 - (h * 1.5 - 0.72) ** 2 * 0.95); return Array.from({ length: 6 }, (_, j) => { const w = P - (j / 5) * P; return [a + sin(w - P / 2) * r, b + 0.082 + h * 0.088, 0.064 + cos(w - P / 2) * r * 0.7]; }); }), { flat: 0.1, scoop: -0.9, worn: 0, fade: 0, seed: 3 });
          tube(o.own("_flow", [...MOUTH, 0]), "plain", 0xffffff, [[MOUTH[0] + 0.012, MOUTH[1] - 0.002, 0.012], [MOUTH[0] - 0.004, MOUTH[1] + 0.014, 0.0115], [MOUTH[0] - 0.013, MOUTH[1] + 0.045, 0.0095], [MOUTH[0] - 0.016, MOUTH[1] + 0.1, 0.008]], 0.01, { tone: (i, j) => times([1, 0.58, 0.07], 1 + 0.35 * sin(j * 0.8)) });
        },
        // It flies up over the funnel by itself and leans there.
        act: { sec: 0.34, sound: ["desk-take", 0.9], show(u, c) { lean(c, out(u), 0); } },
        then: {
          do: "hold", text: "Залейте до верха", tool: "hand", at: [0.27, -0.33], sec: 1.35, sound: "mach-glug",
          show(u, c) {
            const can = c.part("can"), end = u >= 1, tube2 = can.own("_funnel");
            if (c.live && c.over) return;
            c.hide(can.own("gleam"), u < 0.99); c.hide(can.own("gold"), u <= 0);
            knead(can.own("gold"), gold(u, c.live && !end ? 0.16 * sin(u * 34) * (1 - u) : 0), honey(u));
            gone(can, "_funnel", end && !c.live);
            lean(c, 1, u, c.live && !end && u > 0.04);
            if (!c.live) { if (end) for (const n of BOTTLE) gone(c, n, true); return; }
            c.fire("glow", 0, 0.05, 0.34, 0.4 * u, 0xffb040);
            if (!end) return;
            // Full: the bottle is empty and gone, and a light lies in the window.
            const from = BOTTLE.map((n) => c.own(n).position.clone());
            c.over = true;
            c.play("mach-full"); c.sparks(0, 0.04, 8, 0xffd060);
            c.move(0.24, (v) => {
              const k = hard(v);
              BOTTLE.forEach((n, i) => { const g = c.own(n); g.position.set(from[i].x - 0.1 * k, from[i].y + 0.2 * k, from[i].z - 0.1 * k); g.scale.setScalar(max(0.01, 1 - k)); });
              c.slide(tube2, 0, -0.14 * k, -0.05 * k); tube2.scale.setScalar(max(0.01, 1 - k)); c.fire("glow", 0, 0.05, 0.34, 0.4 * (1 - v), 0xffb040);
            }, () => { BOTTLE.forEach((n, i) => { const g = c.own(n); g.position.copy(from[i]); g.scale.setScalar(1); gone(c, n, true); }); tube2.scale.setScalar(1); c.slide(tube2, 0, 0); gone(can, "_funnel", true); c.over = false; });
          },
        },
      },
      {
        id: "cap", name: "Крышка", at: [216, 116, 0], from: [0.04, -0.09], sound: "click",
        draw(o) {
          const q = o.own("cap", [...LID, 0]), a = NECK[0];
          tube(q, "shiny", 0xcfd9dd, [[a, -0.19, 0.044], [a, -0.192, 0.0475], [a, -0.216, 0.0475], [a, -0.226, 0.04], [a, -0.23, 0.001]], 0.04, { n: 20 });
          q.slab("shiny", PALE, [[0.058, -0.196], [0.062, -0.236, 0.014], [0.09, -0.256, 0.02], [0.142, -0.256, 0.02], [0.17, -0.236, 0.02], [0.178, -0.18], [0.163, -0.176], [0.155, -0.224, 0.016], [0.138, -0.24, 0.014], [0.094, -0.24, 0.014], [0.078, -0.226, 0.01], [0.075, -0.194]], 0.03, { x: -0.03, bevel: 0.005 });
          for (let i = 0; i < 5; i++) q.slab("shiny", 0xaab6bc, box(a - 0.034 + i * 0.0155, -0.214, a - 0.028 + i * 0.0155, -0.195), 0.1, { bevel: 0.002, steps: 1 });
          stud(q, BRASS, ...LID, 0.0125, 0.046); stud(q, 0x8a969c, 0.1705, -0.178, 0.0105, 0.046);
        },
        // It hangs itself on its hinge and stands open.
        act: { sec: 0.22, show(u, c) { c.spin(c.own("cap"), FLAP * (1 - (1 - u) ** 2 * cos(u * 7))); } },
      },
    ],
    last: {
      do: "hit", text: "Захлопните крышку", tool: "hand", on: "cap", at: [[0.118, -0.24]], sound: "mach-snap",
      show(u, c) {
        if (ends(c, u)) return;
        const cap = c.own("cap"), now = FLAP * (1 - u), was = c.angle ?? FLAP;
        c.angle = now;
        if (!c.live) return c.spin(cap, now);
        c.move(0.13, (v) => c.spin(cap, mix(was, now, v < 1 ? out(v) + 0.1 * sin(v * P) : 1)));
        if (u < 1) return;
        c.quake(0.8); c.hop(0.5); c.push(0, 90, 0.2); c.sparks(NECK[0], -0.23, 10, 0xf2f6ff); c.sparks(0, 0.03, 5, 0xffd060);
        c.move(0.42, (v) => { for (const id of ["can", "jar", "cap"]) c.part(id).body.position.z = v < 1 ? 0.012 * exp(-v * 5) * sin(v * 16) : 0; });
      },
    },
  },

  // ---------------------------------------------------------------- rusty cranks, two platforms, two bolts, and round they go
  // In the windows pedals and box keep the picture of the part on the bicycle: there it turns into that very part under his finger, see
  // rigparts.js. Without "icon: false" they would be shown as they lie here, the box best with icon: [-0.98, 0, 0.55].
  pedals: {
    where: "bench", scale: 530, at: [-4, -6], show: "roll", icon: false, left: "bolts",
    parts: [
      {
        id: "arms", name: "Шатуны", at: [-168, 128, 3], from: [-0.05, 0.05], sound: "steel", act: "settle",
        draw(o) {
          const q = o.own("arm", [0, 0, 0]);
          q.slab("shiny", 0xced7dc, crank(), 0.034, { bevel: 0.0095, fine: 0.026, worn: 0.9, ink: steel(2, { way: LEAN + 1.4, many: 30, deep: 0.2 }) });
          for (const s of [-1, 1]) paint(paint(q, 0x8b989f, moved(box(s * 0.062, -0.0055, s * 0.176, 0.0055, 0.005), 0, 0, LEAN), 0.0172), 0xf2f6f7, moved(box(s * 0.064, 0.0042, s * 0.174, 0.006), 0, 0, LEAN), 0.0174);
          q.dish("shiny", 0xb0bcc2, [[0.046, 0], [0.046, 0.022], [0.042, 0.027], [0.032, 0.028], [0.029, 0.023], [0, 0.023]], 0, 0, { seg: 24 }).dish("shiny", 0xf0c64a, [[0.024, 0.02], [0.024, 0.031], [0.019, 0.037], [0, 0.04]], 0, 0, { seg: 20 }).dish("shiny", 0xa9b5bb, [[0, -0.03], [0.04, -0.03], [0.046, -0.02], [0.046, 0]], 0, 0, { seg: 16 });
          for (let i = 0; i < 5; i++) paint(q, 0x39434a, circle(cos(i * 1.2566 + 0.3) * 0.037, sin(i * 1.2566 + 0.3) * 0.037, 0.0034, 8), 0.0284);
          // Years in the rain: brown all over, lighter where it flakes.
          o.own("_rust", [0, 0, 0]).slab("metal", 0xa4582c, crank(0.0022), 0.039, { bevel: 0.01, fine: 0.014, worn: 0.1, ink: (c, a, b) => { const v = die(floor(a * 80) * 7 + floor(b * 80) * 13); c.multiplyScalar(0.62 + 0.8 * v * v); if (v > 0.84) c.lerp(c.clone().setHex(0xe07a34), 0.5); } }).dish("metal", 0x94502a, [[0.049, 0], [0.049, 0.025], [0.044, 0.031], [0.03, 0.036], [0.014, 0.041], [0, 0.043]], 0, 0, { seg: 22 });
        },
        then: {
          do: "rub", text: "Счистите ржавчину", tool: "brush", path: [[EYE[0][0] * 1.04, EYE[0][1] * 1.04], [EYE[1][0] * 1.04, EYE[1][1] * 1.04]], times: 2, sound: "mach-scrub",
          show(u, c) {
            const far = min(1, u * 1.12);
            c.go(c.own("_rust"), far, [[-0.25, 0.05], [0.25, -0.05]]);
            gone(c, "_rust", far >= 1);
            if (c.tool) { c.chip(...c.tool, 1, 0xa85a2a, { size: 3.4, far: 0.5 }); if (random() < 0.25) c.dust(...c.tool, 1, 0xa8704a); }
            if (c.live && u >= 1) c.sparks(...EYE[1], 5, 0xf2f8ff);
          },
        },
      },
      {
        id: "plates", name: "Площадки", at: [232, 46, 0], from: [0, 0.06], sound: "click",
        draw(o) { SIDES.forEach((n, i) => platform(o.own(n, [...EYE[i], -0.05]), ...EYE[i])); },
        // A pair: one goes to the left end, one to the right.
        act: {
          sec: 0.36,
          show(u, c) {
            const v = soft(u), k = 1 - v;
            SIDES.forEach((n, i) => { const s = i ? 1 : -1, [a, b] = EYE[i], g = c.own(n); c.slide(g, (s * 0.012 - a) * k, (s * 0.07 - b) * k, -0.05 * sin(v * P)); c.spin(g, (i ? -0.1 : 0.07) * k); });
            beat(c, "on", u >= 1, () => { c.play("desk-click"); for (const e of EYE) c.sparks(...e, 4); c.push(0, 50); });
          },
        },
      },
      {
        id: "bolts", name: "Болты", at: [46, 132, 0], from: [0, 0.07], sound: "bolt",
        draw(o) {
          EYE.forEach(([a, b], i) => {
            const q = o.own(SIDES[i], [a, b, -0.085]), thread = Array.from({ length: 9 }, (_, k) => [k % 2 ? 0.0118 : 0.0145, -0.005 + k * 0.0095]);
            q.dish("shiny", BRASS, [[0.032, 0.0735], [0.032, 0.08], [0.018, 0.081]], a, b, { seg: 18 }).slab("shiny", PALE, circle(a, b, 0.0255, 6, 0.3), 0.022, { x: -0.089, bevel: 0.005, worn: 1 }).dish("shiny", 0xa4b0b6, [[0.012, 0.0995], [0.012, 0.1015], [0, 0.1025]], a, b, { seg: 10 }).dish("shiny", 0x9fabb1, thread, a, b, { seg: 12 });
          });
        },
        act: {
          sec: 0.5, sound: ["desk-take", 0.8],
          show(u, c) {
            const v = soft(span(u, 0, 0.45)), k = 1 - v, t = span(u, 0.45, 1);
            EYE.forEach(([a, b], i) => {
              const g = c.own(SIDES[i]), s = i ? 1 : -1, at = (g.userData.home ??= g.position.clone());
              g.position.set(at.x + 0.05 * k - 0.06 * sin(v * P) - 0.032 * (1 - t) * v, at.y + (s * 0.035 - a) * k, at.z + (s * 0.034 - b) * k);
              g.rotation.set(s * 0.3 * k + (1 - t) * 9 * v, 0, s * -P / 2 * k);
            });
            beat(c, "sit", u >= 0.46, () => c.play("desk-screw", 1, 0.6)); beat(c, "tight", u >= 1, () => { c.play("desk-click"); for (const e of EYE) c.sparks(...e, 4, 0xe8f2ff); });
          },
        },
      },
    ],
    last: {
      do: "turn", text: "Крутите педали", tool: "hand", on: "plates", at: [0, 0], r: 0.1, turns: 2, sound: "mach-tick",
      show(u, c) {
        if (ends(c, u)) return;
        pedal(c, u >= 1 ? 0 : u * 4 * P);
        if (!c.live) return;
        if (u < 1) { if (u > 0.2) for (const e of EYE) { const [a, b] = about(e, u * 4 * P); c.sparks(a, b + 0.056, 1, 0xff9a3a); } return; }
        // They swing on a little and come back.
        c.play("mach-hub");
        c.move(0.75, (v) => pedal(c, v < 1 ? 0.55 * exp(-v * 4.2) * sin(v * 9.5) : 0));
      },
    },
  },

  // ---------------------------------------------------------------- a rack with boards on it, four walls that stand up, a lid
  carrier: {
    where: "bench", scale: 340, at: [0, 32], show: "sway", icon: false, lean: [-0.62, 0.3], left: "nails",
    parts: [
      {
        id: "floor", name: "Днище", at: [212, -64, 0], from: [0.07, 0], sound: "wood", act: "settle",
        draw(o) {
          const r = 0.06, [A, B] = [HALF + 0.06, 0.13], x = HIGH + 0.012, turn = (a, b, w) => arc(a, b, r, w, w + P / 2, 4);
          tube(o, "shiny", 0x6a7880, [[0, -B], ...turn(A - r, r - B, -P / 2), ...turn(A - r, B - r, 0), ...turn(r - A, B - r, P / 2), ...turn(r - A, r - B, P), [0, -B]], 0.012, { x });
          for (const a of [-0.16, 0.16]) tube(o, "shiny", 0x6a7880, [[a, -B], [a, B]], 0.01, { x });
          for (let i = 0; i < 3; i++) plank(o, PINE[(i * 2 + 1) % 4], [0.012 - HALF, -SIDE + 0.012 + i * 0.119, -HIGH], [HALF - 0.012, -SIDE + 0.118 + i * 0.119, -HIGH + 0.02], { seed: i * 5 + 2, tone: 1.06 + 0.12 * die(i), e: 0.004 });
          for (const a of [-0.16, 0.16]) for (let i = 0; i < 3; i++) stud(o, 0xc3ccd0, a, -SIDE + 0.065 + i * 0.119, 0.0068, -HIGH + 0.02);
        },
      },
      {
        id: "walls", name: "Стенки", at: [212, 88, 0], from: [0, 0.08], sound: "wood",
        draw(o) {
          const t = 0.011, two = (i) => [-HIGH + i * 0.096, -HIGH + 0.094 + i * 0.096], walls = WALLS.map((n, k) => o.own(n, k < 2 ? [0, (k ? -1 : 1) * SIDE, 0] : [(k > 2 ? 1 : -1) * HALF, 0, 0]));
          walls.forEach((q, k) => { const s = k % 3 ? -1 : 1; for (let i = 0; i < 2; i++) { const [u0, u1] = two(i), hue = PINE[(i + [2, 0, 1, 3][k]) % 4], seed = i * 3 + [4, 9, 13, 6][k]; if (k < 2) plank(q, hue, [-HALF - t, s * SIDE - t, u0], [HALF + t, s * SIDE + t, u1], { seed, tone: 1.06 }); else plank(q, hue, [(k > 2 ? 1 : -1) * HALF - t, -SIDE + t, u0], [(k > 2 ? 1 : -1) * HALF + t, SIDE - t, u1], { seed, tone: 1.06, down: true }); } });
          // A red eye, as on the one that will hang behind his bicycle.
          const e = SIDE + t;
          walls[0].skin("shiny", PALE, rings([[0, e + 0.012, 0.026], [0, e + 0.01, 0.032], [0, e, 0.032]], 14)).skin("shiny", 0xe83a22, rings([[0, e + 0.0225, 0.001], [0, e + 0.022, 0.01], [0, e + 0.018, 0.022], [0, e + 0.008, 0.027]], 14));
          // Iron at the corners with a nail in each: at first they stand a little too high.
          for (const [i, [a, b]] of [[-1, 1], [1, 1], [-1, -1], [1, -1]].entries()) {
            const q = o.own("+iron" + i, [a * HALF, b * SIDE, -HIGH]), [x, y] = [a * (HALF + 0.002), b * (SIDE + 0.002)];
            q.slab("shiny", 0x66737b, [[0.016, 0.016], [-0.058, 0.016], [-0.058, -0.0145], [-0.0145, -0.0145], [-0.0145, -0.058], [0.016, -0.058]].map(([p, d]) => [x + a * p, y + b * d]), 0.07, { x: 0.0345 - HIGH, bevel: 0.005 });
            q.dish("shiny", 0xe2e8eb, [[0.0045, HIGH - 0.06], [0.0045, HIGH + 0.001], [0.0135, HIGH + 0.0015], [0.0135, HIGH + 0.0065], [0, HIGH + 0.0105]], x, y, { seg: 10 });
          }
        },
        act: { sec: 0.62, sound: "mach-boards", show(u, c) { stand(c, u); for (let i = 0; i < 4; i++) gone(c, "+iron" + i, u < 0.86); drive(c, [0, 0, 0, 0]); } },
        then: {
          do: "hit", text: "Сколотите ящик", tool: "hammer", at: [[-HALF, SIDE], [HALF, SIDE], [0, -SIDE]], sound: "mach-nail",
          show(u, c) {
            // The third blow drives both of the nails at the back.
            const three = [0, 1, 2].map((i) => span(u * 3, i, i + 1)), now = [...three, three[2]], was = c.nails || [0, 0, 0, 0], k = three.findIndex((v, i) => v !== was[i]);
            c.nails = now;
            if (!c.live) return drive(c, now);
            c.move(0.09, (v) => drive(c, now.map((q, i) => mix(was[i], q, out(v)))));
            for (const [a, b] of k < 0 ? [] : k < 2 ? [[k ? HALF : -HALF, SIDE]] : [[-HALF, -SIDE], [HALF, -SIDE]]) { c.chip(a, b, 4, 0xf0cf96, { size: 4 }); c.dust(a, b, 1, 0xe8d4a8); c.sparks(a, b, 4); }
            c.quake(0.4);
            if (u >= 1) c.hop(0.4);
          },
        },
      },
      {
        id: "lid", name: "Крышка", at: [-210, 70, 0], from: [0, -0.1], sound: "wood",
        draw(o) {
          const q = o.own("lid", [0, -SIDE - 0.016, -HIGH]), [A, B] = [HALF + 0.022, SIDE + 0.024], up = HIGH + 0.024;
          for (let i = 0; i < 4; i++) plank(q, PINE[(i * 3) % 4], [-A, -B + (i * B) / 2 + 0.0015, HIGH + 0.001], [A, -B + ((i + 1) * B) / 2 - 0.0015, up], { seed: i * 4 + 3, tone: 1 + 0.14 * die(i + 9), e: 0.004, under: 2 });
          for (const a of [-0.19, 0.19]) plank(q, 0xffe0ac, [a - 0.02, -SIDE + 0.03, HIGH - 0.016], [a + 0.02, SIDE - 0.03, HIGH + 0.002], { down: true, seed: 8, tone: 1.2, under: 2.4 });
          // Two straps with their buckles, and a nail at every end of a board.
          for (const a of [-0.118, 0.118]) {
            q.slab("leather", LEATHER, box(a - 0.021, -B - 0.003, a + 0.021, B + 0.006), 0.008, { x: -up - 0.003, bevel: 0.0025, steps: 1 }).slab("leather", LEATHER, box(a - 0.021, B, a + 0.021, B + 0.008), 0.11, { x: -HIGH + 0.024, bevel: 0.002, steps: 1 });
            q.slab("shiny", 0xe8c04a, box(a - 0.031, B - 0.064, a + 0.031, B - 0.02), 0.009, { x: -up - 0.008, hole: [box(a - 0.02, B - 0.053, a + 0.02, B - 0.031)], bevel: 0.003 }).slab("shiny", 0xe8c04a, box(a - 0.003, B - 0.058, a + 0.003, B - 0.026), 0.009, { x: -up - 0.01, bevel: 0.002, steps: 1 });
            for (const b of [-0.13, -0.06, 0.02]) stud(q, 0xd6b04a, a, b, 0.0058, up + 0.007, 0.002, 6);
          }
          for (const a of [-1, 1]) for (let i = 0; i < 4; i++) stud(q, 0xb8c2c7, a * (A - 0.018), -B + ((i + 0.5) * B) / 2, 0.0064, up, 0.0025, 6);
        },
        act: { sec: 0.34, sound: ["mach-hinge", 0.8], show(u, c) { c.spin(c.own("lid"), OPEN * (1 - exp(-u * 5) * cos(u * 8) * (1 - u)), "along"); } },
      },
    ],
    last: {
      do: "pull", text: "Закройте крышку", tool: "hand", on: "lid", from: [0, -SIDE - 0.2], to: [0, SIDE + 0.02], sound: "mach-hinge",
      show(u, c) {
        if (ends(c, u)) return;
        const set = (v) => c.spin(c.own("lid"), OPEN * (1 - v), "along");
        if (u < 1 || !c.live) return set(u >= 1 ? 1 : 0.9 * u);
        // It falls shut, jumps once more, and dust comes out on three sides.
        c.move(0.28, (v) => {
          set(v < 0.34 ? 0.9 + 0.1 * hard(v / 0.34) : v < 1 ? 1 - 0.045 * abs(sin((v - 0.34) * 9)) * (1 - v) : 1);
          beat(c, "clap", v >= 0.34, () => { c.play("mach-clap"); c.quake(1); c.hop(0.9); c.push(0, 120, 0.1); for (const [a, b] of [[-0.3, 0.05], [-0.28, 0.16], [-0.12, 0.22], [0.1, 0.22], [0.28, 0.16], [0.3, 0.02]]) c.dust(a, b, 1, 0xe8d8b4); for (const a of [-0.118, 0.118]) c.sparks(a, SIDE, 5, 0xffe08a); });
        });
      },
    },
  },

  // ---------------------------------------------------------------- an open shell, a motor, a battery with its wire, a cover, and the disc
  cutter: {
    where: "bench", scale: 356, at: [0, -10], show: "roll", left: "disc",
    parts: [
      {
        id: "case", name: "Корпус", at: [-60, 126, 0], from: [0, 0.08], sound: "mag", act: "settle",
        draw(o) {
          // The grip: ridges all around, a silver ring, a red button.
          o.lathe("plain", BLACK, [[0, -0.135], [0.027, -0.135], [0.0355, -0.126], [0.037, -0.113], ...Array.from({ length: 10 }, (_, i) => [0.0345 - (i % 2 ? 0.0042 : 0), -0.1 + i * 0.01]), [0.036, 0], [0.04, 0.03], [0.043, 0.07], [0, 0.07]], 0, { seg: 18 }).lathe("shiny", STEEL, [[0.035, -0.113], [0.0388, -0.111], [0.0388, -0.104], [0.035, -0.102]], 0, { seg: 18 });
          o.dish("shiny", PALE, [[0.028, 0.03], [0.028, 0.0415], [0.0255, 0.0445], [0.021, 0.0445]], ...KNOB, { seg: 20 });
          paint(o.own("knob", [...KNOB, -0.04]).dish("shiny", LIVE, [[0.0205, 0.036], [0.0205, 0.051], [0.017, 0.056], [0, 0.0575]], ...KNOB, { seg: 20, fade: 0 }), 0xffd8c8, circle(...KNOB, 0.0055, 10), 0.058);
          // The lower half of the shell: ribs in its bed, a wall between battery and motor.
          o.slab("shiny", YELLOW, SHELL, 0.072, { x: 0.038, hole: [HOLLOW], bevel: 0.006 }).slab("shiny", 0xd09020, SHELL, 0.012, { x: 0.07, bevel: 0.004, steps: 1 });
          paint(o, 0x2c3236, HOLLOW, -0.063);
          for (const a of [0.24, 0.3, 0.36]) o.slab("plain", 0x495157, box(a - 0.005, -0.074, a + 0.005, 0.074), 0.02, { x: 0.05, bevel: 0.002, steps: 1 });
          o.slab("plain", 0x626b71, box(0.196, -0.073, 0.204, 0.073), 0.05, { x: 0.035, bevel: 0.002, steps: 1 });
          for (const [a, b] of [[0.1, -0.072], [0.4, -0.066], [0.1, 0.072], [0.4, 0.066]]) stud(o, 0x94701f, a, b, 0.0085, 0.002, 0.004);
        },
      },
      {
        id: "motor", name: "Мотор", at: [74, -124, 0], from: [0, -0.1], sound: "steel",
        draw(o) {
          // A blue barrel with ribs, a silver cap, and a flat foot that reaches below the battery.
          o.lathe("shiny", 0x3f83aa, [[0, 0.212], [0.046, 0.212], [0.053, 0.218], ...Array.from({ length: 11 }, (_, i) => [i % 2 ? 0.0475 : 0.053, 0.226 + i * 0.0122]), [0.053, 0.358], [0, 0.358]], 0, { seg: 22 }).lathe("shiny", 0xd3dce0, [[0.045, 0.356], [0.0545, 0.358], [0.0545, 0.386], [0.046, 0.394], [0, 0.394]], 0, { seg: 22 });
          o.slab("shiny", 0x9aa6ad, [[0.1, -0.034, 0.012], [0.222, -0.034], [0.222, 0.034], [0.1, 0.034, 0.012]], 0.007, { x: 0.046, bevel: 0.002, steps: 1, hole: [circle(0.122, 0, 0.01, 10)] });
          // The neck with its gears, and the bare axle at its end.
          o.slab("shiny", IRON, [[0.385, -0.036], [0.44, -0.04], [0.5, -0.04, 0.03], [0.57, -0.066, 0.05], [0.648, -0.04, 0.05], [0.648, 0.04, 0.05], [0.57, 0.066, 0.05], [0.5, 0.04, 0.03], [0.44, 0.04], [0.385, 0.036]], 0.07, { bevel: 0.014, fine: 0.03, worn: 0.7, ink: steel(4) });
          for (const [a, b] of [[0.455, -0.026], [0.455, 0.026], [0.628, 0.034], [0.628, -0.034]]) stud(o, 0xaab5bb, a, b, 0.0078, 0.035, 0.005, 6);
          o.dish("shiny", 0x8b979e, [[0.04, 0.034], [0.04, 0.05], [0.036, 0.055], [0, 0.055]], ...DISC, { seg: 20 });
          o.own("axle", [...DISC, 0]).dish("shiny", 0xe4ebee, [[0.0165, 0.05], [0.0165, 0.118], [0.013, 0.122], [0, 0.122]], ...DISC, { seg: 6 });
          stud(o, BRASS, CLIP[0], CLIP[1] + 0.012, 0.0095, 0.0485, 0.006);
        },
        act: { sec: 0.4, sound: ["desk-hum", 0.8], show(u, c) { c.own("axle").rotation.x = -14 * out(u); c.body.position.z = u < 1 && c.live ? 0.002 * sin(u * 70) * (1 - u) : 0; } },
      },
      {
        id: "battery", name: "Батарея", at: [-236, 44, 0], from: [-0.06, 0.06], sound: "mag",
        draw(o) {
          // Black, a yellow label with a bolt of lightning, a red and a blue pole: as he knows it from his shelves.
          o.slab("shiny", 0x2b3137, box(0.088, -0.062, 0.192, 0.062, 0.012), 0.08, { x: 0.008, bevel: 0.007 });
          paint(paint(o, 0x15181b, box(0.0935, -0.0285, 0.1865, 0.0265, 0.006), 0.033), 0xf6c524, box(0.0965, -0.0255, 0.1835, 0.0235, 0.004), 0.0334);
          paint(o, 0x1c1f22, moved([[0.005, -0.021], [-0.0125, 0.0035], [-0.002, 0.0035], [-0.006, 0.021], [0.0125, -0.005], [0.0015, -0.005]], 0.14, -0.001), 0.0338);
          for (const [p, q, w, h] of [[0.109, 0.011, 0.007, 0.0016], [0.109, 0.011, 0.0016, 0.007]]) paint(o, 0xc4301f, box(p - w, q - h, p + w, q + h), 0.0338);
          paint(o, 0x2a62b8, box(0.102, -0.0146, 0.116, -0.0114), 0.0338);
          for (const [a, b, hex] of [[...POLE, 0xe03a26], [0.118, -0.044, 0x2f6fd0]]) o.dish("shiny", hex, [[0.014, 0.03], [0.014, 0.037], [0.009, 0.039]], a, b, { seg: 14 }).dish("shiny", PALE, [[0.0092, 0.038], [0.0092, 0.0455], [0, 0.0465]], a, b, { seg: 12 });
          // A small lamp: red as long as it has nothing to do.
          for (const [n, hex] of [["red", 0xff5a3c], ["green", 0x7dffa0]]) o.own(n, [0.172, 0.043, -0.035]).dish("glow", hex, [[0.008, 0.03], [0.007, 0.038], [0, 0.041]], 0.172, 0.043, { seg: 10 });
          clay(o.own("wire", [0, 0, -0.055]), "shiny", strand(1), crimson);
          o.own("clip", [...CLIP, -0.058]).dish("shiny", BRASS, [[0.013, 0.052], [0.013, 0.058], [0.011, 0.0605], [0.007, 0.0605], [0.006, 0.056]], ...CLIP, { seg: 14 });
        },
        then: {
          do: "pull", text: "Подключите провод", tool: "hand", from: LOOSE, to: CLIP, sound: "desk-pull",
          show(u, c) {
            const on2 = u >= 1, k = 1 - u;
            knead(c.own("wire"), strand(u), crimson);
            c.slide(c.own("clip"), (LOOSE[0] - CLIP[0]) * k, (LOOSE[1] - CLIP[1]) * k, -0.01 * sin(u * P));
            c.hide(c.own("red"), on2); c.hide(c.own("green"), !on2);
            if (!c.live) return;
            // The nearer it comes, the more sparks jump over.
            if (u > 0.66 && !on2 && random() < 0.5) { c.sparks(CLIP[0] - 0.01, CLIP[1], 2, 0x8fd0ff); if (abs(u - (c.zap || 0)) > 0.07) { c.zap = u; c.play("mach-zap", 0.5); } }
            if (!on2) return;
            const motor = c.part("motor");
            c.zap = 0; c.play("mach-zap"); c.play("desk-hum", 0.9); c.sparks(...CLIP, 9, 0xa8dcff); c.sparks(0.172, 0.043, 3, 0x8dffa8);
            c.move(0.34, (v) => { motor.own("axle").rotation.x = -14 - 16 * out(v); motor.body.position.z = v < 1 ? 0.0024 * sin(v * 80) * (1 - v) : 0; });
          },
        },
      },
      {
        id: "cover", name: "Крышка", at: [250, 98, 0], from: [0, -0.02, -0.14], sound: "lid",
        draw(o) {
          o.slab("shiny", YELLOW, SHELL, 0.066, { x: -0.036, bevel: 0.024, steps: 3, fine: 0.03, worn: 0.5, ink: (c, a, b) => c.multiplyScalar(1 + 0.07 * sin(a * 40 + b * 30)) });
          // A dark band, slits for the air, a bolt of lightning, a light from inside, four screws.
          o.slab("plain", BLACK, [[0.292, -0.0905], [0.318, -0.0892], [0.318, 0.0892], [0.292, 0.0905]], 0.0675, { x: -0.036, bevel: 0.024, steps: 3 });
          for (let i = 0; i < 5; i++) paint(o, PITCH, moved(box(-0.032, -0.0042, 0.032, 0.0042, 0.004), 0.244, -0.036 + i * 0.018, -0.32), 0.0694);
          o.dish("shiny", 0xf9ca60, [[0.047, 0.068], [0.047, 0.0705], [0.04, 0.0715]], 0.15, 0, { seg: 26 }).dish("shiny", BLACK, [[0.041, 0.0705], [0, 0.0712]], 0.15, 0, { seg: 26 });
          paint(o, 0xffd75a, moved([[0.008, -0.03], [-0.017, 0.005], [-0.002, 0.005], [-0.008, 0.03], [0.017, -0.006], [0.002, -0.006]], 0.15, 0), 0.0716);
          paint(paint(o, PITCH, box(0.336, -0.022, 0.364, 0.022, 0.01), 0.0694), 0x86ffa6, box(0.343, -0.014, 0.357, 0.014, 0.006), 0.0698, "glow");
          [[0.098, -0.056], [0.376, -0.05], [0.098, 0.056], [0.376, 0.05]].forEach(([a, b], i) => { const q = o.own("screw" + i, [a, b, -0.066]); stud(q, PALE, a, b, 0.0098, 0.066, 0.006, 12); paint(q, PITCH, moved(box(-0.007, -0.0015, 0.007, 0.0015), a, b, 0.6 + i), 0.0722); });
          // The handle for the other hand: it lies along the shell until it is needed.
          const h = o.own("hilt", [...HILT, -0.03]), [a, b] = HILT;
          tube(h, "plain", BLACK, [[a, b + 0.012, 0.001], [a, b + 0.012, 0.015], [a, b - 0.03, 0.015], [a, b - 0.034, 0.021], [a, b - 0.05, 0.0225], [a, b - 0.062, 0.0195], [a, b - 0.076, 0.0225], [a, b - 0.09, 0.0195], [a, b - 0.104, 0.0225], [a, b - 0.122, 0.021], [a, b - 0.13, 0.013], [a, b - 0.131, 0.001]], 0.02, { x: -0.03, n: 12 }); tube(h, "shiny", PALE, [[a, b - 0.018, 0.0155], [a, b - 0.019, 0.0195], [a, b - 0.029, 0.0195], [a, b - 0.03, 0.0155]], 0.02, { x: -0.03, n: 12 });
        },
        act: {
          sec: 0.44, sound: ["desk-screw", 0.9, 0.7],
          show(u, c) {
            for (let i = 0; i < 4; i++) { const g = c.own("screw" + i), v = span(u, i * 0.1, i * 0.1 + 0.45); c.slide(g, 0, 0, c.q.in ? -0.024 * (1 - v) : 0); g.rotation.x = c.q.in ? 9 * (1 - out(v)) : 0; }
            const v = span(u, 0.5, 1); c.spin(c.own("hilt"), -P / 2 * (1 - v * v * (3 - 2 * v) * (1 + 0.24 * sin(v * P))));
            beat(c, "up", u >= 1, () => c.play("desk-click", 0.9));
          },
        },
      },
      {
        id: "disc", name: "Диск", at: [248, -58, 0], from: [0.12, 0], sound: "steel",
        draw(o) {
          const a = DISC, X = OVER;
          o.slab("shiny", 0x98a4ab, circle(...a, FAR - 0.003, 36), 0.008, { x: 0.002 - X, bevel: 0.002, steps: 1 }).slab("shiny", 0x77848b, circle(...a, 0.034, 16), 0.026, { x: 0.018 - X, bevel: 0.004, steps: 1 });
          clay(o.own("plate", [0, 0, 0]), "shiny", face, fan());
          const t = o.own("teeth", [...a, -X]), l = o.own("label", [...a, -X]);
          for (let i = 0; i < 18; i++) {
            const grain = (c, p, q) => c.multiplyScalar(0.72 + 0.6 * die(floor(p * 330) * 3 + floor(q * 330) * 7 + i));
            t.slab("metal", 0xdfe6e9, moved(bow(0, 0, FAR - 0.03, FAR + 0.012, 0.03, 0.319, 3), ...a, (i / 18) * 2 * P), 0.017, { x: -X, bevel: 0.003, steps: 1, fine: 0.016, worn: 0.5, ink: grain });
          }
          for (let i = 0; i < 9; i++) paint(t, 0x14181b, circle(a[0] + cos(i * P / 4.5) * 0.15, a[1] + sin(i * P / 4.5) * 0.15, 0.0068, 8), X + 0.0078);
          l.dish("shiny", 0xf08a1e, [[0.1, X + 0.006], [0.099, X + 0.0105], [0.09, X + 0.0115], [0.04, X + 0.0115]], ...a, { seg: 32 }).dish("shiny", 0xc9d2d7, [[0.043, X + 0.01], [0.043, X + 0.015], [0.039, X + 0.0175], [0, X + 0.0175]], ...a, { seg: 24 });
          // It runs to the left: two arrows say so.
          for (const s of [0, 1]) paint(l, 0x17130f, moved([...arc(0, 0, 0.0785, 0.35, 2.2, 12), [0.09 * cos(2.2), 0.09 * sin(2.2)], [0.0725 * cos(2.64), 0.0725 * sin(2.64)], [0.055 * cos(2.2), 0.055 * sin(2.2)], ...arc(0, 0, 0.0665, 2.2, 0.35, 12)].map(([p, q]) => [p, -q]).reverse(), ...a, s * P), X + 0.0124);
          o.own("nut", [...a, -X]).slab("shiny", 0xdde4e7, circle(...a, 0.0285, 6, 0.2), 0.022, { x: -X - 0.0275, bevel: 0.005, worn: 1 }).dish("shiny", PALE, [[0.0115, X + 0.036], [0.0115, X + 0.0405], [0, X + 0.042]], ...a, { seg: 12 });
          // What is only there while it runs: teeth that are one, a ring of light, sparks.
          const band = (q, hex, r0, r1, up) => { for (const s of [0, 1]) paint(q, hex, bow(...a, r0, r1, s * P, (s + 1) * P, 24), up, "glow"); };
          band(o.own("_blur", [...a, -X]), 0xd8e6ee, FAR - 0.01, FAR + 0.013, X + 0.009);
          const ring = o.own("_ring", [...a, -X]);
          band(ring, 0xffb63c, FAR - 0.024, FAR + 0.02, X + 0.0095); band(ring, 0xfffbe8, FAR - 0.007, FAR + 0.011, X + 0.012);
          SPRAY.forEach((n, k) => { const q = o.own(n, [...TOUCH, -X - 0.016]); for (let i = 0; i < 13; i++) { const w = 0.02 + 0.8 * die(i * 3 + k * 41) ** 1.2, r0 = 0.01 + 0.06 * die(i + k * 17), r1 = r0 + 0.1 + 0.28 * die(i * 7 + k * 5), h = 0.0026 + 0.0026 * die(i * 11 + k); paint(q, i % 3 ? 0xffb43e : 0xfff2c4, moved([[r0, -h], [mix(r0, r1, 0.7), -h * 0.8], [r1, 0], [mix(r0, r1, 0.7), h * 0.8], [r0, h]], ...TOUCH, w), X + 0.016 + 0.001 * i, "glow"); } });
        },
        then: {
          do: "turn", text: "Затяните гайку", tool: "spanner", at: DISC, r: 0.07, turns: 2, sound: "mach-nut",
          show(u, c) {
            // It wobbles like a coin somebody has dropped, less and less.
            const k = c.q.in ? 0.1 * (1 - u) ** 1.3 : 0, w = u * 15, nut = c.own("nut");
            c.body.rotation.set(0, k * cos(w), k * sin(w));
            c.slide(nut, 0, 0, c.q.in ? -0.02 * (1 - u) : 0); nut.rotation.x = u * 4 * P;
            if (!c.live || u < 1) return;
            c.play("iron-ting", 0.8); c.sparks(...DISC, 6, 0xf0f6ff);
            c.move(0.3, (v) => { const q = v * 2 * P - P / 2; c.sparks(DISC[0] + cos(q) * FAR, DISC[1] + sin(q) * FAR, 1, 0xffffff); });
          },
        },
      },
    ],
    last: {
      do: "hold", text: "Зажмите кнопку", tool: "hand", on: "case", at: KNOB, sec: 1.45, rest: 0.55, sound: "mach-whine",
      show(u, c) {
        if (ends(c, u)) return;
        const d = c.part("disc"), hush = () => { race(c, d, 0, 0, 0); SPRAY.forEach((n) => gone(d, n, true)); c.fire("touch", ...TOUCH, 0.1, 0); };
        if (!c.live) return hush();
        let w = (c.turned = (c.turned || 0) + 0.02 + 0.62 * u * u);
        race(c, d, u, w, min(1, u * 9));
        spray(c, d, span(u, 0.34, 0.95)); c.fire("touch", ...TOUCH, 0.26, 0.9 * span(u, 0.34, 0.8), 0xffe2a0);
        if (u > 0.3) { c.quake(0.16 + 0.4 * u); if (random() < u) c.sparks(TOUCH[0] + 0.14 * random(), TOUCH[1] + 0.07 * random(), 1, 0xffc040); }
        if (u < 1) return;
        // A whole sheaf of sparks, then it runs out, and shines once more while it rises.
        c.play("mach-cut"); c.sparks(...TOUCH, 12, 0xfff0c0);
        c.move(1.95, (v) => {
          if (v >= 1) return hush();
          const k = 1 - hard(span(v, 0.38, 1)), on2 = v < 0.44;
          w += 0.66 * k * k;
          race(c, d, k, w, on2 ? 1 : 0); spray(c, d, on2 ? 1 : 0); c.fire("touch", ...TOUCH, 0.28, on2 ? 1 : 0, 0xffe2a0);
          if (on2) c.quake(0.6);
        });
      },
    },
  },

  // ---------------------------------------------------------------- a frame, an engine with copper, a hood, a bar, a chain, and a cord
  chainsaw: {
    where: "bench", scale: 344, at: [0, -21], show: "roll", held: true, left: "steel",
    parts: [
      {
        id: "frame", name: "Рама", at: [-64, 119, 0], from: [0, 0.08], sound: "mag", act: "settle",
        draw(o) {
          // The grip behind, closed below, the tank with the bed for the engine, and the hoop for the other hand.
          o.slab("plain", BLACK, [[-0.138, -0.02, 0.04], [-0.105, -0.055, 0.04], [0.06, -0.072, 0.03], [0.12, -0.06], [0.12, 0.135], [-0.03, 0.14, 0.03], [-0.11, 0.125, 0.05], [-0.145, 0.06, 0.05]], 0.056, { hole: [[[-0.09, 0, 0.03], [0.03, -0.016, 0.03], [0.052, 0, 0.02], [0.052, 0.086, 0.02], [-0.035, 0.092, 0.03], [-0.09, 0.066, 0.04]]], bevel: 0.016, steps: 3 });
          for (let i = 0; i < 6; i++) o.slab("plain", 0x434b51, moved(box(-0.0042, -0.017, 0.0042, 0.017), -0.075 + i * 0.018, -0.034 - i * 0.0018, -0.1), 0.06, { bevel: 0.003, steps: 1 });
          o.slab("shiny", LIVE, [[-0.014, -0.012, 0.006], [0.03, -0.018, 0.006], [0.02, 0.018, 0.01], [0.004, 0.022, 0.008]], 0.03, { bevel: 0.006 });
          o.slab("shiny", 0x5e6970, [[0.075, -0.062, 0.02], [0.395, -0.066, 0.02], [0.415, -0.04], [0.415, 0.1, 0.03], [0.375, 0.142, 0.03], [0.1, 0.142, 0.03], [0.075, 0.11]], 0.07, { x: 0.03, bevel: 0.01 });
          paint(o, 0x24292d, [[0.105, -0.045, 0.014], [0.355, -0.045, 0.014], [0.355, 0.11, 0.014], [0.105, 0.11, 0.014]], 0.0056);
          for (const [a, b] of [[0.135, -0.022], [0.325, -0.022], [0.135, 0.085], [0.325, 0.085]]) o.dish("shiny", 0xb4bec4, [[0.014, 0.005], [0.014, 0.01], [0.0095, 0.012], [0.0095, 0.026], [0, 0.028]], a, b, { seg: 10 });
          o.slab("plain", BLACK, [[0.148, -0.05], [0.142, -0.15, 0.03], [0.18, -0.19, 0.03], [0.335, -0.19, 0.03], [0.375, -0.155, 0.03], [0.375, -0.05], [0.346, -0.05], [0.346, -0.145, 0.02], [0.32, -0.162, 0.02], [0.195, -0.162, 0.02], [0.17, -0.14, 0.02], [0.177, -0.05]], 0.036, { bevel: 0.012, steps: 3 });
          o.slab("shiny", 0x98a4ab, box(0.38, 0, 0.43, 0.075), 0.05, { x: 0.01, bevel: 0.006 });
        },
      },
      {
        id: "engine", name: "Мотор", at: [250, 44, 0], from: [0, -0.06, -0.1], sound: "steel",
        draw(o) {
          for (let i = 0; i < 4; i++) { const e = i % 3 ? 0.006 : 0; o.slab("shiny", i % 3 ? 0xb9c5cb : 0xd6dee2, box(0.118 + e, -0.064 + i * 0.011, 0.342 - e, -0.0575 + i * 0.011), 0.09, { x: -0.012, bevel: 0.0025, steps: 1 }); }
          o.slab("shiny", 0x3b454b, box(0.14, -0.05, 0.32, 0.08), 0.05, { x: 0.006, bevel: 0.004, steps: 1 }).slab("plain", BLACK, box(0.126, 0.12, 0.334, 0.137), 0.07, { x: 0, bevel: 0.005 });
          o.slab("shiny", ORANGE, [[0.128, 0.066], [0.332, 0.066], [0.338, 0.11, 0.03], [0.296, 0.128, 0.03], [0.164, 0.128, 0.03], [0.122, 0.11, 0.03]], 0.08, { x: -0.006, bevel: 0.012 }).dish("plain", 0x1d2124, [[0.0245, 0.045], [0.0245, 0.049], [0.021, 0.051], [0, 0.051]], 0.23, 0.097, { seg: 18 }).dish("shiny", 0xc9d2d7, [[0.0085, 0.05], [0.0085, 0.055], [0, 0.056]], 0.23, 0.097, { seg: 12 });
          for (let i = 0; i < 6; i++) paint(o, 0xb9501a, moved([[0.0105, -0.0018], [0.0195, -0.0034], [0.0195, 0.0034], [0.0105, 0.0018]], 0.23, 0.097, i * P / 3), 0.0515);

          // Between two cheeks of steel a bare iron core: there the copper goes around. Its end is waiting for him.
          for (const a of [0.136, 0.324]) o.slab("shiny", 0xcfd8dd, box(a - 0.008, -0.018, a + 0.008, 0.06), 0.084, { x: -0.02, bevel: 0.004 });
          o.rod("shiny", 0x7c8890, 0.138, 0.322, CORE[1], 0.0165, { x: CORE[2], seg: 12 });
          const turns = 15, [c0, c1] = COIL;
          o.own("coil", [0, CORE[1], CORE[2]]).lathe("shiny", COPPER, Array.from({ length: turns * 2 + 1 }, (_, i) => [i % 2 ? 0.0265 : 0.021, mix(c0, c1, i / (turns * 2))]), CORE[1], { x: CORE[2], seg: 12 });
          o.own("tail", [c1, CORE[1], CORE[2]]).wire("shiny", 0xffa866, [[0, 0.022], [0.02, 0.026], [0.036, 0.034], [0.044, 0.05], [0.04, 0.066], [0.03, 0.072], [0.024, 0.062], [0.03, 0.052]].map(([up, d], i) => [CORE[2] - up, c1 + i * 0.0022, CORE[1] + d]), 0.0054, 6);
          // The plug, and the pipe for the smoke.
          o.slab("plain", 0xf1ead9, box(0.222, -0.088, 0.24, -0.062), 0.018, { x: -0.03, bevel: 0.005 }).slab("plain", BLACK, box(0.216, -0.104, 0.246, -0.084), 0.026, { x: -0.03, bevel: 0.006 });
          paint(o.slab("shiny", 0xb9c4ca, [[0.33, -0.05], [0.392, -0.05, 0.012], [0.398, -0.012, 0.012], [0.33, -0.004]], 0.06, { x: -0.02, bevel: 0.01 }), PITCH, circle(0.376, -0.031, 0.0095, 12), 0.0506);
        },
        // It jumps on its rubber feet and coughs.
        act: { sec: 0.42, sound: "mach-cough", show(u, c) { const h = u > 0.02 && u < 1 ? abs(cos(u * 2.5 * P)) * exp(-u * 4) * 0.05 : 0; c.body.position.set(-h, 0, -h * 0.5); beat(c, "cough", u > 0.24, () => { for (let i = 0; i < 3; i++) c.dust(0.38 + i * 0.02, -0.06 - i * 0.02, 1, 0x3c3d42); }); } },
        then: {
          do: "turn", text: "Намотайте медь", tool: "hand", at: CORE.slice(0, 2), r: 0.06, turns: 2.5, sound: "mach-copper",
          show(u, c) {
            // Turn beside turn from the left to the right, and the end of the wire goes around with his finger.
            const coil = c.own("coil"), tail = c.own("tail");
            c.hide(coil, u <= 0); if (u > 0) c.come(coil, u, [[0.14, 0], [0.32, 0]]);
            c.slide(tail, (COIL[0] - COIL[1]) * (1 - u), 0); tail.rotation.y = u < 1 ? -u * 5 * P : 0.5;
            if (c.live && u >= 1) { c.play("mach-zap"); c.sparks(0.31, CORE[1], 9, 0x9fd6ff); c.sparks(0.15, CORE[1], 4, 0xffc08a); }
          },
        },
      },
      {
        id: "hood", name: "Кожух", at: [250, -80, 0], from: [0, -0.02, -0.14], sound: "lid",
        draw(o) {
          o.slab("shiny", ORANGE, HOOD, 0.07, { x: -0.07, bevel: 0.03, steps: 4, fine: 0.032, worn: 0.45, fade: 0.35, ink: (c, a, b) => c.multiplyScalar(1 + 0.16 * span(-b, -0.02, 0.1) + 0.05 * sin(a * 33 + b * 21)) });
          // A pale stripe that follows the front of it, slits above, and the cap of the tank.
          paint(o, CREAM, [[0.318, -0.0875], [0.342, -0.0875], [0.3775, 0.0995], [0.353, 0.0995]], 0.1058);
          for (let i = 0; i < 4; i++) paint(o, 0x6e2a08, box(0.15 + i * 0.03, -0.083, 0.17 + i * 0.03, -0.074, 0.004), 0.1058);
          o.dish("plain", BLACK, [[0.0165, 0.09], [0.0165, 0.108], [0.012, 0.113], [0, 0.114]], 0.114, 0.045, { seg: 14 });
          for (const [a, b] of [[0.13, -0.068], [0.375, -0.058], [0.13, 0.095]]) stud(o, PALE, a, b, 0.0095, 0.1045, 0.006, 10);
          // The starter: a round grille, the copper shines through it, and the handle of the cord.
          o.dish("shiny", 0x2e3438, [[0.088, 0.1], [0.088, 0.112], [0.083, 0.118], [0.076, 0.118], [0.073, 0.112], [0, 0.112]], ...HUB, { seg: 30 }).dish("shiny", STEEL, [[0.024, 0.11], [0.024, 0.119], [0.02, 0.122], [0, 0.122]], ...HUB, { seg: 20 });
          for (let i = 0; i < 8; i++) paint(o, i % 2 ? 0xd0733a : 0x0e1215, moved([[0.03, -0.0055], [0.066, -0.0095], [0.068, 0], [0.066, 0.0095], [0.03, 0.0055]], ...HUB, (i * P) / 4 + 0.2), 0.1128);
          tube(o.own("_cord", [...HUB, -0.124]), "plain", 0xf3ead2, Array.from({ length: 15 }, (_, i) => [HUB[0], HUB[1] + (i / 14) * CORD, 0.0068]), 0.0068, { x: -0.124, n: 6, tone: (i, j) => ((i + j) % 3 ? 1 : 0.66) });
          paint(o.own("grip", [...HUB, -0.13]).slab("shiny", LIVE, box(HUB[0] - 0.036, HUB[1] - 0.013, HUB[0] + 0.036, HUB[1] + 0.013, 0.012), 0.024, { x: -0.133, bevel: 0.008, steps: 3 }), CREAM, circle(...HUB, 0.0065, 10), 0.1456);
        },
        act: { sec: 0.2, show(u, c) { c.body.position.x = u > 0 && u < 1 ? -0.02 * (1 - u) * abs(cos(u * 5)) : 0; } },
      },
      {
        id: "bar", name: "Шина", at: [66, -126, 0], from: [0.16, 0], sound: "slide", act: "slip",
        draw(o) {
          const { a1, b } = BAR, r = 0.043, top = 0.0634;
          o.slab("shiny", 0xdbe3e7, [[0.355, b - r], ...nose(r), [0.355, b + r]], 0.016, { x: -0.055, bevel: 0.003, steps: 1, fine: 0.03, worn: 0.6, ink: steel(8, { way: 0.2, many: 12, deep: 0.24 }) });
          paint(o, 0x96a3a9, around(0.031, 0.0345, 0.362), top);
          paint(paint(paint(o, 0x30373c, box(0.52, b - 0.0155, 0.67, b + 0.0155, 0.01), top), ORANGE, box(0.682, b - 0.0155, 0.712, b + 0.0155, 0.008), top), CREAM, moved([[-0.05, -0.0035], [0.03, -0.0035], [0.03, -0.009], [0.05, 0], [0.03, 0.009], [0.03, 0.0035], [-0.05, 0.0035]], 0.595, b), top + 0.0004);
          paint(o, 0x1d2124, box(0.385, b - 0.007, 0.47, b + 0.007, 0.007), top);
          for (let i = 0; i < 5; i++) stud(o, 0x7f8b92, a1 + cos(i * 1.2566) * 0.018, b + sin(i * 1.2566) * 0.018, 0.0046, top - 0.0004, 0.002, 6);
          stud(o, 0x626e76, a1, b, 0.0092, top - 0.0004, 0.003, 10);
        },
      },
      {
        id: "chain", name: "Цепь", at: [-252, 42, 0], from: [0.08, 0.06], sound: "slide",
        draw(o) { o.own("links", [0, 0, 0]).net("shiny", 0xffffff, links(0), { ink: (c, a, b, x, i) => c.setRGB(...tooth(1)(...WHOSE[i], a)) }); paint(o.own("_line", [0, 0, 0]), 0xeaf6ff, around(BAR.r + 0.001, BAR.r + 0.0165, BAR.a0), 0.064, "glow"); },
        // It runs around the bar by itself, link by link.
        act: { sec: 0.62, sound: "mach-chain", show(u, c) { chained(c.own("links"), 0, u, 0); } },
        then: {
          do: "rub", text: "Наточите зубья", tool: "file", path: [[BAR.a0 + 0.03, BAR.b + BAR.r + 0.012], [BAR.a1, BAR.b + BAR.r + 0.012]], times: 2, sound: "mach-file",
          show(u, c) { chained(c.own("links"), 0, 1, u); if (c.tool) { c.sparks(...c.tool, 1, 0xffe6b0); c.chip(...c.tool, 1, 0x8a949a, { size: 2.6 }); } if (c.live && u >= 1) { c.play("iron-ting", 0.7); c.sparks(BAR.a1 + 0.03, BAR.b + 0.04, 7, 0xffffff); } },
        },
      },
    ],
    last: {
      do: "pull", text: "Дёрните шнур", tool: "hand", on: "hood", from: HUB, to: [HUB[0], HUB[1] + CORD], rest: 1, sound: "mach-crank",
      show(u, c) {
        if (ends(c, u)) return;
        const chain = c.part("chain"), all = chain.own("links"), line = chain.own("_line");
        if (!c.live) { tug(c, u >= 1 ? 0 : u); gone(chain, "_line", true); return; }
        // Trr, trr: the engine turns over with it.
        tug(c, u); chained(all, u * 0.05, 1, 1); tremble(c, u > 0.2 ? 0.003 : 0);
        if (floor(u * 5) > (c.puff || 0)) { c.dust(0.4, -0.08, 1, 0xa8b4c2); c.quake(0.35); }
        c.puff = floor(u * 5);
        if (u < 1) return;
        // And it catches: the handle snaps back, smoke, the teeth become one bright line, the filings dance, and everything on the table
        // trembles. It still runs while it rises, and has come to rest when he can take it.
        let far = 0, puff = 0, next = 0.1;
        c.puff = 0;
        c.play("mach-run"); c.hop(0.7);
        c.move(RUN, (v) => {
          const t = v * RUN, fast = span(t, 0, 0.25) * (1 - span(t, RUN - 0.45, RUN)), rough = t < 1.25 ? 1 : 0.35 * (1 - span(t, 1.9, RUN)), last = v >= 1;
          tug(c, t < 0.14 ? 1 - hard(t / 0.14) : 0);
          chained(all, last ? 0 : (far += 0.031 * fast), 1, 1);
          gone(chain, "_line", fast < 0.35 || last); if (fast >= 0.35) c.fade(line, min(0.9, fast * (0.66 + 0.24 * random())));
          tremble(c, last ? 0 : 0.009 * rough * fast);
          if (fast > 0.3) c.quake(rough);
          if (t > 1.3) return;
          if (t > puff) { puff = t + 0.12; c.steam(0.4 + 0.05 * random(), -0.1 - 0.04 * random()); }
          if (t > next) { next = t + 0.16; c.hop(0.2 + 0.14 * random()); }
          if (random() < 0.34) c.sparks(BAR.a1 + 0.05, BAR.b, 1, 0xfff0d0);
        });
      },
    },
  },
};
