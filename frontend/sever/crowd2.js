// The special ones and the three who rule a place: who wears what, and where the joints are that only they have. What there is to wear:
// tools/people/dead2.js. How they hold themselves: STANCE in brood.js and hold in the files of the bosses, they set the scale and the turn of
// these joints, so the names here are the names there.
import { dead, pick } from "./crowdkinds.js";

export const KINDS2 = {
  // His head sits on a neck as long as his forearm, and the sack below his chin fills up before he spits.
  spitter: (v) => dead(v, {
    wear: { body: "hunch", arms: "bare", neck: "bird", legs: "pants", feet: pick(["shoe", "none", "shoes", "none", "shoe"], v), hair: pick(["strands", "none", "strands", "none", "strands"], v) },
    dye: { skin: pick([0xb4bd84, 0xa6b086, 0xbcbb80, 0x9fae7c, 0xb2b68c], v), body: pick([0x66704a, 0x5f5a44, 0x56684e, 0x6c6646, 0x4f5c4c], v), legs: pick([0x3a4034, 0x443c32, 0x34403e, 0x403c30, 0x3a3a3c], v), feet: 0x2e2a22, eyes: [0xe4ff7a, 1], sack: [0x86c81e, 0.24], pus: [0xa4f032, 0.9] },
    more: { neck: ["torso", 0, 1.42, 0.03], sac: ["neck", 0, 1.62, 0.08] }, hang: { head: ["neck", 0, 1.92, 0.08] },
  }),
  bloater: (v) => dead(v, {
    wear: { body: "shirt", belly: "burst", legs: "pants", feet: pick(["shoes", "shoe", "shoes", "none", "shoe"], v), hair: pick(["strands", "none", "none", "strands", "none"], v) },
    dye: { skin: pick([0xc0a565, 0xb79d62, 0xc4aa74, 0xb0a060, 0xbe9c5c], v), body: pick([0x6b5236, 0x5a4a52, 0x4d5a44, 0x6a4038, 0x57503c], v), legs: pick([0x3c3a48, 0x46403a, 0x3a4240, 0x3c3c40, 0x443a34], v), feet: 0x2c2622, eyes: [0xffd75a, 1], pus: [0xff7a14, 0.9] },
    size: { torso: [1.34, 1, 1.22], hips: [1.42, 1, 1.3], head: [1.06, 0.95, 1.05], up: [1.36, 1, 1.36], low: [1.34, 1, 1.34], hand: [1.25, 1.05, 1.25], thigh: [1.52, 1, 1.45], shin: [1.4, 1, 1.35] },
    more: { belly: ["torso", 0, 1.02, 0.1] }, hang: { head: ["torso", 0, 1.475, 0.06] },
  }),
};
