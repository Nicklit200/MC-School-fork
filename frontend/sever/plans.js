// The window of the board with the plans: the house as it stands and as it could be, what that is good for, who has to be
// there for it, and what it takes. When it is built: what it gives now.
import { FOLK, HEARTY, LEVELS, STURDY } from "./data.js";
import { canRaise, isFort, maxHp, missing, nextLevel, sumOf } from "./inventory.js";
import { SOURCES, everyOf } from "./income.js";
import { wider } from "./stock.js";
import { num } from "./guns.js";
import { glyph } from "./icons.js";
import { guest, lines, met } from "./people.js";

const MORE = Math.round((STURDY - 1) * 100), MASTER = LEVELS.house[0].who, img = (url, cls = "") => '<i class="' + cls + '" style="background-image:url(' + url + ')"></i>';
const minutes = (sec) => { const n = Math.max(1, Math.ceil(sec / 60)); return n + " " + (n % 10 === 1 && n % 100 !== 11 ? "минуту" : n % 10 > 1 && n % 10 < 5 && (n % 100 < 10 || n % 100 > 20) ? "минуты" : "минут"); };
const bottles = (n) => num(n, "бутылка", "бутылки", "бутылок");

// Why nothing can be built just now, or nothing.
export const hindered = (s) => (s.wave ? "Сначала отбейте атаку" : s.zone ? "Вернитесь домой: строить можно только там" : "");
// So many bottles the pump keeps ready at home: the rule itself knows only when it is enough.
export const KEEPS = Array.from({ length: 50 }, (_, i) => i + 1).find((n) => SOURCES.pump.full?.({ chest: [{ k: "water", n }] })) || 0;
// How much water lies on the shelves, whether that is enough, how much waits for a place there, and when the next one comes.
export function water(s) {
  const { most, full } = SOURCES.pump, every = everyOf(s, "pump"), q = s.income.pump || { t: s.time, wait: 0 }, past = s.time - q.t, part = (past % every) / every;
  return { home: sumOf(s.chest, "water"), enough: !!full?.(s), wait: Math.min(most, q.wait + Math.floor(past / every)), part, next: every * (1 - part) };
}
// What the button with the hand says about the board and the pump, or nothing.
export const said = (s, o) => (o?.t === "board" ? "Доска с планами" + (!hindered(s) && canRaise(s, s.home) ? ": можно построить крепкий дом" : " дома") : o?.t === "well" && s.home.grade ? "Напиться у насоса" : "");
export function plans(s, { art, btn, mats, views }) {
  const next = nextLevel(s.home), who = next && FOLK[next.who], here = next && !!s.folk[next.who] && !guest(s, next.who), every = everyOf(s, "pump");
  const paper = (inner, cls = "") => '<div class="sheet ' + cls + '">' + inner + "</div>", house = (grade, text) => "<figure>" + img(views.house(grade, s.mended)) + "<figcaption>" + text + "</figcaption></figure>";
  const boon = (pic, title, text) => "<li>" + pic + "<p><b>" + title + "</b>" + text + "</p></li>";
  const boons = '<ul class="boons">' + boon(art("med"), "+" + HEARTY + " здоровья", "дома и в пути") + boon(art("gate"), "+" + MORE + "% к стенам", "и к воротам") + boon(art("pump"), "Своя вода", KEEPS ? "до " + KEEPS + " бутылок" : "бутылка за " + Math.round(every / 60) + " мин") + "</ul>";
  const left = (pictures) => '<section class="draft"><header>' + glyph("home") + "<h2>Доска с планами</h2></header>" + pictures + boons + "</section>";
  const twin = () => paper(house(0, "Сейчас") + '<svg class="turns" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M3 9h10V4l8 8-8 8v-5H3Z"/></svg>' + house(1, "После"));
  if (!next && !s.home.grade) return left(twin()) + '<section class="plan house"><h1>Крепкий дом</h1><p>Чертёж готов, а строить пока некому.</p></section>';
  if (!next) {
    const { home, enough, wait, part, next: rest } = water(s), forts = s.built.filter(isFort).length, full = !enough && wait > 0;
    const row = (pic, name, value, more = "") => '<li>' + pic + "<p><b>" + name + "</b>" + more + "</p><em>" + value + "</em></li>";
    return left(paper(house(1, "Ваш дом"), "one")) + '<section class="plan house done"><h1>Крепкий дом</h1><div class="who ok">' + img(views.face(MASTER), "face") + "<p><b>" + FOLK[MASTER].name + "</b>«Стены не скрипят, вода сама идёт. Давно я так не спал»</p></div><h3>Что дом даёт сейчас</h3><ul class=\"gives\">" +
      row(art("med"), "Ваше здоровье", maxHp(s), "<span>дом добавил " + HEARTY + "</span>") +
      row(art("gate"), "Стены и ворота", "+" + MORE + "%", "<span>" + (forts ? "стоят на базе: " + forts : "пока не построены") + "</span>") +
      row(art("pump"), "Вода на складе", home, "<span>" + (enough ? "запас полон" : full ? "ждёт места: " + bottles(wait) : "следующая через " + minutes(rest)) + "</span>") + "</ul>" +
      '<i class="line drip' + (full ? " full" : "") + '"><i style="width:' + Math.round(100 * (enough || full ? 1 : part)) + '%"></i></i>' + (full ? '<p class="note bad">На складе нет места. ' + wider(s) + ", и вода придёт сама.</p>" : '<p class="note">Насос сам приносит бутылку за ' + minutes(every) + (KEEPS ? ", пока на складе их меньше " + KEEPS : "") + ". Пить у насоса можно всегда.</p>") + "</section>";
  }
  // Nobody knows who it is that calls for help: it may be the one he needs. Whoever has said his name is known, and so is his
  // trade; only guests of an older game and somebody who was led out by them have not said it yet.
  const shut = hindered(s), short = missing(s, next.cost).length, known = !here && met(s, next.who), unknown = Object.keys(s.folk).some((k) => guest(s, k) && !met(s, k)), dark = s.follow && !s.follow.met, call = !here && !(known && s.folk[next.who]) && !unknown && !s.follow && !shut && lines(s).find((e) => e.id === "find" && (!known || s.cast[e.spot] === next.who));
  const man = '<div class="who' + (here ? " ok" : known ? " seen" : "") + '">' + img(views.face(next.who), "face") + "<p><b>" + (here || known ? who.name + ", " + who.job : "Нужен " + who.job) + "</b>" + (here ? "Живёт у вас и готов строить" : known ? (s.follow ? "Идёт с вами домой. Осталось пробиться" : s.folk[next.who] ? "Уже у вас. Поставьте ему палатку" : "Ждёт у своей двери. Позовите его") : dark ? "С вами идёт кто-то живой. Может быть, это он" : unknown ? "У вас гость, ему негде спать. Может быть, это он" : call ? "Кто-то зовёт на помощь. Может быть, это он" : "Ищите выживших: один из них умеет строить") + "</p>" + glyph(here ? "check" : "lock") + "</div>";
  const why = shut || (!here ? "" : short ? "Не хватает материалов" : "");
  return left(twin()) + '<section class="plan house"><h1>Крепкий дом</h1>' + man + mats(next.cost) + (why ? '<p class="why">' + why + "</p>" : "") +
    "<footer>" + (call ? btn("seek:" + call.line, "Показать дорогу", "gold wide") : btn("strengthen", "Построить", "gold wide", !!shut || !here || !canRaise(s, s.home))) + "</footer></section>";
}
