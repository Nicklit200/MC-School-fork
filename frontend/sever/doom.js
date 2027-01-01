// He has died out there: the card he sees then. The same for the run and for the maps: what has happened, what he has lost in
// pictures, what he still has, and one way on. The rule itself: afterDeath() in inventory.js, who falls and what is behind the card:
// game.js and runner.js, the look: doom.css.
import { ITEMS } from "./data.js";
import { WORTH } from "./market.js";
import { num } from "./guns.js";

// What nobody trades is what he misses most: the parts of his bicycle, his motorcycle and his car.
const RARE = 90, worth = ([k, n]) => (WORTH[k] ?? RARE) * n;
// Two rows of pictures. What finds no room in them is a number in the last place.
export const PLACES = 16;
export function shown(lost, places = PLACES) {
  const all = [...lost].sort((a, b) => worth(b) - worth(a) || b[1] - a[1]), n = all.length > places ? places - 1 : all.length;
  return { list: all.slice(0, n), more: all.length - n };
}
const LINE = "Оружие в руках и одежда при вас";
// How he has got home, and why what was in his backpack has not.
export const BROUGHT = "Неизвестный принёс вас домой", LEFT = "Рюкзак он не забрал";
// why: one short line. lost: [thing, how many]. more: something else he has to know, or nothing.
export function card({ why, lost, more = "", art }) {
  const { list, more: rest } = shown(lost);
  return '<p class="why">' + why + "</p>" + (list.length
    ? '<h2>' + LEFT + '</h2><ul class="gone">' + list.map(([k, n]) => '<li role="img" aria-label="' + ITEMS[k].name + (n > 1 ? ", " + n : "") + '">' + art(k) + (n > 1 ? "<b>" + n + "</b>" : "") + "</li>").join("") + (rest ? '<li class="rest">и ещё <b>' + rest + "</b></li>" : "") + "</ul>"
    : '<h2 class="none">Рюкзак был пуст</h2>') + "<small>" + LINE + (more && ". " + more) + "</small>";
}
// What has got him in the fog, and how far it still was. left: metres, home: was he on his way back. crash: he has not been bitten, he
// has ridden into something.
export const fogged = ({ left, home, crash }) => (crash ? "Вы разбились" : "Вас повалили") + " в тумане, до " + (home ? "дома" : "цели") + " остава" + (left % 10 === 1 && left % 100 !== 11 ? "лся " : "лось ") + num(left, "метр", "метра", "метров");
