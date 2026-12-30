// Tools for everything that stands beside a road. m counts metres from the near end, x is positive to the right
// for somebody who starts there. The sides are drawn along a narrow lane of 3.6 m to both sides of the middle, on a short
// way: wide.js moves everything apart and along the field as it is now.
import { Batch } from "../batch.js";
import { rand, reseed } from "../models.js";
import { PROPS, tree, bush } from "../props.js";
import { YARD, fence } from "../outdoor.js";
import { farm } from "../farm.js";
import { town } from "../town.js";
import { hospital } from "../hospital.js";
import { oldLength, widen } from "./wide.js";

export const P = Math.PI, pick = (l) => l[Math.floor(rand() * l.length)], wob = (n) => (rand() - 0.5) * n;
// A pine for eyes at the height of a man: the branches hang down a little, and every one of them can be seen from the side.
function pine(b, x, m, k = 1.4, far = false) {
  const H = 5.6 * k, lean = wob(0.16), n = far ? 7 : 11, arms = far ? 5 : 6;
  b.at(x, -m, rand() * 6.3);
  b.shade(2.2 * k, 2.2 * k, 0.4);
  b.on({ vary: 0.16 }, () => {
    b.rod("bark", 0xe8b494, 0, 0, 0, lean, H, 0, 0.17 * k, 8, 0.03);
    for (let i = 0; i < 4; i++) { const a = rand() * 6.3; b.rod("bark", 0xb89880, 0, 0.7 + i * 0.25, 0, Math.sin(a) * 0.5, 0.62 + i * 0.27, Math.cos(a) * 0.5, 0.03, 4, 0.01); }
    for (let i = 0; i < n; i++) {
      const u = i / n, y = H * (0.27 + u * 0.68), r = (1.55 - 1.32 * u) * k * (0.9 + rand() * 0.2);
      for (let j = 0; j < arms; j++) {
        const a = (j / arms) * 6.283 + i * 1.1 + wob(0.3), hex = pick([0xb8d0a8, 0xa0bc98, 0xc8d8ac, 0x94b08c]), px = lean * u, dy = wob(0.2);
        // Two cards across each other make one branch.
        b.card("spruce", hex, px, y + dy, 0, r * 0.72, r, a, { sway: 0.16, up: 0, lean: 1.72 + wob(0.14) });
        if (!far || j % 2) b.card("spruce", hex, px + Math.sin(a) * r * 0.5, y + dy - r * 0.34, Math.cos(a) * r * 0.5, r * 1.02, r * 0.62, a + P / 2, { sway: 0.16 });
      }
    }
    b.card("spruce", 0xc8d8ac, lean, H * 0.93, 0, 0.5 * k, 0.75 * k, 0, { sway: 0.2 }).card("spruce", 0xc8d8ac, lean, H * 0.93, 0, 0.5 * k, 0.75 * k, P / 2, { sway: 0.2 });
  });
}
const ALL = { ...PROPS, ...YARD, ...hospital.things, ...town.things, ...farm.things };

export function kit(road, root) {
  const b = new Batch(), W = { batch: b, solids: [], post() {} }, length = oldLength(road);
  const moved = widen(b, road);
  reseed(4711);
  const k = {
    b, W, length, root, road, moved,
    // A thing from the houses and yards of the game, by its name.
    put(name, x, m, turn = 0, o = {}) { b.at(x, -m, turn, o.lift || 0, o.k || 1); if (o.shade !== 0 && ALL[name][0]) b.shade(ALL[name][0] * (o.k || 1), ALL[name][1] * (o.k || 1), 0.55); ALL[name][3](b, o, W); },
    // A fence is drawn out with the way: its pieces have to stay together.
    fence(x0, m0, x1, m1, type = "ranch") { b.loose = !b.raw; fence(W, x0, -m0, x1, -m1, type); b.loose = false; },
    tree: (x, m, o) => tree(b, x, -m, o),
    pine: (x, m, k, far) => pine(b, x, m, k, far),
    bush: (x, m, o) => bush(b, x, -m, o),
    lantern(x, m) { b.at(x, -m).rod("wood", 0x9a8068, 0, 0, 0, 0, 3.1, 0, 0.06, 7).rod("wood", 0x9a8068, 0, 3, 0, -0.6, 3.05, 0, 0.04, 6); b.frame(-0.58, 2.62, 0, 0, 0, 0, () => ALL.lantern[3](b, {}, W), 1.6); },
    // High grass along both sides, thinner far from the road.
    grass({ from = -14, to = length + 16, step = 0.085, near = ["grass", "hay", "meadow"], far = ["hay", "wheat", "hay", "grass", "fern"], tones = [0xd8b878, 0xc89a58, 0xe0c890, 0xb88a4c, 0xc8a868, 0xa8925c], tall = 1, middle = 70, dry = [0xb8a868, 0x98965a] } = {}) {
      b.on({ vary: 0.22 }, () => {
        for (let m = from; m < to; m += step) {
          const s = rand() < 0.5 ? -1 : 1, x = s * (3.75 + rand() ** 1.7 * 7.5), close = Math.abs(x) < 4.6, h = (close ? 0.45 + rand() * 0.3 : 0.75 + rand() * 0.55) * (close ? 1 : tall);
          b.at(x, -m).plant(pick(close ? near : far), pick(tones), 0, 0, h * 1.25, h, rand() * 3, 2, 0.4);
        }
        for (let i = 0; i < middle; i++) b.at(wob(0.7), -(from + 14 + rand() * (to - from - 30))).plant("grass", pick(dry), 0, 0, 0.36, 0.2, rand() * 3, 2, 0.15);
      });
    },
    // Single leaves on the road, and piles here and there.
    leaves(n, from, to, tones = [0xe09038, 0xc86a30, 0xb84a28, 0xe0b050]) { for (let i = 0; i < n; i++) b.at(wob(9), -(from + rand() * (to - from))).mark("maples", pick(tones), 0, 0, 0.5 + rand() * 0.5, undefined, rand() * 6, 0.95, 0.014 + rand() * 0.01); },
    piles(list) { for (const [x, m] of list) b.at(x, -m).mark(rand() < 0.5 ? "leavesA" : "leavesB", 0xffffff, 0, 0, 2.6, 2.2, rand() * 6, 0.95, 0.02); },
    // A gate over the road with the name of the place, wide enough for everybody who runs along the edge.
    gate(sign, m = length, { raw = false } = {}) {
      b.at(0, -m);
      for (const s of [-1, 1]) {
        if (raw) b.rod("bark", 0xd8b090, s * 4.45, 0, 0, s * 4.4, 4.3, 0, 0.19, 9, 0.15).rod("bark", 0xd0a888, s * 4.4, 3, 0, s * 3.4, 3.95, 0, 0.08, 7);
        else b.box("wood", 0xc0a080, s * 4.4, 0, 0, 0.3, 4, 0.3).box("rock", 0xc0b8b0, s * 4.4, 0, 0, 0.55, 0.3, 0.55).bar("wood", 0xb89878, s * 4.4, 3, 0, s * 3.5, 3.92, 0, 0.15);
        b.rod("*metal", 0x5a5450, s * 1.25, 3.95, 0, s * 1.25, 3.5, 0, 0.016, 4);
      }
      if (raw) b.rod("bark", 0xd8b090, -5.1, 4, 0, 5.1, 4.12, 0, 0.17, 9, 0.14);
      else b.box("wood", 0xb89878, 0, 3.9, 0, 9.9, 0.26, 0.3);
      b.box("wood", 0xe0c09a, 0, 2.86, 0, 3.1, 0.68, 0.08).sign(sign, 0, 2.92, 0.05, 2.9, 0.57).sign(sign, 0, 2.92, -0.05, 2.9, 0.57, P);
    },
    build(into = root) {
      const { faces } = b.build(into);
      for (const o of into.children) if (o.geometry?.attributes.part) { o.geometry.computeBoundingSphere(); o.castShadow = o.receiveShadow = false; }
      return faces;
    },
  };
  return k;
}
