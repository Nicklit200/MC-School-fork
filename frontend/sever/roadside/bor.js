// The road from home to the pine forest. It starts in the open field and ends between the first pines.
import { rand } from "../models.js";
import { P, pick, wob } from "./kit.js";

// A stand for hunters on four legs, with a ladder that points to the road.
export function stand(b, x, m, turn) {
  const pole = 0xc8a888, plank = 0xb09478;
  b.at(x, -m, turn);
  b.shade(2.6, 2.6, 0.5);
  for (const i of [-1, 1]) for (const j of [-1, 1]) b.rod("bark", pole, i * 1.25, 0, j * 1.15, i * 0.95, 3.3, j * 0.9, 0.1, 7, 0.08);
  for (const i of [-1, 1]) b.rod("bark", pole, i * 1.2, 0.5, -1.1, i * 1, 2.7, 0.95, 0.05, 5).rod("bark", pole, -1.2, 0.5, i * 1.1, 1, 2.7, i * 0.95, 0.05, 5);
  b.box("wood", plank, 0, 3.24, 0, 2.3, 0.1, 2.2);
  for (const [px, pz, w, d] of [[-1.05, 0, 0.07, 2], [1.05, 0, 0.07, 2], [0, -0.98, 2.1, 0.07], [0, 0.98, 2.1, 0.07]]) b.box("plank", 0xa08468, px, 3.34, pz, w, 0.95, d);
  for (const i of [-1, 1]) for (const j of [-1, 1]) b.box("wood", plank, i * 1.03, 4.2, j * 0.96, 0.09, 0.85, 0.09);
  b.box("plank", 0x94785c, 0, 4.29, -0.98, 2.1, 0.7, 0.06);
  b.box("shingle", 0x7a6a5e, 0, 5.02, 0.05, 2.7, 0.12, 2.7, 0.16);
  for (const i of [-1, 1]) b.rod("wood", plank, i * 0.26, 0, 2.3, i * 0.24, 3.5, 1.05, 0.04, 6);
  for (let i = 0; i < 9; i++) b.rod("wood", 0xc0a488, -0.26, 0.35 + i * 0.36, 2.17 - i * 0.128, 0.26, 0.35 + i * 0.36, 2.17 - i * 0.128, 0.025, 5);
}
// A pine that the wind has thrown over: roots with earth, the trunk, broken branches.
export function fallen(b, x, m, turn, l = 7.5, r = 0.27) {
  b.at(x, -m, turn);
  b.shade(1.2, l, 0.5);
  b.rod("bark", 0xd8a888, 0, r + 0.1, l / 2, 0.15, r * 0.8, -l / 2, r, 10, r * 0.5);
  // Earth hangs between the roots.
  for (let i = 0; i < 9; i++) { const a = i * 0.7 + wob(0.4), q = i ? 0.42 + rand() * 0.22 : 0; b.ball("dirt", pick([0xd8b898, 0xc0a080, 0xb89878]), Math.cos(a) * q, 0.62 + Math.sin(a) * q * 0.85, l / 2 + wob(0.12), 0.34 + rand() * 0.14, 0.3 + rand() * 0.12, 0.2, 8, 6); }
  for (let i = 0; i < 13; i++) { const a = i * 0.483 + wob(0.3), q = 0.95 + rand() * 0.55, c = Math.cos(a), d = Math.sin(a), z = l / 2 + 0.1 + rand() * 0.25; b.rod("bark", 0xc8a488, c * 0.3, 0.62 + d * 0.3, z - 0.1, c * q * 0.75, 0.62 + d * q * 0.6, z + 0.12, 0.07, 6, 0.04).rod("bark", 0xc8a488, c * q * 0.75, 0.62 + d * q * 0.6, z + 0.12, c * q + wob(0.3), 0.6 + d * q * 0.8 - 0.1, z + 0.3 + wob(0.3), 0.04, 5, 0.01); }
  for (let i = 0; i < 7; i++) { const z = l * (0.12 - i * 0.09), a = wob(1.6); b.rod("bark", 0xb08a70, 0, r, z, Math.sin(a) * 0.9, r + 0.5 + rand() * 0.5, z - 0.4, 0.035, 5, 0.012); }
  for (let i = 0; i < 11; i++) { const z = -l * (0.1 + (i / 11) * 0.42), s = i % 2 ? 1 : -1; b.card("spruce", pick([0xb8d0a8, 0xa0bc98, 0x98b088]), s * 0.32, 0.12, z, 1.15, 1.35, s * 1.2 + wob(0.5), { sway: 0.1, lean: 0.9 + rand() * 0.4 }); }
}

export const bor = {
  sky: "pines",
  build(k) {
    const { b, put, fence, tree, bush, length } = k;
    put("barrier", -5.4, 2, 0.5); put("cone", 4.7, 3.2, 0); put("tires", 5.4, 4, 0);
    // 35 m: the field begins behind an old fence that has given way.
    fence(-4.7, 6, -4.6, 31); fence(-4.6, 39, -4.9, 58); fence(5, 8, 5.2, 24);
    for (let i = 0; i < 5; i++) b.at(-4.7 - rand() * 0.9, -32 - i * 1.5, wob(1.6)).box("wood", pick([0xb89c80, 0xa08870]), 0, 0.03 + i * 0.02, 0, 1.7, 0.05, 0.14, 0, 0, wob(0.2));
    put("scarecrow", 8.4, 41, -0.5); tree(-7.4, 17, { tone: "gold", h: 3, r: 2.2, k: 1.05 }); tree(8.8, 15, { kind: "birch", tone: "gold", k: 1.2 }); tree(-9.6, 44, { tone: "red", k: 1.1 });
    // 65 m: hay. Somebody rustles behind it.
    for (const [x, m, t] of [[6.1, 60, 0.3], [5.7, 66.5, -0.25], [8.8, 63, 1.2], [9.6, 70, 0.4], [-7.6, 69, 0.8], [7.4, 28, 0.9], [11, 36, 0.2], [-9.5, 54, 1.1]]) put("roundbale", x, m, t, { k: 1.35 });
    put("bale", 4.9, 57.5, 0.4); put("bale", 5, 69.4, -0.3, { two: true });
    // The pines come closer and closer.
    for (const [x, m, h] of [[-13, 30, 1.3], [14, 48, 1.4], [-12, 60, 1.35], [12.5, 74, 1.4], [-10.5, 76, 1.3], [-14, 82, 1.6], [9.4, 82, 1.35], [13.6, 88, 1.6], [-8.6, 86, 1.4], [-12, 92, 1.5], [7.4, 91, 1.3], [10.6, 97, 1.6], [6.6, 101, 1.4], [-11.4, 101, 1.6], [-7, 104, 1.35], [13, 105, 1.5], [8.6, 109, 1.5], [-10, 110, 1.55], [-6.6, 114, 1.4], [6.4, 116, 1.35], [11.6, 116, 1.6], [-12.6, 118, 1.6], [-7.2, 122, 1.45], [-10.8, 127, 1.6], [12.4, 126, 1.5], [-6.2, 130, 1.35], [7.4, 133, 1.4], [10.8, 135, 1.6], [-9.2, 136, 1.55], [6.2, 140, 1.4], [-6.4, 143, 1.45], [9.8, 143, 1.6], [-11.6, 146, 1.6]]) k.pine(x, m, h, Math.abs(x) > 9);
    // 95 m: a storm has thrown the pines over.
    fallen(b, -8.2, 93.5, -1.05, 7, 0.28); fallen(b, -7.6, 97.6, -1.9, 6.4, 0.24); fallen(b, 8.6, 86.4, 1.25, 6.6, 0.23);
    put("stump", -5, 89.4, 0.4); put("stump", 5.3, 105.6, 1.2); put("woodpile", 6, 111.5, -1.35);
    // 125 m: the stand of the hunters.
    stand(b, 6.7, 125, -P / 2 - 0.15); put("bench", -5.4, 125.4, P / 2, { hex: 0x9a7a58 });
    k.gate("bor", length, { raw: true });
    put("post", 5.2, length - 2.4, -0.3, { art: "noentry", w: 0.5 });
    for (const [x, m] of [[-6, 20], [6.6, 33], [-6.4, 47], [6.2, 52], [-6.2, 74], [6.2, 95], [5.6, 119], [-5.6, 108], [-5.4, 138], [5.6, 145]]) bush(x, m, { tone: m < 72 ? pick(["red", "gold", "olive"]) : pick(["olive", "dark", "green"]), k: 0.8 + rand() * 0.5 });
    // Dry grass in the field, ferns under the trees.
    k.grass({ to: 82 });
    k.grass({ from: 82, step: 0.1, near: ["grass", "fern", "meadow"], far: ["fern", "fern", "grass", "fern", "hay"], tones: [0xa8b070, 0x8a9a58, 0xb8a868, 0x7f9458, 0xc09a58], tall: 0.8, middle: 30, dry: [0x98a068, 0x88905a] });
    k.leaves(150, 0, 84); k.leaves(40, 84, length, [0xb88a48, 0xa87040, 0xc89a50]);
    k.piles([[-3, 11], [2.8, 47], [-3.2, 61], [2.9, 79]]);
    for (let i = 0; i < 26; i++) b.at(wob(16), -(84 + rand() * 72)).mark("moss", pick([0x9aa868, 0x86985a]), 0, 0, 1.2 + rand() * 1.4, undefined, rand() * 6, 0.8, 0.013 + rand() * 0.008);
  },
};
