// What makes Егор of somebody: a checked shirt with rolled up sleeves, braces, a belt with a hammer, and a beard like a shovel.
// k: the pieces of this part of him, w: how broad he is, see human() in models.js.
import { ball, box, cyl } from "./models.js";

export function woodsman(k, part, w) {
  const DARK = 0x4a1712, STRAP = 0xd8a24a, deep = 0.66 * 1.15;
  if (part === "torso") {
    // How thick he is at every height.
    const ring = (y, r, h, hex, out) => k.add("plain", cyl, hex, [0, y, 0], [2 * r * w * out, h, 2 * r * deep * out]);
    for (const [y, r] of [[0.04, 0.177], [0.13, 0.177], [0.22, 0.177], [0.31, 0.196], [0.4, 0.209]]) ring(y, r, 0.026, DARK, 1.012);
    for (const z of [-1, 1]) for (const x of [-0.13, 0, 0.13]) k.add("plain", box, DARK, [x * w, 0.22, z * deep * (0.183 - Math.abs(x) * 0.36)], [0.024, 0.44, 0.03], [z * -0.03, 0, 0]);
    // Braces: straight in front, crossed on his back, over both shoulders.
    for (const i of [-1, 1]) {
      k.add("plain", box, STRAP, [i * 0.088 * w, 0.22, deep * 0.186], [0.036, 0.47, 0.03], [-0.03, 0, i * 0.03]).add("plain", box, STRAP, [i * 0.045, 0.24, -deep * 0.193], [0.036, 0.5, 0.03], [0.03, 0, i * 0.24]);
      k.add("plain", box, STRAP, [i * 0.098 * w, 0.476, 0], [0.036, 0.03, deep * 0.36], [0, 0, i * -0.5]).add("shiny", box, 0xd8c070, [i * 0.088 * w, 0.03, deep * 0.2], [0.04, 0.045, 0.02]);
    }
    ring(-0.03, 0.18, 0.055, 0x5c3a22, 1.05);
    k.add("shiny", box, 0xc8b070, [0, -0.03, deep * 0.19], [0.06, 0.045, 0.02]).add("plain", box, 0x7a5030, [-0.19 * w, -0.08, 0.05], [0.06, 0.13, 0.12]);
    k.add("wood", cyl, 0xd8b078, [0.205 * w, -0.1, 0.03], [0.026, 0.24, 0.026], [0.1, 0, 0]).add("shiny", box, 0x8a949a, [0.205 * w, 0.02, 0.03], [0.045, 0.045, 0.13], [0.1, 0, 0]);
  }
  if (part === "sleeve") for (const y of [-0.07, -0.15, -0.22]) k.add("plain", cyl, DARK, [0, y, 0], [0.16, 0.022, 0.16]);
  if (part === "arm") k.add("plain", cyl, 0xc84a34, [0, 0.005, 0], [0.165, 0.06, 0.165]).add("plain", cyl, DARK, [0, -0.02, 0], [0.168, 0.016, 0.168]);
  if (part === "head") k.add("plain", ball, 0xb4541c, [0, 0.012, 0.062], [0.205, 0.2, 0.17]).add("plain", ball, 0xa34a18, [0, -0.05, 0.085], [0.145, 0.17, 0.12]).add("plain", box, 0xc4642a, [0, 0.082, 0.128], [0.12, 0.03, 0.03]);
}
