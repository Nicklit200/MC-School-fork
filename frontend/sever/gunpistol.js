// His pistol, part by part: a black slide with slanted windows through which one sees the bronze barrel, a slim frame, a grip of dark walnut with diamonds cut
// into it and cloth tape around its foot. Drawn with the brush of gunforge.js: [along the barrel, down to the grip], x is across, his right side is minus.
// The slide is a shell and not a block: two walls, a roof and a back, so that one can look through its openings, also when it lies alone on the table.
import { TONE } from "./gunmetal.js";
import { disc, plate, slots, within } from "./gunforge.js";

const AXIS = -0.024, WALL = 0.01, HALF = 0.03, BRONZE = 0x7d5f36;
// How the magazine leans in the grip: along and down from its own middle.
const leans = (a, b) => [0.044 - (b - 0.06) * 0.262 + a, b], inGrip = (l) => l.map(([a, b, ...more]) => [...leans(a, b), ...more]);
// Two rounds look out at the top of a magazine.
const rounds = (o) => { for (const [a, b] of [[0.003, 0.064], [0.003, 0.079]]) { const [y, z] = leans(a, b); o.rod("brass", TONE.brass, y - 0.022, y + 0.014, z, 0.0085, { seg: 12 }).lathe("brass", TONE.copper, [[0.0079, y + 0.013], [0.0072, y + 0.02], [0.005, y + 0.027], [0.0022, y + 0.031], [0, y + 0.032]], z, { seg: 12 }); } };

export const PISTOL = {
  grip: {
    sound: "wood", from: [0, 0.05],
    // The frame on which everything sits, the ring for the finger, the wood on both sides of it.
    draw(o) {
      // Thin in front, with a rail for what one hangs under it, and behind a tail that lies over his hand.
      o.slab("steel", TONE.slate, [[-0.044, 0.0185], [0.388, 0.0185, 0.002], [0.4045, 0.026, 0.006], [0.4045, 0.0385, 0.008], [0.376, 0.0465, 0.004], [0.246, 0.0465, 0.006], [0.226, 0.064, 0.014], [-0.03, 0.066], [-0.05, 0.052, 0.012], [-0.073, 0.0365, 0.006], [-0.071, 0.029, 0.006]], 0.05, { bevel: 0.0045, pocket: [
        { pts: [[0.214, 0.027, 0.003], [0.372, 0.027, 0.003], [0.363, 0.0375, 0.003], [0.226, 0.0375, 0.003]], deep: 0.0028 },
      ] });
      o.rail("steel", TONE.graphite, 0.268, 0.372, 0.0458, { under: true, wide: 0.034, high: 0.0125, pitch: 0.0205 });
      o.stamp("0417", 0.285, 0.0293, 0.0062, 0.0445, { kind: "bare" }).stamp("0417", 0.303, 0.0293, 0.0062, 0.0445, { side: 1 });
      // The ring, flat in front where the other hand may lie on it.
      o.slab("steel", TONE.slate, [[0.06, 0.058], [0.236, 0.058, 0.004], [0.243, 0.076, 0.012], [0.2325, 0.1195, 0.014], [0.21, 0.1275, 0.014], [0.116, 0.1335, 0.03], [0.074, 0.116, 0.012], [0.06, 0.09]], 0.021, { bevel: 0.0045, hole: [[[0.094, 0.066, 0.008], [0.2265, 0.066, 0.008], [0.2305, 0.078, 0.008], [0.2225, 0.11, 0.012], [0.206, 0.1165, 0.012], [0.12, 0.122, 0.024], [0.094, 0.106, 0.014]]] });
      o.slab("steel", TONE.black, [[0.137, 0.058], [0.16, 0.058], [0.1525, 0.076, 0.02], [0.1605, 0.1075, 0.003], [0.15, 0.109, 0.003], [0.1375, 0.08, 0.024]], 0.0125, { bevel: 0.0026, rub: 0.8, pocket: [{ pts: [[0.1435, 0.066], [0.151, 0.066], [0.148, 0.079], [0.1435, 0.079]], deep: 0.002 }] });
      // The steel of the grip, rough in front and behind, the wood lies on it.
      o.slab("steel", TONE.graphite, [[0.088, 0.06], [0.0835, 0.09, 0.03], [0.0625, 0.146, 0.05], [0.0655, 0.238, 0.008], [-0.0635, 0.2265, 0.01], [-0.0445, 0.156, 0.05], [-0.033, 0.104, 0.04], [-0.052, 0.06]], 0.044, { bevel: 0.009, relief: "stipple" });
      const wood = [[0.0745, 0.0735, 0.01], [0.072, 0.096, 0.03], [0.0505, 0.15, 0.05], [0.0545, 0.229, 0.012], [-0.0535, 0.2185, 0.012], [-0.0345, 0.157, 0.05], [-0.023, 0.106, 0.04], [-0.0335, 0.077, 0.012]];
      for (const s of [-1, 1]) {
        o.slab("oiled", TONE.walnut, wood, 0.0145, { x: s * 0.0272, side: s, bevel: 0.0075, steps: 3, down: true, pocket: [
          { pts: within(wood, 0.0118, 0.11, 0.186), deep: 0.0012, rim: 0.0009, kind: "oiled", hex: 0x2a170e, relief: "checker", dirt: 0.25 },
          { pts: disc(0.0185, 0.0925, 0.0092), deep: 0.0032, rim: 0.0008, plain: true },
        ] });
        o.bolt(0.0185, 0.0925, 0.0066, 0.06, { kind: "bare", hex: 0x6d7274, drive: "slot", turn: 0.7 * s + 0.4, side: s, high: 0.0022 });
      }
      // Cloth tape around the foot, wound twice, and not quite straight.
      o.slab("tape", TONE.tape, [[0.0625, 0.1935, 0.006], [0.0665, 0.2135, 0.006], [-0.0575, 0.2105, 0.006], [-0.0535, 0.1905, 0.006]], 0.0705, { bevel: 0.012, steps: 3, down: true }).slab("tape", 0x1c1b19, [[0.0635, 0.2085, 0.006], [0.0685, 0.2295, 0.006], [-0.0635, 0.2205, 0.006], [-0.0585, 0.1995, 0.006]], 0.0725, { bevel: 0.0125, steps: 3, down: true });
      for (const [y, z] of [[0.205, 0.0535], [-0.02, 0.0445]]) o.bolt(y, z, 0.0052, 0.05, { kind: "bare", hex: 0x595e60, drive: "none", high: 0.0006 });
      // What strikes: it looks out behind the slide, with a hole in it, so that his thumb can hold it.
      o.slab("steel", TONE.graphite, [[-0.046, -0.002], [-0.0555, -0.0245, 0.006], [-0.0715, -0.0305, 0.007], [-0.0775, -0.0165, 0.008], [-0.0665, -0.0055, 0.008], [-0.057, 0.0185, 0.004], [-0.044, 0.024]], 0.0135, { bevel: 0.0026, hole: [disc(-0.0655, -0.0185, 0.0052, 10)] });
    },
  },
  barrel: {
    sound: "steel", from: [0.09, -0.03],
    // Bronze in front, where it slides, and a block of bare steel behind: that one is seen in the window of the slide.
    draw(o) {
      o.lathe("brass", BRONZE, [[0.0178, 0.15], [0.0178, 0.386], [0.0192, 0.389], [0.0192, 0.4235], [0.0178, 0.428], [0.0118, 0.428], [0.0104, 0.4245]], AXIS, { seg: 22, soot: [0.4, 0.428, 0.5] }).bore(0.4245, AXIS, 0.0106, 0, 0.05);
      o.slab("bare", 0x74797b, [[0.058, -0.052, 0.004], [0.108, -0.052], [0.1085, -0.0605, 0.002], [0.2105, -0.0605, 0.002], [0.2105, -0.006, 0.006], [0.15, 0.0005], [0.128, 0.013, 0.006], [0.094, 0.013, 0.006], [0.078, 0.0005], [0.058, -0.006, 0.006]], 0.036, { bevel: 0.003, steps: 1, pocket: [{ pts: plate(0.066, -0.043, 0.1, -0.012, 0.003), deep: 0.003 }], hole: [disc(0.111, 0.0025, 0.0048, 10)] });
      o.stamp("9-12", 0.118, -0.0535, 0.0085, 0.036, { kind: "steel", hex: TONE.dark, fat: 0.16 }).line(TONE.dark, [0.1275, -0.0375], [0.2045, -0.0375], 0.0016, 0.036, { kind: "steel" });
    },
  },
  spring: {
    sound: "spring", act: "spring", from: [0.12, 0], inside: true,
    // Under the barrel, on a rod that leads it.
    draw(o) { o.coil(0xb9c5ca, 0.172, 0.384, 0.0025, 0.0098, 0.0024, 15).lathe("bare", 0x6d7274, [[0, 0.16], [0.0125, 0.16], [0.0125, 0.168], [0.0058, 0.17], [0.0058, 0.394], [0, 0.394]], 0.0025, { seg: 14 }); },
  },
  slide: {
    sound: "slide", act: "rack", from: [0.1, -0.03], back: 0.085,
    draw(o) {
      const teeth = [...slots(7, -0.0345, 0.0118, -0.0455, 0.0075, 0.0058, 0.0105), ...slots(5, 0.3225, 0.0118, -0.0455, 0.0075, 0.0058, 0.0105)].map((pts) => ({ pts, deep: 0.0028, rim: 0.0011 }));
      // Two windows that lean forward: behind them shines the barrel.
      const windows = slots(2, 0.2285, 0.0335, -0.043, -0.0085, 0.0215, 0.0125, 0.0035), groove = { pts: [[0.0665, 0.0005, 0.002], [0.3, 0.0005, 0.002], [0.296, 0.0075, 0.002], [0.0625, 0.0075, 0.002]], deep: 0.0022, rim: 0.001 };
      const roof = [[0.3685, -0.0605, 0.006, 0.0115], [0.4035, -0.0525, 0.01, 0.0035], [0.411, -0.038, 0.01], [0.411, -0.006, 0.004], [0.3945, 0.0165, 0.006], [-0.0465, 0.0165, 0.003], [-0.05, -0.0125, 0.008], [-0.0385, -0.0605, 0.005, 0.0115]];
      // His right wall: where the empty ones fly out it is open up to the roof.
      o.slab("steel", TONE.black, [[0.2145, -0.0605, 0, 0.0115], ...roof, [0.1055, -0.0605, 0, 0.002], [0.1055, -0.0265, 0.004, 0.002], [0.2145, -0.0265, 0.004, 0.002]], WALL, { x: WALL / 2 - HALF, bevel: 0.0068, steps: 2, hole: windows, pocket: [...teeth, groove].map((q) => ({ ...q, side: -1 })), soot: [0.33, 0.43, 0.3] });
      o.slab("steel", TONE.black, [...roof], WALL, { x: HALF - WALL / 2, bevel: 0.0068, steps: 2, hole: windows, pocket: [...teeth, groove].map((q) => ({ ...q, side: 1 })), soot: [0.33, 0.43, 0.3] });
      // The roof: flat, with fine lines along it so that it does not dazzle, and half of it over the window.
      const top = (a, b, l = -0.0215, r = 0.0215) => o.bar("steel", TONE.black, a, b, [[l, -0.0565], [l + 0.0035, -0.0632], [r - 0.0035, -0.0632], [r, -0.0565], [r, -0.05], [l, -0.05]], { bevel: 0.0012, relief: "flutes", rub: 0.9 });
      top(-0.0345, 0.1055); top(0.1055, 0.2145, 0.0005); top(0.2145, 0.3745);
      // Its back, and the ring in front in which the barrel lies.
      o.slab("steel", TONE.graphite, [[-0.0482, 0.0145], [-0.051, -0.0125, 0.008], [-0.0395, -0.0575, 0.004], [-0.012, -0.0575], [-0.012, 0.0145]], 0.041, { bevel: 0.002, steps: 1 }).rod("bare", 0x6d7274, -0.0535, -0.04, -0.0165, 0.0062, { seg: 12 });
      o.lathe("steel", TONE.graphite, [[0.0192, 0.384], [0.0225, 0.384], [0.0225, 0.4125], [0.0198, 0.4125], [0.0192, 0.384]], AXIS, { seg: 22 }).slab("steel", TONE.black, [[0.384, -0.005], [0.4095, -0.005], [0.4095, 0.0005], [0.394, 0.0145], [0.384, 0.0145]], 0.042, { bevel: 0.0015, steps: 1, band: 0 }).rod("bare", 0x6d7274, 0.39, 0.4115, 0.0025, 0.0058, { seg: 12 });
      // Sights: a blade in front, a notch behind, and three pale points to put in a row.
      o.slab("steel", TONE.black, [[0.3445, -0.062], [0.3625, -0.0795, 0.002], [0.3725, -0.0795, 0.002], [0.3765, -0.062]], 0.0105, { bevel: 0.0018, steps: 1, band: 0 }).ball("paint", TONE.chalk, 0.3575, -0.0735, 0.0028);
      const notch = (k) => [[-0.0185, -0.061], [-0.0165 * k, -0.061 - 0.0165 * k], [-0.0048, -0.061 - 0.0165 * k], [-0.0048, -0.0692], [0.0048, -0.0692], [0.0048, -0.061 - 0.0165 * k], [0.0165 * k, -0.061 - 0.0165 * k], [0.0185, -0.061]];
      o.bar("steel", TONE.black, [[-0.0305, notch(1)], [-0.0175, notch(1)], [-0.0015, notch(0.62)]], { bevel: 0.0012 });
      for (const s of [-1, 1]) o.ball("paint", TONE.chalk, -0.0302, -0.0725, 0.0029, { x: s * 0.0104 });
      o.stamp("СЕВЕР", 0.207, -0.0475, 0.0115, 0.0601, { side: 1, kind: "bare", hex: 0x565b5d, fat: 0.14 });
    },
  },
  latch: {
    sound: "click", act: "turn", from: [0, 0, -0.06], turn: 1.35, pivot: [0.078, 0.036, -0.0315],
    // A lever with its pin: it goes in upright and is turned down over the edge.
    draw(o) {
      o.slab("steel", TONE.graphite, [[0.0605, 0.0265, 0.01], [0.0955, 0.0245, 0.012], [0.128, 0.0305, 0.02], [0.1675, 0.0255, 0.004], [0.1725, 0.0325, 0.004], [0.166, 0.0415, 0.006], [0.126, 0.041, 0.02], [0.096, 0.0485, 0.012], [0.0605, 0.0465, 0.01]], 0.0085, { x: -0.0295, bevel: 0.0026, pocket: slots(4, 0.1405, 0.0068, 0.0285, 0.0385, 0.0034, 0.0022).map((pts) => ({ pts, deep: 0.0018, rim: 0.0007, side: -1 })) });
      o.pin("bare", TONE.bare, 0.078, 0.036, 0.0074, 0.013, { x: -0.0295 }).pin("bare", 0x6d7274, 0.078, 0.036, 0.005, 0.05, { x: -0.012 }).pin("steel", TONE.dark, 0.078, 0.036, 0.0026, 0.0136, { x: -0.0295 });
    },
  },
  mag: {
    sound: "mag", act: "slam", from: [-0.035, 0.135],
    draw(o) {
      rounds(o);
      // Thin steel with a fold along it, and long holes through which one sees how full it is.
      o.slab("steel", TONE.slate, inGrip([[-0.0255, 0.0765, 0.003], [0.0255, 0.0725, 0.003], [0.0255, 0.243], [-0.0255, 0.243]]), 0.031, { bevel: 0.006, pocket: [{ pts: inGrip(plate(-0.0135, 0.1, -0.006, 0.228, 0.002)), deep: 0.0018 }, ...[0, 1, 2, 3].map((i) => ({ pts: inGrip(plate(0.0045, 0.108 + i * 0.03, 0.0125, 0.126 + i * 0.03, 0.0035)), deep: 0.005, kind: "brass", hex: TONE.brass, dirt: 0.5 }))] });
      o.slab("poly", TONE.poly, inGrip([[-0.0365, 0.24, 0.004], [0.034, 0.24, 0.004], [0.0455, 0.2505, 0.006], [0.0425, 0.2625, 0.006], [-0.0355, 0.2625, 0.008]]), 0.056, { bevel: 0.006, pocket: [{ pts: inGrip(plate(-0.02, 0.2465, 0.022, 0.2565, 0.003)), deep: 0.0022 }] });
    },
  },
};
