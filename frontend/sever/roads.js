// Roads that have to be run, seen through the eyes of the hero: numbers, progress and rules.
// Who waits in the fog is in crowd.js, the picture in fog.js. Everything here works without a screen.
import { WILD, act, cells, comers, dice, lay, scatter, stroll, widthAt } from "./crowd.js";
import { AGAIN, beginBoard, leave, scrapes, shotOff, showered, slowed, stepBoard } from "./boarders.js";
import { SOFT, alight, beaten, break8, bumped, plough, runOver } from "./ramming.js";
import { beginChase, ridden, stepChase } from "./chase.js";
import { grabs, room } from "./wayside.js";

// How a run on foot feels. Metres and seconds. side: how far he can go to each side of the middle, ease: until he is at full
// speed sideways, brake: until he stands again. appear: a silhouette, clear: everything can be seen, heard: how far a
// runner can be heard. grab: from here on somebody who comes for him has chosen his spot, leap: the same for a runner.
// lay: how far ahead the crowd is known, most: so many at once, quiet: nobody stands in the last metres.
export const RUN = {
  speed: 6, side: 16, strafe: 7, ease: 0.3, brake: 0.2,
  appear: 27, clear: 16, heard: 40, grab: 6.6, leap: 11.5, lunge: 1.4, touch: 0.6, room: 1.9,
  mercy: 1.1, range: 17, rate: 0.35, step: 1 / 60, lay: 37, most: 24, start: 25, quiet: 27,
  // Nobody is caught without a fault of his own. gang: so many come for him at once, settled: whoever has not noticed him by then lets him pass. apart: two of
  // them stand shoulder to shoulder or at least so far from each other, within deep metres of the way. berth: the room beside everybody that is always left
  // open somewhere, more: so much more beside one who will hear him.
  gang: 3, settled: 9, apart: 4.5, deep: 3.5, berth: 0.65, more: 1,
  // Whoever gets him has him: so long he has time to strike with his knife, then it is over. up: whom iron health has got up again nobody touches for so long.
  hold: 1.4, up: 1.7,
  // Between two bandages.
  salve: 1.2,
  // As long as he puts one on: so fast he still is, and so well he gets out of the way.
  tend: 0.5, duck: 0.7,
  // What it costs to run into something: health and seconds.
  knock: 5, stumble: 0.5,
};
// The same on a bicycle: faster, heavier, and he sees further.
export const RIDE = { ...RUN, touch: 0.72, speed: 11, strafe: 9, ease: 0.6, brake: 0.55, appear: 40, clear: 25, heard: 62, grab: 8.5, leap: 14, lunge: 1.9, range: 24, lay: 56, start: 40, quiet: 44, knock: 9, stumble: 0.6 };
// And on the motorcycle: half as fast again, wide and heavy. He sees farther, and he has to. Whoever is small is knocked
// aside, that costs him ram and a jolt, a big one throws him off: fall, and down seconds until he rides again. loud: they
// hear it from so much farther away. gear: how quickly it is back at full speed, up: so long nobody can throw him again.
// Who waits for him there, and who comes after him: chase.js.
export const MOTO = { ...RIDE, engine: true, speed: 17, strafe: 8.5, ease: 0.8, brake: 0.65, appear: 62, clear: 41, heard: 86, grab: 13, leap: 21, lunge: 3, range: 32, lay: 76, start: 54, quiet: 58, knock: 16, stumble: 0.6, touch: 0.84, ram: 6, fall: 25, down: 2, up: 2.2, loud: 1.8, gear: 1.7 };
// What hangs on his motorcycle, see outfit.js, and what it changes in the numbers above. lamp: he sees farther. spikes: he is at the
// side sooner, and whatever shakes him holds him up less (drag: so much of his speed is left then). plates, hurt: everything takes half as
// much from him. ram: it meets the small ones before he does, and a big one flies aside instead of throwing him off: shove is what that
// costs him, held: for so long it slows him. The fire: so long until the next one. The bags and the canister change nothing here.
export const TRIM = {
  lamp: { appear: 78, clear: 55, lay: 92 },
  spikes: { strafe: 11, ease: 0.58, brake: 0.48, stumble: 0.36, gear: 2.8, drag: 0.78 },
  plates: { hurt: 0.5 },
  ram: { ram: 5, shove: 8, held: 0.4 },
};
export const FIRE = { cool: 15 };
const dressed = new Map();
const moto = (kit) => {
  const on = Object.keys(TRIM).filter((k) => kit?.[k]), key = on.join();
  if (!key) return MOTO;
  if (!dressed.has(key)) dressed.set(key, Object.assign({ ...MOTO }, ...on.map((k) => TRIM[k])));
  return dressed.get(key);
};
// And in the car: half as fast again, heavy and wide. It does not dodge the small ones, they fly over its bonnet, and what that
// costs is paid by the car, see ramming.js. bump, wall, crash, hop: what a small one, a big one, something high and something low
// take from it, out of a hundred. nose: so far its front is before the one who drives.
// The crowd: long: how far a piece of it is drawn out along the way, air: how long the breaks are, few: how many wander about,
// thin: up to so many of the rows are missing on a good day, big: how many of the others are big, rows: the same in the rows from edge to edge, which may have spare more than all others.
export const CAR = { ...MOTO, car: true, gang: 0, apart: 0, speed: 25.5, strafe: 8.5, ease: 0.95, brake: 0.8, appear: 80, clear: 54, heard: 104, grab: 19, leap: 30, lay: 96, lane: 10.5, most: 56, spare: 4, start: 78, quiet: 86, touch: 1.2, stumble: 0.4, gear: 1.15, loud: 1.5, long: 1.1, air: 0.3, few: 1.05, big: 0.11, rows: 0.22, thin: 0.12, bump: 0.9, wall: 18, crash: 18, hop: 4, nose: 1.25 };
// With the searchlight on its roof he sees further.
export const BEAM = { ...CAR, appear: 100, clear: 70, lay: 116 };
// by: what he rides: "bike", "moto", "grom", or "foot", also when he has had to get out. That is how it feels on every road, on
// those for his feet as well. Only when nobody says it (a try, a robot) the road has what it was made for. kit: what hangs on
// the car, or on the motorcycle.
const MADE = { foot: "foot", cycle: "bike", moto: "moto", car: "grom" };
export const feelOf = (road, by, kit) => { const k = by || MADE[road.by]; return k === "moto" ? moto(kit) : { foot: RUN, bike: RIDE, grom: kit?.rack ? BEAM : CAR }[k] || RUN; };
// What a bite takes, before the armour. On foot nobody bites him twice: who gets him kills him. This is for what bursts beside him.
export const BITE = { sprinter: 38, patient: 40, walker: 44, citizen: 44, farmer: 44, medic: 50, cop: 50, soldier: 55, heavy: 54, leaper: 42, bloater: 50 };
// Four landmarks on every road: `at` counts from the near end, n of those who live on this road roam around it, look tells
// who they are. hard: how fast and how many from the start, it grows along the way. field: what lies about, from, to, one
// every so many metres. A road back is the same road. by: foot is run, cycle needs a bicycle.
// after: the road that has to be free before this one opens. In the beginning only the forest can be reached.
// wild: who else is among them, see WILD in crowd.js.
export const ROADS = {
  // The first one of the game: over the field to the edge of the pines.
  bor: {
    // The very first one: fewer of them, further apart, because every shot counts as long as he has no better gun.
    id: "bor", from: 0, to: 1, by: "foot", length: 300, hard: 0, calm: { few: 0.65, air: 1.45, gang: 2, lunge: 1.25 },
    groups: [
      { id: "fence", name: "Изгородь", at: 62, n: 4, look: ["citizen", "walker", "farmer"] },
      { id: "hay", name: "Сено", at: 124, n: 4, look: ["farmer", "citizen", "walker"] },
      { id: "logs", name: "Бурелом", at: 188, n: 4, look: ["walker", "citizen", "walker"] },
      { id: "tower", name: "Вышка", at: 250, n: 4, look: ["walker", "farmer", "citizen"] },
    ],
    field: [[34, 92, 8, ["rail", "rail", "stump", "bale"]], [92, 158, 7, ["bale", "bale", "log"]], [158, 214, 6, ["log", "log", "tree", "stump"]], [200, 286, 5.5, ["tree", "tree", "tree", "log", "stump"]]],
  },
  farm: {
    id: "farm", from: 0, to: 4, by: "moto", after: "depot", length: 620, hard: 0.35, wild: ["leaper"],
    groups: [
      { id: "fence", name: "Изгородь", at: 130, n: 10, look: ["citizen", "farmer", "walker"] },
      { id: "hay", name: "Сено", at: 255, n: 10, look: ["farmer", "farmer", "citizen"] },
      { id: "tree", name: "Дерево", at: 385, n: 10, look: ["farmer", "walker", "citizen"] },
      { id: "cart", name: "Телега", at: 515, n: 10, look: ["farmer", "citizen", "farmer"] },
    ],
    field: [[60, 190, 15, ["rail", "stump", "bale"]], [190, 330, 13, ["bale", "bale", "log"]], [330, 450, 14, ["tree", "log", "stump"]], [450, 590, 13, ["bale", "rail", "tub", "crates"]]],
  },
  quarry: {
    id: "quarry", from: 0, to: 2, by: "foot", after: "bor", length: 360, hard: 0.22, wild: ["bloater"],
    groups: [
      { id: "rocks", name: "Валуны", at: 78, n: 5, look: ["walker", "citizen", "walker"] },
      { id: "poles", name: "Столбы", at: 152, n: 5, look: ["citizen", "walker", "farmer"] },
      { id: "digger", name: "Экскаватор", at: 228, n: 5, look: ["heavy", "walker", "citizen"] },
      { id: "belt", name: "Конвейер", at: 302, n: 5, look: ["walker", "heavy", "walker"] },
    ],
    field: [[34, 112, 6.5, ["rock", "rock", "stump", "rail"]], [112, 190, 7.5, ["drum", "pole", "rock", "pipe"]], [190, 266, 6.5, ["rock", "tyres", "pipe", "drum"]], [266, 340, 6.5, ["tub", "rock", "pipe", "crates"]]],
  },
  depot: {
    id: "depot", from: 1, to: 3, by: "cycle", after: "bor", length: 600, hard: 0.3, wild: ["bloater"],
    groups: [
      { id: "timber", name: "Лесовоз", at: 125, n: 11, look: ["walker", "farmer", "citizen"] },
      { id: "bar", name: "Шлагбаум", at: 250, n: 11, look: ["cop", "walker", "citizen"] },
      { id: "boxes", name: "Контейнеры", at: 375, n: 11, look: ["walker", "heavy", "citizen", "walker"] },
      { id: "crane", name: "Кран", at: 495, n: 11, look: ["heavy", "walker", "cop"] },
    ],
    field: [[60, 185, 13, ["log", "tree", "stump"]], [185, 310, 14, ["barrier", "pallets", "drum"]], [310, 440, 14, ["box", "crates", "pallets", "barrier"]], [440, 570, 13, ["drum", "pipe", "crates", "box"]]],
  },
  hospital: {
    id: "hospital", from: 0, to: 6, by: "car", after: "town", length: 680, hard: 0.5, leaps: 1.35, wild: ["leaper", "bloater"],
    groups: [
      { id: "ambulance", name: "Скорая", at: 145, n: 15, look: ["medic", "patient", "citizen"] },
      { id: "stop", name: "Остановка", at: 285, n: 15, look: ["citizen", "patient", "citizen"] },
      { id: "post", name: "Блокпост", at: 425, n: 15, look: ["soldier", "medic", "soldier", "patient"] },
      { id: "tents", name: "Палатки", at: 565, n: 15, look: ["patient", "medic", "patient", "soldier"] },
    ],
    field: [[60, 210, 14, ["wreck", "tyres", "barrier"]], [210, 350, 14, ["wreck", "wreck", "crates"]], [350, 490, 12, ["barrier", "barrier", "wreck", "tyres"]], [490, 640, 13, ["crates", "barrier", "pallets"]]],
  },
  town: {
    id: "town", from: 0, to: 5, by: "moto", after: "farm", length: 740, hard: 0.65, wild: ["leaper", "bloater"],
    groups: [
      { id: "crash", name: "Авария", at: 155, n: 14, look: ["citizen", "walker", "citizen", "cop"] },
      { id: "board", name: "Щит", at: 310, n: 14, look: ["citizen", "walker", "citizen"] },
      { id: "bus", name: "Автобус", at: 465, n: 14, look: ["citizen", "citizen", "walker"] },
      { id: "wall", name: "Баррикада", at: 620, n: 14, look: ["cop", "citizen", "cop", "walker"] },
    ],
    field: [[60, 230, 13, ["wreck", "wreck", "barrier"]], [230, 390, 13, ["wreck", "tyres", "crates"]], [390, 540, 12, ["wreck", "barrier", "wreck"]], [540, 700, 12, ["wreck", "barrier", "tyres", "crates"]]],
  },
  // Where the pines end: a forest road between old oaks.
  oak: {
    id: "oak", from: 0, to: 9, by: "cycle", after: "bor", length: 560, hard: 0.25, wild: ["leaper"],
    groups: [
      { id: "ford", name: "Брод", at: 118, n: 9, look: ["walker", "farmer", "citizen"] },
      { id: "trunk", name: "Упавший дуб", at: 232, n: 9, look: ["farmer", "walker", "walker"] },
      { id: "caravan", name: "Трейлер", at: 348, n: 9, look: ["citizen", "walker", "citizen"] },
      { id: "stand", name: "Засидка", at: 462, n: 9, look: ["walker", "heavy", "farmer"] },
    ],
    field: [[60, 175, 13, ["log", "stump", "tree"]], [175, 290, 13, ["log", "log", "tree", "rock"]], [290, 405, 14, ["tree", "stump", "crates"]], [405, 530, 13, ["tree", "tree", "log", "rail"]]],
  },
  // Along the ore railway, behind the first mines.
  deep: {
    id: "deep", from: 0, to: 10, by: "cycle", after: "quarry", length: 640, hard: 0.35, wild: ["bloater"],
    groups: [
      { id: "sidings", name: "Тупик", at: 135, n: 11, look: ["walker", "citizen", "walker"] },
      { id: "wagons", name: "Вагонетки", at: 268, n: 11, look: ["walker", "heavy", "citizen"] },
      { id: "slag", name: "Отвал", at: 402, n: 11, look: ["heavy", "walker", "farmer"] },
      { id: "headframe", name: "Копёр", at: 535, n: 11, look: ["walker", "heavy", "walker"] },
    ],
    field: [[60, 200, 14, ["rock", "pole", "drum"]], [200, 335, 13, ["tub", "tub", "rock", "pipe"]], [335, 470, 13, ["rock", "rock", "pipe"]], [470, 610, 14, ["tub", "pole", "rock", "crates"]]],
  },
  // Into the wood nobody comes back from. The fog is thicker there.
  black: {
    id: "black", from: 0, to: 11, by: "moto", after: "oak", length: 900, hard: 0,
    groups: [
      { id: "crosses", name: "Кресты", at: 185, n: 12, look: ["walker", "farmer", "walker"] },
      { id: "swamp", name: "Гать", at: 375, n: 12, look: ["walker", "citizen", "walker"] },
      { id: "masts", name: "Вышки", at: 565, n: 12, look: ["soldier", "walker", "walker"] },
      { id: "gate", name: "Заслон", at: 755, n: 12, look: ["soldier", "walker", "heavy"] },
    ],
    field: [[70, 275, 16, ["tree", "tree", "log"]], [275, 470, 16, ["log", "stump", "tree"]], [470, 660, 17, ["tree", "barrier", "rock"]], [660, 850, 16, ["tree", "barrier", "log", "crates"]]],
  },
  // The old road of the army, from the quarry to the bunker. Only the motorcycle gets that far.
  bunker: {
    id: "bunker", from: 2, to: 7, by: "moto", length: 900, hard: 0,
    groups: [
      { id: "post", name: "КПП", at: 185, n: 12, look: ["soldier", "walker", "citizen"] },
      { id: "column", name: "Сгоревшая колонна", at: 375, n: 12, look: ["walker", "soldier", "citizen"] },
      { id: "hedgehogs", name: "Ежи", at: 565, n: 12, look: ["soldier", "medic", "walker"] },
      { id: "lights", name: "Прожекторы", at: 755, n: 12, look: ["soldier", "walker", "walker"] },
    ],
    field: [[70, 275, 17, ["barrier", "tyres", "drum"]], [275, 470, 16, ["wreck", "tyres", "crates"]], [470, 660, 18, ["barrier", "pallets", "rock"]], [660, 850, 17, ["drum", "crates", "barrier", "pipe"]]],
  },
  // The old motorway to the trading city. Only the car gets that far, and the first time it has no ram: so there are longer breaks
  // between them here, and fewer big ones.
  city: {
    id: "city", from: 4, to: 8, by: "car", length: 1100, hard: 0, mild: { air: 2.2, big: 0.03, rows: 0.05, few: 0.8 },
    groups: [
      { id: "jam", name: "Пробка", at: 230, n: 18, look: ["citizen", "citizen", "walker"] },
      { id: "span", name: "Мост", at: 460, n: 18, look: ["citizen", "cop", "walker"] },
      { id: "tanker", name: "Бензовоз", at: 690, n: 18, look: ["walker", "citizen", "heavy"] },
      { id: "boards", name: "Щиты", at: 920, n: 18, look: ["citizen", "cop", "citizen"] },
    ],
    field: [[90, 340, 18, ["wreck", "wreck", "tyres"]], [340, 570, 19, ["barrier", "wreck", "drum"]], [570, 800, 18, ["wreck", "tyres", "drum"]], [800, 1040, 19, ["barrier", "wreck", "crates"]]],
  },
  // The straight road of concrete to the old airfield, through fields of dry grass. As with the trading city only the car gets that far.
  air: {
    id: "air", from: 4, to: 12, by: "car", length: 1200, hard: 0, mild: { air: 2.2, big: 0.03, rows: 0.05, few: 0.8 },
    groups: [
      { id: "beacons", name: "Огни", at: 250, n: 16, look: ["walker", "farmer", "citizen"] },
      { id: "glider", name: "Планёр", at: 500, n: 16, look: ["citizen", "farmer", "walker"] },
      { id: "wing", name: "Крыло", at: 750, n: 16, look: ["citizen", "citizen", "heavy"] },
      { id: "dish", name: "Радар", at: 1000, n: 16, look: ["soldier", "citizen", "walker"] },
    ],
    field: [[90, 370, 15, ["bale", "drum", "pole"]], [370, 620, 15, ["bale", "pipe", "crates"]], [620, 870, 15, ["wreck", "tyres", "drum"]], [870, 1140, 16, ["barrier", "drum", "crates"]]],
  },
};
// The roads that have to be run, whatever he runs them on. One that leads nowhere yet is none of them.
export const isRun = (road) => road.to !== null;
export const RUNS = Object.values(ROADS).filter(isRun);
// The names of those who live around a landmark. They only stand for a number: everybody he gets counts.
export const foesOf = (g) => Array.from({ length: g.n }, (_, i) => g.id + (i + 1));
// The way from one place to another. All places hang together in one net, and roads that are free cost nothing.
// If a dangerous one is on the way it has to be run: `back` tells from which end, `stop` where he comes out,
// that is as far as nothing else is in the way. `free` counts the roads he has cleared and can simply walk.
export function trip(s, a, b) {
  const way = path(s, a, b), i = way.findIndex((l) => l.w), free = way.filter((l) => l.road && !l.w).length;
  if (i < 0) return { road: null, back: false, stop: b, free };
  let stop = way[i].to;
  for (const l of way.slice(i + 1)) { if (l.w) break; stop = l.to; }
  return { road: way[i].road, back: way[i].to === way[i].road.from, stop, free };
}
// The last road on the way there, and from which end he comes: that is the one he sees when all of them are free.
export function leg(s, a, b) {
  const l = path(s, a, b).at(-1);
  return l ? { road: l.road, back: l.to === l.road.from } : null;
}
export function path(s, a, b) {
  const roads = Object.values(ROADS).filter(isRun), links = roads.map((road) => ({ p: road.from, q: road.to, w: isClear(s, road) ? 0 : 1, road }));
  const best = new Map([[a, { n: 0, way: [] }]]), open = [a];
  while (open.length) {
    open.sort((x, y) => best.get(x).n - best.get(y).n);
    const at = open.shift(), { n, way } = best.get(at);
    for (const l of links) {
      const to = l.p === at ? l.q : l.q === at ? l.p : null;
      if (to === null || (best.get(to)?.n ?? 1e9) <= n + l.w) continue;
      best.set(to, { n: n + l.w, way: [...way, { ...l, to }] });
      open.push(to);
    }
  }
  return best.get(b)?.way || [];
}

// What the player has done on a road. Unknown or damaged entries are dropped. of: how many lived here when that was
// written. If there are more or fewer of them now, the share he has got stays the same.
export function progressOf(s, road) {
  const fine = (v) => (v && typeof v === "object" && !Array.isArray(v) ? v : {}), all = (s.roads = fine(s.roads)), p = (all[road.id] = fine(all[road.id])), known = road.groups.flatMap(foesOf), n = known.length;
  p.dead = [...new Set((Array.isArray(p.dead) ? p.dead : []).filter((id) => typeof id === "string"))];
  if (p.of > 0 && p.of !== n) p.dead = known.slice(0, p.dead.length >= p.of ? n : Math.min(n - 1, Math.round((p.dead.length / p.of) * n)));
  else p.dead = p.dead.filter((id) => known.includes(id));
  Object.assign(p, { v: 2, of: n });
  delete p.queue;
  return p;
}
// From before the farm, the town and the hospital lay farther out: they opened one after the other in another order then. Whatever
// was open stays open.
const THEN = { farm: "quarry", hospital: "farm", town: "hospital" };
const stood = (s, id) => !!THEN[id] && (isClear(s, ROADS[THEN[id]]) || isClear(s, ROADS[id]) || !!progressOf(s, ROADS[id]).open);
export function widened(s) {
  for (const id of Object.keys(THEN)) if (stood(s, id)) progressOf(s, ROADS[id]).open = true;
  return s;
}
// Once, for a game from before the fields were as wide as they are now: the fog has brought them all back, also where the
// road was free. Places that were open stay open. True if he has been on one of these roads.
// So many lived on each of them then: whoever had got them all had freed it, though it takes more of them now.
const ONCE = { bor: 12, farm: 12, quarry: 12, depot: 13, hospital: 15, town: 16 };
export function returned(s) {
  const old = s.roads && typeof s.roads === "object" && !Array.isArray(s.roads) ? s.roads : {}, runs = Object.values(ROADS).filter(isRun);
  for (const { id } of runs) if (old[id] && typeof old[id] === "object" && !(old[id].of > 0)) old[id].of = ONCE[id];
  const open = runs.filter((r) => !lockOf(s, r.to) || stood(s, r.id)).map((r) => r.id), known = runs.some((r) => old[r.id] && (old[r.id].been || old[r.id].dead?.length));
  s.roads = Object.fromEntries(runs.filter((r) => old[r.id] || open.includes(r.id)).map((r) => [r.id, { ...(old[r.id]?.been ? { been: true } : {}), ...(known && open.includes(r.id) ? { open: true } : {}) }]));
  s.fog = 2;
  return known;
}
export const left = (s, road) => { const { dead } = progressOf(s, road); return road.groups.map((g) => g.n - foesOf(g).filter((id) => dead.includes(id)).length); };
export const total = (road) => road.groups.reduce((a, g) => a + g.n, 0);
export const isClear = (s, road) => left(s, road).every((n) => !n);
// How far a road is cleared, in whole percent. That is all he is ever told, never how many are left. 0 only as long as nobody has
// been killed there, 100 only when it is free. more: whom he has got on the run he is on right now, they count when he arrives.
export const percent = (gone, all) => (gone <= 0 ? 0 : gone >= all ? 100 : Math.max(1, Math.min(99, Math.round((100 * gone) / all))));
export const cleared = (s, road, more = 0) => { const all = total(road); return percent(all - left(s, road).reduce((a, b) => a + b, 0) + more, all); };
// The same for each of its landmarks.
export const clearedAt = (s, road) => left(s, road).map((n, i) => percent(road.groups[i].n - n, road.groups[i].n));
// The road that still keeps a place closed, or null. Home is always open.
export function lockOf(s, place) {
  const road = RUNS.find((r) => r.to === place), key = road?.after && ROADS[road.after];
  // A way that was open once does not close again, whoever has come back since then.
  if (road && progressOf(s, road).open) return null;
  // Who has cleared a road before this rule came keeps it.
  return key && !isClear(s, key) && !isClear(s, road) ? key : null;
}
// The same for a place far out: the first road on the way there that he can do something about now.
export function firstLock(s, place) {
  let lock = lockOf(s, place);
  while (lock && lockOf(s, lock.to)) lock = lockOf(s, lock.to);
  return lock;
}
// What opens as soon as this road is free.
export const opensWith = (road) => Object.values(ROADS).filter((r) => isRun(r) && r.after === road.id).map((r) => r.to);

// A new attempt. The crowd comes piece by piece behind the fog, the same one for the same seed and the same way of running.
// Bare hands do nothing: whoever is caught is dead. knife: so many times he can cut himself free, once with a knife, twice with that of the army.
// hp, max, armor: the hero as he is. rise: he gets up once after it is over. quick: how fast he steps aside.
// smooth: how well what he rides runs, see oiled() in cycle.js, on foot how fast his legs are, see fleet() in skills.js. aim: tells how sure a shot is, out of a hundred, for a distance as a part of what he can see. Without it every shot hits. rate: seconds
// between two shots. calm: after so many seconds without a shot the next one always hits. noisy: how far a shot is heard.
// tour: the road is free, and he rides the last stretch of it for the joy of it. Nothing can happen to him there: no tree stands
// in his way, nobody gets hold of him, no blow counts. TOUR: so many seconds. kit: what hangs on his motorcycle.
// On the bicycle and on the motorcycle a road that is not free is a chase with rules of its own, see chase.js. first: his very first one.
// run.loads: what is in the gun in his hands and how he loads it, see magazine.js, run.draws: so many seconds until that gun is there. Without it every gun is always full.
export const TOUR = 12;
export function startRun(s, road, back = false, seed = 1, { by = "", knife = 0, hp = 100, max = 100, armor = 0, rise = false, quick = 1, aim = null, rate = 0, punch = 40, calm = 0, noisy = 13, smooth = 1, car = null, kit = null, tour = false, first = false } = {}) {
  // mild: what is different on this road for the car, so that it gets there without a ram as well. calm: the same for his feet,
  // on the very first road, where he has nothing to shoot with yet.
  let feel = feelOf(road, by, car?.kit || kit), soft = feel.car ? road.mild : feel === RUN ? road.calm : null; if (soft) feel = { ...feel, ...soft };
  if (!tour && !feel.car && feel.speed > 8) feel = ridden(feel, kit);
  const rnd = dice(seed * 7919 + 13), living = left(s, road).reduce((a, b) => a + b, 0), share = living / total(road);
  const run = {
    id: "run" + seed, road: road.id, by, back, smooth, m: 0, x: 0, vx: 0, hp: Math.max(1, Math.min(max, hp)), max, armor, rise, quick, mercy: 0, balm: 0, cure: null, gait: 1, slow: 0, t: 0, wait: 0, shots: 0, aim, punch, rate: rate || RUN.rate, calm, noisy, last: -1e3, luck: dice(seed ^ 0x5bd1e995), knife: +knife || 0, held: null, killed: [], state: "run", free: false,
    // living: so many are left on this road. With each of them the crowd gets a little thinner, but it stays a crowd.
    living, dense: living ? 0.6 + 0.4 * share : 0, hard: road.hard || 0, rnd, foes: [], near: [], things: scatter(road, feel.side, rnd, back), beat: 0, pattern: "", song: [], next: living ? feel.start : Infinity, sure: feel.start - 4, reach: cells(), alive: 0,
    kinds: [...new Set((back ? [...road.groups].reverse() : road.groups).flatMap((g) => g.look))], fast: "sprinter", wild: road.wild || [],
  };
  // Big ones wait for a motorcycle on every road, but only half as much stands in its way that nobody gets over. pace: the part of its speed it has now, off: he lies on the ground.
  // The two special kinds are meant for his feet and for the bicycle.
  if (feel.engine) Object.assign(run, { wild: [], kinds: [...run.kinds.filter((k) => k !== "heavy"), "heavy"], pace: 1, off: null, rammed: 0, thin: rnd() * (feel.thin || 0), things: run.things.filter((o, i, all) => !o.high || (back ? all.length - 1 - i : i) % 2) });
  // feel: how it drives. boost: seconds of fire that are left, cool: until the next ones.
  run.feel = feel;
  // The same fire for the motorcycle, with what hangs on it.
  if (feel.engine && !feel.car) run.trim = { kit: kit || {}, boost: 0, cool: 0 };
  if (feel.car) run.car = { hp: Math.max(1, car?.hp ?? 100), max: 100, kit: car?.kit || {}, boost: 0, cool: 0, row: 0, rowAt: -9 };
  // And from the side they jump on to it, see boarders.js.
  if (feel.car && !tour && living) beginBoard(run, road, feel, road.leaps);
  if (tour) {
    const from = Math.max(0, road.length - feel.speed * TOUR);
    Object.assign(run, { tour: true, from, m: from, living: 0, dense: 0, next: Infinity, wild: [], things: feel.car ? run.things.filter((o) => SOFT.includes(o.k) && o.z > from + 20) : [] });
    stroll(run, road, feel, from);
  }
  if (feel.chase) beginChase(run, road, feel, first);
  ahead(run, road, feel);
  return run;
}
// Lays out what comes next, long before it can be seen, and forgets who is far behind.
function ahead(run, road, feel) {
  while (run.next - run.m < feel.lay) {
    let n = 0;
    for (let i = 0; i < run.near.length; i++) { const f = run.near[i]; if (f.z > run.m - 4) run.near[n++] = f; }
    run.near.length = n;
    run.alive = 0;
    // How many stand on the stretch before the next piece.
    const from = Math.max(run.m, run.next - feel.lay) - 1;
    for (const f of run.near) if (f.state !== "down" && f.z > from) run.alive++;
    lay(run, road, feel);
    room(run);
  }
}

// Is there a gap wide enough that he can still reach? Tells whether a meeting is fair. time: until they meet, foes: where
// they will stand then.
export function fair(x, foes, time, feel = RUN) {
  const free = [[-feel.side, feel.side]];
  for (const f of foes) for (let i = free.length; i--;) { const [a, b] = free[i], l = f.x - feel.touch, r = f.x + feel.touch; if (r <= a || l >= b) continue; free.splice(i, 1, ...[[a, Math.min(b, l)], [Math.max(a, r), b]].filter(([p, q]) => q > p)); }
  const reach = Math.max(0, time - feel.ease / 2) * feel.strafe;
  // The hero is a point here, his width is part of `touch`: a corridor of `room` leaves this much for the point.
  return free.some(([a, b]) => b - a >= feel.room - feel.touch && (x >= a && x <= b ? 0 : Math.min(Math.abs(a - x), Math.abs(b - x))) <= reach);
}

export const say = (run, list, t, f) => list.push({ t, id: f?.id, side: f ? Math.sign(f.x - run.x) || 1 : 0 });
// Whoever hears a shot turns round and comes.
function wake(run, x, z, far, tell) {
  for (const f of run.near) if (["stand", "drift", "lie"].includes(f.do) && f.state !== "down" && Math.hypot(f.x - x, f.z - z) < far) { f.do = f.do === "lie" ? "rise" : "turn"; f.t = 0; f.deaf = false; tell("wake", f); }
}
export function drop(run, f) {
  f.state = "down";
  f.fell = f.z;
  run.killed.push(f.id);
  // That was the last one of this road: from the next time on it is free. This run he plays to its end all the same, and nobody makes way for him.
  if (run.living && run.killed.length * worth(run) >= run.living) run.free = true;
}
// One step of the clock. input: dir -1, 0 or 1, shoot with the id of a zombie, stab while one of them
// holds the hero, heal with what a bandage gives. Returns what happened.
export function stepRun(run, input = {}, dt = RUN.step) {
  if (run.chase) return stepChase(run, input, dt);
  const { dir = 0, shoot = null, armed = 0, stab = false, heal = 0, long = 0, boost = false } = input;
  const out = [], road = ROADS[run.road], feel = run.feel || feelOf(road, run.by), { car } = run, fire = feel.car ? car : run.trim;
  if (run.state !== "run") return out;
  run.t += dt;
  // It has had enough: it rolls out in its own steam, and from there he runs.
  if (run.wreck) {
    run.wreck.t += dt;
    run.pace *= Math.exp(-dt * 2.6);
    run.vx *= Math.exp(-dt * 4);
    run.m = Math.min(road.length - 1, run.m + feel.speed * run.pace * dt);
    if (run.wreck.t >= break8.OUT) { leave(run); run.board = null; alight(run, road, RUN, cells); say(run, out, "alight"); }
    return out;
  }
  if (fire) {
    fire.boost = Math.max(0, fire.boost - dt);
    fire.cool = Math.max(0, fire.cool - dt);
    if (boost && fire.kit.turbo && !fire.cool && !run.off) { fire.boost = break8.FIRE; fire.cool = break8.FIRE + (feel.car ? break8.COOL : FIRE.cool); run.slow = 0; say(run, out, "boost"); }
  }
  const hot = fire?.boost > 0;
  // Who has got hold of him, or thrown him off, has torn the bandage off as well. It is still his: it counts only when it is on.
  if (run.cure && (run.held || run.off || run.hp < run.cure.was)) { run.cure = null; say(run, out, "torn"); }
  if (run.cure) run.cure.was = run.hp;
  // Thrown off: nothing else moves until he has picked it up again, as in a grip.
  if (run.off) {
    if ((run.off.t += dt) < feel.down) return out;
    Object.assign(run, { off: null, mercy: feel.up, pace: 0.2, slow: 0 });
    say(run, out, "mount");
    return out;
  }
  // In his grip nothing else moves.
  if (run.held) { run.loads?.breaks(); gripped(run, out, stab, dt); return out; }
  run.wait -= dt;
  run.mercy -= dt;
  run.balm -= dt;
  run.slow = Math.max(0, run.slow - dt);
  // A bandage takes its time, long seconds: he gets slower, both his hands are busy, and whoever is out there comes nearer.
  if (heal && run.hp < run.max && run.balm <= 0 && !run.cure) { run.cure = { t: 0, long, hp: heal, was: run.hp }; if (long) say(run, out, "cure"); }
  // A shot comes first: then he lets go of it.
  if (run.cure && shoot && armed > 0) run.cure = null;
  if (run.cure && (run.cure.t += dt) >= run.cure.long) { run.hp = Math.min(run.max, run.hp + run.cure.hp); run.balm = RUN.salve; run.cure = null; say(run, out, "heal"); }
  run.gait += ((run.cure && !run.nimble ? RUN.tend : 1) - run.gait) * Math.min(1, dt * 6);
  const tell = (t, f) => say(run, out, t, f);
  // When nothing is left in it, and in a quiet moment, he loads his gun while he runs. A bandage and another gun break that off.
  const { loads } = run;
  run.draws = Math.max(0, (run.draws || 0) - dt);
  if (loads?.step(dt, !run.cure && armed > 0, !run.draws) === "done") say(run, out, "loaded");
  // One accepted shot is one shot less in the gun. A hit is one zombie, and whoever was missed just keeps coming.
  if (shoot && armed > 0 && run.wait <= 1e-9 && (!loads || loads.able)) {
    const f = run.near.find((o) => o.id === shoot);
    if (f && canShoot(run, f)) {
      const luck = run.luck() * 100, hit = !run.aim || (run.calm > 0 && run.t - run.last >= run.calm) || luck < run.aim((f.z - run.m) / feel.appear);
      run.wait = run.rate;
      run.last = run.t;
      run.shots++;
      const hangs = !!f.board, stays = hit && hangs && !shotOff(run, f, run.punch, (q) => drop(run, q));
      if (hit && !hangs) drop(run, f);
      if (run.board) run.wait = Math.max(run.wait, AGAIN);
      if (hit && f.look === "bloater") blast(run, out, f);
      say(run, out, stays ? "hit8" : hit ? "shot" : "miss", f);
      // last: now it is empty.
      if (loads) out.at(-1).last = loads.fired();
      wake(run, f.x, f.z, run.noisy, tell);
    }
  }
  // Sideways he has a weight: a moment until he is at full speed, a moment until he stands again.
  // A car that hardly moves does not get to the side either.
  const most = feel.strafe * (car && feel.car ? Math.min(1, 0.25 + run.pace) : run.quick) * run.smooth, drag = feel.drag || 0.55, want = dir * most * (run.slow > 0 ? drag : run.cure ? RUN.duck : 1), stop = !dir || dir * run.vx < 0, push = (most / (stop ? feel.brake : feel.ease)) * dt, x0 = run.x, m0 = run.m, W = widthAt(road, m0, feel.side);
  run.vx += Math.max(-push, Math.min(push, want - run.vx));
  run.x += run.vx * dt;
  if (feel.engine) run.pace += ((run.slow > 0 && !feel.car ? drag : run.cure && !run.nimble && !feel.car ? RUN.tend : hot ? break8.FAST : run.board ? slowed(run) : 1) - run.pace) * Math.min(1, dt * ((run.slow > 0 || (run.cure && !run.nimble)) && !feel.car ? 6 : feel.gear * (hot ? 2.4 : 1)));
  run.m += feel.speed * run.smooth * (feel.engine ? run.pace : run.slow > 0 ? 0.42 : run.gait) * dt;
  // At the edge something grows or lies that lets nobody through.
  if (Math.abs(run.x) > W) { const s = Math.sign(run.x); run.x = s * W; if (run.vx * s > 0) { if (run.vx * s > 2) say(run, out, "edge"); run.vx = 0; } }
  // For those who jump on to the car: what has happened, to whom, and more about it.
  const more = (t, f, v) => { say(run, out, t, f); Object.assign(out.at(-1), v); };
  if (run.board) scrapes(run, (f) => drop(run, f), more);
  for (const o of run.things) {
    if (o.z + o.d < run.m - 1) continue;
    if (o.z - o.d > run.m + 2) break;
    if (o.hit) continue;
    const dx = run.x - o.x, in0 = o.z - o.d - (feel.car ? feel.nose : 0.3);
    if (Math.abs(dx) > o.w + (feel.car ? 0.86 : 0.28) || run.m < in0 || run.m > o.z + o.d + 0.2) continue;
    if (feel.car) {
      const end = bumped(run, o, dx, in0, m0, feel, (t, n) => more(t, null, { n, thing: o.k, high: !!o.high, side: Math.sign(o.x - run.x) || 1, o }), W);
      if (o.burst && run.board) showered(run, o, (f) => drop(run, f), more);
      if (end) return out;
      continue;
    }
    // To that side of it he goes: the nearer one, or the other one where it stands so close to the edge that nobody fits between the two.
    const by = (Math.sign(dx) || 1) * (Math.abs(o.x + (Math.sign(dx) || 1) * (o.w + 0.29)) > W ? -1 : 1);
    // He came from the side and only brushes past it.
    if (o.high && m0 > in0 + 0.25) { run.x = o.x + by * (o.w + 0.29); run.vx = 0; continue; }
    if (!o.bumped) {
      o.bumped = true;
      // At this speed nobody stops at a tree: it throws him like a big one does.
      // Whoever only catches its edge is pushed aside.
      if (feel.engine && o.high && run.mercy <= 0 && Math.abs(dx) < o.w - 0.05) { fall(run, out, o, feel); run.m = Math.min(run.m, in0); run.x = o.x + (Math.sign(dx) || 1) * (o.w + 0.4); return out; }
      run.slow = feel.stumble;
      if (run.mercy <= 0) { run.hp = Math.max(1, run.hp - Math.max(1, Math.round(feel.knock * (feel.hurt || 1) * (1 - run.armor / 100)))); }
      say(run, out, "trip");
      out.at(-1).thing = o.k;
      out.at(-1).high = !!o.high;
    }
    if (!o.high) { o.hit = true; continue; }
    // Something high has to be passed: he is thrown to the nearer side of it, wherever he wants to go.
    run.m = Math.min(run.m, in0);
    run.x = Math.max(-W, Math.min(W, x0)) + by * 5.2 * dt;
    run.vx = by * 2;
  }
  if (grabs(run, x0, m0)) say(run, out, "pack");
  ahead(run, road, feel);
  run.gang = comers(run);
  for (const f of run.near) {
    if (f.state === "down" || f.state === "past" || (f.board && f.board !== "sign")) continue;
    const away = f.z - run.m, fx = f.x, fz = f.z;
    // Behind him, unless he has run right through him between two pictures.
    if (away < -1.1 && (f.hit || gap(x0 - fx, fz - m0, run.x - fx, away) > f.r)) { f.state = "past"; say(run, out, "past", f); continue; }
    if (f.state === "hidden" && away <= feel.appear) { f.state = "seen"; say(run, out, "seen", f); }
    act(run, f, away, feel, dt, tell);
    if (f.state === "hidden") continue;
    if (away > -1.2 && away < 1.2 && !f.hit && f.state === "grab") f.least = Math.min(f.least, Math.abs(run.x - f.x));
    // The whole stretch of this step counts, so nobody runs through a zombie between two pictures.
    if (!f.hit && gap(x0 - fx, fz - m0, run.x - f.x, f.z - run.m) <= f.r && !(f.do === "rise" && f.t < 0.3)) {
      f.hit = true;
      if (feel.car) { if (plough(run, f, feel, (q) => drop(run, q), (t, n, hard) => { say(run, out, t, f); Object.assign(out.at(-1), { n, hard }); })) return out; continue; }
      if (feel.engine) { if (ram(run, out, f, feel)) return out; continue; }
      if (run.mercy > 0) continue;
      seize(run, out, f);
      return out;
    } else if (!f.hit && !f.close && away < 0 && f.least < f.r + 0.42) { f.close = true; say(run, out, "close", f); }
  }
  // Whoever stands right beside it meets the spikes.
  if (feel.car && car.kit.spikes) for (const f of run.near) if (runOver(run, f, feel)) { drop(run, f); run.rammed++; say(run, out, "spiked", f); }
  if (run.board && stepBoard(run, feel, dt, { drop: (f) => drop(run, f), tell: more, dent: (n, then) => beaten(run, n, (t, v) => (t ? say(run, out, t) : then(v))) })) return out;
  if (run.hp <= 0) { run.state = "lost"; say(run, out, "lost"); }
  else if (run.m >= road.length) { run.m = road.length; run.state = "done"; leave(run); say(run, out, "done"); }
  return out;
}
// One of them has got him. With a knife he is held and can strike, without one it is over at once, however healthy he was.
export function seize(run, out, f) {
  run.vx = 0;
  if (run.knife > 0) { run.held = { id: f.id, t: 0 }; say(run, out, "held", f); } else slain(run, out, f);
}
// As long as he is held: the knife in time and he is free, too late and he is dead. left: so often it still saves him.
export function gripped(run, out, stab, dt) {
  const { id } = run.held, f = run.near.find((o) => o.id === id) || run.foes.find((o) => o.id === id);
  if (stab && run.knife) { run.knife--; run.held = null; run.mercy = RUN.mercy; drop(run, f); say(run, out, "stab", f); out.at(-1).left = run.knife; }
  else if ((run.held.t += dt) >= RUN.hold) { run.held = null; slain(run, out, f); }
}
// Iron health gets up once, with half of what he can have.
function slain(run, out, f) {
  run.hp = 0;
  say(run, out, "caught", f);
  if (run.rise) { run.rise = false; run.hp = Math.round(run.max / 2); run.mercy = RUN.up; say(run, out, "rise"); }
  // taken: who it was. The picture wants to know it to the end.
  else { run.taken = f?.id || ""; run.state = "lost"; say(run, out, "lost"); }
}
// He is off: what it costs, and that he lies there for a while. Armour is made for teeth: against the ground and against his
// own handlebar it helps only half as much. least: so much is left of him in any case, when somebody has done it: what becomes of him then is up to that one.
export function fall(run, out, f, feel, least = 0) {
  const n = Math.max(1, Math.round(feel.fall * (feel.hurt || 1) * (run.soft || 1) * (1 - run.armor / 200)));
  run.hp = Math.max(Math.min(least, run.hp), run.hp - n);
  Object.assign(run, { off: { t: 0, id: f.id }, vx: 0 });
  say(run, out, "thrown", f);
  Object.assign(out.at(-1), { n, thing: f.k });
  // Iron health has got him up again: then nobody holds him down either.
  if (!run.hp && run.rise) { run.rise = false; run.hp = Math.round(run.max / 2); run.off.free = true; say(run, out, "rise"); }
  if (run.hp <= 0) { run.state = "lost"; say(run, out, "lost"); }
}
// He rides into somebody. A small one flies aside and stays there, a big one throws him, unless there is a ram before the wheel or fire
// in the pipes: then he flies as well, high and far. True when he is off.
export function ram(run, out, f, feel) {
  const { kit, boost } = run.trim, huge = f.look === "heavy", hot = boost > 0, big = huge && !kit.ram && !hot, n = run.tour || hot ? 0 : Math.max(1, Math.round((huge ? feel.shove : feel.ram) * (feel.hurt || 1) * (1 - run.armor / 200)));
  f.flung = Math.sign(f.x - run.x) || f.side;
  if (!big) { drop(run, f); run.rammed++; if (huge || hot) Object.assign(f, { over: 0, high: huge ? 1.3 : 0.9, speed: huge ? 1.28 : run.pace }); }
  // Whoever gets up again right now is not thrown twice.
  if (run.mercy > 0) { say(run, out, "ram", f); return false; }
  if (big) { fall(run, out, f, feel, 1); return true; }
  // In the fire nothing shakes him.
  if (!hot) { run.hp = Math.max(0, run.hp - n); run.slow = Math.max(run.slow, huge ? feel.held : 0.22); run.vx -= f.flung * 2.4; }
  say(run, out, "ram", f);
  Object.assign(out.at(-1), { n, big: huge });
  if (!run.hp && run.rise) { run.rise = false; run.hp = Math.round(run.max / 2); say(run, out, "rise"); }
  return false;
}
// He bursts and takes everybody around him along. Too near, and the hero gets his share.
export function blast(run, out, f) {
  say(run, out, "blast", f);
  for (const o of run.near) if (o.state !== "down" && o.state !== "past" && o !== f && Math.hypot(o.x - f.x, o.z - f.z) < WILD.blast) { drop(run, o); say(run, out, "torn", o); }
  if (f.z - run.m > WILD.clear || run.mercy > 0) return;
  bite(run, out, f, WILD.share);
  // It is no shelter: the next one may get him soon.
  run.mercy = 0.35;
}
function bite(run, out, f, part) {
  const n = Math.max(1, Math.round((BITE[f.look] || BITE.walker) * part * (1 - run.armor / 100)));
  run.hp = Math.max(0, run.hp - n);
  // For a moment he is thrown out of his step.
  run.slow = Math.max(run.slow, 0.35);
  say(run, out, "hurt", f);
  out.at(-1).n = n;
  if (!run.hp && run.rise) { run.rise = false; run.hp = Math.round(run.max / 2); say(run, out, "rise"); }
}
// The shortest way of the origin to the straight line between two points.
export function gap(ax, az, bx, bz) {
  const dx = bx - ax, dz = bz - az, l = dx * dx + dz * dz, t = l ? Math.max(0, Math.min(1, -(ax * dx + az * dz) / l)) : 0;
  return Math.hypot(ax + dx * t, az + dz * t);
}
// Out of the car only whoever hangs on it can be shot.
export const canShoot = (run, f) => { const away = f.z - run.m; return run.feel?.car ? f.board === "on" : (f.state === "seen" || f.state === "grab") && away > 0 && away <= feelOf(ROADS[run.road], run.by).range && f.do !== "lurk"; };

// The end of an attempt. Only a run to the far end counts, and it counts once. Everybody he has got is one less, around
// the landmark where he fell or, if nobody is left there, around the next one.
// On two wheels they come one by one, so each one he gets rid of there counts for two: the road gets free in as many rides as ever.
export const worth = (run) => (run.chase ? 2 : 1);
export function finishRun(s, run) {
  const road = ROADS[run.road], p = progressOf(s, road);
  if (p.last?.id === run.id) return p.last;
  if (run.state !== "done") return null;
  const before = isClear(s, road), was = cleared(s, road);
  let n = 0;
  for (const id of run.killed.flatMap((id) => Array(worth(run)).fill(id))) {
    const f = run.foes.find((o) => o.id === id), m = f ? (run.back ? road.length - f.z : f.z) : 0, rest = left(s, road);
    const at = road.groups.map((g, i) => [i, Math.abs(g.at - m)]).filter(([i]) => rest[i]).sort((a, b) => a[1] - b[1])[0];
    if (!at) break;
    p.dead.push(foesOf(road.groups[at[0]]).find((v) => !p.dead.includes(v)));
    n++;
  }
  p.been = true;
  // was and now: how far it was cleared before this run and how far it is cleared after it.
  p.last = { id: run.id, killed: n, left: left(s, road), freed: !before && isClear(s, road), was, now: cleared(s, road) };
  return p.last;
}
