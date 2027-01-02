// His rifle, part by part: the long one a hunter waits with for hours in the snow. A slim dark barrel, a round case with a bolt one works by hand, a scope, and under all of it one piece
// of dark wood from the heel to the tip. He has wound pale cloth around it where his hands lie, against the cold and so that it is white in the white, tied leather onto the comb for his
// cheek, and scratched into the butt what he has hit. A strap hangs from it. Drawn with the brush of gunforge.js, in millimetres: forward from the middle of his weapon, down from the bore.
import { TONE, ruler } from "./gunmetal.js";
import { band, flowing, girdle, loft, shaft, slots, wound } from "./gunforge.js";

const { PI: P, abs, cos, max, min, sin } = Math;
export const { M, Y, Z, mm } = ruler(0.001305, 0, -0.014);
export const LONG = 766, MOUTH = 12.4;
const AXIS = Z(0), STEEL = 0x24292e, WOOD = 0x28180f, CLOTH = 0x8d8672, GLASS = -50;
const cuts = (l) => l.map(([a, top, low, half, p, e]) => [Y(a), Z(top), Z(low), half * M, p, e]), turn = (l) => l.map(([r, a]) => [r * M, Y(a)]), at3 = (l) => l.map(([x, a, b]) => [x * M, Y(a), Z(b)]);

// ---------- wood ----------
const STOCK = loft(cuts([
  [442, -9, 20, 14.5, 2.3, 0], [434, -11, 29, 18, 2.4, 0], [405, -12, 36, 20.4, 2.6, 0], [340, -13, 40.5, 21.8, 2.7, 0], [260, -14, 44, 22.8, 2.8, 0], [190, -15, 47, 24, 3, 0], [100, -15, 49, 24.4, 3.1, 0], [40, -12, 50, 23.4, 3, 0],
  [14, -4, 56, 21.4, 2.7, 0], [-6, 6, 76, 19.4, 2.5, 0], [-24, 14, 102, 18.8, 2.4, 0], [-38, 18.3, 115, 18.8, 2.3, 0], [-52, 19.6, 114, 18.8, 2.3, 0], [-66, 18, 99, 18.8, 2.4, 0], [-84, 14.5, 85, 19, 2.5, 0.05],
  [-112, 11.6, 83, 19.5, 2.7, 0.12], [-165, 12, 96, 20.5, 2.8, 0.16], [-232, 15, 115, 21, 2.9, 0.14], [-262, 20, 123, 21, 3, 0.1], [-288, 27.5, 130, 21.2, 3, 0.08], [-336, 33, 143, 21.5, 3.1, 0.06],
]), 24);
// Cut off flat where the steel lies in it, and a little aslant at the heel.
const slope = (a) => 6 * max(0, min(1, (-a - 240) / 90)) * M, cut = (a, grow = 0) => {
  const ring = STOCK.ring(Y(a), grow * M, slope(a)), z = Z(1.5 - grow), low = ring.map((p) => a > -24 && p[2] < z);
  return { pts: ring.map(([x, y, c], i) => [x, y, low[i] ? z : c]), rub: ring.map((_, i) => (low[i] !== low[(i + 1) % 24] || low[i] !== low[(i + 23) % 24] ? 0.5 : 0)) };
};
// How thick the barrel is, and how thick the scope.
const BARREL = [[14.6, 205], [14.2, 222], [11.8, 300], [10.9, 420], [10.4, 724]], TUBE = [[20.4, -14], [21.8, -12], [21.8, 18], [19.4, 24], [19.4, 46], [15.2, 56], [15.2, 226], [18, 240], [27.5, 272], [29.4, 284], [29.4, 306], [30.2, 308], [30.2, 314], [28.6, 315.5]];
const line = (l, a) => { const i = max(1, l.findIndex((p) => p[1] >= a)), [r, x] = l[i - 1], [s, y] = l[i]; return r + ((s - r) * (a - x)) / (y - x); };
const circle = (r, a, b, lean = 0, n = 18) => Array.from({ length: n }, (_, i) => { const w = (i / n) * 2 * P; return [sin(w) * r * M, Y(a + lean * cos(w)), Z(b + cos(w) * r)]; });
// A band around wood and barrel together, where he holds it: also for what he hangs below it, see gunextras.js.
export const hand = (y, grow) => { const a = (y - Y(0)) / M; return girdle([circle(a < 206 ? 17.6 : line(BARREL, a), a, 0), STOCK.ring(y)], grow); };
const leaning = (ring, lean) => { const b = ring.map((p) => p[2]), lo = min(...b), hi = max(...b); return ring.map(([x, y, z]) => [x, y + lean * M * (((z - lo) / (hi - lo)) * 2 - 1), z]); };
// A round of brass with its bullet, lying parallel to the barrel.
const round = (o, a, b) => o.lathe("brass", 0x94702f, turn([[0, a], [5.6, a], [6, a + 0.8], [6, a + 2], [5.2, a + 3.4], [5.9, a + 5], [5.7, a + 40], [4.3, a + 45], [4.3, a + 51]]), Z(b), { seg: 14, cut: 0.0006 }).lathe("brass", TONE.copper, turn([[4, a + 50.5], [3.9, a + 56], [2.8, a + 64], [1, a + 70.4], [0, a + 71]]), Z(b), { seg: 14 });
// The box of the magazine, so much longer: also for the larger one.
export function clip(o, more = 0) {
  for (const [a, b] of [[131, 24.5], [132, 36]]) round(o, a, b);
  const low = 116 + more, s = 0.085 * more;
  o.slab("steel", TONE.black, mm([[127, 29, 1], [129, 21.5, 2], [150, 20, 2], [151, 31, 1], [206, 31, 1], [207, 60, 30], [213 + s, low - 4], [135 + s, low], [128, 60, 30]]), 26 * M, { bevel: 0.0056, steps: 2, pocket: slots(3, 0, 0, 0, 0, 0).map((_, i) => ({ pts: mm([[140 + i * 23, 64, 2], [147 + i * 23, 64, 2], [151 + i * 23 + s, low - 17 - i * 1.2, 2], [144 + i * 23 + s, low - 17 - i * 1.2, 2]]), deep: 0.0026, rim: 0.0014, plain: true })) });
  if (more) o.slab("tape", 0x35372a, mm([[133 + s * 0.72, low - 48], [210.8 + s * 0.72, low - 52], [212 + s * 0.9, low - 24], [134.2 + s * 0.9, low - 20]]), 27.6 * M, { bevel: 0.0064, steps: 2, down: true });
  o.slab("paint", TONE.ochre, mm([[134 + s, low - 13, 0, 0.2], [211.8 + s, low - 16.5, 0, 3.5], [212.3 + s, low - 9.2, 0, 0.2], [134.5 + s, low - 5.7, 0, 3.5]]), 26.5 * M, { bevel: 0.0046, band: 0.003 }).slab("poly", TONE.poly, mm([[130.5 + s, low - 3.6, 2], [217 + s, low - 7.6, 2], [218.5 + s, low + 0.6, 3], [131 + s, low + 5.4, 3]]), 30.5 * M, { bevel: 0.0046, steps: 2 });
}

export const RIFLE = {
  stock: {
    sound: "wood", from: [0, 0.05],
    draw(o) {
      o.hull("oiled", WOOD, [440, 436, 430, 420, 404, 384, 360, 330, 296, 262, 226, 190, 150, 110, 72, 42, 26, 14, 5, -3, -10, -17, -24, -30, -36, -42, -48, -54, -60, -67, -75, -85, -98, -115, -138, -165, -195, -222, -240, -254, -266, -278, -292, -310, -323].map((a) => cut(a)), { bevel: 0.0012, worn: 0.4 });
      o.hull("steel", TONE.black, [-322.6, -324.8].map((a) => cut(a, 0.5)), { bevel: 0.0006 }).hull("rubber", TONE.rubber, [[-324.6, 0.4], [-327, 0.9], [-334, 0.7], [-336.6, -1.2], [-337.4, -4]].map(([a, g]) => STOCK.ring(Y(a), g * M, slope(-330))), { bevel: 0.001, worn: 0.3, crease: 0.8 });
      // Diamonds where his hand lies.
      for (const s of [-1, 1]) o.hull("oiled", 0x1e120b, STOCK.field(Y(-64), Y(-9), 9, (u) => { const k = 0.1 + 0.075 * min(1, 5 * min(u + 0.1, 1.12 - u)), c = 0.37 + 0.03 * u; return [s * (c - k) * P, s * (c + k) * P]; }, 0.5 * M), { relief: "checker", bevel: 0.0005, worn: 0.4, crease: 0.9 });
      // Leather for his cheek, tied on with cord.
      const pad = [1.28, 1.06, 1.02, 1.02, 1.06, 1.3], soft = (u) => { const i = min(4, (u * 5) | 0), t = u * 5 - i; return 0.5 * P * (pad[i] + (pad[i + 1] - pad[i]) * t); };
      o.hull("hide", 0x33241a, STOCK.field(Y(-226), Y(-112), 12, (u) => [soft(u), 2 * P - soft(u)], 4.4 * M, 15), { wrap: true, bevel: 0.0014, worn: 0.5, crease: 0.9 });
      for (const a of [-207, -169, -131]) o.hull("cord", TONE.cord, [[a - 3.8, 3.4], [a - 3.2, 6.2], [a + 3.2, 6.2], [a + 3.8, 3.4]].map(([u, g]) => STOCK.ring(Y(u), g * M)), { wrap: true, open: true });
      // Scratched into it: one line for each, the fifth across.
      const near = (a) => STOCK.at(Y(a))[2], tally = (a0, b0, n) => { for (let i = 0; i < n; i++) { const a = a0 + i * 4.6, wide = 2 * near(a) + 0.0002; if (i < 4) o.line(0x8a6c4a, [Y(a + (i % 2) * 0.5), Z(b0 + (i % 3) * 0.6)], [Y(a + 1), Z(b0 + 14 - (i % 2))], 1 * M, wide, { kind: "paint", one: -1 }); else o.line(0x8a6c4a, [Y(a0 - 3), Z(b0 + 11)], [Y(a0 + 17.5), Z(b0 + 3.4)], 1 * M, wide, { kind: "paint", one: -1 }); } };
      tally(-312, 62, 5); tally(-286, 61, 5); tally(-260.5, 60, 3);
      // Cloth where his other hand lies, with the end of it hanging down.
      for (const l of wound([[286, 21, 3, 1.1], [302, 22, -2, 1.1], [319, 21, 4, 1.2], [335, 23, 1, 1.1], [353, 21, -3, 1.2], [369, 20, 2, 1]], (a, g, lean) => leaning(hand(Y(a), g * M), lean))) o.hull("tape", CLOTH, l, { wrap: true, open: true, fine: 1.8, dirt: 0.12 });
      o.hull("tape", CLOTH, band(flowing(at3([[-21, 292, 30], [-26.5, 290, 42], [-26, 293, 56], [-28.5, 291, 70]]), 4), [13, 13, 13, 12.5, 12.5, 12.5, 12.5, 12.5, 12, 12, 12, 11.5, 9].map((v) => v * M), 1.2 * M, [0, 1, 0]), { wrap: true, bevel: 0, crease: 0.9, fine: 1.8, dirt: 0.18 });
      // Where the strap is hooked in.
      o.wire("steel", TONE.slate, at3([[-7, -262, 124], [-8, -262, 132], [-6, -262, 136.5], [0, -262, 137.5], [6, -262, 136.5], [8, -262, 132], [7, -262, 124]]), 1.5 * M, 6).pin("steel", TONE.slate, Y(408), Z(18), 4.4 * M, 9 * M, { x: 21 * M, seg: 12 }).wire("steel", TONE.slate, at3([[24, 402.5, 18], [25, 401.5, 27], [26.5, 404, 31], [27, 408, 32], [26.5, 412, 31], [25, 414.5, 27], [24, 413.5, 18]]), 1.5 * M, 6);
      o.hull("hide", 0x3a281b, band(flowing(at3([[26, 409, 31], [29, 399, 43], [34, 356, 78], [37, 270, 114], [37, 170, 137], [35, 50, 151], [30, -70, 157], [19, -180, 155], [5, -244, 145], [0, -262, 138]]), 5), 25 * M, 2.6 * M, [0.55, 0, 0.84]), { wrap: true, bevel: 0.0005, worn: 0.5, crease: 0.9 });
      o.hull("steel", TONE.slate, band(at3([[38, 246, 121.5], [38.4, 222, 127.2]]), 29 * M, 4.4 * M, [0.55, 0, 0.84]), { bevel: 0.0008 });
    },
  },
  trigger: {
    sound: "click", act: "tap", from: [0, -0.07],
    // Its upper half stands out of the wood, and that is where the case lies afterwards.
    draw(o) {
      o.slab("steel", TONE.slate, mm([[32, -7, 2], [96, -7, 2], [98, 20, 2], [90, 47], [38, 47], [30, 16, 2]]), 21 * M, { bevel: 0.0024, pocket: [mm([[40, -1, 1.5], [88, -1, 1.5], [88, 14, 1.5], [40, 14, 1.5]])] }).pin("bare", 0x6d7274, Y(46), Z(24), 2.6 * M, 23 * M).pin("bare", 0x6d7274, Y(82), Z(24), 2.6 * M, 23 * M);
      // The long plate below, the ring for his finger and the blade.
      o.slab("steel", TONE.black, mm([[12, 45.5, 1], [226, 44.5, 1], [229, 48.5, 2], [220, 51.6, 2], [114, 52.4], [24, 52.8, 2], [11, 51, 3]]), 27 * M, { bevel: 0.0026 }).slab("steel", TONE.black, mm([[118, 46], [221, 45.5], [220, 56, 2.5], [120, 57.5, 2.5]]), 33 * M, { bevel: 0.0034 });
      o.slab("steel", TONE.black, mm([[24, 50], [30, 66, 12], [45, 83, 13], [66, 86.5, 20], [92, 81.5, 16], [106, 66, 12], [112, 50]]), 12 * M, { bevel: 0.0034, hole: [mm([[33, 54.5, 4], [38, 66, 9], [49.5, 78, 9], [66, 80.6, 16], [88.5, 76.6, 11], [99.5, 63.5, 8], [102, 54.5, 4]])] });
      o.slab("bare", 0x6d7274, mm([[61, 50], [72, 50], [68.4, 60, 10], [73.5, 75, 1.2], [70, 76.6, 1.2], [61, 63, 10]]), 7.4 * M, { bevel: 0.0022, steps: 1 });
      for (const a of [17.5, 224]) o.bolt(Y(a), Z(48.4), 2.9 * M, 27 * M, { drive: "none", high: 0.0004 });
    },
  },
  barrel: {
    sound: "steel", from: [0.1, -0.04],
    draw(o) {
      // The round case: closed behind and in front, and between them open at the side from which one looks: there the bolt runs.
      const pipe = (a, b, r, low) => turn([[low, a], [r - 1, a], [r, a + 1], [r, b - 1], [r - 1, b], [low, b]]), arc = (r, n = 15) => Array.from({ length: n }, (_, i) => { const w = ((118 + (i / (n - 1)) * 258) * P) / 180; return [-sin(w) * r * M, Z(-cos(w) * r)]; });
      o.lathe("steel", STEEL, pipe(18, 96, 17.6, 10.6), AXIS, { seg: 22 }).lathe("steel", STEEL, pipe(182, 208, 17.8, 9), AXIS, { seg: 22 }).bar("steel", STEEL, Y(95), Y(183), [...arc(17.4), ...arc(11.2).reverse()], { bevel: 0.0007 }).lathe("steel", TONE.dark, turn([[9.6, 182.2], [0, 181]]), AXIS, { seg: 16, dirt: 0.6 });
      // What of it lies in the wood, and the tongue on the wrist.
      o.slab("steel", STEEL, mm([[-4, 4], [204, 6], [204, 19, 2], [190, 24, 2], [180, 20], [126, 20], [24, 20, 2], [-4, 14, 3]]), 31 * M, { bevel: 0.003 }).slab("steel", STEEL, mm([[24, -7], [4, -0.6, 16], [-34, 15, 30], [-57, 18, 2], [-57, 26], [24, 26]]), 14 * M, { bevel: 0.0022, steps: 1 });
      o.stamp("СТУЖА 7", Y(37), Z(-6), 5 * M, 34.6 * M, { kind: "bare", hex: 0x6a7073, fat: 0.14 }).stamp("СТУЖА 7", Y(74), Z(-6), 5 * M, 34.6 * M, { side: 1, kind: "bare", hex: 0x6a7073, fat: 0.14 });
      for (const a of [28, 88]) o.pin("bare", 0x5d6264, Y(a), Z(12), 2.4 * M, 32.6 * M, { seg: 12 });
      // The barrel: thick where the shot begins, then long and slim, and at its mouth a nut one can screw off.
      o.lathe("steel", STEEL, turn([...BARREL, [MOUTH - 1, 725], [0, 725]]), AXIS, { seg: 24 }).lathe("steel", TONE.black, turn([[MOUTH - 1.4, 723], [MOUTH, 724.5], [MOUTH, 748]]), AXIS, { seg: 20, relief: "flutes" }).lathe("steel", TONE.black, turn([[MOUTH, 748], [MOUTH, LONG - 2], [MOUTH - 2, LONG], [6.4, LONG], [4.6, LONG - 3]]), AXIS, { seg: 20, soot: [Y(720), Y(LONG), 0.5] }).bore(Y(LONG - 2.6), AXIS, 4.7 * M, 0, 0.03);
      // The blade in front, for the day on which the glass breaks.
      o.slab("steel", TONE.black, mm([[672, -8], [678, -14, 3], [700, -15.5, 2], [709, -13, 3], [712, -8]]), 12 * M, { bevel: 0.0028 }).slab("steel", TONE.black, mm([[688, -14], [692, -25.5, 1], [697.5, -25.5, 1], [704, -14]]), 3 * M, { bevel: 0.0009 }).pin("paint", TONE.chalk, Y(692.6), Z(-23), 1.6 * M, 3.4 * M, { seg: 8 });
      // A rail over the case, for the scope.
      o.rail("steel", TONE.black, Y(14), Y(207), Z(-16.2), { wide: 21 * M, high: 9 * M, pitch: 10.6 * M });
      // And cloth again, around the middle of the barrel.
      for (const l of wound([[486, 20, 3, 1], [501, 21, -2, 1.2], [517, 20, 3, 1.1], [532, 20, 0, 1]], (a, g, lean) => circle(line(BARREL, a) + g, a, 0, lean))) o.hull("tape", CLOTH, l, { wrap: true, open: true, fine: 1.8, dirt: 0.12 });
    },
  },
  spring: {
    sound: "spring", act: "spring", from: [-0.16, 0, -0.03], inside: true,
    // It lies open in the case until the bolt is pushed over it.
    draw(o) { o.coil(0xb9c5ca, Y(97), Y(178), AXIS, 6.4 * M, 1.3 * M, 11).lathe("bare", 0x83888a, turn([[0, 92], [3, 92], [3, 172], [1.4, 176], [1.4, 181], [0, 181]]), AXIS, { seg: 12 }); },
  },
  bolt: {
    sound: "bolt", act: "rack", from: [-0.14, 0], back: 0.1,
    // Bare from a thousand times up, back, forward and down. The arm with its knob stands off to the side.
    draw(o) {
      o.lathe("bare", 0x84898b, turn([[0, 22], [9.2, 22], [9.2, 170], [10.4, 171], [10.4, 179], [8.6, 180.4], [0, 180.4]]), AXIS, { seg: 18 }).lathe("bare", 0x777c7f, turn([[9, 5], [13.4, 5], [13.8, 6], [13.8, 16.4], [13.4, 17.4], [9, 17.4]]), AXIS, { seg: 18 });
      o.lathe("steel", TONE.black, turn([[0, -52], [6, -52], [8.6, -50], [9.4, -42], [12.4, -36], [12.8, -18], [12.8, 4.8], [9, 4.8]]), AXIS, { seg: 18 }).lathe("bare", 0x777c7f, turn([[0, -57.5], [3.6, -57.5], [4.4, -56.5], [4.4, -50]]), AXIS, { seg: 14 });
      o.slab("steel", TONE.slate, mm([[126, -3.2, 1], [170, -3.2, 1], [170, 1.4, 1], [126, 1.4, 1]]), 3 * M, { x: -8.4 * M, bevel: 0.0008, band: 0 });
      o.hull("bare", 0x777c7f, flowing(at3([[-9, 11, 3], [-17, 11.4, 6.5], [-25.5, 10, 16], [-30.5, 6, 31], [-33.5, 1, 45], [-35, -2, 53]]), 3).map((p, i, l) => { const q = l[min(i + 1, l.length - 1)], b = l[max(0, i - 1)], d = p.map((v, k) => v + q[k] - b[k]); return shaft(p, d, [[(5.4 - i * 0.1) * M, 0]], 10)[0]; }), { bevel: 0, crease: 1 });
      o.ball("steel", TONE.black, Y(-3.5), Z(58), 9.2 * M, { x: -35.6 * M });
    },
  },
  scope: {
    sound: "click", act: "glint", from: [0.05, -0.08],
    draw(o) {
      const z = Z(GLASS);
      o.lathe("steel", 0x1f2326, turn([[17.4, -10], [17.4, -14], ...TUBE, [26.4, 315.5], [26.2, 300]]), z, { seg: 24, cut: 0.0009 });
      // Glass: dark, with the colour that good glass has.
      o.lathe("lens", 0x262c4e, turn([[26.6, 301], [18, 303.6], [0, 305.4]]), z, { seg: 20 }).lathe("lens", 0x35566a, turn([[0, -11.4], [17.6, -10]]), z, { seg: 20 });
      o.lathe("rubber", TONE.rubber, turn([[21.9, -11], [22.8, -9.6], [22.8, 12], [21.9, 13.4]]), z, { seg: 24, relief: "flutes" }).lathe("steel", TONE.black, turn([[19.6, 30], [21, 30.8], [21, 42.6], [19.6, 43.4]]), z, { seg: 24, relief: "flutes" }).lathe("bare", 0x5d6264, turn([[19.5, 27.4], [19.9, 27.6], [19.9, 28.6], [19.5, 28.8]]), z, { seg: 24 });
      // Two rings hold it on the rail.
      for (const a of [70, 176]) {
        o.lathe("steel", TONE.slate, turn([[15, a - 9.6], [18.2, a - 9.6], [18.6, a - 9], [18.6, a + 9], [18.2, a + 9.6], [15, a + 9.6]]), z, { seg: 24 }).slab("steel", TONE.slate, mm([[a - 9, -36], [a + 9, -36], [a + 11.5, -24, 2], [a + 11.5, -17.4, 1.5], [a - 11.5, -17.4, 1.5], [a - 11.5, -24, 2]]), 24 * M, { bevel: 0.0028 });
        for (const s of [-1, 1]) for (const d of [-5, 5]) o.bolt(Y(a + d), Z(GLASS), 2.9 * M, 38 * M, { side: s, high: 0.0008, turn: a + d });
        o.bolt(Y(a), Z(-21.2), 4.4 * M, 25.4 * M, { kind: "bare", hex: 0x6d7274, side: -1, high: 0.003, turn: a });
      }
      // The two wheels one turns until the shot lies in the middle: one above, one at the side.
      const wheel = (from, to) => { o.hull("steel", TONE.black, shaft(from, to, [[11.6, 0], [11.6, 5], [9.4, 5.6], [9.4, 7]].map(([r, t]) => [r * M, t * M]), 20), { crease: 0.5, wrap: true, bevel: 0.0005 }).hull("steel", TONE.graphite, shaft(from, to, [[10.6, 6.6, 0.7], [11.6, 7.6, 0.7], [11.6, 15.4, 0.7], [10.6, 16.4, 0.7]].map(([r, t, e]) => [r * M, t * M, e]), 20), { crease: 0.5, wrap: true, bevel: 0.0005, relief: "flutes" }); };
      wheel([0, Y(122), Z(GLASS - 14)], [0, Y(122), Z(GLASS - 40)]); wheel([-14 * M, Y(122), z], [-40 * M, Y(122), z]);
      o.slab("steel", 0x1f2326, mm([[106, GLASS - 14], [110, GLASS - 16.6, 3], [134, GLASS - 16.6, 3], [138, GLASS - 14], [138, GLASS + 12, 6], [132, GLASS + 16.4, 3], [112, GLASS + 16.4, 3], [106, GLASS + 12, 6]]), 31 * M, { bevel: 0.007, steps: 3 });
      // Cloth around its thick end: a glint would betray him.
      for (const l of wound([[232, 20, 2, 1], [246, 20, -2, 1.3], [260, 19, 2.5, 1.1], [273, 18, -1, 1.2], [285, 18, 1, 1]], (a, g, lean) => circle(line(TUBE, a) + g, a, GLASS, lean, 22))) o.hull("tape", CLOTH, l, { wrap: true, open: true, fine: 1.8, dirt: 0.12 });
    },
  },
  mag: { sound: "mag", act: "slam", from: [0.02, 0.12], draw(o) { clip(o); } },
};
