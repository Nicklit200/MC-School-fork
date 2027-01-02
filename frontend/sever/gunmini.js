// The heaviest thing he has: six barrels that turn, a motor, a belt of brass that runs up out of a green box. One holds it by a bar behind and by a handle above. Somebody has built it out of
// what was once bolted to a helicopter, so there are screws, plates and a board with a small green light on it. Drawn with the brush of gunforge.js, in our own measure, around the middle of its barrels.
import { TONE } from "./gunmetal.js";
import { disc, flowing, plate, shaft, slots } from "./gunforge.js";

const { PI: P, abs, cos, max, min, sin } = Math;
const CASE = 0x23282b, PAINT = 0x3a4027, BARREL = 0x262c31, ROUND = 0.066, SIX = Array.from({ length: 6 }, (_, i) => (i / 6) * 2 * P + P / 6);
// A plate that hugs all six barrels: round where they are, drawn in between them.
const flower = (far, r, n = 18) => Array.from({ length: n }, (_, i) => { const w = (i / n) * 2 * P, near = SIX.map((a) => abs(((w - a + 3 * P) % (2 * P)) - P)).reduce((a, b) => min(a, b)), k = far + r * max(0, cos(min(P / 2, near * 2.9))) ** 0.7; return [cos(w) * k, sin(w) * k]; });
const tube = (pts, r, seg = 10) => pts.map((p, i) => { const a = pts[max(0, i - 1)], b = pts[min(pts.length - 1, i + 1)]; return shaft(p, p.map((v, c) => v + b[c] - a[c]), [[typeof r === "function" ? r(i / (pts.length - 1)) : r, 0]], seg)[0]; });
// Around the barrels at so many places, so far out.
const wreath = (n, far, from = 0) => Array.from({ length: n }, (_, i) => { const a = from + (i / n) * 2 * P; return [cos(a) * far, sin(a) * far]; });

export const MINIGUN = {
  body: {
    sound: "steel", from: [-0.04, 0.03],
    // An open case with a grip at its end.
    draw(o) {
      // The far wall, with ribs and a row of slots, and around it the frame.
      o.slab("steel", CASE, [[-0.235, -0.1], [0.155, -0.1], [0.155, 0.1], [-0.235, 0.1]], 0.016, { x: 0.083, side: 1, bevel: 0.002, dirt: 0.2, pocket: [...[[[-0.2, -0.07, 0.008], [-0.02, -0.07, 0.008], [-0.02, 0.02, 0.008], [-0.2, 0.02, 0.008]], [[0.01, -0.07, 0.008], [0.125, -0.07, 0.008], [0.125, 0.07, 0.008], [0.01, 0.07, 0.008]]].map((pts) => ({ pts, side: 1 })) ] });
      for (const pts of slots(6, -0.196, 0.029, 0.036, 0.074, 0.013)) o.mark(TONE.dark, pts, 0.016, { x: 0.083, kind: "poly", one: 1, dirt: 0.6 });
      const line = [[-0.252, -0.07, 0.014], [-0.214, -0.114, 0.014], [0.126, -0.1175, 0.02], [0.168, -0.104, 0.008], [0.168, 0.104, 0.008], [0.126, 0.1175, 0.02], [-0.214, 0.114, 0.014], [-0.252, 0.07, 0.014]], open = [[-0.2275, -0.058, 0.014], [-0.1995, -0.0885, 0.014], [0.12, -0.0915, 0.01], [0.14, -0.084, 0.006], [0.14, 0.084, 0.006], [0.12, 0.0915, 0.01], [-0.1995, 0.0885, 0.014], [-0.2275, 0.058, 0.014]];
      o.slab("steel", CASE, line, 0.186, { bevel: 0.0092, steps: 2, hole: [open] });
      for (const y of [-0.155, -0.075, 0.005, 0.085]) for (const s of [-1, 1]) o.slab("steel", TONE.black, s < 0 ? plate(y - 0.011, -0.1225, y + 0.011, -0.108, 0.003) : plate(y - 0.011, 0.108, y + 0.011, 0.1225, 0.003), 0.15, { bevel: 0, rub: 1.6 });
      // The round neck in front in which the barrels turn, and a ring of screws on it.
      o.lathe("steel", CASE, [[0.09, 0.158], [0.1185, 0.16], [0.1185, 0.179], [0.1125, 0.182], [0.1125, 0.2], [0.03, 0.203]], 0, { seg: 24 });
      for (const [x, z] of wreath(9, 0.1075, 0.26)) o.hull("bare", 0x5d6264, shaft([x, 0.2005, z], [x, 0.3, z], [[0.0064, 0], [0.006, 0.005, 0.7]], 6, x * 90), { crease: 0.4, bevel: 0 });
      // What drives the belt lies on top of it, at the other side: a can with fins, its cable goes into the case.
      o.lathe("steel", 0x2f363a, [[0, -0.205], [0.034, -0.205], [0.0425, -0.197], [0.0425, -0.178]], -0.1245, { x: 0.042, seg: 14 }).lathe("steel", TONE.black, [[0.0418, -0.178], [0.0418, -0.06]], -0.1245, { x: 0.042, seg: 14, relief: "ribs" }).lathe("steel", 0x2f363a, [[0.0425, -0.06], [0.0425, -0.03], [0.032, -0.018], [0, -0.016]], -0.1245, { x: 0.042, seg: 14 });
      // Below it an arm that reaches forward, for a light.
      o.slab("steel", TONE.black, [[0.112, 0.11, 0.004], [0.244, 0.1085, 0.004], [0.244, 0.1185, 0.003], [0.112, 0.1235, 0.004]], 0.034, { bevel: 0.0032 }).rail("steel", TONE.black, 0.138, 0.243, 0.1165, { under: true, wide: 0.0335, high: 0.0135, pitch: 0.0215 });
      // The bar he holds it by: rubber with places for his fingers, two arms of steel, and the red button under his thumb.
      for (const s of [-1, 1]) o.slab("steel", TONE.graphite, [[-0.244, s * 0.071, 0.004], [-0.36, s * 0.0925, 0.012], [-0.392, s * 0.0925, 0.014], [-0.392, s * 0.0745, 0.008], [-0.3555, s * 0.0735, 0.01], [-0.244, s * 0.0495, 0.004]], 0.03, { bevel: 0.0062, steps: 2 });
      o.hull("rubber", TONE.rubber, Array.from({ length: 17 }, (_, i) => { const u = i / 16, z = -0.0765 + 0.153 * u, k = 1 + 0.085 * cos(u * 8 * P), y = -0.3715 + 0.004 * sin(u * P); return Array.from({ length: 10 }, (_, j) => { const w = (j / 10) * 2 * P; return [sin(w) * 0.0165 * k, y + cos(w) * 0.0195 * k, z]; }); }), { bevel: 0.002, worn: 0.3, crease: 0.9 });
      o.slab("steel", TONE.black, [[-0.386, -0.0905, 0.003], [-0.354, -0.0905, 0.003], [-0.357, -0.1035, 0.004], [-0.383, -0.1035, 0.004]], 0.026, { bevel: 0.0034 }).hull("paint", TONE.red, shaft([0, -0.37, -0.102], [0, -0.37, -0.12], [[0.0092, 0], [0.0092, 0.0068, 0.4], [0.0074, 0.0088, 0.6]], 16), { crease: 0.5, bevel: 0.0006 });
      // Its cable, in a sleeve of rings, goes back into the case behind.
      const hose = flowing([[0.042, -0.2, -0.1245], [0.05, -0.234, -0.1235], [0.056, -0.2605, -0.104], [0.058, -0.267, -0.066], [0.058, -0.248, -0.036]], 3);
      o.hull("rubber", TONE.rubber, tube(hose, 0.0106, 7), { crease: 0.9, bevel: 0, relief: "ribs", wrap: true });
    },
  },
  motor: {
    sound: "steel", act: "hum", from: [0, -0.05, -0.12], inside: true,
    draw(o) {
      // A can of steel with fins, between them the copper of its coil.
      o.lathe("steel", 0x2f3a40, [[0, -0.212], [0.046, -0.212], [0.0635, -0.203], [0.0705, -0.19], [0.0705, -0.156], [0.0645, -0.151], [0.0645, -0.088], [0.0705, -0.084], [0.0705, -0.052], [0.0625, -0.04], [0, -0.038]], 0, { seg: 30 });
      for (let i = 0; i < 6; i++) o.lathe("brass", i % 2 ? TONE.copper : 0x9a5a30, [[0.0645, -0.15 + i * 0.0102], [0.0702, -0.1475 + i * 0.0102], [0.0702, -0.1425 + i * 0.0102], [0.0645, -0.14 + i * 0.0102]], 0, { seg: 26 });
      for (const [x, z] of wreath(18, 0.0712)) o.rod("steel", 0x2f3a40, -0.187, -0.159, z, 0.0032, { x, seg: 6 }).rod("steel", 0x2f3a40, -0.081, -0.055, z, 0.0032, { x, seg: 6 });
      o.rod("bare", 0x83888a, -0.042, 0.03, 0, 0.0125, { seg: 18 }).lathe("brass", TONE.brass, [[0.0125, -0.036], [0.029, -0.036], [0.031, -0.034], [0.031, -0.027], [0.029, -0.025], [0.0125, -0.025]], 0, { seg: 24 });
      o.slab("poly", TONE.poly, plate(-0.202, -0.026, -0.164, 0.026, 0.006), 0.02, { x: -0.066, bevel: 0.004 }).pin("paint", TONE.red, -0.183, -0.011, 0.0058, 0.008, { x: -0.078 }).pin("paint", TONE.ochre, -0.183, 0.011, 0.0058, 0.008, { x: -0.078 });
    },
  },
  spring: {
    sound: "spring", act: "spring", from: [0.03, -0.05, -0.12], inside: true,
    draw(o) { o.coil(0xb9c5ca, -0.022, 0.066, 0, 0.0405, 0.0062, 5); },
  },
  bolt: {
    sound: "bolt", act: "settle", from: [0.02, -0.05, -0.12], inside: true,
    // A wheel with six seats, one for every barrel.
    draw(o) {
      o.lathe("bare", 0x777c7f, [[0, 0.062], [0.049, 0.062], [0.053, 0.066], [0.053, 0.078], [0.0755, 0.08], [0.0815, 0.085], [0.0815, 0.1], [0.07, 0.104], [0.07, 0.114], [0.0815, 0.118], [0.0815, 0.13], [0.077, 0.1345], [0, 0.1345]], 0, { seg: 34 });
      for (const a of SIX) { const x = cos(a) * 0.054, z = sin(a) * 0.054; o.lathe("steel", TONE.graphite, [[0.014, 0.1348], [0.0195, 0.1348], [0.0195, 0.1372], [0.014, 0.1372]], z, { x, seg: 16 }).bore(0.1364, z, 0.0145, x); }
      o.lathe("steel", TONE.graphite, [[0, 0.142], [0.016, 0.142], [0.0185, 0.1395], [0.0185, 0.134]].reverse(), 0, { seg: 20 });
    },
  },
  chip: {
    sound: "click", act: "light", from: [0, 0, -0.1],
    draw(o, whole) {
      const x = -0.083;
      o.own("lamp", [-0.136, 0.034, x - 0.013]).ball("glow", 0x8dff9a, -0.136, 0.034, 0.0085, { x: x - 0.0085 });
      // Under the lid nobody sees anything of it but its lamp.
      if (whole) return;
      o.slab("poly", 0x143a2a, [[-0.196, -0.076, 0.006], [-0.03, -0.076, 0.006], [-0.03, 0.03, 0.004], [-0.056, 0.05, 0.004], [-0.056, 0.076, 0.006], [-0.196, 0.076, 0.006], [-0.215, 0.05, 0.006], [-0.215, -0.05, 0.006]], 0.006, { x, bevel: 0.0012, steps: 1 });
      o.slab("poly", 0x121516, plate(-0.184, -0.054, -0.114, 0, 0.002), 0.01, { x: x - 0.0075, bevel: 0.0014 }).slab("poly", 0x121516, plate(-0.096, -0.058, -0.05, -0.032, 0.002), 0.008, { x: x - 0.0065, bevel: 0.0012 }).slab("bare", 0x8d9294, plate(-0.092, -0.016, -0.066, 0.034, 0.006), 0.014, { x: x - 0.0095, bevel: 0.0026 });
      for (let i = 0; i < 6; i++) for (const z of [-0.0585, 0.0005]) o.slab("bare", 0xa9adac, plate(-0.181 + i * 0.0118, z, -0.1765 + i * 0.0118, z + 0.0045), 0.0022, { x: x - 0.0045, bevel: 0.0004, band: 0 });
      for (let i = 0; i < 7; i++) o.slab("brass", TONE.brass, plate(-0.19 + i * 0.0186, 0.0615, -0.181 + i * 0.0186, 0.0735), 0.0072, { x, bevel: 0.0004, steps: 1, band: 0 });
      for (let i = 0; i < 6; i++) o.line(0x2f7a55, [-0.174 + i * 0.012, 0.007], [-0.186 + i * 0.0186, 0.056], 0.002, 0.006, { x, kind: "paint" }).line(0x2f7a55, [-0.106, -0.05 + i * 0.008], [-0.096, -0.05 + i * 0.0035], 0.0016, 0.006, { x, kind: "paint" });
      for (const [a, b] of [[-0.205, -0.03], [-0.04, -0.068], [-0.04, 0.02], [-0.205, 0.03]]) o.slab("bare", 0x8d9294, disc(a, b, 0.0046, 8), 0.0075, { x, side: -1, bevel: 0.0008, band: 0 });
    },
  },
  handle: {
    sound: "lid", act: "press", from: [0, 0, -0.12],
    // The lid with the handle to carry it. Through a small hole in it the lamp can be seen.
    draw(o) {
      const x = -0.1035, line = [[-0.254, -0.071, 0.014], [-0.215, -0.1165, 0.014], [0.126, -0.12, 0.02], [0.166, -0.106, 0.008], [0.166, 0.03, 0.008], [0.126, 0.052, 0.01], [-0.006, 0.052, 0.01], [-0.022, 0.07, 0.008], [-0.022, 0.1185, 0.006], [-0.215, 0.1165, 0.014], [-0.254, 0.071, 0.014]];
      o.slab("paint", PAINT, line, 0.0215, { x, side: -1, bevel: 0.0054, steps: 1, hole: [disc(-0.136, 0.034, 0.0135, 9), ...slots(5, -0.04, 0.0265, -0.074, -0.014, 0.0125, 0.008, 0.004)], pocket: [{ pts: [[-0.226, -0.0565, 0.008], [-0.2, -0.084, 0.008], [-0.062, -0.084, 0.008], [-0.066, 0.006, 0.008], [-0.226, 0.006, 0.008]], deep: 0.0026, rim: 0.0024, side: -1 }] });
      o.hull("steel", TONE.black, shaft([x - 0.0125, -0.136, 0.034], [x + 0.1, -0.136, 0.034], [[0.0138, 0.003], [0.0138, 0], [0.0195, 0, 0.7], [0.0205, 0.0012, 0.8], [0.0205, 0.0032]], 20), { open: true, crease: 0.5 });
      o.stamp("МОЛОТИЛКА", -0.212, -0.0505, 0.0162, 0.0166, { x, kind: "paint", hex: 0x8a8262, fat: 0.17 });
      // Yellow and black, most of it rubbed off. From far away it is one yellow stroke.
      if (o.far) o.mark(TONE.ochre, plate(-0.214, 0.083, -0.04, 0.099), 0.0215, { x, kind: "paint", one: -1 });
      for (let i = 0; i < 9; i++) o.mark(i % 2 ? 0x15181a : TONE.ochre, [[-0.214 + i * 0.0205, 0.084], [-0.1935 + i * 0.0205, 0.084], [-0.2035 + i * 0.0205, 0.0985], [-0.224 + i * 0.0205, 0.0985]], 0.0215, { x, kind: "paint", one: -1 });
      for (const [a, b] of [[-0.236, -0.064], [-0.206, -0.103], [0.146, -0.1], [0.15, 0.02], [-0.036, 0.105], [-0.236, 0.064]]) o.bolt(a, b, 0.0066, 0.0215, { x, side: -1, turn: a * 40, high: 0.0024, kind: "bare", hex: 0x5d6264 });
      // The handle: a bent tube, and rubber where his other hand lies.
      const arch = flowing([[-0.099, -0.158, -0.094], [-0.098, -0.155, -0.13], [-0.078, -0.146, -0.178], [-0.061, -0.118, -0.207], [-0.06, -0.04, -0.2095], [-0.061, 0.038, -0.207], [-0.078, 0.066, -0.178], [-0.098, 0.075, -0.13], [-0.099, 0.078, -0.094]], 2);
      o.hull("steel", TONE.graphite, tube(arch, 0.0098, 7), { crease: 0.9, bevel: 0 });
      for (const y of [-0.158, 0.078]) o.slab("steel", TONE.graphite, plate(y - 0.017, -0.112, y + 0.017, -0.079, 0.006), 0.0175, { x: -0.1185, bevel: 0.0042 }).bolt(y, -0.0865, 0.0062, 0.0175, { x: -0.1185, side: -1, high: 0.002, turn: y * 9 });
      o.hull("rubber", TONE.rubber, Array.from({ length: 17 }, (_, i) => { const u = i / 16, y = -0.108 + 0.136 * u, k = 1 + 0.08 * cos(u * 8 * P); return Array.from({ length: 8 }, (_, j) => { const w = (j / 8) * 2 * P; return [-0.0603 + sin(w) * 0.0158 * k, y, -0.2085 + cos(w) * 0.0168 * k]; }); }), { bevel: 0.002, worn: 0.3, crease: 0.9 });
    },
  },
  barrels: {
    sound: "steel", act: "roll", from: [0.16, 0],
    draw(o) {
      const q = o.own("spin", [0.5, 0, 0]);
      for (const a of SIX) {
        const x = cos(a) * ROUND, z = sin(a) * ROUND;
        // Thick behind, slim to the mouth, and there a slotted end, black from fire.
        q.lathe("steel", BARREL, [[0.0222, 0.19], [0.0222, 0.3], [0.0172, 0.345], [0.0162, 0.87]], z, { x, seg: 10, soot: [0.74, 0.94, 0.5] }).lathe("steel", TONE.black, [[0.0188, 0.868], [0.0192, 0.934], [0.0112, 0.938]], z, { x, seg: 10, relief: "flutes", soot: [0.84, 0.94, 0.6] }).bore(0.9372, z, 0.0112, x);
      }
      // What holds them together: behind, in the middle, and a shaft between them.
      q.lathe("steel", TONE.graphite, [[0.07, 0.205], [0.0965, 0.205], [0.0965, 0.231], [0.02, 0.231]], 0, { seg: 24, cut: 0.003 }).bar("steel", TONE.graphite, 0.53, 0.566, flower(0.0655, 0.0275), { bevel: 0.0036 }).lathe("steel", TONE.black, [[0.0145, 0.23], [0.0145, 0.87]], 0, { seg: 7 });
      for (const [x, z] of wreath(6, 0.0632, 0)) q.hull("bare", 0x6d7274, shaft([x, 0.5245, z], [x, 0.6, z], [[0.0074, 0, 0.5], [0.0074, 0.047, 0.5]], 6, x * 40), { crease: 0.4, bevel: 0 });
    },
  },
  ring: {
    sound: "steel", act: "turn", from: [0.14, 0], lie: "round", turn: 1.05, pivot: [0.835, 0, 0],
    draw(o) {
      const q = o.own("spin", [0.835, 0, 0]);
      q.lathe("steel", TONE.graphite, [[0.0905, 0.814], [0.101, 0.814], [0.101, 0.856], [0.0905, 0.856], [0.0905, 0.814]], 0, { seg: 28, cut: 0, soot: [0.79, 0.88, 0.3] }).bar("steel", TONE.graphite, 0.823, 0.847, flower(0.0625, 0.0285), { bevel: 0.003 });
      // Six seats, one for every barrel.
      for (const a of SIX) q.bore(0.8472, sin(a) * ROUND, 0.0205, cos(a) * ROUND);
      q.lathe("paint", TONE.ochre, [[0.1016, 0.829], [0.1016, 0.8406]], 0, { seg: 28 });
    },
  },
  box: {
    sound: "box", act: "slam", from: [-0.02, 0.15],
    // A green box with the belt that runs up into the case.
    draw(o) {
      const b = (a, c, d, e, r) => [[a, c, r], [d, c, r], [d, e, r], [a, e, r]];
      o.slab("paint", PAINT, b(-0.184, 0.143, 0.1, 0.34, 0.012), 0.15, { bevel: 0.0085, steps: 2, pocket: [{ pts: b(-0.166, 0.188, 0.082, 0.322, 0.01), deep: 0.0032, rim: 0.0032, plain: true }] });
      o.slab("paint", 0x313721, b(-0.19, 0.1305, 0.106, 0.166, 0.008), 0.162, { bevel: 0.006, steps: 2 }).slab("steel", TONE.graphite, b(-0.1885, 0.1665, 0.1045, 0.1725, 0.002), 0.157, { bevel: 0.001, band: 0 });
      // Ribs pressed into the sheet, a clasp, and white letters through a stencil.
      for (const a of [-0.148, 0.064]) o.slab("paint", PAINT, b(a - 0.007, 0.196, a + 0.007, 0.314, 0.0024), 0.1505, { bevel: 0.0028, band: 0 });
      o.slab("steel", TONE.graphite, [[-0.062, 0.143, 0.003], [-0.018, 0.143, 0.003], [-0.02, 0.196, 0.006], [-0.06, 0.196, 0.006]], 0.172, { bevel: 0.0042 }).slab("bare", 0x777c7f, b(-0.052, 0.1775, -0.028, 0.1875, 0.003), 0.178, { bevel: 0.002 }).pin("bare", 0x777c7f, -0.04, 0.153, 0.0046, 0.1775, { seg: 12 });
      for (const s of [-1, 1]) o.stamp("ЛЕНТА 500", s < 0 ? -0.131 : 0.047, 0.2225, 0.0195, 0.1438, { side: s, kind: "paint", hex: 0x9c9473, fat: 0.17 }).mark(0x9c9473, s < 0 ? b(-0.131, 0.2555, 0.0465, 0.259) : b(-0.131, 0.2555, 0.0465, 0.259), 0.1438, { kind: "paint", one: s });
      for (const y of [-0.172, 0.088]) o.slab("steel", TONE.graphite, b(y - 0.01, 0.296, y + 0.01, 0.345, 0.004), 0.156, { bevel: 0.003 });
      // The belt: round beside round in links of steel, out of the box at the side, up, and into the mouth of the case.
      const way = flowing([[-0.062, 0, 0.156], [-0.092, 0, 0.1485], [-0.1145, 0, 0.1285], [-0.1225, 0, 0.1], [-0.1165, 0, 0.072], [-0.099, 0, 0.0545], [-0.077, 0, 0.0475]], 8), long = way.slice(1).reduce((l, p, i) => [...l, l.at(-1) + Math.hypot(p[0] - way[i][0], p[2] - way[i][2])], [0]), at = (d) => { const i = max(1, long.findIndex((v) => v >= d)), u = (d - long[i - 1]) / (long[i] - long[i - 1]); return [0, 2].map((c) => way[i - 1][c] + (way[i][c] - way[i - 1][c]) * u); }, many = 9, step = (long.at(-1) - 0.004) / (many - 1);
      // From far away all of it is a patch of brass.
      if (o.far) return void o.slab("brass", TONE.brass, plate(-0.012, 0.052, 0.064, 0.142), 0.018, { x: -0.1165 });
      for (let i = 0; i < many; i++) {
        const [x, z] = at(0.002 + i * step);
        o.lathe("brass", TONE.brass, [[0, -0.014], [0.0083, -0.014], [0.0081, 0.052], [0.0056, 0.0605], [0.0056, 0.0685]], z, { x, seg: 7, cut: 0.0008 }).lathe("brass", TONE.copper, [[0.0054, 0.068], [0.0026, 0.091], [0, 0.097]], z, { x, seg: 7 });
        if (!i) continue;
        // A link holds it to the one before.
        const [u, w] = at(0.002 + (i - 1) * step);
        for (const y of [0.002, 0.034]) o.hull("steel", TONE.slate, [y, y + 0.012].map((a) => { const d = Math.hypot(x - u, z - w), n = [-(z - w) / d, (x - u) / d], e = [(x - u) / d, (z - w) / d]; return [[u - e[0] * 0.006, w - e[1] * 0.006, 1], [x + e[0] * 0.006, z + e[1] * 0.006, 1], [x + e[0] * 0.006, z + e[1] * 0.006, -1], [u - e[0] * 0.006, w - e[1] * 0.006, -1]].map(([p, r, s]) => [p + n[0] * 0.0094 * s, a, r + n[1] * 0.0094 * s]); }), { bevel: 0, crease: 0.5 });
      }
    },
  },
};
