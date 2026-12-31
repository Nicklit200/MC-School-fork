// Bicycle, motorcycle and car are no recipes: at home there is a stand for each of them, and he puts it together himself, part by
// part. What belongs to each of them, what is on already, what he can put on right now, and where the rest is to be had.
// Rules and words without a screen, so that tests can cover them. The large picture: rigview.js, the stand in the yard:
// rigstand.js. The car keeps its own book, s.grom.on, see grom.js.
import { BUILDS, FROM, ITEMS, RECIPES, STEPS } from "./data.js";
import { built } from "./inventory.js";
import { FRAME, NEAR, awaits, bike, lack, lists, moto, owed, own, seeks } from "./cycle.js";
import { NEED, PARTS, fit, fitNo, isOn, runs } from "./grom.js";
import { arrange } from "./stock.js";

// ---------- what belongs to it ----------
// first: nothing holds without it. at: what has to stand at home before there is a stand for it. rare: what he has to find.
export const RIG = {
  bike: { first: "bikeframe", at: "bench", name: "Велосипед", make: "Собирать велосипед", rare: ["bikeframe", "wheel", "chain", "bikebar", "bikeseat"] },
  moto: { first: "frame", at: "garage", name: "Мотоцикл", make: "Собирать мотоцикл", rare: ["frame", "tyre", "block", "gastank", "battery"] },
  grom: { first: "", at: "carbay", name: "«Гром»", make: "Собирать «Гром»", get rare() { return PARTS; } },
};
export const KINDS = Object.keys(RIG);
export const has = (k) => Object.hasOwn(RIG, k);
// The things in the order in which they lie in the tray, and how many of each it takes.
export const needs = (k) => (k === "grom" ? NEED : BUILDS[k].cost);
export const list = (k) => Object.keys(needs(k));

// ---------- how far it is ----------
// It stands there and drives: then nothing of this is of any interest any more.
export const whole = (s, k) => (k === "grom" ? runs(s) : !!(k === "moto" ? moto(s) : bike(s)));
// So many of a thing are on it.
export const on = (s, k, p) => (whole(s, k) ? needs(k)[p] : k === "grom" ? (isOn(s, p) ? NEED[p] : 0) : Math.min(needs(k)[p] || 0, Math.max(0, Math.floor(+s.rig?.[k]?.[p]) || 0)));
// What has still to be put on, as a price.
export const rest = (s, k) => Object.fromEntries(list(k).map((p) => [p, needs(k)[p] - on(s, k, p)]).filter(([, n]) => n > 0));
// What he has neither on it nor anywhere at home or with him: [[thing, how many], ...]. For the recipe he has pinned to his screen.
export const missing = (s, k) => Object.entries(rest(s, k)).map(([p, n]) => [p, n - own(s, p)]).filter(([, n]) => n > 0);
// So many kinds of things are on it completely, and so many there are.
export const done = (s, k) => list(k).filter((p) => on(s, k, p) >= needs(k)[p]).length;
export const all = (k) => list(k).length;
export const full = (s, k) => done(s, k) === all(k);
export const progress = (s, k) => done(s, k) + " из " + all(k);
// Is there a stand for it at home? The car needs none, it stands in its room or where he has pushed it.
export const stands = (s, k) => k !== "grom" && !whole(s, k) && !!built(s, RIG[k].at);
// Can he put something on it at all: is there a stand, or is it the car, which is always there?
export const opens = (s, k) => has(k) && !s.zone && !s.wave && (k === "grom" ? !whole(s, k) : stands(s, k));

// ---------- he puts something on ----------
// What needs something else as well: the last two turns of tape go around the grips, so the handlebar has to be there.
const AFTER = { bike: { tape: [0, 0, 0, 0, 0, 0, 0, 0, "bikebar", "bikebar"] } };
// So many of it lie at home or in his backpack. Of the wheels of the car he needs all four at once.
export const have = (s, k, p) => Math.min(needs(k)[p] - on(s, k, p), own(s, p));
// Why it cannot go on now, in a few words, or nothing.
export function no(s, k, p) {
  if (on(s, k, p) >= needs(k)[p]) return "Уже стоит";
  if (s.zone) return "Собирать можно только дома";
  if (s.wave) return "Сначала отбейте атаку";
  if (k === "grom") { const why = fitNo(s, p); return !why ? "" : own(s, p) < NEED[p] ? whence(k, p) : SHORT.find(([word]) => why.includes(word))?.[1] || why; }
  const { first } = RIG[k];
  if (p !== first && !on(s, k, first)) return own(s, first) ? "Сначала рама" : "Сначала рама: " + LIES[first];
  const after = AFTER[k]?.[p]?.[on(s, k, p)];
  const late = k === "bike" && owed(s).find((w) => w.got === p);
  return !own(s, p) ? (late ? awaits(p, late.zone) : whence(k, p)) : after && !on(s, k, after) ? "Сначала " + WORD[after].toLowerCase() : "";
}
// What he can put on right now, what makes the greatest difference first.
export const ready = (s, k) => (whole(s, k) ? [] : list(k).filter((p) => !no(s, k, p)));
// Takes it from wherever it lies. The shelves first, as everywhere at home.
function pull(s, p, n) {
  for (const l of [s.chest, ...lists(s).filter((v) => v !== s.chest)]) for (let i = l.length; i-- && n; ) if (l[i]?.k === p) { const c = Math.min(n, l[i].n); n -= c; if (!(l[i].n -= c)) l[i] = null; }
}
// One more of it is on. Returns which one it was, from 1 on, or 0 when it cannot go on.
export function put(s, k, p) {
  if (no(s, k, p)) return 0;
  if (k === "grom") return fit(s, p) ? 1 : 0;
  pull(s, p, 1);
  const book = ((s.rig ??= {})[k] ??= {});
  book[p] = on(s, k, p) + 1;
  arrange(s);
  return book[p];
}
// It is his now: what was on the stand is part of it.
export function finish(s, k) { if (s.rig) delete s.rig[k]; }

// ---------- words ----------
// What stands under a tile, and where it comes from. Everything he reads here has to fit on one line of his phone.
export const WORD = {
  bikeframe: "Рама", wheel: "Колесо", chain: "Цепь", bikebar: "Руль", bikeseat: "Седло", pedals: "Педали", carrier: "Багажник", bolts: "Болты", tape: "Изолента", ingot: "Железо",
  frame: "Рама", tyre: "Колесо", block: "Двигатель", gastank: "Бак", battery: "Аккумулятор", steel: "Сталь",
  bigwheel: "Колёса", v8: "Двигатель", radiator: "Радиатор", gearbox: "Коробка", pump: "Насос",
};
const LIES = {
  bikeframe: "лежит в траве ближнего бора", wheel: "старые велосипеды в бору и карьере", chain: "старые велосипеды в бору и карьере", bikebar: "старые велосипеды в бору и карьере", bikeseat: "старые велосипеды в бору и карьере",
  tape: "ящики в бору и карьере", bolts: "ящики, громилы", battery: "ящики депо, автосервис", ingot: "плавят в печи из руды", steel: "варят в печи",
  frame: "Дубовый лес", gastank: "Грузовое депо", tyre: "Дубовый лес", block: "Глубокий рудник",
};
// The reasons of the car in fewer words.
const SHORT = [["гараж с воротами", "Сначала постройте гараж с воротами"], ["закатите", "Сначала закатите «Гром» в гараж"], ["механик", "Нужен механик. Ищите живых людей"], ["3 уровня", "Сначала улучшите гараж до 3 уровня"], ["схема", "Нужна схема двигателя из бункера"], ["вернитесь", "Собирать можно только дома"], ["атаку", "Сначала отбейте атаку"]];
// Where a thing is made, when it is not the bench.
const MAKES = { saw: "пилят на столярном столе", furnace: "плавят в печи", smithy: "куют в кузнице" };
// Can he make it himself? Then a button leads to where.
export const made = (p) => !!RECIPES[p];
export const whence = (k, p) => (WORD[p] || ITEMS[p].name) + ": " + (LIES[p] || (made(p) ? MAKES[RECIPES[p].at] || "делают на верстаке" : FROM[p]));
// What the hand says at the stand.
export const label = (s, k) => (!on(s, k, RIG[k].first) && k !== "grom" ? (own(s, RIG[k].first) ? "Поставить раму" : k === "bike" ? "Подставка для велосипеда" : "Подставка для мотоцикла") : RIG[k].make);
export const DONE = "Готово. Поехали!";

// ---------- older games ----------
// Whatever a game says about it, only what makes sense is used. Whoever has it already has nothing on a stand. Whoever was in the
// middle of collecting for his bicycle when there were no stands yet is told once how it goes now.
export const NEWS = "Велосипед теперь собирают сами, по деталям. Подставка у дома, а рама лежит в ближнем бору.", LAID = "Велосипед теперь собирают сами, по деталям. Подставка у дома, а раму вы уже нашли: она на складе.";
export function rigged(s) {
  if (!s.rig && !bike(s) && s.step >= STEPS.findIndex((v) => v.tasks[0].key === "own:" + RIG.bike.first)) s.news = { ...s.news, rig: true };
  // Both wheels and the chain were all that was asked for before. Whoever had them together is not sent back to the beginning.
  if (!s.rig && !bike(s) && own(s, "wheel") >= 2 && own(s, "chain") >= 1 && !own(s, FRAME)) { s.chest.push({ k: FRAME, n: 1 }); s.cycle.had[FRAME] = 1; if (s.news?.rig) s.news.rig = "laid"; }
  const v = s.rig && typeof s.rig === "object" && !Array.isArray(s.rig) ? s.rig : {};
  s.rig = {};
  for (const k of ["bike", "moto"]) {
    const book = v[k];
    if (whole(s, k) || !book || typeof book !== "object") continue;
    const fine = Object.fromEntries(list(k).map((p) => [p, Math.min(needs(k)[p], Math.max(0, Math.floor(+book[p]) || 0))]).filter(([, n]) => n > 0));
    // Without its frame nothing could hang there: what was on it lies at home again.
    if (Object.keys(fine).length && !fine[RIG[k].first]) { for (const [p, n] of Object.entries(fine)) s.chest.push({ k: p, n }); continue; }
    // The last piece always makes it whole. A save in which everything is on and it still is not there gives one piece back.
    if (list(k).every((p) => fine[p] >= needs(k)[p])) { const p = list(k).at(-1); s.chest.push({ k: p, n: 1 }); if (!--fine[p]) delete fine[p]; }
    if (Object.keys(fine).length) s.rig[k] = fine;
  }
  // Whoever stands in a pine wood at this moment finds the frame there as well, as if he had just come in.
  if (s.zone === NEAR[0] && seeks(s) && lack(s)[0] === FRAME && !s.cycle.wrecks.some((w) => w.frame)) s.cycle.wrecks = [{ zone: NEAR[0], seed: 1 + ((s.trips || 0) * 7919) % 99991, look: 0, frame: true, got: "" }];
  return s;
}
