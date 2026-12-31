// What can be had on the old airfield: light metal from the planes, the jacket of a pilot, the old set of the tower. How it looks in
// the bag, on a shelf and in the hand, and which furniture of the field can be searched. What lies in it is in loot.js.
const P = Math.PI, E = P / 2;
const both = (draw) => { draw(-1); draw(1); };
// Three sheets of light metal, one over the other, one corner bent up.
const dural = (b) => { for (const [i, w] of [[0, 0.9], [1, 0.84], [2, 0.78]]) b.box("*metal", [0xc8d6dc, 0xdce8ec, 0xb4c6ce][i], i * 0.03 - 0.03, i * 0.035, i * -0.03, w, 0.022, 0.6 - i * 0.03, 0, i * 0.12 - 0.1); b.box("*metal", 0xeef6f8, 0.36, 0.1, 0.14, 0.18, 0.02, 0.26, 0, 0.1, 0.6); for (let i = 0; i < 5; i++) b.cyl("*metal", 0x7a8a92, -0.26 + i * 0.12, 0.094, -0.22, 0.016, 0.01, 7); };
// Brown leather, a collar of fur, two wings on the breast.
const jacket = (b) => { b.lathe("*plain", 0x6b4126, [[0.02, 0], [0.32, 0.01], [0.33, 0.18], [0.34, 0.42], [0.3, 0.58], [0.14, 0.66], [0, 0.66]], 0, 0, 0, 14, 0, 0, 0, 1, 0.62); both((s) => b.rod("*plain", 0x5e3820, s * 0.3, 0.52, 0, s * 0.42, 0.08, 0.06, 0.1, 9, 0.075).cyl("*plain", 0x3a2416, s * 0.425, 0.02, 0.065, 0.08, 0.07, 9)); b.ring("fabric", 0xe4d2a4, 0, 0.62, 0.01, 0.17, 0.065, 0.12, 0, 0, 16, 7).box("*metal", 0xc8b070, 0, 0.04, 0.205, 0.022, 0.52, 0.012).box("*plain", 0x3a2416, 0, 0, 0, 0.62, 0.07, 0.4); b.box("*metal", 0xe8c050, 0.14, 0.42, 0.2, 0.17, 0.03, 0.012, 0, 0.3, 0.16).box("*metal", 0xe8c050, 0.14, 0.4, 0.205, 0.04, 0.06, 0.012, 0, 0.3); };
const set = (b) => { b.soft("*metal", 0x5a6a4a, 0, 0, 0, 0.8, 0.54, 0.36, 0.05).box("*metal", 0x2c3430, 0, 0.08, 0.182, 0.68, 0.38, 0.012).cyl("*plain", 0xe8dcb0, -0.17, 0.27, 0.19, 0.1, 0.03, 14, 0.1, E).cyl("*metal", 0xb8c0b8, 0.17, 0.33, 0.19, 0.055, 0.05, 11, 0.055, E).cyl("*metal", 0xb8c0b8, 0.17, 0.17, 0.19, 0.04, 0.05, 11, 0.04, E).rod("*metal", 0xe0e4e4, 0.32, 0.54, -0.08, 0.5, 1.25, -0.16, 0.014, 5).bar("*metal", 0x3a4246, -0.22, 0.62, 0, 0.22, 0.62, 0, 0.045); both((s) => b.bar("*metal", 0x3a4246, s * 0.22, 0.5, 0, s * 0.22, 0.64, 0, 0.04)); };
// Picture and hand: how it is drawn, and how far it turns to the side for the picture.
export const ICONS12 = { dural: [dural, 0.5], flightjacket: [jacket, -0.3], airradio: [set, -0.45] };
// Small, for a shelf. m: how many pieces, one to five.
export const GOODS12 = {
  dural: (b, m) => { for (let i = 0; i < Math.min(5, m + 1); i++) b.box("*metal", i % 2 ? 0xdce8ec : 0xc0d0d8, 0, i * 0.03, 0, 0.32, 0.02, 0.22, 0, i * 0.14 - 0.2); },
  flightjacket: (b) => b.soft("*plain", 0x6b4126, 0, 0, 0, 0.42, 0.14, 0.32, 0.05).soft("fabric", 0xe4d2a4, 0, 0.1, -0.1, 0.3, 0.09, 0.12, 0.04),
  airradio: (b) => b.soft("*metal", 0x5a6a4a, 0, 0, 0, 0.34, 0.22, 0.16, 0.03).cyl("*plain", 0xe8dcb0, -0.07, 0.11, 0.085, 0.04, 0.02, 10, 0.04, E),
};
// Which of its things can be searched, see finds.js. cols, rows: how places are laid out there.
export const furniture = (cols, rows) => ({
  lostcases: { name: "Полка с багажом", pool: "lost12", cells: () => rows(2, (i) => cols(2, 0.36 + i * 0.62, 0.3, 0.26, 0.2, 0, 0.66)), lid: () => {} },
  bagtrain: { name: "Тележка с багажом", pool: "lost12", cells: () => [[-0.3, 0.72, 0.5, 0.4, 0.26, 0.3], [0.3, 0.72, 0.1, 0.4, 0.26, 0.3], [-0.2, 0.72, -0.4, 0.4, 0.26, 0.3], [0.3, 0.72, -0.7, 0.4, 0.26, 0.3]], lid: () => {} },
  sheets12: { prize: true, name: "Листы дюраля", pool: "dural12", open: true, loose: true, cells: () => cols(2, 0.13, 0.56, 0.3, 0.26, 0, 0.5) },
  firerack: { name: "Боевая одежда", pool: "fire12", cells: () => cols(2, 0.36, 0.3, 0.3, 0.24, 0, 0.5), lid: () => {} },
  rocketbox: { prize: true, name: "Ящик с оружием", pool: "arms12", cells: () => cols(1.5, 0.5, 0.2, 0.26, 0.3, 0, 0.5), lid: (b) => b.box("plain", 0x14120e, 0, 0.565, 0, 1.56, 0.012, 0.46).frame(0, 0.57, -0.28, -1.2, 0, 0, () => b.box("wood", 0x545f40, 0, 0, 0.29, 1.74, 0.05, 0.58)) },
});
