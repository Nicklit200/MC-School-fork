// The special ones and the three who rule a place: who wears what, and where the joints are that only they have. What there is to wear:
// tools/people/dead2.js. How they hold themselves: STANCE in brood.js and hold in the files of the bosses, they set the scale and the turn of
// these joints, so the names here are the names there.
import { dead, pick } from "./crowdkinds.js";

export const KINDS2 = {
  // His head sits on a neck as long as his forearm, and the sack below his chin fills up before he spits.
  spitter: (v) => dead(v, {
    wear: { body: "hunch", arms: "bare", neck: "bird", legs: "pants", feet: pick(["shoe", "none", "shoes", "none", "shoe"], v), hair: pick(["strands", "none", "strands", "none", "strands"], v) },
    dye: { skin: pick([0xb4bd84, 0xa6b086, 0xbcbb80, 0x9fae7c, 0xb2b68c], v), body: pick([0x66704a, 0x5f5a44, 0x56684e, 0x6c6646, 0x4f5c4c], v), legs: pick([0x3a4034, 0x443c32, 0x34403e, 0x403c30, 0x3a3a3c], v), feet: 0x2e2a22, eyes: [0xe4ff7a, 1], sack: [0x86c81e, 0.24], pus: [0x9cec2c, 0.55] },
    more: { neck: ["torso", 0, 1.42, 0.03], sac: ["neck", 0, 1.62, 0.08] }, hang: { head: ["neck", 0, 1.92, 0.08] },
  }),
  // As wide as he is tall to the shoulder, and about to burst.
  bloater: (v) => dead(v, {
    wear: { body: "shirt", belly: "burst", legs: "pants", feet: pick(["shoes", "shoe", "shoes", "none", "shoe"], v), hair: pick(["strands", "none", "none", "strands", "none"], v) },
    dye: { skin: pick([0xc0a565, 0xb79d62, 0xc4aa74, 0xb0a060, 0xbe9c5c], v), body: pick([0x6b5236, 0x5a4a52, 0x4d5a44, 0x6a4038, 0x57503c], v), legs: pick([0x3c3a48, 0x46403a, 0x3a4240, 0x3c3c40, 0x443a34], v), feet: 0x2c2622, eyes: [0xffd75a, 1], pus: [0xff7a14, 0.9] },
    size: { torso: [1.34, 1, 1.22], hips: [1.42, 1, 1.3], head: [1.06, 0.95, 1.05], up: [1.36, 1, 1.36], low: [1.34, 1, 1.34], hand: [1.25, 1.05, 1.25], thigh: [1.52, 1, 1.45], shin: [1.4, 1, 1.35] },
    more: { belly: ["torso", 0, 1.0, 0] }, hang: { head: ["torso", 0, 1.475, 0.06] },
  }),
  // Nobody can tell any more who it has been. Everything on him is long: the dress, the hair, the arms.
  screamer: (v) => dead(v, {
    wear: { skin: "raw", face: "maw", body: "gown", arms: ["bare", "fore"], legs: "shanks", hair: "mane", nails: "long" },
    dye: { skin: pick([0xcfc3cf, 0xc4bccc, 0xd2c6c8, 0xbfbac8, 0xcdbfcb], v), hair: pick([0x1a141f, 0x221a24, 0x17141c, 0x241e28, 0x1a1218], v), body: pick([0x6a3f8c, 0x5a3c86, 0x744080, 0x513f88, 0x6c3a76], v), eyes: [0xffd0e0, 1], maw: [0xff3a78, 1], nails: 0x3a2030 },
    size: { torso: [0.92, 1.02, 0.95], head: [0.97, 1, 1], up: [0.9, 1.2, 0.9], low: [0.9, 1.24, 0.9], hand: [1, 1.15, 1], shin: [0.9, 1, 0.9] },
    more: { maw: ["head", 0, 1.575, 0.115] }, torn: { body: 0, legs: 0 },
  }),
  // On all fours, a dog's head, bones along his back.
  leaper: (v) => dead(v, {
    wear: { skin: "raw", face: "hound", spine: "ridge", arms: "fore", legs: "shorts", hands: "paw", hair: "none" },
    dye: { skin: pick([0xb9744c, 0xa96a48, 0xc08052, 0xa2644a, 0xb57a58], v), legs: pick([0x7a3216, 0x5a3a2a, 0x8a4020, 0x4c3a34, 0x6e4426], v), eyes: [0xffe04a, 1], ember: [0xff7a22, 0.9], nails: 0xe8dcc4, bone: 0xdccaa8 },
    size: { torso: [1.12, 1, 1.16], hips: [1, 1, 1], head: [1.08, 1.08, 1.08], up: [1.1, 1.42, 1.1], low: [1.08, 1.4, 1.08], hand: [1.25, 1, 1.25], thigh: [1.12, 1, 1.15] }, torn: { body: 0, legs: 1 },
  }),
  // Pale as something from under a stone.
  listener: (v) => dead(v, {
    wear: { skin: "raw", face: "blind", spine: "knobs", arms: "fore", legs: "shorts", nails: "long", hair: "none" },
    dye: { skin: pick([0xe2d6ce, 0xd6ccc8, 0xe6dacc, 0xd2c8c0, 0xdccfc9], v), legs: pick([0x8f807c, 0x7c7474, 0x94866f, 0x6f6a70, 0x877a70], v), nails: 0x2a211c, bone: 0xe8dcc0 },
    size: { torso: [0.98, 1, 0.98], head: [1.04, 1, 1.04], up: [0.94, 1.16, 0.94], low: [0.94, 1.16, 0.94], hand: [1.1, 1.2, 1.1] }, torn: { body: 0, legs: 1 },
    more: { left: ["head", -0.07, 1.66, 0], right: ["head", 0.07, 1.66, 0] },
  }),
  // The shield is a joint of its own: it can be taken from him.
  riot: (v) => dead(v, {
    wear: { body: ["plain", "riot"], sleeves: "plain", legs: "trousers", feet: "boots", hands: "fist", head: "riot", belt: "yes", pads: "yes", shield: "yes", tool: "baton", hair: "none" },
    dye: { body: 0x24426e, sleeves: 0x24426e, trim: pick([0x1f2f4a, 0x22304a, 0x1c2c48, 0x26324a, 0x1f2d44], v), legs: 0x1e2c44, feet: 0x16191e, hands: 0x181b20, head: pick([0x2f66b4, 0x2c5ea6, 0x356cb8, 0x2a5a9e, 0x3064ac], v), belt: 0x14161a, buckle: 0x5a6068, eyes: [0xffb04a, 1] },
    size: { torso: [1.06, 1, 1.05], up: [1.05, 1, 1.05], low: [1.05, 1, 1.05], up0: [1.05, 0.85, 1.05], low0: [1.05, 0.64, 1.05], hand: [1.1, 1, 1.1] }, torn: { body: 1, legs: 1, head: 2 },
    more: { shield: ["torso", -0.04, 1, 0.5] },
  }),
  // A fireman who has changed sides. The joint is the flame of the torch in his fist.
  burner: (v) => dead(v, {
    wear: { skin: "raw", body: "foil", sleeves: "foil", legs: "low", feet: "boots", hands: "fist", head: "hood", tank: "twin", belt: "yes", tool: "torch", hair: "none" },
    dye: { body: pick([0xbcc6cc, 0xb2bcc4, 0xc4cac8, 0xaeb8be, 0xbac2c8], v), legs: 0x98a2a8, feet: 0x1c1a18, hands: 0x3a3430, belt: 0x2a2624, buckle: 0x8a9498, pane: [0xe8981c, 0.3], bottle: [0xc42a18, 0.1], band: [0xe8d83a, 0.45], flame: [0xff6a1c, 1], core: [0xffd05a, 1] },
    size: { torso: [1.16, 1, 1.14], hips: [1.16, 1, 1.14], thigh: [1.16, 1, 1.14], shin: [1.14, 1, 1.12], head: [1.05, 1, 1.05], up: [1.2, 1, 1.2], low: [1.2, 1, 1.2], hand: [1.15, 1, 1.15] }, torn: { body: 0, legs: 0 },
    more: { flame: ["hand1", 0.212, 0.74, 0.46] },
  }),
  // Coat, cape and cap of an officer, a mask for a face. He hunts by ear: nobody has ever seen his eyes.
  commandant: (v) => dead(v, {
    wear: { skin: "raw", face: "mask", body: "coat", cape: "long", legs: "low", feet: "boots", hands: "fist", head: "officer", belt: "yes", hair: "none" },
    dye: { body: 0x5a6a4a, legs: 0x3a4436, feet: 0x141617, hands: 0x1c1e20, belt: 0x4a3222, trim: [0xb0301f, 0.12], brass: 0xd8a840, buckle: 0xc8983a, gas: [0x8fd028, 0.5], eyes: [0xa8e03c, 0.7] },
    size: { torso: [1.36, 1, 1.24], hips: [1.34, 1, 1.24], thigh: [1.34, 1, 1.24], shin: [1.3, 1, 1.24], head: [1.14, 1.08, 1.14], up: [1.34, 1, 1.34], low: [1.3, 1, 1.3], hand: [1.3, 1.05, 1.3] }, torn: { body: 0, legs: 0 },
  }),
  // An orange vest over a heavy body, and yellow muffs: he has not heard anybody for years.
  storekeeper: (v) => dead(v, {
    wear: { body: "barrel", sleeves: "plain", legs: "trousers", feet: "boots", hands: "fist", ears: "muffs", beard: "wild", belt: "yes", hair: "none" },
    dye: { skin: 0x9aa088, hair: 0x3a3630, body: 0x4a5560, sleeves: 0x4a5560, vest: [0xe0641a, 0.1], band: [0xe8f04a, 0.45], muffs: [0xe8b41c, 0.06], legs: 0x353c46, feet: 0x201c18, hands: 0xc8922c, belt: 0x241e1a, buckle: 0x8a8f94, eyes: [0xffb030, 1] },
    size: { torso: [1.42, 1, 1.26], hips: [1.4, 1, 1.26], thigh: [1.4, 1, 1.26], shin: [1.34, 1, 1.24], head: [1.14, 1.06, 1.14], up: [1.34, 1, 1.34], low: [1.3, 1, 1.3], hand: [1.34, 1.05, 1.34] }, torn: { body: 1, legs: 1 }, shirt: 0x3c464f,
  }),
  // A giant in a harness, and the yellow helmet of the airfield.
  tug: (v) => dead(v, {
    wear: { body: "harness", arms: "strong", legs: "trousers", feet: "boots", hands: "fist", head: "hard", face: "goggles", ears: "muffs", pads: "yes", hair: "none" },
    dye: { skin: 0x8f9a80, body: 0x3a4650, belt: 0x3a281a, band: [0xe8b21c, 0.5], buckle: 0xc8a048, trim: 0x2c3236, muffs: 0x3a4246, head: [0xe0a818, 0.06], legs: 0x4a4034, feet: 0x1a1816, hands: 0x5a3a22, eyes: [0xffe04a, 1] },
    size: { torso: [1.52, 1.03, 1.4], hips: [1.42, 1, 1.32], thigh: [1.42, 1, 1.34], shin: [1.36, 1, 1.3], head: [1.14, 1.08, 1.14], up: [1.44, 1, 1.44], low: [1.4, 1, 1.4], hand: [1.44, 1.05, 1.44] }, torn: { body: 1, legs: 1, head: 2 },
  }),
};
