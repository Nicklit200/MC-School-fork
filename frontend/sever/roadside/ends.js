// What stands at a place, seen by somebody who comes out of the fog there: x to the right of the road, z metres behind its
// end. The same list builds the real thing and paints its shape for the time when it is only a shadow in the fog.
import { P } from "./kit.js";
import { end as air } from "./air.js";
import { end as bunker } from "./bunker.js";
import { end as city } from "./city.js";
import { end as depot } from "./depot.js";
import { end as hospital } from "./hospital.js";
import { end as quarry } from "./quarry.js";
import { end as town } from "./town.js";

const house = (x, z, w, d, h, hex, front = "home") => ({ t: "house", x, z, w, d, h, hex, front }), pine = (x, z, k) => ({ t: "pine", x, z, k });
// Something of its own: polygons for the shape, in metres from the spot, and a function that builds the real thing there.
export const own = (x, z, outline, draw) => ({ t: "own", x, z, outline, draw });
export { house, pine };
// wide and at: how many metres the painted shape is wide and where its middle lies.
export const ENDS = {
  0: { wide: 37, at: -3.6, list: [house(-9, 9.5, 6.6, 7, 3.2, 0x8a7560), house(-17, 15, 6.4, 7, 3, 0x7c6a58), house(9.6, 14, 6.6, 7, 3.4, 0x85705c)] },
  // The first pines stand close to the road, behind them a hut of the forester.
  1: { wide: 62, at: 0, list: [house(11.5, 12, 5.6, 5.4, 2.8, 0x7a6248, "hut"), pine(-6.6, 1.5, 1.35), pine(-10.4, 3, 1.6), pine(-7.8, 7, 1.5), pine(-13.6, 6.4, 1.45), pine(-10, 12, 1.7), pine(-17.5, 9, 1.65), pine(-15.6, 15, 1.5), pine(-21.6, 13, 1.7), pine(-25.6, 17, 1.6), pine(-6.4, 16, 1.55), pine(6.8, 2.6, 1.4), pine(16.6, 5.6, 1.6), pine(7.6, 17, 1.6), pine(18.6, 11, 1.55), pine(22.6, 15, 1.7), pine(26, 19, 1.6), pine(14.6, 20, 1.7), pine(-1.5, 27, 1.5), pine(2.6, 29, 1.6)] },
  4: { wide: 19.5, at: 13.3, list: [house(11.2, 13.2, 11.2, 14.4, 5.4, 0x9a5a48, "barn")] },
  // The further woods and the deep mine: where they are really dense, a shed before the shaft.
  9: { wide: 62, at: 0, list: [house(12, 13, 5.6, 5.4, 2.8, 0x6a5a40, "hut"), ...[[-7, 2, 1.5], [-11, 4, 1.7], [-8, 9, 1.6], [-15, 8, 1.75], [-12, 14, 1.8], [-20, 12, 1.7], [-6.8, 16, 1.7], [18.5, 9, 1.6], [22, 15, 1.75], [7.6, 21, 1.6]].map((v) => pine(...v))] },
  10: { wide: 40, at: 0, list: [house(10.5, 13, 9, 11, 5, 0x7a6a5e, "barn"), house(-11, 14, 6.4, 6.6, 3, 0x6a5e54), house(-18, 18, 5, 6, 2.8, 0x74685c)] },
  11: { wide: 62, at: 0, list: [[-6.6, 1, 1.7], [6.8, 2, 1.65], [-10.6, 4, 1.85], [10.8, 4.6, 1.8], [-7.4, 9, 1.8], [8, 10, 1.75], [-15, 8, 1.9], [15.4, 9, 1.85], [-11, 14, 1.9], [12, 15, 1.9], [-20, 13, 1.85], [20.6, 13, 1.9], [-25, 17, 1.8], [25.6, 17, 1.85], [-5.6, 18, 1.8], [5.8, 19, 1.8]].map((v) => pine(...v)) },
  2: quarry, 3: depot, 5: town, 6: hospital, 7: bunker, 8: city, 12: air,
};

// Everything of a place at the far or at the near end of a road, facing the road.
export function raise(k, place, far) {
  const { b, length } = k, spot = (x, z, turn = 0) => (far ? b.at(x, -(length + z), turn) : b.at(-x, z, P + turn));
  for (const o of ENDS[place].list) {
    if (o.t === "pine") { k.pine(far ? o.x : -o.x, far ? length + o.z : -o.z, o.k, o.z > 10); continue; }
    spot(o.x, o.z);
    if (o.t === "own") { o.draw(b, k); continue; }
    const { w, d, h, hex } = o;
    if (o.front === "barn") b.box("grain", 0xe8e2d4, 0, 0, d / 2 + 0.02, 3.8, 4, 0.05).box("grain", 0x4a3a30, 0, h - 0.3, d / 2 + 0.02, 1.5, 1.5, 0.05);
    else b.box("!plain", 0xff9a38, -1.5, 1.1, d / 2 + 0.02, 1, 1, 0.05).box("grain", 0x6a5442, 1.2, 0, d / 2 + 0.02, 1, 2.1, 0.05);
    b.box("plank", hex, 0, 0, 0, w, h, d).face("plank", hex, [[-w / 2, h, d / 2], [w / 2, h, d / 2], [0, h * 1.155 + w * 0.15, d / 2]]);
    for (const s of [-1, 1]) b.box("shingle", 0x7a6a5e, s * w * 0.286, h * 1.155, 0, w * 0.67, 0.18, d + 1, 0, 0, -s * 0.52);
  }
  // The light that has led him here.
  k.lantern(5.4, far ? length + 1 : -1);
}

// The shape in the fog, as it is seen 40 m before the end of the road.
export const shape = ({ wide, at, list }) => (c, w, h) => {
  const px = (x, y, d) => [(((x * 54) / d - at) / wide + 0.5) * w, h - ((2.25 + ((y - 1.65) * 54) / d) / wide) * 2 * h], fill = (p) => { c.beginPath(); p.forEach((q) => c.lineTo(...q)); c.fill(); };
  c.fillStyle = "#000"; c.fillRect(0, 0, w, h); c.fillStyle = "#fff";
  for (const o of list) {
    if (o.t === "pine") {
      const H = 5.6 * o.k, d = 40 + o.z, line = (l) => fill(l.map(([x, y]) => px(o.x + x * o.k, y, d)));
      line([[-0.16, 0], [0.16, 0], [0.05, H], [-0.05, H]]);
      for (let i = 0; i < 5; i++) { const y = 0.9 + (i / 5) * (H - 1.6), r = 1.75 - i * 0.3; line([[-r, y], [-r * 0.45, y + 0.5], [0, y + H * 0.34], [r * 0.45, y + 0.5], [r, y]]); }
      continue;
    }
    if (o.t === "own") { for (const l of o.outline) fill(l.map(([x, y]) => px(o.x + x, y, 40 + o.z))); continue; }
    const { x, z, w: W, d: D, h: H } = o, side = [[0.5, 0], [0.5, 0.9 * H], [0.577, H * 1.155 - W * 0.166], [0, H * 1.155 + W * 0.166]], line = [...side.map(([u, y]) => [-u * W, y]), ...side.reverse().map(([u, y]) => [u * W, y])], [a, b] = [-1, 1].map((k) => line.map(([u, y]) => px(x + u, y, 40 + z + (k * D) / 2)));
    fill(a); fill(b); a.forEach((p, i) => i && fill([a[i - 1], p, b[i], b[i - 1]]));
  }
};
