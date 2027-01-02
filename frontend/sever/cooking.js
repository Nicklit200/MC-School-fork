// Which dish is cooked how: one long deed for handiwork.js. His kitchen is the same for all of them, what he does there is told by the dish, and in the end it stands on his table.
//
// How a dish is written: dishes/NAME.js holds its rules without a picture, and "ready" as soon as he can cook it himself, see dishes.js. dishes/NAMElook.js holds cook(K, o): it builds all that
// the dish needs, before he sees any of it, and returns { view, own, plate, g, high, copies, comes, log, now }:
// - view: where he looks first, one of K.view or K.look(...). spoon: it is eaten with a spoon. r: how wide the plate or bowl is, edge: how high its rim.
// - *own(): what he does himself, until it is off the fire. Returns how well he has done it: 1, 0, or down to -1, as yieldOf() in labor.js wants it. Right after that all of it is his.
// - *plate(): on to the plate or into the bowl, before his eyes. g: that plate with everything on it, one group with its foot at the origin.
// - copies(list, put), comes(list): the rest of his order on the table: list: { at, turn, u, bad, gold }, u goes from 0 to 1 as it comes. high: so high over g it steams.
// K: kitchen.js, o: what crafts.js tells: talk: he is still told what to do, first: his first one ever, deft, brief, nth.
import { kitchen } from "./kitchen.js";
import * as broth from "./dishes/brothlook.js";
import * as omelet from "./dishes/omeletlook.js";
import * as pie from "./dishes/pielook.js";
import * as porridge from "./dishes/porridgelook.js";
import * as ragout from "./dishes/ragoutlook.js";
import * as skewer from "./dishes/skewerlook.js";
import * as soup from "./dishes/souplook.js";

const LOOKS = { skewer, broth, ragout, porridge, pie, omelet, soup };
export function cooking(k, o) {
  const K = kitchen(k, o), dish = LOOKS[o.k].cook(K, o), t0 = k.clock();
  // Everything that will be seen is made ready now: nothing has to be compiled while he cooks.
  k.g.R?.compile?.(k.scene, k.cam);
  k.cook = { K, dish, phase: "own", ...dish.now };
  return {
    // The first times he sees where he is, before he bends over it.
    weight: 1, view: () => (o.talk ? K.view.come : dish.view),
    *own() {
      k.stand(dish.view.p, dish.view.at, o.talk ? 3 : 5);
      const skill = yield* dish.own(), sec = +(k.clock() - t0).toFixed(1);
      k.log = [{ all: o.all, k: o.k, skill, sec, ...dish.log?.() }];
      // All of it is his before it is shown: he may leave at any moment from now on.
      const r = o.rest(skill);
      k.cook.phase = "plate"; k.want = null; k.swap = false; k.mark(null);
      yield* dish.plate();
      k.cook.phase = "table";
      yield* K.serve(dish, r, skill);
      k.log[0].whole = +(k.clock() - t0).toFixed(1);
    },
  };
}
