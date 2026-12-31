// The place of the car in the garage: the pit in its middle. The car is pushed before the gate, the last metres it rolls in by
// itself, and there it stands from then on. Measures and rules, no picture: that is in wings.js.
import { inYard, inside } from "./bay.js";
import { built } from "./inventory.js";
import { WINGS } from "./plot.js";

// From its middle to the gate, and where the car stands.
export const D = 3.6, BERTH = { x: 0, z: 0 };
// The chest with the tools at the right wall: what the hand button means in here.
export const DESK = { x: 2.75, z: -1.55, hw: 0.28, hd: 0.48 };
export const partsOf = (at) => [inYard(at, DESK)];
export const deskOf = (at) => inYard(at, DESK);
// Is this point in the hall, or before its gate?
export const covers = (at, p, more = 0) => { const [x0, z0, x1, z1] = WINGS.garage; return p.x > x0 - more && p.x < x1 + more && p.z > z0 - more && p.z < z1 + 2.4 + more; };

// The one house wheels may roll into: the garage of the great house.
export const garaged = (s, x, z) => !s.zone && (s.estate?.garage || 0) > 0 && x > WINGS.garage[0] && x < WINGS.garage[2] && z > WINGS.garage[1] && z < WINGS.garage[3] + 0.5;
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
