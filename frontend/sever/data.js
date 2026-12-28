// Static rules of the game: items, recipes, enemies, places and the campaign.
export const SHEET = [
  "axe", "pick", "spear", "vest", "log", "stone", "iron", "berry",
  "med", "chip", "bench", "radio", "floor", "wall", "bandage", "pack",
];

export const ITEMS = {
  log: { name: "Сосновое бревно", max: 20, note: "Ветки можно поднять с земли. Чтобы свалить сосну, нужен топор." },
  stone: { name: "Известняк", max: 20, note: "Мелкие камни собирают руками. Валуны разбивают киркой." },
  iron: { name: "Железная руда", max: 20, note: "Рыжие жилы в карьере. Нужна кирка." },
  fiber: { name: "Растительное волокно", max: 20, note: "Из сухой травы. Идёт на верёвку и ткань." },
  rope: { name: "Верёвка", max: 20, note: "Для рюкзака, копья и одежды." },
  cloth: { name: "Ткань", max: 20, note: "Для бинтов и одежды." },
  hide: { name: "Шкура", max: 20, note: "Снимается с оленей и волков." },
  nails: { name: "Гвозди", max: 20, note: "Лежат в ящиках и карманах заражённых." },
  tape: { name: "Изолента", max: 20, note: "Для сложных вещей. Ищите в ящиках." },
  bolts: { name: "Болты", max: 20, note: "Для верстака и рации. Ищите в ящиках." },
  chip: { name: "Плата", max: 5, note: "Из красных ящиков в депо. Нужна для рации. При гибели сохраняется." },
  berry: { name: "Ягоды", max: 20, note: "Немного еды и воды.", food: 8, water: 5, hp: 2, sound: "eat" },
  meat: { name: "Сырое мясо", max: 10, note: "Пожарьте на костре. Сырым есть опасно.", food: 10, hp: -6, sound: "eat" },
  roast: { name: "Жареное мясо", max: 10, note: "Сытная еда с костра.", food: 36, hp: 12, sound: "eat" },
  can: { name: "Консервы", max: 10, note: "Бобы. Вкус из прошлой жизни.", food: 26, hp: 5, sound: "eat" },
  water: { name: "Бутылка воды", max: 10, note: "Чистая вода. Дома пить можно из колодца.", water: 40, sound: "drink" },
  bandage: { name: "Бинт", max: 10, note: "Восстанавливает 25 здоровья.", hp: 25, quick: true, sound: "bandage" },
  med: { name: "Аптечка", max: 5, note: "Восстанавливает 60 здоровья.", hp: 60, quick: true, sound: "bandage" },
  bat: { name: "Бита", slot: "weapon", dmg: 20, rate: 0.62, reach: 1.75, wear: 60, note: "Надёжная, пока не треснет." },
  axe: { name: "Топор", slot: "weapon", dmg: 16, rate: 0.7, reach: 1.7, wear: 45, note: "Рубит сосны. При добыче герой сам берёт его из рюкзака." },
  pick: { name: "Кирка", slot: "weapon", dmg: 15, rate: 0.75, reach: 1.7, wear: 45, note: "Разбивает валуны и железные жилы. При добыче герой сам берёт её из рюкзака." },
  spear: { name: "Копьё", slot: "weapon", dmg: 24, rate: 0.72, reach: 2.5, wear: 50, note: "Достаёт раньше, чем враг успеет ударить." },
  machete: { name: "Мачете", slot: "weapon", dmg: 34, rate: 0.52, reach: 1.8, wear: 80, note: "Лучшее оружие ближнего боя в этих краях." },
  cap: { name: "Шапка", slot: "head", def: 4, note: "Тёплая вязаная шапка." },
  jacket: { name: "Куртка", slot: "body", def: 8, note: "Старая куртка на меху." },
  vest: { name: "Бронежилет", slot: "body", def: 26, note: "Железные пластины под тканью." },
  jeans: { name: "Джинсы", slot: "legs", def: 5, note: "Потёртые, но крепкие." },
  boots: { name: "Ботинки", slot: "feet", def: 4, note: "Не промокают." },
  pack: { name: "Рюкзак", slot: "back", note: "Открывает ещё 15 ячеек." },
};
export const SLOTS = {
  weapon: "Оружие", back: "Рюкзак", quick: "Быстрый слот",
  head: "Голова", body: "Тело", legs: "Ноги", feet: "Обувь",
};

// Standing scenery needs the right tool. Everything else is picked by hand.
export const NODES = {
  tree: { name: "Сосна", tool: "axe", hits: 4, gives: ["log", 4], xp: 8 },
  rock: { name: "Валун", tool: "pick", hits: 4, gives: ["stone", 4], xp: 8 },
  ore: { name: "Железная жила", tool: "pick", hits: 4, gives: ["iron", 3], xp: 10 },
  stick: { name: "Ветка", gives: ["log", 1], xp: 2 },
  pebble: { name: "Известняк", gives: ["stone", 1], xp: 2 },
  grass: { name: "Сухая трава", gives: ["fiber", 2], xp: 2 },
  bush: { name: "Ягодный куст", gives: ["berry", 3], xp: 2 },
};

export const RECIPES = {
  axe: { cost: { log: 3, stone: 3 } },
  pick: { cost: { log: 3, stone: 3 } },
  rope: { cost: { fiber: 3 } },
  cloth: { cost: { fiber: 4 } },
  bandage: { cost: { cloth: 1, berry: 1 } },
  spear: { cost: { log: 4, stone: 2, rope: 1 } },
  pack: { cost: { hide: 2, rope: 3, cloth: 2 } },
  cap: { cost: { cloth: 3, rope: 1 } },
  bat: { cost: { log: 5, nails: 2 } },
  med: { cost: { bandage: 2, berry: 3, tape: 1 } },
  machete: { cost: { iron: 6, log: 2, tape: 1 }, bench: true },
  vest: { cost: { iron: 8, hide: 2, tape: 2 }, bench: true },
};
export const BUILDS = {
  floor: { name: "Настил", cost: { log: 2 }, note: "Пол для новой комнаты." },
  wall: { name: "Стена", cost: { log: 3 }, note: "Задерживает заражённых. Поворот: R." },
  box: { name: "Ящик", cost: { log: 6, nails: 2 }, note: "Ещё 15 ячеек для хранения.", once: false },
  bench: { name: "Верстак", cost: { log: 6, stone: 4, nails: 4 }, note: "Открывает мачете, бронежилет и рацию.", once: true },
  radio: { name: "Радиостанция", cost: { chip: 3, iron: 6, bolts: 4, tape: 2 }, note: "Передайте координаты спасателям.", once: true, bench: true },
};

export const FOES = {
  walker: { name: "Зомби", hp: 40, speed: 1.35, hit: 8, sight: 6.5, delay: 1.5, size: 1, xp: 14, loot: { cloth: 0.5, nails: 0.5, rope: 0.3, water: 0.2, can: 0.2 } },
  runner: { name: "Бегун", hp: 30, speed: 3.7, hit: 6, sight: 8.5, delay: 1.1, size: 0.96, xp: 18, loot: { cloth: 0.6, bandage: 0.45, tape: 0.3 } },
  heavy: { name: "Громила", hp: 110, speed: 1.1, hit: 19, sight: 6.5, delay: 1.9, size: 1.24, xp: 32, loot: { bolts: 0.8, nails: 0.8, tape: 0.5, can: 0.5 } },
  boss: { name: "Смотритель", hp: 320, speed: 1.75, hit: 24, sight: 9, delay: 1.7, size: 1.45, xp: 90, loot: { med: 1, tape: 1, bolts: 1, can: 1 } },
  wolf: { name: "Волк", hp: 34, speed: 4, hit: 7, sight: 7, delay: 1.2, size: 1, xp: 16, animal: true, loot: { meat: 1, hide: 1 } },
  deer: { name: "Олень", hp: 20, speed: 5.3, hit: 0, sight: 5.2, delay: 1, size: 1, xp: 10, animal: true, timid: true, loot: { meat: 1, hide: 1 } },
};

export const ZONES = [
  { name: "Старый дом", risk: "Дом", info: "Крыша над головой, колодец и костёр", at: [27, 66], marks: ["tree", "rock", "crate"] },
  { name: "Сосновый бор", risk: "Легко", info: "Сосны, олени, первые стаи", at: [46, 33], marks: ["tree", "deer", "wolf", "zombie", "crate", "rock"] },
  { name: "Ржавый карьер", risk: "Средне", info: "Железо, камень и громилы", at: [66, 63], marks: ["ore", "rock", "zombie", "wolf", "crate", "tree"] },
  { name: "Грузовое депо", risk: "Опасно", info: "Платы для рации и Смотритель", at: [82, 27], marks: ["crate", "zombie", "tree"] },
];

export const LOOT = {
  crate: { nails: [2, 5, 0.8], rope: [1, 3, 0.5], cloth: [1, 3, 0.5], tape: [1, 2, 0.45], bolts: [1, 3, 0.45], can: [1, 2, 0.4], water: [1, 2, 0.4], bandage: [1, 2, 0.35] },
};

// Chapters. A task counts an event; "fresh" tasks start counting with the step.
const t = (key, n, text, goal, extra) => ({ key, n, text, goal, ...extra });
export const CHAPTERS = [
  { title: "Заселение", story: "Вы очнулись у разбитого пикапа. Рядом кто-то шевелится.", steps: [
    { say: "Как же болит голова... Где я?", tasks: [t("open:truck", 1, "Осмотреть пикап", "truck")] },
    { say: "Бита! Уже спокойнее.", tasks: [t("equip:weapon", 1, "Вооружиться битой", "bag")] },
    { say: "Он поднимается... Надо бить первым.", tasks: [t("kill", 1, "Убить зомби", "foe", { fresh: true })] },
    { tasks: [t("get:berry", 3, "Собрать ягоды", "bush", { fresh: true })] },
    { tasks: [t("eat", 1, "Съесть ягоды", "bag", { fresh: true })] },
  ] },
  { title: "Порядок дома", story: "За деревьями стоит брошенный дом. Стены ещё держатся.", steps: [
    { tasks: [t("house", 1, "Осмотреть дом", "house"), t("kill:home", 1, "Зачистить дом", "foe")] },
    { say: "Тут можно жить. Но сперва порядок.", tasks: [t("open:chest", 1, "Осмотреть ящик", "chest")] },
    { tasks: [t("get:stone", 3, "Собрать известняк", "pebble", { fresh: true }), t("get:log", 3, "Собрать брёвна", "stick", { fresh: true }), t("get:fiber", 4, "Собрать волокно", "grass", { fresh: true })] },
  ] },
  { title: "Свои руки", story: "Голыми руками сосну не свалить. Нужны инструменты.", steps: [
    { tasks: [t("craft:axe", 1, "Сделать топор", "craft:axe")] },
    { say: "Острый. То, что надо.", tasks: [t("cut:tree", 2, "Срубить сосны", "tree")] },
    { tasks: [t("craft:pick", 1, "Сделать кирку", "craft:pick")] },
    { tasks: [t("cut:rock", 2, "Разбить валуны", "rock")] },
  ] },
  { title: "Тихая охота", story: "Олени пугливы. Подкрадывайтесь пригнувшись.", steps: [
    { say: "Сосновый бор рядом. Там должна быть дичь.", tasks: [t("zone:1", 1, "Дойти до Соснового бора", "zone:1")] },
    { say: "Пригнусь, чтобы не спугнуть.", tasks: [t("kill:deer", 2, "Добыть оленей", "deer")] },
    { tasks: [t("roast", 2, "Пожарить мясо на костре", "fire"), t("craft:pack", 1, "Сшить рюкзак", "craft:pack")] },
  ] },
  { title: "Шорох в бору", story: "Ночью из бора доносились шаги. Много шагов.", steps: [
    { tasks: [t("craft:spear", 1, "Сделать копьё", "craft:spear")] },
    { tasks: [t("kill:1", 6, "Убить заражённых в бору", "foe:1", { fresh: true }), t("open:crate", 2, "Обыскать ящики", "crate:1", { fresh: true })] },
  ] },
  { title: "Ржавая жила", story: "Для брони и рации нужно железо. Его много в старом карьере.", steps: [
    { tasks: [t("get:iron", 9, "Добыть железо в карьере", "ore:2", { fresh: true })] },
    { tasks: [t("build:bench", 1, "Построить верстак дома", "build:bench")] },
    { tasks: [t("craft:machete", 1, "Выковать мачете", "craft:machete")] },
  ] },
  { title: "Хозяин депо", story: "Смотритель до сих пор охраняет склад. В красных ящиках лежат платы.", steps: [
    { say: "Аптечки, вода, оружие. Проверю всё ещё раз.", tasks: [t("kill:boss", 1, "Победить Смотрителя", "boss:3"), t("get:chip", 3, "Найти платы", "cache:3")] },
  ] },
  { title: "На связи", story: "Сигнал услышат не только спасатели.", steps: [
    { tasks: [t("build:radio", 1, "Построить радиостанцию", "build:radio")] },
    { say: "Запасусь бинтами. Будет шумно.", tasks: [t("signal", 1, "Включить радиостанцию", "radio")] },
    { tasks: [t("wave", 3, "Отбить волны заражённых", "foe", { fresh: true })] },
  ] },
];
export const STEPS = CHAPTERS.flatMap((c, chapter) => c.steps.map((s) => ({ ...s, chapter })));
export const LOOKS = {
  skin: [0xe2b08c, 0xc98f68, 0x9a6544, 0x6b4430, 0xf0c9ab],
  tone: [0x2a1d17, 0x5a3820, 0x8f5a2b, 0xb98a4a, 0x7b7a78, 0x8c3419],
  hair: ["Короткая", "Ёжик", "Ирокез", "Хвост", "Длинная", "Без волос"],
  beard: ["Нет", "Щетина", "Борода", "Усы"],
};
