// The roof of the trading city: nobody has come up here since they closed the door behind them. Tents, a greenhouse, washing
// on a line, fire in barrels, and around the biggest one of them a market: four stalls, every one of them of its own colour.
// Who lives here and what they say is in stalls.js, what they give and take in market.js.
import { rand } from "./dice.js";
import { kit } from "./props.js";

const P = Math.PI, E = P / 2, { pick, wob } = kit;
// The four stalls, in the coordinates of the house: where the table stands and where it looks.
export const STALLS = [
  { k: "food", x: 17.6, z: 20.2, turn: 0, text: "ЕДА", cloth: [0x3a8a4a, 0xf0ead8] },
  { k: "parts", x: 21.8, z: 20.2, turn: 0, text: "ЖЕЛЕЗО", cloth: [0x2f6ea8, 0xe8e4da] },
  { k: "arms", x: 12.2, z: 23, turn: E, text: "ОРУЖИЕ", cloth: [0xa83428, 0x3a3634] },
  { k: "maps", x: 12.2, z: 26.8, turn: E, text: "ДИВО", cloth: [0x7a4a9a, 0xf0d890] },
];
// Where the seller stands: behind his table.
export const behind = (q) => ({ x: q.x - Math.sin(q.turn) * 0.86, z: q.z - Math.cos(q.turn) * 0.86 });
// Who else lives here, and what they are at: see stalls.js. The first one has let him in.
export const DWELLERS = [
  { k: "guard", x: 26.6, z: 6.9, turn: 0.6, does: "stand" },
  { k: "cook", x: 31.4, z: 24.2, turn: -2.4, does: "stir" },
  { k: "smoker", x: 20.9, z: 26.6, turn: -2.2, does: "sit" },
  { k: "washer", x: 35.4, z: 22.4, turn: -0.4, does: "stand" },
  { k: "gardener", x: 8.7, z: 11.6, turn: -2.6, does: "stoop" },
];
export const DOG = [[22.6, 23.2], [16.2, 22.6], [15.4, 27.4], [22.4, 28.6], [23, 25.6]];

export const roofplan = (dome) => ({
  high: 1.05, plinth: 0, wells: [dome],
  rooms: [{ name: "Рынок на крыше", r: [0, 0, 44, 30], floor: ["concrete", 0xb0aca4], wall: ["plaster", 0xd8d2c4], skirt: 0, bare: true }],
  // One gap in the parapet: there the goods lift arrives.
  h: { 30: [["arch", 9, 2.2, { metal: true, top: 1.01 }]] }, v: {},
});
export function rooftop(W, p) {
  const b = W.batch, at = (x, z, t = 0) => b.at(W.house8[0] + x, W.house8[1] + z, t, W.level.y + 0.1), string = (x1, z1, x2, z2, o = {}) => p("festoon", x1, z1, 0, { to: [x2 - x1, 2.75, z2 - z1], y: 2.75, ...o }), rug = (x, z, w, d, hex, t = 0) => p("rug", x, z, t, { w, d, hex });
  p("dome8", 22, 14.5, 0, { w: 10, d: 7 });
  // Tar in seams, puddles, gravel in the corners.
  for (let i = 0; i < 26; i++) at(2 + (i % 9) * 5, 2 + ((i / 9) | 0) * 11 + wob(6)).mark("oil", 0x4a4640, 0, 0, 1.6 + rand() * 1.6, 1.2 + rand(), rand() * 6, 0.35, 0.012); for (let i = 0; i < 30; i++) at(wob(42) + 22, wob(28) + 15).mark(i % 2 ? "crackA" : "crackB", 0xffffff, 0, 0, 1.4 + rand() * 1.4, 1.4 + rand(), rand() * 6, 0.5, 0.013);

  // ---------- the market ----------
  for (const q of STALLS) { p("stall8", q.x, q.z, q.turn, { kind: q.k, cloth: q.cloth, text: q.text }); rug(q.x + Math.sin(q.turn) * 1.4, q.z + Math.cos(q.turn) * 1.4, 2.2, 1.1, q.cloth[0], q.turn); }
  rug(19.6, 25.2, 4.6, 3.4, 0xa8543c, 0.1); p("firebarrel", 19.6, 25, 0); for (const [x, z, o] of [[18.2, 26.1, { hex: 0x7a9a5a }], [20.9, 26.6, { crate: 1 }], [18.14, 23.94, { crate: 1, hex: 0x3a6a8a }], [21.1, 24, { hex: 0xb8843a }]]) p("seat8", x, z, wob(1), o);
  for (const [x, z] of [[14.6, 20.8], [24.6, 20.8], [25.2, 28.8], [14.4, 28.84]]) p("mastpole", x, z, 0, {});
  string(14.6, 20.8, 25.2, 28.8, { sag: 0.5, tones: [0xffc868, 0xff8a4a, 0xffe0a0], power: 17 }); string(24.6, 20.8, 14.4, 28.84, { sag: 0.5, tones: [0xffc868, 0x8ae0a0, 0xffe0a0], light: 0 }); string(14.6, 20.8, 24.6, 20.8, { sag: 0.3, light: 0 }); string(14.6, 20.8, 14.4, 28.84, { sag: 0.3, light: 0 });
  p("crates", 14.66, 20.22, 0, { loot: 0 }); p("sacks", 24.64, 20.28, 0, { loot: 0 }); p("barrel", 11.5, 21.3, 0, { hex: 0x4a6a78 }); p("boxes", 10.4, 25, E, { loot: 0 }); p("crates", 9.6, 23, 0.4, { loot: 0 }); p("trolley8", 25.6, 24.6, 0.7, { full: true }); p("barrow", 23.8, 27.6, -0.6);
  // The way from the lift.
  p("hatch", 9, 28.9, 0, { w: 2.4, d: 1.4 }); p("lantern", 7.4, 29.2, 0); for (const x of [7.4, 10.6]) p("bollard", x, 28.2, 0);

  // ---------- where they live ----------
  for (const [x, z, t, o] of [[29.3, 20.8, 0.1, { hex: 0x9aa86a, patch: 0xc8543c }], [33.2, 20.4, -0.06, { hex: 0x5a86a8, wool: 0x3a6a5a }], [37.14, 20.7, 0.12, { hex: 0xc8904a, patch: 0x5a7a8a, wool: 0x5a4a8a }], [41.24, 21.2, -0.2, { hex: 0xa85a4a }], [40.9, 25.6, -E, { hex: 0x7a8a7a, patch: 0xd8b060 }]]) p("tent8", x, z, t, o);
  p("kettle8", 31.8, 25.2, 0); for (const [x, z, o] of [[30.1, 25.8, { crate: 1, hex: 0xc87a3a }], [33.54, 25.8, { hex: 0x5a8a6a }], [31.8, 27.1, { crate: 1, hex: 0x7a4a6a }]]) p("seat8", x, z, wob(1), o); rug(31.8, 25.4, 3.6, 3, 0x5a6a4a, 0.3); p("table", 35.6, 27.6, 0.1, { w: 1.6, d: 0.8, cloth: "plaid", loot: 0 }); p("laundry", 36.3, 24, 0, { n: 5 }); string(29.6, 23.4, 38.5, 24, { sag: 0.45, tones: [0xffc868, 0xffe0a0, 0x7ac0ff, 0xff9a5a] }); p("mastpole", 29.6, 23.4, 0); p("mastpole", 38.5, 24, 0); p("bike", 43.6, 28, 0, { hex: 0x3a7ac8 }); p("firebarrel", 28, 27.8, 0); p("ball", 34.4, 28.8, 0, { hex: 0xf0c848 });
  // ---------- what they live on ----------
  p("glasshouse", 5.6, 8.4, 0); for (const [x, z, k] of [[4.7, 11.6, "cabbage"], [6.42, 11.6, "tomato"], [4.7, 13.4, "tops"], [6.42, 13.4, "cabbage"], [4.7, 15.2, "tomato"], [6.42, 15.2, "clump"]]) p("plantbox", x, z, 0, { k }); p("cistern", 11.5, 8.7, 0); p("bucket", 9.4, 10.4, 0, { hex: 0x3a7ac8, full: 0x3a7ac8 }); p("solar", 4.4, 3, 0, { n: 3 }); p("solar", 8.4, 3, 0, { n: 3 }); p("solar", 12.4, 3, 0, { n: 3 }); p("sacks", 9.2, 14.6, 0.3, { loot: 0 }); string(9.6, 7, 9.6, 16.6, { sag: 0.4 }); p("mastpole", 9.6, 7, 0); p("mastpole", 9.6, 16.6, 0);
  // ---------- the head of the stairs, and the way from there ----------
  p("stairhead", 24.76, 3.4, 0); p("sandbags8", 27.6, 5, E); p("sandbags8", 27.68, 6.04, E); p("firebarrel", 28.64, 7.86, 0); p("seat8", 26.76, 7.8, 0, { crate: 1 }); p("lantern", 23.6, 6.6, 0); string(26.4, 7.8, 29.2, 18.3, { sag: 0.6, power: 15 }); p("mastpole", 26.4, 7.8, 0); p("mastpole", 29.2, 18.3, 0);
  // What was up here before them.
  for (const [x, z, t] of [[32.9, 4, 0], [35.5, 4, 0], [39.6, 5, E], [33.6, 9.4, 0]]) p("aircon", x, z, t); p("aerial8", 39.8, 10.6, 0); p("aircon", 18.6, 4.4, 0); for (const [x, z] of [[37.5, 14.2], [31.4, 13.4], [41.2, 15]]) p("bedroll", x, z, 0.3 + wob(1), { hex: pick([0x6a7a5a, 0x8a5a4a, 0x4a6a8a]) }); p("tarp8", 37.6, 14.4, 0, {}); p("boxes", 41.4, 12.6, 0, { loot: 0 }); p("barrel", 30.6, 15.6, 0, { hex: 0x4a6a78 }); p("woodpile", 33.4, 16.8, 0);
}
