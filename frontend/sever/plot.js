// The ground plan of the estate: one great house in the form of a U, open to the south, where the picture is taken from. Where
// every wing stands, where the stations are in it, who lives where, where the fence runs. x goes to the right, z down.
// Measures without a screen, so that rules, tests and pictures use the same ones. What a part costs: estate.js, how it looks:
// wings.js and estateground.js.
const P = Math.PI, E = P / 2;

// ---------- the ground ----------
// The fence: left, top, right, bottom. Where he comes home, where he wakes up for the first time, and what lies around him then.
export const YARD = [-19, -19, 19.3, 18], ARRIVE = [1.6, 1.4], WAKE = [6.6, 14.2], WRECK = [11.4, 12.4, 2.62];
export const FIRE = [-4.4, 5.6], WELL = [7.4, 8.2];
// The two ways out: the wide gate of the drive and the small one before the door of the house. at: its middle, w: how wide.
export const GATES = { drive: { x: 14.8, z: 18, w: 4.4 }, path: { x: 0.5, z: 18, w: 2 } };
// The door of the house, from outside.
export const DOOR = [0.5, -3.6];

// ---------- the wings ----------
// The ground each of them takes when it is finished: [left, top, right, bottom].
export const WINGS = {
  house: [-4, -11, 5, -4], workshop: [-10, -11, -4, -4], kitchen: [5, -11, 11, -4], store: [-4, -17.5, 5, -11],
  smeltery: [-16.5, -7, -10, 0], carpentry: [-16.5, 0, -10, 7.5], garage: [11, -6, 18, 4], tailor: [-10, -17, -4, -11],
};
// The same while there is only a roof on posts: smaller, and closed on one or two sides at most. Each of them reaches so far that
// its neighbour stands close to it, whether that is a room or a roof as well.
export const SHEDS = { workshop: [-9.88, -8.8, -4.1, -4], smeltery: [-14.8, -6, -9.95, -0.1], carpentry: [-15.2, 0.02, -10.1, 6], garage: [11.1, -5.8, 16.8, 0.6] };
// ---------- from one part into the next ----------
// Nobody has to go outside to get from one part of the house into another: the doors between them, by the part that lies behind
// them. v: in a wall that runs along z at x = line, h: along x at z = line. at: the middle of the door, w: how wide. Their middle is
// that of a cell of the ways, and nothing stands before them. hall: from the house into the passage to the garage.
export const DOORS = {
  workshop: { dir: "v", line: -4, at: -5.75, w: 1.2 }, kitchen: { dir: "v", line: 5, at: -9.25, w: 1.2 }, store: { dir: "h", line: -11, at: 1.1, w: 1.3 },
  smeltery: { dir: "v", line: -10, at: -5.25, w: 1.1 }, carpentry: { dir: "h", line: 0, at: -11.25, w: 1.2 }, garage: { dir: "v", line: 11, at: -4.75, w: 1.2 }, hall: { dir: "v", line: 5, at: -4.75, w: 1 },
  tailor: { dir: "h", line: -11, at: -4.75, w: 1.2 }, back: { dir: "h", line: -8.8, at: -4.75, w: 1.05 },
};
// Where the part between two others is still missing a small passage leads across its ground: by the part that is missing. It is gone
// as soon as that one is begun. back: from the roof over the first bench to the weaving room behind it, until the workshop has walls and
// reaches as far as that itself.
export const PASSAGES = { workshop: [-10, -6.7, -4, -4.4], smeltery: [-12.3, -6.2, -10, 0], kitchen: [5, -5.9, 11, -4], back: [-5.7, -11, -4, -8.8] };
const BEHIND = { workshop: ["smeltery", "carpentry"], smeltery: ["carpentry"], kitchen: ["garage"] };
// e: how far every part is, site: which one is being built. Which passages there are then.
export const passages = (e, site) => Object.keys(PASSAGES).filter((id) => (id === "back" ? e.workshop === 1 && e.tailor > (site === "tailor" ? 1 : 0) : !e[id] && site !== id && BEHIND[id].some((k) => e[k] > 0)));
// What else has its ground: the terrace, the veranda, the roof for the motorcycle, the yard behind the kitchen, the mine, and the
// corner that waits for the generator.
export const TERRACE = [5, -4, 11, 0.2], VERANDA = [-4, -4, 5, -1.7], PORT = [7.8, 1.7, 11.05, 4.7], FARM = [5.6, -18.6, 18.6, -11.4], PIT = [-18.2, 9.6, -11.6, 17.2], POWER = [-18.6, -18.4, -11, -8.6];
// The little lean-to for his bicycle, as long as he has no garage: at the south east corner of the house, and at that of the kitchen as soon
// as somebody builds there. And where the bicycle leans then, later against the boards of the shed and the wall of the garage: every one of
// these walls stands to the west of it, so from his camera the wall is behind it, and its nose looks to the north. face: of the rail it
// leans on, at: the bicycle itself.
export const NOOKS = { house: [5, -6.24, 6.35, -3.96], kitchen: [11, -6.24, 12.35, -3.96] };
export const LEAN = { house: { face: 5.195, at: [5.52, -5.1, P] }, kitchen: { face: 11.195, at: [11.52, -5.1, P] }, shed: { face: 11.235, at: [11.56, -1.45, P] }, garage: { face: 11.195, at: [11.52, 0.45, P] } };
// Nothing wild grows here: all of it is built on one day, or driven or walked over.
export const CLEAR = [...Object.values(WINGS), TERRACE, VERANDA, PORT, FARM, PIT, [-10, -4, 11.5, 12], [12, 4, 18, 19], [-1.4, 4, 2.4, 19], [-16.5, -7, -10, 7.5], [14.2, -11.4, 18.6, -7.2], [7.7, 15.2, 12, 18]];

// What lies between the wreck and the door on the first day, and what grows around the yard: pines and rocks have their places.
export const TRAIL = [["bush", 5.2, 11.4], ["bush", 2.8, 9.2], ["bush", -2.6, -2.6], ["stick", 8.6, 11], ["stick", 3.6, 12.6], ["stick", -1.6, 7.6], ["stick", 6.4, 5.6], ["stick", 1.6, 2.2], ["pebble", 4.2, 14.4], ["pebble", 7.4, 9.8], ["pebble", 1, 11.2], ["pebble", 3.4, 6.6], ["pebble", -1.4, 1.4], ["grass", 6.2, 12.8], ["grass", 1.8, 13.4], ["grass", 5.6, 8.4], ["grass", -0.6, 9.6], ["grass", 3.2, 0.4], ["grass", 6.8, 1.6]];
// The same things once the court is paved: then they lie on the lawns and along the fence, and nothing on the stones.
export const LAWN = [["bush", 6.2, 16.6], ["bush", -8.8, 16.4], ["bush", -6.4, 10.2], ["stick", 9.6, 10.4], ["stick", 4.4, 13.8], ["stick", -5.8, 16.4], ["stick", 7.2, 15.2], ["stick", -2.6, 9.4], ["pebble", 3.3, 16.8], ["pebble", 10.4, 12.4], ["pebble", -9, 11.2], ["pebble", -3, 16.9], ["pebble", -10.6, 15.8], ["grass", 8.2, 16.8], ["grass", 3.3, 8.6], ["grass", -7.2, 14.6], ["grass", -5.6, 11.8], ["grass", 10.9, 10.6], ["grass", 4.6, 9.4]];
export const PINES = [[-17.3, -17.3], [-13, -17.2], [-15.6, -12.6], [-17.35, -9.4], [-12.6, -14.6], [-20.65, -9.8], [-20.65, -3.6], [-20.65, 5.6], [-9.4, 20.3], [-3.6, 20.5], [5.4, 20.4], [10.6, 20.4], [20.95, 11.6], [20.95, 2.6], [20.95, -7], [20.95, -15], [-7.6, 15.2], [4.6, 16.3]];
export const STONES = [[-12.5, -10.6], [2.6, 20.2], [-13.4, 20.2], [20.4, 7.4], [20.45, -1.8], [-20, 12.6], [7.9, 20.5], [-20.15, -13.4], [-11.6, -20]];

// ---------- where everything stands ----------
// Everything he can use, by part and level: [thing, x, z, turn]. A quarter turn looks east.
export const AT = {
  chest: [-3.3, -10.58, 0], sofa: [-3.45, -8.2, E], board: [-3.5, -4.52, 2.3], radio: [-2.42, -4.55, P], siren: [2.05, -3.72, 0],
  stove: [[4.39, -10.5, 0], [10.38, -7.82, 0], [10.38, -7.82, 0]],
  shelves: { smallbox: [[-2.25, -10.64, 0], [-0.75, -14.62, 0]], chest: [[-3.3, -10.58, 0], [0.4, -14.6, 0]], box: [[0, 0, 0], [1.75, -14.6, 0]], wardrobe: [[0, 0, 0], [3.7, -14.58, 0]] },
  bench: [[-6.75, -8.22, 0], [-9.51, -7.29, E]], gunbench: [-6.38, -9.86, E],
  // The loom, then the table with the sewing machine, then the great table for armour: where he makes what he wears.
  loom: [[-7.6, -14.7, 0], [-6.9, -13.4, 0], [-6.2, -13.88, 0]],
  // The dummy that wears the best he has made: from level two on.
  mannequin: [null, [-9.55, -14, 0.8], [-9.55, -11.43, 0.75]],
  furnace: [[-13.95, -3.02, E], [-15.58, -1.55, E]], saw: [[-12.6, 3.2, E], [-12.15, 4.4, E]],
  bikes: [LEAN.shed.at, LEAN.garage.at], moto: [9.42, 3, 0], pot: [7.6, -1.9, 0], mine: [-15.4, 13.4, E],
  garage: [[13.6, -2.6, 0], [14.8, 0.4, 0]], carbay: [14.8, 0.4, 0],
  barn: [0.5, -14.25, 0], smeltery: [-13.25, -2.2, E], smithy: [-7, -6.4, 0], sawmill: [-13.93, 6.45, P],
  fields: [[8.2, -13.9, 0], [8.2, -16.9, 0], [11.5, -13.9, 0], [11.5, -16.9, 0]], coop: [16.5, -9.2, 0],
};
// Who sleeps in which wing, and his chamber there. bed: where the bed stands and which way it lies, spot: where he stands in it,
// shed: his bed as long as the wing is only a roof, by: where he stands beside it. The doors of the chambers lie in the middle of a
// cell of the ways, see world.js, or nobody would find through them.
export const CHAMBERS = {
  gunsmith: { part: "workshop", r: [-10, -11, -7, -8.4], bed: [-9.325, -9.785, 0], spot: [-7.75, -9.1, 0], shed: [-8.75, -6.41, E], by: [-7.3, -6.4] },
  smelter: { part: "smeltery", r: [-16.5, -7, -13.6, -4.4], bed: [-15.825, -5.785, 0], spot: [-14.35, -5.1, 0], shed: [-13.67, -0.42, E], by: [-12.6, -1.3] },
  carpenter: { part: "carpentry", r: [-16.5, 0, -13.6, 2.6], bed: [-15.825, 1.215, 0], spot: [-14.4, 1.9, 0], shed: [-14.07, 0.585, E], by: [-13.75, 1.5] },
  mechanic: { part: "garage", r: [15.2, -6, 18, -3.4], bed: [15.835, -4.785, 0], spot: [17.2, -4.2, 0], shed: [16.3, -2.7, 0], by: [15.45, -2.7] },
  farmer: { part: "kitchen", r: [8.1, -11, 11, -8.3], bed: [10.325, -9.785, 0], spot: [9.25, -9.1, 0], shed: [10.325, -9.785, 0], by: [9.25, -9.1] },
};
// By the fire, for whoever has no wing yet: a sleeping bag each.
export const BAGS = Object.fromEntries(Object.keys(CHAMBERS).map((k, i) => { const a = 2.5 + i * 0.78; return [k, [FIRE[0] + Math.cos(a) * 3.1, FIRE[1] + Math.sin(a) * 2.9, Math.atan2(Math.cos(a), Math.sin(a))]]; }));

// Into this corner of the hall whoever has no chamber yet runs when the horde comes.
export const SHELTER = [-2.6, -9.2];
// Here in the hall he comes to himself after a fall.
export const RECOVER = [-2.6, -8.6];

// What he brings home for the garden stands here, one after the other.
export const GARDEN = [[-1.63, 11.6, 0.3], [3.54, 15, -0.4], [-1.63, 16.2, 0.4], [2.62, 9.4, -0.5], [6.4, 0.78, -0.3], [-5.4, -2.45, 0.3], [-9.2, 9.6, 0.6], [11.6, 6, -0.6]];

// ---------- the fence ----------
// Sections from corner to corner, with the two gates in the south: { x, z, along, half, gate }. All of them together close the yard.
export const LINE = (() => {
  const [x0, z0, x1, z1] = YARD, list = [], run = (from, to, at, along) => {
    const n = Math.max(1, Math.round((to - from) / 4.7)), s = (to - from) / n;
    for (let i = 0; i < n; i++) { const m = from + s * (i + 0.5); list.push({ ...(along ? { x: m, z: at } : { x: at, z: m }), along, half: s / 2 }); }
  };
  run(x0, x1, z0, true);
  run(z0, z1, x1, false);
  let from = x0;
  for (const g of [GATES.path, GATES.drive]) { run(from, g.x - g.w / 2, z1, true); list.push({ x: g.x, z: g.z, along: true, half: g.w / 2, gate: true }); from = g.x + g.w / 2; }
  run(from, x1, z1, true);
  run(z0, z1, x0, false);
  return list;
})();
export const inside = (x, z, [x0, z0, x1, z1], m = 0) => x > x0 - m && x < x1 + m && z > z0 - m && z < z1 + m;
