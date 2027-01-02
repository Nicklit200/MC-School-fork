// His shotgun, part by part: the double one that hangs over every stove in the north. Two long tubes side by side, two hammers outside that one cocks with the thumb, two triggers, a
// stock of walnut. Somebody has sawn a hand's breadth off the barrels, one sees the bare cut, and wound tape around what is left. Five red shells sit on the stock in a cuff of leather.
// Drawn with the brush of gunforge.js, in millimetres from the face the barrels close against and from the middle of the bore: [forward, down].
import { TONE, ruler } from "./gunmetal.js";
import { disc, girdle, loft, shaft, wound } from "./gunforge.js";

const { PI: P, abs, cos, max, min, sin } = Math;
export const { M, Y, Z, mm } = ruler(0.001473, 0.214, -0.014);
// So far from the middle each of the two barrels lies, how thick it is at the end where he loads it, and at its mouth.
export const APART = 13.9, LONG = 460, MOUTH = 11.4;
const THICK = 14.2, AXIS = Z(0), LOCK = 0x2c2a29, TUBE = 0x23282d, WOOD = 0x331c0e, LEATHER = 0x2b1c13, SHELL = 0x6e1b12, CASE = 0x94702f;
// Where the barrels hang, see HINGE in tabletop.js.
const PIN = [69.25, 38.7];
const cuts = (l) => l.map(([a, top, low, half, p, e]) => [Y(a), Z(top), Z(low), half * M, p, e]);

// ---------- wood ----------
// From the lock back: the wrist, the place for his hand, the comb where his cheek lies, and down to the heel.
const STOCK = loft(cuts([
  [-438, 42, 158, 20.6, 3.1, 0.06], [-380, 36.5, 143, 20.4, 3, 0.1], [-320, 31, 125, 19.4, 2.9, 0.14], [-262, 25.5, 107, 18.4, 2.7, 0.16], [-228, 22.5, 99, 17.6, 2.6, 0.14], [-208, 21.5, 103, 17.2, 2.5, 0.08],
  [-192, 21.8, 114, 17, 2.4, 0.03], [-178, 22.6, 118, 17, 2.3, 0], [-165, 23, 109, 17, 2.3, 0], [-150, 22, 88, 17.2, 2.4, 0], [-134, 17.5, 66, 18, 2.6, 0], [-114, 8.5, 53.5, 19.6, 2.9, 0], [-92, 0.5, 49.5, 20.6, 3.4, 0],
]), 22);
// The butt is cut off a little aslant.
const slope = (a) => 6 * max(0, min(1, (-a - 320) / 106)) * M, ribs = (from, to, n, grow = 0) => Array.from({ length: n + 1 }, (_, i) => { const a = from + ((to - from) * i) / n; return STOCK.ring(Y(a), grow * M, slope(a)); });
// The wood below the barrels: cut off flat above, so that its edge stands beside the steel.
const FORE = loft(cuts([[80, -13, 39, 27.5, 3, 0], [130, -13, 42, 29.4, 2.8, 0], [200, -12, 41.5, 29.2, 2.7, 0], [250, -11, 38, 27.6, 2.6, 0], [282, -9, 31, 24, 2.5, 0], [298, -6, 21, 18, 2.4, 0]]), 24);
const level = (ring, b) => { const z = Z(b), low = ring.map((p) => p[2] < z); return { pts: ring.map(([x, y, c]) => [x, y, max(c, z)]), rub: ring.map((_, i) => (low[i] !== low[(i + 1) % low.length] || low[i] !== low[(i + low.length - 1) % low.length] ? 0.55 : 0)) }; };

// ---------- what goes around both barrels ----------
// Once around the two tubes, so thick: two halves of a circle, and over the rib between them.
export const pair = (a, r, grow = 0, lean = 0) => {
  const half = (s) => Array.from({ length: 9 }, (_, i) => { const w = (i / 8) * P; return [s * (APART + sin(w) * (r + grow)), cos(w) * (r + grow)]; }), loop = [[0, r - 0.4 + grow], ...half(1), [0, -r - 2.2 - grow], ...half(-1).reverse()];
  return loop.map(([x, b]) => [x * M, Y(a + (lean * b) / r), Z(b)]);
};
const thickAt = (a) => (a < 62 ? THICK : a < 130 ? THICK - ((a - 62) / 68) * 1.6 : a < 240 ? 12.6 - ((a - 130) / 110) * 0.9 : 11.7 - ((a - 240) / 220) * 0.3);
// A band around barrels and wood, where he holds it: for what he hangs below it, see gunextras.js.
export const hand = (y, grow) => girdle([pair((y - Y(0)) / M, thickAt((y - Y(0)) / M)), FORE.ring(y)], grow);

// ---------- shells ----------
// One of them: brass below with its rim, red above with the folded star. from, to: the line it lies on, its rim first.
const shell = (o, from, to) => o.hull("brass", CASE, shaft(from, to, [[0, 0.5 * M], [3 * M, 0.5 * M], [3.3 * M, 0, 0.3], [11.1 * M, 0, 0.7], [11.5 * M, 0.5 * M, 0.9], [11.5 * M, 1.5 * M, 0.9], [10.5 * M, 1.9 * M, 0, 0.5], [10.4 * M, 15.5 * M, 0.3], [10 * M, 16 * M]], 14), { open: true, crease: 0.5 })
  .hull("poly", SHELL, shaft(from, to, [[10 * M, 15 * M, 0, 0.5], [10 * M, 17 * M, 0, 0.1], [10.05 * M, 55 * M], [9.5 * M, 57 * M, 0.5], [8.2 * M, 57.6 * M, 0.5], [3 * M, 55.6 * M, 0, 0.5], [0, 55.2 * M, 0, 0.8]], 14), { open: true, crease: 0.8, wrap: true });
// Where the five of them sit in the cuff: the middle of each, along the stock.
const SPARE = [-385, -362, -339, -316, -293], LOW = 82, OUT = -32.6, TIP = 0.1;
const HAMMER = [[-46.5, 16, 5], [-45, 4, 12], [-35.5, -8, 9], [-29, -11.5, 3], [-20.5, -9.5, 1.4], [-19.5, -19, 2.4], [-28, -27.5, 7], [-41, -32, 6], [-52, -40, 9], [-60, -50.5, 1.8], [-63.5, -47.5, 1.8], [-58, -34.5, 9], [-46, -23.5, 9], [-45.5, -14, 9], [-56, 2, 12], [-62.5, 12, 7], [-61, 21.5, 7], [-52, 23.5, 7]];

export const SHOTGUN = {
  stock: {
    sound: "wood", from: [-0.05, 0.04],
    draw(o) {
      o.hull("oiled", WOOD, [-92, -100, -109, -118, -127, -136, -144, -151, -157, -162, -167, -172, -177, -182, -187, -192, -197, -203, -210, -219, -230, -244, -262, -284, -310, -340, -370, -400, -427].map((a) => STOCK.ring(Y(a), 0, slope(a))), { bevel: 0.0012, worn: 0.4 });
      // A thick piece of rubber behind, with a dark plate before it.
      o.hull("steel", TONE.black, ribs(-426.4, -428.6, 1, 0.5), { bevel: 0.0006 }).hull("rubber", TONE.rubber, [[-428.4, 0.4], [-430.5, 0.9], [-437.5, 0.7], [-440, -1.2], [-440.8, -4]].map(([a, g]) => STOCK.ring(Y(a), g * M, slope(-430))), { bevel: 0.001, worn: 0.3, crease: 0.8 });
      // The cuff: a wide band of leather, sewn together on the other side, and five loops with a shell in each.
      o.hull("hide", LEATHER, [[-403, 1], [-402, 2], [-278, 2], [-277, 1]].map(([a, g]) => STOCK.ring(Y(a), g * M, slope(a))), { wrap: true, bevel: 0.0006, worn: 0.5, crease: 0.9 });
      for (const a of [-399, -281]) o.hull("cord", 0x6a5a3e, Array.from({ length: 22 }, (_, i) => STOCK.ring(Y(a), 2.2 * M, slope(a))[i]).map((p, i, l) => { const q = l[(i + 1) % l.length]; return shaft(p, q, [[0.8 * M, 0]], 4)[0]; }), { loop: true });
      const eye = (i, s) => { const b = 50 + i * 13, a = -340 + s * 11; return [(20.1 + 2.6 - abs(i - 2.6) * 0.42) * M, Y(a + (b - 82) * 0.06), Z(b)]; };
      for (let i = 0; i < 5; i++) for (const s of [-1, 1]) o.wire("cord", 0x7a6a48, [eye(i, s), eye(i + 0.5, 0).map((v, c) => v + (c ? 0 : 0.0016 + s * 0.0008)), eye(i + 1, -s)], 1 * M, 5);
      for (const s of [-1, 1]) o.hull("hide", 0x1c120c, [[-1, 0.4], [0, 1], [4.6, 1], [5.6, 0.4]].map(([d, g]) => Array.from({ length: 2 }, (_, j) => [0, 1, 2, 3, 4, 5].map((i) => { const [x, y, z] = eye(j ? 5 - i : i, s); return [x - (j ? 2.4 : 1.4 - g) * M, y + (d - 2.3) * M, z]; })).flat()), { bevel: 0, crease: 0.9, wrap: true });
      const wave = (b) => { const t = (b - LOW) * TIP, front = SPARE.flatMap((a) => [-104, -62, -22, 22, 62, 104].map((w) => [OUT - cos((w * P) / 180) * 11.9, a + t + sin((w * P) / 180) * 11.9])), y0 = SPARE[0] + t - 14, y1 = SPARE.at(-1) + t + 14; return [[-20.5, y0], ...front, [-20.5, y1], [-18.5, y1], [-18.5, y0]].map(([x, a]) => [x * M, Y(a), Z(b)]); };
      o.hull("hide", 0x38261a, [wave(LOW - 11), wave(LOW + 11)], { bevel: 0.0007, worn: 0.6, crease: 0.75 });
      for (const a of SPARE) shell(o, [OUT * M, Y(a - 30 * TIP), Z(LOW - 30)], [OUT * M, Y(a + 30 * TIP), Z(LOW + 30)]);
      // What somebody has burnt into the wood with a hot nail: the paw of a bear.
      for (const [a, b, r, k] of [[-246, 69, 6.4, 0.78], [-256.5, 59.5, 2.3, 1.2], [-250, 55.5, 2.6, 1.3], [-242, 55.3, 2.6, 1.3], [-235.6, 59, 2.3, 1.2]]) o.mark(0x120b07, disc(0, 0, r, 12).map(([u, v]) => [Y(a + u), Z(b + v * k)]), 2 * 18.35 * M, { kind: "poly", one: -1 });
    },
  },
  body: {
    sound: "steel", from: [0.08, 0],
    // The jaw in front is open: there the barrels hang.
    draw(o) {
      const line = [[0, 1, 0.4, 0.8], [0, 15.2, 0.6, 0.8], [67, 15.2, 4, 2.6], [79.5, 25, 8], [PIN[0] + 12.8, PIN[1], 9], [77.5, 50, 8], [64, 52, 4], [-18, 50.5], [-94, 49.5, 3], [-100.5, 41, 6], [-92, 25, 14], [-101, 7.5, 7, 2], [-98, 1, 2, 1]];
      o.slab("steel", LOCK, mm(line), 42.5 * M, { bevel: 0.0062, steps: 2, soot: [Y(-14), Y(4), 0.35] });
      const back = loft(cuts([[-98, -1.5, 14, 19.6, 3], [-84, -4, 14, 20.3, 2.8], [-66, -7.5, 14, 20.5, 2.6], [-46, -12.5, 14, 20.5, 2.5], [-26, -17, 14, 20.5, 2.6], [-8, -18, 14, 20.5, 3], [0, -17, 14, 20.5, 3.4]]), 24);
      o.hull("steel", LOCK, back.rings(Y(-98), Y(0), 12), { bevel: 0.0012, soot: [Y(-14), Y(4), 0.35] });
      // Behind each barrel a round shield, and in it the small hole for the pin.
      for (const s of [-1, 1]) o.lathe("steel", LOCK, [[0, -19.5], [6, -19.2], [10.5, -16], [13.4, -10], [14.4, -3], [14.5, -0.2], [0, -0.2]].map(([r, a]) => [r * M, Y(a)]), AXIS, { x: s * APART * M, seg: 22 }).lathe("bare", 0x5d6264, [[0, -21.5], [2.4, -21.3], [3.1, -20.4], [3.1, -17]].map(([r, a]) => [r * M, Y(a)]), Z(-9), { x: s * (APART + 2) * M, seg: 12 });
      // The plates with the locks on them, a fine line around each, and a scroll that somebody once took his time for.
      const plate = [[-6, 20, 5], [-9, 36, 7], [-40, 43, 20], [-76, 38.5, 16], [-113, 27, 5], [-110.5, 21, 5], [-80, 13.5, 20], [-44, 7, 16], [-14, 12, 9]];
      for (const s of [-1, 1]) {
        o.slab("steel", 0x302d2a, mm(plate), 4 * M, { x: s * 20.9 * M, side: s, bevel: 0.0022, steps: 1 });
        const at = (l, w = 0.55, hex = 0x5a5650) => l.slice(1).forEach((p, i) => o.line(hex, [Y(l[i][0]), Z(l[i][1])], [Y(p[0]), Z(p[1])], w * M, 2 * 22.95 * M, { one: s, kind: "bare" }));
        at([[-10, 21], [-12.5, 34.5], [-26, 38.6], [-40, 40.2], [-58, 39.4], [-76, 35.9], [-94, 30.4], [-108, 25.6], [-107, 23.2], [-94, 19.6], [-80, 16.4], [-62, 12.3], [-44, 10], [-28, 11.2], [-16, 14.6], [-10, 21]]);
        for (const [a, b, r, way, turn] of [[-27, 25.5, 8.5, 1, 0.6], [-76, 26, 7, -1, 2.4], [-93, 25.4, 3.6, 1, 0.3]]) at(Array.from({ length: 15 }, (_, i) => { const w = turn + way * i * 0.62, k = r * (1 - i / 16.5); return [a + cos(w) * k * 1.25, b + sin(w) * k]; }), 0.5);
        for (const [a, b, r] of [[-20, 31, 3.2], [-99, 24.8, 3]]) o.bolt(Y(a), Z(b), r * M, 45.8 * M, { drive: "slot", turn: a, side: s, high: 0.0006 });
        // The hammer: it bends inwards to the pin, and its spur stands up behind, rough for his thumb.
        o.slab("steel", TONE.graphite, mm(HAMMER), 6.6 * M, { x: s * 26 * M, bevel: 0.0034, steps: 2 }).slab("steel", TONE.graphite, mm([[-31, -12, 1], [-20, -9.3, 1], [-19, -20.5, 2], [-29, -27.5, 3]]), 11 * M, { x: s * 20.5 * M, bevel: 0.0026 });
        o.slab("steel", TONE.black, mm([[-50, -39.6, 1], [-60.3, -51.6, 1], [-61.8, -50, 0.5], [-51.4, -38, 0.5]]), 8 * M, { x: s * 26 * M, bevel: 0.0008, band: 0, relief: "ribs" }).bolt(Y(-54), Z(14), 4.8 * M, 60.5 * M, { kind: "bare", hex: 0x5d6264, drive: "slot", turn: 0.5 + s * 0.3, side: s, high: 0.001 });
      }
      // The lever his thumb pushes aside to open it, and the long tongue that lies on the wood behind.
      o.slab("steel", TONE.graphite, mm([[-16, -21.5, 1.5], [-46, -19.6, 8], [-77, -13.4, 3], [-77, -7], [-16, -7]]), 10.5 * M, { bevel: 0.003 }).slab("steel", TONE.black, mm([[-63, -14.9, 0.6], [-76, -14.3, 1], [-76, -12, 0.6], [-63, -12.3, 0.6]]), 12.5 * M, { bevel: 0.0012, band: 0, relief: "checker" });
      o.slab("steel", LOCK, mm([[-95, -0.4], [-112, 5.7, 20], [-134, 15, 30], [-158, 21, 2], [-158, 24.5], [-132, 20], [-95, 6]]), 11 * M, { bevel: 0.0028 });
      // The ring for his finger and the two triggers, one behind the other.
      o.slab("steel", TONE.black, mm([[-24, 48], [-27, 60, 12], [-38, 81.5, 15], [-64, 85.5, 30], [-96, 82, 18], [-114, 69, 16], [-134, 66.5, 5], [-136, 62], [-112, 50], [-100, 47]]), 11 * M, { bevel: 0.0036, hole: [mm([[-33, 53.5, 4], [-36.5, 62.5, 10], [-44, 76.5, 11], [-65, 79.7, 24], [-93.5, 76.3, 14], [-106.5, 64.5, 10], [-108, 54, 4]])] });
      for (const a of [0, -24]) o.slab("bare", 0x6d7274, mm([[a - 58, 48.5], [a - 48, 48.5], [a - 52, 58.5, 9], [a - 46.5, 72, 1.2], [a - 50, 74, 1.2], [a - 58.5, 62, 10]]), 6.4 * M, { bevel: 0.0022, steps: 1 });
      // The pin they turn around, the screws of the plate below.
      o.pin("bare", 0x5d6264, Y(PIN[0]), Z(PIN[1]), 6.3 * M, 44.5 * M, { seg: 18 }).bolt(Y(PIN[0]), Z(PIN[1]), 3.8 * M, 44.7 * M, { kind: "steel", hex: 0x3a4045, drive: "slot", turn: 0.9, high: 0.0004 }).bolt(Y(30), Z(37), 3.2 * M, 42.7 * M, { drive: "slot", turn: 2.1, high: 0.0006 });
      for (const s of [-1, 1]) o.stamp("БЕРЛОГА 12", s < 0 ? Y(8.5) : Y(60), Z(21), 5.2 * M, 42.5 * M, { side: s, kind: "bare", hex: 0x6d6860, fat: 0.14 });
      // The slot into which the hook of the barrels goes.
      o.slab("poly", TONE.dark, mm([[7, 14.7], [60, 14.7], [60, 20], [7, 20]]), 16.5 * M, { bevel: 0.0003, band: 0, steps: 1 });
    },
  },
  spring: {
    sound: "spring", act: "spring", from: [0.1, -0.04],
    draw(o) { o.coil(0xb9c5ca, Y(6), Y(82), Z(6), 6.4 * M, 1.5 * M, 9).lathe("bare", 0x6d7274, [[0, 1], [7.8, 1], [8.4, 1.6], [8.4, 5.4], [7.8, 6], [3.2, 6.4], [3.2, 60], [0, 60]].map(([r, a]) => [r * M, Y(a)]), Z(6), { seg: 14 }); },
  },
  barrels: {
    sound: "steel", act: "drop", from: [0.08, -0.05], swings: true,
    draw(o) {
      for (const s of [-1, 1]) {
        // Open behind, where the shells go in, thick there and slim from a hand's breadth on. The cut in front is bare, and the saw has left its marks.
        const x = s * APART * M, turn = (l) => l.map(([r, a]) => [r * M, Y(a)]);
        o.lathe("steel", TUBE, turn([[THICK - 1, 0], [THICK, 1], [THICK, 62], [12.6, 130], [11.7, 240], [MOUTH, LONG - 1]]), AXIS, { x, seg: 24, soot: [Y(400), Y(LONG), 0.45], cut: 0.0009 }).lathe("bare", 0x5d6264, turn([[10.4, 64], [10.4, 2], [12, 2], [12, 0], [THICK - 0.9, 0]]), AXIS, { x, seg: 20, dirt: 0.2 });
        o.lathe("bare", 0x7b8184, [[MOUTH - 0.1, LONG - 1.4], [MOUTH - 0.1, LONG - 0.3], [MOUTH - 0.5, LONG], [9.4, LONG], [9.2, LONG - 2]].map(([r, a]) => [r * M, Y(a)]), AXIS, { x, seg: 24 }).bore(Y(LONG - 1), AXIS, 9.3 * M, x, 0.05);
      }
      // The rib between them, matt above so that it does not dazzle, and the lower one.
      o.slab("steel", TUBE, mm([[0.4, -16.4, 0.5], [16, -15.8], [LONG - 1.5, -13.2, 0.6], [LONG - 1.5, -3], [0.4, -3]]), 9.6 * M, { bevel: 0.0012, band: 0 }).slab("steel", TUBE, mm([[70, 3], [LONG - 1.5, 3], [LONG - 1.5, 10.4], [70, 13]]), 9 * M, { bevel: 0.0012, band: 0 });
      o.slab("steel", TONE.black, mm([[20, -16.5], [LONG - 24, -14.1], [LONG - 24, -13], [20, -15]]), 6.4 * M, { bevel: 0.0005, band: 0, relief: "ribs", rub: 0.15, dirt: 0.25 });
      // The hook that holds them on the pin.
      o.slab("steel", TONE.slate, mm([[14, 9], [80, 9], [81, 24, 4], [76, 31], [67, 30.5], [61.5, 35], [60, 46.5, 1.5], [50, 46.5, 3], [43, 28, 6], [26, 24, 4], [14, 18, 3]]), 16 * M, { bevel: 0.002, steps: 1 });
      // A sight that has been put on again after the saw: a small blade, and a band of steel that holds it.
      o.hull("steel", TONE.graphite, [[LONG - 22, 0.5], [LONG - 21.5, 1.1], [LONG - 12.5, 1.1], [LONG - 12, 0.5]].map(([a, g]) => pair(a, MOUTH, g)), { wrap: true, bevel: 0.0004, crease: 0.9 }).slab("steel", TONE.black, mm([[LONG - 23, -14], [LONG - 19, -19.5, 0.8], [LONG - 14.5, -20.5, 0.8], [LONG - 11.5, -14]]), 3.4 * M, { bevel: 0.001 }).ball("brass", 0xc08a3c, Y(LONG - 15), Z(-20), 1.9 * M);
      // And tape, where he takes hold of it when the wood gets hot.
      for (const turn of wound([[300, 17, 2], [312, 18, 1], [325, 17, -2], [337, 19, 2.5], [351, 17, 0]], (a, g, lean) => pair(a, thickAt(a), g, lean))) o.hull("tape", 0x2a2823, turn, { wrap: true, open: true, fine: 1.7 });
    },
  },
  fore: {
    sound: "wood", act: "settle", from: [0.05, 0.09], swings: true,
    draw(o) {
      o.hull("oiled", WOOD, [84, 90, 100, 112, 128, 146, 166, 186, 206, 224, 240, 254, 266, 276, 284].map((a) => level(FORE.ring(Y(a)), 1.5)), { bevel: 0.0012, worn: 0.5 });
      // A tip of black horn.
      o.hull("poly", 0x191817, [282.5, 290, 295, 298].map((a) => level(FORE.ring(Y(a), (a < 285 ? 0.5 : a < 296 ? 0.2 : -2.5) * M), 1.2)), { bevel: 0.0012, worn: 0.5 });
      // Diamonds cut into both sides of it.
      for (const s of [-1, 1]) o.hull("oiled", 0x2a170b, FORE.field(Y(112), Y(258), 12, (u) => { const k = 1 - max(0, abs(u - 0.5) * 2 - 0.72) / 0.5, c = s * 0.335 * P, w = 0.135 * P * k; return [c - w, c + w]; }, 0.5 * M), { relief: "checker", bevel: 0.0005, worn: 0.4, crease: 0.9 });
      // The iron that runs on the joint, and the catch below.
      o.slab("steel", LOCK, mm([[81, 13.5], [97, 13.5], [97, 41, 4], [86, 50.5, 6], [76, 54, 1.5], [75, 51.3], [79.6, 48], [82.6, 43], [83, 37], [81.6, 30.5], [80, 24]]), 40 * M, { bevel: 0.0042, steps: 2 });
      o.slab("steel", TONE.graphite, mm([[176, 38.5], [218, 38, 2], [216, 43.2, 2.5], [180, 44.2, 3]]), 15 * M, { bevel: 0.0032 });
    },
  },
  shells: {
    sound: "shells", act: "slip", from: [-0.12, 0], swings: true, lie: "belly",
    draw(o) { for (const s of [-1, 1]) shell(o, [s * APART * M, Y(0.4), AXIS], [s * APART * M, Y(60), AXIS]); },
  },
};
