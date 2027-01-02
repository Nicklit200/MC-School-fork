// The old airfield: wide and open, the opposite of the bunker and of the trading city. One sees far, and one is seen from far. A
// runway of concrete goes through the whole of it from one border to the other, before the buildings lies the apron, and between
// the two and beside them the ground is so soft that nothing heavy gets out of it again. It is the place where the car may run.
// In the north: the store of petrol, two hangars, the terminal. At the end of the apron the tower: four small floors and a room of
// glass. In the south, in the grass, what has come down here. How the planes look is told by planes.js, everything else by apron.js,
// what works by current by works12.js, the rules of the place are in flight.js.
import { rand } from "./dice.js";
import { kit } from "./props.js";
import { CASEMATE } from "./casemate.js";
import { hospital } from "./hospital.js";
import { town } from "./town.js";
import { PLAZA } from "./plaza.js";
import { WARES } from "./wares.js";
import { APRON } from "./apron.js";
import { HULL, PLANES, breach, fin, hull, skin, snout, wing, WHITE, TEAL } from "./planes.js";
import { write } from "./letters.js";
import { APRON12, EDGE12, ROAD, RUNWAY, TAXI, firm } from "./flight.js";

const P = Math.PI, E = P / 2, { sin, cos, round, min, max, abs } = Math, { pick, wob } = kit;
const at = (x, z, l = 0) => ({ x, z, l });
// Where the houses begin, seen from the middle of the place.
export const TOWER12 = [-29.8, -15.4], DEN12 = [-20.6, -33], SHOP12 = [-5, -33], TERM12 = [9.6, -33], FIRE12 = [-33.2, 12.6], NOSE12 = [-10.4, 14.6], TAIL12 = [4.6, 18.4];
// Everything somebody has to find. l: the storey.
const T4 = 4;
export const SPOTS12 = {
  gate: at(-17.5, 31.6), gen: at(-21.6, -8.6), pump: at(-29.2, -22.2), door: at(-24.4, -12.6), howler: at(TOWER12[0] + 3, TOWER12[1] + 3, 2), radio: at(TOWER12[0] + 2.9, TOWER12[1] + 1.15, 1), lights: at(TOWER12[0] + 2.7, TOWER12[1] + 1.25, T4), top: at(TOWER12[0] + 3, TOWER12[1] + 3, T4),
  den: at(DEN12[0] + 7, DEN12[1] + 8.4), tug: at(-13.6, -16.4), field: at(-4, -12.6), plan: at(SHOP12[0] + 11.42, SHOP12[1] + 1.6), shop: at(SHOP12[0] + 4.8, SHOP12[1] + 13), belt: at(TERM12[0] + 18.4, TERM12[1] + 11.6),
};

// ---------- doors and rooms ----------
const room = (name, r, floor, wall, o = {}) => ({ name, r, floor, wall, skirt: 0, ...o });
const door = (u, w = 1.2, o = {}) => ["door", u, w, { leaf: "metal", metal: true, hex: 0x7a868a, mat: 0, step: 0, ...o }], glass = (u, w = 2.4) => ["door", u, w, { leaf: "glass", metal: true, hex: 0xc8d2d4, mat: 0 }], pane = (u, w, o = {}) => ["shop", u, w, { metal: true, top: 2.5, ...o }], high = (u, w = 2) => ["high", u, w, { metal: true, bars: 3 }], arch = (u, w, o = {}) => ["arch", u, w, { metal: true, top: 2.5, ...o }];
const RAW = ["concrete", 0xb4b4ac], PALE = ["plaster", 0xe4e2d8];

// ---------- the tower ----------
const LOOK = ["window", "window"];
const storey = (name, floor, wall, o, inside) => ({ high: 2.6, rooms: [room(name, [0, 0, 5.4, 5.4], floor, wall)], h: { 0: [[LOOK[0], 2.7, 1.5, { metal: true }]], 5.4: [[LOOK[1], 2.7, 1.5, { metal: true }]] }, v: { 0: [["high", 3.4, 1.4, { metal: true }]], 5.4: [["high", 3.6, 1.4, { metal: true }]] }, inside, ...o });
const up = (from, u, v, go) => ({ from, at: [u, v], go, run: 3.1, look: "metal", hex: 0x8a9498 });
// What it looks like from the field: rings of red and white under the glass, a gallery, a red lamp on top.
function crown(b, w, d) {
  const H = 2.6, F = 2.7, base = H + F * 3, y1 = base + 2.55;
  for (let i = 0; i < 3; i++) { const y = H + i * F; b.box("plaster", i % 2 ? 0xe8e4d8 : 0xc2503c, 0, y, 0, w * 2 + 0.06, F, d * 2 + 0.06).box("concrete", 0xb8b2a8, 0, y + F - 0.14, 0, w * 2 + 0.2, 0.14, d * 2 + 0.2); for (const [x, z, t] of [[0, d + 0.03, 0], [w + 0.03, -0.4, E]]) b.frame(x, y + 0.8, z, 0, t, 0, () => { b.box("*plain", 0x1c2a32, 0, 0, 0, 1.4, 1.2, 0.04).box("*metal", 0xd8dcd6, 0, -0.05, 0.03, 1.6, 0.07, 0.1).box("*metal", 0xd8dcd6, 0, 0, 0.03, 0.06, 1.2, 0.05); }); }
  // The room of glass leans outwards, so that nothing is mirrored in it.
  b.box("concrete", 0xb8b2a8, 0, base - 0.1, 0, w * 2 + 1.5, 0.16, d * 2 + 1.5); for (const [x, z, l, t] of [[0, d + 0.72, w * 2 + 1.5, 0], [0, -d - 0.72, w * 2 + 1.5, 0], [w + 0.72, 0, d * 2 + 1.5, E], [-w - 0.72, 0, d * 2 + 1.5, E]]) b.frame(x, base, z, 0, t, 0, () => { b.bar("*metal", 0xd8dcd6, -l / 2, 0.95, 0, l / 2, 0.95, 0, 0.05).bar("*metal", 0xd8dcd6, -l / 2, 0.5, 0, l / 2, 0.5, 0, 0.03); for (let i = 0; i < 8; i++) b.box("*metal", 0xd8dcd6, -l / 2 + (i * l) / 7, 0, 0, 0.04, 0.95, 0.04); });
  for (const [t, l, q] of [[0, w, d], [E, d, w], [P, w, d], [-E, d, w]]) b.frame(0, base, 0, 0, t, 0, () => { b.box("*metal", 0x39454b, 0, 0, q - 0.02, l * 2, 0.7, 0.1); b.face("*plain", 0x2c4a54, [[-l, 0.7, q], [l, 0.7, q], [l + 0.42, 2.4, q + 0.42], [-l - 0.42, 2.4, q + 0.42]], 0, 1); for (let i = 0; i <= 4; i++) { const u = -1 + i / 2; b.bar("*metal", 0xd8dcd6, u * l, 0.7, q + 0.01, u * (l + 0.42), 2.42, q + 0.43, 0.07, 0.06); } });
  b.box("*metal", 0xc2503c, 0, y1 - 0.18, 0, w * 2 + 1.3, 0.3, d * 2 + 1.3).box("*metal", 0xe8e4d8, 0, y1 + 0.12, 0, w * 2 + 0.9, 0.12, d * 2 + 0.9); b.rod("*metal", 0xd8dcd6, 0.4, y1 + 0.2, -0.4, 0.4, y1 + 3.4, -0.4, 0.05, 6, 0.02).rod("*metal", 0xd8dcd6, -1.2, y1 + 0.2, 0.6, -1.2, y1 + 1.9, 0.6, 0.03, 5).lathe("*metal", 0xe8e4d8, [[0.05, 0], [0.42, 0.24], [0.4, 0.26], [0, 0.08]], 1.3, y1 + 0.5, 0.8, 12, 0.7, 0.5); for (const [x, z] of [[2, 2], [-2, -2]]) b.rod("*metal", 0xb8c0c2, x, y1 + 0.2, z, x, y1 + 1.4, z, 0.025, 5);
  return y1 + 3.4;
}

// ---------- the hangars ----------
// A roof like half a barrel, ribs over it, a number over the gate.
function barrel(b, w, d, H, no, hex) {
  const r = 2.3, n = 14;
  b.frame(0, 0, 0, 0, E, 0, () => { skin(b, "sheet", (a) => (abs(a) > 1.2 ? 0x6a7a78 : hex), [{ x: -d - 0.25, y: H, r, w: w + 0.2 }, { x: d + 0.25, y: H, r, w: w + 0.2 }], -E, E, n); for (let x = -d + 0.4; x < d; x += 2.3) for (let k = 0; k < n; k++) { const s = E - (P * k) / n, t = s - P / n; b.bar("*metal", 0x5a6a68, x, H + cos(s) * r * 1.01, sin(s) * (w + 0.22), x, H + cos(t) * r * 1.01, sin(t) * (w + 0.22), 0.12, 0.06); } });
  for (const s of [-1, 1]) { const pts = Array.from({ length: n + 1 }, (_, i) => { const a = E - (P * i) / n; return [sin(a) * w * s, H + cos(a) * r, s * d]; }); b.face("sheet", 0xa8b0a8, pts, 0, 1); }
  b.box("*metal", 0x39454b, 0, H - 0.1, d + 0.1, w * 2, 0.16, 0.2); write(b, no, { y: H + 0.5, z: d + 0.06, h: 1.15, t: 0.22, d: 0.05, m: "*plain", hex: 0xe8b83a }); for (const x of [-w * 0.55, w * 0.55]) b.box("*metal", 0x3a4246, x, H + 0.32, d + 0.2, 0.4, 0.14, 0.3).box("*plain", 0xf0e8c8, x, H + 0.29, d + 0.24, 0.3, 0.03, 0.2);
  // Lamps under its belly, moss where the rain stands.
  for (let i = 0; i < 5; i++) b.frame(wob(w), H + r * 0.86, wob(d * 1.4), 0, 0, 0, () => b.mark("moss", 0xffffff, 0, 0, 1.6, 1.4, rand() * 6, 0.6, 0.12));
  return r + 0.2;
}

// ---------- the terminal ----------
const TERMINAL = {
  rooms: [
    room("Зал ожидания", [0, 4.6, 14, 13.4], ["terrazzo", 0xdcdccf], PALE), room("Выдача багажа", [14, 5.8, 23.5, 13.4], ["tile", 0xc8d4d4], ["tile", 0xdce8e6]), room("Буфет", [0, 0, 5.4, 4.6], ["checker", 0xe8d0b0], ["plaster", 0xd8a878]), room("Досмотр", [5.4, 0, 10, 4.6], ["concrete", 0xb0b0a8], ["tile", 0xd0dcdc]),
    room("Зал для важных гостей", [10, 0, 14, 4.6], ["herring", 0xa87850], ["damask", 0x7a3a40]), room("Бюро находок", [14, 0, 19, 5.8], ["concrete", 0xa09c92], ["sheet", 0xa8b0a8]), room("Комната пилотов", [19, 0, 23.5, 5.8], ["floor", 0xb08a64], ["stripes", 0xa8bcc8]),
  ],
  h: { 0: [high(2.6, 2), high(7.6, 2), high(12, 1.6), high(16.6, 2), high(21.4, 2)], 4.6: [arch(1.9, 2), arch(8.7, 1.6), door(12, 1.2, { lock: "bar", leaf: "wood", hex: 0x7a4a34 })], 5.8: [door(16.4, 1.4, { lock: "saw" }), door(21, 1.2, { lock: "bar", hex: 0x3a5a7a })], 13.4: [pane(1.7, 2.8), ["door", 4.6, 2.4, { leaf: "glass", metal: true, hex: 0xc8d2d4, mat: 0 }], pane(7.4, 2.6), glass(10.2), pane(12.7, 2), pane(15.6, 2.4), ["gate", 19.4, 3.2, { roll: true, metal: true, top: 2.6 }], pane(22.3, 1.6)] },
  v: { 0: [high(2.4), pane(8.8, 5)], 5.4: [arch(2.6, 1.8)], 14: [arch(9.6, 3.4)], 23.5: [high(2.8), pane(9.6, 4)] },
};
function hall(W, p, f) {
  const tube = (x, z, t, o) => p("tube", x, z, t, { y: 2.8, hex: 0xeef4ff, ...o });
  // Whoever has missed his flight looks up at the table for ever.
  p("flapboard", 5.35, 4.6, 0, { w: 4.5 });
  for (const [x, z, t = 0] of [[2.35, 7.8], [6.27, 7.8], [2.35, 10.2, P], [6.27, 10.2, P], [5.35, 5.04], [7.72, 12.94, P]]) p("seats", x, z, t, { n: 5, hex: x > 5 && x < 7 ? 0xc87a2c : 0x2f6a7a }); p("ficus", 0.38, 12.98, 0); p("ficus", 13.66, 4.95, 0); p("trash", 12.5, 12.96, 0); p("stander8", 11.84, 12.96, 0.05); p("vending", 0.6, 6.25, E, { hex: 0x2f6ea0 }); p("vending", 0.6, 7.3, E, { hex: 0xb03a30 });
  for (const [x, z, t, h] of [[3.84, 7.8, E + 0.06, 0x7a4a30], [6.12, 13.02, 0.06, 0x3f5a6a], [13.62, 7.1, 1.5, 0x8a3a4a], [3.3, 10.76, -0.08, 0xc8a04a], [11.3, 10.66, 0.06, 0x4a6a4a]]) p("suitcase", x, z, t, { loot: "case12", hex: h }); p("mess", 5, 6.4, 0, { n: 6, r: 1.1 }); p("mess", 10.4, 11.8, 0, { n: 6 }); p("blood", 7.4, 6.6, 1.2, { art: "smear", w: 0.9, d: 3 }); p("blood", 3, 11.4, 0, { w: 1.5 }); p("info8", 11.3, 9, -E, {});
  for (const [x, z, t] of [[3, 6.6, 0], [10.6, 6.6, 0], [3, 11.4, 0], [10.6, 11.4, 0]]) tube(x, z, t, { power: 20 });
  // The café: cups still stand there.
  p("eatery", 1.73, 0.56, 0, { w: 3, text: "БУФЕТ", loot: "canteen", title: "Стойка буфета" }); p("fridge", 4.9, 0.5, 0, { hex: 0xb8d0c8 }); p("round", 0.64, 2.6, 0, { set: true }); p("chair", 1.32, 2.6, -E, { pad: 0xc87a2c }); p("chair", 0.36, 3.26, 2.85, { pad: 0xc87a2c }); p("round", 4.76, 3.96, 0, { set: true, loot: 0 }); p("chair", 4.1, 4.22, E + 0.3, { pad: 0xc87a2c }); p("mess", 2.8, 1.8, 0, { n: 4 }); tube(2.6, 2.2, 0, { hex: 0xffd8a0 });
  // Where one took off one's shoes.
  p("frame12", 8.7, 4.52, 0, {}); p("scanner12", 7.2, 3.16, 0, {}); p("files", 5.84, 0.42, E, { n: 1 }); p("lockers", 9.27, 0.4, 0, { n: 3, loot: "police", title: "Шкаф охраны" }); p("mess", 7.2, 2.6, 0, { n: 5, r: 0.8 }); tube(7.6, 2.4, 0);
  // Behind boards sat those who did not have to wait.
  p("sofa", 10.62, 3.46, E, { hex: 0x3a2a4a }); p("coffee", 12.34, 3, E, {}); p("rug", 12, 2.8, 0, { w: 2.8, d: 2.6, hex: 0xc8a050 }); p("armchair", 10.62, 1.97, E, { hex: 0x3a2a4a }); p("bookshelf", 11.42, 0.32, 0, { w: 1.6, hex: 0x5a3424 }); p("bar12", 13.06, 0.38, 0, {}); p("ficus", 10.35, 0.33, 0); p("picture", 14, 2.6, -E, { art: "travel", w: 0.8, h: 1, frame: 0xc8a050 }); tube(12, 2.4, 0, { hex: 0xffcf98, power: 14 });
  // What nobody has fetched: behind a grille, up to the ceiling.
  p("lostcases", 15.3, 0.4, 0, { w: 2.3, loot: "lost12", title: "Полка с багажом" }); p("lostcases", 17.7, 0.4, 0, { w: 2.3, loot: "lost12", title: "Полка с багажом" }); p("lostcases", 14.35, 3.4, E, { loot: "lost12", title: "Полка с багажом" }); p("lostcases", 18.58, 2.93, -E, { loot: "lost12", title: "Полка с багажом" }); p("safe", 18.5, 5.39, -E, { loot: "safe12" }); p("desk", 16.4, 3, 0, { lamp: true, pc: 0 }); tube(16.4, 2.6, 0);
  // The room of those who flew.
  p("lockers", 20.6, 0.36, 0, { n: 5, hex: 0x3a5a7a, loot: "locker", title: "Шкафчик пилота", sure: { flightjacket: 1 }, once: "jacket12" }); p("sofa", 22.9, 3, -E, { hex: 0x5a6a4a }); p("table", 20.77, 3.44, 0, { w: 1.4, d: 0.9, set: true }); p("chair", 21.05, 2.72, 0); p("chair", 20.5, 4.12, P); p("board", 19, 3.2, E, {}); p("desk", 22.6, 5.36, P, { lamp: true, on: true }); p("ficus", 19.34, 0.7, 0); tube(21.2, 2.6, 0, { hex: 0xffe8c0 });
  // The belt, a trolley that never got further, a lamp that turns when it runs.
  p("belt12", 18.4, 9.4, 0, { l: 4.4, r: 1.25 }); p("trolleys", 23.02, 7.75, 0, { n: 4, d: 1.8 }); p("trolley8", 15.55, 12.71, 0.6, { full: true }); p("seats", 23, 11.27, -E, { n: 4, hex: 0x2f6a7a }); p("mess", 21.2, 12.2, 0, { n: 5 }); p("suitcase", 14.51, 6.3, 1.1, { loot: "case12", hex: 0x4a6a4a }); p("poster12", 23.5, 7.4, -E, {}); for (const [x, z] of [[16.4, 8.4], [20.6, 8.4], [18.4, 11.8]]) tube(x, z, 0, { power: 18 });
  // ---------- who is still here ----------
  const TABLE = [TERM12[0] + 5.4, TERM12[1] + 4.6], look = (list) => list.forEach(([k, x, z], i) => f(k, x, z, { v: (i * 3 + 1) % 5, gaze: [TABLE[0] + (TERM12[0] + x - TABLE[0]) * 0.5, TABLE[1]] }));
  look([["passenger", 4.4, 6.2], ["passenger", 5.6, 6.7], ["passenger", 6.8, 6.1], ["passenger", 8.1, 6.6], ["passenger", 9.4, 6.2], ["passenger", 7.4, 6.9], ["passenger", 3, 6.9], ["passenger", 10.9, 6.5]]);
  for (const [k, x, z, o] of [["passenger", 4, 9], ["bloater", 8.8, 9], ["passenger", 8.4, 11.2], ["passenger", 2.4, 12], ["passenger", 10.4, 12], ["passenger", 2.8, 2.4], ["passenger", 4, 1.6], ["cop", 7.4, 1.4], ["riot", 8.2, 3.9], ["loader", 16, 11.4], ["loader", 21.6, 9.6], ["passenger", 14.7, 6.8], ["passenger", 19.6, 11.8], ["passenger", 22, 6.8], ["heavy", 17, 4.2], ["passenger", 20.4, 2.2], ["passenger", 21.8, 4]]) f(k, x, z, o);
}
function front(b, w, d, H) {
  // A flat roof that reaches far over the doors, and the name of the field in letters as high as a man.
  b.box("concrete", 0xc8c4b8, 0, H, 0, w * 2 + 0.4, 0.2, d * 2 + 0.4).face("gravel", 0xb0aca0, [[-w, H + 0.21, d], [w, H + 0.21, d], [w, H + 0.21, -d], [-w, H + 0.21, -d]], 0, 2).box("*metal", 0x1f5f66, 0, H - 0.05, d + 0.9, w * 2 + 0.6, 0.42, 0.16).box("concrete", 0xd8d4c8, 0, H + 0.02, d + 0.5, w * 2 + 0.4, 0.2, 1); for (const [x, z, l, t] of [[0, -d, w * 2, 0], [w, 0, d * 2, E], [-w, 0, d * 2, E]]) b.frame(x, H + 0.2, z, 0, t, 0, () => b.box("plaster", 0xe4e0d4, 0, 0, 0, l + 0.3, 0.34, 0.24)); b.box("plaster", 0xe4e0d4, 0, H + 0.2, d, w * 2 + 0.3, 0.34, 0.24);
  write(b, "СЕВЕРНЫЙ", { x: -2.4, y: H + 0.62, z: d - 0.1, h: 1.25, t: 0.22, d: 0.18, m: "*plain", hex: 0xd8dcd6, each: (i) => (i === 2 ? { tilt: 0.16, y: -0.1 } : {}) }); b.box("*metal", 0x5a6468, -2.4, H + 0.5, d - 0.2, 12, 0.08, 0.08); for (let i = 0; i < 9; i++) b.bar("*metal", 0x5a6468, -8.2 + i * 1.45, H + 0.2, d - 1, -8.2 + i * 1.45, H + 1.7, d - 0.24, 0.05);
  for (const [x, z] of [[-8, -2], [3, -3], [8, 1]]) b.box("*metal", 0xa8b0b0, x, H + 0.2, z, 1.8, 0.8, 1.3).box("*metal", 0x5a6468, x, H + 1, z, 1.2, 0.06, 0.8); for (let i = 0; i < 6; i++) b.mark("leavesA", 0xffffff, wob(w * 1.6), wob(d * 1.4), 1.8, 1.8, rand() * 6, 0.8, H + 0.23);
  return 2;
}

// ---------- the airliner ----------
// Rows of two and two, the masks still hang over them. n: how many rows, x0: where the first one stands.
// Between two rows there is only room for knees: whoever goes along them goes past them as past a wall. Where one is torn out one can step in.
const cabin = (W, p, [X, Z], x0, n, step = 0.98) => {
  for (const s of [-1, 1]) for (let i = 0, from = null; i <= n; i++) {
    const z = 1.95 + s * 1.2, gone = (i * 5 + (s > 0 ? 2 : 0)) % 7 === 0, x = x0 + i * step;
    if (i < n) p("planeseat", x, z, 0, { s, k: i, gone, ...(gone && { solid: 0 }) });
    if (i < n && !gone) from ??= x - 0.31;
    else if (from !== null) { const to = x - step + 0.31; W.solids.push({ x: X + (from + to) / 2, z: Z + z, hw: (to - from) / 2, hd: 0.55, turn: 0, h: 0.5, name: "planeseats" }); from = null; }
  }
};
const SEATS = {
  // Two of them side by side, their back to +x or to -x as the whole plane looks to the west. s: on which side of the aisle.
  planeseat: [0.62, 1.1, 1.1, (b, o, W) => {
    if (o.gone) { b.box("*metal", 0x6a7478, 0, 0.02, 0, 0.5, 0.05, 1).mark("shards", 0xffffff, 0.1, 0.1, 0.8, 0.8, 1, 0.8, 0.03); return; }
    for (const z of [-0.26, 0.26]) { b.soft("fabric", 0x2f6f78, -0.06, 0.3, z, 0.5, 0.16, 0.48, 0.05).soft("fabric", 0x2f6f78, 0.22, 0.36, z, 0.15, 0.74, 0.46, 0.05, 0, 0, -0.16).soft("*plain", 0xe8e4d8, 0.25, 0.92, z, 0.13, 0.16, 0.32, 0.03, 0, 0, -0.16); } b.box("*metal", 0x8a9498, 0, 0.1, 0, 0.44, 0.2, 0.9); for (const z of [-0.52, 0, 0.52]) b.box("*metal", 0x5a6468, 0, 0.46, z, 0.42, 0.06, 0.05);
  }],
  // A row of masks on their hoses: they swing a little.
  masks: [0, 0, 0, (b, o, W) => { const n = o.n || 6; for (let i = 0; i < n; i++) { const x = (i - (n - 1) / 2) * (o.step || 0.98) + wob(0.1), z = wob(0.2), y = 1.02 + wob(0.12); b.on({ tall: true }, () => b.rod("plain", 0xd8d8c8, x, y + 0.1, z, x, 1.9, z, 0.008, 3).lathe("*plain", 0xf0c02c, [[0.02, 0.1], [0.055, 0.08], [0.06, 0], [0.05, 0]], x, y, z, 8)); } }],
  // The seat, the horn and the dials of a pilot.
  cockpit12: [1.3, 2.4, 1.1, (b, o, W) => { b.box("*metal", 0x3a4448, -0.45, 0, 0, 0.42, 0.95, 2.4).box("*metal", 0x232b2e, -0.22, 0.92, 0, 0.3, 0.32, 2.3, 0, 0, 0.5); for (let i = 0; i < 9; i++) b.cyl("*plain", i % 3 ? 0xd8d4b8 : 0x8ac0a8, -0.1, 0.98 - 0.01, -0.96 + i * 0.24, 0.07, 0.02, 10, 0.07, 0, 0, -E + 0.5); for (const z of [-0.6, 0.6]) { b.soft("fabric", 0x3a3f46, 0.42, 0.3, z, 0.5, 0.16, 0.5, 0.05).soft("fabric", 0x3a3f46, 0.68, 0.36, z, 0.14, 0.8, 0.5, 0.05).rod("*metal", 0x2a2e30, 0.02, 0.6, z, 0.16, 0.9, z, 0.025, 6).bar("*metal", 0x2a2e30, 0.16, 0.92, z - 0.18, 0.16, 0.92, z + 0.18, 0.04); } }],
  trolley12: [0.42, 0.9, 1, (b) => b.box("*metal", 0xc8d0d0, 0, 0.08, 0, 0.36, 0.86, 0.8).box("*metal", 0x1f5f66, 0.185, 0.2, 0, 0.005, 0.6, 0.7).box("*metal", 0x8a9498, 0, 0.94, 0, 0.4, 0.05, 0.86).cyl("*plain", 0xe8e4d8, 0, 0.99, 0.2, 0.05, 0.14, 8).cyl("*plain", 0xc84a34, 0.05, 0.99, -0.15, 0.04, 0.18, 8)],
  bar12: [1.6, 0.5, 1.2, (b) => { b.box("grain", 0x5a3424, 0, 0, 0, 1.6, 1.05, 0.45).box("*metal", 0xc8a050, 0, 1.05, 0.02, 1.7, 0.05, 0.55); for (let i = 0; i < 6; i++) b.cyl("*plain", pick([0x7a3a1c, 0x2a5a34, 0xc8a04a]), -0.6 + i * 0.24, 1.1, -0.08, 0.045, 0.26, 8, 0.03); }],
  poster12: [0, 0, 0, (b) => { b.box("*metal", 0x39454b, 0, 0.9, 0.04, 1.3, 1.3, 0.05); b.sign("travel", 0, 0.95, 0.07, 1.2, 1.2); }, "wall"],
};
const PLANE = { high: 1.42, skin: ["*plain", WHITE], trim: 0xb8c0c0, base: ["*metal", TEAL], plinth: 0.42, metal: true, map: "#c8d0d4", post: ["*metal", 0xb8c0c0, 0.16], stairs: [] };

// ---------- the place ----------
const LENT = {}; for (const k of ["blood", "poster", "mess", "overturned", "spill", "gunrack", "windsock", "closed", "tag"]) if (hospital.things[k]) LENT[k] = hospital.things[k];
for (const k of ["billboard", "toppled", "busseat"]) if (town.things[k]) LENT[k] = town.things[k];

export const airfield = {
  edge: EDGE12,
  things: { ...CASEMATE, ...LENT, ...WARES, ...PLAZA, ...SEATS, ...APRON, ...PLANES },
  start: [SPOTS12.gate.x, SPOTS12.gate.z], bike: [2.4, -1.6],
  // Concrete and asphalt carry him, the brown earth beside them does not.
  hard: [0, 1],
  paint: [["concrete", 0xccc4b8, 1.6], ["asphalt", 0xb0aeb4], ["dirt", 0x9c8468]],
  // Under a roof the sky does not reach as long as the lamps are out. In the plane it falls through the holes.
  dusk: (R) => (!R || R.bare || R.l > 0 ? 1 : R.lit ? 0.94 : 0.62), lazy: true,
  wet: 0.5, turf: 2600, tufts: 640, herbs: [["hay", 0xe0c890, 0.75, 0.6], ["wheat", 0xe0c488, 0.6, 0.72], ["grass", 0xc8bc88, 0.7, 0.5], ["hay", 0xc8a868, 0.9, 0.7]], blades: [0xb0a060, 0x9a8c54, 0xc8b070, 0x8a7c4a], litter: 16,
  drift: { n: 20, tones: [0xd8b87a, 0xc8a05a, 0xe8d8b0, 0xb89868] },
  // On concrete the car runs, in the grass it is as slow as everywhere, see cars.js.
  feel: (b, hard) => (hard || firm(b.x, b.z) ? { fast: 13, push: 8, circle: 4.6, brake: 13 } : { fast: 5.8, push: 4.2, roll: 7 }),
  build(W, paint) {
    const { batch: b, put, fence } = W;
    // What shines outside of the rooms only when there is current, and the runway in six pieces, one after the other.
    W.on12 = W.part(); W.strip12 = Array.from({ length: 6 }, () => W.part()); W.lamps12 = [];
    // The lamps of the runway. n: with which of its six pieces it goes on.
    const strip = (x, z, n, hex) => { put("runlamp", x, z, 0, { part: W.strip12[n], hex }); W.lamps12.push([x, z, n, hex]); };
    // ---------- the ground ----------
    paint.area(0, -EDGE12 - 14, RUNWAY[1], EDGE12 + 14, RUNWAY[3]); paint.area(0, ...APRON12); for (const q of TAXI) paint.area(0, ...q); paint.area(1, ROAD[0][0], ROAD[0][1], ROAD[0][2], EDGE12 + 14); paint.area(1, ...ROAD[1]); paint.road(1, [[-27.4, -20.4], [-27.4, -8], [-22.4, -8]], 3);
    // Where the wheels of the heavy ones have sunk in. Mud beside the concrete, driven to pieces: many soft patches one beside the other, so that the grass comes into it from everywhere.
    const mud = (x0, z0, x1, z1, a) => { const h = z1 - z0, n = Math.ceil((x1 - x0) / (h * 0.42)); for (let i = 0; i <= n; i++) { const u = Math.sin(i * 12.9898 + x0 * 3.1) * 43758.5453, v = u - Math.floor(u); paint.blob(2, x0 + ((x1 - x0) * i) / n, z0 + h * (0.36 + 0.28 * v), h * (0.5 + 0.3 * (1 - v)), a); } };
    for (const [x0, x1] of [[-22, -16.4], [-7.6, 11.6], [20.6, 32.6]]) mud(x0, -5.9, x1, -0.7, 0.85); mud(-13, 8.7, 33, 13, 0.75); mud(-33, 8.7, -22, 12, 0.75);
    paint.blob(2, 4, 13.6, 3.4); paint.blob(2, 24, 13.4, 3.6); paint.road(2, [[-4, -2.4], [-1, -4.4], [4, -3]], 1.4); paint.road(2, [[22, 11.4], [16, 13.6], [8, 13]], 1.4);
    // Slabs with tar between them, cracks, black stripes where wheels have come down.
    const tar = (x, z, l, t) => b.at(x, z).mark("stripe", 0x4a4640, 0, 0, 0.09, l, t, 0.5, 0.011); for (let x = -32.5; x < 34; x += 5) tar(x, 4, 10, 0); for (let i = 0; i < 14; i++) tar(-31.5 + i * 5, 4, 5, E); for (let x = -18; x < 33; x += 5) tar(x, -12.8, 13.4, 0); for (let i = 0; i < 11; i++) tar(-20 + i * 5, -12.8, 5, E);
    for (let i = 0; i < 44; i++) { const k = 1.6 + rand() * 2.4, low = i % 2; b.at(low ? wob(66) : 5 + wob(56), low ? 4 + wob(9) : -12.8 + wob(12)).mark(i % 3 ? "crackA" : "crackB", 0xffffff, 0, 0, k, k, rand() * 6, 0.6, 0.012); }
    for (const [x, z, k] of [[-13, -13, 1.8], [2, -11, 1.5], [16.6, -14.4, 1.8], [25, -10.6, 1.4], [-3.6, 2, 1.4], [-8.4, 28.4, 1.4]]) b.at(x, z).mark("oil", 0xffffff, 0, 0, k, k, rand() * 6, 0.85);
    for (const [x, z, l] of [[-19, 2.6, 7], [-17.6, 5.4, 9], [-12, 3, 6], [18, 5.2, 8], [21, 2.8, 6.4], [6, 4.4, 5]]) b.at(x, z).mark("smear", 0x1c1a18, 0, 0, 0.42, l, E + wob(0.05), 0.75, 0.012);
    // White on the runway: dashes, the bars of its two ends, its numbers. Yellow leads to the apron.
    const flat = (x, z, t, text, h, hex = 0xf0f0e4) => b.at(x, z, t).frame(0, 0.004, h / 2, -E, 0, 0, () => write(b, text, { h, t: h * 0.17, d: 0.012, m: "plain", hex }));
    for (let x = -18.5; x < 20; x += 4.6) b.at(x, 4).mark("stripe", 0xf4f4e8, 0, 0, 0.42, 2.6, E, 0.86, 0.014); for (const s of [-1, 1]) { for (let i = 0; i < 8; i++) b.at(s * 30.6, 0.2 + i * 1.09).mark("stripe", 0xf4f4e8, 0, 0, 0.56, 3.6, E, 0.86, 0.014); for (const z of [-0.7, 8.7]) for (let i = 0; i < 9; i++) b.at(s * (3.6 + i * 3.7), z).mark("stripe", 0xf4f4e8, 0, 0, 0.14, 3.7, E, 0.7, 0.014); } flat(-25.4, 4, E, "07", 3.4); flat(25.4, 4, -E, "25", 3.4);
    const yellow = (pts) => { for (let i = 1; i < pts.length; i++) { const [x1, z1] = pts[i - 1], [x2, z2] = pts[i], l = Math.hypot(x2 - x1, z2 - z1), n = max(1, round(l / 2.2)); for (let k = 0; k < n; k++) { const u = (k + 0.5) / n; b.at(x1 + (x2 - x1) * u, z1 + (z2 - z1) * u).mark("stripe", 0xe8b02c, 0, 0, 0.16, l / n + 0.06, Math.atan2(x2 - x1, z2 - z1), 0.85, 0.015); } } };
    yellow([[-12, 3.4], [-12, -9.4], [-9.6, -12], [27, -12], [30.6, -10]]); yellow([[16, 3.4], [16, -9.6], [13.8, -12]]); yellow([[-13.6, -12.6], [-13.6, -19]]); yellow([[0, -12], [0, -19]]); yellow([[-12, -9], [-20, -9.6]]); for (const x of [-12, 16]) { for (const z of [-1.9, -2.4]) b.at(x, z).mark("stripe", 0xe8b02c, 0, 0, 0.14, 5.6, E, 0.85, 0.015); }
    for (let i = 0; i < 6; i++) b.at(-17.5, 11 + i * 4).mark("stripe", 0xf0f0e4, 0, 0, 0.15, 2, 0, 0.75, 0.014);
    // Ruts, puddles, signs: here it is soft.
    for (const [x, z, t] of [[-4, -3.4, E], [1, -3.8, E + 0.2], [7, -3, E - 0.2], [-19.4, -3.6, E], [25, -3.6, E], [2, 11.2, E], [10, 11.6, E + 0.15], [20, 11, E], [-28, 10.4, E], [28, 11.4, E - 0.2]]) b.at(x, z).mark("tyres", 0x3a2c1e, 0, 0, 1.5, 4.6, t, 0.8, 0.013);
    for (const [x, z, r, t] of [[-6.4, -3.4, 0, 0.3], [4.6, -3.2, 0, 1.2], [10.6, -3.9, 0, 0.2], [23, -3, 0, 2], [6, 10.6, 0, 0.4], [14.6, 11.6, 0, 1.4], [-18.6, -2.6, 0, 0.6]]) b.at(x, z).mark("puddle", 0x3a4a54, 0, 0, 1.7 + (abs(x) % 1), 1.1, t, 0.85, 0.014);
    for (const [x, z, t] of [[-7.4, -5.2, 0], [11.4, -5.2, 0.1], [21, -5.2, -0.1], [-3, 10.2, 0.1], [12, 10.2, -0.1], [27, 10.2, 0], [-22.6, 10.2, 0.1]]) put("softsign", x, z, t, { solid: 0 });

    // ---------- lamps ----------
    for (let i = 0; i < 12; i++) for (const z of [-1.5, 9.5]) strip(-31 + i * 5.64, z, min(5, i >> 1), i < 1 || i > 10 ? 0xff5a34 : 0xffe0a0); for (const s of [-1, 1]) for (let i = 0; i < 6; i++) strip(s * 33.2, 0.2 + i * 1.6, s < 0 ? 0 : 5, 0x5aff7a);
    for (const x of [-20, -16.4, -7, -3, 1, 5, 9, 12, 20.6, 25, 29, 32.6]) put("runlamp", x, -5.75, 0, { hex: 0x3a7aff }); for (const [x0, x1] of [[-15.3, -8.7], [12.7, 19.3]]) for (const x of [x0, x1]) for (const z of [-4.2, -2.6]) put("runlamp", x, z, 0, { hex: 0x3a7aff });
    for (const [x, z, t, text, dark] of [[-8.2, -1.9, 0.2, "А", 0], [20, -1.9, -0.2, "Б", 0], [-17.4, -1.8, 0, "07-25", 1], [9.6, 10.4, P - 0.2, "25", 1], [-10, 10.4, 0.1, "07", 1], [32, -5.1, 0, "АПРОН", 0]]) put("taxisign", x, z, t, { text, dark });
    for (const [x, z, t] of [[-25.4, -4, 0.4], [10.47, -6.01, 0], [32.41, 10.6, 0.6], [-13.4, 12.4, 0.2]]) { put("speaker12", x, z, t); (W.horns12 ??= []).push({ x, z, l: 0 }); }

    // ---------- the way in ----------
    put("booth", -12.9, 30.31, -E); put("gatebar", -13.45, 33.06, P, { up: 1.1 }); put("gatesign", -24.6, 30.6, 0.06, { text: "СЕВЕРНЫЙ" }); fence(-34, 33.4, -21.4, 33.4, "mesh", { wire: true }); fence(-13.2, 33.4, 34, 33.4, "mesh", { wire: true }); fence(-34, 24, -34, 33.4, "mesh", { wire: true }); fence(33.7, 10.6, 33.7, 33.4, "mesh", { wire: true }); fence(-14, 29.4, -14, 26.6, "jersey"); fence(-21, 26, -21, 23, "jersey");
    put("car", -9, 25.6, 0.06, { hex: 0xc8b89a, kind: "hatch", flat: true, open: true }); put("car", -12.8, 25.4, P, { hex: 0x5a7a8a, roof: true }); put("car", -7.4, 30.4, E + 0.2, { hex: 0xe8c83a, kind: "sedan", bar: 0x1a1a1a, hood: true }); put("bench", -5.2, 27.24, -E); put("trash", -5.4, 26.4); put("barrier", -20, 20.4, 0.3, { solid: 1 }); fence(-15, 13.6, -14.8, 11.4, "sand"); put("bodybag", -21.6, 16.6, 0.4); put("bodybag", -21.4, 17.6, 0.2); put("busstop", -13.6, 22.2, E, {}); for (const [x, z] of [[-19.2, 14], [-15.8, 18.4]]) put("cone12", x, z);

    // ---------- the tower ----------
    const inTower = {
      0: (p, f) => { p("lockers", 4.47, 0.36, 0, { n: 4, hex: 0x5a7a72 }); p("desk", 4.52, 4.9, P, { on: true, loot: "desk" }); p("bench7", 2.88, 0.32, 0, { w: 1.55 }); p("bulb", 5.4, 1.4, -E, {}); p("mess", 3, 2.6, 0, { n: 3 }); f("loader", 3.4, 2.6); },
      // The stairs come up in one corner and go on in another one: between them the way stays free.
      1: (p, f) => { p("table", 2.7, 0.42, 0, { w: 0.9, d: 0.6, set: 0, loot: 0 }); p("set12", 2.7, 0.38, 0.2, { lift: 0.78 }); p("relay12", 0.48, 4.79, E, {}); p("relay12", 4.92, 4.78, -E, {}); p("files", 2.715, 4.98, P, { n: 2 }); p("bulb", 0, 0.7, E, {}); p("mess", 2.8, 3, 0, { n: 4 }); f("passenger", 2.6, 3); },
      2: (p, f) => { p("bunk2", 4.27, 0.62, E, {}); p("sofa", 1.14, 0.58, 0, { hex: 0x6a4a3a }); p("coffee", 3.74, 2.62, E, {}); p("bulb", 0, 0.7, E, {}); f("screamer", 3, 3, { gaze: [TOWER12[0] + 3, TOWER12[1] - 6], tower: 1 }); },
      3: (p, f) => { p("files", 2.72, 0.42, 0, { n: 2 }); p("bookshelf", 2.72, 5.08, P, { w: 1.25, hex: 0x5a6a6a }); p("medcab", 5.06, 4.78, -E, {}); p("table", 3.38, 2.7, 0, { w: 1.3, d: 0.8, set: 0 }); p("crates", 0.54, 4.79, E, { loot: "arsenal", title: "Ящик связистов" }); p("bulb", 0, 0.7, E, {}); },
      4: (p) => { p("console12", 2.7, 0.62, 0, { w: 2.9, lever: 1 }); p("relay12", 4.71, 0.6, 0, { w: 1.02, d: 0.94 }); p("console12", 0.58, 3.36, E, { w: 2, scope: 1 }); p("console12", 1.27, 4.82, P, { w: 2.2, mike: 1 }); p("office", 1.5, 3.98, 0.4, {}); p("office", 3.72, 2.3, 3.4, {}); p("bulb", 4.6, 0, 0, { hex: 0xffb070 }); p("mess", 2.8, 2.6, 0, { n: 5 }); },
    };
    W.house({
      id: "tower", at: TOWER12, high: 2.6, skin: ["plaster", 0xe0dccc], trim: 0x5a6a6c, base: ["concrete", 0xa09a90], map: "#a89c8a", metal: true, plinth: 0.4, post: ["plaster", 0xd0cabc],
      roof: { draw: crown }, rooms: [room("Вход в вышку", [0, 0, 5.4, 5.4], RAW, ["plaster", 0xb8c4b8])], h: { 0: [high(2.7)], 5.4: [high(2.7)] }, v: { 0: [high(2.4)], 5.4: [door(2.8, 1.3, { lock: "tower12", hex: 0x3f6a62, light: true })] },
      stairs: [up(0, 0.75, 4.24, "n"), up(1, 4.68, 1.16, "s"), up(2, 0.75, 4.24, "n"), up(3, 4.68, 1.16, "s")], inside: inTower[0],
      above: [
        storey("Радиоузел", ["concrete", 0xa8a69c], ["plaster", 0xa8b8b8], {}, inTower[1]), storey("Комната смены", ["floor", 0xb08a64], ["stripes", 0xc8b8a0], {}, inTower[2]), storey("Архив полётов", ["floor", 0xa88460], ["plaster", 0xc0bca8], {}, inTower[3]),
        { high: 2.55, rooms: [room("Диспетчерская", [0, 0, 5.4, 5.4], ["terrazzo", 0x7a8a8a], ["*metal", 0x5a6a6e])], h: { 0: [pane(2.7, 4.7, { sill: 0.75, top: 2.4 })], 5.4: [pane(2.7, 4.7, { sill: 0.75, top: 2.4 })] }, v: { 0: [pane(2.7, 4.7, { sill: 0.75, top: 2.4 })], 5.4: [pane(2.7, 4.7, { sill: 0.75, top: 2.4 })] }, inside: inTower[4] },
      ],
    });
    // Red ones on its roof: they have a battery and have never gone out.
    const beacons = [[2, 2], [-2, -2]].map(([x, z]) => W.own((q) => q.ball("!plain", 0xff3a24, 0, 0, 0, 0.13, 0.16, 0.13, 8, 6), TOWER12[0] + 2.7 + x, 14.6, TOWER12[1] + 2.7 + z)), tower = W.houses.find((h) => h.id === "tower");
    W.movers.push((t) => { const on = t % 1.8 < 0.9 && tower.tops[0].shown > 0.5; for (const m of beacons) m.visible = on; });
    put("genset12", SPOTS12.gen.x, SPOTS12.gen.z - 1.7, 0, { to: [-2.7, -1.6] }); put("barrel", -20.49, -10.6, 0, { hex: 0xa8543c }); put("aerial8", -32, -8.4, 0); put("windsock", -31.32, -3.73, 0);

    // ---------- the store of petrol ----------
    fence(-33.4, -20.4, -29.2, -20.4, "mesh", { wire: true }); fence(-25.6, -20.4, -21.8, -20.4, "mesh", { wire: true }); fence(-21.8, -20.4, -21.8, -33.4, "mesh", { wire: true }); fence(-33.6, -20.4, -33.6, -33.4, "mesh", { wire: true });
    put("bigtank", -31.28, -28.6, 0, { text: "БЕНЗИН" }); put("bigtank", -27.8, -28.8, 0, { hex: 0xb8c4c0, text: "КЕРОСИН" }); put("bowser", -24.12, -27.4, 0.05); put("pump12", SPOTS12.pump.x, SPOTS12.pump.z - 0.9, 0); for (const [x, z, h] of [[-33.14, -22.54, 0xa8543c], [-32, -20.86, 0x4a6a3a], [-33.14, -23.14, 0xa8543c], [-25, -21.77, 0x4a6a78]]) put("barrel", x, z, 0, { hex: h }); put("crates", -22.48, -22.4, 0.2, { loot: "arsenal", title: "Армейский ящик" }); put("rocketbox", -26.2, -33.21, 0, { loot: "arms12" }); put("sand12", -26, -21.77, 0); fence(-30.4, -19.08, -28.8, -18.88, "sand"); fence(-26, -18.88, -24.4, -19.08, "sand"); b.at(-29.2, -21.4).mark("oil", 0xffffff, 0, 0, 2, 2, 1, 0.8);

    // ---------- the hangars ----------
    W.house({
      id: "den", at: DEN12, high: 3.6, skin: ["sheet", 0x9aa8a4], trim: 0x4a585a, base: ["concrete", 0xa09a90], map: "#8a9a98", metal: true, plinth: 0.4, post: ["*metal", 0x5a6a68, 0.3], roof: { draw: (q, w, d) => barrel(q, w, d, 3.6, "1", 0x8a9c98) },
      rooms: [room("Ангар № 1", [0, 0, 14, 13], ["concrete", 0xb0aca0], ["sheet", 0xa8b4b0]), ], h: { 0: [high(3, 2), high(11, 2)], 13: [["gate", 7, 8.4, { roll: true, lock: "den12", metal: true, top: 3.4 }]] }, v: { 0: [high(6, 2.6)], 14: [door(10.6, 1.2, { lock: "bar", hex: 0x5a7a72 })] },
      inside: (p) => {
        p("veteran", 6.6, 5.6, 0.5, {}); p("workbench", 0.52, 9.4, E, { loot: "aero12" }); p("toolwall", 0, 9.4, E, { w: 1.6 }); p("rack", 13.56, 2.4, -E, { w: 2.4, goods: "parts", loot: "aero12", title: "Стеллаж с деталями" }); p("rack", 13.56, 4.84, -E, { w: 2.4, goods: "parts", loot: "aero12", title: "Стеллаж с деталями" }); p("sheets12", 2.33, 0.58, 0, { loot: "dural12", title: "Листы дюраля" }); p("crates", 13.4, 6.56, 0.05, { loot: "aero12" }); p("barrel", 0.5, 2.6, 0, { hex: 0xa8543c }); p("ladder2x", 4.6, 11.8, 0.6, {}); p("tires", 13.4, 12.4, 0.3); for (const [x, z] of [[3.4, 4], [10.4, 4], [7, 10.6]]) p("tube", x, z, 0, { y: 3.2, hex: 0xeaf4ff, power: 22 }); p("chocks", 7, 11, 0); W.batch.at(DEN12[0] + 7, DEN12[1] + 9).mark("oil", 0xffffff, 0, 0, 2.4, 2, 0.4, 0.9).mark("tyres", 0x2a2622, 0, 2.4, 2, 4, 0, 0.7);
      },
    });
    W.house({
      id: "shop", at: SHOP12, high: 3.2, skin: ["sheet", 0xa8a08c], trim: 0x5a5a4a, base: ["concrete", 0xa09a90], map: "#a09880", metal: true, plinth: 0.4, post: ["*metal", 0x6a6a58, 0.3], roof: { draw: (q, w, d) => barrel(q, w, d, 3.2, "2", 0xa89c84) },
      rooms: [room("Мастерская", [0, 0, 8.4, 13], ["concrete", 0xb8b4a8], ["sheet", 0xb8b4a0]), room("Мастерская, цех", [8.4, 5, 12.4, 13], ["concrete", 0xb8b4a8], ["sheet", 0xb8b4a0]), room("Конструкторская", [8.4, 0, 12.4, 5], ["floor", 0xb89068], ["plaster", 0xc8d0c4])],
      h: { 0: [high(4, 3), high(10.4)], 5: [door(10.4, 1.2, { leaf: "wood", hex: 0x8a5a3c })], 13: [["gate", 4.6, 4.8, { roll: true, lock: "shop12", metal: true, top: 3 }], high(10.4)] }, v: { 0: [high(6, 3)], 8.4: [arch(9, 6, { top: 2.9 })], 12.4: [high(2.4), high(9, 3)] },
      inside: (p, f) => {
        p("radial12", 2, 3, 0.6, {}); p("radial12", 2.2, 5.6, 0.9, {}); p("jet12", 5.6, 4.4, 0.2, { burnt: 0 }); p("workbench", 0.6, 9.4, E, { loot: "aero12" }); p("toolwall", 0, 9.4, E, { w: 2.4 }); p("workbench", 4.4, 0.6, 0, { loot: "tools8" }); p("toolwall", 4.4, 0, 0, { w: 2.4 }); p("lathe12", 7.86, 2.23, -E, {}); p("sheets12", 1.4, 12.47, P, { loot: "dural12", title: "Листы дюраля" }); p("sheets12", 11.87, 8.04, -E, { loot: "dural12", title: "Листы дюраля" }); p("rack", 11.87, 10.6, -E, { w: 2.6, goods: "parts", loot: "aero12", title: "Стеллаж с деталями" }); p("crates", 9.07, 12.32, 0.2, { loot: "aero12", sure: { dural: 4 } });
        p("drafting12", 11.42, 0.7, 0, {}); p("files", 10.24, 0.44, 0, { n: 1 }); p("bookshelf", 9.22, 0.32, 0, { w: 1.4 }); p("desk", 11.88, 4.08, -E, { lamp: true, on: true }); p("model12", 8.82, 4.4, 0.4, {}); p("safe", 8.9, 2.6, E, { loot: "safe12" }); p("bulb", 10.4, 0, 0, { hex: 0xffd8a0 }); for (const [x, z] of [[4, 3.4], [4, 9.4], [10.4, 9.4]]) p("tube", x, z, 0, { y: 2.9, hex: 0xf4f0e0, power: 22 }); p("mess", 5, 10.4, 0, { n: 5 }); p("spill", 6.4, 7.4, 0);
        for (const [k, x, z] of [["loader", 3.6, 7.2], ["loader", 7.4, 10], ["heavy", 10.4, 8.8], ["loader", 9.6, 3.4]]) f(k, x, z);
      },
    });

    // ---------- the terminal ----------
    W.house({ id: "term", at: TERM12, high: 3.4, skin: ["plaster", 0xe4e2d6], trim: 0x3a5a60, base: ["terrazzo", 0x8a9494], map: "#8aa0a8", metal: true, plinth: 0.4, post: ["plaster", 0xd8d6ca], roof: { draw: (q, w, d) => front(q, w, d, 3.4) }, ...TERMINAL, inside: (p, f) => hall(W, p, f) });

    // ---------- on the apron ----------
    // Along the walls: the middle belongs to the car and to the crowd.
    for (const [x, z, t, k] of [[3.9, -17.5, 1.5, 0], [6.34, -17.41, 1.62, 2], [26.82, -16.6, E + 0.2, 4]]) put("bagtrain", x, z, t, { k, loot: k === 2 ? "lost12" : 0, title: "Тележка с багажом" }); put("airstairs", 26, -13.4, -0.5); put("flyer", 30.4, -9.4, -2.2, { k: 3 }); put("chocks", 30.4, -8.8, 0.9); for (const [x, z] of [[12.6, -17.6], [13.2, -16.8], [23, -16.4], [-7.4, -17.8], [-6.6, -17.2], [2.6, -18]]) put("cone12", x, z); put("bagtrain", 23.4, -16.6, E + 0.1, { k: 5, loot: "lost12", title: "Тележка с багажом" }); put("generator", 8.18, -17.43, 0.2); put("bowser", 20.4, -9.2, E + 0.14); put("barrier", -8, -7.2, 0.2, { solid: 1 }); for (const [x, z, t, h] of [[14.4, -13, 0.4, 0x7a4a30], [15.2, -11.6, 1.4, 0x3f5a6a], [10.6, -9.4, 0.8, 0x8a3a4a], [18.4, -15.6, 2.4, 0xc8a04a], [0.6, -14.2, 0.2, 0x4a6a4a]]) put("suitcase", x, z, t, { loot: "case12", hex: h, solid: 0 }); put("blood", 17, -10.2, 0.8, { art: "smear", w: 1, d: 4 }); put("blood", 3, -9, 0, { w: 1.8 }); put("mess", 16.4, -17.4, 0, { n: 8, r: 1.4 }); put("mess", 10.6, -12.6, 0, { n: 6 });
    put("radar12", 9.4, 28, 0); put("speaker12", 24.4, -19.29, 0);

    // ---------- the firemen ----------
    W.house({
      id: "fire", at: FIRE12, high: 3, skin: ["brick", 0xd89a86], trim: 0xe8e2d4, base: ["concrete", 0xa09a90], map: "#b06a54", plinth: 0.4, post: ["plaster", 0xe8e2d4, 0.3], roof: { type: "flat", deck: "gravel", deckHex: 0xa8a49a, wall: 0.5, top: (q) => { q.box("brick", 0xd89a86, -3.6, 0, -3.2, 1.7, 3.4, 1.7).box("concrete", 0xc8c4b8, -3.6, 3.4, -3.2, 2, 0.16, 2).box("*metal", 0x3a4246, 2.6, 0, -2.8, 1.6, 0.7, 1.1); } },
      rooms: [room("Пожарная часть", [3.9, 0, 10.6, 9.4], ["concrete", 0xa8a49a], ["tile", 0xe0d8c8]), room("Караульная", [0, 0, 3.9, 4.6], ["floor", 0xa88460], ["plaster", 0xb8c0a8]), room("Раздевалка", [0, 4.6, 3.9, 9.4], ["tile", 0xc0ccc8], ["tile", 0xd8e0d8])],
      h: { 0: [high(2), high(7.2, 3)], 4.6: [], 9.4: [high(2), pane(7.2, 3, { top: 2.2 })] }, v: { 0: [high(2.4), high(7)], 3.9: [door(2.3, 1.2, { lock: null, hex: 0x8a3a2c }), arch(7, 1.6)], 10.6: [["gate", 4.7, 5, { hex: 0xb8402c, top: 2.8, swing: 2.7, roll: true }]] },
      inside: (p, f) => {
        p("fireengine", 8.94, 4.7, E, {}); p("firerack", 5.16, 0.44, 0, { loot: "fire12", title: "Боевая одежда" }); p("firerack", 5.18, 8.95, P, { loot: "fire12", title: "Боевая одежда" }); p("workbench", 9.42, 0.6, 0, {}); p("barrel", 4.26, 5, 0, { hex: 0xc8382c }); p("biobarrel", 10.12, 8.92, 0, {}); p("tube", 7.2, 2, 0, { y: 2.7 }); p("tube", 7.2, 7.6, 0, { y: 2.7 });
        p("bed", 0.95, 1.3, 0, { hex: 0xa8483a }); p("nightstand", 2.06, 0.4, 0); p("table", 3.15, 4.04, 0, { w: 1.2, d: 0.8, set: true }); p("chair", 2.4, 4.27, E); p("bulb", 0, 3.6, E, {});
        p("lockers", 0.36, 7, E, { n: 6, hex: 0xb84a34 }); p("seats", 2.76, 9.05, P, { n: 4, hex: 0x8a3a2c }); p("basin", 3.55, 5.06, -E); p("tube", 2, 7, 0, { y: 2.7 }); p("mess", 2.2, 6.6, 0, { n: 4 });
        for (const [k, x, z] of [["burner", 6.4, 2.2], ["burner", 5, 7.2], ["walker", 1.8, 6.4]]) f(k, x, z);
      },
    });
    b.at(-20.8, 17.4).mark("soot", 0xffffff, 0, 0, 4.4, 4, 0.4, 0.8);

    // ---------- the airliner ----------
    const dark = (x0, x1, z, d) => { for (let i = 0; i < 5; i++) b.at(x0 + ((x1 - x0) * (i + 0.5)) / 5, z).mark("rubble", 0xffffff, wob(1), wob(d), 3, 3, rand() * 6, 0.8, 0.012); };
    dark(-8, 4, 14, 3); dark(4, 18, 24, 3); b.at(3.4, 18.4).mark("soot", 0xffffff, 0, 0, 6, 5.6, 0.6, 0.85, 0.013); for (let i = 0; i < 6; i++) b.at(-26 + i * 4.4, 10.8 + i * 1.1).mark("tyres", 0x5a4632, 0, 0, 2.6, 5, E - 0.25, 0.7, 0.012);
    W.house({
      id: "nose", at: NOSE12, ...PLANE, roof: { draw: (q, w, d) => hull(q, w, d, 1.42, { nose: true }) }, rooms: [room("Кабина пилотов", [0, 0.5, 2.6, 3.4], ["*metal", 0x5a6468], ["plaster", 0xa8b4b0]), room("Салон, нос", [2.6, 0, 12.4, 3.9], ["fabric", 0x4a6a80], ["plaster", 0xe0e4de])],
      h: { 0: [], 0.5: [], 3.4: [], 3.9: [] }, v: { 0: [], 2.6: [["arch", 1.95, 0.95, { metal: true, top: 1.4 }]], 12.4: [["arch", 1.95, 3.3, { metal: true, top: 1.4 }]] },
      inside: (p, f) => { p("cockpit12", 0.75, 1.95, 0, { d: 2.5 }); cabin(W, p, NOSE12, 4, 7); p("masks", 7, 0.86, 0, { n: 7 }); p("masks", 7, 3.04, 0, { n: 7 }); p("suitcase", 11.56, 1.7, 0.6, { loot: "case12", hex: 0x8a3a4a }); p("mess", 7, 1.95, 0, { n: 7, r: 1 }); p("blood", 8.6, 1.95, E, { art: "smear", w: 0.8, d: 3 }); f("listener", 5.4, 1.95); f("passenger", 9.4, 1.95); },
    });
    b.at(NOSE12[0], NOSE12[1] + 1.95); snout(b, 0, 1.42, 1.95); b.at(NOSE12[0] + 12.4, NOSE12[1] + 1.95); breach(b, 0.05, 1, 1.95, 1.42);
    W.house({
      id: "tail", at: TAIL12, ...PLANE, roof: { draw: (q, w, d) => hull(q, w, d, 1.42) }, rooms: [room("Салон, хвост", [0, 0, 9.6, 3.9], ["fabric", 0x4a6a80], ["plaster", 0xe0e4de]), room("Багажный отсек", [9.6, 0.4, 12.4, 3.5], ["*metal", 0x6a7478], ["plaster", 0xb8c0bc])],
      h: { 0: [], 0.4: [], 3.5: [], 3.9: [] }, v: { 0: [["arch", 1.95, 3.3, { metal: true, top: 1.4 }]], 9.6: [["arch", 1.95, 0.95, { metal: true, top: 1.4 }]], 12.4: [] },
      inside: (p, f) => { cabin(W, p, TAIL12, 1.7, 7); p("masks", 4.6, 0.86, 0, { n: 7 }); p("masks", 4.6, 3.04, 0, { n: 7 }); p("trolley12", 9.27, 0.62, 0, {}); p("lostcases", 11, 0.72, 0, { w: 2.2, loot: "lost12", title: "Багажный отсек" }); p("suitcase", 11.9, 2.95, 0.4, { loot: "case12", hex: 0x3f5a6a }); p("mess", 5, 1.95, 0, { n: 7, r: 1 }); f("listener", 4.4, 1.95); f("listener", 10.4, 1.95); },
    });
    b.at(TAIL12[0], TAIL12[1] + 1.95); breach(b, -0.05, -1, 1.95, 1.42); b.at(TAIL12[0] + 12.4, TAIL12[1] + 1.95); fin(b, 0, 1.42, 1.95); W.solids.push({ x: TAIL12[0] + 13.7, z: TAIL12[1] + 1.95, hw: 1.5, hd: 0.9, turn: 0, h: 2 }, { x: TAIL12[0] + 14.5, z: TAIL12[1] + 1.95, hw: 1.02, hd: 3, turn: 0, h: 0.4 }, { x: NOSE12[0] - 0.7, z: NOSE12[1] + 1.95, hw: 0.8, hd: 1.3, turn: 0, h: 1.8 });
    // One wing still hangs on it, the other one lies where it has come down. Two engines have torn themselves loose.
    b.at(-1.4, 18.6).frame(0, 0.5, 0, 0.09, 0.22, 0.03, () => { wing(b, "*plain", WHITE, [[-1.6, 0.2], [-2.4, 8.4], [-0.9, 8.6], [2.2, 0.2]], 0, 0.24); b.box("*metal", TEAL, -1.7, 0.22, 7.9, 1.5, 0.06, 1); b.bar("*metal", 0xb8c0c0, -1.7, 0.27, 1, -2.2, 0.27, 7.4, 0.06, 0.03); }); W.solids.push({ x: -1.6, z: 23, hw: 1.5, hd: 4.4, turn: 0.2, h: 0.8 });
    b.at(12.4, 28.6, 0.5).frame(0, 0.2, 0, -0.03, 0, 0.05, () => { wing(b, "*plain", WHITE, [[-4.4, -1.3], [-4.6, 1.2], [4.2, 0.5], [4.2, -0.5]], 0, 0.22); b.box("*metal", TEAL, 3.6, 0.21, 0, 1, 0.05, 1.1); }); W.solids.push({ x: 12.4, z: 28.6, hw: 4.3, hd: 1, turn: 0.5, h: 0.6 }); put("jet12", 4.4, 13.4, 1.1); put("jet12", -6.4, 21.6, 2.4); for (const [x, z, t, h] of [[3.4, 16.4, 0.4, 0x7a4a30], [2.8, 20.4, 1.4, 0x4a6a4a], [4, 23.8, 0.8, 0xc8a04a], [6.4, 25.2, 2.4, 0x8a3a4a]]) put("suitcase", x, z, t, { loot: "case12", hex: h, solid: 0 }); put("planeseat", 2.4, 22, 0.8, { k: 1 }); put("planeseat", 7.6, 14.4, 2.2, { k: 2 }); put("mess", 3.2, 18.2, 0, { n: 9, r: 1.5 });

    // ---------- small ones in a row ----------
    put("flyer", 27.6, 14.8, -E + 0.08, { k: 0, a: 0.9 }); put("flyer", 28.2, 21.6, -E - 0.1, { k: 1, lost: 1, a: 1.6 }); put("flyer", 27.4, 28.6, -E + 0.2, { k: 2, down: 1 }); put("copter", 20.4, 28.4, -0.6); put("tires", 23.4, 24.4, 0.3); put("barrel", 31.8, 25, 0, { hex: 0xa8543c }); put("toolbox", 25.4, 18.2, 0.3, {}); put("crates", 32.07, 18.4, 0.2, { loot: "aero12" });

    // ---------- what grows here ----------
    for (const [x, z, k] of [[-32, 26.4, 0], [-26.6, 25.4, 1], [33, 12.4, 0], [-9.4, 21.4, 1], [16.4, 16, 0], [22, 32.4, 1], [2, 31.6, 0], [-32.6, 9.9, 1], [-33, -6.4, 0], [15.6, 31.4, 1], [-23, 28.2, 0]]) W.bush(x, z, { tone: k ? "gold" : "olive", k: 0.8 + rand() * 0.3 });
    for (const [t, x, z] of [["birch", -30.6, 28.4], ["maple", -24.6, 25.6], ["maple", 24.4, 31.96], ["birch", 17.4, 31.96], ["stick", 8.6, 31], ["stick", -8.6, 20.6], ["pebble", 24.4, 26.4], ["pebble", -6, 32], ["rock", 31.65, 31.38], ["bush", 6.4, 31.8], ["bush", -30.4, 24.6]]) W.node(t, x, z);

    // ---------- who is out here ----------
    // A queue that still waits to go on board, in front of the one that stands there. That is where the car may go to work.
    const LINER = [30, -9]; [[11, -13.8], [12.1, -13.4], [13.2, -13.6], [14.2, -13], [15.4, -13.3], [16.4, -12.7], [17.6, -12.9], [18.6, -12.3], [19.8, -12.6], [21, -12], [22.2, -12.2], [23.2, -11.6], [12.6, -12.3], [15, -12], [17.2, -11.6], [19.4, -11.2], [21.6, -10.8]].forEach(([x, z], i) => W.foe("passenger", x, z, { v: (i * 2 + 1) % 5, gaze: LINER }));
    for (const [k, x, z] of [["passenger", 2, -8.2], ["passenger", -2.4, -9.6], ["passenger", -4.2, -8.4], ["passenger", -0.6, -10.8], ["passenger", 0.8, -7.4], ["passenger", 26.6, -8.2], ["passenger", 8.6, -8], ["loader", 4.2, -13.6], ["loader", 8, -11], ["loader", 24.4, -14.6], ["loader", -9.8, -16.6], ["heavy", -17.4, -11.4], ["bloater", 17, -9], ["loader", 20.6, -7.4],
      ["passenger", -24, 2.6], ["passenger", -22.4, 4.4], ["passenger", -23.4, 6], ["passenger", 4, 3], ["passenger", 5.6, 4.6], ["passenger", 7, 2.8], ["passenger", 6.2, 6.2], ["passenger", 22.6, 3.6], ["passenger", 24, 5.6], ["passenger", 25.2, 3], ["passenger", 26.4, 6.6], ["heavy", 14, 5.2], ["loader", -6.6, 5.6],
      ["passenger", -17, 21.8], ["passenger", -10.4, 28.6], ["walker", -8.6, 23.6], ["passenger", 1.4, 21], ["spitter", 9.6, 25.6], ["passenger", 3.4, 14.8], ["leaper", 22.6, 18.2], ["passenger", 25, 25], ["loader", 30.6, 16.4], ["burner", 13.4, 15.2], ["burner", 23.4, -8.4]]) W.foe(k, x, z);
    // The guard of the petrol, and its dogs.
    for (const [k, x, z] of [["soldier", -27.4, -21.4], ["soldier", -30.6, -24.2], ["soldier", -25.4, -24.6], ["soldier", -29.6, -32.2], ["soldier", -22.8, -31]]) W.foe(k, x, z); for (const [x, z] of [[-27.7, -23.7], [-26.7, -24], [-26.3, -22.9]]) W.foe("hound", x, z);
  },
};
