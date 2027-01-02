// Everything that can be searched. A stack in the box is a pile on the shelf: what the hero takes is
// gone from the model as well, and cupboards stay open once somebody looked inside.
import { Batch } from "./batch.js";
import { rand, reseed, dispose } from "./models.js";
import { kit } from "./props.js";
import { ITEMS } from "./data.js";
import { AGAIN, POOLS, SPECIAL, hash, roll } from "./loot.js";
import { luckOf, share } from "./haul.js";
import { STANDS, small } from "./moto.js";
import { PAPERS } from "./papers.js";
import { PILES } from "./smallparts.js";
import { isWild } from "./atlas.js";
import { due, lies } from "./wheels.js";
import { make } from "./inventory.js";
import { fromRow, rowOf, withOwn } from "./gunmods.js";
import { GOODS12, furniture } from "./stores12.js";

const P = Math.PI, E = P / 2, { goods, bottle, wob } = kit;

// ---------- piles ----------
const STRIP = { can: "tins", stew: "tins", crackers: "packs", choco: "packs", water: "bottles", soda: "bottles", jam: "jars", honey: "jars", berry: "jars", bandage: "medicine", med: "medicine", kit: "medicine", nails: "parts", bolts: "parts", tape: "parts", spring: "parts" };
const SPREAD = [[0, 0], [0.13, 0.05], [-0.13, 0.04], [0.05, -0.12], [-0.09, -0.11]];
const tin = (b, x, z, hex) => b.cyl("*metal", 0xb8bec0, x, 0, z, 0.052, 0.13, 9).cyl("*plain", hex, x, 0.018, z, 0.054, 0.094, 9);
const some = (b, m, fn) => SPREAD.slice(0, m).forEach(([x, z], i) => fn(x, z, i));
const bar = (b, x, y, z, hex) => b.soft("*metal", hex, x, y, z, 0.1, 0.06, 0.24, 0.015);
const block = (b, w, h, d, hex, band) => b.box("grain", hex, 0, 0, 0, w, h, d).box("plain", band, 0, h * 0.4, 0, w + 0.004, h * 0.2, d + 0.004);
// Small models, about 0.35 wide. `m` says how many pieces, one to five.
const LOOSE = {
  can: (b, m) => some(b, m, (x, z, i) => tin(b, x, z, [0xb8512a, 0xc8862c, 0x8a3a2c][i % 3])),
  stew: (b, m) => some(b, m, (x, z, i) => tin(b, x, z, [0x3f5f3a, 0x55704a][i % 2])),
  crackers: (b, m) => some(b, Math.ceil(m / 2), (x, z, i) => b.box("*plain", [0xd8a24a, 0xc84a38, 0x4a7fa8][i % 3], x, 0, z, 0.15, 0.2, 0.06, 0, wob(0.5))),
  // A packet of paper with a green leaf on it, leaning a little.
  seeds: (b, m) => some(b, m, (x, z, i) => b.box("*plain", 0xe9dcb4, x, 0.01, z, 0.13, 0.19, 0.03, -0.25, wob(0.5)).box("*plain", 0xc8603c, x, 0.16, z - 0.035, 0.134, 0.04, 0.034, -0.25, 0).ball("*plain", 0x5fae3a, x - 0.02, 0.1, z + 0.005, 0.045, 0.06, 0.02, 6, 4).ball("*plain", 0x86cc4e, x + 0.026, 0.085, z + 0.008, 0.035, 0.05, 0.018, 6, 4)),
  choco: (b, m) => some(b, m, (x, z, i) => b.box("*plain", [0x6a2f22, 0x8a3c5a][i % 2], x, 0.01 * i, z, 0.17, 0.02, 0.08, 0, wob(1.4))),
  water: (b, m) => some(b, m, (x, z) => bottle(b, x, 0, z, 0x8ac4e0, 1.1)),
  soda: (b, m) => some(b, m, (x, z, i) => bottle(b, x, 0, z, [0xd86a2c, 0x5a9a3a][i % 2], 1)),
  jam: (b, m) => some(b, m, (x, z, i) => b.cyl("*plain", [0xa82c2c, 0xd87a2a, 0x5a7a2c][i % 3], x, 0, z, 0.05, 0.11, 9).cyl("*metal", 0xd8c890, x, 0.11, z, 0.053, 0.022, 9)),
  honey: (b, m) => some(b, m, (x, z) => b.cyl("*plain", 0xe0a02c, x, 0, z, 0.055, 0.1, 9).cyl("*plain", 0xf0e8d0, x, 0.1, z, 0.057, 0.025, 9)),
  apple: (b, m) => some(b, m, (x, z, i) => b.ball("*plain", [0xb8342a, 0xc8842c][i % 2], x, 0.055, z, 0.055, 0.052, 0.055, 8, 6)),
  corn: (b, m) => some(b, m, (x, z) => b.rod("*plain", 0xe8b83c, x - 0.08, 0.035, z, x + 0.08, 0.035, z, 0.034, 7, 0.014)),
  gourd: (b) => b.ball("*plain", 0xe07a22, 0, 0.13, 0, 0.17, 0.13, 0.17, 10, 7).rod("plain", 0x6a7a3a, 0, 0.24, 0, 0.03, 0.32, 0.02, 0.02, 5),
  berry: (b, m) => b.lathe("wood", 0xc8a478, [[0.08, 0], [0.14, 0.09], [0.12, 0.09], [0, 0.06]], 0, 0, 0, 10).ball("*plain", 0xb8283a, 0, 0.07, 0, 0.11, 0.04 + m * 0.008, 0.11, 9, 5),
  meat: (b) => b.soft("*plain", 0xa8302e, 0, 0, 0, 0.26, 0.07, 0.17, 0.03).box("plain", 0xe8d0b8, 0.06, 0.066, 0.02, 0.07, 0.008, 0.04),
  gold: (b, m) => { b.soft("fabric", 0x14161e, 0, 0, 0, 0.3, 0.02, 0.24, 0.008); some(b, m, (x, z, i) => (i % 2 ? b.ring("*metal", 0xf0b83c, x, 0.03, z, 0.05, 0.011, 0.3, 0, 0, 14, 5) : b.ring("*metal", 0xf0c04a, x, 0.027, z, 0.075, 0.009, 0, 0, 0, 16, 4).ring("*metal", 0xf0c04a, x, 0.027, z, 0.055, 0.008, 0, 0, 0, 14, 4))); },
  gem: (b, m) => { b.soft("fabric", 0x14161e, 0, 0, 0, 0.3, 0.02, 0.24, 0.008); some(b, Math.max(2, m), (x, z, i) => { const c = [0xe8283c, 0x2a7af0, 0x2ad070, 0xb050f0][i % 4]; b.cyl("*plain", c, x * 0.8, 0.02, z * 0.8, 0.012, 0.045, 7, 0.05).cyl("*plain", c, x * 0.8, 0.065, z * 0.8, 0.05, 0.02, 7, 0.034).box("!plain", 0xffffff, x * 0.8 - 0.012, 0.086, z * 0.8, 0.014, 0.002, 0.014); }); },
  bandage: (b, m) => some(b, m, (x, z) => b.cyl("fabric", 0xf4f0e6, x, 0, z, 0.05, 0.075, 10).cyl("plain", 0xc8c0b0, x, 0.075, z, 0.018, 0.004, 7)),
  med: (b) => b.soft("*plain", 0xf0f0ea, 0, 0, 0, 0.28, 0.17, 0.12, 0.02).sign("redcross", 0, 0.03, 0.064, 0.11, 0.11),
  kit: (b) => b.soft("*plain", 0xb8342a, 0, 0, 0, 0.34, 0.2, 0.2, 0.03).box("*plain", 0xf4f0ea, 0, 0.07, 0.103, 0.14, 0.04, 0.004).box("*plain", 0xf4f0ea, 0, 0.02, 0.103, 0.04, 0.14, 0.004).box("*plain", 0x2a2c2e, 0, 0.2, 0, 0.12, 0.03, 0.03),
  nails: (b) => { block(b, 0.17, 0.09, 0.12, 0xb8a078, 0x3a4a5a); b.box("*metal", 0x9aa4a8, 0, 0.088, 0, 0.14, 0.01, 0.09); },
  bolts: (b, m) => { b.box("*plain", 0x3a5a7a, 0, 0, 0, 0.2, 0.07, 0.15); some(b, m, (x, z) => b.cyl("*metal", 0xa8b0b4, x * 0.5, 0.06, z * 0.4, 0.022, 0.035, 6)); },
  tape: (b, m) => some(b, Math.min(3, m), (x, z, i) => b.ring("*plain", [0x2f6fb0, 0x2a2c2e, 0xb8b8b0][i % 3], x, 0.025, z, 0.05, 0.022, 0, 0, 0, 14, 5)),
  rope: (b) => { for (let i = 0; i < 3; i++) b.ring("fabric", i % 2 ? 0xcaa768 : 0xb08c50, 0, 0.025 + i * 0.04, 0, 0.11, 0.026, 0, 0, 0, 14, 5); },
  cloth: (b, m) => { for (let i = 0; i < Math.min(4, m + 1); i++) b.soft("fabric", [0xe9e0c0, 0x8aa0b0, 0xc88a6a, 0xd8d0b0][i], 0, i * 0.055, 0, 0.32, 0.055, 0.24, 0.02, 0, wob(0.12)); },
  hide: (b) => b.soft("fabric", 0x9a673f, 0, 0, 0, 0.36, 0.06, 0.28, 0.025, 0, 0.2).soft("fabric", 0xc99f70, 0.02, 0.055, 0.01, 0.3, 0.04, 0.22, 0.02, 0, 0.1),
  kevlar: (b, m) => { for (let i = 0; i < Math.min(3, m); i++) b.cyl("fabric", 0x4a5444, 0, i * 0.1, 0, 0.055, 0.42, 10, 0.055, 0, 0, E); },
  plastic: (b, m) => { for (let i = 0; i < Math.min(4, m + 1); i++) b.box("*plain", [0x3a8fb0, 0xd8dde0, 0xd06a3a, 0x55b0c8][i], 0, i * 0.035, 0, 0.28, 0.03, 0.22, 0, wob(0.4)); },
  ingot: (b, m) => some(b, m, (x, z, i) => bar(b, x, i > 2 ? 0.06 : 0, z, 0xaab6bd)),
  steel: (b, m) => some(b, m, (x, z, i) => bar(b, x, i > 2 ? 0.06 : 0, z, 0x5f7f9c)),
  iron: (b, m) => some(b, m, (x, z) => b.ball("rock", 0xa9552f, x, 0.05, z, 0.07, 0.055, 0.065, 6, 4)),
  copper: (b, m) => some(b, m, (x, z) => b.ball("rock", 0x5aa890, x, 0.05, z, 0.07, 0.055, 0.065, 6, 4)),
  sulfur: (b, m) => some(b, m, (x, z) => b.ball("rock", 0xe8cc3a, x, 0.05, z, 0.07, 0.055, 0.065, 6, 4)),
  lead: (b, m) => some(b, m, (x, z) => b.ball("rock", 0x7c8794, x, 0.05, z, 0.07, 0.055, 0.065, 6, 4)),
  powder: (b) => b.lathe("wood", 0xb8946c, [[0.08, 0], [0.1, 0.1], [0.08, 0.2], [0, 0.2]], 0, 0, 0, 11).ring("*metal", 0x3a3e40, 0, 0.05, 0, 0.093, 0.008, 0, 0, 0, 12, 4).ring("*metal", 0x3a3e40, 0, 0.15, 0, 0.093, 0.008, 0, 0, 0, 12, 4),
  chip: (b) => b.box("*plain", 0x2f7a4a, 0, 0, 0, 0.18, 0.015, 0.13).box("plain", 0x14181a, 0.03, 0.015, 0, 0.06, 0.014, 0.05).box("*metal", 0xd8b050, -0.06, 0.015, 0.02, 0.03, 0.01, 0.07),
  battery: (b) => { b.soft("*plain", 0x2a2e32, 0, 0, 0, 0.3, 0.2, 0.18, 0.015).box("*plain", 0xc8342a, 0, 0.09, 0.092, 0.22, 0.06, 0.003); for (const [x, c] of [[-0.09, 0xc8342a], [0.09, 0x3a4a5a]]) b.cyl("*metal", c, x, 0.2, 0.03, 0.025, 0.035, 8); },
  motor: (b) => { b.cyl("*metal", 0x4a7a94, 0, 0.02, 0, 0.11, 0.26, 14, 0.11, 0, 0, E).box("*metal", 0x3a4246, 0, 0, 0, 0.24, 0.03, 0.2).cyl("*metal", 0xc8ced0, 0.17, 0.115, 0, 0.022, 0.1, 8, 0.022, 0, 0, E); for (let i = 0; i < 4; i++) b.ring("*metal", 0x3a5a6a, -0.09 + i * 0.05, 0.13, 0, 0.113, 0.008, 0, 0, E, 14, 4); },
  disc: (b, m) => { for (let i = 0; i < Math.min(3, m + 1); i++) b.cyl("*metal", i % 2 ? 0x8a9298 : 0xb8c2c6, wob(0.03), i * 0.014, wob(0.03), 0.13, 0.012, 18).cyl("plain", 0xc8342a, 0, i * 0.014 + 0.013, 0, 0.04, 0.002, 10); },
  wheel: (b) => b.ring("plain", 0x1d1e20, 0, 0.09, 0, 0.22, 0.085, 0, 0, 0, 18, 7).cyl("*metal", 0xaab2b4, 0, 0.05, 0, 0.14, 0.05, 14),
  crowbar: (b) => b.rod("*metal", 0xa8342a, -0.3, 0.02, 0, 0.26, 0.02, 0, 0.018, 7).rod("*metal", 0xa8342a, 0.26, 0.02, 0, 0.32, 0.07, 0.03, 0.016, 6),
  helmet: (b) => b.ball("*plain", 0x4a5a44, 0, 0.02, 0, 0.14, 0.15, 0.16, 12, 7).box("plain", 0x2a2e2a, 0, 0.02, 0.13, 0.2, 0.025, 0.06),
  cap: (b) => b.ball("fabric", 0xb24331, 0, 0.02, 0, 0.11, 0.11, 0.12, 10, 6).soft("fabric", 0x30415f, 0, 0.015, 0.13, 0.18, 0.02, 0.15, 0.05),
  armor: (b) => b.soft("fabric", 0x3a4640, 0, 0, 0, 0.42, 0.46, 0.16, 0.05).box("fabric", 0x2a322e, 0, 0.1, 0.085, 0.3, 0.12, 0.02).box("fabric", 0x2a322e, 0, 0.26, 0.085, 0.3, 0.1, 0.02),
  vest: (b) => b.soft("fabric", 0x5a6468, 0, 0, 0, 0.4, 0.42, 0.14, 0.05),
  jeans: (b) => b.soft("fabric", 0x4c6382, 0, 0, 0, 0.32, 0.08, 0.24, 0.03),
  pads: (b) => b.soft("fabric", 0x4a5444, 0, 0, 0, 0.34, 0.1, 0.26, 0.03).soft("*plain", 0x26292a, 0.07, 0.09, 0, 0.13, 0.04, 0.16, 0.015),
  boots: (b) => { for (const s of [-1, 1]) b.soft("plain", 0x744d30, s * 0.07, 0, 0, 0.1, 0.09, 0.26, 0.03).soft("plain", 0x744d30, s * 0.07, 0.06, -0.07, 0.1, 0.18, 0.12, 0.03); },
  berets: (b) => { for (const s of [-1, 1]) b.soft("plain", 0x2a2a28, s * 0.07, 0, 0, 0.1, 0.09, 0.27, 0.03).soft("plain", 0x2a2a28, s * 0.07, 0.06, -0.07, 0.1, 0.24, 0.12, 0.03); },
  // The pieces of the four other sets, folded or standing.
  hood: (b) => b.ball("fabric", 0x5f6b3a, 0, 0.02, 0, 0.13, 0.13, 0.14, 9, 6).soft("fabric", 0x7c8a4c, 0, 0, 0.06, 0.28, 0.05, 0.22, 0.02),
  cloak: (b) => b.soft("fabric", 0x56632f, 0, 0, 0, 0.42, 0.1, 0.32, 0.04).soft("fabric", 0x8a7a44, 0.06, 0.09, 0.02, 0.24, 0.05, 0.2, 0.02).soft("fabric", 0x6d7c3c, -0.1, 0.09, -0.05, 0.18, 0.05, 0.16, 0.02),
  softpants: (b) => b.soft("fabric", 0x6b6a4a, 0, 0, 0, 0.32, 0.08, 0.24, 0.03).soft("fabric", 0x8a5e3c, 0.05, 0.075, 0, 0.12, 0.02, 0.14, 0.01),
  wraps: (b) => { for (const s of [-1, 1]) b.soft("fabric", 0x9a8a62, s * 0.07, 0, 0, 0.11, 0.1, 0.27, 0.03).soft("fabric", 0xb8a87c, s * 0.07, 0.07, -0.07, 0.11, 0.16, 0.13, 0.03); },
  goggles: (b) => { b.soft("fabric", 0xb0402c, 0, 0, 0, 0.3, 0.08, 0.2, 0.03); for (const s of [-1, 1]) b.cyl("*metal", 0xb07a3a, s * 0.055, 0.09, 0.03, 0.045, 0.03, 12).cyl("*plain", 0x6a4a1c, s * 0.055, 0.118, 0.03, 0.036, 0.006, 12); },
  leather: (b) => b.soft("*plain", 0x2a2422, 0, 0, 0, 0.42, 0.13, 0.32, 0.05).soft("*plain", 0x3a3230, 0, 0.1, -0.1, 0.3, 0.07, 0.12, 0.03).box("*metal", 0xb8c0c4, 0.05, 0.13, 0.04, 0.012, 0.006, 0.2),
  chaps: (b) => b.soft("*plain", 0x2e2826, 0, 0, 0, 0.32, 0.09, 0.24, 0.03).soft("*plain", 0x443a36, 0.06, 0.08, 0, 0.12, 0.03, 0.15, 0.012),
  highboots: (b) => { for (const s of [-1, 1]) b.soft("*plain", 0x2a2220, s * 0.07, 0, 0, 0.1, 0.09, 0.27, 0.03).soft("*plain", 0x2a2220, s * 0.07, 0.06, -0.07, 0.1, 0.32, 0.12, 0.03).box("*metal", 0xb8c0c4, s * 0.07, 0.2, -0.005, 0.05, 0.03, 0.01); },
  mask: (b) => b.lathe("*metal", 0x6f7a80, [[0.12, 0], [0.135, 0.07], [0.12, 0.16], [0.07, 0.22], [0, 0.23]], 0, 0, 0, 9, 0, 0, 0, 1, 0.85).box("!plain", 0xe0581c, -0.045, 0.12, 0.103, 0.05, 0.012, 0.02, 0, 0, -0.16).box("!plain", 0xe0581c, 0.045, 0.12, 0.103, 0.05, 0.012, 0.02, 0, 0, 0.16),
  platevest: (b) => { b.soft("fabric", 0x4a3426, 0, 0, 0, 0.42, 0.44, 0.16, 0.05); for (let i = 0; i < 6; i++) b.box("*metal", i % 2 ? 0x9aa8b0 : 0x7d8b93, -0.11 + (i % 2) * 0.22, 0.05 + Math.floor(i / 2) * 0.13, 0.088, 0.2, 0.12, 0.016); },
  greaves: (b) => { b.soft("fabric", 0x4a3426, 0, 0, 0, 0.34, 0.08, 0.26, 0.03); for (const s of [-1, 1]) b.box("*metal", 0x8d9aa1, s * 0.08, 0.08, 0, 0.12, 0.02, 0.2, 0, s * 0.1); },
  ironboots: (b) => { for (const s of [-1, 1]) b.soft("plain", 0x4a382c, s * 0.07, 0, 0, 0.11, 0.1, 0.28, 0.03).soft("plain", 0x4a382c, s * 0.07, 0.07, -0.07, 0.11, 0.2, 0.13, 0.03).box("*metal", 0x9aa8b0, s * 0.07, 0.03, 0.11, 0.11, 0.07, 0.07); },
  nvhelmet: (b) => { b.ball("*plain", 0x3c4438, 0, 0.02, 0, 0.14, 0.15, 0.16, 12, 7).box("plain", 0x1c2020, 0, 0.1, 0.15, 0.06, 0.06, 0.05); for (const s of [-1, 1]) b.cyl("plain", 0x1c2020, s * 0.035, 0.12, 0.17, 0.025, 0.07, 9, 0.025, E).cyl("!plain", 0x4ae07a, s * 0.035, 0.12, 0.238, 0.018, 0.006, 9, 0.018, E); },
  platecarrier: (b) => { b.soft("fabric", 0x4a5240, 0, 0, 0, 0.42, 0.44, 0.16, 0.05); for (const x of [-0.12, 0, 0.12]) b.soft("fabric", 0x5c6650, x, 0.05, 0.1, 0.1, 0.16, 0.06, 0.015); },
  tacpants: (b) => b.soft("fabric", 0x4c5444, 0, 0, 0, 0.34, 0.1, 0.26, 0.03).soft("*plain", 0x23282a, 0.07, 0.09, 0, 0.13, 0.04, 0.16, 0.015),
  assault: (b) => { for (const s of [-1, 1]) b.soft("plain", 0x5a5240, s * 0.07, 0, 0, 0.1, 0.09, 0.27, 0.03).soft("plain", 0x5a5240, s * 0.07, 0.06, -0.07, 0.1, 0.2, 0.12, 0.03).box("plain", 0x1c1e1c, s * 0.07, 0, 0, 0.11, 0.03, 0.29); },
  // What goes on a gun, as it lies there: see gunextras.js for how it looks where it belongs.
  silencer: (b) => { b.rod("*metal", 0x24292d, -0.13, 0.04, 0, 0.14, 0.04, 0, 0.038, 10).rod("*metal", 0x4a5256, -0.155, 0.04, 0, -0.13, 0.04, 0, 0.03, 9).rod("fabric", 0x4a4632, -0.04, 0.04, 0, 0.06, 0.04, 0, 0.041, 10); },
  longbarrel: (b) => b.rod("*metal", 0x343b40, -0.15, 0.03, 0, 0.13, 0.03, 0, 0.018, 8).rod("*metal", 0x4a5256, -0.17, 0.03, 0, -0.12, 0.03, 0, 0.028, 8).box("*metal", 0x24292d, 0.15, 0.004, 0, 0.07, 0.052, 0.052),
  laser: (b) => b.box("plain", 0x202427, -0.01, 0, 0, 0.18, 0.075, 0.07).box("*metal", 0x343b40, -0.02, 0.075, 0, 0.1, 0.02, 0.06).box("plain", 0x9a2f20, 0.045, 0.045, 0.036, 0.022, 0.014, 0.003).rod("*metal", 0x2c3338, 0.08, 0.04, 0, 0.11, 0.04, 0, 0.026, 9).rod("!plain", 0xff2a1c, 0.108, 0.04, 0, 0.114, 0.04, 0, 0.012, 9),
  foregrip: (b) => b.box("grain", 0x5a3a26, 0.02, 0, 0, 0.17, 0.06, 0.06).box("plain", 0x1a1b1d, 0.115, -0.002, 0, 0.026, 0.066, 0.07).box("*metal", 0x343b40, -0.085, -0.004, 0, 0.05, 0.07, 0.09),
  bigmag: (b) => b.box("*metal", 0x2e353a, -0.07, 0, -0.012, 0.16, 0.055, 0.085, 0, 0.16).box("*metal", 0x2a3034, 0.07, 0, 0.02, 0.17, 0.055, 0.085, 0, -0.2).box("plain", 0x946420, 0.115, -0.001, 0.03, 0.02, 0.057, 0.088, 0, -0.2).box("plain", 0x17181a, 0.155, -0.003, 0.038, 0.022, 0.062, 0.1, 0, -0.2).rod("*metal", 0xa87a36, -0.19, 0.03, -0.03, -0.14, 0.03, -0.022, 0.011, 6),
  nightglass: (b) => { b.box("plain", 0x1c2020, 0, 0.02, 0, 0.14, 0.05, 0.05); for (const s of [-1, 1]) b.cyl("plain", 0x23282a, s * 0.045, 0.045, -0.03, 0.035, 0.12, 11, 0.035, E).cyl("!plain", 0x4ae07a, s * 0.045, 0.045, 0.088, 0.027, 0.006, 11, 0.027, E); },
  pistol: (b) => b.box("*metal", 0x2c3338, 0, 0.022, -0.008, 0.24, 0.034, 0.03).box("plain", 0x1a1d1f, 0.005, 0.02, 0.014, 0.23, 0.038, 0.018).box("plain", 0x1a1d1f, -0.085, 0.018, 0.066, 0.058, 0.04, 0.11, 0, 0.38).box("plain", 0x1a1d1f, 0.045, 0.028, 0.044, 0.01, 0.02, 0.045).box("plain", 0x1a1d1f, 0.01, 0.028, 0.063, 0.075, 0.02, 0.009),
  shotgun: (b) => b.rod("*metal", 0x2c3338, -0.05, 0.03, 0, 0.5, 0.03, 0, 0.018, 7).box("grain", 0x4a3020, -0.24, 0.0, 0, 0.34, 0.06, 0.05).box("grain", 0x4a3020, 0.2, 0.0, 0, 0.18, 0.045, 0.045),
  zipgun: (b) => b.rod("*metal", 0x6f655c, -0.02, 0.045, 0, 0.2, 0.045, 0, 0.022, 8).box("grain", 0x9b7048, -0.07, 0.01, 0, 0.2, 0.04, 0.045).box("grain", 0x7d5a3c, -0.14, 0.01, 0.05, 0.045, 0.035, 0.09, 0, 0.3).box("*plain", 0x2f6fb0, -0.02, 0.008, 0, 0.035, 0.062, 0.052).box("*plain", 0x2f6fb0, 0.05, 0.008, 0, 0.03, 0.062, 0.052),
  crossbow: (b) => { b.box("grain", 0xb98a58, 0, 0.02, 0, 0.5, 0.045, 0.05).box("grain", 0x8a6240, -0.24, 0.01, 0.02, 0.16, 0.05, 0.06); for (const s of [-1, 1]) b.bar("*metal", 0x59666e, 0.2, 0.045, 0, 0.1, 0.045, s * 0.22, 0.022).bar("plain", 0xeadfc4, 0.1, 0.045, s * 0.22, 0.0, 0.045, 0, 0.006); },
  smg: (b) => b.box("*metal", 0x2a3034, -0.02, 0.02, 0.008, 0.26, 0.045, 0.03).box("plain", 0x454a31, -0.02, 0.018, -0.016, 0.26, 0.05, 0.022).rod("*metal", 0x2c3338, 0.1, 0.045, -0.004, 0.33, 0.045, -0.004, 0.011, 7).box("grain", 0x4a3020, 0.13, 0.015, 0, 0.12, 0.035, 0.045).box("grain", 0x4a3020, -0.25, 0.01, 0.01, 0.2, 0.05, 0.05).box("*metal", 0x20272b, 0.03, 0.012, 0.075, 0.05, 0.03, 0.12, 0, 0.2),
  tube: (b, m) => some(b, m, (x, z) => b.rod("*metal", 0x59666e, x - 0.02, 0.03, z - 0.16, x + 0.02, 0.03, z + 0.16, 0.022, 7)),
  receiver: (b) => b.box("*metal", 0x6b7880, 0, 0, 0, 0.26, 0.08, 0.07).box("*metal", 0x2a3236, 0.03, 0.08, 0, 0.12, 0.03, 0.05),
  spring: (b, m) => some(b, m, (x, z) => b.cyl("*metal", 0x9aa6ac, x, 0, z, 0.03, 0.12, 8)),
};
LOOSE.rifle = LOOSE.shotgun;
Object.assign(LOOSE, small, PAPERS, GOODS12, PILES);
// One of them for whoever wants to lay it somewhere else, see storegoods.js.
export const loose = (k) => LOOSE[k];
const cardboard = (b) => { b.box("plain", 0xb58a5c, 0, 0, 0, 0.3, 0.22, 0.24).box("plain", 0xd8c090, 0, 0.221, 0, 0.05, 0.003, 0.24); };
// `cell`: x, y, z of the front edge below, then width, height and depth. Flat cells look upwards.
// On top of a rack and on a pallet stand closed cartons: from above nobody sees into a row of tins. The label tells what is in it.
const LABEL = { can: 0xb8342a, stew: 0x4a6a3f, crackers: 0xd8952a, water: 0x3f86b0, choco: 0x6a2f22, jam: 0xa83a5a };
function carton(b, o, x, y, z, w, h, d) {
  const n = o.n > 3 ? 2 : 1;
  for (let i = 0; i < n; i++) b.frame(x + (i - (n - 1) / 2) * w * 0.5, y, z - d / 2, 0, wob(0.07), 0, () => { const q = n > 1 ? w * 0.47 : w * 0.82, t = h * (n > 1 && i ? 0.78 : 0.9); b.box("plain", [0xb58a5c, 0xa67e50, 0xc09868][(o.n + i) % 3], 0, 0, 0, q, t, d * 0.9).box("plain", 0xdcc896, 0, t, 0, 0.055, 0.004, d * 0.9).box("*plain", LABEL[o.k] ?? 0x8a8a80, 0, t * 0.3, d * 0.45, q * 0.62, t * 0.36, 0.008).box("*plain", LABEL[o.k] ?? 0x8a8a80, q * 0.24, t, d * 0.16, q * 0.26, 0.005, d * 0.3); });
}
// how: 1 a carton, 2 a gun that stands upright in its rack.
function pile(b, o, [x, y, z, w, h, d, turn = 0, how = 0], loose) {
  if (how === 1) return carton(b, o, x, y, z, w, h, d);
  if (how === 2) return void b.frame(x, y + 0.44, z, 0, 0, E, () => (LOOSE[o.k] || cardboard)(b, 1), 1.55);
  const max = ITEMS[o.k].max || 1, q = max === 1 ? 1 : Math.min(1, 0.3 + (o.n / max) * 0.9), strip = !loose && STRIP[o.k];
  b.frame(turn ? 0 : x, turn ? 0 : y, turn ? 0 : z, 0, turn, 0, () => {
    const at = turn ? [x, y, z] : [0, 0, 0];
    // Few pieces stand on their own, many fill the shelf.
    if (strip && (q > 0.55 || d < 0.1)) return void goods(b, strip, at[0], at[1], at[2], w * q, Math.min(h, 0.29), d);
    const m = max === 1 ? 1 : Math.max(1, Math.min(5, Math.round(q * 5))), draw = LOOSE[o.k] || cardboard, k = Math.min(1.25, Math.max(0.7, h / 0.3)), n = loose || max === 1 ? 1 : Math.max(1, Math.floor(w / 0.38));
    for (let i = 0; i < n; i++) b.frame(at[0] - w / 2 + (w * (i + 0.5)) / n, at[1], at[2] - d / 2, 0, wob(0.2), 0, () => draw(b, m), k);
  });
}

// ---------- furniture ----------
const cols = (w, y, z, h, d, turn = 0, wide = 0.56) => { const n = Math.max(1, Math.round(w / wide)); return Array.from({ length: n }, (_, i) => [-w / 2 + (w * (i + 0.5)) / n, y, z, w / n - 0.03, h, d, turn]); };
const rows = (n, fn) => Array.from({ length: n }, (_, i) => fn(i)).flat();
// The inside of a cupboard that stands open: a dark hollow with the leaves beside it.
function hollow(b, x, y, z, w, h, hex, m = "grain", both = false) {
  b.box("plain", 0x120e0c, x, y, z, w, h, 0.012);
  const q = both ? w / 2 : w;
  for (const s of both ? [-1, 1] : [-1]) b.frame(x + (s * w) / 2, y, z, 0, s * 1.85, 0, () => b.box(m, hex, (-s * q) / 2, 0, 0, q - 0.02, h, 0.03));
}
const drawer = (b, x, y, z, w, d, hex, m = "grain") => b.box(m, hex, x, y, z + d / 2, w, 0.02, d).box(m, hex, x, y, z + d, w, 0.14, 0.025).box(m, hex, x - w / 2 + 0.012, y, z + d / 2, 0.02, 0.11, d).box(m, hex, x + w / 2 - 0.012, y, z + d / 2, 0.02, 0.11, d);
const lid = (b, m, hex, w, y, z, d, a) => b.frame(0, y, z, a, 0, 0, () => b.box(m, hex, 0, 0, d / 2, w, 0.035, d));

// pool: what may lie there. cells: where piles stand. open: the piles are in plain sight, otherwise
// `lid` shows the thing after somebody opened it. boards: width, depth and height of the boards in front
// of a nailed up window. loose: small models instead of rows of goods. tall: he can be seen through it when he stands behind.
const KINDS = {
  gondola: { name: "Полка магазина", pool: "shop", open: true, cells: (o) => [0, P].flatMap((t) => rows(4, (i) => cols((o.w || 2) - 0.1, 0.13 + i * 0.36, 0.4 - i * 0.05, 0.27, 0.28 - i * 0.03, t))) },
  wallshelf: { name: "Полка магазина", pool: "shop", open: true, cells: (o) => rows(5, (i) => cols((o.w || 2) - 0.12, 0.15 + i * 0.38, 0.17, 0.28, 0.3)) },
  rack: { name: "Стеллаж", pool: "store", open: true, cells: (o) => rows(4, (i) => cols((o.w || 1.7) - 0.14, 0.21 + i * 0.56, 0.2, 0.36, 0.4)) },
  // As high as the room, in the store of the bunker.
  bigrack: { name: "Стеллаж до потолка", pool: "ration", open: true, tall: true, cells: (o) => rows(5, (i) => cols((o.w || 2.4) - 0.14, 0.18 + i * 0.5, 0.2, 0.36, 0.4, 0, i > 3 ? 0.62 : 0.56).map((c) => (i > 3 ? [c[0], c[1], 0.24, c[3], 0.38, 0.5, 0, 1] : c))) },
  pallet7: { name: "Паллета с пайками", pool: "ration", open: true, cells: () => rows(2, (i) => rows(2, (j) => [[-0.3, 0.13 + i * 0.42, 0.5 - j * 0.52, 0.58, 0.44, 0.5, 0, 1], [0.3, 0.13 + i * 0.42, 0.5 - j * 0.52, 0.58, 0.44, 0.5, 0, 1]])) },
  armsrack: { prize: true, name: "Стойка с оружием", pool: "arms7", open: true, loose: true, cells: (o) => cols((o.w || 3) - 0.2, 0.2, 0.1, 0.9, 0.2, 0, 0.3).map((c) => [...c, 2]) },
  // The trading city: glass cases with gold, tables with folded clothes, counters where food was sold.
  vitrine: { prize: true, name: "Витрина с золотом", pool: "gold8", open: true, loose: true, cells: (o) => cols((o.w || 1.7) - 0.16, 0.747, 0.16, 0.14, 0.32, 0, 0.4) },
  folded: { name: "Стол с одеждой", pool: "fashion8", open: true, loose: true, cells: (o) => cols((o.w || 1.8) - 0.1, 0.77, 0.24, 0.2, 0.36, 0, 0.44).concat(cols((o.w || 1.8) - 0.1, 0.77, -0.12, 0.2, 0.36, 0, 0.44)) },
  eatery: { name: "Прилавок с едой", pool: "canteen", cells: (o) => cols((o.w || 3) - 0.5, 1.02, 0.36, 0.3, 0.26, 0, 0.5), lid: () => {} },
  toys8: { name: "Полка с игрушками", pool: "toys8", cells: (o) => cols((o.w || 1.9) - 0.2, 0.1, 0.42, 0.3, 0.2, 0, 0.5), lid: () => {} },
  knives: { name: "Витрина с ножами", pool: "hunter8", open: true, loose: true, cells: () => cols(1.4, 0.815, 0.1, 0.14, 0.24, 0, 0.46) },
  forklift: { name: "Погрузчик", pool: "store8", cells: () => [[-0.24, 0.92, 1.3, 0.4, 0.3, 0.3], [0.24, 0.92, 1.3, 0.4, 0.3, 0.3]], lid: () => {} },
  cooler: { name: "Холодильник с напитками", pool: "drinks", open: true, cells: (o) => rows(4, (i) => cols((o.w || 1.6) - 0.2, 0.268 + i * 0.35, 0.18, 0.27, 0.34)) },
  freezer: { name: "Морозильник", pool: "frozen", open: true, loose: true, cells: () => rows(2, (j) => cols(1.4, 0.85, 0.3 - j * 0.3, 0.12, 0.28, 0, 0.28)) },
  linen: { name: "Полка с бельём", pool: "linen", open: true, cells: () => rows(3, (i) => cols(1.5, 0.15 + i * 0.52, 0.18, 0.3, 0.36, 0, 0.38)) },
  medcab: { name: "Аптечный шкаф", pool: "medicine", open: true, cells: () => rows(3, (i) => cols(0.8, 0.75 + i * 0.32, 0.12, 0.27, 0.26, 0, 0.4)) },
  pharmacy: { name: "Прилавок аптеки", pool: "medicine", open: true, loose: true, cells: (o) => cols((o.w || 2.6) * 0.62, 0.915, 0.12, 0.2, 0.26, 0, 0.4).map((c) => [c[0] - (o.w || 2.6) * 0.16, ...c.slice(1)]) },
  shelf: { name: "Полка", pool: "kitchen", open: true, cells: (o) => cols((o.w || 1) - 0.08, (o.y || 1.45) + 0.035, 0.22, 0.26, 0.2, 0, 0.45) },
  aid: { prize: true, name: "Гуманитарная помощь", pool: "aid", open: true, cells: () => rows(2, (i) => cols(1.05, 0.13 + i * 0.34, 0.5 - i * 0.02, 0.3, 0.44, 0, 0.5)).concat(rows(2, (i) => cols(1.05, 0.13 + i * 0.34, -0.02, 0.3, 0.44, 0, 0.5))) },
  gunrack: { prize: true, name: "Оружейная стойка", pool: "guns", open: true, loose: true, cells: () => cols(1.36, 1.2, 0.22, 0.3, 0.2, 0, 0.34) },
  workbench: { name: "Верстак", pool: "toolbox", open: true, loose: true, cells: () => [[-0.72, 0.905, 0.3, 0.36, 0.3, 0.34], [-0.2, 0.905, 0.34, 0.36, 0.3, 0.3], [0.3, 0.905, 0.32, 0.34, 0.3, 0.3]] },
  table: { name: "Стол", pool: "table", open: true, loose: true, cells: (o) => cols((o.w || 1.5) - 0.3, 0.78, 0.12, 0.3, 0.26, 0, 0.45) },
  round: { name: "Столик", pool: "table", open: true, loose: true, cells: () => [[-0.2, 0.765, -0.02, 0.3, 0.3, 0.26], [0.2, 0.765, 0.06, 0.3, 0.3, 0.26]] },
  picnic: { name: "Стол для пикника", pool: "table", open: true, loose: true, cells: () => cols(1.4, 0.79, 0.14, 0.3, 0.26, 0, 0.5) },
  labbench: { name: "Лабораторный стол", pool: "lab", open: true, loose: true, cells: (o) => cols((o.w || 2.2) - 0.5, 0.895, 0.3, 0.3, 0.24, 0, 0.5) },
  tray: { name: "Инструменты врача", pool: "medicine", tier: 0, open: true, loose: true, cells: () => [[-0.12, 0.345, 0.12, 0.26, 0.3, 0.24], [0.14, 0.345, 0.12, 0.26, 0.3, 0.24]] },
  applebox: { name: "Ящик яблок", pool: "apples", open: true, loose: true, cells: () => [[-0.13, 0.27, 0.12, 0.24, 0.3, 0.24], [0.13, 0.27, 0.12, 0.24, 0.3, 0.24]] },
  tires: { name: "Старые шины", pool: "tires", open: true, loose: true, cells: (o) => [[0, 0.02 + (o.n || 4) * 0.2, 0.22, 0.5, 0.3, 0.44]] },
  sacks: { name: "Мешки", pool: "sack", open: true, loose: true, cells: () => [[-0.28, 0.22, 0.14, 0.34, 0.3, 0.28], [0.3, 0.22, 0.18, 0.34, 0.3, 0.28]] },
  crates: { name: "Деревянные ящики", pool: "crate", cells: () => [[-0.16, 0.6, 0.18, 0.3, 0.3, 0.3], [0.16, 0.6, 0.18, 0.3, 0.3, 0.3], [0, 0.6, -0.1, 0.3, 0.3, 0.3], [0.3, 0.02, 0.5, 0.3, 0.3, 0.3]], lid(b, o) { if (o.n === 1) { b.box("plain", 0x17120e, 0, 0.645, 0, 0.58, 0.02, 0.58); b.box("plank", 0xd9b48c, 0.42, 0.02, 0.36, 0.62, 0.05, 0.62, 0, 0.5, 0.9); } else b.box("plank", 0xc8a478, 0.12, 0, 0.62, 0.6, 0.05, 0.5, -1.1, 0.2); }, spots: (o) => (o.n === 1 ? null : [[-0.2, 0.0, 0.62, 0.3, 0.3, 0.3], [0.5, 0, 0.5, 0.3, 0.3, 0.3], [0.05, 0.02, 0.86, 0.3, 0.3, 0.3], [-0.45, 0, 0.4, 0.3, 0.3, 0.3]]) },
  boxes: { name: "Картонные коробки", pool: "box", cells: () => [[-0.2, 0.36, 0.14, 0.34, 0.3, 0.3], [0.28, 0.28, 0.16, 0.28, 0.3, 0.26], [0.05, 0, 0.5, 0.3, 0.3, 0.26]], lid(b) { for (const [x, y, z, w] of [[-0.2, 0.401, 0, 0.46], [0.28, 0.321, 0.06, 0.37]]) { b.box("plain", 0x1c1510, x, y, z, w - 0.05, 0.006, w * 0.8); for (const s of [-1, 1]) b.frame(x + (s * w) / 2, y, z, 0, 0, s * -0.7, () => b.box("plain", 0xc49a6a, s * 0.09, 0, 0, 0.18, 0.01, w * 0.8)); } } },
  counter: { name: "Кухонный шкаф", pool: "kitchen", cells: (o) => cols((o.w || 1.8) - 0.16, 0.14, 0.34, 0.3, 0.16, 0, 0.42), lid: (b, o) => hollow(b, 0, 0.1, 0.31, (o.w || 1.8) - 0.06, 0.5, o.hex ?? 0x7d9a92, "grain", true) },
  fridge: { name: "Холодильник", pool: "fridge", cells: () => [[-0.13, 0.22, 0.36, 0.25, 0.3, 0.1], [0.14, 0.22, 0.36, 0.25, 0.3, 0.1], [0, 0.6, 0.36, 0.5, 0.3, 0.1], [0, 1.22, 0.36, 0.5, 0.3, 0.1]], lid(b, o) { const c = o.hex ?? 0xdcd8c8; b.box("*plain", 0xf0f4f4, 0, 0.1, 0.332, 0.62, 1.02, 0.01).box("*plain", 0xf0f4f4, 0, 1.16, 0.332, 0.62, 0.5, 0.01); for (const y of [0.18, 0.56, 1.18]) b.box("*metal", 0xc8d0d2, 0, y, 0.35, 0.6, 0.02, 0.1); for (const [y, h] of [[0.1, 1.02], [1.16, 0.5]]) b.frame(0.33, y, 0.33, 0, 1.75, 0, () => b.box("*plain", c, -0.33, 0, 0, 0.66, h, 0.05)); } },
  wardrobe: { name: "Шкаф с одеждой", pool: "clothes", cells: () => [[-0.28, 0.42, 0.34, 0.44, 0.3, 0.16], [0.28, 0.42, 0.34, 0.44, 0.3, 0.16], [-0.28, 1.0, 0.34, 0.44, 0.3, 0.16], [0.28, 1.0, 0.34, 0.44, 0.3, 0.16]], lid(b, o) { hollow(b, 0, 0.36, 0.312, 1.12, 1.52, o.hex ?? 0x8a5f42, "grain", true); for (const y of [0.4, 0.98]) b.box("grain", 0x6a4a34, 0, y, 0.33, 1.08, 0.025, 0.12); b.rod("*metal", 0xb8bec0, -0.54, 1.74, 0.33, 0.54, 1.74, 0.33, 0.012, 5); } },
  dresser: { name: "Комод", pool: "drawer", cells: () => [[-0.27, 0.62, 0.46, 0.34, 0.2, 0.2], [0.27, 0.36, 0.42, 0.34, 0.2, 0.18]], lid(b, o) { const c = o.hex ?? 0x9a6c4a; drawer(b, -0.27, 0.58, 0.24, 0.48, 0.26, c); drawer(b, 0.27, 0.33, 0.24, 0.48, 0.2, c); } },
  nightstand: { name: "Тумбочка", pool: "drawer", cells: () => [[0, 0.34, 0.4, 0.34, 0.2, 0.18]], lid: (b, o) => drawer(b, 0, 0.31, 0.21, 0.4, 0.22, o.hex ?? 0x9a6c4a) },
  desk: { name: "Письменный стол", pool: "desk", cells: () => [[0.52, 0.5, 0.56, 0.3, 0.2, 0.2], [-0.4, 0.77, 0.3, 0.3, 0.2, 0.2]], lid: (b, o) => drawer(b, 0.52, 0.46, 0.35, 0.38, 0.26, o.hex ?? 0xa8825a) },
  tv: { name: "Тумба под телевизор", pool: "drawer", cells: () => [[-0.25, 0.1, 0.32, 0.4, 0.24, 0.14], [0.25, 0.1, 0.32, 0.4, 0.24, 0.14]], lid: (b) => hollow(b, 0, 0.06, 0.255, 1, 0.38, 0x7a5438, "grain", true) },
  files: { name: "Картотека", pool: "desk", cells: () => [[0, 0.76, 0.52, 0.34, 0.2, 0.2]], lid: (b, o) => drawer(b, (1 - (o.n || 1)) * 0.25, 0.7, 0.31, 0.42, 0.3, o.hex ?? 0x7a8a84, "*metal") },
  lockers: { name: "Шкафчики", pool: "locker", cells: (o) => cols((o.n || 4) * 0.4, 0.1, 0.32, 0.3, 0.14, 0, 0.4).concat(cols((o.n || 4) * 0.4, 0.95, 0.32, 0.3, 0.14, 0, 0.4)), lid(b, o) { const n = o.n || 4; for (let i = 0; i < n; i++) if (i % 3 !== 2) b.frame((i - (n - 1) / 2) * 0.4, 0, 0, 0, 0, 0, () => { hollow(b, 0, 0.1, 0.25, 0.35, 1.7, o.hex ?? 0x5e7a86, "*metal"); b.box("*metal", 0x4a5a62, 0, 0.93, 0.27, 0.33, 0.02, 0.06); }); } },
  safe: { prize: true, name: "Сейф", pool: "safe", lock: "safe", cells: () => [[-0.13, 0.12, 0.38, 0.26, 0.25, 0.1], [0.13, 0.12, 0.38, 0.26, 0.25, 0.1], [-0.13, 0.5, 0.38, 0.26, 0.25, 0.1], [0.13, 0.5, 0.38, 0.26, 0.25, 0.1], [0, 0.86, 0.1, 0.3, 0.25, 0.2]], lid(b) { hollow(b, 0, 0.08, 0.335, 0.56, 0.76, 0x4e5c54, "*metal"); b.box("*metal", 0x8a9294, 0, 0.46, 0.35, 0.54, 0.02, 0.08); } },
  toolbox: { name: "Ящик с инструментами", pool: "toolbox", cells: () => [[-0.1, 0.24, 0.1, 0.26, 0.2, 0.2], [0.13, 0.24, 0.1, 0.24, 0.2, 0.2]], lid(b) { b.box("plain", 0x1c1412, 0, 0.225, 0, 0.44, 0.03, 0.2); b.frame(0, 0.24, -0.13, -1.3, 0, 0, () => b.box("*metal", 0x8a2c22, 0, 0, 0.12, 0.5, 0.05, 0.24)); } },
  vending: { name: "Автомат с едой", pool: "drinks", lock: "bar", tier: 1, open: true, boards: [1.08, 0.46, 0.8], cells: () => rows(4, (i) => cols(0.52, 0.54 + i * 0.28, 0.395, 0.22, 0.02, 0, 0.26).map((c) => [c[0] - 0.12, ...c.slice(1)])) },
  kiosk: { prize: true, name: "Киоск", pool: "shop", lock: "bar", tier: 1, open: true, boards: [2, 1.03, 1.08], cells: () => rows(2, (i) => cols(1.6, 1.02 + i * 0.34, 0.93, 0.28, 0.1, 0, 0.4)) },
  car: { name: "Багажник", pool: "car", outer: 0.25, cells: () => [[-0.4, 0.97, -1.42, 0.4, 0.3, 0.3], [0.05, 0.97, -1.42, 0.4, 0.3, 0.3], [0.45, 0.97, -1.42, 0.36, 0.3, 0.3], [-0.2, 0.97, -1.72, 0.4, 0.3, 0.26], [0.3, 0.97, -1.72, 0.4, 0.3, 0.26]], lid(b, o) {
    const c = o.hex ?? 0x7f9aa6, L = o.kind === "van" ? 2.55 : 2.12, low = o.flat ? -0.12 : 0;
    if (o.kind === "van" || o.kind === "hatch") {
      const van = o.kind === "van", w = van ? 1.7 : 1.3, h = van ? 1.4 : 0.5;
      b.box("plain", 0x0c0d0e, 0, 0.45 + low, -L - 0.012, w, h, 0.012); for (const y of van ? [0.42, 0.92] : [0.42]) b.box("*metal", 0x4a5054, 0, y + low, -L - 0.2, w, 0.035, 0.4);
      if (van) for (const s of [-1, 1]) b.frame(s * 0.9, 0.42 + low, -L - 0.02, 0, s * -1.9, 0, () => b.box("*plain", c, -s * 0.44, 0, 0, 0.88, 1.5, 0.05));
      else b.frame(0, 1.4 + low, -1.6, 0.35, 0, 0, () => b.box("*plain", c, 0, 0, -0.45, 1.36, 0.045, 0.9));
      return;
    }
    if (o.kind === "pickup") return;
    b.box("plain", 0x0c0d0e, 0, 0.945 + low, -1.66, 1.4, 0.012, 0.74); b.frame(0, 0.96 + low, -1.28, 1.15, 0, 0, () => b.box("*plain", c, 0, 0, -0.4, 1.5, 0.045, 0.8));
  }, spots: (o) => (o.kind === "van" ? [[-0.5, 0.46, 2.92, 0.4, 0.3, 0.3, P], [0, 0.46, 2.92, 0.4, 0.3, 0.3, P], [0.5, 0.46, 2.92, 0.4, 0.3, 0.3, P], [-0.3, 0.96, 2.92, 0.4, 0.3, 0.3, P], [0.3, 0.96, 2.92, 0.4, 0.3, 0.3, P]] : o.kind === "hatch" ? [[-0.4, 0.46, 2.5, 0.36, 0.3, 0.3, P], [0, 0.46, 2.5, 0.36, 0.3, 0.3, P], [0.4, 0.46, 2.5, 0.36, 0.3, 0.3, P]] : null) },
  wreck: { name: "Сгоревшая машина", pool: "wreck", lock: "bar", tier: 0, outer: 0.25, cells: () => [[-0.4, 0.86, 1.75, 0.4, 0.3, 0.3], [0.1, 0.86, 1.75, 0.4, 0.3, 0.3], [0.5, 0.86, 1.6, 0.3, 0.3, 0.3], [-0.1, 0.86, 1.4, 0.4, 0.3, 0.3]], lid: (b) => b.box("plain", 0x0a0908, 0, 0.84, 1.45, 1.3, 0.02, 0.8).frame(0, 0.92, 0.95, -0.95, 0, 0, () => b.box("metal", 0x4a3a32, 0, 0, 0.5, 1.45, 0.04, 1)) },
  truck: { prize: true, name: "Армейский грузовик", pool: "army", lock: "bar", tier: 1, outer: 0.4, open: false, cells: () => rows(2, (i) => cols(1.9, 0.94 + i * 0.6, 3.68, 0.4, 0.36, P, 0.48)), lid(b) { b.box("plain", 0x0c0d0c, 0, 0.9, -3.27, 2, 1.5, 0.012); for (const y of [0.88, 1.48]) b.box("wood", 0x8a8a68, 0, y, -3.48, 2.1, 0.05, 0.42); } },
  suitcase: { name: "Чемодан", pool: "suitcase", cells: () => [[-0.15, 0.14, 0.13, 0.28, 0.2, 0.24], [0.16, 0.14, 0.13, 0.28, 0.2, 0.24]], lid(b, o) { b.box("plain", 0x1a1412, 0, 0.125, 0, 0.6, 0.1, 0.38).frame(0, 0.2, -0.22, -1.9, 0, 0, () => b.soft("fabric", o.hex ?? 0x7a4a30, 0, 0, 0.21, 0.66, 0.08, 0.44, 0.03)); } },
  dumpster: { name: "Мусорный бак", pool: "trash", cells: () => [[-0.6, 1.16, 0.2, 0.36, 0.3, 0.3], [-0.2, 1.16, 0.2, 0.36, 0.3, 0.3]], lid: () => {} },
  trash: { name: "Мусорные мешки", pool: "trash", cells: () => [[0.1, 0.36, 0.3, 0.36, 0.3, 0.3]], lid: () => {} },
  // One of the parts of the motorcycle or of the car, see wheels.js. It lies in the open and is there as long as he has none.
  part: { prize: true, name: "Деталь", open: true, cells: () => [[0, 0, 0, 0.3, 0.3, 0.3]] },
  // A canister that somebody left behind: full again after a while, like every box.
  jerry: { name: "Канистра", pool: "petrol", open: true, loose: true, cells: () => [[0, 0, 0.12, 0.4, 0.42, 0.24]] },
  // What somebody carried on his back, see eventprops.js.
  bag: { name: "Рюкзак", pool: "suitcase", cells: () => [[-0.13, 0.52, 0.1, 0.24, 0.2, 0.22], [0.13, 0.52, 0.1, 0.24, 0.2, 0.22], [-0.2, 0, 0.42, 0.26, 0.2, 0.22], [0.16, 0, 0.46, 0.26, 0.2, 0.22]], lid: () => {} },
  // A long green box of the army, see outpost.js.
  armybox: { name: "Армейский ящик", pool: "army", cells: () => [[-0.42, 0.57, 0.16, 0.27, 0.3, 0.3], [-0.14, 0.57, 0.16, 0.27, 0.3, 0.3], [0.14, 0.57, 0.16, 0.27, 0.3, 0.3], [0.42, 0.57, 0.16, 0.27, 0.3, 0.3], [-0.28, 0.57, -0.1, 0.27, 0.3, 0.3], [0.28, 0.57, -0.1, 0.27, 0.3, 0.3]], lid(b) { b.box("plain", 0x14130e, 0, 0.55, 0, 1.16, 0.025, 0.48); b.frame(0, 0.5, -0.33, -1.15, 0, 0, () => b.box("wood", 0x5c6844, 0, 0, 0.3, 1.3, 0.05, 0.62).box("wood", 0x4c5638, -0.4, 0.05, 0.3, 0.08, 0.02, 0.62).box("wood", 0x4c5638, 0.4, 0.05, 0.3, 0.08, 0.02, 0.62)); } },
  hive: { name: "Улей", pool: "honey", cells: () => [[0, 1.0, 0.14, 0.3, 0.3, 0.26]], lid: () => {} },
};
// What stands on the old airfield only, see stores12.js.
Object.assign(KINDS, furniture(cols, rows));
// Which furniture can be searched at all. `loot: 0` switches it off, `loot: "tools"` picks another pool.
export function findOf(name, o, zone) {
  let kind = o.burnt && name === "car" ? KINDS.wreck : name === "car" && o.lift ? null : KINDS[name];
  if (!kind || o.loot === 0 || (zone < 4 && !isWild(zone))) return null;
  if (kind.tier === undefined && o.loot === undefined && name === "shelf" && !["jars", "tins", "packs", "bottles", "medicine", "parts"].includes(o.goods)) return null;
  return kind;
}
const POOL_OF = { medicine: "medicine", jars: "preserves", tins: "preserves", parts: "parts", folders: "desk", books: "desk", bottles: "drinks" };
const SQUARE = 12;
// Registers one thing to search. It gets its content when somebody can see it.
export function stock(W, kind, name, x, z, turn, o, R, [w, d], lift, line) {
  const c = Math.abs(Math.cos(turn)), s = Math.abs(Math.sin(turn)), l = W.l, id = o.id || [l, Math.round(x * 5), Math.round(z * 5)].join(":"), spots = kind.spots?.(o) || kind.cells(o);
  const f = {
    t: "find", find: true, kind, id, o, x, z, y: W.batch.base + lift, l, turn, R, line, name: o.title || (o.kind === "pickup" ? "Кузов пикапа" : kind.name), pool: typeof o.loot === "string" ? o.loot : (name === "rack" || name === "shelf" || name === "wallshelf") && POOL_OF[o.goods] || kind.pool,
    hw: (w * c + d * s) / 2, hd: (w * s + d * c) / 2, r: 0, spots, list: null, at: new Map(), seen: !!kind.open || o.kind === "pickup", lock: o.lock ?? kind.lock ?? null, sure: o.sure || {}, once: o.once || null, piece: o.part || null, empty: false,
  };
  if (f.piece) f.name = ITEMS[f.piece].name;
  // The side that looks at the camera fills first.
  const seen = ([, , , , , , t = 0]) => { const a = turn + t; return Math.cos(a) > 0.5 || Math.sin(a) > 0.5; };
  f.order = spots.map((_, i) => i).sort((a, b) => seen(spots[b]) - seen(spots[a]));
  W.finds.push(f);
  const key = R || (l + ":" + Math.floor(x / SQUARE) + ":" + Math.floor(z / SQUARE));
  let view = (W.views ??= new Map()).get(key);
  if (!view) W.views.set(key, (view = { R, l, h: W.level, finds: [], mesh: null }));
  view.finds.push(f);
  f.view = view;
}
// What the hero did here before: opened, emptied, broken open. Behind a new lock everything is new.
export function recall(W, f) {
  const loot = W.state.places[W.zone]?.loot, old = loot?.[f.id];
  if (!old) return;
  // Not where nobody brings anything new: there it takes its time, whatever hangs before the door.
  if (f.R?.sealed && !old.k && !POOLS[f.pool]?.slow) return void delete loot[f.id];
  f.seen = true;
  if (old.u) f.lock = null;
}
// What this outing has put into the houses, see share() in haul.js. What he has looked into since he came counts as well, or another
// cupboard would have the only motor as soon as the page is loaded again.
export function deal(W) {
  const { state: s, zone } = W, loot = s.places[zone]?.loot || {};
  if (!zone || !W.finds.length) return;
  const since = luckOf(s).t;
  W.deal = share(s, zone, W.finds.filter((f) => !f.piece && (!loot[f.id] || loot[f.id].t >= since)), (f) => thrown(W, f));
}
const thrown = (W, f, keep) => roll(f.pool, tierOf(f), hash(W.zone + f.id + (W.state.luck ? "/" + W.state.luck.seed : Math.floor(W.state.time / AGAIN[tierOf(f)]))), f.spots.length, f.once && W.state.count["once:" + f.once] ? {} : f.sure, keep);
const tierOf = (f) => Math.max(f.kind.tier ?? 0, f.R?.tier || 0, f.kind.lock === "safe" ? 1 : 0);
// Fills the list: from memory if the hero was here lately, otherwise by the dice.
export function fill(W, f) {
  if (f.piece) { f.list = lies(W.state, f.piece) ? [{ k: f.piece, n: due(f.piece) }] : []; f.empty = !f.list.length; return f.list; }
  if (f.list) return f.list;
  const old = W.state.places[W.zone]?.loot?.[f.id], list = Array(f.spots.length).fill(null);
  if (old) (old.s || []).forEach(([k, n, c, ...own], i) => { if (!ITEMS[k] || i >= list.length) return; list[i] = withOwn(make(k, n), fromRow(own)); f.at.set(list[i], c); });
  else {
    const seed = hash(W.zone + f.id + Math.floor(W.state.time / AGAIN[tierOf(f)])), { held, more } = W.deal || {}, had = new Set(), got = thrown(W, f, held && ((k) => held.get(k)?.id === f.id && !had.has(k) && !!had.add(k)));
    if (held) for (const o of got) if (SPECIAL.includes(o.k)) o.n = held.get(o.k).n;
    for (const o of more?.get(f.id) || []) { if (got.length >= list.length) got.pop(); got.push({ ...o }); }
    // Few things lie scattered, but on the side that can be seen.
    const front = f.order.slice(0, Math.max(got.length, Math.min(f.order.length, Math.ceil(f.order.length / (f.spots.some((c) => c[6]) ? 2 : 1)))));
    got.forEach((v, i) => { list[i] = v; f.at.set(v, front.splice((seed >>> (i % 13)) % front.length, 1)[0]); });
  }
  f.list = list;
  f.empty = f.seen && !list.some(Boolean);
  return list;
}
// Gives every stack a place on the shelf. What was there before stays where it is.
function settle(f) {
  const used = new Set(), free = [];
  for (const o of f.list) if (o && f.at.has(o)) used.add(f.at.get(o));
  for (const o of f.list) if (o && !f.at.has(o)) free.push(o);
  for (const o of free) { const c = f.order.find((i) => !used.has(i)); if (c === undefined) continue; used.add(c); f.at.set(o, c); }
}
// Puts the present state of one room, or of one corner of the yard, on the screen.
function render(W, view) {
  if (view.R && !view.R.open) return;
  const b = new Batch();
  b.name = "view";
  for (const f of view.finds) {
    reseed(hash(f.id) % 90000 + 7);
    if (f.seen) { fill(W, f); settle(f); }
    (view.at ? b.at(0, 0) : b.at(f.x, f.z, f.turn, f.y)).on({ ...(f.line ? { part: f.line, hung: 1 } : {}), ...(f.kind.tall ? { tall: true } : {}) }, () => {
      if (f.seen && !f.kind.open && !view.at) f.kind.lid?.(b, f.o);
      if (f.lock === "bar" && f.kind.boards) { const [w, z, low] = f.kind.boards; for (const [y, r] of [[low, 0.12], [low + 0.42, -0.1]]) b.box("wood", 0xdcc09a, 0, y, z, w, 0.18, 0.04, 0, 0, r); }
      if (f.piece) { if (f.list.length) STANDS[f.piece].part(b, f.list[0].n); }
      else if (f.seen) for (const o of f.list) if (o && f.at.has(o)) pile(b, o, f.spots[f.at.get(o)], f.kind.loose || !f.kind.open);
    });
  }
  const g = b.mesh();
  if (view.mesh) { view.mesh.removeFromParent(); dispose(view.mesh); if ((view.l || view.h?.apart) && !view.at) view.h.own.splice(view.h.own.indexOf(view.mesh), 1); }
  view.mesh = g;
  (view.at || (view.l < 0 ? W.deep : W.root)).add(g);
  if (view.at) return;
  if (view.l || view.h?.apart) { view.h.own.push(g); g.visible = view.h.shown; }
}
// A room opens: its shelves appear. Without a room: everything in the yard.
export function show(W, R) { for (const [key, v] of W.views || []) if (R ? key === R : !v.R) render(W, v); }
export const redraw = (W, f) => render(W, f.view);
// A car that moves takes along what lies in it: its things are drawn inside of it from now on.
export function carry(W, f, body) {
  const { view } = f;
  view.finds.splice(view.finds.indexOf(f), 1);
  if (f.seen) render(W, view);
  f.view = { R: null, l: f.l, h: null, finds: [f], mesh: null, at: body };
  render(W, f.view);
}
// The small models on their own, all in one drawing, for a boot at home, see unpack() in models.js: [stack, x, y, z] each.
export const tiny = (k) => !!LOOSE[k];
export function laid(list) {
  const b = new Batch();
  for (const [o, x, y, z] of list) b.at(x, z, 0, y).on({}, () => pile(b, o, [0, 0, 0.15, 0.3, 0.3, 0.3], true));
  return b;
}
// Remembers what is left. Boxes the hero uses for his own things are never filled again.
export function remember(W, f, mine) {
  if (f.list) settle(f);
  const place = (W.state.places[W.zone] ??= {}), old = (place.loot ??= {})[f.id], left = (f.list || []).filter(Boolean);
  place.loot[f.id] = { t: old?.t ?? W.state.time, g: POOLS[f.pool]?.slow ? 3 : tierOf(f), ...(left.length ? { s: left.map((o) => [o.k, o.n, f.at.get(o) ?? 0, ...rowOf(o)]) } : {}), ...(f.kind.lock || f.o.lock ? { u: 1 } : {}), ...((mine ?? old?.k) && left.length ? { k: 1 } : {}) };
  f.empty = !left.length;
  // A gift is given once. It counts as given when its first thing is no longer there.
  if (f.once && !left.some((o) => o.k === Object.keys(f.sure)[0])) W.state.count["once:" + f.once] = 1;
}
// Forgets what is so long ago that the place has filled up again. Locks hang there again as well.
export function forget(place, now) {
  for (const [id, v] of Object.entries(place?.loot || {})) if (!v.k && now - v.t > AGAIN[v.g ?? 0]) delete place.loot[id];
  for (const [id, v] of Object.entries(place?.cut || {})) if (now - v.t > AGAIN[v.g]) delete place.cut[id];
}
