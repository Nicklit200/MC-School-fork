// How the things look that he puts on his guns, and where on each gun they sit. Drawn with the brush of gunforge.js, in the same way as the
// guns themselves: [along the barrel, down to the grip], so that they belong together in his hand, at his belt, on the wall and at the bench. Which
// gun has which of them and what they are good for: gunmods.js.
import { TONE } from "./gunmetal.js";
import { girdle, plate, slots } from "./gunforge.js";
import { bentMag, loaded } from "./gunsmg.js";
import { MEASURES, Y as PY, Z as PZ, mm, rounds, slant, sole, straight } from "./gunpistol.js";
import { APART, LONG, M as SM, MOUTH, Y as SY, Z as SZ, hand } from "./gunshotgun.js";
import { LONG as FAR, M as RM, MOUTH as NUT, Y as RY, Z as RZ, clip, hand as held } from "./gunrifle.js";
import { Y as CY, Z as CZ } from "./guncarbine.js";

// muzzle: the end of its barrel, [along, down, how thick, across], two of them for two barrels. rail: where something hangs under it, beside
// for the crossbow: nobody would see it below the bow. big: so much larger on the big ones. over: so far back over its mouth goes what is screwed on
// there: a brake disappears in it. eye: where the red light comes out, if it is not where it is on the others.
export const SEATS = {
  pistol: { muzzle: [[PY(187.6), PZ(11.5), 0.0171, 0]], rail: [PY(133), PZ(37.8), 0], eye: [PY(184), PZ(49.5), 0] },
  shotgun: { muzzle: [-1, 1].map((s) => [SY(LONG), SZ(0), (MOUTH + 0.4) * SM, s * APART * SM]), rail: [SY(134), SZ(41.6) + 0.0117, 0], around: hand },
  rifle: { muzzle: [[RY(FAR), RZ(0), NUT * RM, 0]], over: 44 * RM, rail: [RY(301), RZ(43.6) + 0.0117, 0], around: (y, grow) => held(y, grow + 2.2 * RM) },
  crossbow: { rail: [0.2045, 0.063, 0] },
  smg: { muzzle: [[0.812, -0.022, 0.0205, 0]], over: 0.079, rail: [0.4245, 0.0512, 0] },
  carbine: { rail: [CY(203), CZ(30.5) + 0.0115, 0] },
  minigun: { rail: [0.122, 0.13, 0], big: 1.5 },
};

// On the pistol: a plain black tube on a short thread, as wide as the slide is high, and a few rings at both ends.
function hush(o) {
  const [y, z] = SEATS.pistol.muzzle[0], M = MEASURES.M, r = 14.6 * M, a = y + 7.5 * M, l = 104 * M, Y = (u) => a + l * u, ring = (u) => [[r, Y(u)], [r - 0.9 * M, Y(u) + 0.5 * M], [r - 0.9 * M, Y(u) + 2.3 * M], [r, Y(u) + 2.8 * M]];
  o.lathe("bare", 0x54595b, [[6.5 * M, y - 2 * M], [6.5 * M, a + M]], z, { seg: 20, relief: "ribs", dirt: 0.2 });
  o.lathe("steel", 0x24292d, [[6.5 * M, a], [r - 1.6 * M, a], [r, a + 1.6 * M], ...ring(0.055), ...ring(0.1), ...ring(0.145), ...ring(0.855), ...ring(0.9), [r, a + l - 2 * M], [r - 2 * M, a + l], [6.4 * M, a + l], [5.4 * M, a + l - 1.4 * M]], z, { seg: 28, cut: 0.0012, soot: [Y(0.82), a + l, 0.5] }).bore(a + l - 1.4 * M, z, 5.5 * M, 0, 0.03);
  for (const s of [-1, 1]) o.stamp("ТИХО", s < 0 ? Y(0.22) : Y(0.22) + 21 * M, z - 2.2 * M, 4.6 * M, r * 2, { side: s, kind: "bare", hex: 0x565c5e, fat: 0.15 });
}
// A long slim tube of black steel, screwed on with a knurled collar. In the middle he has wound cloth around it against the heat, and tied it with cord.
function silencer(o, k) {
  if (k === "pistol") return hush(o);
  for (const [y, z, , x] of SEATS[k].muzzle) {
    const r = 0.0295, back = SEATS[k].over ?? 0.016, l = 0.27 + back * 0.6, a = y - back, Y = (u) => a + l * u;
    o.lathe("steel", TONE.slate, [[0, a], [r * 0.86, a], [r * 0.86, a + 0.0215], [r * 0.74, a + 0.0235], [r * 0.74, a + 0.0285]], z, { x, seg: 20, relief: "knurl" });
    o.lathe("steel", TONE.black, [[r * 0.72, a + 0.0275], [r, a + 0.0275], [r, Y(0.34)], [r * 0.95, Y(0.345)], [r * 0.95, Y(0.72)], [r, Y(0.725)], [r, Y(0.8)], [r * 0.93, Y(0.806)], [r * 0.93, Y(0.822)], [r, Y(0.828)], [r, Y(0.886)], [r * 0.93, Y(0.892)], [r * 0.93, Y(0.908)], [r, Y(0.914)], [r, a + l - 0.006], [r - 0.006, a + l], [0.0145, a + l], [0.0115, a + l - 0.006]], z, { x, seg: 24, soot: [Y(0.9), a + l, 0.5] }).bore(a + l - 0.006, z, 0.0118, x, 0.03);
    o.lathe("tape", 0x2f2d26, [[r * 0.95, Y(0.348)], [r * 1.045, Y(0.353)], [r * 1.055, Y(0.44)], [r * 1.03, Y(0.447)], [r * 1.065, Y(0.455)], [r * 1.06, Y(0.545)], [r * 1.035, Y(0.552)], [r * 1.07, Y(0.56)], [r * 1.06, Y(0.64)], [r * 1.03, Y(0.647)], [r * 1.05, Y(0.655)], [r * 1.04, Y(0.713)], [r * 0.95, Y(0.718)]], z, { x, seg: 20, cut: 0.0012 });
    for (const u of [0.375, 0.672]) o.lathe("cord", TONE.cord, [[r * 1.03, Y(u)], [r * 1.05 + 0.0042, Y(u) + 0.0012], [r * 1.05 + 0.0042, Y(u) + 0.0172], [r * 1.03, Y(u) + 0.0184]], z, { x, seg: 20, cut: 0.0012 });
    if (Math.abs(x) < 0.001) o.stamp("ТИХО", Y(0.115), z - 0.0042, 0.0085, r * 2, { kind: "bare", hex: 0x6d7274 }).stamp("ТИХО", Y(0.3), z - 0.0042, 0.0085, r * 2, { side: 1, kind: "bare", hex: 0x6d7274 });
  }
}
// So much more of a barrel, slim and dark, with grooves along it, and a brake with open sides at its mouth.
function longbarrel(o, k) {
  for (const [y, z, r, x] of SEATS[k].muzzle) {
    const a = y - (SEATS[k].over ?? 0.014), s = r * 0.74, m = Math.max(a + 0.034, y + 0.004), b = y + (k === "shotgun" ? 0.216 : 0.266), R = r + 0.0036;
    o.lathe("steel", TONE.slate, [[0, a], [R, a], [R, a + 0.022], [R - 0.0016, a + 0.0235]], z, { x, seg: 20, relief: "knurl" });
    o.lathe("steel", TONE.graphite, [[R - 0.0016, a + 0.023], [R - 0.0016, m - 0.004], [s + 0.001, m + 0.008]], z, { x, seg: 20, relief: "flutes" }).lathe("steel", TONE.graphite, [[s, m + 0.006], [s, m + 0.026], [s * 0.94, m + 0.03], [s * 0.94, b - 0.084], [s, b - 0.08], [s, b - 0.06]], z, { x, seg: 20, relief: "flutes" }).lathe("bare", 0x5d6264, [[s, m + 0.0105], [s + 0.002, m + 0.0115], [s + 0.002, m + 0.0165], [s, m + 0.0175]], z, { x, seg: 18 });
    const h = r + 0.0015;
    o.slab("steel", TONE.black, [[b - 0.066, z - h, 0.003], [b - 0.004, z - h, 0.003], [b, z - h + 0.005, 0.003], [b, z + h - 0.005, 0.003], [b - 0.004, z + h, 0.003], [b - 0.066, z + h, 0.003]], h * 2, { x, bevel: h * 0.46, steps: 2, soot: [b - 0.05, b, 0.5], hole: slots(3, b - 0.0565, 0.0168, z - h * 0.34, z + h * 0.34, 0.0082, 0.0045, 0.002) });
    o.lathe("bare", 0x5d6264, [[r * 0.5, b - 0.001], [r * 0.5, b + 0.0015], [r * 0.66, b + 0.0015], [r * 0.66, b - 0.001]], z, { x, seg: 16, soot: [b - 0.01, b, 0.4] }).bore(b + 0.0008, z, r * 0.5, x);
  }
  // Two barrels are held together by a band.
  if (SEATS[k].muzzle.length > 1) {
    const [y, z, r] = SEATS[k].muzzle[0], both = (d, grow) => girdle(SEATS[k].muzzle.map(([, , , x]) => Array.from({ length: 12 }, (_, i) => [x + Math.cos((i / 6) * Math.PI) * r * 0.74, y + d, z + Math.sin((i / 6) * Math.PI) * r * 0.74])), grow);
    o.hull("steel", TONE.graphite, [[0.088, 0.0006], [0.0888, 0.0026], [0.0896, 0.0032], [0.1064, 0.0032], [0.1072, 0.0026], [0.108, 0.0006]].map(([d, g]) => both(d, g)), { wrap: true, loop: true, crease: 0.5 });
  }
}
// A gun that has no rail of its own gets one: a short piece of steel, and two bands that hold it to wood and barrel, each with a screw at its side. One looks through them as long as the
// thing lies by itself.
function mount(o, k) {
  const { rail: [y, z], around } = SEATS[k];
  if (!around) return;
  o.rail("steel", TONE.black, y + 0.003, y + 0.112, z - 0.0117, { under: true, wide: 0.0285, high: 0.0117, pitch: 0.0182 });
  for (const a of [y + 0.0065, y + 0.0965]) {
    o.hull("steel", TONE.graphite, [[0, 0.0003], [0.0005, 0.0017], [0.0012, 0.0022], [0.0108, 0.0022], [0.0115, 0.0017], [0.012, 0.0003]].map(([d, g]) => around(a + d, g)), { wrap: true, loop: true, crease: 0.5 });
    const ring = around(a + 0.006, 0.002), [x, , low] = ring.reduce((p, q) => (q[0] < p[0] ? q : p));
    o.slab("steel", TONE.black, plate(a - 0.0006, low - 0.009, a + 0.0126, low + 0.007, 0.002), 0.0062, { x: x - 0.0016, bevel: 0.0014 }).bolt(a + 0.006, low - 0.001, 0.0044, 0.0062, { x: x - 0.0016, side: -1, turn: a * 90, high: 0.0012 });
  }
}
// On the pistol: a short square box that fills the place before the guard, a dark glass in front, a screw across it, and a button where his finger reaches it.
function lamp(o) {
  const M = MEASURES.M, [ye, ze] = SEATS.pistol.eye;
  o.slab("poly", 0x1f1f1f, mm([[133.5, 37.4, 0.6], [179.5, 37.4, 0.6], [180.5, 42.5, 1.4], [180.5, 55.5, 2.4], [177, 59.4, 2.6], [142, 59.4, 3.4], [133.5, 51.5, 2.6]]), 26.5 * M, { bevel: 0.0056, steps: 2, pocket: [
    { pts: mm([[146, 44.4, 1.2], [172.5, 44.4, 1.2], [172.5, 54.6, 1.6], [149, 54.6, 1.6], [146, 51.5, 1.2]]), deep: 0.0024, rim: 0.0016 },
  ] });
  for (let i = 0; i < 4; i++) o.slab("poly", 0x1f1f1f, mm([[150 + i * 3.1, 46.6], [151.6 + i * 3.1, 46.6], [151.6 + i * 3.1, 52.4], [150 + i * 3.1, 52.4]]), 26 * M, { bevel: 0.0008, band: 0 });
  // The jaw on both sides of the rail.
  o.slab("steel", 0x2c3237, mm([[139, 33.6, 0.8], [172, 33.6, 0.8], [172, 38.6], [139, 38.6]]), 30.5 * M, { bevel: 0.0022, pocket: [{ pts: mm([[143, 35.1], [151, 35.1], [151, 36.9], [143, 36.9]]), deep: 0.0016, rim: 0.0005, plain: true }] });
  o.slab("rubber", 0x26262a, mm([[130.9, 42, 0.8], [134.5, 42, 0.5], [134.5, 50.5, 0.5], [131.6, 49, 0.8]]), 15 * M, { bevel: 0.0024, relief: "ribs" });
  o.lathe("steel", 0x24292d, [[5.6 * M, ye - 0.5 * M], [6.6 * M, ye + 0.3 * M], [8 * M, ye + 0.3 * M], [8 * M, ye - 4 * M]].reverse(), ze, { seg: 24 }).rod("lens", 0x3a0c0a, ye - 2 * M, ye - 0.9 * M, ze, 6 * M, { seg: 20, edge: 0.0006 }).rod("glow", 0xff2a1c, ye - 1 * M, ye - 0.6 * M, ze, 2.1 * M, { seg: 12, edge: 0.0003 });
  o.mark(TONE.red, mm([[174.2, 44.6], [177.2, 44.6], [177.2, 46.2], [174.2, 46.2]]), 26.5 * M, { kind: "paint" });
  o.own("screw", [PY(167.5), PZ(49.5), 0]).pin("steel", TONE.slate, PY(167.5), PZ(49.5), 3.1 * M, 28.4 * M, { relief: "knurl", seg: 16 }).slab("bare", 0x6d7274, mm([[167, 47.2], [168, 47.2], [168, 51.8], [167, 51.8]]), 28.8 * M, { bevel: 0.0003, band: 0 });
}
// A slim case on a jaw that bites into the rail, a rubber button behind, a screw at its side, and in front a dark glass with a red point in it.
function laser(o, k) {
  if (k === "pistol") return lamp(o);
  mount(o, k);
  const [y, z, x] = SEATS[k].rail, n = SEATS[k].big || 1, Y = (v) => y + v * n, Z = (v) => z + v * n, at = (l) => l.map(([a, b, ...more]) => [Y(a), Z(b), ...more.map((v) => v * n)]);
  o.slab("steel", TONE.graphite, at([[0.021, -0.0125, 0.003], [0.083, -0.0125, 0.003], [0.083, 0.006, 0.002], [0.021, 0.006, 0.002]]), 0.042 * n, { x, bevel: 0.0035 * n });
  o.slab("poly", TONE.poly, at([[0.002, 0.0035, 0.003], [0.1045, 0.0035, 0.003], [0.112, 0.01, 0.005], [0.112, 0.031, 0.006], [0.103, 0.0395, 0.006], [0.0215, 0.0395, 0.008], [0.002, 0.0265, 0.006]]), 0.0375 * n, { x, bevel: 0.0052 * n, pocket: [
    { pts: at([[0.0255, 0.0115, 0.002], [0.0875, 0.0115, 0.002], [0.0875, 0.0305, 0.003], [0.0325, 0.0305, 0.003]]), deep: 0.0018 * n },
  ] });
  for (let i = 0; i < 4; i++) o.slab("poly", TONE.poly, at([[0.0345 + i * 0.0062, 0.0145], [0.0375 + i * 0.0062, 0.0145], [0.0398 + i * 0.0062, 0.0275], [0.0368 + i * 0.0062, 0.0275]]), 0.0368 * n, { x, bevel: 0.0008 * n, band: 0 });
  o.slab("rubber", 0x24262a, at([[-0.0025, 0.0085, 0.002], [0.004, 0.0085, 0.001], [0.004, 0.0225, 0.001], [-0.0025, 0.0215, 0.002]]), 0.0235 * n, { x, bevel: 0.002 * n });
  // The mouth of the light, and the glass in it.
  o.lathe("steel", TONE.graphite, [[0.0098 * n, Y(0.1285)], [0.0118 * n, Y(0.1315)], [0.0142 * n, Y(0.1315)], [0.0142 * n, Y(0.1135)], [0.0128 * n, Y(0.1105)]].reverse(), Z(0.0215), { x, seg: 20 }).rod("lens", 0x3a0c0a, Y(0.122), Y(0.1262), Z(0.0215), 0.0112 * n, { x, seg: 18, edge: 0.0008 }).rod("glow", 0xff2a1c, Y(0.1255), Y(0.1268), Z(0.0215), 0.0048 * n, { x, seg: 12, edge: 0.0004 });
  o.mark(TONE.red, at([[0.0925, 0.0135], [0.1, 0.0135], [0.1, 0.0162], [0.0925, 0.0162]]), 0.0375 * n, { x, kind: "paint" });
  o.own("screw", [Y(0.0675), Z(0.021), x]).pin("steel", TONE.slate, Y(0.0675), Z(0.021), 0.0074 * n, 0.0435 * n, { x, relief: "knurl", seg: 16 }).slab("bare", 0x6d7274, at([[0.0665, 0.0155], [0.0685, 0.0155], [0.0685, 0.0265], [0.0665, 0.0265]]), 0.0442 * n, { x, bevel: 0.0004 });
}
// Dark wood with places for his fingers, two rings of steel and a foot of rubber, held on the rail by a jaw with a screw.
function foregrip(o, k) {
  mount(o, k);
  const [y, z, x] = SEATS[k].rail, at = (l) => l.map(([a, b, ...more]) => [y + a, z + b, ...more]);
  o.slab("steel", TONE.graphite, at([[0.0195, -0.0125, 0.003], [0.0925, -0.0125, 0.003], [0.0955, 0.0085, 0.004], [0.0165, 0.0085, 0.004]]), 0.0445, { x, bevel: 0.0038 }).slab("steel", TONE.graphite, at([[0.0285, 0.0055, 0.002], [0.0835, 0.0055, 0.002], [0.0815, 0.0185, 0.003], [0.0305, 0.0185, 0.003]]), 0.0395, { x, bevel: 0.0042 });
  o.slab("oiled", TONE.smoked, at([[0.0325, 0.0155, 0.003], [0.0795, 0.0155, 0.003], [0.0835, 0.036, 0.018], [0.0765, 0.0555, 0.016], [0.0825, 0.0765, 0.016], [0.0755, 0.0965, 0.016], [0.0795, 0.1335, 0.006], [0.0305, 0.1335, 0.006], [0.0335, 0.085, 0.05], [0.0285, 0.0405, 0.03]]), 0.0425, { x, bevel: 0.0155, steps: 3, down: true });
  o.slab("steel", TONE.graphite, at([[0.029, 0.1265, 0.003], [0.081, 0.1265, 0.003], [0.0815, 0.1355, 0.003], [0.0285, 0.1355, 0.003]]), 0.0452, { x, bevel: 0.0075, steps: 2 }).slab("rubber", TONE.rubber, at([[0.0285, 0.1345, 0.003], [0.0815, 0.1345, 0.003], [0.0835, 0.1475, 0.007], [0.0265, 0.1475, 0.007]]), 0.0462, { x, bevel: 0.0075 });
  o.own("screw", [y + 0.056, z - 0.0015, x]).pin("steel", TONE.slate, y + 0.056, z - 0.0015, 0.0078, 0.0505, { x, relief: "knurl", seg: 16 }).slab("bare", 0x6d7274, at([[0.055, -0.0075], [0.057, -0.0075], [0.057, 0.0045], [0.055, 0.0045]]), 0.0512, { x, bevel: 0.0004 });
}
const BIG = {
  // The same straight box, only longer: it looks out of the grip for a hand's breadth, with a collar where the grip ends.
  pistol(o) {
    rounds(o); straight(o, [99.8 + 46, 110.8 + 46], [24, 37, 50, 63, 76, 89, 117, 128, 139]); sole(o, 46);
    o.slab("poly", 0x1b1b1a, mm([[-12.4, 124.8, 1.2], [47.6, 130, 1.2], [45, 137.8, 1.8], [-14.2, 132.6, 1.8]]), 26 * MEASURES.M, { bevel: 0.0046, steps: 2 });
    o.slab("tape", 0x35372a, mm([[...slant(-18, 150)], [...slant(17, 139)], [...slant(17, 145)], [...slant(-18, 156)]]), 23 * MEASURES.M, { bevel: 0.0066, steps: 2, down: true });
  },
  smg(o) { loaded(o); bentMag(o, 0.395); },
  rifle(o) { clip(o, 84); },
};
const DRAW = { silencer, longbarrel, laser, foregrip, bigmag: (o, k) => BIG[k](o) };
export const extra = (o, k, id) => DRAW[id](o, k);
// What a thing takes the place of: the larger magazine goes where the small one was.
export const INSTEAD = { bigmag: "mag" };
// From where it is led to its place, [along, down, across], and around what it turns when it is screwed home: "barrel" or its own small screw.
export const WAY = { silencer: [0.16, 0, 0], longbarrel: [0.18, 0, 0], laser: [0, 0.12, 0], foregrip: [0, 0.14, 0], bigmag: [-0.045, 0.17, 0] };
// Where the red light leaves the gun, [along, down, across].
export const eyeOf = (k) => { const { rail: [y, z, x], big = 1, eye } = SEATS[k]; return eye || [y + 0.128 * big, z + 0.0215 * big, x]; };
// How far down its barrel runs: along it goes the rag.
export const axisOf = (k) => SEATS[k]?.muzzle?.[0][1] ?? 0;
// The middle of each place, for the light that shows where something belongs.
export function spotOf(k, at) {
  const q = SEATS[k];
  if (at === "muzzle") return [q.muzzle[0][0] + 0.06, q.muzzle[0][1], 0];
  if (at === "mag") return k === "pistol" ? [PY(18), PZ(112), 0] : k === "smg" ? [0.31, 0.24, 0] : [0.25, 0.17, 0];
  return [q.rail[0] + 0.065, q.rail[1] + 0.03, q.rail[2]];
}
