// The garage at home as a wing one walks into: where the bench is, where bicycle and motorcycle stand, where the mechanic works,
// and the bigger box he makes there for the bicycle. Measures and rules without a screen, so that tests can cover them. Where
// everything is: plot.js, how it looks: wings.js.
import { TRUNK } from "./data.js";
import { built, missing, take } from "./inventory.js";
import { arrange } from "./stock.js";
import { AT, LEAN, NOOKS, SHEDS, WINGS } from "./plot.js";

export const PARKED = ["bike", "moto"];
// The workbench, seen from the middle of the garage: under its first roof at the back, in the closed one at the left wall.
export const DESK = [{ x: 0.55, z: -2.7, hw: 0.86, hd: 0.36 }, { x: -3.3, z: -2, hw: 0.36, hd: 0.86 }];

// A point or a box of the garage in the yard. It only stands in quarters, so a box stays a box.
export function inYard({ x, z, rot = 0 }, q) {
  const c = Math.cos(rot), n = Math.sin(rot), side = Math.abs(n) > 0.5, at = { x: x + q.x * c + q.z * n, z: z + q.z * c - q.x * n };
  return q.hw ? { ...at, hw: side ? q.hd : q.hw, hd: side ? q.hw : q.hd, ...(q.tall ? { tall: true } : {}) } : at;
}
// The other way round.
export const inside = ({ x, z, rot = 0 }, p) => { const c = Math.cos(rot), n = Math.sin(rot), dx = p.x - x, dz = p.z - z; return { x: dx * c - dz * n, z: dz * c + dx * n }; };
const deskAt = (grade) => DESK[+(grade > 0)];
// Is this point on its ground? more: so much further out counts as well.
export const covers = (at, p, more = 0) => { const [x0, z0, x1, z1] = at.grade || at.built?.grade ? WINGS.garage : SHEDS.garage; return p.x > x0 - more && p.x < x1 + more && p.z > z0 - more && p.z < z1 + more; };
// What stops somebody: only the bench, the walls belong to the house.
export const partsOf = (at, grade = 0) => [inYard(at, deskAt(grade))];
export const deskOf = (at, grade = at.built?.grade || 0) => inYard(at, deskAt(grade));

// ---------- what stands in it ----------
export const garageOf = (s) => s.built?.find((b) => b.t === "garage") || null;
// The wall his bicycle leans against now: { id, face, at, level: how far the garage is, skin: what the wall is made of }. As long as there is
// no garage it is the house itself, or the kitchen from the first day on which somebody builds there.
export function wallOf(s, at = garageOf(s)) {
  const e = s.estate || {}, kitchen = Math.max(e.kitchen || 0, s.site?.id === "kitchen" ? s.site.to : 0), house = Math.max(e.house || 0, s.site?.id === "house" ? s.site.to : 0), level = at ? Math.min(3, 1 + (at.grade || 0)) : 0;
  const id = level > 1 ? "garage" : level ? "shed" : kitchen ? "kitchen" : "house";
  return { id, ...LEAN[id], level, kitchen, skin: level > 1 ? "steel" : level ? "boards" : kitchen ? (kitchen > 1 ? "strong" : "mended") : ["old", "mended", "strong", "modern"][Math.min(3, house)] };
}
// The ground of the lean-to, or nothing once there is a garage.
export const nookOf = (s) => { const q = wallOf(s); return q.level ? null : NOOKS[q.id]; };
// Bicycle and motorcycle have their places, he never has to look for one: the bicycle leans against its wall, the motorcycle stands under
// its own roof before the house. leans: the wall behind it. Returns it, or nothing.
export function berthOf(s, t, at = garageOf(s)) {
  const w = t === "bike" ? wallOf(s, at) : null, q = w ? w.at : t === "moto" ? AT.moto : null;
  return q ? { x: q[0], z: q[1], rot: q[2], y: 0, ...(w ? { leans: w } : {}) } : null;
}
// Writes down where they stand: with the house they move, see wallOf(). loose: he has ridden it out and left it somewhere in the yard,
// there it stays, see saddle.js.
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
// In the yard: where he stands, what he looks at, and what his hands do there, see workshop.js. lvl: from which level on, or only
// up to which. moto: only when it is there.
export const WORK = [
  { to: 1, x: 14.15, z: -4.56, look: [14.15, -5.3], hands: "turn" },
  { to: 1, x: 12.6, z: -1.45, look: [11.6, -1.45], hands: "wipe" },
  { to: 1, x: 15.3, z: -4.7, look: [16.2, -5.2], hands: "kick" },
  { lvl: 2, x: 12.25, z: -1.6, look: [11.4, -1.6], hands: "turn" },
  { lvl: 2, x: 16.8, z: -1.15, look: [17.6, -1.15], hands: "weld" },
  { lvl: 2, x: 12.6, z: 0.45, look: [11.6, 0.45], hands: "wipe" },
  { lvl: 2, x: 13.7, z: -4.3, look: [14.62, -4.35], hands: "kick" },
  { lvl: 2, x: 13.4, z: -4.75, look: [13.4, -5.6], hands: "listen" },
  { lvl: 3, x: 16.6, z: 3, look: [17.4, 3.2], hands: "listen" },
  { moto: true, x: 8.75, z: 3.1, look: [9.5, 3.1], hands: "wipe" },
];
// The places in the yard, the next one of them first. n: how many times he has gone to work.
export function jobs(at, grade, moto, n = 0) {
  const all = WORK.filter((q) => (q.lvl || 1) <= grade + 1 && (q.to || 9) > grade && (!q.moto || moto));
  return all.map((_, i) => all[(i + n) % all.length]).map(({ x, z, look, hands }) => ({ x, z, look: { x: look[0], z: look[1] }, hands }));
}
// And the old car: he lies under its nose, his feet stick out, or under its tail when it stands in its room with the nose to
// the wall. at: where his feet are, he looks away from it. It stands as it was pushed, not in quarters.
export const PIT = [[0.2, 3.7], [-0.25, 3.7]];
export const under = (o, tail) => PIT.map(([x, z]) => { const k = tail ? -1 : 1, c = Math.cos(o.rot || 0), n = Math.sin(o.rot || 0), at = (z) => ({ x: o.x + x * c + z * k * n, z: o.z + z * k * c - x * n }); return { ...at(z), look: at(9), hands: "under" }; });
