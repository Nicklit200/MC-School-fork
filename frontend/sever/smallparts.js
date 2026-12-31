// The small parts of motorcycle and car, and what else is found by the handful, as they lie in the world: on shelves, in opened boxes, in a
// boot, on the ground. Larger than life and with few corners, because he looks at them from far above. In the windows they are painted
// pictures, see PICTURES in data.js and tools/pictures.js; the colours are the same here and there.
const P = Math.PI, E = P / 2, { cos, min, sin } = Math;
const GUM = 0x33363b, STEEL = 0xaab3b9, BRIGHT = 0xd6dce0, DARK = 0x4c545a, BRASS = 0xe2b04c, COPPER = 0xd97a42, RED = 0xc62c1c, BLUE = 0x2468c8;

// A cog: the rim goes in and out, two points for every tooth and two for every gap.
const rim = (n, R, r, y) => Array.from({ length: n * 4 }, (_, i) => { const a = -((i + (i % 4 < 2 ? 0.12 : -0.12) * (i % 2 ? -1 : 1)) / (n * 4)) * 2 * P, q = i % 4 < 2 ? R : r; return [cos(a) * q, y, sin(a) * q]; });
// Something bent: rings of six points along a line.
const bent = (b, m, hex, line, r) => b.loft(m, hex, line.map(([x, y, z], i) => { const p = line[Math.max(0, i - 1)], q = line[min(line.length - 1, i + 1)], a = Math.atan2(q[0] - p[0], q[2] - p[2]); return Array.from({ length: 6 }, (_, k) => { const t = (k / 6) * 2 * P; return [x + cos(a) * cos(t) * r, y + sin(t) * r, z - sin(a) * cos(t) * r]; }); }));

// One of each, about as wide as a hand. i: which one of the pile, so that no two are quite alike.
const ONE = {
  gasket: (b, i) => (i % 3 === 1 ? b.lathe("plain", RED, [[0.094, 0], [0.094, 0.012], [0.04, 0.012]], 0, 0, 0, 8).ring("*metal", STEEL, 0, 0.012, 0, 0.042, 0.006, 0, 0, 0, 8, 3) : b.ring("*plain", GUM, 0, 0.014, 0, i % 3 ? 0.048 : 0.072, 0.015, 0, 0, 0, 11, 4)),
  rubber(b) { for (const a of [-0.6, 0, 0.6]) b.frame(0, 0.08 - Math.abs(a) * 0.05, sin(a) * 0.13, a, 0, 0, () => { b.box("plain", 0x42454b, 0, 0, 0, 0.2, 0.024, 0.086); for (const x of [-0.068, 0, 0.068]) b.box("plain", 0x2a2c30, x, 0.02, x ? 0.018 : -0.018, 0.05, 0.03, 0.044); }); b.box("plain", 0xd0ac6c, 0, 0.035, 0.112, 0.19, 0.012, 0.012, 0.6); },
  spoke(b) { for (let i = 0; i < 6; i++) { const x = (i - 2.5) * 0.013, y = 0.012 + (i % 2) * 0.014, f = (i - 2.5) * 0.012; b.rod("*metal", BRIGHT, x + f, y, -0.17, x - f, y, 0.17, 0.0055, 3).box("*metal", BRASS, x - f, y - 0.008, 0.165, 0.014, 0.016, 0.034); } b.ring("*plain", 0xd04a2c, 0, 0.02, 0, 0.034, 0.011, E, 0, 0, 8, 3); },
  wire(b) { b.ring("*plain", RED, 0, 0.018, 0, 0.082, 0.013, 0.05, 0, 0, 14, 4).ring("*plain", BLUE, 0.004, 0.03, 0.003, 0.066, 0.013, -0.06, 0, 0.05, 14, 4).rod("*plain", RED, 0.08, 0.02, 0, 0.1, 0.014, 0.09, 0.011, 4).rod("*metal", COPPER, 0.1, 0.014, 0.09, 0.103, 0.012, 0.115, 0.007, 3).rod("*plain", BLUE, -0.066, 0.03, 0, -0.1, 0.014, 0.07, 0.011, 4).rod("*metal", COPPER, -0.1, 0.014, 0.07, -0.11, 0.012, 0.092, 0.007, 3); },
  bulb: (b, i) => b.frame(0, 0.045, 0, 0, 0, i % 2 ? 1.25 : 0, () => b.ball("*plain", 0xfff0c0, 0, 0.07, 0, 0.042, 0.048, 0.042, 9, 6).cyl("*metal", BRASS, 0, -0.03, 0, 0.026, 0.062, 8).cyl("plain", 0x202224, 0, -0.045, 0, 0.018, 0.016, 7)),
  fuse: (b, i) => b.box("*plain", [0xd02a1c, 0x2070d8, 0xf0b420][i % 3], 0, 0.004, -0.02, 0.085, 0.022, 0.05).box("*metal", BRIGHT, -0.024, 0.008, 0.024, 0.02, 0.008, 0.05).box("*metal", BRIGHT, 0.024, 0.008, 0.024, 0.02, 0.008, 0.05),
  lever(b) { b.rod("*metal", BRIGHT, -0.15, 0.026, 0, -0.02, 0.026, 0, 0.016, 6).rod("*plain", GUM, -0.03, 0.026, 0, 0.15, 0.026, 0, 0.026, 7).cyl("*plain", GUM, -0.032, 0.026 - 0.006, 0, 0.034, 0.012, 7, 0.034, 0, 0, E).bar("*metal", STEEL, -0.09, 0.026, 0, -0.08, 0.026, 0.05, 0.03).rod("*metal", BRIGHT, -0.09, 0.026, 0.05, 0.02, 0.022, 0.078, 0.011, 5).rod("*metal", BRIGHT, 0.02, 0.022, 0.078, 0.14, 0.022, 0.07, 0.009, 5).ball("*metal", BRIGHT, 0.145, 0.022, 0.07, 0.016, 0.016, 0.016, 6, 4); },
  hose(b) {
    const line = [[-0.12, 0.032, 0.08], [-0.1, 0.032, 0.02], [-0.05, 0.032, -0.04], [0.01, 0.032, -0.05], [0.05, 0.032, -0.01], [0.08, 0.032, 0.03], [0.13, 0.032, 0.05]];
    bent(b, "*plain", GUM, line, 0.03);
    for (const [x, z, a] of [[-0.114, 0.055, -0.3], [0.108, 0.041, 1.2]]) b.frame(x, 0.032, z, 0, a, 0, () => b.cyl("*metal", BRIGHT, 0, -0.011, 0, 0.036, 0.022, 9, 0.036, E).box("*metal", STEEL, 0, 0.03, 0, 0.026, 0.016, 0.026));
  },
  bearing(b) { b.lathe("*metal", BRIGHT, [[0.09, 0], [0.09, 0.042], [0.085, 0.046], [0.062, 0.046], [0.058, 0.026]], 0, 0, 0, 12).lathe("*metal", BRIGHT, [[0.043, 0.026], [0.04, 0.046], [0.022, 0.046], [0.022, 0.01]], 0, 0, 0, 9).cyl("plain", 0x181b1e, 0, 0, 0, 0.06, 0.026, 9); for (let i = 0; i < 7; i++) b.ball("*metal", 0xf2f5f7, cos(i * 0.898) * 0.051, 0.03, sin(i * 0.898) * 0.051, 0.0135, 0.0135, 0.0135, 4, 2); },
  belt: (b) => b.lathe("*plain", GUM, [[0.09, 0], [0.09, 0.058], [0.077, 0.058], [0.077, 0]], 0, 0, 0, 16, 0, 0, 0, 1.45).lathe("plain", 0xe8c44c, [[0.0912, 0.022], [0.0912, 0.036]], 0, 0, 0, 16, 0, 0, 0, 1.45),
  filter(b) { b.box("plain", 0xb85a18, 0, 0, 0, 0.27, 0.04, 0.17); for (let i = 0; i < 6; i++) b.box("plain", 0xf58a30, -0.11 + i * 0.044, 0.034, 0, 0.022, 0.022, 0.17); for (const s of [-1, 1]) b.box("*metal", BRIGHT, 0, 0, s * 0.093, 0.3, 0.06, 0.016).box("*metal", BRIGHT, s * 0.142, 0, 0, 0.016, 0.06, 0.18); },
  plug: (b) => b.rod("*plain", 0xf4f1ea, -0.1, 0.024, 0, 0.0, 0.024, 0, 0.018, 8).rod("*metal", STEEL, -0.125, 0.024, 0, -0.1, 0.024, 0, 0.011, 6).cyl("*metal", BRIGHT, 0.014, 0.024 - 0.0175, 0, 0.031, 0.035, 6, 0.031, 0, 0, E).cyl("*metal", COPPER, 0.036, 0.024 - 0.004, 0, 0.026, 0.008, 8, 0.026, 0, 0, E).rod("*metal", STEEL, 0.038, 0.024, 0, 0.1, 0.024, 0, 0.018, 7).box("*metal", STEEL, 0.108, 0.026, 0, 0.018, 0.018, 0.01),
  jet: (b, i) => b.frame(0, i % 2 ? 0.03 : 0.05, 0, i % 2 ? 1.35 : 0, 0, 0, () => b.cyl("*metal", BRASS, 0, 0, 0, 0.036, 0.034, 9).cyl("*metal", 0xc89838, 0, -0.05, 0, 0.022, 0.05, 7).box("plain", 0x4a3208, 0, 0.0335, 0, 0.074, 0.002, 0.012)),
  float: (b) => b.rod("*metal", BRASS, -0.1, 0.055, 0, 0.06, 0.055, 0, 0.052, 10).ball("*metal", BRASS, -0.1, 0.055, 0, 0.018, 0.047, 0.047, 7, 5).ball("*metal", BRASS, 0.06, 0.055, 0, 0.018, 0.047, 0.047, 7, 5).cyl("*metal", 0xd8d2c0, -0.02, 0.055 - 0.004, 0, 0.055, 0.008, 10, 0.055, 0, 0, E).bar("*metal", BRASS, -0.02, 0.11, 0, 0.15, 0.125, 0, 0.03, 0.008).rod("*metal", BRASS, 0.15, 0.125, -0.03, 0.15, 0.125, 0.03, 0.011, 5),
  valve(b) { b.cyl("*metal", BRIGHT, -0.12, 0.045 - 0.006, 0, 0.046, 0.012, 9, 0.046, 0, 0, E).rod("*metal", STEEL, -0.115, 0.045, 0, -0.07, 0.045, 0, 0.034, 7, 0.009).rod("*metal", STEEL, -0.08, 0.045, 0, 0.14, 0.045, 0, 0.0085, 4); for (let i = 0; i < 4; i++) b.ring("*metal", 0xb4c8d6, -0.015 + i * 0.034, 0.045, 0, 0.026, 0.0065, 0, 0, E + 0.25, 7, 3); b.cyl("*metal", BRIGHT, 0.118, 0.045 - 0.005, 0, 0.032, 0.01, 8, 0.032, 0, 0, E); },
  cog: (b) => b.loft("*metal", STEEL, [rim(11, 0.095, 0.075, 0), rim(11, 0.095, 0.075, 0.032)]).cyl("plain", 0x5c656b, 0, 0.032, 0, 0.058, 0.0015, 11).cyl("*metal", BRIGHT, 0, 0, 0, 0.032, 0.052, 9).cyl("plain", 0x1a1d20, 0, 0.052, 0, 0.016, 0.0015, 7),
  piston: (b) => b.frame(0, 0.056, 0, 0, 0, -E, () => { b.cyl("*metal", BRIGHT, 0, 0.0, 0, 0.054, 0.1, 12); for (const y of [0.066, 0.08]) b.cyl("plain", DARK, 0, y, 0, 0.0548, 0.005, 12, 0.0548); b.bar("*metal", STEEL, 0, 0.01, 0, 0, -0.1, 0, 0.026, 0.018).ring("*metal", STEEL, 0, -0.125, 0, 0.03, 0.012, E, 0, 0, 9, 4); }),
};
// How many of them lie there at most, and where: a pile is about a third of a metre wide. LARGE: the smallest ones would be
// specks from up there, so they are drawn larger still.
const MOST = { wire: 2, filter: 1, belt: 2, float: 2, lever: 2, hose: 2, rubber: 2, spoke: 2, piston: 2, valve: 3 }, HALF = { bearing: 3, cog: 3, plug: 4 }, LARGE = { fuse: 1.6, jet: 1.6, bulb: 1.4, plug: 1.15 }, SPOTS = [[0, 0], [0.12, 0.07], [-0.12, 0.06], [0.07, -0.11], [-0.09, -0.1]], APART = [[0, -0.075], [0.03, 0.08], [-0.02, 0.0]];
const some = (k) => (b, m) => b.frame(0, 0, 0, 0, 0, 0, () => {
  const n = min(MOST[k] || HALF[k] || 5, Math.max(k === "fuse" || k === "gasket" ? 2 : 1, m)), at = MOST[k] ? APART : SPOTS;
  for (let i = 0; i < n; i++) { const [x, z] = n > 1 ? at[i] : [0, 0]; b.frame(x, MOST[k] && i > 1 ? 0.06 : 0, z, 0, MOST[k] ? 0.2 - i * 0.42 : i * 1.9 + 0.4, 0, () => ONE[k](b, i), LARGE[k] || 1); }
}, 1.2);

// What is dug out, cast and sawn: every one with the outline of its picture.
const five = (m, fn) => SPOTS.slice(0, m).forEach(([x, z], i) => fn(x, z, i)), bar = (b, hex, x, y, z, turn = 0) => b.frame(x, y, z, 0, turn, 0, () => b.loft("*metal", hex, [[-0.12, 1], [0.12, 1]].map(([q, k]) => [[0.05, 0], [0.036, 0.055], [-0.036, 0.055], [-0.05, 0]].map(([u, v]) => [u * k, v, q]))));
const lump = (b, m, hex, x, z, i, r = 0.07) => b.ball(m, hex, x, r * 0.7, z, r, r * (0.72 + (i % 3) * 0.1), r * 0.9, 6, 4), spike = (b, hex, x, y, z, r, h, rx, rz) => b.frame(x, y, z, rx, 0, rz, () => b.cyl("*plain", hex, 0, 0, 0, r, h * 0.7, 6, r).lathe("*plain", hex, [[r, 0], [0, h * 0.3]], 0, h * 0.7, 0, 6));
const boards = (hexes, leaf) => (b, m) => { for (let i = 0; i < min(4, m + 1); i++) b.box("grain", hexes[i % 3], i < 2 ? (i - 0.5) * 0.13 : 0, (i >> 1) * 0.032 + (i > 2 ? 0.032 : 0), 0, 0.12, 0.03, 0.36, 0, i < 2 ? 0 : i === 2 ? E : 0.2); if (leaf) b.frame(0.03, 0.1 + (m > 1 ? 0 : -0.06), 0.05, 0, 0.6, 0, () => b.box("plain", leaf, 0, 0, 0, 0.07, 0.004, 0.07, 0, 0.78).box("plain", leaf, 0, 0.001, 0.03, 0.05, 0.004, 0.06)); };
const PINES = [0xc88a4c, 0xb87a40, 0xd29a5c], BIRCHES = [0xe8d8b4, 0xf0e2c2, 0xdcc8a0], OAKS = [0x7a5030, 0x6a4426, 0x865a38], MAPLES = [0xb8683c, 0xa85a32, 0xc87848];
export const PILES = {
  ...Object.fromEntries(Object.keys(ONE).map((k) => [k, some(k)])),
  plank: boards(PINES), birchplank: boards(BIRCHES), oakplank: boards(OAKS, 0x5a8a2c), mapleplank: boards(MAPLES, 0xd0341a),
  copper: (b, m) => five(m, (x, z, i) => { lump(b, "rock", 0x6e5344, x, z, i); lump(b, "rock", 0x2fa886, x + 0.02, z + 0.012, i + 1, 0.055); b.box("*metal", COPPER, x - 0.03, 0.05, z + 0.03, 0.03, 0.02, 0.03, 0.4, i, 0.3); }),
  coal: (b, m) => five(m, (x, z, i) => b.ball("*plain", i % 2 ? 0x24262b : 0x303238, x, 0.05, z, 0.07, 0.056, 0.062, 5, 4)),
  // Cubes that have grown together.
  lead: (b, m) => five(m, (x, z, i) => b.box("*metal", 0x8e9aac, x, 0, z, 0.09, 0.08, 0.09, 0, i * 0.8).box("*metal", 0xa4b0c2, x + 0.03, 0.05, z - 0.02, 0.06, 0.06, 0.06, 0.2, i * 0.8 + 0.5, 0.2)),
  sulfur: (b, m) => five(m, (x, z, i) => { lump(b, "rock", 0xd8bc34, x, z, i, 0.06); spike(b, 0xffe22e, x, 0.03, z, 0.03, 0.12, 0.2, i % 2 ? 0.3 : -0.25); }),
  titan: (b, m) => five(m, (x, z, i) => { lump(b, "rock", 0x3a3d46, x, z, i, 0.065); spike(b, 0x9fdcff, x, 0.04, z, 0.02, 0.14, 0.1, i % 2 ? 0.4 : -0.3); if (i < 3) spike(b, 0x74bdf0, x + 0.02, 0.03, z + 0.02, 0.014, 0.1, 0.6, 0.2); }),
  // Rough loaves of iron, a small pyramid of copper, crossed bars of steel, one great bar of titanium.
  ingot: (b, m) => five(min(3, m), (_, z, i) => bar(b, 0x74797c, [-0.055, 0.055, 0][i], i > 1 ? 0.056 : 0, 0, i * 0.06)),
  copperbar: (b, m) => five(min(m, 5), (x, z, i) => bar(b, i % 2 ? 0xe08a50 : COPPER, [-0.105, 0, 0.105, -0.052, 0.052][i], i > 2 ? 0.056 : 0, 0)),
  steel: (b, m) => five(m, (x, z, i) => (i < 3 ? b.box("*metal", 0xa8c0d8, (i - 1) * 0.08, 0, 0, 0.062, 0.062, 0.32) : b.box("*metal", 0xbcd2e6, 0, 0.062, (i - 3.5) * 0.11, 0.32, 0.062, 0.062))),
  titanbar: (b, m) => { for (let i = 0; i < min(2, Math.ceil(m / 3)); i++) b.frame(0, i * 0.085, 0, 0, 0.3 + i * 0.5, 0, () => { for (const [z, c] of [[-0.09, 0x6fa8ee], [-0.03, 0x7a6cec], [0.03, 0xc070c0], [0.09, 0xecb868]]) b.loft("*metal", c, [z - 0.03, z + 0.03].map((q) => [[0.075, 0], [0.052, 0.085], [-0.052, 0.085], [-0.075, 0]].map(([u, v]) => [u, v, q]))); }); },
  plate: (b, m) => { for (let i = 0; i < min(4, m); i++) b.box("*metal", i % 2 ? 0xa2adb4 : 0xb8c2c8, 0, i * 0.018, 0, 0.32, 0.014, 0.25, 0, (i % 3) * 0.09); for (let i = 0; i < 12; i++) b.box("*metal", 0xd8e0e4, ((i % 4) - 1.5) * 0.075, min(4, m) * 0.018 - 0.004, (Math.floor(i / 4) - 1) * 0.075, 0.045, 0.004, 0.012, 0, i % 2 ? 0.8 : -0.8); },
  armorplate: (b, m) => { for (let i = 0; i < min(3, m); i++) b.box("*plain", i % 2 ? 0x5e6a42 : 0x525d3a, 0, i * 0.055, 0, 0.32, 0.05, 0.24, 0, i * 0.12); for (const [x, z] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) b.cyl("*metal", BRIGHT, x * 0.11, min(3, m) * 0.055 - 0.005, z * 0.07, 0.018, 0.014, 6); },
  plastic: (b, m) => { for (let i = 0; i < min(4, m + 1); i++) b.box("*plain", [0xf06a1e, 0xf2f0ea, 0x1f86d8, 0xf06a1e][i], 0, i * 0.034, 0, 0.28, 0.03, 0.21, 0, [0.2, -0.12, 0.06, -0.2][i]); },
  kevlar: (b, m) => { for (let i = 0; i < min(3, m); i++) b.cyl("fabric", 0xe0ac34, 0, i > 1 ? 0.13 : 0.035, (i % 2) * 0.12 - (m > 1 ? 0.06 : 0), 0.06, 0.34, 10, 0.06, 0, 0, E).cyl("plain", 0x202224, 0.172, (i > 1 ? 0.13 : 0.035) + 0.165, (i % 2) * 0.12 - (m > 1 ? 0.06 : 0), 0.024, 0.004, 7, 0.024, 0, 0, E); },
  beam: (b, m) => { for (let i = 0; i < min(3, m); i++) b.box("grain", 0x7e5836, i > 1 ? 0 : (i - 0.5) * 0.14, i > 1 ? 0.13 : 0, 0, 0.13, 0.13, 0.42).box("*metal", 0x59626a, i > 1 ? 0 : (i - 0.5) * 0.14, i > 1 ? 0.13 : 0, 0.13, 0.136, 0.134, 0.04).box("*metal", 0x59626a, i > 1 ? 0 : (i - 0.5) * 0.14, i > 1 ? 0.13 : 0, -0.13, 0.136, 0.134, 0.04); },
  fiber: (b, m) => { for (let i = 0; i < min(2, m); i++) b.frame((i - (min(2, m) - 1) / 2) * 0.13, 0.03, 0, 0, i * 0.5 - 0.2, 0, () => { for (let k = 0; k < 7; k++) { const f = (k - 3) * 0.014; b.rod("plain", [0xd8bc68, 0xb89c48, 0xe4d08c][k % 3], f * 2.4, 0.01 + (k % 2) * 0.02, -0.17, f * 0.7, 0.01, 0, 0.011, 4).rod("plain", [0xb89c48, 0xe4d08c, 0xd8bc68][k % 3], f * 0.7, 0.01, 0, f * 2, 0.01 + (k % 2) * 0.016, 0.15, 0.011, 4); } b.ring("fabric", 0x8a5a2c, 0, 0.005, 0, 0.045, 0.012, E, 0, 0, 9, 3); }); },
  // The labels and the colours are those of the pictures.
  battery: (b) => { b.soft("*plain", 0x2a2e32, 0, 0, 0, 0.3, 0.2, 0.18, 0.015).box("*plain", 0xf0b81c, 0, 0.05, 0.0905, 0.24, 0.1, 0.003).box("*plain", 0x1b1d20, 0.012, 0.09, 0.0925, 0.03, 0.05, 0.002, 0, 0, -0.5).box("*plain", 0x1b1d20, -0.012, 0.06, 0.0925, 0.03, 0.05, 0.002, 0, 0, -0.5); for (const [x, c] of [[-0.1, RED], [0.1, BLUE]]) b.cyl("*plain", c, x, 0.2, 0.03, 0.03, 0.015, 8).cyl("*metal", BRIGHT, x, 0.21, 0.03, 0.019, 0.03, 7); },
  disc: (b, m) => { for (let i = 0; i < min(3, m); i++) b.cyl("*metal", i % 2 ? 0x8a9298 : 0xb0babf, i * 0.02, i * 0.014, i * -0.015, 0.13, 0.011, 16).cyl("plain", 0xf0841e, i * 0.02, i * 0.014 + 0.011, i * -0.015, 0.075, 0.002, 12).cyl("*metal", BRIGHT, i * 0.02, i * 0.014 + 0.012, i * -0.015, 0.022, 0.002, 8); },
  // A small orange engine: fins above, a fan in front.
  engine: (b) => b.soft("*plain", 0xe8641c, 0, 0, 0, 0.24, 0.18, 0.16, 0.03).box("plain", 0x24272a, 0, 0, 0, 0.27, 0.05, 0.19).cyl("plain", 0x24272a, -0.03, 0.095 - 0.0075, 0.083, 0.062, 0.015, 11, 0.062, E).cyl("*metal", BRIGHT, -0.03, 0.095 - 0.006, 0.09, 0.02, 0.022, 7, 0.02, E).box("*metal", STEEL, 0.03, 0.18, -0.01, 0.15, 0.014, 0.13).box("*metal", STEEL, 0.03, 0.204, -0.01, 0.15, 0.014, 0.13).box("*metal", STEEL, 0.03, 0.228, -0.01, 0.14, 0.014, 0.12).cyl("*metal", DARK, 0.03, 0.18, -0.01, 0.04, 0.08, 7).cyl("*plain", 0xf2f0ea, 0.03, 0.25, -0.01, 0.012, 0.035, 6).box("*metal", 0x8e9498, 0.15, 0.06, 0, 0.06, 0.1, 0.11),
};
// The same for his hand and wherever a thing is needed on its own, see ICONS in models.js: [drawing, how it is turned].
export const SMALLPARTS = {
  engine: [(b) => b.frame(0, 0, 0, 0, 0, 0, () => PILES.engine(b), 2.6), -0.5],
  ...Object.fromEntries(Object.keys(ONE).map((k) => [k, [(b) => b.frame(0, 0, 0, 0, 0, 0, () => some(k)(b, MOST[k] ? 1 : 3), 2.5), 0.4]])),
};
