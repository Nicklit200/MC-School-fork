// The crowbar and the big pipe wrench: red, chipped, bare where they bite. The first one is a bar with six sides, bent at its end like the handle of a stick into a claw that is split in two, and ground to a chisel
// at the other end. The second one has a hooked jaw with teeth that runs in a housing and is moved by a wheel. Told as [along the handle, down to the edge]. He bends and files both at the table, see kits/iron.js.
import { TONE } from "./gunmetal.js";
import { disc, within } from "./gunforge.js";
import { mix, on, smooth, span } from "./bladeforge.js";

const { PI: P, abs, cos, max, min, sin } = Math;
const RED = 0x701a10, DARK = 0x2b2f32, BARE = 0x6f7b83, TAPE = 0x1b1917;

// ---------- the crowbar ----------
// The claw begins at END. s: so far along it. It is straight up to S0, bent by FULL between S0 and S1, and straight again to its two points. u: how far it is bent, from 0 to 1. t: so far beside the middle line.
// Returns [along, down, how far it is turned there].
export const END = 0.672, S0 = 0.02, S1 = 0.192, TIP = 0.305, SPLIT = 0.214, FULL = 2.62;
export const curl = (s, t, u) => { const k = (u * FULL) / (S1 - S0), w = k * max(0, min(S1, s) - S0), r = max(0, s - S1), x = END + min(s, S0) + (k > 1e-3 ? sin(w) / k : max(0, min(S1, s) - S0)) + cos(w) * r, y = (k > 1e-3 ? (1 - cos(w)) / k : 0) + sin(w) * r; return [x - sin(w) * t, y + cos(w) * t, w]; };
// Half as wide as it is, half as wide as the notch in it, half as thick.
const R = 0.0152, WIDE = [[0, R], [0.05, R], [0.12, 0.0158], [0.17, 0.0212], [0.214, 0.0298], [0.26, 0.0352], [0.292, 0.0362], [TIP, 0.0346]], GAP = [[SPLIT, 0], [0.222, 0.0036], [0.24, 0.0078], [0.27, 0.0128], [0.292, 0.0162], [TIP, 0.0182]], THICK = [[0, R], [0.05, R], [0.12, 0.0146], [0.17, 0.0128], [0.214, 0.0108], [0.26, 0.0074], [0.29, 0.0034], [TIP, 0.0007]];
export const width = (s) => on(WIDE, s)[1], notch = (s) => on(GAP, s)[1], deep = (s) => on(THICK, s)[1];
// From a bar with six sides, 0, to one with four, 1: how far a corner at the angle w is from the middle.
const sixth = (w) => cos(P / 6) / cos((((w % (P / 3)) + P / 3) % (P / 3)) - P / 6), fourth = (w) => (abs(cos(w)) ** 7 + abs(sin(w)) ** 7) ** (-1 / 7), section = (w, q) => mix(sixth(w), fourth(w), q);
// Its corners are broken: four places at every one of the six, and the two in the middle are rubbed.
const SIX = Array.from({ length: 6 }, (_, i) => (i * P) / 3).flatMap((w) => [-0.3, -0.12, 0.12, 0.3].map((d, j) => [w + d, j === 1 || j === 2 ? 0.66 : 0]));
// side: 0 the neck, 1 or -1 one of the two points. Across is [0], the plane in which it is bent is [1, 2].
function cutAt(s, side, u, shut) {
  const q = span(s, 0.05, 0.13), h = deep(s), W = side ? (width(s) - notch(s)) / 2 : width(s), at = side ? (side * (width(s) + notch(s))) / 2 : 0;
  return SIX.map(([w, rub]) => { const k = section(w, q), x = sin(w) * W * k, t = cos(w) * h * k, [a, b] = curl(s, shut ? t : 0, u); return [at + (shut ? x : 0), a, b, rub]; });
}
const list = (a, b, n) => Array.from({ length: n + 1 }, (_, i) => mix(a, b, i / n)), PAINTED = 0.15;
// The claw as it is when it is bent and cold: red as far as the paint has held, then bare, dark where the fire was and bright at its points.
export function claw(o, u = 1) {
  o.web("paint", RED, [cutAt(0, 0, u, false), ...list(0, PAINTED, 12).map((s) => cutAt(s, 0, u, true).map((p) => [...p.slice(0, 3), max(p[3], 0.5 * span(s, PAINTED - 0.045, PAINTED))]))], { round: true, crease: 0.42, wear: 0, dirt: 0.05 });
  o.web("steel", DARK, list(PAINTED, SPLIT, 10).map((s) => cutAt(s, 0, u, true)), { round: true, crease: 0.42, wear: 0.4 });
  for (const side of [-1, 1]) { o.web("steel", DARK, list(SPLIT - 0.003, 0.262, 8).map((s) => cutAt(s, side, u, true)), { round: true, crease: 0.42, wear: 0.4 }); o.web("bare", BARE, [...list(0.262, TIP, 8).map((s) => cutAt(s, side, u, true)), cutAt(TIP, side, u, false)], { round: true, crease: 0.42, wear: 0.4, down: true }); }
  return o;
}
// The other end: beaten flat, bent a little, ground like a chisel: [along, down, half as wide, half as thick].
const FLAT = smooth([[-0.046, 0, R, R], [-0.075, 0.0004, 0.0162, 0.0143], [-0.105, 0.0024, 0.0192, 0.0112], [-0.135, 0.0064, 0.0225, 0.0078], [-0.165, 0.0125, 0.0248, 0.0044], [-0.186, 0.0182, 0.0256, 0.0022], [-0.197, 0.0216, 0.0256, 0.0006]], 26), BAR = [[-0.05, 0, R, R], [END + 0.001, 0, R, R]];
export const CROWBAR = {
  rod(o) {
    const six = (y, z, a, b, q, rub = 0) => SIX.map(([w, e]) => { const k = section(w, q); return [sin(w) * a * k, y, z + cos(w) * b * k, max(e, rub)]; });
    o.web("paint", RED, [-0.046, -0.02, 0.15, 0.3, 0.45, END + 0.0006].map((y) => six(y, 0, R, R, 0, y < -0.04 ? 0.55 : 0)), { round: true, crease: 0.42, wear: 0, dirt: 0.05 });
    const end = FLAT.map(([y, z, a, b], i) => [y, z, a, b, span(i, 2, 10)]), far = (l, rub) => l.map(([y, z, a, b, q]) => six(y, z, a, b, q, rub));
    o.web("paint", RED, far(end.filter(([y]) => y > -0.09)).map((r, i, l) => r.map((p) => [...p.slice(0, 3), max(p[3], 0.56 * span(i, 1, l.length - 1))])), { round: true, crease: 0.42, wear: 0 });
    o.web("steel", DARK, far(end.filter(([y]) => y <= -0.084 && y > -0.16)), { round: true, crease: 0.42, wear: 0.4 });
    o.web("bare", BARE, [...far(end.filter(([y]) => y <= -0.155)), end.at(-1).slice(0, 2)].map((r, i, l) => (i < l.length - 1 ? r : SIX.map(() => [0, ...r]))), { round: true, crease: 0.42, wear: 0.4, down: true });
    // Black tape where he holds it, and a number that somebody has struck into it.
    o.strip("tape", TAPE, BAR, -0.04, 0.172, { wide: 0.022, high: 0.0027, n: 14, dirt: 0.06 }); o.strip("tape", TAPE, BAR, 0.33, 0.43, { wide: 0.022, high: 0.0026, n: 14, dirt: 0.06 });
    for (const s of [-1, 1]) o.stamp("ДЕПО 4", s < 0 ? 0.215 : 0.276, -0.0052, 0.0104, 2 * R * cos(P / 6) + 0.0006, { side: s, kind: "bare", hex: 0x98a2a8, fat: 0.15 });
  },
  claw: (o) => claw(o),
};

// ---------- the pipe wrench ----------
// The jaw with the hook runs up and down behind the handle, through a housing that is open at both sides: there his thumb turns the wheel. He rubs the rust off it at the table.
export const WHEEL = [0.537, -0.0455];
const GRIPS = [[-0.198, -0.017, 0.009], [-0.178, -0.0302, 0.012], [-0.105, -0.0228], [0.25, -0.0216], [0.5, -0.0222], [0.5, 0.05], [0.42, 0.034], [0.34, 0.0252], [-0.105, 0.0238], [-0.178, 0.0315, 0.012], [-0.198, 0.018, 0.009]];
const HOUSE = [[0.468, -0.0195], [0.472, -0.079, 0.01], [0.605, -0.079, 0.01], [0.605, -0.0195], [0.58, -0.0165], [0.58, 0.0585], [0.551, 0.0665, 0.01], [0.5, 0.0565], [0.466, 0.041, 0.01], [0.455, 0.0]], WINDOW = [[0.512, -0.067, 0.004], [0.563, -0.067, 0.004], [0.563, -0.0185, 0.004], [0.512, -0.0185, 0.004]];
// From far away two or three planes of each are enough.
const FAR = { grips: [[-0.198, -0.012], [-0.187, -0.0285], [-0.1, -0.0228], [0.5, -0.0222], [0.5, 0.05], [0.35, 0.0258], [-0.1, 0.0242], [-0.187, 0.0298], [-0.198, 0.011]], house: [[0.468, -0.079], [0.605, -0.079], [0.605, 0.0585], [0.551, 0.0665], [0.462, 0.04]], hook: [[0.664, -0.0665], [0.752, -0.055], [0.768, -0.008], [0.755, 0.05], [0.712, 0.0785], [0.692, 0.0705], [0.692, -0.0225], [0.664, -0.0245]] };
// Teeth in a row, from a to b at the height y, as deep as d. up: 1 they look up, -1 down.
const teeth = (a, b, y, d, n, up) => Array.from({ length: n * 2 + 1 }, (_, i) => [y + (i % 2 ? -up * d : 0), mix(a, b, i / (n * 2))]);
const SHANK = [[0.392, -0.0605, 0.006], [0.7, -0.0605], [0.7, -0.0285], [0.392, -0.0285, 0.006]], HOOK = [[0.664, -0.0665, 0.01], [0.712, -0.067, 0.03], [0.752, -0.049, 0.03], [0.768, -0.008, 0.04], [0.76, 0.038, 0.03], [0.738, 0.0745, 0.014], [0.712, 0.0785, 0.008], [0.697, 0.0735, 0.003], [0.697, -0.0225, 0.008], [0.664, -0.0245, 0.005]];
export const rust = (o) => o.slab("steel", 0x3c281d, GRIPS.map(([a, b, r]) => [a + (a < 0 ? -0.0016 : 0), b * 1.05, r]), 0.0372, { bevel: 0.0075, steps: 2, hole: [disc(-0.165, 0, 0.012, 18)], dirt: 0.25 }).slab("steel", 0x3c281d, within(HOUSE, -0.0014), 0.0584, { bevel: 0.0062, steps: 2, hole: [within(WINDOW, 0.0012)], dirt: 0.25 });
export const WRENCH = {
  body(o) {
    if (o.far) return o.slab("paint", RED, FAR.grips, 0.034).slab("paint", RED, FAR.house, 0.0556).slab("bare", 0x66717a, [[0.57, -0.0155], [0.607, -0.0155], [0.607, 0.0565], [0.57, 0.0565]], 0.046);
    // A handle like a girder: a red field between two thick rims.
    const field = [[-0.088, -0.0138], [0.25, -0.0132], [0.426, -0.0136], [0.426, 0.0252], [0.34, 0.0166], [-0.088, 0.0152]];
    o.slab("paint", RED, GRIPS, 0.034, { bevel: 0.0046, steps: 1, band: 0, hole: [disc(-0.165, 0, 0.0132, 10)], pocket: [{ pts: field, deep: 0.0062, rim: 0.0026, dirt: 0.55 }], rub: 1.05, dirt: 0.04 });
    o.slab("paint", RED, HOUSE, 0.0556, { bevel: 0.006, steps: 1, hole: [WINDOW], rub: 1.1, dirt: 0.04 });
    // Raised letters, rubbed bare by his hand.
    for (const s of [-1, 1]) o.stamp("СЕВЕР 24", s < 0 ? 0.05 : 0.246, -0.0092, 0.0188, 0.0226, { side: s, kind: "bare", hex: 0x7d8890, fat: 0.17 });
    // The jaw that never moves: a plate of hard steel with teeth, held by a pin.
    o.slab("bare", 0x66717a, [[0.57, 0.0555, 0.003], [0.57, -0.0155, 0.002], ...teeth(-0.0155, 0.0565, 0.6085, 0.0052, 9, 1), [0.6, 0.0585, 0.002]], 0.046, { bevel: 0.0008, steps: 1, band: 0 });
    o.pin("bare", 0x747c80, 0.556, 0.02, 0.0058, 0.0572, { seg: 8 }).pin("steel", TONE.slate, 0.486, -0.0005, 0.0068, 0.0572, { seg: 8 });
  },
  jaw(o) {
    const q = o.own("jaw", [0.7, 0, 0]);
    if (o.far) return q.slab("steel", TONE.slate, SHANK, 0.0298).slab("steel", TONE.slate, FAR.hook, 0.0452);
    q.slab("steel", TONE.slate, SHANK, 0.0298, { bevel: 0.003, steps: 1, relief: "ribs", rub: 1.1 }).slab("steel", TONE.slate, HOOK, 0.0452, { bevel: 0.0055, steps: 1, band: 0, rub: 1.2 });
    // Its teeth are ground, and it is stamped.
    q.slab("bare", 0x66717a, [[0.7065, 0.0745, 0.002], ...teeth(0.0705, -0.0035, 0.6905, 0.0052, 9, -1), [0.7065, -0.0035, 0.002]], 0.0462, { bevel: 0.001, steps: 1, band: 0 });
    for (const s of [-1, 1]) q.stamp("60", s < 0 ? 0.722 : 0.746, -0.006, 0.0155, 0.0452, { side: s, kind: "bare", hex: 0x5c676e, fat: 0.15 });
  },
  wheel: (o) => o.far ? o : o.own("wheel", [WHEEL[0], WHEEL[1], 0]).lathe("bare", 0x59636a, [[0.0165, 0.5155], [0.0298, 0.5155], [0.0325, 0.5185], [0.0325, 0.5565], [0.0298, 0.5595], [0.0165, 0.5595]], WHEEL[1], { seg: 14, relief: "knurl" }),
};
