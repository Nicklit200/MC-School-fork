// What the window of the garage shows besides its recipes: the bigger box of the bicycle, the motorcycle with its five parts
// and where each of them is found, and «Гром», see gromview.js. And the page of the old airfield.
import { BUILDS, FROM, ITEMS, TRUNK } from "./data.js";
import { built } from "./inventory.js";
import { glyph } from "./icons.js";
import { airway, canTrunk, hasTrunk, trunkNo } from "./bay.js";
import { ROADS } from "./roads.js";
import { able, one, plan as car } from "./gromview.js";
import { farOf, filled, petrol } from "./cycle.js";
import { PARTS, dead, done as fitted, runs } from "./grom.js";
import { homed } from "./carbay.js";
import * as rig from "./rig.js";

// The cards that are neither a building nor a recipe: first the box, and at the very end the car.
export const EXTRA = ["trunk", "grom"];
const card = (k, name, on, { ready, done, lock }, art) => '<button data-op="recipe:' + k + '" class="card' + (on ? " on" : "") + (ready || done ? " ready" : "") + '">' + art(k) + "<span>" + name + "</span>" + (ready || done ? "<em>" + glyph("check") + "</em>" : "") + (lock ? "<u>" + glyph("lock") + "<b>" + lock + "</b></u>" : "") + "</button>";
// before: the cards of everything else that is made here.
export const cards = (s, recipe, art, before) => card("trunk", TRUNK.name, recipe === "trunk", { ready: canTrunk(s), done: hasTrunk(s) }, art) + before + one(s, recipe, art);
// How many of them he can make now, for the number on top.
export const ready = (s) => +canTrunk(s) + able(s);

// tools: what panel.js lends: art, btn, mats.
// part: the one of the five parts he wants to know more about.
export function plan(s, recipe, { art, btn, mats, answer = "", part, pin }) {
  if (recipe === "grom") return car(s, recipe, { art, btn, mats, part, pin });
  if (recipe === "trunk") {
    const no = trunkNo(s), done = hasTrunk(s);
    return '<section class="plan make"><div class="blue">' + art("trunk") + "<h2>" + TRUNK.name + "</h2><small>" + (answer || "мест: " + TRUNK.cells + " вместо " + BUILDS.bike.cells) + "</small></div><p>" + TRUNK.note + "</p>" + (done ? "" : mats(TRUNK.cost)) + (no && !done ? '<p class="warn">' + no + ".</p>" : "") + "<footer>" + btn("trunk", done ? "Уже на велосипеде" : "Собрать", "gold wide", !canTrunk(s)) + "</footer></section>";
  }
  return kit(s, recipe, { art, btn, part, pin });
}
// Bicycle and motorcycle: a tile for each thing it takes, what is on already with a tick, under the one he has touched where it
// lies, and the button that opens it, see rigview.js. part: the thing he wants to know more about.
export function kit(s, k, { art, btn, part, pin }) {
  const { name, note, cells } = BUILDS[k], done = rig.whole(s, k), all = rig.list(k), next = done ? null : all.includes(part) ? part : rig.missing(s, k)[0]?.[0] || rig.ready(s, k)[0] || all.find((p) => rig.on(s, k, p) < rig.needs(k)[p]);
  const tile = (p) => { const n = rig.on(s, k, p), need = rig.needs(k)[p], own = rig.have(s, k, p), ok = n >= need; return '<button data-op="part:' + p + '" class="' + (ok ? "in" : own + n < need ? "short" : "") + (p === next ? " next" : "") + '" aria-label="' + ITEMS[p].name + ": " + (n + own) + " из " + need + '">' + art(p) + "<b>" + (ok ? glyph("check") : n + own + " / " + need) + "</b></button>"; };
  const where = next && (rig.on(s, k, next) >= rig.needs(k)[next] ? "уже стоит" : rig.have(s, k, next) + rig.on(s, k, next) >= rig.needs(k)[next] ? "лежит дома" : FROM[next] || rig.whence(k, next).split(": ")[1]);
  return '<section class="plan make moto rig"><div class="blue">' + art(k) + "<h2>" + name + "</h2><small>" + (done ? "мест: " + cells : "на месте: " + rig.progress(s, k)) + "</small>" + (done ? "" : pin(k)) + "</div>" + (done ? "<p>" + note + "</p>" : '<div class="tiles">' + all.map(tile).join("") + '</div><p class="where"><b>' + ITEMS[next].name + ":</b> " + where + "</p>") +
    "<footer>" + btn("rig:" + k, done ? "Уже собран" : "Собирать", "gold wide", done || !rig.opens(s, k)) + "</footer></section>";
}

// A place that only the motorcycle reaches, as long as it is closed: why, and what is there of what it takes.
export function beyond(s, z, place, why, foot) {
  // What only the car reaches: how it is built up is told in its own room, see gromview.js.
  const list = farOf(place) > 2 ? [[!!homed(s), "«Гром» в гараже"], [runs(s) && !dead(s), runs(s) ? "«Гром» на ходу" : "Детали «Грома»: " + fitted(s) + " из " + PARTS.length], [filled(s), "Две канистры бензина на дорогу"]] : [...airway(s), [petrol(s) > 0 || s.cycle?.tank === 1, "Канистра бензина на дорогу"]];
  return '<section class="plan"><small class="risk' + place + '">' + z.risk + "</small><h1>" + z.name + "</h1><p>" + z.info + '.</p><p class="trail">' + glyph("lock") + why + '</p><ul class="needs">' + list.map(([ok, text]) => '<li class="' + (ok ? "ok" : "") + '">' + glyph(ok ? "check" : "next") + text + "</li>").join("") + "</ul>" + foot + "</section>";
}

// The old airfield: what it takes to get there, with ticks for what is there already.
export function airfield(s) {
  const list = airway(s), all = list.every(([ok]) => ok);
  return '<section class="plan"><small>Далеко</small><h1>' + ROADS.air.name + '</h1><p class="trail">' + glyph(all ? "check" : "lock") + (all ? "Всё для дороги есть" : "Нужен мотоцикл") + "</p><p>Пешком туда не дойти: дорога длинная, и бродят по ней большие стаи.</p>" +
    '<ul class="needs">' + list.map(([ok, text]) => '<li class="' + (ok ? "ok" : "") + '">' + glyph(ok ? "check" : "next") + text + "</li>").join("") + '</ul><p class="note">Эта дорога откроется позже.</p></section>';
}
