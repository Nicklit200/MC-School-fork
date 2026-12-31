// The yard at home as one of the big places: the house from wings.js on its ground, with the way to it, the drive, the garden and
// the fence. How far everything is stands in the state of the game, see estate.js.
import { farm } from "./farm.js";
import { wings } from "./wings.js";
import { ARRIVE } from "./plot.js";

const P = Math.PI;
export const homestead = {
  edge: 21.5,
  start: ARRIVE,
  hard: [0, 1],
  paint: [["paving", 0xe0d6c8], ["gravel", 0xc8b8a4], ["dirt", 0xc0a88c]],
  turf: 6000,
  tufts: 900,
  herbs: [["grass", 0xe0ecc4, 0.62, 0.42], ["meadow", 0xf4f0dc, 0.66, 0.5], ["hay", 0xe8dcb8, 0.55, 0.45], ["fern", 0xd0e0b8, 0.8, 0.5]],
  litter: 26,
  drift: { n: 18 },
  things: { ...farm.things },
  build(W, paint) {
    const st = W.state.estate || {};
    paint.road(0, [[0.5, 18], [0.5, -1.6]], 1.9, 0.1);
    paint.area(0, -9.6, -1.6, 11, 5.4, 1);
    paint.area(1, 12.2, 4, 17.2, 18.6, 1);
    wings(W, st);
    void P;
  },
};
