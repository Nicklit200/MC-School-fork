// Who is still on the old airfield: those who wait for their flight, and those who have loaded the cases. From above one knows them
// at once: the ones by what they have packed for a holiday, the others by orange vests with bands that shine.
import { ball, box, cyl, human, torus } from "./models.js";

const P = Math.PI;
const SHIRT = [0xe0a83c, 0x3f8a9a, 0xd8d0bc, 0xb8485a, 0x6a8a4a], PANTS = [0xc8b48a, 0x3a4656, 0x5a4a3c, 0xd8d4c8, 0x46505a], PILLOW = [0x4a7ab8, 0xc84a5a, 0x8a5ab0, 0xe0c04a, 0x4aa07a];
export const FOLK12 = {
  passenger(base, v) {
    const lady = v % 2 === 1;
    return human({ ...base, female: lady, hair: lady ? [4, 3][v >> 2] ?? 4 : [0, 1, 5][v % 3], top: SHIRT[v], pants: PANTS[v], bare: v !== 2, hat: v === 0 || v === 3 ? 0xe8d8a8 : 0, cap: v === 4 ? 0x3a6a8a : 0, more(k, part) {
      if (part !== "torso") return;
      // A pillow for the neck, a camera, a pack for what may go on board.
      if (v % 3 !== 2) k.add("plain", torus, PILLOW[v], [0, 0.53, 0.01], [0.33, 0.3, 0.95], [P / 2 - 0.12, 0, 0]);
      if (v % 2 === 0) k.add("plain", ball, [0xc8502c, 0x2f5a7a, 0x4a6a3a][v >> 1], [0, 0.26, -0.2], [0.34, 0.46, 0.26]).add("plain", box, 0x2a2420, [-0.11, 0.28, 0.11], [0.035, 0.42, 0.04], [0.06, 0, 0]).add("plain", box, 0x2a2420, [0.11, 0.28, 0.11], [0.035, 0.42, 0.04], [0.06, 0, 0]);
      else k.add("plain", box, 0x16181a, [0.04, 0.18, 0.15], [0.12, 0.08, 0.07]).add("shiny", cyl, 0x9ab0c0, [0.04, 0.18, 0.19], [0.055, 0.04, 0.055], [P / 2, 0, 0]);
    } });
  },
  loader(base, v) {
    return human({ ...base, torn: false, wide: 1.2, top: 0xe8641c, hivis: true, pants: 0x2f4a6a, boots: 0x1c1a18, gloves: 0xd8b84a, eyes: 0xffc04a, ...(v % 2 ? { helmet: 0xf0c42c } : { cap: 0x2f4a6a, capTrim: 0xe8641c }), more(k, part) {
      if (part === "head") for (const i of [-1, 1]) k.add("shiny", cyl, 0xd83020, [i * 0.125, 0.14, -0.005], [0.11, 0.06, 0.11], [0, 0, P / 2]);
      if (part === "torso") { k.add("glow", box, 0xe8f04a, [0.12, 0.38, 0.165], [0.04, 0.24, 0.02], [-0.2, 0, 0]).add("glow", box, 0xe8f04a, [-0.12, 0.38, 0.165], [0.04, 0.24, 0.02], [-0.2, 0, 0]).add("plain", box, 0xf4f0e4, [0, 0.4, -0.185], [0.3, 0.1, 0.02]); }
    } });
  },
};
