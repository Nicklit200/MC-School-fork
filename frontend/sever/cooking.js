// Which dish is cooked how: one long deed for handiwork.js. His kitchen is the same for all of them, what he does there is told by the dish, and in the end it stands on his table.
//
// ---------- how a dish is written ----------
// Two files of its own and a test, nothing else has to be touched:
// - dishes/NAME.js: its rules, without a picture: ready (true as soon as he can cook it himself, until then it cooks on the fire as before, see dishes.js), begin({ soft, brief, dice }), what happens in
//   one picture, and worth(q): how well he has done it: 1 without a mistake, 0 with a small one, and below that down to -1, as yieldOf() in labor.js wants it. soft: his first one: nothing costs him
//   anything. brief: this part of the time it takes a trained hand, from 1 down to about a third: more speed and fewer pieces, never less time to see what happens.
// - dishes/NAMElook.js: cook(K, o): builds all the dish needs before he sees any of it, and returns
//     view: where he looks first, one of K.view or K.look(...). now: what tests want to look at, log(): numbers about what he has done.
//     *own(): what he does himself, until it is off the fire: every yield is a picture and gives the seconds since the last one. Returns worth(q). Right after that all of the order is his.
//     *plate(): on to the plate or into the bowl, before his eyes. g: that plate with everything on it, one group with its foot at the origin. r: how wide it is, edge: how high its rim, spoon: it is
//     eaten with one, high: so high over g it steams.
//     *last(): a pinch of green falls on it as it stands on his table. copies(list), comes(list): the rest of his order there: list: { at, turn, u, bad, gold }, u goes from 0 to 1 as it comes:
//     K.crowd() does both.
// - src/racer/severNAME.test.ts: its rules, and inTheGame("NAME", { ... }) from severCook.ts: everything that holds for all of them.
// K: his kitchen, see what kitchen() in kitchen.js returns. o: what crafts.js tells: all: so many were ordered, first: his first one ever, talk: he is still told what to do (K.say() keeps to that),
// deft, nth: how well his hands know it, brief, dice. What he wants to do next is written into k.want, for the small hand that shows it and for the robots of the tests.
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
  K.lays(dish);
  // Everything that will be seen is made ready now: nothing has to be compiled while he cooks.
  k.g.R?.compile?.(k.scene, k.cam);
  k.cook = { K, dish, phase: "own", ...dish.now };
  return {
    // The first times he sees where he is, before he bends over it.
    weight: 1, view: () => (o.talk ? K.view.come : dish.view),
    *own() {
      k.stand(dish.view.p, dish.view.at, o.talk ? 3 : 5);
      // A palm that touches the glass does not take the pan out of his hand.
      k.swap = "both";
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
