// The empty town: a crossing with shops, a police station, a café, a filling station, flats and a park.
import { rand } from "./models.js";
import { FLOOR, hinge } from "./houses.js";
import { YARD } from "./outdoor.js";
import { kit, stone, PROPS } from "./props.js";

const P = Math.PI, E = P / 2, { pick, wob, legs, wheel, goods, cup, bottle } = kit;
const WHITE = 0xf0ece2, STEEL = 0x8a9294, DARK = 0x2a2e30;

const THINGS = {
  // ---------- on the street ----------
  barricade: [3.4, 1.3, 1.5, (b) => {
    b.frame(-0.95, 0.5, -0.12, 1.45, 0, 0.12, () => PROPS.table[3](b, { w: 1.7, set: 0, hex: 0xa87a50 })).frame(0.86, 0.32, 0.16, 0, 0.1, E - 0.12, () => b.box("grain", 0x8a5c40, 0, -0.95, 0, 0.62, 1.9, 0.6).box("grain", 0xa87450, 0, -0.9, 0.31, 0.27, 1.76, 0.02).box("grain", 0xa87450, -0.29, -0.9, 0.31, 0.02, 1.76, 0.02)).frame(0.4, 0.68, -0.05, 0.3, 0.5, 0.6, () => PROPS.chair[3](b, {})).frame(1.35, 0.66, 0.1, 1.9, -0.4, 0.2, () => PROPS.chair[3](b, { hex: 0x7a5a48 }));
    b.box("grain", 0xb88a60, 0.1, 0.02, 0.42, 1.1, 1.9, 0.06, -0.5, 0.15, 0.5).box("grain", 0xd8cdb8, -0.7, 0.05, 0.5, 0.9, 1.7, 0.06, -0.62, -0.2, 1.25).box("sheet", 0xb8a898, 1.2, 0.02, 0.45, 1.5, 1.1, 0.04, -0.3, -0.1, 0.12);
    for (const [x, y, z] of [[-1.5, 0, -0.35], [-1.42, 0.2, -0.3], [0.25, 0, -0.45], [0.2, 0.2, -0.4], [0.3, 0.4, -0.42]]) b.ring("plain", 0x1d1e20, x, y + 0.11, z, 0.26, 0.11, 0, 0, 0, 14, 6);
    for (let i = 0; i < 4; i++) b.bar("wood", pick([0xd8b890, 0xb89474]), -1.7 + i * 0.9, 0, 0.7, -1.1 + i * 0.9 + wob(0.5), 1.5 + wob(0.4), -0.2, 0.1, 0.14);
    b.sign("noentry", -0.86, 0.44, 0.62, 1, 0.5, 0, { roll: -0.06, lean: -0.12 });
  }],
  curb: [0, 0, 0, (b, o) => { const l = o.l; b.box("concrete", pick([0xd8d2c8, 0xc8c2b8, 0xe0dad0]), 0, 0, 0, l - 0.03, 0.12, 0.2, 0, wob(0.012), wob(0.008)); }],
  treepit: [0, 0, 0, (b) => { b.box("dirt", 0x9a8a7a, 0, 0, 0, 1.3, 0.05, 1.3); for (const s of [-1, 1]) b.box("*metal", 0x4a4e50, s * 0.68, 0, 0, 0.09, 0.08, 1.45).box("*metal", 0x4a4e50, 0, 0, s * 0.68, 1.28, 0.08, 0.09); for (let i = 0; i < 4; i++) b.box("*metal", 0x4a4e50, -0.5 + i * 0.33, 0.045, 0.42, 0.05, 0.03, 0.42).box("*metal", 0x4a4e50, -0.5 + i * 0.33, 0.045, -0.42, 0.05, 0.03, 0.42); }],
  townsign: [2.6, 0.2, 2.4, (b) => { for (const s of [-1, 1]) b.cyl("*metal", STEEL, s * 1.05, 0, -0.04, 0.05, 2.5, 8); b.box("metal", 0x6a7a80, 0, 1.55, 0, 2.7, 0.86, 0.05).sign("town", 0, 1.59, 0.03, 2.62, 0.775).smear("moss", 0xffffff, -0.7, 1.45, 0.034, 1, 0.6, 0, 0.6); }],
  pricepole: [0.5, 0.4, 4.6, (b) => b.on({ tall: true }, () => { b.box("*metal", 0x4a5a68, 0, 0, 0, 0.3, 4.6, 0.2).box("*plain", 0x2a4f80, 0, 2.5, 0.05, 1.6, 2.1, 0.24).sign("price", 0, 2.62, 0.175, 1.4, 1.07).sign("fuel", 0, 3.86, 0.175, 1.44, 0.29).sign("price", 0, 2.62, -0.075, 1.4, 1.07, P); })],
  letterbox: [0.5, 0.4, 1.3, (b) => b.soft("*plain", 0x2f5f98, 0, 0.35, 0, 0.5, 0.86, 0.36, 0.06).box("*metal", 0x3a3e40, 0, 0, 0, 0.12, 0.38, 0.12).box("plain", 0x14181a, 0, 1, 0.183, 0.32, 0.04, 0.005).box("*plain", 0xf0e8d8, 0, 0.7, 0.183, 0.26, 0.16, 0.006)],
  atm: [0.7, 0.5, 1.6, (b) => { b.soft("*plain", 0x3a7a5a, 0, 0, 0, 0.7, 1.6, 0.48, 0.05).box("plain", 0x101a18, 0, 1, 0.235, 0.44, 0.34, 0.02).sign("screen", 0, 1.02, 0.248, 0.38, 0.3, 0, { glow: 0.5 }).box("*metal", 0xc8ced0, 0, 0.82, 0.29, 0.4, 0.05, 0.14, 0.3).box("plain", 0x101214, 0, 0.62, 0.242, 0.3, 0.03, 0.01); b.mark("papers", 0xffffff, 0.2, 0.6, 0.9, 0.9, rand() * 6, 0.9); }],
  chess: [1.9, 1, 0.78, (b) => { b.cyl("concrete", 0xc8c2b8, 0, 0, 0, 0.3, 0.7, 12, 0.18).cyl("concrete", 0xd8d2c8, 0, 0.7, 0, 0.46, 0.08, 18); for (let i = 0; i < 6; i++) for (let j = 0; j < 6; j++) if ((i + j) % 2) b.box("plain", 0x3a332c, -0.25 + i * 0.1, 0.78, -0.25 + j * 0.1, 0.1, 0.004, 0.1); for (const s of [-1, 1]) b.cyl("concrete", 0xc8c2b8, s * 0.85, 0, 0, 0.22, 0.46, 12, 0.18); for (let i = 0; i < 9; i++) b.cyl("*plain", i % 2 ? 0x2a2420 : 0xf0e8d8, -0.25 + ((i * 5) % 6) * 0.1, 0.784, -0.25 + ((i * 7) % 6) * 0.1, 0.024, 0.07 + (i % 3) * 0.03, 7, 0.012); }],
  heap: [0, 0, 0, (b) => { b.lathe("leafage", 0xd09a4a, [[1, 0], [0.7, 0.1], [0.3, 0.21], [0, 0.23]], 0, 0, 0, 9, 0, rand() * 3); for (let i = 0; i < 22; i++) { const a = rand() * 6.3, r = Math.sqrt(rand()), l = 0.2 * (1 - r) + 0.05; b.leaf("maples", pick([0xe0a23c, 0xc8642e, 0xb8482c, 0xe8b858]), Math.cos(a) * r, l, Math.sin(a) * r, [Math.cos(a) * 0.3, 1, Math.sin(a) * 0.3], 0.5, [0, -0.5, 0], 0.05); } b.mark("leavesA", 0xffffff, 0, 0, 2.6, 2.6, rand() * 6, 1).mark("leavesB", 0xffffff, 0.4, 0.3, 2.8, 2.8, rand() * 6, 1); }],

  // ---------- the filling station ----------
  canister: [0.4, 0.3, 0.45, (b) => { for (const [x, c] of [[0, 0xb03a2c], [0.34, 0x4a6a4a]]) b.soft("*plain", c, x, 0, x * 0.4, 0.28, 0.36, 0.16, 0.03).box("*plain", c, x, 0.36, x * 0.4, 0.14, 0.05, 0.05).cyl("*metal", 0x3a3e40, x + 0.09, 0.36, x * 0.4, 0.025, 0.06, 7); }],
  spill: [0, 0, 0, (b) => b.mark("oil", 0xffffff, 0, 0, 1.2, 1.2, rand() * 6, 0.85)],
  island: [3.4, 0.9, 0.2, (b, o, W) => { b.box("concrete", 0xd8d2c8, 0, 0, 0, 3.6, 0.16, 1).box("*plain", 0xe0b838, 0, 0.02, 0.5, 3.6, 0.1, 0.02); }],
  lift: [0.4, 3, 2, (b, o) => { for (const s of [-1, 1]) { b.box("*metal", 0x2f6ea0, s * 1.38, 0, 0, 0.3, 2.7, 0.34).box("*metal", 0x26323a, s * 1.38, 0, 0, 0.5, 0.04, 0.8).box("plain", 0xe0b838, s * 1.38, 0.3, 0.172, 0.2, 0.7, 0.01); for (const z of [-1, 1]) b.bar("*metal", 0x4a5054, s * 1.24, 1.42, z * 0.1, s * 0.5, 1.42, z * 1.05, 0.12, 0.08); } b.box("*metal", 0x2f6ea0, 0, 2.66, 0, 3, 0.1, 0.16); }],
  hoist: [0.9, 1.5, 1.7, (b) => { const c = 0xd87a2a; for (const s of [-1, 1]) b.bar("*metal", c, s * 0.36, 0.1, -0.6, s * 0.3, 0.1, 0.75, 0.09).cyl("plain", 0x2a2c2e, s * 0.36, 0, -0.6, 0.06, 0.06, 8).cyl("plain", 0x2a2c2e, s * 0.3, 0, 0.75, 0.06, 0.06, 8); b.box("*metal", c, 0, 0.1, -0.55, 0.72, 0.09, 0.1).bar("*metal", c, 0, 0.12, -0.5, 0, 1.55, -0.46, 0.11).bar("*metal", c, 0, 1.5, -0.46, 0, 1.75, 0.72, 0.1).bar("*metal", STEEL, 0, 0.5, -0.38, 0, 1.52, 0, 0.05).rod("*metal", 0x5a6266, 0, 1.72, 0.7, 0, 1.12, 0.7, 0.014, 4); b.soft("*metal", 0x6a6e70, 0, 0.62, 0.7, 0.5, 0.44, 0.56, 0.06).box("*metal", 0x8a4a34, 0, 1.02, 0.7, 0.34, 0.1, 0.44); for (let i = 0; i < 4; i++) b.cyl("*metal", 0xa8aeb0, 0.27, 0.72, 0.52 + i * 0.12, 0.035, 0.09, 7, 0.035, 0, 0, E); }],
  moto: [0.6, 1.9, 1.1, (b, o) => {
    const c = o.hex ?? 0xa83a2c; for (const z of [-0.66, 0.68]) { b.ring("plain", 0x17181a, 0, 0.33, z, 0.27, 0.065, 0, 0, E, 18, 7).ring("*metal", 0xa8b0b2, 0, 0.33, z, 0.2, 0.02, 0, 0, E, 16, 4).cyl("*metal", 0x6a7276, 0, 0.27, z, 0.07, 0.14, 8, 0.07, 0, 0, E); for (let i = 0; i < 8; i++) b.rod("*metal", 0xb0b8ba, 0, 0.33, z, 0, 0.33 + Math.sin(i * 0.785) * 0.2, z + Math.cos(i * 0.785) * 0.2, 0.006, 3); }
    b.soft("*plain", c, 0, 0.66, 0.14, 0.28, 0.24, 0.52, 0.09).soft("plain", 0x241c18, 0, 0.68, -0.38, 0.28, 0.11, 0.64, 0.05, 0.06).soft("*plain", c, 0, 0.58, -0.68, 0.2, 0.06, 0.5, 0.02, 0.25).soft("*plain", c, 0, 0.6, 0.72, 0.17, 0.05, 0.4, 0.02, -0.2);
    b.soft("*metal", 0x8a9092, 0, 0.26, 0.04, 0.28, 0.3, 0.36, 0.05); for (let i = 0; i < 4; i++) b.box("*metal", 0xb0b6b8, 0, 0.5 + i * 0.035, 0.12, 0.3, 0.014, 0.26); b.rod("*metal", 0xb8a890, 0.15, 0.36, 0.2, 0.17, 0.26, -0.82, 0.035, 7, 0.045);
    for (const s of [-1, 1]) b.rod("*metal", 0xb0b8ba, s * 0.09, 0.33, 0.7, s * 0.08, 0.98, 0.42, 0.02, 5); b.rod("*metal", 0x3a3e40, -0.34, 1.02, 0.34, 0.34, 1.02, 0.34, 0.017, 5).lathe("*plain", 0xe8ecdf, [[0, 0], [0.09, 0.03], [0.1, 0.1], [0, 0.12]], 0, 0.86, 0.52, 11, E); b.rod("*metal", 0x3a3e40, 0.1, 0.3, -0.1, 0.3, 0, -0.16, 0.014, 4);
  }],

  // ---------- indoors ----------
  mess: [0, 0, 0, (b, o) => { const n = o.n || 9, r = o.r || 0.9; for (let i = 0; i < n; i++) { const a = rand() * 6.3, q = Math.sqrt(rand()) * r, x = Math.cos(a) * q, z = Math.sin(a) * q, c = pick([0xd86a4a, 0x4a8ab0, 0xe8c860, 0xe8e2d6, 0x5a9a6a, 0xb87ab0]); if (i % 3 === 0) b.cyl("*metal", c, x, 0.0, z, 0.05, 0.12, 9, 0.05, i % 2 ? E : 0, rand() * 6); else b.box("*plain", c, x, 0, z, 0.13 + rand() * 0.1, 0.05 + rand() * 0.08, 0.1 + rand() * 0.08, 0, rand() * 6); } if (o.paper !== 0) b.mark("papers", 0xffffff, 0, 0, r * 1.7, r * 1.7, rand() * 6, 0.9); }],
  toppled: [2, 1.5, 0.6, (b, o) => { b.frame(0, 0.42, 0.72, -1.35, 0, 0, () => PROPS.gondola[3](b, { w: 2, gap: 2, goods: ["packs", null, "tins", null].map((g) => g || "tins") })); THINGS.mess[3](b, { n: 16, r: 1.3, paper: 0 }); }],
  frontdesk: [2.6, 0.7, 1.15, (b, o) => { const c = o.hex ?? 0x8a6244; b.box("grain", c, 0, 0, 0, 2.6, 0.98, 0.56).box("grain", 0x5a3e2c, 0, 0.98, 0.04, 2.72, 0.06, 0.72); for (let i = 0; i < 4; i++) b.box("grain", 0xb08a64, -0.96 + i * 0.64, 0.14, 0.285, 0.5, 0.7, 0.02); b.glass(-0.5, 1.04, 0.24, 1.4, 0.72, 0, 0xcfe8ea, 0.2).box("*metal", 0x5a6266, -0.5, 1.76, 0.24, 1.44, 0.04, 0.04); b.soft("*plain", 0x3a3e40, 0.75, 1.04, -0.04, 0.24, 0.09, 0.2, 0.03).soft("*plain", 0x3a3e40, 0.75, 1.13, -0.04, 0.28, 0.05, 0.07, 0.02); b.sign("sheet1", 0.3, 1.045, 0.06, 0.2, 0.27, 0, { lean: -E, roll: 0.3 }); cup(b, 1.1, 1.04, 0.1, 0x4a7f9a); }],
  // Bars with a door that stands open.
  cellfront: [0, 0, 0, (b, o, W) => {
    const l = o.l, gate = 1.15, bars = (x1, x2) => { for (const y of [0.05, 1.05, 2.1]) b.box("*metal", 0x4a5054, (x1 + x2) / 2, y, 0, x2 - x1, 0.07, 0.06); for (let i = 0; i <= Math.round((x2 - x1) / 0.14); i++) b.rod("*metal", 0x6a7276, x1 + i * 0.14, 0.05, 0, x1 + i * 0.14, 2.15, 0, 0.018, 5); const m = W.world((x1 + x2) / 2, 0); W.solids.push({ x: m[0], z: m[1], hw: (x2 - x1) / 2, hd: 0.07, turn: b.R[2] > 0.5 ? E : 0 }); };
    if (o.solid2) return void bars(-l / 2, l / 2);
    bars(-l / 2, l / 2 - gate); b.box("*metal", 0x4a5054, l / 2 - gate / 2, 2.1, 0, gate, 0.07, 0.06);
    b.frame(l / 2, 0, 0, 0, 1.75, 0, () => { for (const y of [0.05, 1.05, 2.02]) b.box("*metal", 0x4a5054, gate / 2, y, 0, gate, 0.07, 0.05); for (let i = 0; i <= 7; i++) b.rod("*metal", 0x6a7276, 0.04 + i * 0.152, 0.05, 0, 0.04 + i * 0.152, 2.05, 0, 0.02, 5); b.box("*metal", 0x3a3c3e, gate - 0.14, 0.95, 0, 0.18, 0.22, 0.1); });
  }],
  gunrack: [1.5, 0.4, 1.9, (b) => { b.box("grain", 0x5a4030, 0, 0, -0.12, 1.5, 1.85, 0.1).box("grain", 0x6a4c38, 0, 0.1, 0.02, 1.5, 0.12, 0.3).box("grain", 0x6a4c38, 0, 1.1, -0.02, 1.5, 0.08, 0.16); for (let i = 0; i < 4; i++) { const x = -0.54 + i * 0.36; if (i === 2 || b.bare) continue; b.box("grain", 0x7a5238, x, 0.22, 0.06, 0.07, 0.42, 0.1, -0.06).box("*metal", 0x2c3032, x, 0.6, 0.03, 0.05, 0.34, 0.07).rod("*metal", 0x2c3032, x, 0.9, 0.02, x, 1.5, -0.01, 0.016, 5); } }],
  closed: [1.6, 0.4, 1.2, (b) => { for (const [x1, y1, x2, y2] of [[-0.8, 0.5, 0.8, 1.05], [-0.8, 1.3, 0.8, 0.8], [-0.82, 0.18, 0.8, 0.42]]) b.bar("wood", pick([0xd8b890, 0xc8a47c]), x1, y1, wob(0.04), x2, y2, wob(0.04), 0.05, 0.17); b.sign("noentry", 0.02, 0.76, 0.05, 0.84, 0.42, 0, { roll: 0.09 }); }],
  mailboxes: [0, 0, 0, (b) => { b.box("*metal", 0x5a7a8a, 0, 1.05, 0.07, 1.1, 0.72, 0.14); for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) b.box("*metal", 0x7a9aa8, -0.405 + i * 0.27, 1.08 + j * 0.23, 0.145, 0.25, 0.2, 0.012, i === 1 && j === 2 ? -0.5 : 0).box("plain", 0x20282c, -0.405 + i * 0.27, 1.22 + j * 0.23, 0.153, 0.16, 0.02, 0.003); }, "wall"],
  mattress: [1, 2, 0.25, (b, o) => { b.soft("fabric", o.hex ?? 0xc8c0b0, 0, 0, 0, 0.95, 0.18, 1.95, 0.06, 0, wob(0.1)).soft("fabric", 0x5a7068, 0.08, 0.14, 0.3, 0.9, 0.12, 1.2, 0.05, 0, 0.16).soft("fabric", 0xe0dccc, 0, 0.17, -0.76, 0.5, 0.12, 0.3, 0.05, 0, 0.2); }],
  bookpile: [0, 0, 0, (b) => { for (let k = 0; k < 3; k++) { const x = wob(0.7), z = wob(0.6); for (let i = 0; i < 2 + k * 2; i++) b.box("plain", pick([0x8a3c34, 0x3f5a78, 0x5a7a4a, 0xb08a4a, 0x6a4a6a]), x, i * 0.045, z, 0.2, 0.042, 0.28, 0, wob(0.7)); } }],
  drafts: [0, 0, 0, (b) => { b.box("grain", 0xb08a64, 0, 0.98, 0.03, 1.5, 0.98, 0.04).box("plain", 0x2f5878, 0, 1.02, 0.053, 1.4, 0.9, 0.004); for (let i = 0; i < 7; i++) b.box("plain", 0xd8e8f0, -0.45 + i * 0.15, 1.2 + (i % 3) * 0.12, 0.057, 0.13, 0.006, 0.002).box("plain", 0xd8e8f0, -0.5 + i * 0.16, 1.12 + (i % 2) * 0.2, 0.057, 0.006, 0.3, 0.002); b.ring("plain", 0xd8e8f0, 0.36, 1.52, 0.057, 0.16, 0.005, E, 0, 0, 20, 3).ring("plain", 0xd8e8f0, 0.36, 1.52, 0.057, 0.08, 0.005, E, 0, 0, 16, 3).ring("plain", 0xd8e8f0, -0.36, 1.6, 0.057, 0.1, 0.005, E, 0, 0, 16, 3); }, "wall"],
  overturned: [0.5, 0.9, 0.5, (b) => b.frame(0, 0.24, 0, 0, 0, 1.5, () => PROPS.chair[3](b, {}))],
  handcart: [0.6, 0.9, 1.2, (b) => { for (const s of [-1, 1]) b.rod("*metal", 0xb03a2c, s * 0.22, 0.1, -0.1, s * 0.22, 1.2, -0.36, 0.018, 5); for (let i = 0; i < 4; i++) b.rod("*metal", 0xb03a2c, -0.22, 0.25 + i * 0.28, -0.14 - i * 0.06, 0.22, 0.25 + i * 0.28, -0.14 - i * 0.06, 0.014, 4); b.box("*metal", 0x5a6266, 0, 0.06, 0.1, 0.5, 0.02, 0.36); for (const s of [-1, 1]) wheel(b, s * 0.28, 0.12, -0.16, 0.12, 0.06, STEEL); b.box("grain", 0xc8a878, 0, 0.08, 0.08, 0.44, 0.34, 0.34).box("grain", 0xb89868, 0.02, 0.42, 0.04, 0.38, 0.26, 0.3, 0, 0.1); }],

  suitcase: [0.6, 0.4, 0.3, (b, o) => { const c = o.hex ?? 0x7a4a30; b.soft("fabric", c, 0, 0.02, 0, 0.66, 0.2, 0.44, 0.03).box("plain", 0x2a2220, 0, 0.115, 0, 0.67, 0.012, 0.45).rod("plain", 0x2a2220, -0.09, 0.14, 0.26, 0.09, 0.14, 0.26, 0.012, 4); for (const s of [-1, 1]) b.box("plain", 0x2a2220, s * 0.2, 0.018, 0, 0.05, 0.208, 0.45).box("*metal", 0xc8b070, s * 0.2, 0.13, 0.226, 0.05, 0.04, 0.012); }],

  hoop: [0.3, 0.3, 3, (b) => { b.box("concrete", 0xb8b2a8, 0, 0, 0, 0.5, 0.12, 0.5).bar("*metal", 0x4a6a8a, 0, 0.1, 0, 0, 2.7, 0.12, 0.14).bar("*metal", 0x4a6a8a, 0, 2.6, 0.1, 0, 2.75, 0.75, 0.08).box("*plain", 0xf0ece0, 0, 2.25, 0.76, 1.5, 0.95, 0.05).box("plain", 0xc8483a, 0, 2.42, 0.79, 0.52, 0.03, 0.005).box("plain", 0xc8483a, 0, 2.8, 0.79, 0.52, 0.03, 0.005); for (const s of [-1, 1]) b.box("plain", 0xc8483a, s * 0.25, 2.42, 0.79, 0.03, 0.4, 0.005); b.ring("*metal", 0xd8582a, 0, 2.4, 1.04, 0.23, 0.02, 0, 0, 0, 16, 5); for (let i = 0; i < 9; i++) { const a = i * 0.7, c = Math.cos(a), s = Math.sin(a); b.rod("plain", 0xe8e4d8, c * 0.22, 2.39, 1.04 + s * 0.22, Math.cos(a + 0.35) * 0.13, 2.05, 1.04 + Math.sin(a + 0.35) * 0.13, 0.008, 3); } }],
  ball: [0, 0, 0, (b, o) => b.shade(0.2, 0.2).ball("*plain", o.hex ?? 0xc8682e, 0, 0.14, 0, 0.14, 0.14, 0.14, 12, 9)],

  // ---------- the bus ----------
  busseat: [0.86, 0.46, 0.5, (b, o) => { const c = o.hex ?? 0x3f6a8a; for (const s of [-1, 1]) b.soft("fabric", c, s * 0.215, 0.36, 0.02, 0.41, 0.09, 0.42, 0.03).soft("fabric", c, s * 0.215, 0.42, -0.2, 0.41, 0.52, 0.09, 0.03, -0.1).box("*metal", STEEL, s * 0.215, 0, 0, 0.05, 0.36, 0.3); b.rod("*metal", 0xe0b838, -0.36, 0.95, -0.23, 0.36, 0.95, -0.23, 0.014, 5); }],
  buscab: [0.9, 0.7, 1.2, (b) => { b.soft("plain", 0x26282a, 0, 0.34, -0.22, 0.46, 0.1, 0.42, 0.04).soft("plain", 0x26282a, 0, 0.42, -0.44, 0.46, 0.6, 0.1, 0.04, -0.1).box("*metal", STEEL, 0, 0, -0.2, 0.2, 0.34, 0.2); b.soft("*plain", 0x3a3e40, 0, 0.55, 0.42, 1, 0.3, 0.3, 0.06).ring("plain", 0x17181a, 0, 0.92, 0.14, 0.23, 0.022, 0.9, 0, 0, 18, 5).rod("*metal", 0x3a3e40, 0, 0.72, 0.34, 0, 0.9, 0.16, 0.024, 5); for (let i = 0; i < 4; i++) b.box("!plain", [0x5ad880, 0xe8b030, 0xd84a3a, 0xe8b030][i], -0.24 + i * 0.16, 0.76, 0.265, 0.05, 0.03, 0.01); }],
  buspole: [0, 0, 0, (b) => b.rod("*metal", 0xe0b838, 0, 0, 0, 0, 2.3, 0, 0.02, 6)],
};

// Lines along the street: a curb, a dashed line, a crossing.
function curb(W, x1, z1, x2, z2) {
  const l = Math.hypot(x2 - x1, z2 - z1), n = Math.max(1, Math.round(l / 2)), turn = Math.atan2(z1 - z2, x2 - x1);
  for (let i = 0; i < n; i++) if (rand() < 0.97) { const t = (i + 0.5) / n; W.put("curb", x1 + (x2 - x1) * t, z1 + (z2 - z1) * t, turn, { l: l / n }); }
}
function dashes(b, x1, z1, x2, z2, w = 0.15, step = 3.4, k = 0.52, name = "stripe") {
  const l = Math.hypot(x2 - x1, z2 - z1), n = Math.round(l / step), turn = Math.atan2(x2 - x1, z2 - z1);
  for (let i = 0; i < n; i++) if (rand() < 0.94) { const t = (i + 0.5) / n; b.at(x1 + (x2 - x1) * t, z1 + (z2 - z1) * t).mark(name, 0xf0f0e8, 0, 0, w, step * k, turn, 0.8, 0.01); }
}
function zebra(b, x, z, len, along) {
  for (let t = -len / 2 + 0.3; t < len / 2; t += 0.95) { b.at(along ? x : x + t, along ? z + t : z).mark("stripe", 0xf4f4ec, 0, 0, 0.5, 2.5, along ? E : 0, 0.86, 0.01); }
}
// A block of flats beyond the border, half fallen down.
function ruin(W, x, z, w, floors, turn, hex, hole) {
  const b = W.batch, bays = Math.round(w / 2.6), q = w / bays, h = 2.7;
  b.at(x, z, turn).on({ tall: false }, () => {
    for (let f = 0; f < floors; f++) for (let i = 0; i < bays; i++) {
      const lost = hole && f > hole[1] - Math.abs(i - hole[0]) * 1.1;
      if (lost) { if (rand() < 0.35) b.bar("*metal", 0x7a5a48, -w / 2 + q * i, f * h, 0, -w / 2 + q * i + wob(0.8), f * h + 1 + rand(), wob(0.8), 0.05); continue; }
      const X = -w / 2 + q * (i + 0.5), Y = f * h, r = rand();
      b.box("plaster", hex, X, Y, 0, q, 0.9, 0.24).box("plaster", hex, X, Y + 2.15, 0, q, h - 2.15, 0.24); for (const s of [-1, 1]) b.box("plaster", hex, X + s * (q + 1.3) * 0.25, Y + 0.9, 0, (q - 1.3) / 2, 1.25, 0.24);
      b.box(r < 0.05 ? "!plain" : "*plain", r < 0.05 ? 0xd89a50 : 0x1a2126, X, Y + 0.9, -0.08, 1.3, 1.25, 0.04).box("grain", 0xd8d2c4, X, Y + 0.9, 0.02, 0.06, 1.25, 0.05).box("concrete", 0xb0aaa0, X, Y - 0.06, -1.6, q, 0.14, 3.4); if (r > 0.88) b.smear("soot", 0xffffff, X, Y + 1.7, 0.13, 2, 1.9, 0, 0.9);
    }
    b.box("concrete", 0xa8a298, 0, 0, -3.3, w, Math.max(2.4, (hole ? hole[1] - 0.5 : floors) * h), 0.2);
  });
}
// Pigeons fly off when somebody comes close.
function pigeon(W, x, z, hex) {
  const g = W.own((b) => { b.soft("fabric", hex, 0, 0.07, -0.02, 0.12, 0.12, 0.24, 0.05, -0.1).ball("fabric", 0x4a5a68, 0, 0.23, 0.1, 0.045, 0.05, 0.05, 8, 5).box("plain", 0xc8a060, 0, 0.21, 0.155, 0.015, 0.015, 0.03).soft("fabric", 0x3a4048, 0, 0.09, -0.19, 0.08, 0.03, 0.14, 0.01); for (const s of [-1, 1]) b.rod("plain", 0xb8604a, s * 0.03, 0, 0, s * 0.03, 0.08, 0, 0.008, 3); }, x, 0, z);
  const wings = [-1, 1].map((s) => { const w = W.own((b) => b.soft("fabric", hex, s * 0.12, -0.01, 0, 0.24, 0.02, 0.15, 0.01), 0, 0.16, 0); g.add(w); return w; });
  const s = { x, z, y: 0, a: rand() * 6, t: rand() * 2, go: false, to: null, fly: 0 };
  W.movers.push((t, dt, hero) => {
    if (!s.to && Math.hypot(hero.x - s.x, hero.z - s.z) < 2.1) { const a = Math.atan2(s.x - hero.x, s.z - hero.z) + Math.random() * 1.6 - 0.8; s.to = { x: x + Math.sin(a) * 4.5, z: z + Math.cos(a) * 4.5 }; s.fly = 0; }
    if (s.to) {
      s.fly += dt; const dx = s.to.x - s.x, dz = s.to.z - s.z, d = Math.hypot(dx, dz) || 1, v = Math.min(d, dt * 4.4); s.x += (dx / d) * v; s.z += (dz / d) * v; s.a = Math.atan2(dx, dz); s.y += ((d > 1.2 ? 1.9 : 0) - s.y) * Math.min(1, dt * 3);
      if (d < 0.1 && s.y < 0.05) { s.to = null; s.y = 0; }
    } else { if ((s.t -= dt) < 0) { s.go = !s.go; s.t = 0.5 + Math.random() * 1.8; s.a += Math.random() * 2.4 - 1.2; } if (s.go) { const nx = s.x + Math.sin(s.a) * dt * 0.4, nz = s.z + Math.cos(s.a) * dt * 0.4; if (Math.hypot(nx - x, nz - z) < 3 && !W.hits(nx, nz, 0.12)) { s.x = nx; s.z = nz; } else s.a += 2; } }
    g.position.set(s.x, s.y, s.z); g.rotation.set(!s.to && !s.go && Math.sin(t * 3.1 + x * 7) > 0.2 ? 0.5 : 0, s.a, 0, "YXZ");
    wings.forEach((w, i) => (w.rotation.z = s.to ? Math.sin(t * 30) * 0.9 * (i ? 1 : -1) : (i ? -1 : 1) * 1.25));
  });
}
// What stands on the flat roofs.
const onRoof = {
  ac(b, x, z, t = 0) { b.frame(x, 0, z, 0, t, 0, () => { b.soft("*metal", 0xc8ceca, 0, 0.08, 0, 1.3, 0.85, 0.9, 0.04).cyl("plain", 0x1a2022, 0, 0.93, 0, 0.34, 0.012, 14).ring("*metal", 0x8a9294, 0, 0.95, 0, 0.35, 0.03, 0, 0, 0, 14, 4); for (let i = 0; i < 6; i++) b.box("plain", 0x5a6264, 0, 0.2 + i * 0.1, 0.452, 1.1, 0.04, 0.01); for (let i = 0; i < 3; i++) b.box("*metal", 0x5a6264, 0, 0.945, 0, 0.6, 0.012, 0.09, 0, i * 1.05); }); },
  vent(b, x, z) { b.cyl("*metal", 0xa8b0b2, x, 0, z, 0.16, 0.6, 9).lathe("*metal", 0xb8c0c2, [[0.3, 0], [0.26, 0.1], [0, 0.2]], x, 0.62, z, 10); },
  duct(b, x, z, l) { b.box("*metal", 0xb0b8ba, x, 0.2, z, l, 0.42, 0.5); for (let i = 0; i <= l / 1.2; i++) b.box("*metal", 0x98a0a2, x - l / 2 + i * 1.2, 0.17, z, 0.06, 0.48, 0.56); },
  light(b, x, z, w, d) { b.box("metal", 0xd8dcd8, x, 0, z, w, 0.3, d).box("*plain", 0x6a8a98, x, 0.3, z, w - 0.2, 0.04, d - 0.2); for (let i = 1; i < 4; i++) b.box("metal", 0xd8dcd8, x - w / 2 + (w * i) / 4, 0.32, z, 0.06, 0.05, d - 0.1); },
  dish(b, x, z, t = 0) { b.frame(x, 0, z, 0, t, 0, () => b.rod("*metal", 0x8a9294, 0, 0, 0, 0, 0.8, 0, 0.03, 6).lathe("*plain", 0xe4e8e4, [[0, 0], [0.24, 0.05], [0.42, 0.16], [0.4, 0.17], [0, 0.03]], 0, 0.9, 0.1, 14, 1.05).rod("*metal", 0x8a9294, 0, 0.9, 0.1, 0, 1.12, 0.52, 0.012, 4)); },
  mast(b, x, z) { b.rod("*metal", 0x8a9294, x, 0, z, x, 2.6, z, 0.025, 5); for (let i = 0; i < 4; i++) b.rod("*metal", 0x8a9294, x - 0.5 + i * 0.06, 1.6 + i * 0.26, z, x + 0.5 - i * 0.06, 1.6 + i * 0.26, z, 0.012, 4); },
};
const tagged = { tag: [0, 0, 0, (b, o) => b.smear(o.art, 0xffffff, 0, o.y ?? 0.75, 0.014, o.w, o.h, 0, 0.92, o.roll || 0), "wall"] };

export const town = {
  edge: 34,
  things: { ...THINGS, ...tagged },
  start: [-2, 32],
  paint: [["asphalt", 0xc4c8cc], ["paving", 0xd8d2c8], ["gravel", 0xb8ac9c]],
  wet: 1,
  turf: 5600,
  tufts: 900,
  herbs: [["grass", 0xdce8c8, 0.62, 0.42], ["hay", 0xe8dcc0, 0.55, 0.45], ["meadow", 0xe8ecdc, 0.6, 0.46], ["fern", 0xc8dcb8, 0.75, 0.46]],
  litter: 70,
  shrub: { tone: "olive" },
  drift: { n: 24, tones: [0xd8942e, 0xc8702a, 0xb8502a, 0xe8e2d4] },
  wood: () => ({ kind: rand() < 0.2 ? "bare" : rand() < 0.25 ? "birch" : "round", tone: pick(["gold", "olive", "red", "olive"]), k: 1.05 + rand() * 0.45 }),
  open: (x, z) => (Math.abs(z - 4) < 7 && Math.abs(x) > 30) || (Math.abs(x + 2) < 6 && Math.abs(z) > 30) || (z < -34 && x > -34 && x < 33) || (x < -34 && z > -20 && z < 9),
  build(W, paint) {
    const { batch: b, put, fence } = W;
    // ---------- streets ----------
    paint.area(0, -52, 0.5, 52, 7.5); paint.area(0, -5, -52, 1, 52);
    for (const [x0, x1] of [[-52, -5], [1, 52]]) { paint.area(1, x0, -3.1, x1, 0.5); paint.area(1, x0, 7.5, x1, 10.3); }
    for (const [z0, z1] of [[-52, 0.5], [7.5, 52]]) { paint.area(1, -7.2, z0, -5, z1); paint.area(1, 1, z0, 3.2, z1); }
    paint.area(0, -24.5, 17.2, -5, 27.4); paint.area(0, -34, 20.2, -24, 27.4); paint.area(0, 1, -25, 19.6, -14.6); paint.area(0, -34, -20.6, -5, -17);
    paint.road(2, [[20.8, 0.4], [20.8, -13.4], [23, -17.6], [36, -17.8]], 2.7, 0.6); paint.area(1, -14.6, -22.4, -11.9, -20.5); paint.area(1, -22.4, -13.9, -20.6, 0);
    curb(W, -36, 0.5, -5.6, 0.5); curb(W, 1.6, 0.5, 19, 0.5); curb(W, 22.6, 0.5, 36, 0.5); curb(W, -36, 7.5, -5.6, 7.5); curb(W, 1.6, 7.5, 36, 7.5);
    curb(W, -5, -36, -5, -20.8); curb(W, -5, -16.8, -5, 0); curb(W, -5, 8, -5, 18.8); curb(W, -5, 26, -5, 36); curb(W, 1, -36, 1, -23); curb(W, 1, -17.6, 1, 0); curb(W, 1, 8, 1, 36);
    dashes(b, -34, 4, -10.4, 4); dashes(b, 6.6, 4, 34, 4); dashes(b, -2, -34, -2, -3.4); dashes(b, -2, 11.4, -2, 34);
    zebra(b, -8.4, 4, 6.6, true); zebra(b, 4.6, 4, 6.6, true); zebra(b, -2, -1.6, 5.6, false); zebra(b, -2, 9.4, 5.6, false);
    for (const [x, z, t] of [[-13, 5.8, E], [9.4, 2.2, -E], [-0.5, 14, P], [-3.5, -7, 0]]) b.at(x, z).mark("arrow", 0xf0f0e8, 0, 0, 0.62, 1.7, t, 0.75, 0.01);
    for (let i = 0; i < 4; i++) b.at(9.6 + i * 2.9, -15.9).mark("stripe", 0xf0f0e8, -1.4, 0, 0.12, 4, 0, 0.7, 0.01);
    for (let i = 0; i < 60; i++) { const s = i % 2, x = s ? wob(66) : -2 + wob(5.4), z = s ? 4 + wob(6.4) : wob(66), k = 1.6 + rand() * 2.2; b.at(x, z).mark(i % 4 < 2 ? "crackA" : "crackB", 0xffffff, 0, 0, k, k, rand() * 6, 0.62, 0.009); }
    for (const [x, z] of [[-16, 3.2], [-2.6, 6.4], [14, 4.6], [-1, -14], [-3, 20], [27, 3], [-27.6, 4.6]]) b.at(x, z).mark("manhole", 0xd8d8d8, 0, 0, 0.8, 0.8, rand() * 6, 1, 0.011);
    for (const [x, z, t] of [[-20, 0.85, E], [-9.6, 7.15, E], [7.4, 0.85, E], [22, 7.15, E], [0.65, -9, 0], [-4.65, 13, 0]]) b.at(x, z).mark("drain", 0xc8c8c8, 0, 0, 0.36, 0.7, t, 1, 0.011);
    for (const [x, z, k] of [[-11, 5.4, 1.4], [9, 2, 1.7], [-3, 3, 1.5], [-18, 22, 1.6], [-14, 23, 1.2], [-28.6, 23.4, 1.6], [12, -18, 1.3]]) b.at(x, z).mark("oil", 0xffffff, 0, 0, k, k, rand() * 6, 0.8);
    b.at(-6.4, 3.4).mark("tyres", 0xffffff, 0, 0, 1.6, 6, 1.32, 0.75, 0.012); b.at(-2.4, 9).mark("tyres", 0xffffff, 0, 0, 1.6, 6.4, -0.14, 0.75, 0.012);
    for (const [x, z] of [[-14, -1], [5.4, -1.6], [12.6, 9], [-20.4, 8.8], [2, 19], [-6, -12], [-10, -19], [25, -1.4], [30, 2.4]]) b.at(x, z).mark("papers", 0xffffff, 0, 0, 1.5, 1.5, rand() * 6, 0.9);

    // ---------- the supermarket ----------
    const RED = 0xb03c30;
    W.house({
      id: "market", at: [-20.5, -14], high: 3, skin: ["plaster", 0xeee0c4], trim: 0xe4e2da, base: ["terrazzo", 0x9a7a6a], map: "#b0604c", metal: true, plinth: 0.35, post: ["plaster", 0xe4d6ba],
      roof: { type: "flat", deck: "gravel", deckHex: 0xb4aca4, wall: 0.7, top(q) { onRoof.ac(q, -4, -3.4); onRoof.ac(q, -2.2, -3.4); onRoof.duct(q, 1.8, -3.4, 4.6); onRoof.light(q, -2, 1.2, 3, 1.7); onRoof.light(q, 3.2, 1.2, 3, 1.7); onRoof.vent(q, 5.2, -1.4); onRoof.vent(q, -5.4, 0.4); q.mark("leavesA", 0xffffff, 1, 3.4, 2.4, 2.4, 1, 0.9, 0.02).mark("moss", 0xffffff, -5, 4, 2, 2, 1, 0.7, 0.015); } },
      rooms: [
        { name: "Торговый зал", r: [0, 3.2, 12.5, 11], floor: ["terrazzo", 0xe8e4da], wall: ["tile", 0xf0ece0] },
        { name: "Склад", r: [0, 0, 7.6, 3.2], floor: ["concrete", 0xb8b2a8], wall: ["brick", 0xd8ccc4], skirt: 0 },
        { name: "Контора", r: [7.6, 0, 12.5, 3.2], floor: ["floor", 0xc8a888], wall: ["plaster", 0xd0d8c0] },
      ],
      h: {
        0: [["high", 2, 1.2, { bars: 4 }], ["high", 10, 1.2, { bars: 4 }]],
        3.2: [["door", 5.6, 1.4, { leaf: "metal", hex: 0x8a9a9c, lock: "saw" }], ["door", 10.6, 1.2, { hex: 0xd8cdb8, lock: "bar" }]],
        11: [["shop", 2.5, 3.9, { awning: [RED, 0xf0e8d8] }], ["door", 6.25, 2, { leaf: "glass", hex: 0xc8ccc8, light: true, sign: "shop", signW: 5, signH: 0.976, signY: 2.5 }], ["shop", 10, 3.9, { awning: [RED, 0xf0e8d8], broken: true }]],
      },
      v: { 0: [["high", 5, 2.2]], 7.6: [], 12.5: [["shop", 6.9, 3.2], ["door", 1.3, 1.2, { leaf: "metal", hex: 0x7a8a8c, lock: "bar" }]] },
      inside(p, f) {
        for (const z of [5.5, 7.7]) p("gondola", 3.7, z, 0, { w: 3.2, gap: z > 6 ? 3 : 5 });
        p("gondola", 8.4, 5.5, 0, { w: 3.2, gap: 4, goods: ["tins", "jars", "packs", "bottles"] }); p("toppled", 8.5, 7.3, 0.08);
        p("wallshelf", 2.4, 3.55, 0, { w: 3.4, hex: 0xd8dcd4, goods: ["packs", "tins", "jars", null, "packs"] }); p("wallshelf", 8.1, 3.55, 0, { w: 2.8, hex: 0xd8dcd4, goods: ["bottles", "packs", null, "tins", "jars"] });
        p("cooler", 0.5, 7.1, E, { w: 3.2 }); p("freezer", 11.85, 6.6, E); p("checkout", 4.4, 9.6, E); p("checkout", 8.1, 9.6, E); p("atm", 0.42, 4.3, E); p("vending", 12, 9.9, -E, { hex: 0x2f6ea0 });
        p("cart", 1.1, 10.1, 0.15); p("cart", 1.95, 10.15, 0.05); p("cart", 10.9, 8.8, 1.3); p("crates", 10.6, 10.3, 0); p("mess", 6.1, 6.6, 0, { n: 12 }); p("mess", 2.8, 9.2, 0); p("mess", 11, 4.4, 0, { r: 0.6 });
        p("picture", 1, 3.2, 0, { art: "arrow", w: 0.2, h: 0.5, frame: 0 }); p("picture", 12.5, 4.6, -E, { art: "travel", w: 0.6, h: 0.8, frame: 0, y: 1.1 });
        // Behind the grille nobody was before: full shelves up to the ceiling.
        p("rack", 1.98, 0.5, 0, { w: 3.5 }); p("rack", 5.62, 0.5, 0, { w: 3.5, goods: "tins" }); p("aid", 0.85, 2.3, 0); p("crates", 2.2, 2.6, 0.2); p("sacks", 3.6, 2.65, 0); p("handcart", 7.1, 2.3, -0.6);
        p("desk", 9.3, 0.7, 0, { lamp: true }); p("office", 9.2, 1.5, P + 0.4); p("files", 11.9, 0.45, 0, { loot: 0 }); p("safe", 8.1, 2.6, E); p("board", 11, 0, 0, { w: 1 }); p("mess", 10.4, 2.2, 0, { n: 3 });
        f("citizen", 2, 9.4); f("citizen", 6.2, 8.6); f("citizen", 11.2, 7.6); f("citizen", 5.9, 4.6); f("sprinter", 10.4, 4.4); f("brute", 1.6, 5.2);
      },
    });
    put("tag", -20.5, -5, -E, { art: "tagShelter", w: 2.6, h: 0.81, y: 0.9 });

    // ---------- the pharmacy ----------
    const MINT = 0x3a8a6a;
    W.house({
      id: "pharmacy", at: [-29.5, -12.4], high: 2.9, skin: ["plaster", 0xe4ece4], trim: 0xf0f0ea, base: ["tile", 0x6a9a86], map: "#5a9a7e", plinth: 0.45, post: ["plaster", 0xdce6dc],
      roof: { type: "floors", floors: 1, bays: 3, lit: 1, balcony: (s, f, i) => s === "s" && i === 1, crown: { type: "hip", mat: ["claytile", 0xc87858], rise: 1.7, over: 0.45 } },
      rooms: [
        { name: "Аптека", r: [0, 4, 7, 9.4], floor: ["checker", 0xe0f0e8], wall: ["tile", 0xe8f4ee] },
        { name: "Склад лекарств", r: [0, 0, 7, 4], floor: ["tile", 0xc8d4cc], wall: ["plaster", 0xd8e8dc] },
      ],
      h: {
        0: [["high", 3.5, 1.2]], 4: [["door", 6, 1.2, { leaf: "ward", hex: 0xdce8e4 }]],
        9.4: [["door", 1.4, 1.25, { leaf: "glass", metal: true, hex: MINT, light: true, lock: "bar" }], ["shop", 4.7, 3.7, { metal: true, sign: "pharmacy", signW: 3.5 }]],
      },
      v: { 0: [["window", 7.6, 1.3]], 7: [["shop", 7.4, 2.6, { metal: true }]] },
      inside(p, f) {
        f("medic", 3, 7.6); f("citizen", 5.6, 8.4); f("citizen", 4.6, 2.2);
        p("pharmacy", 4.5, 6.2, 0, { w: 3.4 }); p("wallshelf", 3.3, 4.36, 0, { w: 3.5, loot: "medicine", title: "Полка с лекарствами" }); p("medcab", 0.36, 5, E); p("medcab", 0.36, 6.1, E); p("seats", 6.6, 8, -E, { n: 3, hex: MINT }); p("ficus", 0.5, 8.9, 0);
        p("picture", 1, 4, 0, { art: "wash", w: 0.5, h: 0.68, frame: 0 }); p("picture", 7, 5.6, -E, { art: "eyes", w: 0.5, h: 0.68, frame: 0 }); p("mess", 2.2, 7.6, 0, { r: 0.8 });
        p("rack", 1.2, 0.5, 0, { goods: "medicine" }); p("rack", 3.3, 0.5, 0, { goods: "medicine" }); p("medcab", 5, 0.36, 0); p("boxes", 6.4, 0.6, 0.1); p("mattress", 1.2, 3.2, E); p("lantern", 2.7, 3.2, 0, { lift: FLOOR }); p("tag", 3.4, 4, P, { art: "tagAlive", w: 2.2, h: 0.9, y: 0.9 });
      },
    });
    b.at(-22.3, -3.4).on({}, () => b.box("*metal", 0xd8dcd8, 0, 2.2, 0.35, 0.12, 0.8, 0.8).sign("redcross", 0.07, 2.24, 0.35, 0.72, 0.72, E, { glow: 0.5 }).sign("redcross", -0.07, 2.24, 0.35, 0.72, 0.72, -E, { glow: 0.5 }));
    put("dumpster", -21.5, -9.6, E, { hex: 0x4a6a78 }); put("trash", -21.5, -7.6); put("boxes", -21.6, -12, 0.3);

    // ---------- the police ----------
    const BLUE = 0x2f4f7a;
    W.house({
      id: "police", at: [7, -14.5], high: 3, skin: ["brick", 0xd8d4d0], trim: 0xdce2e6, base: ["concrete", 0x8a96a4], map: "#5a789c", plinth: 0.5, post: ["concrete", 0xc8d0d6],
      roof: { type: "flat", deck: "concrete", deckHex: 0xa8a8a8, wall: 0.6, top(q) { onRoof.mast(q, 4.4, -4.2); onRoof.dish(q, 3.2, -4, 0.6); onRoof.ac(q, -3.6, -3.6); onRoof.ac(q, -3.6, -1.9); onRoof.duct(q, 0.6, -3.8, 3); onRoof.vent(q, 1.4, 1.2); q.soft("canvas", 0x6a7a58, -1.2, 0, 2.4, 2, 0.2, 1.4, 0.06, 0, 0.4).mark("leavesB", 0xffffff, 3, 2.6, 2.4, 2.4, 1, 0.9, 0.02); } },
      rooms: [
        { name: "Дежурная часть", r: [0, 6.6, 5, 11.5], floor: ["terrazzo", 0xd0d4d8], wall: ["plaster", 0xb8ccd8] },
        { name: "Кабинеты", r: [5, 6.6, 12, 11.5], floor: ["floor", 0xb8a088], wall: ["plaster", 0xd8d8cc] },
        { name: "Камеры", r: [0, 0, 5, 6.6], floor: ["concrete", 0xb0b0ac], wall: ["concrete", 0xc0c8c4], skirt: 0 },
        { name: "Оружейная", r: [5, 0, 8.2, 6.6], floor: ["concrete", 0xa8aaa8], wall: ["brick", 0xc8c8c4], skirt: 0 },
        { name: "Начальник", r: [8.2, 0, 12, 6.6], floor: ["herring", 0xc8a078], wall: ["damask", 0xa8bcb0] },
      ],
      h: {
        0: [["high", 1.25, 0.8, { bars: 4 }], ["high", 3.75, 0.8, { bars: 4 }], ["window", 10.2, 1.5, { curtain: 0x7a4a3a }]],
        6.6: [["door", 4.1, 1.25, { leaf: "bars" }], ["door", 6.6, 1.2, { leaf: "metal", hex: 0x5a6a78, lock: "saw" }], ["door", 10, 1.2, { hex: 0x8a5a3c, lock: "bar" }]],
        11.5: [["door", 2.4, 1.9, { leaf: "glass", hex: BLUE, light: true, canopy: BLUE, sign: "police", signW: 3.6, signH: 0.7, signY: 2.66 }], ["window", 6.9, 1.6, { metal: true, bars: 5 }], ["window", 10, 1.6, { metal: true, bars: 5 }]],
      },
      v: { 0: [["window", 9, 1.4, { metal: true, bars: 4 }]], 5: [["arch", 9.4, 1.8]], 8.2: [], 12: [["window", 9, 1.5, { metal: true, bars: 5 }], ["window", 3.4, 1.5, { metal: true }]] },
      inside(p, f) {
        f("cop", 3.4, 9.6); f("cop", 7.6, 10); f("cop", 10.8, 9.8); f("cop", 2.4, 5); f("citizen", 1.2, 2.4); f("cop", 10, 5);
        p("frontdesk", 1.9, 7.5, 0); p("office", 1.9, 6.95, 0, { solid: 0 }); p("seats", 0.45, 10.3, E, { n: 3, hex: BLUE }); p("ficus", 4.5, 10.9, 0); p("board", 1.8, 6.6, 0, { w: 1.5 }); p("picture", 5, 7.6, -E, { art: "plan", w: 1, h: 0.72, frame: 0, y: 1.2 }); p("mess", 3.6, 9, 0, { n: 4 });
        p("cellfront", 1.25, 3.4, 0, { l: 2.5 }); p("cellfront", 3.75, 3.4, 0, { l: 2.5 }); p("cellfront", 2.5, 1.75, E, { l: 3.2, solid2: true });
        p("bunk", 0.56, 1.2, 0); p("bunk", 3.02, 1.2, 0); p("toilet", 1.95, 0.5, 0); p("toilet", 4.4, 0.5, 0); p("desk", 0.6, 5.3, E, { pc: 0, lamp: true }); p("chair", 1.35, 5.3, -E); p("tag", 0, 1.4, E, { art: "tagExit", w: 1.6, h: 0.59, y: 1.1 });
        p("gunrack", 6.05, 0.3, 0); p("lockers", 7.92, 3, -E, { n: 4, hex: 0x5a6a5c, loot: "armoury" }); p("rack", 5.42, 3.4, E, { w: 3.2, loot: "armoury", sure: { armor: 1, helmet: 1 } }); p("crates", 7.5, 0.75, 0.1, { loot: "armoury" }); p("table", 6.7, 5, 0, { w: 1.1, d: 0.6, set: 0, loot: 0 });
        p("desk", 10.5, 2.4, 0, { hex: 0x8a5a3c, lamp: true, on: true }); p("office", 10.4, 3.2, P, { hex: 0x5a3a2c }); p("bookshelf", 8.95, 0.34, 0, { w: 1.2, goods: ["folders", "books", "folders", "books", null] }); p("board", 11.3, 0, 0, { w: 1 }); p("sofa", 8.75, 4.7, E, { hex: 0x6a4434 }); p("rug", 10.4, 4.4, 0, { w: 2, d: 1.5 }); p("ficus", 11.6, 6.1, 0); p("files", 11.65, 0.5, 0, { loot: 0 }); p("safe", 11.6, 1.5, -E);
        for (const x of [7.4, 10.4]) { p("desk", x, 8.2, 0, { on: x > 9 }); p("office", x + 0.1, 9, P + wob(0.6)); } p("files", 11.65, 10.6, -E, { n: 2, loot: 0 }); p("counter", 6.4, 11.05, P, { w: 1.6, loot: 0 }); p("lockers", 11.7, 7.4, -E, { n: 3, hex: 0x5a6a7c, loot: "police" }); p("mess", 8.8, 10.2, 0, { n: 3, r: 1.1 }); p("picture", 8.3, 6.6, 0, { art: "clock", w: 0.46, h: 0.46, y: 1.7, frame: 0 });
      },
    });
    put("flag", 5.6, -3.8, 0.4, { hex: 0x3f6a9a });

    // ---------- the café ----------
    W.house({
      id: "cafe", at: [22.6, -12.4], high: 2.8, skin: ["brick", 0xeccab4], trim: 0x5a4030, base: ["rock", 0xa89a90], map: "#a06a48", post: ["brick", 0xe0bca4],
      roof: { type: "floors", floors: 1, bays: 3, trim: WHITE, balcony: (s, f, i) => s === "s" && i !== 1, crown: { type: "gable", mat: ["claytile", 0xb8684a], rise: 2.4, over: 0.45, attic: true, chimneys: [[2.2, 2, 0.7, 3.2]] } },
      rooms: [
        { name: "Кафе", r: [0, 3.1, 8.8, 8.8], floor: ["herring", 0xd8b088], wall: ["plank", 0xc8a888] },
        { name: "Кухня", r: [0, 0, 6, 3.1], floor: ["checker", 0xf0e8d8], wall: ["tile", 0xf0e8d0] },
        { name: "Туалет", r: [6, 0, 8.8, 3.1], floor: ["tile", 0xc8bca8], wall: ["tile", 0xd8e0d0] },
      ],
      stairs: [{ from: 0, at: [8.1, 6.9], go: "n", run: 2.9, look: "grain", hex: 0xa87a50 }],
      above: [{
        rooms: [
          { name: "Прихожая над кафе", r: [5.6, 3.1, 8.8, 8.8], floor: ["floor", 0xb08a68], wall: ["stripes", 0xd0c0a0] },
          { name: "Гостиная хозяйки", r: [0, 3.1, 5.6, 8.8], floor: ["herring", 0xc89870], wall: ["damask", 0xb8a890] },
          { name: "Спальня хозяйки", r: [0, 0, 4.6, 3.1], floor: ["floor", 0xb08a68], wall: ["stripes", 0xc8a8a0] },
          { name: "Кухня хозяйки", r: [4.6, 0, 8.8, 3.1], floor: ["checker", 0xe8e0d0], wall: ["tile", 0xd8e0c8] },
        ],
        h: { 0: [["window", 2.2, 1.4, { curtain: 0xa85a4a }], ["window", 6.8, 1.4]], 3.1: [["door", 3.4, 1.15, { hex: 0xe8dcc4 }], ["door", 6.4, 1.1, { hex: 0xe8dcc4 }]], 8.8: [["window", 2.6, 2, { curtain: 0x8a6a4a }], ["window", 7, 1.4]] },
        v: { 0: [["window", 6.2, 1.5]], 4.6: [], 5.6: [["door", 5.2, 1.15, { hex: 0x7a4a34, lock: "bar" }]], 8.8: [["window", 7.8, 1.2]] },
        inside(p, f) {
          p("hooks", 6.6, 8.8, P); p("boots", 6.2, 8.4, P); p("dresser", 6.5, 3.52, 0, { solid: 0, loot: 0 }); p("ficus", 5.95, 8.2, 0);
          p("sofa", 0.62, 6.2, E, { hex: 0x6a7f5a, throw: true }); p("tv", 5.2, 7.4, -E); p("coffee", 2, 6.2, E); p("rug", 2, 6.2, E, { w: 2.6, d: 1.8 }); p("bookshelf", 1.2, 3.42, 0, { w: 1.5 }); p("armchair", 2.6, 7.9, P - 0.4, { hex: 0x9a5a44, solid: 1 }); p("safe", 5.1, 3.55, -E); p("floorlamp", 0.4, 8.3, 0); p("picture", 0, 4.4, E, { art: "family", w: 0.5 });
          p("bed", 1.05, 1.25, 0, { hex: 0xd8b0a8 }); p("nightstand", 2.15, 0.4, 0); p("wardrobe", 3.7, 0.46, 0, { top: true }); p("dresser", 4.2, 2.1, -E, { solid: 1, mirror: true });
          p("counter", 5.8, 0.42, 0, { w: 1.7, sink: 0.2, hex: 0x8a9a7a }); p("cupboard", 5.8, 0, 0, { w: 1.7, hex: 0x8a9a7a }); p("fridge", 7.5, 0.46, 0); p("stove", 8.38, 1.2, -E, { solid: 1 }); p("round", 5.2, 2.35, 0, { set: true, loot: 0 }); p("chair", 5.2, 1.55, 0);
          f("sprinter", 3, 5); f("citizen", 4, 7.8); f("citizen", 2.6, 2.2); f("citizen", 7, 1.6);
        },
      }],
      h: {
        0: [["window", 2.4, 1.3]], 3.1: [["arch", 1.15, 1.3], ["door", 6.85, 1.1, { hex: 0x7a5236 }]],
        8.8: [["shop", 2.4, 3.2, { awning: [0x6a8a5a, 0xf0e8d6] }], ["door", 5.4, 1.25, { leaf: "glass", hex: 0x5a4030, light: true, step: 0, mat: 0, sign: "cafe", signW: 2.6, signH: 0.508, signY: 2.36 }], ["shop", 7.35, 1.9, { awning: [0x6a8a5a, 0xf0e8d6] }]],
      },
      v: { 0: [["window", 6.4, 1.6, { curtain: 0xb8603c }]], 6: [], 8.8: [["shop", 6.2, 3.2], ["high", 1.5, 0.7]] },
      porches: [{ r: [0, 8.92, 8.8, 11.1], high: 1, mat: null, rail: true, gaps: [1], step: 3, brace: 0, deck: ["wood", 0xc8ac8c] }],
      inside(p, f) {
        f("citizen", 2.4, 6.2); f("citizen", 5.4, 7.6); f("citizen", 6.4, 5); f("sprinter", 3.4, 1.8);
        p("coffeebar", 3.5, 4.3, 0); for (const x of [2.7, 3.5, 4.3]) p("barstool", x, 5, 0); p("picture", 3.5, 3.1, 0, { art: "menu", w: 0.8, h: 0.8, y: 1.6, frame: 0 }); p("bookshelf", 5.6, 3.42, 0, { w: 1 });
        for (const [x, z] of [[1.3, 7.3], [3.4, 7.4]]) { p("round", x, z, 0, { set: true, vase: true, loot: x > 3 ? undefined : 0 }); for (const s of [-1, 1]) p("chair", x, z + s * 0.78, s > 0 ? P + wob(0.4) : wob(0.4), { pad: 0xb8603c }); }
        p("ficus", 0.45, 8.35, 0); p("picture", 0, 4.8, E, { art: "still", w: 0.6 }); p("picture", 8.8, 4, -E, { art: "lake", w: 0.7 }); p("hanglamp", 2, 8.8, P, { y: 1.9 }); p("mess", 5.3, 6.2, 0, { n: 4, r: 0.7 }); p("piano", 0.42, 5.2, E, { solid: 1 });
        p("stove", 0.7, 0.46, 0); p("counter", 2.4, 0.42, 0, { w: 2.2, sink: -0.5, hex: 0xc8ccc8 }); p("fridge", 4.1, 0.46, 0); p("counter", 5.2, 0.42, 0, { w: 1.3, hex: 0xc8ccc8, loot: 0 }); p("shelf", 0, 2, E, { w: 1.2, y: 1.5, goods: "jars" }); p("table", 4.4, 2.2, 0, { w: 1.4, d: 0.7, loot: 0 });
        p("toilet", 8.35, 0.7, -E); p("basin", 6.36, 0.9, E); p("mirror", 6, 0.9, E); p("bucket", 8.4, 2.5, 0);
      },
    });
    for (const [x, z, c] of [[24.1, -2.5, [0x6a8a5a, 0xf0e8d6]], [29.9, -2.5, [0xb8603c, 0xf0e8d6]]]) { put("parasol", x, z, 0.3, { tones: c, lift: FLOOR }); for (const s of [-1, 1]) put("seat", x + s * 0.72, z + wob(0.3), s > 0 ? -E : E, { lift: FLOOR }); }
    put("planter", 32.6, -2.4, E, { w: 2 }); put("post", 27.2, -0.4, 0, { art: "menu", w: 0.6 });

    // ---------- the filling station ----------
    W.house({
      id: "shop", at: [-21.5, 11.4], high: 2.9, skin: ["metal", 0xeceae2], trim: 0x3a6aa0, base: ["concrete", 0xb0b0ac], map: "#5a86b4", metal: true, post: ["metal", 0x3a6aa0],
      roof: { type: "flat", deck: "sheet", deckHex: 0xb0b8bc, wall: 0.5, top(q) { onRoof.ac(q, -2.4, -1); onRoof.vent(q, 2.8, -1.4); onRoof.light(q, 0.6, 0.4, 2, 1.2); } },
      rooms: [
        { name: "Магазин АЗС", r: [0, 0, 6, 5.8], floor: ["terrazzo", 0xdcdcd4], wall: ["tile", 0xe8ecec] },
        { name: "Подсобка", r: [6, 0, 8.6, 5.8], floor: ["concrete", 0xb0aca4], wall: ["tile", 0xc8d8dc] },
      ],
      h: { 0: [["high", 3, 1.6]], 5.8: [["shop", 1.6, 2.5], ["door", 4, 1.3, { leaf: "glass", hex: 0x3a6aa0, light: true }], ["window", 7.3, 1]] },
      v: { 0: [["shop", 2.9, 2.6, { broken: true }]], 6: [["door", 3.4, 1.15, { leaf: "metal", hex: 0x8a9aa4, lock: "bar" }]], 8.6: [["high", 1.4, 0.8]] },
      inside(p, f) {
        f("citizen", 2.2, 4.8); f("citizen", 4.6, 1.6); f("sprinter", 5, 3.6); f("citizen", 7.2, 3);
        p("cooler", 1.9, 0.45, 0, { w: 3.2 }); p("wallshelf", 4.9, 0.36, 0, { w: 1.7, goods: ["parts", "bottles", "parts", null, "parts"] }); p("gondola", 3.3, 2.9, 0, { w: 2.4, gap: 3 }); p("checkout", 0.78, 3.9, E); p("vending", 5.5, 5.1, -E); p("mess", 2.6, 4.7, 0, { n: 7 });
        p("toilet", 8.15, 0.6, -E); p("basin", 6.36, 0.8, E); p("rack", 8.22, 3.6, -E, { goods: "parts", w: 2, sure: { battery: 1 } }); p("boxes", 6.6, 5.1, 0.2); p("bucket", 8.1, 5.2, 0);
      },
    });
    W.cover("canopy", [-22.6, 19.4, -10.4, 26], 4.9, (q) => {
      q.box("metal", 0xeceae2, 0, 4.2, 0, 12.2, 0.7, 6.6).box("*plain", 0x2a5a94, 0, 4.36, 0, 12.26, 0.38, 6.66).box("metal", 0xb8bec0, 0, 4.9, 0, 12, 0.03, 6.4); for (const s of [-1, 1]) q.sign("fuel", s * 3, 4.36, 3.34, 1.9, 0.37); q.sign("fuel", 6.14, 4.36, 0, 1.9, 0.37, E);
      q.mark("leavesA", 0xffffff, -2, 1, 3, 3, 1, 0.9, 4.945).mark("leavesB", 0xffffff, 3, -1, 3, 3, 2, 0.9, 4.945).mark("moss", 0xffffff, -4, -1.6, 2.6, 2.6, 0, 0.6, 4.94); for (const [x, z] of [[-3.4, 0], [3.4, 0], [0, -2], [0, 2]]) q.box("!plain", 0xf0f4e8, x, 4.18, z, 1.2, 0.03, 0.4);
    }, [-21.5, 11.4, -12.9, 17.2]);
    for (const x of [-20, -13]) {
      put("island", x, 22.7, 0); for (const s of [-1, 1]) { put("pump", x + s * 0.8, 22.7, 0, { hex: s > 0 ? 0x2f6ea0 : 0xb8443a, lift: 0.14, shade: 0 }); b.at(x + s * 1.55, 22.7).box("*metal", 0xd8dcdc, 0, 0.1, 0, 0.26, 4.15, 0.26).box("*plain", 0x2a5a94, 0, 0.1, 0, 0.28, 1, 0.28); W.solids.push({ x: x + s * 1.55, z: 22.7, hw: 0.16, hd: 0.16, turn: 0 }); }
      b.at(x + 2.6, 22.2).cyl("*plain", 0xe0b838, 0, 0, 0, 0.09, 0.8, 9);
    }
    put("car", -19.8, 20.8, E + 0.06, { hex: 0xb0483a, kind: "hatch", open: true }); put("car", -12.6, 24.7, -E - 0.1, { hex: 0xd8cfba, kind: "pickup" }); put("pricepole", -6.6, 17.6, E); put("tires", -23.6, 18.4, 0.4); put("trash", -11.8, 17.9); put("cone", -9, 20); put("cone", -9.3, 25.4); put("canister", -17.4, 21.4, 0.6);

    // ---------- the car workshop ----------
    W.house({
      id: "service", at: [-33, 11.2], high: 3.3, skin: ["brick", 0xe0c4b4], trim: 0x4a5258, base: ["concrete", 0xa8a49c], map: "#a88a3c", metal: true, post: ["brick", 0xd4b4a4],
      roof: { type: "flat", deck: "gravel", deckHex: 0xa8a098, wall: 0.55, top(q) { onRoof.vent(q, -3, -2.4); onRoof.vent(q, -1.4, -2.4); onRoof.light(q, -1.6, 1.2, 3.4, 1.6); onRoof.ac(q, 3.2, -2.2); q.ring("plain", 0x1d1e20, 3, 0.12, 2, 0.27, 0.12, 0, 0, 0, 14, 6).ring("plain", 0x1d1e20, 3.1, 0.34, 2.05, 0.27, 0.12, 0, 0, 0, 14, 6); } },
      rooms: [
        { name: "Автосервис", r: [0, 0, 6.4, 9], floor: ["concrete", 0xc0bab0], wall: ["brick", 0xd8d0c8], skirt: 0 },
        { name: "Запчасти", r: [6.4, 0, 9.4, 4], floor: ["concrete", 0xb0aca4], wall: ["plaster", 0xc8ccc0], skirt: 0 },
        { name: "Приёмная", r: [6.4, 4, 9.4, 9], floor: ["checker", 0xe8e0d0], wall: ["plaster", 0xe0d0a0] },
      ],
      h: { 0: [["high", 4.4, 2.6]], 4: [["door", 8.3, 1.15, { hex: 0x7a8a8c, leaf: "metal", lock: "bar" }]], 9: [["gate", 3.2, 4.6, { roll: true, top: 2.8, sign: "garage" }], ["window", 7.9, 1.6]] },
      v: { 0: [["high", 5, 2.6]], 6.4: [["door", 7, 1.2, { leaf: "metal", hex: 0xc89a38 }], ["door", 2.2, 1.2, { leaf: "metal", hex: 0x7a8a8c, lock: "bar" }]], 9.4: [["door", 7.4, 1.2, { leaf: "glass", hex: 0x4a5258, light: true }], ["window", 5.2, 1.3]] },
      inside(p, f) {
        f("citizen", 2, 6.4); f("citizen", 5, 7.6); f("brute", 4.6, 2); f("citizen", 8.2, 6.8);
        p("lift", 3.2, 4.1, 0, { solid: 0, w: 3.2, d: 0.6 }); p("car", 3.2, 4.1, 0, { lift: 1.5, hex: 0x3f6a8a, leaves: 0, bare: 1 }); p("workbench", 1.5, 0.56, 0); p("toolwall", 1.5, 0, 0, { w: 2.2 }); p("tires", 5.7, 0.7, 0.3); p("tires", 0.62, 8.1, 2, { n: 5 }); p("barrel", 0.5, 2, 0, { hex: 0x3f6a9a }); p("barrel", 0.5, 2.7, 0, { hex: 0xa8543c }); p("hoist", 5.4, 5, -0.2); p("toolbox", 4.7, 7, 0.4); p("spill", 3.2, 4.6, 0); p("spill", 2.2, 7.4, 0);
        p("picture", 0, 6.8, E, { art: "stopsign", w: 0.9, h: 0.45, frame: 0, y: 1.2 });
        p("rack", 7.4, 0.5, 0, { goods: "parts", sure: { motor: 1, disc: 2 } }); p("rack", 9.04, 2.1, -E, { goods: "parts" }); p("tires", 6.95, 3.5, 0, { n: 3, lean: 0 }); p("boxes", 8.9, 0.6, 0);
        p("desk", 7.6, 4.7, 0, { on: true }); p("office", 7.5, 5.5, P); p("files", 9.05, 4.5, 0, { loot: 0 }); p("seats", 6.9, 8.4, P, { n: 2, hex: 0xc89a38, solid: 1 }); p("picture", 6.4, 5.4, E, { art: "price", w: 0.8, h: 0.61, frame: 0, y: 1.3 }); p("ficus", 9, 8.6, 0);
      },
    });
    b.at(-29.8, 20.36).on({ part: 0 }, () => b.box("metal", 0x3a3e40, 0, 3.22, 0, 4.7, 0.96, 0.08).sign("garage", 0, 3.27, 0.05, 4.4, 0.86));
    put("car", -30.4, 23.6, 0.2, { hex: 0x9a6a50, hood: true, flat: true }); put("tires", -25.4, 21.4, 1); put("tires", -24.6, 21.2, 0.2, { n: 3 }); put("car", -27, 25.4, 1.3, { burnt: true, kind: "van" }); put("barrel", -32.6, 21.4, 0, { hex: 0x5a7a5a });

    // ---------- the flats ----------
    // Three storeys with a flat on either side of the stairs, the east ones a mirror of the west ones, and
    // store rooms below.
    const wide = 16.5, flat = (x) => wide - x, side = (p, m) => (n, x, z, t = 0, o) => p(n, m ? flat(x) : x, z, m ? -t : t, o), climb = (from, z, go) => ({ from, at: [7.57, z], go, run: 2.9 });
    const floorOf = (n, looks, h9, v, inside) => ({
      rooms: [
        { name: n > 1 ? "Площадка " + n + " этажа" : "Подъезд", r: [6.9, 0, 9.6, 9.1], floor: ["terrazzo", 0xb8b0a4], wall: ["plaster", 0x9ab4a0], skirt: 0 },
        ...looks.flatMap(([f1, w1, f2, w2, f3, w3, f4, w4], m) => {
          const name = "Квартира " + (n * 2 - 1 + m), q = (a, c, d, e) => (m ? [flat(d), c, flat(a), e] : [a, c, d, e]);
          return [{ name: name + ", комната", r: q(0, 3.8, 3.9, 9.1), floor: f1, wall: w1 }, { name: name + ", кухня", r: q(3.9, 3.8, 6.9, 9.1), floor: f2, wall: w2 }, { name: name + ", спальня", r: q(0, 0, 4.2, 3.8), floor: f3, wall: w3 }, { name: name + ", ванная", r: q(4.2, 0, 6.9, 3.8), floor: ["tile", f4], wall: ["tile", w4] }];
        }),
      ],
      h: { 0: [["window", 2.1, 1.4, v.a], ["high", 5.5, 0.8], ["window", 8.8, 0.9], ["high", 11, 0.8], ["window", 14.4, 1.4, v.b]], 3.8: [["door", 2.6, 1.15, { hex: 0xe8dcc4 }], ["door", 5.2, 1.1, { hex: 0xe8dcc4 }], ["door", flat(5.2), 1.1, { hex: 0xb8a890 }], ["door", flat(2.6), 1.15, { hex: 0xb8a890 }]], 9.1: h9 },
      v: { 0: [["window", 6.4, 1.5]], 3.9: [["arch", 5.9, 1.4]], 4.2: [], 6.9: [["door", 4.55, 1.1, v.w]], 9.6: [["door", 4.55, 1.1, v.e]], 12.3: [], 12.6: [["arch", 5.9, 1.4]], 16.5: [["window", 6.4, 1.5, v.c], ["window", 1.9, 1.2, v.d]] },
      inside,
    });
    const kitchen = (q, o = {}) => { q("counter", 6.5, 7.4, -E, { w: 1.7, sink: 0.2, hex: o.hex }); q("cupboard", 6.9, 7.4, -E, { w: 1.7, hex: o.hex }); q("stove", 6.48, 8.62, -E, { solid: 1 }); if (!o.bare) { q("fridge", 6.46, 6, -E, { hex: o.cold }); q("round", 4.75, 8, 0, { set: true, loot: o.set ? undefined : 0 }); q("chair", 4.7, 7.2, 0); q("chair", 4.8, 8.75, P); } };
    const bedroom = (q, o = {}) => { q("bed", 1.05, 1.25, 0, { hex: o.hex ?? 0xb8c8e0 }); q("nightstand", 2.15, 0.4, 0, { loot: o.night ? undefined : 0 }); q("wardrobe", 3.4, 0.46, 0, { top: o.top, hex: o.wood }); if (o.drawers) q("dresser", 0.42, 3.1, E, { solid: 1, hex: o.wood }); };
    const bathroom = (q, o = {}) => { q("bath", 5.6, 0.52, 0, { curtain: o.curtain }); q("toilet", 6.42, 1.9, -E); q("basin", 6.55, 2.9, -E); q("mirror", 6.9, 2.9, -E); if (o.washer) q("washer", 4.6, 2.2, E); };
    const BOARD = { board: true, broken: true };
    W.house({
      id: "flats", at: [-21.5, -31.6], high: 2.8, skin: ["plaster", 0xecd08c], trim: 0xf0ece0, base: ["rock", 0xa09890], map: "#c09a58", plinth: 0.5, post: ["plaster", 0xe0c480],
      roof: { type: "floors", floors: 2, bays: 7, balcony: (s, f, i) => s === "s" && (i === 1 || i === 5), gone: (s, f, i) => f === 1 && ((s === "s" && i > 5) || (s === "e" && i > 1)), crown: { type: "flat", deck: "gravel", wall: 0.5, top(q) { onRoof.mast(q, -4, 0); onRoof.mast(q, 2, 1.4); onRoof.vent(q, -1, -2); onRoof.dish(q, -6, 2.6, 0.4); onRoof.duct(q, 4, -2.6, 2); } } },
      stairs: [climb(0, 3.85, "n"), climb(1, 5.25, "s"), climb(-1, 5.25, "s")],
      ...floorOf(1, [
        [["herring", 0xd8b48c], ["damask", 0xd8b8a0], ["checker", 0xf0dcc8], ["tile", 0xe8e8d0], ["floor", 0xb89070], ["stripes", 0xa8b8c8], 0xb8ccd0, 0xc0dce0],
        [["floor", 0xa08468], ["damask", 0xa8b098], ["checker", 0xc8d0c0], ["plaster", 0xb8c8a8], ["floor", 0xa08468], ["stripes", 0xc8a8a0], 0xc8bca8, 0xd8d0b8],
      ], [["window", 1.95, 2, { flowers: [0xe88aa0, 0xf0e4c0], curtain: 0xc88a5a }], ["window", 5.4, 1.4, { curtain: 0xe8e0c8 }], ["door", 8.55, 1.35, { leaf: "metal", hex: 0x6a5244, canopy: 0x6a7a7c, light: true, sign: "house12", signW: 0.8, signH: 0.48, signY: 2.62 }], ["window", 11.1, 1.4, { board: true }], ["window", 14.55, 2, BOARD]],
      { a: { curtain: 0x7a8ab0 }, b: { broken: true }, c: { broken: true }, d: { board: true }, w: { hex: 0x7a4a34, lock: "bar" }, e: { hex: 0x4a5a6a } }, (p, f) => {
        const q = side(p, 0), r = side(p, 1);
        p("mailboxes", 9.6, 7, -E); p("mat", 8.6, 8.4, 0, { w: 1, d: 0.6, hex: 0x6a5a4a }); p("picture", 9.6, 2.4, -E, { art: "missing", w: 0.4, h: 0.54, frame: 0 }); p("mess", 8.8, 6, 0, { n: 3, r: 0.4 });
        // The first flat is still tidy, somebody nailed it up from outside.
        q("sofa", 0.62, 6.7, E, { hex: 0xa85a44, throw: true }); q("tv", 3.45, 7.5, -E); q("coffee", 1.95, 6.7, E); q("rug", 1.95, 6.7, E, { w: 2.4, d: 1.6 }); q("bookshelf", 1.05, 4.12, 0, { w: 1.3 }); q("floorlamp", 0.4, 8.6, 0); q("picture", 0, 4.9, E, { art: "family", w: 0.5 }); q("ficus", 3.4, 8.7, 0); q("hooks", 4.6, 3.8, 0);
        kitchen(q, { set: true }); q("picture", 3.9, 7.4, E, { art: "kitchen", w: 0.4, h: 0.5, frame: 0 }); bedroom(q, { top: true, drawers: true, night: true }); q("picture", 1.1, 0, 0, { art: "lake", w: 0.6, y: 1.6 }); bathroom(q, { curtain: 0xa8ccd0, washer: true });
        // Somebody hid in the second one.
        r("mattress", 0.9, 5.2, 0); r("lantern", 1.8, 5.6, 0, { lift: FLOOR }); r("bookpile", 2.1, 4.6, 0); r("overturned", 2.9, 7.8, 0.7); r("table", 1.1, 8, 0.2, { w: 1.4, d: 0.8, set: 0 }); r("mess", 2.3, 7, 0, { n: 12, r: 1.1 }); r("tag", 0, 4.8, E, { art: "tagStay", w: 1.5, h: 0.55, y: 1.2 }); r("boxes", 3.3, 8.7, 0.2);
        kitchen(r, { bare: true, hex: 0x8a8a7a }); r("mess", 5.1, 7, 0, { r: 0.7 }); r("overturned", 4.7, 8.4, 2); r("bed", 0.9, 1.3, 0, { hex: 0xb8a898, solid: 1 }); r("wardrobe", 3.4, 0.46, 0); r("mess", 2.7, 2.4, 0, { r: 0.7 }); bathroom(r);
        f("citizen", 8.8, 5.6); f("citizen", 2, 5.4); f("citizen", 13.6, 6.4); f("citizen", 11, 6.6); f("sprinter", 14.6, 2.6);
      }),
      above: [
        floorOf(2, [
          [["floor", 0xc09a78], ["stripes", 0xc8b8a8], ["checker", 0xd8e0d8], ["tile", 0xd8e4d8], ["floor", 0xb08a68], ["damask", 0xc0a8b0], 0xc8c0b0, 0xe0d8c8],
          [["herring", 0xc8a478], ["plank", 0xc0a088], ["checker", 0xf0e0c0], ["tile", 0xf0e0c8], ["floor", 0xb89070], ["plaster", 0x9ab0b8], 0xb8c8c0, 0xc8dcd0],
        ], [["window", 1.95, 2, { curtain: 0x8a9a7a }], ["window", 5.4, 1.4], ["window", 8.25, 1.2], ["window", 11.1, 1.4, { curtain: 0xd8b880 }], ["window", 14.55, 2, { curtain: 0x7a5a6a }]],
        { a: { curtain: 0xb88a7a }, b: { curtain: 0x5a7a8a }, w: { hex: 0x5a6a4a }, e: { hex: 0x6a3a30, lock: "bar" } }, (p, f) => {
          const q = side(p, 0), r = side(p, 1);
          p("picture", 9.6, 6.6, -E, { art: "missing", w: 0.4, h: 0.54, frame: 0 }); p("boots", 8.7, 0.4, 0); p("ficus", 9.2, 8.6, 0);
          // An old lady with a piano.
          q("piano", 0.42, 6.6, E, { solid: 1 }); q("stool", 1.15, 6.6, 0, { pad: 0x8a3c34 }); q("armchair", 2.9, 7.6, -E - 0.3, { hex: 0x7a6a8a }); q("rug", 2, 6.6, E, { w: 2.2, d: 1.6 }); q("bookshelf", 1.05, 4.12, 0, { w: 1.4 }); q("dresser", 1.6, 8.7, P, { solid: 1 }); q("picture", 0, 4.9, E, { art: "still", w: 0.6 }); q("floorlamp", 3.5, 8.7, 0);
          kitchen(q, { hex: 0x9a8a6a, cold: 0xc8d8d0 }); bedroom(q, { hex: 0xd8b0b8, wood: 0x7a5236, top: true }); q("picture", 1.1, 0, 0, { art: "family", w: 0.5, y: 1.6 }); bathroom(q, { curtain: 0xd8b8a0 });
          // The hunter's flat behind boards.
          r("sofa", 0.62, 6.6, E, { hex: 0x5f6a4a }); r("coffee", 1.95, 6.6, E); r("rug", 1.95, 6.6, E, { w: 2.2, d: 1.5 }); r("lockers", 1.1, 4.15, 0, { n: 3, hex: 0x4e5a48, title: "Оружейный шкаф", loot: "police" }); r("picture", 0, 6.6, E, { art: "lake", w: 0.7 }); r("crates", 3.2, 8.4, 0.2); r("tv", 3.45, 4.7, -E, { loot: 0 }); r("ficus", 0.5, 8.6, 0);
          kitchen(r, { hex: 0x6a7f6a, set: true }); bedroom(r, { hex: 0x8a9a78, wood: 0x6a4a34, night: true, drawers: true }); bathroom(r, { washer: true });
          f("citizen", 8.9, 7.2); f("citizen", 2.4, 5.2); f("sprinter", 5, 6.4); f("citizen", 2.6, 2.6); f("citizen", 14, 7.6); f("cop", 11.4, 6.6); f("citizen", 13.6, 2.4);
        }),
        floorOf(3, [
          [["floor", 0xa88460], ["plaster", 0xb0a890], ["checker", 0xc8c0b0], ["plaster", 0xa8b098], ["floor", 0xa07c5c], ["stripes", 0x98a8a0], 0xb0b0a8, 0xc0c8c0],
          [["floor", 0x8a7258], ["plaster", 0x9a9488], ["concrete", 0xa8a098], ["plaster", 0x9a9a88], ["floor", 0x8a7258], ["plaster", 0xa89a90], 0xa8a498, 0xb8b4a8],
        ], [["window", 1.95, 2, { curtain: 0x5a6a7a }], ["window", 5.4, 1.4, { board: true }], ["window", 8.25, 1.2, { broken: true }], ["window", 11.1, 1.4, BOARD], ["window", 14.55, 2, { broken: true }]],
        { b: BOARD, c: { broken: true }, d: { broken: true }, w: { hex: 0x4a4a52, lock: "bar" }, e: { hex: 0x7a6a5a } }, (p, f) => {
          const q = side(p, 0), r = side(p, 1);
          p("tag", 9.6, 6.4, -E, { art: "tagExit", w: 1.5, h: 0.55, y: 1.2 }); p("mess", 8.9, 1.6, 0, { r: 0.4, n: 4 }); p("ladder", 9.3, 8.7, P, { h: 2.4 });
          // A radio amateur kept his stock here.
          q("desk", 1, 4.3, 0, { on: true, lamp: true }); q("office", 1, 5.1, P); q("workbench", 0.55, 7.4, E, { loot: "parts" }); q("toolwall", 0, 7.4, E, { w: 1.8 }); q("rack", 3.5, 8, -E, { w: 1.6, goods: "parts", sure: { battery: 1 } }); q("boxes", 1.4, 8.7, 0.1); q("drafts", 2.9, 3.8, 0);
          kitchen(q, { hex: 0x8a7a6a }); bedroom(q, { hex: 0x9aa0b0, drawers: true }); bathroom(q);
          // Half of the last flat fell down with the wall.
          r("rubble", 1.3, 7.6, 0.4, { k: 1 }); r("mess", 2.2, 5.4, 0, { n: 10, r: 1 }); r("mattress", 2.9, 8.2, 0.3); r("overturned", 1, 5, 1); r("tag", 3.9, 4.6, -E, { art: "tagAlive", w: 1, h: 0.42, y: 1.1 });
          kitchen(r, { bare: true, hex: 0x7a766a }); r("mess", 5, 7.4, 0, { r: 0.6 }); r("bed", 0.95, 1.25, 0, { hex: 0x8a8478 }); r("wardrobe", 3.4, 0.46, 0); r("mess", 2.4, 2.6, 0, { r: 0.7 }); bathroom(r);
          f("citizen", 8.9, 6.6); f("brute", 2.2, 6.2); f("citizen", 5, 5.4); f("citizen", 14.2, 5.4); f("sprinter", 11.2, 6); f("citizen", 13.8, 2.4);
        }),
      ],
      below: {
        rooms: [
          { name: "Подвал", r: [0, 3.7, 16.5, 5.2], floor: ["concrete", 0x9a948a], wall: ["concrete", 0xa8a49a], skirt: 0 },
          { name: "Лестница в подвал", r: [6.9, 5.2, 9.6, 9.1], floor: ["concrete", 0x9a948a], wall: ["concrete", 0xa8a49a], skirt: 0 },
          { name: "Кладовая 1", r: [0, 0, 3.4, 3.7], floor: ["concrete", 0x8a847a], wall: ["brick", 0xb8a89c], skirt: 0 },
          { name: "Кладовая 2", r: [3.4, 0, 6.8, 3.7], floor: ["concrete", 0x8a847a], wall: ["brick", 0xb8a89c], skirt: 0 },
          { name: "Кладовая 3", r: [6.8, 0, 10.2, 3.7], floor: ["concrete", 0x8a847a], wall: ["brick", 0xb8a89c], skirt: 0 },
          { name: "Котельная", r: [10.2, 0, 16.5, 3.7], floor: ["concrete", 0x86827a], wall: ["brick", 0xa89890], skirt: 0 },
          { name: "Прачечная", r: [0, 5.2, 6.9, 9.1], floor: ["tile", 0xa8b0a8], wall: ["tile", 0xb8c4bc], skirt: 0 },
          { name: "Бункер", r: [9.6, 5.2, 16.5, 9.1], floor: ["metal", 0x8a9290], wall: ["concrete", 0xa8b0a4], skirt: 0 },
        ],
        h: { 0: [], 3.7: [["door", 1.7, 1.1, { leaf: "plank", hex: 0xb89474 }], ["door", 5.1, 1.1, { leaf: "plank", hex: 0xa88464, lock: "bar" }], ["door", 8.9, 1.1, { leaf: "plank", hex: 0xb89474 }], ["door", 12.4, 1.2, { leaf: "metal", hex: 0x6a7276 }]], 5.2: [["door", 3.6, 1.2, { leaf: "metal", hex: 0x7a8a8c }], ["arch", 8.25, 2.3], ["door", 12.8, 1.2, { leaf: "metal", hex: 0x4a5a4a, lock: "saw" }]], 9.1: [] },
        v: { 0: [], 3.4: [], 6.8: [], 6.9: [], 9.6: [], 10.2: [], 16.5: [] },
        inside(p, f) {
          p("shelf", 0, 1.8, E, { w: 2, goods: "jars" }); p("boxes", 0.7, 0.6, 0.2); p("bike", 2.7, 1, 0.1, { hex: 0xb8503c, solid: 1 }); p("cask", 1.8, 0.6, 0); p("sacks", 0.8, 3, 0, { n: 2 });
          p("rack", 5.1, 0.5, 0, { goods: "jars", w: 2.6 }); p("crates", 6.2, 2, 0.1); p("tires", 4, 2.6, 0.3); p("lantern", 4.4, 1.6, 0, { lift: FLOOR });
          p("boxes", 7.5, 0.6, 0.1); p("mattress", 9.5, 1.3, 0); p("mess", 8.4, 2, 0, { r: 0.7 }); p("sacks", 7.5, 2.8, 0, { n: 3 });
          p("stove", 11.2, 0.5, 0); for (const x of [12.8, 14.2]) p("barrel", x, 0.5, 0, { hex: x > 13 ? 0xa8543c : 0x5a7a5a }); p("workbench", 15.9, 2, -E); p("toolwall", 16.5, 2, -E, { w: 1.8 }); p("toolbox", 14.6, 3.2, 0.3); p("woodpile", 13.4, 3.1, 0, { solid: 0 });
          for (const x of [0.5, 1.3, 2.1]) p("washer", x, 8.6, P, { solid: 1 }); p("washer", 0.42, 6.4, E); p("basin", 6.5, 6.2, -E); p("boxes", 5.4, 8.5, 0.2); p("crates", 6.2, 7.7, 0); p("bench", 3.6, 8.4, P, { solid: 1 }); p("bucket", 4.6, 6.4, 0);
          p("mess", 4.4, 4.5, 0, { r: 0.5, n: 4 }); p("bike", 9.1, 8.3, 0.2, { hex: 0x4a7aa0, solid: 1 }); p("tag", 0, 4.4, E, { art: "tagStay", w: 1.1, h: 0.4, y: 1.2 });
          // The bunker: food for years.
          p("rack", 10.1, 7.2, E, { w: 3.4, goods: "tins" }); p("rack", 14.95, 5.68, 0, { w: 2.8 }); p("bunk", 16, 7.3, 0, { solid: 1 }); p("table", 13.4, 8.3, 0, { w: 1.3, d: 0.7, set: 0, loot: "army" }); p("aid", 11.9, 8.4, 0); p("chair", 14.4, 8.2, -E); p("lantern", 13.9, 8.4, 0, { lift: 0.79 });
          for (const [x, z, k, hex] of [[3, 4.4, 0.35, 0xffd8a0], [8.4, 4.4, 0.1, 0xffe4b8], [13.4, 4.4, 0.5, 0xffd8a0], [3.4, 7.2, 0.2, 0xe0f0ff], [13.4, 1.6, 0.4, 0xff9a50], [13.2, 7.2, 0, 0xffe0a8], [1.7, 1.8, 0.3, 0xffd8a0], [5, 1.8, 0, 0xffc880]]) W.lamp(-21.5 + x, 2.1, -31.6 + z, hex, 15, 8, k);
          f("citizen", 2.4, 4.4); f("brute", 12, 4.5); f("citizen", 15, 4.4); f("sprinter", 8.6, 2.6); f("citizen", 2, 7); f("citizen", 5, 6.6); f("citizen", 13.2, 1.8); f("citizen", 1.6, 2.4);
        },
      },
    });
    b.at(-6, -21.6).on({}, () => YARD.rubble[3](b, { k: 1.3 })); W.solids.push({ x: -6, z: -21.6, hw: 1, hd: 0.8, turn: 0 });
    for (const [x0, x1] of [[-21, -14.8], [-11.6, -6.6]]) W.hedge(x0, -21, x1, -21, { h: 0.6, w: 0.45 });
    put("bench", -16.4, -21.7, 0, { solid: 1 }); put("bench", -10.2, -21.7, 0); put("planter", -14.9, -20.2, 0, { w: 1.1 }); put("planter", -11.5, -20.2, 0, { w: 1.1 });
    put("car", -17.6, -19.2, E + 0.05, { hex: 0x55735c, roof: true, open: true }); put("car", -9.4, -18.2, -E, { hex: 0x8a8f92, flat: true }); put("dumpster", -7.8, -15.4, P); put("dumpster", -10, -15.4, P, { hex: 0x4a6a78 }); put("trash", -11.8, -15.3); put("laundry", -26.4, -21.6, 0.5);
    W.tree(-23.4, -23.6, { k: 1.3, tone: "gold" }); W.tree(-19, -15.8, { k: 1.05, tone: "red" }); W.tree(-14, -15.7, { k: 1, tone: "olive" });
    // The playground.
    paint.blob(2, -28.6, -26.4, 5, 0.9); put("slide", -31.2, -24.8, 0.4); put("swing", -27, -28.6, 0.15); put("carousel", -27.8, -24.6); put("sandbox", -31, -29.4, 0.1); put("bench", -24.2, -27.4, -E); b.at(-23.8, -25).mark("hopscotch", 0xffffff, 0, 0, 1, 3, 0.2, 0.85, 0.012);
    fence(-33.4, -32, -23.4, -32, "picket"); fence(-33.4, -22, -33.4, -32, "picket"); W.bush(-24, -30.6); W.bush(-32.8, -22.6, { tone: "gold" });

    // ---------- behind the police ----------
    fence(3.6, -25.4, 20, -25.4, "mesh", { wire: true }); fence(20, -25.4, 20, -14.6, "mesh", { wire: true }); fence(3.6, -25.4, 3.6, -23, "mesh", { wire: true }); fence(3.6, -17.4, 3.6, -14.8, "mesh", { wire: true }); W.openings.push({ x: 3.6, z: -20.2, along: false });
    put("gatebar", 3.7, -22.4, -E, { up: 1.1 }); put("car", 9.6, -16.6, 0, { hex: 0xe4e8ea, bar: 0x2a5ad8, side: "copcar", lit: true }); put("car", 12.6, -16.7, 0.03, { hex: 0xe4e8ea, bar: 0x2a5ad8, side: "copcar", flat: true }); put("car", 16.6, -21.6, 0.5, { kind: "van", hex: 0x4a5a6a, bar: 0x2a5ad8 }); put("barrel", 19.2, -24.6, 0); put("crates", 18.2, -24.6, 0.1); put("booth", 5.6, -24, E); put("generator", 9.4, -24, E); put("cone", 7, -19); put("cone", 8, -21.4);

    paint.area(0, 5, -33, 18.8, -26.6);
    for (const [x, z, w, d] of [[11.9, -32.6, 13, 0.09], [11.9, -27, 13, 0.09], [5.4, -29.8, 0.09, 5.6], [18.4, -29.8, 0.09, 5.6], [11.9, -29.8, 0.09, 5.6], [8, -29.8, 0.09, 2.2], [15.8, -29.8, 0.09, 2.2], [6.7, -28.7, 2.6, 0.09], [6.7, -30.9, 2.6, 0.09], [17.1, -28.7, 2.6, 0.09], [17.1, -30.9, 2.6, 0.09]]) b.at(x, z).mark("stripe", 0xf0e8d8, 0, 0, w, d, 0, 0.75, 0.011);
    b.at(11.9, -29.8); for (let i = 0; i < 14; i++) { const a = (i * P) / 7; b.mark("stripe", 0xf0e8d8, Math.sin(a) * 1.1, Math.cos(a) * 1.1, 0.5, 0.09, a, 0.75, 0.011); }
    put("hoop", 5.2, -29.8, E); put("hoop", 18.6, -29.8, -E); put("bench", 9, -26, P); put("bench", 14.6, -26, P); put("ball", 13.4, -28.4); put("ball", 7, -26.4, 1, { hex: 0xe8e0d0 }); put("bike", 17, -25.9, 1.4, { hex: 0x4a7aa0, down: true }); fence(4.4, -33.6, 19.4, -33.6, "mesh");
    W.tree(20.6, -32, { tone: "olive", k: 1.2 }); W.bush(4.2, -26.6, { tone: "gold" }); W.bush(19.6, -26.8, { tone: "olive" });

    // ---------- the garages ----------
    W.house({
      id: "boxes", at: [22.5, -27.4], high: 2.8, skin: ["brick", 0xd8b8a8], trim: 0x6a5a50, base: ["concrete", 0xa8a49c], map: "#8a6a5a", post: ["brick", 0xc8a898],
      roof: { type: "flat", deck: "metal", deckHex: 0x4a4c4e, wall: 0.2, top(q) { for (const x of [-3.6, 0, 3.6]) onRoof.vent(q, x, -1.6); q.mark("moss", 0xffffff, 2, 1, 2.6, 2.6, 0, 0.8, 0.02).mark("leavesA", 0xffffff, -2, 1, 2.6, 2.6, 0, 0.95, 0.02); } },
      rooms: [0, 1, 2].map((i) => ({ name: "Гараж " + (i + 7), r: [i * 3.7, 0, i * 3.7 + 3.7, 6], floor: ["concrete", [0xb8b0a4, 0xa8a49c, 0xb0a898][i]], wall: ["brick", [0xc8b8ac, 0xb8b0a8, 0xc8b098][i]], skirt: 0 })),
      h: { 0: [["high", 5.55, 1]], 6: [0, 1, 2].map((i) => ["gate", 1.85 + i * 3.7, 2.7, { hex: [0x5a7a5e, 0x4a6a8a, 0x9a5a40][i], swing: 1.75, top: 2.3, lock: [null, "bar", "saw"][i] }]) },
      v: { 0: [], 3.7: [], 7.4: [], 11.1: [["high", 3, 1]] },
      inside(p, f) {
        p("car", 1.3, 2.75, 0, { hex: 0xc8a868, flat: true, bare: 1, leaves: 0 }); p("shelf", 3.7, 2.6, -E, { w: 1.8, goods: "jars" }); p("tires", 3.2, 0.6, 0);
        p("moto", 4.9, 2.8, 0.15); p("workbench", 6.1, 0.55, 0, { loot: "parts", sure: { battery: 1 } }); p("drafts", 3.7, 1.8, E); p("barrel", 7, 2.4, 0); p("toolbox", 5.6, 3.6, 0.7); p("tires", 6.9, 4.6, 0, { n: 3 }); p("spill", 5, 3.2, 0);
        // Somebody turned the last one into a pantry.
        p("rack", 9.25, 0.5, 0, { goods: "jars", w: 3.2 }); p("rack", 7.88, 3, E, { goods: "tins", w: 3 }); p("cask", 10.7, 2.2, 0); p("cask", 10.7, 3, 0.4); p("sacks", 10.4, 4.2, 0); p("lantern", 9.4, 2.4, 0, { lift: FLOOR }); W.lamp(22.5 + 9.3, 2, -27.4 + 2.6, 0xffd090, 14, 7);
        f("citizen", 2.8, 4.4); f("citizen", 5.4, 4.4); f("citizen", 6.4, 2.6);
      },
    });
    b.at(24.35, -21.24).sign("library", 0, 2.36, 0, 1.7, 0.33);
    put("tires", 21.6, -20.6, 0.3); put("car", 30.6, -17.4, E + 0.2, { burnt: true }); put("woodpile", 33, -23.4, -E); put("barrel", 21.4, -19.4, 0, { hex: 0x5a7a5a }); W.tree(21.2, -29.4, { kind: "bare", k: 1.4 });

    // ---------- the bus ----------
    const YELLOW = 0xe0b030;
    W.house({
      id: "bus", at: [7.4, 4.85], high: 2.45, skin: ["*plain", YELLOW], trim: 0x2a2e30, base: ["plain", 0x2a2c2e], map: "#d8a83c", metal: true, plinth: 0.34, post: ["*plain", YELLOW, 0.27],
      roof: { draw(q, w, d) { q.soft("*plain", 0xf0ead8, 0, 2.42, 0, w * 2 + 0.3, 0.26, d * 2 + 0.26, 0.1).box("*metal", 0xd8d4c8, -2.4, 2.66, 0, 1, 0.09, 0.9).box("*metal", 0xd8d4c8, 2.2, 2.66, 0, 1, 0.09, 0.9).mark("leavesA", 0xffffff, 0, 0, 2.2, 2.2, 1, 0.95, 2.69).mark("leavesB", 0xffffff, -4, 0, 1.8, 1.8, 2, 0.95, 2.69); return 2.7; } },
      rooms: [{ name: "Автобус № 7", r: [0, 0, 10.4, 2.5], floor: ["metal", 0x6a7070], wall: ["*plain", 0xe8e2d0], skirt: 0 }],
      h: { 0: [1.3, 3.1, 4.9, 6.7, 8.5].map((x, i) => ["window", x, 1.5, { sill: 1.05, top: 2.02, bars: 1, broken: i === 3 }]), 2.5: [["window", 1.3, 1.5, { sill: 1.05, top: 2.02, bars: 1 }], ["window", 3, 1.3, { sill: 1.05, top: 2.02, bars: 1 }], ["arch", 5, 1.3, { top: 2.1 }], ["window", 6.9, 1.5, { sill: 1.05, top: 2.02, bars: 1 }], ["arch", 9.1, 1.25, { top: 2.1 }]] },
      v: { 0: [["window", 1.25, 1.8, { sill: 1.1, top: 2.02, bars: 1 }]], 10.4: [["window", 1.25, 2.1, { sill: 0.95, top: 2.1, bars: 2 }]] },
      inside(p) { for (let i = 0; i < 7; i++) p("busseat", 1.65 + i * 0.98, 0.62, E, { hex: i % 2 ? 0x8a4a3c : 0x3f6a8a }); p("busseat", 0.5, 0.62, E); p("busseat", 0.5, 1.5, E); p("buscab", 9.5, 0.74, E); for (const x of [4.2, 5.8, 8.3]) p("buspole", x, 2.2, 0); p("mess", 3, 1.8, 0, { n: 4, r: 0.5 }); },
    });
    b.at(12.6, 6.1);
    for (const s of [-1, 1]) for (const x of [-3.4, 3.1]) b.frame(x, 0, s * 1.36, 0, E, 0, () => { wheel(b, 0, 0.44, 0, 0.44, 0.26, 0xb0b4b2); });
    for (const s of [-1, 1]) b.soft("!plain", 0xf0e8c0, 5.36, 0.55, s * 0.92, 0.06, 0.2, 0.34, 0.02).soft("*plain", 0x9c1c16, -5.36, 0.6, s * 1, 0.06, 0.34, 0.2, 0.02).rod("*metal", DARK, 5.3, 2.1, s * 1.3, 5.6, 1.9, s * 1.56, 0.018, 5).box("*metal", DARK, 5.62, 1.5, s * 1.58, 0.05, 0.42, 0.22);
    b.box("*metal", 0x3a3e40, 5.4, 0.26, 0, 0.14, 0.26, 2.7).box("*metal", 0x3a3e40, -5.4, 0.26, 0, 0.14, 0.26, 2.7).sign("tickets", 5.36, 2.12, 0, 1.5, 0.306, E).sign("tickets", -1.9, 0.6, 1.4, 1.7, 0.347).sign("plateA", 5.48, 0.32, 0, 0.5, undefined, E);
    put("stop", 11.6, 9, P); put("busstop", 8.6, 8.2, 0); put("bin", 14.2, 8.4);

    // ---------- the brick house ----------
    paint.area(1, 27.4, 22, 29, 30); paint.road(1, [[28.2, 24.6], [22, 24.6], [21.4, 18], [21.4, 9]], 1.5, 0.2);
    W.house({
      id: "villa", at: [23.6, 13.4], high: 2.7, skin: ["brick", 0xf0c8b0], trim: WHITE, base: ["rock", 0xb8b0a8], map: "#a8684c",
      roof: { type: "hip", mat: ["claytile", 0xa85a44], rise: 2.7, over: 0.5, chimneys: [[1.2, 3.5, 0.7, 3]] },
      rooms: [
        { name: "Гостиная", r: [0, 3.7, 9, 8.6], floor: ["herring", 0xd8b890], wall: ["stripes", 0xd8c8b0] },
        { name: "Спальня", r: [0, 0, 3.9, 3.7], floor: ["floor", 0xc8a080], wall: ["damask", 0xb8c8b8] },
        { name: "Мастерская инженера", r: [3.9, 0, 6.7, 3.7], floor: ["floor", 0xb09070], wall: ["plank", 0xb89878] },
        { name: "Кладовка", r: [6.7, 0, 9, 3.7], floor: ["floor", 0xb09070], wall: ["plank", 0xc8b498] },
      ],
      stairs: [{ from: -1, at: [8.28, 0.3], go: "s", run: 2.65, look: "grain", hex: 0xa88058 }],
      below: {
        rooms: [
          { name: "Подвал инженера", r: [3.9, -1.4, 9, 3.7], floor: ["concrete", 0xa8a298], wall: ["rock", 0xc0b8ac], skirt: 0 },
          { name: "Склад инженера", r: [0, -1.4, 3.9, 3.7], floor: ["concrete", 0x9a958c], wall: ["brick", 0xb8a898], skirt: 0 },
        ],
        h: { "-1.4": [], 3.7: [] }, v: { 0: [], 3.9: [["door", 1.4, 1.15, { leaf: "metal", hex: 0x5a6a70, lock: "bar" }]], 9: [] },
        inside(p, f) {
          p("workbench", 5.6, 3.25, P, { loot: "parts" }); p("toolwall", 5.6, -1.4, 0, { w: 2 }); p("desk", 5.5, -0.95, 0, { lamp: true, on: true }); p("office", 5.4, -0.1, P); p("drafts", 3.9, -0.2, E); p("barrel", 6.9, -1, 0, { hex: 0x5a7a5a }); p("shelf", 3.9, 2.8, E, { w: 1.3, goods: "jars" }); p("bucket", 7.2, 3.2, 0);
          p("rack", 0.5, 1.2, E, { goods: "parts", w: 3.2, sure: { motor: 1 } }); p("rack", 2.4, -0.9, 0, { goods: "parts", w: 2.2 }); p("crates", 3.2, 3, 0.1); p("tires", 0.7, 3.2, 0.2); p("safe", 1.7, 3.3, P);
          W.lamp(23.6 + 6, 2, 13.4 + 1, 0xffd8a0, 16, 8); W.lamp(23.6 + 1.9, 2, 13.4 + 1, 0xffd8a0, 13, 7, 0.3); f("citizen", 5, 1.4); f("sprinter", 2, 1.4);
        },
      },
      h: {
        0: [["window", 2, 1.4, { curtain: 0x8a9a7a }], ["window", 5.3, 1.3], ["high", 7.4, 0.7]],
        3.7: [["door", 3.1, 1.15, { hex: 0xe8dcc4 }], ["door", 5.3, 1.2, { hex: 0xe8dcc4 }], ["door", 7.5, 1.15, { hex: 0xe8dcc4 }]],
        8.6: [["window", 2, 1.8, { shutter: 0x4a6a7a, flowers: [0xe88aa0, 0xf0e4c0, 0xd86a50] }], ["door", 4.6, 1.3, { hex: 0x3f6a5a, light: true, canopy: 0x8a5a48, lock: "bar" }], ["window", 7.2, 1.6, { shutter: 0x4a6a7a, flowers: [0xf0d070, 0xe88aa0] }]],
      },
      v: { 0: [["window", 6.2, 1.5, { shutter: 0x4a6a7a }]], 3.9: [], 6.7: [], 9: [["window", 6.4, 1.6, { shutter: 0x4a6a7a }]] },
      inside(p, f) {
        f("citizen", 3.6, 5.6); f("citizen", 5.6, 7.9); f("citizen", 1.6, 2.8); f("sprinter", 5.4, 2.6);
        p("fireplace", 1.35, 4.1, 0); p("sofa", 0.65, 6.9, E, { hex: 0x5a7a8a, throw: true }); p("coffee", 2.1, 6.9, E); p("rug", 1.9, 6.8, E, { w: 2.6, d: 1.9 }); p("armchair", 2.4, 8, P - 0.3, { hex: 0x9a6a44, solid: 1 });
        p("counter", 8.55, 5.4, -E, { w: 1.7, sink: -0.2 }); p("cupboard", 9, 5.1, -E, { w: 1 }); p("stove", 8.5, 7.9, -E); p("fridge", 8.5, 4.25, -E); p("table", 6.7, 6.7, 0, { w: 1.4, cloth: "plaid", loot: 0 }); for (const [x, z, t] of [[6.4, 6, 0], [7, 6, 0.1], [6.5, 7.4, P], [7.1, 7.45, P + 0.4]]) p("chair", x, z, t, { pad: 0x5a7a8a });
        p("picture", 4.2, 3.7, 0, { art: "clock", w: 0.4, h: 0.4, y: 1.7, frame: 0 }); p("picture", 6.5, 3.7, 0, { art: "lake", w: 0.7 }); p("boots", 5.5, 8.3, P); p("hooks", 5.7, 8.6, P);
        p("bed", 1.1, 1.25, 0, { hex: 0xd8c8a8 }); p("nightstand", 2.2, 0.4, 0); p("wardrobe", 3.5, 1.7, -E); p("picture", 1.1, 0, 0, { art: "family", w: 0.5, y: 1.6 });
        p("desk", 5.3, 0.6, 0, { lamp: true, on: true }); p("office", 5.2, 1.4, P); p("drafts", 6.7, 2.4, -E); p("bookshelf", 4.18, 2.4, E, { w: 1.2, goods: ["books", "folders", "parts", "books", "folders"] }); p("bookpile", 6.2, 3, 0);
        p("shelf", 6.7, 1.7, E, { w: 1.9, goods: "jars" }); p("sacks", 7.1, 0.5, E, { n: 2, solid: 0 }); p("bucket", 7, 2.4, 0);
      },
    });
    for (const [x1, z1, x2, z2] of [[22.6, 23.2, 22.6, 32.6], [33.2, 12.6, 33.2, 32.6], [22.6, 12.6, 33.2, 12.6], [22.6, 12.6, 22.6, 22.2], [22.6, 32.6, 33.2, 32.6]]) if (!(x1 === 22.6 && z1 === 23.2)) fence(x1, z1, x2, z2, "brick"); else { fence(22.6, 26.2, 22.6, 32.6, "brick"); }
    W.openings.push({ x: 22.6, z: 24.4, along: false }); put("mailbox", 22.1, 26.6, -E); put("car", 31.4, 26.8, 0.04, { hex: 0x3f5a78, kind: "sedan" }); W.tree(25.4, 29.4, { k: 1.25, tone: "red" }); W.bush(24, 23.4, { flowers: 0xe8a0b0 }); W.bush(32.3, 23.2, { flowers: 0xf0e0c0 }); put("picnic", 29.4, 29.8, 0.2); put("woodpile", 32.5, 20.4, -E, { solid: 1 }); W.hedge(24, 22.75, 27, 22.75, { h: 0.5, w: 0.4 }); put("bike", 30.6, 23, E - 0.1, { hex: 0xd8a030 });

    // ---------- the park ----------
    paint.road(1, [[12.4, 9.6], [12.4, 32]], 2.2, 0.2); paint.road(1, [[2.4, 19], [21, 19]], 2, 0.2); paint.disc(1, 12.4, 19, 4.6);
    paint.road(2, [[4.4, 30], [7, 26], [12.4, 27.4], [18, 25.4], [20.6, 21]], 1.1, 0.7);
    put("fountain", 12.4, 19, 0); for (const [x, z, t] of [[8.7, 17, 0.9], [16.1, 17, -0.9], [8.7, 21.2, 2.3], [16.1, 21.2, -2.3]]) put("bench", x, z, t); put("statue", 12.4, 28.6, 0); W.hedge(10, 29.9, 14.8, 29.9, { h: 0.7, w: 0.5 });
    fence(3.4, 10.4, 11, 10.4, "iron"); fence(13.8, 10.4, 21, 10.4, "iron"); fence(3.4, 10.4, 3.4, 17.8, "iron"); fence(3.4, 20.2, 3.4, 33, "iron"); W.openings.push({ x: 12.4, z: 10.4, along: true }, { x: 3.4, z: 19, along: false });
    for (const [x, z, o] of [[5.6, 13, { tone: "gold", k: 1.35 }], [9.4, 13.2, { tone: "red", k: 1.15 }], [16.4, 13.4, { tone: "gold", k: 1.25 }], [19.6, 14.6, { tone: "olive", k: 1.3 }], [5.4, 23.2, { tone: "red", k: 1.35 }], [18.6, 29, { tone: "gold", k: 1.4 }], [8, 31.4, { tone: "olive", k: 1.2 }], [15.6, 31.8, { kind: "birch" }], [17.2, 31, { kind: "birch" }], [19.8, 24.2, { kind: "bare", k: 1.2 }]]) W.tree(x, z, o);
    for (const [x, z] of [[6.8, 14.4], [17.6, 15.4], [10.2, 24.6], [5.8, 27.6], [19.4, 27]]) put("heap", x, z); put("chess", 7.2, 24.6, 0.3); put("chess", 17.6, 22.6, -0.4); for (const [x, z] of [[10.7, 12], [14.1, 12], [10.7, 25.6], [14.1, 25.6]]) put("planter", x, z, E, { w: 1.4 });
    W.pavilion(7, 28.8, 0x7a9a8a); put("bench", 7, 27.7, 0, { lift: 0.14 });

    // ---------- cars and people who left ----------
    put("car", -2.9, 2, 0.45, { hex: 0x3f5a78, hood: true, flat: true }); put("car", -0.6, 5.7, 2.25, { hex: 0xc89a48, kind: "hatch", open: true }); b.at(-1.6, 3.9).mark("shards", 0xffffff, 0, 0, 1.8, 1.8, 0, 1).mark("shards", 0xffffff, 0.8, 0.8, 1.2, 1.2, 2, 1);
    put("car", 7.6, 2.1, -E + 0.32, { burnt: true }); put("car", -12.6, 5.9, E + 0.1, { hex: 0x9a6a50, kind: "sedan", open: true }); put("car", -16.6, 1.8, -E, { kind: "van", hex: 0xe4e0d4 }); put("car", 16.4, 1.75, -E - 0.04, { hex: 0x55735c }); put("car", 22.4, 5.7, E - 0.25, { hex: 0xb0b4b0, kind: "hatch", flat: true, bare: -1 });
    put("car", -3.7, 27, 0.06, { hex: 0x8a5a4a, roof: true, open: true }); put("car", 0, 14.2, P, { hex: 0xd8cfba, kind: "pickup", flat: true }); put("car", -0.4, -26.4, 2.7, { kind: "van", hex: 0xf0f0ea, side: "ambulance", bar: 0x2a5ad8, lit: true }); put("car", -3.6, -11, 0.1, { hex: 0x7f9aa6 }); put("car", -0.2, -9.4, P + 0.3, { burnt: true, kind: "hatch" });
    // West: a checkpoint with a fire. East: furniture across the street.
    fence(-25.4, 0.6, -25.4, 2.7, "jersey"); fence(-25.4, 5, -25.4, 9.2, "jersey"); fence(-26.9, 0.4, -29.1, 0.4, "sand"); fence(-26.6, 7.2, -30, 7.2, "sand"); put("barrier", -24.6, 3.8, E, { lamp: true, solid: 1 }); put("post", -24.4, 0.2, E, { art: "stopsign", w: 1.2 }); put("tower", -31.6, 1.4, E); put("crates", -28.4, 1.2, 0.2); put("fieldbed", -30.6, 5.6, E); put("seat", -28.8, 5.8, 1); put("seat", -27, 4.6, -2.4);
    b.at(-28, 4.5).shade(0.6, 0.6).lathe("*metal", 0x7a4a38, [[0.29, 0], [0.29, 0.86], [0.26, 0.86], [0.26, 0.7], [0, 0.7]], 0, 0, 0, 12); W.solids.push({ x: -28, z: 4.5, hw: 0.28, hd: 0.28, turn: 0 }); b.at(-28, 4.5); W.fire(b, 0, 0.85, -0.05); b.at(-28, 4.5).mark("soot", 0xffffff, 0, 0, 2.2, 2.2, 0, 0.8);
    put("barricade", 27.6, 2.4, -E); put("barricade", 27.8, 6.6, -E + 0.2); put("tires", 26.8, 4.7, 0.4); put("rubble", 29.4, 0.9, 0.4); put("car", 30.8, 5.4, 0.5, { burnt: true });

    // ---------- street furniture ----------
    for (const [x, z, t, o] of [[-28, 8.3, P, {}], [-13.6, 8.3, P, { basket: true }], [6, 8.3, P, { basket: true }], [18.3, 8.3, P, {}], [30.6, 8.3, P, { off: true }], [-5.6, -13, E, {}], [-5.6, -28, E, { off: true }], [1.7, 26, -E, {}], [-5.6, 15.6, E, { off: true }], [1.7, -6.4, -E, {}]]) put("lamp", x, z, t, o);
    for (const [x, z, t, on] of [[-5.7, 8.2, 0, 1], [1.7, 8.2, E, 1], [1.7, -0.2, P, 1], [-5.7, -0.2, -E, 1]]) put("traffic", x, z, t, { on });
    for (const [x, tone] of [[-20.6, "gold"], [-9.6, "red"], [20, "gold"], [26.6, "red"]]) { put("treepit", x, 9.2); W.tree(x, 9.2, { tone, k: 1.05, h: 2.4 }); }
    for (const [x, z] of [[2.2, -10], [2.2, -28.6], [-6.2, 22.6]]) { put("treepit", x, z); W.tree(x, z, { tone: "olive", k: 1, h: 2.3 }); }
    put("kiosk", -8.9, -1.4, 0.05); put("phone", 4.2, -1.3, 0.2); put("letterbox", 5.6, -0.6, 0); put("hydrant", -22.6, -0.5); put("hydrant", 16.6, 8.3, 0, { hex: 0xd8a030 }); put("bench", -17, 8.9, P); put("bench", 23.2, 9.1, P); put("bin", -18.4, 8.9); put("bin", 3.6, 8.4); put("planter", -11.2, -2.5, 0, { w: 1.6 }); put("planter", -17.9, -2.5, 0, { w: 1.6 }); put("bike", 6.4, -2.2, 0.4, { hex: 0x4a8a5c });
    put("townsign", -8, 31.2, 0.42, { solid: 1 }); put("billboard", 3.4, 33.2, 0.2, { art: "travel" }); put("post", -5.8, -21.2, 0, { art: "noentry", w: 0.9 }); put("cone", -4.4, -15); put("cone", 0.4, -16.2);
    W.lamp(26.6, 2.2, -6.4, 0xffb868, 13, 8); W.lamp(6, 3.9, 6.9, 0xffd49a, 20, 11); W.lamp(-14.6, 2.4, -6.4, 0xdcecff, 9, 9, 0.5);
    for (let i = 0; i < 7; i++) pigeon(W, 12.4 + Math.cos(i * 0.9 + 0.4) * 3.4, 19 + Math.sin(i * 0.9 + 0.4) * 3.2, [0x8a949c, 0xa8b0b4, 0x6a747c, 0xd8d8d4][i % 4]);

    // ---------- who is left, and what grows between the houses ----------
    const C = "citizen", R = "sprinter", O = "cop", B = "brute";
    for (const [x, z, list, r] of [
      [-2.4, 19.6, [C, C], 2], [-1, 9.6, [C, C, C], 2.4], [-2, 3.8, [C, C, R, C, C], 3.4], [-1.6, -5.4, [C, C, C], 2.4], [-2, -15, [C, R, C], 2.6], [-2, -26, [C, C, C], 2.4], [-1.6, -32, [C, C], 2],
      [-11, 4.4, [C, C, C], 2.6], [-19.6, 4, [C, C, R], 2.6], [-28.4, 3.4, [O, O, C], 2], [10, 1.6, [C, C, C], 2.6], [18, 4.6, [C, C, R, C], 3], [25, 4.6, [B, C, C], 2.2],
      [-16.6, 24.6, [C, C, R, C], 3.4], [-28.6, 22.4, [C, C], 2.2], [-9, 12.6, [C, C], 2], [12.4, 15, [C, C, C, C], 3.4], [7, 24, [C, C], 2], [17.6, 27.6, [C, R], 2], [28.6, 26.4, [C, C], 2],
      [-28.6, -26.6, [C, C, C], 2.6], [-15.6, -18.4, [C, C, B, C], 3], [-8.6, -13, [C, C], 2], [11.6, -19.6, [O, O, C, O], 3.4], [12, -30, [C, C, R, C], 3.4], [27.4, -17.6, [C, B, C], 2.4], [20.8, -8.6, [C, C], 2], [20.6, -1.6, [C, C], 2],
    ]) W.pack(x, z, list, r);
    for (const [t, x, z] of [["birch", -30.6, -12.6], ["birch", 32.4, -30.6], ["birch", 19.8, 31.6], ["oak", 20.6, 28.4], ["oak", -32.6, 28.6], ["oak", 4.8, 31.2], ["tree", 32.6, 9.6], ["tree", -24.6, 30.6], ["bush", 4.6, 16.4], ["bush", -32, -15.6], ["bush", 30.4, 11.4], ["stick", 6.4, 21.4], ["stick", -30.4, -20.6], ["stick", -12, 31.6], ["stick", 24.6, -31.8], ["pebble", 21, -12], ["pebble", -23.4, -15], ["pebble", 5, -34], ["pebble", 26.6, 31]]) W.node(t, x, z);
    for (const [x, z, t, hex] of [[10, 9.4, 0.4, 0x8a4a34], [-24.2, 6.2, 1.2, 0x4a5a6a], [-4.6, 25, -0.6, 0x6a5a3a], [1.2, 5.2, 2, 0x7a3a4a], [-27.6, 5.9, 0.2, 0x5a6a4a], [30.4, 31, 0.8, 0x3f5a6a]]) W.put("suitcase", x, z, t, { hex });

    // ---------- greenery and ruins around ----------
    for (let i = 0; i < 46; i++) { const x = wob(64), z = wob(64); if (paint.at(x, z, 0) < 40 && paint.at(x, z, 1) < 40 && paint.at(x, z, 2) < 60 && !W.houses.some((h) => x > h.box[0] - 0.9 && x < h.box[2] + 0.9 && z > h.box[1] - 0.9 && z < h.box[3] + 1.6)) W.bush(x, z, { tone: pick(["olive", "dark", "gold", "red"]), k: 0.7 + rand() * 0.6 }); }
    for (const [x, z, k, tone] of [[-12.6, 29.6, 1.3, "gold"], [-15.6, 31, 1.4, "olive"], [-22, 30.4, 1.25, "red"], [-30.4, 30.6, 1.4, "gold"], [-26.4, 32, 1.1, "olive"], [33, -13, 1.3, "gold"], [-32.4, -10, 1.2, "olive"], [-32.6, -4.6, 1.1, "red"]]) W.tree(x, z, { k, tone });
    ruin(W, -14, -39.4, 18.2, 5, 0, 0xc8bca8, [5.5, 3]); ruin(W, 14, -39, 20.8, 6, 0, 0xb8c0bc, [1.5, 3.4]); ruin(W, -40, -6, 20.8, 5, E, 0xc8b4a0, [6, 2.6]);
  },
};
