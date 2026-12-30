// The people of the village. Places and persons are two things: who sits in the lodge, in the adit, in the cage or in the combine is drawn
// anew in every game, and nobody knows his name and his trade before he has said it himself.
// Only rules and words, no picture, so that tests can cover them.
import { FOLK, PRINTS, SPOT } from "./data.js";
import { built, levelOf, replaced } from "./inventory.js";
import { lockOf } from "./roads.js";
import { WHOLE, got, next } from "./wheels.js";
import { fallen, size } from "./siege.js";
import { PARTS, part } from "./combine.js";
import { howling, ready, spent } from "./lure.js";
import { task as car } from "./grom.js";

// ---------- who sits where ----------
const EARLY = ["carpenter", "smelter"];
// Nobody has been heard of, found or brought home yet.
const lonely = (s) => !s.follow && !Object.keys(s.folk || {}).length && !Object.keys(s.count || {}).some((k) => k === "call" || k.startsWith("call:") || k.startsWith("out:"));
// Whoever is at home already, or is on his way, is no longer drawn. Those the player has been told about stay where they
// were said to be.
export function draw(s, dice = Math.random) {
  // Everybody is drawn who has a place of his own in this version of the game.
  const cast = {}, places = Object.keys(SPOT), all = Object.keys(FOLK).filter((k) => places.some((p) => SPOT[p].first === k) || s.folk?.[k]);
  for (const [p, k] of Object.entries(s.cast || {})) if (SPOT[p] && FOLK[k] && !Object.values(cast).includes(k)) cast[p] = k;
  // A game that has had its draw already: whoever is new in it sits in his own place.
  if (Object.keys(cast).length) for (const p of places) if (!cast[p] && !Object.values(cast).includes(SPOT[p].first)) cast[p] = SPOT[p].first;
  // Before there was a draw everybody had his own place.
  for (const k of all) if (!Object.values(cast).includes(k) && (s.folk[k] || s.follow?.k === k || s.count["out:" + k] || (k === "gunsmith" && s.count.call))) { const p = places.find((v) => SPOT[v].first === k); if (!cast[p]) cast[p] = k; }
  const rest = all.filter((k) => !Object.values(cast).includes(k));
  for (const p of places) if (!cast[p] && rest.length) cast[p] = rest.splice(Math.floor(dice() * rest.length), 1)[0];
  // As long as nobody has been heard of: the first one he finds is somebody whose work he has had to do himself until then.
  const from = places.filter((p) => EARLY.includes(cast[p]));
  if (!EARLY.includes(cast.cell) && from.length && lonely(s)) { const p = from[Math.floor(dice() * from.length)]; [cast.cell, cast[p]] = [cast[p], cast.cell]; }
  return cast;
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
const WHOM = { gunsmith: "оружейника", carpenter: "плотника", smelter: "плавильщика", mechanic: "механика", farmer: "фермера" };
export const whom = (s, k) => (met(s, k) && WHOM[k]) || form(k, "его", "её");

const at = (s, p) => s.cast[p], calm = (s) => Object.keys(FOLK).every((k) => !guest(s, k)) && !s.follow;
// Still shut in there. Who is free and only waits for a yes keeps nobody else from being heard.
const behind = (s, p) => waits(s, at(s, p)) && !open(s, at(s, p));
// The same, and he knows of it.
const shut = (s, p) => !!s.count[heard(p)] && behind(s, p);
// Somebody lives at his place already.
const peopled = (s) => Object.keys(FOLK).some((k) => lives(s, k));
// When somebody can be heard from there. In the beginning he is alone: he cuts, digs and builds with his own hands until he
// has a bicycle. The first one sits where only that gets him, and those who are near make themselves heard after that.
// One after the other: the next one only when the one before is out.
const HEARD = {
  lodge: peopled,
  adit: (s) => peopled(s) && !!built(s, "furnace") && !lockOf(s, 2) && !behind(s, "lodge"),
  cell: (s) => !!built(s, "bench") && !lockOf(s, 3) && (!!built(s, "bike") || !!s.count["zone:3"]) && !shut(s, "lodge"),
  cab: (s) => !!built(s, "bike") && (!lockOf(s, 4) || !!s.count["zone:4"]) && !shut(s, "lodge") && !shut(s, "cell"),
  // The road to the town is free, and somebody at home can tell him what such a light means.
  shop: (s) => !lockOf(s, 5) && peopled(s),
};
// Is anybody there at all? Near his house nobody is before the first one lives with him, unless an older game has told him so.
export const there = (s, p) => !["lodge", "adit"].includes(p) || peopled(s) || !!s.count[heard(p)] || open(s, at(s, p));
// Somebody waits there and can be heard. Who has been heard once does not fall silent.
export const calling = (s, p) => waits(s, at(s, p)) && (!!s.count[heard(p)] || HEARD[p](s));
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
    if (!made(s, "crossbow") && !made(s, "smg")) return { id: "arm", text: "Собрать арбалет или автомат", goal: "craft:crossbow" };
    if (s.prints.length < PRINTS) return { id: "prints", text: "Найти части схемы минигана", p: s.prints.length, n: PRINTS, goal: "print:" + [1, 2, 3].find((z) => !s.prints.includes(z)) };
    if (levelOf(s, "gunbench") < 3) return { id: "up3", text: replaced(s, "gunbench") ? "Улучшить кузницу" : "Улучшить верстак до 3 уровня", goal: "up:gunbench" };
    return made(s, "minigun") ? null : { id: "mini", text: "Собрать миниган", goal: "craft:minigun" };
  },
  carpenter(s) {
    if (!built(s, "saw")) return { id: "bench", text: "Построить столярный стол", goal: "build:saw" };
    if (levelOf(s, "saw") < 2) return { id: "up2", text: "Улучшить столярный стол", goal: "up:saw" };
    if (!made(s, "chainsaw")) return { id: "saw", text: "Собрать бензопилу", goal: "craft:chainsaw" };
    return levelOf(s, "house") < 2 ? { id: "house", text: "Укрепить дом", goal: "up:house" } : null;
  },
  smelter(s) {
    if (!built(s, "furnace")) return { id: "bench", text: "Построить плавильную печь", goal: "build:furnace" };
    if (levelOf(s, "furnace") < 2) return { id: "up2", text: "Улучшить плавильную печь", goal: "up:furnace" };
    if (!made(s, "titanbar")) return { id: "titan", text: "Выплавить титан", goal: "craft:titanbar" };
    if (!made(s, "titanpick") && !made(s, "blade")) return { id: "tool", text: "Сделать титановую кирку", goal: "craft:titanpick" };
    return built(s, "mine") ? null : { id: "mine", text: "Построить шахту", goal: "build:mine" };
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
  if (s.follow?.k === k) return { line: "lead", title: nameOf(s, k), who: k, id: "lead", text: s.follow.go ? (s.zone > 3 ? "Выбраться отсюда вместе" : "Пробиться к тропе вместе") : "Позвать " + whom(s, k) + " в поселение", goal: "zone:0" };
  const p = FOLK[k];
  // His tent lies in the yard, and he waits for a word.
  if (guest(s, k)) return { line: p.line, title: nameOf(s, k), who: k, id: "tent", text: "Показать, где ставить палатку", goal: "folk:" + k };
  const e = s.folk[k] && WAY[k](s);
  return e ? { line: p.line, title: p.title, who: k, ...e } : null;
}
// Once he has seen who stands around the lodge, that is what he has to do. In the wood he reads how many of them are gone.
function fight(s) {
  if (!s.count["once:siege"] || open(s, at(s, "lodge"))) return {};
  const p = fallen(s), n = size(s);
  return s.zone !== SPOT.lodge.zone ? { text: WORDS.lodge.win } : p < n ? { text: WORDS.lodge.win, p, n } : { text: WORDS.lodge.won };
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
export const signal = (s, p) => (calling(s, p) ? { line: p, title: SPOT[p].title, spot: p, id: "find", text: SPOT[p].text, goal: p + ":" + SPOT[p].zone, ...(p === "lodge" ? fight(s) : p === "cab" ? guard(s) : p === "shop" ? lead(s) : {}), ...freed(s, p) } : null);
export const lines = (s) => [...Object.keys(FOLK).map((k) => line(s, k)), ...Object.keys(SPOT).map((p) => signal(s, p))].filter(Boolean);
export const rested = calm;

// ---------- what they say ----------
// What belongs to the place, whoever sits in it. call: the title of the first sign of him, and what the hero says to it. post: what the hand
// says before a signpost, afar: the card of that place on the map, door: at the first blow, half way, and when it is quiet.
// The lodge is not opened, it is won. win, won: the task, need, wait: what the hand says at the door, hail: what is heard
// from the other end of the wood, door: when he sees the hero, when the others come, and when it is quiet, amid: what he
// calls in between, last: when one of them is left.
export const WORDS = {
  lodge: {
    call: ["Дым над бором", "В бору кто-то топит печь. Там живой человек!"],
    news: "Над Сосновым бором дым: там живой человек.",
    soon: "В депо и на ферме есть живые люди. Их можно спасти.",
    smell: "Дымом тянет. Кто-то топит печь.", post: "Указатель: сторожка лесника", afar: "Над лесом дым. Там кто-то живой",
    win: "Отбить сторожку", won: "Подойти к двери сторожки", need: "Сначала отбейте сторожку: осталось ", wait: "Сейчас он откроет", enter: "Позвать его",
    hail: "Помогите! Кто-нибудь! Сюда!",
    door: ["Эй! Там кто живой? Их тут полно! Разгони их, и я выйду!", "Так их! Ещё идут, со стороны леса!", "Тихо... Всё. Не стреляй, выхожу!"],
    amid: ["Не лезь в толпу! По одному их!", "Дверь трещит! Отвлеки их!", "Бей их! Я дверь держу!", "Стены ходят! Ещё немного!"], last: "Ещё один остался! Я его слышу!",
  },
  adit: {
    call: ["Стук из карьера", "По рельсу стучат. Кого-то завалило в штольне!"],
    smell: "Стучат по рельсу. Где-то под скалой.", post: "Рельсы ведут к штольне", afar: "Из карьера стучат. Там кто-то живой",
    open: "Завал: разобрать киркой", busy: "Разбираю завал...", need: "Завал: нужна кирка", enter: "Позвать его",
    door: ["Слышу! Бей, я с этой стороны помогу!", "Погоди! По рельсам топот, гости к тебе.", "Давай дальше. Я уже вижу свет."],
  },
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
    arm: "Верстак готов. Собери арбалет или автомат.",
    prints: "Ищи схему минигана: три синих тубуса.",
    up3: "Схема целая! Осталось улучшить верстак.", forge: "Схема целая! Осталось улучшить кузницу.",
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
    tent: "Где тут место под палатку?", who: "Тимур я, плавильщик.", gives: "Держи клинок. Себе ещё накую.",
    bench: "Поставь плавильную печь, тогда и начнём.",
    up2: "Неси сталь, известняк, медь и уголь.",
    titan: "Ищи в карьере серебристые жилы. Это титан.",
    tool: "Титан есть. Сначала сделай из него кирку.",
    mine: "Под двором руда, я такое чую. Строим шахту.",
    last: "Печь гудит, вагонетка катится. Живём.",
    gifts: { coal: "Отложил тебе угля. Лежит на полке.", "": "Отлил тебе слитков. Лежат на полке." },
  },
};
