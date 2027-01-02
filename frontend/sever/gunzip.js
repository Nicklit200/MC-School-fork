// What he nails together with his own hands on the first evening: a piece of water pipe, a piece of a fence, a bolt, three nails and blue tape. It fires once, and nobody knows whether it will do so
// again. It is meant to look like that: cut with a knife, burnt, wound with a rag, and still one takes it seriously. Drawn with the brush of gunforge.js, in millimetres: forward from
// where his hand is, down from the middle of the pipe.
import { TONE, ruler } from "./gunmetal.js";
import { band, flowing, girdle, hexagon, shaft, wound } from "./gunforge.js";

const { PI: P, abs, cos, max, min, sign, sin } = Math;
export const { M, Y, Z, mm } = ruler(0.00196, 0, -0.03);
const AXIS = Z(0), PIPE = 13.6, WIDE = 19, WOOD = 0x3c2a1b, BLUE = 0x173159, RUST = 0x30221b, RAG = 0x4d483b;
const turn = (l) => l.map(([r, a, ...more]) => [r * M, Y(a), ...more]), at3 = (l) => l.map(([x, a, b]) => [x * M, Y(a), Z(b)]);

// The piece of wood: chopped into shape with a few strokes, every edge cut off flat.
const SHAPE = [[-34, 9.5, 4], [193, 9.5, 3], [200, 21, 5], [184, 36, 9], [66, 41.5, 12], [37, 51, 12], [24, 76, 20], [19, 110, 24], [22, 141, 5], [16, 148, 5], [-43, 142, 6], [-48, 135, 6], [-38, 104, 40], [-30, 70, 24], [-37, 42, 12], [-36, 17, 6]];
// Once around pipe and wood together.
const low = (a) => (a > 66 ? 41.5 - ((a - 66) / 118) * 5.5 : 41.5 + (66 - a) * 0.3), leaning = (ring, lean) => { const b = ring.map((p) => p[2]), lo = min(...b), hi = max(...b); return ring.map(([x, y, z]) => [x, y + lean * M * (((z - lo) / (hi - lo)) * 2 - 1), z]); };
const around = (a, g = 0, lean = 0) => leaning(girdle([Array.from({ length: 16 }, (_, i) => [sin((i / 8) * P) * PIPE * M, Y(a), Z(cos((i / 8) * P) * PIPE)]), at3([[-WIDE, a, 14], [WIDE, a, 14], [WIDE, a, low(a) - 7], [WIDE - 7, a, low(a)], [7 - WIDE, a, low(a)], [-WIDE, a, low(a) - 7]])], g * M, 26), lean);
// Once around the grip, at a height.
const grip = (b, g = 0, lean = 0) => { const u = (b - 76) / 65, front = 24 - 5 * sin(min(1, max(0, u)) * P * 0.75) + 1.5 * u, back = -31.5 - 14 * max(0, u) ** 1.2; return Array.from({ length: 22 }, (_, i) => { const w = ((i + 0.5) / 22) * 2 * P, c = cos(w), s = sin(w), q = (v) => sign(v) * abs(v) ** 0.36, a = (front + back) / 2 + q(c) * ((front - back) / 2 + 0.6 + g); return [q(s) * (WIDE - 0.4 + g) * M, Y(a), Z(b + lean * c)]; }); };
// A nail from one point to another, its head at the first.
const nail = (o, from, to, r = 1.9, hex = 0x6a6f71) => o.hull("bare", hex, shaft(at3([from])[0], at3([to])[0], [[r * 2.1, 0, 0.6], [r * 2.3, 0.4, 0.8], [r * 2.3, 1.5, 0.8], [r, 1.9], [r, 1000]].map(([v, t, e]) => [v * M, min(t * M, Math.hypot(...to.map((c, i) => c - from[i])) * M), e]), 10), { crease: 0.5, bevel: 0, dirt: 0.2 });

export const ZIPGUN = {
  wood: {
    sound: "wood", from: [0, 0.05],
    draw(o) {
      o.slab("oiled", WOOD, mm(SHAPE), WIDE * 2 * M, { bevel: 0.0135, steps: 1, rub: 0.8, dirt: 0.1 });
      // The groove for the pipe is black from being burnt out.
      o.slab("oiled", 0x140c07, mm([[-30, 8.8], [192, 8.8], [192, 13], [-30, 13]]), 22 * M, { bevel: 0.0005, band: 0 });
      // A crack on the other side, and the nails that are meant to hold it.
      for (const [p, q] of [[[196, 20], [150, 22.4]], [[150, 22.4], [112, 20.6]], [[146, 22.4], [132, 26.5]]]) o.line(0x120a06, [Y(p[0]), Z(p[1])], [Y(q[0]), Z(q[1])], 1.3 * M, WIDE * 2 * M, { kind: "poly", one: 1 });
      for (const [a, b] of [[-20, 27], [14, 31]]) nail(o, [-WIDE - 1.6, a, b], [-WIDE + 6, a, b + 0.6], 1.9);
      nail(o, [WIDE + 1.6, -12, 26], [WIDE - 6, -12, 26]); nail(o, [WIDE + 1.6, 132, 27], [WIDE - 6, 132, 27]);
      // One of them went wrong and has been beaten flat.
      o.wire("bare", 0x6a6f71, at3([[-WIDE + 2, 36, 27], [-WIDE - 1.4, 36.4, 27.2], [-WIDE - 1.8, 40, 29.5], [-WIDE - 1.5, 50, 34]]), 1.7 * M, 6);
      // The trigger is a nail as well, bent over the edge of the table, and before it a strip of sheet steel.
      o.wire("bare", 0x777c7f, flowing(at3([[0, 46, 38], [0, 45.4, 52], [0, 43, 63], [0, 46.5, 74], [0, 52, 81]]), 3), 2.3 * M, 8).hull("bare", 0x777c7f, shaft(at3([[0, 51.2, 80.2]])[0], at3([[0, 54.6, 84.6]])[0], [[4.6 * M, 0, 0.6], [5 * M, 0.5 * M, 0.8], [5 * M, 1.6 * M, 0.8]], 12), { crease: 0.5, bevel: 0.0004 });
      o.hull("steel", 0x3a4045, band(flowing(at3([[0, 94, 38.6], [0, 88, 41.6], [0, 85, 52], [0, 84, 76], [0, 74, 92], [0, 50, 95.5], [0, 26, 88], [0, 20, 90]]), 4), 13 * M, 1.6 * M), { bevel: 0.0004, crease: 0.9, worn: 0.8 });
      for (const a of [91]) nail(o, [0, a, 42.6], [0, a, 30], 1.9);
      // A rag around the grip, and string around the rag.
      for (const l of wound([[78, 17, 2, 1.2], [90, 18, -2.5, 1.4], [103, 17, 2.5, 1.2], [115, 18, -1, 1.5], [127, 14, 1.5, 1.2]], grip)) o.hull("tape", RAG, l, { wrap: true, open: true, fine: 1.5, dirt: 0.25 });
      for (const b of [83, 130]) o.hull("cord", 0x6d5f42, [[b, 1.6], [b + 0.6, 4.4], [b + 5.4, 4.4], [b + 6, 1.6]].map(([u, g]) => grip(u, g)), { wrap: true, open: true });
      // Burnt in with the same hot nail.
      o.stamp("НЕ ТРЯСТИ", Y(99.5), Z(21.5), 7.4 * M, WIDE * 2 * M, { kind: "poly", hex: 0x120a06, fat: 0.2 });
    },
  },
  tube: {
    sound: "steel", from: [0.09, -0.03],
    draw(o) {
      // Water pipe: brown from years, blue from the fire where it got hot, black at its mouth. In front the thread is still on it.
      o.lathe("steel", RUST, turn([[0, 30], [PIPE, 30], [PIPE, 272], [PIPE - 0.9, 274], [PIPE - 0.9, 303]]), AXIS, { seg: 22, dirt: 0.16, soot: [Y(210), Y(306), 0.6] });
      for (let i = 0; i < 9; i++) o.lathe("bare", 0x5d6264, turn([[PIPE - 1, 276 + i * 2.9], [PIPE + 0.1, 277.1 + i * 2.9], [PIPE + 0.1, 277.7 + i * 2.9], [PIPE - 1, 278.8 + i * 2.9]]), AXIS, { seg: 18, dirt: 0.25, soot: [Y(262), Y(306), 0.5] });
      o.lathe("bare", 0x5d6264, turn([[PIPE - 1, 302], [PIPE - 1, 305], [PIPE - 1.8, 306], [9.6, 306], [9.2, 303]]), AXIS, { seg: 20, soot: [Y(286), Y(306), 0.5] }).bore(Y(303.4), AXIS, 9.4 * M, 0, 0.05);
      // The sleeve it is screwed into, cast and rough, and behind it a cap with eight sides.
      o.lathe("steel", 0x2b2724, turn([[PIPE, 8], [18.2, 8], [19, 9.4], [19, 14.6], [17.4, 16], [17.4, 38], [19, 39.4], [19, 44.6], [18.2, 46], [PIPE, 46]]), AXIS, { seg: 20, dirt: 0.2 });
      const eight = (r) => Array.from({ length: 8 }, (_, i) => { const w = ((i + 0.5) / 8) * 2 * P; return [sin(w) * r * M, Z(cos(w) * r)]; });
      o.bar("steel", 0x34302c, [[Y(-22), eight(17.6)], [Y(-19), eight(20.6)], [Y(7.4), eight(20.6)]], { bevel: 0.0022, rub: 0.8 });
      o.lathe("bare", 0x5d6264, turn([[6.6, -24.4], [10.6, -24.4], [10.6, -21]]), AXIS, { seg: 18, dirt: 0.3 });
      // A weld that nobody is proud of, and a nail to aim with.
      o.hull("steel", 0x3a3632, Array.from({ length: 30 }, (_, i) => { const w = (i / 30) * 2 * P, r = PIPE + 1.1 + 0.5 * sin(i * 2.6), c = [sin(w), cos(w)]; return Array.from({ length: 6 }, (_, j) => { const v = (j / 6) * 2 * P, k = 2.1 + 0.5 * sin(i * 1.9 + 1); return [c[0] * (r + cos(v) * k) * M, Y(47.6 + sin(v) * k * 1.2), Z(c[1] * (r + cos(v) * k))]; }); }), { loop: true, crease: 1.2 });
      nail(o, [0, 290, -PIPE - 12], [0, 291.4, -PIPE + 2], 1.5);
      // A clip from under a sink holds it to the wood in front.
      o.hull("bare", 0x6d7274, [[150, 0], [150.6, 0.9], [159.4, 0.9], [160, 0]].map(([a, g]) => Array.from({ length: 20 }, (_, i) => { const w = (i / 20) * 2 * P; return [sin(w) * (PIPE + g) * M, Y(a), Z(cos(w) * (PIPE + g))]; })), { wrap: true, open: true, crease: 0.5, relief: "flutes" });
      o.slab("bare", 0x777c7f, mm([[149, -PIPE - 6.6, 1.4], [161, -PIPE - 6.6, 1.4], [161, -PIPE + 1], [149, -PIPE + 1]]), 15 * M, { bevel: 0.0022 }).bolt(Y(155), Z(-PIPE - 2.6), 3.8 * M, 15 * M, { kind: "bare", hex: 0x83888a, drive: "slot", turn: 0.7, high: 0.0022, side: -1 });
    },
  },
  tape: {
    sound: "tape", act: "wind", from: [0, -0.02], lie: "flat",
    // Loose it is a roll, in its place it is wound around pipe and wood, twice.
    draw(o) {
      for (const [a, b, turns] of [[0.13, 0.19, [[62, 15, 1.5, 0.8], [71, 16, -1.5, 1], [80, 16, 1, 0.9]]], [0.31, 0.375, [[164, 15, -1, 0.8], [172, 16, 2, 1], [181, 12, 0, 0.9]]]]) { const q = o.own("band" + a, [(a + b) / 2, 0.075, 0]); for (const l of wound(turns, around)) q.hull("tape", BLUE, l, { wrap: true, open: true, fine: 2.2 }); }
      const r = o.own("_roll", [0.25, 0, 0]);
      // Its face shows that it is wound: a few fine grooves. Inside of it is a ring of cardboard.
      const wall = [[0.0505, 0], ...[0.0555, 0.0605, 0.0655, 0.0705].flatMap((v) => [[v, 0], [v + 0.0006, 0.0011], [v + 0.0012, 0]]), [0.0735, 0], [0.075, 0.0015, 0.5]], full = [...wall, ...[...wall].reverse().map(([v, t, e]) => [v, 0.05 - t, e || 0])];
      r.hull("tape", BLUE, shaft([-0.025, 0.25, 0], [0.025, 0.25, 0], full, 30), { loop: true, crease: 0.5, wrap: true, fine: 2.2 }).hull("hide", 0x6e5a3e, shaft([-0.027, 0.25, 0], [0.027, 0.25, 0], [[0.044, 0], [0.0505, 0], [0.0505, 0.054], [0.044, 0.054]], 26), { loop: true, crease: 0.5 });
    },
  },
  bolt: {
    sound: "steel", act: "screw", from: [-0.12, 0],
    draw(o) {
      // A bolt as thick as a thumb with a nut on it, a spring out of a pen, no: out of a bed, and a nail across to pull it back by.
      o.lathe("bare", 0x6f7577, turn([[0, -84], [6, -84], [6, -12], [3, -8], [0, -8]]), AXIS, { seg: 14, dirt: 0.15 });
      for (let i = 0; i < 9; i++) o.lathe("bare", 0x777c7f, turn([[6, -43 + i * 2.9], [7.1, -41.9 + i * 2.9], [7.1, -41.3 + i * 2.9], [6, -40.2 + i * 2.9]]), AXIS, { seg: 12, dirt: 0.2 });
      o.bar("bare", 0x6a6f71, Y(-91), Y(-81), hexagon(0, 0, 13 * M, P / 6).map(([x, z]) => [x, AXIS + z]), { bevel: 0.0022 }).lathe("bare", 0x5d6264, turn([[6, -81.4], [13.6, -81.2], [13.6, -79], [6, -78.8]]), AXIS, { seg: 18 }).bar("steel", 0x3a4045, Y(-36), Y(-28), hexagon(0, 0, 11.4 * M, 0).map(([x, z]) => [x, AXIS + z]), { bevel: 0.002 });
      o.coil(0x8d9294, Y(-78.6), Y(-37), AXIS, 9.2 * M, 1.35 * M, 5);
      nail(o, [-31, -60, -1], [14, -58, 1], 2.1, 0x777c7f);
    },
  },
};
