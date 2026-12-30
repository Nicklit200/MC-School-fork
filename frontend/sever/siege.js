// Who besieges the lodge in the wood: how many of them, who stands where, and how many are left. Only rules and numbers, no
// picture, so that the list of tasks and the tests can ask as well. What they do there: den.js.
import { STEPS } from "./data.js";

const P = Math.PI, WHEELS = STEPS.findIndex((v) => v.tasks[0].key === "build:bike");
// Past the chapter of the bicycle he is well armed, see seasoned() in ally.js: then more of them come, and big ones among them.
export const grown = (s) => s.step > WHEELS;

// Where they beat against it, right and to the front of the middle of the house, and what they turn to: two at the door, one
// at the window, two at each side, one or two at the back. The wood pile, the chimney and the block stay free.
const DOOR1 = [-0.62, 1.77, P], DOOR2 = [0.14, 1.77, P], PANE = [0.9, 1.78, P], RIGHT = [2.22, 0.72, -P / 2], RIGHT2 = [2.22, -1.02, -P / 2], LEFT = [-2.2, 0.2, P / 2], LEFT2 = [-2.2, -0.85, P / 2], REAR = [-0.5, -1.78, 0], REAR2 = [0.6, -1.78, 0];
// Those who have no place at the wall stagger around it, from corner to corner. They are the ones who see him first.
export const RING = [[2.8, 2.8], [2.95, 0], [2.7, -2.35], [0, -2.5], [-2.7, -2.35], [-2.95, 0], [-3.15, 3], [0, 3.6]];
// near: they are there when he comes. later: they run out of the wood when half of those have fallen. Measured with robots
// for somebody with a spear or a bat, twenty shots and three bandages: who thinks before he strikes wins it at the first
// attempt more often than not, who only runs in and strikes does not.
const FEW = {
  near: [["walker", DOOR1], ["walker", DOOR2], ["walker", PANE], ["walker", RIGHT], ["walker", LEFT], ["walker", REAR], ["runner", null, 0], ["runner", null, 5], ["walker", RIGHT2], ["walker", LEFT2]],
  later: ["runner", "walker", "runner", "walker", "walker", "walker"],
};
const MANY = {
  near: [["heavy", DOOR1], ["walker", DOOR2], ["runner", PANE], ["walker", RIGHT], ["walker", LEFT], ["walker", REAR], ["runner", null, 0], ["runner", null, 5], ["walker", RIGHT2], ["walker", LEFT2], ["walker", REAR2], ["heavy", null, 3]],
  later: ["runner", "walker", "heavy", "runner", "walker", "runner", "walker", "walker"],
};
// Days before a shut door have made them wild: whoever has noticed the hero comes faster than those who stroll through the wood,
// and the second handful comes running. The quick ones are quick enough. heed, ear: how much of what goes on around them those
// at the wall see and hear.
export const RAGE = 1.8, RUSH = 2.2, HEED = 0.8, EAR = 0.9;
export const wild = (spec, k = RAGE) => (spec.speed < 2 ? k : 1);
// He has been out before, and the hero lost him: the way in is free, and only a few of them are left around it, so far from
// his door that he can stand there in peace.
const REST = [["walker", -1.5, 9.5], ["walker", 4, 7], ["runner", 7, 4]], BIG = ["heavy", 0.5, 11];

const troop = (s) => (grown(s) ? MANY : FEW), id = (i) => "siege:" + i;
// Everybody has a name of his own: whoever has fallen on this trip stays away, also after a new start of the page.
const gone = (s, i) => s.dead.includes(id(i));
// Those who are there from the beginning, and where they stand. again: the door is open since the last time.
export function crowd(s, again) {
  if (again) return [...REST, ...(grown(s) ? [BIG] : [])].map(([kind, x, z], i) => ({ id: "again:" + i, kind, x, z }));
  return troop(s).near.map(([kind, post, ring], i) => { const [x, z] = post || RING[ring]; return { id: id(i), kind, x, z }; });
}
// What he does there: his place at the wall, or the corner from which he starts to stagger around it.
export function duty(s, name) {
  const i = +String(name).slice(6), q = String(name).startsWith("siege:") && troop(s).near[i];
  return q ? { post: q[1], ring: q[2] } : null;
}
// The second handful as far as they have not fallen yet, how many may be left of the first one when they come, and the
// places at the wall that have become free by then.
export const reserve = (s) => { const { near, later } = troop(s); return later.map((kind, i) => ({ kind, i: near.length + i })).filter((q) => !gone(s, q.i)).map(({ kind, i }) => ({ kind, id: id(i) })); };
export const turning = (s) => troop(s).near.length / 2;
export const vacant = (s) => troop(s).near.filter(([, post], i) => post && gone(s, i)).map(([, post]) => post);
// All of them, and how many have fallen: that is what the list of tasks shows.
export const size = (s) => troop(s).near.length + troop(s).later.length;
export const fallen = (s) => { let n = 0; for (let i = 0; i < size(s); i++) n += gone(s, i); return n; };
