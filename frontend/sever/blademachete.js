// The machete he forges himself, and the sword of a Cossack that somebody has kept through all the years. The first one is a plain piece of work: a broad blade under black scale in which one sees every blow of the
// hammer, a belly ground bright, two boards of wood riveted onto it, and a red cord at its end. The other one is a master's: long, slender, bent, with grooves, gilded words on it, and a head of brass that is split
// like a beak. Told as [along the handle, down to the edge].
import { TONE } from "./gunmetal.js";
import { within } from "./gunforge.js";
import { dents, mix, on, smooth, span } from "./bladeforge.js";

const { PI: P, abs, max, min, sin, cos, sqrt } = Math;
const CHERRY = 0x3b2013, CORD = 0x7c1d12;

// ---------- the machete ----------
// From the handle to the point. What he beats at the table gets this very shape, see kits/iron.js.
export const M0 = 0.095, M1 = 0.742, MBACK = smooth([[M0, -0.0285], [0.2, -0.031], [0.35, -0.036], [0.5, -0.0425], [0.585, -0.0462], [0.612, -0.0452], [0.66, -0.0285], [M1, 0.0055]], 70), MBELLY = smooth([[M0, 0.0285], [0.16, 0.0275], [0.25, 0.0295], [0.35, 0.037], [0.45, 0.0495], [0.55, 0.0635], [0.615, 0.069], [0.662, 0.0635], [0.706, 0.0435], [M1, 0.0055]], 70);
const along = (line) => (u) => { const y = mix(M0, M1, u); return [y, on(line, y)[1]]; };
// The tang is as broad as the handle and lies between both its boards: [along, down, how round].
const HILT = [[0.1, -0.0262, 0.006], [0.05, -0.0245, 0.05], [0, -0.0222, 0.05], [-0.055, -0.0238, 0.05], [-0.105, -0.031, 0.03], [-0.139, -0.0295, 0.012], [-0.147, 0.012, 0.03], [-0.1425, 0.0455, 0.012], [-0.124, 0.05, 0.012], [-0.1, 0.0345, 0.03], [-0.055, 0.0268, 0.05], [-0.015, 0.0248, 0.05], [0.025, 0.0265, 0.05], [0.064, 0.0248, 0.02], [0.082, 0.0318, 0.01], [0.1, 0.0345, 0.006]];
const RIVETS = [[0.072, 0.002], [0.006, 0.001], [-0.07, 0.003]], EYE = [-0.1235, 0.0105];
// The blade when it is cold and ground. Every blow of the hammer is seen in it.
export function steel(o) {
  const dent = dents(0.027, 0.0011, 9);
  o.ground({ back: along(MBACK), edge: along(MBELLY), thick: (u) => mix(0.0042, 0.003, u) * (1 - 0.6 * span(u, 0.86, 1)), grind: (u) => mix(0.0006, 0.0205, span(u, 0.055, 0.11)) * (1 - 0.1 * u), keen: (u) => 0.0058 * span(u, 0.07, 0.12), grooves: [{ from: 0.03, to: 0.7, in: [0.0098, 0.0105], deep: 0.0019 }], n: 64, bevel: 0.0014, dent, hue: { flat: 0x2a2c2d, slope: 0x6d7b85, keen: 0xbccedb }, stuff: { slope: "bare" }, stops: [0.055, 0.07, 0.09, 0.11, 0.79, 0.8, 0.81], flats: { rub: 1.15, dirt: 0.06 }, slopes: { rub: 0.6, dirt: 0.05 }, nick: (u) => 0.0017 * max(0, 1 - abs(u - 0.47) / 0.006) + 0.0012 * max(0, 1 - abs(u - 0.62) / 0.005) });
}
export const tang = (o) => o.slab("steel", TONE.slate, within(HILT, -0.0008), 0.0068, { bevel: 0.0011, steps: 1, band: 0.004 });
export const MACHETE = {
  bar(o) {
    tang(o);
    steel(o);
  },
  grip(o) {
    for (const s of [-1, 1]) o.slab("oiled", CHERRY, HILT, 0.0152, { x: s * 0.011, side: s, bevel: 0.0098, steps: 3, rub: 0.9 });
    for (const [y, z] of RIVETS) o.pin("bare", 0x747c80, y, z, 0.0066, 0.0392, { seg: 16 }).pin("steel", TONE.graphite, y, z, 0.0092, 0.0376, { seg: 16 });
    // A hole at its end for the cord that keeps it on his wrist.
    o.pin("brass", 0x6e4c24, ...EYE, 0.0092, 0.0386, { seg: 16 }).pin("poly", TONE.dark, ...EYE, 0.0058, 0.0392, { seg: 12, dirt: 0.8 });
    const [y, z] = EYE, loop = smooth([[-0.016, y, z], [-0.0225, y - 0.004, z + 0.001], [-0.0225, y - 0.018, z + 0.008], [-0.0175, y - 0.034, z + 0.019], [-0.006, y - 0.045, z + 0.022], [0.008, y - 0.046, z + 0.009], [0.0185, y - 0.033, z - 0.004], [0.0228, y - 0.014, z - 0.004], [0.0225, y - 0.003, z - 0.001], [0.016, y, z]], 54);
    o.cable("cord", CORD, loop, 0.0039, { n: 8, ends: false });
  },
};

// ---------- the sword ----------
const S0 = 0.088, S1 = 1.041, LONG = S1 - S0;
// The line of its middle is a bow. Its back follows it, its edge meets the back in the point.
const bow = (u) => 0.01 + 0.13 * sin(u * 1.32) - 0.018 * u, slant = (u) => { const a = (bow(min(1, u + 0.01)) - bow(max(0, u - 0.01))) / (LONG * (min(1, u + 0.01) - max(0, u - 0.01))), l = sqrt(1 + a * a); return [-a / l, 1 / l]; };
const wide = (u) => mix(0.0192, 0.0165, u), sback = (u) => { const [a, b] = slant(u), w = wide(u), t = span(u, 0.9, 1); return [S0 + LONG * u - a * w, bow(u) - b * w * (1 - 0.35 * t * t)]; }, sedge = (u) => { const [a, b] = slant(u), w = wide(u), t = span(u, 0.855, 1); return [S0 + LONG * u + a * w * (1 - t), bow(u) + b * w * (1 - 1.65 * t ** 2.1)]; };
const sthick = (u) => mix(0.0047, 0.0027, u) * (1 - 0.6 * span(u, 0.9, 1));
const HELD = smooth([[-0.118, 0.002, 0.0192, 0.0222, 2.2], [-0.085, -0.0035, 0.0196, 0.0236, 2.2], [-0.045, -0.0035, 0.0206, 0.0254, 2.2], [0.005, -0.001, 0.0204, 0.0258, 2.2], [0.05, 0.002, 0.0192, 0.0246, 2.2], [0.084, 0.006, 0.0182, 0.0232, 2.2]], 36), RIB = 0.0148;
const BEAK = [[-0.104, -0.0205, 0.004], [-0.122, -0.0262, 0.01], [-0.15, -0.0262, 0.016], [-0.1705, -0.012, 0.014], [-0.175, 0.011, 0.014], [-0.166, 0.0335, 0.012], [-0.1475, 0.0445, 0.006], [-0.1385, 0.0375, 0.006], [-0.1385, 0.0285, 0.008], [-0.124, 0.0255, 0.01], [-0.104, 0.0245, 0.004]];
// Everybody there knew these words: «Без нужды не вынимай», and on its other side «Без славы не вкладывай».
const WORDS = ["БЕЗ НУЖДЫ НЕ ВЫНИМАЙ", "БЕЗ СЛАВЫ НЕ ВКЛАДЫВАЙ"];
export const SABRE = {
  blade(o) {
    const groove = { deep: 0.0019 };
    o.ground({ back: sback, edge: sedge, thick: sthick, grind: (u) => mix(0.0006, 0.0112, span(u, 0.022, 0.05)) * (1 + 0.5 * span(u, 0.88, 1)), keen: (u) => 0.0036 * span(u, 0.03, 0.06), grooves: [{ from: 0.014, to: 0.8, in: [0.0042, 0.0062], ...groove }, { from: 0.32, to: 0.7, in: [0.0132, 0.0062], ...groove }], n: 72, bevel: 0.001, hue: { flat: 0x828e97, slope: 0x93a2ad, keen: 0xcbdbe7 }, stuff: { flat: "bare", slope: "bare" }, flats: { rub: 0.35, dirt: 0.02, soot: [0.2, 0.09, 0.3] }, slopes: { rub: 0.5 }, hollow: 0.05 });
    // Gilded, in one line along the blade.
    const mid = (y) => { const u = span(y, S0, S1); return bow(u) + 0.0012; };
    o.onto((y) => sthick(span(y, S0, S1)), (q) => { for (const s of [-1, 1]) q.stamp(WORDS[s < 0 ? 0 : 1], s < 0 ? 0.128 : 0.326, -0.0038, 0.0088, 0, { side: s, kind: "brass", hex: 0xb08238, fat: 0.15 }); }, 0.0004, mid);
  },
  grip(o) {
    // Black leather over ribs of wood, and a twisted wire of brass in every groove.
    const n = 13, at = (i) => -0.1085 + i * RIB, near = (y) => min(...Array.from({ length: n + 1 }, (_, i) => abs(y - at(i))));
    o.haft("hide", 0x1b1412, HELD, { n: 20, from: -0.116, to: 0.083, every: 0.0035, ends: [null, null], brim: 0, swell: (y) => 0.0014 - 0.003 * (1 - sqrt(min(1, near(y) / (RIB * 0.42)))), wear: 0.3, soil: Array.from({ length: n + 1 }, (_, i) => [at(i), 0.003, 0.5]) });
    for (let i = 1; i < n; i++) o.cable("brass", 0x75521f, Array.from({ length: 25 }, (_, k) => ring(at(i), (k / 24) * 2 * P, -0.0005)), 0.0014, { n: 5, ends: false });
    for (const [y, h, w] of [[0.0735, 0.0235, 0.0022], [0.0795, 0.0055, 0.0042], [-0.1165, 0.0075, 0.0028]]) o.haft("brass", 0x7c5827, HELD, { from: y, to: y + h, n: 22, every: 0.01, brim: 0.0016, swell: () => w });
    // The head is split in two, like a beak: there the barrel of a rifle was laid when somebody shot from the saddle.
    for (const s of [-1, 1]) o.slab("brass", 0x7c5827, BEAK, 0.0172, { x: s * 0.0122, bevel: 0.0058, steps: 3, rub: 1.1, pocket: [{ pts: within(BEAK, 0.0088), deep: 0.0011, rim: 0.0008, side: s, plain: true, dirt: 0.7 }] });
    for (const s of [-1, 1]) for (const [y, z, r] of [[-0.146, 0.004, 0.0078], [-0.13, 0.0035, 0.0035], [-0.1595, 0.0125, 0.003], [-0.16, -0.003, 0.003]]) o.pin(r > 0.005 ? "steel" : "brass", r > 0.005 ? TONE.graphite : 0x8e6830, y, z, r, 0.0032, { x: s * 0.0208, seg: 14 });
    o.haft("steel", TONE.black, [[-0.16, 0.004, 0.0052, 0.012], [-0.1, 0, 0.0052, 0.016]], { n: 8, ends: [TONE.black, null] });
  },
};
const ring = (y, w, more) => { const [, z, a, b] = on(HELD, y); return [sin(w) * (a + more), y, z + cos(w) * (b + more)]; };
