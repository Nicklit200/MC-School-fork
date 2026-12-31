// The pages of the motorcycle in the window of the garage, as soon as it stands: how it is, and what can be hung on it, each with its
// picture, its price in tiles and where the rest of it is to be had. Like those of the car, see gromview.js. The rules: outfit.js.
import { ITEMS } from "./data.js";
import { count } from "./inventory.js";
import { glyph } from "./icons.js";
import { petrol } from "./cycle.js";
import { KIT, KITS, canHang, cells, hangNo, hung, lacks, many, mine, whence } from "./outfit.js";

const PRE = "moto-", of = (recipe) => (typeof recipe === "string" && recipe.startsWith(PRE) ? recipe.slice(PRE.length) : "");
export const RECIPES = KITS.map((k) => PRE + k);
const tick = "<em>" + glyph("check") + "</em>";
// The cards: they stand right behind the one of the motorcycle, and only when it stands itself.
export const cards = (s, recipe, art) => (!mine(s) ? "" : KITS.map((k) => '<button data-op="recipe:' + PRE + k + '" class="card' + (recipe === PRE + k ? " on" : "") + (hung(s, k) || canHang(s, k) ? " ready" : "") + '">' + art(PRE + k) + "<span>" + KIT[k].name + "</span>" + (hung(s, k) ? tick : "") + "</button>").join(""));
export const able = (s) => (mine(s) ? KITS.filter((k) => canHang(s, k)).length : 0);

// It stands there large and turns under his finger, see turntable.js. k: the thing that hangs on it as well, though it is only a wish yet.
const turns = (k) => '<i class="art turns" data-look="' + k + '"></i>';
// What it can do by now, and what it still could.
export function whole(s) {
  const cans = petrol(s), q = s.cycle || {}, tank = q.tank === 1 || q.tank === 2, line = (icon, name, v, low) => '<li class="' + (low ? "low" : "") + '">' + glyph(icon) + "<span>" + name + "</span><b>" + v + "</b></li>";
  return '<section class="plan make moto grom runs"><div class="blue">' + turns("") + "<h2>Мотоцикл</h2><small>на ходу</small></div>" +
    '<ul class="facts">' + line("fuel", "Бензин на поездку", tank ? "бак полон" : cans + " / 1", !tank && !cans) + line("pack", "Сумки", cells(s) + " мест") + line("gears", "Улучшения", many(s) + " из " + KITS.length) + "</ul>" + "</section>";
}
// One of them. part: the thing of its price he wants to know more about.
export function plan(s, recipe, { art, btn, part, pin }) {
  const k = of(recipe), q = KIT[k], on = hung(s, k), why = hangNo(s, k), all = Object.keys(q.cost), next = all.includes(part) ? part : lacks(s, k) || all[0], own = count(s, next), need = q.cost[next];
  const tile = (p) => { const n = count(s, p), ok = n >= q.cost[p]; return '<button data-op="part:' + p + '" class="' + (ok ? "in" : "short") + (p === next ? " next" : "") + '" aria-label="' + ITEMS[p].name + ": " + n + " из " + q.cost[p] + '">' + art(p) + "<b>" + (ok ? glyph("check") + q.cost[p] : n + " / " + q.cost[p]) + "</b></button>"; };
  return '<section class="plan make moto grom hang"><div class="blue">' + turns(k) + "<h2>" + q.name + "</h2><small>" + q.gives + "</small>" + (on ? "" : pin(recipe)) + "</div><p>" + q.note + "</p>" +
    (on ? "" : '<div class="tiles six">' + all.map(tile).join("") + "</div>" + (canHang(s, k) && next !== part ? "" : '<p class="where"><b>' + ITEMS[next].name + ":</b> " + (own >= need ? "хватает" : whence(next)) + "</p>")) + (why && !on ? '<p class="warn">' + why + ".</p>" : "") +
    "<footer>" + btn("moto:" + k, on ? "Стоит на мотоцикле" : "Поставить", "gold wide", !canHang(s, k)) + "</footer></section>";
}
