// What he brings from under the ground: two cards for the readers, and the first sheet of the plan. Drawn once, for the hand of
// the dead, for the table in the vault, for a shelf and for the picture in the bag. They lie flat, their top looks upwards.
export const BLUE7 = 0x3a9aff, RED7 = 0xff3a24;
const P = Math.PI;
export const card = (b, hex) => b.box("*plain", 0xf0f0e8, 0, 0, 0, 0.22, 0.014, 0.14).box("!plain", hex, 0, 0.014, -0.02, 0.2, 0.006, 0.075).box("plain", 0x14181a, 0, 0.0145, 0.045, 0.2, 0.003, 0.022).box("*plain", 0xe8d8b0, -0.065, 0.02, -0.02, 0.05, 0.004, 0.055);
// A big blue sheet with white lines, its ends still rolled up. It shows the block of an engine.
export function sheet(b) {
  b.box("*plain", 0x2a5fa4, 0, 0, 0, 0.94, 0.008, 0.6);
  for (const s of [-1, 1]) b.cyl("*plain", 0x3a72ba, s * 0.48, 0.03, -0.3, 0.032, 0.6, 9, 0.032, P / 2, 0, 0);
  for (const [x, z, w, d] of [[0, -0.26, 0.84, 0.008], [0, 0.26, 0.84, 0.008], [-0.42, 0, 0.008, 0.52], [0.42, 0, 0.008, 0.52], [-0.1, -0.12, 0.44, 0.012], [-0.1, 0.1, 0.44, 0.012], [-0.32, -0.01, 0.012, 0.22], [0.12, -0.01, 0.012, 0.22], [0.3, 0.18, 0.2, 0.01], [0.3, 0.14, 0.2, 0.006], [0.3, 0.22, 0.14, 0.006]]) b.box("!plain", 0xa8d0f4, x, 0.008, z, w, 0.003, d);
  for (let i = 0; i < 4; i++) b.ring("!plain", 0xa8d0f4, -0.25 + i * 0.1, 0.01, -0.01, 0.038, 0.004, 0, 0, 0, 14, 3);
}
export const PAPERS = { bluecard: (b) => card(b, BLUE7), redcard: (b) => card(b, RED7), plan: sheet };
// For the picture they stand upright: draw, and how far they turn to the side.
export const UPRIGHT = Object.fromEntries(Object.entries(PAPERS).map(([k, draw]) => [k, [(b) => b.frame(0, 0, 0, P / 2, 0, 0, () => draw(b)), k === "plan" ? -0.35 : -0.5]]));
