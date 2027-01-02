// His crossbow, part by part, a modern one: limbs of spring steel in pairs, a wheel at each end, cables that cross below the rail, a stock one can look through, black with cheeks of birch.
// A small scope stands on the lock, and beside the fore-end three more arrows with orange feathers wait in a quiver. It lies on its belly, so most of it is drawn from above: [along, across],
// and x says how deep below the paper it is. Drawn with the brush of gunforge.js, in our own measure: where the string and the tips of the bow are, others know as well, see cord().
import { TONE } from "./gunmetal.js";
import { band, disc, flowing, loft, plate, shaft, within } from "./gunforge.js";

const { PI: P, abs, cos, max, sin } = Math;
// The string from tip to tip: how far it is drawn, from 0 to 1. The tips give way with it.
export const TIP = [0.388, 0.314], ROOT = [0.452, 0], BEND = 0.21, NOCK = 0.17, CORD = 0.0046;
export function cord(drawn, bow = drawn) {
  const a = BEND * bow, u = TIP[0] - ROOT[0], y = ROOT[0] + u * cos(a) - TIP[1] * sin(a), b = TIP[1] * cos(a) + u * sin(a), mid = TIP[0] + (NOCK - TIP[0]) * drawn, n = 12;
  return Array.from({ length: n + 1 }, (_, i) => { const v = (i / n) * 2 - 1, w = abs(v); return [-v * b, mid + (y - mid) * (drawn > 0.02 ? w ** 1.06 : w), -0.033]; });
}
// How high the arrow lies, and how high the string runs between the wheels.
const LINE = -0.0335, FRAME = 0x1b1f22, WOOD = 0x3d2716, LIMB = 0x2b3135, FEATHER = 0x722a07;
const flip = (l, s) => (s > 0 ? l : l.map(([a, b, ...r]) => [a, -b, ...r]).reverse()), both = (l) => [...l.map(([a, b, ...r]) => [a, -b, ...r]), ...[...l].reverse()];
// An arrow: a dark shaft, three feathers, a head with blades that somebody has ground. From a to b along the barrel, its middle at x and z.
function arrow(o, a, b, x, z, head = true) {
  const r = 0.0056;
  o.lathe("poly", 0x191b1d, [[r, a + 0.004], [r, b - 0.05]], z, { x, seg: 8 }).lathe("poly", FEATHER, [[0, a - 0.007], [r + 0.0009, a - 0.007], [r + 0.0009, a + 0.009], [r, a + 0.0105]], z, { x, seg: 10 });
  const fin = [[a + 0.018, r - 0.001], [a + 0.014, r + 0.0155, 0.004], [a + 0.05, r + 0.0165, 0.01], [a + 0.098, r - 0.001]];
  for (const [w, hex] of [[-0.5 * P, 0xa39c8a], [P / 6, FEATHER], [(5 * P) / 6, FEATHER]]) o.hull("rubber", hex, [-0.0011, 0.0011].map((d) => fin.map(([y, k]) => [x + cos(w) * k - sin(w) * d, y, z + sin(w) * k + cos(w) * d])), { bevel: 0.0003, crease: 0.4, worn: 0.3 });
  if (!head) return;
  o.lathe("bare", 0x83888a, [[r, b - 0.054], [r + 0.0016, b - 0.053], [r + 0.0016, b - 0.046], [r, b - 0.043], [0.0042, b - 0.012], [0, b]], z, { x, seg: 10 });
  for (let i = 0; i < 3; i++) { const w = (i / 3) * 2 * P + 0.5 * P, blade = [[b - 0.05, 0.004], [b - 0.0455, 0.0165], [b - 0.041, 0.0165], [b - 0.008, 0.0015]]; o.hull("bare", 0x8d9294, [-0.0007, 0.0007].map((d) => blade.map(([y, k]) => [x + cos(w) * k - sin(w) * d, y, z + sin(w) * k + cos(w) * d])), { bevel: 0.0002, crease: 0.4 }); }
}

// The stock from the side: a frame one can look through, and its opening.
const SIDE = [[0.2, -0.014, 0.004], [-0.022, -0.014, 0.014], [-0.062, 0.0045, 0.03], [-0.118, 0.0015, 0.02], [-0.142, -0.0085, 0.014], [-0.345, -0.004, 0.012], [-0.3575, 0.113, 0.012], [-0.326, 0.1165, 0.016], [-0.235, 0.0745, 0.05], [-0.128, 0.0575, 0.05], [-0.066, 0.0745, 0.02],
  [-0.0545, 0.108, 0.03], [-0.0615, 0.168, 0.008], [0.0055, 0.1785, 0.01], [0.0175, 0.139, 0.02], [0.0335, 0.107, 0.02], [0.0315, 0.0815, 0.016], [0.043, 0.063, 0.012], [0.19, 0.05, 0.006]];
const OPEN = [[-0.0905, 0.0235, 0.01], [-0.3155, 0.0225, 0.012], [-0.3245, 0.0765, 0.014], [-0.3055, 0.079, 0.016], [-0.236, 0.0465, 0.04], [-0.128, 0.0345, 0.03], [-0.093, 0.0405, 0.01]];
const GRIP = [[0.0135, 0.0745, 0.01], [0.022, 0.104, 0.02], [0.006, 0.138, 0.02], [-0.0035, 0.1685, 0.006], [-0.0535, 0.1605, 0.006], [-0.0465, 0.108, 0.03], [-0.0545, 0.0785, 0.012], [-0.028, 0.0665, 0.01]];
// The fore-end in cuts: wood below the rail, where his other hand lies.
const FORE = loft([[0.186, -0.03, 0.0525, 0.029, 3], [0.23, -0.03, 0.056, 0.0305, 2.8], [0.33, -0.03, 0.0545, 0.03, 2.7], [0.4, -0.03, 0.046, 0.028, 2.7], [0.428, -0.03, 0.038, 0.026, 3]], 22);

export const CROSSBOW = {
  // It lies on its belly, so all of it is drawn from above. Only what hangs under it is a side view.
  stock: {
    sound: "wood", from: [-0.05, 0.03], floor: 0.05,
    draw(o, whole) {
      o.slab("poly", FRAME, SIDE, 0.036, { bevel: 0.0085, steps: 2, hole: [OPEN] });
      // Cheeks of birch on both sides of the comb and on the grip, and a cap of rubber behind.
      for (const s of [-1, 1]) {
        o.slab("oiled", WOOD, [[-0.146, -0.0045, 0.01], [-0.337, -0.0005, 0.008], [-0.338, 0.0165, 0.006], [-0.126, 0.0175, 0.01], [-0.112, 0.0095, 0.008]], 0.0115, { x: s * 0.0195, side: s, bevel: 0.0058, steps: 3 });
        o.slab("oiled", WOOD, GRIP, 0.0125, { x: s * 0.0195, side: s, bevel: 0.0066, steps: 3, down: true, pocket: [{ pts: within(GRIP, 0.0098, 0.088, 0.156), deep: 0.0008, rim: 0.0008, kind: "oiled", hex: 0x2c1a0e, relief: "checker", dirt: 0.15 }] });
        for (const [y, z] of [[-0.162, 0.0065], [-0.318, 0.008]]) o.bolt(y, z, 0.0046, 0.0508, { side: s, high: 0.0006, turn: y * 20, drive: "slot" });
        o.bolt(-0.0185, 0.0785, 0.0048, 0.0514, { side: s, high: 0.0006, turn: s, drive: "slot" });
      }
      o.slab("rubber", TONE.rubber, [[-0.3415, -0.0085, 0.005], [-0.3595, -0.0055, 0.008], [-0.3665, 0.052, 0.05], [-0.3745, 0.1155, 0.008], [-0.3535, 0.1195, 0.005]], 0.0435, { bevel: 0.0072, relief: "ribs", down: true });
      // The ring for his finger and the trigger.
      o.slab("poly", FRAME, [[0.018, 0.058], [0.1235, 0.0545], [0.125, 0.0905, 0.012], [0.104, 0.1065, 0.014], [0.044, 0.1105, 0.01], [0.0185, 0.098, 0.006]], 0.0185, { bevel: 0.0048, steps: 2, hole: [[[0.0405, 0.0625, 0.006], [0.1135, 0.0605, 0.005], [0.1145, 0.0875, 0.009], [0.0995, 0.0975, 0.01], [0.0455, 0.1005, 0.008], [0.0385, 0.0875, 0.008]]] });
      o.slab("steel", TONE.slate, [[0.0635, 0.058], [0.0765, 0.058], [0.0715, 0.0725, 0.012], [0.0775, 0.0915, 0.002], [0.0725, 0.0935, 0.002], [0.0625, 0.0755, 0.012]], 0.0085, { bevel: 0.0022, steps: 1 });
      // The wood below the rail, and diamonds for the hand.
      o.hull("oiled", WOOD, FORE.rings(0.186, 0.428, 12), { bevel: 0, worn: 0.5 });
      for (const s of [-1, 1]) { o.hull("oiled", 0x2c1a0e, FORE.field(0.222, 0.398, 9, (u) => { const k = 0.13 * P * (1 - max(0, abs(u - 0.5) * 2 - 0.75) * 1.6), c = s * 0.3 * P; return [c - k, c + k]; }, 0.0007), { relief: "checker", bevel: 0.0005, worn: 0.4, crease: 0.9 }); }
      o.rail("steel", TONE.black, 0.2105, 0.3325, 0.0515, { under: true, wide: 0.0285, high: 0.0115, pitch: 0.0182 });
      // The rail on which the arrow lies: two edges of steel, and a groove between them.
      o.bar("steel", TONE.graphite, 0.168, 0.5, [[-0.0195, -0.0265], [-0.0062, -0.0265], [0, -0.0202], [0.0062, -0.0265], [0.0195, -0.0265], [0.0195, -0.0095], [-0.0195, -0.0095]], { bevel: 0 });
      for (const x of [-0.0128, 0.0128]) o.bar("bare", 0x6d7274, 0.19, 0.452, [[x - 0.0022, -0.0278], [x + 0.0022, -0.0278], [x + 0.0022, -0.0262], [x - 0.0022, -0.0262]], { bevel: 0.0005 });
      // The well for the spring, until the lock lies over it.
      if (!whole) o.slab("poly", FRAME, plate(-0.03, -0.022, 0.19, 0.01, 0.004), 0.05, { bevel: 0.004 }).top().mark(TONE.dark, plate(0.014, -0.019, 0.156, 0.019, 0.006), 0.044, { x: 0.0002, kind: "poly", dirt: 0.4 });
      // The quiver: two brackets, a soft jaw behind, a hood in front into which the heads go, and three arrows.
      for (const y of [0.216, 0.378]) o.slab("steel", TONE.black, plate(y - 0.0095, 0.006, y + 0.0095, 0.03, 0.004), 0.056, { x: -0.052, bevel: 0.003 });
      o.slab("poly", 0x15181a, [[0.196, -0.0165, 0.006], [0.238, -0.0165, 0.006], [0.238, 0.0585, 0.006], [0.196, 0.0585, 0.006]], 0.021, { x: -0.0835, bevel: 0.0052, steps: 2 });
      o.slab("poly", 0x15181a, [[0.35, -0.0195, 0.008], [0.408, -0.0195, 0.008], [0.437, -0.0085, 0.014], [0.437, 0.0505, 0.014], [0.408, 0.0615, 0.008], [0.35, 0.0615, 0.008]], 0.033, { x: -0.0835, bevel: 0.0088, steps: 3, pocket: [{ pts: [[0.362, -0.0075, 0.004], [0.4, -0.0075, 0.004], [0.4, 0.0495, 0.004], [0.362, 0.0495, 0.004]], deep: 0.0016, rim: 0.0016, side: -1, plain: true }] });
      for (const z of [-0.0035, 0.021, 0.0455]) arrow(o, -0.108, 0.432, -0.0835, z, false);
      // From far away their feathers are one red patch.
      if (o.far) o.slab("rubber", FEATHER, plate(-0.1, -0.02, -0.02, 0.064), 0.012, { x: -0.0835 });
      o.stamp("ТЕТЕРЕВ", -0.199, 0.0022, 0.0092, 0.0505, { kind: "poly", hex: 0x1c110a, fat: 0.17 });
    },
  },
  spring: {
    sound: "spring", act: "spring", from: [0.12, 0, -0.04], inside: true,
    draw(o) { o.top().coil(0xb9c5ca, 0.022, 0.148, 0, 0.0155, 0.0036, 9, { x: -0.034 }).lathe("bare", 0x6d7274, [[0, 0.018], [0.0175, 0.018], [0.0175, 0.0235], [0.006, 0.025], [0.006, 0.12], [0, 0.12]], 0, { x: -0.034, seg: 14 }); },
  },
  hook: {
    sound: "click", act: "tap", from: [0, 0, -0.08],
    // Its two claws hold the string. Over it a rail, and on that a small scope.
    draw(o) {
      const t = o.top();
      t.slab("steel", TONE.graphite, both([[-0.034, 0.021, 0.008], [0.004, 0.0335, 0.012], [0.148, 0.0335, 0.006], [0.1615, 0.0305, 0.004]]), 0.0345, { x: -0.0435, bevel: 0.0046, steps: 2, rub: 0.75 });
      for (const s of [-1, 1]) t.slab("steel", TONE.graphite, flip([[0.155, 0.029, 0.002], [0.187, 0.0285, 0.004], [0.1945, 0.0235, 0.004], [0.1935, 0.0135, 0.003], [0.155, 0.0125, 0.002]], s), 0.0305, { x: -0.0435, bevel: 0.0034, rub: 0.8 });
      t.slab("steel", TONE.slate, both([[-0.02, 0.0125, 0.006], [0.01, 0.0215, 0.01], [0.148, 0.0215, 0.005]]), 0.012, { x: -0.0635, bevel: 0.0042 });
      for (const s of [-1, 1]) {
        o.slab("steel", TONE.graphite, [[0.012, -0.0565, 0.004], [0.14, -0.0565, 0.004], [0.14, -0.0305, 0.004], [0.012, -0.0305, 0.004]], 0.0035, { x: s * 0.0335, side: s, bevel: 0.0012, pocket: [[[0.02, -0.0505, 0.002], [0.084, -0.0505, 0.002], [0.084, -0.0365, 0.002], [0.02, -0.0365, 0.002]]] });
        for (const y of [0.1, 0.128]) o.bolt(y, -0.0435, 0.0058, 0.0708, { side: s, high: 0.0012, turn: y * 30 });
      }
      // What he pushes so that it does not go off: a point of red says that it can.
      o.slab("steel", TONE.black, [[-0.018, -0.052, 0.004], [0.012, -0.0585, 0.003], [0.0135, -0.053, 0.002], [-0.012, -0.0435, 0.004]], 0.0095, { x: -0.0385, bevel: 0.0022 }).ball("paint", TONE.red, 0.0225, -0.0605, 0.0035, { x: -0.0305 });
      o.rail("steel", TONE.black, -0.006, 0.148, -0.0685, { wide: 0.024, high: 0.0098, pitch: 0.0152 });
      // A short scope with a wheel above and one at the side.
      const z = -0.1085;
      o.lathe("steel", 0x1f2326, [[0.0155, -0.0565], [0.0155, -0.0605], [0.0205, -0.0605], [0.0205, -0.0285], [0.0148, -0.0185], [0.0148, 0.1015], [0.0238, 0.1335], [0.0242, 0.1655], [0.0207, 0.1655], [0.0206, 0.155]], z, { seg: 22, cut: 0 });
      o.lathe("lens", 0x262c4e, [[0.0207, 0.1555], [0.011, 0.1578], [0, 0.1585]], z, { seg: 18 }).lathe("lens", 0x2c4552, [[0, -0.0575], [0.0156, -0.0565]], z, { seg: 18 }).lathe("rubber", TONE.rubber, [[0.0206, -0.0575], [0.0214, -0.0565], [0.0214, -0.0345], [0.0206, -0.0335]], z, { seg: 20, relief: "flutes" });
      for (const y of [0.0115, 0.0825]) { o.lathe("steel", TONE.slate, [[0.0146, y - 0.0085], [0.0182, y - 0.0085], [0.0182, y + 0.0085], [0.0146, y + 0.0085]], z, { seg: 20 }).slab("steel", TONE.slate, [[y - 0.008, -0.0955], [y + 0.008, -0.0955], [y + 0.0105, -0.0835, 0.002], [y + 0.0105, -0.0715, 0.0015], [y - 0.0105, -0.0715, 0.0015], [y - 0.0105, -0.0835, 0.002]], 0.0265, { bevel: 0.0028 }).bolt(y, -0.0765, 0.0044, 0.0275, { kind: "bare", hex: 0x6d7274, side: -1, high: 0.0024, turn: y * 40 }); }
      for (const [a, b] of [[[0, 0.047, z - 0.0125], [0, 0.047, z - 0.04]], [[-0.0125, 0.047, z], [-0.04, 0.047, z]]]) o.hull("steel", TONE.black, shaft(a, b, [[0.01, 0], [0.01, 0.006], [0.0112, 0.0075, 0.7], [0.0112, 0.0148, 0.7]], 12), { crease: 0.5, wrap: true, bevel: 0.0005, relief: "flutes" });
    },
  },
  bow: {
    sound: "steel", act: "settle", from: [0.11, 0], back: 0.21,
    draw(o) {
      for (const s of [-1, 1]) {
        const q = o.own(s < 0 ? "left" : "right", [0.452, 0, 0], s), t = q.top(), at = (x, y, z) => [-s * x, y, z];
        // Two slim springs of steel, one over the other, and between their ends the wheel.
        const limb = flip([[0.4835, 0.05, 0.002], [0.4815, 0.125, 0.05], [0.4565, 0.222, 0.06], [0.4075, 0.303, 0.03], [0.3975, 0.327, 0.006], [0.3835, 0.3285, 0.005], [0.3775, 0.3165, 0.005], [0.3955, 0.289, 0.03], [0.4435, 0.2135, 0.06], [0.4665, 0.122, 0.05], [0.4675, 0.05, 0.002]], s);
        for (const x of [-0.0475, -0.0185]) t.slab("steel", LIMB, limb, 0.0115, { x, bevel: x < -0.03 ? 0.0026 : 0, rub: 1.1 });
        const wheel = Array.from({ length: 16 }, (_, i) => { const w = (i / 16) * 2 * P, r = 0.0345 + 0.0035 * cos(w - 0.6); return [TIP[0] + 0.004 + cos(w) * r, s * (TIP[1] - 0.006) + s * sin(w) * r]; }), eyes = [0, 1, 2, 3].map((i) => disc(TIP[0] + 0.004 + cos(i * P * 0.5 + 0.5) * 0.0178, s * (TIP[1] - 0.006) + s * sin(i * P * 0.5 + 0.5) * 0.0178, 0.0072, 6));
        for (const x of [-0.0382, -0.0278]) t.slab("steel", 0x3a4045, s > 0 ? wheel : [...wheel].reverse(), 0.0042, { x, side: x < -0.033 ? -1 : 1, bevel: 0.0013, rub: 0.9 }).mark(TONE.dark, eyes[0], 0.0042, { x, one: x < -0.033 ? -1 : 1, kind: "poly" }).mark(TONE.dark, eyes[1], 0.0042, { x, one: x < -0.033 ? -1 : 1, kind: "poly" }).mark(TONE.dark, eyes[2], 0.0042, { x, one: x < -0.033 ? -1 : 1, kind: "poly" }).mark(TONE.dark, eyes[3], 0.0042, { x, one: x < -0.033 ? -1 : 1, kind: "poly" });
        t.slab("steel", TONE.black, (s > 0 ? wheel : [...wheel].reverse()).map(([a, b]) => [TIP[0] + 0.004 + (a - TIP[0] - 0.004) * 0.91, s * (TIP[1] - 0.006) + (b - s * (TIP[1] - 0.006)) * 0.91]), 0.0062, { x: -0.033, bevel: 0, band: 0 });
        // The bolt it turns on.
        q.hull("bare", 0x83888a, shaft(at(TIP[1] + 0.001, TIP[0] + 0.003, -0.0565), at(TIP[1] + 0.001, TIP[0] + 0.003, 0), [[0.006, 0], [0.006, 0.047]], 8), { crease: 0.5, bevel: 0.0006 });
        // Cables that run across below the rail to the other side.
        for (const [z, k] of [[-0.0295, 1], [-0.0365, 0]]) q.wire("cord", 0x26292b, [at(TIP[1] - 0.02, TIP[0] + 0.022 - k * 0.03, z), at(0.16, 0.4215 - k * 0.012, z + 0.012 + k * 0.004), at(0.05, 0.4315 - k * 0.006, -0.0035 + k * 0.004), at(-0.012, 0.436 - k * 0.003, -0.002 + k * 0.004)], 0.0026, 6);
        // Where it is clamped.
        t.slab("steel", TONE.black, flip([[0.491, 0.034, 0.004], [0.4885, 0.0965, 0.008], [0.4625, 0.0965, 0.008], [0.4605, 0.034, 0.004]], s), 0.012, { x: -0.0585, bevel: 0.0036 }).slab("steel", TONE.black, flip([[0.491, 0.034, 0.004], [0.4885, 0.0965, 0.008], [0.4625, 0.0965, 0.008], [0.4605, 0.034, 0.004]], s), 0.012, { x: -0.0075, bevel: 0.0036 });
        for (const b of [0.055, 0.08]) q.hull("bare", 0x777c7f, shaft(at(b, 0.4755, -0.0662), at(b, 0.4755, 0), [[0.0052, 0], [0.006, 0.0008, 0.6], [0.006, 0.003]], 6, b * 20), { crease: 0.4, bevel: 0.0005 });
      }
      // The block in front that holds both of them, with openings in it, and a ring for his foot.
      const t = o.top();
      t.slab("steel", TONE.graphite, both([[0.404, 0.021, 0.004], [0.4185, 0.03, 0.01], [0.4555, 0.0985, 0.01], [0.4955, 0.1015, 0.008], [0.5015, 0.088, 0.01], [0.5045, 0.021, 0.004]]), 0.0285, { x: -0.0045, bevel: 0.0042, steps: 2, hole: [1, -1].map((s) => flip([[0.4425, 0.0345, 0.005], [0.4655, 0.0735, 0.005], [0.4855, 0.0735, 0.006], [0.4885, 0.0345, 0.005]], s)) });
      for (const s of [-1, 1]) t.slab("steel", TONE.graphite, flip([[0.4625, 0.03, 0.003], [0.4945, 0.03, 0.003], [0.493, 0.0955, 0.006], [0.4655, 0.0955, 0.006]], s), 0.052, { x: -0.033, bevel: 0.0042 });
      o.slab("steel", TONE.graphite, [[0.41, -0.0165, 0.003], [0.505, -0.0165, 0.003], [0.505, 0.0235, 0.006], [0.47, 0.0455, 0.014], [0.428, 0.0455, 0.01], [0.41, 0.03, 0.006]], 0.0425, { bevel: 0.0048, steps: 2 });
      for (const x of [-0.011, 0.011]) o.lathe("bare", 0x6d7274, [[0, 0.5105], [0.0045, 0.5105], [0.0056, 0.5095], [0.0056, 0.503]].reverse(), 0.006, { x, seg: 12 });
      const foot = flowing([[-0.03, 0.492, 0.006], [-0.044, 0.515, 0.006], [-0.0545, 0.557, 0.006], [-0.047, 0.592, 0.006], [0, 0.605, 0.006], [0.047, 0.592, 0.006], [0.0545, 0.557, 0.006], [0.044, 0.515, 0.006], [0.03, 0.492, 0.006]], 2);
      o.hull("steel", TONE.slate, band(foot, 0.0165, 0.0095, [0, 0, 1]), { crease: 1, bevel: 0 }).hull("rubber", TONE.rubber, band(foot.slice(6, 11), 0.0205, 0.0145, [0, 0, 1]), { crease: 1, bevel: 0.0015, worn: 0.3 });
    },
  },
  string: {
    sound: "string", act: "pluck", from: [0.06, 0], back: 0.21,
    // Its line follows the tips of the bow and his finger, see cord().
    draw(o) { o.own("cord").wire("cord", 0xa39570, cord(1).map((p) => [...p]), CORD, 6); },
  },
  arrow: {
    sound: "wood", act: "slip", from: [0.12, 0], back: 0.21,
    draw(o) { arrow(o, 0.177, 0.782, 0, LINE); },
  },
};
