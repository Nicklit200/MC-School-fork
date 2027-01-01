// How far a road is cleared, for his eyes: one line in a bar, the same where he gets ready, on the map and after a run. How many are
// left he is never told. The rule itself: cleared() in roads.js, the look: clearing.css.
import { glyph } from "./icons.js";

export const saying = (n) => (n >= 100 ? "Дорога свободна" : "Дорога зачищена на " + n + "%");
// The colour tells it as well: red as long as hardly anybody has been killed there, green when it is nearly free.
export const shade = (n) => (n < 34 ? "low" : n < 67 ? "mid" : "");
export const bar = (n) => '<p class="cleared' + (n >= 100 ? " free" : "") + '" data-k="' + shade(n) + '"><i style="width:' + n + '%"></i><b>' + (n >= 100 ? glyph("check") : "") + saying(n) + "</b></p>";

// The same on the card of a place, where it is all there is to say: one big number over its bar.
export const big = (n) => '<p class="road' + (n >= 100 ? " free" : "") + '" data-k="' + shade(n) + '"><span>' + (n >= 100 ? "Дорога свободна" : "Дорога зачищена на ") + "</span>" + (n >= 100 ? glyph("check") : "<b>" + n + "%</b>") + '<i><u style="width:' + n + '%"></u></i></p>';
