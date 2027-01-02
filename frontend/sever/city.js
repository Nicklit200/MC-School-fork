// The trading city: a car park as wide as a field, behind it a house of glass and light walls with two floors around a hall,
// and on its roof a market where people live. Only the storey he is on is drawn, and what he sees of the hall from the gallery.
// Under the roof there is no sky: a ceiling nobody sees throws its shadow, and through the dome one beam of the sun comes in.
// What works by current is in works8.js, the rules of the place in mall.js, the roof in rooftop.js.
import * as T from "three";
import { rand } from "./dice.js";
import { kit, tree } from "./props.js";
import { hospital } from "./hospital.js";
import { CASEMATE } from "./casemate.js";
import { WARES, CHROME, GOLD, dull, trolley } from "./wares.js";
import { PLAZA } from "./plaza.js";
import { roofplan, rooftop } from "./rooftop.js";
import { write, span } from "./letters.js";
import { Batch } from "./batch.js";
import { X8, Z8, did } from "./mall.js";
import { town } from "./town.js";

const P = Math.PI, E = P / 2, { sin, cos, round, min, max } = Math, { pick, wob } = kit;
// How high its first floor is, and where everything is that somebody has to find. l: the storey.
export const HALL = 3.2;
const here = (x, z, l = 0) => ({ x: X8 + x, z: Z8 + z, l });
export const SPOTS8 = {
  door: here(22, 31.4), lever: here(13.02, 4.0), fuel: here(8.5, 8.4), hall: here(22, 19.4), boss: here(24.8, 10.2), safe: here(42.4, 8.3), show: here(31.2, 22), book: here(21.1, 2.26, 1), knock: here(23.7, 7.9, 1), guard: here(22.9, 4.9, 1),
  hoist: here(9, 32.93), top: here(9, 28.5, 2), roof: here(24.7, 6.6, 2), market: here(22, 22, 2),
};
// The two holes in the floor of the gallery, and in the roof above the first of them the dome.
export const WELLS = [[17, 11, 27, 18], [17, 20.6, 27, 26.2]], DOME = WELLS[0];
// What bears the gallery. A row of trolleys that runs into one of them stands still.
export const COLUMNS = [[17, 11], [27, 11], [17, 18.6], [27, 18.6], [16.6, 26.6]];

// Can somebody on the ground be seen from the gallery? The camera stands in the south-east, so his feet and his head are looked
// for a little that way.
const below = ({ x, z }) => [[2.57, 3.6], [1.83, 2.56]].some(([u, v]) => WELLS.some(([a, c, d, e]) => x - X8 + u > a - 0.5 && x - X8 + u < d + 0.5 && z - Z8 + v > c - 0.5 && z - Z8 + v < e + 0.5));

// ---------- doors ----------
const arch = (at, w, o = {}) => ["arch", at, w, { metal: true, top: 2.5, ...o }], shop = (at, w, o = {}) => ["shop", at, w, { metal: true, top: 2.4, ...o }], door = (at, w = 1.3, o = {}) => ["door", at, w, { leaf: "metal", metal: true, hex: 0x7a868a, mat: 0, step: 0, ...o }], shutter = (at, w, o = {}) => ["gate", at, w, { roll: true, lock: "shutter", metal: true, top: 2.5, ...o }], high = (at, w = 2) => ["high", at, w, { metal: true, bars: 3 }];
const room = (name, r, floor, wall, o = {}) => ({ name, r, floor, wall, skirt: 0, ...o });
const PALE = ["plaster", 0xe4e0d6], RAW = ["concrete", 0xb0b0a8];

// An escalator that has stood still for years: one walks up on it. It brings its own sides, and what keeps people from falling.
function escalator(W, f) {
  const b = W.batch, H = f.y1 - f.y0, n = round(H / 0.2), q = f.run / n, r = H / n, y = f.y0 - b.base, w = f.w, a = Math.atan2(H, f.run), L = Math.hypot(H, f.run);
  b.at(f.x0, f.z0, f.turn);
  for (let i = 0; i < n; i++) b.box("*metal", i % 2 ? 0x59646a : 0x646f75, 0, y + (i + 1) * r - 0.26, -(i + 0.5) * q, w - 0.12, 0.26, q + 0.012).box("*plain", 0xe0b030, 0, y + (i + 1) * r, -i * q - 0.02, w - 0.14, 0.008, 0.045);
  for (const s of [-1, 1]) {
    const x = s * (w / 2 + 0.02);
    b.frame(x, y, 0, a, 0, 0, () => b.box("*metal", 0xa8b2b6, 0, -0.12, -L / 2, 0.1, 0.42, L)).pane(0xbfe4e8, 0.2, (s > 0 ? (p) => p : (p) => p.reverse())([[x, y + 0.3, 0.1], [x, y + 0.3 + H, -f.run], [x, y + 0.95 + H, -f.run], [x, y + 0.95, 0.1]].reverse())).bar("plain", 0x16181a, x, y + 1, 0.3, x, y + 1 + H, -f.run - 0.05, 0.09, 0.07).cyl("plain", 0x16181a, x, y + 0.5, 0.3, 0.27, 0.09, 12, 0.27, 0, 0, E).box("*metal", 0xa8b2b6, x, y, 0.2, 0.1, 0.5, 0.5);
  }
  b.box("*metal", 0x8a949a, 0, y, 0.42, w, 0.02, 0.8).mark("yellow", 0xf0d060, 0, 0.86, w - 0.1, 0.12, E, 0.9, 0.12);
  // Below nobody gets under its head, above nobody falls off beside it.
  const solid = (u, v, hu, hv, l) => W.solids.push({ x: f.x0 - f.dz * u + f.dx * v, z: f.z0 + f.dx * u + f.dz * v, hw: f.dz ? hu : hv, hd: f.dz ? hv : hu, turn: 0, l });
  for (const l of [f.a, f.b]) for (const s of [-1, 1]) solid((s * w) / 2, f.run / 2, 0.06, f.run / 2, l);
  solid(0, f.run - 0.05, w / 2, 0.06, f.a);
  solid(0, 0, w / 2, 0.06, f.b);
}

// ---------- the ground floor ----------
const GROUND = {
  rooms: [
    room("Атриум", [14, 7, 30, 30], ["terrazzo", 0xe0dace], PALE, { bare: true, sheet: "lvl:well" }),
    room("Продукты", [0, 17, 14, 30], ["tile", 0xdce4dc], ["tile", 0xe4ece4]), room("Склад магазина", [0, 9, 7, 17], ["concrete", 0xa8a69c], RAW), room("Аптека", [7, 9, 14, 17], ["checker", 0xc8ecdc], ["tile", 0xd8f0e6]),
    room("Разгрузка", [0, 0, 9, 9], ["concrete", 0x9c9a92], ["brick", 0xc0b0a4]), room("Щитовая", [9, 0, 14, 9], ["concrete", 0x84867e], ["concrete", 0x98a09a]),
    room("Электроника", [14, 0, 25, 7], ["plain", 0x28304a], ["metal", 0x3a4668]), room("Инструменты", [25, 0, 36, 7], ["concrete", 0xb4aea0], ["sheet", 0xc8a468]), room("Склад инструментов", [36, 0, 44, 7], ["concrete", 0x9a968c], RAW),
    room("Ювелирный", [30, 7, 37, 14], ["damask", 0x8a2a34], ["damask", 0x6a3040]), room("Кабинет автосалона", [37, 7, 44, 14], ["herring", 0xa87a50], ["plaster", 0xb8c0c4]), room("Автосалон", [30, 14, 44, 30], ["checker", 0xe8ecee], ["plaster", 0xd0d6da]),
  ],
  h: {
    0: [door(7.9, 1.2, { lock: "bar", hex: 0x5a7a72 }), high(11.5), high(17, 3), high(21.5, 3), high(28, 2.4), high(33, 2.4), high(40, 2.4)],
    7: [shutter(23.6, 2.3), arch(27.6, 3.4)], 9: [door(3.5, 1.5, { lock: "saw" })], 14: [door(40.5, 1.3, { leaf: "wood", hex: 0x7a4c34 })], 17: [door(3.5, 1.5, { lock: "saw" })],
    30: [shop(3.4, 5, { broken: true }), shop(9.6, 5.4), shop(16, 2.6), ["door", 19.4, 2.5, { leaf: "glass", metal: true, hex: 0xc8d2d4, mat: 0 }], shop(22, 1.6), ["door", 24.6, 2.5, { leaf: "glass", metal: true, hex: 0xc8d2d4, mat: 0 }], shop(28, 2.6), shop(33.6, 5.8), shop(40.6, 5.6)],
  },
  v: {
    0: [high(4.4), high(13), shop(22, 5), shop(27.4, 3.4)], 9: [door(4.6, 1.4)], 14: [door(8, 1.2, { hex: 0x5a7a72 }), arch(14.7, 2.4), shop(11.4, 3.2), arch(20.7, 4.4), shop(26.4, 5.4)],
    30: [shop(8.2, 1.3), shutter(10.5, 2.6), shop(12.8, 1.3), shop(17.4, 4.4), shutter(22, 3.6), shop(26.6, 4.4)], 36: [door(3.5, 1.4, { lock: "bar" })], 44: [high(3.4), high(10.4), shop(18.4, 5.4), shop(25.6, 5.4)],
  },
};
function ground(W, p) {
  const b = W.batch, live = { live: true }, tube = (x, z, t, o) => p("tube", x, z, t, { y: 2.7, hex: 0xfff2dc, ...o });
  b.on({ name: "lvl:well" }, () => {
    // The hall. What can be seen from the gallery belongs to a drawing of its own.
    p("basin8", 22, 14.5, 0); for (const [x, z, h] of [[18.5, 12.78, 4.3], [25.5, 12.78, 3.9], [18.45, 16.66, 3.8], [25.55, 16.66, 4.4]]) p("palm8", x, z, 0, { h, dry: h < 4 });
    for (const [x, z] of COLUMNS) p("column8", x, z, 0); p("info8", 22, 28.5, 0); p("kidtrain", 27.74, 26.3, 0);
    p("bench", 14.42, 17.2, E); p("bench", 29.58, 16, -E); p("trash", 14.7, 24.4, 0); p("suitcase", 20.4, 18.8, 0.4); p("suitcase", 24.8, 10.2, 1.4, { hex: 0x3f5a6a }); p("trolley8", 26.28, 18.72, 0.06, { full: true }); p("fallen8", 18.68, 24.4, 0.5); p("trolley8", 29.58, 18.9, 0.08); p("trolleys", 14.44, 29.17, 0, { n: 3, w: 0.6, d: 1.4 });
    p("mess", 20.4, 9.8, 0, { n: 6, r: 1.4 }); p("mess", 26, 22.6, 0, { n: 5 }); p("mess", 17.6, 20.2, 0, { n: 5 }); p("blood", 21.4, 19.2, 0.6, { art: "smear", w: 0.9, d: 3.2 }); p("blood", 25.2, 28.6, 0, { w: 1.6 }); p("blood", 16, 13.8, 1.2, { art: "smear", w: 0.8, d: 2.8 }); p("overturned", 25.02, 22.3, 0.2);
    for (const [x, z] of [[17.8, 29.42], [20.9, 29.42], [23.1, 29.42], [26.2, 29.42]]) p("thief8", x, z, 0);
    // In front of every shop lies its carpet.
    for (const [x, z, t, q] of [[15, 20.7, E, { w: 4.6, hex: 0x2f7a3c, text: "ПРОДУКТЫ" }], [14.9, 14.7, E, { w: 2.6, d: 1.1, hex: 0xe8f4ee, edge: 0x2a9a6a, ink: 0x1f8a5a, text: "АПТЕКА" }], [27.6, 7.95, 0, { w: 3.6, hex: 0xd87a1c, text: "ИНСТРУМЕНТЫ" }], [23.6, 7.9, 0, { w: 2.3, d: 1.1, hex: 0x14202c, edge: 0x1a9ac0, ink: 0x3ac8f0, text: "ТЕХНО" }], [29.05, 10.5, E, { w: 2.8, hex: 0x5a1420, edge: GOLD, ink: GOLD, text: "ЗОЛОТО" }], [28.9, 22, E, { w: 3.8, hex: 0x22262a, edge: 0xc8281c, ink: 0xf0f0ea, text: "АВТОСАЛОН" }]]) p("welcome", x, z, t, q);
  });
  for (const [x, z, hex, t, y] of [[19.2, 17.4, 0xc8303a, "-50%", 1.7], [22, 17.7, 0xe8a020, "ВЕСНА", 1.5], [24.8, 17.4, 0x2a7ac0, "-70%", 1.7]]) p("banner8", x, z, 0, { hex, text: t === "-70%" ? "-50%" : t, y });
  p("tvwall", 18.4, 7, 0, { w: 8.1 }); p("exit8", 14, 8, E, { y: 2.3 });
  p("front", 14, 20.7, E, { text: "ПРОДУКТЫ", hex: 0x6af070, board: 0x1c3a22, h: 0.56 }); p("front", 14, 13.4, E, { text: "АПТЕКА", hex: 0x4af0b0, board: 0x123a2c, h: 0.5, w: 5.4 }); p("front", 27.6, 7, 0, { text: "ИНСТРУМЕНТЫ", hex: 0xffa030, board: 0x33261a, h: 0.42, w: 4.6 }); p("knob8", 25.2, 7, 0, {}); p("knob8", 30, 11.97, -E, {}); p("knob8", 30, 24.1, -E, {}); p("front", 23.5, 7, 0, { text: "ТЕХНО", sick: [0, 3], hex: 0x4ad8ff, board: 0x101a28, h: 0.44, w: 2.6 });
  p("hang", 29.1, 10.5, 0.62, { text: "ЗОЛОТО", hex: 0xffc848, board: 0x3a0e16, trim: GOLD }); p("hang", 28.9, 21.2, 0.62, { text: "АВТОСАЛОН", hex: 0xff5a48, board: 0x1a1c20, h: 0.36 });
  tube(16, 20, E, { power: 20 }); tube(28, 20.4, E, { power: 20 }); tube(17.6, 28, 0); tube(26.4, 28.6, 0); tube(28.4, 13.4, E); tube(15.6, 11, E);
  // The supermarket. Whoever came here in the last days came running.
  for (const z of [20.4, 22.9, 25.4]) for (const x of [3.6, 6.82]) p("gondola", x, z, 0, { w: 3.2, loot: "grocery8" }); p("cooler", 0.46, 21.6, E, { w: 3.2, loot: "drink8" }); p("cooler", 0.46, 24.83, E, { w: 3.2, loot: "drink8" }); p("wallshelf", 8.84, 17.32, 0, { w: 4, loot: "grocery8" }); p("wallshelf", 12.38, 17.32, 0, { w: 3, loot: "grocery8" });
  for (const x of [2.9, 4.52, 6.14]) p("freezer", x, 28.3, 0, { loot: "frozen8" }); p("fruits", 10.9, 20, 0, {}); p("tower8", 9.3, 29.24, 0); for (const z of [23.6, 25.3, 27]) p("checkout", 11.6, z, 0); p("trolleys", 13.56, 28.98, 0, { n: 4, d: 1.8 }); p("trolley8", 8.74, 22.9, 0.06, { full: true }); p("fallen8", 8.98, 25.4, 0.05); p("mess", 5.4, 21.7, 0, { n: 9, r: 1.3 }); p("mess", 9.6, 22, 0, { n: 7 }); p("mess", 2.6, 26.8, 0, { n: 5 }); p("blood", 5, 26.8, 1.4, { art: "smear", w: 0.9, d: 3 }); p("strip", 7, 17.9, 0, { w: 13.6, d: 0.24, hex: 0x3a9a4a }); p("strip", 13.6, 24.4, 0, { w: 0.24, d: 11, hex: 0x3a9a4a });
  for (const [x, z] of [[3.4, 21.6], [8, 21.6], [3.6, 26.8], [9, 26.4], [12.4, 21.4]]) tube(x, z, 0, { hex: 0xf4fbf0, power: 21 });
  // Behind its grilles nobody was before.
  for (const [x, t] of [[0.42, E], [6.58, -E]]) for (const z of [10.64, 13.66]) p("bigrack", x, z, t, { w: 3, loot: "larder8" }); p("pallet7", 2.82, 13, 0.03, { loot: "larder8", title: "Паллета с едой" }); p("pallet7", 4.18, 13, -0.03, { loot: "larder8", title: "Паллета с едой" }); p("sacks", 0.64, 16.52, 0); tube(3.5, 12, 0); tube(3.5, 15.2, 0);
  // The pharmacy.
  p("pharmacy", 10.2, 12.3, 0, { w: 3.6 }); for (const x of [7.62, 8.59, 9.56]) p("medcab", x, 9.36, 0); p("wallshelf", 11.46, 9.32, 0, { w: 2.8, loot: "medicine", title: "Полка с лекарствами" }); p("wallshelf", 7.32, 15.18, E, { w: 3.4, loot: "medicine", title: "Полка с лекарствами" }); p("seats", 10.4, 16.6, P, { n: 4, hex: 0x3aa07a }); p("ficus", 13.66, 16.66, 0); p("mess", 11.8, 14.4, 0, { n: 7 }); p("blood", 9.6, 14.6, 0, { w: 1.6 }); p("poster", 9, 9, 0, { art: "wash", w: 0.5, h: 0.68, y: 1.95 }); tube(9.8, 11, 0, { hex: 0xe0fff2 }); tube(11.4, 15.2, 0, { hex: 0xe0fff2 });
  // Where the lorries were unloaded. A canister of petrol stands there for certain.
  p("forklift", 6, 4.2, 2.6); for (const z of [2.95, 4.13, 5.31]) p("pallet7", 0.8, z, 0.03, { loot: "store8", title: "Паллета с товаром" }); p("jerry", 8.66, 8.56, 0.3, { loot: "petrol", sure: { fuel: 1 } }); p("crates", 0.6, 0.56, 0, { loot: "depot7" }); p("rollgate8", 4.4, 0, 0, {}); p("barrel", 6.2, 8.56, 0, { hex: 0xa8543c }); p("barrel", 5.58, 8.56, 0, { hex: 0x4a6a78 }); p("trolleys", 8.56, 2.7, 0, { n: 5, d: 2 }); p("hatch", 4.5, 0.75, 0, { w: 4, d: 1.1 }); p("mess", 4, 5.4, 0, { n: 5, r: 1.1 }); p("boxes", 0.54, 8.54, 0, { loot: "store8" }); p("bulb", 7.8, 0, 0, { battery: 1, hex: 0xffb060, power: 12, far: 7 }); p("bulb", 0, 5.4, E); tube(4.6, 4.6, E);
  // What feeds all of it.
  p("dynamo", 12, 2.6, 0); p("switchboard", 9.36, 7.66, E, { w: 2.4 }); p("tank", 13.2, 6.58, 0, { hex: 0x8a5a44, w: 1.3, d: 1.5 }); p("barrel", 9.44, 0.44, 0, { hex: 0xa8543c }); p("spill", 12.8, 4.9, 0); p("bulb", 12.6, 0, 0, { battery: 1, hex: 0xff5030, power: 9, far: 6.5, flicker: 0.4 }); p("bulb", 9, 3, E, { power: 18 }); p("bulb", 10.4, 0, 0, { power: 18 }); p("word", 9, 1.4, E, { art: "diesel", w: 1.5, y: 2, plate: 0x4a5a44 }); p("mess", 11.2, 6.6, 0, { n: 3 });
  // Electronics.
  for (const [x, w] of [[16.58, 3], [19.6, 3], [22.52, 2.8]]) p("wallshelf", x, 0.32, 0, { w, hex: 0x46587a, goods: ["parts", "packs", "parts", "packs", "parts"], loot: "tech8", title: "Полка с техникой" }); p("gadgets", 17.4, 3.3, 0, {}); p("gadgets", 20.6, 3.3, 0, {}); p("arcade", 14.55, 2.68, E, {}); p("arcade", 14.55, 3.5, E, { hex: 0xb03a7a, glow: 0x3ad0e0 }); p("arcade", 14.55, 4.32, E, { hex: 0x2a8a5a, glow: 0xf09030 }); p("checkout", 23.92, 4.4, 0, {}); for (const z of [1.6, 5.4]) p("glowstrip", 19, z, 0, { l: 7.6 }); p("glowstrip", 15.4, 3.5, E, { l: 4, hex: 0xe04ad0 }); p("mess", 19, 4.6, 0, { n: 6 }); tube(17.4, 2, 0, { hex: 0xb8d8ff }); tube(21.6, 2, 0, { hex: 0xb8d8ff }); tube(19.4, 5.2, 0, { hex: 0xb8d8ff, power: 14 });
  // Tools.
  p("toolwall", 27.4, 0, 0, { w: 3 }); p("toolwall", 31.2, 0, 0, { w: 3 }); p("workbench", 27.4, 0.56, 0, { loot: "tools8" }); p("workbench", 31.2, 0.56, 0, { loot: "tools8" }); p("rack", 29.4, 3.6, 0, { w: 3, goods: "parts", loot: "tools8" }); p("rack", 33.2, 3.6, 0, { w: 2.6, goods: "parts", loot: "tools8" }); p("rack", 35.54, 5.76, -E, { w: 2.2, goods: "parts", loot: "tools8" }); p("wallshelf", 25.32, 3, E, { w: 3.2, hex: 0xc87a2a, goods: ["parts", "parts", "jars", "parts", "parts"], loot: "tools8", title: "Полка с инструментом" }); p("checkout", 33, 5.25, 0); p("barrow", 30.5, 6.5, E); p("hatch", 30.6, 6.3, 0, { w: 10, d: 0.5 }); for (const [x, z, h] of [[25.3, 6.72, 0xd84a34], [25.3, 6.38, 0x3a7ac8]]) p("bucket", x, z, 0, { hex: h, full: h }); p("mess", 31.4, 2.2, 0, { n: 4 }); tube(28.4, 2.2, 0); tube(32.6, 2.2, 0); tube(29, 5.4, 0);
  // Behind boards: what a car can be made of.
  p("rack", 38.94, 0.46, 0, { w: 3.6, goods: "parts", loot: "kit8" }); p("rack", 42.32, 0.46, 0, { w: 3, goods: "parts", loot: "kit8" }); p("rack", 43.55, 4.2, -E, { w: 3.2, goods: "parts", loot: "kit8" }); p("rocketbox", 38, 6.54, 0, { loot: 0 }); p("crates", 40.4, 6.44, 0.04, { loot: "kit8", title: "Ящик с листами", sure: { plate: 6 } }); p("tires", 36.6, 0.62, 0.3, { loot: 0 }); p("motor8", 40.2, 3.4, 0.4); tube(39.4, 2.4, 0); tube(41.6, 5, 0);
  // Gold.
  for (const [x, z] of [[32.6, 9.4], [34.34, 9.4], [32.6, 12.6], [34.34, 12.6]]) p("vitrine", x, z, z > 11 ? P : 0, {}); p("vitrine", 36.55, 11, -E, { w: 2.2 }); p("safe", 36.5, 7.46, 0, { loot: "safe8" }); for (const [x, z, g] of [[31.4, 7.34, 0x3aa0e8], [34, 7.34, 0x3ae080], [30.34, 13.66, 0xf04a5a]]) p("bust", x, z, z > 12 ? P : 0, { gem: g }); p("chandelier", 33.7, 11, 0); p("rug", 33.8, 11, 0, { w: 4.2, d: 1.5, hex: 0xc8a050 }); p("picture", 32.4, 7, 0, { art: "lake", w: 0.8, y: 1.6, frame: GOLD }); p("mess", 31.6, 11.6, 0, { n: 2 });
  // The car show and the room of the one who sold them.
  p("stage8", 37.4, 21.6, 0, {}); p("car", 40.5, 27.1, E - 0.2, { still: true, hex: 0x1c4a8a, kind: "hatch", leaves: 0, loot: 0 }); p("rims", 33.2, 14, 0, { n: 5 }); p("wallshelf", 37.6, 14.32, 0, { w: 2.8, hex: 0x3a4248, goods: ["parts", "parts", "parts", "parts", "parts"], loot: "kit8", title: "Полка с запчастями" }); p("motor8", 43.36, 14.56, 0); p("rack", 43.56, 19, -E, { w: 3, goods: "parts", loot: "kit8" }); p("desk", 33, 27.8, 0, { on: true, hex: 0x2a3036 }); p("office", 33, 28.4, P, { hex: 0xa8281c }); p("chair", 32.77, 27.24, 0, { pad: 0xa8281c }); p("chair", 33.23, 27.24, 0, { pad: 0xa8281c }); p("stander8", 30.38, 25.6, E, { text: "ТЕСТ", hex: 0x1c2024, ink: 0xf04a34, glow: 0xc8281c }); p("sofa", 36, 29.42, P, { hex: 0x22262a }); p("ficus", 30.34, 29.66, 0); for (const [x, z, t, l] of [[37.4, 17.4, 0, 9], [31.4, 21, E, 6]]) p("glowstrip", x, z, t, { l, hex: 0xff5040 }); p("mess", 34.4, 18.2, 0, { n: 4 }); for (const [x, z] of [[34, 18], [41, 18], [34, 25], [41, 24.4]]) tube(x, z, 0, { hex: 0xf0f6ff, power: 20 });
  p("desk", 39.4, 9.6, 0, { lamp: true, on: true, hex: 0x4a2f22 }); p("office", 39.4, 10.2, P, { hex: 0x2a2224 }); p("safebox8", 42.4, 7.46, 0, {}); p("scheme8", 39.6, 7, 0); p("files", 37.42, 7.4, E, { n: 1 }); p("sofa", 43.4, 11.5, -E, { hex: 0x5a3428 }); p("rug", 40.4, 11.6, 0, { w: 3.6, d: 2.2, hex: 0x9aaac8 }); p("coffee", 41.6, 12, E); p("ficus", 37.34, 13.66, 0); p("trophy", 37, 11.4, E, { boar: true }); p("bulb", 41, 7, 0, { hex: 0xffd8a0, y: 2.3 }); p("floorlamp", 43.7, 12.68, 0);
}

// Those who came for the screens have never gone home. As long as nobody disturbs them they see nothing else.
const TVS = [X8 + 18.4, Z8 + 7], FILM = [X8 + 37.2, Z8 + 22], crowd = (f, kind, at, list) => list.forEach(([x, z, k], i) => f(k || kind, x, z, { v: (i * 3 + 1) % 5, gaze: [at[0] + (X8 + x - at[0]) * 0.6, at[1]] }));
function groundfolk(f) {
  crowd(f, "citizen", TVS, [[15.2, 9.6], [16.1, 8.8], [17.3, 9.3], [18.1, 8.5], [19, 9.2], [19.9, 8.7], [20.8, 9.4], [21.6, 8.6], [15.9, 10.6, "walker"], [18.6, 10.3], [19.9, 10.5, "walker"], [21.4, 10.6], [23.6, 9.6], [16.9, 10.4]]);
  for (const [k, x, z] of [["citizen", 25.4, 17.6], ["citizen", 19.4, 17.4], ["citizen", 28.6, 12.6], ["citizen", 15.4, 19.4], ["sprinter", 22, 19.8], ["citizen", 21.8, 23.6], ["citizen", 28.6, 21.8], ["walker", 16.4, 23.4], ["citizen", 15.4, 27.6], ["screamer", 24.4, 26.6], ["citizen", 19.6, 28.6]]) f(k, x, z);
  // Shop by shop. The butcher of the supermarket is still at work.
  for (const [k, x, z] of [["bloater", 4.4, 27.1], ["citizen", 2.4, 21.6], ["citizen", 9.4, 21.5], ["citizen", 5.6, 24.2], ["brute", 9.2, 26.6], ["citizen", 12.6, 22], ["citizen", 2, 24.2], ["spitter", 10.4, 10.7], ["patient", 9.4, 14.6], ["patient", 12.8, 12.6], ["citizen", 11.2, 15.4], ["heavy", 3.5, 15.2], ["walker", 5.2, 11.6], ["walker", 3.2, 4.4], ["heavy", 5.4, 6.4], ["walker", 7.8, 5.6], ["walker", 11.4, 5.4],
    ["citizen", 17.8, 4.6], ["citizen", 21.6, 1.8], ["leaper", 22.4, 5.4], ["citizen", 27, 4.4], ["heavy", 31.4, 5], ["citizen", 34.2, 1.8], ["walker", 28.4, 2], ["brute", 38.6, 3.6], ["heavy", 42, 5.2], ["cop", 34, 11], ["cop", 32, 8.6], ["riot", 31.6, 10.4], ["brute", 40.6, 12.4], ["citizen", 32.4, 18], ["citizen", 34.4, 24.4], ["citizen", 42, 22], ["heavy", 39.4, 17.2], ["citizen", 36, 27.6], ["sprinter", 41.4, 16.6]]) f(k, x, z);
}
function upperfolk(f) {
  for (const [k, x, z] of [["citizen", 15.8, 10.6], ["citizen", 20.4, 19.2], ["sprinter", 24.6, 19.4], ["citizen", 28.6, 10.2], ["cop", 28.4, 17.8], ["citizen", 15.6, 27.2], ["citizen", 20.2, 27.6], ["sprinter", 28.2, 28.4], ["citizen", 21.6, 9.6],
    ["leaper", 4.6, 3.6], ["leaper", 9.2, 4], ["leaper", 6, 8.6], ["leaper", 12.4, 5.4], ["citizen", 8.5, 24.4], ["citizen", 4.8, 22.8], ["bloater", 6.6, 25.8], ["citizen", 11.8, 26], ["citizen", 3.2, 26], ["citizen", 8.4, 28.8], ["citizen", 12.4, 23], ["patient", 1.8, 24.2],
    ["citizen", 17.6, 5], ["medic", 19, 2.4], ["soldier", 29, 3.8], ["soldier", 32.4, 5.4], ["cop", 33.8, 3.4], ["soldier", 39.6, 4], ["sprinter", 34, 11.8], ["sprinter", 38, 10], ["sprinter", 41.6, 12], ["citizen", 32.4, 9.2], ["citizen", 36, 18.8], ["citizen", 39.4, 17.6], ["heavy", 42.2, 19.4], ["citizen", 33.2, 18]]) f(k, x, z);
  // Among the dummies stand three who are none.
  for (const [k, x, z, at] of [["citizen", 12.2, 17, [14, 17]], ["citizen", 10.8, 13.2, [12, 20]], ["citizen", 7.4, 17.6, [7.4, 12]], ["citizen", 2.4, 16, [2.4, 19]]]) f(k, x, z, { gaze: [X8 + at[0], Z8 + at[1]] });
  // Whoever came to see the film has never left. Those who hear sit among them.
  crowd(f, "citizen", FILM, [[33.4, 25.95], [35.2, 25.95], [38, 25.95], [41, 25.95], [34.4, 27.52], [39.2, 27.52], [32.8, 24.6, "walker"], [36.4, 29, "walker"]]); for (const [x, z] of [[36.4, 25.95], [40.4, 27.52], [33.8, 29]]) f("listener", x, z);
}

// ---------- the upper floor ----------
const UPPER = {
  high: 2.7, plinth: 0, wells: WELLS,
  rooms: [
    room("Галерея", [14, 7, 30, 30], ["terrazzo", 0xe8e2d4], PALE, { bare: true }), room("Игрушки", [0, 0, 14, 11.5], ["floor", 0xf0cc58], ["stripes", 0xf8dc78]), room("Одежда", [0, 11.5, 14, 20], ["herring", 0xe0c4a8], ["plaster", 0xf0d4d0]), room("Фудкорт", [0, 20, 14, 30], ["checker", 0xf0d8c8], ["tile", 0xf0e0c0]),
    room("Книги", [14, 0, 22, 7], ["floor", 0xb88258], ["damask", 0x54785c]), room("Лестница на крышу", [22, 0, 25.5, 7], ["concrete", 0xa8a69c], ["plaster", 0xb8b4a0]), room("Охотник", [25.5, 0, 36, 7], ["plank", 0xb08860], ["plank", 0x7f9464]), room("Кладовая охотника", [36, 0, 44, 7], ["concrete", 0x8a8c84], ["sheet", 0x7a8a68]),
    room("Спорт", [30, 7, 44, 15], ["plain", 0x4a86c0], ["plaster", 0xf0b078]), room("Мебель", [30, 15, 44, 22], ["floor", 0xc8b090], ["plaster", 0xa8ccc8]), room("Кинотеатр", [30, 22, 44, 30], ["fabric", 0x9a3440], ["damask", 0x7a2c3c]),
  ],
  h: {
    0: [high(4, 3), high(10, 3), high(18, 3), high(30, 3), high(40, 2)], 7: [shop(16, 3.2, { top: 2.2 }), arch(19.9, 2.8, { top: 2.2 }), door(23.7, 1.3, { hex: 0x6a7f5c, lock: "guard8", swing: 1 }), shutter(27.8, 2.7, { top: 2.2 })],
    30: [shop(3.6, 5, { top: 2.2 }), shop(9.8, 5, { top: 2.2, broken: true }), shop(17.8, 5.4, { top: 2.2 }), shop(26, 5.4, { top: 2.2 })],
  },
  v: {
    0: [high(3), high(8), high(14), high(18), shop(25, 5, { top: 2.2 })], 14: [arch(9.3, 3.4, { top: 2.2 }), arch(13.6, 3, { top: 2.2 }), shop(17.5, 3.8, { top: 2.2 }), arch(25, 7.4, { top: 2.25 })], 36: [door(3.5, 1.4, { lock: "saw" })],
    30: [arch(9.8, 3.4, { top: 2.2 }), shop(13.2, 2.4, { top: 2.2 }), arch(18.5, 3.6, { top: 2.2 }), ["door", 26.4, 2, { leaf: "wood", hex: 0x7a2028, metal: true, mat: 0 }]], 44: [high(3.4), high(11, 3), shop(18.4, 4, { top: 2.2 })],
  },
};
function upper(W, p) {
  const tube = (x, z, t, o) => p("tube", x, z, t, { y: 2.35, hex: 0xfff2dc, ...o });
  // Glass along both holes, open where the escalators arrive.
  for (const [x, z, l, t] of [[22, 11, 10, 0], [22, 18, 10, 0], [17, 14.5, 7, E], [27, 14.5, 7, E], [17, 23.4, 5.6, E], [27, 23.4, 5.6, E], [22, 26.2, 10, 0], [18.22, 20.6, 2.4, 0], [22, 20.6, 2.46, 0], [25.78, 20.6, 2.4, 0]]) p("parapet", x, z, t, { l });
  W.solids.push(...[[17, 11, 27, 18], [17, 20.6, 19.4, 26.2], [20.8, 20.6, 23.2, 26.2], [24.6, 20.6, 27, 26.2]].map(([a, c, d, e]) => ({ x: X8 + (a + d) / 2, z: Z8 + (c + e) / 2, hw: (d - a) / 2, hd: (e - c) / 2, turn: 0 })));
  for (const [x, z, t, q] of [[14.95, 9.3, E, { w: 3.4, hex: 0xe84a3a, edge: 0xf0c030, text: "ИГРУШКИ" }], [14.95, 13.6, E, { w: 3, hex: 0xf0b8c0, ink: 0x7a2a3a, text: "ОДЕЖДА" }], [14.95, 25, E, { w: 5, hex: 0xc8402c, text: "ФУДКОРТ" }], [19.9, 7.95, 0, { w: 2.8, hex: 0x3a5a40, ink: 0xf0dca0, text: "КНИГИ" }], [27.8, 7.95, 0, { w: 2.9, hex: 0x4a5a2c, edge: 0x2a2418, ink: 0xf0a040, text: "ОХОТНИК" }], [29.05, 9.8, E, { w: 3.4, hex: 0x2a5ab0, ink: 0xf0c030, text: "СПОРТ" }], [29.05, 18.5, E, { w: 3.6, hex: 0x2a8a86, text: "МЕБЕЛЬ" }], [29.05, 26.4, E, { w: 2.6, hex: 0x7a1c24, edge: GOLD, ink: 0xffd860, text: "КИНО" }]]) p("welcome", x, z, t, q);
  p("knob8", 29.55, 7, 0, {}); p("front", 14, 9.3, E, { text: "ИГРУШКИ", sick: [1, 2, 5], hex: [0xff5a48, 0xffc838, 0x5ae070, 0x4aa8ff, 0xff8a30, 0xe070ff, 0xff5a48], board: 0x2a2440, y: 2.12, h: 0.5 }); p("front", 14, 15.6, E, { text: "ОДЕЖДА", hex: 0xffc0d0, board: 0x4a2430, y: 2.12, h: 0.48, w: 5.6 }); p("front", 14, 25, E, { text: "ФУДКОРТ", hex: 0xffb040, board: 0x4a1a14, y: 2.12, h: 0.54, w: 6 }); p("front", 18.4, 7, 0, { text: "КНИГИ", hex: 0xffe0a0, board: 0x20382a, y: 2.12, h: 0.48, w: 5 }); p("front", 27.8, 7, 0, { text: "ОХОТНИК", sick: [2, 0, 1], hex: 0xff9a38, board: 0x2c3420, y: 2.12, h: 0.42 });
  p("hang", 29, 10.6, 0.62, { text: "СПОРТ", hex: 0x6ab8ff, board: 0x142a50, y: 2 }); p("hang", 29, 18.8, 0.62, { text: "МЕБЕЛЬ", hex: 0x6af0e0, board: 0x123a38, y: 2 }); p("hang", 28.9, 27, 0.62, { text: "КИНО", hex: 0xffd860, board: 0x5a141c, trim: GOLD, y: 2 }); p("exit8", 22.6, 7, 0, { y: 2.2, light: 0 });
  p("bench", 16.02, 29.52, P); p("bench", 29.56, 22.5, -E, {}); p("ringseat", 22, 28.72, 0, { h: 2.5 }); p("ficus", 14.36, 20.9, 0); p("ficus", 29.64, 21.38, 0); p("ficus", 29.64, 15.6, 0); p("vending", 14.64, 29.44, P, { hex: 0x2f6ea0 }); p("photo8", 25.6, 29.42, P); p("trash", 28.3, 29.5, 0); p("bin", 16.34, 19.06, 0); p("stander8", 24.4, 9.2, 0.3); p("overturned", 18.6, 9.4, 0.4); p("suitcase", 26, 19.28, 0.5); p("trolley8", 15.4, 22.4, 0.4); p("mess", 20, 19.4, 0, { n: 5, r: 1.1 }); p("mess", 28.4, 12.6, 0, { n: 5 }); p("mess", 15.6, 17.4, 0, { n: 4 }); p("blood", 25, 9.2, 1.2, { art: "smear", w: 0.8, d: 3 }); p("blood", 15.4, 11.6, 0, { w: 1.4 }); p("thief8", 13.82, 7.5, 0); p("closed", 25.4, 8.6, 0.2, {});
  for (const [x, z, t] of [[15.6, 11.6, E], [15.6, 19, E], [28.4, 13.4, E], [28.4, 20.4, E], [19, 9, 0], [25, 9, 0], [19, 28.4, 0], [25.6, 27.6, 0]]) tube(x, z, t, { power: 16 });
  // Toys. He in the corner has seen all of it.
  p("bigbear", 2.46, 2.46, 0.7); p("railway", 7.96, 6.3, 0); [6.58, 8.6, 10.62].forEach((x, i) => p("toys8", x, 0.34, 0, { w: 2, hex: [0xf0c030, 0xe84a3a, 0x3a8ad8][i] })); p("toys8", 0.34, 6.8, E, { w: 2 }); p("toys8", 0.34, 8.82, E, { w: 2, hex: 0x3ab05a }); p("ballpool", 11.4, 3.3, 0.2); p("foam", 3.6, 9.4, 0, { n: 4, m: 3 }); p("cubes8", 3.4, 10.9, 0); p("carousel", 4.5, 6.3, 0, { solid: 1, w: 1.9, d: 1.9 }); p("balloons", 12.8, 7, 0); p("balloons", 5.6, 1, 0); p("checkout", 11.2, 9.6, 0); p("teddy", 1.2, 4.6, 0.8, { hex: 0xd8a870 }); p("blocks", 4.4, 9.2, 0.4); p("mess", 8.6, 8.6, 0, { n: 6 }); p("blood", 9.8, 7.8, 0, { w: 1.5 }); for (const [x, z] of [[3.6, 4.4], [8.4, 3], [8.4, 8.4], [12.4, 9]]) tube(x, z, 0, { hex: 0xfff0b8, power: 18 });
  // Clothes: three of them still stand in the window.
  for (const [z, o] of [[15.78, { top: 0xb8303a, dress: true }], [17.24, { top: 0x2a4a7a, low: 0x20242a, hat: 0xc8b080 }], [18.7, { top: 0xf0c848, dress: true, arm: 0.6 }]]) p("dummy", 13.6, z, E, o); for (const [x, z, k] of [[4, 14.3, 0], [5.82, 14.3, 2], [4, 16.6, 4], [5.82, 16.6, 1], [8.4, 18.4, 3]]) p("rail", x, z, 0, { k, w: 1.8 }); p("folded", 9, 14, 0, {}); p("folded", 10.6, 16.4, E, {}); p("wallshelf", 4.6, 11.82, 0, { w: 3.6, hex: 0xf0e8e0, goods: [null, null, null, null, null], loot: "fashion8", title: "Полка с одеждой" }); p("wallshelf", 8.22, 11.82, 0, { w: 3.6, hex: 0xf0e8e0, goods: [null, null, null, null, null], loot: "fashion8", title: "Полка с одеждой" }); [13.5, 14.67, 15.84].forEach((z, i) => p("cabin", 0.66, z, E, { cloth: [0x3a5a7a, 0x9a3a4a, 0x3a5a7a][i] })); p("tallmirror", 0.34, 16.84, E); p("dummy", 11.6, 12.9, 0.3, { top: 0x5a7a5c, low: 0x3a342c }); p("checkout", 5, 18.56, 0); p("mess", 7.4, 15.4, 0, { n: 5 }); p("overturned", 10.9, 19.58, E); for (const [x, z] of [[4.6, 13.2], [9.4, 13], [5, 17.8], [11, 17.8]]) tube(x, z, 0, { hex: 0xffe8e4, power: 18 });
  // Where one ate.
  p("eatery", 1.84, 20.57, 0, { w: 3.4, text: "БУРГЕР", loot: "canteen", title: "Прилавок с едой" }); p("eatery", 6.22, 20.57, 0, { w: 3.4, text: "ПИЦЦА", hex: 0x2a7a3c, ink: 0xffe0a0, loot: "canteen", title: "Прилавок с едой" }); p("eatery", 10.3, 20.57, 0, { w: 2.8, text: "ЧАЙ", hex: 0x2a5a9a, ink: 0xc8f0ff, loot: "canteen", title: "Прилавок с едой" }); for (const [x, z] of [[3, 24.3], [6.6, 24.3], [10.2, 24.3], [3, 27.4], [6.6, 27.4], [10.2, 27.4]]) p("diner", x, z, wob(0.16), { hex: [0xc8402c, 0xf0b030, 0x2a7a3c][round(x) % 3], set: z > 26 ? 0 : 1 }); p("palm8", 0.68, 22.54, 0, { h: 2.3 }); p("palm8", 0.68, 29.32, 0, { h: 2.2, dry: true }); p("vending", 0.52, 25.6, E, { hex: 0xb03a30 }); p("vending", 0.52, 26.57, E, { hex: 0x2f6ea0 }); p("bin", 13.66, 29.66, 0); p("trash", 1.6, 29.2, 0); p("mess", 8.6, 25.8, 0, { n: 8, r: 1.3 }); p("mess", 4.6, 26, 0, { n: 6 }); p("blood", 8.4, 23, 1.5, { art: "smear", w: 0.9, d: 3 }); for (const [x, z] of [[3.4, 22.6], [8.4, 22.6], [4.6, 26], [10, 26]]) tube(x, z, 0, { power: 18 });
  // Books. On the table of the one who sold them lies one he can learn from.
  for (const [x, w] of [[15.42, 2.6], [18.14, 2.8]]) p("bookshelf", x, 0.3, 0, { w, hex: 0x6a4028 }); p("bookshelf", 14.32, 3.4, E, { w: 3, hex: 0x6a4028 }); p("bookisle", 16.8, 3.7, 0, { w: 2.6 }); p("desk", 21.1, 1.46, 0, { lamp: true, pc: 0, hex: 0x5a3626, loot: 0 }); p("bookpile", 19.4, 4.4, 0); p("globe", 21.52, 3.18, 0); p("armchair", 21.42, 5.1, -E, { hex: 0x7a4a34 }); p("floorlamp", 21.72, 5.74, 0); p("rug", 19.6, 5, 0, { w: 2.6, d: 1.6, hex: 0x7a3a34 }); p("bookpile", 15.2, 5.8, 1); tube(16.6, 2, 0, { hex: 0xffdca0 }); tube(20, 3.4, 0, { hex: 0xffdca0 });
  // The stairs to those who live on the roof: they have made a wall of whatever they had.
  p("crates", 22.58, 0.54, 0, { loot: 0 }); p("sandbags8", 22.62, 2.5, 0, {}); p("seat8", 22.38, 5.04, 0, { crate: 1 }); p("bulb", 22, 4.2, E, { battery: 1, hex: 0xffc070, power: 13, far: 6 }); p("lantern", 22.5, 2.5, 0, { lift: 0.7 }); p("tag", 23, 0, 0, { art: "tagAlive", w: 1.8, h: 0.74, y: 1.1 }); p("bedroll", 22.58, 3.8, 0, {});
  // The hunter.
  p("counter", 31.36, 2.5, 0, { w: 4, hex: 0x5a3e2a, top: "grain", topHex: 0x8a6444, loot: "hunter8", title: "Прилавок охотника", things: 0 }); p("armsrack", 29.62, 0.32, 0, { w: 2.5, loot: "guns8", title: "Стойка с ружьями" }); p("armsrack", 32.14, 0.32, 0, { w: 2.5, loot: "guns8", title: "Стойка с ружьями" }); p("knives", 34.6, 4.64, -E, {}); p("camo", 30.8, 0, 0, { w: 5.6 }); p("trophy", 34.4, 0, 0, {}); p("trophy", 25.5, 2.2, E, { boar: true }); p("trophy", 25.5, 4.6, E, {}); p("pelt", 29.8, 4.8, 0.4); p("crates", 35.42, 0.54, 0, { loot: "hunter8", title: "Ящик с порохом" }); p("wallshelf", 34.38, 6.68, P, { w: 3, hex: 0x5a4630, goods: ["parts", "packs", "parts", "tins", null], loot: "hunter8", title: "Полка охотника" }); p("tent8", 26.98, 1.48, 0, { hex: 0x6a7a4a, h: 1.7, solid: 1 }); tube(29.6, 3.6, 0, { hex: 0xffe0a8 }); tube(33.4, 3.2, 0, { hex: 0xffe0a8 });
  p("armsrack", 39.4, 0.34, 0, { w: 3.6, loot: "guns8" }); p("rack", 43.56, 2.6, -E, { w: 3.2, loot: "arsenal" }); p("rack", 39.72, 6.56, P, { w: 3.6, loot: "arsenal", sure: { powder: 10 } }); p("crates", 43.42, 0.54, 0, { loot: "arsenal", title: "Ящик с патронами" }); p("rocketbox", 37, 6.56, 0, { loot: 0 }); tube(40, 3.4, 0, { power: 20 });
  // Sport: a court, a wall to climb, and what one hits with.
  p("climb", 39.6, 7, 0, { w: 7.6, h: 2.66 }); p("crash", 37.9, 7.8, 0, {}); p("crash", 40.32, 7.8, 0, { hex: 0xc8402c }); p("ballbin", 30.62, 7.62, 0); p("batrack", 31.96, 7.34, 0, {}); p("dumbbells", 43.6, 10.9, -E); p("treadmill", 34.7, 13.94, P); p("treadmill", 35.56, 13.94, P); p("wallshelf", 40.4, 14.66, P, { w: 3.6, hex: 0xf0f0ea, goods: [null, null, null, null, null], loot: "sport8", title: "Полка со снаряжением" }); p("wallshelf", 43.66, 13.84, -E, { w: 2, hex: 0xf0f0ea, goods: [null, null, null, null, null], loot: "sport8", title: "Полка со снаряжением" }); p("bike", 31.02, 14.6, E, { hex: 0xd84a34 }); p("folded", 36.4, 10.9, 0, { hex: 0xf0f0ea, loot: "sport8", title: "Стол со снаряжением" }); for (const [x, z, w, d] of [[39, 11.4, 9, 0.08], [34.4, 11.4, 0.08, 4.4], [39, 9.4, 9, 0.08], [39.4, 13.4, 8.4, 0.08], [41, 11.4, 0.08, 4]]) p("strip", x, z, 0, { w, d, hex: 0xf4f4ec }); p("hoop", 43.7, 9, -E); p("ball", 38.6, 12.4, 0); p("ball", 34.8, 9.6, 0, { hex: 0xf0f0ea }); p("mess", 32.6, 10.2, 0, { n: 3 }); for (const [x, z] of [[34, 9.6], [40, 9.8], [35, 13], [41, 13]]) tube(x, z, 0, { hex: 0xf0f8ff, power: 18 });
  // Furniture: rooms without a house around them.
  p("bed", 42.84, 15.88, -E, { hex: 0xc8a0a0 }); p("nightstand", 43.6, 16.86, 0, {}); p("wardrobe", 41.12, 15.4, 0, { hex: 0xb08a68 }); p("rug", 41.2, 17.4, 0, { w: 2.4, d: 2, hex: 0x8aa0b8 }); p("floorlamp", 40.3, 15.32, 0); p("sofa", 36.6, 15.58, 0, { hex: 0x2a8a86 }); p("rug", 36.6, 17.2, 0, { w: 3, d: 2, hex: 0xe0a848 }); p("coffee", 36.6, 17.3, 0); p("armchair", 34.64, 17.34, E, { hex: 0xd88a3a }); p("bookshelf", 33.98, 15.34, 0, { w: 1.3 }); p("dresser", 32.68, 15.4, 0, { mirror: true }); p("table", 34.6, 19.9, 0, { w: 1.7, d: 0.9, cloth: "plaid" }); for (const [x, z, t] of [[33.9, 19.28, 0], [35.3, 19.28, 0], [34.6, 20.52, P]]) p("chair", x, z, t, { pad: 0x2a8a86 }); p("counter", 40.4, 21.6, P, { w: 3, sink: 0.5, hex: 0xe8e4d8 }); p("fridge", 42.3, 21.5, P); p("rug", 40.4, 20, 0, { w: 2.6, d: 1.2, hex: 0x5a7a5a }); p("desk", 43.5, 19.4, -E, { lamp: true, pc: 0 }); p("pricetag", 38.6, 16.6, 0.4, {}); p("pricetag", 33.4, 18.6, 0.2, {}); p("pricetag", 38.4, 20.2, 0.3, {}); p("mess", 37.6, 19.4, 0, { n: 4 }); for (const [x, z] of [[33.4, 18], [37.4, 18.6], [41.6, 19]]) tube(x, z, 0, { hex: 0xffe4c0, power: 18 });
  // The film still runs. Some have never gone home.
  p("silver8", 37.2, 22, 0, { w: 9 }); for (const z of [25.16, 26.73, 28.3]) for (const x of [34.4, 37.21, 40.02]) p("chairs7", x, z, P, { n: 5, w: 2.8, k: round(x + z) }); p("projector", 43.42, 29.36, 0.3); p("strip", 37.2, 24, 0, { w: 12, d: 0.06, hex: 0xc8a030 }); p("ficus", 43.64, 22.36, 0); for (const z of [24.6, 28.6]) p("bar8", 31.4, z, 0); p("rope8", 31.4, 26.6, E, { l: 4 }); p("mess", 35.4, 24.2, 0, { n: 9, r: 1.4 }); p("bulb", 30, 23.4, E, { hex: 0xff9a50, power: 8, far: 5 }); p("bulb", 43, 22, 0, { hex: 0xff9a50, power: 8, far: 5 });
  p("popcorn", 29.46, 29.3, -E);
}

// ---------- the front ----------
// Seen from the car park: light walls and dark glass, over the doors a frame as high as three floors with the name of the
// house. b stands in the middle of it. H: where the first floor ends.
function front(W, b, w, d) {
  const H = HALL, top = 5.95, steel = 0x39454b, cream = 0xe8e2d4, glass = 0x20323a, face = (turn, len, dep, draw) => b.frame(0, 0, 0, 0, turn, 0, () => draw(len, dep));
  // Behind and on the side nobody sees a wall will do.
  b.box("plaster", 0xc8c2b4, 0, H, -d + 0.1, 2 * w, top - H, 0.2).box("plaster", 0xc8c2b4, -w + 0.1, H, 0, 0.2, top - H, 2 * d - 0.4);
  face(0, 2 * w, d, (l, z) => {
    b.box("*metal", steel, 0, H - 0.06, z + 0.12, l + 0.5, 0.26, 0.5).box("plaster", cream, 0, H + 0.2, z, l, 0.5, 0.24).box("plaster", cream, 0, top - 0.55, z, l, 0.55, 0.24).box("*metal", steel, 0, top - 0.04, z + 0.06, l + 0.4, 0.12, 0.4);
    for (let i = 0; i < 16; i++) { const x = -l / 2 + (i + 0.5) * (l / 16); if (Math.abs(x) < 6) continue; if (i % 4 === 1) b.box("sheet", [0xb8603c, 0x3a7a80, 0xc89a40][(i >> 2) % 3], x, H + 0.7, z + 0.02, l / 16, top - H - 1.2, 0.2); else { b.box("*plain", glass, x, H + 0.7, z - 0.04, l / 16 - 0.06, top - H - 1.25, 0.16).box("*metal", steel, x - l / 32, H + 0.7, z + 0.06, 0.07, top - H - 1.25, 0.18); if (rand() < 0.2) b.smear("web", 0xffffff, x + 0.2, H + 1, z + 0.05, 1.1, 1.1, 0, 0.7); } }
    W.sparks8(b, () => b.box("!plain", 0x4ac8e8, 0, H + 0.03, z + 0.375, l + 0.3, 0.06, 0.02));
    // The frame over the doors.
    b.box("*metal", 0x2a3438, 0, H, z + 0.3, 13, 5.1, 0.5).box("*plain", 0x18262e, 0, H + 0.2, z + 0.54, 12.4, 4.7, 0.06); for (const s of [-1, 1]) b.box("plaster", 0xf0eade, s * 6.6, 0, z + 0.5, 0.5, H + 5.3, 1.1); b.box("plaster", 0xf0eade, 0, H + 5.1, z + 0.5, 13.7, 0.5, 1.1);
    for (let i = 1; i < 9; i++) b.box("*metal", 0x4a5a62, -6.2 + i * 1.38, H + 2.6, z + 0.58, 0.05, 2.3, 0.05); for (const y of [2.6, 3.35, 4.1]) b.box("*metal", 0x4a5a62, 0, H + y, z + 0.58, 12.4, 0.05, 0.05);
    // One letter hangs by one screw, one has gone dark for ever.
    const each = (i) => (i === 5 ? { tilt: -0.24, y: -0.16 } : {}), q = { y: H + 0.62, z: z + 0.72, h: 1.55, t: 0.26, d: 0.2 }; b.on({}, () => write(b, "МЕРИДИАН", { ...q, m: "*plain", hex: dull(0xffb43c, 0.5), each })); W.sparks8(b, () => write(b, "МЕРИДИАН", { ...q, z: z + 0.735, hex: 0xffb43c, each: (i) => ({ ...each(i), off: i === 2 }) })); b.box("*metal", 0xf0b43c, 0, H + 0.36, z + 0.66, 11.4, 0.09, 0.14);
  });
  face(E, 2 * d, w, (l, z) => {
    b.box("*metal", steel, 0, H - 0.06, z + 0.12, l + 0.5, 0.26, 0.5).box("plaster", cream, 0, H + 0.2, z, l, top - H - 0.2, 0.22).box("*metal", steel, 0, top - 0.04, z + 0.06, l + 0.4, 0.12, 0.4);
    for (let i = 0; i < 10; i++) { const x = -l / 2 + (i + 0.5) * (l / 10); b.box("*metal", 0xc8c2b4, x - l / 20, H + 0.2, z + 0.12, 0.06, top - H - 0.3, 0.04); if (i % 3 === 2) b.box("*plain", glass, x, H + 0.9, z + 0.03, l / 10 - 0.5, 1.2, 0.2); }
    // What it was worth to them once: a picture as high as the wall, the wind has torn it.
    b.box("canvas", 0xc83038, -4.6, H - 1.2, z + 0.26, 6.4, 3.6, 0.03).box("canvas", 0xf0c848, -4.6, H - 1.2, z + 0.265, 6.4, 0.5, 0.03); write(b, "-50%", { x: -4.6, y: H + 0.4, z: z + 0.29, h: 1.3, t: 0.24, d: 0.02, m: "plain", hex: 0xfff4d8 });
  });
  return top - H + 1.2;
}
// The same walls down to the ground, for somebody who looks over the edge of the roof.
function skirt(W) {
  const b = W.batch, [x0, z0, x1, z1] = [X8, Z8, X8 + 44, Z8 + 30]; b.name = "skirt:mall";
  for (const [x, z, turn, l] of [[(x0 + x1) / 2, z1, 0, 44], [x1, (z0 + z1) / 2, E, 30]]) { b.at(x, z, turn).face("plaster", 0xe0dacc, [[-l / 2, 0, 0.14], [l / 2, 0, 0.14], [l / 2, HALL, 0.14], [-l / 2, HALL, 0.14]]); for (let i = 0; i < l / 5.5; i++) b.box("*plain", 0x20323a, -l / 2 + 2.9 + i * 5.5, 0.4, 0.13, 4.6, 2, 0.08); }
  b.name = "";
}
// A ceiling that is there only for the sun: it throws a shadow, and nobody sees it. holes: where the light comes through.
function ceiling(W, y, holes, bars = [], sides = []) {
  const pos = [], idx = [], quad = (a, c, d, e) => { const n = pos.length / 3; pos.push(X8 + a, y, Z8 + c, X8 + d, y, Z8 + c, X8 + d, y, Z8 + e, X8 + a, y, Z8 + e); idx.push(n, n + 2, n + 1, n, n + 3, n + 2); };
  let list = [[0, 0, 44, 30]]; for (const [a, c, d, e] of holes) list = list.flatMap(([x0, z0, x1, z1]) => (a >= x1 || d <= x0 || c >= z1 || e <= z0 ? [[x0, z0, x1, z1]] : [[x0, z0, a, z1], [d, z0, x1, z1], [a, z0, d, c], [a, e, d, z1]].filter(([p, q, r, s]) => r > p && s > q))); list.forEach((q) => quad(...q));
  for (const [a, c, d, e] of bars) quad(a, c, d, e);
  for (const [a, c, d, e, low] of sides) { const n = pos.length / 3; pos.push(X8 + a, y, Z8 + c, X8 + d, y, Z8 + e, X8 + d, low, Z8 + e, X8 + a, low, Z8 + c); idx.push(n, n + 1, n + 2, n, n + 2, n + 3); }
  const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(pos, 3)); g.setAttribute("normal", new T.Float32BufferAttribute(pos.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3)); g.setIndex(idx);
  const mat = new T.MeshBasicMaterial({ colorWrite: false, depthWrite: false, side: T.DoubleSide }), m = new T.Mesh(g, mat);
  m.castShadow = true; m.visible = false; m.frustumCulled = false; m.renderOrder = -1; W.root.add(m); W.junk.push({ material: { dispose() { g.dispose(); mat.dispose(); } } });
  return m;
}

// ---------- the place ----------
const OWN = {
  // The safe in the room behind the cars: the drawing lies in it, see works8.js.
  safebox8: [0.95, 0.7, 1.3, (b, o, W) => {
    // What it looks like once it is open: a hollow, and the door beside it.
    const [X, Z] = W.world(0, 0), g = W.own(new T.Group(), X, b.Y, Z, o.turn || 0), q = new Batch(); q.at(0, 0); q.box("plain", 0x0c0e10, 0, 0.12, 0.36, 0.76, 1.02, 0.012).box("*metal", 0x6a767c, 0, 0.6, 0.37, 0.74, 0.02, 0.03).box("*metal", GOLD, 0.2, 0.62, 0.37, 0.16, 0.06, 0.03).box("*metal", GOLD, 0.16, 0.68, 0.37, 0.16, 0.06, 0.03).box("*plain", 0xe8e0c8, -0.2, 0.14, 0.37, 0.2, 0.12, 0.03).frame(-0.4, 0.1, 0.36, 0, -1.9, 0, () => q.box("*metal", 0x46545c, 0.39, 0, 0, 0.78, 1.06, 0.06).cyl("*metal", GOLD, 0.3, 0.46, 0.03, 0.1, 0.05, 16, 0.08, E));
    W.safe8 = q.mesh(); W.safe8.visible = did(W.state, "plan"); g.add(W.safe8);
    b.soft("*metal", 0x2f3a40, 0, 0, 0, 0.94, 1.26, 0.66, 0.04).box("*metal", 0x46545c, 0, 0.1, 0.335, 0.78, 1.06, 0.05).cyl("*metal", GOLD, -0.1, 0.56, 0.37, 0.1, 0.05, 16, 0.08, E).rod("*metal", CHROME, 0.2, 0.52, 0.4, 0.2, 0.82, 0.4, 0.02, 6).box("*plain", 0xc8281c, 0, 1.02, 0.362, 0.5, 0.05, 0.004);
  }],
  sandbags8: [1, 0.6, 0.7, (b) => { for (let y = 0; y < 3; y++) for (let k = 0; k < 2; k++) b.soft("canvas", pick([0xcdb88c, 0xb8a47c]), -0.25 + k * 0.5 + (y % 2) * 0.08, y * 0.2, wob(0.05), 0.52, 0.22, 0.34, 0.08, 0, wob(0.2)); }],
  // A screen of cloth, and two that walk over it for ever.
  silver8: [0, 0, 0, (b, o, W) => {
    const w = o.w || 9, h = 2, y = 0.5; b.box("*plain", 0x14100e, 0, y - 0.1, 0.03, w + 0.3, h + 0.24, 0.05).box("!plain", 0x8a8878, 0, y, 0.06, w, h, 0.012).box("!plain", 0x4a4e4a, 0, y, 0.07, w, h * 0.3, 0.006).box("!plain", 0xb8b49c, w * 0.26, y + h * 0.55, 0.07, 0.7, 0.7, 0.006); for (const s of [-1, 1]) b.soft("drape", 0x8a1c26, s * (w / 2 + 0.36), 0.05, 0.16, 0.62, 2.55, 0.16, 0.05);
    const [X, Z] = W.world(0, 0.11), man = (hat) => W.own((q) => { q.box("!plain", 0x16181a, 0, 0.42, 0, 0.3, 0.62, 0.004).ball("!plain", 0x16181a, 0, 1.18, 0, 0.13, 0.16, 0.004, 9, 6).box("!plain", 0x16181a, -0.08, 0, 0, 0.1, 0.44, 0.004, 0, 0, 0.16).box("!plain", 0x16181a, 0.08, 0, 0, 0.1, 0.44, 0.004, 0, 0, -0.16); if (hat) q.box("!plain", 0x16181a, 0, 1.28, 0, 0.44, 0.04, 0.004).box("!plain", 0x16181a, 0, 1.3, 0, 0.24, 0.16, 0.004); else q.box("!plain", 0x16181a, 0, 0.1, 0, 0.4, 0.5, 0.004); }, X, W.batch.base + 0.1 + y + 0.1, Z, 0), two = [man(true), man(false)];
    W.lamp(X - 1.6, 1.4, Z + 1.6, 0xd8dcc8, 13, 8.5, 0.5); W.lamp(X + 2, 1.2, Z + 1.4, 0xc8d0d8, 10, 8, 0.7);
    W.movers.push((t) => { const R = W.roomAt(X, Z + 0.6, 1); two.forEach((m, i) => { m.visible = m.visible && !!R?.open; if (false) return; const u = ((t * 0.16 + i * 0.13) % 1.3) - 0.15; m.visible = !!R?.open && u > 0.02 && u < 0.98 && W.at8 === 1; m.position.x = X + (u - 0.5) * (w - 0.6); m.position.y = W.high8 + y + 0.2 + Math.abs(sin(t * 5 + i * 2)) * 0.05; m.rotation.z = sin(t * 5 + i * 2) * 0.05; }); });
  }, "wall"],
};
const LENT = {}; for (const k of ["blood", "poster", "tag", "mess", "overturned", "spill", "balloons", "blocks", "teddy", "closed", "gunrack", "hoop", "ball"]) if (hospital.things[k]) LENT[k] = hospital.things[k];
for (const k of ["hoop", "ball", "bookpile", "gunrack", "billboard"]) if (town.things[k]) LENT[k] = town.things[k];

export const city = {
  edge: 30,
  // Only the storey he is on is drawn. From the car park he sees the tents on the roof, from the roof nobody in the shops.
  // From up there he sees those below him only through the two holes in the floor.
  single: true, sees: (l, L, o) => (!L && l === 2) || (L === 1 && !l && (!o || below(o))), lazy: true,
  // Under a roof the sky does not reach: a little of it before the lamps burn, more of it afterwards.
  dusk: (R) => (!R || R.l === 2 ? 1 : R.lit ? 0.92 : R.bare ? (R.l ? 0.66 : 0.56) : 0.42),
  things: { ...CASEMATE, ...LENT, ...WARES, ...PLAZA, ...OWN },
  start: [0, 27.6], bike: [4.05, -1.6],
  hard: [0, 1, 2],
  paint: [["asphalt", 0xb4b6be], ["paving", 0xd0ccc4], ["concrete", 0xb8b4aa]],
  wet: 1, turf: 1500, tufts: 240, herbs: [["hay", 0xd0c0a0, 0.55, 0.42], ["grass", 0xb8b088, 0.6, 0.42], ["wheat", 0xc8b488, 0.5, 0.5]], blades: [0x8a8458, 0x7a764c, 0xa89a64, 0x6c6a44], litter: 24,
  drift: { n: 22, tones: [0xd89a4a, 0xb8743a, 0xe8e0d0, 0xc8b890] },
  build(W, paint) {
    const { batch: b, put, fence } = W;
    W.house8 = [X8, Z8];
    // What shines outside of every room only when there is current: works8.js switches between the two.
    W.on8 = W.part(); W.off8 = W.part(); W.sick8 = [W.part(), W.part(), W.part()]; W.sparks8 = (q, on, off) => { q.on({ room: W.on8 }, on); if (off) q.on({ room: W.off8 }, off); };
    // ---------- the car park ----------
    paint.area(0, -46, 13.2, 46, 46); paint.area(0, -46, -46, -22.4, 46); paint.area(0, 22.4, -46, 46, 46); paint.area(1, -22.4, 10, 22.4, 13.2); paint.area(2, -22.4, -46, 22.4, -20); paint.area(1, -6, 13.2, 6, 15.4);
    for (const [z, d] of [[17.4, 4.8], [22.6, 4.8]]) { put("bay8", -13.4, z, 0, { n: 6, d }); if (z < 20) put("bay8", 13.4, z, 0, { n: 6, d }); else put("bay8", 14.75, z, 0, { n: 5, d }); }
    for (let i = 0; i < 9; i++) b.at(-26 + i * 6.5, 27.4).mark("stripe", 0xf0f0e4, 0, 0, 0.15, 2.4, E, 0.7, 0.01); for (const [x, z, t] of [[-3.2, 21, P], [3.2, 21, 0], [-26.4, 6, 0], [26.4, -4, P]]) b.at(x, z).mark("arrow", 0xf0f0e8, 0, 0, 0.62, 1.7, t, 0.75, 0.01);
    for (let i = 0; i < 9; i++) b.at(-4 + i * 1, 15.4).mark("stripe", 0xf4f4ec, 0, 0, 0.5, 2.2, 0, 0.8, 0.012);
    for (let i = 0; i < 40; i++) { const k = 1.6 + rand() * 2.2; b.at(wob(56), 21.6 + wob(16)).mark(i % 2 ? "crackA" : "crackB", 0xffffff, 0, 0, k, k, rand() * 6, 0.62, 0.009); }
    for (const [x, z, k] of [[-11.6, 17.2, 1.6], [12, 22.6, 1.5], [18.6, 17.6, 1.3], [-24.6, 24, 1.4], [2.2, 24.4, 1.2]]) b.at(x, z).mark("oil", 0xffffff, 0, 0, k, k, rand() * 6, 0.8); for (const [x, z] of [[-8, 15.4], [6.4, 19.8], [-18, 25.6], [19.6, 14.4], [1.6, 17]]) b.at(x, z).mark("papers", 0xffffff, 0, 0, 1.5, 1.5, rand() * 6, 0.9);
    for (const [x, z, t, o] of [[-20.2, 17.2, 0.03, { hex: 0x7f9aa6, open: true }], [-14.7, 17.4, P, { hex: 0xb0483a, kind: "hatch", flat: true }], [-9.4, 17, P + 0.05, { hex: 0xd8cfba, hood: true }], [-17.4, 22.8, -0.04, { hex: 0x55735c, kind: "van" }], [-9.2, 23.2, 0.5, { hex: 0xc89a48, open: true, flat: true }], [9.4, 17.4, 0.02, { hex: 0x3f5a78, roof: true, open: true }], [14.8, 17.2, P, { hex: 0x9a6a50, kind: "pickup" }], [20.23, 17.59, P + 0.3, { burnt: true }], [12.1, 22.6, P, { hex: 0xe0e0d8, kind: "hatch" }], [17.5, 22.8, 0.04, { hex: 0x4a4e58, hood: true, flat: true }], [-26.32, 14.66, 0.2, { hex: 0xb8c0c0, flat: true }], [26, 12.4, P - 0.2, { hex: 0xe4e8ea, bar: 0x2a5ad8, side: "copcar", lit: true }]]) put("car", x, z, t, o);
    put("carport", -4.9, 19.4, 0, { n: 5, m: 4 }); put("carport", 25.11, 21, 0, { n: 4, m: 2 }); for (const [x, z, t, o] of [[4.6, 16.4, 0.4, {}], [-3.6, 26, 2, { full: true }], [7.2, 20.2, 1.2, {}], [-12.4, 25, 0.7, {}]]) put("trolley8", x, z, t, o); put("fallen8", 3.6, 20.8, 0.4); put("fallen8", -22.4, 20.4, 1.6);
    for (const [x, z, t, on] of [[-23.2, 20, "А", 0], [-6.57, 25.75, "Б", 1], [8.2, 25.4, "В", 0], [23.2, 24.6, "Г", 0]]) put("mast8", x, z, 0, { text: t, on });
    put("name8", -0.6, 24, 0); for (const [x, z] of [[-4.6, 23], [-2.9, 22.8], [1.6, 22.9]]) W.bush(x, z, { tone: "gold", k: 0.8 });
    put("billboard", -25.6, 27.2, 0.3, { art: "travel" }); put("booth", 22.8, 28, -E); put("gatebar", 21.64, 27, P, { up: 1.1 }); put("post", -1.9, 28.8, 0.1, { art: "stopsign", w: 1.1 }); fence(-29.6, 29.4, -7, 29.4, "jersey"); fence(8, 29.4, 21, 29.4, "jersey"); for (const [x, z] of [[-3.4, 14], [3.4, 14], [-6.6, 14], [6.6, 14]]) put("bollard", x, z, 0); put("bench", -9.4, 11.6, 0); put("bench", 10.4, 11.4, 0); put("trash", 7.6, 11.2); put("bin", -7.34, 11.33); put("barrier", 1.8, 16.6, 0.2, { solid: 1 }); fence(-4.6, 17.6, -2, 17.3, "sand"); fence(2.6, 18, 5.2, 18.4, "sand"); put("bodybag", -1.4, 15.8, 0.5); put("bodybag", -0.4, 16.2, 0.3); put("blood", 0.6, 14, 0, { art: "smear", w: 0.9, d: 3.4 }); for (const [x, z, t, hex] of [[2.29, 19.58, 0.5, 0x7a4a30], [-6.86, 14.45, 1.2, 0x4a5a6a], [15.45, 14.65, 0.3, 0x7a3a4a]]) put("suitcase", x, z, t, { hex });
    // Trees in boxes of concrete, between the rows.
    for (const [x, z, k] of [[-22.6, 24.4, 0], [5.96, 23.2, 0], [22.6, 19.6, 1]]) { b.at(x, z).box("concrete", 0xcac4b8, 0, 0, 0, 1.5, 0.34, 1.5).box("dirt", 0x9a8a78, 0, 0.3, 0, 1.3, 0.06, 1.3); b.on({}, () => tree(b, x, z, { kind: k ? "bare" : "round", tone: "gold", h: 2.4, k: 1 })); W.solids.push({ x, z, hw: 0.75, hd: 0.75, turn: 0 }); }

    // ---------- the house ----------
    W.house({
      id: "mall", at: [X8, Z8], high: HALL, apart: true, skin: ["plaster", 0xe4ded0], trim: 0x3a464c, base: ["terrazzo", 0x8a9294], map: "#8a94a8", metal: true, plinth: 0.4, post: ["plaster", 0xd8d2c4],
      roof: { draw: (q, w, d) => front(W, q, w, d) }, ...GROUND,
      stairs: [{ from: 0, at: [20.1, 26], go: "n", run: 5.4, w: 1.3, draw: escalator }, { from: 0, at: [23.9, 26], go: "n", run: 5.4, w: 1.3, draw: escalator }, { from: 1, at: [24.76, 1.3], go: "s", run: 4.3, w: 1.2, look: "metal", hex: 0x8a9294 }],
      inside: (p, f) => { ground(W, p); groundfolk(f); },
      above: [{ ...UPPER, inside: (p, f) => { upper(W, p); upperfolk(f); } }, { ...roofplan(DOME), inside: (p) => rooftop(W, p) }],
    });
    skirt(W);
    // The way in: a roof of glass on white bows.
    for (const x of [-5.4, 5.4]) for (const z of [11.2, 14.6]) { b.at(x, z).rod("*plain", 0xf0eee4, 0, 0, 0, 0, 3, 0, 0.09, 9); W.solids.push({ x, z, hw: 0.12, hd: 0.12, turn: 0 }); }
    W.cover("porch8", [-5.8, 10.2, 5.8, 15], 4.4, (q) => { const N = 10, R = 5.6, z0 = -2.3, z1 = 2.4, at = (i) => { const a = (i / N) * P; return [-cos(a) * R, 3 + sin(a) * 1.35]; }; for (let i = 0; i < N; i++) { const [x1, y1] = at(i), [x2, y2] = at(i + 1); q.pane(0xb8e0e8, 0.26, [[x1, y1, z1], [x2, y2, z1], [x2, y2, z0], [x1, y1, z0]]); for (const z of [z0 + 0.1, 0, z1 - 0.1]) q.bar("*plain", 0xf0eee4, x1, y1, z, x2, y2, z, 0.1); } for (let i = 0; i <= N; i += 2) { const [x, y] = at(i); q.bar("*plain", 0xf0eee4, x, y, z0, x, y, z1, 0.06); } });
    // The way up for goods.
    put("hoist8", X8 + 9, 11.33, 0);

    // ---------- where the lorries came ----------
    // The ramp goes down into the ground, so that the floor of a lorry is as high as that of the house.
    const [rx0, rz0, rx1, rz1] = [X8 + 2.8, -29.4, X8 + 6.2, -20.6]; W.pits.push([rx0, rz0, rx1, rz1]); b.at((rx0 + rx1) / 2, 0); const deep = -1.1; b.face("concrete", 0x9a968c, [[-1.7, 0.01, rz0], [-1.7, deep, rz0 + 5.6], [1.7, deep, rz0 + 5.6], [1.7, 0.01, rz0]], 0, 2).face("concrete", 0x86827a, [[-1.7, deep, rz0 + 5.6], [-1.7, deep, rz1], [1.7, deep, rz1], [1.7, deep, rz0 + 5.6]], 0, 2).face("concrete", 0xa8a49a, [[-1.7, deep, rz1], [-1.7, deep, rz0], [-1.7, 0.02, rz0], [-1.7, 0.02, rz1]], 2, 1).face("concrete", 0xb0aca2, [[-1.7, deep, rz1], [1.7, deep, rz1], [1.7, 0.02, rz1], [-1.7, 0.02, rz1]].reverse(), 0, 1); for (const s of [-1, 1]) { b.at((rx0 + rx1) / 2 + s * 1.82, (rz0 + rz1) / 2).box("concrete", 0xc8c4ba, 0, 0, 0, 0.24, 0.3, rz1 - rz0).box("*plain", 0xf0c030, 0, 0.3, 0, 0.24, 0.02, rz1 - rz0); }
    W.solids.push({ x: (rx0 + rx1) / 2, z: (rz0 + Z8 - 0.1) / 2, hw: 1.94, hd: (Z8 - 0.1 - rz0) / 2, turn: 0 }); W.draw && b.at((rx0 + rx1) / 2, -24.6, P, deep + 0.05).on({}, () => W.draw("truck", b, { cover: 0xc8c0b0, loot: 0 }));
    put("dumpster", -9.5, -21.65, 0, { hex: 0x3f6a55 }); put("dumpster", -7.54, -20.73, 0, { hex: 0x5a6a78 }); put("trash", -5.4, -21, 0); for (const [x, z, t] of [[-13, -23.4, 0.2], [-13.28, -25.62, -0.1]]) put("pallet7", x, z, t, { loot: "store8", title: "Паллета с товаром" }); put("crates", -11.2, -27.6, 0.3, { loot: "depot7" }); put("forklift", -2.4, -23.4, -1.1, { hex: 0xd84a34, load: 0 }); put("tires", 2.4, -21.54, 0.4); put("generator", 7.05, -21.8, E); put("barrel", 5, -21.43, 0, { hex: 0xa8543c }); put("barrel", 5.64, -21.5, 0, { hex: 0x4a6a78 }); put("aircon", 11.59, -21.68, 0); put("aircon", 14.2, -21.68, 0); put("car", 17.6, -24.6, 1.3, { kind: "van", hex: 0xf0f0ea, open: true }); put("lamp", -8.4, -26, 0, {}); put("lamp", 9, -26.4, 0, { off: true }); for (const [x1, z1, x2, z2] of [[-29.6, -29.4, -20.6, -29.4], [-14, -29.4, 21, -29.4], [24.6, -29.4, 29.6, -29.4], [-29.6, -29.4, -29.6, -4], [29.6, -29.4, 29.6, -8]]) fence(x1, z1, x2, z2, "mesh", { wire: true }); put("rubble", 23.88, -20.63, 0.3); put("mess", 0.4, -25, 0, { r: 1.3 });
    // Beside the house: what has blown there.
    for (const [x, z, t] of [[-25.4, -2, 0.2], [25.6, 2, 0.4]]) put("dumpster", x, z, E + t, { hex: 0x4a7a76 }); put("trash", -24.4, 1.4); put("pole", -28, -12, 0); put("pole", 28.28, -14.02, 0);
    for (const [t, x, z] of [["maple", -28, 10.4], ["maple", -27.4, -18.4], ["maple", 28, 6.4], ["maple", 27.8, -20.6], ["maple", -28.2, 20.6], ["stick", -26, -7.4], ["stick", 26.2, -10.6], ["pebble", -24.2, -24], ["pebble", 25.4, -26], ["bush", -28.4, 2.6], ["bush", 28.6, 16.4], ["rock", -26.6, -25.6], ["rock", 27.4, -3.6]]) W.node(t, x, z);
    for (const [x, z] of [[-28.6, 14], [-23.4, -14], [28.4, -9], [23.6, -17.6], [-28.8, 25.4]]) W.bush(x, z, { tone: pick(["gold", "olive"]) });

    // ---------- who is out here ----------
    for (const [k, x, z] of [["riot", -1.6, 11.8], ["riot", 1.9, 12.1], ["cop", 0.2, 14.4], ["citizen", -12, 20.4], ["citizen", 9.6, 20.6], ["sprinter", 17.6, 20.4], ["citizen", -19.6, 26], ["walker", 14.4, 26.2], ["citizen", 21.4, 14.6], ["walker", -7.4, 12.2], ["heavy", -23.4, 12.4], ["walker", -26.8, -8], ["walker", 26.4, -2], ["heavy", -12, -25.4], ["walker", -4.4, -26.8], ["citizen", 10.6, -24.4], ["walker", 20.4, -22.4], ["wolf", 26, -24.6]]) W.foe(k, x, z);

    // Through the door to the roof he goes, and nobody else does.
    W.solids.push({ x: SPOTS8.knock.x, z: Z8 + 7, hw: 0.66, hd: 0.14, turn: 0, l: 1, pass: true });

    // ---------- light and shadow under the roof ----------
    const low = ceiling(W, HALL + 0.05, WELLS), up = ceiling(W, HALL + 2.75, [DOME], [18.6, 20.3, 22, 23.7, 25.4].map((x) => [x - 0.07, DOME[1], x + 0.07, DOME[3]]).concat([12.75, 14.5, 16.25].map((z) => [DOME[0], z - 0.07, DOME[2], z + 0.07])), [[30, 29.9, 44, 29.9, HALL]]), house = W.houses.find((h) => h.id === "mall"), deck = W.houses.find((h) => h.id === "mall:2");
    W.high8 = HALL + 0.1;
    W.movers.push((t, dt, hero) => {
      const L = hero.l || 0, inside = W.inside?.tower === "mall", from = (name) => W.groups.get(name) || [], show = (list, on) => { for (const m of list) if (m.visible !== on) m.visible = on; };
      W.at8 = L;
      low.visible = !L && inside; up.visible = L < 2 && inside;
      show(from("lvl:well"), L < 2 && (!L || inside));
      show(from("skirt:mall"), L > 1);
      // The tents can be seen from below, as long as nothing has to vanish for him.
      const far = !L && !inside && house.tops[0].shown > 0.6; if (L < 2) show([...from("lvl:mall:2"), ...deck.own], far); W.deck8 = far || L > 1;
    });
  },
};
