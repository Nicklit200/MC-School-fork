// His automatic, part by part: a slim case of black steel, a lid with chipped olive paint and a rail on it, dark oiled wood with slots through which one sees the
// barrel, a stock with an opening in it and cord wound around it, a bent magazine with tape and one painted stripe. Drawn with the brush of gunforge.js.
import { TONE } from "./gunmetal.js";
import { disc, plate, slots, within } from "./gunforge.js";

const AXIS = -0.022, HALF = 0.029;
// A bent magazine: where its middle runs, from its upper end down. long: how long it is, half: half of how wide it is from the front to the back.
const TURN = 1.95, HALFWAY = 0.0435;
export function bent(long, steps = 9) {
  let y = 0.2735, z = 0.074;
  const at = [];
  for (let i = 0; i <= steps; i++) { const w = 0.05 + (TURN * long * i) / steps, d = long / steps; at.push([y, z, w]); y += Math.sin(w + (TURN * d) / 2) * d; z += Math.cos(w + (TURN * d) / 2) * d; }
  return at;
}
// A strip that goes down with it: from and to are parts of its length, a and b how far before the middle it lies.
export const strip = (at, a, b, from = 0, to = 1) => { const n = at.length - 1, l = at.slice(Math.round(from * n), Math.round(to * n) + 1), on = ([y, z, w], k) => [y + Math.cos(w) * k, z - Math.sin(w) * k]; return [...l.map((p) => on(p, b)), ...[...l].reverse().map((p) => on(p, a))]; };
// What lies across its lower end, so far beyond it.
export const foot = (at, a, b, up, low) => { const [y, z, w] = at.at(-1), on = (k, d, r = 0) => [y + Math.cos(w) * k + Math.sin(w) * d, z - Math.sin(w) * k + Math.cos(w) * d, r]; return [on(a, up, 0.003), on(b, up, 0.003), on(b + 0.004, low, 0.005), on(a, low, 0.006)]; };
// Two rounds look out above.
export const loaded = (o) => { for (const z of [0.0705, 0.0865]) o.rod("brass", TONE.brass, 0.246, 0.294, z, 0.0085, { seg: 12 }).lathe("brass", TONE.copper, [[0.0078, 0.293], [0.0068, 0.303], [0.0042, 0.315], [0.0015, 0.321], [0, 0.322]], z, { seg: 12 }); };

export const SMG = {
  body: {
    sound: "steel", from: [0, 0.05],
    // A tray: whatever goes into it can be seen until the lid is on.
    draw(o) {
      o.slab("steel", TONE.graphite, [[-0.1, -0.056, 0.006], [0.376, -0.056, 0.006], [0.376, 0.012], [-0.1, 0.012]], 0.006, { x: 0.0185, bevel: 0.0015, steps: 1, dirt: 0.35 });
      // The case below, with the well for the magazine in front.
      const well = [[-0.112, 0.001, 0.003], [0.3795, 0.001, 0.003], [0.3885, 0.01, 0.006], [0.3865, 0.0475, 0.01], [0.351, 0.0635, 0.008], [0.3475, 0.111, 0.004, 0.002], [0.2135, 0.1165, 0.004, 0.002], [0.2035, 0.0705, 0.012], [-0.088, 0.0685, 0.012], [-0.112, 0.047, 0.01]];
      o.slab("steel", TONE.slate, well, 0.05, { bevel: 0.0055, pocket: [
        { pts: [[0.238, 0.0715, 0.003], [0.329, 0.0685, 0.003], [0.328, 0.0985, 0.003], [0.242, 0.102, 0.003]], deep: 0.003 },
        { pts: [[0.118, 0.019, 0.004], [0.353, 0.019, 0.004], [0.345, 0.043, 0.006], [0.128, 0.043, 0.006]], deep: 0.0024 },
      ] });
      for (let i = 0; i < 4; i++) o.slab("steel", TONE.slate, [[0.2515 + i * 0.0195, 0.074], [0.2585 + i * 0.0195, 0.0737], [0.2595 + i * 0.0195, 0.0965], [0.2525 + i * 0.0195, 0.0968]], 0.0482, { bevel: 0.0018, steps: 1, band: 0 });
      // The wider lip at its lower end, where the magazine finds its way.
      o.slab("steel", TONE.slate, [[0.2125, 0.1075, 0.003], [0.3485, 0.1025, 0.003], [0.3505, 0.1135, 0.004], [0.2145, 0.119, 0.004]], 0.055, { bevel: 0.003, steps: 1 });
      for (const [a, b] of [[-0.11, -0.077], [0.347, 0.383]]) o.slab("steel", TONE.graphite, [[a, -0.0585, 0.006], [b, -0.0585, 0.006], [b, 0.006], [a, 0.006]], 0.043, { bevel: 0.003, steps: 1 });
      // The ring for his finger, the trigger, the grip.
      o.slab("steel", TONE.graphite, [[0.03, 0.064], [0.208, 0.064], [0.2085, 0.107, 0.008], [0.192, 0.1265, 0.014], [0.085, 0.1345, 0.024], [0.046, 0.116, 0.014], [0.03, 0.086]], 0.0165, { bevel: 0.0038, steps: 1, hole: [[[0.056, 0.0735, 0.006], [0.1985, 0.0735, 0.006], [0.1975, 0.104, 0.008], [0.1865, 0.1165, 0.01], [0.0885, 0.1235, 0.02], [0.0605, 0.109, 0.012]]] });
      o.slab("steel", TONE.black, [[0.1015, 0.066], [0.1225, 0.066], [0.1145, 0.0835, 0.018], [0.1225, 0.1105, 0.003], [0.1125, 0.112, 0.003], [0.101, 0.0855, 0.02]], 0.011, { bevel: 0.0024, steps: 1 });
      const grip = [[-0.0545, 0.0625, 0.004], [0.0355, 0.0625, 0.004], [0.0295, 0.0835, 0.016], [0.0215, 0.1065, 0.016], [0.0265, 0.1295, 0.016], [0.0045, 0.1665, 0.02], [0.0005, 0.2135, 0.008], [-0.0835, 0.1985, 0.01], [-0.0605, 0.1485, 0.04], [-0.0475, 0.1085, 0.03], [-0.0685, 0.0755, 0.01]];
      o.slab("poly", TONE.poly, grip, 0.0435, { bevel: 0.0125, steps: 3, pocket: [{ pts: within(grip, 0.0165, 0.094, 0.188), deep: 0.001, rim: 0.0009, hex: TONE.poly, kind: "poly", relief: "stipple", dirt: 0.15 }] });
      o.slab("rubber", TONE.rubber, [[0.003, 0.2045, 0.003], [0.002, 0.2195, 0.005], [-0.0875, 0.2035, 0.006], [-0.0835, 0.1895, 0.003]], 0.0465, { bevel: 0.006 });
      // What says whether it fires: a long lever, a white point and a red one.
      o.slab("steel", TONE.black, [[0.0365, 0.0265, 0.009], [0.061, 0.0265, 0.009], [0.0985, 0.0335, 0.006], [0.1055, 0.0305, 0.003], [0.1075, 0.0425, 0.003], [0.097, 0.0445, 0.006], [0.0595, 0.0455, 0.009], [0.0365, 0.0455, 0.009]], 0.006, { x: -0.0275, bevel: 0.0018, steps: 1 }).bolt(0.0485, 0.036, 0.0065, 0.056, { kind: "bare", hex: 0x6d7274, drive: "slot", turn: 1.1, high: 0.004 });
      o.pin("paint", TONE.chalk, 0.0835, 0.0215, 0.0031, 0.0505, { seg: 10 }).pin("paint", TONE.red, 0.0835, 0.0555, 0.0031, 0.0505, { seg: 10 });
      for (const [y, z] of [[-0.0925, 0.0255], [-0.0175, 0.052], [0.1825, 0.0545]]) o.bolt(y, z, 0.0062, 0.0495, { turn: y * 9 });
      o.stamp("РУБЕЖ 2208", 0.146, 0.0262, 0.0095, 0.0452, { kind: "bare", hex: 0x7b8082, fat: 0.15 });
      o.stamp("РУБЕЖ 2208", 0.33, 0.0262, 0.0095, 0.0452, { side: 1, kind: "bare", hex: 0x7b8082, fat: 0.15 });
    },
  },
  barrel: {
    sound: "steel", from: [0.12, 0],
    draw(o) {
      // Thick where the shot begins, then slim up to the mouth. The thin tube above it leads the gas back.
      o.lathe("steel", TONE.graphite, [[0, 0.335], [0.0185, 0.335], [0.0185, 0.392], [0.0145, 0.402], [0.0135, 0.64], [0.0135, 0.742], [0, 0.742]], AXIS, { seg: 20 });
      o.lathe("steel", TONE.slate, [[0, 0.386], [0.0088, 0.386], [0.0088, 0.618], [0.0105, 0.622], [0.0105, 0.634], [0, 0.634]], AXIS - 0.0285, { seg: 14 });
      // The block that holds both, and the front sight on it between two ears.
      o.slab("steel", TONE.black, [[0.634, -0.0605, 0.003], [0.6615, -0.0605, 0.003], [0.6695, -0.0445, 0.006], [0.6695, -0.0055, 0.006], [0.6405, -0.0055, 0.006], [0.634, -0.0135, 0.004]], 0.0315, { bevel: 0.0055, steps: 2, pocket: [{ pts: [[0.6425, -0.0515, 0.002], [0.6575, -0.0515, 0.002], [0.6605, -0.0435, 0.002], [0.6425, -0.0435, 0.002]], deep: 0.002 }] }).bolt(0.6525, -0.0155, 0.0042, 0.0315, { high: 0.0008, turn: 0.2 });
      for (const s of [-1, 1]) o.slab("steel", TONE.black, [[0.6365, -0.0605], [0.6405, -0.0825, 0.003], [0.6465, -0.0935, 0.003], [0.6535, -0.0935, 0.003], [0.6575, -0.0825, 0.003], [0.6615, -0.0605]], 0.0034, { x: s * 0.0098, bevel: 0.0011, steps: 1, band: 0 });
      o.slab("bare", 0x5d6264, [[0.6465, -0.0605], [0.6472, -0.0865, 0.0006], [0.6512, -0.0865, 0.0006], [0.6525, -0.0605]], 0.0044, { bevel: 0.0008, steps: 1, band: 0 });
      // The brake at its mouth: slanted slots through which the gas goes out at the sides.
      o.lathe("steel", TONE.black, [[0, 0.727], [0.0195, 0.727], [0.0195, 0.743], [0.0165, 0.746], [0, 0.746]], AXIS, { seg: 20, relief: "flutes" });
      o.slab("steel", TONE.graphite, [[0.744, AXIS - 0.0205, 0.002], [0.8065, AXIS - 0.0205, 0.004], [0.812, AXIS - 0.013, 0.004], [0.812, AXIS + 0.013, 0.004], [0.8065, AXIS + 0.0205, 0.004], [0.744, AXIS + 0.0205, 0.002]], 0.041, { bevel: 0.0095, steps: 2, soot: [0.75, 0.812, 0.55], hole: slots(3, 0.7545, 0.0166, AXIS - 0.0072, AXIS + 0.0072, 0.0078, 0.0045, 0.002) });
      o.lathe("bare", 0x5d6264, [[0.0105, 0.811], [0.0105, 0.8135], [0.0135, 0.8135], [0.0135, 0.811]], AXIS, { seg: 16, soot: [0.8, 0.812, 0.4] }).bore(0.8128, AXIS, 0.0106);
    },
  },
  spring: {
    sound: "spring", act: "spring", from: [0.05, -0.08, -0.05],
    draw(o) { o.coil(0xb9c5ca, -0.07, 0.132, -0.027, 0.0125, 0.0028, 13, { x: -0.002 }).lathe("bare", 0x6d7274, [[0, -0.0745], [0.0165, -0.0745], [0.0165, -0.0655], [0.0072, -0.0635], [0.0072, 0.09], [0, 0.09]], -0.027, { x: -0.002, seg: 14 }); },
  },
  bolt: {
    sound: "bolt", act: "rack", from: [0.05, -0.08, -0.05], back: 0.1,
    draw(o) {
      o.slab("bare", 0x83888a, [[0.13, -0.0515, 0.004], [0.322, -0.0515, 0.004], [0.339, -0.0435, 0.006], [0.339, -0.0135, 0.006], [0.322, -0.0045, 0.004], [0.222, -0.0045, 0.003], [0.213, -0.0095, 0.003], [0.13, -0.0095, 0.004]], 0.0345, { x: -0.004, bevel: 0.0042, pocket: [{ pts: [[0.2465, -0.0425, 0.003], [0.3165, -0.0425, 0.003], [0.3165, -0.0305, 0.003], [0.2465, -0.0305, 0.003]], deep: 0.0035, side: -1 }, ...slots(4, 0.1425, 0.0125, -0.0425, -0.0195, 0.0055, 0.006).map((pts) => ({ pts, deep: 0.0025, rim: 0.001, side: -1 }))] });
      o.stamp("30", 0.2545, -0.0215, 0.0085, 0.0345, { x: -0.004, kind: "steel", hex: TONE.dark });
      // The handle that will look out of the lid.
      o.pin("steel", TONE.graphite, 0.206, -0.029, 0.0072, 0.03, { x: -0.034 }).pin("steel", TONE.graphite, 0.206, -0.029, 0.0112, 0.0235, { x: -0.0565, relief: "knurl", seg: 16 });
    },
  },
  cover: {
    sound: "lid", act: "press", from: [0, 0, -0.1],
    draw(o) {
      // A folded sheet: two sides with long ribs pressed into them, the roof, the back. In his right side is the window of the bolt.
      const side = [[-0.1165, 0.0035, 0.002], [-0.1165, -0.034, 0.02], [-0.0875, -0.0625, 0.014, 0.009], [0.3665, -0.0625, 0.004, 0.003], [0.3855, -0.0475, 0.006], [0.3855, 0.0035, 0.002]], window = [[0.0895, -0.0465, 0.005], [0.2335, -0.0465, 0.005], [0.2335, -0.0125, 0.005], [0.0895, -0.0125, 0.005]];
      const ribs = [...[[-0.0815, 0.0655], [0.2585, 0.3625]].flatMap(([a, b]) => [-0.0455, -0.0295, -0.0135].map((z) => ({ pts: [[a, z - 0.0032, 0.003], [b - (z < -0.04 ? 0.006 : 0), z - 0.0032, 0.003], [b, z + 0.0032, 0.003], [a, z + 0.0032, 0.003]], deep: 0.0022, rim: 0.0012, plain: true })))];
      o.slab("paint", TONE.moss, side, 0.0068, { x: 0.0034 - HALF, bevel: 0.0046, steps: 2, hole: [window], pocket: ribs.map((q) => ({ ...q, side: -1 })) });
      o.slab("paint", TONE.moss, side, 0.0068, { x: HALF - 0.0034, bevel: 0.0046, steps: 2, pocket: [...ribs, { pts: [[0.0935, -0.0435, 0.003], [0.2295, -0.0435, 0.003], [0.2295, -0.0155, 0.003], [0.0935, -0.0155, 0.003]], deep: 0.0016 }].map((q) => ({ ...q, side: 1 })) });
      const roof = (w, z) => [[-HALF + 0.0015, -0.0605], [-w, z], [w, z], [HALF - 0.0015, -0.0605], [HALF - 0.0015, -0.054], [-HALF + 0.0015, -0.054]];
      o.bar("paint", TONE.moss, [[-0.0905, roof(0.017, -0.0655)], [-0.0725, roof(0.0175, -0.0715)], [0.3655, roof(0.0175, -0.0715)]], { bevel: 0.0018 });
      o.slab("paint", TONE.moss, [[-0.1155, 0.002], [-0.1155, -0.034, 0.018], [-0.0875, -0.0615, 0.012], [-0.0785, -0.0615], [-0.0785, 0.002]], 0.046, { bevel: 0.002, steps: 1 }).slab("paint", TONE.moss, [[0.3625, -0.0625], [0.3835, -0.0465, 0.004], [0.3835, -0.041], [0.3625, -0.041]], 0.046, { bevel: 0.002, steps: 1, band: 0 });
      o.bolt(-0.0995, -0.0095, 0.0056, 0.0572, { turn: 0.9, drive: "slot" });
      // The rail over all of it, and behind on it a sight to look through.
      o.rail("steel", TONE.black, 0.0025, 0.352, -0.0705, { wide: 0.031, high: 0.0122, pitch: 0.0196 });
      o.slab("steel", TONE.black, [[-0.0005, -0.0765], [-0.0005, -0.0865, 0.002], [0.0265, -0.0865, 0.002], [0.0265, -0.0765]], 0.0335, { bevel: 0.002, steps: 1 });
      o.bar("steel", TONE.black, 0.0065, 0.0145, [[-0.0125, -0.0855], [-0.0125, -0.1005], [-0.0065, -0.1085], [0.0065, -0.1085], [0.0125, -0.1005], [0.0125, -0.0855], [0.0045, -0.0855], [0.0045, -0.0985], [-0.0045, -0.0985], [-0.0045, -0.0855]], { bevel: 0.0012 }).bolt(0.0195, -0.0815, 0.0036, 0.0335, { high: 0.0008 });
    },
  },
  fore: {
    sound: "wood", act: "settle", from: [0.16, 0],
    draw(o) {
      // Wood below and at the sides with slots that go through, a sheet of steel with round holes over the hot tube.
      o.slab("oiled", TONE.smoked, [[0.394, -0.0325, 0.003, 0.005], [0.5775, -0.0325, 0.003, 0.008], [0.5845, -0.022, 0.008], [0.5785, 0.0215, 0.02], [0.5485, 0.0355, 0.03], [0.394, 0.0445, 0.006]], 0.0565, { bevel: 0.0145, steps: 3, hole: slots(5, 0.4165, 0.0295, -0.0225, 0.0135, 0.0125, 0.0105, 0.004) });
      o.slab("steel", TONE.black, [[0.395, -0.0305, 0, 0.003], [0.398, -0.0605, 0.006, 0.006], [0.5675, -0.0585, 0.01, 0.006], [0.5765, -0.0305, 0, 0.002]], 0.0395, { bevel: 0.0085, hole: Array.from({ length: 6 }, (_, i) => disc(0.4205 + i * 0.0265, -0.0442, 0.0062, 12)) });
      o.slab("steel", TONE.graphite, [[0.3865, -0.0615, 0.004], [0.3985, -0.0615, 0.004], [0.3985, 0.0475, 0.006], [0.3865, 0.0475, 0.006]], 0.0595, { bevel: 0.0035 }).slab("steel", TONE.graphite, [[0.5725, -0.0585, 0.005], [0.5875, -0.0545, 0.006], [0.5915, -0.0125, 0.01], [0.5855, 0.0235, 0.012], [0.5725, 0.0285, 0.006]], 0.0475, { bevel: 0.0045 });
      o.bolt(0.5805, -0.0275, 0.0048, 0.0465, { turn: 0.5 });
      // A rail below for the other hand or for a light.
      o.rail("steel", TONE.black, 0.4285, 0.5335, 0.0395, { under: true, wide: 0.0285, high: 0.0115, pitch: 0.0196 });
    },
  },
  stock: {
    sound: "wood", act: "settle", from: [-0.12, 0],
    draw(o) {
      // One can look through it: that saves weight, and something can be tied to it.
      const wood = [[-0.108, -0.0455, 0.006], [-0.436, -0.0335, 0.006], [-0.4475, 0.1205, 0.012], [-0.3985, 0.1215, 0.02], [-0.2885, 0.0755, 0.06], [-0.1755, 0.0535, 0.05], [-0.108, 0.0495, 0.006]], open = [[-0.1985, 0.0015, 0.012], [-0.3995, 0.0105, 0.012], [-0.4045, 0.0805, 0.014], [-0.3915, 0.0815, 0.014], [-0.2925, 0.0405, 0.05], [-0.2045, 0.0235, 0.014]];
      o.slab("oiled", TONE.smoked, wood, 0.0415, { bevel: 0.0125, steps: 3, hole: [open] });
      o.slab("steel", TONE.graphite, [[-0.4325, -0.0365, 0.004], [-0.4425, -0.0365, 0.004], [-0.4535, 0.1245, 0.004], [-0.4435, 0.1245, 0.004]], 0.0445, { bevel: 0.003, steps: 1 });
      o.slab("rubber", TONE.rubber, [[-0.4405, -0.0375, 0.006], [-0.4605, -0.0345, 0.01], [-0.4665, 0.0445, 0.06], [-0.4735, 0.1215, 0.01], [-0.4515, 0.1255, 0.006]], 0.0455, { bevel: 0.0075, relief: "ribs", down: true });
      // Cord where his cheek lies: turn beside turn, and the end of it pulled through.
      o.slab("cord", TONE.cord, [[-0.2555, -0.0455, 0.004], [-0.3715, -0.0415, 0.004], [-0.3725, 0.0135, 0.004], [-0.2565, 0.0085, 0.004]], 0.0475, { bevel: 0.0165, steps: 3 });
      for (const [s, a] of [[-1, 0], [1, 0.006]]) o.wire("cord", TONE.cord, [[s * 0.0215, -0.258, -0.012], [s * 0.0245, -0.2505, -0.0085 + a], [s * 0.0238, -0.2455, 0.0015 + a], [s * 0.0225, -0.2475, 0.0125 + a], [s * 0.0222, -0.243, 0.0225 + a]], 0.0031, 6);
      // The joint in front, held by two screws.
      o.slab("steel", TONE.graphite, [[-0.1365, -0.0525, 0.006], [-0.0955, -0.0575, 0.005], [-0.0955, 0.0595, 0.005], [-0.1365, 0.0565, 0.006]], 0.0535, { bevel: 0.0045, pocket: [{ pts: [[-0.1275, -0.0235, 0.004], [-0.1045, -0.0235, 0.004], [-0.1045, 0.0265, 0.004], [-0.1275, 0.0265, 0.004]], deep: 0.0035 }] });
      for (const z of [-0.0375, 0.0425]) o.bolt(-0.116, z, 0.0066, 0.053, { turn: z * 20 });
      o.stamp("ДОМОЙ", -0.2385, 0.0365, 0.0115, 0.0416, { kind: "bare", hex: 0x8a6a48, fat: 0.12 });
    },
  },
  mag: {
    sound: "mag", act: "slam", from: [-0.03, 0.15],
    draw(o) { loaded(o); bentMag(o, 0.262); },
  },
};
// The same magazine in another length, see gunextras.js.
export function bentMag(o, long) {
  const at = bent(long, long > 0.3 ? 13 : 9), lines = [-0.0225, -0.0005, 0.0215].map((c) => ({ pts: strip(at, c - 0.0036, c + 0.0036, 0.2, long > 0.3 ? 0.66 : 0.62), deep: 0.0026, rim: 0.0014, plain: true }));
  o.slab("steel", TONE.graphite, strip(at, -HALFWAY, HALFWAY), 0.0355, { bevel: 0.0055, pocket: lines });
  // A painted stripe, so that he knows in the dark which one is full, and tape to pull it out by.
  o.slab("paint", TONE.ochre, strip(at, -HALFWAY - 0.0006, HALFWAY + 0.0006, 0.68, 0.79), 0.0368, { bevel: 0.0058, band: 0.004 });
  o.slab("tape", TONE.tape, strip(at, -HALFWAY - 0.0016, HALFWAY + 0.0016, 0.79, 1), 0.0395, { bevel: 0.0085, steps: 3 });
  o.slab("poly", TONE.poly, foot(at, -HALFWAY - 0.004, HALFWAY + 0.004, -0.004, 0.0125), 0.0455, { bevel: 0.0055, steps: 2 });
}
