// What rigview.js needs to know of each of the three: its pieces, the stand under it, the room around it, how it looks when it is
// done. see: [how far it is turned, from how high one looks] when nothing else is to be seen.
import { BIKE, LOCAL, chainset } from "./rigbike.js";
import { post } from "./rigstand.js";

export const MODELS = {
  bike: { ...BIKE, local: LOCAL, chain: chainset, stand: post, see: [1.08, 0.13], room: { far: 1.95, round: 1.06, wide: 3.9 }, ring: (play) => play("bell") },
};
