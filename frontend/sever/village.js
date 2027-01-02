// The settlement: who eats, what they take from the shelves, how long it lasts, how they feel about it and what comes of
// that. Rules and words without a screen, so that tests can cover them. All numbers of it are here.
import { FOLK, ITEMS, LEVELS } from "./data.js";
import { built, missing, nextLevel } from "./inventory.js";
import { form, lives } from "./people.js";
import { PARTS, homeOf } from "./estate.js";
import { arrange, stow, wider } from "./stock.js";
import { beds, hers, kept, made as growing, ripe, starving, tend } from "./field.js";
import { besieged, least, self } from "./forage.js";
import { needOf } from "./cycle.js";
import { victories, level as fenced } from "./siege.js";

// ---------- the numbers ----------
// A day of the settlement in seconds of play, the meals in it, and how much food one person needs for all of them. One unit
// of food is ten of the points the hero gets for it. A day is about as long as one outing with the stay at home after it,
// so "for three days" means three more outings. The numbers come from a simulation of a normal player: one person lives from
// what he meets on the way, two before the bicycle need one outing in four for hunting as long as they eat cold and hardly
// any with the pot, four without the cellars one in four to seven. A fifth one needs the cellars, or fields, see PRODUCE.
export const DAY = 600, TIMES = 3, EATS = 20, MEAL = DAY / TIMES, PART = EATS / TIMES;
// While he is out they eat at most so many meals more than he brings home.
export const SPARE = 2;
// The mood goes from 0 to 100. From GLAD on work goes better, under SAD nobody has a present for him.
export const GLAD = 70, SAD = 35, SWIFT = 1.25, OFTEN = 2;
// What a meal is worth to it: so much for a poor one, and so much more for every step it is better.
const POOR = 15, STEP = 20, FIRST = 60, LONG = 300, RECENT = 6;
// What comes on top: a house of his own, the strong house, a crowd driven off from the fence for a day, his favourite food in the last meals.
const OWN = 8, STRONG = 6, WON = 10, LIKED = 6;

// ---------- what there is to eat ----------
const MEATY = ["meat", "roast", "stew", "egg"], SOUPY = ["can", "corn", "gourd", "crackers", "potato", "cabbage", ...MEATY], FRUIT = ["berry", "apple"];
export const SWEET = ["jam", "choco"];
// Raw meat they roast themselves.
export const unitOf = (k) => (k === "meat" ? 3 : Math.max(1, Math.round((ITEMS[k]?.food || 0) / 10)));
// Dishes of the stove and honey are for the hero alone.
export const spared = (k) => !!ITEMS[k].buff || k === "honey";
export const locked = (s, k) => !!s.village?.lock?.[k];
// Cold out of the tin, or something one can look forward to. A potato they bake in the ashes.
const tasty = (k) => MEATY.includes(k) || ["jam", "apple", "potato"].includes(k);
// What he needs for bandages and for petrol they take last. LOCK: that they leave alone until he says something else.
const LAST = { berry: 2, corn: 1 }, LOCK = { berry: 1 };
// Corn of their own is there to be eaten.
const last = (s, k) => (k === "corn" && s.built.some((b) => b.t === "field" && b.crop === k) ? 0 : LAST[k] || 0);
// All food on the shelves, in the order in which they take it: what the hero gets the least from comes first. free: they may.
// kept: so many of it stay there for the next sowing and for the hens, see field.js, and count for nothing.
export function larder(s) {
  const all = {};
  for (const o of s.chest) if (o && ITEMS[o.k]?.food) all[o.k] = (all[o.k] || 0) + o.n;
  return Object.entries(all).map(([k, n]) => { const own = Math.min(n, kept(s, k)); return { k, n, kept: own, units: (n - own) * unitOf(k), free: !spared(k) && !locked(s, k) }; }).sort((a, b) => last(s, a.k) - last(s, b.k) || ITEMS[a.k].food - ITEMS[b.k].food);
}
export const stock = (s) => larder(s).reduce((a, o) => a + (o.free ? o.units : 0), 0);
function cut(s, k, n) {
  for (let i = s.chest.length - 1; i >= 0 && n > 0; i--) {
    const o = s.chest[i];
    if (o?.k !== k) continue;
    const m = Math.min(n, o.n);
    n -= m;
    if (!(o.n -= m)) s.chest[i] = null;
  }
}

// ---------- what they make themselves ----------
// What brings the same every day: { id, name, what: which food, day: how many pieces a day, runs(s) }. What has a life of its
// own, like the beds and the hens: list(s, speed): who makes how much, tend(s, speed): moves it on and says what has come to
// the shelves. All the rest, the numbers in the window as well, follows from this list.
export const PRODUCE = [{ id: "farm", list: (s, speed) => growing(s, speed), tend: (s, speed) => tend(s, speed) }];
export const madeOf = (s, list = PRODUCE) => list.flatMap((p) => (p.list ? p.list(s, pace(s)) : p.runs(s) ? [{ id: p.id, name: p.name, what: p.what, n: 1, units: Math.round(p.day * unitOf(p.what)) }] : []));
function grow(s, v, times, list) {
  for (const p of list) {
    if (p.tend) continue;
    if (!p.runs(s)) { delete v.grown[p.id]; continue; }
    // What finds no room stays where it grows, one day of it.
    const n = Math.min(p.day, (v.grown[p.id] || 0) + (p.day * times) / TIMES), whole = Math.floor(n + 1e-6);
    v.grown[p.id] = n - whole + (whole ? stow(s, p.what, whole) : 0);
  }
}

// ---------- the common pot ----------
// need: units for one person and a whole day. parts: what goes in, each [what fits, which share of it]. good: how good it is.
export const DISHES = {
  soup: { name: "Похлёбка", note: "Из того, что есть", need: 16, good: 3, parts: [[SOUPY, 1]] },
  dinner: { name: "Сытный обед", note: "Мясо, тушёнка или яйца и ещё один вид", need: 16, good: 3, parts: [[MEATY, 0.5], [SOUPY, 0.5]] },
  feast: { name: "Пир", note: "Три вида еды и сладкое", need: 30, good: 4, parts: [[SWEET, 0.2], [MEATY, 0.27], [[...SOUPY, ...FRUIT], 0.27], [[...SOUPY, ...FRUIT], 0.26]] },
};
const LACK = { [SWEET]: "сладкого", [MEATY]: "мяса, тушёнки или яиц" };
// What would go into it for everybody who lives here now: list of [what, how many], or lack: what is missing, in words and in
// the same numbers as on the plate. What was in the pot the last time comes last, so that every day tastes different as long
// as there is a choice.
// meals: for so many of them, a whole day if nothing else is said. modest: some of everything stays on the shelves.
export function recipe(s, id, meals = TIMES, modest = false) {
  const { need, parts } = DISHES[id], heads = Math.max(1, souls(s).length), all = larder(s).filter((o) => o.free).map((o) => (modest ? { ...o, units: Math.max(0, o.n - o.kept - least(o.k)) * unitOf(o.k) } : o)), old = s.village?.late || [], list = [];
  for (const [fits, share] of parts) {
    const units = (heads * need * share * meals) / TIMES, much = (k) => Math.max(1, Math.round(units / unitOf(k))), left = all.filter((v) => fits.includes(v.k) && v.units && !list.some(([k]) => k === v.k));
    const o = left.filter((v) => v.units >= much(v.k) * unitOf(v.k)).sort((a, b) => old.includes(a.k) - old.includes(b.k))[0];
    // No kind of food is enough for all of them alone: then there is a little of several in it.
    const mix = o ? [[o.k, much(o.k)]] : blend(left, units);
    if (!mix) return { list: [], lack: (LACK[fits] || (list.length ? "ещё другой еды" : "еды")) + ": есть " + left.reduce((a, v) => a + v.units, 0) + " из " + Math.ceil(units) };
    list.push(...mix);
  }
  return { list, lack: "" };
}
// So much of everything that it is enough, as much of the one as of the other. Nothing if there is too little of all of it.
function blend(all, units) {
  const list = [...all].sort((a, b) => b.units - a.units).slice(0, 4).sort((a, b) => a.units - b.units), out = [];
  if (list.reduce((a, o) => a + o.units, 0) < units) return null;
  let rest = units;
  list.forEach((o, i) => { const n = Math.min(o.units / unitOf(o.k), Math.ceil(rest / (list.length - i) / unitOf(o.k))); if (rest > 0 && n) { out.push([o.k, n]); rest -= n * unitOf(o.k); } });
  return out;
}
// So many meals can be ready in it: two days of them.
export const HOLDS = TIMES * 2;
export const roomy = (s) => (s.village?.pot.length || 0) + TIMES <= HOLDS;
// Cooks for a day, or for so many meals. Returns how much food went in, or nothing.
export function cook(s, id, meals = TIMES, modest = false) {
  const v = s.village;
  if (!v || s.zone || !DISHES[id] || !built(s, "pot") || !roomy(s)) return 0;
  const { list } = recipe(s, id, meals, modest);
  if (!list.length) return 0;
  for (const [k, n] of list) cut(s, k, n);
  arrange(s);
  const kinds = list.map(([k]) => k);
  v.late = kinds;
  for (let i = 0; i < meals; i++) v.pot.push([id, ...kinds]);
  return list.reduce((a, [k, n]) => a + n * unitOf(k), 0);
}
// Every day by itself: what he has chosen, and when there is not enough for that, something simpler. Without a word from him Галина cooks a good
// dinner in her big kitchen, see forage.js, and leaves him some of everything it takes. NONE: he has said that nobody is to cook by himself.
export const NONE = "none", unasked = (s) => !s.village.auto;
export const daily = (s) => (s.village.auto === NONE ? "" : s.village.auto || (self(s, "farmer") ? "dinner" : ""));
export function choose(s, id) { s.village.auto = daily(s) === id ? (self(s, "farmer") ? NONE : "") : id; }
const next = (s) => (daily(s) && built(s, "pot") ? Object.keys(DISHES).slice(0, Object.keys(DISHES).indexOf(daily(s)) + 1).reverse().find((id) => !recipe(s, id, TIMES, unasked(s)).lack) || "" : "");
function kettle(s, v) {
  if (!daily(s) || !built(s, "pot") || v.pot.length) return 0;
  const id = next(s);
  if (id) return cook(s, id, TIMES, unasked(s));
  // Not enough for the whole day: then for two meals, or for one.
  for (let i = TIMES - 1; i; i--) { const n = cook(s, Object.keys(DISHES)[0], i, unasked(s)); if (n) return n; }
  return 0;
}

// ---------- who lives here, and since when they eat ----------
export const souls = (s) => Object.keys(s.folk || {}).filter((k) => FOLK[k] && lives(s, k));
// The first one has just moved in, or the game is older than the settlement: everybody has a full first day before him, and
// nothing is asked for the time before. t: the last meal that has been counted, had: what lay there when he was last seen at home.
function begin(s) {
  return (s.village = { t: s.time + DAY - MEAL, at: s.time, go: s.trips, had: stock(s), over: 0, log: [], same: ["", 0], mood: {}, lock: { ...LOCK }, pot: [], late: [], auto: "", hungry: 0, grown: {}, won: [victories(s), -DAY] });
}
export const idle = (s) => (s.village?.hungry || 0) >= TIMES;
// One meal for all of them, out of the pot or from the shelves. out: the sum of it, for whoever asked.
function meal(s, v, out) {
  const heads = souls(s).length, whole = heads * PART;
  out.ate += kettle(s, v);
  const dish = built(s, "pot") ? v.pot.shift() : null;
  let kinds, good, id, share = 1;
  if (dish) {
    kinds = dish.slice(1);
    good = DISHES[dish[0]].good;
    id = dish.join();
    out.hot = dish[0];
  } else {
    // What they have had twice in a row they leave alone, if there is anything else. over: they have taken a little more
    // than they need, a tin is a tin. The next time they take less.
    const need = whole - v.over, plate = {}, tired = v.same[1] > 1 ? v.same[0] : "";
    let got = 0;
    for (const { k, n, kept: own } of larder(s).filter((o) => o.free && o.n > o.kept).sort((a, b) => (a.k === tired) - (b.k === tired))) {
      if (got >= need) break;
      const m = Math.min(n - own, Math.ceil((need - got) / unitOf(k)));
      cut(s, k, m);
      plate[k] = m * unitOf(k);
      got += plate[k];
    }
    arrange(s);
    out.ate += got;
    v.over = Math.max(0, got - need);
    share = Math.min(1, (got + whole - need) / whole);
    kinds = Object.keys(plate).sort((a, b) => plate[b] - plate[a]);
    id = kinds[0] || "";
    good = got ? kinds.reduce((a, k) => a + plate[k] * (tasty(k) ? 2 : 1), 0) / got : 0;
  }
  // Too often the same thing: one kind for the third time, a dish of two for the sixth, one of four for the twelfth.
  v.same = v.same[0] === id && id ? [id, v.same[1] + 1] : [id, 1];
  if (v.same[1] >= 3 * (dish ? kinds.length : 1)) good = Math.max(0, good - 1);
  // Less than half of what they need is no meal.
  v.hungry = share < 0.5 ? v.hungry + 1 : 0;
  if (!v.hungry) out.fed++;
  v.log = [...v.log, [share < 0.5 ? -1 : +(good * share).toFixed(2), ...kinds]].slice(-RECENT);
  out.meals++;
}

// ---------- how they feel ----------
// He has a room of his own as soon as the wing stands in which he works, see homeOf() in estate.js.
export const BUILDING = 240;
export const housed = (s, k) => lives(s, k) && (s.estate ? !homeOf(s, k).bag : s.time - s.folk[k].t > BUILDING);
// Six meals count, the last ones more. Whoever has not had six yet has come with a full stomach.
function table(v) {
  let sum = 0, all = 0;
  for (let i = 0; i < RECENT; i++) { const w = RECENT - Math.floor(i / 2), q = v.log[v.log.length - 1 - i]?.[0] ?? 2; sum += w * (q < 0 ? 0 : POOR + STEP * q); all += w; }
  return sum / all;
}
// A victory at the fence is remembered for a day.
const won = (s) => s.time - s.village.won[1] < DAY;
export function deserves(s, k) {
  const v = s.village, fond = TASTE[k]?.kinds || [];
  return Math.max(0, Math.min(100, table(v) + (housed(s, k) ? OWN : 0) + (s.home?.grade ? STRONG : 0) + (won(s) ? WON : 0) + (v.log.some(([, ...kinds]) => kinds.some((q) => fond.includes(q))) ? LIKED : 0)));
}
function feel(s, v) {
  const near = 1 - Math.exp(-Math.max(0, s.time - v.at) / LONG);
  v.at = s.time;
  if (victories(s) > v.won[0]) v.won = [victories(s), s.time];
  v.mood = Object.fromEntries(souls(s).map((k) => { const m = v.mood[k] ?? FIRST; return [k, +(m + (deserves(s, k) - m) * near).toFixed(2)]; }));
}
export const moodOf = (s, k) => Math.round(s.village?.mood[k] ?? FIRST);
export const spirit = (s) => { const l = souls(s); return l.length ? Math.round(l.reduce((a, k) => a + (s.village?.mood[k] ?? FIRST), 0) / l.length) : FIRST; };
export const faceOf = (m) => (m >= GLAD ? "glad" : m < SAD ? "sad" : "calm");
// What it does: how often each of them has a present, 0 for never, and how fast the pump and the mine run.
export const giving = (s, k) => (!s.village ? 1 : idle(s) || moodOf(s, k) < SAD ? 0 : moodOf(s, k) >= GLAD ? OFTEN : 1);
export const pace = (s) => (s.village && !idle(s) && spirit(s) >= GLAD ? SWIFT : 1);

// ---------- time passes ----------
// Called again and again at home, and once when he comes home, after everything he brought lies on the shelves. Away from
// home it only counts. Returns what has happened since: how much they ate, how many meals there were and how many of them
// deserve the name, what was hot, whether this is the very first time.
export function live(s, list = PRODUCE) {
  if (s.zone) return null;
  // The beds and the hens do not wait for somebody to live here. grown: what has come from there to the shelves by itself.
  const grown = {};
  for (const p of list) for (const [k, n] of Object.entries(p.tend?.(s, pace(s)) || {})) grown[k] = (grown[k] || 0) + n;
  if (!souls(s).length) { delete s.village; return null; }
  const first = !s.village, v = s.village || begin(s), out = { ate: 0, meals: 0, fed: 0, hot: "", grown, first }, was = v.hungry, back = v.go !== s.trips;
  let due = Math.max(0, Math.floor((s.time - v.t) / MEAL));
  v.t += due * MEAL;
  if (due) grow(s, v, due, list);
  // He has been out: a long outing never costs him more than a short one, unless he has brought something.
  if (back) due = Math.min(due, SPARE + Math.floor(Math.max(0, stock(s) - v.had) / (souls(s).length * PART)));
  v.go = s.trips;
  for (; due > 0; due--) meal(s, v, out);
  // The last meals were none. As soon as there is something they eat, and from then on everything is as before.
  if (v.hungry && (stock(s) >= (souls(s).length * PART) / 2 || (built(s, "pot") && v.pot.length))) { v.t = s.time; meal(s, v, out); }
  feel(s, v);
  v.had = stock(s);
  return { ...out, starved: v.hungry > was, full: was > 0 && !v.hungry };
}
// Something hot is ready: they do not wait for the hour. The meal that would have been next is eaten now.
export function dine(s) {
  const v = s.village, out = { ate: 0, meals: 0, fed: 0, hot: "" };
  if (!v || !v.pot.length || s.zone) return null;
  v.t = Math.max(v.t, s.time - MEAL) + MEAL;
  meal(s, v, out);
  feel(s, v);
  v.had = stock(s);
  return out;
}

// ---------- in numbers ----------
// Everything the plate in the corner says. day: what they eat, with the dish that can really be cooked the next time, made: what they make, days: how long it lasts.
export function status(s, list = PRODUCE) {
  const heads = souls(s).length;
  if (!heads || !s.village) return null;
  const v = s.village, hot = built(s, "pot") ? v.pot.length : 0, food = stock(s), day = heads * (DISHES[next(s)]?.need || EATS), made = madeOf(s, list).reduce((a, p) => a + p.units, 0);
  // Whoever makes more than they eat never runs out.
  const days = made >= day ? Infinity : food / (day - made) + hot / TIMES;
  return { heads, food, day, made, balance: made - day, days, hot, mood: spirit(s), idle: idle(s), tone: !food && !hot ? "none" : days < 2 ? "low" : "" };
}
const num = (n, one, few, many) => n + " " + (n % 10 === 1 && n % 100 !== 11 ? one : n % 10 > 1 && n % 10 < 5 && (n % 100 < 10 || n % 100 > 20) ? few : many);
export const lasting = ({ days, tone }) => (tone === "none" ? "пусто" : days === Infinity ? "всегда хватит" : days < 1 ? "меньше дня" : "на " + num(Math.min(99, Math.floor(days)), "день", "дня", "дней"));
// For the card that tells what was going on at home meanwhile.
export const TOWN = "Посёлок";
const bill = (list) => Object.entries(list).map(([k, n]) => ITEMS[k].name.toLowerCase() + ", " + n).join("; ");
export const harvest = (out) => (Object.keys(out?.grown || {}).length ? ["Урожай", bill(out.grown)] : null);
export const report = (s, out) => (!out?.meals ? null : [TOWN, (out.ate ? "съели " + out.ate + " еды" : out.hot ? "ели из котла" : "есть было нечего") + (stock(s) ? ", осталось " + stock(s) : out.ate ? ", и на складе больше ничего нет" : "")]);

// ---------- in words ----------
// What each of them likes best. of and it: the food in "he wants" and in "bring", to and whom: his name in "let him" and "for".
export const TASTE = {
  gunsmith: { kinds: ["stew"], of: "тушёнки", it: "тушёнку", to: "Семёну", whom: "Семёна" },
  carpenter: { kinds: ["jam"], of: "варенья", it: "варенье", to: "Егору", whom: "Егора" },
  smelter: { kinds: ["meat", "roast"], of: "мяса", it: "мясо", to: "Тимуру", whom: "Тимура" },
  mechanic: { kinds: ["choco"], of: "шоколада", it: "шоколад", to: "Михалычу", whom: "Михалыча" },
  farmer: { kinds: ["apple"], of: "яблок", it: "яблоки", to: "Галине", whom: "Галины" },
};
const eaten = (s, kinds) => s.village.log.some(([, ...list]) => list.some((k) => kinds.includes(k)));
// What he would like now, in a few words.
export function wish(s, k) {
  const v = s.village, t = TASTE[k];
  if (v?.hungry) return "Хочет есть";
  if (!housed(s, k)) return "Хочет свою комнату";
  if (!v) return "";
  if (t && !eaten(s, t.kinds)) return "Хочет " + t.of;
  if (!v.pot.length && !daily(s)) return built(s, "pot") ? "Хочет горячего" : "Хочет горячего, а котла нет";
  return moodOf(s, k) >= GLAD ? form(k, "Всем доволен", "Всем довольна") : "Хочет чего-нибудь нового";
}
// Where that is to be had, [the nearest place, in words], and what gets him there as long as nothing of his does.
const SOURCE = { meat: [1, "Дичь в Сосновом бору"], stew: [10, "Пайки на руднике, погреб на ферме"], jam: [4, "Погреб на ферме, магазины"], choco: [4, "Магазины и шкафчики"], apple: [4, "Сад на Тихой ферме"] };
export const lies = (s, k) => { const [zone, text] = SOURCE[k], need = needOf(s, zone); return need ? text.split(", ")[0] + ", " + need : text; };
// Three things that would make them happier now, the most important one first: [id, what, how, where a tap leads].
export function advice(s) {
  const st = status(s), v = s.village, list = [], people = souls(s), pot = built(s, "pot"), open = larder(s), free = open.filter((o) => o.free), shut = open.filter((o) => locked(s, o.k) && !spared(o.k)), add = (...a) => list.push(a);
  if (!st) return list;
  // What is ripe and finds no place: a shelf is all that is missing.
  if (beds(s).some((b) => b.left !== undefined)) add("shelf", wider(s, 1), "На складе нет места, урожай ждёт на грядках", "");
  if (st.tone && shut.length) add("unlock", "Снять замок с еды", "Закрыто: " + shut.map((o) => ITEMS[o.k].name.toLowerCase()).slice(0, 2).join(", "), "");
  if (st.tone) add("food", "Привезти еды", s.count["zone:4"] ? "Больше всего её на Тихой ферме и в городке" : "Дичь в Сосновом бору, консервы в ящиках", "");
  // What only waits for his hand.
  if (!hers(s) && beds(s).some(ripe)) add("reap", "Собрать урожай", "На грядках всё созрело", "");
  if (beds(s).some((b) => !b.crop && !(hers(s) && b.was))) add("sow", "Посеять на грядке", "Одна картофелина или один кочан на семена", "field");
  if (starving(s)) add("feed", "Привезти кукурузу", "Курам нечего клевать, яиц не будет", "");
  if (!pot) add("pot", "Построить большую кухню", "Общий котёл: горячее любят все, и еды уходит меньше", "base:kitchen");
  else if (!daily(s) && v.pot.length < 2 && Object.keys(DISHES).some((id) => !recipe(s, id).lack)) add("cook", v.pot.length ? "Сварить ещё" : "Сварить обед", "Или включить «Готовить каждый день»", "pot");
  const raw = people.find((k) => !housed(s, k));
  if (raw) { const { part } = homeOf(s, raw); add("house", "Дать " + (TASTE[raw]?.to || FOLK[raw].name) + " комнату", "Постройте: " + PARTS[part].name.toLowerCase() + ". Там " + form(raw, "он", "она") + " и живёт, и работает", "base:" + part); }
  if (!st.tone && free.length === 1) add("mix", "Привезти другую еду", "Одно и то же три раза подряд надоедает", "");
  for (const k of people) { const t = TASTE[k]; if (t && !eaten(s, t.kinds) && !open.some((o) => t.kinds.includes(o.k))) add("taste:" + k, "Привезти " + t.it, "Для " + t.whom + ". " + lies(s, t.kinds[0]), ""); }
  if (pot && !free.some((o) => SWEET.includes(o.k))) add("sweet", "Привезти сладкое", "Шоколад или варенье: без них не бывает пира", "");
  else if (pot && daily(s) !== "feast" && !recipe(s, "feast").lack) add("feast", "Устроить пир", "Для него всё есть", "pot");
  if (!s.home?.grade && s.folk.carpenter) add("strong", "Построить крепкий дом", missing({ ...s, zone: 0 }, nextLevel(s.home)?.cost || LEVELS.house[0].cost).length ? "Откройте «Базу»: там видно, чего не хватает" : "Всё для него уже есть", "base:house");
  if (!won(s) && (!fenced(s) || besieged(s))) add("siege", fenced(s) ? "Отогнать мертвецов от забора" : "Поставить забор", "Победу у забора помнят целый день", fenced(s) ? "" : "base:fence");
  if (!st.tone && free.length > 1) add("more", "Привезти ещё другой еды", "Сейчас на полках видов еды: " + free.length, "");
  if (!st.tone) add("keep", "Держать запас хотя бы на два дня", "Сейчас его хватит " + lasting(st), "");
  add("talk", "Почаще бывать дома", "За общим столом веселее", "");
  return list.slice(0, 3);
}
// What they say over their heads. eats: the first one of them has moved in, hungry: nothing to eat for a day.
export const WORDS = {
  eats: { gunsmith: "Паёк возьму с твоей полки. Лишнего не съем.", carpenter: "Поем с твоих полок, ладно? Я немного.", smelter: "Еду беру с полки. Печь без дров не горит.", mechanic: "Мотору бензин, а мне паёк. Возьму с полки.", farmer: "Кормить буду я. Продукты беру с полки." },
  low: { gunsmith: "Припасов совсем мало.", carpenter: "Полки с едой пустеют.", smelter: "Еда кончается. Считал дважды.", mechanic: "Бак почти пустой. Я про еду.", farmer: "Еды на пару дней. Чем кормить буду?" },
  hungry: { gunsmith: "Есть охота... Руки не слушаются.", carpenter: "Есть охота... Топор тяжёлый стал.", smelter: "Есть охота... Какая тут печь.", mechanic: "Есть охота... Мотор мой заглох.", farmer: "Есть охота... Кастрюля пустая, стыд какой." },
  soup: { gunsmith: "Горячее. Почти забыл, как это.", carpenter: "Ох, хорошо! Спасибо за котёл.", smelter: "Градусов восемьдесят. В самый раз.", mechanic: "Густая. Как хорошее масло.", farmer: "Ешьте, пока горячее. Добавка есть." },
  dinner: { gunsmith: "Вот это паёк. Сытно.", carpenter: "Добавки можно?", smelter: "Мясо. Теперь до вечера хватит.", mechanic: "Полный бак! Хоть сейчас в гору.", farmer: "Вот это обед. Чтоб тарелки блестели!" },
  feast: { gunsmith: "Как в мирное время. Спасибо.", carpenter: "Вот это пир! Спеть, что ли?", smelter: "Сладкое? Я сейчас улыбнусь.", mechanic: "Песня, а не обед!", farmer: "Кто не доест, тот курица." },
  back: { gunsmith: "Еда. Теперь за работу.", carpenter: "Поели, и жить можно. За дело!", smelter: "Сыт. Разжигаю печь.", mechanic: "Заправился. Поехали!", farmer: "Накормлены? Тогда по местам, цыплятки." },
};
export const word = (id, k) => WORDS[id]?.[k] || "";

// ---------- older and damaged games ----------
export function sound(s) {
  const v = s.village, fine = Number.isFinite, obj = (o) => (o && typeof o === "object" && !Array.isArray(o) ? o : {}), arr = (o) => (Array.isArray(o) ? o : []);
  if (!v || typeof v !== "object" || !fine(v.t) || !fine(v.at)) { delete s.village; return s; }
  const known = (list) => list.every((k) => ITEMS[k]?.food);
  s.village = {
    t: Math.min(v.t, s.time + 2 * DAY), at: Math.min(v.at, s.time), go: fine(v.go) ? v.go : s.trips, had: Math.max(0, +v.had || 0), over: Math.min(5, Math.max(0, +v.over || 0)),
    log: arr(v.log).filter((q) => Array.isArray(q) && fine(q[0]) && known(q.slice(1))).slice(-RECENT), same: arr(v.same).length === 2 && fine(v.same[1]) ? [String(v.same[0]), v.same[1]] : ["", 0],
    mood: Object.fromEntries(Object.entries(obj(v.mood)).filter(([k, m]) => FOLK[k] && fine(m)).map(([k, m]) => [k, Math.max(0, Math.min(100, m))])), lock: Object.fromEntries(Object.keys(obj(v.lock)).filter((k) => ITEMS[k]?.food && v.lock[k]).map((k) => [k, 1])),
    pot: arr(v.pot).filter((q) => Array.isArray(q) && DISHES[q[0]] && known(q.slice(1))).slice(0, HOLDS), late: arr(v.late).filter((k) => ITEMS[k]?.food), auto: DISHES[v.auto] || v.auto === NONE ? v.auto : "", hungry: Math.max(0, Math.floor(+v.hungry) || 0), grown: Object.fromEntries(Object.entries(obj(v.grown)).filter(([, n]) => fine(n) && n >= 0)),
    won: arr(v.won).length === 2 && v.won.every(fine) ? v.won : [victories(s), -DAY],
  };
  return s;
}
