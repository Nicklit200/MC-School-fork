// His pistol, part by part, and one is meant to know it at first sight: one long straight block of a slide with broad grooves only behind, a frame of black polymer, a
// square guard, a grip that stands at a slant with three places for his fingers. Nothing on it is round, and nothing sticks out behind. Drawn with the brush of gunforge.js.
// Everything here is told in millimetres from the upper rear corner of the slide, [forward, down]: so one can lay a ruler on it. M: so long one of them is in our world.
// What is stamped on it is ours. The slide is a shell and not a block: two walls, a roof in which the port is open, a plate behind and one in front.
import { TONE } from "./gunmetal.js";
import { disc, within } from "./gunforge.js";

const M = 0.002473, { cos, sin } = Math;
export const Y = (a) => -0.074 + a * M, Z = (b) => -0.0524 + b * M;
// Corners in millimetres: [forward, down, how round, how wide the edge is broken that begins here].
export const mm = (l) => l.map(([a, b, r = 0, w]) => [Y(a), Z(b), r * M, ...(w === undefined ? [] : [w * M])]);
// The bore, the seam between slide and frame, half of how wide the slide is, and the slope along both its upper edges.
export const BORE = 11.5;
const SEAM = 23.5, HALF = 12.6 * M, SLOPE = 4.5, AXIS = Z(BORE), SLIDE = 0x31383e, FRAME = 0x14181b, PANEL = 0x111417, THICK = 28 * M;
// The grip leans by 22 degrees: its front and its back at a height, and so much further out.
const LEAN = 0.404, front = (b, out = 0, r = 0, w) => [71.5 - LEAN * (b - 63) + out, b, r, ...(w === undefined ? [] : [w])], back = (b, out = 0, r = 0, w) => [16.5 - LEAN * (b - 63) - out, b, r, ...(w === undefined ? [] : [w])];
// Along the magazine: a forward, b down from its upper end.
export const slant = (a, b) => [56 + a * cos(0.384) - b * sin(0.384), 30 + a * sin(0.384) + b * cos(0.384)];
// A round lies in the lips of the magazine, parallel to the barrel, and under it the next one.
export const rounds = (o) => { for (const [a, b] of [[47.5, 20.6], [46, 28.4]]) o.rod("brass", TONE.brass, Y(a), Y(a + 17), Z(b), 4.3 * M, { seg: 14 }).lathe("brass", TONE.copper, [[4 * M, Y(a + 16.8)], [3.8 * M, Y(a + 19.5)], [2.9 * M, Y(a + 23)], [1.4 * M, Y(a + 25.4)], [0, Y(a + 26)]], Z(b), { seg: 14 }); };
// A straight box of thin black steel with its lips, and round holes through which one sees how full it is. cut: where it ends in front and behind.
export const straight = (o, cut, holes) => o.slab("steel", TONE.black, mm([[41.4, 19.5, 0.8], [55, 19.5, 1.5], [59, 25, 1.5], [75.8, 25, 1], [...slant(16.5, cut[0]), 0], [...slant(-17.5, cut[1]), 0]]), 21.5 * M, { bevel: 0.0068, steps: 2, pocket: holes.map((b) => ({ pts: disc(...mm([slant(-8.5, b)])[0].slice(0, 2), 2.7 * M, 12), deep: 0.004, rim: 0.0008, kind: "brass", hex: TONE.brass, dirt: 0.45, plain: true })) });
// The thin plate under a magazine, so far down along it, and on it the thin stripe he paints on all his magazines: half of it is gone.
export function sole(o, far = 0) {
  const at = (l) => mm(l.map(([a, b, r]) => [a - far * sin(0.384), b + far * cos(0.384), r]));
  return o.slab("poly", FRAME, at([[-13.5, 124.8, 1.4], [49.5, 130.3, 1.6], [51.5, 135.2, 2.2], [-13.2, 131.4, 2.2]]), 27 * M, { bevel: 0.0042, steps: 2 }).slab("paint", TONE.ochre, at([[-8, 127.5, 0.3], [44, 132, 0.3], [44.3, 133.5, 0.3], [-7.9, 129.2, 0.3]]), 27.5 * M, { bevel: 0.0004, band: 0.0016, rub: 1.1 });
}

// The outline of the frame: along the seam, down in front, back under the barrel, down the grip with its three places for his fingers, up again behind.
const FRAMED = [
  [0.5, SEAM, 0, 0.7], [182, SEAM, 0.8, 1.6], [181, 37.8, 1.4, 1.9], [164.5, 37.8, 0.3, 0.7], [164.5, 35.3, 0.3, 0.7], [158.5, 35.3, 0.3, 0.7], [158.5, 37.8, 0.3, 1.9], [80, 38.3, 3], [76, 44, 4], [73.6, 57, 5, 5],
  front(66, 2, 4, 5), front(75, -1.3, 11, 5), front(84, 1.9, 4, 5), front(93, -1.3, 11, 5), front(102, 1.9, 4, 5), front(111, -1, 11, 5), front(120, 1.6, 5, 4), front(129, 2.2, 2, 1.4),
  back(124, 2.4, 3, 4), back(113, 3.8, 8, 6), back(101, 4, 12, 6), back(86, 1.6, 14, 6), back(70, 0.4, 12, 6), back(58, 1.6, 8, 5), [16.6, 47, 9, 4], [11, 37, 9, 3], [1, 32, 4, 2], [-2, 29.6, 1.4, 1.2], [-2, 26, 1.2, 0.7],
];
// Where the palm lies and where the fingers close: a rough field on both sides, along with the grip.
const FIELD = [front(62.5, -10, 3), front(121, -8.5, 2.5), back(117.5, -6.5, 2.5), back(100, -5, 8), back(84, -7, 8), back(64, -9, 3)];

export const PISTOL = {
  grip: {
    sound: "wood", from: [0, 0.05],
    // The frame with the guard for his finger and the grip: one piece of polymer, and in it a few small things of steel.
    draw(o) {
      o.slab("poly", FRAME, mm(FRAMED), THICK, { bevel: 0.0082, steps: 3, rub: 0.85, pocket: [
        // A groove along both sides for what hangs below, and a hollow where his thumb lies.
        { pts: mm([[132.5, 28.9, 0.8], [178.5, 28.9, 0.8], [178.5, 31.7, 0.8], [132.5, 31.7, 0.8]]), deep: 0.0034, rim: 0.001 },
        { pts: mm([[60, 42.5, 4], [62.5, 49.5, 4], [43, 56, 8], [28.5, 54, 4], [29.5, 45.5, 4]]), deep: 0.0016, rim: 0.0052, dirt: 0 },
      ] });
      // The guard: flat in front and below, its corner nearly square, and in front fine ribs for the other hand.
      o.slab("poly", FRAME, mm([[127, 35], [127.4, 47, 8], [130.6, 60, 1.8], [129.2, 64.8, 2.2], [83, 64.4, 6], [71.5, 61.5, 5], [66, 55], [70, 35]]), 15.5 * M, { bevel: 0.0052, steps: 2, rub: 0.85, hole: [mm([[121.2, 41.4, 3.2], [124, 59.2, 3.8], [85.5, 59.2, 7], [78, 54, 5], [77.5, 45.5, 4], [80.5, 41.4, 3]])] });
      o.slab("poly", FRAME, mm([[125.5, 42.5], [127.8, 42.5, 0.5], [128.1, 48.5, 5], [130.6, 58.6, 0.5], [126.5, 58.6]]), 11.5 * M, { bevel: 0.0012, band: 0, relief: "ribs", dirt: 0.15 });
      // Rough all along the back of his hand as well.
      o.slab("poly", PANEL, mm([back(66, 0.9, 4), back(71, 0.9, 10), back(86, 2.1, 12), back(101, 4.5, 12), back(113, 4.3, 6), back(118, 3.4, 2), back(118, -4), back(66, -4)]), 14 * M, { bevel: 0.0022, band: 0, relief: "stipple", dirt: 0.1 });
      for (const s of [-1, 1]) o.slab("poly", PANEL, mm(FIELD), 4 * M, { x: s * (THICK / 2 - 1.3 * M), side: s, bevel: 0.0016, band: 0.0026, pocket: [{ pts: within(mm(FIELD), 1.9 * M), deep: 0.0008, rim: 0.0007, kind: "poly", hex: PANEL, relief: "stipple", dirt: 0.12 }] });
      // The trigger: a bent blade, and in its middle the second small one.
      o.slab("poly", 0x212120, mm([[83.5, 36], [91.5, 36], [89.8, 45, 8], [93.4, 56.6, 1.2], [90.2, 58, 1.2], [84.8, 47, 9]]), 7.5 * M, { bevel: 0.0026, steps: 1 }).slab("steel", 0x3a4045, mm([[88, 42], [92.2, 42, 0.8], [91.2, 46.5, 5], [94, 54.6, 0.6], [90, 54.6]]), 2.2 * M, { bevel: 0.0008, band: 0 });
      // Pins, the small bar that holds the slide, the button for the magazine.
      for (const [a, b, r] of [[97.6, 28.2, 1.9], [18.5, 39, 1.8]]) o.pin("steel", 0x343a3f, Y(a), Z(b), r * M, THICK + 0.5 * M, { seg: 12 });
      o.slab("steel", 0x2c3237, mm([[103.4, 25, 0.5], [108.8, 25, 0.5], [108.8, 30.6, 0.5], [103.4, 30.6, 0.5]]), THICK + 1.5 * M, { bevel: 0.001, band: 0, relief: "ribs", down: true });
      o.slab("poly", 0x222221, mm([[63.4, 50, 1.6], [69.6, 50, 1.6], [69.2, 57, 1.6], [63, 57, 1.6]]), THICK + 2.4 * M, { bevel: 0.0024, relief: "ribs", dirt: 0.1 });
      // A little plate with a number.
      o.slab("steel", 0x3a4045, mm([[136, 33.4, 0.4], [155.5, 33.4, 0.4], [155.5, 36.2, 0.4], [136, 36.2, 0.4]]), THICK + 0.2 * M, { bevel: 0.0005, band: 0 });
      // As long as there is no slide on it: the four rails it runs on, the bar behind the trigger, the blade that throws the empty ones out.
      for (const [a, b] of [[17, 29], [84, 96]]) o.slab("bare", 0x6d7274, mm([[a, 20.8, 0.5], [b, 20.8, 0.5], [b, 25], [a, 25]]), 19 * M, { bevel: 0.0008, band: 0 });
      o.slab("steel", TONE.slate, mm([[28, 21.8, 0.6], [84, 21.8, 0.6], [84, 25], [28, 25]]), 15 * M, { bevel: 0.0008, band: 0 }).slab("bare", 0x6d7274, mm([[43, 15, 1], [47.5, 15, 1], [51, 25], [41.5, 25]]), 2 * M, { x: 4 * M, bevel: 0.0006, band: 0 });
      // In front one looks into the channel where the spring lies.
      o.bore(Y(182), Z(29.6), 5 * M);
    },
  },
  barrel: {
    sound: "steel", from: [0.09, -0.03],
    // A plain dark tube, and behind it the block that is seen in the port: bare steel, as high as the slide.
    draw(o) {
      o.lathe("bare", 0x54595b, [[6.9 * M, Y(95)], [6.9 * M, Y(186.8)], [6.2 * M, Y(187.6)], [5 * M, Y(187.6)], [4.5 * M, Y(186.6)]], AXIS, { seg: 24, soot: [Y(172), Y(187.6), 0.5] }).bore(Y(186.6), AXIS, 4.5 * M, 0, 0.05);
      const wide = 10.4 * M, cut = [[-wide, Z(3.4)], [-wide + 3 * M, Z(0.3)], [8.2 * M, Z(0.3)], [8.2 * M, Z(20)], [-wide, Z(20)]];
      o.bar("bare", 0x6f7577, Y(62.1), Y(97.9), cut, { bevel: 0.0014 });
      o.slab("steel", TONE.slate, mm([[64, 17], [97, 17], [97, 21.5], [91, 24, 1], [86.5, 31.4, 1.6], [74.5, 31.4, 1.6], [72, 25, 2], [64, 22, 1]]), 12 * M, { bevel: 0.002, steps: 1 });
      o.stamp("9-12", Y(66), Z(6.2), 3.3 * M, 2 * wide, { kind: "steel", hex: TONE.dark, fat: 0.17 });
    },
  },
  spring: {
    sound: "spring", act: "spring", from: [0.12, 0], inside: true,
    // Under the barrel, on a rod that leads it.
    draw(o) { o.coil(0xb9c5ca, Y(101), Y(177), Z(27), 4.3 * M, 1 * M, 15).lathe("poly", FRAME, [[0, Y(97)], [5.4 * M, Y(97)], [5.4 * M, Y(100)], [2.5 * M, Y(100.6)], [2.5 * M, Y(182)], [0, Y(182)]], Z(27), { seg: 14 }); },
  },
  slide: {
    sound: "slide", act: "rack", from: [0.1, -0.03], back: 0.085,
    draw(o) {
      const wall = [[0, SEAM - 0.3, 0.3, 0.7], [0, SLOPE, 0, 0.3], [186, SLOPE, 0, 2.1], [186, SEAM - 0.3, 0.8, 0.8]], port = [[0, SEAM - 0.3, 0.3, 0.7], [0, SLOPE, 0, 0.3], [62, SLOPE, 0, 0.6], [62, 14.2, 0.5, 0.6], [98, 14.2, 0.5, 0.6], [98, SLOPE, 0, 0.3], [186, SLOPE, 0, 2.1], [186, SEAM - 0.3, 0.8, 0.8]];
      // Seven broad grooves behind, really cut, and the rest of it is smooth.
      const grooves = Array.from({ length: 7 }, (_, i) => ({ pts: mm([[5.4 + i * 4.05, 6.1], [7.7 + i * 4.05, 6.1], [7.7 + i * 4.05, 21.9], [5.4 + i * 4.05, 21.9]]), deep: 0.0036, rim: 0.0011 }));
      const t = 4 * M;
      for (const [s, line] of [[-1, port], [1, wall]]) o.slab("steel", SLIDE, mm(line), t, { x: s * (HALF - t / 2), bevel: 0.0036, steps: 1, pocket: grooves.map((q) => ({ ...q, side: s })), soot: [Y(150), Y(190), 0.35] });
      // The roof: flat, with a slope along both edges. It is open over the port, and only the slope on the far side goes through.
      const k = HALF - 4.5 * M, low = Z(SLOPE + 1.2), near = (d = 0) => [[-HALF + d, Z(SLOPE) + d * 0.5], [-k + d * 0.5, Z(0) + d], [k, Z(0) + d], [k, low], [-HALF + 0.003 + d, low]], far = (d = 0) => [[k, Z(0) + d], [HALF - d, Z(SLOPE) + d * 0.5], [HALF - 0.003 - d, low], [k, low]], nose = 2 * M, more = { bevel: 0.0011, soot: [Y(150), Y(190), 0.3] };
      o.bar("steel", SLIDE, Y(0), Y(62), near(), more).bar("steel", SLIDE, [[Y(98), near()], [Y(184), near()], [Y(186), near(nose * 0.9)]], more).bar("steel", SLIDE, [[Y(0), far()], [Y(184), far()], [Y(186), far(nose * 0.9)]], more);
      // The plate behind with its seam, and the one in front with the two holes: above the barrel, below it the end of the rod on which the spring sits.
      const inner = (d, bottom) => [[-HALF + d, Z(SLOPE) + d * 0.45], [-k + d * 0.45, Z(0) + d], [k - d * 0.45, Z(0) + d], [HALF - d, Z(SLOPE) + d * 0.45], [HALF - d, Z(bottom)], [-HALF + d, Z(bottom)]];
      o.bar("steel", 0x1f2326, Y(-0.5), Y(3), inner(2 * M, 23), { bevel: 0.001 }).bar("steel", SLIDE, Y(176), Y(185.4), inner(1.8 * M, 23.2), { bevel: 0.001, soot: [Y(150), Y(190), 0.5] });
      o.bar("steel", SLIDE, Y(170), Y(184.6), [[-7.2 * M, Z(22)], [7.2 * M, Z(22)], [7.2 * M, Z(28.5)], [4.6 * M, Z(32)], [-4.6 * M, Z(32)], [-7.2 * M, Z(28.5)]], { bevel: 0.0014 });
      o.lathe("steel", TONE.black, [[7.2 * M, Y(185)], [7.2 * M, Y(185.9)], [8.3 * M, Y(185.9)], [8.3 * M, Y(185)]], AXIS, { seg: 24 }).bore(Y(185.5), AXIS, 7.4 * M).bore(Y(184.6), Z(27), 4.4 * M).lathe("bare", 0x5d6264, [[0, Y(185.7)], [2.9 * M, Y(185.7)], [3.5 * M, Y(185.1)], [3.5 * M, Y(184)]].reverse(), Z(27), { seg: 16 });
      // The claw that pulls the empty ones out, behind the port.
      o.slab("steel", 0x363d42, mm([[45, 10, 0.5], [61.9, 10, 0.3], [61.9, 13.3, 0.3], [45, 13.3, 0.5]]), 1.6 * M, { x: -HALF + 0.3 * M, bevel: 0.0009, band: 0 });
      // Low sights: behind a square block with a notch, in front a small one. White points to put in a row.
      const notch = (u) => [[-9.6, 0.6], [-9.6, -4 * u], [-2.1, -4 * u], [-2.1, -1.5 * u], [2.1, -1.5 * u], [2.1, -4 * u], [9.6, -4 * u], [9.6, 0.6]].map(([x, b]) => [x * M, Z(b)]);
      o.bar("steel", TONE.black, [[Y(2.6), notch(1)], [Y(9.6), notch(1)], [Y(11.4), notch(0.62)]], { bevel: 0.0011, rub: 0.55 }).slab("steel", TONE.black, mm([[171, 0.6], [172.4, -3.9, 0.5], [176.4, -3.9, 0.8], [179.4, 0.6]]), 3.8 * M, { bevel: 0.0012, band: 0 });
      for (const s of [-1, 1]) o.ball("paint", TONE.chalk, Y(2.8), Z(-2.3), 1.15 * M, { x: s * 5.8 * M });
      o.ball("paint", TONE.chalk, Y(172.3), Z(-2), 1.25 * M);
      for (const s of [-1, 1]) o.stamp("СЕВЕР", Y(s < 0 ? 146 : 167), Z(11.8), 4.1 * M, 2 * HALF, { side: s, kind: "bare", hex: 0x4c5254, fat: 0.14 });
    },
  },
  latch: {
    sound: "click", act: "turn", from: [0, 0, -0.06], turn: 1.35, pivot: [Y(88.2), Z(30.6), -0.0355],
    // What holds the slide back: a slim lever with its pin. It goes in upright and is turned down over the edge.
    draw(o) {
      const x = -THICK / 2 - 0.3 * M;
      o.slab("steel", 0x252b30, mm([[56.5, 20.7, 0.8], [65.5, 20.7, 1], [68.5, 24.9, 1.6], [85.8, 27.7, 2.4], [89.6, 27.9, 1.8], [91.2, 30.6, 2], [89.2, 33.4, 2], [84.8, 32.4, 2.4], [68.5, 28.3, 2.4], [56.5, 26.8, 0.8]]), 1.9 * M, { x, bevel: 0.0013, band: 0.002, pocket: [0, 1, 2].map((i) => ({ pts: mm([[58.1 + i * 2.5, 22.1], [59.2 + i * 2.5, 22.1], [59.2 + i * 2.5, 25.4], [58.1 + i * 2.5, 25.4]]), deep: 0.0014, rim: 0.0006, side: -1 })) });
      o.pin("bare", 0x6d7274, Y(88.2), Z(30.6), 1.8 * M, 20 * M, { x: x + 8.6 * M }).pin("steel", 0x3a4045, Y(88.2), Z(30.6), 2 * M, 2.3 * M, { x });
    },
  },
  mag: {
    sound: "mag", act: "slam", from: [-0.055, 0.135],
    draw(o) { rounds(o); straight(o, [99.8, 110.8], [24, 37, 50, 63, 76]); sole(o); },
  },
};
// How large it is, from the measures of the real thing: for the tests and for whoever puts something on it.
export const MEASURES = { M, long: 186 * M, high: 139.2 * M, slide: SEAM * M, wide: THICK };
