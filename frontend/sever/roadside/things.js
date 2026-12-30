// What lies and stands in the field between the edges. The rules for it are in crowd.js: how wide it is and whether he can
// get over it. Here it only gets a body.
import { rand, reseed } from "../models.js";
import { P, pick, wob } from "./kit.js";
import { cart, drum, rock, RUST } from "./quarry.js";
import { container } from "./depot.js";

const PAINT = [0x9aa8b0, 0xb86a58, 0xd8cfba, 0x7a8a72, 0xc8a868, 0x708090];
const DRAW = {
  log(k, o) {
    const { b } = k, w = o.w, r = 0.24 + rand() * 0.06;
    b.shade(w * 2, 0.6, 0.55);
    b.rod("bark", 0xd8a888, -w, r, 0, w, r * 0.86, wob(0.2), r, 9, r * 0.72);
    b.box("grain", 0xe8c8a0, -w - 0.01, 0, 0, 0.03, r * 1.5, r * 1.5);
    for (let i = 0; i < 6; i++) { const x = w * (-0.5 + i * 0.27), a = wob(2.2); b.rod("bark", 0xb89478, x, r, 0, x + 0.25, r + 0.35 + rand() * 0.35, Math.sin(a) * 0.5, 0.035, 5, 0.012); }
    for (let i = 0; i < 6; i++) b.card("spruce", pick([0xb8d0a8, 0xa0bc98, 0x98b088]), w * (0.1 + i * 0.16), 0.1, wob(0.5), 0.9, 1, rand() * 6, { sway: 0.1, lean: 0.7 + rand() * 0.6 });
  },
  rail(k, o) {
    const { b } = k, w = o.w;
    b.shade(w * 2, 0.4, 0.4);
    for (let i = 0; i < 3; i++) b.box("wood", 0xc0a488, -w + i * w, 0, 0, 0.13, 0.86 + rand() * 0.2, 0.13, wob(0.16), 0, wob(0.2));
    // One rail still hangs, the other one has come down.
    b.bar("wood", 0xb89c80, -w - 0.1, 0.66, 0.08, w * 0.1, 0.62, 0.09, 0.05, 0.13).bar("wood", 0xc4a88c, 0, 0.64, 0.08, w + 0.1, 0.2 + rand() * 0.4, 0.1, 0.05, 0.13).bar("wood", 0xa89078, -w, 0.32, 0.08, w * 0.9, 0.12, 0.2, 0.05, 0.12);
  },
  pipe(k, o) { const { b } = k; b.shade(o.w * 2, 0.9, 0.55); b.rod("concrete", 0xf0e4d4, -o.w, 0.36, 0, o.w, 0.36, 0, 0.36, 12).cyl("plain", 0x2a2622, -o.w - 0.005, 0.36 - 0.01, 0, 0.28, 0.02, 12, 0.28, 0, 0, P / 2).cyl("plain", 0x2a2622, o.w + 0.005, 0.36 - 0.01, 0, 0.28, 0.02, 12, 0.28, 0, 0, P / 2); },
  barrier(k, o) { k.b.shade(o.w * 2, 0.5, 0.45); for (const s of [-1, 1]) k.b.bar("wood", 0xd8c8b0, s * o.w * 0.7, 0, -0.32, s * o.w * 0.7, 0.95, 0, 0.07).bar("wood", 0xd8c8b0, s * o.w * 0.7, 0, 0.32, s * o.w * 0.7, 0.95, 0, 0.07); for (const y of [0.42, 0.78]) for (let i = 0; i < 6; i++) k.b.box("wood", i % 2 ? 0xe8e4dc : 0xc8402c, (-0.5 + (i + 0.5) / 6) * o.w * 2, y, 0.05, o.w / 3, 0.2, 0.05, 0, 0, 0.04); },
  tyres(k) { for (const [x, y, z] of [[-0.4, 0, 0], [0.42, 0, 0.1], [-0.38, 0.24, 0.02], [0.05, 0.02, -0.1]]) k.b.ring("plain", 0x5a5652, x, y + 0.13, z, 0.31, 0.13, 0, 0, 0, 14, 6); k.b.shade(1.6, 1, 0.5); },
  bale(k, o) { k.place("roundbale", rand() * 6.3, { k: 1.36 }); },
  tree(k, o) { k.pineAt(1.15 + rand() * 0.4); },
  stump(k) { k.place("stump", rand() * 6, { k: 1.25 }); },
  rock(k, o) { k.b.shade(o.w * 2.1, o.d * 2.1, 0.55); rock(k.b, 0, 0, 0, o.w * 1.8, o.high, o.d * 1.8, { n: 16, hex: pick([0xf4d0a8, 0xecc098, 0xf0c498]) }); rock(k.b, o.w * 0.9, 0, 0.6, 0.7, 0.5, 0.7, { n: 8 }); },
  pole(k) { const { b } = k; b.shade(0.4, 0.4, 0.5).rod("bark", 0xe8d0b8, 0, 0, 0, wob(0.3), 6.4, wob(0.3), 0.15, 8, 0.1).box("wood", 0xd8c0a4, 0, 5.6, 0, 1.7, 0.12, 0.12); b.bar("wood", 0xd8c0a4, 0, 0, 1, 0, 2.4, 0.08, 0.1); },
  drum(k) { k.b.frame(0, 0, 0, 0, 0, 0, () => drum(k.b)); },
  tub(k) { cart(k.b, [0xf8a468, 0xe88848, 0xffb880]); },
  wreck(k, o) { k.place("car", wob(0.2) + (rand() < 0.5 ? 0 : P), { hex: pick(PAINT), burnt: rand() < 0.35, flat: true, hood: rand() < 0.3, open: rand() < 0.3 }); },
  crates(k) { k.place("crates", rand() * 0.6, { k: 1.45 }); },
  pallets(k) { const { b } = k; b.shade(1.4, 1, 0.5); for (let i = 0; i < 4; i++) for (const x of [-0.42, 0, 0.42]) b.box("wood", pick([0xe8cca4, 0xd8b890]), x, i * 0.15, 0, 0.3, 0.12, 0.92, 0, wob(0.06)); },
  box(k) { container(k.b, pick([0xc88868, 0x88a0a8, 0xb8a078, 0x90a080]), 6.06, { see: [-1, 1], step: 0.5 }); },
};
// All of them at once, as he meets them: list comes from the rules, in his own direction.
export function things(k, list, seed = 77) {
  const { b } = k;
  b.raw = true;
  reseed(seed);
  for (const o of list) {
    k.place = (name, turn, more = {}) => k.put(name, o.x, o.z, turn, more);
    k.pineAt = (size) => k.pine(o.x, o.z, size, false);
    b.at(o.x, -o.z, o.turn || 0);
    DRAW[o.k](k, o);
  }
  b.raw = false;
}
export { rock };
