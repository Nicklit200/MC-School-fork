// The quiet carbine, part by part: he cannot make it, he takes it from somebody on a roof, and it is the most beautiful thing he owns. One clean line from the case to the mouth: the barrel lies
// in a tube that swallows the shot. A stock of dark red wood that one can look through, polished by hands for years, thin lines of brass laid into it, and on the steel the spots of a snow
// leopard, laid in by somebody who had time and was not poor. Drawn with the brush of gunforge.js, in millimetres: forward from the middle of it, down from the bore.
import { TONE, ruler } from "./gunmetal.js";
import { flowing, loft, shaft, within } from "./gunforge.js";

const { PI: P, abs, cos, max, sin } = Math;
export const { M, Y, Z, mm } = ruler(0.00148, 0, -0.015);
export const LONG = 669, TUBE = 16.2;
const AXIS = Z(0), STEEL = 0x1c2125, DEEP = 0x14181b, WOOD = 0x36150b, GOLD = 0x9a7233, EYE = -43;
const turn = (l) => l.map(([r, a, ...more]) => [r * M, Y(a), ...more]), at3 = (l) => l.map(([x, a, b]) => [x * M, Y(a), Z(b)]), cuts = (l) => l.map(([a, top, low, half, p, e]) => [Y(a), Z(top), Z(low), half * M, p, e]);

// ---------- wood ----------
const STOCK = [[-44, -12, 3], [-68, -10.5, 14], [-98, 7, 24], [-122, 8, 14], [-146, -4, 18], [-258, 2, 1, 0.6], [-268, 128, 1], [-247, 130, 12], [-176, 112, 60], [-118, 104, 30], [-92, 113, 12], [-83, 128, 6], [-41, 132, 8], [-34, 108, 16], [-19, 80, 18], [-11, 54, 14], [3, 34, 9], [-4, 27, 3], [-44, 27, 3]];
const OPEN = [[-77, 33, 14], [-104, 35, 14], [-130, 27, 14], [-236, 30, 12], [-242, 98, 14], [-222, 101, 16], [-168, 85, 50], [-118, 77, 26], [-98, 84, 14], [-80, 72, 20]];
const FORE = loft(cuts([[150, -9, 27, 19, 3, 0], [176, -9, 30, 20.6, 2.8, 0], [224, -9, 31.5, 21.4, 2.6, 0], [280, -9, 29, 20.8, 2.6, 0], [318, -8, 23.5, 19.6, 2.5, 0], [338, -7, 17, 17.6, 2.4, 0]]), 24);
const level = (ring, b) => { const z = Z(b), low = ring.map((p) => p[2] < z); return { pts: ring.map(([x, y, c]) => [x, y, max(c, z)]), rub: ring.map((_, i) => (low[i] !== low[(i + 1) % low.length] || low[i] !== low[(i + low.length - 1) % low.length] ? 0.5 : 0)) }; };

// ---------- what is laid into the steel ----------
// A spot on the tube: a flat drop of brass that follows its roundness. a: along, w: how far around it, pts: its outline in millimetres [along, around].
function spot(o, a, w, pts, r = TUBE + 0.12) {
  const on = ([u, v], up = 0) => { const k = w + v / TUBE, R = r + up; return [sin(k) * R * M, Y(a + u), Z(-cos(k) * R)]; }, n = pts.length, mid = pts.reduce((m, p) => [m[0] + p[0] / n, m[1] + p[1] / n], [0, 0]);
  o.hull("brass", GOLD, [pts.map((p) => on(p)), pts.map(() => on(mid, 0.12))], { open: true });
}
// The rosette of a snow leopard: a few bent drops around a dark middle, none like the other. The same every time.
function rosette(o, a, w, size, seed) {
  const die = (i) => { const v = sin(seed * 12.9 + i * 78.2) * 43758.5; return v - Math.floor(v); }, n = size > 4.6 ? 4 : size > 3.2 ? 3 : 2, from = die(0) * 6.3;
  for (let i = 0; i < n; i++) {
    const c = from + (i / n) * 2 * P, long = ((2 * P) / n) * (0.3 + 0.13 * die(i + 1)), R = size * (0.9 + 0.2 * die(i + 5)), t = size * (0.19 + 0.08 * die(i + 9)), arc = [-1, -0.5, 0, 0.5, 1];
    spot(o, a, w, [...arc.map((u) => [cos(c + u * long) * (R + t * (1 - u * u * 0.8)) * 1.18, sin(c + u * long) * (R + t * (1 - u * u * 0.8))]), ...[0.6, 0, -0.6].map((u) => [cos(c + u * long) * (R - t) * 1.18, sin(c + u * long) * (R - t)])]);
  }
}
const round = (o, a, b) => o.lathe("brass", 0x94702f, turn([[0, a], [5.2, a], [5.6, a + 0.8], [5.6, a + 2], [4.9, a + 3.2], [5.5, a + 4.6], [5.3, a + 27], [4.7, a + 30], [4.7, a + 38]]), Z(b), { seg: 12, cut: 0.0006 }).lathe("steel", TONE.slate, turn([[4.4, a + 37.5], [4.2, a + 43], [3, a + 50], [1, a + 54.6], [0, a + 55]]), Z(b), { seg: 12 });

export const CARBINE = {
  stock: {
    draw(o) {
      o.slab("oiled", WOOD, mm(STOCK), 35 * M, { bevel: 0.0168, steps: 4, hole: [mm(OPEN)], band: 0.004 });
      // A thin line of brass follows the comb, another one the grip, and between them small diamonds.
      const grip = mm([[-22, 50, 7], [-30.5, 80, 16], [-45.5, 107, 12], [-50, 118.5, 3], [-74, 116.5, 4], [-77, 100, 12], [-66.5, 78, 14], [-62, 50, 8]]);
      for (const s of [-1, 1]) {
        const x = 2 * 17.5 * M, draw = (l, w = 1.5) => l.slice(1).forEach((p, i) => o.line(GOLD, [Y(l[i][0]), Z(l[i][1])], [Y(p[0]), Z(p[1])], w * M, x, { kind: "brass", one: s }));
        draw(flowing([[-120, 17.5], [-140, 11], [-164, 9.4], [-205, 11.2], [-246, 13.4]], 4)); draw(flowing([[-246, 13.4], [-250.4, 30], [-254, 68], [-256.6, 104], [-258, 117]], 2)); draw(flowing([[-258, 117], [-240, 117.6], [-196, 107.4], [-156, 97.4], [-122, 91.4]], 4));
        for (const [a, b] of [[-150, 17.2], [-136, 20.2], [-164, 16.4]]) o.mark(GOLD, [[a - 3.4, b], [a, b - 1.6], [a + 3.4, b], [a, b + 1.6]].map(([u, v]) => [Y(u), Z(v)]), x, { kind: "brass", one: s });
        o.slab("oiled", 0x260d06, grip, 2.4 * M, { x: s * 17 * M, side: s, bevel: 0.0012, band: 0.002, pocket: [{ pts: within(grip, 2.6 * M), deep: 0.0007, rim: 0.0007, kind: "oiled", hex: 0x2b1008, relief: "checker", dirt: 0.1 }] });
      }
      // Rubber behind, with a brass plate before it, and a ring for a strap.
      o.slab("brass", GOLD, mm([[-257.8, 1.6, 0.5, 11], [-260.6, 1.8, 0.5, 0.3], [-270.8, 128.6, 0.5, 11], [-267.8, 128.4, 0.5, 0.3]]), 35.6 * M, { bevel: 0.0168, steps: 4, band: 0 }).slab("rubber", 0x141517, mm([[-260.4, 1.4, 0.5, 11], [-272.5, 3.4, 7, 6], [-279.5, 62, 60, 6], [-283, 126, 7, 11], [-270.6, 129, 0.5, 0.4]]), 36.4 * M, { bevel: 0.0162, steps: 4 });
      // The steel that holds it to the case.
      o.slab("steel", STEEL, mm([[-46, -15.5, 3], [-56, -15, 4], [-59, 12, 8], [-52, 29.5, 3], [-46, 29.5, 2]]), 36.4 * M, { bevel: 0.0075, steps: 3 });
    },
  },
  body: {
    draw(o) {
      // The case: round above like the tube in front of it, straight at its sides.
      const arc = Array.from({ length: 17 }, (_, i) => { const w = -P / 2 + (i / 16) * P; return [sin(w) * TUBE * M, Z(-cos(w) * TUBE)]; }), cut = [...arc, [TUBE * M, Z(26)], [12 * M, Z(31)], [-12 * M, Z(31)], [-TUBE * M, Z(26)]];
      o.bar("steel", STEEL, Y(-48), Y(170), cut, { bevel: 0.0016 });
      // The plates at its sides: in the near one the window of the bolt, and behind it the track of its handle.
      const side = [[-44, -6, 3], [-40, -9.6, 3], [158, -9.6, 3], [166, -3, 4], [166, 20, 5], [156, 25, 5], [-34, 25, 5], [-44, 19, 5]], window = [[6, -4, 1.4], [66, -4], [66, -5.2], [124, -5.2, 1.5], [124, 6.4, 1.5], [66, 6.4], [66, 2.2], [6, 2.2, 1.4]];
      const groove = { pts: mm([[22, 11.8, 2], [148, 11.8, 2], [142, 19.5, 3], [28, 19.5, 3]]), deep: 0.0018, rim: 0.0016 };
      o.slab("steel", DEEP, mm(side), 2.6 * M, { x: -(TUBE + 0.5) * M, side: -1, bevel: 0.0016, rub: 0.75, hole: [mm(window)], pocket: [groove] }).slab("steel", DEEP, mm(side), 2.6 * M, { x: (TUBE + 0.5) * M, side: 1, bevel: 0.0016, rub: 0.75, pocket: [groove, mm([[30, -4.5, 2], [120, -4.5, 2], [120, 6, 2], [30, 6, 2]])] });
      o.slab("poly", TONE.dark, mm([[4, -7.6], [126, -7.6], [126, 7.4], [4, 7.4]]), 1 * M, { x: -(TUBE - 0.2) * M, bevel: 0.0002, band: 0 });
      o.stamp("ШЕПОТ", Y(52), Z(13.1), 4.9 * M, 2 * (TUBE + 1.8 - 1.2) * M, { kind: "brass", hex: GOLD, fat: 0.16 }).stamp("ШЕПОТ", Y(100), Z(13.1), 4.9 * M, 2 * (TUBE + 1.8 - 1.2) * M, { side: 1, kind: "brass", hex: GOLD, fat: 0.16 });
      for (const s of [-1, 1]) for (const [a, b] of [[-36, 8], [154, 4]]) o.bolt(Y(a), Z(b), 3.1 * M, 2 * (TUBE + 1.9) * M, { side: s, high: 0.0005, turn: a + s, drive: "slot" });
      // Fine lines around it behind the barrel, and the cap at its rear.
      for (const a of [138, 144, 150]) o.hull("steel", STEEL, [[a, 0], [a + 0.5, 0.5], [a + 2.6, 0.5], [a + 3.1, 0]].map(([u, g]) => cut.slice(0, 17).concat(cut.slice(0, 17).reverse().map(([x, z]) => [x * 0.9, AXIS + (z - AXIS) * 0.9])).map(([x, z], i) => [x * (i < 17 ? 1 + (g * M) / (TUBE * M) : 1), Y(u), AXIS + (z - AXIS) * (i < 17 ? 1 + g / TUBE : 1)])), { bevel: 0, crease: 0.5 });
      o.lathe("steel", STEEL, turn([[0, -53], [11, -53], [14.5, -50.5], [16.4, -46]]), AXIS, { seg: 24 });
      // The ring for his finger, a trigger of brass, the lever that lets the magazine go, and the one that says whether it fires.
      o.slab("steel", STEEL, mm([[-8, 29], [84, 29], [84, 40, 4], [79, 58, 12], [60, 65.5, 20], [20, 66, 18], [0, 55, 12], [-8, 40, 6]]), 10.5 * M, { bevel: 0.0042, steps: 2, hole: [mm([[8, 34.5, 4], [74, 34.5, 3], [73.5, 42, 5], [69.5, 53.5, 9], [57, 60, 14], [24, 60.4, 14], [9, 51.5, 9], [4, 42, 6]])] });
      o.slab("brass", 0xa87a36, mm([[37, 30], [47, 30], [43.6, 39.5, 10], [48.6, 54.5, 1.4], [45, 56.4, 1.4], [36.4, 43, 10]]), 7 * M, { bevel: 0.0022, steps: 1 });
      o.slab("steel", DEEP, mm([[82, 33, 1], [88, 33, 1], [88.4, 47, 4], [84.6, 53.5, 1.6], [81.6, 52, 1.6], [83.4, 44, 4]]), 13 * M, { bevel: 0.0024, relief: "ribs", down: true });
      o.slab("steel", DEEP, mm([[-24, 15.4, 4], [-15, 12.6, 4], [8, 20.2, 2], [7, 24, 2], [-16, 23.8, 4], [-25, 21, 4]]), 2.6 * M, { x: -(TUBE + 2.6) * M, bevel: 0.0013, side: -1 }).bolt(Y(-18.5), Z(18.3), 3.2 * M, 2 * (TUBE + 3.9) * M, { side: -1, kind: "brass", hex: GOLD, drive: "slot", turn: 0.4, high: 0.0006 });
      // The well for the magazine.
      o.slab("steel", STEEL, mm([[88, 28], [154, 28], [157, 40, 3], [91, 42.5, 3]]), 31 * M, { bevel: 0.0044, steps: 2 });
      // And below the fore-end, a rail as short as it may be.
      o.rail("steel", DEEP, Y(205), Y(289), Z(30.5), { under: true, wide: 0.0285, high: 0.0115, pitch: 0.0182 });
      o.hull("oiled", WOOD, [152, 158, 168, 182, 200, 222, 246, 268, 288, 304, 318, 328, 334].map((a) => level(FORE.ring(Y(a)), 1)), { bevel: 0.0012, worn: 0.4 });
      o.hull("brass", GOLD, [[333, 0.5], [334, 0.9], [337, 0.9], [338, 0.5]].map(([a, g]) => level(FORE.ring(Y(a), g * M), 0.8)), { bevel: 0.0005 });
      for (const s of [-1, 1]) o.hull("oiled", 0x2b1008, FORE.field(Y(176), Y(316), 12, (u) => { const k = (0.15 - 0.12 * max(0, abs(u - 0.5) * 2 - 0.55)) * P, c = s * 0.34 * P; return [c - k, c + k]; }, 0.45 * M), { relief: "checker", bevel: 0.0005, worn: 0.4, crease: 0.9 });
    },
  },
  barrel: {
    draw(o) {
      // One tube from here to the mouth. Where it is screwed on it is rough, then smooth, and three fine lines go around it before it ends.
      const ring = (a) => [[TUBE, a], [TUBE - 0.9, a + 0.5], [TUBE - 0.9, a + 2], [TUBE, a + 2.5]];
      o.lathe("steel", STEEL, turn([[TUBE - 0.6, 166], [TUBE - 0.6, 342]]), AXIS, { seg: 30 }).lathe("steel", DEEP, turn([[TUBE - 0.6, 341], [TUBE + 0.9, 342.4], [TUBE + 0.9, 359.6], [TUBE - 0.2, 361]]), AXIS, { seg: 26, relief: "knurl" });
      o.lathe("steel", STEEL, turn([[TUBE - 0.6, 360.6], [TUBE, 361.4], ...ring(608), ...ring(614), ...ring(620), [TUBE, 651]]), AXIS, { seg: 32, soot: [Y(600), Y(LONG), 0.35], cut: 0.0008 });
      o.lathe("brass", GOLD, turn([[TUBE - 0.3, 364], [TUBE + 0.35, 364.4], [TUBE + 0.35, 366.6], [TUBE - 0.3, 367]]), AXIS, { seg: 32 }).lathe("brass", GOLD, turn([[TUBE - 0.3, 650.6], [TUBE + 0.3, 651], [TUBE + 0.3, 653.4], [TUBE - 0.3, 653.8]]), AXIS, { seg: 32, soot: [Y(640), Y(LONG), 0.3] });
      o.lathe("steel", DEEP, turn([[TUBE - 0.3, 653.4], [TUBE - 0.3, 662], [TUBE - 3.4, LONG], [8.4, LONG], [6.4, LONG - 3]]), AXIS, { seg: 28, soot: [Y(640), Y(LONG), 0.55] }).bore(Y(LONG - 2.6), AXIS, 6.5 * M, 0, 0.03);
      // The spots: close together where his hand is, fewer and smaller towards the mouth.
      const gold = [[381, 0.5, 6], [383, 1.68, 5.4], [380, 2.9, 5.8], [384, 4.1, 5.6], [381, 5.3, 5.9], [402.5, 1.1, 5.9], [399, 2.3, 5.2], [403.5, 3.5, 6], [400, 4.7, 5.7], [403, 5.95, 5.4], [422, 0.45, 5.2], [425, 1.72, 5.6], [419.5, 2.95, 5], [426, 4.15, 5.4], [421, 5.3, 5.2], [444.5, 1.1, 4.9], [446.5, 2.4, 4.4], [442, 3.6, 4.8], [448, 4.85, 4.7], [443, 6.1, 4.4], [467, 1.75, 4.4], [470, 3.05, 3.8], [464, 4.25, 4.2], [470, 5.5, 4], [465, 0.4, 3.6], [491, 1.2, 3.7], [496, 2.6, 3.1], [489, 3.75, 3.3], [495, 4.95, 3.7], [517, 1.8, 3], [522, 4.5, 3], [518, 0.2, 2.5], [520, 3.2, 2.5], [545, 1.35, 2.4], [549, 4.9, 2.4]];
      gold.forEach(([a, w, size], i) => rosette(o, a, w, size, i + 1));
      // Sights that fold flat, behind and in front.
      o.slab("steel", DEEP, mm([[300, -16, 1], [330, -16, 1], [330, -20.4, 1.5], [304, -22.4, 2], [300, -21, 1]]), 13 * M, { bevel: 0.0022 }).slab("steel", DEEP, mm([[303, -21.6, 0.5], [327, -19.8, 0.5], [327, -22, 1], [305, -25, 1.2]]), 9 * M, { bevel: 0.0014, band: 0, relief: "ribs" });
      o.slab("steel", DEEP, mm([[626, -15], [630, -19.5, 2], [645, -19.5, 2], [648.5, -15]]), 11 * M, { bevel: 0.0022 }).slab("steel", DEEP, mm([[633, -18], [635.5, -31, 1], [640, -31, 1], [643, -18]]), 2.6 * M, { bevel: 0.0008 });
      for (const s of [-1, 1]) o.slab("steel", DEEP, mm([[630.5, -18], [633.5, -33.5, 2.5], [642, -33.5, 2.5], [645, -18]]), 2 * M, { x: s * 5 * M, bevel: 0.0008, band: 0 });
    },
  },
  bolt: {
    back: 0.085,
    // Bare steel in the window, and the handle that one pulls.
    draw(o) {
      const x = -(TUBE - 0.1) * M;
      o.slab("bare", 0x878c8e, mm([[67, -5.4, 1], [123, -5.4, 1], [123, 6.2, 1], [67, 6.2, 1]]), 1.5 * M, { x, side: -1, bevel: 0.0005, pocket: [mm([[97, -2.6, 1], [118, -2.6, 1], [118, 2.6, 1], [97, 2.6, 1]])] });
      o.slab("bare", 0x878c8e, mm([[58, -4, 0.5], [68, -4, 0.5], [68, 1.6, 0.5], [58, 1.6, 0.5]]), 1.5 * M, { x, side: -1, bevel: 0.0005, band: 0 });
      o.hull("steel", TONE.graphite, shaft([-(TUBE - 1) * M, Y(62), Z(-1.2)], [-40 * M, Y(60), Z(-1.2)], [[3, 0], [3, 7], [4.4, 8], [5.2, 9.4], [5.2, 21], [4.4, 22.6]].map(([r, t]) => [r * M, t * M]), 16), { crease: 0.5, bevel: 0.0008, wrap: true, relief: "knurl" });
    },
  },
  scope: {
    draw(o) {
      const z = Z(EYE);
      // A slim tube with a soft cup for his eye, two wheels, and a hood over the glass in front.
      o.lathe("rubber", 0x141517, turn([[15.5, -92], [19.6, -95], [20.4, -93.6], [18.6, -84], [20, -80.6], [17.6, -73], [18.8, -69.6], [16.4, -62], [16.6, -46], [15, -44.6]]), z, { seg: 26, cut: 0.0009 });
      o.lathe("steel", STEEL, turn([[15.6, -46], [16.6, -45], [16.6, -24], [12.6, -16], [12.6, 88], [16, 98], [16, 120], [14.9, 121], [14.9, 124]]), z, { seg: 26 }).lathe("steel", DEEP, turn([[16.6, 120.6], [17.4, 121.6], [17.4, 150], [18.1, 151], [18.1, 154.4], [16.8, 155.6], [15.6, 155.6], [15.4, 130]]), z, { seg: 26 });
      o.lathe("brass", GOLD, turn([[16.5, 110.4], [16.9, 110.8], [16.9, 112.6], [16.5, 113]].map(([r, a]) => [r - 0.5, a])), z, { seg: 26 });
      o.lathe("lens", 0x3a2150, turn([[15.5, 132], [9, 134], [0, 134.6]]), z, { seg: 20 }).lathe("lens", 0x2c4552, turn([[0, -86], [15.6, -84.6]]), z, { seg: 20 });
      const wheel = (from, to, k = 1) => o.hull("steel", DEEP, shaft(from, to, [[13.4, 0], [13.4, 4], [11.4, 5], [11.4, 6.4], [13, 7.4, 0.7], [13, 13.4, 0.7], [11.8, 14.6, 0.7]].map(([r, t, e]) => [r * k * M, t * M, e]), 24), { crease: 0.5, wrap: true, bevel: 0.0005, relief: "flutes" });
      wheel([0, Y(28), Z(EYE - 11)], [0, Y(28), Z(EYE - 40)]); wheel([-11 * M, Y(28), z], [-40 * M, Y(28), z], 0.9);
      for (const [p, q] of [[[0, Y(28), Z(EYE - 25.6)], [0, Y(28), Z(EYE - 30)]], [[-25.6 * M, Y(28), z], [-30 * M, Y(28), z]]]) o.hull("brass", GOLD, shaft(p, q, [[4, 0], [4.4, 0.5, 0.6], [4.4, 1.2, 0.6]].map(([r, t, e]) => [r * M, t * M, e]), 12), { crease: 0.5, bevel: 0.0003 });
      o.slab("steel", STEEL, mm([[11, EYE - 11], [15, EYE - 14, 3], [41, EYE - 14, 3], [45, EYE - 11], [45, EYE + 9, 6], [39, EYE + 14, 4], [17, EYE + 14, 4], [11, EYE + 9, 6]]), 26.5 * M, { bevel: 0.0062, steps: 3 });
      // Its foot bites into the case, a lever at the side holds it.
      o.slab("steel", DEEP, mm([[-10, EYE + 10, 2], [66, EYE + 10, 2], [72, -19, 4], [72, -14, 2], [-16, -14, 2], [-16, -19, 4]]), 21 * M, { bevel: 0.0042, steps: 2, hole: [mm([[2, -27, 2.5], [22, -27, 2.5], [22, -21, 2.5], [-2, -21, 2.5]]), mm([[34, -27, 2.5], [54, -27, 2.5], [58, -21, 2.5], [34, -21, 2.5]])] });
      o.slab("steel", TONE.graphite, mm([[20, -21.5, 3.5], [27, -22.5, 3.5], [56, -18.4, 2], [56, -14.6, 2], [26, -15, 3.5], [20, -16, 3.5]]), 3 * M, { x: -12.4 * M, bevel: 0.0014 }).bolt(Y(24.4), Z(-18.6), 3 * M, 28 * M, { side: -1, kind: "brass", hex: GOLD, drive: "slot", turn: 1.2, high: 0.0006 });
    },
  },
  mag: {
    draw(o) {
      round(o, 94, 23.5); round(o, 94.6, 34);
      const line = mm([[91.5, 29, 1], [93, 20.5, 2], [110, 19.5, 2], [111, 30, 1], [150.5, 30, 1], [152, 58, 60], [161, 104], [101.5, 114.5], [92.4, 62, 60]]);
      o.slab("poly", 0x17191b, line, 25 * M, { bevel: 0.0062, steps: 2, pocket: [0, 1, 2].flatMap((i) => [0, 1].map((j) => { const a = 100.5 + i * 15.6 + j * 3.6, b = 49 + j * 22.5 - i * 0.6; return { pts: mm([[a, b, 2], [a + 11.2, b - 0.6, 2], [a + 14.2, b + 17, 2], [a + 3, b + 17.9, 2]]), deep: 0.002, rim: 0.0016, plain: true }; })) });
      o.slab("paint", TONE.ochre, mm([[99.8, 104.6, 0, 0.2], [159.6, 94.2, 0, 3.6], [160.4, 99.4, 0, 0.2], [100.8, 109.8, 0, 3.6]]), 25.5 * M, { bevel: 0.0052, band: 0.002 }).slab("poly", 0x17191b, mm([[97.4, 111.6, 2], [163.6, 100, 2], [165.4, 107.6, 3], [98.8, 119.4, 3]]), 29 * M, { bevel: 0.0046, steps: 2 });
    },
  },
  // A tooth on a thin strap of leather: somebody has told him that it brings luck.
  charm: {
    draw(o) {
      o.wire("steel", DEEP, at3([[-4, 196, 28], [-5, 196, 34], [0, 196, 37.4], [5, 196, 34], [4, 196, 28]]), 1.2 * M, 6);
      o.wire("hide", 0x3a281b, at3([[-1.5, 196, 36.4], [-3, 195, 44], [-2, 196.5, 54], [0, 196, 59]]), 1 * M, 5).wire("hide", 0x3a281b, at3([[1.5, 196, 36.4], [3, 197.4, 45], [1.6, 195.6, 54], [0, 196, 59]]), 1 * M, 5);
      o.hull("brass", GOLD, shaft(at3([[0, 196, 57.5]])[0], at3([[0, 196, 80]])[0], [[2.4, 0], [3.4, 0.6, 0.5], [3.4, 5, 0.5], [3, 5.6]].map(([r, t, e]) => [r * M, t * M, e]), 12), { crease: 0.5, bevel: 0.0003 });
      const fang = flowing([[0, 196, 62.5], [0, 196.6, 69], [0, 195.6, 76], [0, 192.6, 83], [0, 188.4, 88.4]], 3);
      o.hull("bare", 0xb7ab8c, fang.map(([x, a, b], i) => { const u = i / (fang.length - 1), r = (3.1 - 0.4 * u) * (1 - u ** 2.2) + 0.25; return shaft(at3([[x, a, b]])[0], at3([[x, a - u * 6, b + 8]])[0], [[r * M, 0]], 10)[0]; }), { bevel: 0, crease: 1 });
    },
  },
};
