// Wolf, dogs and deer: low models in large flat facets like everybody else here. Rings of corners from the tail to the nose, every facet with
// one clean colour, the back dark and the belly pale. One mesh each, see fuse() in models.js. They look to +z and are measured from the joint a part
// hangs on: how high the back is, where head and legs begin is what pose() in models.js and blows.js move.
import { Cage, bent, stem } from "./heldtools.js";

const { hypot } = Math;
// A cut across the trunk or a head: how far to the front, its upper and lower edge, half as wide as it is. Eight corners, from the top round over
// the side of +x.
const hull = ([z, top, low, w]) => { const h = top - low; return [[0, top, z], [w * 0.64, top - h * 0.09, z], [w, top - h * 0.42, z], [w * 0.72, top - h * 0.84, z], [0, low, z], [-w * 0.72, top - h * 0.84, z], [-w, top - h * 0.42, z], [-w * 0.64, top - h * 0.09, z]]; };
// Its colours from the back to the belly: the same on both sides. other: what some of the rows have instead.
const coat = (c, other = {}) => (j, i) => (other[j] || c)[[0, 1, 2, 3, 3, 2, 1, 0][i]];
const spike = (g, [x, y, z], [tx, ty, tz], r, hex, dark = hex) => g.body([[[x - r, y, z - r], [x + r, y, z - r], [x + r, y, z + r], [x - r, y, z + r]], [0, 1, 2, 3].map(() => [tx, ty, tz])], (_, i) => (i % 2 ? dark : hex), { ends: false });
const flip = (pts) => pts.map(([x, y, z]) => [-x, y, z]);
// The same on both sides of the head.
const twice = (f) => { f((p) => p); f(flip); };
// A rod through these points, thinner towards the end.
const rod = (g, pts, r0, r1, hex) => g.body(pts.map(([x, y, z], i) => { const r = r0 + ((r1 - r0) * i) / (pts.length - 1); return [[x - r, y, z - r * 0.4], [x, y + r * 0.3, z - r], [x + r, y, z + r * 0.4], [x, y - r * 0.3, z + r]]; }), hex, { ends: false });

// The family of the wolf. c: [back, side, flank, belly], dark: paws, ears, nose, mane: how long the hair on his back is, tail: bushy or thin,
// ears: up, or one of them hangs, points: muzzle and legs in another colour.
function canine({ c, dark, points = c[1], mane, tail, droop = 0, collar, teeth = true }) {
  const body = new Cage(), head = new Cage(), eyes = new Cage(), lean = mane ? 1 : 0.92;
  body.body([[-0.47, 0.07, -0.03, 0.045], [-0.42, 0.125, -0.11, 0.1], [-0.29, 0.145, -0.15, 0.125], [-0.08, 0.115, -0.095 * lean, 0.1], [0.13, 0.15, -0.17, 0.135], [0.31, 0.19, -0.2, 0.148], [0.46, 0.185, -0.12, 0.115], [0.55, 0.15, -0.02, 0.08]].map(hull), coat(c, points === c[1] ? {} : { 5: [c[0], c[1], c[1], points], 6: [c[0], c[1], points, points] }));
  // The hair along his back stands up.
  if (mane) for (const [z, y, h] of [[0.4, 0.165, 0.09], [0.27, 0.17, 0.1], [0.14, 0.14, 0.085], [0.0, 0.11, 0.065], [-0.14, 0.108, 0.05]]) spike(body, [0, y, z], [0, y + h * mane, z - 0.13], 0.04, c[0], dark);
  body.body(bent(6, tail === "thin" ? [[0.08, -0.43, 0.028, 0.028], [0.13, -0.53, 0.024, 0.024], [0.22, -0.6, 0.018, 0.018], [0.33, -0.61, 0.006, 0.006]] : tail === "up" ? [[0.08, -0.43, 0.03, 0.03], [0.16, -0.55, 0.045, 0.045], [0.29, -0.6, 0.05, 0.05], [0.4, -0.54, 0.035, 0.035], [0.45, -0.47, 0.006, 0.006]] : [[0.06, -0.43, 0.035, 0.035], [0.01, -0.56, 0.058, 0.06], [-0.1, -0.67, 0.066, 0.07], [-0.22, -0.76, 0.048, 0.052], [-0.32, -0.81, 0.006, 0.006]]), (j, i) => (j > 2 ? dark : i < 3 ? c[1] : c[0]));
  head.body([[-0.1, 0.09, -0.16, 0.112], [0.02, 0.16, -0.12, 0.116], [0.1, 0.208, -0.03, 0.104], [0.17, 0.224, 0.036, 0.1], [0.235, 0.198, 0.052, 0.078], [0.272, 0.156, 0.056, 0.05], [0.38, 0.13, 0.068, 0.036], [0.408, 0.118, 0.08, 0.024]].map(hull), coat(c, { 4: [c[0], c[1], points, points], 5: [c[0], points, points, points], 6: [dark, dark, dark, points] }), { ends: [null, dark] });
  head.body([[0.16, 0.046, 0.006, 0.052], [0.26, 0.022, -0.014, 0.038], [0.345, -0.006, -0.032, 0.026], [0.362, -0.014, -0.03, 0.014]].map(hull), (j, i) => (i === 0 || i === 7 ? 0x6a2622 : points));
  twice((m) => {
    const s = m([[1, 0, 0]])[0][0], hangs = droop && s > 0;
    // Ears: dark inside. One that hangs is folded once.
    const e = hangs ? [[0.05, 0.2, 0.14], [0.1, 0.185, 0.12], [0.145, 0.13, 0.15]] : [[0.034, 0.212, 0.15], [0.088, 0.19, 0.12], [0.1, 0.33, 0.105]];
    head.facet(m([e[0], e[1], e[2]]), hangs ? c[1] : 0x4a3a34, [0, 0.1, 0.05]); head.facet(m([e[0], [0.06, 0.196, 0.085], e[2]]), c[0], [s * 0.2, 0.2, 0.2]); head.facet(m([e[1], [0.06, 0.196, 0.085], e[2]]), c[0], [0, 0.2, 0.3]);
    eyes.facet(m([[0.034, 0.152, 0.262], [0.05, 0.172, 0.246], [0.07, 0.17, 0.236], [0.056, 0.15, 0.252]]), 0xffc65a, [0, 0.14, 0.2]);
    if (teeth) { spike(head, m([[0.022, 0.076, 0.368]])[0], m([[0.02, 0.034, 0.374]])[0], 0.008, 0xf0e8d4); spike(head, m([[0.017, -0.008, 0.342]])[0], m([[0.015, 0.03, 0.35]])[0], 0.007, 0xf0e8d4); }
  });
  if (collar) body.body([[0.425, 0.21, -0.165, 0.137], [0.475, 0.212, -0.14, 0.13]].map(hull), collar, { ends: false });
  const legs = [true, false].flatMap((front) => [-1, 1].map((s) => {
    const up = new Cage(), low = new Cage(), leg = (j) => (j < 1 ? c[1] : points);
    up.body(stem(6, front ? [[0.1, 0.042, 0.075, 0], [-0.04, 0.056, 0.085, 0], [-0.19, 0.036, 0.05, -0.004], [-0.275, 0.032, 0.041, -0.008]] : [[0.13, 0.046, 0.085, -0.02], [-0.03, 0.068, 0.115, 0], [-0.17, 0.047, 0.07, 0.034], [-0.275, 0.035, 0.045, 0.04]], s * 0.006), (j) => (j < 2 ? c[1] : leg(j)));
    low.body(stem(6, front ? [[0.01, 0.033, 0.041, -0.008], [-0.06, 0.029, 0.035, 0], [-0.195, 0.025, 0.03, 0], [-0.222, 0.035, 0.041, 0.014], [-0.26, 0.041, 0.06, 0.03]] : [[0.012, 0.036, 0.046, 0.04], [-0.1, 0.028, 0.036, -0.03], [-0.135, 0.026, 0.034, -0.05], [-0.205, 0.024, 0.029, -0.032], [-0.228, 0.035, 0.042, -0.01], [-0.26, 0.041, 0.058, 0.006]]), (j) => (j > (front ? 2 : 3) ? dark : points));
    return [up, low];
  }));
  return { y: 0.62, head: [0, 0.1, 0.42], body, face: head, eyes, legs, leg: [0.12, -0.08, 0.33, -0.35, -0.26] };
}
function stag() {
  const c = [0x754a2c, 0x966640, 0xb0845a, 0xdccaa8], dark = 0x241a14, bone = 0xc4ac86, body = new Cage(), head = new Cage(), eyes = new Cage();
  body.body([[-0.57, 0.1, -0.05, 0.05], [-0.5, 0.19, -0.15, 0.13], [-0.36, 0.215, -0.19, 0.165], [-0.1, 0.17, -0.185, 0.148], [0.14, 0.18, -0.21, 0.165], [0.34, 0.215, -0.2, 0.162], [0.47, 0.205, -0.12, 0.12], [0.55, 0.15, -0.02, 0.07]].map(hull), coat(c, { 0: [c[0], 0xe8dcc8, 0xe8dcc8, 0xe8dcc8] }));
  spike(body, [0, 0.12, -0.55], [0, -0.02, -0.66], 0.045, c[0], 0xf0e8d8);
  head.body(bent(8, [[-0.1, -0.03, 0.1, 0.15], [0.12, 0.06, 0.074, 0.1], [0.3, 0.13, 0.06, 0.08], [0.45, 0.17, 0.056, 0.07]]), (j, i) => (i < 2 || i > 6 ? c[0] : i > 2 && i < 6 ? c[2] : c[1]), { ends: false });
  head.body([[0.1, 0.52, 0.38, 0.05], [0.19, 0.58, 0.365, 0.08], [0.28, 0.57, 0.385, 0.083], [0.35, 0.525, 0.397, 0.062], [0.46, 0.478, 0.4, 0.042], [0.52, 0.464, 0.404, 0.036], [0.537, 0.45, 0.415, 0.02]].map(hull), coat(c, { 3: [c[0], c[1], c[2], c[3]], 4: [c[0], c[2], c[3], c[3]], 5: [dark, dark, dark, c[3]] }), { ends: [null, dark] });
  twice((m) => {
    head.facet(m([[0.06, 0.56, 0.2], [0.07, 0.52, 0.16], [0.23, 0.6, 0.11], [0.15, 0.6, 0.17]]), 0xd8b890, [0, 0.56, 0]); head.facet(m([[0.06, 0.56, 0.19], [0.07, 0.52, 0.15], [0.23, 0.6, 0.1], [0.15, 0.6, 0.15]]), c[0], [0, 0.56, 0.4]);
    eyes.facet(m([[0.066, 0.5, 0.33], [0.076, 0.52, 0.3], [0.08, 0.5, 0.285], [0.073, 0.484, 0.31]]), dark, [0, 0.48, 0.28]);
    rod(head, m([[0.036, 0.56, 0.21], [0.11, 0.72, 0.12], [0.2, 0.88, 0.12], [0.2, 1.03, 0.21]]), 0.02, 0.007, bone); rod(head, m([[0.11, 0.72, 0.12], [0.12, 0.83, 0.27]]), 0.014, 0.005, bone); rod(head, m([[0.2, 0.88, 0.12], [0.31, 1.0, 0.07]]), 0.013, 0.005, bone);
  });
  const legs = [true, false].flatMap((front) => [-1, 1].map(() => {
    const up = new Cage(), low = new Cage();
    up.body(stem(6, front ? [[0.12, 0.048, 0.09, 0], [-0.05, 0.058, 0.09, 0], [-0.28, 0.034, 0.046, 0], [-0.435, 0.029, 0.036, 0]] : [[0.15, 0.055, 0.1, -0.02], [-0.04, 0.076, 0.13, 0], [-0.26, 0.046, 0.066, 0.045], [-0.435, 0.03, 0.04, 0.05]]), (j) => (j < 1 ? c[0] : c[1]));
    low.body(stem(6, front ? [[0.01, 0.03, 0.037, 0], [-0.06, 0.025, 0.031, 0], [-0.3, 0.019, 0.023, 0], [-0.35, 0.027, 0.033, 0.008], [-0.372, 0.024, 0.033, 0.014], [-0.42, 0.034, 0.05, 0.028]] : [[0.01, 0.031, 0.041, 0.05], [-0.12, 0.024, 0.033, -0.03], [-0.16, 0.022, 0.031, -0.05], [-0.31, 0.018, 0.023, -0.03], [-0.352, 0.027, 0.033, -0.012], [-0.374, 0.024, 0.033, -0.006], [-0.42, 0.034, 0.05, 0.008]]), (j) => (j > (front ? 3 : 4) ? dark : j > (front ? 1 : 2) ? c[2] : c[1]));
    return [up, low];
  }));
  return { y: 0.95, head: [0, 0.13, 0.44], body, face: head, eyes, legs, leg: [0.12, -0.08, 0.33, -0.35, -0.42] };
}
export const BEASTS = {
  wolf: () => canine({ c: [0x3b3f44, 0x63676a, 0x85867f, 0xa5a294], dark: 0x23252a, mane: 1, tail: "bushy" }),
  // The dog of the guard: short black hair, brown at the muzzle, the chest and the legs, and a red collar.
  hound: () => canine({ c: [0x1b1b20, 0x28282e, 0x2e2c30, 0x6e4426], dark: 0x141316, points: 0x7c4e2c, mane: 0, tail: "thin", collar: 0xc23a22 }),
  // The one of the trading city: sandy, one ear hangs, and he bites nobody.
  dog: () => canine({ c: [0x9c6c3a, 0xb8874e, 0xcaa26c, 0xe4d0a8], dark: 0x5a4028, mane: 0, tail: "up", droop: 1, teeth: false }),
  deer: stag,
};
