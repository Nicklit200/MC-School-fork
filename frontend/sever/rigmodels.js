// What rigview.js needs to know of each of the three: its pieces, the stand under it, the room around it, how it looks when it is
// done. see: [how far it is turned, from how high one looks] when nothing else is to be seen.
import { BIKE, chainset } from "./rigbike.js";
import { MOTO, blocks, starts } from "./rigmoto.js";
import { grom } from "./riggrom.js";
import { post } from "./rigstand.js";

export const MODELS = {
  bike: { ...BIKE, chain: chainset, stand: post, see: [1.08, 0.13], room: { far: 1.95, round: 1.06, wide: 3.9 }, ring: (play) => play("bell") },
  moto: { ...MOTO, stand: blocks, see: [1.02, 0.14], room: { far: 2.15, round: 1.24, wide: 4.2 }, ring: (play) => play("kick"), cheer: starts, long: 4.3 },
  // The car is drawn anew for every picture: it changes under his hands.
  grom,
};
