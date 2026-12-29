// The companion's head without the DOM or WebGL: characters, phrases, orders and refusals.
import { ITEMS } from "./data.js";
import { make } from "./inventory.js";

// The companion rests for now: the game plays without him and s.buddy in the save stays as it was.
// Set to true to bring him back.
export const ENABLED = false;
export const KINDS = {
  calm: { name: "Спокойный", icon: "shield", about: "Бывший спасатель. Осторожный, говорит мало и по делу.", brave: 0.45, chatty: 0.35, look: { skin: 0xd9a47e, hairColor: 0x3a2a1e, hair: 1, beard: 1, top: 0x35566b, trim: 0x9fb4bd, jacket: true, pants: 0x3a4148, boots: 0x2e2620 } },
  joker: { name: "Весельчак", icon: "food", about: "Шутит даже под носом у зомби. С ним не так страшно.", brave: 0.6, chatty: 0.8, look: { skin: 0xe2b08c, hairColor: 0x9a5a24, hair: 0, beard: 0, top: 0xb5782c, trim: 0x5d3c1c, jacket: true, pants: 0x40506a, boots: 0x4a3423 } },
  grump: { name: "Ворчун", icon: "gears", about: "Всем недоволен, но никогда не бросит.", brave: 0.5, chatty: 0.55, look: { skin: 0xc98f68, hairColor: 0x7b7a78, hair: 5, beard: 2, top: 0x5b4a3e, trim: 0x33291f, jacket: true, pants: 0x46443c, boots: 0x2a221c, cap: 0x4b5a44, capTrim: 0x66775c } },
  bold: { name: "Сорвиголова", icon: "sword", about: "Рвётся в бой первым. Иногда зря.", brave: 0.9, chatty: 0.6, look: { skin: 0x9a6544, hairColor: 0x1c1512, hair: 2, beard: 0, top: 0x8c2f2a, trim: 0x2a1c1a, bare: true, pants: 0x2f3338, boots: 0x3a2a20 } },
};
export const BAG = 10;
// A backpack doubles what he can carry.
export const cells = (b) => BAG + (b.gear?.back ? 10 : 0);
export const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));

// Old saves simply get a companion who still has to introduce himself.
export function ensure(s) {
  const b = s.buddy && typeof s.buddy === "object" ? s.buddy : {};
  s.buddy = { on: true, met: false, name: "Кай", kind: "calm", brave: 0.45, chatty: 0.35, hp: 100, food: 90, weapon: null, mats: {}, log: [], ...b, gear: { back: null, head: null, body: null, ...b.gear }, keep: { ...b.keep } };
  for (const [k, o] of Object.entries(s.buddy.gear)) if (o && !ITEMS[o.k]) s.buddy.gear[k] = null;
  if (!KINDS[s.buddy.kind]) s.buddy.kind = "calm";
  if (s.buddy.weapon && !ITEMS[s.buddy.weapon.k]) s.buddy.weapon = null;
  s.buddy.bag = Array.from({ length: cells(s.buddy) }, (_, i) => (ITEMS[b.bag?.[i]?.k] ? b.bag[i] : null));
  if (!b.bag) s.buddy.bag[0] = make("bandage", 2);
  return s.buddy;
}

// Speech. Cyrillic has no \b in regular expressions, so words are padded with spaces.
export const plain = (text) => " " + String(text).toLowerCase().replace(/ё/g, "е").replace(/[^a-zа-я0-9]+/g, " ").trim() + " ";
const has = (t, words) => new RegExp(" (?:" + words + ")").test(t);
const pickOf = (t, table) => Object.keys(table).find((k) => has(t, table[k])) || null;
const FOE = { heavy: "громил|здоров|больш|толст", runner: "бегун|быстр", wolf: "волк", boss: "смотрител|босс|главн", walker: "зомби|мертвец" };
const STUFF = { log: "дерев|ветк|веток|палк|палок|бревн|бревен|дров", stone: "камн|камен|камушк|известняк", berry: "ягод", fiber: "трав|волокн" };
const ITEM = { bandage: "бинт", med: "аптечк", water: "вод|попить|пить", food: "ед|поесть|консерв|мяс|ягод|хавать|хавчик" };
const SPOT = { well: "колод", fire: "костр|костер", house: "дом", cache: "красн", crate: "ящик", truck: "пикап|машин|грузовик", bench: "верстак", chest: "сундук", ahead: "вперед|туда|дальше|развед" };
// Things he may be asked for. Longer names first: "бита с гвоздями" is not a bat.
const THING = { nailbat: "бит\\S* с гвозд", pick: "кирк", axe: "топор", machete: "мачете", spear: "копь", bat: "бит(?:а|у|ы|ой) ", vest: "броник|бронежилет|броню |броня ", pack: "рюкзак", cap: "шапк", med: "аптечк", bandage: "бинт", rope: "верев", cloth: "ткан", roast: "жарен|пожар", smg: "автомат ", pistol: "пистолет", shotgun: "дробовик", rifle: "винтовк", crossbow: "арбалет", minigun: "миниган", arrow: "стрел[ыа] ", ammo: "патрон", nails: "гвозд", tape: "изолент", bolts: "болт", hide: "шкур", gunbench: "оружейн\\S* верстак", saw: "столярн", bench: "верстак", furnace: "печ", smallbox: "маленьк\\S* ящик", radio: "раци|радиостан", siren: "сирен", plank: "доск|досок", steel: "стали |сталь ", ingot: "слит", can: "консерв", meat: "мяс", water: "вод[аыу] " };
const WISH = " (?:мне |нам |бы |тоже |еще |срочно |очень )*(?:нужен|нужн|надо |хочу |хотел|пожар|сдела|смастер|скрафт|изготов|крафт|свари|сшей|собери мне |найди|достань|добудь|принеси|где взять |не хватает )";
const MAKE = " (?:еще |сдела|смастер|скрафт|изготов|крафт|сшей|пожар)";
const NO = " (?:не|нельзя|хватит|перестань|прекрати) ";

export function yesNo(text) {
  const t = plain(text), n = t.trim().split(" ").length;
  if (n > 4) return null;
  if (/^ (?:нет|неа|не надо|не нужно|не сейчас|не хочу|потом|отстань|откажусь|отмена) /.test(t)) return "no";
  if (/^ (?:да|давай|ага|угу|хорошо|ладно|ок|окей|согласен|согласна|можно|конечно|бери|валяй|идет|yes) /.test(t)) return "yes";
  return null;
}
// Where a thing should be taken from, when he was told.
export const fromOf = (text) => { const t = plain(text); return has(t, "у меня |мой |мою |мое ") ? "hero" : has(t, "ящик|сундук|склад|пикап|машин|коробк") ? "box" : null; };
// The few orders that must work at once, without waiting for the server.
// "urgent" ones are taken out of a long sentence too when there is a fight.
export function parse(text) {
  const t = plain(text), order = (what, extra = {}) => ({ do: what, what: null, ...extra });
  if (t.trim() === "") return null;
  const short = t.trim().split(" ").length <= 5, ask = /\?/.test(text);
  const mark = (o, urgent) => o && { ...o, urgent: !!urgent && !ask, short: short && !ask };
  if (has(t, "не (?:отставай|отходи|уходи|бросай)")) return mark(order("follow"), true);
  if (has(t, "тихо |тише |не (?:шуми|нападай|трогай|бей|лезь|атакуй|дерись)|без шума|хватит драться")) return mark(order("quiet"), true);
  // What he wants, not an order: how to get there is up to the companion.
  if (!ask && !has(t, "что |чего |сколько |как |зачем |почему |какой |какая ")) {
    if (has(t, "(?:я |очень )*(?:голод|проголод)|хочу (?:есть|жрать|кушать|хавать)|нужна еда|нужно поесть|надо поесть")) return mark(order("need", { what: "food" }));
    if (has(t, "хочу пить|жажда|нужна вода|надо попить|нужно попить")) return mark(order("need", { what: "water" }));
    if (has(t, "холодно |замерз|мерзну|погреться")) return mark(order("need", { what: "warm" }));
    if (/ не хватает /.test(t) || !new RegExp(NO).test(t)) {
      const what = pickOf(t, THING), self = has(t, "себе ") && what === "spear";
      if (what && !self && new RegExp(WISH).test(t)) return mark(order("need", { what, ...(new RegExp(MAKE).test(t) ? { make: true } : {}) }));
      const raw = !what && has(t, "нужен|нужн|надо ") && pickOf(t, STUFF);
      if (raw) return mark(order("gather", { what: raw }));
    }
  }
  if (new RegExp(NO).test(t)) return null;
  if (has(t, "отходи|отступ|назад |убегай|беги |бежим|уходим|валим |отойди")) return mark(order("back"), true);
  if (has(t, "прикрой|прикрыва|охраня|защища|защити|стереги")) return mark(order("guard"), true);
  if (has(t, "бей |бейте|атак|убей|мочи |напад|нападай|добей|вали (?:его|их)|врежь|дерись|стреляй|в бой ")) return mark(order("attack", { what: pickOf(t, FOE) }), true);
  if (has(t, "лечись|подлечись|полечись|перевяжись|перебинтуйся")) return mark(order("healself"), true);
  if (has(t, "лечи |вылечи|подлечи|полечи|перевяжи|перебинтуй|помоги мне |спасай")) return mark(order("heal"), true);
  if (has(t, "возьми|бери |забери|хватай|держи |надень|прими |подбери")) {
    const what = pickOf(t, THING) || pickOf(t, ITEM) || pickOf(t, STUFF);
    if (what && what !== "food") return mark(order("take", { what, from: fromOf(text) }));
    if (has(t, "оруж")) return mark(order("take"));
  }
  if (has(t, "сделай|смастери|скрафти") && has(t, "копь|оруж|палк")) return mark(order("craft"));
  if (has(t, "дай |давай мне |подай|поделись|отдай|кинь ")) { const what = pickOf(t, ITEM) || pickOf(t, THING); if (what) return mark(order("give", { what })); }
  if (has(t, "собер|набер|принес|добуд|накоп|наруб|нарв|поищи|найди|собирай")) {
    const what = pickOf(t, STUFF);
    return what ? mark(order("gather", { what })) : has(t, "лут|вещ|труп|тел|ящик|все |добыч|карман|бинт|патрон|ед") ? mark(order("loot")) : null;
  }
  if (has(t, "лут|обыщи|обшарь|обыскать|обыскивай")) return mark(order("loot"));
  if (has(t, "сходи|проверь|глянь|посмотри|развед|сбегай|подойди к|иди к |иди в |иди на |иди вперед|иди туда")) { const what = pickOf(t, SPOT); if (what) return mark(order("goto", { what })); }
  if (has(t, "за мной|ко мне|сюда |пошли |пойдем|идем |вернись|возвращайся|рядом |догоняй|следуй|пошел со мной")) return mark(order("follow"), true);
  if (has(t, "стой |стоять|жди |подожди|останься|замри|стоп |постой")) return mark(order("wait"), true);
  return null;
}
// Everything he can be told to do. The server's answer is checked against this list.
export const ORDERS = ["none", "follow", "wait", "guard", "attack", "back", "quiet", "heal", "healself", "loot", "gather", "goto", "craft", "give", "take", "need"];
export function clean(answer) {
  const a = answer && typeof answer === "object" ? answer : {};
  const say = String(a.say || "").replace(/\s*[\u2013\u2014]/g, ",").replace(/\s+/g, " ").trim().slice(0, 220);
  const todo = ORDERS.includes(a.action) ? a.action : "none";
  return { say, do: a.refuse ? "none" : todo, what: a.what ? String(a.what).slice(0, 24) : null, refuse: !!a.refuse };
}

// How much of a fight somebody means for him.
const WEIGHT = { walker: 1, runner: 1.1, wolf: 1.2, heavy: 2.4, boss: 6 };
export const threat = (foes) => foes.reduce((a, f) => a + (f.spec?.timid ? 0 : (WEIGHT[f.kind] ?? (f.spec ? (f.spec.hp * f.spec.hit) / 320 : 1)) * clamp((f.hp ?? 40) / (f.spec?.hp || 40), 0.3)), 0);
export const power = (b) => (b.hp / 100) * (b.weapon ? clamp((ITEMS[b.weapon.k].dmg || 15) / 20, 0.7, 1.8) : 0.45) * (0.7 + b.brave);
// Why he would rather not. Orders that keep him near the hero are never refused.
export function reluctant(b, what, foes) {
  if (!["attack", "loot", "gather", "goto", "need"].includes(what)) return null;
  const danger = threat(foes);
  if (!danger) return b.hp < 20 && what !== "attack" ? "hurt" : null;
  if (b.hp < 42 - b.brave * 25) return "hurt";
  if (danger > power(b) * (what === "attack" ? 4 : 2.6)) return !b.weapon && danger < 3.5 ? "unarmed" : "many";
  return !b.weapon && b.brave < 0.75 && danger > 1.05 ? "unarmed" : null;
}

// What stays in his own bag: only what heals and feeds him.
const KEEP = { bandage: 3, med: 1, water: 1, can: 2, roast: 2, berry: 4 };
export const FOOD = ["roast", "can", "berry"];
export function surplus(bag, own = {}) {
  const left = { ...KEEP };
  // What the hero gave him for himself stays with him.
  for (const k in own) left[k] = (left[k] || 0) + own[k];
  const out = [];
  bag.forEach((o, i) => {
    if (!o) return;
    const keep = Math.min(left[o.k] || 0, o.n);
    if (left[o.k]) left[o.k] -= keep;
    if (o.n > keep) out.push({ i, k: o.k, n: o.n - keep });
  });
  return out;
}
// A weapon the hero carries but does not hold. Tools do not count, they are needed for work.
export const SPARE = ["machete", "nailbat", "spear", "bat"];
export const spareOf = (list) => { for (const k of SPARE) { const i = list.findIndex((o) => o?.k === k); if (i >= 0) return i; } return -1; };

const LINES = {
  hi: { calm: ["Я рядом. Говори, если что."], joker: ["Ну что, напарник, идём портить зомби настроение?"], grump: ["Опять на улицу. Ладно, пошли, пока я не передумал."], bold: ["Наконец-то! Где тут кого бить?"] },
  follow: { calm: ["Иду за тобой.", "Рядом."], joker: ["Бегу, волосы назад!", "Уже хвостиком за тобой."], grump: ["Иду, иду. Не гони.", "Да иду я."], bold: ["Погнали!", "За тобой!"] },
  wait: { calm: ["Жду здесь."], joker: ["Стою как памятник."], grump: ["Постою. Ноги не казённые."], bold: ["Стою. Только недолго!"] },
  guard: { calm: ["Прикрываю."], joker: ["Твоя спина в надёжных руках."], grump: ["Прикрою. Кто, если не я."], bold: ["Никто к тебе не подойдёт!"] },
  attack: { calm: ["Беру на себя.", "Работаю."], joker: ["Эй, красавчик, танцуем?", "Сейчас будет больно!"], grump: ["Ну всё, достали.", "Сам напросился."], bold: ["Давно пора!", "Мой!"] },
  back: { calm: ["Отхожу к тебе."], joker: ["Тактическое бегство!"], grump: ["Давно надо было."], bold: ["Эх... ладно, отхожу."] },
  quiet: { calm: ["Понял, тихо."], joker: ["Тсс. Я мышка."], grump: ["Молчу я, молчу."], bold: ["Скучно, но ладно. Тихо."] },
  loot: { calm: ["Обыщу, что рядом."], joker: ["Шопинг! Обожаю."], grump: ["Опять мне по карманам лазить."], bold: ["Мигом всё соберу!"] },
  gather: { calm: ["Соберу и принесу."], joker: ["Пошёл по грибы. Почти."], grump: ["Нашёл грузчика. Ладно."], bold: ["Быстро сгоняю!"] },
  goto: { calm: ["Схожу, посмотрю."], joker: ["Если не вернусь, мои носки твои."], grump: ["Схожу. Не скучай."], bold: ["Я на разведку!"] },
  make: { calm: ["Сделаю сам."], joker: ["Мастерская открыта!"], grump: ["Ладно, смастерю. Кто, если не я."], bold: ["Легко! Сейчас сделаю."] },
  craft: { calm: ["Сделаю себе копьё."], joker: ["Сейчас будет шедевр из палки."], grump: ["Всё сам, всё сам."], bold: ["Дай мне палку, и я переверну мир!"] },
  hurt: { calm: ["Я ранен, сейчас не вытяну."], joker: ["Из меня и так течёт, давай не сейчас."], grump: ["Ты меня видел? Я еле стою."], bold: ["Рад бы, но еле держусь."] },
  unarmed: { calm: ["Без оружия не полезу."], joker: ["Чем бить, харизмой?"], grump: ["С голыми руками? Сам иди."], bold: ["Дай хоть палку, и я пойду!"] },
  many: { calm: ["Их слишком много для меня одного."], joker: ["Их там целая вечеринка, а я без приглашения."], grump: ["Не полезу. Я ещё пожить хочу."], bold: ["Даже для меня многовато."] },
  persuaded: { calm: ["Хорошо. Доверюсь тебе."], joker: ["Ладно, но похороны за твой счёт."], grump: ["Упрямый. Иду, но я предупреждал."], bold: ["А, была не была!"] },
  kill: { calm: ["Готов.", "Чисто."], joker: ["И так будет с каждым!", "Следующий!"], grump: ["Одним меньше.", "Лежи уже."], bold: ["Есть!", "Кто ещё?"] },
  down: { calm: ["Меня задело..."], joker: ["Кажется, я прилёг..."], grump: ["Ну вот, доигрались..."], bold: ["Это... просто царапина..."] },
  up: { calm: ["Я в порядке. Продолжаем."], joker: ["Я вернулся! Скучал?"], grump: ["Живой я, живой."], bold: ["Меня так просто не взять!"] },
  huh: { calm: ["Не понял. Скажи проще."], joker: ["Это был шифр? Давай попроще."], grump: ["Чего? Говори нормально."], bold: ["Не понял, но звучит круто. Повтори?"] },
  idle: { calm: ["Тихо. Даже слишком.", "Держи глаза открытыми."], joker: ["Знаешь, чем зомби лучше соседей? Не сверлят.", "Если найдёшь кофе, я твой навеки."], grump: ["Сыро, холодно, зомби. Отличный денёк.", "Раньше хоть автобусы ходили."], bold: ["Скукота. Пойдём кого-нибудь найдём?", "Руки чешутся!"] },
  zone: { calm: ["Новое место. Осмотримся."], joker: ["О, экскурсия!"], grump: ["И зачем мы сюда пришли..."], bold: ["Вот тут повеселимся!"] },
};
export const lines = Object.keys(LINES);
export function line(b, key, random = Math.random) {
  const list = LINES[key][b.kind] || LINES[key].calm;
  return list[Math.floor(random() * list.length)];
}
const MANY = (n, one, few, many) => { const a = n % 10, c = n % 100; return n + " " + (a === 1 && c !== 11 ? one : a > 1 && a < 5 && (c < 12 || c > 14) ? few : many); };
export const enemies = (n) => MANY(n, "враг", "врага", "врагов");
