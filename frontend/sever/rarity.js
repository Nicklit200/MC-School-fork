// How rare a thing is, in five steps: how far from home it comes from, and how much it can do. It decides the colour in which he sees
// it everywhere, and how long it takes to make it by hand: ordinary things are done in a moment, the rare ones are a small work.
import { ITEMS } from "./data.js";

const STEPS = {
  1: "log birchlog plank stone iron coal fiber rope cloth hide nails berry meat roast apple corn gourd potato cabbage egg can crackers soda water bandage axe pick knife spear bat zipgun cap jacket jeans boots gasket rubber spoke wire bulb fuse lever",
  2: "oaklog maplelog birchplank oakplank mapleplank copper copperbar ingot sulfur lead powder plastic tape bolts foregrip stew choco jam honey skewer broth porridge soup omelet med crowbar machete nailbat armyknife fork pack hood cloak softpants wraps hose bearing belt filter plug jet float valve cog",
  3: "steel spring tube receiver plate disc kevlar motor battery fuel wheel chain bikeframe bikebar bikeseat pedals carrier ragout pie kit silencer longbarrel pistol crossbow wrench helmet vest pads berets goggles leather chaps highboots bigpack bluecard piston seeds",
  4: "titan titanbar armorplate beam section cararmor chip laser bigmag engine frame gastank tyre block bigwheel radiator pump gearbox gold redcard shotgun rifle smg chainsaw cutter sledge titanpick visor flightjacket armor mask platevest greaves ironboots nightglass armypack",
  5: "minigun carbine sabre v8 plan plan2 plan3 dural airradio gem gnome flamingo owl titanarmor suit nvhelmet platecarrier tacpants assault",
};
const RARE = Object.fromEntries(Object.entries(STEPS).flatMap(([n, l]) => l.split(" ").map((k) => [k, +n])));
export const GRADE = [null, "Обычное", "Необычное", "Редкое", "Эпическое", "Легендарное"];
export const rareOf = (k) => RARE[k] || 1;
export const RARITY = RARE;
// Small things he makes by the dozen are ready soonest. Seconds of a hand that knows how, from sitting down to "ready".
const LONG = [0, 6.5, 10, 16, 24, 32];
export const longOf = (k) => (rareOf(k) === 1 && !ITEMS[k].slot ? 4.5 : LONG[rareOf(k)]);
// Its word in its colour, for the page of a thing, and the class that brings the colour, see rarity.css.
export const gradeOf = (k) => (ITEMS[k] ? "r" + rareOf(k) : "");
export const gradeTag = (k) => (ITEMS[k] ? '<em class="rare ' + gradeOf(k) + '">' + GRADE[rareOf(k)] + "</em>" : "");
