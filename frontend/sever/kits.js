// Everything he makes with his own hands at the table, besides the weapons: for each recipe where he makes it, which parts lie
// there and in which order they go together, what he does with them in between, and the last touch. Nothing but data and small
// drawings, so the rules can read it without a picture. The table: tabletop.js, the movements: gestures.js, the brush: gunparts.js.
import { KIT as tools } from "./kits/tools.js";
import { KIT as soft } from "./kits/soft.js";
import { KIT as iron } from "./kits/iron.js";
import { KIT as wear } from "./kits/wear.js";
import { KIT as meals } from "./kits/meals.js";
import { KIT as machines } from "./kits/machines.js";

export const KITS = { ...tools, ...soft, ...iron, ...wear, ...meals, ...machines };
export const isKit = (k) => Object.hasOwn(KITS, k);
