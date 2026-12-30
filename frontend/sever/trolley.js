import { rand } from "./dice.js";

const E = Math.PI / 2;
// A trolley: what he pushes who works here, and what flies at the hero. A few sheets of wire do for the basket.
export function trolley(b, o = {}) {
  const c = o.hex ?? 0xc2cace, red = o.grip ?? 0xc83a2c;
  for (const s of [-1, 1]) b.card("mesh", c, s * 0.24, 0.44, 0.02, 0.8, 0.46, E).rod("*metal", c, s * 0.24, 0.9, -0.42, s * 0.22, 0.94, 0.4, 0.013, 4).rod("*metal", c, s * 0.24, 0.16, -0.4, s * 0.24, 1, -0.5, 0.015, 4).rod("*metal", c, s * 0.24, 0.18, -0.38, s * 0.2, 0.2, 0.42, 0.014, 4);
  b.card("mesh", c, 0, 0.44, 0.42, 0.46, 0.46).card("mesh", c, 0, 0.44, 0, 0.48, 0.82, 0, { lean: -E }).box("*plain", red, 0, 0.985, -0.5, 0.56, 0.045, 0.045);
  for (const s of [-1, 1]) for (const z of [-0.36, 0.38]) b.cyl("plain", 0x1c1e20, s * 0.22, 0.02, z, 0.07, 0.04, 7, 0.07, 0, 0, E);
  if (o.full) b.box("plain", 0xc49a6a, -0.03, 0.47, 0.12, 0.32, 0.26, 0.26, 0, 0.2).box("*plain", [0xd86a4a, 0x4a8ab0, 0x6aa04a][Math.floor(rand() * 3)], 0.06, 0.47, -0.18, 0.24, 0.2, 0.2, 0, -0.3);
}
