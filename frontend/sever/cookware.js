// What he cooks in and with: pan and pot, board and knife, spoon and ladle, bowls and plates of clay. Every one of them stands on y = 0, its middle at the origin, and says how wide and how
// high it is, so that a dish fits into it. Drawn with the brush of the house, see batch.js. The stove: hob.js, the scene: kitchen.js.
import * as T from "three";
import { mesh } from "./layers.js";

const P = Math.PI, E = P / 2, { sin, cos } = Math;
const loop = (pts, r, n = 40, k = 8) => new T.TubeGeometry(new T.CatmullRomCurve3(pts.map((p) => new T.Vector3(...p))), n, r, k);

// ---------- what stands on the fire ----------
// rim: as wide as it is at the top, floor: inside at the bottom, bed: how high that lies, high: its rim. Its handle looks to the right, along x.
export const PAN = { rim: 0.178, floor: 0.147, bed: 0.008, high: 0.05, long: 0.375 };
export const pan = () => mesh((b) => {
  const iron = 0x3a3b3e, in2 = 0x242120;
  b.lathe("concrete", iron, [[0, 0], [0.137, 0], [0.146, 0.003], [0.172, 0.04], [0.1785, 0.0465]], 0, 0, 0, 64).lathe("*plain", 0x4b4c50, [[0.1785, 0.0465], [0.1785, 0.0488], [0.176, 0.0503], [0.1725, 0.0503], [0.1695, 0.0485]], 0, 0, 0, 64).lathe("*plain", in2, [[0.1695, 0.0485], [0.1655, 0.0425], [0.151, 0.0165], [0.1465, 0.011], [0.141, 0.0084], [0, PAN.bed]], 0, 0, 0, 64);
  // The handle: a rib under it, a hole at its end.
  const row = (x, y, w, t) => [[x, y - t, -w * 0.55], [x, y - t * 0.3, -w], [x, y + t * 0.35, -w * 0.86], [x, y + t * 0.5, 0], [x, y + t * 0.35, w * 0.86], [x, y - t * 0.3, w], [x, y - t, w * 0.55]].reverse();
  b.loft("concrete", iron, [row(0.17, 0.034, 0.024, 0.012), row(0.2, 0.039, 0.0165, 0.011), row(0.25, 0.046, 0.0145, 0.0105), row(0.31, 0.053, 0.0165, 0.0105), row(0.352, 0.056, 0.019, 0.01), row(0.372, 0.057, 0.013, 0.008)], { crease: 0.3 });
  b.cyl("*plain", 0x0c0c0c, 0.35, 0.0605, 0, 0.0078, 0.0012, 16);
});
// A pot of enamel. deep: how high the broth stands in it when it is full.
export const POT = { rim: 0.158, r: 0.1455, bed: 0.009, high: 0.17, deep: 0.122, ear: 0.19 };
export const pot = ({ hex = 0x2f6478, edge = 0x1c313b, inside = 0xf0e6d2 } = {}) => mesh((b) => {
  b.lathe("*plain", hex, [[0, 0], [0.133, 0], [0.144, 0.005], [0.15, 0.018], [0.151, 0.156]], 0, 0, 0, 64).lathe("*plain", edge, [[0.151, 0.156], [0.1565, 0.1595], [0.159, 0.1645], [0.157, 0.1695], [0.1515, 0.1705], [0.1465, 0.167]], 0, 0, 0, 64).lathe("*plain", inside, [[0.1465, 0.167], [0.1455, 0.16], [0.1455, 0.03], [0.14, 0.015], [0.126, 0.0095], [0, POT.bed]], 0, 0, 0, 64);
  for (const s of [-1, 1]) { b.geo("*plain", edge, loop([[s * 0.149, 0.128, -0.045], [s * 0.172, 0.13, -0.045], [s * 0.186, 0.131, -0.034], [s * 0.1905, 0.131, 0], [s * 0.186, 0.131, 0.034], [s * 0.172, 0.13, 0.045], [s * 0.149, 0.128, 0.045]], 0.0068, 30)); for (const z of [-0.045, 0.045]) b.ball("*plain", edge, s * 0.151, 0.128, z, 0.006, 0.011, 0.012, 8, 6); }
});
export const lid = ({ hex = 0x2f6478, edge = 0x1c313b } = {}) => mesh((b) => b.lathe("*plain", edge, [[0.15, 0], [0.157, 0.0015], [0.157, 0.005], [0.152, 0.0085]], 0, 0, 0, 56).lathe("*plain", hex, [[0.152, 0.0085], [0.138, 0.018], [0.09, 0.031], [0.03, 0.037], [0, 0.0375]], 0, 0, 0, 56).lathe("*plain", 0x171d20, [[0.011, 0.036], [0.008, 0.046], [0.016, 0.054], [0.018, 0.061], [0.011, 0.067], [0, 0.068]], 0, 0, 0, 20));

// ---------- what he eats from ----------
// deep: how high its inside lies, wide: how far its flat part goes.
export const PLATE = { r: 0.185, deep: 0.009, wide: 0.135 };
// n: so many corners it has around: fewer for those that stand farther away.
export const plate = ({ hex = 0x7d4630, glaze = 0x2e5f62, line = 0xe2c795, n = 64 } = {}) => mesh((b) => b.lathe("concrete", hex, [[0, 0], [0.098, 0], [0.104, 0.0025], [0.137, 0.0085], [0.18, 0.021], [0.185, 0.0235]], 0, 0, 0, n).lathe("*plain", line, [[0.185, 0.0235], [0.1855, 0.0262], [0.1825, 0.0278], [0.178, 0.027]], 0, 0, 0, n).lathe("*plain", glaze, [[0.178, 0.027], [0.144, 0.0155], [0.135, 0.0105], [0.126, PLATE.deep], [0, PLATE.deep]], 0, 0, 0, n));
// deep: how high the soup stands in it, and how wide it is there.
export const BOWL = { r: 0.136, bed: 0.013, high: 0.084, deep: 0.056, wide: 0.117 };
export const bowl = ({ hex = 0x94543a, glaze = 0xe9dabd, line = 0x6a3d2a, n = 60 } = {}) => mesh((b) => {
  b.lathe("concrete", hex, [[0, 0], [0.058, 0], [0.062, 0.005], [0.067, 0.009], [0.097, 0.027], [0.123, 0.052], [0.1335, 0.073]], 0, 0, 0, n).lathe("*plain", line, [[0.1335, 0.073], [0.1365, 0.079], [0.1355, 0.0845], [0.131, 0.0855], [0.127, 0.082]], 0, 0, 0, n).lathe("*plain", glaze, [[0.127, 0.082], [0.1185, 0.0585], [0.097, 0.037], [0.068, 0.0215], [0.04, 0.0148], [0, BOWL.bed]], 0, 0, 0, n);
  // A line that was scratched into it while it was soft.
  b.lathe("concrete", line, [[0.1155, 0.0437], [0.1175, 0.0453], [0.119, 0.0475]], 0, 0, 0, n);
});
// For what nobody eats: a small one of plain clay.
export const SLOP = { r: 0.074, high: 0.058, deep: 0.034, wide: 0.06 };
export const slop = () => mesh((b) => b.lathe("concrete", 0xa9674a, [[0, 0], [0.042, 0], [0.047, 0.004], [0.068, 0.034], [0.074, 0.054]], 0, 0, 0, 40).lathe("concrete", 0xb9785a, [[0.074, 0.054], [0.0745, 0.058], [0.071, 0.0595], [0.067, 0.057]], 0, 0, 0, 40).lathe("concrete", 0x7c4631, [[0.067, 0.057], [0.06, 0.03], [0.042, 0.011], [0, 0.0085]], 0, 0, 0, 40));
export const mug = (hex = 0x8f4b34) => mesh((b) => { b.lathe("concrete", hex, [[0, 0], [0.036, 0], [0.041, 0.006], [0.043, 0.05], [0.0415, 0.088]], 0, 0, 0, 30).lathe("*plain", 0xe2d2b4, [[0.0415, 0.088], [0.0405, 0.0905], [0.038, 0.09], [0.0365, 0.084], [0.037, 0.02], [0, 0.014]], 0, 0, 0, 30); b.geo("concrete", hex, loop([[0.04, 0.072, 0], [0.058, 0.074, 0], [0.068, 0.058, 0], [0.062, 0.034, 0], [0.041, 0.024, 0]], 0.0055, 22)); });

// ---------- what he works with ----------
// The board: he cuts on it, and wipes from it into the pot. Its handle looks to the right.
export const BOARD = { w: 0.4, d: 0.26, high: 0.022 };
export const board = ({ hex = 0xdcb07c } = {}) => mesh((b) => { b.soft("grain", hex, 0, 0, 0, BOARD.w, BOARD.high, BOARD.d, 0.009).soft("grain", hex, BOARD.w / 2 + 0.03, 0.001, 0, 0.09, BOARD.high - 0.002, 0.062, 0.009).cyl("*plain", 0x3a2415, BOARD.w / 2 + 0.046, BOARD.high - 0.0008, 0, 0.011, 0.0016, 16); for (let i = 0; i < 9; i++) b.box("plain", 0x8a5c34, -0.13 + (i * 0.27) / 9 + 0.01 * sin(i * 4.1), BOARD.high - 0.0004, 0.01 * cos(i * 2.7), 0.0012, 0.0007, 0.13 + 0.05 * sin(i * 3.3), 0, 0.12 * sin(i * 5.7), 0); });
// A broad knife: its edge looks down, its point away from his hand, at -z. The origin is where the blade begins.
export const KNIFE = { long: 0.2, high: 0.046 };
export const knife = () => { const g = mesh((b) => {
  b.loft("*plain", 0xaab6bc, [[0.004, 0.022, -0.0245, 0.0018], [-0.02, 0.0225, -0.0255, 0.0018], [-0.1, 0.0205, -0.0225, 0.0016], [-0.155, 0.015, -0.014, 0.0013], [-0.188, 0.0075, -0.003, 0.0009], [-0.2, 0.0035, 0.0018, 0.0005]].map(([z, top, low, w]) => [[w, top, z], [-w, top, z], [-w * 0.75, low * 0.4, z], [0, low, z], [w * 0.75, low * 0.4, z]]), { crease: 0.85 });
  b.soft("grain", 0x6b3f22, 0, -0.008, 0.064, 0.021, 0.029, 0.122, 0.008).box("*plain", 0xa88440, 0, -0.01, 0.006, 0.0215, 0.033, 0.011); for (const z of [0.034, 0.064, 0.094]) b.cyl("*metal", 0xc8a860, 0, -0.0048, z, 0.0042, 0.0226, 10, 0.0042, 0, 0, E);
}); g.visible = false; g.userData.name = "knife of the kitchen"; return g; };
// What has a long stick: g: all of it, its bowl at the origin. lean(a): how far the stick leans away from upright, over x: it has to come over the wall of the pot. at(d): a point of the stick, so far
// from the bowl, way(): where it points, both in the space of g. So wield() in kitchen.js puts it into his hand. r: half as wide as its bowl.
const handled = (g, stick, r, at0 = 0) => ({ g, stick, r, lean(a) { stick.rotation.z = -a; }, at: (d, to = new T.Vector3()) => to.set(at0, d, 0).applyQuaternion(stick.quaternion).add(stick.position), way: (to = new T.Vector3()) => to.set(0, 1, 0).applyQuaternion(stick.quaternion) });
// A spoon of wood, its bowl in one line with the handle, hollow to one side and darker there from all it has stirred.
export const SPOON = { r: 0.031, deep: 0.042, long: 0.3 };
export function spoon({ hex = 0xc9a070, old = 0xa47a4a } = {}) {
  const g = new T.Group(), stick = mesh((b) => {
    b.lathe("plain", hex, [[0, -0.0125], [0.012, -0.0115], [0.024, -0.0065], [0.0305, 0], [0.0305, 0.002], [0.028, 0.002]], 0, 0, 0, 28, E, 0, 0, 1, 1.38).lathe("plain", old, [[0.028, 0.002], [0.021, -0.0035], [0.01, -0.0075], [0, -0.008]], 0, 0, 0, 28, E, 0, 0, 1, 1.38);
    b.rod("grain", 0xc99a62, 0, 0.034, -0.002, 0, SPOON.long, 0.004, 0.0068, 11, 0.0084).ball("plain", hex, 0, 0.037, -0.002, 0.0095, 0.011, 0.0066, 12, 7).ball("grain", 0xc08f58, 0, SPOON.long, 0.004, 0.0098, 0.0098, 0.0098, 10, 6);
  });
  g.add(stick); g.visible = false;
  return handled(g, stick, SPOON.r);
}
// His ladle: the rim of its bowl lies at y = 0 and stays level, the stick goes up from its edge.
export const LADLE = { r: 0.046, deep: 0.031, long: 0.25 };
export function ladle() {
  const g = new T.Group(), hex = 0xa9b4ba, r = LADLE.r, stick = mesh((b) => b.geo("*metal", hex, loop([[0, -0.006, 0], [0.002, 0.03, 0], [0.004, 0.1, 0], [0.003, 0.18, 0], [0, LADLE.long, 0]], 0.0046, 26)).soft("*metal", hex, -0.001, -0.02, 0, 0.0036, 0.026, 0.016, 0.0014).ball("*metal", hex, 0, LADLE.long, 0, 0.0075, 0.0075, 0.0075, 10, 6));
  const cup = mesh((b) => b.lathe("*metal", hex, [[0, -LADLE.deep], [r * 0.4, -LADLE.deep * 0.95], [r * 0.74, -LADLE.deep * 0.68], [r * 0.95, -LADLE.deep * 0.27], [r, 0], [r * 1.02, 0.0016], [r * 0.965, 0.0016], [r * 0.91, -LADLE.deep * 0.25], [r * 0.7, -LADLE.deep * 0.63], [r * 0.38, -LADLE.deep * 0.88], [0, -LADLE.deep * 0.93]], 0, 0, 0, 36));
  stick.position.x = r * 0.985; g.add(cup, stick); g.visible = false;
  return handled(g, stick, r, 0.003);
}
