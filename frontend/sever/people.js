// The people of the village. Places and persons are two things: who sits behind which door is drawn anew in every game, and nobody
// knows his name and his trade before he has said it himself.
// Only rules and words, no picture, so that tests can cover them.
import { FOLK, ITEMS, SPOT, STEPS } from "./data.js";
import { PLANS, knows, seek } from "./prints.js";
import { built, levelOf, replaced } from "./inventory.js";
import { isWild } from "./atlas.js";
import { lockOf } from "./roads.js";
import { FLEET, RANGE, farOf, owns } from "./cycle.js";
import { WHOLE, got, next } from "./wheels.js";
import { PARTS, part } from "./combine.js";
import { howling, ready, spent } from "./lure.js";
import { task as car } from "./grom.js";

// ---------- who sits where ----------
// Whose work the hero has had to do himself until then: one of these is the first human being he finds.
const EARLY = ["carpenter", "smelter"];
// The first one sits in the depot, the next one in a wood or a mine that a bicycle gets to, and the mechanic always there where the
// motorcycle leads.
const FIRST = 3, NEXT = [9, 10], RIDE = [4, 5];
// Only the car gets him there, and that is late: whose work he does himself until then never sits there.
const LATE = 6;
// The lodge in the wood and the gallery in the quarry are no more. from: where he has come from, in words. Whoever is at home already
// has come from there all the same. INTO: and where he went.
const GONE = { lodge: "из бора", adit: "из карьера" }, INTO = { 3: "в депо", 4: "на ферму", 5: "в городок", 6: "в больницу", 9: "в дубовый лес", 10: "на глубокий рудник" };
// Where everybody sat before it was drawn.
const OLD = { carpenter: "lodge", smelter: "adit", gunsmith: "cell", mechanic: "cab", farmer: "shop" };
const zoneOf = (p) => SPOT[p]?.zone, pick = (l, dice) => l[Math.floor(dice() * l.length)];
// Nobody has been heard of, found or brought home yet.
const lonely = (s) => !s.follow && !Object.keys(s.folk || {}).length && !Object.keys(s.count || {}).some((k) => k === "call" || k.startsWith("call:") || k.startsWith("out:"));
// He is at home, or on his way there.
const safe = (s, k) => !!s.folk?.[k] || s.follow?.k === k;
// He knows of him: he was told where he can be found, or he has had him out already. Then he stays where he is.
const told = (s, p, k) => !!s.count[heard(p)] || !!s.count["out:" + k];
// What an older game says about it. Before there was a draw everybody had his own place.
function before(s) {
  const cast = {};
  for (const [p, k] of Object.entries(s.cast || {})) if (FOLK[k] && (SPOT[p] || GONE[p]) && !Object.values(cast).includes(k)) cast[p] = k;
  if (!Object.keys(cast).length) for (const [k, p] of Object.entries(OLD)) if (safe(s, k) || told(s, p, k)) cast[p] = k;
  return cast;
}
// Who sits where, one in every place of the map at the most. Whoever has a seat that is as it should be keeps it.
export function draw(s, dice = Math.random) {
  const cast = before(s), seat = (k) => Object.keys(cast).find((p) => cast[p] === k), at = (k) => zoneOf(seat(k)), out = Object.keys(FOLK).filter((k) => !safe(s, k)), alone = lonely(s), empty = !Object.keys(s.folk || {}).length;
  // Somebody comes along with him from there just now: then he stays with him, whatever they were talking about.
  if (s.follow && GONE[seat(s.follow.k)] && !s.follow.go) s.follow.yes = 1;
  const stays = out.filter((k) => SPOT[seat(k)] && told(s, seat(k), k)), among = (zones) => out.some((k) => zones.includes(at(k)));
  // He was heard where nobody is any more, or he was lost there: now he sits somewhere else, and that is said at home.
  const moved = out.filter((k) => GONE[seat(k)] && told(s, seat(k), k)).map((k) => [k, seat(k)]);
  let rest = out.filter((k) => !stays.includes(k));
  const fits = rest.every((k) => SPOT[seat(k)]) && new Set(out.map(at)).size === out.length && !(rest.includes("mechanic") && !RIDE.includes(at("mechanic"))) && !(alone && !EARLY.some((k) => at(k) === FIRST)) && !rest.some((k) => EARLY.includes(k) && at(k) === LATE) && (out.length < 4 || among(NEXT));
  if (fits) return cast;
  for (const k of rest) delete cast[seat(k)];
  const keys = (z) => Object.keys(SPOT).filter((p) => SPOT[p].zone === z && !cast[p]), sit = (k, zones) => {
    const z = pick(zones.filter((v) => !among([v]) && keys(v).length), dice);
    if (z === undefined) return false;
    cast[pick(keys(z), dice)] = k;
    rest = rest.filter((v) => v !== k);
    return true;
  };
  if (rest.includes("mechanic") && !sit("mechanic", RIDE)) {
    // Two others are known to wait where he belongs. As long as nobody knows their names, one of them changes places with him.
    const p = Object.keys(cast).find((q) => RIDE.includes(zoneOf(q)) && !safe(s, cast[q]) && !s.count["met:" + cast[q]] && !s.count["out:" + cast[q]]);
    if (p) { rest = rest.map((k) => (k === "mechanic" ? cast[p] : k)); cast[p] = "mechanic"; }
  }
  // The near seats first: for somebody who had to move, or for one whose work he has had to do himself. Then it is all chance.
  const mixed = () => rest.map((k) => [dice(), k]).sort((v, w) => v[0] - w[0]).map((v) => v[1]), next = (zones, likes = []) => { const l = among(zones) ? [] : mixed(), k = l.find((v) => moved.some(([m]) => m === v)) || l.find((v) => likes.includes(v)) || l[0]; if (k) sit(k, zones); };
  if (empty) next([FIRST], EARLY);
  next(NEXT);
  const all = [...new Set(Object.values(SPOT).map((q) => q.zone))], left = mixed();
  for (const k of [...left.filter((v) => EARLY.includes(v)), ...left.filter((v) => !EARLY.includes(v))]) if (!sit(k, all.filter((z) => z !== LATE || !EARLY.includes(k)))) sit(k, all);
  for (const [k, from] of moved) move(s, k, from, seat(k));
  return cast;
}
// What is written down about somebody who has gone to another place: he is shut in again, and he has been heard of there.
function move(s, k, from, to) {
  const known = !!s.count["met:" + k];
  for (const id of [heard(from), "out:" + k, ...(from === "lodge" ? ["once:smoke", "once:siege"] : ["once:mine"])]) delete s.count[id];
  if (!to) return;
  s.count[heard(to)] = 1;
  if (s.track === from) s.track = to;
  (s.news ??= {}).moved = [...(s.news.moved || []), (known ? FOLK[k].name + form(k, " ушёл ", " ушла ") : "Человек ") + GONE[from] + (known ? " " : " ушёл ") + INTO[zoneOf(to)] + ". " + (known ? form(k, "Его", "Её") : "Его") + " видели там."];
}
// Another trip: as long as nobody has heard him he sits behind another door of the same place.
export function shift(s, dice = Math.random) {
  for (const [p, k] of Object.entries(s.cast)) {
    if (!SPOT[p] || safe(s, k) || told(s, p, k)) continue;
    const q = pick(Object.keys(SPOT).filter((v) => SPOT[v].zone === SPOT[p].zone && (v === p || !s.cast[v])), dice);
    if (q !== p) { delete s.cast[p]; s.cast[q] = k; }
  }
}
export const spotOf = (s, k) => Object.keys(s.cast).find((p) => s.cast[p] === k);
// He sits where he was found last, and nobody has got him out yet.
export const waits = (s, k) => !!spotOf(s, k) && !s.folk[k] && s.follow?.k !== k;
// He was led out once, but not home: the way in is free now, and he waits inside.
export const open = (s, k) => !!s.count["out:" + k];
// Whether somebody has made himself heard from there already.
export const heard = (p) => (p === "cell" ? "call" : "call:" + p);
// He lives here, but he has not told yet who he is: first he wants to know where he may sleep.
export const guest = (s, k) => !!s.folk[k]?.raw;
// He has a place of his own and works for him.
export const lives = (s, k) => !!s.folk[k] && !guest(s, k);
// He has said who he is, see invite.js: since then his name and his trade are known.
export const met = (s, k) => !!s.count["met:" + k] || lives(s, k);
export const nameOf = (s, k) => (met(s, k) ? FOLK[k].name : form(k, "Незнакомец", "Незнакомка"));
export const jobOf = (s, k) => (met(s, k) ? FOLK[k].job : "");
// In what is said about somebody by name: one form for him, one for her.
const SHE = ["farmer"];
export const form = (k, he, she) => (SHE.includes(k) ? she : he);
// Whom one calls, when one calls him.
const WHOM = { gunsmith: "оружейника", carpenter: "плотника", smelter: "шахтёра", mechanic: "механика", farmer: "фермера" };
export const whom = (s, k) => (met(s, k) && WHOM[k]) || form(k, "его", "её");

const at = (s, p) => s.cast[p], calm = (s) => Object.keys(FOLK).every((k) => !guest(s, k)) && !s.follow;
// Still shut in there. Who is free and only waits for a yes keeps nobody else from being heard.
const behind = (s, p) => waits(s, at(s, p)) && !open(s, at(s, p));
// Somebody lives at his place already.
const peopled = (s) => Object.keys(FOLK).some((k) => lives(s, k));
// He has something that gets him there, or he has been there, and the road is free.
const reach = (s, zone) => !!s.count["zone:" + zone] || (!lockOf(s, zone) && FLEET.some((k) => RANGE[k] >= farOf(zone) && owns(s, k)));
// When somebody can be heard from there. In the beginning he is alone: he cuts, digs and builds with his own hands until he has a
// bicycle. The first one sits where only that gets him, all the others make themselves heard when somebody lives at home already, and
// only one at a time: the nearest one first, and the next one when the one before is out.
const could = (s, p) => reach(s, zoneOf(p)) && (zoneOf(p) === FIRST ? !!built(s, "bench") : peopled(s));
// The story sends him out to find this one: then he makes himself heard, whoever else is waiting somewhere.
export const sought = (s, p) => reach(s, zoneOf(p)) && !!STEPS[s.step]?.tasks.some((t) => t.key === "with:" + at(s, p));
const loud = (s, p) => {
  if (sought(s, p)) return true;
  const all = Object.keys(SPOT).filter((q) => behind(s, q));
  return !all.some((q) => s.count[heard(q)]) && all.filter((q) => could(s, q)).sort((q, r) => farOf(zoneOf(q)) - farOf(zoneOf(r)))[0] === p;
};
// Is anybody there at all? Before the first one lives with him nobody is anywhere but in the depot, unless he has been told so.
export const there = (s, p) => zoneOf(p) === FIRST || peopled(s) || !!s.count[heard(p)] || open(s, at(s, p));
// Somebody waits there and can be heard. Who has been heard once does not fall silent.
export const calling = (s, p) => waits(s, at(s, p)) && (!!s.count[heard(p)] || loud(s, p));
// Somebody has barricaded himself in the shop, and nobody has opened it yet: then the crowd stands before it.
export const shutIn = (s) => calling(s, "shop") && !open(s, at(s, "shop"));
// Who makes himself heard from this place of the map.
export const caller = (s, zone) => Object.keys(SPOT).find((p) => SPOT[p].zone === zone && s.count[heard(p)] && calling(s, p)) || null;

// What those who live here ask for, one thing after the other: his station made better, then the thing he is proud of.
const made = (s, k) => s.count["craft:" + k] > 0;
const WAY = {
  gunsmith(s) {
    if (!built(s, "gunbench")) return { id: "bench", text: "Построить оружейный верстак", goal: "build:gunbench" };
    if (levelOf(s, "gunbench") < 2) return { id: "up2", text: "Улучшить оружейный верстак", goal: "up:gunbench" };
    // Then the weapons he cannot make yet, one after the other: its blueprint first, and as soon as he knows it he wants to see it done.
    for (const k of Object.keys(PLANS)) if (!made(s, k)) {
      const name = ITEMS[k].name.toLowerCase();
      if (!knows(s, k)) return { id: "print", text: "Найти чертёж: " + name, goal: "print:" + k, seek: seek(k) };
      if (k === "minigun" && levelOf(s, "gunbench") < 3) return { id: "up3", text: replaced(s, "gunbench") ? "Улучшить кузницу" : "Улучшить верстак до 3 уровня", goal: "up:gunbench" };
      return { id: k === "minigun" ? "mini" : "arm", text: "Собрать: " + name, goal: "craft:" + k };
    }
    return null;
  },
  carpenter(s) {
    if (!built(s, "saw")) return { id: "bench", text: "Построить столярный стол", goal: "build:saw" };
    if (levelOf(s, "saw") < 2) return { id: "up2", text: "Улучшить столярный стол", goal: "up:saw" };
    if (!made(s, "chainsaw")) return { id: "saw", text: "Собрать бензопилу", goal: "craft:chainsaw" };
    return levelOf(s, "house") < 2 ? { id: "house", text: "Укрепить дом", goal: "up:house" } : null;
  },
  smelter(s) {
    // Without a mine there is nothing for a miner to do.
    if (!built(s, "mine")) return { id: "mine", text: "Построить шахту", goal: "build:mine" };
    if (!built(s, "furnace")) return { id: "bench", text: "Построить плавильную печь", goal: "build:furnace" };
    if (levelOf(s, "furnace") < 2) return { id: "up2", text: "Улучшить плавильную печь", goal: "up:furnace" };
    return made(s, "titanbar") ? null : { id: "titan", text: "Выплавить титан", goal: "craft:titanbar" };
  },
  mechanic(s) {
    if (!built(s, "garage")) return { id: "bench", text: "Построить гараж", goal: "build:garage" };
    if (levelOf(s, "garage") < 2) return { id: "up2", text: "Улучшить гараж", goal: "up:garage" };
    if (next(s)) return { id: "parts", text: "Найти части мотоцикла", p: got(s), n: WHOLE, goal: "part:" + next(s) };
    // Then there is only one left that he wants to hear.
    return built(s, "moto") ? car(s) : { id: "moto", text: "Собрать мотоцикл", goal: "build:moto" };
  },
  farmer(s) {
    const beds = s.built.filter((b) => b.t === "field");
    if (!beds.length) return { id: "bench", text: "Разбить грядку", goal: "build:field" };
    if (!beds.some((b) => b.crop || b.was)) return { id: "sow", text: "Посеять что-нибудь на грядке", goal: "field" };
    if (!built(s, "coop")) return { id: "coop", text: "Построить курятник", goal: "build:coop" };
    return beds.length < 3 ? { id: "fields", text: "Разбить три грядки", p: beds.length, n: 3, goal: "build:field" } : null;
  },
};
// What this one is after now, or nothing.
export function line(s, k) {
  if (s.follow?.k === k) return { line: "lead", title: nameOf(s, k), who: k, id: "lead", text: s.follow.go ? (s.zone > 3 && !isWild(s.zone) ? "Выбраться отсюда вместе" : "Пробиться к тропе вместе") : "Позвать " + whom(s, k) + " в поселение", goal: "zone:0" };
  const p = FOLK[k];
  // His tent lies in the yard, and he waits for a word.
  if (guest(s, k)) return { line: p.line, title: nameOf(s, k), who: k, id: "tent", text: "Показать, где ставить палатку", goal: "folk:" + k };
  const e = s.folk[k] && WAY[k](s);
  return e ? { line: p.line, title: p.title, who: k, ...e } : null;
}
// Once he has heard what the man in the combine needs, he is told how far that is.
function guard(s) {
  if (!s.count["once:hold"] || open(s, at(s, "cab"))) return {};
  const p = part(s);
  return s.zone !== SPOT.cab.zone ? { text: WORDS.cab.again } : p < 1 ? { text: WORDS.cab.win, p: Math.floor(p * PARTS + 1e-6), n: PARTS } : { text: WORDS.cab.won };
}
// What he has to do about the crowd before the shop, as soon as he has seen it.
function lead(s) {
  if (!s.count["once:shop"] || !shutIn(s)) return {};
  const w = WORDS.shop.task;
  return s.zone !== SPOT.shop.zone ? { text: w.far } : howling(s) ? { text: w.go } : spent(s) ? { text: w.dead } : ready(s) ? { text: w.start } : { text: w.rest + Math.ceil(s.open.rest) + " с" };
}
// He is free, but he has not come along yet: he waits at his door.
const freed = (s, p) => { const k = at(s, p); return open(s, k) ? { ...(met(s, k) ? { title: FOLK[k].name } : {}), text: "Позвать " + whom(s, k) + " в поселение" } : {}; };
// Somebody out there, seen from here: nobody knows who it is.
export const signal = (s, p) => (calling(s, p) ? { line: p, title: SPOT[p].title, spot: p, id: "find", text: SPOT[p].text, goal: p + ":" + SPOT[p].zone, ...(p === "cab" ? guard(s) : p === "shop" ? lead(s) : {}), ...freed(s, p) } : null);
export const lines = (s) => [...Object.keys(FOLK).map((k) => line(s, k)), ...Object.keys(SPOT).map((p) => signal(s, p))].filter(Boolean);
export const rested = calm;

// ---------- what they say ----------
// What belongs to the place, whoever sits in it. call: the title of the first sign of him, and what the hero says to it. smell: what
// he says when he comes there, post: what the hand says before a signpost, afar: the card of that place on the map, enter: before
// his open door. A locked room has no more words than that: who knocks says nothing, and nobody knows whether he can speak.
const DOORS = (call, smell, afar) => ({ call, smell, afar, post: "", enter: "Позвать", open: "", busy: "", need: "" });
const WOOD = DOORS(["Стук из леса", "В дубовом лесу стучат: три раза, и тихо."], "Стучали где-то здесь. Железо слышно далеко.", "Из дубового леса слышен стук. Там кто-то живой"),
  DEEP = DOORS(["Стук с рудника", "С рудника слышен стук. Три раза, и тихо."], "Стучали где-то здесь. Железо слышно далеко.", "С рудника слышен стук. Там кто-то живой"),
  FARM = DOORS(["Огонёк на ферме", "На ферме ночью горела свеча. Там кто-то есть!"], "Свеча горела где-то здесь. Послушаю у дверей.", "На ферме ночью горела свеча. Там кто-то живой"),
  TOWN = DOORS(["Стук в городке", "По рации: в городке кто-то стучит по трубе!"], "Стучат где-то в домах. Послушаю у дверей.", "В городке кто-то стучит по трубе. Там кто-то живой"),
  CLINIC = DOORS(["Огонёк в больнице", "В окне больницы мигал огонёк. Там кто-то есть!"], "Огонёк был где-то здесь. Послушаю у дверей.", "В окне больницы мигал огонёк. Там кто-то живой");
// The cage. door: at the first blow, half way, and when it is quiet again.
export const WORDS = {
  office: DOORS(["Голос в эфире", "Приёмник ожил: кого-то заперли в депо!"], "Заперли где-то здесь. Послушаю, где стучат.", "В эфире был голос. Там кто-то живой"),
  trailer9: WOOD, wagon9: WOOD, trailer10: DEEP, wagon10: DEEP, study: FARM, nursery: FARM, flat: TOWN, store: TOWN, cells: TOWN, ward: CLINIC, children: CLINIC,
  cell: {
    call: ["Голос в эфире", "Приёмник ожил: кто-то сидит в клетке в депо!"],
    smell: "Кто-то стучит по железу. Он ещё жив.", post: "", afar: "В эфире был голос. Там кто-то живой",
    open: "Сбить замок", busy: "Сбиваю замок...", need: "Ржавый замок: нужен лом или пила", enter: "Позвать его",
    // With the disc saw, without a disc for it, and what he says to himself when he has neither.
    cut: "Спилить замок", saw: "Пилю замок...", disc: "Для пилы нужен отрезной диск", lack: "Голыми руками не взять. Выкую лом на верстаке.",
    door: ["Живой! Бей по замку, он ржавый!", "Сзади! Они идут!", "Ещё немного. Дужка уже гнётся."],
  },
  // He needs time, nothing else. win, won, again: the task on the farm, when it has driven, and from elsewhere. need, wait: what
  // the hand says at the ladder. door: when he sees the hero, and at both coughs. wheat: the first push. stuck: they beat
  // against it, amid: he is at work. go: it runs, end: it has run, last: somebody is still there. busy, held: over the bar.
  cab: {
    call: ["Гудки с фермы", "С фермы гудят. Три раза, и тихо. Там живые!"],
    news: "С Тихой фермы слышны гудки: там живой человек.",
    smell: "Три гудка, и тишина. Кто-то сигналит из поля.", post: "Указатель: комбайн в пшенице", afar: "С фермы слышны гудки. Там кто-то живой",
    win: "Защитить комбайн", won: "Дождаться его у комбайна", again: "Отстоять комбайн на ферме", need: "Он заводит мотор, не подпускайте их", wait: "Сейчас он спустится", enter: "Позвать его",
    hail: "Сюда! Я тут, в кабине!",
    door: ["Мотор живой, стартёр сдох! Держи их, я заведу!", "Схватил! Эх, заглох... Гляди, лезут из сада!", "Почти! Ещё раз, и поедет! Они отовсюду!"],
    wheat: "Пшеница шевелится! Сейчас полезут!",
    stuck: ["Отгони их от борта! Не завести!", "Колотят! Контакт сбивают!", "Борт трещит! Убери их!"],
    amid: ["Давай, родимая, давай!", "Искра есть! Ещё чуть!", "Кручу, кручу! Держись!", "Аккумулятор тянет! Ещё!"],
    go: "Есть! Уйди с дороги!", end: "Всё. Отработала, старушка.", last: "Добей последних, и я спущусь!",
    busy: "Заводит мотор", held: "Мешают!",
  },
  // The crowd before the shop has to be led away. hail: from afar, see: through the hatch, when the hero has seen them. gone:
  // they follow the siren, yard: at the back door, push: when he stands before it, door: at the first heave, half way, and when it is open, back: they come back before it is
  // open, dead: the battery is empty, silent: when both are half way home. task: what stands in the list. early: what the hand says at the back door as long as
  // they stand before the shop, open, bare: at the work, with the crowbar and without.
  shop: {
    call: ["Свет в магазине", "В городке мигает лампа. Там живой человек!"],
    smell: "Где-то мигает лампа. Зовут на помощь.", post: "", afar: "В городке мигает лампа. Там кто-то живой",
    enter: "Позвать", hail: "Эй! Тихо! Не подходи!",
    see: ["Их тут два десятка! Отвлеки их!", "Вон милицейская машина! Сирена!"],
    gone: "Пошли! Все пошли! Давай с чёрного хода!", yard: "Сюда! Я у задней двери!", push: "Дверь завалена, без тебя не сдвинуть. Толкай!",
    horn: "Гудка им мало! Нужна сирена!", back: "Стихло. Возвращаются! Прячься!", dead: "Всё, села. Приходи в другой раз!",
    amid: ["Не стой на виду!", "Стекло трещит! Быстрее!", "Сирена! Там, в машине!"],
    door: ["Толкай! Я тяну!", "Пошло! Ещё немного!", "Открыто! Выхожу!"],
    task: { far: "Увести толпу от магазина", start: "Включить сирену в машине", go: "К чёрному ходу, пока воет", rest: "Сирена отдыхает: ", dead: "Сирена села до следующей вылазки" },
    early: "Услышат. Сначала уведите их сиреной", open: "Отжать дверь ломом", bare: "Навалиться на дверь", busy: "Отжимаю дверь...", saw: "Сдвигаю завал...",
    need: "", start: "Включить сирену", starting: "Включаю сирену", hunted: "Сначала отбейтесь от зомби", rest: "Аккумулятор отдыхает: ", spent: "Аккумулятор сел до следующей вылазки", howls: "Они идут сюда. В сторону и пригнуться",
    silent: "Сирена сдохла! Сейчас пойдут за нами!", last: "Садится!",
  },
};
// What belongs to the person, never more than fits into a plate. tent: he asks for his place, who: whoever has not said it
// on the way tells it when his tent stands. gives: when he gives the hero what he has fought with. Then what he needs, one
// thing after the other, see WAY. old: the motor is still in the saw he was given. last: everything is done. gifts: what he
// says to a thing he has put on the shelf, "" for all the others. His words on the way here: invite.js.
export const TALK = {
  gunsmith: {
    // forge: the same as up3, when the smithy stands in the place of his bench.
    tent: "Где мне палатку ставить?", who: "Семён я, оружейник.", gives: "Держи мой автомат. Береги.",
    bench: "Поставь оружейный верстак, тогда и начнём.",
    up2: "Неси сталь, дуб, пластик и болты.",
    arm: "Чертёж есть, верстак есть. Собирай!",
    print: "Нужен чертёж. Ищи в ящиках военных и сейфах.",
    up3: "Чертёж минигана есть! Осталось улучшить верстак.", forge: "Чертёж минигана есть! Осталось улучшить кузницу.",
    mini: "Всё готово. Собирай миниган, он зверь.",
    last: "Лучше этого я уже ничего не соберу.",
    gifts: { "": "Выточил тебе деталь. Лежит на полке." },
  },
  carpenter: {
    tent: "Куда мне палатку ставить?", who: "Егор я, плотник.", gives: "Держи пилу, тебе нужнее.",
    bench: "Мне бы столярный стол. Нужны брёвна и гвозди.",
    up2: "Неси сталь, берёзу, болты и изоленту.",
    saw: "Мотор есть. Неси сталь, пружину, медь, пластик.",
    old: "Допили старой пилой, мотор возьмём из неё.",
    house: "Теперь возьмёмся за дом. План висит на доске.",
    last: "Стены не скрипят. Давно я так не спал.",
    gifts: { nails: "Надёргал тебе гвоздей. Лежат на полке.", "": "Напилил тебе досок. Лежат на полке." },
  },
  mechanic: {
    tent: "Где тут стоянка для палатки?", who: "Михалыч я, механик.", gives: "Держи ключ. Гайки и черепа берёт одинаково.",
    bench: "Мне бы гараж. Под крышей ключи не ржавеют.",
    up2: "Неси сталь, дуб, пластик, болты и изоленту.",
    parts: "Рама, бак, колёса, мотор. Найдёшь, соберу зверя.",
    moto: "Части на месте. Неси сталь, болты и аккумулятор.",
    up3: "Теперь «Гром». Для него улучшим гараж ещё раз.",
    carbay: "Построй бокс для «Грома». Там им и займусь.",
    roll: "Закатывай «Гром» в бокс, посмотрю на него.",
    hunt: "Ищи железо для «Грома», я подготовлю бокс.",
    mount: "Детали есть. Неси их к машине.",
    plan: "Без схемы мотор не соберу. Она в бункере.",
    last: "Мурлычет, слышишь? Не мотор, а кот.",
    gifts: { tape: "Изоленту нашёл. На ней полмира держится.", fuel: "Слил тебе канистру. Не спрашивай откуда.", "": "Болтов тебе насыпал. Лежат на полке." },
  },
  farmer: {
    tent: "Где мне палатку ставить?", who: "Галина я, фермер.", gives: "Держи вилы. С ними не пропадёшь.",
    bench: "Дай мне грядку, и голодных тут не будет.",
    sow: "Грядка пустая стоит. Посей что-нибудь!",
    coop: "Теперь кур заведём. Построй им курятник.",
    fields: "Одной грядки мало. Мне бы три.",
    last: "Все сыты, все при деле. Красота!",
    gifts: { potato: "Накопала тебе картошки. Лежит на полке.", cabbage: "Кочан тебе оставила. Лежит на полке.", "": "Яиц тебе отложила. Лежат на полке." },
  },
  smelter: {
    tent: "Где тут место под палатку?", who: "Тимур я, шахтёр.", gives: "Держи кувалду. Себе ещё сделаю.",
    bench: "Поставь плавильную печь, тогда и начнём.",
    up2: "Неси сталь, известняк, медь и уголь.",
    titan: "На глубоком руднике серебристые жилы. Это титан.",
    mine: "Без шахты мне скучно. Под двором руда, копаем!",
    last: "Печь гудит, вагонетка катится. Живём.",
    gifts: { coal: "Отложил тебе угля. Лежит на полке.", "": "Отлил тебе слитков. Лежат на полке." },
  },
};
