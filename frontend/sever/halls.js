// The four big rooms of the house: the warehouse, the great smeltery, the forge, the sawmill. What stops somebody in them, what
// his hand means there, and where their master works. Measures and rules without a screen, like bay.js for the garage. How the
// machines look: fittings.js, what is made there: works.js. Everything is seen from the place of the machine, x to its right,
// z before it; where that is and how it is turned: AT in plot.js. The walls belong to the house.
import { inYard, inside } from "./bay.js";
import { AT } from "./plot.js";
import { solidsOf } from "./storeplan.js";

// half: half as wide and half as deep as the room. desk: what the hand button means in there. solid: tall ones stop shots as
// well. work: where the master stands, what he looks at and what his hands do.
export const PLAN = {
  // What stands in the big storehouse is told by a plan of its own, see storeplan.js.
  barn: {
    half: [4.5, 3.25], desk: { x: 0.6, z: 0.9, hw: 0.6, hd: 1.2 },
    solid: solidsOf(4).map((q) => ({ x: q.x - AT.barn[0], z: q.z - AT.barn[1], hw: q.hw, hd: q.hd, tall: q.tall })),
    work: [{ x: -0.1, z: -1.7, look: [-0.1, -2.8], hands: "nail" }],
  },
  // The great furnace, the bed of sand with the moulds before it, the crane, the bars that have cooled.
  smeltery: {
    half: [2.2, 3.25], desk: { x: -0.11, z: 0.42, hw: 1, hd: 0.65 },
    // The furnace stands in the corner, the crane beside it. Around the sand, with the bars right behind it, one can walk.
    solid: [{ x: -0.74, z: -2.15, hw: 1.35, hd: 0.95, tall: true }, { x: -0.11, z: 0.42, hw: 1, hd: 0.65 }, { x: -1.95, z: -1.05, hw: 0.12, hd: 0.12 }, { x: -0.11, z: 1.38, hw: 0.8, hd: 0.3 }],
    work: [{ x: -0.74, z: -0.72, look: [-0.74, -2.15], hands: "poke" }, { x: -1.6, z: 0.42, look: [-0.14, 0.42], hands: "poke" }, { x: 1.34, z: 0.5, look: [-0.14, 0.42], hands: "poke" }],
  },
  // The anvil in the middle, the great hammer left of it, the forge under its hood in the back. Beside the forge there is room for the way to the loom.
  smithy: {
    half: [3, 2.4], desk: { x: 0, z: 0, hw: 0.55, hd: 0.45 },
    solid: [{ x: 0.13, z: 0, hw: 0.47, hd: 0.32 }, { x: 0.86, z: -3.87, hw: 0.77, hd: 0.58, tall: true }, { x: -2.15, z: -1.19, hw: 0.68, hd: 0.7, tall: true }, { x: 0.93, z: -0.02, hw: 0.3, hd: 0.3 }],
    // Behind the anvil and close to the hammer: between the two doors of the room nobody stands in the way.
    work: [{ x: 0, z: -0.78, look: [0, 0], hands: "nail" }, { x: -2.15, z: -0.17, look: [-2.15, -1.19], hands: "poke" }, { x: 0.86, z: -2.82, look: [0.86, -3.87], hands: "poke" }],
  },
  // The gang saw with the log on its carriage.
  sawmill: {
    half: [2.65, 3.4], desk: { x: 0, z: 0, hw: 1.1, hd: 0.62 },
    solid: [{ x: 0, z: 0, hw: 2.4, hd: 0.42 }, { x: 0, z: 0, hw: 0.5, hd: 0.9, tall: true }],
    work: [{ x: -1.25, z: 1, look: [-1.25, 0], hands: "saw" }, { x: 1.3, z: 1, look: [1.3, 0], hands: "nail" }],
  },
};
export const isBig = (t) => !!PLAN[t];
export const partsOf = (at) => PLAN[at.t].solid.map((q) => inYard(at, q));
export const deskOf = (at) => inYard(at, PLAN[at.t].desk);
// Does this point lie in the room? more: a little outside counts as well.
export const covers = (at, p, more = 0) => { const q = inside(at, p), { half } = PLAN[at.t]; return Math.abs(q.x) < half[0] + more && Math.abs(q.z) < half[1] + more; };
// The places where its master works, the next one of them first. n: how many times he has gone to work.
export function jobs(at, n = 0) {
  const all = PLAN[at.t].work;
  return all.map((_, i) => all[(i + n) % all.length]).map((q) => ({ ...inYard(at, q), look: inYard(at, { x: q.look[0], z: q.look[1] }), hands: q.hands }));
}
