// The roads that lead further out: to the oak wood, along the ore railway to the deep mine, and into the black wood. Each of them
// goes on for more than half a kilometre, so what stands beside it follows its four places: groups in roads.js.
import { rand } from "../models.js";
import { P, pick, wob } from "./kit.js";
import { fallen, stand } from "./bor.js";

const both = (f) => { f(-1); f(1); };
// Something at both sides every so many metres, never the same twice. near: how close it comes to the road.
const along = (k, step, near, f) => { for (let m = 14; m < k.length - 8; m += step * (0.7 + rand() * 0.6)) both((s) => f(s * (near + rand() * 6), m + wob(step * 0.6), s)); };
// Two trunks and a beam over the road, where it ends.
const beams = (b, m, hex) => { b.at(0, -m); both((s) => b.rod("bark", hex, s * 4.6, 0, 0, s * 4.5, 4.3, 0, 0.19, 9, 0.15)); b.rod("bark", hex, -5.2, 4, 0, 5.2, 4.12, 0, 0.17, 9, 0.14); };

export const oak = {
  sky: "trees",
  build(k) {
    const { b, put, tree, bush, length } = k, at = (i) => k.road.groups[i].at * (length / k.road.length);
    put("barrier", -5.4, 2, 0.5); put("cone", 4.7, 3.2, 0);
    along(k, 13, 7, (x, m) => tree(x, m, { tone: pick(["gold", "red", "gold", "olive"]), h: 3 + rand(), r: 2.1 + rand() * 0.6, k: 1.1 + rand() * 0.35 }));
    along(k, 21, 5.2, (x, m) => bush(x, m, { tone: pick(["olive", "dark", "gold"]), k: 0.8 + rand() * 0.6 }));
    // The ford, the fallen oak, the caravan, the stand of the hunters.
    for (let i = 0; i < 9; i++) b.at(wob(9), -at(0) + wob(9)).mark("moss", pick([0x9aa868, 0x86985a]), 0, 0, 1.6 + rand() * 1.4, undefined, rand() * 6, 0.8, 0.013 + rand() * 0.008);
    fallen(b, -8.4, at(1), -1.2, 8, 0.4); fallen(b, 8.8, at(1) + 6, 1.3, 7, 0.34); put("stump", -5.2, at(1) - 5, 0.4); put("woodpile", 6, at(1) + 11, -1.35);
    put("wagon", 6.2, at(2), 0.5, { hay: true }); put("tires", -5.6, at(2) + 3, 0); put("bench", -5.4, at(2) - 4, P / 2, { hex: 0x9a7a58 });
    stand(b, 6.7, at(3), -P / 2 - 0.15); stand(b, -7.4, at(3) + 14, P / 2 + 0.2);
    beams(b, length, 0xc8a080);
    k.grass({ near: ["grass", "fern", "meadow"], far: ["fern", "fern", "grass", "hay"], tones: [0xa8b070, 0x8a9a58, 0xb8a868, 0x9a8a48, 0xc09a58], tall: 0.8, middle: 40, dry: [0x98a068, 0x88905a] });
    k.leaves(260, 0, length); k.piles([[-3, at(0)], [2.8, at(1)], [-2.7, at(2)], [2.9, at(3)]]);
  },
};
export const deep = {
  sky: "trees",
  build(k) {
    const { b, put, tree, bush, length } = k, at = (i) => k.road.groups[i].at * (length / k.road.length);
    put("barrier", -5.4, 2, 0.5); put("cone", 4.7, 3.2, 0); put("tires", 5.4, 5, 0);
    // The rails of the ore railway run beside the road all the way.
    for (const x of [5.6, 6.5]) for (let m = 6; m < length - 4; m += 6) b.at(x, -m - 3).box("*metal", 0x7a6a5e, 0, 0.1, 0, 0.09, 0.12, 5.9);
    for (let m = 6; m < length - 4; m += 1.5) b.at(6.05, -m, wob(0.06)).box("wood", pick([0x8a7460, 0x74604e]), 0, 0.02, 0, 1.7, 0.09, 0.24);
    along(k, 16, 9, (x, m) => tree(x, m, { kind: rand() < 0.6 ? "bare" : "birch", h: 3 + rand(), k: 1.1 + rand() * 0.3 }));
    along(k, 19, 5, (x, m, s) => (s < 0 ? b.at(x, -m, rand() * 6).ball("rock", pick([0xb0a89c, 0x9a9288, 0xc0a890]), 0, 0.3, 0, 0.6 + rand() * 0.9, 0.5 + rand() * 0.6, 0.6 + rand() * 0.8, 8, 6) : bush(x + 3, m, { tone: pick(["olive", "gold"]), k: 0.7 + rand() * 0.5 })));
    // The dead end, the ore tubs, the slag heap, the tower over the shaft.
    put("lamp", -5.4, at(0), P / 2, { off: true });
    for (const d of [-6, -2, 3]) b.at(6.05, -at(1) - d, wob(0.1)).box("*metal", pick([0x8a5a44, 0x6a5248]), 0, 0.42, 0, 1.15, 0.8, 1.7).ball("rock", 0x8a7a70, 0, 1.2, 0, 0.5, 0.26, 0.76, 8, 6);
    for (let i = 0; i < 7; i++) b.at(-8.6 + wob(5), -at(2) + wob(13), rand() * 6).ball("dirt", pick([0x8a7a70, 0x9a8878, 0x74685e]), 0, 0.2, 0, 2.2 + rand() * 1.6, 1.4 + rand() * 1.5, 2.2 + rand() * 1.4, 10, 7);
    b.at(-8.6, -at(3)); both((s) => { b.rod("*metal", 0x8a5a44, s * 1.9, 0, 1.8, s * 0.6, 8.4, 0, 0.14, 7).rod("*metal", 0x8a5a44, s * 1.9, 0, -1.8, s * 0.6, 8.4, 0, 0.14, 7); }); for (const y of [2.4, 4.6, 6.6]) b.box("*metal", 0x7a5040, 0, y, 0, 3.2 - y * 0.26, 0.12, 0.12); b.cyl("*metal", 0x5a4a42, 0, 8.6, 0, 1.1, 0.16, 18, 1.1, P / 2);
    beams(b, length, 0xa89080);
    k.grass({ step: 0.13, near: ["grass", "hay"], far: ["hay", "grass", "hay"], tones: [0xb8a078, 0xa08c60, 0xc8b088, 0x988458], tall: 0.8, middle: 40, dry: [0xa09070, 0x8a7c5c] });
    k.leaves(90, 0, length);
  },
};
export const black = {
  sky: "pines", air: 0xa9b0ac, drift: [0x6a5a48, 0x7a6850, 0x5a5044],
  build(k) {
    const { b, put, tree, bush, length } = k, at = (i) => k.road.groups[i].at * (length / k.road.length);
    put("barrier", -5.2, 2, 0.4); put("barrier", 5, 5, -0.5);
    along(k, 15, 7.6, (x, m) => k.pine(x, m, 1.4 + rand() * 0.35, Math.abs(x) > 10));
    along(k, 24, 5.6, (x, m) => tree(x, m, { kind: "bare", h: 3.4 + rand() * 0.8, k: 1.25 }));
    along(k, 27, 5, (x, m) => bush(x, m, { tone: pick(["dark", "dark", "olive"]), k: 0.7 + rand() * 0.6 }));
    // Crosses beside the road, the logs over the swamp, the dead masts, the last barrier.
    for (let i = 0; i < 7; i++) { const s = i % 2 ? 1 : -1; b.at(s * (5 + rand() * 3), -at(0) + i * 2.4 - 8, wob(0.5)).box("wood", 0x8a7868, 0, 0, 0, 0.11, 1.5, 0.09, 0, 0, wob(0.16)).box("wood", 0x8a7868, 0, 1.05, 0, 0.72, 0.1, 0.08, 0, 0, wob(0.2)); }
    fallen(b, -8, at(1) - 4, -1.05, 7, 0.28); fallen(b, 8.4, at(1) + 5, 1.25, 6.6, 0.24);
    for (let i = 0; i < 12; i++) b.at(wob(15), -at(1) + wob(20)).mark("moss", pick([0x5a6848, 0x4a5a40]), 0, 0, 1.8 + rand() * 1.6, undefined, rand() * 6, 0.85, 0.013 + rand() * 0.008);
    both((s) => b.at(s * 7.6, -at(2) - s * 5).rod("*metal", 0x6a726e, 0, 0, 0, 0, 9, 0, 0.16, 8, 0.1).box("*metal", 0x5a625e, 0, 8.6, 0, 1.9, 0.12, 0.12).rod("*metal", 0x5a625e, 1.8, 0, 0, 0, 5.4, 0, 0.03, 4));
    put("barrier", -5.4, at(3), 0.7); put("barrier", 5.6, at(3) + 3, -0.4); put("lamp", 5.4, at(3) - 6, -P / 2, { off: true });
    beams(b, length, 0x8a7868);
    k.grass({ step: 0.12, near: ["grass", "fern"], far: ["fern", "fern", "grass"], tones: [0x6f8058, 0x5f7050, 0x7f8a5c, 0x8a8458], tall: 0.8, middle: 30, dry: [0x788058, 0x6a7050] });
  },
};
