// The old bunker: a hill of concrete in a dead wood, and three floors under it, one below the other. First the lock with the
// generator, then the floor where they lived, at the bottom the command. What works by current and by cards is in circuit.js.
// The walls in the south and in the east of a room sink before the hero: whatever he has to see hangs in the north or in the west.
import * as T from "three";
import { rand } from "./dice.js";
import { kit, tree } from "./props.js";
import { BLUE, DARK, OLIVE, RED, STEEL, THINGS, YELLOW } from "./casemate.js";
import { did, lit } from "./vault.js";

const P = Math.PI, E = P / 2, { pick, wob } = kit;
// Where the house begins, and where everything is that somebody has to find. l: the storey. All in metres of the place.
const X = -18, Z = -13, here = (x, z, l) => ({ x: X + x, z: Z + z, l });
export const SPOTS = {
  gate: here(18, 14, 0), lever: here(9.62, 19.0, -1), fuel: here(29.2, 20.9, -1), blue: here(8.16, 3.05, -1), red: here(8.38, 12.26, -2), door1: here(5.3, 12.5, -1), door2: here(33, 6.3, -2), arms: here(28.4, 4.4, -2),
  hoist: here(12.2, 9.3, -3), top: here(30, 11.7, 0), vault: here(22.4, 0, -3), plan: here(22.4, -3.1, -3), boss: here(17.4, 2.6, -3), hall: here(19.5, 5, -3),
};
// Where the soldiers wait whom he calls when he is half beaten.
export const GUARDS = [here(14.4, 12.9, -3), here(16, 13.1, -3), here(23.6, 12.9, -3)];
// Mines, and between them ways as wide as a man.
export const MINES = [[10.6, 3], [12.6, 4.6], [14.9, 2.6], [16.8, 5.4], [11.2, 6.8], [13.7, 7.6], [15.6, 9], [18.4, 3.2], [18.7, 8], [12.4, 10.2], [17, 11.4], [9.6, 9.2]];

// Doors of three kinds: a plain one of metal that swings, one that slides for a card, the big one.
const door = (at, w = 1.3, o = {}) => ["door", at, w, { leaf: "metal", metal: true, hex: 0x6f7c78, ...o }], card = (at, k, o = {}) => ["door", at, 1.7, { leaf: "slide", metal: true, hex: k === "red" ? 0x8a4038 : 0x3f6488, lock: k, ...o }], arch = (at, w, o = {}) => ["arch", at, w, { metal: true, ...o }];
const CONCRETE = ["concrete", 0xa8aca6], room = (name, r, floor, wall) => ({ name, r, floor, wall: wall || CONCRETE, skirt: 0 });

// ---------- floor one: the lock ----------
const LOCK = {
  deep: 3.4, high: 2.8, trim: 0x59645f, post: ["concrete", 0x8f938d], map: "#5f6b66", metal: true,
  rooms: [
    room("Шлюз", [12.5, 0, 23.5, 11], ["concrete", 0xa4a69e]), room("Караульная", [23.5, 0, 31, 7], ["floor", 0x8a8a78], ["plaster", 0xc4c8b0]), room("Душевые", [4.5, 0, 12.5, 7], ["tile", 0xa8bcb8], ["tile", 0xc8d8d2]),
    room("Раздевалка", [4.5, 7, 12.5, 11], ["tile", 0x9aa8a0], ["plaster", 0xc0ccc0]), room("Мастерская", [23.5, 7, 31, 11], ["concrete", 0x9a9890], ["plaster", 0xb8b8a4]), room("Коридор шлюза", [4.5, 11, 31, 14], ["concrete", 0x96988f]),
    room("Дизельная", [4.5, 14, 14.5, 23], ["concrete", 0x84867e], ["brick", 0xb0aca0]), room("Насосная", [14.5, 14, 19.5, 23], ["concrete", 0x7e8482]), room("Подъёмник", [19.5, 14, 31, 24], ["concrete", 0x90928a]), room("Спуск на жилой уровень", [0, 8, 4.5, 18], ["concrete", 0x92948c]),
  ],
  h: { 7: [door(6.2, 1.3, { hex: 0x7a9088 })], 11: [door(10.8), arch(18, 3.4), door(27, 1.3, { lock: "bar" })], 14: [door(12, 1.8, { hex: 0x9a7a3a }), door(17), arch(25, 5, { top: 2.5 })] },
  v: { 12.5: [door(2.4, 1.3, { hex: 0x7a9088 })], 23.5: [door(2.4, 1.3, { hex: 0x5f7050 })], 4.5: [card(12.5, "blue")] },
};
function lock(W, p, f) {
  const say = (art, x, z, t, o) => p("word", x, z, t, { art, ...o }), lamp = (x, z, t, o) => p("bulb", x, z, t, o);
  // The hall he comes down into. One lamp has a battery, everything else is dark.
  say("gateway", 18, 0, 0, { w: 2.3, plate: 0x4a5a44 }); say("level1", 14.4, 0, 0, { w: 1.1, h: 0.95, y: 1.15, hex: YELLOW }); say("trefoil", 21.4, 0, 0, { w: 0.8, h: 0.8, y: 1.3, hex: YELLOW });
  lamp(16.2, 0, 0); lamp(19.8, 0, 0); lamp(12.5, 6, E); lamp(12.5, 9.6, E, { battery: 1, hex: 0xff5030, power: 7, far: 6, flicker: 0.4 }); p("fan", 22.6, 0, 0);
  W.fence(X + 13.54, Z + 6.2, X + 15.74, Z + 6.2, "sand"); p("rocketbox", 14.42, 5.52, 0.1, { loot: 0 }); p("crates", 21.9, 10.38, 0.2, { loot: "army" }); p("barrel", 23.01, 8.43, 0, { hex: 0xb8902c }); p("aid", 21.6, 5.4, 0.1, { n: 2 }); p("suitcase", 15.6, 9.66, 0.4); p("suitcase", 14.8, 2.4, 1.1, { hex: 0x5a6a4a }); p("wet", 20.6, 2.6, 0, { r: 0.8 }); p("blood", 15.4, 8.2, 0, { w: 1.6 }); p("blood", 13.9, 9, E, { art: "smear", w: 0.7, d: 2.6 }); p("mess", 21, 8, 0, { n: 5 }); p("hatch", 18, 9.9, 0, { w: 2.6, d: 0.9 });
  // Who kept the door.
  p("desk", 25.91, 0.6, 0, { pc: 1, loot: "police" }); p("office", 26.11, 1.41, P + 0.2, { hex: 0x3a4438 }); p("console7", 24.37, 0.51, 0, { w: 1.6, live: 1 }); p("chart7", 29.9, 0, 0, { w: 1.4 }); p("gunrack", 28.36, 0.34, 0, { loot: "guns", sure: { shotgun: 1 } }); p("lockers", 23.9, 5, E, { n: 4, hex: OLIVE, title: "Шкафчики караула", loot: "police", sure: { med: 2, machete: 1 } }); p("bunk2", 30.4, 5.81, P); p("table", 27.2, 4.4, 0.1, { w: 1.5, d: 0.85, set: 2 }); p("chair", 26.6, 5.22, P); p("overturned", 28.46, 4.9, 1); p("mess", 26, 3.2, 0, { n: 5 }); lamp(25.7, 0, 0); lamp(23.5, 6.4, E); say("guard", 23.5, 3.7, E, { w: 0.9, plate: 0x4a5a44 });
  // The showers. An officer got this far.
  for (const x of [5.4, 7.2, 9]) p("rose", x, 0, 0); p("rose", 4.5, 3.4, E); p("rose", 4.5, 5, E); p("cubicle", 6.3, 0.7, 0); p("cubicle", 8.1, 0.7, 0); p("wet", 5.5, 1.4, 0, { r: 1.1 }); p("wet", 9.2, 4.6, 0, { r: 1.3 }); p("wet", 6.4, 5.4, 0, { r: 0.7 }); p("leak", 10.8, 0, 0); p("bench7", 12.16, 4.55, E, { w: 1.7 }); p("basket", 11.7, 6.62, 0.2); p("blood", 7.2, 4.4, 0.4, { art: "smear", w: 0.8, d: 2.6 }); lamp(6.3, 0, 0, { hex: 0xd8f0ea }); lamp(4.5, 4.2, E, { hex: 0xd8f0ea, flicker: 0.5 });
  p("fallen", 7.1, 2.9, 0.5);
  p("lockers", 9.7, 7.36, 0, { n: 6, hex: 0x7a9088 }); p("lockers", 4.86, 9.16, E, { n: 4, hex: 0x7a9088, loot: "clothes", title: "Шкафчики с одеждой" }); p("bench7", 9.2, 9.2, 0, { w: 2.2 }); p("boots", 7.5, 10.4, 0.3); p("mess", 6.8, 8.8, 0, { n: 3, r: 0.7 }); lamp(7.9, 7, 0);
  // Behind boards: what keeps a bunker running.
  p("rack", 25.19, 7.42, 0, { w: 3, goods: "parts", loot: "depot7" }); p("rack", 29.42, 7.42, 0, { w: 2.8, goods: "parts", loot: "depot7" }); p("workbench", 24.02, 9.8, E, { loot: "depot7" }); p("toolbox", 30.49, 9.62, 0.4); lamp(27.2, 7, 0);
  // The corridor: yellow leads out, blue leads down.
  p("cables", 14, 11, 0, { l: 3.6 }); p("cables", 22, 11, 0, { l: 4 }); lamp(8.8, 11, 0); lamp(14.4, 11, 0); lamp(21.6, 11, 0); lamp(29.4, 11, 0); p("leak", 12.8, 11, 0); p("fan", 24.4, 11, 0);
  say("quarters", 6.6, 11, 0, { w: 1.9, plate: 0x2c5a86 }); p("lead", 11.2, 12.4, -E, { l: 11.6, hex: BLUE }); p("lead", 24.4, 12.4, -E, { l: 11, hex: YELLOW }); p("lead", 18, 11.4, P, { l: 1.6, hex: YELLOW }); p("floorword", 6.4, 13.3, 0, { art: "level2", w: 1.2, hex: BLUE });
  p("crates", 30.32, 13.43, 0.1); p("barrel", 29.48, 13.54, 0, { hex: 0x7a8a6a }); p("bodybag", 15.6, 13.4, E + 0.1); p("bodybag", 20.6, 11.6, E - 0.1); p("wet", 9.4, 12.9, 0, { r: 0.9 }); p("mess", 16.4, 12.6, 0, { n: 4 }); p("blood", 20, 12.8, 1.3, { art: "smear", w: 0.8, d: 3 }); p("ceiling", 23, 13, 0.4);
  // The generator, big as a car, and what feeds it.
  p("dynamo", 8.6, 17.6, 0); p("switchboard", 7, 14.34, 0); p("tank", 5.4, 21.62, P, { hex: 0x8a5a44 }); p("barrel", 14.07, 21.19, 0, { hex: 0xa8543c }); p("barrel", 13.03, 22.48, 0, { hex: 0x5a7a5a }); p("workbench", 13.98, 18.4, -E, { loot: "toolbox" }); p("spill", 11.4, 20.6, 0); p("wet", 7.6, 21.4, 0, { hex: 0x141210, r: 0.9 }); p("toolbox", 11.6, 19.4, 0.5); p("fan", 4.5, 17.4, E); p("pipes", 4.5, 20.4, E, { l: 3.6 }); lamp(9.8, 14, 0, { power: 20 }); lamp(4.5, 15.6, E); p("tube", 9.6, 20.2, 0, { hex: 0xffe2b0, power: 19 }); p("tires", 13.01, 15.49, 0.3, { n: 2, loot: 0 }); p("mess", 9, 21.8, 0, { n: 3 });
  p("pumpset", 18.02, 16.05, 0); p("pipes", 14.5, 19, E, { l: 5 }); p("wet", 17.4, 19, 0, { r: 1.4 }); p("wet", 16.4, 21.4, 0, { r: 0.8 }); p("lockers", 19.14, 21, -E, { n: 3, w: 1.2, hex: 0x5a6a70, title: "Шкаф механика", loot: "toolbox" }); p("barrel", 15, 22.5, 0, { hex: 0x3f6a7a }); p("bucket", 16.2, 18, 0); lamp(18.6, 14, 0); p("leak", 14.5, 16.8, E); say("pumps", 14.5, 21.8, E, { w: 1.2 });
  // The lift for lorries. This one never came up again. In its shadow stands a canister.
  p("hatch", 25.2, 19, 0, { w: 6.4, d: 7.4 }); p("apc", 25, 18.8, 0.12); p("jerry", 29.2, 20.1, 0.4, { loot: "petrol", sure: { fuel: 1 } }); p("rocketbox", 20.5, 22.9, 0.1, { loot: 0 }); p("crates", 22.8, 22.48, 0.1, { loot: "army", title: "Армейский ящик" }); p("crates", 30.3, 23.29, 0.2); p("tires", 20.13, 16, 0.4); p("barrel", 30.56, 15.34, 0, { hex: 0xa8543c }); p("barrel", 29.94, 15.37, 0, { hex: 0x5f7050 }); p("fan", 19.5, 17.4, E); lamp(21.4, 14, 0); lamp(28.8, 14, 0); lamp(19.5, 20, E, { hex: 0xffd090 }); say("hoist", 19.5, 22.1, E, { w: 1.6 }); p("spill", 27.6, 22, 0); p("mess", 22, 17.6, 0, { n: 4 }); p("wet", 28.4, 17, 0, { r: 0.8 }); p("blood", 22, 21, 0, { w: 1.5 });
  // The way down.
  p("reader", 4.5, 11.28, E, { card: "blue" }); say("quarters", 2.1, 8, 0, { w: 2.2, plate: 0x2c5a86 }); lamp(3.8, 8, 0, { hex: 0x9ac8ff }); lamp(0, 15.6, E); p("crates", 3.84, 17.33, 0.1); p("barrel", 0.54, 17.46, 0, { hex: 0x4a6a8a }); p("lead", 3.2, 13.3, -0.97, { l: 2, hex: BLUE });
  // Who is left here. Four of them lie about like the dead until the lamps come on.
  for (const [k, x, z, q] of [["patient", 14.6, 3.6], ["patient", 21.8, 3.4], ["soldier", 28.4, 3.2], ["patient", 25.4, 5.8], ["listener", 10.4, 2.6], ["patient", 8.8, 5.8], ["patient", 10.4, 9.9], ["patient", 26.2, 9.6], ["listener", 24.4, 12.4], ["patient", 17.2, 12.6], ["patient", 6, 19.4], ["soldier", 23, 15.2], ["listener", 28.6, 15.8], ["patient", 17.4, 21.2], ["patient", 1, 10.4],
    ["patient", 11.6, 22, { dormant: true }], ["soldier", 13.2, 13.2, { dormant: true }], ["soldier", 21.4, 18.6, { dormant: true }], ["patient", 8, 12, { dormant: true }]]) f(k, x, z, lit(W.state) ? {} : q);
}

// ---------- floor two: where they lived ----------
const QUARTERS = {
  high: 2.8, trim: 0x8a8468, post: ["plaster", 0xb8b498], map: "#7a7a5c", metal: true,
  rooms: [
    room("Лестница жилого уровня", [0, 5, 4.5, 15], ["terrazzo", 0xa8a89c], ["plaster", 0xc8c4a8]), room("Коридор жилого уровня", [4.5, 5.5, 35, 8.5], ["checker", 0xd8d4bc], ["plaster", 0xd0ccb0]),
    room("Казарма", [4.5, 0, 12.5, 5.5], ["floor", 0x9a8464], ["plaster", 0xb4c0a8]), room("Комната отдыха", [12.5, 0, 18, 5.5], ["floor", 0xa88c68], ["stripes", 0xd8c8a0]), room("Медпункт", [18, 0, 26, 5.5], ["tile", 0xc8d4d0], ["tile", 0xc4dcd6]), room("Оружейная", [26, 0, 31, 5.5], ["concrete", 0x8a8c84], ["sheet", 0x8a9a7c]), room("Спуск на командный пункт", [31, -1, 35, 5.5], ["concrete", 0x8c8e8a], ["concrete", 0xa49c98]),
    room("Кинозал", [4.5, 8.5, 14, 18], ["floor", 0x7a4a3c], ["damask", 0x8a5a4c]), room("Столовая", [14, 8.5, 25, 19], ["checker", 0xe0dcc4], ["plaster", 0xc8d0b4]), room("Кухня", [25, 8.5, 31, 15], ["tile", 0xc0c4b8], ["tile", 0xe0e4d8]), room("Продсклад", [25, 15, 35, 24], ["concrete", 0x9c9a90], ["plaster", 0xb8bca4]), room("Прачечная", [14, 19, 22, 24.5], ["tile", 0xb0bcc0], ["tile", 0xd0dcde]),
  ],
  h: { 5.5: [door(10.6, 1.3, { hex: 0x7a8a5c }), door(15.2, 1.3, { leaf: "wood", hex: 0x8a5c3c }), ["door", 22, 1.6, { leaf: "ward", metal: true, hex: 0xc8dcd6 }], card(28.4, "blue"), card(33, "red")], 8.5: [["door", 12.2, 1.8, { leaf: "wood", hex: 0x7a3a2c }], arch(19.5, 3.4)], 15: [door(28, 1.4, { hex: 0x7a8a5c, lock: "bar" })], 19: [door(17, 1.3, { hex: 0x8aa0a4 })] },
  v: { 4.5: [arch(7, 2.2)], 25: [["window", 13.6, 2, { sill: 0.94, top: 2.1, glass: null, metal: true }], door(10.6, 1.3, { hex: 0xa8a890 })] },
};
function quarters(W, p, f) {
  const say = (art, x, z, t, o) => p("word", x, z, t, { art, ...o }), lamp = (x, z, t, o) => p("bulb", x, z, t, { hex: 0xffd8a0, ...o });
  say("quarters", 2.2, 5, 0, { w: 2.4, plate: 0x2c5a86 }); say("level2", 0, 13.4, E, { w: 0.9, h: 0.8, y: 1.15, hex: BLUE }); lamp(3.9, 5, 0); lamp(0, 9.4, E); p("ficus", 1.27, 5.36, 0); p("seats", 0.4, 7.2, E, { n: 3, hex: 0x8a6a4a, w: 1.5 }); p("mess", 3.6, 12.6, 0, { n: 3, r: 0.6 });
  // The corridor: warm, long and narrow. Whoever walks in it has a shield.
  for (const x of [7, 13.3, 17.2, 19.9, 24.9, 30.2]) lamp(x, 5.5, 0); lamp(34.7, 5.5, 0, { hex: 0xff6040, light: 0xff5030 }); p("lead", 16.6, 7.6, E, { l: 23.4, hex: BLUE }); p("lead", 28.3, 6.7, P, { l: 1.7, hex: BLUE }); p("lead", 19, 7.9, E, { l: 28, hex: RED }); p("lead", 33, 6.8, P, { l: 2.1, hex: RED }); p("cables", 8.4, 5.5, 0, { l: 1.6 });
  p("plate7", 10.6, 5.5, 0, { art: "barracks", w: 1.4, hex: 0x4a5a44, y: 2.28 }); p("plate7", 22, 5.5, 0, { art: "sickbay", w: 1.5, hex: 0x2f7a68, y: 2.28 }); p("plate7", 28.4, 5.5, 0, { art: "armoury", w: 1.7, hex: 0x2c5a86, y: 2.28 }); p("plate7", 33, 5.5, 0, { art: "command", w: 1.9, hex: 0x8a2c22, y: 2.28 }); p("poster", 16.4, 5.5, 0, { art: "travel", w: 0.52, h: 0.7 }); p("poster", 26, 5.5, 0, { art: "wash", w: 0.5, h: 0.68 }); p("poster", 14, 5.5, 0, { art: "clock", w: 0.44, h: 0.44, y: 1.7 });
  p("seats", 25.4, 8.1, P, { n: 4, hex: 0x5a7a6a }); p("cart", 30.04, 8, 1.2); p("mess", 16, 7, 0, { n: 5 }); p("blood", 20.8, 7, E, { art: "smear", w: 0.8, d: 3.2 }); p("wet", 9.4, 7.2, 0, { r: 0.7 }); p("overturned", 27, 6.2, 0.7); p("bodybag", 10.2, 8.05, E); p("trash", 34, 7.3, 0); p("rocketbox", 32.4, 8.1, 0, { loot: 0 });
  // Beds, two high.
  for (const x of [5.1, 6.15, 7.2]) p("bunk2", x, 1.15, 0, { bare: x > 7 }); p("bunk2", 5.15, 4.4, P); p("lockers", 10.26, 0.36, 0, { n: 6, hex: OLIVE, loot: "barracks" }); p("lockers", 12.14, 2.8, -E, { n: 4, hex: OLIVE, loot: 0 }); p("bench7", 10.03, 1.9, 0, { w: 1.8 }); p("suitcase", 8.4, 5.04, 0.3, { hex: 0x5f6b48 }); p("mess", 8.6, 3.2, 0, { n: 4 }); lamp(8.7, 0, 0); p("poster", 4.5, 2.9, E, { art: "family", w: 0.5, h: 0.5, y: 1.3 });
  // Where they played cards.
  p("sofa", 13, 2.07, E, { hex: 0x6a4a3c }); p("tv", 15.78, 0.4, 0); p("bookshelf", 17.12, 0.36, 0, { w: 1.6 }); p("round", 15.4, 3, 0, { set: true }); p("chair", 14.96, 3.7, P - 0.3); p("chair", 16, 3.39, -E); p("rug", 15.3, 2.7, 0, { w: 3, d: 2.4, hex: 0x8a4a3c }); p("fridge", 17.55, 2.4, -E); lamp(15.4, 0, 0, { hex: 0xffc070 }); p("picture", 13.4, 0, 0, { art: "lake", w: 0.7, y: 1.5 }); p("floorlamp", 17.71, 5.19, 0);
  // Sick bay.
  for (const [x, o] of [[18.67, { messy: true }], [19.71, { blood: true }], [22.5, {}]]) p("hospbed", x, 1.2, 0, { hex: 0x9ac0b4, ...o }); p("curtainrail", 19.8, 1.3, E, { l: 2.2, hex: 0xb8d0c8 }); p("monitor", 21.64, 0.42, 0); p("medcab", 23.46, 0.44, 0, { sure: { med: 1 } }); p("medcab", 25.37, 0.36, 0); p("optable", 23.72, 3.61, E); p("oplamp", 24.5, 3.7, 0); p("tray", 22.71, 4.23, 0.2); p("basin", 18.36, 4.19, E); p("drip", 24.1, 1.8, 0); p("biobarrel", 25.54, 5.02, 0); p("screenwall", 20.2, 5.13, 0.1, { hex: 0xb8d0c8 }); lamp(19.8, 0, 0, { hex: 0xe0f8f0 }); lamp(23.2, 0, 0, { hex: 0xe0f8f0, flicker: 0.4 }); p("poster", 18, 3, E, { art: "bones", w: 0.5, h: 0.68 }); p("blood", 22.2, 3.6, 0, { w: 1.5 }); p("mess", 21.4, 3.4, 0, { n: 5 });
  // The armoury, behind a blue reader.
  p("reader", 27.16, 5.5, 0, { card: "blue" }); p("armsrack", 28.1, 0.32, 0, { w: 3.4, sure: { smg: 1 } }); p("rack", 26.44, 2.9, E, { w: 2.6, loot: "arsenal", sure: { powder: 9 } }); p("rack", 30.56, 2.53, -E, { w: 2.8, loot: "arsenal", sure: { kevlar: 3 } }); p("crates", 30.36, 0.66, 0.1, { loot: "army", title: "Ящик с порохом", sure: { powder: 8 } }); p("rocketbox", 26.5, 0.72, 0.1, { loot: 0 }); p("table", 28.5, 2.7, 0, { w: 1.6, d: 0.8, set: 0, loot: "arsenal", hex: 0x7a7a68, title: "Стол оружейника" }); lamp(28, 0, 0, { hex: 0xf4f0e0, power: 20 });
  // The way further down.
  p("reader", 31.6, 5.5, 0, { card: "red" }); say("command", 33, -1, 0, { w: 2.2, plate: 0x8a2c22 }); lamp(31, 1, E, { hex: 0xff6040, light: 0xff5030, power: 14 }); lamp(34.4, -1, 0, { hex: 0xff6040, light: 0xff5030, power: 12 });
  // The film still runs. One of them has seen it to its end, many times.
  p("screen7", 9.2, 8.5, 0, { w: 4.4 }); p("projector", 9.18, 17.41, 0); for (const [z, n] of [[12.7, 0], [14.26, 1], [15.82, 2]]) for (const x of [7, 11.4]) p("chairs7", x, z, P, { n: 5, w: 2.8, k: n + (x > 9 ? 1 : 0) });
  p("sitter", 8.12, 12.72, P); lamp(4.5, 16.9, E, { hex: 0xff9a50, power: 9, far: 6 }); lamp(4.5, 10, E, { hex: 0xff9a50, power: 9, far: 6 }); p("mess", 9.4, 10.8, 0, { n: 6 }); p("ficus", 4.84, 8.87, 0); p("poster", 4.5, 13.4, E, { art: "travel", w: 0.6, h: 0.8 }); p("suitcase", 13.2, 17.54, 0.3); p("rug", 9.2, 11.1, 0, { w: 5.6, d: 1.5, hex: 0x7a2c28 });
  // The canteen: tables for a hundred, the last meal still on them.
  for (const z of [11.7, 14.4, 17.05]) for (const x of [16.6, 19.59]) p("messtable", x, z, 0, { w: 3 }); p("ficus", 14.34, 8.87, 0); p("vending", 23.48, 9, 0, { hex: 0x7a3a2c }); say("canteen", 14, 12.4, E, { w: 2.4, hex: 0x5a6a44 }); for (const [x, z] of [[17, 10], [22.4, 13], [18.6, 15.8]]) p("tube", x, z, 0, { hex: 0xfff0d0, power: 17 }); lamp(14, 16.4, E); p("mess", 18.7, 13, 0, { n: 7, r: 1.2 }); p("overturned", 22.81, 16, 1.2); p("blood", 18.7, 16, 0.6, { art: "smear", w: 0.9, d: 3 }); p("counter", 24.62, 13.6, -E, { w: 2.4, hex: 0xb8bcae, loot: "canteen", title: "Раздача" }); p("trash", 24, 18, 0); p("bin", 14.31, 18.75, 0); p("bodybag", 22.6, 18.4, E);
  // The kitchen.
  p("range7", 28.6, 9.1, 0); p("hood", 28.6, 8.5, 0, { w: 3.2 }); p("counter", 30.5, 9.94, -E, { w: 2.6, sink: 0.4, hex: 0xb8c0bc, loot: "canteen" }); p("table", 27.8, 12, 0, { w: 2, d: 0.9, set: 0, loot: "canteen", hex: 0xa8b2ae, title: "Разделочный стол" }); p("fridge", 26.61, 8.95, 0, { hex: 0xb8c4c4 }); p("pallet7", 30.1, 14.2, 0.1); p("sacks", 25.7, 14.4, 0.2); lamp(26.4, 8.5, 0, { hex: 0xfff0d8, y: 2.3 }); lamp(30.4, 8.5, 0, { hex: 0xfff0d8, flicker: 0.3 }); p("blood", 28.8, 13.4, 0, { w: 1.5 }); p("mess", 27, 13.2, 0, { n: 4 });
  // Food to the ceiling: this is what they had for three years.
  say("rations", 26.2, 15, 0, { w: 1.5, y: 2.1, plate: 0x4a5a44 }); p("bigrack", 31.19, 15.42, 0, { w: 2.6 }); p("bigrack", 33.7, 15.42, 0, { w: 2.2 }); p("bigrack", 25.42, 19.34, E, { w: 3.2 }); p("bigrack", 25.42, 22.89, E, { w: 2 }); p("bigrack", 28.84, 18.4, 0, { w: 3 }); p("bigrack", 32.6, 18.4, 0, { w: 2.6 }); p("bigrack", 28.84, 21.2, 0, { w: 3 }); p("bigrack", 32.6, 21.2, 0, { w: 2.6 }); p("pallet7", 34.1, 23.2, 0.1); p("pallet7", 32.64, 23.2, -0.1); p("sacks", 28.23, 23.47, 0); p("crates", 27.18, 23.4, 0.1, { loot: "canteen", title: "Ящик с галетами" }); for (const [x, z] of [[27.2, 17], [31.6, 17], [30.8, 19.8], [27.4, 22.4]]) p("tube", x, z, 0, { hex: 0xfff0d0, power: 18 });
  // Laundry.
  for (let i = 0; i < 3; i++) p("washer", 19 + i * 0.745, 19.46, 0); p("linen", 14.36, 22, E); p("basket", 19.42, 21.16, 0.4); p("basket", 20.2, 24, 1, { hex: 0xb0683c }); p("rack", 21.62, 22.4, -E, { w: 1.7, loot: "clothes", title: "Полка с формой" }); p("wash7", 17.7, 21.7, 0.06); p("wash7", 17.3, 23.2, -0.05, { k: 1 }); p("wet", 19.8, 22.6, 0, { r: 0.8 }); p("leak", 14, 20, E); lamp(20.2, 19, 0, { hex: 0xe8f4ff });
  for (const [k, x, z] of [["listener", 3.8, 6.4], ["riot", 14.4, 7.2], ["patient", 10.4, 6.6], ["riot", 26.6, 7], ["soldier", 18.6, 7.8], ["listener", 31.6, 6.6], ["patient", 8, 3.4], ["patient", 10.8, 3.6], ["patient", 16.4, 4.4], ["spitter", 21.6, 4.6], ["patient", 19.2, 3.6], ["patient", 5.8, 11.2], ["patient", 12.6, 11.4], ["soldier", 11.6, 16.9],
    ["screamer", 18.7, 15.7], ["patient", 15, 13], ["patient", 22.8, 11.6], ["patient", 18.7, 18.2], ["soldier", 22.9, 14.9], ["bloater", 27, 11], ["patient", 29.4, 12.8], ["listener", 30.6, 19.8], ["patient", 27.2, 20], ["patient", 19.4, 22.6], ["listener", 34.4, 1.4]]) f(k, x, z);
}

// ---------- floor three: the command ----------
const COMMAND = {
  high: 2.8, trim: 0x3f4a50, post: ["metal", 0x46525a], map: "#4a5560", metal: true,
  rooms: [
    room("Лестница командного пункта", [31, -5, 35, 5.5], ["metal", 0x6a7478], ["metal", 0x7a868c]), room("Коридор командного пункта", [27.5, -5, 31, 15], ["metal", 0x626c70], ["metal", 0x7a868c]), room("Узел связи", [31, 5.5, 36, 11.5], ["floor", 0x5f6a70], ["metal", 0x7f8c90]), room("Серверная", [31, 11.5, 36, 20], ["metal", 0x59646a], ["metal", 0x6a767c]),
    room("Зал командования", [11.5, -1, 27.5, 11], ["terrazzo", 0x7a848a], ["metal", 0x7c888e]), room("Лаборатория", [3.5, -1, 11.5, 7.5], ["tile", 0xb0bec0], ["tile", 0xb8c8c8]), room("Хранилище", [19, -6, 26, -1], ["metal", 0x7a8488], ["metal", 0x8a969a]), room("Кабинет коменданта", [11.5, -6, 19, -1], ["herring", 0x8a6040], ["damask", 0x6a5a48]),
    room("Караул", [13, 11, 17.4, 14.6], ["concrete", 0x7a7e7c], ["metal", 0x6a767c]), room("Второй караул", [21.6, 11, 26, 14.6], ["concrete", 0x7a7e7c], ["metal", 0x6a767c]),
  ],
  h: { [-1]: [door(13, 1.4, { leaf: "wood", hex: 0x5a3626 }), ["door", 22.4, 2.5, { leaf: "vault", metal: true, hex: 0x8a969a, lock: "vault", top: 2.5 }]], 11: [["gate", 15.2, 2.8, { roll: true, lock: "guard", metal: true, top: 2.4 }], ["gate", 23.8, 2.8, { roll: true, lock: "guard", metal: true, top: 2.4 }]] },
  v: { 31: [arch(-3, 2.2), door(8.4), door(13.2)], 27.5: [door(7.4, 2.2, { hex: 0x59656c })], 11.5: [card(2.6, "red")] },
};
function command(W, p, f) {
  const say = (art, x, z, t, o) => p("word", x, z, t, { art, ...o }), lamp = (x, z, t, o) => p("bulb", x, z, t, { hex: 0xff5a38, light: 0xff4a2c, power: 14, ...o }), cold = { hex: 0xb8e4ff, light: 0xa8dcff };
  say("command", 33, -5, 0, { w: 2.4, plate: 0x8a2c22 }); lamp(31.6, -5, 0); lamp(31, 1.4, E); p("barrel", 34.46, -4.46, 0, { hex: 0x8a3a2c }); p("lead", 32, -3, -E, { l: 2, hex: RED }); p("wet", 33.4, -3, 0, { r: 0.7 });
  // Red lamps all along the way.
  say("level3", 29.2, -5, 0, { w: 0.95, h: 0.84, y: 1.15, hex: RED }); p("lead", 29.2, 2.2, 0, { l: 9.6, hex: RED }); p("lead", 28.6, 7.4, -E, { l: 1.4, hex: RED }); for (const z of [-3.6, 0.6, 4.6, 10.4, 13.6]) lamp(27.5, z, E, { power: 11, far: 7 }); p("cables", 27.5, 2.6, E, { l: 2.6 }); p("fallen", 29.8, 4.4, 2.6, { coat: 0x5c6a48 }); p("blood", 29, 5.6, 0, { art: "smear", w: 0.8, d: 3 }); p("crates", 28.2, 14.37, 0.1, { loot: "depot7" }); p("bodybag", 30.4, 12.6, 0.1); p("mess", 29.4, 11.4, 0, { n: 4 }); p("leak", 27.5, 12, E);
  // Radio: somebody called for help from here until his batteries were empty.
  p("console7", 32.84, 6.05, 0, { w: 3.4, live: 1 }); p("office", 32.32, 6.52, P, { hex: 0x2f3a40 }); p("office", 33.94, 6.83, P + 0.4, { hex: 0x2f3a40 }); p("server", 35.4, 8.6, -E); p("server", 35.4, 9.5, -E); p("chart7", 31, 10.4, E, { w: 1.4 }); p("desk", 31.94, 10.96, P, { pc: 1, on: true, hex: 0x5a6a70, loot: "staff7" }); p("mess", 33.6, 9.2, 0, { n: 0, r: 1.3 }); p("files", 34.4, 11.11, P, { loot: "staff7" }); p("bulb", 31.6, 5.5, 0, cold); p("plate7", 34, 5.5, 0, { art: "signals", w: 1.1, hex: DARK });
  // Rows of machines that still count something.
  for (const z of [14.6, 16.8]) for (let i = 0; i < 3; i++) p("server", 33.74 + i * 0.82, z, 0); p("server", 35.4, 12.04, -E); p("cables", 34, 11.5, 0, { l: 3 }); p("bulb", 32.4, 11.5, 0, { ...cold, power: 11 }); p("bulb", 31, 17.4, E, { ...cold, power: 9 }); p("console7", 33.29, 19.5, P, { w: 2, live: 1 }); p("crates", 31.7, 19.36, 0.1, { loot: "depot7", title: "Ящик с платами", sure: { chip: 1 } }); p("fan", 31, 15.6, E); p("wet", 32.2, 16.4, 0, { r: 0.6 });
  // The hall. The table burns blue in the middle, everything else is red.
  p("maptable", 19.5, 4.6, 0); p("wallscreens", 17.4, -1, 0, { n: 6 }); for (const [x, z] of [[15.2, 2.2], [24, 2.2], [15.2, 8.2], [24, 8.2]]) p("pillar", x, z, 0); p("console7", 26.91, 3.47, -E, { w: 2.4, live: 1 }); p("console7", 12.94, 5.6, E, { w: 2, live: 1 }); p("office", 13.5, 5.4, -E, { hex: 0x26323a }); p("overturned", 25.89, 4.57, 1.1); p("lead", 26, 7.4, -E, { l: 2.6, hex: RED }); p("floorword", 19.6, 8.6, 0, { art: "object12", w: 3.4, hex: 0xc8ccc4, alpha: 0.3 });
  lamp(11.9, -1, 0, { power: 10 }); lamp(25.6, -1, 0); lamp(11.5, 0.6, E); lamp(11.5, 4.7, E); p("tube", 16.4, 5.2, E, { ...cold, power: 11 }); p("tube", 23, 5.2, E, { ...cold, power: 11 }); p("mess", 17, 6.8, 0, { n: 4, r: 1.4 }); p("blood", 22.4, 7.4, 0.7, { art: "smear", w: 1, d: 3.4 }); p("blood", 17.4, 1.4, 0, { w: 1.7 }); p("wet", 26.4, 10, 0, { r: 0.8 }); p("lockers", 19.5, 10.62, P, { n: 5, hex: 0x46525a, loot: "staff7", title: "Шкафчики штаба" });
  p("hoist7", 11.5, 9.3, E); p("reader", 11.5, 1.3, E, { card: "red" }); p("plate7", 11.5, 2.6, E, { art: "labor", w: 1.7, hex: 0x2f6a5a, y: 2.28 }); p("vaultframe", 22.4, -1, 0); p("plate7", 22.4, -1, 0, { art: "vault", w: 1.9, hex: DARK, y: 2.5 });
  // Behind the red reader: what they were working on.
  for (const [x, o] of [[4.46, {}], [5.95, { v: 1, turn2: 1.4 }], [7.44, { empty: true }], [9, { turn2: -0.8 }]]) p("tank7", x, -0.03, 0, o); p("labbench", 3.92, 4, E, { w: 2.4, loot: "lab7" }); p("labbench", 7.4, 3.6, 0, { w: 2.2, loot: "lab7" }); p("cooler", 11.1, 5.09, -E, { w: 1.4, title: "Холодильник с образцами", loot: "lab7" }); p("medcab", 5.05, 7.1, P, { loot: "lab7", sure: { kit: 1 } }); for (const [x, z] of [[8.2, 6.96], [8.9, 7], [11.05, 7.05]]) p("biobarrel", x, z, 0); p("mess", 7, 2.2, 0, { n: 6 }); p("bulb", 3.5, 6.4, E, { ...cold, power: 11 }); p("bulb", 7.3, -1, 0, { ...cold, power: 9, flicker: 0.5, y: 2.45 }); p("blood", 8.6, 2.4, 0, { w: 1.8 });
  // The vault: a plan on a table, gold for nobody, armour for a war.
  p("table", 22.4, -3.86, 0, { w: 1.8, d: 0.9, set: 0, hex: 0x4a565c, loot: 0 }); p("rack", 20.59, -5.56, 0, { w: 2.8, loot: "vault7", sure: { titanbar: 6 } }); p("rack", 24.46, -5.56, 0, { w: 2.6, loot: "vault7", sure: { armor: 1, helmet: 1 } }); p("rack", 19.45, -2.49, E, { w: 2.6, loot: "vault7", sure: { smg: 1 } }); p("rack", 25.58, -3, -E, { w: 2.6, loot: "vault7", sure: { chip: 3, kit: 2 } }); p("bulb", 22.6, -6, 0, { hex: 0xfff0d0, power: 20 }); p("bulb", 19, -5, E, { hex: 0xfff0d0, power: 12 }); p("rug", 22.4, -3, 0, { w: 2.8, d: 1.8, hex: 0x5a2c28 });
  // His own room.
  p("desk", 15.4, -4.2, 0, { lamp: true, on: true, hex: 0x5a3626, loot: "staff7", title: "Стол Коменданта" }); p("office", 15.32, -3.43, P, { hex: 0x3a2420 }); p("bookshelf", 12.58, -5.64, 0, { w: 1.8 }); p("bookshelf", 17.8, -5.64, 0, { w: 1.8, goods: ["books", "folders", "bottles", "books", "folders"] }); p("safe", 11.9, -3.9, E, { loot: "vault7" }); p("rug", 15.6, -2.8, 0, { w: 3.4, d: 2.2, hex: 0x7a2c28 }); p("sofa", 18.4, -2.19, -E, { hex: 0x4a2c24 }); p("chart7", 15.3, -6, 0, { w: 1.6 }); p("bulb", 14, -6, 0, { hex: 0xffc880 }); p("bulb", 11.5, -2, E, { hex: 0xffc880, power: 10 }); p("floorlamp", 18.71, -5.31, 0); p("mess", 16.6, -1.8, 0, { n: 4 });
  for (const x of [15.2, 23.8]) { p("rocketbox", x + 1.17, 14.1, 0, { loot: 0 }); p("bench7", x - 1.35, 14.2, 0, { w: 1.4 }); p("bulb", x < 20 ? 13 : 21.6, 13.2, E, { hex: 0xff5a38, light: 0xff4a2c, power: 9 }); }
  for (const [k, x, z] of [["listener", 32, -3.8], ["soldier", 29.6, 1.6], ["patient", 29, 9.6], ["patient", 33.4, 8.4], ["soldier", 32.2, 14.8], ["listener", 34.4, 17.2], ["patient", 9.6, 5.8], ["patient", 6, 5.4], ["spitter", 8.8, 5], ["listener", 16.8, -3.4]]) f(k, x, z);
  if (!did(W.state, "boss")) f("commandant", SPOTS.boss.x - X, SPOTS.boss.z - Z, { guard: true });
}

// ---------- above ----------
// The hill over the way in: concrete under grass, in the south a wall with a round hole. MID: the middle of the room below it,
// FACE: how far the wall stands before it, LONG: how far the hill goes back, WIDE: half of its width, CUT: half of the wall.
const MID = Z + 7.75, FACE = 4.9, LONG = 15.4, WIDE = 10.4, CUT = 4.6, TOP = 4.5, soft = (t) => { const v = Math.max(0, Math.min(1, t)); return v * v * (3 - 2 * v); };
const swell = (x, z) => TOP * (0.5 + 0.5 * Math.cos(P * Math.min(1, Math.abs(x) / WIDE))) ** 0.75 * soft((z + LONG - FACE) / (LONG * 0.46)) * (1 - soft((z - FACE + 1.2) / 3.6));
const height = (x, z) => (Math.abs(x) < CUT && z > FACE ? 0 : swell(x, z));
const mound = {
  over: "bunker",
  high: (x, z) => height(x, z - MID),
  // It lies on its back like the ground does: see land() in places.js.
  shape() {
    const xs = [-10.4, -9.4, -8.3, -7.2, -6.1, -5.2, -CUT - 0.05, -CUT + 0.05, -3.6, -2.4, -1.42, 0, 1.42, 2.4, 3.6, CUT - 0.05, CUT + 0.05, 5.2, 6.1, 7.2, 8.3, 9.4, 10.4], zs = [FACE + 2.4, FACE + 1.7, FACE + 1.1, FACE + 0.5, FACE + 0.02, FACE - 0.02, FACE - 0.7];
    for (let z = FACE - 1.7; z > FACE - LONG; z -= 1.25) zs.push(z);
    zs.push(FACE - LONG);
    const pos = [], nor = [], uv = [], idx = [], h = (x, z) => (Math.abs(x) < CUT && z > FACE ? -0.5 : swell(x, z) - 0.015), n = xs.length;
    zs.forEach((z, j) => xs.forEach((x, i) => {
      pos.push(x, -(z + MID), h(x, z));
      const gx = (swell(x + 0.2, z) - swell(x - 0.2, z)) / 0.4, gz = (swell(x, z + 0.2) - swell(x, z - 0.2)) / 0.4, l = Math.hypot(gx, gz, 1);
      nor.push(-gx / l, gz / l, 1 / l); uv.push(0, 0);
      // Soil fills the wall from behind, but not the hole in it.
      if (i && j && !(j === 5 && Math.abs(xs[i] + xs[i - 1]) < 1.5)) { const a = j * n + i; idx.push(a - n - 1, a - n, a, a - n - 1, a, a - 1); }
    }));
    const g = new T.BufferGeometry();
    for (const [k, list, n] of [["position", pos, 3], ["normal", nor, 3], ["uv", uv, 2]]) g.setAttribute(k, new T.Float32BufferAttribute(list, n));
    g.setIndex(idx);
    return g;
  },
};
// The wall before it, a ring of steel around the hole, and what grows on top.
function hill(b) {
  b.on({ vary: 0.2 }, () => { for (let i = 0; i < 190; i++) { const x = wob(WIDE), z = FACE - rand() * LONG, y = height(x, z); if (y > 0.05) b.plant(pick(["grass", "grass", "meadow", "hay", "fern"]), pick([0xb8c494, 0x98a878, 0xc8c090, 0x88986a]), x, z, 0.75, 0.5 + rand() * 0.3, rand() * 3, 2, 0.4, y - 0.05); } });
  const z = FACE + 0.05, c = 0xb4b2a6, edge = [[-CUT, 3.1], [-3, 4], [-1.4, 4.5], [0, 4.66], [1.4, 4.5], [3, 4], [CUT, 3.1]], up = ([x, y]) => [x, y, z];
  b.face("concrete", c, [[-CUT, 0, z], [-1.4, 0, z], [-1.4, 2.7, z], up(edge[2]), up(edge[1]), up(edge[0])]).face("concrete", c, [[1.4, 0, z], [CUT, 0, z], up(edge[6]), up(edge[5]), up(edge[4]), [1.4, 2.7, z]]).face("concrete", c, [[-1.4, 2.7, z], [1.4, 2.7, z], up(edge[4]), up(edge[3]), up(edge[2])]);
  // Its upper edge is as thick as an arm, water has run down from it for fifty years.
  edge.slice(1).forEach((q, i) => { const a = edge[i], l = Math.hypot(q[0] - a[0], q[1] - a[1]); b.box("concrete", 0xd0cec2, (a[0] + q[0]) / 2, (a[1] + q[1]) / 2 - 0.02, z - 0.1, l + 0.08, 0.2, 0.62, 0, 0, Math.atan2(q[1] - a[1], q[0] - a[0])); });
  for (const [x, w] of [[-3.9, 0.7], [-2.1, 0.5], [0.7, 0.4], [2, 0.6], [3.8, 0.8]]) b.smear("soot", 0x3a3c30, x, 2.6 - Math.abs(x) * 0.08, z + 0.02, w, 2.4, 0, 0.55);
  for (const s of [-1, 1]) b.box("concrete", 0xc4c2b6, s * 4.55, 0, 6.05, 0.5, 1.7, 2.7, 0, s * 0.35).box("concrete", 0xd8d6ca, s * 4.55, 1.7, 6.05, 0.64, 0.12, 2.8, 0, s * 0.35);
  // The corners of the hole are closed with steel, so that it is round.
  const N = 9; for (const s of [-1, 1]) { const q = [[s * 1.42, 2.72, z + 0.02]]; for (let i = 0; i <= N; i++) { const a = (i / N) * E; q.push([s * Math.cos(a) * 1.42, 1.3 + Math.sin(a) * 1.42, z + 0.02]); } for (let i = 1; i < q.length - 1; i++) b.face("*metal", 0x707c7a, s > 0 ? [q[0], q[i + 1], q[i]] : [q[0], q[i], q[i + 1]]); }
  b.ring("*metal", 0x8a9490, 0, 1.3, z + 0.08, 1.6, 0.2, E, 0, 0, 34, 7); for (let i = 0; i < 16; i++) { const a = (i / 16) * 2 * P + 0.1; b.cyl("*metal", 0xc0c8c6, Math.cos(a) * 1.6, 1.27 + Math.sin(a) * 1.6, z + 0.28, 0.06, 0.06, 8, 0.06, E); }
  b.smear("object12", 0x2e322c, 0, 3.5, z + 0.03, 2.6, 0.52, 0, 0.9).smear("star5", RED, -3, 2.5, z + 0.03, 0.8, 0.8, 0, 0.85).smear("trefoil", 0x2e322c, 3, 2.5, z + 0.03, 0.8, 0.8, 0, 0.8);
  b.box("*metal", DARK, 2.15, 3, z + 0.1, 0.2, 0.3, 0.16).box("!plain", 0xffb050, 2.15, 2.94, z + 0.15, 0.16, 0.14, 0.14);
  return 4.6;
}
// Nobody walks up its flanks. The room under it and the hole stay free.
const steep = (X, z, r) => { const x = Math.abs(X), v = z - MID; if (x < 3.3 && z > Z + 3.4 && z < Z + 12.1) return false; if (v > FACE - 0.55 && v < FACE + 0.3 && x < CUT + r) return x > 1.3 - r; return height(Math.max(0, x - r), v) > 0.3; };

export const bunker = {
  edge: 22,
  gloom: true,
  // His torch is white down here, and it shows him what lies before him.
  torch: { hex: 0xffe6c0, power: 19, far: 10, ahead: 1.05, high: 2.35 },
  things: THINGS,
  start: [2.2, 19.6],
  mound,
  hard: [0, 2],
  paint: [["concrete", 0xb0b2a8], ["dirt", 0xa8a090], ["gravel", 0x9a9a90]],
  wet: 0.8,
  turf: 3600,
  tufts: 520,
  herbs: [["hay", 0xc8c09c, 0.6, 0.42], ["grass", 0xa8b088, 0.6, 0.42], ["wheat", 0xc0b890, 0.5, 0.5], ["fern", 0x98a078, 0.7, 0.44]],
  blades: [0x8a8a5c, 0x7a7c52, 0xa09a68, 0x6c7048],
  litter: 26,
  drift: { n: 16, tones: [0xb0a080, 0x8a7a5a, 0xc8c0a8, 0x9a8a68] },
  build(W, paint) {
    const { batch: b, put, fence } = W;
    // vents: where steam comes from, readers: who wants a card, screens: where a film runs, lever: what starts the generator.
    Object.assign(W, { vents: [], readers: [], screens: [], lever: null });
    // ---------- the clearing ----------
    paint.road(1, [[2.2, 40], [2.2, 15], [0, 0]], 6.6, 0.4); paint.road(0, [[2.2, 40], [2.2, 15], [0, -1]], 4.4, 0.2); paint.disc(0, 0, 2.6, 4.2); paint.blob(1, 0, 4, 6.4, 0.9); paint.blob(1, 7, 10, 4.4, 0.9); paint.blob(1, -8.6, 9, 5, 0.9); paint.area(1, 9.4, -5, 14.8, 0.6, 0.9); paint.road(0, [[1.6, 2.6], [7, 1.6], [12, -0.6]], 2, 0.3); paint.blob(2, 14.4, 6.4, 6, 0.8);
    for (let i = 0; i < 26; i++) { const [x, z, w, d] = pick([[2.2, 17, 4, 12], [0.8, 4, 7, 8]]), k = 1.5 + rand() * 1.6; b.at(x + wob(w), z + wob(d)).mark(i % 2 ? "crackA" : "crackB", 0xffffff, 0, 0, k, k, rand() * 6, 0.6, 0.009); }
    for (let i = 0; i < 6; i++) b.at(2.1 - i * 0.2, 18 - i * 2.6).mark("stripe", 0xe8e4d8, 0, 0, 0.15, 1.4, 0, 0.6, 0.01);

    W.house({
      id: "bunker", at: [X, Z], high: 2.7, skin: ["concrete", 0xb4b2a8], trim: 0x59645f, base: null, plinth: 0, map: "#6f7a5c", metal: true, post: ["concrete", 0xa0a098],
      roof: { draw: hill },
      rooms: [room("Вход", [14.7, 3.4, 21.3, 12.1], ["concrete", 0x9a9c94], ["concrete", 0xa4a69e])],
      h: { 12.1: [arch(18, 2.6, { top: 2.5 })] },
      stairs: [{ from: -1, at: [18, 4.56], go: "s", run: 4.64, w: 2.2, hex: 0xb0aea4 }, { from: -2, at: [2, 9.4], go: "s", run: 4.4, w: 1.6, hex: 0xb0aea4 }, { from: -3, at: [33, -0.82], go: "s", run: 4.72, w: 1.6, look: "metal", hex: 0x8a9498 }],
      below: [LOCK, QUARTERS, COMMAND].map((q, i) => ({ ...q, inside: (p, f) => { bands(p, q, i); [lock, quarters, command][i](W, p, f); } })),
      inside(p) { p("bulb", 16.3, 3.4, 0, { battery: 1, hex: 0xffb060, power: 9, far: 6, flicker: 0.3 }); p("word", 19.6, 3.4, 0, { art: "level1", w: 1, h: 0.86, y: 1.2, hex: YELLOW }); p("crates", 15.4, 11.54, 0.1, { loot: 0 }); p("barrel", 20.78, 11.62, 0, { hex: 0xb8902c }); p("blood", 18.4, 10.8, 0.2, { art: "smear", w: 0.8, d: 2.4 }); p("hatch", 18, 9.7, 0, { w: 2.7, d: 0.7 }); },
    });
    W.solids.push({ x: 0, z: MID + FACE - LONG / 2 + 1.2, hw: WIDE, hd: LONG / 2 + 1.4, turn: 0, tall: true, test: steep });
    for (const s of [-1, 1]) W.solids.push({ x: s * 4.55, z: MID + 6.05, hw: 0.3, hd: 1.4, turn: s * 0.35, tall: true });
    // The leaf of the round door, a hand thick, leans open beside the hole since the last of them came out.
    const LX = 1.75, LZ = MID + FACE + 0.3, turn = -1.05;
    b.at(LX, LZ, turn).frame(0, 1.42, 0, 0, 0, 0, () => { b.cyl("*metal", 0x8a9490, 1.4, -0.17, 0, 1.42, 0.34, 32, 1.42, E).ring("*metal", 0xc8a040, 1.4, 0, 0.32, 0.4, 0.035, E, 0, 0, 22, 6).ring("*metal", 0x707c7a, 1.4, 0, 0.18, 1.22, 0.05, E, 0, 0, 32, 5); for (let i = 0; i < 6; i++) { const a = i * 1.047; b.rod("*metal", 0xc0c8c6, 1.4 + Math.cos(a), Math.sin(a), 0.22, 1.4 + Math.cos(a) * 1.4, Math.sin(a) * 1.4, 0.22, 0.05, 7); } b.box("*metal", 0x59645f, -0.02, -0.5, 0, 0.3, 1, 0.5); });
    W.solids.push({ x: LX + Math.cos(turn) * 1.4, z: LZ - Math.sin(turn) * 1.4, hw: 1.4, hd: 0.24, turn, tall: true });
    W.lamp(1.4, 2.7, LZ + 1, 0xffb060, 12, 8, 0.2);

    // ---------- the guard house ----------
    W.house({
      id: "watch", at: [6.4, 9.8], high: 2.6, skin: ["plaster", 0xc0c0ac], trim: 0x5f6b58, base: ["concrete", 0x9a9c94], map: "#7f8a6c", metal: true, post: ["concrete", 0xa8a89c, 0.24],
      roof: { type: "flat", deck: "sheet", deckHex: 0x7a8072, wall: 0.18, top(q) { q.mark("moss", 0xffffff, 0.4, 0, 2.4, 2, 1, 0.8, 0.02).rod("*metal", STEEL, -1.4, 0, -1.2, -1.4, 2.6, -1.2, 0.03, 5).mark("leavesB", 0xffffff, -0.8, 0.6, 2, 2, 1, 0.9, 0.025); } },
      rooms: [{ name: "Проходная", r: [0, 0, 4.4, 3.8], floor: ["floor", 0x9a8a70], wall: ["plank", 0xb8b098], skirt: 0 }],
      h: { 0: [["window", 2.2, 1.6, { metal: true, broken: true }]], 3.8: [["window", 3.2, 1.4, { metal: true }]] }, v: { 0: [["door", 2.7, 1.2, { leaf: "metal", hex: 0x5f7050, light: true }], ["window", 1, 1.2, { metal: true }]], 4.4: [["window", 1.9, 1.6, { metal: true }]] },
      inside(p, f) { p("desk", 2.32, 0.57, 0, { pc: 0, loot: "police" }); p("office", 2.22, 1.28, P); p("lockers", 4.04, 2.18, -E, { n: 3, w: 1.2, hex: OLIVE, title: "Шкаф охраны", loot: "police" }); p("bunk", 3.3, 3.3, E); p("poster", 3.8, 0, 0, { art: "plan", w: 0.8, h: 0.58, y: 1.3 }); p("mess", 1.8, 2.5, 0, { n: 4, r: 0.7 }); f("soldier", 2.2, 2.5); },
    });
    // ---------- the lorries, the lift, what breathes ----------
    put("truck", -7.92, 9.4, 0.5, { army: true, cover: 0x8a946c, sure: { kevlar: 1 } }); put("truck", -13.6, 5, P - 0.7, { army: true, cover: 0x7a8464, loot: 0 }); put("crates", -10, 6.4, 0.3); put("tires", -5.04, 11.99, 0.4); put("barrel", -11.27, 10.3, 0, { hex: 0x6a7a54 }); put("barrel", -10.7, 10.7, 0, { hex: 0xa8543c }); put("aid", -4.6, 6, 0.3, { n: 2 });
    put("liftbox", 12, -3.4, 0); put("lamp", 14.6, -1.4, -E, {}); put("shaft7", -12.4, -4.6); put("shaft7", 13.4, -7.4); put("shaft7", -11.6, -12.4); put("mast7", -16.6, -13.2); put("generator", -14, -9.8, 0.2);
    put("booth", 5.4, 16.81, -E); put("gatebar", 4.6, 14.8, P, { up: 1 }); put("post", -1.6, 15.99, 0.1, { art: "stopsign", w: 1.1 });
    // Wire around it, with gaps that somebody has cut.
    for (const [x1, z1, x2, z2] of [[-20.6, 14.8, -14.4, 14.8], [-12, 14.8, -0.6, 14.8], [6.8, 14.8, 12.6, 14.8], [15.2, 14.8, 20.6, 14.8], [-20.6, 14.8, -20.6, 1.4], [-20.6, -1.4, -20.6, -19.6], [20.6, 14.8, 20.6, -2], [20.6, -5, 20.6, -19.6]]) fence(x1, z1, x2, z2, "mesh", { wire: true });
    put("barrier", -3.32, 13.34, 0.1, { solid: 1 }); fence(-3.6, 8.4, -1.6, 8.9, "sand"); fence(3.6, 6.2, 5.4, 5.6, "sand"); put("bodybag", 3.4, 10.6, 0.4); put("blood", 1.6, 7.2, 0.3, { art: "smear", w: 0.9, d: 3.4 });
    for (const [x, z, t] of [[8.7, 3.2, -0.3], [12, 12.6, 0.2], [19.8, 6, -E]]) { b.at(x, z, t).shade(0.8, 0.3, 0.4); for (const s of [-1, 1]) b.rod("*metal", 0x8a8a80, s * 0.36, 0, 0, s * 0.36, 1.5, 0, 0.022, 5); b.box("*plain", YELLOW, 0, 0.85, 0.02, 0.96, 0.66, 0.025).smear("skull", 0x1a1814, -0.24, 0.94, 0.036, 0.42, 0.44).smear("mines", 0x1a1814, 0.2, 1.05, 0.036, 0.46, 0.2); }
    // Dead pines. A few of the living ones stand between them.
    for (const [x, z, h] of [[-18, 18.4, 3.2], [-10.4, 19.4, 3.6], [-17.4, 11, 3], [-4.6, 19.8, 3.2], [9.4, 19.6, 3.4], [15.6, 18.2, 3.6], [19.2, 13.2, 3.2], [17.6, -7.4, 3.6], [19, -14.6, 3.4], [11.6, -16.6, 3.8], [3.4, -19, 3.4], [-4.6, -19.4, 3.6], [-14.4, -18.6, 3.2], [-18.6, -6.6, 3.4], [-18.4, 0.4, 3]]) { b.on({ tall: true }, () => tree(b, x, z, { kind: "bare", h, k: 1.15 })); W.solids.push({ x, z, hw: 0.2, hd: 0.2, turn: 0 }); }
    for (const [t, x, z] of [["tree", -19, 20.4], ["tree", 18.6, 20.4], ["tree", -7.6, -18.4], ["tree", 15.4, -18.6], ["tree", 18.34, -10.99], ["rock", -16.4, 7.4], ["rock", 7.4, -17.4], ["rock", -8.4, 17.4], ["rock", 17.6, 16.81], ["stick", -5.6, 16.6], ["stick", 12.2, 17.4], ["stick", -17.6, -2.6], ["stick", 4.6, -17.4], ["pebble", -12.6, 16.4], ["pebble", 9.6, -12.4], ["pebble", -19, -13.4]]) W.node(t, x, z);
    for (const [x, z] of [[-19.4, 9], [-6.6, 18.2], [12.8, 19.8], [16.4, -12.4], [-11.6, -17.4], [10.4, -10.2], [-18.6, 15.8]]) W.bush(x, z, { tone: pick(["olive", "dark"]) });
    for (const [x, z, list, r] of [[-7.6, 5.4, ["citizen", "walker"], 2], [8.4, 7.6, ["citizen"], 1], [-14.6, -2, ["soldier"], 1.8], [16.4, -5.6, ["citizen", "walker"], 1.6], [-1.6, 5.4, ["patient"], 1], [17.4, 13, ["citizen"], 1], [-14, 12.6, ["patient"], 1]]) W.pack(x, z, list, r);
  },
};
// The lower half of the walls is painted, as in every building of the army: green on the first floor, then blue, then grey.
const BAND = [[0x6f8a74, 0x2f3a34], [0x7a9a8c, 0x3a4a44], [0x3f5560, 0xc8362a]], TILED = /Душевые|Медпункт|Прачечная|Кухня|Лаборатория|Кинозал|отдыха|Кабинет/;
function bands(p, q, i) {
  for (const { r, name } of q.rooms) {
    if (TILED.test(name)) continue;
    for (const [holes, line, from, to, turn] of [[q.h[r[1]], r[1], r[0], r[2], 0], [q.v[r[0]], r[0], r[1], r[3], E]]) {
      let at = from + 0.02;
      const list = (holes || []).filter((v) => v[1] > from && v[1] < to).sort((a, c) => a[1] - c[1]).map((v) => [v[1] - v[2] / 2 - 0.12, v[1] + v[2] / 2 + 0.12]);
      for (const [a, c] of [...list, [to - 0.02, 0]]) { const mid = (a + at) / 2; if (a - at > 0.3) p("band", turn ? line : mid, turn ? mid : line, turn, { w: a - at, hex: BAND[i][0], line: BAND[i][1] }); at = c; }
    }
  }
}
