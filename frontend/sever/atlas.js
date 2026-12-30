// The district around the old house, as it lies on the map: in rings. Around the house there is wood on all sides, with old mines in
// it: his feet are enough for that. Then comes what a bicycle gets to, then what only a motorcycle gets to, and at the edge
// what he needs a car for. Only numbers and names, no picture: that is in mapview.js.
import { ZONES } from "./data.js";

// Metres on the map, seen from the house: x to the right, z down. Every ring is so far out. by: what gets him there.
export const RINGS = [{ by: "foot", r: 15 }, { by: "cycle", r: 31 }, { by: "moto", r: 50 }, { by: "car", r: 70 }];
// The wood and the mines are not one place but many: every point of the map leads into another one, and on every trip it is a
// different one again, see wild.js. zone: the kind of place, id: which of them.
export const SPOTS = [
  { id: "pine1", zone: 1, name: "Северный бор", at: [-3, -14] },
  { id: "pine2", zone: 1, name: "Западный бор", at: [-15, 1] },
  { id: "pine3", zone: 1, name: "Южный бор", at: [2, 14] },
  { id: "mine1", zone: 2, name: "Ржавый карьер", at: [13, -8] },
  { id: "mine2", zone: 2, name: "Старый рудник", at: [14, 8] },
  { id: "oak1", zone: 9, name: "Дубовый лес", at: [-27, -15] },
  { id: "oak2", zone: 9, name: "Волчий лес", at: [-10, 29] },
  { id: "deep1", zone: 10, name: "Глубокий рудник", at: [29, -12] },
  { id: "black1", zone: 11, name: "Чёрный лес", at: [-46, 20] },
  { id: "black2", zone: 11, name: "Гиблый лес", at: [22, 45] },
];
// The places there is only one of.
export const SITES = { 0: [0, 0], 3: [-5, -31], 4: [-41, -29], 5: [40, 30], 7: [47, -19], 6: [-22, 62], 8: [66, 22] };
export const isWild = (zone) => SPOTS.some((p) => p.zone === zone);
export const spotsOf = (zone) => SPOTS.filter((p) => p.zone === zone);
export const spotOf = (id) => SPOTS.find((p) => p.id === id) || null;
// Everything that stands on the map: [{ key, zone, name, at, spot }]. key: what a tap on it says.
export const PINS = [
  ...Object.entries(SITES).map(([i, at]) => ({ key: i, zone: +i, name: ZONES[i].name, at, spot: null })),
  ...SPOTS.map((p) => ({ key: p.zone + ":" + p.id, zone: p.zone, name: p.name, at: p.at, spot: p.id })),
];
