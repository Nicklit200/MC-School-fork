// The road to the old hospital. A first sketch: field on both sides and a gate at the end.
import { rand } from "../models.js";
import { P, pick, wob } from "./kit.js";

// What stands at this place, for everybody who comes out of the fog there. See ends.js.
export const end = { wide: 37, at: 0, list: [{ t: "house", x: 11, z: 12, w: 8, d: 8, h: 4, hex: 0x8a7a68, front: "home" }] };

export const hospital = {
  sky: "trees",
  build(k) {
    k.gate("hospital");
    k.grass();
    k.leaves(120, 0, k.length);
  },
};
