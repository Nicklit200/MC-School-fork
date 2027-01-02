// What he cooks himself at his stove. Every dish has its rules in dishes/NAME.js, without a picture, and is cooked by hand as soon as that file says it is ready; until then it cooks on the fire
// by itself as it did before there was a kitchen. How a dish looks and what his hands do with it: cooking.js.
import * as broth from "./dishes/broth.js";
import * as omelet from "./dishes/omelet.js";
import * as pie from "./dishes/pie.js";
import * as porridge from "./dishes/porridge.js";
import * as ragout from "./dishes/ragout.js";
import * as skewer from "./dishes/skewer.js";
import * as soup from "./dishes/soup.js";

export const RULES = { skewer, broth, ragout, porridge, pie, omelet, soup };
export const cooked = (k) => !!(Object.hasOwn(RULES, k) && RULES[k].ready);
