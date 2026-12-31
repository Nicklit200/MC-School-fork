// The road of the army from the quarry to the bunker: slabs of concrete through a dead wood, posts with wire on both sides, a
// burnt column, crosses of steel and searchlights that have been dark for a long time.
import { rand } from "../models.js";
import { P, pick, wob } from "./kit.js";
import { bags, hedgehog, nest, wire } from "./hospital.js";

const PALE = 0xe0ded4, BURNT = 0x5c4a42, RUST = 0xb87850, OLIVE = 0x98a27c, both = (draw) => { draw(-1); draw(1); };
// A post of concrete, bent inwards at its head, and the wire to the next one. Now and then one has fallen.
function posts(b, x, from, to, skip = []) {
  const s = Math.sign(x), step = 4.2;
  for (let m = from; m < to; m += step) {
    if (skip.some(([a, c]) => m > a && m < c)) continue;
    const down = rand() < 0.1, lean = down ? s * 1.35 : wob(0.08);
    b.at(x, -m, 0).shade(0.4, 0.4, 0.5);
    b.frame(0, 0, 0, wob(0.05), 0, lean, () => { b.box("concrete", pick([PALE, 0xd0cec4, 0xe8e4d8]), 0, -0.1, 0, 0.17, 2.5, 0.17).bar("concrete", PALE, 0, 2.35, 0, -s * 0.42, 2.8, 0, 0.14); });
    if (m + step < to && !down) b.at(x, -(m + step / 2)).on({ vary: 0.1 }, () => { for (const [y, sag] of [[0.55, 0.05], [1.1, 0.07], [1.65, 0.05], [2.2, 0.08]]) b.rod("*metal", RUST, 0, y, step / 2, 0, y - sag, 0, 0.011, 3).rod("*metal", RUST, 0, y - sag, 0, 0, y, -step / 2, 0.011, 3); b.card("wire", 0xd8c8b8, -s * 0.36, 2.2, 0, step, 0.75, P / 2); });
  }
}
// A yellow plate with a skull on two legs.
export function warning(b, x, m, turn, word, hex = 0xf0c038) {
  b.at(x, -m, turn).shade(1, 0.3, 0.4);
  for (const s of [-1, 1]) b.rod("*metal", 0xa8a49c, s * 0.42, 0, 0, s * 0.42, 1.95, 0, 0.03, 5);
  b.box("*plain", hex, 0, 1.05, 0.03, 1.15, 0.95, 0.03).box("*plain", 0x2a2622, 0, 1.08, 0.048, 1.09, 0.89, 0.004).box("*plain", hex, 0, 1.12, 0.052, 1.02, 0.81, 0.004);
  b.smear("skull", 0x2a2018, -0.28, 1.28, 0.06, 0.46, 0.5, 0, 0.95).smear(word, 0x2a2018, 0.24, 1.4, 0.06, 0.46, 0.22, 0, 0.95).smear("arrow2", 0x2a2018, 0.26, 1.16, 0.06, 0.16, 0.2, 0, 0.95);
}
// A lorry of the army that has burnt down to its frame.
export function lorry(b, x, m, turn, { roof = true } = {}) {
  b.at(x, -m, turn).shade(2.4, 6.4, 0.6);
  b.box("metal", BURNT, 0, 0.55, -0.1, 1, 0.22, 6.2).soft("metal", 0x6e564a, 0, 0.72, 1.6, 2.1, 0.75, 1.5, 0.06).soft("metal", 0x64504a, 0, 0.72, 2.7, 1.5, 0.62, 1, 0.08);
  for (const s of [-1, 1]) { b.bar("metal", BURNT, s * 0.98, 1.45, 2.3, s * 0.94, 2.15, 1.95, 0.08).bar("metal", BURNT, s * 0.98, 1.45, 0.95, s * 0.94, 2.15, 0.95, 0.08); for (const z of [2.6, -1.5, -2.7]) b.ring("metal", 0x7a665c, s * 0.98, 0.42, z, 0.3, 0.07, 0, 0, P / 2, 14, 5); }
  b.box("metal", 0x6a564c, 0, 2.12, 1.45, 2, 0.06, 1.1).box("metal", 0x584842, 0, 0.8, -1.4, 2.3, 0.1, 3.9);
  if (roof) for (let i = 0; i < 5; i++) { const z = -3.1 + i * 0.85, c = 0x6a5a50; b.bar("metal", c, -1.12, 0.9, z, -1.12, 2.1, z, 0.045).bar("metal", c, 1.12, 0.9, z, 1.12, 2.1, z, 0.045).bar("metal", c, -1.12, 2.1, z, -0.5, 2.6, z, 0.045).bar("metal", c, 1.12, 2.1, z, 0.5, 2.6, z, 0.045).bar("metal", c, -0.5, 2.6, z, 0.5, 2.6, z, 0.045); }
  b.mark("soot", 0xffffff, 0, 0, 4, 7.6, wob(0.4), 0.95, 0.02);
}
// A wooden tower with a searchlight that nobody turns any more.
function tower(b, x, m, turn, on = false) {
  b.at(x, -m, turn).shade(3, 3, 0.5);
  for (const i of [-1, 1]) for (const j of [-1, 1]) b.rod("wood", 0xc8b098, i * 1.3, 0, j * 1.3, i * 0.95, 5.2, j * 0.95, 0.11, 7);
  for (const i of [-1, 1]) for (const [y, q] of [[0.6, 2.4], [2.8, 4.4]]) b.rod("wood", 0xb8a088, -1.2, y, i * 1.15, 1.05, q, i * 1.05, 0.05, 5).rod("wood", 0xb8a088, i * 1.15, y, -1.2, i * 1.05, q, 1.05, 0.05, 5);
  b.box("plank", 0xc0a88c, 0, 5.1, 0, 2.6, 0.12, 2.6);
  for (const s of [-1, 1]) b.box("plank", 0xa89478, s * 1.25, 5.2, 0, 0.08, 0.9, 2.5).box("plank", 0xa89478, 0, 5.2, s * 1.25, 2.5, 0.9, 0.08);
  for (const i of [-1, 1]) for (const j of [-1, 1]) b.box("wood", 0xb8a088, i * 1.15, 6, j * 1.15, 0.1, 1.1, 0.1);
  b.box("sheet", 0x9aa098, 0, 7.1, 0, 3, 0.1, 3, 0.1);
  b.frame(0, 5.95, 1.2, 0.35, 0, 0, () => b.cyl("*metal", 0x8a928c, 0, 0, 0, 0.42, 0.5, 16, 0.42, P / 2).cyl(on ? "!plain" : "*plain", on ? 0xfff0c8 : 0x4c585c, 0, 0.02, 0.28, 0.36, 0.03, 16, 0.36, P / 2));
  for (const s of [-1, 1]) b.rod("wood", 0xb89c80, s * 0.24, 0, 2.2, s * 0.24, 5.2, 1.35, 0.035, 5); for (let i = 0; i < 12; i++) b.rod("wood", 0xb89c80, -0.24, 0.4 + i * 0.4, 2.13 - i * 0.065, 0.24, 0.4 + i * 0.4, 2.13 - i * 0.065, 0.022, 4);
}

// ---------- the bunker, for everybody who comes out of the fog there ----------
// A hill of concrete under grass, a round hole in it, a mast with a red light.
const HILL = [[-11.5, 0], [-10, 1.7], [-7.4, 3.6], [-3.6, 4.9], [0, 5.3], [3.8, 4.8], [7.6, 3.4], [10.2, 1.6], [11.6, 0]];
function hill(b) {
  const rings = [0, 0.22, 0.45, 0.7, 0.9, 1].map((t) => HILL.map(([x, y]) => [x * (1 - t * 0.55), y * (1 - t * t * 0.75), -t * 13]));
  b.loft("dirt", 0xb8c49a, rings, { closed: false, caps: false, crease: 0.2 });
  b.face("concrete", 0xd8d6cc, [[-5.6, 0, 0.02], [5.6, 0, 0.02], [4.6, 3.7, 0.02], [2, 4.5, 0.02], [-2, 4.5, 0.02], [-4.6, 3.7, 0.02]]);
  for (const s of [-1, 1]) b.box("concrete", 0xc8c6bc, s * 5.2, 0, 1.5, 0.6, 2.2, 3.2, 0, s * 0.2).box("concrete", 0xe4e2d8, s * 5.2, 2.2, 1.5, 0.74, 0.14, 3.3, 0, s * 0.2);
  b.cyl("plain", 0x14181a, 0, 0.1, 0.06, 1.7, 0.1, 28, 1.7, P / 2).ring("*metal", 0xa8aca4, 0, 1.75, 0.12, 1.78, 0.16, P / 2, 0, 0, 28, 7);
  b.frame(1.75, 1.75, 0.2, 0, -1.9, 0, () => b.cyl("*metal", 0x9aa09a, -1.65, -0.16, 0, 1.62, 0.32, 26, 1.62, P / 2).ring("*metal", 0xe0a838, -1.65, 0, 0.3, 0.42, 0.04, P / 2, 0, 0, 20, 6));
  b.smear("object12", 0x2c302c, 0, 3.75, 0.07, 3.1, 0.62, 0, 0.9);
  b.box("!plain", 0xff5a2c, 0, 4.55, 0.1, 0.3, 0.16, 0.16);
  for (let i = 0; i < 46; i++) { const t = rand(), u = wob(2), k = Math.min(1, Math.abs(u)); b.plant(pick(["grass", "hay", "meadow"]), pick([0xc0c890, 0xa8b07c, 0xd0c898]), u * 10 * (1 - t * 0.5), -0.4 - t * 11, 1, 0.7, rand() * 3, 2, 0.3, (5.2 * (1 - k * k) + 0.1) * (1 - t * t * 0.75) - 0.12); }
}
const own = (x, z, outline, draw) => ({ t: "own", x, z, outline, draw }), rect = (x, y, w, h) => [[x - w / 2, y], [x - w / 2, y + h], [x + w / 2, y + h], [x + w / 2, y]];
export const end = {
  wide: 52, at: 0, swap: true,
  list: [
    own(0, 12, [HILL], hill),
    own(-16, 9, [rect(0, 5, 2.8, 1.1), rect(0, 7, 3.2, 0.2), [[-1.4, 0], [-1, 5], [-0.8, 5], [-1.2, 0]], [[1.4, 0], [1, 5], [0.8, 5], [1.2, 0]]], (b) => tower(b, b.X, -b.Z, 0.3, true)),
    own(14.5, 14, [[[-0.7, 0], [-0.08, 13], [0.08, 13], [0.7, 0]]], (b) => { for (const s of [-1, 1]) b.rod("*metal", 0xb8bcb8, s * 0.6, 0, 0, s * 0.06, 13, 0, 0.05, 5); for (let i = 0; i < 12; i++) b.bar("*metal", 0xb8bcb8, (i % 2 ? 1 : -1) * 0.55 * (1 - i / 13), i + 0.4, 0, (i % 2 ? -1 : 1) * 0.55 * (1 - (i + 1) / 13), i + 1.4, 0, 0.035); b.ball("!plain", 0xff3a20, 0, 13.1, 0, 0.2); }),
  ],
};

export const bunker = {
  air: 0x9eacae,
  drift: [0xb8a888, 0x9a8a70, 0xd0c8b4, 0x8a7a5c],
  sky: "pines",
  ground: { lane: ["concrete", [0.82, 0.84, 0.8]], stones: ["gravel", [0.6, 0.6, 0.56]], field: ["straw", [0.44, 0.44, 0.34]], turf: [0.9, 0.95, 0.68], mix: 0.7, ruts: 0.3, middle: 0.35, edge: 3.7 },
  build(k) {
    const { b, put, fence, tree, bush, length } = k;
    // The slabs do not lie even any more.
    for (let m = -8; m < length + 10; m += 3) both((s) => b.at(s * 1.72 + wob(0.05), -(m + 1.5), wob(0.02)).on({ vary: 0.1 }, () => b.box("concrete", pick([0xd8d6cc, 0xc8c8c0, 0xe0dcd0]), 0, -0.06 + rand() * 0.02, 0, 3.3, 0.09, 2.86, wob(0.014), 0, wob(0.014))));
    for (let i = 0; i < 46; i++) { const q = 1.4 + rand() * 1.8; b.at(wob(6.2), -rand() * length).mark(i % 2 ? "crackA" : "crackB", 0xffffff, 0, 0, q, q, rand() * 6, 0.6, 0.05); }
    for (let m = 6; m < length; m += 9) b.at(wob(0.2), -m).mark("stripe", 0xe8e4d8, 0, 0, 0.16, 2, wob(0.03), 0.5, 0.05);
    // 45 m: the first post. Whoever drives past the plates has been told.
    warning(b, -5.2, 14, 0.12, "halt"); warning(b, 5.3, 26, -0.1, "mines"); put("cone", 4.6, 3.4, 0); put("barrier", -5.4, 3, 0.5);
    posts(b, -6.4, 8, 200, [[37, 53], [78, 96], [160, 176]]); posts(b, 6.4, 8, 200, [[38, 52], [120, 138]]);
    put("booth", -6, 44, 0.3); put("gatebar", -4.6, 47, 0, { up: 1.25 }); put("gatebar", 4.6, 47, P, { up: 0.35 }); fence(4.7, 40, 5.6, 44, "jersey"); fence(-4.8, 38, -5.4, 41.4, "jersey");
    b.at(-4.9, -39.8, 0.1).box("*plain", 0xb83428, 0, 0.9, 0, 1.3, 0.62, 0.04).smear("halt", 0xf4f0e4, 0, 0.98, 0.03, 1.1, 0.44); put("barrel", 5.3, 46.6, 0, { hex: 0xc86a40 }); put("barrel", 5.9, 47.2, 0, { hex: 0x9aa088 });
    // 87 m: the column. None of them got away.
    lorry(b, 6.6, 82, 0.1); lorry(b, -6.5, 88, P - 0.25, { roof: false }); lorry(b, 7.2, 95, 0.5); put("car", -7, 98, 0.6, { burnt: true, flat: true }); put("car", 5.8, 74, P + 0.3, { burnt: true, flat: true });
    for (const [x, m] of [[-5, 80.6], [4.9, 88.6], [-4.8, 93]]) put("crates", x, m, rand() * 2); put("tires", 5, 77.6, 0.4); put("tires", -5.2, 95.6, 1, { n: 2 });
    for (const [x, m, r] of [[2, 84, 2.6], [-2.2, 91, 3], [0.4, 97, 2.2]]) b.at(x, -m).mark("soot", 0xffffff, 0, 0, r, r, rand() * 6, 0.7, 0.05);
    // 130 m: crosses of steel, and the bags they stood behind.
    nest(b, -7, 128); wire(b, 5, 132, 4); wire(b, -4.9, 136, 4); for (const [x, m] of [[5.4, 124], [7.2, 125.4], [5.8, 128.6], [9, 127], [-5.4, 121.6], [-7.4, 121], [6.6, 133.6], [-9.6, 134], [4.9, 137.6]]) hedgehog(b, x, m);
    bags(b, 4.8, 116, 7.2, 116.6, 4); warning(b, 5.4, 109, -0.12, "mines", 0xe86a3a);
    // 172 m: the towers with their dead lights, one of them still burns.
    tower(b, -7.8, 168, 0.2); tower(b, 7.8, 175, -0.2, true); put("generator", 6.2, 169.6, 0.4); put("lamp", -5.4, 178, P / 2, { off: true });
    b.at(-5.2, -164.6, 0.4).shade(1.2, 1.2, 0.5).cyl("*metal", 0x8a928c, 0, 0.3, 0, 0.55, 0.6, 18, 0.55, P / 2 - 0.4).cyl("*plain", 0x4a565a, 0, 0.52, 0.32, 0.48, 0.04, 18, 0.48, P / 2 - 0.4); put("mess", -5, 171, 0, { r: 1.2 });
    // The gate: two pillars of concrete, the name of the place over the road.
    b.at(0, -length);
    both((s) => b.at(s * 4.8, -length).shade(0.9, 0.9, 0.5).box("concrete", PALE, 0, 0, 0, 0.7, 4.4, 0.7).box("concrete", 0xf0ece0, 0, 4.4, 0, 0.9, 0.16, 0.9).box("!plain", 0xff6a30, 0, 4.56, 0, 0.2, 0.2, 0.2));
    b.at(0, -length).box("*metal", OLIVE, 0, 3.7, 0, 9, 0.75, 0.16).smear("object12", 0xf4f0e0, 0, 3.78, 0.09, 3.1, 0.6).smear("star5", 0xd84a30, -2.3, 3.8, 0.09, 0.56, 0.56).smear("star5", 0xd84a30, 2.3, 3.8, 0.09, 0.56, 0.56);
    // Dead pines, more and more of them.
    for (const [x, m, h] of [[-12, 22, 3.6], [12.6, 34, 3.8], [-13, 58, 3.4], [11.6, 62, 4], [-11.8, 106, 3.8], [12.4, 108, 3.6], [-12.8, 148, 4], [11.8, 152, 3.8], [-11.4, 184, 3.6], [12, 190, 3.8]]) tree(x, m, { kind: "bare", h, k: 1.25 });
    for (const [x, m, h] of [[-15, 38, 1.5], [15.4, 20, 1.6], [14, 86, 1.5], [-15.4, 90, 1.6], [15, 134, 1.6], [-14.8, 122, 1.5], [14.6, 166, 1.55]]) k.pine(x, m, h, true);
    for (const [x, m] of [[-6.6, 31], [6.8, 58], [-6.4, 66], [6.6, 104], [-6.8, 112], [6.4, 146], [-6.6, 154], [6.8, 184]]) bush(x, m, { tone: pick(["olive", "dark", "gold"]), k: 0.7 + rand() * 0.5 });
    k.grass({ step: 0.13, near: ["grass", "hay"], far: ["hay", "hay", "grass", "wheat"], tones: [0xb0a888, 0x98946c, 0xc0b898, 0x8a8660, 0xa89c7c], tall: 0.8, middle: 40, dry: [0xa09878, 0x8a8464] });
  },
};
