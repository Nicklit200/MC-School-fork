// The motorway from the farm to the trading city, at dusk: nobody has got through the jam, half of the bridge has come down, a
// tanker still burns after all these years, and the boards tell everybody what he should buy.
import { rand } from "../models.js";
import { write, span } from "../letters.js";
import { P, pick, wob } from "./kit.js";

const E = P / 2, STEEL = 0x9aa6aa, PALE = 0xe4e0d6, RUST = 0xa86a48, AMBER = 0xffb43c, both = (draw) => { draw(-1); draw(1); };
const CARS = [0x8a9aa4, 0xb0604c, 0xd8cfba, 0x6a7a62, 0xc8a058, 0x5a6a80, 0xe4e4dc, 0x7a4a58], KINDS = ["sedan", "hatch", "van", "sedan", "pickup"];
// A car of the jam. Some doors stand open: whoever sat in there has run.
const stuck = (k, x, m, turn, o = {}) => k.put("car", x, m, turn, { hex: pick(CARS), kind: pick(KINDS), flat: rand() < 0.5, open: rand() < 0.4, hood: rand() < 0.16, roof: rand() < 0.2, ...o });
// A lamp post of the motorway: two arms, most of them dark.
function mast(b, x, m, on, lean = 0) {
  b.at(x, -m).shade(0.6, 0.6, 0.4).frame(0, 0, 0, 0, 0, lean, () => {
    b.rod("*metal", STEEL, 0, 0, 0, 0, 8.6, 0, 0.11, 8, 0.07); const s = x > 0 ? -1 : 1; b.rod("*metal", STEEL, 0, 8.5, 0, s * 2.6, 9, 0, 0.05, 6).soft("*metal", 0x6a767c, s * 2.9, 8.92, 0, 0.9, 0.16, 0.34, 0.05); if (on) b.box("!plain", 0xffd49a, s * 2.9, 8.9, 0, 0.7, 0.03, 0.24);
  });
}
// Blue plates over the whole road, on a frame of steel. words: what stands on each of them.
// raw: nothing is drawn out with the way, so here everything is as wide as it will be.
const broad = (k, m, draw) => { const [, n] = k.moved(0, m); k.b.raw = true; k.b.at(0, -n); draw(k.b); k.b.raw = false; };
function gantry(k, m, words, hex = 0x1f5a9a, dark = false) { broad(k, m, (b) => {
  const X = 18.6; both((s) => { for (const z of [-0.4, 0.4]) b.box("*metal", STEEL, s * X, 0, z, 0.22, 7.4, 0.22); for (let i = 0; i < 6; i++) b.bar("*metal", STEEL, s * X, 0.3 + i * 1.15, -0.4, s * X, 1.45 + i * 1.15, 0.4, 0.08); b.box("concrete", PALE, s * X, 0, 0, 1.2, 0.6, 1.6); });
  for (const y of [6.5, 7.3]) for (const z of [-0.4, 0.4]) b.box("*metal", STEEL, 0, y, z, 2 * X, 0.16, 0.16); for (let i = 0; i < 26; i++) b.bar("*metal", STEEL, -X + i * 1.43, 6.55, 0.4, -X + 0.72 + i * 1.43, 7.35, 0.4, 0.06);
  const n = words.length, w = 8.4; words.forEach((t, i) => { const x = (i - (n - 1) / 2) * w; b.box("*plain", hex, x, 4.9, 0.52, w - 0.4, 2.3, 0.1).box("*plain", 0xf0f4f4, x, 4.98, 0.55, w - 0.56, 2.14, 0.06).box("*plain", hex, x, 5.04, 0.56, w - 0.68, 2.02, 0.06); write(b, t, { x, y: 5.52, z: 0.61, h: Math.min(1.06, (w - 1.6) / span(t)), t: 0.17, d: 0.02, m: dark ? "*plain" : "!plain", hex: 0xe4f0f8 }); });
}); }
// A board as high as a house, lamps over it, some of them still burn.
function board(b, x, m, turn, text, hex, ink, o = {}) {
  b.at(x, -m, turn).shade(5, 1, 0.4); both((s) => b.box("*metal", 0x6a7478, s * 2, 0, 0, 0.26, 3.4, 0.26).bar("*metal", 0x6a7478, s * 2, 0, -1, s * 2, 3, 0, 0.1));
  b.frame(0, 3, 0, 0, 0, o.lean || 0, () => { b.box("*metal", 0x4a5458, 0, 0, 0, 6.6, 3.5, 0.2).box("*plain", hex, 0, 0.12, 0.11, 6.36, 3.26, 0.02).box("*plain", o.band ?? 0xf0f0e8, 0, 0.12, 0.125, 6.36, 0.5, 0.01); write(b, text, { y: 1.1, z: 0.13, h: Math.min(1.5, 5.6 / span(text)), t: 0.2, d: 0.03, m: "*plain", hex: ink }); if (o.torn) for (let i = 0; i < 3; i++) b.face("*plain", 0x8a8478, [[-3 + i * 0.7, 3.3, 0.14], [-2.4 + i * 0.7, 3.3, 0.14], [-2.7 + i * 0.7 + wob(0.4), 2.2 + wob(0.8), 0.2]]); for (const u of [-2, 0, 2]) b.rod("*metal", 0x4a5458, u, 3.5, 0, u, 3.75, 0.9, 0.03, 5).box(o.on ? "!plain" : "*plain", o.on ? 0xffe6b8 : 0x8a8a80, u, 3.68, 0.95, 0.5, 0.08, 0.2); });
}
// A hump of steel that runs along the edge.
function rail(b, x, from, to, holes = []) { b.at(0, 0); for (let m = from; m < to; m += 2) { if (holes.some(([a, c]) => m > a && m < c)) continue; b.rod("*metal", STEEL, x, 0, -m, x, 0.72, -m, 0.05, 5).box("*metal", 0xb4bcbe, x, 0.5, -m - 1, 0.06, 0.26, 2.04, wob(0.02), wob(0.03), 0).box("*metal", 0x8a9498, x - Math.sign(x) * 0.03, 0.6, -m - 1, 0.05, 0.06, 2.04); } }
// It lies on its side, and its back still burns.
function tanker(b, x, m, turn) {
  b.at(x, -m, turn).shade(3, 11, 0.6).mark("soot", 0xffffff, 0, 1, 7, 13, 0, 0.95, 0.03);
  b.cyl("metal", 0x8a6a58, 0, 1.25 - 4.2, -0.8, 1.2, 8.4, 20, 1.2, E).ring("*metal", 0x5a4a42, 0, 1.25, -5, 1.21, 0.07, E, 0, 0, 22, 5).ring("*metal", 0x5a4a42, 0, 1.25, -0.8, 1.21, 0.07, E, 0, 0, 22, 5).ring("*metal", 0x5a4a42, 0, 1.25, 3.4, 1.21, 0.07, E, 0, 0, 22, 5).box("plain", 0x140f0c, 0.2, 2.1, 1, 1.3, 0.5, 1.9, 0, 0, 0.2);
  b.frame(0.3, 0, 5.4, 0, 0.35, 0.5, () => b.soft("*metal", 0x9a5a42, 0, 0.3, 0, 2.2, 2.3, 2, 0.15).box("plain", 0x18130f, 0, 1.5, 1.01, 1.9, 0.75, 0.03)); for (const z of [-4.4, -3.3, -2.2, 3.2, 5]) for (const y of [0.55, 1.95]) b.ring("plain", 0x2c2826, 1.32, y, z, 0.36, 0.14, 0, 0, E, 14, 6);
  for (const [fx, fy, fz, k] of [[0.2, 2.2, 0.6, 1.5], [-0.3, 2.3, 1.5, 1.1], [0.6, 2, -0.3, 1], [-1, 0, 2.4, 1], [-1.4, 0, -0.6, 0.8], [0.4, 2.4, 1, 1.9]]) for (let i = 0; i < 3; i++) b.lathe("!plain", [0xc83408, 0xf07a14, 0xffc850][i], [[0.001, 0], [0.42 - i * 0.12, 0.25], [0.36 - i * 0.1, 0.7], [0.15 - i * 0.04, 1.5 - i * 0.35], [0, 2.1 - i * 0.5]].map(([r, y]) => [r * k, y * k]), fx + i * 0.03, fy, fz, 8, wob(0.1), i, wob(0.16));
  // The smoke leans with the wind and can be seen from far away.
  for (let i = 0; i < 26; i++) { const y = 4.4 + i * 0.72, q = 1.7 + i * 0.2; b.card("clump", pick([0x3a3634, 0x4a4442, 0x2e2a2a]), i * 0.22 + wob(1.2), y, 0.6 + wob(1.2), q * 1.5, q * 1.3, rand() * 6, { roll: rand() * 6, up: 1 }); }
}
// Another road crosses above. On the right it has come down, and a bus hangs over the edge.
function bridge(k, m) { broad(k, m, (b) => {
  b.shade(44, 9, 0.3); const n = -k.moved(0, m)[1];
  for (const x of [-18.8, 19]) for (const z of [-2.6, 2.6]) b.lathe("concrete", PALE, [[0.9, 0], [0.75, 0.3], [0.75, 4.9], [1.3, 5.5]], x, 0, z, 12); for (const x of [-18.8, 19]) b.box("concrete", 0xd4d0c4, x, 5.4, 0, 2.6, 0.7, 8);
  const deck = (x, w, tip = 0, y = 6.1) => b.frame(x, y, 0, 0, 0, tip, () => { b.box("concrete", 0xc8c4b8, 0, 0, 0, w, 0.55, 8.4).box("asphalt", 0x8a8a90, 0, 0.55, 0, w, 0.04, 7.8); for (const z of [-4.1, 4.1]) { b.box("concrete", PALE, 0, 0.55, z, w, 0.62, 0.24); for (let i = 0; i < w / 1.6; i++) b.rod("*metal", STEEL, -w / 2 + 0.6 + i * 1.6, 1.1, z, -w / 2 + 0.6 + i * 1.6, 1.75, z, 0.035, 5); b.rod("*metal", STEEL, -w / 2, 1.72, z, w / 2, 1.72, z, 0.045, 6); } });
  deck(-24, 52); deck(17, 17, -0.27, 4.4); deck(39, 28);
  // Bars of steel where it has broken.
  for (let i = 0; i < 12; i++) b.rod("*metal", RUST, 1.8, 6.2 + (i % 2) * 0.3, -3.8 + i * 0.68, 2.8 + rand() * 1.4, 5.6 + wob(1), -3.8 + i * 0.68 + wob(0.4), 0.035, 4);
  for (const [x, z, r] of [[17.8, 5.4, 1.3], [19.6, 6.2, 0.9], [21.4, 5.2, 1.6], [18.4, -6, 1]]) b.at(x, n + z).box("concrete", 0xc0bcb0, 0, 0, 0, r * 1.5, r * 0.7, r * 1.1, 0.3, rand() * 3, 0.24);
  b.at(-1, n, E).frame(0, 6.7, 0, 0.13, 0, 0, () => { b.soft("*plain", 0xd8b040, 0, 0.35, -1.2, 2.3, 2.5, 8, 0.16).box("*plain", 0x1c242a, 0, 1.5, -1.2, 2.34, 0.85, 7.2).box("*plain", 0x2a3238, 0, 1.4, 2.82, 2, 1.1, 0.04).box("*plain", 0xe8e4d8, 0, 0.9, -1.2, 2.33, 0.16, 7.9); for (const z of [-3.8, 1.4]) both((s) => b.ring("plain", 0x26282a, s * 1.05, 0.42, z, 0.36, 0.14, 0, 0, E, 14, 6)); });
}); }

// ---------- the trading city, for everybody who comes out of the dusk there ----------
// A long front with a frame over its doors, the name of the house in light, a dome behind it.
const W = 42, H = 7.2;
function mall(b) {
  b.box("plaster", 0xe4ded0, 0, 0, -6, W, H, 12).box("*metal", 0x39454b, 0, 3.1, 0.1, W + 0.5, 0.3, 0.5).box("*metal", 0x39454b, 0, H - 0.05, 0.1, W + 0.5, 0.16, 0.5).box("!plain", 0x4ac8e8, 0, 3.16, 0.37, W, 0.08, 0.02);
  for (let i = 0; i < 14; i++) { const x = -W / 2 + (i + 0.5) * (W / 14); if (Math.abs(x) < 6.2) continue; b.box("*plain", 0x20323a, x, 0.5, 0.06, W / 14 - 0.6, 2, 0.06).box("*plain", i % 4 === 1 ? [0xb8603c, 0x3a7a80, 0xc89a40][i % 3] : 0x20323a, x, 3.9, 0.06, W / 14 - 0.12, 2.6, 0.06); }
  b.box("*metal", 0x2a3438, 0, 0, 0.5, 13, 8.8, 0.6).box("!plain", 0xffe0a8, 0, 0.1, 0.82, 9.4, 2.7, 0.03); for (let i = 0; i < 7; i++) b.box("*metal", 0x39454b, -4.8 + i * 1.6, 0.1, 0.86, 0.12, 2.8, 0.06); both((s) => b.box("plaster", 0xf0eade, s * 6.6, 0, 0.7, 0.6, 9.2, 1.2)); b.box("plaster", 0xf0eade, 0, 8.7, 0.7, 13.8, 0.6, 1.2);
  write(b, "МЕРИДИАН", { y: 4.1, z: 0.84, h: 1.6, t: 0.27, d: 0.22, hex: AMBER, each: (i) => (i === 5 ? { tilt: -0.2, y: -0.14 } : {}) });
  const steel = 0xe4e8e6; for (let i = 0; i < 9; i++) { const a = (i / 8) * P; b.rod("*metal", steel, -Math.cos(a) * 7, H + 0.2 + Math.sin(a) * 3.2, -6, -Math.cos(a) * 5, H + Math.sin(a) * 2.6, -2.4, 0.06, 5); if (i < 8) { const c = ((i + 1) / 8) * P; b.rod("*metal", steel, -Math.cos(a) * 7, H + 0.2 + Math.sin(a) * 3.2, -6, -Math.cos(c) * 7, H + 0.2 + Math.sin(c) * 3.2, -6, 0.08, 5); } }
  // Lamps and smoke of those who live up there.
  for (let i = 0; i < 13; i++) b.ball("!plain", 0xffc868, 8.6 + i * 0.9, H + 1.7 - Math.sin((i / 12) * P) * 0.5, -1, 0.09, 0.09, 0.09, 6, 4); for (const [x, c] of [[10, 0x8a9a5a], [13.6, 0x4a7a9a], [17, 0xc88a3a]]) b.face("fabric", c, [[x - 1.3, H, -1.4], [x + 1.3, H, -1.4], [x, H + 1.9, -1.4]]);
}
const own = (x, z, outline, draw) => ({ t: "own", x, z, outline, draw }), rect = (x, y, w, h) => [[x - w / 2, y], [x - w / 2, y + h], [x + w / 2, y + h], [x + w / 2, y]];
const arc = Array.from({ length: 13 }, (_, i) => { const a = (i / 12) * P; return [-Math.cos(a) * 7, H + Math.sin(a) * 3.2]; });
export const end = {
  wide: 58, at: 0, swap: true,
  list: [
    own(0, 15, [rect(0, 0, W, H), rect(0, 0, 13.8, 9.3), arc, [[8.7, H], [10, H + 1.9], [11.3, H]], [[12.3, H], [13.6, H + 1.9], [14.9, H]]], mall),
    own(-17, 5, [rect(0, 0, 0.3, 8), rect(0, 8, 2.4, 0.3)], (b) => { b.rod("*metal", STEEL, 0, 0, 0, 0, 8, 0, 0.12, 8, 0.07).box("*metal", 0x4a565c, 0, 8, 0, 2.4, 0.1, 0.2); both((s) => b.box("!plain", 0xffd49a, s, 7.94, 0, 0.6, 0.05, 0.4)); }),
    own(16, 8, [rect(0, 0, 0.3, 8), rect(0, 8, 2.4, 0.3)], (b) => { b.rod("*metal", STEEL, 0, 0, 0, 0, 8, 0, 0.12, 8, 0.07).box("*metal", 0x4a565c, 0, 8, 0, 2.4, 0.1, 0.2); }),
  ],
};

// Far away the city where nobody lives any more: towers, cranes, a mast.
function skyline({ row, rand: dice }) {
  const metres = (wide, high, draw) => (c, w, h) => { c.save(); c.translate(w / 2, h * (1 - 1.4 / high)); c.scale(w / wide, -h / high); draw(c); c.restore(); }, box = (c, x, w, y0, y1) => c.fillRect(x - w / 2, y0, w, y1 - y0);
  const tower = (c, x, w, h) => { box(c, x, w, 0, h); if (dice() < 0.4) box(c, x, w * 0.5, h, h + 1.6); if (dice() < 0.5) box(c, x + w * 0.2, 0.14, h, h + 2 + dice() * 2); c.fillStyle = "#9a9a9a"; for (let y = 1.4; y < h - 1; y += 1.3) for (let u = 0.8 - w / 2; u < w / 2 - 0.5; u += 1.15) if (dice() < 0.6) c.fillRect(x + u, y, 0.5, 0.6); c.fillStyle = "#fff"; };
  const far = (c) => { for (let x = -112; x < 112; x += 8 + dice() * 9) tower(c, x, 6 + dice() * 9, 6 + dice() ** 2 * 17); for (const x of [-46, 58]) { box(c, x, 0.5, 0, 19); c.fillRect(x - 5, 18.4, 17, 0.5); c.lineWidth = 0.12; c.beginPath(); c.moveTo(x, 20.6); c.lineTo(x + 11, 18.9); c.moveTo(x, 20.6); c.lineTo(x - 5, 18.9); c.stroke(); box(c, x, 0.4, 18.4, 20.7); } };
  // Sheds and lamp posts of the motorway before them.
  const near = (c) => { for (let x = -88; x < 88; x += 9 + dice() * 8) { if (Math.abs(x) < 13) continue; const w = 8 + dice() * 8, h = 3 + dice() * 3; box(c, x, w, 0, h); if (dice() < 0.4) box(c, x + 2, 0.7, h, h + 4 + dice() * 3); } for (let x = -80; x < 84; x += 16) { box(c, x, 0.2, 0, 9); c.fillRect(x - 1.6, 8.8, 3.2, 0.18); } };
  return [row(5, metres(236, 30, far)), row(9, metres(180, 20, near))];
}
export const city = {
  air: 0xb09aa0,
  drift: [0xd8c8b0, 0xc89a68, 0xe8e2d4, 0x9a8a78],
  sky: skyline,
  ground: { lane: ["asphalt", [0.78, 0.76, 0.78]], stones: ["gravel", [0.5, 0.48, 0.48]], field: ["asphalt", [0.62, 0.6, 0.62]], turf: [0.9, 0.84, 0.62], mix: 0.12, ruts: 0, middle: 0, edge: 5.2, tar: 6.4, tone: [0.9, 0.88, 0.9] },
  build(k) {
    const { b, put, fence, bush, length } = k;
    // Lanes: white dashes, a yellow line on both sides, cracks full of grass.
    for (let m = -6; m < length + 6; m += 5) b.at(wob(0.04), -m).mark("stripe", 0xf0f0e6, 0, 0, 0.16, 2.6, 0, 0.85, 0.04); both((s) => { for (let m = -6; m < length + 6; m += 6) b.at(s * 3.3, -m).mark("stripe", 0xe8b83c, 0, 0, 0.13, 6, 0, 0.6, 0.04); });
    for (let i = 0; i < 60; i++) { const q = 1.6 + rand() * 2; b.at(wob(7), -rand() * length).mark(i % 2 ? "crackA" : "crackB", 0xffffff, 0, 0, q, q, rand() * 6, 0.6, 0.045); } for (let i = 0; i < 26; i++) b.at(wob(6.4), -rand() * length).mark(i % 3 ? "oil" : "papers", 0xffffff, 0, 0, 1.4, 1.4, rand() * 6, 0.8, 0.046);
    // More lanes to both sides: it was the widest road of all.
    b.raw = true; for (let m = -10; m < k.road.length + 10; m += 9) for (const x of [-12, -8, 8, 12]) b.at(x + wob(0.05), -m).mark("stripe", 0xe8e8dc, 0, 0, 0.17, 3.4, 0, 0.7, 0.04); for (let i = 0; i < 120; i++) { const q = 2 + rand() * 3; b.at(wob(32), -rand() * k.road.length).mark(i % 2 ? "crackA" : "crackB", 0xffffff, 0, 0, q, q, rand() * 6, 0.6, 0.042); } b.raw = false;
    rail(b, -9.6, -4, 196, [[26, 32], [80, 94]]); rail(b, 9.6, -4, 196, [[60, 64], [80, 95], [124, 138]]);
    for (const [x, m, on, lean] of [[-8.6, 12, 1], [8.6, 26, 0], [-8.6, 40, 0], [8.6, 58, 1], [-8.6, 70, 0, 0.12], [8.6, 104, 0], [-8.6, 112, 1], [8.6, 146, 0, -0.16], [-8.6, 152, 0], [8.6, 164, 1], [-8.6, 184, 1]]) mast(b, x, m, on, lean);
    gantry(k, 20, ["ЦЕНТР", "МЕРИДИАН", "ФЕРМА"]);
    // 45 m: the jam. All of them wanted to get out of the city.
    for (const [x, m, t] of [[-5.2, 31, 0.04], [-5.4, 36.4, -0.06], [-5.1, 41.8, 0.1], [-5.6, 47.4, 0.02], [-5.2, 53, -0.12], [-5.3, 58.4, 0.05], [5.3, 34, P + 0.05], [5.1, 39.6, P - 0.1], [5.5, 45, P], [5.2, 50.6, P + 0.2], [5.4, 56.2, P - 0.04], [7.7, 37, P + 0.3], [7.8, 48, P - 0.25], [-7.8, 39, 0.3], [-7.7, 50, -0.4], [7.6, 60.5, P + 0.1]]) stuck(k, x, m, t);
    put("truck", 7.4, 66, P + 0.1, { cover: 0xb8b0a0, loot: 0 }); for (const [x, m] of [[4.5, 42.4], [-4.4, 44.4], [4.6, 53.6], [-4.5, 34], [4.4, 36.6]]) put("suitcase", x, m, rand() * 6, { hex: pick([0x7a4a30, 0x3f5a6a, 0x8a3a4a]), loot: 0 }); put("cone", 4.4, 48, 0); put("tires", -4.6, 61, 0.3); put("barrier", 4.8, 29, 0.2);
    // 87 m: the bridge that has come down.
    bridge(k, 87); put("cone", 4.2, 79, 0); put("cone", 4.5, 80.4, 0); put("barrier", 5.2, 78, -0.3); fence(-4.6, 78, -7.4, 77.4, "jersey"); fence(4.8, 96.4, 7.8, 97, "jersey"); put("rubble", 5.4, 92.4, 0.3);
    // 130 m: the tanker.
    tanker(b, 7.6, 130, 0.42); for (const [x, m, t] of [[-5.6, 121, 0.3], [-5.3, 127.4, -0.5], [5.1, 119, P + 0.6], [-7.6, 133, 0.9]]) put("car", x, m, t, { burnt: true, flat: true }); for (const [x, m, r] of [[3, 128, 5], [-2, 125, 4], [1, 133, 4.4]]) b.at(x, -m).mark("soot", 0xffffff, 0, 0, r, r, rand() * 6, 0.8, 0.045); put("barrier", -4.6, 115, 0.1); put("cone", 4.4, 113, 0);
    // Boards, one after the other, and where one has to turn off.
    board(b, -11.6, 26, 0.24, "-50%", 0xc83038, 0xfff0d0, { on: true }); board(b, 11.8, 74, -0.24, "ВЕСНА", 0x2f7a4a, 0xf8f0c8, { torn: true }); board(b, -11.8, 104, 0.24, "ТЕХНО", 0x182430, 0x4ad8ff, { on: true, band: 0x1a9ac0 }); board(b, -11.6, 150, 0.24, "ЗОЛОТО", 0x5a1420, 0xf0c050, { lean: 0.09, torn: true }); board(b, 11.8, 158, -0.24, "ИГРУШКИ", 0xf0c030, 0xc83a2a, { on: true, band: 0x3a8ad8 }); board(b, 11.8, 192, -0.24, "МЕРИДИАН", 0x20303c, 0xffb43c, { on: true, band: 0xe8a020 });
    // 172 m: the way down to the car park.
    gantry(k, 164, ["МЕРИДИАН"], 0x1f6a4a); for (const [x, m, t] of [[5.6, 170, P + 0.7], [-5.4, 174, 0.2], [-5.6, 180, -0.1], [5.4, 183, P - 0.2], [7.8, 176, P + 0.4]]) stuck(k, x, m, t); fence(4.6, 160, 7, 156, "jersey"); fence(-4.6, 186, -7.4, 188, "jersey"); for (const [x, m] of [[4.6, 178], [-4.7, 169], [4.4, 188.6]]) put("cart", x, m, rand() * 6); put("dumpster", -6.6, 164, 0.2, { hex: 0x4a7a76 }); put("busstop", 7, 193, -E, {});
    for (const [x, m] of [[-9, 18], [9.4, 40], [-9.2, 64], [9, 98], [-9, 118], [9.2, 150], [-9.2, 172], [9, 188]]) bush(x, m, { tone: pick(["olive", "gold"]), k: 0.7 + rand() * 0.4 });
    k.grass({ step: 0.3, near: ["hay", "grass"], far: ["hay", "wheat", "grass"], tones: [0xc8b08a, 0xb09878, 0xd8c49c, 0x9a8a68], tall: 0.7, middle: 14, dry: [0xb0a080, 0x948862] });
  },
};
