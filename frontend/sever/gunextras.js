// How the things look that he puts on his guns, and where on each gun they sit. Drawn with the brush of gunforge.js, in the same way as the
// guns themselves: [along the barrel, down to the grip], so that they belong together in his hand, at his belt, on the wall and at the bench. Which
// gun has which of them and what they are good for: gunmods.js.
import { TONE } from "./gunmetal.js";
import { plate, slots } from "./gunforge.js";
import { bentMag, loaded } from "./gunsmg.js";
import { LEAN, rounds } from "./gunpistol.js";

// muzzle: the end of its barrel, [along, down, how thick, across], two of them for two barrels. rail: where something hangs under it, beside
// for the crossbow: nobody would see it below the bow. big: so much larger on the big ones. over: so far back over its mouth goes what is screwed on
// there: a brake disappears in it.
export const SEATS = {
  pistol: { muzzle: [[0.428, -0.024, 0.0192, 0]], rail: [0.262, 0.0585, 0] },
  shotgun: { muzzle: [[0.892, -0.014, 0.027, -0.026], [0.892, -0.014, 0.027, 0.026]], rail: [0.42, 0.062, 0] },
  rifle: { muzzle: [[1, -0.014, 0.0245, 0]], over: 0.05, rail: [0.41, 0.072, 0] },
  crossbow: { rail: [0.2, 0.052, 0] },
  smg: { muzzle: [[0.812, -0.022, 0.0205, 0]], over: 0.079, rail: [0.4245, 0.0512, 0] },
  carbine: { rail: [0.46, 0.06, 0] },
  minigun: { rail: [0.15, 0.108, 0], big: 1.5 },
};

// A long slim tube of black steel, screwed on with a knurled collar. In the middle he has wound cloth around it against the heat, and tied it with cord.
function silencer(o, k) {
  for (const [y, z, , x] of SEATS[k].muzzle) {
    const small = k === "pistol", r = small ? 0.0265 : 0.0295, back = SEATS[k].over ?? 0.016, l = small ? 0.235 : 0.27 + back * 0.6, a = y - back, Y = (u) => a + l * u;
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
  if (SEATS[k].muzzle.length > 1) { const [y, z] = SEATS[k].muzzle[0]; o.slab("steel", TONE.graphite, plate(y + 0.09, z - 0.026, y + 0.108, z + 0.026, 0.008), 0.1, { bevel: 0.006 }); }
}
// A slim case on a jaw that bites into the rail, a rubber button behind, a screw at its side, and in front a dark glass with a red point in it.
function laser(o, k) {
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
  const [y, z, x] = SEATS[k].rail, at = (l) => l.map(([a, b, ...more]) => [y + a, z + b, ...more]);
  o.slab("steel", TONE.graphite, at([[0.0195, -0.0125, 0.003], [0.0925, -0.0125, 0.003], [0.0955, 0.0085, 0.004], [0.0165, 0.0085, 0.004]]), 0.0445, { x, bevel: 0.0038 }).slab("steel", TONE.graphite, at([[0.0285, 0.0055, 0.002], [0.0835, 0.0055, 0.002], [0.0815, 0.0185, 0.003], [0.0305, 0.0185, 0.003]]), 0.0395, { x, bevel: 0.0042 });
  o.slab("oiled", TONE.smoked, at([[0.0325, 0.0155, 0.003], [0.0795, 0.0155, 0.003], [0.0835, 0.036, 0.018], [0.0765, 0.0555, 0.016], [0.0825, 0.0765, 0.016], [0.0755, 0.0965, 0.016], [0.0795, 0.1335, 0.006], [0.0305, 0.1335, 0.006], [0.0335, 0.085, 0.05], [0.0285, 0.0405, 0.03]]), 0.0425, { x, bevel: 0.0155, steps: 3, down: true });
  o.slab("steel", TONE.graphite, at([[0.029, 0.1265, 0.003], [0.081, 0.1265, 0.003], [0.0815, 0.1355, 0.003], [0.0285, 0.1355, 0.003]]), 0.0452, { x, bevel: 0.0075, steps: 2 }).slab("rubber", TONE.rubber, at([[0.0285, 0.1345, 0.003], [0.0815, 0.1345, 0.003], [0.0835, 0.1475, 0.007], [0.0265, 0.1475, 0.007]]), 0.0462, { x, bevel: 0.0075 });
  o.own("screw", [y + 0.056, z - 0.0015, x]).pin("steel", TONE.slate, y + 0.056, z - 0.0015, 0.0078, 0.0505, { x, relief: "knurl", seg: 16 }).slab("bare", 0x6d7274, at([[0.055, -0.0075], [0.057, -0.0075], [0.057, 0.0045], [0.055, 0.0045]]), 0.0512, { x, bevel: 0.0004 });
}
const BIG = {
  // It looks out of the grip for a hand's breadth: thin steel with long holes, a sleeve that carries on the grip, a foot to pull it by.
  pistol(o) {
    rounds(o);
    const at = (l) => l.map(([a, b, ...more]) => [...LEAN(a, b), ...more]);
    o.slab("steel", TONE.slate, at([[-0.0255, 0.0765, 0.003], [0.0255, 0.0725, 0.003], [0.0255, 0.368], [-0.0255, 0.368]]), 0.031, { bevel: 0.006, pocket: [{ pts: at(plate(-0.0135, 0.1, -0.006, 0.226, 0.002)), deep: 0.0018 }, { pts: at(plate(-0.0145, 0.282, -0.0075, 0.352, 0.003)), deep: 0.0018 }, ...[0.108, 0.138, 0.168, 0.198, 0.284, 0.3085, 0.333].map((b) => ({ pts: at(plate(0.0035, b, 0.012, b + 0.0175, 0.0035)), deep: 0.005, kind: "brass", hex: TONE.brass, dirt: 0.5 }))] });
    o.slab("poly", TONE.poly, at([[-0.0385, 0.2385, 0.004], [0.0355, 0.2385, 0.004], [0.0335, 0.2725, 0.006], [-0.0345, 0.2725, 0.006]]), 0.0585, { bevel: 0.0075, steps: 2, relief: "ribs", down: true });
    o.slab("tape", TONE.tape, at([[-0.0275, 0.3555, 0.002], [0.0275, 0.3555, 0.002], [0.0275, 0.376, 0.002], [-0.0275, 0.376, 0.002]]), 0.0345, { bevel: 0.0065, steps: 2, down: true });
    o.slab("poly", TONE.poly, at([[-0.0325, 0.3725, 0.004], [0.0315, 0.3725, 0.004], [0.0425, 0.3835, 0.006], [0.0395, 0.3955, 0.006], [-0.0315, 0.3955, 0.008]]), 0.0445, { bevel: 0.0055, pocket: [{ pts: at(plate(-0.016, 0.3815, 0.018, 0.3875, 0.0015)), deep: 0.0022 }] });
  },
  smg(o) { loaded(o); bentMag(o, 0.395); },
  rifle(o) {
    for (const z of [0.052, 0.067]) o.rod("brass", TONE.brass, 0.186, 0.242, z, 0.009, { seg: 12 }).lathe("brass", TONE.copper, [[0.0085, 0.241], [0.007, 0.257], [0.0025, 0.272], [0, 0.273]], z, { seg: 12 });
    const body = [[0.17, 0.072, 0.004], [0.284, 0.066, 0.004], [0.296, 0.136, 0.06], [0.324, 0.24, 0.1], [0.376, 0.342], [0.268, 0.386], [0.212, 0.27, 0.12], [0.182, 0.146, 0.06]];
    o.slab("steel", TONE.graphite, body, 0.044, { bevel: 0.006, pocket: [[0.2, 0.216, 0.25], [0.244, 0.262, 0.298]].map(([a, b, c]) => ({ pts: [[a - 0.004, 0.096], [a + 0.004, 0.096], [b + 0.004, 0.19], [c + 0.004, 0.262], [c - 0.004, 0.264], [b - 0.004, 0.191]], deep: 0.0026, rim: 0.0014, plain: true })) });
    o.slab("tape", TONE.tape, [[0.2385, 0.3245, 0.004], [0.3485, 0.2855, 0.004], [0.3645, 0.3195, 0.004], [0.2545, 0.3605, 0.004]], 0.048, { bevel: 0.0085, steps: 2 });
    o.slab("poly", TONE.poly, [[0.256, 0.382, 0.004], [0.38, 0.332, 0.004], [0.39, 0.353, 0.006], [0.266, 0.404, 0.006]], 0.053, { bevel: 0.006 });
  },
};
const DRAW = { silencer, longbarrel, laser, foregrip, bigmag: (o, k) => BIG[k](o) };
export const extra = (o, k, id) => DRAW[id](o, k);
// What a thing takes the place of: the larger magazine goes where the small one was.
export const INSTEAD = { bigmag: "mag" };
// From where it is led to its place, [along, down, across], and around what it turns when it is screwed home: "barrel" or its own small screw.
export const WAY = { silencer: [0.16, 0, 0], longbarrel: [0.18, 0, 0], laser: [0, 0.12, 0], foregrip: [0, 0.14, 0], bigmag: [-0.045, 0.17, 0] };
// Where the red light leaves the gun, [along, down, across].
export const eyeOf = (k) => { const { rail: [y, z, x], big = 1 } = SEATS[k]; return [y + 0.128 * big, z + 0.0215 * big, x]; };
// How far down its barrel runs: along it goes the rag.
export const axisOf = (k) => SEATS[k]?.muzzle?.[0][1] ?? 0;
// The middle of each place, for the light that shows where something belongs.
export function spotOf(k, at) {
  const q = SEATS[k];
  if (at === "muzzle") return [q.muzzle[0][0] + 0.06, q.muzzle[0][1], 0];
  if (at === "mag") return k === "pistol" ? [0.0, 0.2, 0] : k === "smg" ? [0.31, 0.24, 0] : [0.25, 0.17, 0];
  return [q.rail[0] + 0.065, q.rail[1] + 0.03, q.rail[2]];
}
