// What he has in his hands while he builds: every tool is drawn around the place where the hand holds it. Its handle points
// up, to the side of the thumb, and what it works with looks to -z, away from him.
import { Batch } from "./batch.js";

const P = Math.PI, E = P / 2, ASH = 0xdcae74, OAK = 0x9a6a42, STEEL = 0xb9c3c8, DARK = 0x3b444a, EDGE = 0xe4ecf0, RED = 0xb8342a, BRASS = 0xd0a040;
// A handle that is thicker where the hand lies, along y.
const haft = (b, hex, y0, y1, r, name = "grain") => { const l = y1 - y0; b.lathe(name, hex, [[0, 0], [r * 0.86, 0.004], [r * 1.12, l * 0.08], [r, l * 0.24], [r * 0.82, l * 0.6], [r * 0.9, l], [0, l]], 0, y0, 0, 10, 0, 0, 0, 0.82, 1.12); };
export const TOOLS = {
  hammer(b) {
    haft(b, ASH, -0.1, 0.2, 0.0155);
    b.box("plain", 0x3a2c22, 0, -0.1, 0, 0.0262, 0.008, 0.035);
    b.soft("*metal", DARK, 0, 0.176, -0.012, 0.03, 0.034, 0.062, 0.006).cyl("*metal", STEEL, 0, 0.193, -0.058, 0.0135, 0.034, 12, 0.0125, E).cyl("*metal", EDGE, 0, 0.193, -0.077, 0.0168, 0.012, 14, 0.0168, E);
    // The claw at the back.
    for (const s of [-1, 1]) b.bar("*metal", STEEL, s * 0.008, 0.2, 0.012, s * 0.013, 0.182, 0.07, 0.011, 0.009);
    b.box("*metal", BRASS, 0, 0.2, -0.008, 0.012, 0.012, 0.02);
  },
  // Long, for both hands: the other one holds it 0.3 m further down.
  sledge(b) { haft(b, ASH, -0.42, 0.42, 0.018); b.soft("*metal", DARK, 0, 0.38, 0, 0.075, 0.078, 0.19, 0.012).cyl("*metal", EDGE, 0, 0.418, -0.1, 0.034, 0.014, 14, 0.031, E).cyl("*metal", EDGE, 0, 0.418, 0.1, 0.034, 0.014, 14, 0.031, E); },
  mallet(b) { haft(b, OAK, -0.1, 0.18, 0.015); b.soft("grain", 0xd8a868, 0, 0.15, 0, 0.066, 0.075, 0.13, 0.012); for (const s of [-1, 1]) b.box("plain", 0x7a5030, 0, 0.152, s * 0.0655, 0.056, 0.066, 0.002); },
  // Heavy, on the anvil.
  smith(b) { haft(b, ASH, -0.12, 0.24, 0.0165); b.soft("*metal", 0x4a5258, 0, 0.21, 0, 0.05, 0.05, 0.125, 0.008).box("*metal", EDGE, 0, 0.213, -0.065, 0.044, 0.044, 0.006); },
  // The blade of the trowel is flat: its lower side looks to -z.
  trowel(b) {
    haft(b, OAK, -0.075, 0.052, 0.0165);
    b.cyl("*metal", BRASS, 0, 0.05, 0, 0.0125, 0.016, 10).bar("*metal", STEEL, 0, 0.062, 0, 0, 0.082, -0.034, 0.0095).bar("*metal", STEEL, 0, 0.082, -0.034, 0, 0.12, -0.04, 0.0095, 0.007);
    const y0 = 0.092, y1 = 0.292, z = -0.046;
    b.loft("*metal", STEEL, [[-1, 0], [1, 0]].map(([s]) => [[0, y1, z + s * 0.0016], [0.058, y0 + 0.052, z + s * 0.0016], [0.046, y0, z + s * 0.0016], [-0.046, y0, z + s * 0.0016], [-0.058, y0 + 0.052, z + s * 0.0016]]), { crease: 0.9 });
  },
  // The saw goes forward along -z, its teeth down (away from the thumb).
  saw(b) {
    b.soft("grain", OAK, 0, -0.055, 0.004, 0.024, 0.105, 0.034, 0.01).soft("grain", OAK, 0, 0.036, -0.026, 0.023, 0.03, 0.09, 0.009).soft("grain", OAK, 0, -0.07, -0.03, 0.023, 0.026, 0.09, 0.009).soft("grain", OAK, 0, -0.06, -0.068, 0.022, 0.12, 0.028, 0.008);
    const z0 = -0.07, z1 = -0.6;
    b.loft("*metal", EDGE, [-1, 1].map((s) => [[s * 0.0011, 0.042, z0], [s * 0.0011, -0.082, z0], [s * 0.0011, -0.062, z1], [s * 0.0011, 0.006, z1]]), { crease: 0.9 });
    b.bar("*metal", STEEL, 0, 0.044, z0, 0, 0.008, z1, 0.0045, 0.007);
    for (let i = 0; i < 44; i++) { const u = i / 43, z = z0 - 0.012 + (z1 - z0 + 0.02) * u, y = -0.082 + 0.02 * u; b.box("*metal", STEEL, 0, y - 0.0052, z, 0.003, 0.006, 0.0055, 0.7); }
    for (const [y, z] of [[0.012, -0.095], [-0.05, -0.095]]) b.cyl("*metal", BRASS, 0, y - 0.012, z, 0.008, 0.026, 10, 0.008, 0, 0, E);
  },
  // A brace: it turns around the line of its bit, which looks to -z. The hand holds the grip that runs around that line.
  brace(b) {
    const r = 0.092;
    b.rod("*metal", STEEL, 0, 0, 0.1, 0, 0, 0.066, 0.0085, 8).bar("*metal", STEEL, 0, 0, 0.07, r, 0, 0.058, 0.0125).rod("*metal", STEEL, r, 0, 0.062, r, 0, -0.062, 0.0075, 8).bar("*metal", STEEL, 0, 0, -0.07, r, 0, -0.058, 0.0125).rod("*metal", STEEL, 0, 0, -0.066, 0, 0, -0.115, 0.0085, 8);
    b.lathe("grain", ASH, [[0, 0], [0.013, 0.002], [0.0175, 0.03], [0.0175, 0.062], [0.013, 0.09], [0, 0.092]], r, 0, 0.046, 11, -E);
    b.lathe("*metal", DARK, [[0, 0], [0.0165, 0], [0.018, 0.018], [0.012, 0.046], [0, 0.046]], 0, 0, -0.112, 12, -E).rod("*metal", EDGE, 0, 0, -0.15, 0, 0, -0.235, 0.0042, 6);
  },
  knob(b) { b.lathe("grain", OAK, [[0, 0], [0.024, 0.003], [0.036, 0.016], [0.034, 0.03], [0.018, 0.042], [0, 0.043]], 0, 0, 0.142, 14, -E); },
  driver(b) { b.lathe("*plain", RED, [[0, 0], [0.013, 0.003], [0.0165, 0.022], [0.0145, 0.07], [0.0165, 0.088], [0.009, 0.1], [0, 0.1]], 0, 0, 0.05, 12, -E).rod("*metal", EDGE, 0, 0, -0.045, 0, 0, -0.17, 0.0034, 7); },
  wrench(b) {
    b.soft("*metal", STEEL, 0, -0.1, 0, 0.0095, 0.27, 0.021, 0.004).box("*metal", 0x8c979c, 0, -0.07, 0, 0.0105, 0.19, 0.009);
    for (const s of [-1, 1]) b.bar("*metal", STEEL, 0, 0.155, s * 0.013, 0, 0.21, s * 0.022, 0.011, 0.017);
    b.soft("*metal", STEEL, 0, 0.145, 0, 0.0115, 0.032, 0.046, 0.005);
  },
  // A brush for whitewash: its bristles look to -z.
  brush(b) { haft(b, ASH, -0.1, 0.09, 0.0125); b.soft("grain", ASH, 0, 0.082, -0.004, 0.105, 0.035, 0.026, 0.007).box("*metal", BRASS, 0, 0.114, -0.006, 0.108, 0.02, 0.029).box("straw", 0xf0dca8, 0, 0.133, -0.009, 0.1, 0.056, 0.022, 0.12).box("plain", 0xf4efe2, 0, 0.172, -0.012, 0.098, 0.02, 0.021, 0.18); },
  roller(b) { haft(b, RED, -0.1, 0.02, 0.0145, "*plain"); b.rod("*metal", STEEL, 0, 0.02, 0, 0, 0.1, -0.014, 0.004, 6).rod("*metal", STEEL, 0, 0.1, -0.014, 0.12, 0.112, -0.016, 0.004, 6).rod("*metal", STEEL, 0.12, 0.112, -0.016, 0.12, 0.16, -0.03, 0.004, 6).cyl("fabric", 0xf4efe2, 0, 0.132, -0.032, 0.029, 0.22, 14, 0.029, 0, 0, E); },
  // The plane lies on the board: its sole looks to -y here, it goes to -z.
  plane(b) { b.soft("grain", 0xc88a50, 0, 0, 0, 0.066, 0.056, 0.25, 0.008).box("*metal", STEEL, 0, 0, -0.03, 0.05, 0.1, 0.006, -0.72).soft("grain", OAK, 0, 0.05, -0.014, 0.04, 0.05, 0.03, 0.008, -0.72).lathe("grain", OAK, [[0.012, 0], [0.018, 0.024], [0.017, 0.038], [0, 0.046]], 0, 0.054, -0.094, 11).soft("grain", OAK, 0, 0.05, 0.078, 0.026, 0.09, 0.034, 0.011, 0.25); },
  // Both hands hold it: at the grip, and 0.42 m further down. Its blade is at the lower end.
  spade(b) { b.rod("grain", ASH, 0, 0.1, 0, 0, -0.72, 0, 0.0165, 9).cyl("grain", OAK, 0, 0.09, 0, 0.0175, 0.13, 10, 0.0175, 0, 0, E).lathe("*metal", DARK, [[0.021, 0], [0.017, 0.16], [0, 0.16]], 0, -0.78, 0, 10); b.loft("*metal", 0x8f9ba1, [-1, 1].map((s) => [[0, -1.06, s * 0.0022 - 0.008], [0.076, -1, s * 0.0022], [0.092, -0.76, s * 0.0022 + 0.004], [-0.092, -0.76, s * 0.0022 + 0.004], [-0.076, -1, s * 0.0022]]), { crease: 0.9 }).box("*metal", EDGE, 0, -1.035, -0.006, 0.09, 0.02, 0.006); },
  match(b) { b.box("grain", 0xf0d8a8, 0, -0.03, 0, 0.0035, 0.075, 0.0035).ball("plain", 0x7a2a1c, 0, 0.049, 0, 0.0042, 0.0062, 0.0042, 7, 5); },
  torch(b) { b.rod("bark", 0xc89a70, 0, -0.16, 0, 0, 0.17, 0, 0.014, 8).lathe("fabric", 0x4a3a2a, [[0.014, 0], [0.026, 0.02], [0.029, 0.07], [0.02, 0.1], [0, 0.104]], 0, 0.14, 0, 9); },
  sponge(b) { b.soft("fabric", 0xe8c868, 0, 0, 0, 0.13, 0.085, 0.042, 0.014); },
  rag(b) { b.soft("fabric", 0xd86a4a, 0, 0, 0, 0.17, 0.12, 0.022, 0.01).soft("fabric", 0xe07a58, 0.03, 0.04, 0.006, 0.11, 0.07, 0.02, 0.009, 0, 0, 0.4); },
  can(b) { b.lathe("*metal", 0x5f8a80, [[0.075, 0], [0.085, 0.15], [0.05, 0.19], [0, 0.19]], 0, -0.2, -0.02, 13).bar("*metal", 0x5f8a80, 0, -0.14, -0.1, 0, 0.02, -0.29, 0.024).lathe("*metal", BRASS, [[0.012, 0], [0.034, 0.03], [0.036, 0.036], [0, 0.036]], 0, 0.005, -0.285, 11, -0.9).ring("*metal", DARK, 0, -0.03, -0.01, 0.062, 0.008, 0, 0, E, 14, 6); },
  // A flat plate on a long rod: with it he draws the slag off the metal.
  skimmer(b) { b.rod("grain", ASH, 0, 0, 0.2, 0, 0, -0.06, 0.013, 8).rod("*metal", DARK, 0, 0, -0.06, 0, -0.01, -0.56, 0.007, 6).cyl("*plain", 0x4e565b, 0, -0.018, -0.62, 0.066, 0.01, 16).ring("*plain", 0x727d83, 0, -0.013, -0.62, 0.066, 0.004, 0, 0, 0, 16, 5); },
  tongs(b) { for (const s of [-1, 1]) b.bar("*metal", DARK, s * 0.012, -0.01, 0.1, s * -0.008, 0, -0.36, 0.011).bar("*metal", DARK, s * -0.008, 0, -0.36, s * 0.018, 0, -0.42, 0.011).bar("*metal", DARK, s * 0.018, 0, -0.42, s * 0.012, 0, -0.5, 0.013); b.cyl("*metal", BRASS, 0, -0.01, -0.33, 0.01, 0.02, 9); },
};
// One of them as a thing of its own.
export function tool(name) {
  const b = new Batch();
  b.on({ name: "tool" }, () => { b.at(0, 0, 0, 5); TOOLS[name](b); });
  const g = b.mesh();
  g.traverse((m) => { if (m.isMesh) { m.geometry.translate(0, -5, 0); m.frustumCulled = false; m.castShadow = true; } });
  g.visible = false;
  g.userData.name = name;
  return g;
}
