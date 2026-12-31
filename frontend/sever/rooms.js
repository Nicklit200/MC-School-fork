// The locked rooms in ordinary places: which doors somebody can knock at from inside, how they are shut, and where the things of the
// one who lives behind them lie. Only numbers and rules, no picture. Who or what is behind them is told by knock.js.
import { SPOT } from "./data.js";

const P = Math.PI, { sin, cos, abs, hypot, max, min } = Math;

// ---------- doors in houses ----------
// zone, door: as houses.js calls it, storey and place. room: what lies behind it. lock: "bar", boards that the crowbar takes off, or
// "latch", only bolted from outside: a bare hand is enough. bed: where his mattress lies, if not where bunk() finds room for it:
// [x, z, turn]. Those that are in SPOT under the same name are good enough for one of the five.
export const ROOMS = {
  study: { zone: 4, door: "1:-44:-44", room: "Кабинет деда", lock: "bar" },
  bedroom: { zone: 4, door: "0:-37:-39", room: "Спальня", lock: "latch" },
  pantry: { zone: 4, door: "0:-49:-39", room: "Кладовая", lock: "latch" },
  nursery: { zone: 4, door: "1:-44:-27", room: "Детская", lock: "latch" },
  cellar: { zone: 4, door: "-1:-43:-26", room: "Овощехранилище", lock: "latch" },
  flat: { zone: 5, door: "1:-48:-108", room: "Квартира 4, кухня", lock: "bar" },
  store: { zone: 5, door: "0:-62:59", room: "Подсобка", lock: "bar" },
  cells: { zone: 5, door: "0:44:-32", room: "Камеры", lock: "latch" },
  flat1: { zone: 5, door: "0:-58:-108", room: "Квартира 1, кухня", lock: "bar" },
  flat5: { zone: 5, door: "2:-58:-108", room: "Квартира 5, кухня", lock: "bar" },
  chief: { zone: 5, door: "0:68:-32", room: "Начальник", lock: "bar" },
  ward: { zone: 6, door: "1:-40:-56", room: "Палата № 3", lock: "bar" },
  ward1: { zone: 6, door: "0:-60:-46", room: "Палата № 1", lock: "latch" },
  ward4: { zone: 6, door: "1:-60:-46", room: "Палата № 4", lock: "latch" },
  children: { zone: 6, door: "0:6:-46", room: "Детская палата", lock: "latch" },
  lounge: { zone: 12, door: "0:86:-114", room: "Зал для важных гостей", lock: "bar" },
  guardroom: { zone: 12, door: "0:-117:60", room: "Караульная", lock: "latch" },
  doctor: { zone: 6, door: "0:20:-46", room: "Кабинет врача", lock: "latch" },
};
export const roomsIn = (zone) => Object.keys(ROOMS).filter((k) => ROOMS[k].zone === zone);

// ---------- boxes with one door that stand by themselves ----------
// Half as long, half as deep and how high, seen from the middle, its door in the long side that looks along +z. door: [x, z],
// w: how wide the opening is, floor: how high he steps down. lock: how it is shut as a rule. The booth of the depot is always there;
// a wagon and a trailer lie in woods and mines, and whoever puts them there says where their door is, see world.js.
export const BOXES = {
  booth: { hw: 2.7, hd: 1.25, high: 2.62, door: [1.15, 1.25], w: 0.98, floor: 0.28, lock: "bar", metal: true },
  wagon: { hw: 3.1, hd: 1.35, high: 3, door: [0.1, 1.35], w: 1.7, floor: 0.62, lock: "bar", slide: true },
  trailer: { hw: 2.2, hd: 1.08, high: 2.4, door: [0.72, 1.08], w: 0.86, floor: 0.34, lock: "latch", metal: true },
};
export const isBox = (t) => !!BOXES[t];
// Out of everything that stands in a place: which boxes can be knocked in, and the one that is meant by this id. Of a train that has
// left its rails the first wagon has seen a crowbar before: nobody is in there.
const shut = (o) => isBox(o.t) && !o.first;
export const boxesIn = (list) => [...new Set(list.filter(shut).map((o) => o.t))];
export const boxOf = (list, id) => list.find((o) => shut(o) && o.t === (SPOT[id]?.box || id.slice(4))) || null;
// In a wood a wagon and a trailer are little houses with a room and a door of their own, see eventprops.js: this is their door.
export const doorAt = (doors, { door }) => doors.find((d) => hypot(d.x - door.x, d.z - door.z) < 0.4) || null;
// Where the booth of the depot stands, between the containers, its door towards the light. Far from every border, like the cage.
export const BOOTH = [-13, -0.2, 0];
// The door of a box as a place in the world. Whoever has put it there may say it himself.
export function doorOf(o) {
  if (o.door && !o.door.leaves) return { x: o.door.x, z: o.door.z, turn: o.door.turn || 0 };
  const [x, z] = BOXES[o.t].door, c = cos(o.rot || 0), n = sin(o.rot || 0);
  return { x: o.x + x * c + z * n, z: o.z + z * c - x * n, turn: o.rot || 0 };
}

// ---------- the way out ----------
// Whoever steps out of a locked door, whichever it is: seen from the door, which looks along +z. sides: over the threshold and one step
// aside, to the right or to the left, wherever there is room for him.
const sides = [1, -1].map((i) => [[0, 0.62], [i * 1.12, 1.25]]);
const doorway = (p) => ({
  door: true, sign: "once:" + p, chase: 14, sill: [0, 1.05], high: 2.7, mouth: [0, 2.5, 0.2],
  inside: [0, -0.8], sides, late: 0.5, pace: 1.8, tread: (z, high, dt, step = 0) => (z < 0.15 ? step : max(0, high - dt * 1.6)),
  set() {}, move: () => false,
});
export const DOORWAYS = Object.fromEntries(Object.entries(SPOT).filter(([, q]) => q.room || q.box).map(([p]) => [p, doorway(p)]));

// ---------- where his things lie ----------
// r: the room, door: { x, z, turn, w } with turn looking out of it. taken: is something at this place, with this much room around it?
// Returns where the mattress lies and how it is turned, the candle, what he had to eat, his bag, and what he has pushed before the
// door: everything where it can be seen from the door, and nothing in the way of somebody who walks through it.
export function bunk({ r: [x0, z0, x1, z1] }, door, taken, own = null) {
  const c = cos(door.turn), n = sin(door.turn), out = (x, z) => [(x - door.x) * c - (z - door.z) * n, (x - door.x) * n + (z - door.z) * c];
  // Deep in the room is minus. The way in stays free.
  const inWay = (x, z, m = 0) => { const [u, v] = out(x, z); return v > -1.35 && abs(u) < (door.w || 1.1) / 2 + 0.12 + m; };
  const inside = (x, z, m) => x > x0 + m && x < x1 - m && z > z0 + m && z < z1 - m, L = 0.95, W = 0.42;
  const fits = (x, z, turn) => { const a = abs(cos(turn)) > 0.5 ? [L, W] : [W, L]; for (const u of [-1, -0.5, 0, 0.5, 1]) for (const v of [-1, 0, 1]) { const X = x + u * a[0], Z = z + v * a[1]; if (!inside(X, Z, 0.12) || inWay(X, Z) || taken(X, Z, 0.04)) return false; } return true; };
  let bed = own, best = 1e9;
  if (!bed) for (let x = x0 + 0.2; x < x1; x += 0.15) for (let z = z0 + 0.2; z < z1; z += 0.15) for (const turn of [0, P / 2]) {
    const d = hypot(x - door.x, z - door.z), wall = turn ? min(x - x0, x1 - x) - W : min(z - z0, z1 - z) - W, worth = abs(d - 2.1) + max(0, wall - 0.14) * 1.4;
    if (worth < best && fits(x, z, turn)) { best = worth; bed = [x, z, turn]; }
  }
  // Nowhere is room for all of it: then it lies in the middle, and he steps over it.
  bed ||= [(x0 + x1) / 2, (z0 + z1) / 2, 0];
  const got = [], beside = (r, far, near) => {
    let at = null, top = 1e9;
    for (let i = 0; i < 24; i++) for (const d of [0.75, 1, 1.25, 1.5]) {
      const x = bed[0] + cos((i * P) / 12) * d, z = bed[1] + sin((i * P) / 12) * d, a = abs(cos(bed[2])) > 0.5 ? [L, W] : [W, L];
      if (abs(x - bed[0]) < a[0] + r && abs(z - bed[1]) < a[1] + r) continue;
      if (!inside(x, z, r + 0.05) || inWay(x, z, r) || taken(x, z, r) || got.some((q) => hypot(q[0] - x, q[1] - z) < q[2] + r)) continue;
      const worth = abs(hypot(x - near[0], z - near[1]) - far);
      if (worth < top) { top = worth; at = [x, z, r]; }
    }
    if (at) got.push(at);
    return at || [bed[0], bed[1], r];
  };
  // The light at his head, away from the door; his bag as near to it as may be, for whoever wants to take it.
  const candle = beside(0.16, 0.9, bed), bag = beside(0.24, 1.35, [door.x, door.z]), food = beside(0.26, 0.55, candle);
  // What he has pushed away again from the door: at the wall beside it, on the side where nothing stands.
  const pile = [];
  for (const u of [-1, 1]) for (const [far, deep] of [[0.52, -0.42], [0.62, -1.02]]) {
    const U = u * ((door.w || 1.1) / 2 + far), x = door.x + U * c + deep * n, z = door.z - U * n + deep * c;
    if (inside(x, z, 0.3) && !taken(x, z, 0.3) && !got.some((q) => hypot(q[0] - x, q[1] - z) < q[2] + 0.3) && !(abs(x - bed[0]) < (abs(cos(bed[2])) > 0.5 ? L : W) + 0.3 && abs(z - bed[1]) < (abs(cos(bed[2])) > 0.5 ? W : L) + 0.3)) pile.push([x, z, door.turn + u * 0.3]);
  }
  return { bed, candle, bag, food, pile: pile.slice(0, 2) };
}
