// The garage at home as something one can walk into: what stops somebody in it, where bicycle and motorcycle stand, what has
// to stay free before it, where the mechanic works, and the bigger box he makes there for the bicycle.
// Measures and rules without a screen, so that tests can cover them. The picture is in garage.js.
// Everything here is seen from the middle of the garage, x to its right, its open front is +z.
import { TRUNK } from "./data.js";
import { built, levelOf, missing, take } from "./inventory.js";
import { arrange } from "./stock.js";

// Half as wide and half as deep as the ground it takes, and so much of the yard before it has to stay free.
export const HALF = [2.3, 1.8], DRIVE = 1;
// Where they stand in it. y: how high, the motorcycle stands on the lift.
export const SLOTS = { bike: { x: -1.74, z: 0.6, rot: 0 }, moto: { x: 1.3, z: 0.1, rot: 0, y: 0.4 } };
export const PARKED = Object.keys(SLOTS);
// The workbench at the back wall: what the hand button means when he stands in the garage.
export const DESK = { x: -0.95, z: -1.28, hw: 0.84, hd: 0.34 };
// What nobody walks through: the back wall, the left one, the bench, a drum with cans beside it, a pile of tyres. tall: shots
// do not pass it either. lvl: comes with the second bay: the lift and the engine on its stand.
export const SOLID = [
  { x: 0, z: -1.73, hw: 2.3, hd: 0.07, tall: true }, { x: -2.23, z: 0, hw: 0.07, hd: 1.78, tall: true }, DESK,
  { x: 1.93, z: -1.36, hw: 0.33, hd: 0.3 }, { x: 1.98, z: 1.44, hw: 0.31, hd: 0.31 },
  { lvl: 2, x: 1.3, z: 0.1, hw: 0.46, hd: 1.12 }, { lvl: 2, x: 0.36, z: -1.34, hw: 0.3, hd: 0.28 },
];

// A point or a box of the garage in the yard. It only stands in quarters, so a box stays a box.
export function inYard({ x, z, rot = 0 }, q) {
  const c = Math.cos(rot), n = Math.sin(rot), side = Math.abs(n) > 0.5, at = { x: x + q.x * c + q.z * n, z: z + q.z * c - q.x * n };
  return q.hw ? { ...at, hw: side ? q.hd : q.hw, hd: side ? q.hw : q.hd, ...(q.tall ? { tall: true } : {}) } : at;
}
// The other way round.
export const inside = ({ x, z, rot = 0 }, p) => { const c = Math.cos(rot), n = Math.sin(rot), dx = p.x - x, dz = p.z - z; return { x: dx * c - dz * n, z: dz * c + dx * n }; };
// Is this point on its ground, or on the drive before it? more: so much further out counts as well.
export const covers = (at, p, more = 0) => { const q = inside(at, p); return Math.abs(q.x) < HALF[0] + more && q.z > -HALF[1] - more && q.z < HALF[1] + DRIVE + more; };
// What stops somebody when it stands there. grade: 0 for the first level.
export const partsOf = (at, grade = 0) => SOLID.filter((q) => (q.lvl || 1) <= grade + 1).map((q) => inYard(at, q));
export const deskOf = (at) => inYard(at, DESK);
// The way in: whoever puts something down there would lock up what stands inside.
export const driveOf = (at) => inYard(at, { x: 0, z: HALF[1] + DRIVE / 2, hw: HALF[0] - 0.35, hd: DRIVE / 2 });

// ---------- what stands in it ----------
export const garageOf = (s) => s.built?.find((b) => b.t === "garage") || null;
// Bicycle and motorcycle have their place there as soon as it stands. Returns it, or nothing.
export function berthOf(s, t, at = garageOf(s)) {
  const q = SLOTS[t];
  return q && at ? { ...inYard(at, q), rot: ((at.rot || 0) + q.rot) % (Math.PI * 2), y: q.y && at.grade ? q.y : 0 } : null;
}
// Writes down where they stand: with the garage they move, and without one they stay where they are. loose: he has ridden it
// out and left it somewhere in the yard, there it stays, see saddle.js.
export function park(s) {
  for (const b of s.built) { const q = !b.loose && berthOf(s, b.t); if (q) Object.assign(b, { x: q.x, z: q.z, rot: q.rot }); }
  return s;
}

// How far a point is from one of them, measured from the line between its wheels.
export const besides = (b, x, z, half = 0.6) => { const n = Math.sin(b.rot || 0), c = Math.cos(b.rot || 0), dx = x - b.x, dz = z - b.z; return Math.hypot(dx * c - dz * n, Math.max(0, Math.abs(dx * n + dz * c) - half)); };

// ---------- the big box of the bicycle ----------
export const hasTrunk = (s) => !!built(s, "bike")?.grade;
// Why he cannot make it now, or nothing.
export const trunkNo = (s) => (!garageOf(s) ? "Сначала гараж" : !built(s, "bike") ? "Сначала соберите велосипед" : hasTrunk(s) ? "Уже стоит на велосипеде" : "");
export const canTrunk = (s) => !trunkNo(s) && !missing(s, TRUNK.cost).length;
export function addTrunk(s) {
  if (!canTrunk(s)) return false;
  for (const [k, n] of Object.entries(TRUNK.cost)) take(s, k, n);
  const b = built(s, "bike");
  b.grade = 1;
  b.store ||= [];
  while (b.store.length < TRUNK.cells) b.store.push(null);
  if (!s.zone) arrange(s);
  return true;
}

// ---------- the road to the airfield ----------
// What it takes, and what of it is there: a list with ticks.
export const airway = (s) => [
  [!!built(s, "garage"), "Гараж"],
  [!!built(s, "moto"), "Мотоцикл"],
];

// ---------- where he works ----------
// hands: what he does there, see workshop.js. lvl: only with the second bay. moto: only when it stands on the lift, false:
// only as long as there is none.
export const WORK = [
  { x: -0.92, z: -0.58, look: [-0.92, -1.4], hands: "turn" },
  { x: 1.95, z: 2.14, look: [1.98, 1.4], hands: "kick" },
  { x: -0.98, z: 0.72, look: [-1.8, 0.62], hands: "wipe" },
  { lvl: 2, moto: false, x: 0.36, z: 0.28, look: [1.3, 0.28], hands: "weld" },
  { lvl: 2, moto: true, x: 0.38, z: -0.05, look: [1.3, 0], hands: "turn" },
  { lvl: 2, moto: true, x: 0.38, z: 0.45, look: [1.3, 0.3], hands: "listen" },
  { lvl: 2, x: 0.36, z: -0.66, look: [0.36, -1.4], hands: "listen" },
  { lvl: 2, x: -0.5, z: -0.58, look: [-0.5, -1.4], hands: "weld" },
];
// The places in the yard, the next one of them first. n: how many times he has gone to work.
export function jobs(at, grade, moto, n = 0) {
  const all = WORK.filter((q) => (q.lvl || 1) <= grade + 1 && (q.moto === undefined || q.moto === moto));
  return all.map((_, i) => all[(i + n) % all.length]).map((q) => ({ ...inYard(at, q), look: inYard(at, { x: q.look[0], z: q.look[1] }), hands: q.hands }));
}
// And the old car: he lies under its nose, his feet stick out, or under its tail when it stands in its room with the nose to
// the wall. at: where his feet are, he looks away from it. It stands as it was pushed, not in quarters.
export const PIT = [[0.2, 3.7], [-0.25, 3.7]];
export const under = (o, tail) => PIT.map(([x, z]) => { const k = tail ? -1 : 1, c = Math.cos(o.rot || 0), n = Math.sin(o.rot || 0), at = (z) => ({ x: o.x + x * c + z * k * n, z: o.z + z * k * c - x * n }); return { ...at(z), look: at(9), hands: "under" }; });
