// The homes of the people. First a tent, and around it a house of his own that grows log by log, every trade in its own way:
// the gunsmith builds plain and dark, the carpenter the finest log house of the yard, the smelter with stone and sheet metal,
// the mechanic from what is left of a bus, the farmer white and blue under a roof of straw.
import * as T from "three";
import { FACES, Kit, M, ball, box, clone, coarsely, cone, cyl, fuse, human, torus } from "./models.js";
import { living } from "./folk3d.js";
import { apart, rand } from "./dice.js";

const P = Math.PI, any = (a) => a[Math.floor(rand() * a.length)];
// door: where the middle of his door is, top: the end of the chimney. Seen from the middle of the house, its front is +z.
export const HOMES = {
  gunsmith: { door: 0, top: [-0.9, 3.25, -0.5] },
  carpenter: { door: -0.22, top: [-0.85, 3.3, -0.55] },
  smelter: { door: -0.2, top: [0.62, 3.2, -0.45] },
  mechanic: { door: -0.35, top: [0.85, 3.05, -0.7] },
  farmer: { door: -0.2, top: [0.75, 3.3, -0.5] },
};
// Whoever lives here is drawn with one mesh instead of fifteen, like the crowd. The cloth of his vest has no picture then,
// only the colour it has on the whole.
const bodies = {}, CLOTH = [0.1, 0.09, 0.054];
// lit: how much he shines in the dark.
export function villager(k, lit = 0) {
  const real = living(FACES[k], { lit });
  if (real) return real;
  if (!bodies[k]) {
    const r = coarsely(() => human(FACES[k]));
    r.g.traverse((m) => { if (m.isMesh && m.material === M.atlas) { const { array } = m.geometry.attributes.color; for (let i = 0; i < array.length; i++) array[i] *= CLOTH[i % 3]; } });
    bodies[k] = fuse(r);
  }
  return clone(bodies[k]);
}
const kindOf = (k) => (FRAME[k] ? k : "gunsmith");

function floor(g, w, x = 0) { for (let i = 0; i < 7; i++) g.add("wood", box, any([0x9b8767, 0x8a775a, 0xa8926e]), [x - w / 2 + ((i + 0.5) * w) / 7, 0.08, 0], [w / 7 - 0.02, 0.08, 2.36]); }

// ---------- what grows, in the order in which it is put together. "step" comes after every piece of work. ----------
const FRAME = {
  gunsmith(g, step) {
    floor(g, 2.8); step();
    for (let y = 0; y < 8; y++) {
      const tone = y % 2 ? 0xb08a5e : 0x9c784f, h = 0.24 + y * 0.24;
      g.add("wood", box, tone, [0, h, -1.12], [2.7, 0.22, 0.12]); step();
      for (const x of [-1.32, 1.32]) { g.add("wood", box, tone, [x, h, 0], [0.12, 0.22, 2.3]); step(); }
      for (const x of [-0.92, 0.92]) { g.add("wood", box, tone, [x, h, 1.12], [0.86, 0.22, 0.12]); step(); }
    }
    for (const x of [-1.3, 1.3]) { for (let i = 0; i < 3; i++) g.add("wood", box, i % 2 ? 0x9c784f : 0x8a6a46, [x, 2.13 + i * 0.2, 0], [0.09, 0.2, 1.9 - i * 0.62]); step(); }
    g.add("brick", box, 0xc9aeb0, [-0.9, 2.75, -0.5], [0.34, 0.9, 0.34]); step();
    for (const i of [-1, 1]) { g.add("metal", box, 0x7a4a38, [0, 2.4, i * 0.68], [3.1, 0.08, 1.65], [i * 0.5, 0, 0]); step(); }
  },
  carpenter(g, step) {
    // Peeled logs that cross at the corners, with their pale ends. The boards for the next thing lie beside the house.
    const X = -0.22, W = 1.12, HONEY = [0xdccb92, 0xcdb982, 0xe8d9a4], end = new T.CircleGeometry(0.5, 9);
    const log = (x, y, z, long, across) => {
      const c = any(HONEY);
      g.add("wood", cyl, c, [x, y, z], [0.27, long, 0.27], across ? [0, 0, P / 2] : [P / 2, 0, 0]);
      for (const i of [-1, 1]) g.add("plain", end, 0xf6d9a4, across ? [x + (i * long) / 2 + i * 0.006, y, z] : [x, y, z + (i * long) / 2 + i * 0.006], [0.235, 0.235, 1], [0, across ? (i * P) / 2 : i > 0 ? 0 : P, 0]);
      step();
    };
    floor(g, 2.3, X); step();
    for (let y = 0; y < 7; y++) {
      const h = 0.25 + y * 0.25;
      log(X, h, -1.03, 2.62, true);
      for (const i of [-1, 1]) log(X + i * W, h + 0.125, 0, 2.36, false);
      for (const i of [-1, 1]) log(X + i * 0.865, h, 1.03, 0.89, true);
    }
    // The gables: boards upright under the slope.
    for (const z of [-1.05, 1.05]) { for (let i = -4; i <= 4; i++) { const tall = Math.max(0.1, 1.05 - Math.abs(i) * 0.235); g.add("wood", box, i % 2 ? 0xd2a062 : 0xe2b476, [X + i * 0.262, 1.98 + tall / 2, z], [0.25, tall, 0.07]); } step(); }
    g.add("brick", box, 0xd8b8b0, [-0.85, 2.8, -0.55], [0.34, 1, 0.34]).add("brick", box, 0xb99a94, [-0.85, 3.27, -0.55], [0.42, 0.1, 0.42]); step();
    // A roof of boards, laid in two layers.
    for (const i of [-1, 1]) for (let j = 0; j < 9; j++) { g.add("wood", box, any([0xc09a74, 0xaa8662, 0xd0ac84]), [X + i * 0.68, 2.62 + (j % 2) * 0.035, -1.16 + j * 0.305], [1.78, 0.05, 0.33], [0, 0, -i * 0.735]); if (j % 3 === 2) step(); }
  },
  smelter(g, step) {
    // Hewn stone, no two blocks alike, and whatever sheet metal could be found on top.
    const X = -0.2, STONE = [0xd8d2cc, 0xb4aeac, 0xf0e8e0, 0xc4bab4, 0xa09a9c], block = (x, y, z, w, d) => g.add("rock", box, any(STONE), [x, y, z], [w, 0.27, d], [rand() * 0.06 - 0.03, rand() * 0.09 - 0.045, rand() * 0.06 - 0.03]);
    const row = (a, b, y, z, along) => { for (let at = a; at < b - 0.1;) { let w = 0.34 + rand() * 0.26; if (b - at - w < 0.24) w = b - at; const m = at + w / 2; if (along) block(m, y, z, w - 0.035, 0.26 + rand() * 0.07); else block(z, y, m, 0.26 + rand() * 0.07, w - 0.035); at += w; } step(); };
    floor(g, 2.3, X); step();
    for (let y = 0; y < 6; y++) {
      const h = 0.2 + y * 0.3;
      row(X - 1.2, X + 1.2, h, -1.05, true);
      for (const i of [-1, 1]) row(-0.92, 0.92, h, X + i * 1.06, false);
      if (y < 5) for (const i of [-1, 1]) row(X + (i < 0 ? -1.2 : 0.42), X + (i < 0 ? -0.42 : 1.2), h, 1.05, true);
    }
    g.add("wood", box, 0x6a5038, [X, 1.66, 1.05], [2.44, 0.2, 0.3]); step();
    g.add("metal", cyl, 0x6a747a, [0.62, 2.6, -0.45], [0.24, 1.15, 0.24]).add("metal", torus, 0x4a5358, [0.62, 2.26, -0.45], [0.36, 0.36, 0.5], [P / 2, 0, 0]).add("plain", cyl, 0x1d1a19, [0.62, 3.12, -0.45], [0.27, 0.14, 0.27]); step();
    // Sheets that lie over each other, some of them rusty. Stones keep them down.
    for (const [x, tint, up] of [[-1.17, 0x8fa3ad, 0], [-0.45, 0xb07a58, 0.035], [0.27, 0x93a4ad, 0], [0.86, 0xa9b2b4, 0.04]]) {
      g.add("metal", box, tint, [x, 1.96 + up, 0.02], [0.76, 0.045, 2.78], [0.115, 0, 0], 0.6);
      for (let i = 0; i < 4; i++) g.add("metal", box, tint, [x - 0.27 + i * 0.18, 1.99 + up, 0.02], [0.05, 0.05, 2.76], [0.115, 0, 0], 0.4);
      step();
    }
  },
  mechanic(g, step) {
    // Sheets of iron from everywhere on a frame of pipes, no two of the same colour. In front the side of a bus.
    const IRON = 0x4a555c, SHEETS = [0x7f98a0, 0xb07a58, 0x5f8a92, 0xa9b2b4, 0xc9a65a, 0x8fa3ad, 0x9a5a40];
    const sheet = (x, z, turn, i, h = 2) => {
      const c = Math.cos(turn), n = Math.sin(turn), hex = SHEETS[i % 7];
      g.add("metal", box, hex, [x, 0.12 + h / 2, z], [0.56, h, 0.04], [0, turn, 0], 0.5);
      for (const u of [-0.19, 0, 0.19]) g.add("metal", box, hex, [x + u * c, 0.12 + h / 2, z - u * n], [0.05, h, 0.09], [0, turn, 0], 0.3);
      step();
    };
    floor(g, 2.7); step();
    for (const x of [-1.32, 1.32]) for (const z of [-1.1, 1.1]) { g.add("metal", cyl, IRON, [x, 1.1, z], [0.11, 2.2, 0.11]); step(); }
    for (let i = 0; i < 5; i++) sheet(-1.1 + i * 0.55, -1.12, 0, i * 3 + 1);
    for (const s of [-1, 1]) for (let i = 0; i < 4; i++) sheet(s * 1.33, -0.83 + i * 0.55, P / 2, i * 2 + (s > 0 ? 3 : 0));
    // The bus: red below, a white line, and a row of windows with rounded corners. The door comes last.
    const BUS = 0xc9452e, side = (x, w) => {
      g.add("shiny", box, BUS, [x, 0.52, 1.13], [w, 0.8, 0.09]).add("shiny", box, 0xf2e8d4, [x, 0.96, 1.135], [w, 0.09, 0.1]).add("shiny", box, 0xf2e8d4, [x, 1.86, 1.13], [w, 0.42, 0.09]); step();
      g.add("shiny", box, 0x39434a, [x - w / 2 + 0.03, 1.33, 1.13], [0.06, 0.7, 0.1]).add("shiny", box, 0x39434a, [x + w / 2 - 0.03, 1.33, 1.13], [0.06, 0.7, 0.1]); step();
    };
    side(-1.05, 0.6); side(0.72, 1.28);
    g.add("metal", box, IRON, [0, 2.12, 1.12], [2.8, 0.1, 0.12]).add("metal", box, IRON, [0, 2.3, -1.12], [2.8, 0.1, 0.12]); step();
    g.add("metal", cyl, 0x59646b, [0.85, 2.55, -0.7], [0.17, 1, 0.17]).add("metal", cyl, 0x59646b, [0.85, 2.3, -0.7], [0.26, 0.1, 0.26]); step();
    // A roof of sheets, higher at the back, so that the rain runs off over the door.
    for (let i = 0; i < 5; i++) { g.add("metal", box, SHEETS[(i * 3) % 7], [-1.2 + i * 0.6, 2.28 + (i % 2) * 0.035, 0.05], [0.64, 0.04, 2.8], [0.075, 0, 0], 0.6); for (const u of [-0.2, 0, 0.2]) g.add("metal", box, SHEETS[(i * 3) % 7], [-1.2 + i * 0.6 + u, 2.31 + (i % 2) * 0.035, 0.05], [0.05, 0.04, 2.78], [0.075, 0, 0], 0.4); step(); }
  },
};

// Straw in bundles, laid from the eaves up to the ridge. Everybody else has sheets or boards: hers can be told from afar.
const STRAW = [0xe8c468, 0xd2a848, 0xf4d884, 0xc79c40, 0xdfba5a], sheaf = new T.CylinderGeometry(0.42, 0.56, 1, 5);
function thatch(g, step) {
  const X = -0.1, W = 3.02, HIGH = 3.0, EDGE = 1.44, LOW = 1.84, slope = Math.atan2(HIGH - LOW, EDGE), long = Math.hypot(HIGH - LOW, EDGE), N = 15;
  // One dark layer under it, so that nobody sees through.
  for (const s of [-1, 1]) g.add("plain", box, 0xb8923e, [X, (HIGH + LOW) / 2 - 0.05, s * EDGE * 0.5], [W - 0.06, 0.05, long], [s * slope, 0, 0]);
  step();
  for (let r = 0; r < 4; r++) for (const s of [-1, 1]) {
    const u = 1 - (r + 0.36) / 4, z = s * EDGE * u, y = HIGH - (HIGH - LOW) * u + 0.08 + r * 0.02;
    for (let i = 0; i < N; i++) g.add("plain", sheaf, any(STRAW), [X - W / 2 + ((i + 0.5) * W) / N + rand() * 0.03, y + rand() * 0.035, z + s * rand() * 0.07], [W / N + 0.05, long / 4 + 0.2 + rand() * 0.12, 0.15], [s * (slope - P / 2), 0, rand() * 0.1 - 0.05]);
    step();
  }
  // The ridge: bundles across, and sticks that hold them down.
  for (let i = 0; i < 11; i++) for (const s of [-1, 1]) g.add("plain", sheaf, any(STRAW), [X - W / 2 + 0.14 + i * 0.274, HIGH + 0.08, s * 0.11], [0.3, 0.42, 0.14], [s * -0.94, 0, rand() * 0.16 - 0.08]);
  for (const s of [-1, 1]) g.add("wood", cyl, 0x8a6840, [X, HIGH - 0.06, s * 0.34], [0.05, W - 0.1, 0.05], [0, 0, P / 2]);
  step();
}
FRAME.farmer = (g, step) => {
  const X = -0.2, WHITE = [0xf6f0e2, 0xece4d2, 0xfbf7ec], CLAY = 0xb8906a;
  floor(g, 2.3, X); step();
  // Posts and beams first, then clay between them, brick by brick, and every row is whitewashed.
  for (const x of [-1.17, 1.17]) for (const z of [-1.02, 1.02]) { g.add("wood", box, 0xa8845a, [X + x, 1, z], [0.14, 2, 0.14]); step(); }
  for (let y = 0; y < 6; y++) {
    const h = 0.17 + y * 0.31, tone = y ? any(WHITE) : 0x4f7fa8, put = (x, z, w, d) => g.add("plain", box, tone, [x, h, z], [w, 0.3, d]);
    put(X, -1.05, 2.3, 0.2); step();
    for (const i of [-1, 1]) put(X + i * 1.12, 0, 0.2, 2.0);
    step();
    for (const i of [-1, 1]) put(X + i * 0.795, 1.05, 0.71, 0.2);
    step();
  }
  g.add("wood", box, 0x3f78a8, [X, 1.86, 1.06], [2.5, 0.14, 0.26]).add("wood", box, CLAY, [X, 1.92, -1.05], [2.5, 0.1, 0.24]); step();
  // The gables, white as well.
  for (const x of [-1.12, 1.12]) { for (let i = 0; i < 4; i++) g.add("plain", box, WHITE[i % 3], [X + x, 2.02 + i * 0.25, 0], [0.18, 0.26, 2.1 - i * 0.56]); step(); }
  g.add("plain", box, 0xf2ead8, [0.75, 2.8, -0.5], [0.36, 0.9, 0.36]).add("plain", box, 0x4f7fa8, [0.75, 3.24, -0.5], [0.46, 0.09, 0.46]).add("plain", box, 0x2a221e, [0.75, 3.29, -0.5], [0.24, 0.03, 0.24]); step();
  thatch(g, step);
};

// ---------- what comes last: windows, carving, what lies beside it ----------
const window = (g, x, y, z, turn, frame, glass = 0xffc870) => {
  const c = Math.cos(turn), n = Math.sin(turn), at = (u, v, out) => [x + u * c + out * n, y + v, z - u * n + out * c];
  g.add("glow", box, glass, at(0, 0, 0.02), [0.36, 0.4, 0.03], [0, turn, 0]);
  for (const v of [-0.23, 0.23]) g.add("plain", box, frame, at(0, v, 0.045), [0.5, 0.07, 0.05], [0, turn, 0]);
  for (const u of [-0.21, 0.21]) g.add("plain", box, frame, at(u, 0, 0.045), [0.07, 0.42, 0.05], [0, turn, 0]);
  return at;
};
const TRIM = {
  gunsmith(g) { g.add("glow", box, 0xffc870, [0.92, 1.2, 1.19], [0.4, 0.4, 0.03]).add("glow", box, 0xffc870, [1.385, 1.25, -0.1], [0.03, 0.36, 0.42]); },
  carpenter(g) {
    const X = -0.22, CREAM = 0xf7ecd2, BLUE = 0x3f8ca0, RED = 0xb8402c;
    // Windows with carved frames, a crown on top and shutters.
    for (const [x, y, z, turn] of [[X + 0.8, 1.2, 1.17, 0], [X + 1.26, 1.25, -0.1, P / 2], [X - 1.26, 1.25, -0.1, -P / 2]]) {
      const at = window(g, x, y, z, turn, CREAM);
      for (const i of [-1, 1]) g.add("plain", box, BLUE, at(i * 0.34, 0, 0.03), [0.17, 0.44, 0.035], [0, turn, 0]).add("plain", box, CREAM, at(i * 0.34, 0, 0.05), [0.06, 0.06, 0.02], [0, turn, P / 4]);
      for (const i of [-1, 1]) g.add("plain", box, CREAM, at(i * 0.12, 0.33, 0.045), [0.27, 0.06, 0.05], [0, turn, -i * 0.5]);
      g.add("plain", box, RED, at(0, 0.36, 0.06), [0.09, 0.09, 0.03], [0, turn, P / 4]);
    }
    // The gable: boards with teeth along the slope, a sun under the top, a horse's head on the ridge.
    for (const z of [-1.4, 1.5]) {
      for (const i of [-1, 1]) {
        g.add("plain", box, CREAM, [X + i * 0.7, 2.56, z], [1.84, 0.13, 0.05], [0, 0, -i * 0.735]);
        for (let j = 0; j < 8; j++) { const u = 0.12 + j * 0.16; g.add("plain", box, j % 2 ? CREAM : RED, [X + i * u * 0.99, 3.13 - u * 0.9, z], [0.1, 0.1, 0.045], [0, 0, P / 4 - i * 0.735]); }
      }
      const out = Math.sign(z) * 0.03;
      g.add("plain", box, CREAM, [X, 2.86, z + out], [0.15, 0.56, 0.05]).add("plain", cyl, 0xe8b23c, [X, 2.76, z + out * 2], [0.22, 0.05, 0.22], [P / 2, 0, 0]).add("plain", cyl, RED, [X, 2.76, z + out * 3], [0.1, 0.05, 0.1], [P / 2, 0, 0]);
    }
    g.add("wood", box, 0xd9a868, [X, 3.24, 0.04], [0.17, 0.12, 3]).add("wood", box, 0xe6b878, [X, 3.38, 1.58], [0.13, 0.36, 0.17], [-0.35, 0, 0]).add("wood", box, 0xe6b878, [X, 3.52, 1.72], [0.12, 0.13, 0.3], [0.35, 0, 0]);
    for (const i of [-1, 1]) g.add("wood", cone, 0xe6b878, [X + i * 0.04, 3.62, 1.62], [0.05, 0.12, 0.05]);
    g.add("glow", cyl, 0xffc870, [X, 2.36, 1.09], [0.22, 0.03, 0.22], [P / 2, 0, 0]).add("plain", torus, CREAM, [X, 2.36, 1.1], [0.27, 0.27, 0.3]);
    // His stock: fresh boards with laths between them, a few leaning on the wall.
    for (let y = 0; y < 6; y++) {
      for (const x of [1.13, 1.3]) g.add("wood", box, any([0xf0cd90, 0xe6ba7c, 0xf6dca8, 0xd9a868]), [x, 0.12 + y * 0.12, rand() * 0.08 - 0.12], [0.16, 0.06, 1.95]);
      for (const z of [-0.8, 0.5]) g.add("wood", box, 0xa8845c, [1.22, 0.065 + y * 0.12, z], [0.34, 0.045, 0.06]);
    }
    g.add("wood", box, 0x8a6448, [X, 0.06, 1.36], [0.9, 0.1, 0.34]);
  },
  smelter(g) {
    const X = -0.2, lump = new T.IcosahedronGeometry(0.5, 1);
    // A window like the eye of a furnace.
    g.add("glow", cyl, 0xff9a3c, [X + 0.8, 1.05, 1.21], [0.34, 0.03, 0.34], [P / 2, 0, 0]).add("metal", torus, 0x5b6b74, [X + 0.8, 1.05, 1.22], [0.42, 0.42, 0.45]).add("shiny", box, 0x4d565a, [X + 0.8, 1.05, 1.24], [0.03, 0.36, 0.03]).add("shiny", box, 0x4d565a, [X + 0.8, 1.05, 1.24], [0.36, 0.03, 0.03]);
    g.add("glow", box, 0xff9a3c, [X + 1.215, 1.15, -0.2], [0.03, 0.26, 0.5]).add("metal", box, 0x5b6b74, [X + 1.22, 1.31, -0.2], [0.06, 0.06, 0.6]).add("metal", box, 0x5b6b74, [X + 1.22, 0.99, -0.2], [0.06, 0.06, 0.6]);
    for (const [x, z, k] of [[-1.05, -0.85, 1], [-0.5, 0.75, 0.8], [0.25, 0.4, 1.1], [0.95, -0.95, 0.9], [-1.1, 0.5, 0.75]]) g.add("rock", lump, 0xb8b0b4, [x, 2.05 - z * 0.115, z], [0.3 * k, 0.2 * k, 0.26 * k], [0, x * 5, 0]);
    g.add("plain", torus, 0x222326, [0.2, 2.13, -0.75], [0.6, 0.6, 1], [P / 2 + 0.115, 0, 0]);
    g.add("metal", cone, 0x7a858a, [0.62, 3.3, -0.45], [0.42, 0.16, 0.42]);
    for (const [a, b] of [[0.1, 0], [-0.1, 0]]) g.add("shiny", cyl, 0x4a5358, [0.62 + a, 3.22, -0.45 + b], [0.025, 0.14, 0.025]);
    // Coal, a bucket and the last castings beside the wall, under a sheet of their own.
    g.add("metal", box, 0xb07a58, [1.2, 1.42, -0.35], [0.5, 0.04, 1.6], [0, 0, -0.32], 0.5).add("shiny", cyl, 0x59666e, [1.36, 0.68, 0.4], [0.05, 1.32, 0.05]).add("shiny", cyl, 0x59666e, [1.36, 0.68, -1.1], [0.05, 1.32, 0.05]);
    for (let i = 0; i < 9; i++) g.add("shiny", lump, any([0x17181c, 0x26272d, 0x33343a]), [1.2 + (rand() - 0.5) * 0.24, 0.1 + (i % 3) * 0.1, -0.85 + rand() * 0.55], [0.24, 0.2, 0.24], [i, i, 0]);
    for (let y = 0; y < 3; y++) for (let i = 0; i < 3 - y; i++) g.add("shiny", box, y === 1 ? 0xc9703c : 0xaab6bd, [1.2, 0.06 + y * 0.1, 0.02 + i * 0.15 + y * 0.075], [0.34, 0.09, 0.13]);
    g.add("metal", cyl, 0x7a868a, [1.2, 0.17, 0.72], [0.3, 0.32, 0.3]).add("plain", cyl, 0x2b4a56, [1.2, 0.31, 0.72], [0.26, 0.02, 0.26]);
    g.add("rock", box, 0xa39a9e, [X, 0.06, 1.38], [0.9, 0.12, 0.34]);
  },
  mechanic(g) {
    const rod = new T.CylinderGeometry(0.5, 0.5, 1, 9), CHROME = 0xd6dee0;
    // The windows of the bus are lit, beside the door are its number and its lamp, and hub caps hang all over the wall.
    for (const [x, w] of [[0.42, 0.52], [1.02, 0.5], [-1.05, 0.42]]) g.add("glow", box, 0xffcf7a, [x, 1.34, 1.15], [w, 0.56, 0.03]).add("plain", box, 0x39434a, [x, 1.5, 1.17], [w, 0.03, 0.03]);
    g.add("plain", box, 0x22282c, [0.3, 1.88, 1.18], [0.5, 0.22, 0.03]);
    for (const [x, seg] of [[0.2, 1], [0.38, 7]]) { g.add("glow", box, 0xffb03a, [x, 1.88, 1.2], [seg === 1 ? 0.03 : 0.11, 0.15, 0.01]); if (seg > 1) g.add("plain", box, 0x22282c, [x - 0.02, 1.86, 1.21], [0.06, 0.08, 0.01]); }
    for (const x of [1.18, -1.2]) g.add("shiny", rod, CHROME, [x, 0.42, 1.19], [0.2, 0.05, 0.2], [P / 2, 0, 0]).add("glow", rod, x > 0 ? 0xffe9b0 : 0xff5a3c, [x, 0.42, 1.215], [0.13, 0.02, 0.13], [P / 2, 0, 0]);
    for (const [y, z, r] of [[1.55, 0.62, 0.21], [1.2, 0.12, 0.18], [1.66, -0.32, 0.17], [0.86, 0.66, 0.16], [1.18, -0.74, 0.19]]) g.add("shiny", rod, CHROME, [1.4, y, z], [r * 2, 0.05, r * 2], [0, 0, P / 2]).add("shiny", rod, 0x7d8a90, [1.43, y, z], [r, 0.03, r], [0, 0, P / 2]);
    // A hat on the pipe, a tyre on the roof, an exhaust as a gutter, and a car seat before the door.
    g.add("metal", cone, 0x6a747a, [0.85, 3.12, -0.7], [0.36, 0.15, 0.36]);
    g.add("plain", torus, 0x222326, [-0.7, 2.42, -0.4], [0.64, 0.64, 1.05], [P / 2 + 0.075, 0, 0]);
    g.add("shiny", rod, CHROME, [1.32, 1.1, 1.28], [0.08, 2, 0.08]).add("shiny", rod, CHROME, [1.32, 0.12, 1.36], [0.08, 0.24, 0.08], [P / 2, 0, 0]);
    g.add("plain", box, 0x7a4632, [0.72, 0.26, 1.52], [0.56, 0.16, 0.46]).add("plain", box, 0x8a5238, [0.72, 0.56, 1.33], [0.54, 0.52, 0.13], [-0.2, 0, 0]).add("shiny", box, 0x4d565a, [0.72, 0.1, 1.52], [0.5, 0.14, 0.38]);
    g.add("metal", box, 0x9aa3a6, [-0.35, 0.05, 1.42], [0.86, 0.09, 0.36]);
  },
};
// Blue shutters with a white heart, boxes full of flowers, a bench with somebody on it who sleeps all day, sunflowers.
TRIM.farmer = (g) => {
  const X = -0.2, BLUE = 0x3f86bc, WHITE = 0xfbf7ec, bead = new T.OctahedronGeometry(0.5, 0), FLOWERS = [0xe8453a, 0xffc83a, 0xf28ab0, 0xfdf6f0, 0xe8453a];
  for (const [x, y, z, turn] of [[X + 0.8, 1.16, 1.16, 0], [X + 1.225, 1.2, -0.1, P / 2], [X - 1.225, 1.2, -0.1, -P / 2]]) {
    const at = window(g, x, y, z, turn, WHITE);
    for (const i of [-1, 1]) { g.add("plain", box, BLUE, at(i * 0.36, 0, 0.03), [0.22, 0.52, 0.04], [0, turn, 0]); for (const v of [-0.16, 0, 0.16]) g.add("plain", box, 0x63a4d2, at(i * 0.36, v, 0.055), [0.17, 0.035, 0.02], [0, turn, 0]); }
    g.add("plain", box, BLUE, at(0, 0.3, 0.05), [0.62, 0.07, 0.07], [0, turn, 0]).add("wood", box, 0xb98a5a, at(0, -0.34, 0.13), [0.66, 0.15, 0.17], [0, turn, 0]);
    for (let i = 0; i < 9; i++) g.add("plain", bead, i % 3 ? 0x5fa04a : 0x4a8a3c, at(-0.28 + i * 0.07, -0.24, 0.13 + (i % 2) * 0.05), [0.13, 0.11, 0.13]);
    for (let i = 0; i < 8; i++) g.add("plain", bead, FLOWERS[i % 5], at(-0.27 + i * 0.077, -0.17 + (i % 2) * 0.045, 0.14 + (i % 3) * 0.04), [0.1, 0.085, 0.1]);
  }
  // White boards along the edge of the roof, blue dots on them.
  for (const x of [X - 1.4, X + 1.62]) for (const s of [-1, 1]) g.add("plain", box, BLUE, [x + (x > 0 ? -0.02 : 0), 2.44, s * 0.7], [0.06, 0.12, 1.86], [s * 0.685, 0, 0]);
  for (const s of [-1, 1]) g.add("plain", box, BLUE, [X + s * 1.225, 2.34, 0], [0.03, 0.34, 0.34], [P / 4, 0, 0]).add("glow", box, 0xffc870, [X + s * 1.24, 2.34, 0], [0.03, 0.24, 0.24], [P / 4, 0, 0]);
  // The bench beside the door, a cat on it, a pot on the fence.
  g.add("wood", box, 0xd8ae78, [0.72, 0.42, 1.52], [0.86, 0.06, 0.34]).add("wood", box, 0x9a7448, [0.4, 0.2, 1.52], [0.07, 0.4, 0.3]).add("wood", box, 0x9a7448, [1.04, 0.2, 1.52], [0.07, 0.4, 0.3]);
  const CAT = 0xe08a3a;
  g.add("plain", ball, CAT, [0.78, 0.53, 1.52], [0.36, 0.18, 0.24]).add("plain", bead, CAT, [0.62, 0.57, 1.56], [0.16, 0.14, 0.15]).add("plain", box, 0xc8702a, [0.86, 0.47, 1.66], [0.26, 0.05, 0.05], [0, 0.25, 0]);
  for (const s of [-1, 1]) g.add("plain", cone, CAT, [0.6 + s * 0.045, 0.655, 1.56], [0.05, 0.07, 0.04]);
  for (let i = 0; i < 3; i++) g.add("plain", box, 0xf6d8b0, [0.74 + i * 0.07, 0.625, 1.52], [0.025, 0.015, 0.14]);
  for (let i = 0; i < 6; i++) g.add("wood", box, any([0xb08a5a, 0x9a7648]), [1.32, 0.34, -1 + i * 0.24], [0.045, 0.68 + (i % 2) * 0.1, 0.045]);
  for (const y of [0.22, 0.44]) for (let i = 0; i < 5; i++) g.add("wood", box, 0xc09a64, [1.32 + (i % 2 ? 0.03 : -0.03), y + (i % 2) * 0.05, -0.88 + i * 0.24], [0.04, 0.04, 0.27]);
  g.add("plain", sheaf, 0xb8603a, [1.32, 0.84, -0.52], [0.2, 0.22, 0.2]).add("plain", sheaf, 0xa85430, [1.32, 0.96, -0.52], [0.14, 0.05, 0.14]);
  // Sunflowers at the corner, higher than the window.
  for (const [x, z, h] of [[1.34, 0.72, 1.55], [1.28, 1.0, 1.25], [-1.52, 1.12, 1.4]]) {
    g.add("plain", box, 0x5f8f3c, [x, h / 2, z], [0.04, h, 0.04]);
    for (let i = 0; i < 4; i++) g.add("plain", bead, 0x5a9a40, [x + Math.cos(i * 2.2) * 0.13, h * (0.25 + i * 0.15), z + Math.sin(i * 2.2) * 0.13], [0.26, 0.035, 0.15], [0, -i * 2.2, 0.35]);
    for (let i = 0; i < 9; i++) g.add("plain", bead, 0xffc52a, [x + Math.cos(i * 0.7) * 0.13, h + 0.03 + Math.sin(i * 0.7) * 0.07, z + 0.06 + Math.sin(i * 0.7) * 0.1], [0.12, 0.05, 0.05], [-0.9, 0, i * 0.7]);
    g.add("plain", bead, 0x5a3418, [x, h + 0.05, z + 0.08], [0.17, 0.13, 0.12], [-0.6, 0, 0]);
  }
  g.add("wood", box, 0xc8a070, [X, 0.06, 1.38], [0.9, 0.1, 0.34]);
};
const LEAF = {
  farmer(g) { g.add("plain", box, 0x2f74aa, [0.4, 0.94, 0], [0.8, 1.7, 0.07]).add("shiny", ball, 0xe0b040, [0.7, 0.92, 0.06], [0.07, 0.07, 0.07]); for (const y of [0.5, 1.02]) g.add("plain", box, 0x5fa0d0, [0.4, y, 0.04], [0.58, 0.42, 0.02]); g.add("glow", box, 0xffcf80, [0.4, 1.5, 0.04], [0.5, 0.32, 0.02]).add("plain", box, 0xfbf7ec, [0.4, 1.5, 0.055], [0.03, 0.34, 0.02]).add("plain", box, 0xfbf7ec, [0.4, 1.5, 0.055], [0.52, 0.03, 0.02]); for (const s of [-1, 1]) g.add("plain", ball, 0xfbf7ec, [0.4 + s * 0.05, 1.05, 0.055], [0.13, 0.13, 0.02]); g.add("plain", box, 0xfbf7ec, [0.4, 1.0, 0.055], [0.12, 0.12, 0.02], [0, 0, P / 4]); },
  // The door of the bus: two narrow wings with high windows and a rubber edge.
  mechanic(g) {
    for (const x of [0.19, 0.57]) g.add("shiny", box, 0xc9452e, [x, 0.5, 0], [0.36, 0.76, 0.06]).add("shiny", box, 0xf2e8d4, [x, 0.93, 0.005], [0.36, 0.09, 0.06]).add("shiny", box, 0xc9452e, [x, 1.92, 0], [0.36, 0.1, 0.06]).add("glow", box, 0xffcf7a, [x, 1.42, 0], [0.26, 0.86, 0.03]).add("shiny", box, 0x39434a, [x - 0.155, 1.42, 0.005], [0.05, 0.92, 0.06]).add("shiny", box, 0x39434a, [x + 0.155, 1.42, 0.005], [0.05, 0.92, 0.06]);
    g.add("plain", box, 0x1c2022, [0.38, 1, 0.01], [0.03, 1.8, 0.07]).add("shiny", cyl, 0xe0c060, [0.68, 1.1, 0.06], [0.035, 0.5, 0.035]);
  },
  gunsmith: (g) => g.add("wood", box, 0x6a4a34, [0.46, 0.95, 0], [0.92, 1.75, 0.07]).add("shiny", ball, 0xe0b040, [0.78, 0.95, 0.06], [0.07, 0.07, 0.07]).add("shiny", box, 0x3f4a50, [0.4, 1.5, 0.045], [0.7, 0.07, 0.02]).add("shiny", box, 0x3f4a50, [0.4, 0.4, 0.045], [0.7, 0.07, 0.02]),
  carpenter(g) { g.add("plain", box, 0x3f8080, [0.42, 0.98, 0], [0.84, 1.76, 0.07]).add("shiny", ball, 0xe0b040, [0.72, 0.95, 0.06], [0.07, 0.07, 0.07]); for (const y of [0.55, 1.38]) g.add("plain", box, 0xf7ecd2, [0.42, y, 0.04], [0.6, 0.62, 0.02]).add("plain", box, 0x4a9090, [0.42, y, 0.045], [0.5, 0.52, 0.025]).add("plain", box, 0xf7ecd2, [0.42, y, 0.055], [0.17, 0.17, 0.02], [0, 0, P / 4]); },
  smelter(g) { g.add("metal", box, 0x76858d, [0.4, 0.86, 0], [0.8, 1.52, 0.07], [0, 0, 0], 0.7).add("shiny", torus, 0xc0c8ca, [0.56, 0.9, 0.07], [0.2, 0.2, 0.4]); for (const y of [0.2, 0.62, 1.1, 1.52]) for (const x of [0.08, 0.72]) g.add("shiny", ball, 0xc4d0d6, [x, y, 0.04], [0.06, 0.06, 0.05]); for (const y of [0.4, 1.32]) g.add("shiny", box, 0x4d565a, [0.36, y, 0.045], [0.68, 0.07, 0.02]); },
};
// The tent he sleeps in until then, and what he builds from.
const TENT = {
  farmer(g) {
    for (const [x, z, s] of [[0.86, -0.34, 1], [1.14, -0.02, 0.86], [0.84, 0.2, 0.72]]) g.add("plain", ball, 0xb8603a, [x, 0.19 * s, z], [0.36 * s, 0.38 * s, 0.36 * s]).add("plain", cyl, 0xa85430, [x, 0.38 * s, z], [0.24 * s, 0.07, 0.24 * s]);
    g.add("canvas", ball, 0xe0d0a8, [1.05, 0.2, 0.52], [0.5, 0.42, 0.36]);
    for (let i = 0; i < 12; i++) g.add("plain", box, any(STRAW), [0.95 + rand() * 0.4, 0.05 + (i % 3) * 0.05, -0.75 + rand() * 0.22], [0.5, 0.03, 0.04], [0, rand() * 0.5 - 0.25, 0]);
    return 0xb8b088;
  },
  mechanic(g) {
    for (let i = 0; i < 4; i++) g.add("metal", box, [0x7f98a0, 0xb07a58, 0x5f8a92, 0xc9a65a][i], [0.95 + i * 0.03, 0.08 + i * 0.06, 0.05], [0.8, 0.045, 1.3], [0, i * 0.09 - 0.1, 0], 0.6);
    g.add("shiny", box, 0xc9452e, [0.98, 0.36, -0.1], [0.36, 0.05, 1.2], [0, 0.2, 0.05]).add("shiny", cyl, 0xd6dee0, [0.75, 0.36, 0.5], [0.4, 0.05, 0.4], [0.3, 0, 0]);
    return 0x8f9a7a;
  },
  // Of somebody who has not said yet who he is nothing gives it away: a bedroll and a bag.
  guest(g) { g.add("canvas", cyl, 0xb8c0a0, [0.85, 0.15, -0.3], [0.3, 0.8, 0.3], [P / 2, 0.3, 0]).add("canvas", ball, 0x98a484, [0.95, 0.24, 0.42], [0.42, 0.5, 0.34]).add("plain", box, 0x3b2b1d, [0.95, 0.3, 0.59], [0.05, 0.34, 0.03]); return 0xa8a070; },
  gunsmith(g) { for (let i = 0; i < 6; i++) g.add("wood", box, i % 2 ? 0xe0c294 : 0xc9a878, [0.95, 0.06 + (i >> 1) * 0.1, (i % 2) * 0.28 - 0.14], [0.8, 0.08, 0.24], [0, 0.1 * i, 0]); return 0xa8a070; },
  carpenter(g) {
    for (let y = 0; y < 3; y++) for (let i = 0; i < 4 - y; i++) g.add("bark", cyl, 0xffc6a0, [0.92, 0.15 + y * 0.2, -0.36 + i * 0.24 + y * 0.12], [0.22, 0.95, 0.22], [0, 0, P / 2]).add("plain", cyl, 0xf6d9a4, [1.4, 0.15 + y * 0.2, -0.36 + i * 0.24 + y * 0.12], [0.18, 0.012, 0.18], [0, 0, P / 2]);
    return 0xc2a878;
  },
  smelter(g) {
    for (let i = 0; i < 9; i++) g.add("rock", box, any([0xb8aeb0, 0xa39a9e, 0xc8bdbd]), [0.85 + (i % 2) * 0.3, 0.14 + (i >> 2) * 0.24, -0.4 + ((i >> 1) % 2) * 0.42], [0.32, 0.25, 0.36], [0, rand() * 0.5, 0]);
    g.add("metal", box, 0xb07a58, [-0.05, 0.78, 0.53], [0.8, 0.04, 1.2], [0.98, 0, 0], 0.5);
    return 0x8f988c;
  },
};

// who: whose home it is, one of FOLK, or "guest". A "camp" can grow: grow(share) shows how much of the house stands already.
export function home(t, who) {
  const k = kindOf(who);
  return apart(4200 + k.length * 77, () => {
    const g = new Kit(), counts = [], step = () => counts.push(Object.fromEntries(Object.entries(g.parts).map(([m, list]) => [m, list.reduce((a, o) => a + o.attributes.position.count, 0)])));
    FRAME[k](g, step);
    if (t === "hut") {
      TRIM[k](g);
      const root = g.mesh(), leaf = new T.Group(), d = new Kit(), { door, top } = HOMES[k];
      LEAF[k](d);
      d.mesh(leaf);
      leaf.position.set(door - (k === "gunsmith" ? 0.46 : k === "carpenter" ? 0.42 : k === "mechanic" ? 0.38 : 0.4), k === "smelter" ? 0.05 : 0, k === "gunsmith" ? 1.1 : 1.06);
      root.add(leaf);
      Object.assign(root.userData, { leaf, top });
      return root;
    }
    const kinds = Object.keys(g.parts), root = g.mesh(), frame = [...root.children], tent = new Kit(), tint = TENT[who === "guest" ? who : k](tent);
    for (const i of [-1, 1]) tent.add("canvas", box, tint, [-0.35, 0.72, i * 0.5], [1.7, 0.05, 1.5], [i * 0.98, 0, 0]);
    tent.add("wood", cyl, 0x8a6a4c, [-0.35, 1.32, 0], [0.07, 1.9, 0.07], [0, 0, P / 2]);
    const low = tent.mesh(root);
    root.userData.steps = counts.length;
    // Up to which piece it stands. The tent goes when the roof comes.
    root.userData.grow = (share) => {
      const n = Math.max(0, Math.min(counts.length, Math.floor(share * counts.length))), at = counts[n - 1] || {};
      frame.forEach((m, i) => { const all = at[kinds[i]] || 0; m.geometry.setDrawRange(0, all); m.visible = all > 0; Object.assign(m.geometry.userData, { ends: true, frame: all }); });
      low.visible = n < counts.length - 5;
      return n;
    };
    root.userData.grow(0);
    return root;
  });
}
