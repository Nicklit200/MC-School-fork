// Closed boxes with one door that stand by themselves: the booth of the guards in the depot, a goods wagon that has left its rails, a
// trailer in the wood. Each looks along +z with its long side, where its door is. Once it is open and the hero stands before it, its
// roof and its front go away, like those of every house, and one sees how somebody has lived in there.
// userData: leaf: what opens, slide: so far it goes aside instead of turning, lid: what goes away, at: where the things of the one
// inside lie, see bunk() in rooms.js. The measures are in rooms.js as well.
import * as T from "three";
import { apart, rand } from "./dice.js";
import { BOXES } from "./rooms.js";
import { picture } from "./bunk.js";

const P = Math.PI, wob = (v) => (rand() - 0.5) * v, dim = (hex, k) => new T.Color(hex).multiplyScalar(k).getHex();
const DARK = 0x3a4248, IRON = 0x6a7276, RUST = 0x9a4f2a, PLANK = 0xa8845c;
// So much of the front stays when the rest of it goes away.
const LOW = 0.5;

// ---------- the booth ----------
// An old office container: blue sheet metal with ribs, one window behind bars and boards, a lamp over its door, a pallet before it.
const BLUE = 0x56727e, WHITE = 0xe6e2d4;
function booth() {
  const { hw, hd, high, door: [dx], w, floor } = BOXES.booth, top = high - 0.12, l = dx - w / 2, r = dx + w / 2, sheet = (b, x0, x1, y0, y1, z, face = 1) => {
    if (x1 - x0 < 0.02) return;
    b.box("metal", BLUE, (x0 + x1) / 2, y0, z, x1 - x0, y1 - y0, 0.06);
    const n = Math.round((x1 - x0) / 0.2);
    for (let i = 0; i < n; i++) b.box("metal", dim(BLUE, 0.86 + rand() * 0.24), x0 + ((i + 0.5) * (x1 - x0)) / n, y0 + 0.01, z + face * 0.035, 0.1, y1 - y0 - 0.02, 0.03);
  };
  const base = (b) => {
    for (const x of [-hw + 0.4, 0, hw - 0.4]) for (const z of [-0.8, 0.8]) b.box("rock", 0x9a968e, x, 0, z, 0.5, 0.16, 0.36);
    b.box("metal", DARK, 0, 0.14, 0, hw * 2, 0.12, hd * 2).box("wood", PLANK, 0, 0.26, 0, hw * 2 - 0.14, 0.02, hd * 2 - 0.14);
    for (let i = 0; i < 9; i++) b.box("wood", dim(PLANK, 0.8 + rand() * 0.3), 0, 0.28, -hd + 0.2 + i * 0.265, hw * 2 - 0.16, 0.008, 0.24);
    // Back and sides, blue outside, pale inside.
    sheet(b, -hw, hw, 0.2, top, -hd, -1);
    b.box("*plain", 0xcfc6ae, 0, 0.28, -hd + 0.05, hw * 2 - 0.12, top - 0.3, 0.04);
    for (const s of [-1, 1]) { b.box("metal", BLUE, s * hw, 0.2, 0, 0.06, top - 0.2, hd * 2).box("*plain", 0xc4bba4, s * (hw - 0.05), 0.28, 0, 0.04, top - 0.3, hd * 2 - 0.1); for (let i = 0; i < 11; i++) b.box("metal", dim(BLUE, 0.86 + rand() * 0.24), s * (hw + 0.035), 0.22, -hd + 0.18 + i * 0.215, 0.03, top - 0.26, 0.1); }
    for (const x of [-hw, hw]) for (const z of [-hd, hd]) b.box("metal", dim(BLUE, 0.6), x, 0.14, z, 0.14, z > 0 ? LOW + 0.2 : high - 0.2, 0.14);
    // The low part of the front, the frame of the door, the pallet.
    sheet(b, -hw, l - 0.05, 0.2, LOW + 0.2, hd); sheet(b, r + 0.05, hw, 0.2, LOW + 0.2, hd);
    b.box("metal", DARK, dx, 0.26, hd, w + 0.1, 0.03, 0.12);
    for (let i = 0; i < 5; i++) b.box("wood", dim(0xc8a878, 0.85 + rand() * 0.25), dx - 0.44 + i * 0.22, 0.1, hd + 0.46, 0.18, 0.03, 0.72);
    for (const z of [0.18, 0.74]) b.box("wood", 0x9a7a54, dx, 0, hd + z, 1.06, 0.1, 0.12);
    // In there: a table with papers and a dead telephone, a shelf with folders, a calendar.
    b.box("wood", 0x8a6242, -2.1, 0.96, -0.35, 0.95, 0.05, 0.62); for (const [x, z] of [[-2.5, -0.6], [-1.7, -0.6], [-2.5, -0.1], [-1.7, -0.1]]) b.box("*metal", DARK, x, 0.28, z, 0.05, 0.68, 0.05);
    b.box("*plain", 0xf0ead8, -2.2, 1.01, -0.3, 0.3, 0.012, 0.22, 0, 0.3).box("*plain", 0xe8dfc4, -1.98, 1.01, -0.2, 0.3, 0.012, 0.22, 0, -0.5).box("*plain", 0x8a2c24, -1.86, 1.01, -0.48, 0.22, 0.09, 0.18, 0, 0.2).box("*plain", 0x6a1f1a, -1.86, 1.1, -0.48, 0.25, 0.04, 0.07, 0, 0.2);
    b.box("wood", 0x9a7048, -1.95, 1.75, -hd + 0.2, 1.1, 0.04, 0.26); for (let i = 0; i < 6; i++) b.box("*plain", [0x2f5a8a, 0x8a3a34, 0x4a7a5a][i % 3], -2.36 + i * 0.13, 1.79, -hd + 0.2, 0.1, 0.3, 0.22, 0, 0, i === 5 ? -0.25 : 0);
    b.box("*plain", 0xf0ead8, 0.2, 1.4, -hd + 0.08, 0.42, 0.56, 0.01).box("*plain", 0xb8382c, 0.2, 1.8, -hd + 0.09, 0.42, 0.16, 0.01); for (let i = 0; i < 12; i++) b.box("*plain", 0x5a5850, 0.06 + (i % 4) * 0.095, 1.48 + Math.floor(i / 4) * 0.09, -hd + 0.09, 0.05, 0.04, 0.006);
  };
  const lid = (b) => {
    const y = LOW + 0.2, x0 = -1.62, x1 = -0.34;
    // The front over that: beside the door, around the window, over both.
    sheet(b, -hw, x0 - 0.05, y, top, hd); sheet(b, x0 - 0.05, x1 + 0.05, y, 1.08, hd); sheet(b, x0 - 0.05, x1 + 0.05, 1.98, top, hd); sheet(b, x1 + 0.05, l - 0.05, y, top, hd); sheet(b, r + 0.05, hw, y, top, hd); sheet(b, l - 0.05, r + 0.05, 2.3, top, hd);
    for (const x of [l - 0.03, r + 0.03]) b.box("metal", DARK, x, 0.26, hd, 0.08, 2.06, 0.13);
    b.box("metal", DARK, dx, 2.26, hd, w + 0.14, 0.09, 0.13);
    for (const x of [-hw, hw]) b.box("metal", dim(BLUE, 0.6), x, y, hd, 0.14, top - y, 0.14);
    // Window: dark glass, bars, two boards across.
    const wx = (x0 + x1) / 2, ww = x1 - x0;
    b.box("*plain", 0x18242c, wx, 1.08, hd - 0.01, ww, 0.9, 0.03).box("metal", WHITE, wx, 1.03, hd + 0.04, ww + 0.14, 0.07, 0.08).box("metal", WHITE, wx, 1.95, hd + 0.04, ww + 0.14, 0.07, 0.08);
    for (let i = 0; i < 7; i++) b.box("*metal", IRON, x0 + 0.1 + i * 0.18, 1.08, hd + 0.07, 0.024, 0.9, 0.024);
    for (const [v, a] of [[1.2, 0.09], [1.62, -0.07]]) b.box("wood", 0xd8bc8c, wx + wob(0.1), v, hd + 0.11, ww + 0.3, 0.19, 0.04, 0, 0, a);
    // A white stripe with what is left of a red one, a lamp in a cage, a plate with a number.
    b.box("*plain", WHITE, -hw + 0.55, 1.62, hd + 0.06, 0.72, 0.26, 0.012).box("*plain", 0xb8382c, -hw + 0.55, 1.69, hd + 0.067, 0.58, 0.05, 0.008);
    b.box("*metal", DARK, dx, 2.42, hd + 0.14, 0.3, 0.05, 0.26).ball("*plain", 0xf0e0a8, dx, 2.38, hd + 0.16, 0.075).box("*plain", 0xe0b02c, 2.12, 1.5, hd + 0.06, 0.34, 0.34, 0.012).box("*plain", 0x1a1a18, 2.12, 1.58, hd + 0.067, 0.05, 0.18, 0.008);
    // The roof: ribs across, a box that once blew cold air, a tyre, rust.
    b.box("metal", dim(BLUE, 0.8), 0, top, 0, hw * 2 + 0.06, 0.08, hd * 2 + 0.06);
    for (let i = 0; i < 16; i++) b.box("metal", dim(BLUE, 0.78 + rand() * 0.2), -hw + 0.2 + i * 0.34, top + 0.07, 0, 0.16, 0.04, hd * 2 - 0.1);
    b.box("metal", 0xc8ccc8, -1.5, top + 0.1, -0.4, 0.8, 0.42, 0.6).ring("*metal", IRON, -1.5, top + 0.31, -0.08, 0.17, 0.02, P / 2).ring("plain", 0x1d1e20, 1.5, top + 0.18, -0.3, 0.27, 0.1, 0, 0, 0, 14, 6);
    for (let i = 0; i < 6; i++) b.box("*plain", RUST, -hw + 0.4 + rand() * (hw * 2 - 0.8), top + 0.115, wob(hd * 1.5), 0.2 + rand() * 0.4, 0.006, 0.14 + rand() * 0.2, 0, rand() * 3);
  };
  const leaf = (b) => { b.box("metal", 0x7f98a2, w / 2, 0, 0, w - 0.02, 1.98, 0.055).box("metal", 0x8da6b0, w / 2, 0.14, 0.03, w - 0.22, 0.74, 0.02).box("metal", 0x8da6b0, w / 2, 1.02, 0.03, w - 0.22, 0.8, 0.02).box("*metal", DARK, w - 0.12, 0.92, 0.06, 0.05, 0.2, 0.06); for (const y of [0.24, 1.6]) b.box("*metal", DARK, 0.05, y, 0.02, 0.1, 0.14, 0.07); };
  return { base, lid, leaf, hinge: [l + 0.01, 0.28, hd + 0.005], wide: 2.05, at: { bed: [-0.72, -0.72, 0], candle: [0.5, -0.86, 0.16], food: [1.05, -0.62, 0.26], bag: [1.16, 0.42, 0.24], pile: [[2.2, 0.25, -0.35], [2.12, -0.62, 0.5]] } };
}

// ---------- the goods wagon ----------
// Boards between iron posts, brown as they all are, on two bogies that have dug themselves into the ground. Its door runs on a rail.
const BROWN = 0x8a4a30, FRAME = 0x4c3a30;
function wagon() {
  const { hw, hd, high, door: [dx], w, floor } = BOXES.wagon, eave = high - 0.42, l = dx - w / 2, r = dx + w / 2;
  const planks = (b, x0, x1, y0, y1, z) => { const n = Math.max(1, Math.round((y1 - y0) / 0.2)); for (let i = 0; i < n; i++) b.box("wood", dim(0xc27a54, 0.72 + rand() * 0.34), (x0 + x1) / 2, y0 + ((i + 0.02) * (y1 - y0)) / n, z, x1 - x0, (y1 - y0) / n - 0.015, 0.055); };
  const posts = (b, xs, z, y0, y1) => { for (const x of xs) b.box("metal", FRAME, x, y0, z, 0.09, y1 - y0, 0.09); };
  const base = (b) => {
    // Bogies and wheels, half in the earth, the frame, buffers and a coupling.
    for (const x of [-2.1, 2.1]) { for (const s of [-1, 1]) for (const u of [-0.45, 0.45]) b.cyl("*metal", 0x59524c, x + u, -0.1, s * 0.86, 0.34, 0.1, 18, 0.34, P / 2).cyl("*metal", 0x8a847a, x + u, 0.0, s * 0.93, 0.1, 0.06, 10, 0.1, P / 2); b.box("metal", FRAME, x, 0.2, 0.86, 1.3, 0.16, 0.1).box("metal", FRAME, x, 0.2, -0.86, 1.3, 0.16, 0.1); }
    b.box("metal", 0x3c3632, 0, 0.36, 0, hw * 2 + 0.1, 0.2, hd * 2 - 0.1).box("wood", PLANK, 0, 0.56, 0, hw * 2 - 0.08, 0.06, hd * 2 - 0.08);
    for (let i = 0; i < 15; i++) b.box("wood", dim(PLANK, 0.75 + rand() * 0.35), -hw + 0.25 + i * 0.4, 0.62, 0, 0.36, 0.01, hd * 2 - 0.14);
    for (const s of [-1, 1]) for (const z of [-0.72, 0.72]) b.cyl("*metal", IRON, s * (hw + 0.22), 0.46, z, 0.07, 0.3, 9, 0.07, 0, 0, P / 2).cyl("*metal", 0x8a8f90, s * (hw + 0.39), 0.46, z, 0.17, 0.05, 14, 0.17, 0, 0, P / 2);
    planks(b, -hw, hw, floor, eave, -hd); posts(b, [-hw, -1.9, l - 0.05, r + 0.05, 1.95, hw], -hd - 0.03, 0.42, eave);
    for (const s of [-1, 1]) { const n = 10; for (let i = 0; i < n; i++) b.box("wood", dim(0xc27a54, 0.72 + rand() * 0.34), s * hw, floor + (i * (eave - floor)) / n, 0, 0.055, (eave - floor) / n - 0.015, hd * 2 - 0.04); b.bar("metal", FRAME, s * (hw + 0.04), floor, -hd + 0.1, s * (hw + 0.04), eave, hd - 0.1, 0.05, 0.08); }
    planks(b, -hw, l - 0.06, floor, floor + LOW, hd); planks(b, r + 0.06, hw, floor, floor + LOW, hd);
    posts(b, [-hw, -1.9, l - 0.05, r + 0.05, 1.95, hw], hd + 0.03, 0.42, floor + LOW);
    // An iron step hangs under the door, and two sleepers lie before it.
    for (const x of [-0.5, 0.5]) b.box("*metal", IRON, dx + x, 0.26, hd + 0.16, 0.04, 0.34, 0.04); b.box("*metal", IRON, dx, 0.24, hd + 0.18, 1.06, 0.04, 0.22);
    b.box("wood", 0x7a6248, dx + 0.1, 0, hd + 0.62, 1.7, 0.13, 0.24, 0, 0.06).box("wood", 0x6a543e, dx - 0.2, 0, hd + 0.34, 1.5, 0.12, 0.22, 0, -0.05);
    // What it carried: sacks and a few crates at the far end.
    for (const [x, z, y] of [[2.55, -0.85, 0], [2.6, -0.2, 0], [2.5, -0.6, 0.26]]) b.soft("canvas", 0xc8b080, x, floor + y, z, 0.62, 0.27, 0.46, 0.1, 0, wob(0.6));
    b.box("wood", 0xb48a5c, -2.55, floor, -0.8, 0.7, 0.6, 0.62).box("wood", 0xd0a878, -2.55, floor + 0.5, -0.8, 0.74, 0.08, 0.66);
  };
  const lid = (b) => {
    const y = floor + LOW;
    planks(b, -hw, l - 0.06, y, eave, hd); planks(b, r + 0.06, hw, y, eave, hd); posts(b, [-hw, -1.9, l - 0.05, r + 0.05, 1.95, hw], hd + 0.03, y, eave);
    b.bar("metal", FRAME, -hw + 0.1, y, hd + 0.045, -1.95, eave, hd + 0.045, 0.05, 0.08).bar("metal", FRAME, hw - 0.1, y, hd + 0.045, 2, eave, hd + 0.045, 0.05, 0.08);
    // The rail on which the door hangs, a hatch under the roof, white numbers.
    b.box("metal", DARK, 0.9, eave - 0.1, hd + 0.1, 4, 0.09, 0.07).box("*plain", 0x1a1412, -2.5, 2.05, hd + 0.035, 0.7, 0.34, 0.02);
    for (let i = 0; i < 4; i++) b.box("metal", IRON, -2.5, 2.09 + i * 0.08, hd + 0.05, 0.68, 0.045, 0.02, 0.5);
    for (let i = 0; i < 7; i++) b.box("*plain", WHITE, -2.78 + i * 0.12, 1.42, hd + 0.034, [0.07, 0.03, 0.07][i % 3], 0.17, 0.006); b.box("*plain", WHITE, -2.42, 1.3, hd + 0.034, 0.8, 0.03, 0.006);
    // The roof: a low arch of sheets.
    const n = 8, R = (i) => { const a = -1 + (2 * i) / n; return [a * (hd + 0.14), eave + 0.4 * (1 - a * a)]; };
    for (let i = 0; i < n; i++) { const [z0, y0] = R(i), [z1, y1] = R(i + 1), long = Math.hypot(z1 - z0, y1 - y0); b.box("metal", dim(0x8a8378, 0.8 + rand() * 0.25), 0, (y0 + y1) / 2 - 0.02, (z0 + z1) / 2, hw * 2 + 0.22, 0.05, long + 0.02, -Math.atan2(y1 - y0, z1 - z0)); }
    for (const s of [-1, 1]) for (let i = 0; i < n; i++) { const [z0, y0] = R(i), [z1] = R(i + 1); b.box("wood", dim(0xc27a54, 0.7 + rand() * 0.2), s * hw, eave - 0.04, (z0 + z1) / 2, 0.05, Math.max(0.05, Math.min(y0, R(i + 1)[1]) - eave + 0.04), z1 - z0); }
    b.cyl("metal", 0x7a746a, -1.4, eave + 0.36, 0, 0.13, 0.22, 10).cyl("metal", 0x7a746a, 1.6, eave + 0.36, 0, 0.13, 0.22, 10);
  };
  const leaf = (b) => {
    const tall = eave - floor - 0.12;
    for (let i = 0; i < 9; i++) b.box("wood", dim(0xb86e48, 0.75 + rand() * 0.3), w / 2, 0.02 + (i * tall) / 9, 0, w, tall / 9 - 0.012, 0.05);
    for (const x of [0.05, w / 2, w - 0.05]) b.box("metal", FRAME, x, 0, 0.045, 0.08, tall + 0.04, 0.04);
    b.bar("metal", FRAME, 0.08, 0.08, 0.05, w / 2, tall, 0.05, 0.04, 0.07).bar("metal", FRAME, w - 0.08, 0.08, 0.05, w / 2, tall, 0.05, 0.04, 0.07).box("*metal", IRON, 0.14, 0.86, 0.1, 0.07, 0.34, 0.06);
    for (const x of [0.2, w - 0.2]) b.cyl("*metal", IRON, x, tall + 0.02, 0.02, 0.07, 0.05, 10, 0.07, P / 2);
  };
  return { base, lid, leaf, hinge: [l, floor + 0.02, hd + 0.07], slide: w - 0.12, at: { bed: [-1.45, -0.82, 0], candle: [-0.3, -0.98, 0.16], food: [0.25, -0.72, 0.26], bag: [-0.35, 0.55, 0.24], pile: [[1.5, 0.55, -0.4], [1.5, -0.35, 0.3]] } };
}

// ---------- the trailer ----------
// Round at its edges, cream with a red stripe, moss on its roof. One tyre is flat, and its drawbar lies on a stone.
const CREAM = 0xe8dfc6, RED = 0xb0402e;
function trailer() {
  const { hw, hd, high, door: [dx], w, floor } = BOXES.trailer, l = dx - w / 2, r = dx + w / 2, top = high - 0.16, wall = (b, x0, x1, y0, y1, z, hex = CREAM) => { if (x1 - x0 > 0.02 && y1 - y0 > 0.02) b.box("metal", hex, (x0 + x1) / 2, y0, z, x1 - x0, y1 - y0, 0.05); };
  // One side of it, with the red stripe in it, from height to height.
  const side = (b, x0, x1, y0, y1, z) => { for (const [a, c, hex] of [[0, 0.88, CREAM], [0.88, 1.08, RED], [1.08, 9, CREAM]]) wall(b, x0, x1, Math.max(y0, a), Math.min(y1, c), z, hex); };
  const base = (b) => {
    b.box("metal", DARK, 0, 0.2, 0, hw * 2 - 0.2, 0.12, hd * 2 - 0.16).box("wood", PLANK, 0, 0.3, 0, hw * 2 - 0.12, 0.03, hd * 2 - 0.1).box("*plain", 0x9a8a68, 0, 0.332, 0, hw * 2 - 0.14, 0.006, hd * 2 - 0.12);
    for (const s of [-1, 1]) b.cyl("plain", 0x1e1f21, -0.35, s > 0 ? -0.04 : 0, s * (hd - 0.06), s > 0 ? 0.24 : 0.28, 0.16, 16, s > 0 ? 0.24 : 0.28, P / 2).cyl("*metal", 0xb4b8b4, -0.35, s > 0 ? 0.07 : 0.11, s * (hd + 0.02), 0.13, 0.04, 12, 0.13, P / 2);
    // The drawbar on its stone, a gas bottle, jacks at the corners.
    b.bar("*metal", IRON, hw - 0.1, 0.26, -0.5, hw + 0.9, 0.24, 0, 0.07, 0.09).bar("*metal", IRON, hw - 0.1, 0.26, 0.5, hw + 0.9, 0.24, 0, 0.07, 0.09).ball("*metal", 0x8a8f90, hw + 0.95, 0.27, 0, 0.09).box("rock", 0x8f8a84, hw + 0.8, 0, 0, 0.42, 0.18, 0.36).cyl("*plain", 0xc23a2c, hw + 0.24, 0.24, 0, 0.14, 0.46, 12, 0.13).cyl("*metal", IRON, hw + 0.24, 0.7, 0, 0.04, 0.08, 8);
    for (const x of [-hw + 0.3, hw - 0.3]) for (const z of [-0.8, 0.8]) b.box("*metal", IRON, x, 0, z, 0.06, 0.24, 0.06).box("wood", 0x9a7a54, x, 0, z, 0.24, 0.05, 0.24);
    side(b, -hw + 0.12, hw - 0.12, 0.24, top, -hd); b.box("*plain", 0xd8cdb0, 0, 0.34, -hd + 0.04, hw * 2 - 0.3, top - 0.4, 0.02);
    for (const s of [-1, 1]) { for (const [a, c, hex] of [[0.24, 0.88, CREAM], [0.88, 1.08, RED], [1.08, top, CREAM]]) b.box("metal", hex, s * hw, a, 0, 0.05, c - a, hd * 2 - 0.24); for (const z of [-1, 1]) for (const [a, c, hex] of [[0.24, 0.88, CREAM], [0.88, 1.08, RED], [1.08, top, CREAM]]) if (z < 0 || c <= 0.89) b.cyl("metal", hex, s * (hw - 0.12), a, z * (hd - 0.12), 0.145, z > 0 ? Math.min(c, 0.84) - a : c - a, 12); }
    side(b, -hw + 0.12, l - 0.04, 0.24, 0.84, hd); side(b, r + 0.04, hw - 0.12, 0.24, 0.84, hd);
    // A step of bricks. In there: a bench with a table, a small stove.
    b.box("brick", 0xc8a090, dx, 0, hd + 0.26, 0.7, 0.15, 0.34);
    b.box("wood", 0x9a7048, 1.75, 0.34, -0.55, 0.66, 0.46, 0.8).soft("canvas", 0x8a5a3a, 1.75, 0.8, -0.55, 0.64, 0.1, 0.78, 0.04).box("*metal", 0xd8dcd8, -1.9, 0.34, 0.5, 0.42, 0.62, 0.5).box("plain", 0x24282a, -1.9, 0.96, 0.5, 0.36, 0.02, 0.44);
  };
  const lid = (b) => {
    const y = 0.84, x0 = -1.62, x1 = -0.42;
    side(b, -hw + 0.12, x0 - 0.03, y, top, hd); side(b, x0 - 0.03, x1 + 0.03, y, 1.16, hd); side(b, x0 - 0.03, x1 + 0.03, 1.86, top, hd); side(b, x1 + 0.03, l - 0.04, y, top, hd); side(b, r + 0.04, hw - 0.12, y, top, hd); side(b, l - 0.04, r + 0.04, 2.06, top, hd);
    for (const s of [-1, 1]) for (const [a, c, hex] of [[y, 0.88, CREAM], [0.88, 1.08, RED], [1.08, top, CREAM]]) b.cyl("metal", hex, s * (hw - 0.12), a, hd - 0.12, 0.145, c - a, 12);
    // The window with a curtain that somebody has nailed shut from inside, and the frame of the door.
    const wx = (x0 + x1) / 2;
    b.box("*plain", 0x22303a, wx, 1.16, hd, x1 - x0, 0.7, 0.03).box("canvas", 0x8a6a5a, wx - 0.05, 1.2, hd + 0.018, x1 - x0 - 0.2, 0.62, 0.006); for (const v of [1.13, 1.86]) b.box("*metal", 0xb8bcb8, wx, v, hd + 0.03, x1 - x0 + 0.1, 0.05, 0.05); for (const x of [x0, x1]) b.box("*metal", 0xb8bcb8, x, 1.13, hd + 0.03, 0.05, 0.76, 0.05);
    for (const x of [l - 0.02, r + 0.02]) b.box("*metal", 0xb8bcb8, x, 0.3, hd + 0.01, 0.05, 1.78, 0.08); b.box("*metal", 0xb8bcb8, dx, 2.06, hd + 0.01, w + 0.1, 0.05, 0.08);
    // The roof, rounded, with a hatch and moss and leaves on it.
    b.soft("metal", CREAM, 0, top - 0.06, 0, hw * 2 + 0.02, 0.24, hd * 2 + 0.04, 0.12).box("*plain", 0xc8d0cc, 0.3, top + 0.17, -0.1, 0.62, 0.09, 0.6).box("*metal", 0x8a8f8c, 0.3, top + 0.16, -0.1, 0.68, 0.04, 0.66);
    for (let i = 0; i < 9; i++) b.ball("plain", [0x5a6a34, 0x6f7a3c, 0x8a6a34][i % 3], wob(hw * 1.7), top + 0.175, wob(hd * 1.5), 0.1 + rand() * 0.16, 0.022, 0.08 + rand() * 0.12, 7, 4);
  };
  const leaf = (b) => { b.box("metal", CREAM, w / 2, 0, 0, w - 0.02, 1.7, 0.045).box("metal", RED, w / 2, 0.52, 0.004, w - 0.02, 0.2, 0.045).box("*plain", 0x26343c, w / 2, 1.06, 0.018, w - 0.36, 0.46, 0.02).box("*metal", 0xb8bcb8, w / 2, 1.03, 0.026, w - 0.28, 0.03, 0.02).box("*metal", 0xb8bcb8, w / 2, 1.52, 0.026, w - 0.28, 0.03, 0.02).box("*metal", DARK, w - 0.1, 0.82, 0.05, 0.05, 0.13, 0.05); };
  return { base, lid, leaf, hinge: [l + 0.01, floor + 0.01, hd + 0.01], wide: 2.2, at: { bed: [-0.75, -0.55, 0], candle: [0.4, -0.74, 0.16], food: [0.94, -0.62, 0.26], bag: [0.62, 0.3, 0.24], pile: [[-1.42, 0.42, 0.6]] } };
}

const SHAPES = { booth, wagon, trailer };
export function boothOf(t) {
  const g = new T.Group(), { base, lid, leaf, hinge, slide = 0, wide = 2, at } = SHAPES[t](), door = new T.Group();
  apart({ booth: 8101, wagon: 8202, trailer: 8303 }[t], () => {
    g.add(picture(base, 3));
    const top = picture(lid, 5);
    // It fades: so it has materials of its own.
    top.traverse((m) => { if (m.isMesh) m.material = Object.assign(m.material.clone(), { transparent: true }); });
    door.add(picture(leaf, 7));
    door.position.set(...hinge);
    g.add(top, door);
    Object.assign(g.userData, { lid: top, leaf: door, slide, wide, at, floor: BOXES[t].floor, hinge });
  });
  return g;
}
