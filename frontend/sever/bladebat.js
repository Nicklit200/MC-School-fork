// His bat, and the same bat after the first winter: with six long nails through it and barbed wire around it. Slender in the hand and no thicker at its end than a real one, dark from sweat and weather, black tape
// around the grip, a name burnt into it, a stripe of his own, and dents where it has met something hard. Turned on a lathe: [along, how thick]. The table drives its nails to the same places, see kits/clubs.js.
import { TONE } from "./gunmetal.js";
import { around, die, mix, on, smooth, span } from "./bladeforge.js";

const { PI: P, abs, cos, floor, hypot, max, min, sin, sqrt } = Math;
const ASH = 0x55361d, GREY = 0x3d2a1c, END = 0x7a5734, TAPE = 0x1c1a18, RAG = 0x6e1a12, SPLINTER = 0xa9834f;
// From the grip to its round end, and the knob below the hand that is a piece of its own until he has driven its nails in.
const turned = (pts, n) => smooth(pts.map(([y, r]) => [y, 0, r]), n).map(([y, , r]) => [y, 0, r, r]);
export const CLUB = turned([[-0.07, 0.0168], [-0.03, 0.0163], [0.05, 0.0163], [0.13, 0.0168], [0.21, 0.0186], [0.3, 0.0224], [0.4, 0.0284], [0.5, 0.0348], [0.6, 0.0396], [0.69, 0.0418], [0.744, 0.0414], [0.774, 0.0375], [0.789, 0.0295], [0.797, 0.017]], 60);
const KNOB = turned([[-0.133, 0.019], [-0.129, 0.0258], [-0.12, 0.0292], [-0.109, 0.0294], [-0.099, 0.0262], [-0.088, 0.0198], [-0.078, 0.0176], [-0.066, 0.0168]], 26), GRIP = [[-0.095, 0, 0.0226, 0.0226], ...KNOB.filter(([y]) => y > -0.094 && y < -0.07), ...CLUB];
export const thick = (y) => on(CLUB, y)[2];
// Where it has met something hard: [along, how far around, how deep].
const DENTS = [[0.64, 4.9, 0.0026], [0.585, 4.45, 0.0017], [0.705, 4.3, 0.0021], [0.66, 1.5, 0.0024], [0.52, 1.9, 0.0016], [0.735, 5.5, 0.002], [0.61, 0.3, 0.0022], [0.69, 3.1, 0.002]];
const bruised = (y, w) => -DENTS.reduce((s, [a, b, d]) => { const t = abs(w - b), q = hypot((y - a) / 0.017, (min(t, 2 * P - t) * 0.04) / 0.011); return s + d * max(0, 1 - q * q); }, 0);
const oval = (y, z, more = 0) => sqrt(max(0, (thick(y) + more) ** 2 - z * z));
// old: how much weather it has seen. Darker where the hand slides, and where it strikes.
function wood(o, old) {
  const dark = (y) => 1 - 0.34 * span(y, 0.3, 0.16) - (0.2 + 0.3 * old) * max(0, 1 - abs(y - 0.655) / 0.13);
  o.haft("oiled", old ? GREY : ASH, CLUB, { n: 22, every: 0.012, ends: [null, END], brim: 0.002, swell: bruised, stops: DENTS.flatMap(([y]) => [y - 0.007, y, y + 0.007]), tone: (x, y) => dark(y), wear: 0.4, crease: 0.9 });
  // Burnt into it, and his own stripe.
  o.onto((y, z) => oval(y, z), (q) => { for (const s of [-1, 1]) q.stamp("СЕВЕР", s < 0 ? 0.478 : 0.58, -0.0105, 0.021, 0, { side: s, kind: "oiled", hex: 0x140b07, fat: 0.17 }); }, 0.0005);
  for (const [a, b] of old ? [] : [[0.262, 0.268], [0.273, 0.293]]) o.haft("paint", 0x875c1f, CLUB, { from: a, to: b, n: 22, every: 0.01, swell: () => 0.0006, ends: [null, null], brim: 0, wear: 2, rub: 1 });
  return o;
}
const knob = (o, old) => o.haft("oiled", old ? GREY : ASH, KNOB, { n: 22, every: 0.005, ends: [END, null], brim: 0.0025, tone: () => 0.8 });
const taped = (o) => { o.strip("tape", TAPE, GRIP, -0.084, 0.182, { wide: 0.0205, high: 0.0024, n: 15, dirt: 0.05 }); o.haft("tape", 0x5d5a50, CLUB, { from: 0.176, to: 0.1905, n: 18, every: 0.005, swell: () => 0.0034, ends: [null, null], brim: 0, dirt: 0.15 }); return o; };
export const BAT = {
  log(o) { wood(o.own("bat", [0.36, 0, 0]), 0); taped(o.own("grip", [0.03, 0, 0])); },
  disc: (o) => knob(o, 0),
};

// ---------- with nails ----------
// Every nail from its head: where that is, which way it goes, how far it is pulled out before he strikes, and where it breaks out below. The two of a pair stand close together at the top, so that one
// blow has them both, and spread below like the teeth of a trap.
export const PLACES = [0.42, 0.56, 0.7], LONG = 0.172, NAILS = PLACES.flatMap((a, i) => [-1, 1].map((s) => {
  const r = thick(a), w = s * 0.13 + 0.24 * (die(i * 2 + s + 11) - 0.5), t = (i % 2 ? -s : s) * (0.3 + 0.16 * die(i * 3 + s)), l = hypot(sin(w), cos(w), t), way = [sin(w) / l, cos(w) / l, t / l], up = -t * r, from = [a + s * 0.0175, 0.001 - sqrt(r * r - up * up), up], deep = (2 * r) / way[1];
  return { from, way, out: LONG - deep + 0.01, exit: from.map((c, k) => c + way[k] * deep), tip: from.map((c, k) => c + way[k] * LONG) };
}));
// From [along, down, up] to where that is in the world.
const world = ([a, b, c]) => [-c, a, b];
export const nail = (o, at, way, long = LONG, big = 1) => o.spike("bare", 0x737d83, world(at), world(way), [[0, -0.0054], [0.0094, -0.0052], [0.0108, -0.0036], [0.0108, -0.0012], [0.0046, 0.0002], [0.0043, long - 0.026], [0.0026, long - 0.01], [0.0002, long]].map(([r, y]) => [r * big, y]), { seg: 10, cut: 0.0009, dirt: 0.08 });
// Where it comes out the wood is torn open, pale and sharp.
export function torn(o, { exit, way }, k) {
  for (let i = 0; i < 6; i++) { const w = (i / 6) * 2 * P + die(k + i) * 0.9, r = 0.0062 + 0.003 * die(k * 3 + i), l = 0.012 + 0.016 * die(k * 5 + i), at = [exit[0] + cos(w) * r, exit[1] - 0.0035, exit[2] + sin(w) * r]; o.spike("oiled", SPLINTER, world(at), world([way[0] * l + cos(w) * 0.008, way[1] * l, way[2] * l + sin(w) * 0.008]), [[0.0034, 0], [0.0022, l * 0.5], [0.0001, l]], { seg: 4, cut: 0 }); }
  return o;
}
// Barbed wire: once around every five centimetres, never quite even, and every few centimetres four points.
const W0 = 0.372, W1 = 0.752, ROUNDS = 7.4, coil = (t) => { const y = mix(W0, W1, t) + 0.0045 * sin(t * 31) * sin(t * 7), w = t * ROUNDS * 2 * P; return around(CLUB, y, w, 0.0019 + 0.0006 * sin(t * 90)); };
export function wire(o) {
  if (o.far) return o;
  const n = 190, RUST = 0x54453b;
  o.cable("steel", RUST, Array.from({ length: n + 1 }, (_, i) => coil(i / n)), 0.0017, { n: 5, dirt: 0.1 });
  for (let i = 0; i < 27; i++) {
    const t = (i + 0.5) / 27, p = coil(t), q = coil(t + 0.004), d = [q[0] - p[0], q[1] - p[1], q[2] - p[2]], r = hypot(p[0], p[2]), up = [p[0] / r, 0, p[2] / r], side = [0, 1, 0], turn = die(i * 3) * 0.9;
    o.spike("steel", RUST, p.map((c, k) => c - d[k]), d, [[0.0032, 0], [0.0035, 0.0028], [0.003, 0.0056], [0.0034, 0.0086]], { seg: 6, cut: 0.0006, dirt: 0.25 });
    for (const [s, v] of [[1, 0.55], [-1, 0.6], [0.35, 1], [-0.4, 0.95]]) { const long = 0.0125 + 0.004 * die(i * 7 + s), c = s * cos(turn), e = s * sin(turn) * 0.8; o.spike("bare", 0x7f8a90, p, [side[0] * c + up[0] * v + d[0] * e * 90, side[1] * c, side[2] * c + up[2] * v + d[2] * e * 90], [[0.0014, 0], [0.0012, long * 0.55], [0.0001, long]], { seg: 4, cut: 0 }); }
  }
  return o;
}
// A red rag, torn from a shirt and knotted above the grip.
function rag(o) {
  o.strip("tape", RAG, CLUB, 0.203, 0.229, { wide: 0.0125, high: 0.0036, n: 12, dirt: 0.12 });
  for (const [s, l, z] of [[1, 0.085, 0.5], [-1, 0.064, 1]]) o.cable("tape", RAG, smooth([[-0.0215, 0.216, -0.004], [-0.029, 0.212 + s * 0.006, 0.004], [-0.026, 0.205 - 0.3 * l, 0.014 + z * 0.012], [-0.017 - z * 0.004, 0.2 - 0.66 * l, 0.022 + z * 0.018], [-0.022, 0.198 - l, 0.021 + z * 0.031]], 12), (u) => mix(0.0066, 0.0098, u), { n: 6, flat: 0.2, crease: 0.5, dirt: 0.14 });
  return o;
}
export const NAILBAT = {
  bat(o) { const q = o.own("spin", [0.33, 0, 0]); knob(wood(q, 1), 1); rag(taped(q)); },
  nails(o) {
    NAILS.forEach((q, i) => { nail(o.own("+n" + i, q.from), q.from, q.way); torn(o.own("+t" + i, q.exit), q, i * 7); });
    wire(o.own("+wire", [0.56, 0, 0]));
  },
};
