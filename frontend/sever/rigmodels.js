// What rigview.js needs to know of each of the three: its pieces, the stand under it, the room around it, how it looks when it is
// done. see: [how far it is turned, or for the bicycle at its wall how far his eye goes round it, from how high one looks] when nothing else is
// to be seen. The bicycle has neither stand nor room: it leans where it really stands, see rigplace.js.
import { BIKE, chainset } from "./rigbike.js";
import { MOTO, blocks, starts } from "./rigmoto.js";
import { grom } from "./riggrom.js";

export const MODELS = {
  bike: { ...BIKE, chain: chainset, see: [0.3, 0.13], room: {}, ring: (play) => play("bell"), long: 4.6 },
  moto: { ...MOTO, stand: blocks, see: [1.02, 0.14], room: { far: 2.15, round: 1.24, wide: 4.2 }, ring: (play) => play("kick"), cheer: starts, long: 4.3 },
  // The car is drawn anew for every picture: it changes under his hands.
  grom,
};
