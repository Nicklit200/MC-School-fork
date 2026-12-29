// Static rules of the game: items, recipes, enemies, places and the campaign.
export const SHEET = [
  "axe", "pick", "spear", "vest", "log", "stone", "iron", "berry",
  "med", "chip", "bench", "radio", "floor", "wall", "bandage", "pack",
];

export const ITEMS = {
  log: { name: "Сосновое бревно", max: 20, note: "Ветки можно поднять с земли. Чтобы свалить сосну, нужен топор." },
  birchlog: { name: "Берёзовое бревно", max: 20, note: "Светлое дерево. На столярном столе становится берёзовой доской." },
  oaklog: { name: "Дубовое бревно", max: 20, note: "Тяжёлое и прочное. На столярном столе становится дубовой доской." },
  maplelog: { name: "Кленовое бревно", max: 20, note: "Твёрдое дерево из города. На столярном столе становится кленовой доской." },
  plank: { name: "Сосновая доска", max: 20, keep: true, note: "Обычная доска для стройки и верстаков." },
  birchplank: { name: "Берёзовая доска", max: 20, keep: true, note: "Гладкая и лёгкая. Из неё режут рукояти оружия." },
  oakplank: { name: "Дубовая доска", max: 20, keep: true, note: "Самая прочная доска. Для ворот и приклада винтовки." },
  mapleplank: { name: "Кленовая доска", max: 20, keep: true, note: "Ровная и твёрдая. Из неё собирают большой шкаф." },
  stone: { name: "Известняк", max: 20, note: "Мелкие камни собирают руками. Валуны разбивают киркой." },
  iron: { name: "Железная руда", max: 20, note: "Рыжие жилы в карьере. В печи превращается в слитки." },
  copper: { name: "Медная руда", max: 20, note: "Зелёные жилы в карьере. Из меди делают гильзы и сирену." },
  coal: { name: "Уголь", max: 20, note: "Чёрные глыбы в карьере. Нужен для стали." },
  ingot: { name: "Слиток железа", max: 20, keep: true, note: "Основа для мачете, брони и оружейного верстака." },
  copperbar: { name: "Слиток меди", max: 20, keep: true, note: "Мягкий металл для гильз." },
  steel: { name: "Слиток стали", max: 20, keep: true, note: "Прочный сплав железа и угля. Из него отливают части оружия." },
  spring: { name: "Пружина", max: 10, keep: true, note: "Часть оружия. Отливается в печи." },
  tube: { name: "Ствол", max: 10, keep: true, note: "Часть оружия. Уходит много стали." },
  receiver: { name: "Затвор", max: 10, keep: true, note: "Часть оружия. Самая сложная отливка." },
  plate: { name: "Стальной лист", max: 20, keep: true, note: "Для стен, которые выдержат Орду." },
  casing: { name: "Гильзы", max: 60, keep: true, note: "Отливаются из меди. Для патронов нужен ещё порох." },
  powder: { name: "Порох", max: 20, note: "Лежит в ящиках депо и карьера, бывает у громил." },
  ammo: { name: "Патроны", max: 60, note: "Для пистолета и винтовки." },
  shell: { name: "Дробь", max: 40, note: "Для дробовика." },
  rounds: { name: "Автоматные патроны", max: 120, note: "Со свинцовой пулей. Для автомата и минигана." },
  arrow: { name: "Стрелы", max: 30, note: "Для арбалета. Часть стрел можно вынуть из убитых." },
  lead: { name: "Свинец", max: 20, note: "Серые тяжёлые глыбы в карьере. Для автоматных патронов." },
  sulfur: { name: "Сера", max: 20, note: "Жёлтые глыбы в карьере. С углём даёт порох." },
  plastic: { name: "Пластик", max: 20, note: "Лежит в ящиках депо и карьера. Для сложного оружия и улучшения верстака." },
  fiber: { name: "Растительное волокно", max: 20, note: "Из сухой травы. Идёт на верёвку и ткань." },
  rope: { name: "Верёвка", max: 20, note: "Для рюкзака, копья и одежды." },
  cloth: { name: "Ткань", max: 20, note: "Для бинтов и одежды." },
  hide: { name: "Шкура", max: 20, note: "Снимается с оленей и волков." },
  nails: { name: "Гвозди", max: 20, note: "Лежат в ящиках и карманах заражённых." },
  tape: { name: "Изолента", max: 20, note: "Для сложных вещей. Ищите в ящиках." },
  bolts: { name: "Болты", max: 20, note: "Для верстака и рации. Ищите в ящиках." },
  chip: { name: "Плата", max: 5, note: "Из красных ящиков в депо. Нужна для рации. При гибели сохраняется." },
  berry: { name: "Ягоды", max: 20, note: "Немного еды и воды.", food: 8, water: 5, hp: 2, sound: "eat" },
  meat: { name: "Сырое мясо", max: 10, note: "Пожарьте на костре у дома. Сырым есть опасно: отнимает 6 здоровья.", food: 10, hp: -6, sound: "eat" },
  roast: { name: "Жареное мясо", max: 10, note: "Сытная еда с костра: 36 еды и 12 здоровья.", food: 36, hp: 12, sound: "eat" },
  can: { name: "Консервы", max: 10, note: "Бобы. Вкус из прошлой жизни.", food: 26, hp: 5, sound: "eat" },
  stew: { name: "Тушёнка", max: 10, note: "Мясо в банке. Самая сытная еда в городке.", food: 45, hp: 8, sound: "eat" },
  crackers: { name: "Галеты", max: 20, note: "Сухие, зато не портятся.", food: 14, sound: "eat" },
  choco: { name: "Шоколад", max: 10, note: "Немного сил и хорошего настроения.", food: 18, hp: 5, sound: "eat" },
  jam: { name: "Варенье", max: 10, note: "Домашнее, из чужого погреба.", food: 24, hp: 4, sound: "eat" },
  honey: { name: "Мёд", max: 10, note: "Сладкий и целебный. Стоит в ульях на ферме.", food: 18, hp: 20, sound: "eat" },
  apple: { name: "Яблоко", max: 20, note: "Сад на ферме всё ещё плодоносит.", food: 9, water: 7, sound: "eat" },
  corn: { name: "Кукуруза", max: 20, note: "Растёт на поле у фермы.", food: 11, water: 2, sound: "eat" },
  gourd: { name: "Тыква", max: 5, note: "Тяжёлая, но сытная.", food: 26, water: 10, sound: "eat" },
  // From the stove in the house. buff: what it does, long: for how many seconds.
  skewer: { name: "Мясо с ягодами", max: 5, note: "Горячее мясо в ягодном соусе. После него легко бежать.", food: 48, hp: 15, sound: "eat", buff: "swift", long: 480 },
  broth: { name: "Наваристый бульон", max: 5, note: "Согревает и поднимает на ноги.", food: 34, water: 25, hp: 40, sound: "eat", buff: "tough", long: 480 },
  ragout: { name: "Рагу охотника", max: 5, note: "Мясо с тыквой. После него рука тяжелее.", food: 60, hp: 20, sound: "eat", buff: "fierce", long: 600 },
  porridge: { name: "Каша с мёдом", max: 5, note: "Кукуруза и мёд. С ней легче терпеть удары.", food: 66, hp: 25, sound: "eat", buff: "hard", long: 600 },
  pie: { name: "Яблочный пирог", max: 5, note: "Пахнет домом. Всё в руки само идёт.", food: 80, hp: 15, sound: "eat", buff: "keen", long: 720 },
  soup: { name: "Тыквенный суп", max: 5, note: "Густой, держит сытость до вечера.", food: 78, water: 40, hp: 15, sound: "eat", buff: "full", long: 900 },
  soda: { name: "Лимонад", max: 10, note: "Выдохся, но пить можно.", water: 32, sound: "drink" },
  water: { name: "Бутылка воды", max: 10, note: "Чистая вода. Дома пить можно из колодца.", water: 40, sound: "drink" },
  bandage: { name: "Бинт", max: 10, note: "Восстанавливает 25 здоровья.", hp: 25, quick: true, sound: "bandage" },
  med: { name: "Аптечка", max: 5, note: "Восстанавливает 60 здоровья.", hp: 60, quick: true, sound: "bandage" },
  kit: { name: "Армейская аптечка", max: 3, note: "Восстанавливает 120 здоровья. Лежит в карантине, сейфах и у солдат.", hp: 120, quick: true, sound: "bandage" },
  kevlar: { name: "Кевларовая ткань", max: 10, keep: true, note: "Для брони, которая держит удары горожан." },
  motor: { name: "Электромотор", max: 5, keep: true, note: "Сердце дисковой пилы." },
  battery: { name: "Аккумулятор", max: 5, keep: true, note: "Без него пила не заведётся." },
  disc: { name: "Отрезной диск", max: 10, keep: true, note: "Одного диска хватает на одну решётку." },
  wheel: { name: "Колесо", max: 4, keep: true, note: "Два колеса нужны для велосипеда с багажником." },
  crowbar: { name: "Лом", slot: "weapon", dmg: 27, rate: 0.66, reach: 1.75, wear: 60, note: "Отрывает доски с заколоченных дверей. Герой сам берёт его из рюкзака. Годится и для драки." },
  cutter: { name: "Дисковая пила", keep: true, note: "Режет решётки и засовы. На каждую дверь уходит один отрезной диск. Очень громкая." },
  bat: { name: "Бита", slot: "weapon", dmg: 20, rate: 0.62, reach: 1.75, wear: 60, note: "Надёжная, пока не треснет." },
  nailbat: { name: "Бита с гвоздями", slot: "weapon", dmg: 31, rate: 0.66, reach: 1.75, wear: 70, note: "Для неё нужна целая бита в рюкзаке. Надетую сначала снимите." },
  pistol: { name: "Пистолет", slot: "gun", dmg: 30, rate: 0.4, range: 10, mag: 8, load: 1.3, ammo: "ammo", wear: 220, note: "Лёгкий и быстрый. Шум слышат все вокруг." },
  shotgun: { name: "Дробовик", slot: "gun", dmg: 62, rate: 0.95, range: 6.5, mag: 4, load: 2, ammo: "shell", spread: 0.42, wear: 160, note: "Бьёт сразу по нескольким врагам вблизи." },
  rifle: { name: "Винтовка", slot: "gun", dmg: 58, rate: 0.7, range: 13, mag: 10, load: 1.8, ammo: "ammo", pierce: 2, wear: 260, note: "Дальний бой. Пуля пробивает двоих." },
  crossbow: { name: "Арбалет", slot: "gun", dmg: 55, rate: 0.5, range: 11, mag: 1, quiver: 5, load: 1.2, ammo: "arrow", quiet: true, sound: "bow", wear: 140, note: "Стреляет почти бесшумно. По врагу, который вас не видит, бьёт вдвое сильнее." },
  smg: { name: "Автомат", slot: "gun", dmg: 21, rate: 0.13, range: 11, mag: 30, load: 2, ammo: "rounds", auto: true, sound: "burst", wear: 900, note: "Стреляет очередью, пока держите кнопку." },
  minigun: { name: "Миниган", slot: "gun", dmg: 19, rate: 0.07, range: 11, mag: 120, load: 3.6, ammo: "rounds", auto: true, spin: 0.8, slow: 0.4, pierce: 2, sound: "burst", wear: 3000, note: "Раскручивается почти секунду и замедляет вас, зато косит толпу." },
  axe: { name: "Топор", slot: "weapon", dmg: 16, rate: 0.7, reach: 1.7, wear: 45, note: "Рубит деревья. При добыче герой сам берёт его из рюкзака." },
  pick: { name: "Кирка", slot: "weapon", dmg: 15, rate: 0.75, reach: 1.7, wear: 45, note: "Разбивает валуны и железные жилы. При добыче герой сам берёт её из рюкзака." },
  // One at a time. It is no weapon: it saves the hero once from a zombie that holds him on the road.
  knife: { name: "Нож", slot: "knife", max: 1, one: true, note: "Носят на поясе. Спасает один раз, если зомби схватит вас на дороге через туман. После удара ломается, драться им нельзя." },
  spear: { name: "Копьё", slot: "weapon", dmg: 24, rate: 0.72, reach: 2.5, wear: 50, note: "Достаёт раньше, чем враг успеет ударить." },
  machete: { name: "Мачете", slot: "weapon", dmg: 34, rate: 0.52, reach: 1.8, wear: 80, note: "Лучшее оружие ближнего боя в этих краях." },
  cap: { name: "Шапка", slot: "head", def: 4, note: "Тёплая вязаная шапка." },
  helmet: { name: "Каска", slot: "head", def: 12, note: "Стальная. Горожане бьют по голове." },
  jacket: { name: "Куртка", slot: "body", def: 8, note: "Старая куртка на меху." },
  vest: { name: "Бронежилет", slot: "body", def: 26, note: "Железные пластины под тканью." },
  armor: { name: "Тяжёлый бронежилет", slot: "body", def: 40, note: "Сталь и кевлар. В городке и больнице без него тяжело." },
  jeans: { name: "Джинсы", slot: "legs", def: 5, note: "Потёртые, но крепкие." },
  pads: { name: "Штаны с наколенниками", slot: "legs", def: 12, note: "Кевлар и пластиковые щитки." },
  boots: { name: "Ботинки", slot: "feet", def: 4, note: "Не промокают." },
  berets: { name: "Берцы", slot: "feet", def: 8, note: "Высокие армейские ботинки." },
  pack: { name: "Рюкзак", slot: "back", cells: 15, note: "Открывает ещё 15 ячеек." },
  bigpack: { name: "Большой рюкзак", slot: "back", cells: 25, note: "Открывает ещё 25 ячеек. Для полных полок." },
};
// What a good dish does. Only one works at a time, the next one takes its place.
export const BUFFS = {
  swift: { name: "Лёгкие ноги", icon: "sneak", note: "бег на 15% быстрее, в забеге уклоняетесь проворнее" },
  tough: { name: "Крепкое тело", icon: "heart", note: "на 30 больше здоровья" },
  fierce: { name: "Тяжёлая рука", icon: "sword", note: "удары на четверть сильнее" },
  hard: { name: "Толстая кожа", icon: "shield", note: "раны на пятую часть меньше, и в забеге тоже" },
  keen: { name: "Зоркий глаз", icon: "search", note: "чаще попадается ещё одно бревно, ягода или кусок руды" },
  full: { name: "Сытость", icon: "food", note: "голод и жажда вдвое медленнее" },
};
// Clothes and armour: what the wardrobe in the house takes.
export const WEARS = ["head", "body", "legs", "feet", "back"];
export const SLOTS = {
  weapon: "Оружие", gun: "Огнестрел", knife: "Нож", back: "Рюкзак", quick: "Быстрый слот",
  head: "Голова", body: "Тело", legs: "Ноги", feet: "Обувь",
};

// So long it takes until something that was picked or cut has grown again, in seconds of play.
export const REGROW = 720;
// Standing scenery needs the right tool. Everything else is picked by hand.
// gives: what, how much, and how often one more comes with it.
export const NODES = {
  tree: { name: "Сосна", tool: "axe", hits: 4, gives: ["log", 2, 0.3], xp: 8 },
  birch: { name: "Берёза", tool: "axe", hits: 4, gives: ["birchlog", 2, 0.3], xp: 9 },
  oak: { name: "Дуб", tool: "axe", hits: 6, gives: ["oaklog", 2, 0.3], xp: 12 },
  maple: { name: "Клён", tool: "axe", hits: 7, gives: ["maplelog", 2, 0.3], xp: 16 },
  rock: { name: "Валун", tool: "pick", hits: 4, gives: ["stone", 2, 0.3], xp: 8 },
  ore: { name: "Железная жила", tool: "pick", hits: 4, gives: ["iron", 2], xp: 10 },
  copper: { name: "Медная жила", tool: "pick", hits: 4, gives: ["copper", 2], xp: 10 },
  coal: { name: "Угольная глыба", tool: "pick", hits: 3, gives: ["coal", 2], xp: 9 },
  lead: { name: "Свинцовая глыба", tool: "pick", hits: 4, gives: ["lead", 2], xp: 10 },
  sulfur: { name: "Серная глыба", tool: "pick", hits: 3, gives: ["sulfur", 2], xp: 10 },
  stick: { name: "Ветка", gives: ["log", 1], xp: 2 },
  pebble: { name: "Известняк", gives: ["stone", 1], xp: 2 },
  grass: { name: "Сухая трава", gives: ["fiber", 1, 0.3], xp: 2 },
  bush: { name: "Ягодный куст", gives: ["berry", 1, 0.3], xp: 2 },
  // On the farm.
  maize: { name: "Кукуруза", gives: ["corn", 1, 0.3], xp: 2 },
  patch: { name: "Тыква", gives: ["gourd", 1], xp: 3 },
  fruit: { name: "Яблоня", gives: ["apple", 2], xp: 3 },
};

export const RECIPES = {
  axe: { cost: { log: 3, stone: 3 } },
  pick: { cost: { log: 3, stone: 3 } },
  rope: { cost: { fiber: 3 } },
  cloth: { cost: { fiber: 4 } },
  bandage: { cost: { cloth: 1, berry: 1 } },
  knife: { cost: { stone: 2, log: 1, cloth: 1 } },
  spear: { cost: { log: 4, stone: 2, rope: 1 } },
  pack: { cost: { hide: 2, rope: 3, cloth: 2 } },
  cap: { cost: { cloth: 3, rope: 1 } },
  bat: { cost: { log: 5, nails: 2 } },
  med: { cost: { bandage: 2, berry: 3, tape: 1 } },
  nailbat: { cost: { bat: 1, nails: 6 } },
  // On the stove in the house.
  skewer: { cost: { meat: 2, berry: 3, log: 1 }, at: "stove" },
  // The water comes from the well in the yard.
  broth: { cost: { meat: 3, log: 1 }, at: "stove" },
  ragout: { cost: { meat: 3, gourd: 1, log: 1 }, at: "stove" },
  porridge: { cost: { corn: 4, honey: 1, log: 1 }, at: "stove" },
  pie: { cost: { apple: 4, corn: 2, honey: 1, log: 1 }, at: "stove" },
  soup: { cost: { gourd: 2, corn: 2, log: 1 }, at: "stove" },
  machete: { cost: { ingot: 3, log: 2, tape: 1 }, at: "bench" },
  vest: { cost: { ingot: 5, hide: 2, tape: 2 }, at: "bench" },
  crowbar: { cost: { ingot: 3, tape: 1 }, at: "bench" },
  cutter: { cost: { motor: 1, battery: 1, disc: 2, steel: 3, plastic: 2 }, at: "bench" },
  bigpack: { cost: { pack: 1, hide: 4, cloth: 5, rope: 4 }, at: "bench" },
  helmet: { cost: { steel: 3, hide: 1, cloth: 2 }, at: "bench" },
  armor: { cost: { vest: 1, kevlar: 4, steel: 4, tape: 2 }, at: "bench" },
  pads: { cost: { jeans: 1, kevlar: 2, plastic: 2 }, at: "bench" },
  berets: { cost: { boots: 1, kevlar: 1, hide: 2 }, at: "bench" },
  // Machines work while the hero is busy elsewhere. "sec" is per batch.
  plank: { cost: { log: 1 }, at: "saw", sec: 5 },
  birchplank: { cost: { birchlog: 1 }, at: "saw", sec: 7 },
  oakplank: { cost: { oaklog: 2 }, at: "saw", sec: 12 },
  mapleplank: { cost: { maplelog: 2 }, at: "saw", sec: 15 },
  ingot: { cost: { iron: 2, log: 1 }, at: "furnace", sec: 8 },
  copperbar: { cost: { copper: 2, log: 1 }, at: "furnace", sec: 8 },
  steel: { cost: { ingot: 2, coal: 2 }, at: "furnace", sec: 14 },
  spring: { cost: { steel: 1 }, at: "furnace", sec: 8 },
  tube: { cost: { steel: 2, coal: 1 }, at: "furnace", sec: 16 },
  receiver: { cost: { steel: 2, ingot: 1, coal: 1 }, at: "furnace", sec: 18 },
  plate: { cost: { ingot: 2 }, at: "furnace", sec: 8 },
  casing: { cost: { copperbar: 1 }, at: "furnace", sec: 6, n: 12 },
  disc: { cost: { steel: 1, stone: 2 }, at: "furnace", sec: 12, n: 2 },
  powder: { cost: { sulfur: 1, coal: 1 }, at: "gunbench", n: 3 },
  ammo: { cost: { casing: 6, powder: 1 }, at: "gunbench", n: 6 },
  shell: { cost: { casing: 4, powder: 1, nails: 2 }, at: "gunbench", n: 4 },
  pistol: { cost: { tube: 1, receiver: 1, spring: 1, birchplank: 1, tape: 1 }, at: "gunbench" },
  shotgun: { cost: { tube: 2, receiver: 1, spring: 1, birchplank: 3, bolts: 2 }, at: "gunbench" },
  rifle: { cost: { tube: 2, receiver: 2, spring: 2, oakplank: 3, bolts: 4 }, at: "gunbench" },
  // "lvl" is the level the station needs.
  crossbow: { cost: { birchplank: 3, spring: 2, rope: 2, ingot: 1 }, at: "gunbench", lvl: 2 },
  arrow: { cost: { plank: 1, nails: 2 }, at: "gunbench", lvl: 2, n: 6 },
  smg: { cost: { tube: 2, receiver: 2, spring: 3, plastic: 4, oakplank: 1 }, at: "gunbench", lvl: 2 },
  rounds: { cost: { casing: 6, powder: 1, lead: 1 }, at: "gunbench", lvl: 2, n: 15 },
  minigun: { cost: { tube: 6, receiver: 3, spring: 4, plastic: 6, chip: 1 }, at: "gunbench", lvl: 3 },
};
export const BUILDS = {
  floor: { name: "Настил", cost: { log: 2 }, note: "Пол для новой комнаты." },
  wall: { name: "Стена", cost: { log: 3 }, note: "Задерживает заражённых. Стену можно улучшить и починить, а сломанную собрать заново." },
  loop: { name: "Стена с бойницей", cost: { log: 2, plank: 2, nails: 2 }, note: "Через щель можно стрелять и бить копьём, а враг вас не достанет." },
  gate: { name: "Ворота", cost: { oakplank: 2, log: 2, nails: 2, bolts: 1 }, note: "Пропускают только вас. Через щель в створке тоже можно стрелять." },
  bench: { name: "Верстак", cost: { log: 6, stone: 4, nails: 4 }, hand: true, note: "Делается руками и ставится на базе. На нём создают печь, оружейный верстак, мачете и бронежилет.", once: true },
  // Knocked together by hand: listed with the things the hero makes alone.
  smallbox: { name: "Маленький ящик", cost: { log: 4 }, cells: 10, hand: true, note: "10 ячеек для хранения. Делается руками и ставится на базе.", once: false },
  box: { name: "Ящик", cost: { plank: 5, nails: 2 }, note: "Ещё 15 ячеек для хранения.", cells: 15, once: false },
  wardrobe: { name: "Большой шкаф", cost: { mapleplank: 6, bolts: 4, nails: 4 }, note: "30 ячеек. Сюда поместится всё, что вы унесли из городка.", cells: 30, once: false },
  saw: { name: "Столярный стол", cost: { log: 8, iron: 2, nails: 4 }, note: "Распиливает брёвна на доски. Какое дерево положите, такая доска и выйдет.", once: true, at: "bench" },
  furnace: { name: "Плавильная печь", cost: { stone: 12, iron: 3 }, note: "Плавит руду в слитки, варит сталь и отливает части оружия.", once: true, at: "bench" },
  gunbench: { name: "Оружейный верстак", cost: { ingot: 4, plank: 6, bolts: 4 }, note: "Здесь собирают оружие из частей и снаряжают патроны.", once: true, at: "bench" },
  siren: { name: "Сирена", cost: { ingot: 2, copperbar: 1, tape: 1 }, note: "Созывает Орду, когда вы готовы. За победу есть награда.", once: true, at: "bench" },
  bike: { name: "Велосипед с багажником", cost: { wheel: 2, ingot: 4, bolts: 4, tape: 1 }, note: "Едет с вами на вылазку и ждёт у границы. 15 ячеек багажника возвращаются домой вместе с вами.", cells: 15, once: true, at: "bench" },
  radio: { name: "Радиостанция", cost: { chip: 3, ingot: 4, bolts: 4, tape: 2 }, note: "Передайте координаты спасателям.", once: true, at: "bench" },
};
// What it takes to put a broken wall of the old house together again.
export const MEND = { log: 4, nails: 2 };
// What came with the house. He may put it elsewhere and turn it, but it cannot be taken apart.
export const LOOSE = { chest: "Маленький ящик", fire: "Костёр", sofa: "Диван", stove: "Кухонная плита", cabinet: "Шкаф для одежды", table: "Стол", chair: "Стул", rug: "Ковёр", board: "Доска с планами", junk: "Куча хлама", tire: "Старые шины", barrel: "Бочка", stump: "Пенёк" };
// Level two takes a rescued specialist, level three also a full blueprint.
export const PRINTS = 3;
export const LEVELS = {
  gunbench: [
    { who: "gunsmith", cost: { steel: 4, oakplank: 4, plastic: 4, bolts: 4 }, gives: ["crossbow", "arrow", "smg", "rounds"] },
    { who: "gunsmith", prints: PRINTS, cost: { steel: 8, plastic: 8, lead: 6, chip: 1 }, gives: ["minigun"] },
  ],
};
export const FOLK = { gunsmith: { name: "Семён", job: "оружейник", place: "депо", home: ["Палатка Семёна", "Дом Семёна"] } };
// Stations that turn what lies inside into something else, one batch at a time.
export const MACHINES = ["saw", "furnace"];
export const isTree = (t) => t === "tree" || t === "birch" || t === "oak" || t === "maple";
// Where a thing is made: by hand, at a station, or with the wall button.
export const madeAt = (k) => (RECIPES[k] ? RECIPES[k].at || "items" : BUILDS[k].hand ? "items" : BUILDS[k].at || "build");
// One point per level, ten ranks each: even a hundred levels do not fill everything, so choose.
// The tree: a skill opens once the one above it has a few ranks.
export const BRANCHES = [["Добыча", ["wood", "mine", "craft"]], ["База", ["smelt", "build"]], ["Тело", ["health", "live", "quiet"]], ["Бой", ["melee", "shoot"]], ["Вылазка", ["lock"]]];
// How far the burglar has to be trained.
export const HEAVY = 3, SAFES = 5;
export const GATE = 3;
export const RANKS = 10;
export const TOP = 100;
export const SKILLS = {
  wood: { name: "Дровосек", art: "axe", step: "Дерево рубится быстрее", five: "Иногда с дерева падает ещё одно бревно", ten: "Каждое дерево даёт на бревно больше" },
  mine: { name: "Рудокоп", art: "pick", step: "Камень и руда добываются быстрее", five: "Иногда жила даёт на один кусок больше", ten: "В породе изредка попадается готовый слиток" },
  craft: { name: "Мастер", icon: "gears", step: "Инструменты и оружие изнашиваются медленнее", five: "Можно чинить инструменты и оружие ближнего боя", ten: "Можно чинить огнестрел" },
  smelt: { name: "Плавильщик", icon: "fire", step: "Печь и столярный стол работают быстрее", five: "В станок входит сырьё на 15 вещей вместо 10", ten: "Иногда из станка выходит вдвое больше" },
  build: { name: "Строитель", icon: "wall", step: "Стены лучше держат удары", five: "Каждый второй ремонт бесплатный", ten: "Враги ранят себя о ваши стены" },
  health: { name: "Здоровье", icon: "heart", step: "Больше здоровья", five: "Бинты и аптечки лечат на четверть сильнее", ten: "Раз за вылазку вы поднимаетесь после смертельного удара" },
  live: { name: "Выживание", icon: "food", step: "Голод и жажда наступают медленнее", five: "Еда и вода дают на четверть больше", ten: "В рюкзаке появляется ещё один ряд" },
  melee: { name: "Ближний бой", icon: "sword", step: "Удары сильнее", five: "Удар может оглушить врага", ten: "Если держать кнопку удара, каждый четвёртый удар мощный" },
  shoot: { name: "Стрелок", icon: "gun", step: "Перезарядка быстрее", five: "Выстрелы слышно не так далеко", ten: "Первый выстрел после паузы в полтора раза сильнее" },
  lock: { name: "Взломщик", icon: "lock", step: "Двери и сейфы вскрываются быстрее", three: "Дисковой пилой можно вскрывать решётки", five: "Можно вскрывать сейфы", ten: "Взлом почти не слышно" },
  quiet: { name: "Тихий шаг", icon: "sneak", step: "Враги замечают вас хуже", five: "Пригнувшись, вы идёте быстрее", ten: "Обыск ящиков никто не слышит" },
};
// What a worn thing needs to be as good as new.
export const FIXES = {
  axe: { log: 1, stone: 1 }, pick: { log: 1, stone: 1 }, spear: { log: 1, stone: 1 }, bat: { log: 1 }, nailbat: { log: 1, nails: 2 }, machete: { ingot: 1 },
  crowbar: { ingot: 1 }, pistol: { steel: 1 }, shotgun: { steel: 1, bolts: 1 }, rifle: { steel: 2 },
  crossbow: { birchplank: 1 }, smg: { steel: 2 }, minigun: { steel: 4 },
};
// Where raw things come from. Recipes add their own workplace.
export const FROM = {
  log: "ветки на земле, сосны топором", birchlog: "берёзы в Сосновом бору, топор", oaklog: "дубы на Тихой ферме, топор", maplelog: "клёны в городке и у больницы, топор", stone: "камни на земле, валуны киркой", iron: "рыжие жилы в карьере, кирка", copper: "зелёные жилы в карьере, кирка", coal: "чёрные глыбы в карьере, кирка",
  fiber: "сухая трава", hide: "олени и волки в бору", meat: "олени и волки в бору", nails: "ящики, карманы зомби", tape: "ящики в бору, карьере и депо", bolts: "ящики, громилы", powder: "ящики карьера и депо, громилы", lead: "серые глыбы в карьере, кирка", sulfur: "жёлтые глыбы в карьере, кирка", plastic: "ящики депо и карьера",
  jeans: "шкафы и чемоданы", boots: "шкафы и чемоданы", stew: "магазины, склады и подвалы городка", crackers: "магазины и кухни", choco: "магазины, столы, шкафчики", jam: "погреба и кухни", honey: "ульи на ферме", apple: "яблони на ферме", corn: "поле на ферме", gourd: "огород на ферме", soda: "магазины, холодильники", kit: "карантин больницы, сейфы, солдаты",
  kevlar: "полиция, карантин больницы, полицейские и солдаты", motor: "запчасти автосервиса в городке, сарай на ферме", battery: "багажники, гаражи, автосервис", disc: "гаражи, котельная больницы, печь", wheel: "старые шины, багажники, гаражи", helmet: "полиция, солдаты", pads: "шкафы за закрытыми дверями", berets: "полиция, армейские грузовики",
  chip: "красные ящики в депо", berry: "ягодные кусты", roast: "сырое мясо жарят на костре у дома", can: "ящики, карманы зомби", water: "ящики и полки, дома пьют прямо из колодца", spring: "изредка ящики депо", ammo: "ящики в бору и депо, награда за Орду",
};
// Walls, embrasures and gates share these grades.
export const FORT = ["wall", "loop", "gate"];
export const GRADES = [
  { name: "Дерево", hp: 90, fix: { log: 1 } },
  { name: "Кирпич", hp: 220, cost: { stone: 4 }, fix: { stone: 2 } },
  { name: "Сталь", hp: 500, cost: { plate: 1, bolts: 1 }, fix: { ingot: 1 } },
];

export const FOES = {
  walker: { name: "Зомби", hp: 40, speed: 1.35, hit: 8, sight: 6.5, delay: 1.5, size: 1, xp: 14, loot: { cloth: 0.35, nails: 0.3, rope: 0.2, water: 0.14, can: 0.14 } },
  runner: { name: "Бегун", hp: 30, speed: 3.7, hit: 6, sight: 8.5, delay: 1.1, size: 0.96, xp: 18, loot: { cloth: 0.4, bandage: 0.45, tape: 0.2 } },
  heavy: { name: "Громила", hp: 110, speed: 1.1, hit: 19, sight: 6.5, delay: 1.9, size: 1.24, xp: 32, loot: { bolts: 0.5, nails: 0.5, tape: 0.35, can: 0.35, powder: 0.4 } },
  boss: { name: "Смотритель", hp: 320, speed: 1.75, hit: 24, sight: 9, delay: 1.7, size: 1.45, xp: 90, loot: { med: 1, tape: 1, bolts: 1, can: 1 } },
  wolf: { name: "Волк", hp: 34, speed: 4, hit: 7, sight: 7, delay: 1.2, size: 1, xp: 16, animal: true, loot: { meat: 1, hide: 1 } },
  // The big places. Without armour a few blows are enough.
  farmer: { name: "Фермер", hp: 60, speed: 1.6, hit: 14, sight: 7, delay: 1.35, size: 1, xp: 20, loot: { nails: 0.3, rope: 0.25, apple: [1, 1, 0.3], corn: [1, 1, 0.25], cloth: 0.25 } },
  citizen: { name: "Горожанин", hp: 75, speed: 1.9, hit: 19, sight: 8, delay: 1.25, size: 1, xp: 24, loot: { cloth: 0.3, tape: [1, 1, 0.18], nails: 0.2, can: [1, 1, 0.14], choco: [1, 1, 0.12], bandage: [1, 1, 0.15] } },
  sprinter: { name: "Спринтер", hp: 55, speed: 4.05, hit: 14, sight: 10, delay: 1, size: 0.97, xp: 30, quick: true, loot: { cloth: 0.4, bandage: [1, 2, 0.35], soda: [1, 1, 0.3], tape: [1, 1, 0.25] } },
  cop: { name: "Полицейский", hp: 150, speed: 1.75, hit: 24, sight: 8.5, delay: 1.35, size: 1.06, xp: 55, armor: 0.25, loot: { ammo: [3, 8, 0.8], bandage: [1, 1, 0.35], kevlar: [1, 1, 0.35], tape: [1, 1, 0.3] } },
  brute: { name: "Мясник", hp: 280, speed: 1.45, hit: 36, sight: 7.5, delay: 1.8, size: 1.34, xp: 90, big: true, loot: { stew: [1, 3, 0.7], bolts: [1, 3, 0.6], steel: [1, 2, 0.4], med: [1, 1, 0.3], powder: [2, 4, 0.5] } },
  patient: { name: "Пациент", hp: 65, speed: 2.5, hit: 17, sight: 7, delay: 1.1, size: 0.97, xp: 26, loot: { bandage: [1, 2, 0.45], cloth: 0.35 } },
  medic: { name: "Санитар", hp: 130, speed: 1.9, hit: 24, sight: 8, delay: 1.3, size: 1.06, xp: 48, loot: { bandage: [1, 3, 0.7], med: [1, 1, 0.3], tape: [1, 1, 0.3] } },
  soldier: { name: "Солдат", hp: 190, speed: 1.8, hit: 28, sight: 9, delay: 1.35, size: 1.08, xp: 75, armor: 0.3, loot: { rounds: [6, 18, 0.8], ammo: [3, 8, 0.5], kevlar: [1, 1, 0.45], kit: [1, 1, 0.08], stew: [1, 1, 0.4] } },
  zero: { name: "Нулевой пациент", hp: 900, speed: 2.1, hit: 42, sight: 11, delay: 1.5, size: 1.55, xp: 320, big: true, boss: true, loot: { kit: [1, 2, 1], chip: [2, 3, 1], kevlar: [2, 4, 1], rounds: [20, 40, 1], motor: [1, 1, 0.6] } },
  deer: { name: "Олень", hp: 20, speed: 5.3, hit: 0, sight: 5.2, delay: 1, size: 1, xp: 10, animal: true, timid: true, loot: { meat: 1, hide: 1 } },
};

export const ZONES = [
  { name: "Старый дом", to: "До дома", here: "Туман позади", risk: "Дом", info: "Крыша над головой, колодец и костёр", at: [50, 51], marks: ["tree", "rock", "crate"] },
  { name: "Сосновый бор", to: "До бора", here: "Вы в Сосновом бору", risk: "Легко", info: "Берёзы, сосны и олени", at: [32, 29], marks: ["birch", "tree", "deer", "wolf", "zombie", "crate", "rock"] },
  { name: "Ржавый карьер", to: "До карьера", here: "Вы в карьере", risk: "Средне", info: "Железо, медь, уголь, свинец, сера и громилы", at: [70, 26], marks: ["ore", "copper", "coal", "lead", "sulfur", "rock", "zombie", "wolf", "crate", "tree"] },
  { name: "Грузовое депо", to: "До депо", here: "Вы в депо", risk: "Опасно", info: "Платы для рации и Смотритель", at: [15, 12], marks: ["crate", "zombie", "friend", "tree"] },
  { name: "Тихая ферма", to: "До фермы", here: "Вы на ферме", risk: "Средне", info: "Дубы, кукуруза, яблоки, мёд, детали и погреб с припасами", at: [29, 71], marks: ["oak", "zombie", "wolf", "locked", "stairs", "tree", "rock"] },
  { name: "Пустой городок", to: "До городка", here: "Вы в городке", risk: "Смертельно", info: "Толпы сильных зомби. Без брони не выжить, а лом и пила открывают лучшие места", at: [85, 85], marks: ["maple", "zombie", "locked", "stairs", "crate"] },
  { name: "Старая больница", to: "До больницы", here: "Вы у больницы", risk: "Смертельно", info: "Лекарства, броня военных и тот, с кого всё началось", at: [67, 69], marks: ["maple", "zombie", "locked", "stairs", "crate", "tree", "rock"] },
];

export const LOOT = {
  crate: { nails: [2, 4, 0.75], rope: [1, 2, 0.4], cloth: [1, 2, 0.4], tape: [1, 1, 0.45], bolts: [1, 2, 0.45], can: [1, 1, 0.35], water: [1, 1, 0.35], bandage: [1, 1, 0.3], ammo: [2, 4, 0.45] },
  // The same boxes as long as the first road is not free: he needs rounds, so they lie on top.
  field: { ammo: [2, 3, 0.8], nails: [2, 4, 0.75], rope: [1, 2, 0.4], cloth: [1, 2, 0.4], tape: [1, 1, 0.45], bolts: [1, 2, 0.45], can: [1, 1, 0.35], water: [1, 1, 0.35], bandage: [1, 1, 0.3] },
  // Quarry and depot.
  army: { nails: [2, 4, 0.6], bolts: [1, 3, 0.65], tape: [1, 1, 0.6], powder: [2, 3, 0.8], plastic: [1, 3, 0.65], can: [1, 1, 0.35], water: [1, 1, 0.35], bandage: [1, 1, 0.45], spring: [1, 1, 0.12], ammo: [2, 5, 0.25] },
};

// Chapters. A task counts an event; "fresh" tasks start counting with the step.
const t = (key, n, text, goal, extra) => ({ key, n, text, goal, ...extra });
export const CHAPTERS = [
  { title: "Заселение", story: "Вы очнулись у разбитого пикапа. Рядом кто-то шевелится.", steps: [
    { say: "Как же болит голова... Где я?", tasks: [t("open:truck", 1, "Осмотреть пикап", "truck")] },
    { say: "Бита! Уже спокойнее.", tasks: [t("equip:weapon", 1, "Вооружиться битой", "bag")] },
    { say: "Он поднимается... Надо бить первым.", tasks: [t("kill", 1, "Убить зомби", "foe", { fresh: true })] },
    // Whatever he gathered before counts too: with the automatic mode the yard can be empty when the task comes.
    { tasks: [t("get:berry", 3, "Собрать ягоды", "bush")] },
    { tasks: [t("eat", 1, "Съесть ягоды", "bag", { fresh: true })] },
  ] },
  { title: "Порядок дома", story: "За деревьями стоит брошенный дом. Стены ещё держатся, но две из них сломаны.", steps: [
    { tasks: [t("house", 1, "Осмотреть дом", "house"), t("kill:home", 1, "Зачистить дом", "foe")] },
    { say: "Тут можно жить. Но сперва порядок.", tasks: [t("open:chest", 1, "Осмотреть ящик", "chest")] },
    { tasks: [t("get:stone", 3, "Собрать известняк", "pebble"), t("get:log", 3, "Собрать брёвна", "stick"), t("get:fiber", 4, "Собрать волокно", "grass")] },
  ] },
  { title: "Свои руки", story: "Голыми руками сосну не свалить. Нужны инструменты.", steps: [
    { tasks: [t("craft:axe", 1, "Сделать топор", "craft:axe")] },
    { say: "Острый. То, что надо.", tasks: [t("cut:tree", 2, "Срубить сосны", "tree")] },
    { tasks: [t("craft:pick", 1, "Сделать кирку", "craft:pick")] },
    { tasks: [t("cut:rock", 2, "Разбить валуны", "rock")] },
    { say: "За двором поле, и в тумане кто-то бродит. Нож спасёт, если схватят.", tasks: [t("craft:knife", 1, "Сделать нож", "craft:knife")] },
  ] },
  { title: "Сквозь туман", story: "Сосновый бор за полем. Там дичь, но в тумане ходят заражённые, а стрелять не из чего. Остаётся бежать.", steps: [
    { say: "До бора через поле. Бежать и не останавливаться.", tasks: [t("zone:1", 1, "Пробежать поле до Соснового бора", "zone:1")] },
    { say: "Добежал. А это что за ящик?", tasks: [t("once:gate", 1, "Осмотреть ящик у тропы", "gift:1")] },
  ] },
  { title: "Тихая охота", story: "Олени пугливы. Подкрадывайтесь пригнувшись. Мясо потом жарят на костре у дома.", steps: [
    { say: "Пригнусь, чтобы не спугнуть.", tasks: [t("kill:deer", 2, "Добыть оленей", "deer")] },
    { say: "Сырым есть нельзя, скрутит. Дома брошу мясо и бревно в костёр.", tasks: [t("roast", 2, "Пожарить мясо на костре", "fire"), t("craft:pack", 1, "Сшить рюкзак", "craft:pack")] },
  ] },
  { title: "Шорох в бору", story: "Ночью из бора доносились шаги. Много шагов.", steps: [
    { tasks: [t("craft:spear", 1, "Сделать копьё", "craft:spear")] },
    { tasks: [t("kill:1", 6, "Убить заражённых в бору", "foe:1", { fresh: true }), t("open:crate", 2, "Обыскать ящики", "crate:1", { fresh: true })] },
    { say: "Если перебить всех, кто бродит в тумане, путь станет свободным. И дальше бора тоже.", tasks: [t("clear:bor", 12, "Очистить дорогу до Соснового бора", "road:bor")] },
  ] },
  { title: "Ржавая жила", story: "Для брони и рации нужно железо. Его много в старом карьере.", steps: [
    // The furnace, the saw and the first three bars take eleven of them.
    { tasks: [t("get:iron", 12, "Добыть железо в карьере", "ore:2")] },
    { tasks: [t("build:bench", 1, "Построить верстак дома", "build:bench")] },
  ] },
  { title: "Огонь и металл", story: "Руда сама по себе бесполезна. Её нужно расплавить.", steps: [
    { tasks: [t("build:furnace", 1, "Построить плавильную печь", "build:furnace"), t("build:saw", 1, "Построить столярный стол", "build:saw")] },
    { say: "Загружу руду и брёвна, станки справятся сами.", tasks: [t("craft:ingot", 3, "Выплавить слитки железа", "craft:ingot"), t("craft:plank", 6, "Распилить сосну на доски", "craft:plank")] },
    { tasks: [t("craft:machete", 1, "Выковать мачете", "craft:machete")] },
  ] },
  { title: "Хозяин депо", story: "Смотритель до сих пор охраняет склад. В красных ящиках лежат платы.", steps: [
    { say: "Аптечки, вода, оружие. Проверю всё ещё раз.", tasks: [t("kill:boss", 1, "Победить Смотрителя", "boss:3"), t("get:chip", 3, "Найти платы", "cache:3")] },
  ] },
  { title: "Оружейник", story: "Огнестрел в магазине не купишь. Его придётся собрать по частям.", steps: [
    { say: "Для стали нужен уголь, для гильз медь.", tasks: [t("get:coal", 6, "Добыть уголь в карьере", "coal:2"), t("get:copper", 4, "Добыть медь в карьере", "copper:2")] },
    { tasks: [t("craft:steel", 2, "Сварить сталь в печи", "craft:steel")] },
    { tasks: [t("build:gunbench", 1, "Построить оружейный верстак", "build:gunbench")] },
    { say: "Ствол, затвор, пружина. Соберу как конструктор.", tasks: [t("craft:pistol", 1, "Собрать пистолет из частей", "craft:pistol"), t("craft:ammo", 6, "Снарядить патроны", "craft:ammo")] },
  ] },
  { title: "Крепость", story: "Орда уже близко. Стены решат всё.", steps: [
    { say: "В дом ведут три прохода: дверь, пролом и коридор. Пролом заделаю, остальное закрою, и будет крепость.", tasks: [t("build:fort", 3, "Закрыть проходы в дом", "build:wall"), t("build:loop", 1, "Поставить стену с бойницей", "build:loop")] },
    { say: "Дерево долго не простоит.", tasks: [t("up", 3, "Укрепить стены кирпичом", "fort")] },
    { tasks: [t("build:siren", 1, "Построить сирену", "build:siren")] },
    { say: "Патроны, бинты, стены. Можно звать.", tasks: [t("horde", 1, "Отбить Орду", "siren")] },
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
