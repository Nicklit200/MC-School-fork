// What can be had in the trading city and nowhere else: gold and stones, what the armourer keeps under his table, and what the
// old man sells for the yard. Drawn once, for the picture in the bag, for the hand of the hero and for the grass at home.
const P = Math.PI, E = P / 2, { sin, cos } = Math, both = (fn) => { fn(-1); fn(1); };
const GOLDEN = 0xf0bc40, STEEL = 0xc8d2d6, DARK = 0x23292c;
// He stands in gardens and smiles.
export function gnome(b, k = 1, x = 0, y = 0, z = 0) {
  b.frame(x, y, z, 0, 0, 0, () => { b.lathe("*plain", 0x3a6ab8, [[0.14, 0], [0.16, 0.1], [0.13, 0.26], [0.07, 0.34]], 0, 0.04, 0, 12).ball("*plain", 0xe8b890, 0, 0.42, 0.01, 0.085, 0.085, 0.085, 10, 7).ball("*plain", 0xf4f0e8, 0, 0.35, 0.05, 0.085, 0.1, 0.06, 9, 6).lathe("*plain", 0xd8342a, [[0.105, 0], [0.09, 0.08], [0.04, 0.22], [0, 0.32]], 0, 0.45, -0.01, 11, -0.12).ball("*plain", 0xe09a7a, 0, 0.41, 0.09, 0.02, 0.02, 0.02, 6, 4); both((s) => b.soft("*plain", 0x3a2a20, s * 0.065, 0, 0.03, 0.09, 0.06, 0.15, 0.02).rod("*plain", 0x3a6ab8, s * 0.12, 0.29, 0.02, s * 0.14, 0.17, 0.1, 0.032, 6).ball("plain", 0x181410, s * 0.032, 0.44, 0.08, 0.01, 0.012, 0.008, 5, 3)); b.rod("grain", 0x9a7048, 0.17, 0, 0.12, 0.17, 0.46, 0.12, 0.012, 5).cyl("*metal", 0x3a3e40, 0.17, 0.42, 0.12, 0.035, 0.02, 7).cyl("!plain", 0xffc860, 0.17, 0.34, 0.12, 0.028, 0.08, 7); }, k);
  return b;
}
// He stands on one leg and is pink.
export function flamingo(b) {
  const c = 0xf07a9a, d = 0xd85a80; b.rod("*metal", 0xe0a090, 0.02, 0, 0, 0.02, 0.62, 0, 0.012, 5).rod("*metal", 0xe0a090, -0.04, 0.34, 0.02, 0, 0.62, 0, 0.012, 5).rod("*metal", 0xe0a090, -0.04, 0.34, 0.02, 0.06, 0.3, 0.02, 0.011, 5);
  b.ball("*plain", c, 0, 0.74, -0.02, 0.13, 0.13, 0.2, 12, 8).ball("*plain", d, 0, 0.78, -0.12, 0.1, 0.1, 0.15, 10, 6).ball("*plain", d, 0, 0.72, -0.24, 0.05, 0.05, 0.09, 8, 5);
  const neck = [[0, 0.8, 0.14], [0, 0.92, 0.23], [0, 1.06, 0.2], [0, 1.16, 0.12], [0, 1.24, 0.13], [0, 1.27, 0.2]]; for (let i = 0; i < 5; i++) b.rod("*plain", c, ...neck[i], ...neck[i + 1], 0.034 - i * 0.002, 7); b.ball("*plain", c, 0, 1.27, 0.22, 0.05, 0.05, 0.065, 9, 6).rod("*plain", 0x1c1a1a, 0, 1.26, 0.27, 0, 1.19, 0.33, 0.02, 6, 0.012); both((s) => b.ball("*plain", 0x141210, s * 0.04, 1.285, 0.235, 0.01, 0.01, 0.01, 5, 3)); b.cyl("grain", 0x8a6a4a, 0, 0, 0, 0.12, 0.03, 10);
}
// Of stone, and nobody has ever seen it blink.
export function owl(b) {
  const c = 0xb8b4aa, d = 0x9a968c; b.lathe("rock", d, [[0.2, 0], [0.18, 0.1], [0.15, 0.12]], 0, 0, 0, 10).lathe("rock", c, [[0.13, 0.12], [0.18, 0.28], [0.17, 0.44], [0.14, 0.54]], 0, 0, 0, 12, 0, 0, 0, 1, 0.85).ball("rock", c, 0, 0.62, 0.01, 0.16, 0.14, 0.14, 12, 8);
  both((s) => { b.cyl("rock", d, s * 0.065, 0.63, 0.11, 0.055, 0.04, 12, 0.05, E).ball("*plain", 0xe8a020, s * 0.065, 0.63, 0.145, 0.03, 0.03, 0.015, 8, 5).ball("*plain", 0x141210, s * 0.065, 0.63, 0.156, 0.014, 0.014, 0.008, 6, 4).cyl("rock", c, s * 0.1, 0.71, 0, 0.045, 0.12, 5, 0.005).ball("rock", d, s * 0.16, 0.36, 0, 0.05, 0.17, 0.11, 8, 6); }); b.cyl("rock", d, 0, 0.58, 0.135, 0.025, 0.05, 5, 0.004, 2.6); for (let i = 0; i < 5; i++) b.ball("rock", d, -0.06 + (i % 3) * 0.06, 0.4 - ((i / 3) | 0) * 0.08, 0.145, 0.028, 0.035, 0.015, 6, 4);
}
// Picture and hand: how it is drawn, and how far it turns to the side for the picture.
export const CURIOS = {
  gold: [(b) => { b.ring("*metal", GOLDEN, 0, 0.3, 0, 0.26, 0.03, 1.25, 0, 0.1, 26, 6); for (let i = 0; i < 9; i++) { const a = P * 0.72 + (i / 8) * P * 0.56; b.ring("*metal", GOLDEN, sin(a) * 0.0 + cos(a) * 0.26, 0.3 + sin(a) * 0.2, 0.02, 0.012, 0.006, 0, 0, 0, 6, 3); } b.ring("*metal", 0xf8d060, 0.18, 0.1, 0.2, 0.11, 0.024, 0.3, 0.4, 0, 20, 6).ball("*plain", 0xe8f4ff, 0.24, 0.17, 0.24, 0.045, 0.045, 0.045, 7, 5).ring("*metal", 0xf0b83c, -0.16, 0.08, 0.22, 0.13, 0.03, 0.1, 0, 0, 22, 6).ring("*metal", 0xf8cc58, 0.02, 0.05, 0.3, 0.09, 0.02, 0, 0, 0, 18, 5).ball("*plain", 0xe8283c, 0, 0.02, 0.02, 0.05, 0.06, 0.03, 8, 5); }, -0.3],
  gem: [(b) => { for (const [x, y, z, c, r, t] of [[-0.16, 0.2, 0.02, 0xf02a44, 0.17, 0.3], [0.19, 0.15, 0.06, 0x2a80ff, 0.14, 0.9], [0.02, 0.11, 0.26, 0x2ade78, 0.11, 0.1]]) b.frame(x, y, z, 0.35, t, 0, () => b.cyl("*plain", c, 0, -r * 0.95, 0, 0.004, r * 0.95, 8, r).cyl("*plain", c, 0, 0, 0, r, r * 0.38, 8, r * 0.62).cyl("*plain", 0xffffff, 0, r * 0.385, 0, r * 0.3, 0.004, 8)); }, -0.2],
  // An old cavalry sabre: long, bent, a brass guard.
  sabre: [(b) => { b.rod("plain", 0x2c1a14, 0, -0.14, 0, 0, 0.08, 0.01, 0.026, 7).ball("*metal", GOLDEN, 0, -0.16, 0, 0.036, 0.03, 0.036, 8, 5).box("*metal", GOLDEN, 0, 0.09, 0.02, 0.05, 0.03, 0.16).bar("*metal", GOLDEN, 0, 0.1, 0.09, 0, -0.03, 0.1, 0.016).bar("*metal", GOLDEN, 0, -0.03, 0.1, 0, -0.15, 0.02, 0.016); const at = (t) => [0, 0.12 + t * 0.92, 0.01 + sin(t * 1.35) * 0.13 - t * 0.02]; for (let i = 0; i < 7; i++) b.bar("*metal", i % 2 ? STEEL : 0xd4dcde, ...at(i / 7), ...at((i + 1) / 7), 0.014, 0.07 - i * 0.006); }, 0.9],
  // A carbine with a tube at its mouth: whoever is hit hears nothing.
  carbine: [(b) => { b.box("grain", 0x4a3424, 0, -0.4, 0.075, 0.065, 0.42, 0.13, -0.16).box("*metal", 0x39434a, 0, -0.02, 0, 0.07, 0.34, 0.11).box("grain", 0x4a3424, 0, 0.3, 0.02, 0.07, 0.34, 0.08).rod("*metal", 0x59666e, 0, 0.3, -0.015, 0, 0.86, -0.015, 0.022, 8).rod("*metal", DARK, 0, 0.74, -0.015, 0, 1.1, -0.015, 0.045, 10).box("*metal", DARK, 0, 0.0, 0.1, 0.045, 0.12, 0.16, 0.2).rod("*metal", DARK, 0, 0.0, -0.095, 0, 0.34, -0.095, 0.034, 9).cyl("*metal", DARK, 0, 0.32, -0.095, 0.03, 0.06, 9, 0.048).cyl("*plain", 0x3a8ad8, 0, 0.375, -0.095, 0.04, 0.01, 9).box("grain", 0x3c2a1e, 0, -0.1, 0.12, 0.05, 0.1, 0.14); }, 0.9],
  visor: [(b) => { b.lathe("*plain", 0x2c3a46, [[0.4, 0.02], [0.43, 0.14], [0.4, 0.34], [0.28, 0.5], [0.1, 0.57], [0, 0.58]], 0, 0, 0, 20, 0, 0, 0, 0.94, 1.08).box("*plain", 0x1a2228, 0, 0.27, 0.41, 0.6, 0.06, 0.08); b.frame(0, 0.24, 0.44, 0.1, 0, 0, () => b.box("*plain", 0x8ac0dc, 0, -0.34, 0, 0.52, 0.36, 0.02).box("*metal", 0x3a464e, 0, -0.36, 0.005, 0.56, 0.03, 0.03).box("*plain", 0xd8f0fa, -0.14, -0.22, 0.012, 0.06, 0.2, 0.004, 0, 0, 0.4)); both((s) => b.cyl("*metal", 0x8a969c, s * 0.4, 0.2, 0.1, 0.06, 0.06, 12, 0.06, 0, 0, E)); }, -0.5],
  // Plates from neck to belly, a collar that reaches to the ears.
  suit: [(b) => { b.soft("fabric", 0x4e5c36, 0, 0, 0, 0.74, 0.62, 0.36, 0.1).soft("*plain", 0x66753f, 0, 0.18, 0.17, 0.54, 0.4, 0.09, 0.05).soft("*plain", 0x66753f, 0, -0.02, 0.16, 0.5, 0.18, 0.09, 0.04).lathe("fabric", 0x4e5c36, [[0.24, 0], [0.27, 0.12], [0.24, 0.16], [0.2, 0.1]], 0, 0.58, 0, 16, 0, 0, 0, 1, 0.8); both((s) => b.soft("*plain", 0x66753f, s * 0.42, 0.36, 0, 0.24, 0.26, 0.34, 0.09, 0, 0, s * -0.3).soft("fabric", 0x4e5c36, s * 0.44, 0.02, 0, 0.18, 0.36, 0.22, 0.07, 0, 0, s * 0.1)); for (let i = 0; i < 3; i++) b.box("*metal", 0xc8b060, -0.16 + i * 0.16, 0.14, 0.215, 0.05, 0.05, 0.02); b.box("*plain", 0xe0c040, 0, 0.46, 0.215, 0.3, 0.08, 0.01); }, -0.35],
  // The second sheet of the plan: a car with a ram before it and plates at its side.
  plan2: [(b) => b.frame(0, 0, 0, 0.95, 0, 0, () => {
    const line = (x, z, w, d) => b.box("!plain", 0xb8dcf8, x, 0.008, z, w, 0.004, d); b.box("*plain", 0x2a5fa4, 0, 0, 0, 0.94, 0.008, 0.64); for (const s of [-1, 1]) b.cyl("*plain", 0x3a72ba, s * 0.48, 0.034, -0.32, 0.034, 0.64, 9, 0.034, E);
    for (const z of [-0.28, 0.28]) line(0, z, 0.84, 0.01); for (const x of [-0.42, 0.42]) line(x, 0, 0.01, 0.56); line(0.02, 0.08, 0.5, 0.016); line(-0.23, 0.01, 0.016, 0.14); line(0.27, 0.03, 0.016, 0.1); line(0.02, -0.02, 0.5, 0.012); line(-0.02, -0.13, 0.3, 0.014); line(-0.17, -0.075, 0.014, 0.11); line(0.13, -0.075, 0.014, 0.11); line(-0.02, -0.075, 0.01, 0.11);
    for (const x of [-0.11, 0.15]) b.ring("!plain", 0xb8dcf8, x, 0.012, 0.1, 0.055, 0.007, 0, 0, 0, 16, 3); b.bar("!plain", 0xffd060, 0.31, 0.012, 0.11, 0.38, 0.012, -0.02, 0.022).bar("!plain", 0xffd060, 0.38, 0.012, -0.02, 0.38, 0.012, 0.12, 0.022); for (const x of [-0.16, -0.05, 0.06, 0.17]) b.box("!plain", 0xffd060, x, 0.009, 0.03, 0.08, 0.004, 0.05);
    line(-0.3, 0.2, 0.16, 0.008); line(-0.3, 0.23, 0.1, 0.008); line(0.24, 0.2, 0.22, 0.008);
  }), -0.35],
  gnome: [(b) => gnome(b, 1.15), -0.4], flamingo: [flamingo, 0.7], owl: [owl, -0.4],
};
// In the yard: what stands there, how much room it takes, how big it is.
export const DECOR = { gnome: { draw: (b) => gnome(b, 1.05), r: 0.24 }, flamingo: { draw: flamingo, r: 0.24 }, owl: { draw: owl, r: 0.28 } };
// What the hero looks like in it: a helmet with a pane before the face, plates and a collar. See survivor() in models.js.
export const clad = (gear, { ball, box, cyl, torus }) => (k, part, w) => {
  if (part === "head" && gear.head?.k === "visor") k.add("shiny", box, 0x7fb4d0, [0, 0.12, 0.16], [0.22, 0.2, 0.012], [-0.08, 0, 0]).add("plain", box, 0x1a2228, [0, 0.225, 0.15], [0.26, 0.03, 0.05]);
  if (part === "torso" && gear.body?.k === "suit") { k.add("plain", torus, 0x4e5c36, [0, 0.55, 0.01], [0.36, 0.3, 0.9], [E, 0, 0]).add("plain", box, 0x66753f, [0, 0.3, 0.17], [0.3 * w, 0.3, 0.05]).add("plain", box, 0xe0c040, [0, 0.42, 0.198], [0.16, 0.05, 0.006]); for (const i of [-1, 1]) k.add("plain", ball, 0x66753f, [i * 0.25 * w, 0.45, 0], [0.22, 0.2, 0.26]); }
  if (part === "sleeve" && gear.body?.k === "suit") k.add("plain", cyl, 0x4e5c36, [0, -0.13, 0], [0.17, 0.2, 0.18]);
};
