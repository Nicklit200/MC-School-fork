// The boxes that stand about outside, and what each place is good for. A forester's box looks different from the tin of a tractor
// driver, has a name of its own and holds other things, and what lies in one place lies hardly anywhere else. Only names, numbers and
// drawings, without a screen, so that tests can cover them. How an outing is worked out from them: haul.js, how they become models:
// boxlook.js.
const P = Math.PI, E = P / 2, STEEL = 0xaeb8bc, IRON = 0x4a5256, DARK = 0x1f2426, CREAM = 0xf2ecda, GOLD = 0xc8a850;
const both = (fn) => { fn(-1); fn(1); };
// A lamp of the old kind, a wheel of a bicycle: seen from above both say at once whose box it is.
const wheel = (b, x, y, z, r, lean) => b.frame(x, y, z, lean, 0, 0, () => { b.ring("plain", DARK, 0, 0, 0, r, 0.028, E, 0, 0, 20, 5).ring("*metal", STEEL, 0, 0, 0, r - 0.04, 0.012, E, 0, 0, 20, 4).cyl("*metal", IRON, 0, 0, -0.035, 0.03, 0.07, 8, 0.03, E); for (let i = 0; i < 6; i++) { const a = (i / 6) * P; b.rod("*metal", 0xd8dedf, Math.cos(a) * (r - 0.04), Math.sin(a) * (r - 0.04), 0, -Math.cos(a) * (r - 0.04), -Math.sin(a) * (r - 0.04), 0, 0.006, 3); } });

// name: what stands over the window. holds: which of the ordinary things lie in it rather than in the others. has: what lies in it in the
// big places, where the cupboards have all the ordinary things: [thing, least, most, how often]. parts: which small parts. draw: about a metre wide, its front to +z.
export const BOXES = {
  forester: {
    name: "Ящик лесника", holds: ["nails", "rope", "bolts", "zipgun"], parts: ["rubber", "lever", "belt"], has: [["rope", 1, 2, 0.6], ["tape", 1, 1, 0.5]],
    draw(b) {
      b.box("wood", 0x8fd05a, 0, 0.06, 0, 0.98, 0.46, 0.66).box("wood", 0xa4e46c, 0, 0.52, 0, 1.08, 0.09, 0.76).box("plain", CREAM, 0, 0.23, 0.337, 0.96, 0.1, 0.012).box("plain", CREAM, 0, 0.612, 0, 0.16, 0.006, 0.76);
      both((s) => b.box("wood", 0x5f8a3a, s * 0.38, 0, 0, 0.1, 0.56, 0.72)); b.soft("*metal", GOLD, 0, 0.44, 0.35, 0.12, 0.14, 0.04, 0.02);
      // His axe sticks in the lid.
      b.rod("grain", 0xd8a868, 0.36, 0.95, -0.12, -0.26, 0.66, 0.08, 0.026, 7).box("*metal", 0xc4ccce, -0.24, 0.55, 0.08, 0.2, 0.16, 0.045, 0, 0.3, 0.45);
    },
  },
  tourist: {
    name: "Короб туриста", holds: ["can", "water", "bandage", "cloth", "tape"], parts: ["spoke", "lever", "bulb"],
    draw(b) {
      b.soft("*plain", 0xe0782a, 0, 0.02, -0.04, 0.86, 0.46, 0.56, 0.06).soft("*plain", 0xf09a48, 0, 0.44, -0.04, 0.92, 0.12, 0.62, 0.04).box("*plain", 0x2c3438, 0, 0.36, 0.25, 0.3, 0.05, 0.03);
      // A mat rolled up on top with two straps, the front wheel of his bicycle against the side.
      b.rod("fabric", 0x3f7fa8, -0.36, 0.67, -0.08, 0.36, 0.67, -0.08, 0.115, 12).ring("fabric", 0x8cc0dc, 0.362, 0.67, -0.08, 0.06, 0.018, 0, 0, E, 12, 4); both((s) => b.ring("plain", 0x3a2c22, s * 0.2, 0.67, -0.08, 0.12, 0.014, 0, 0, E, 12, 4));
      wheel(b, 0.06, 0.35, 0.36, 0.33, -0.16);
    },
  },
  fisher: {
    name: "Короб рыбака", holds: ["rope", "can", "cloth"], parts: ["bulb", "spoke", "hose"],
    draw(b) {
      // A basket of willow, a rod beside it, a float that glows.
      b.lathe("canvas", 0xd8b878, [[0.36, 0], [0.44, 0.2], [0.43, 0.42], [0.4, 0.44], [0, 0.44]], 0, 0, 0, 14, 0, 0, 0, 1.08, 0.78); for (const y of [0.1, 0.22, 0.34]) b.ring("fabric", 0x9a7440, 0, y, 0, 0.43 - Math.abs(y - 0.26) * 0.16, 0.016, 0, 0, 0, 18, 4);
      b.lathe("canvas", 0xe8cc90, [[0.44, 0], [0.4, 0.07], [0.16, 0.11], [0, 0.11]], 0, 0.44, 0, 14, 0, 0, 0, 1.08, 0.78).box("plain", 0x6a4428, 0, 0.42, 0.33, 0.08, 0.16, 0.03).box("plain", 0x6a4428, 0, 0.548, 0.02, 0.08, 0.012, 0.6);
      b.rod("grain", 0xb98a4c, -0.62, 0.05, 0.42, 0.52, 0.86, -0.3, 0.018, 5, 0.008).cyl("*metal", IRON, -0.4, 0.15, 0.27, 0.06, 0.07, 10, 0.06, E).ball("*plain", 0xe03a28, 0.5, 0.62, 0.1, 0.05, 0.07, 0.05, 8, 6).rod("plain", 0xf0ece0, 0.52, 0.86, -0.3, 0.5, 0.68, 0.1, 0.005, 3);
    },
  },
  geologist: {
    name: "Ящик геолога", holds: ["powder", "plastic", "lead", "water"], parts: ["bearing", "hose", "belt", "valve"],
    draw(b) {
      // Open on top: stones in their little rooms, each with another colour, and the hammer.
      b.box("wood", 0xe8b830, 0, 0, 0, 1.02, 0.36, 0.72).box("wood", 0x3a2f20, 0, 0.352, 0, 0.94, 0.02, 0.64).box("plain", 0x24282a, 0, 0.12, 0.362, 0.5, 0.13, 0.012);
      for (const x of [-0.17, 0.17]) b.box("wood", 0xf0c850, x, 0.35, 0, 0.035, 0.07, 0.66); b.box("wood", 0xf0c850, 0, 0.35, 0, 0.98, 0.07, 0.035);
      for (const [x, z, c] of [[-0.33, -0.17, 0xc8622c], [0, -0.17, 0x4aa890], [0.33, -0.17, 0x8a9098], [-0.33, 0.17, 0xe8d050], [0, 0.17, 0x2c2e34]]) b.ball("rock", c, x, 0.4, z, 0.105, 0.085, 0.1, 6, 4);
      both((s) => b.ring("fabric", 0xb08c50, s * 0.52, 0.2, 0, 0.1, 0.018, 0, 0, E, 10, 4)); b.rod("grain", 0xb07a44, 0.2, 0.47, 0.3, 0.44, 0.47, 0.02, 0.018, 6).box("*metal", IRON, 0.44, 0.44, 0.02, 0.24, 0.06, 0.06, 0, 0.85);
    },
  },
  mechanic: {
    name: "Ящик механика", holds: ["bolts", "tape", "nails", "steel", "fuel"], parts: ["gasket", "bearing", "cog", "jet", "plug", "piston", "float"], has: [["tape", 1, 2, 0.6], ["nails", 2, 4, 0.5]],
    draw(b) {
      // A red cabinet on wheels, its drawers full of tools.
      b.box("*plain", 0xc42c22, 0, 0.1, 0, 0.8, 0.68, 0.5).box("*plain", DARK, 0, 0.78, 0, 0.84, 0.05, 0.54).box("*plain", 0xd84a38, 0, 0.83, -0.12, 0.8, 0.1, 0.28);
      for (const [y, h] of [[0.16, 0.24], [0.42, 0.14], [0.58, 0.16]]) b.box("*plain", 0xdc4a3a, 0, y, 0.256, 0.72, h, 0.02).box("*metal", 0xd8dee0, 0, y + h - 0.05, 0.275, 0.5, 0.025, 0.02);
      for (const x of [-0.32, 0.32]) for (const z of [-0.18, 0.18]) b.cyl("plain", DARK, x, 0.055, z - 0.02, 0.055, 0.05, 9, 0.055, E);
      b.rod("*metal", 0xd8dee0, -0.26, 0.86, 0.16, 0.16, 0.86, 0.2, 0.02, 6).ring("*metal", 0xd8dee0, 0.2, 0.86, 0.2, 0.045, 0.016, 0, 0, 0, 9, 4).rod("*metal", STEEL, 0.4, 0.62, -0.18, 0.4, 0.62, 0.18, 0.018, 6);
    },
  },
  miner: {
    name: "Короб шахтёра", holds: ["powder", "nails", "can", "plastic"], parts: ["cog", "belt", "piston", "gasket", "hose"],
    draw(b) {
      // The tub of a small tram, rusty, with a lamp that still burns.
      const at = (y, w, d) => [[-w, y, -d], [w, y, -d], [w, y, d], [-w, y, d]]; b.loft("metal", 0xa8623a, [at(0.12, 0.34, 0.24), at(0.56, 0.52, 0.36)], { crease: 0.1 });
      b.box("metal", 0xc07a4a, 0, 0.55, 0, 1.1, 0.07, 0.8).box("plain", 0x1c1a18, 0, 0.605, 0, 0.94, 0.02, 0.64); for (const x of [-0.24, 0.24]) both((s) => b.cyl("*metal", IRON, x, 0.11, s * 0.24 - 0.03, 0.11, 0.06, 12, 0.11, E));
      // His helmet on the load.
      for (const [x, z, r] of [[-0.24, -0.12, 0.16], [0.22, 0.14, 0.15], [0.26, -0.18, 0.12], [-0.2, 0.18, 0.11]]) b.ball("rock", 0x34363c, x, 0.62, z, r, r * 0.7, r, 6, 4);
      b.lathe("*plain", 0xf2b428, [[0.19, 0], [0.185, 0.05], [0.14, 0.13], [0.06, 0.17], [0, 0.17]], -0.02, 0.68, 0.02, 14).box("*plain", 0xf2b428, -0.02, 0.68, 0.16, 0.2, 0.02, 0.12).cyl("*metal", DARK, -0.02, 0.77, 0.14, 0.055, 0.05, 10, 0.055, E - 0.3).cyl("!plain", 0xfff0b8, -0.02, 0.757, 0.19, 0.042, 0.012, 10, 0.042, E - 0.3);
    },
  },
  trucker: {
    name: "Ящик дальнобойщика", holds: ["fuel", "tape", "can", "water", "plastic", "stew", "battery"], parts: ["filter", "plug", "gasket", "rubber", "belt", "fuse"], has: [["tape", 1, 1, 0.5], ["plastic", 1, 2, 0.5], ["rope", 1, 2, 0.3]],
    draw(b) {
      // The long case from under a lorry: blue, stripes that shine at night, two catches.
      b.box("*metal", 0x2c5f9c, 0, 0.04, 0, 1.2, 0.48, 0.56).box("*metal", 0x3f7cc0, 0, 0.52, 0, 1.24, 0.07, 0.6).box("*metal", 0xc4ccd0, 0, 0.592, 0, 1.02, 0.008, 0.38);
      for (let i = 0; i < 8; i++) b.box("*metal", i % 2 ? 0xe8ecec : 0xa8b2b8, -0.44 + i * 0.126, 0.6, 0.03 * (i % 2 ? 1 : -1), 0.05, 0.006, 0.3, 0, i % 2 ? 0.5 : -0.5);
      for (let i = 0; i < 6; i++) b.box("*plain", i % 2 ? 0xf4f0e4 : 0xd8301e, -0.5 + i * 0.2, 0.1, 0.286, 0.2, 0.1, 0.012); both((s) => b.box("*metal", 0xd8dee0, s * 0.36, 0.42, 0.3, 0.12, 0.16, 0.03).box("plain", DARK, s * 0.56, 0, 0, 0.06, 0.05, 0.5));
    },
  },
  electric: {
    name: "Ящик электрика", holds: ["tape", "plastic", "bolts", "battery"], parts: ["wire", "fuse", "bulb", "plug", "filter"], has: [["tape", 1, 2, 0.7], ["plastic", 1, 2, 0.5]],
    draw(b) {
      // A grey cabinet that lies on its feet, the sign with the flash on its lid, a coil of cable beside it.
      b.box("*metal", 0x8c989c, 0, 0.05, -0.04, 0.78, 0.5, 0.6).box("*metal", 0xaab6ba, 0, 0.55, -0.04, 0.84, 0.05, 0.66); for (let i = 0; i < 4; i++) b.box("plain", 0x3a4246, -0.2, 0.2 + i * 0.07, 0.265, 0.26, 0.03, 0.012); b.box("*metal", DARK, 0.26, 0.24, 0.27, 0.05, 0.16, 0.03);
      b.box("*plain", 0xf6c81c, 0, 0.6, -0.04, 0.42, 0.012, 0.42).bar("plain", DARK, 0.07, 0.617, -0.2, -0.05, 0.617, -0.02, 0.07, 0.008).bar("plain", DARK, -0.06, 0.617, -0.045, 0.07, 0.617, -0.045, 0.06, 0.008).bar("plain", DARK, 0.06, 0.617, -0.05, -0.06, 0.617, 0.13, 0.06, 0.008);
      for (let i = 0; i < 3; i++) b.ring("*plain", i % 2 ? 0x2a5ac8 : 0xd8382a, 0.38, 0.05 + i * 0.05, 0.34, 0.15, 0.028, 0, 0, 0, 16, 5); b.rod("*plain", 0xd8382a, 0.24, 0.16, 0.3, 0.04, 0.03, 0.44, 0.02, 5);
    },
  },
  hunter: {
    name: "Сундук охотника", holds: ["powder", "lead", "rope", "spring", "pistol", "stew", "tube", "hide"], parts: ["jet", "rubber", "bearing", "piston"],
    draw(b) {
      // Dark wood with a round lid in iron, and the horns of the last stag on it.
      b.box("grain", 0x744a2c, 0, 0.03, 0, 0.98, 0.38, 0.62).cyl("grain", 0x8a5632, 0, -0.08, 0, 0.31, 0.98, 14, 0.31, 0, 0, E);
      for (const x of [-0.4, 0, 0.4]) b.box("*metal", 0x3c4346, x, 0.02, 0, 0.07, 0.4, 0.65).ring("*metal", 0x3c4346, x, 0.41, 0, 0.315, 0.018, 0, 0, E, 18, 4); b.soft("*metal", GOLD, 0, 0.32, 0.33, 0.14, 0.17, 0.05, 0.02);
      const c = 0xe8d8b4; b.ball("fabric", 0x8a5a38, 0, 0.75, 0.02, 0.1, 0.06, 0.12, 9, 6);
      both((s) => { b.rod("*plain", c, s * 0.04, 0.76, 0, s * 0.24, 0.92, -0.06, 0.036, 7, 0.032).rod("*plain", c, s * 0.24, 0.92, -0.06, s * 0.52, 1.08, 0.06, 0.032, 7, 0.018).rod("*plain", c, s * 0.24, 0.92, -0.06, s * 0.2, 1.16, 0.12, 0.026, 6, 0.012).rod("*plain", c, s * 0.38, 1, 0, s * 0.38, 1.24, -0.06, 0.024, 6, 0.011).rod("*plain", c, s * 0.5, 1.07, 0.05, s * 0.6, 1.24, 0.12, 0.018, 6, 0.01); });
    },
  },
  biker: {
    name: "Кофр мотоциклиста", holds: ["fuel", "bolts", "tape", "bandage", "battery"], parts: ["jet", "float", "gasket", "lever", "plug"],
    draw(b) {
      // The black case from behind the saddle, bright edges, a red light. His helmet lies on it.
      b.soft("*plain", 0x202427, 0, 0.02, 0, 0.88, 0.44, 0.6, 0.13).soft("*plain", 0x2f363a, 0, 0.36, 0, 0.84, 0.16, 0.56, 0.08).box("*metal", 0xdce2e4, 0, 0.33, 0, 0.9, 0.035, 0.62).box("*plain", 0xe0281c, 0, 0.14, 0.302, 0.5, 0.11, 0.02); both((s) => b.box("*metal", 0xdce2e4, s * 0.3, 0.3, 0.312, 0.09, 0.12, 0.02));
      b.ball("*plain", 0xd83a22, 0.02, 0.66, -0.02, 0.19, 0.18, 0.21, 16, 10).box("*plain", 0x10181c, 0.02, 0.62, 0.13, 0.26, 0.1, 0.1).box("*plain", CREAM, 0.02, 0.8, -0.03, 0.06, 0.05, 0.3);
    },
  },
  tractor: {
    name: "Жестянка тракториста", holds: ["fuel", "bolts", "nails"], parts: ["piston", "valve", "belt", "hose", "rubber"], has: [["rope", 1, 2, 0.5], ["nails", 2, 4, 0.5]],
    draw(b) {
      // A drum of grain oil cut down to a chest, yellow and green, an oil can on its lid.
      b.lathe("*metal", 0x4f8a3a, [[0.42, 0], [0.42, 0.18], [0.44, 0.2], [0.42, 0.22], [0.42, 0.42], [0.44, 0.44], [0.42, 0.46], [0.42, 0.62], [0, 0.62]], 0, 0, 0, 18).cyl("*metal", 0xf0c428, 0, 0.23, 0, 0.427, 0.18, 18).lathe("*metal", 0xf0c428, [[0.45, 0], [0.45, 0.05], [0.4, 0.07], [0, 0.07]], 0, 0.62, 0, 18);
      b.lathe("*metal", 0xc0c8ca, [[0.12, 0], [0.12, 0.1], [0.03, 0.2], [0, 0.2]], -0.1, 0.69, 0.06, 12).rod("*metal", 0xc0c8ca, -0.1, 0.86, 0.06, 0.22, 1.02, 0.14, 0.016, 5, 0.008).ring("*metal", IRON, 0.2, 0.7, -0.16, 0.09, 0.014, 0, 0, 0, 12, 4).box("plain", 0x2c3a24, 0, 0.27, 0.42, 0.24, 0.1, 0.02);
    },
  },
  medic: {
    name: "Ящик скорой помощи", holds: ["bandage", "med", "cloth", "water"], parts: ["hose", "wire", "fuse", "valve", "filter"], has: [["bandage", 1, 2, 0.9], ["cloth", 1, 2, 0.5]],
    draw(b) {
      // White, and a red cross on the lid that one sees from anywhere.
      b.soft("*plain", 0xf0f2ee, 0, 0.02, 0, 0.94, 0.46, 0.62, 0.05).soft("*plain", 0xfafaf6, 0, 0.46, 0, 0.98, 0.12, 0.66, 0.04).box("*plain", 0x3a86b8, 0, 0.12, 0.312, 0.92, 0.07, 0.012);
      b.box("*plain", 0xd8201c, 0, 0.578, 0, 0.46, 0.014, 0.15).box("*plain", 0xd8201c, 0, 0.579, 0, 0.15, 0.014, 0.46).box("*plain", 0xd8201c, 0, 0.26, 0.316, 0.2, 0.06, 0.012).box("*plain", 0xd8201c, 0, 0.19, 0.317, 0.06, 0.2, 0.012); both((s) => b.box("*metal", STEEL, s * 0.34, 0.38, 0.326, 0.1, 0.12, 0.025).rod("*metal", STEEL, s * 0.5, 0.36, -0.12, s * 0.5, 0.36, 0.12, 0.018, 6));
    },
  },
  ammo: {
    name: "Патронный ящик", holds: ["powder", "lead", "kevlar", "pistol", "bandage", "steel", "tube", "spring", "med"], parts: ["bearing", "wire", "filter", "gasket", "plug"], has: [["powder", 1, 3, 0.8], ["lead", 1, 3, 0.5]],
    draw(b) {
      // Two of them, one across the other, handles of rope, the pale letters of the army.
      const one = (x, y, z, t) => b.frame(x, y, z, 0, t, 0, () => { b.box("wood", 0xa6b862, 0, 0, 0, 1.12, 0.27, 0.42).box("wood", 0xbccc78, 0, 0.25, 0, 1.15, 0.05, 0.45); for (const u of [-0.36, 0.36]) b.box("*metal", 0x3a4240, u, -0.005, 0, 0.055, 0.31, 0.465); b.box("plain", 0xe8e6c8, 0, 0.1, 0.212, 0.36, 0.035, 0.01).box("plain", 0xe8e6c8, -0.06, 0.16, 0.212, 0.24, 0.03, 0.01).box("plain", 0xe8e6c8, 0, 0.302, 0, 0.3, 0.006, 0.07).box("plain", 0xe8e6c8, 0, 0.302, 0.11, 0.42, 0.006, 0.05); both((s) => b.ring("fabric", 0xc8a868, s * 0.57, 0.15, 0, 0.075, 0.016, 0, 0, E, 10, 4)); });
      one(0, 0, 0, 0); one(0.03, 0.3, 0, 0.42);
    },
  },
  trader: {
    name: "Короб торговца", holds: ["cloth", "tape", "can"], parts: ["bulb", "plug", "lever", "jet", "float", "spoke"], has: [["choco", 1, 2, 0.6], ["cloth", 1, 2, 0.5], ["soda", 1, 1, 0.4]],
    draw(b) {
      // Under a striped cloth, bright packets look out from below it.
      b.box("wood", 0xc89a5c, 0, 0, 0, 0.92, 0.42, 0.66); for (const [x, y, z, w, h, d, c] of [[-0.26, 0.42, 0.18, 0.3, 0.16, 0.26, 0x2f8fc0], [0.1, 0.42, 0.2, 0.26, 0.11, 0.22, 0xe05a8a], [0.32, 0.42, 0.12, 0.2, 0.2, 0.2, 0x4ab060]]) b.box("*plain", c, x, y, z, w, h, d, 0, x * 0.4);
      for (let i = 0; i < 7; i++) { const x = -0.45 + i * 0.15, c = i % 2 ? 0xf6f0e2 : 0xd83428; b.box("fabric", c, x, 0.6, -0.14, 0.152, 0.02, 0.46, 0.22).box("fabric", c, x, 0.16, -0.355, 0.152, 0.4, 0.02).box("fabric", c, x, 0.52, 0.095, 0.152, 0.1, 0.02); }
      both((s) => b.rod("grain", 0x8a6238, s * 0.47, 0, -0.3, s * 0.47, 0.72, -0.3, 0.022, 5)); b.cyl("*plain", 0xf0c838, -0.02, 0.2, 0.332, 0.12, 0.012, 16, 0.12, E);
    },
  },
  pilot: {
    name: "Кофр авиатехника", holds: ["steel", "tape", "bolts"], parts: ["valve", "piston", "bearing", "cog", "jet", "hose"], has: [["tape", 1, 2, 0.6], ["plastic", 1, 2, 0.5]],
    draw(b) {
      // Bright ribbed metal with black corners, and the orange ribbon every aeroplane wears on the ground.
      b.box("*metal", 0xccd4d8, 0, 0.04, 0, 0.98, 0.52, 0.56).box("*metal", 0xe4eaec, 0, 0.56, 0, 1, 0.05, 0.58); for (let i = 0; i < 8; i++) b.box("*metal", 0xaab4b8, -0.4 + i * 0.115, 0.05, 0, 0.022, 0.5, 0.575).box("*metal", 0xaab4b8, -0.4 + i * 0.115, 0.605, 0, 0.022, 0.012, 0.56);
      for (const x of [-0.47, 0.47]) for (const z of [-0.26, 0.26]) b.box("plain", DARK, x, 0, z, 0.09, 0.63, 0.09); b.box("plain", DARK, 0, 0.36, 0.292, 1, 0.04, 0.012); both((s) => b.box("*metal", 0xf0f4f4, s * 0.26, 0.31, 0.3, 0.1, 0.13, 0.025));
      b.bar("fabric", 0xf26a1c, 0.1, 0.63, -0.1, 0.2, 0.62, 0.29, 0.11, 0.01).bar("fabric", 0xf26a1c, 0.2, 0.62, 0.3, 0.24, 0.1, 0.42, 0.11, 0.01);
    },
  },
};
export const KINDS = Object.keys(BOXES);

// ---------- what each place is good for ----------
// kinds: whose boxes stand there, two or three of them on one outing. n: so many boxes stand about outside in the big places, at: in
// which of these corners; in the wild and in the depot it is told by the place itself. parts: so many of each small part one outing brings
// on the average to somebody who searches well. odd: how likely one of the special things lies there, over what the boxes have
// anyway. gift: the one thing nobody expects there: [thing, least, most, weight]. common: what stands on its card: the four things he
// meets there again and again, what is rare is not promised.
export const PLACES = {
  // Old bicycles and tents.
  1: {
    kinds: ["tourist", "forester", "fisher"], parts: { spoke: 5.5, rubber: 2.6, bulb: 1.5, lever: 1.2 },
    gift: [["spring", 1, 2, 2], ["disc", 1, 1, 2], ["plastic", 2, 4, 2], ["powder", 2, 4, 2], ["gasket", 2, 3, 2], ["honey", 1, 1, 1], ["knife", 1, 1, 0.6], ["helmet", 1, 1, 0.6], ["motor", 1, 1, 0.4], ["gold", 1, 1, 0.5]],
    common: ["log", "birchlog", "stone", "berry"],
  },
  // Machines that have stood still for years.
  2: {
    kinds: ["geologist", "mechanic", "miner"], parts: { gasket: 3.4, cog: 2.4, bearing: 2.3, hose: 1.6, belt: 1.1 }, odd: { disc: 0.3 },
    gift: [["spring", 1, 2, 2], ["battery", 1, 1, 1], ["plug", 1, 2, 2], ["copperbar", 2, 3, 1.5], ["motor", 1, 1, 0.8], ["helmet", 1, 1, 0.8], ["wrench", 1, 1, 0.3], ["kevlar", 1, 1, 0.5], ["gold", 1, 1, 0.6]],
    common: ["iron", "copper", "coal", "stone"],
  },
  // Lorries that never left.
  3: {
    kinds: ["trucker", "electric", "mechanic"], parts: { wire: 4.6, gasket: 3, plug: 1.8, fuse: 1.8, filter: 1.3 }, odd: {},
    gift: [["motor", 1, 1, 1.4], ["disc", 1, 2, 1.6], ["float", 1, 1, 1.4], ["piston", 1, 1, 1.2], ["kevlar", 1, 2, 1], ["receiver", 1, 1, 0.5], ["helmet", 1, 1, 0.8], ["gold", 1, 1, 0.7]],
    common: ["wire", "gasket", "plug", "log"],
  },
  // Tractors.
  4: {
    kinds: ["tractor", "forester", "mechanic"], n: 5, parts: { rubber: 4.6, valve: 4, hose: 3, piston: 2.5, belt: 1.5 }, odd: {},
    at: [[20.95, -27.3], [-17.3, -20.2], [-27.64, 3.79], [27.55, 0.7], [4.2, -8.3], [-26.17, 23.48], [-8.38, 3.91], [9.7, 7.7], [23.7, -13.3], [-27.3, -10.3], [23.35, 14.4], [-14.01, 16.72], [-5.4, -17.19], [11.12, -19.09]],
    gift: [["spring", 1, 2, 1.6], ["battery", 1, 1, 1.4], ["motor", 1, 1, 1], ["wrench", 1, 1, 0.6], ["tube", 1, 1, 0.7], ["fuse", 1, 3, 1.4], ["gold", 1, 1, 0.8]],
    common: ["oaklog", "corn", "apple", "rubber"],
  },
  // The town and its garage.
  5: {
    kinds: ["mechanic", "trader", "electric"], n: 5, parts: { gasket: 5.4, bulb: 3, jet: 2.6, cog: 2.6, float: 1.2 }, odd: {},
    at: [[31.6, -28.97], [-27.42, -30.42], [2, -14.8], [31.91, 2.49], [-31.8, -0.3], [29.56, 25.78], [-32.42, 26], [-11.38, 3.41], [11.2, 4.2], [-17.3, -14.65], [21.03, -12.2], [-4.35, -31.8], [13.7, -27.75], [14.77, 18.95]],
    gift: [["receiver", 1, 1, 1], ["tube", 1, 1, 1], ["piston", 1, 2, 1.4], ["spring", 1, 2, 1], ["chip", 1, 1, 0.8], ["gold", 1, 2, 1]],
    common: ["maplelog", "gasket", "bulb", "cog"],
  },
  // Old machines that breathed for others.
  6: {
    kinds: ["medic", "electric", "trucker"], n: 5, parts: { wire: 5.6, hose: 4.6, fuse: 3.6, valve: 2.8, filter: 1.6 }, odd: {},
    at: [[24.7, -26.02], [-29.9, -28.19], [27.63, 3.63], [-2.8, -23.62], [-30.15, -0.5], [29.7, 28.42], [5.2, -1.3], [-11.5, 4.7], [-29.7, 26.09], [16.81, 16.8], [18.5, -10.15], [-21.59, -14.72], [-23.72, 12.62], [12.6, -21.3]],
    gift: [["motor", 1, 1, 1.2], ["battery", 1, 1, 1.2], ["receiver", 1, 1, 1], ["bearing", 1, 3, 1], ["titanbar", 1, 1, 0.8], ["gold", 1, 2, 1]],
    common: ["wire", "hose", "log", "stone"],
  },
  // Air and light for three floors under the ground.
  7: {
    kinds: ["ammo", "electric", "medic"], n: 4, parts: { wire: 5, gasket: 4, fuse: 3, bearing: 2.6, filter: 1.8 }, odd: {},
    at: [[-19, -19.3], [20, -19.8], [0.2, -14.8], [-19, 2.06], [19.05, -0.8], [-19.65, 18.4], [-0.02, -0.02], [19.02, 12.38], [-11.78, -8.8], [10.8, -8.8], [-10.3, 8.7], [10.8, 9.09], [19, -9.3], [-10.4, 0.36]],
    gift: [["titanbar", 1, 2, 1.2], ["battery", 1, 1, 1], ["jet", 1, 2, 1], ["plug", 1, 3, 1], ["gold", 1, 2, 1]],
    common: ["wire", "gasket", "stone", "log"],
  },
  // Twelve shops and a hall with cars.
  8: {
    kinds: ["trader", "mechanic", "trucker"], n: 5, parts: { plug: 4.4, bulb: 3.8, gasket: 3.6, lever: 2.4, jet: 2.4, float: 1.4 }, odd: {},
    at: [[-20.89, -27.75], [19.65, -26.49], [-27.19, -0.7], [27.45, 1.2], [-0.88, -21.59], [-27.59, 26.91], [27.3, 23.87], [-16.2, 11.59], [15.3, 11.59], [26.7, -13.8], [-23.59, -14.22], [-27.8, 14.7], [16, 22.7], [0.8, 11.59]],
    gift: [["piston", 1, 3, 1.4], ["tube", 1, 2, 1], ["titanbar", 1, 1, 0.8], ["cog", 2, 4, 1.2], ["spring", 1, 2, 1]],
    common: ["maplelog", "plug", "bulb", "gasket"],
  },
  // Hunters came here on their motorcycles.
  9: {
    kinds: ["hunter", "biker", "forester"], parts: { rubber: 3.2, jet: 2.4, gasket: 2.4, float: 1.2, lever: 1.2, plug: 0.9 }, odd: { spring: 0.5, hide: 0.7 },
    gift: [["battery", 1, 1, 1.6], ["receiver", 1, 1, 0.7], ["tube", 1, 1, 0.8], ["kevlar", 1, 2, 1], ["crossbow", 1, 1, 0.5], ["helmet", 1, 1, 0.8], ["wire", 2, 4, 1.2], ["gold", 1, 1, 0.8]],
    common: ["oaklog", "birchlog", "stone", "berry"],
  },
  // Winches, pumps, compressors.
  10: {
    kinds: ["miner", "geologist", "electric"], parts: { valve: 3.8, cog: 3, bearing: 2.4, piston: 1.9, gasket: 1.8, filter: 0.8 }, odd: { motor: 0.22, disc: 0.2 },
    gift: [["spring", 1, 2, 1.4], ["titanbar", 1, 1, 0.8], ["battery", 1, 1, 1.2], ["chip", 1, 1, 0.7], ["bulb", 1, 3, 1.4], ["kevlar", 1, 2, 0.8], ["gold", 1, 1, 0.9]],
    common: ["lead", "sulfur", "coal", "iron"],
  },
  // Whoever left these had come to stay.
  11: {
    kinds: ["ammo", "hunter", "trucker"], parts: { rubber: 5.4, bearing: 3.4, plug: 2.6, piston: 2.2, belt: 1.2, filter: 1.2 }, odd: { spring: 0.5, tube: 0.3 },
    gift: [["receiver", 1, 1, 1.2], ["chip", 1, 1, 1], ["battery", 1, 1, 1.2], ["titanbar", 1, 1, 0.8], ["float", 1, 1, 1], ["motor", 1, 1, 0.9], ["gold", 1, 2, 1]],
    common: ["maplelog", "oaklog", "stone", "berry"],
  },
  // Engines with fourteen cylinders.
  12: {
    kinds: ["pilot", "ammo", "mechanic"], n: 5, parts: { valve: 5, piston: 4.4, jet: 3.4, bearing: 3, cog: 2.6 }, odd: {},
    at: [[31.78, -18.01], [-24.31, -31.85], [31.36, 21.29], [2.1, -16.8], [-30.84, -4.39], [12.42, 30.42], [8.97, -31.77], [-29.2, 11.87], [-15.8, -18.8], [-4.7, 13.87], [-31.9, -19.69]],
    gift: [["titanbar", 1, 2, 1.2], ["receiver", 1, 1, 1], ["tube", 1, 2, 1], ["belt", 1, 2, 1], ["gem", 1, 1, 0.4], ["gold", 1, 3, 1]],
    common: ["valve", "piston", "jet", "bearing"],
  },
};
// Of a small part: where it lies, the nearest place first. NEAR: he gets there on foot or on his bicycle, FAR: only the motorcycle or the car brings him there.
export const NEAR = [1, 2, 9, 3, 10], FAR = [4, 5, 11, 7, 6, 8, 12];
export const places = (k) => [...NEAR, ...FAR].filter((zone) => PLACES[zone].parts[k]);
// The two he is told about. No place is named that he cannot get to yet, as long as the thing lies nearer: he reads it while he puts his motorcycle together.
export const told = (k) => { const all = places(k), near = all.filter((zone) => NEAR.includes(zone)); return (near.length ? near : all).slice(0, 2); };
