// The four big buildings of a settlement as places one walks into: how much ground they take, what stops somebody in them,
// what has to stay free before them, and where their master works. Measures and rules without a screen, like bay.js for the
// garage. The pictures are in hallview.js, what is made there in works.js.
// Everything is seen from the middle of the building, x to its right, its open front is +z.
import { inYard, inside } from "./bay.js";

// half: half as wide and half as deep as the ground it takes. drive: so much before the front stays free, gate: half as
// wide. desk: what the hand button means in there. own: so many half metres of the yard it takes away on the inside.
// solid: tall ones stop shots as well. work: where the master stands, what he looks at and what his hands do.
export const PLAN = {
  // A long house: racks along three walls, two stacks in the middle, a wide gate, a porch with a cart and a ramp.
  barn: {
    half: [4, 2.9], drive: 0.8, gate: 1.6, desk: { x: 0, z: -0.7, hw: 2.4, hd: 1.5 }, front: 1.9,
    solid: [
      { x: 0, z: -2.83, hw: 4, hd: 0.07, tall: true }, { x: -3.93, z: -0.5, hw: 0.07, hd: 2.4, tall: true }, { x: 3.93, z: -0.5, hw: 0.07, hd: 2.4, tall: true },
      { x: -2.85, z: 1.87, hw: 1.15, hd: 0.07, tall: true }, { x: 2.85, z: 1.87, hw: 1.15, hd: 0.07, tall: true },
      { x: 0, z: -2.42, hw: 3.5, hd: 0.34 }, { x: -3.5, z: -0.35, hw: 0.36, hd: 1.75 }, { x: 3.5, z: -0.35, hw: 0.36, hd: 1.75 },
      { x: -1.75, z: -0.35, hw: 0.55, hd: 0.55 }, { x: 1.75, z: -0.35, hw: 0.55, hd: 0.55 },
      { x: -2.85, z: 2.42, hw: 0.8, hd: 0.36 }, { x: 2.85, z: 2.4, hw: 0.85, hd: 0.36 },
    ],
    work: [{ x: 0, z: 0.5, look: [0, -2.4], hands: "nail" }],
  },
  // Brick behind and on the left, the great furnace under its chimney, sand with the moulds before it, bins with ore.
  smeltery: {
    half: [3, 2.4], drive: 0.8, gate: 2.2, desk: { x: 1.1, z: 0.25, hw: 0.95, hd: 0.6 },
    solid: [
      { x: 0, z: -2.33, hw: 3, hd: 0.07, tall: true }, { x: -2.93, z: 0, hw: 0.07, hd: 2.4, tall: true }, { x: 2.93, z: -0.7, hw: 0.07, hd: 1.7 },
      { x: -1.45, z: -1.4, hw: 1.05, hd: 0.9, tall: true }, { x: 1.1, z: 0.25, hw: 0.95, hd: 0.6 }, { x: 1.65, z: -1.85, hw: 1.2, hd: 0.42 },
      { x: -2.5, z: 0.75, hw: 0.36, hd: 0.55 }, { x: 2.5, z: 1.75, hw: 0.38, hd: 0.5 },
    ],
    work: [
      { x: -1.45, z: 0.12, look: [-1.45, -1.4], hands: "poke" }, { x: 1.1, z: 1.4, look: [1.1, 0.25], hands: "poke" }, { x: -0.4, z: 0.4, look: [1.1, 0.25], hands: "poke" },
    ],
  },
  // The forge under its hood in the middle of the back wall, the great hammer left of it, a bench right of it, the anvil
  // before it, weapons along the left wall.
  smithy: {
    half: [3.4, 2.5], drive: 0.8, gate: 2.6, desk: { x: 0.15, z: 0.05, hw: 0.55, hd: 0.45 },
    solid: [
      { x: 0, z: -2.43, hw: 3.4, hd: 0.07, tall: true }, { x: -3.33, z: 0, hw: 0.07, hd: 2.5, tall: true }, { x: 3.33, z: -0.7, hw: 0.07, hd: 1.8 },
      { x: 0.15, z: -1.85, hw: 0.85, hd: 0.55, tall: true }, { x: -2.05, z: -1.15, hw: 0.78, hd: 0.72, tall: true }, { x: 2.1, z: -2, hw: 0.95, hd: 0.36 },
      { x: 0.15, z: 0.05, hw: 0.4, hd: 0.3 }, { x: -3.02, z: 1.05, hw: 0.26, hd: 1.2 }, { x: -1.0, z: 0.35, hw: 0.3, hd: 0.3 }, { x: 2.72, z: 1.55, hw: 0.4, hd: 0.4 },
    ],
    work: [
      { x: 0.15, z: 0.82, look: [0.15, 0.05], hands: "nail" }, { x: -2.05, z: 0.05, look: [-2.05, -1.15], hands: "poke" }, { x: 2.1, z: -1.2, look: [2.1, -2], hands: "file" },
    ],
  },
  // Posts and a light roof. The gang saw with the log on its carriage across the middle, logs on the left, boards that dry on
  // the right.
  sawmill: {
    half: [3.5, 2.3], drive: 0.8, gate: 1.4, desk: { x: 0, z: -0.85, hw: 1.1, hd: 0.6 },
    solid: [
      { x: 0, z: -2.23, hw: 3.5, hd: 0.07, tall: true }, { x: 0, z: -0.85, hw: 2.9, hd: 0.5 }, { x: 0, z: -0.8, hw: 0.5, hd: 0.9, tall: true },
      { x: -2.4, z: 1.35, hw: 1.0, hd: 0.8 }, { x: 2.65, z: 1.2, hw: 0.75, hd: 1.0 },
    ],
    work: [
      { x: -1.2, z: 0.22, look: [-1.2, -0.85], hands: "saw" }, { x: 1.35, z: 0.22, look: [1.35, -0.85], hands: "nail" }, { x: 1.35, z: 1.2, look: [2.65, 1.2], hands: "nail" },
    ],
  },
};
export const isBig = (t) => !!PLAN[t];
// Their ground on the small map, in the colour of roof or walls.
export const TINT = { barn: "#c2402ed0", smeltery: "#d07a3cd0", smithy: "#64809cd0", sawmill: "#d2a552d0" };
export const partsOf = (at) => PLAN[at.t].solid.map((q) => inYard(at, q));
export const deskOf = (at) => inYard(at, PLAN[at.t].desk);
// What has to stay free before it: only as wide as one walks in.
export const driveOf = (at) => { const { half, drive, gate } = PLAN[at.t]; return inYard(at, { x: 0, z: half[1] + drive / 2, hw: gate, hd: drive / 2 }); };
export const covers = (at, p, more = 0) => { const q = inside(at, p), { half, drive } = PLAN[at.t]; return Math.abs(q.x) < half[0] + more && q.z > -half[1] - more && q.z < half[1] + drive + more; };
// Does he stand in it? For the roof of the storehouse, that lets him look in. more: a little outside counts as well.
export const under = (at, p, more = 0) => { const q = inside(at, p), { half, front } = PLAN[at.t]; return Math.abs(q.x) < half[0] + more && q.z > -half[1] - more && q.z < (front ?? half[1]) + more; };
// The places where its master works, the next one of them first. n: how many times he has gone to work.
export function jobs(at, n = 0) {
  const all = PLAN[at.t].work;
  return all.map((_, i) => all[(i + n) % all.length]).map((q) => ({ ...inYard(at, q), look: inYard(at, { x: q.look[0], z: q.look[1] }), hands: q.hands }));
}
// The three walls, the open front and the words for each of them, when something is put down in the yard, see yard.js.
const SKY = { barn: "Склад ставят под открытым небом", smeltery: "Плавильню ставят под открытым небом", smithy: "Кузницу ставят под открытым небом", sawmill: "Лесопилку ставят под открытым небом" };
const EXIT = { barn: "Здесь въезд на склад", smeltery: "Здесь вход в плавильню", smithy: "Здесь вход в кузницу", sawmill: "Здесь вход на лесопилку" };
const FRONT = { barn: "Перед складом мешает: ", smeltery: "Перед плавильней мешает: ", smithy: "Перед кузницей мешает: ", sawmill: "Перед лесопилкой мешает: " };
// own: so many cells of the grid in world.js the walls and what stands between them take, whichever way it is turned.
const OWN = { barn: 128, smeltery: 104, smithy: 98, sawmill: 105 };
export const ROOMS = Object.fromEntries(Object.keys(PLAN).map((t) => [t, { partsOf: (at) => partsOf({ ...at, t }), driveOf: (at) => driveOf({ ...at, t }), covers: (at, p, more) => covers({ ...at, t }, p, more), sky: SKY[t], exit: EXIT[t], front: FRONT[t], own: OWN[t] }]));
