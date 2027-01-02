// The yard at home as one of the big places: the house from wings.js on its ground, with the way to it, the drive, the garden and
// the fence. How far everything is stands in the state of the game, see estate.js.
import { farm } from "./farm.js";
import { FIT } from "./fittings.js";
import { SHOP } from "./loomshop.js";
import { YARDS, back, fence, grounds, paintGround } from "./estateground.js";
import { START, plan, roomy, stageOf, stations } from "./estate.js";
import { machine } from "./fittings.js";
import { isBig } from "./halls.js";
import { scenery } from "./models.js";
import { mast, topOfHouse, wings } from "./wings.js";
import { ARRIVE, SHEDS, WINGS } from "./plot.js";
import { nookOf, wallOf } from "./bay.js";
import { WALLS } from "./bikewall.js";
import { leanto } from "./leanto.js";
import { showroom } from "./storeroom.js";

export const homestead = {
  edge: 21.5,
  start: ARRIVE,
  hard: [0, 1],
  paint: [["paving", 0xe0d6c8], ["gravel", 0xd6cabb], ["dirt", 0xb8bcac]],
  turf: 6000,
  tufts: 900,
  herbs: [["grass", 0xe0ecc4, 0.62, 0.42], ["meadow", 0xf4f0dc, 0.66, 0.5], ["hay", 0xe8dcb8, 0.55, 0.45], ["fern", 0xd0e0b8, 0.8, 0.5]],
  litter: 26,
  drift: { n: 18 },
  things: { ...farm.things, ...FIT, ...SHOP, ...YARDS, ...WALLS },
  build(W, paint) {
    const { estate = {}, folk = {}, town, site } = W.state, st = { ...plan(W.state), folk, town: !!town, site: site && { id: site.id, from: estate[site.id] || 0 } }, stage = stageOf(estate);
    paintGround(paint, st, stage);
    // The grass under a new room is dug up on the first day.
    const [x0, z0, x1, z1] = (site && (roomy(site.id, site.to) ? WINGS : SHEDS)[site.id]) || [];
    if (x1) paint.area(2, x0 - 0.7, z0 - 0.7, x1 + 0.7, z1 + 0.7, 0.95);
    // And under the lean-to of his bicycle, as long as there is one, it is trodden down.
    const nook = nookOf(W.state);
    if (nook) paint.area(2, nook[0], nook[1] + 0.2, nook[2] + 0.5, nook[3] - 0.1, 0.95);
    wings(W, st);
    if (nook) leanto(W, wallOf(W.state), nook);
    grounds(W, paint, st, stage);
    // Nobody ever stands before a shut door at home.
    for (const d of W.doors) d.free = true;
  },
};
// One part of the estate as it looks on its level, and nothing else: for its picture in the window, and for the pale shape of
// the next level where it will stand. Draws into a sketch, see places.js.
export function drawPart(W, id, estate, folk = {}) {
  const st = { ...estate, folk }, stage = stageOf(estate), l = st[id], put = (m, x, z, rot = 0) => { m.position.x = x; m.position.z = z; m.rotation.y = rot; W.root.add(m); };
  if (id === "farm") back({ W, b: W.batch, st, stage, put: W.put });
  else if (id === "fence") fence({ W, b: W.batch, st, stage, put: W.put }, true);
  else if (id === "mast") mast(W.batch.at(0, 0), l, topOfHouse(st.house));
  else if (id !== "mine") wings(W, st, [id]);
  // With a good deal in it, as it will look one day.
  if (id === "store") return void W.root.add(showroom(l));
  // What is a thing of its own there: machines, beds, hens, the shaft.
  for (const q of stations({ ruins: [] }, { ...START, [id]: l })) {
    if (q.mod !== id || id === "fence") continue;
    if (isBig(q.t)) put(machine(q.t, q.grade, 3), q.x, q.z, q.rot);
    else if (["field", "coop", "mine", "pot"].includes(q.t)) put(scenery(q.t, q.t === "field" ? { crop: ["cabbage", "corn", "gourd", "potato"][q.i], step: 3 } : 3), q.x, q.z, q.rot);
  }
}
