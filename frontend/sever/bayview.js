// What the window of the garage shows besides its recipes: the bigger box of the bicycle, the motorcycle with its nodes and where what
// is missing is found, and «Гром», see gromview.js.
import { BUILDS, FROM, ITEMS, TRUNK, ZONES } from "./data.js";
import { built } from "./inventory.js";
import { glyph } from "./icons.js";
import { airway, canTrunk, hasTrunk, trunkNo } from "./bay.js";
import { able, one, plan as car } from "./gromview.js";
import { farOf, filled, petrol } from "./cycle.js";
import { dead, runs } from "./grom.js";
import { homed } from "./carbay.js";
import { firstLock } from "./roads.js";
import * as rig from "./rig.js";
import * as ride from "./motoview.js";

// The cards that are neither a building nor a recipe: first the box, and at the very end the car.
export const EXTRA = ["trunk", ...ride.RECIPES, "grom"];
const card = (k, name, on, { ready, done, lock }, art) => '<button data-op="recipe:' + k + '" class="card' + (on ? " on" : "") + (ready || done ? " ready" : "") + '">' + art(k) + "<span>" + name + "</span>" + (ready || done ? "<em>" + glyph("check") + "</em>" : "") + (lock ? "<u>" + glyph("lock") + "<b>" + lock + "</b></u>" : "") + "</button>";
// before: the cards of everything else that is made here.
export const cards = (s, recipe, art, before) => card("trunk", TRUNK.name, recipe === "trunk", { ready: canTrunk(s), done: hasTrunk(s) }, art) + before.replace(/<button data-op="recipe:moto".*?<\/button>/, (c) => c + ride.cards(s, recipe, art)) + one(s, recipe, art);
// How many of them he can make now, for the number on top.
export const ready = (s) => +canTrunk(s) + ride.able(s) + able(s);

// tools: what panel.js lends: art, btn, mats.
// part: the node or the thing he wants to know more about.
export function plan(s, recipe, { art, btn, mats, answer = "", part, pin }) {
  if (recipe === "grom") return car(s, recipe, { art, btn, mats, part, pin });
  if (recipe === "trunk") {
    const no = trunkNo(s), done = hasTrunk(s);
    return '<section class="plan make"><div class="blue">' + art("trunk") + "<h2>" + TRUNK.name + "</h2><small>" + (answer || "мест: " + TRUNK.cells + " вместо " + BUILDS.bike.cells) + "</small></div><p>" + TRUNK.note + "</p>" + (done ? "" : mats(TRUNK.cost)) + (no && !done ? '<p class="warn">' + no + ".</p>" : "") + "<footer>" + btn("trunk", done ? "Уже на велосипеде" : "Собрать", "gold wide", !canTrunk(s)) + "</footer></section>";
  }
  if (ride.RECIPES.includes(recipe)) return ride.plan(s, recipe, { art, btn, part, pin });
  return recipe === "moto" && rig.whole(s, recipe) ? ride.whole(s) : kit(s, recipe, { art, btn, part, pin });
}
// The nodes of motorcycle or car: a tile for each with how far it is, and in one line what the one he has touched still lacks and where that
// is found. op: what a tap on a tile is called, see panel.js.
export function nodes(s, k, { art, part, op }) {
  const all = rig.order(s, k), id = all.includes(part) && !rig.isIn(s, k, part) ? part : rig.aim(s, k), [lack] = id ? rig.lacks(s, k, id) : [], going = rig.ready(s, k);
  const tile = (v) => { const ok = rig.isIn(s, k, v), u = rig.percent(s, k, v); return '<button data-op="' + op + v + '" class="' + (ok ? "in" : going.includes(v) ? "here" : "short") + (v === id ? " next" : "") + '" aria-label="' + rig.nameOf(k, v) + ": " + u + '%">' + art("node-" + k + "-" + v) + "<b>" + (ok ? glyph("check") : u + "%") + "</b></button>"; };
  return '<div class="tiles nodes">' + all.map(tile).join("") + "</div>" + (id ? '<p class="where"><b>' + rig.nameOf(k, id) + ".</b> " + (lack ? rig.whence(k, lack[0]) : "Всё для этого узла есть") + "</p>" : "");
}
// Bicycle and motorcycle: what it takes, what is on already with a tick, under the thing he has touched where it lies, and the button
// that opens it, see rigview.js. part: the thing he wants to know more about.
export function kit(s, k, { art, btn, part, pin }) {
  if (rig.noded(k)) {
    const { name, note, cells } = BUILDS[k], done = rig.whole(s, k);
    return '<section class="plan make moto rig"><div class="blue">' + art(k) + "<h2>" + name + "</h2><small>" + (done ? "мест: " + cells : "готово: " + rig.progress(s, k)) + "</small>" + (done ? "" : pin(k)) + "</div>" + (done ? "<p>" + note + "</p>" : nodes(s, k, { art, part, op: "part:" })) + "<footer>" + btn("rig:" + k, done ? "Уже собран" : "Собирать", "gold wide", done || !rig.opens(s, k)) + "</footer></section>";
  }
  const { name, note, cells } = BUILDS[k], done = rig.whole(s, k), all = rig.list(k), next = done ? null : all.includes(part) ? part : rig.missing(s, k)[0]?.[0] || rig.ready(s, k)[0] || all.find((p) => rig.on(s, k, p) < rig.needs(k)[p]);
  const tile = (p) => { const n = rig.on(s, k, p), need = rig.needs(k)[p], own = rig.have(s, k, p), ok = n >= need; return '<button data-op="part:' + p + '" class="' + (ok ? "in" : own + n < need ? "short" : "") + (p === next ? " next" : "") + '" aria-label="' + ITEMS[p].name + ": " + (n + own) + " из " + need + '">' + art(p) + "<b>" + (ok ? glyph("check") : n + own + " / " + need) + "</b></button>"; };
  const where = next && (rig.on(s, k, next) >= rig.needs(k)[next] ? "уже стоит" : rig.have(s, k, next) + rig.on(s, k, next) >= rig.needs(k)[next] ? "лежит дома" : FROM[next] || rig.whence(k, next).split(": ")[1]);
  return '<section class="plan make moto rig"><div class="blue">' + art(k) + "<h2>" + name + "</h2><small>" + (done ? "мест: " + cells : "на месте: " + rig.progress(s, k)) + "</small>" + (done ? "" : pin(k)) + "</div>" + (done ? "<p>" + note + "</p>" : '<div class="tiles">' + all.map(tile).join("") + '</div><p class="where"><b>' + ITEMS[next].name + ":</b> " + where + "</p>") +
    "<footer>" + btn("rig:" + k, done ? "Уже собран" : "Собирать", "gold wide", done || !rig.opens(s, k)) + "</footer></section>";
}

// A place that only the motorcycle reaches, as long as it is closed: why, and what is there of what it takes.
export function beyond(s, z, place, why, foot) {
  // What only the car reaches: how it is built up is told in its own room, see gromview.js.
  const list = farOf(place) > 2 ? [[!!homed(s), "«Гром» в гараже"], [runs(s) && !dead(s), runs(s) ? "«Гром» на ходу" : "«Гром» собран на " + rig.percent(s, "grom") + "%"], [filled(s), "Две канистры бензина на дорогу"]] : [...airway(s), [petrol(s) > 0 || s.cycle?.tank === 1, "Канистра бензина на дорогу"]];
  // The way there has to be free as well: which piece of it comes first.
  const lock = firstLock(s, place);
  list.push([!lock, lock ? "Расчистите дорогу: " + ZONES[lock.to].name : "Дорога туда свободна"]);
  return '<section class="plan"><small class="risk' + place + '">' + z.risk + "</small><h1>" + z.name + "</h1><p>" + z.info + '.</p><p class="trail">' + glyph("lock") + why + '</p><ul class="needs">' + list.map(([ok, text]) => '<li class="' + (ok ? "ok" : "") + '">' + glyph(ok ? "check" : "next") + text + "</li>").join("") + "</ul>" + foot + "</section>";
}
