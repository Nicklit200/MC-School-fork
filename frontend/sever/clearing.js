// How far a road is cleared, for his eyes: one line in a bar, the same where he gets ready, on the map and after a run. How many are
// left he is never told. The rule itself: cleared() in roads.js, the look: clearing.css.
import { glyph } from "./icons.js";

export const saying = (n) => (n >= 100 ? "Трасса свободна" : "Трасса зачищена на " + n + "%");
// The colour tells it as well: red as long as hardly anybody has been killed there, green when it is nearly free.
export const shade = (n) => (n < 34 ? "low" : n < 67 ? "mid" : "");
export const bar = (n) => '<p class="cleared' + (n >= 100 ? " free" : "") + '" data-k="' + shade(n) + '"><i style="width:' + n + '%"></i><b>' + (n >= 100 ? glyph("check") : "") + saying(n) + "</b></p>";

// What clears it, in one line. Whoever is killed on a run stays dead only when he himself gets to the far end, see finishRun() in
// roads.js. What kills there: on foot and on the bicycle nothing but shots (the knife frees him once and is gone). The motorcycle and
// the car knock down whoever is small, the big ones only with a ram, and nobody shoots out of the car. on: what he sits on, gun: has
// he one in his hands, spare: is there one he could take, ram: does the car have one. first: he has not been through the fog yet. The
// first way is meant for empty hands, and a pistol lies at its end.
export const how = ({ on = "", gun = false, spare = false, ram = false, first = false }) =>
  on === "grom" ? (ram ? "Давите всех и доезжайте: не вернутся" : "Давите мелких и доезжайте: не вернутся") :
  on === "moto" ? "Сбивайте мелких и доезжайте: не вернутся" :
  gun ? (on ? "Стреляйте и доезжайте: убитые не вернутся" : "Стреляйте и добегите: убитые не вернутся") :
  spare ? "Возьмите огнестрел: зачищают выстрелами" :
  first ? "Зачищают выстрелами. Пока просто бегите" : "Зачищают выстрелами. Соберите самопал";
