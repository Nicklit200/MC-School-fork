// What the window of the garage shows besides its recipes: the bigger box of the bicycle, the motorcycle with its five parts
// and where each of them is found, and the pickup of the third level as a promise. And the page of the old airfield.
import { BUILDS, FOLK, FROM, ITEMS, TRUNK } from "./data.js";
import { built, count, levelOf, missing } from "./inventory.js";
import { lives } from "./people.js";
import { glyph } from "./icons.js";
import { airway, canTrunk, hasTrunk, trunkNo } from "./bay.js";
import { ROADS } from "./roads.js";
import { petrol } from "./cycle.js";

// The cards that are neither a building nor a recipe: first the box, and at the very end the promise.
export const EXTRA = ["trunk", "pickup"];
// The five things that make a motorcycle of it. The rest is material like everywhere.
export const FIVE = ["frame", "block", "gastank", "tyre", "battery"];
const PICKUP = "Пикап";
const card = (k, name, on, { ready, done, lock }, art) => '<button data-op="recipe:' + k + '" class="card' + (on ? " on" : "") + (ready || done ? " ready" : "") + '">' + art(k) + "<span>" + name + "</span>" + (ready || done ? "<em>" + glyph("check") + "</em>" : "") + (lock ? "<u>" + glyph("lock") + "<b>" + lock + "</b></u>" : "") + "</button>";
// before: the cards of everything else that is made here.
export const cards = (s, recipe, art, before) => card("trunk", TRUNK.name, recipe === "trunk", { ready: canTrunk(s), done: hasTrunk(s) }, art) + before + card("pickup", PICKUP, recipe === "pickup", { lock: 3 }, art);
// How many of them he can make now, for the number on top.
export const ready = (s) => +canTrunk(s);

// tools: what panel.js lends: art, btn, mats.
// part: the one of the five parts he wants to know more about.
export function plan(s, recipe, { art, btn, mats, answer, part }) {
  if (recipe === "pickup") return '<section class="plan make pickup"><div class="blue">' + art("pickup") + "<h2>Уровень 3: пикап</h2><small>откроется позже</small></div><p>Старый пикап во дворе ещё можно поднять. Нужна схема, а её части остались на старом аэродроме.</p>" +
    '<ul class="needs"><li>' + glyph("lock") + "Части схемы: на старом аэродроме</li><li" + (levelOf(s, "garage") > 1 ? ' class="ok"' : "") + ">" + glyph(levelOf(s, "garage") > 1 ? "check" : "lock") + "Гараж 2 уровня</li></ul></section>";
  if (recipe === "trunk") {
    const no = trunkNo(s), done = hasTrunk(s);
    return '<section class="plan make"><div class="blue">' + art("trunk") + "<h2>" + TRUNK.name + "</h2><small>" + (answer || "мест: " + TRUNK.cells + " вместо " + BUILDS.bike.cells) + "</small></div><p>" + TRUNK.note + "</p>" + mats(TRUNK.cost) + (no && !done ? '<p class="warn">' + no + ".</p>" : "") + "<footer>" + btn("trunk", done ? "Уже на велосипеде" : "Собрать", "gold wide", !canTrunk(s)) + "</footer></section>";
  }
  // The motorcycle: a tile for each of its five parts, and under the one that is still missing where it lies.
  const { cost, name, note, cells } = BUILDS.moto, done = !!built(s, "moto"), short = missing(s, cost), home = lives(s, "mechanic"), lvl = levelOf(s, "garage") > 1, next = FIVE.includes(part) ? part : FIVE.find((k) => count(s, k) < cost[k]);
  const tile = (k) => { const own = count(s, k), need = cost[k], ok = done || own >= need; return '<button data-op="part:' + k + '" class="' + (ok ? "" : "short") + (k === next && !done ? " next" : "") + '" aria-label="' + ITEMS[k].name + ": " + own + " из " + need + '">' + art(k) + "<b>" + (ok ? glyph("check") : own + " / " + need) + "</b></button>"; };
  const why = done ? "" : !home ? "Нужен " + FOLK.mechanic.job + ". Ищите живых людей: кто-то из них это умеет." : !lvl ? "Сначала улучшите гараж до 2 уровня." : "";
  const rest = Object.fromEntries(Object.entries(cost).filter(([k]) => !FIVE.includes(k)));
  return '<section class="plan make moto"><div class="blue">' + art("moto") + "<h2>" + name + "</h2><small>" + (answer || "мест: " + cells) + '</small></div><div class="tiles">' + FIVE.map(tile).join("") + "</div>" +
    (done ? "<p>" + note + "</p>" : next ? '<p class="where"><b>' + ITEMS[next].name + ":</b> " + (count(s, next) >= cost[next] ? "уже на складе" : FROM[next]) + "</p>" : "") + (done ? "" : mats(rest)) + (why ? '<p class="warn">' + why + "</p>" : "") + "<footer>" + btn("make", done ? "Стоит в гараже" : "Собрать", "gold wide", done || !!short.length || !home || !lvl || !!s.zone || !!s.wave) + "</footer></section>";
}

// A place that only the motorcycle reaches, as long as it is closed: why, and what is there of what it takes.
export function beyond(s, z, place, why, foot) {
  const list = [...airway(s), [petrol(s) > 0 || s.cycle?.tank === 1, "Канистра бензина на дорогу"]];
  return '<section class="plan"><small class="risk' + place + '">' + z.risk + "</small><h1>" + z.name + "</h1><p>" + z.info + '.</p><p class="trail">' + glyph("lock") + why + '</p><ul class="needs">' + list.map(([ok, text]) => '<li class="' + (ok ? "ok" : "") + '">' + glyph(ok ? "check" : "next") + text + "</li>").join("") + "</ul>" + foot + "</section>";
}

// The old airfield: what it takes to get there, with ticks for what is there already.
export function airfield(s) {
  const list = airway(s), all = list.every(([ok]) => ok);
  return '<section class="plan"><small>Далеко</small><h1>' + ROADS.air.name + '</h1><p class="trail">' + glyph(all ? "check" : "lock") + (all ? "Всё для дороги есть" : "Нужен мотоцикл") + "</p><p>Пешком туда не дойти: дорога длинная, и бродят по ней большие стаи.</p>" +
    '<ul class="needs">' + list.map(([ok, text]) => '<li class="' + (ok ? "ok" : "") + '">' + glyph(ok ? "check" : "next") + text + "</li>").join("") + '</ul><p class="note">Дорога откроется в следующем обновлении.</p></section>';
}
