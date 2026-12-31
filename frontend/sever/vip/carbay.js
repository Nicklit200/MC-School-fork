// The room of the car: «Автобокс», beside the garage. A floor with a pit, a high wall behind and one to the left, a low one
// to the right, so that from above one sees who stands in it, and a wide gate. The car is pushed before the gate, the last
// metres it rolls in by itself, and there it stands from then on. Measures and rules, no picture: that is in carhall.js.
import { inYard, inside } from "./bay.js";
import { built } from "./inventory.js";

// Half as wide and half as deep as the ground it takes, and so much before the gate has to stay free.
export const HALF = [2.7, 3.2], DRIVE = 2.4;
// Where the car stands in it, and the pit under it.
export const BERTH = { x: 0.12, z: 0.36 }, HOLE = [0.12, 0.2, 0.5, 1.75];
// The bench at the back wall: what the hand button means in here.
export const DESK = { x: -1.55, z: -HALF[1] + 0.5, hw: 0.9, hd: 0.34 };
const [W, D] = HALF;
export const SOLID = [
  { x: 0, z: -D + 0.07, hw: W, hd: 0.07, tall: true }, { x: -W + 0.07, z: 0, hw: 0.07, hd: D, tall: true }, { x: W - 0.07, z: 0, hw: 0.07, hd: D },
  DESK, { x: 1.2, z: -D + 0.42, hw: 0.95, hd: 0.28 }, { x: -W + 0.42, z: -0.35, hw: 0.28, hd: 1.35 }, { x: -W + 0.42, z: 1.7, hw: 0.3, hd: 0.34 },
];
export const partsOf = (at) => SOLID.map((q) => inYard(at, q));
export const deskOf = (at) => inYard(at, DESK);
export const driveOf = (at) => inYard(at, { x: 0, z: D + DRIVE / 2, hw: 1.35, hd: DRIVE / 2 });
// Is this point on its ground, or on the way in?
export const covers = (at, p, more = 0) => { const q = inside(at, p); return Math.abs(q.x) < W + more && q.z > -D - more && q.z < D + DRIVE + more; };

export const hallOf = (s) => built(s, "carbay") || null;
// The car stands in it: 1 with its nose to the gate, -1 the other way round.
export const homed = (s) => hallOf(s)?.car || 0;
// Where it stands then, in the yard.
export function berth(s, at = hallOf(s), way = at?.car) {
  if (!at || !way) return null;
  const q = inYard(at, BERTH), rot = (at.rot || 0) + (way > 0 ? 0 : Math.PI);
  return { x: q.x, z: q.z, rot: Math.atan2(Math.sin(rot), Math.cos(rot)) };
}
// Written down where everything else is that he has put somewhere: with the room it goes along.
export function house(s) { const q = berth(s); if (q) s.spots.truck = [q.x, q.z, q.rot]; return q; }

// So far before the gate it begins to roll by itself, and so much it may stand askew.
export const CATCH = 1.5, ASKEW = 0.75;
// c: the car as it is pushed. Returns how it would stand in there, 1 or -1, or nothing as long as it is not before the gate.
export function catches(at, c, long = 2.5) {
  const q = inside(at, c), turn = c.rot - (at.rot || 0), n = Math.sin(turn), k = Math.cos(turn), way = k >= 0 ? 1 : -1;
  // The end that looks into the room.
  const x = q.x - way * n * long, z = q.z - way * k * long;
  return Math.abs(n) < Math.sin(ASKEW) && Math.abs(x - BERTH.x) < 1.15 && z < D + CATCH && q.z > D - 1 ? way : 0;
}
// The way in: a soft curve from where it is to where it will stand. t from 0 to 1.
export function glide(from, to, way, t) {
  const l = Math.hypot(to.x - from.x, to.z - from.z), e = t * t * (3 - 2 * t), out = (q) => [-Math.sin(q.rot) * way, -Math.cos(q.rot) * way], [ax, az] = out(from), [bx, bz] = out(to);
  const h = [2 * e ** 3 - 3 * e * e + 1, e ** 3 - 2 * e * e + e, 3 * e * e - 2 * e ** 3, e ** 3 - e * e], turn = Math.atan2(Math.sin(to.rot - from.rot), Math.cos(to.rot - from.rot));
  return { x: h[0] * from.x + h[1] * ax * l + h[2] * to.x + h[3] * bx * l, z: h[0] * from.z + h[1] * az * l + h[2] * to.z + h[3] * bz * l, rot: from.rot + turn * Math.min(1, e * 1.35) };
}
