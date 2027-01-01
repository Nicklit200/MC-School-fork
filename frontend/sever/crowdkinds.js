// Who the others are: what everybody wears, his colours and his measures. What there is to wear: tools/people/dead.js and its brothers. v: which of
// the five of his kind, so that no two neighbours in a crowd wear the same.
import { KINDS1 } from "./crowd1.js";
import { KINDS2 } from "./crowd2.js";

export const pick = (l, v) => l[((v % l.length) + l.length) % l.length];
const SKIN = [0x8fa676, 0x84998a, 0x9ca57a, 0x87967f, 0x949c7c], HAIR = [0x2a2320, 0x55504a, 0x4b3524, 0x6a5a40, 0x1c1a1c];
// What all the dead have in common.
export const dead = (v, more = {}) => ({ lady: false, torn: { body: 1, legs: 1 }, ...more, wear: { skin: "dead", hands: "claw", hair: pick(["short", "strands", "none", "strands", "short"], v), ...more.wear }, dye: { skin: pick(SKIN, v), hair: pick(HAIR, v), bone: 0xe6dcc0, eyes: [0xffa04a, 1], ...more.dye } });
export const KINDS = {
  walker: (v) => dead(v, { wear: { body: "shirt", legs: "pants", feet: pick(["shoes", "shoe", "shoe", "none", "shoes"], v) }, dye: { body: pick([0x7c4a42, 0x5b6a5c, 0x7e7052, 0x4b5b6e, 0x7d6552], v), legs: pick([0x424a55, 0x54483a, 0x3a3e38, 0x46464e, 0x4e4032], v), feet: 0x3a2c24 } }),
  ...KINDS1,
  ...KINDS2,
};
