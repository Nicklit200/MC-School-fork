// The district around the old house, as it lies on the map: in rings. Around the house there is wood on all sides, with old mines in
// it: his feet are enough for that. Then comes what a bicycle gets to, then what only a motorcycle gets to, and at the edge
// what he needs a car for. Only numbers and names, no picture: that is in mapland.js and mapview.js.
import { ZONES } from "./data.js";

// Metres on the map, seen from the house: x to the right, z down. Every ring is so far out. by: what gets him there. edge: where
// the next one begins, there is a line on the ground.
export const RINGS = [{ by: "foot", r: 15, edge: 22.5 }, { by: "cycle", r: 31, edge: 40.5 }, { by: "moto", r: 50, edge: 59 }, { by: "car", r: 70, edge: 84 }];
// The wood and the mines are not one place but many: every point of the map leads into another one, and on every trip it is a
// different one again, see wild.js. zone: the kind of place, id: which of them.
export const SPOTS = [
  { id: "pine1", zone: 1, name: "Северный бор", at: [-3, -15] },
  { id: "pine2", zone: 1, name: "Западный бор", at: [-16, 1] },
  { id: "pine3", zone: 1, name: "Южный бор", at: [1.2, 15.4] },
  { id: "mine1", zone: 2, name: "Ржавый карьер", at: [14.4, -8.8] },
  { id: "mine2", zone: 2, name: "Старый рудник", at: [14.8, 8.4] },
  { id: "oak1", zone: 9, name: "Дубовый лес", at: [-27, -15] },
  { id: "oak2", zone: 9, name: "Волчий лес", at: [-11, 29] },
  { id: "deep1", zone: 10, name: "Глубокий рудник", at: [29.5, -11] },
  { id: "black1", zone: 11, name: "Чёрный лес", at: [-46, 20] },
  { id: "black2", zone: 11, name: "Гиблый лес", at: [21, 45] },
];
// The places there is only one of. The farm lies where the road to the trading city begins.
export const SITES = { 0: [0, 0], 3: [-5, -31], 4: [40, 30], 5: [-41, -29], 7: [47, -19], 6: [-22, 62], 8: [66, 22] };
// It can be seen from afar, but nobody gets there yet.
export const AIRFIELD = [57, 52];
export const isWild = (zone) => SPOTS.some((p) => p.zone === zone);
export const spotsOf = (zone) => SPOTS.filter((p) => p.zone === zone);
export const spotOf = (id) => SPOTS.find((p) => p.id === id) || null;
// Everything that stands on the map: [{ key, zone, name, at, spot }]. key: what a tap on it says.
export const PINS = [
  ...Object.entries(SITES).map(([i, at]) => ({ key: i, zone: +i, name: ZONES[i].name, at, spot: null })),
  ...SPOTS.map((p) => ({ key: p.zone + ":" + p.id, zone: p.zone, name: p.name, at: p.at, spot: p.id })),
];
// How far each of them is from the house.
export const awayOf = ([x, z]) => Math.hypot(x, z);

// ---------- the ways ----------
// One for every pin, along the points it goes through. road: which of the roads of roads.js it is: the three woods near the house
// have the same one, so what he has cleared counts for all of them.
export const WAYS = [
  { road: "bor", key: "1:pine1", path: [[-0.4, -4.6], [-1.6, -8.6], [-2.9, -12.4]] },
  { road: "bor", key: "1:pine2", path: [[-4.8, 0.4], [-9, 1.9], [-13.2, 1.4]] },
  { road: "bor", key: "1:pine3", path: [[0.8, 4.8], [2.3, 8.8], [1.5, 12.7]] },
  { road: "quarry", key: "2:mine1", path: [[4.6, -2.4], [7.8, -3.5], [10.8, -6.2]] },
  { road: "quarry", key: "2:mine2", path: [[4.6, 2.2], [8, 3.2], [11.3, 6]] },
  { road: "depot", key: "3", path: [[-3.5, -18], [-6.6, -21.4], [-5.4, -25.4]] },
  { road: "oak", key: "9:oak1", path: [[-4.4, -2.2], [-11.4, -7.2], [-18.6, -10], [-23.8, -13.6]] },
  { road: "oak", key: "9:oak2", path: [[-2.6, 4.4], [-7.4, 12], [-7, 20], [-10.2, 25.6]] },
  { road: "deep", key: "10:deep1", path: [[5, -0.4], [12, -1.4], [18.4, -3.4], [22, -7.2], [25.4, -9.6]] },
  { road: "farm", key: "4", path: [[3.6, 3.6], [7.4, 11.6], [14, 17.6], [24, 20], [33.6, 25.6]] },
  { road: "town", key: "5", path: [[-3, -4], [-8.6, -13.6], [-18, -22.6], [-27, -27.4], [-33.4, -28.4]] },
  { road: "black", key: "11:black1", path: [[-4.4, 2], [-13, 8.6], [-26, 14.4], [-37, 16.6], [-42, 18.6]] },
  { road: "black", key: "11:black2", path: [[1.8, 4.8], [6.6, 16], [11, 27], [16, 36], [19.4, 41.2]] },
  { road: "bunker", key: "7", path: [[16, -12.4], [19.6, -17.2], [29, -22], [38.6, -19.6], [43.4, -15.4]] },
  { road: "hospital", key: "6", path: [[-1, 4.8], [-2.4, 18], [-2.6, 34], [-9, 48], [-16.6, 56]] },
  { road: "city", key: "8", path: [[45.8, 28], [51, 23.4], [56, 21.6], [59.4, 22]] },
  { road: "air", key: "far", path: [[42, 35.4], [45.6, 41], [50, 45.6]] },
];
