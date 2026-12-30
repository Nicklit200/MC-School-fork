// What the window of the car shows: the six parts it needs to run, each with its picture and with the place where it lies, and
// once it runs how whole it is, what can be hung on it, and its colours. And for the map: what each of his vehicles can do.
// Only words and pictures, the rules are in grom.js and cycle.js.
import { BUILDS, ITEMS } from "./data.js";
import { built, count } from "./inventory.js";
import { glyph } from "./icons.js";
import { CANS, CELLS, KIT, KITS, NEED, PAINTS, PARTS, PLATE, TIN, bars, barred, canKit, canPaint, cells, chore, dead, done, fitNo, have, hung, hurt, isOn, kitNo, mendNo, paintNo, priceOf, ready, runs } from "./grom.js";
import { hallOf, homed } from "./carbay.js";
import { FLEET, RANGE, farOf, filled, fuelled, owns, petrol, steed } from "./cycle.js";

const NAME = "«Гром»";
// The cards on the left: first the car, then whatever can be hung on it, then the paint.
export const RECIPES = ["grom", ...KITS, "paint"];
const card = (k, art, name, on, mark, cls = "") => '<button data-op="recipe:' + k + '" class="card' + (on ? " on" : "") + cls + '">' + art + "<span>" + name + "</span>" + mark + "</button>", tick = "<em>" + glyph("check") + "</em>", lock = "<u>" + glyph("lock") + "</u>";
const swatch = (p) => '<i class="tin" style="background:linear-gradient(90deg,#' + p.hex.toString(16).padStart(6, "0") + " 30%," + p.ink + " 30% 44%,#" + p.hex.toString(16).padStart(6, "0") + " 44% 56%," + p.ink + " 56% 70%,#" + p.hex.toString(16).padStart(6, "0") + ' 70%)"></i>';
// The car alone: also a card in the window of the garage.
export const one = (s, recipe, art) => { const n = done(s), go = !!chore(s).k; return card("grom", art("grom"), NAME, recipe === "grom", runs(s) ? (hurt(s) ? "" : tick) : "<em>" + n + "/6</em>", go || runs(s) ? " ready" : ""); };
export const cards = (s, recipe, art) => one(s, recipe, art) + KITS.map((k) => card(k, art("kit-" + k), KIT[k].name, recipe === k, hung(s, k) ? tick : kitNo(s, k) ? lock : "", hung(s, k) || canKit(s, k) ? " ready" : "")).join("") + card("paint", '<i class="art tins">' + PAINTS.map(swatch).join("") + "</i>", "Покраска", recipe === "paint", runs(s) ? "" : lock, runs(s) ? " ready" : "");
// How many things can be done to it now, for the number on top.
export const able = (s) => PARTS.filter((k) => !fitNo(s, k)).length + KITS.filter((k) => canKit(s, k)).length + (hurt(s) && !mendNo(s) ? 1 : 0);

const short = (t) => (t[0].toLowerCase() + t.slice(1)).replace("грома", "Грома");
// The six parts: a tile for each. part: the one he wants to know more about.
function repair(s, { art, btn, part }) {
  const n = done(s), next = PARTS.includes(part) && !isOn(s, part) ? part : PARTS.find((k) => !fitNo(s, k)) || PARTS.find((k) => ready(s, k)) || PARTS.find((k) => !isOn(s, k)), why = fitNo(s, next), away = !ready(s, next), room = barred(s);
  const tile = (k) => { const ok = isOn(s, k), here = ready(s, k); return '<button data-op="grom:see:' + k + '" class="' + (ok ? "in" : here ? "here" : "short") + (k === next ? " next" : "") + '" aria-label="' + ITEMS[k].name + (ok ? ": стоит" : here ? ": можно ставить" : ": " + have(s, k) + " из " + NEED[k]) + '">' + art(k) + "<b>" + (ok ? glyph("check") : here ? "есть" : NEED[k] > 1 ? have(s, k) + " / " + NEED[k] : glyph("search")) + "</b></button>"; };
  return '<section class="plan make grom"><div class="blue">' + art("grom") + "<h2>" + NAME + "</h2><small>" + (homed(s) ? n + " из 6 деталей на месте" : hallOf(s) ? "закатите его в автобокс" : "ржавеет во дворе") + '</small></div><div class="tiles six">' + PARTS.map(tile).join("") + "</div>" +
    '<p class="where"><b>' + ITEMS[next].name + ":</b> " + (away ? why.split(": ").slice(1).join(": ") || why : next === "v8" && /схема/.test(why) ? short(why) : room ? "лежит дома" : "лежит дома, можно ставить") + "</p>" + (room ? '<p class="warn">' + room + ".</p>" : "") +
    "<footer>" + btn("grom:fit:" + next, "Поставить", "gold wide", !!why) + "</footer></section>";
}
// It runs: how whole it is and what a trip takes.
function whole(s, { art, btn, mats }) {
  const { hp } = s.grom, n = bars(s), own = count(s, "steel"), use = Math.min(n, own), cans = petrol(s), line = (icon, name, v, low) => '<li class="' + (low ? "low" : "") + '">' + glyph(icon) + "<span>" + name + "</span><b>" + v + "</b></li>";
  return '<section class="plan make grom runs"><div class="blue">' + art("grom") + "<h2>" + NAME + "</h2><small>" + (dead(s) ? "разбит, без ремонта не поедет" : "на ходу") + '</small></div><div class="hold"><i class="line"><i style="width:' + hp + '%"></i></i><b>' + hp + " / 100</b></div>" +
    '<ul class="facts">' + line("fuel", "Бензин на поездку", (s.grom.tank === 1 ? "бак полон" : cans + " / " + CANS), s.grom.tank !== 1 && cans < CANS) + line("pack", "Багажник", cells(s) + " мест") + (n ? "" : line("gears", "Обвес", KITS.filter((k) => hung(s, k)).length + " из " + KITS.length)) + "</ul>" +
    (n ? mats({ steel: n }) : '<p class="note">Мелкие зомби отлетают сами. Громилы, деревья и камни мнут железо, чинят его сталью.</p>') +
    "<footer>" + btn("grom:mend", n ? (own && own < n ? "Починить, пока на " + (hp + use * PLATE) : "Починить") : "Цел и готов", "gold wide", !!mendNo(s)) + "</footer></section>";
}
function kit(s, k, { art, btn, mats }) {
  const q = KIT[k], on = hung(s, k), why = kitNo(s, k), plan = /^Нужна схема/.test(why);
  return '<section class="plan make grom kit"><div class="blue">' + art("with-" + k) + "<h2>" + q.name + "</h2><small>" + q.gives + "</small></div><p>" + q.note + "</p>" + (plan ? '<p class="where">' + why.replace(/^(Нужна схема, часть \d из 3)\. /, "<b>$1:</b> ") + (k === "plates" && s.town ? ". Или закажите готовую броню в кузнице" : "") + "</p>" : "") + mats(priceOf(s, k)) + (why && !on && !plan ? '<p class="warn">' + why + ".</p>" : "") + "<footer>" + btn("grom:kit:" + k, on ? "Стоит на «Громе»" : "Поставить", "gold wide", !canKit(s, k)) + "</footer></section>";
}
function colours(s, { art, btn, mats, part }) {
  const now = s.grom.paint, i = PAINTS[part] ? +part : now, why = paintNo(s, i);
  return '<section class="plan make grom paint"><div class="blue">' + art(i === now ? "grom" : "tone-" + i) + "<h2>Покраска</h2><small>сейчас: " + PAINTS[now].name.toLowerCase() + '</small></div><div class="tiles tones">' + PAINTS.map((p, j) => '<button data-op="grom:see:' + j + '" class="' + (j === i ? "next" : "") + '" aria-label="' + p.name + '">' + swatch(p) + "<b>" + p.name + "</b></button>").join("") + "</div>" + mats(TIN) + (why && i !== now ? '<p class="warn">' + why + ".</p>" : "") + "<footer>" + btn("grom:paint:" + i, i === now ? "Уже в этом цвете" : "Покрасить", "gold wide", !canPaint(s, i)) + "</footer></section>";
}
// tools: what panel.js lends: art, btn, mats, part.
export const plan = (s, recipe, tools) => (recipe === "paint" ? colours(s, tools) : KIT[recipe] ? kit(s, recipe, tools) : runs(s) ? whole(s, tools) : repair(s, tools));

// ---------- on the map ----------
// What each of his vehicles can do, and which of them get to this place. The one he would take is lit.
const NAMES = { bike: "Велосипед", moto: "Мотоцикл", grom: NAME }, RIDE = { bike: [(s) => built(s, "bike")?.store?.length || BUILDS.bike.cells, 0], moto: [() => BUILDS.moto.cells, 1], grom: [(s) => Math.max(CELLS, cells(s)), CANS] };
// fog: is there a ride through it on the way? Where the road is free nothing is taken from the tank.
export function fleet(s, place, fog = true) {
  const far = farOf(place), now = s.zone ? "" : steed(s, place);
  if (!far) return "";
  return '<ul class="fleet">' + [...FLEET].reverse().map((k) => {
    const [room, need] = RIDE[k], own = owns(s, k), near = RANGE[k] < far, dry = own && !near && !s.zone && (k === "moto" ? fog && !fuelled(s) : k === "grom" ? dead(s) || (fog && !filled(s)) : false);
    const word = near ? "не доедет" : !own ? "ещё нет" : k === "grom" && dead(s) ? "разбит" : dry ? "пустой бак" : fog && need ? "бензин: " + need : "без бензина";
    return '<li class="' + (near || !own ? "off" : dry ? "dry" : "") + (k === now ? " on" : "") + '" aria-label="' + NAMES[k] + ", мест: " + room(s) + ", " + word + '"><b>' + glyph(k === "grom" ? "car" : k) + room(s) + glyph("pack") + "</b>" + word + "</li>";
  }).join("") + "</ul>";
}
// The three buttons in the window before an outing: whatever he has that gets there.
export function stable(s, goal, dist, fog) {
  if (s.zone || !farOf(goal)) return null;
  const list = [...FLEET].reverse().filter((k) => RANGE[k] >= farOf(goal) && owns(s, k));
  if (list.length < 2) return null;
  const n = petrol(s), cans = (v) => v + (v % 10 === 1 && v % 100 !== 11 ? " канистра" : v % 10 > 1 && v % 10 < 5 && (v % 100 < 10 || v % 100 > 20) ? " канистры" : " канистр");
  return list.map((k) => ({ k, name: NAMES[k], on: steed(s, goal) === k, off: k === "moto" ? fog && !fuelled(s) : k === "grom" ? dead(s) || (fog && !filled(s)) : false, what: k === "bike" ? (fog ? dist : "без бензина") : !fog && !(k === "grom" && dead(s)) ? "без бензина" : k === "moto" ? (s.cycle.tank === 1 ? "бак полон" + (n ? ", ещё " + n : "") : n ? cans(n) : "нет бензина") : dead(s) ? "разбит" : s.grom.tank === 1 ? "бак полон" : n < CANS ? "нужно " + CANS + " канистры" : Math.round(s.grom.hp) + " из 100" }));
}
