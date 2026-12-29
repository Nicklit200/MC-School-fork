// The road from home to the farm: a wet track between two fields.
import { rand } from "../models.js";
import { pick, wob } from "./kit.js";

export const farm = {
  sky: "trees",
  build(k) {
    const { b, put, fence, tree, bush, length } = k;
    // The near end: a sign, a barrier that somebody pushed aside.
    put("barrier", -5.4, 2, 0.5); put("cone", 4.7, 3.2, 0);
    put("tires", 5.4, 4, 0);
    // 35 m: the broken fence. It runs along the left side and gives way.
    fence(-4.7, 6, -4.6, 31); fence(-4.6, 39, -4.8, 56);
    for (let i = 0; i < 5; i++) b.at(-4.7 - rand() * 0.9, -32 - i * 1.5, wob(1.6)).box("wood", pick([0xb89c80, 0xa08870]), 0, 0.03 + i * 0.02, 0, 1.7, 0.05, 0.14, 0, 0, wob(0.2));
    fence(5.1, 84, 5.3, 108);
    fence(-5.2, 128, -4.7, 149); fence(4.7, 136, 4.7, 149);
    // 65 m: hay, some of it far out in the field.
    for (const [x, m, t] of [[6.1, 60, 0.3], [5.7, 66.5, -0.25], [8.8, 63, 1.2], [9.6, 70, 0.4], [6.4, 73, 1.5], [-7.4, 71, 0.8], [7.6, 22, 0.9], [11, 34, 0.2], [-9.5, 48, 1.1], [-10, 112, 0.4], [9.5, 118, 0.9]]) put("roundbale", x, m, t, { k: 1.35 });
    put("bale", 4.9, 57.5, 0.4); put("bale", 5, 69.4, -0.3, { two: true });
    // 95 m: the lonely tree with its branches over the road.
    tree(-5.6, 95, { tone: "gold", h: 3.6, r: 2.5, k: 1.15 }); tree(-6.6, 12, { tone: "red", h: 3.2, r: 2.1, k: 1 }); tree(7.4, 46, { tone: "gold", k: 1.1, h: 2.8 }); tree(-8.6, 63, { kind: "bare", h: 3.4, k: 1.2 }); tree(8.2, 99, { kind: "bare", h: 3, k: 1.3 }); tree(8.8, 14, { kind: "birch", tone: "gold", k: 1.2 }); tree(-9, 120, { kind: "birch", tone: "gold", k: 1.2 }); tree(9.6, 82, { tone: "red", k: 1.1 }); tree(-9.4, 36, { tone: "gold", k: 1.2 });
    put("stump", -5.4, 88, 0.4);
    // 125 m: the cart.
    put("wagon", 5.5, 125, 0.5, { hay: true }); put("barrow", -5.2, 122, 2.1); put("milkcan", 4.7, 128.6, 0);
    k.gate("farm");
    put("mailbox", 5.3, length - 1.2, 0); put("pumpkins", -5.2, length - 1.6, 0.4);
    for (const [x, m] of [[-6, 20], [6.6, 29], [-6.4, 43], [6.2, 52], [-6.2, 78], [6.9, 90], [-6.6, 104], [6.4, 110], [-6.2, 134], [7, 140]]) bush(x, m, { tone: pick(["red", "gold", "olive"]), k: 0.9 + rand() * 0.6 });
    k.grass();
    k.leaves(230, 0, length);
    k.piles([[-3, 11], [2.8, 47], [-2.7, 93], [-1.4, 97], [2.9, 100], [-3.2, 61]]);
  },
};
