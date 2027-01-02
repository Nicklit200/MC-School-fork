// Static rules of the game: items, recipes, enemies, places and the campaign.
import { total } from "./nodes.js";

// Counted by their places. In the fourth lies an old vest: the one he wears is shown as it is, like everything else he wears. In the
// twelfth lies a thing that is gone from the game.
export const SHEET = [
  "axe", "pick", "spear", "", "log", "stone", "iron", "berry",
  "med", "chip", "bench", "", "floor", "wall", "bandage", "pack",
];
// The second sheet, things.webp: painted by tools/pictures.js in this order, eight in a row.
export const PICTURES = [
  "gasket", "rubber", "spoke", "wire", "bulb", "fuse", "lever", "hose",
  "bearing", "belt", "filter", "plug", "jet", "float", "valve", "cog",
  "piston", "plank", "birchplank", "oakplank", "mapleplank", "birchlog", "oaklog", "maplelog",
  "copper", "coal", "lead", "sulfur", "titan", "ingot", "copperbar", "steel",
  "titanbar", "plate", "armorplate", "dural", "plastic", "kevlar", "beam", "powder",
  "motor", "engine", "battery", "tube", "receiver", "spring", "disc", "tape",
  "nails", "bolts", "fiber", "hide", "meat", "roast", "can", "stew",
  "crackers", "choco", "jam", "honey", "bluecard", "redcard", "gem", "gold",
  "machete", "wrench", "crowbar", "cutter", "fuel", "water", "soda", "kit",
  "armyknife",
];

export const ITEMS = {
  log: { name: "Сосновое бревно", max: 20, note: "Ветки можно поднять с земли. Чтобы свалить сосну, нужен топор." },
  birchlog: { name: "Берёзовое бревно", max: 20, note: "Светлое дерево. На столярном столе становится берёзовой доской." },
  oaklog: { name: "Дубовое бревно", max: 20, note: "Тяжёлое и прочное, из Дубового леса. На столярном столе становится дубовой доской." },
  maplelog: { name: "Кленовое бревно", max: 20, note: "Твёрдое дерево из Чёрного леса и городка. На столярном столе становится кленовой доской." },
  plank: { name: "Сосновая доска", max: 20, note: "Обычная доска для стройки и верстаков." },
  birchplank: { name: "Берёзовая доска", max: 20, note: "Гладкая и лёгкая. Из неё режут рукояти оружия." },
  oakplank: { name: "Дубовая доска", max: 20, note: "Самая прочная доска. Для ворот и приклада винтовки." },
  mapleplank: { name: "Кленовая доска", max: 20, note: "Ровная и твёрдая. Из неё собирают большой стеллаж." },
  stone: { name: "Известняк", max: 20, note: "Мелкие камни собирают руками. Валуны разбивают киркой." },
  iron: { name: "Железная руда", max: 20, note: "Рыжие жилы в бору и карьере. В печи превращается в слитки." },
  copper: { name: "Медная руда", max: 20, note: "Зелёные жилы в карьере. Из меди льют слитки." },
  coal: { name: "Уголь", max: 20, note: "Чёрные глыбы в карьере. Нужен для стали." },
  ingot: { name: "Слиток железа", max: 20, note: "Основа для мачете, лома, брони и оружейного верстака." },
  copperbar: { name: "Слиток меди", max: 20, note: "Мягкий металл для огнестрела и для дома." },
  steel: { name: "Слиток стали", max: 20, note: "Прочный сплав железа и угля. Из него отливают части оружия." },
  titan: { name: "Титановая руда", max: 20, note: "Серебристые жилы в Глубоком руднике. Плавится только в печи 2 уровня." },
  titanbar: { name: "Слиток титана", max: 20, note: "Лёгкий и очень прочный. Для лучшей брони." },
  spring: { name: "Пружина", max: 10, note: "Часть оружия. Отливается в печи." },
  tube: { name: "Ствол", max: 10, note: "Часть оружия. Уходит много стали." },
  receiver: { name: "Затвор", max: 10, note: "Часть оружия. Самая сложная отливка." },
  plate: { name: "Стальной лист", max: 20, note: "Для каменной стены и для крепкой брони." },
  // Only the masters in the big buildings of a settlement make these, and only when they are ordered, see works.js.
  armorplate: { name: "Бронеплита", max: 10, note: "Толстая и тяжёлая. Для титановой брони и для машины. Льют в плавильне на заказ." },
  beam: { name: "Усиленная балка", max: 10, note: "Дуб в железной оковке. На ней держится второй ярус склада. Делают на лесопилке на заказ." },
  section: { name: "Секция стального забора", max: 10, note: "Два метра стальных прутьев. Ею закрывают пролом в заборе. Куют в кузнице на заказ." },
  cararmor: { name: "Броня для «Грома»", max: 1, note: "Листы на борта и решётки на стёкла. Куют в кузнице на заказ, вешают на «Гром» в гараже." },
  powder: { name: "Порох", max: 20, note: "Без него не собрать огнестрел. Смешивается из серы и угля." },
  lead: { name: "Свинец", max: 20, note: "Серые тяжёлые глыбы в Глубоком руднике. Для автомата и минигана." },
  sulfur: { name: "Сера", max: 20, note: "Жёлтые глыбы в Глубоком руднике. С углём даёт порох." },
  plastic: { name: "Пластик", max: 20, note: "Лежит в ящиках депо и карьера. Для сложного оружия и улучшения верстака." },
  fiber: { name: "Растительное волокно", max: 20, note: "Из сухой травы. Идёт на верёвку и ткань." },
  rope: { name: "Верёвка", max: 20, note: "Для рюкзака, копья и одежды." },
  cloth: { name: "Ткань", max: 20, note: "Для бинтов и одежды." },
  hide: { name: "Шкура", max: 20, note: "Снимается с оленей и волков." },
  nails: { name: "Гвозди", max: 20, note: "Лежат в ящиках и карманах заражённых." },
  tape: { name: "Изолента", max: 20, note: "Для сложных вещей. Ищите в ящиках." },
  bolts: { name: "Болты", max: 20, note: "Для станков и комнат дома. Ищите в ящиках." },
  // Small parts of engines and wheels. One of them is worth nothing, a handful from every outing becomes a motorcycle and in the end a car,
  // see rig.js. Many of each fit into one cell: they are found by the handful.
  gasket: { name: "Прокладка", max: 40, note: "Кольцо из чёрной резины. Без них из мотора течёт масло." },
  rubber: { name: "Резина", max: 20, note: "Кусок старой покрышки с протектором." },
  spoke: { name: "Спицы", max: 40, note: "Тонкие стальные прутки из колёс." },
  wire: { name: "Провод", max: 20, note: "Красный и синий, концы ещё медные." },
  bulb: { name: "Лампочка", max: 10, note: "Целая. Для фар и поворотников." },
  fuse: { name: "Предохранитель", max: 10, note: "Цветной, с тонкой ниткой внутри." },
  lever: { name: "Рычаг", max: 5, note: "Тормоз или сцепление, с резиновой ручкой." },
  hose: { name: "Шланг", max: 10, note: "Гнутый, на двух хомутах." },
  bearing: { name: "Подшипник", max: 10, note: "Стальное кольцо с шариками. Крутится от щелчка." },
  belt: { name: "Ремень", max: 5, note: "Зубчатый, от старого мотора." },
  filter: { name: "Фильтр", max: 5, note: "Рыжая гармошка в железной рамке." },
  plug: { name: "Свеча зажигания", max: 10, note: "Белый фарфор и стальная шестигранка." },
  jet: { name: "Жиклёр", max: 10, note: "Латунный винтик с дыркой тоньше волоса." },
  float: { name: "Поплавок", max: 5, note: "Латунный бочонок. Живёт внутри карбюратора." },
  valve: { name: "Клапан", max: 20, note: "Стальной грибок на пружине." },
  cog: { name: "Шестерня", max: 20, note: "Зубья целы, ступица блестит." },
  piston: { name: "Поршень", max: 8, note: "Алюминиевый, с кольцами и шатуном." },
  // Two green eyes on a clamp: only the bunker has them, and now and then a soldier. For the best helmet there is.
  nightglass: { name: "Ночной прибор", max: 2, note: "Два зелёных глаза на зажиме, и они ещё горят. Для шлема спецназа." },
  // What he puts on his guns himself, at the gun bench and only there: see gunmods.js. Each of them does one thing for him and costs him another.
  silencer: { name: "Глушитель", max: 1, note: "Стреляет тихо, но бьёт слабее." },
  longbarrel: { name: "Длинный ствол", max: 1, note: "Дальше и точнее, но вскидывать дольше." },
  laser: { name: "Лазер", max: 1, note: "Попадает чаще, но луч вас выдаёт." },
  foregrip: { name: "Передняя рукоять", max: 1, note: "Не дрожит на ходу, но тяжелее." },
  bigmag: { name: "Увеличенный магазин", max: 1, note: "Дольше служит, но тяжелее." },
  chip: { name: "Плата", max: 5, note: "Из красных ящиков в депо. Без неё нет минигана." },
  berry: { name: "Ягоды", max: 20, note: "Немного еды и воды.", food: 8, water: 5, hp: 2, sound: "eat" },
  meat: { name: "Сырое мясо", max: 10, note: "Пожарьте на костре. Сырым есть опасно: отнимает 6 здоровья.", food: 10, hp: -6, sound: "eat" },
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
  // From his own beds and from his own hens, see field.js.
  potato: { name: "Картошка", max: 20, note: "Печёная на углях хороша. Одной хватит, чтобы засеять грядку.", food: 16, sound: "eat" },
  // A packet of them: what grows out of it he says at the bed, see field.js.
  seeds: { name: "Семена", max: 10, note: "Пакетик семян. Что из них вырастет, решаете на грядке." },
  cabbage: { name: "Капуста", max: 20, note: "Хрустит. Одного кочана хватит, чтобы засеять грядку.", food: 15, water: 6, sound: "eat" },
  egg: { name: "Яйцо", max: 20, note: "От своих кур.", food: 17, hp: 3, sound: "eat" },
  // From the stove in the house. buff: what it does, long: for how many seconds.
  skewer: { name: "Мясо с ягодами", max: 5, note: "Горячее мясо в ягодном соусе. После него легко бежать.", food: 48, hp: 15, sound: "eat", buff: "swift", long: 480 },
  broth: { name: "Наваристый бульон", max: 5, note: "Согревает и поднимает на ноги.", food: 34, water: 25, hp: 40, sound: "eat", buff: "tough", long: 480 },
  ragout: { name: "Рагу охотника", max: 5, note: "Мясо с тыквой. После него рука тяжелее.", food: 60, hp: 20, sound: "eat", buff: "fierce", long: 600 },
  porridge: { name: "Каша с мёдом", max: 5, note: "Кукуруза и мёд. С ней легче терпеть удары.", food: 66, hp: 25, sound: "eat", buff: "hard", long: 600 },
  pie: { name: "Яблочный пирог", max: 5, note: "Пахнет домом. Всё в руки само идёт.", food: 80, hp: 15, sound: "eat", buff: "keen", long: 720 },
  omelet: { name: "Яичница с картошкой", max: 5, note: "Завтрак, после которого и раны болят меньше.", food: 74, hp: 25, sound: "eat", buff: "mend", long: 720 },
  soup: { name: "Тыквенный суп", max: 5, note: "Густой, держит сытость до вечера.", food: 78, water: 40, hp: 15, sound: "eat", buff: "full", long: 900 },
  soda: { name: "Лимонад", max: 10, note: "Выдохся, но пить можно.", water: 32, sound: "drink" },
  water: { name: "Бутылка воды", max: 10, note: "Чистая вода. Дома пить можно из колодца.", water: 40, sound: "drink" },
  // tend: so many seconds it takes to put it on in the run through the fog, see roads.js. The more it heals, the longer.
  bandage: { name: "Бинт", max: 10, note: "Останавливает кровь.", hp: 25, tend: 2, quick: true, sound: "bandage" },
  med: { name: "Аптечка", max: 5, note: "Бинты, йод и таблетки.", hp: 60, tend: 3, quick: true, sound: "bandage" },
  kit: { name: "Армейская аптечка", max: 3, note: "Лежит в карантине, сейфах и у солдат.", hp: 120, tend: 4.5, quick: true, sound: "bandage" },
  kevlar: { name: "Кевларовая ткань", max: 10, note: "Для брони, которая держит удары горожан." },
  motor: { name: "Электромотор", max: 5, note: "Сердце дисковой пилы." },
  engine: { name: "Бензомотор", max: 1, note: "Из старой бензопилы. Пила ломается, а он остаётся." },
  battery: { name: "Аккумулятор", max: 5, note: "Без него пила не заведётся." },
  // The four parts of the motorcycle: each of them lies in one place only.
  frame: { name: "Рама мотоцикла", max: 1, note: "Тяжёлая, но целая. С мотоцикла, который влетел в дуб." },
  gastank: { name: "Бензобак", max: 1, note: "Помят, но не течёт. С разбитого мотоцикла в депо." },
  tyre: { name: "Мотоколесо", max: 2, note: "На мотоцикл нужно два. Резина ещё живая." },
  block: { name: "Двигатель мотоцикла", max: 1, note: "Две банки, ещё живой. Крутил лебёдку на руднике." },
  fuel: { name: "Канистра бензина", max: 5, note: "Одной хватает на поездку на мотоцикле туда и обратно, «Грому» нужны две." },
  // The three pieces of a drawing: the engine, the armour, the turbine. The first one lies in the bunker.
  plan: { name: "Схема, часть 1 из 3", max: 1, dear: true, note: "Чертёж форсированного двигателя. Михалыч поймёт." },
  plan2: { name: "Схема, часть 2 из 3", max: 1, dear: true, note: "Чертёж тарана и брони для «Грома»." },
  plan3: { name: "Схема, часть 3 из 3", max: 1, dear: true, note: "Чертёж турбины для «Грома»." },
  // What «Гром» needs to run again, see grom.js: each of them lies in one place only.
  v8: { name: "Двигатель «Грома»", max: 1, note: "Восемь цилиндров. С таким «Гром» обгонит всё, что ещё бегает." },
  radiator: { name: "Радиатор", max: 1, note: "Соты целые. Для «Грома»." },
  gearbox: { name: "Коробка передач", max: 1, note: "Четыре передачи, и все щёлкают. Для «Грома»." },
  pump: { name: "Бензонасос", max: 1, note: "Снят с фуры в чёрном лесу. Для «Грома»." },
  bigwheel: { name: "Широкое колесо", max: 4, note: "На «Гром» нужно четыре." },
  // The bunker, see vault.js. Whoever has had a card in his hands once can open its doors for ever.
  bluecard: { name: "Синяя карта", max: 1, carry: true, note: "Пропуск офицера. Открывает синие двери в бункере." },
  redcard: { name: "Красная карта", max: 1, carry: true, note: "Пропуск дежурного. Открывает красные двери в бункере." },
  // The trading city, see mall.js. Gold and stones are good for nothing but the market on its roof.
  gold: { name: "Золото", max: 10, note: "Кольца и цепочки. Торговцы на крыше торгового города берут их охотно." },
  gem: { name: "Самоцвет", max: 5, note: "Рубины и сапфиры. За такие отдают лучшее, что есть под прилавком." },
  // The old airfield, see stores12.js.
  dural: { name: "Дюраль", max: 20, note: "Лёгкий металл с самолётов. На рынке торгового города его меняют на еду." },
  airradio: { name: "Авиационная рация", max: 1, note: "С вышки. Дома слышит дальше: голоса в эфире будут чаще." },
  gnome: { name: "Садовый гном", max: 1, note: "Стоит в саду и держит фонарь. Дома сам найдёт себе место." },
  flamingo: { name: "Розовый фламинго", max: 1, note: "Весёлая птица для сада. Дома сама найдёт себе место." },
  owl: { name: "Каменная сова", max: 1, note: "Сторожит сад и никогда не моргает. Дома сама найдёт себе место." },
  disc: { name: "Отрезной диск", max: 10, carry: true, note: "Одного диска хватает на одну решётку." },
  wheel: { name: "Велосипедное колесо", max: 4, note: "На велосипед нужно два. Их снимают со старых велосипедов." },
  chain: { name: "Велосипедная цепь", max: 2, note: "Без неё педали крутятся впустую. Ищите на старых велосипедах." },
  // The rest of the bicycle, see rig.js: three more to be found, two he makes himself.
  bikeframe: { name: "Рама велосипеда", max: 1, note: "С неё всё начинается. Дома её прислоняют к стене." },
  bikebar: { name: "Руль велосипеда", max: 1, note: "Со звонком. Ищите на старых велосипедах." },
  bikeseat: { name: "Седло велосипеда", max: 1, note: "Кожа потёрта, пружины целы. Ищите на старых велосипедах." },
  // one: he needs only one of it. With a name: for that thing, and what sits on it already counts as well, see hasOne().
  pedals: { name: "Педали", max: 1, one: "bike", note: "Пара педалей с шатунами. Делают на верстаке." },
  carrier: { name: "Багажник велосипеда", max: 1, one: "bike", note: "Ящик над задним колесом: 15 ячеек. Делают на верстаке." },
  crowbar: { name: "Лом", slot: "weapon", dmg: 10, rate: 0.66, reach: 1.75, wear: 60, note: "Отрывает доски с заколоченных дверей. Герой сам берёт его из рюкзака. Годится и для драки." },
  cutter: { name: "Дисковая пила", carry: true, note: "Режет решётки и засовы. На каждую дверь уходит один отрезной диск. Очень громкая." },
  bat: { name: "Бита", slot: "weapon", dmg: 8, rate: 0.62, reach: 1.75, wear: 60, note: "Надёжная, пока не треснет." },
  nailbat: { name: "Бита с гвоздями", slot: "weapon", dmg: 14, rate: 0.66, reach: 1.75, wear: 70, note: "Для неё нужна целая бита, в рюкзаке или на складе. Надетую сначала снимите." },
  // Guns need no rounds. wear: how often a new one can fire, then it jams until he has mended it at the gun bench, and every time a little less of that
  // comes back, see BEST in gunmods.js. Only the home made one is gone at once. aim: how many shots of a hundred hit, fade: how many of those are lost at the far end of its range. mag: so many shots are in it,
  // fill: so many seconds it takes to load it when they are gone, see magazine.js. she: for the grammar.
  zipgun: { name: "Самопал", slot: "gun", dmg: 40, rate: 1.1, mag: 1, fill: 0.9, range: 8, aim: 60, wear: 8, sound: "pop", note: "Деревяшка, болт и изолента. Бьёт куда попало и быстро разваливается, зато собирается руками где угодно." },
  pistol: { name: "Пистолет", slot: "gun", dmg: 40, rate: 0.37, mag: 12, fill: 0.9, range: 10, aim: 70, wear: 200, note: "Лёгкий и быстрый. Шум слышат все вокруг." },
  shotgun: { name: "Дробовик", slot: "gun", dmg: 62, rate: 1, mag: 2, fill: 1, range: 6.5, aim: 92, fade: 36, spread: 0.42, wear: 90, note: "Вблизи не промахнётся и заденет сразу нескольких. Издалека толку мало." },
  rifle: { name: "Винтовка", slot: "gun", dmg: 58, rate: 0.64, mag: 5, fill: 1.5, range: 13, aim: 84, fade: 8, pierce: 2, sound: "gun-crack", wear: 150, she: true, note: "Дальний бой. Пуля пробивает двоих." },
  crossbow: { name: "Арбалет", slot: "gun", dmg: 55, rate: 1.1, mag: 1, fill: 0.9, range: 11, aim: 84, fade: 10, quiet: true, sound: "bow", wear: 130, note: "Стреляет почти бесшумно. По врагу, который вас не видит, бьёт вдвое сильнее." },
  smg: { name: "Автомат", slot: "gun", dmg: 27, rate: 0.12, mag: 30, fill: 1.3, range: 11, aim: 68, auto: true, sound: "burst", wear: 900, note: "Стреляет очередью, пока держите кнопку." },
  // Only the armourer on the roof of the trading city has these.
  carbine: { name: "Тихий карабин", slot: "gun", dmg: 66, rate: 0.75, mag: 8, fill: 1.2, range: 14, aim: 90, fade: 6, pierce: 2, quiet: true, sound: "gun-thump", wear: 180, note: "На стволе глушитель. Бьёт дальше винтовки, а слышно не дальше соседней комнаты." },
  minigun: { name: "Миниган", slot: "gun", dmg: 25, rate: 0.07, range: 11, aim: 64, auto: true, spin: 0.8, slow: 0.4, pierce: 2, sound: "gun-rattle", wear: 1600, heavy: true, note: "Косит толпу у забора. Тяжёлый, в поход не взять." },
  axe: { name: "Топор", slot: "weapon", dmg: 6, rate: 0.7, reach: 1.7, wear: 45, note: "Рубит деревья. При добыче герой сам берёт его из рюкзака." },
  pick: { name: "Кирка", slot: "weapon", she: true, dmg: 5, rate: 0.75, reach: 1.7, wear: 45, note: "Разбивает валуны и железные жилы. При добыче герой сам берёт её из рюкзака." },
  // Power tools run as long as the button is held. power: what they cut besides zombies. bite: how many blows of a simple
  // tool one of theirs is worth. slow: how fast he walks while they run. wear: so many cuts. loud: how far they are heard.
  chainsaw: { name: "Бензопила", slot: "weapon", power: "wood", she: true, dmg: 14, rate: 0.2, reach: 2, wear: 160, slow: 0.65, loud: 12, note: "Валит дерево за секунду и режет всех, кто перед вами. Пилит, пока держите кнопку. Слышно на весь лес." },
  titanpick: { name: "Титановая кирка", slot: "weapon", she: true, dmg: 8, rate: 0.7, reach: 1.7, wear: 135, bite: 1.5, note: "Бьёт быстрее обычной и служит втрое дольше. Таких больше не делают." },
  sledge: { name: "Кувалда", slot: "weapon", she: true, dmg: 42, rate: 0.9, reach: 1.85, wear: 160, stun: 3, toll: { water: 3, food: 2 }, note: "Каждый третий удар оглушает, и громилу тоже. Без воды и еды бьёт слабо и медленно." },
  sabre: { name: "Казачья шашка", slot: "weapon", she: true, dmg: 34, rate: 0.54, reach: 2.1, wear: 170, through: 2, note: "Старая, но острая. Одним взмахом достаёт двоих." },
  // stun: every so many blows the one who is hit stands dazed. toll: what every blow takes out of him, see exert() in skills.js.
  wrench: { name: "Разводной ключ", slot: "weapon", dmg: 12, rate: 0.66, reach: 1.7, wear: 110, stun: 4, note: "Тяжёлый. Каждый четвёртый удар оглушает." },
  // through: whoever stands behind the one he strikes at gets the same.
  fork: { name: "Вилы", slot: "weapon", dmg: 11, rate: 0.7, reach: 2.6, wear: 90, through: 2, note: "Длинные. Достают двоих, если они стоят друг за другом." },
  // One at a time. They are no weapons: whoever has got hold of the hero on the road is cut off with them, and nothing else helps against that. wear: so
  // often it does that, see knives.js.
  knife: { name: "Нож", slot: "knife", max: 1, one: true, note: "Спасает один раз, если зомби схватит вас в тумане. После удара ломается, драться им нельзя." },
  armyknife: { name: "Армейский нож", slot: "knife", max: 1, one: true, wear: 2, note: "Спасает два раза, если зомби схватит вас в тумане. Сталь с пилой по обуху, рукоять из кожи." },
  spear: { name: "Копьё", slot: "weapon", dmg: 9, rate: 0.72, reach: 2.5, wear: 50, note: "Достаёт раньше, чем враг успеет ударить." },
  machete: { name: "Мачете", slot: "weapon", dmg: 26, rate: 0.52, reach: 1.8, wear: 80, note: "Надёжный клинок, быстрый и острый." },
  // def: out of a hundred so much of a blow never arrives. wear: so many blows it takes before it is through, see wear.js. Every blow
  // hits one place of his body, and only what he wears there takes it. Measured with a robot: on one outing a clumsy player takes about
  // twenty-two blows in the wood or the quarry and three more on the road there, in the town and the hospital two or three times that.
  // What it costs him: pace: how fast he is in it, loud: how far his steps and his blows are heard, seen: from how far the dead notice
  // him. Where nothing is said it is 1, and all he wears is multiplied, see sets.js.
  cap: { name: "Кепка", slot: "head", def: 4, wear: 25, note: "С волком на лбу. Солнце больше не слепит." },
  helmet: { name: "Каска", slot: "head", def: 12, wear: 75, pace: 0.99, loud: 1.04, note: "Стальная. Горожане бьют по голове." },
  visor: { name: "Шлем с забралом", slot: "head", def: 18, wear: 110, pace: 0.98, loud: 1.06, note: "Закрывает и лицо. Такие носил спецназ." },
  suit: { name: "Костюм сапёра", slot: "body", def: 52, wear: 210, pace: 0.86, loud: 1.3, note: "Плиты от шеи до пояса. С ним хватит и лёгкой обуви." },
  jacket: { name: "Куртка", slot: "body", def: 8, wear: 50, note: "Старая куртка на меху." },
  flightjacket: { name: "Куртка пилота", slot: "body", def: 22, wear: 100, pace: 1.08, loud: 1.02, note: "Кожа на меху. Тепло, и ноги будто сами несут." },
  vest: { name: "Бронежилет", slot: "body", def: 26, wear: 100, pace: 0.96, loud: 1.12, note: "Железные пластины под тканью." },
  armor: { name: "Тяжёлый бронежилет", slot: "body", def: 40, wear: 160, pace: 0.91, loud: 1.25, note: "Сталь и кевлар. В городке и больнице без него тяжело." },
  // cap: whoever wears it may be guarded better than all the others.
  titanarmor: { name: "Титановая броня", slot: "body", def: 52, wear: 280, cap: 78, pace: 0.92, loud: 1.25, note: "Титан, бронеплиты и кевлар. Крепче ничего не бывает. Куют в кузнице на заказ." },
  jeans: { name: "Джинсы", slot: "legs", def: 5, wear: 35, note: "Потёртые, но крепкие." },
  pads: { name: "Штаны с наколенниками", slot: "legs", def: 12, wear: 90, pace: 0.98, loud: 1.05, note: "Кевлар и пластиковые щитки." },
  boots: { name: "Ботинки", slot: "feet", def: 4, wear: 25, note: "Не промокают." },
  berets: { name: "Берцы", slot: "feet", def: 8, wear: 65, pace: 0.99, loud: 1.08, note: "Высокие армейские ботинки." },
  // Four sets more, each of four pieces, step by step better and each with a price of its own, see sets.js. All of them are made in the
  // weaving room. Somebody who kills quietly, one after the other:
  hood: { name: "Капюшон с сеткой", slot: "head", def: 5, wear: 50, seen: 0.85, note: "Сетка прячет лицо. В зелени вас не разглядеть." },
  cloak: { name: "Накидка следопыта", slot: "body", def: 13, wear: 100, loud: 0.9, seen: 0.82, note: "Лоскуты и листья. Замерли, и вас нет." },
  softpants: { name: "Мягкие штаны", slot: "legs", def: 6, wear: 70, pace: 1.01, loud: 0.8, note: "Ткань не шуршит, на коленях шкура." },
  wraps: { name: "Ботинки в обмотках", slot: "feet", def: 4, wear: 50, pace: 1.01, loud: 0.69, note: "Подошвы обмотаны тряпками. Шагов почти не слышно." },
  // The road:
  goggles: { name: "Очки и шарф", slot: "head", def: 6, wear: 60, note: "Ветер в лицо больше не страшен." },
  leather: { name: "Косуха", slot: "body", def: 20, wear: 120, pace: 1.02, loud: 1.04, note: "Толстая кожа, щитки на плечах и локтях." },
  chaps: { name: "Кожаные штаны", slot: "legs", def: 10, wear: 90, pace: 1.01, loud: 1.03, note: "Асфальт их не берёт. Бегать в них легко." },
  highboots: { name: "Высокие сапоги", slot: "feet", def: 6, wear: 60, pace: 1.02, loud: 1.03, note: "Пряжки, толстая подошва, мягкое голенище." },
  // Into the crowd, and everybody hears it:
  mask: { name: "Железная маска", slot: "head", def: 14, wear: 110, pace: 0.985, loud: 1.08, note: "Сварена из листа. Сквозь щели горят глаза." },
  platevest: { name: "Панцирь", slot: "body", def: 34, wear: 170, pace: 0.93, loud: 1.25, note: "Стальные пластины на ремнях. Гремит на весь двор." },
  greaves: { name: "Стальные поножи", slot: "legs", def: 12, wear: 120, pace: 0.97, loud: 1.14, note: "Листы на бёдрах и голенях. Бегать тяжело." },
  ironboots: { name: "Кованые ботинки", slot: "feet", def: 8, wear: 90, pace: 0.968, loud: 1.105, note: "Стальной носок и подковы. Каждый шаг слышно." },
  // And the best there is:
  nvhelmet: { name: "Шлем спецназа", slot: "head", def: 14, wear: 110, note: "Кевлар и ночной прибор. В темноте видно, как днём." },
  platecarrier: { name: "Разгрузка спецназа", slot: "body", def: 34, wear: 170, pace: 0.98, loud: 1.03, note: "Титановые плиты в кевларе и шесть подсумков." },
  tacpants: { name: "Тактические штаны", slot: "legs", def: 11, wear: 120, note: "Кевлар и мягкие наколенники. Сидят как влитые." },
  assault: { name: "Штурмовые ботинки", slot: "feet", def: 7, wear: 90, pace: 0.99, loud: 1.02, note: "Лёгкие, на толстой тихой подошве." },
  pack: { name: "Рюкзак", slot: "back", cells: 5, note: "Ещё одна строка, 5 мест. Для начала хватит." },
  bigpack: { name: "Большой рюкзак", slot: "back", cells: 10, note: "Ещё две строки, 10 мест. Шьют в швейной." },
  armypack: { name: "Армейский рюкзак", slot: "back", cells: 20, note: "Ещё четыре строки, 20 мест. Кевлар для него есть только далеко от дома." },
};
// Whoever dies out there loses his backpack with all that is in it, see afterDeath() in inventory.js. Everything can be found or made
// again: the red boxes in the depot have a new board on every trip, the parts of the bicycle hang on other old ones, the parts of the
// motorcycle and of the car lie in their old places again, and Egor has another motor for the saw. Only these stay with him, because
// there is one of each and it is found once:
export const STAYS = [
  // The three sheets of the drawing: taken out of the vault, the safe and the hangar for good. Without them «Гром» gets no engine, no ram
  // and no turbine.
  "plan", "plan2", "plan3",
  // The set from the tower of the airfield and the jacket out of the locker of its pilots: both places are empty from then on.
  "airradio", "flightjacket",
  // The pitchfork Galina has fought with: she gives it away once, and nobody makes or sells another one.
  "fork",
  // A pick from an older version of this game: the same, and it lies nowhere any more.
  "titanpick",
  // The two cards of the bunker, from games in which he still carried them about. Their doors stay open for him anyway, see vault.js.
  "bluecard", "redcard",
];
// What a good dish does. Only one works at a time, the next one takes its place.
export const BUFFS = {
  swift: { name: "Лёгкие ноги", icon: "sneak", note: "бег на 15% быстрее, в забеге уклоняетесь проворнее" },
  tough: { name: "Крепкое тело", icon: "heart", note: "на 30 больше здоровья" },
  fierce: { name: "Тяжёлая рука", icon: "sword", note: "удары на четверть сильнее" },
  hard: { name: "Толстая кожа", icon: "shield", note: "раны на пятую часть меньше, и в забеге тоже" },
  keen: { name: "Зоркий глаз", icon: "search", note: "чаще попадается ещё одно бревно, ягода или кусок руды" },
  mend: { name: "Живучесть", icon: "mend", note: "раны сами затягиваются втрое быстрее" },
  full: { name: "Сытость", icon: "food", note: "голод и жажда вдвое медленнее" },
};
// Clothes and armour: what the wardrobe in the house takes.
export const WEARS = ["head", "body", "legs", "feet", "back"];
// The places on him. Both hands and the one beside them take anything he can use, see inhand.js.
export const SLOTS = {
  weapon: "Первая рука", gun: "Вторая рука", quick: "Под рукой", knife: "Нож", back: "Рюкзак",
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
  // Only somebody who has been told where to look sees it. slow: it never grows again before its time.
  titan: { name: "Титановая жила", tool: "pick", hits: 7, gives: ["titan", 1], xp: 14, slow: true },
  stick: { name: "Ветка", gives: ["log", 1], xp: 2 },
  pebble: { name: "Известняк", gives: ["stone", 1], xp: 2 },
  grass: { name: "Сухая трава", gives: ["fiber", 1, 0.3], xp: 2 },
  bush: { name: "Ягодный куст", gives: ["berry", 1, 0.3], xp: 2 },
  // On the farm.
  maize: { name: "Кукуруза", gives: ["corn", 1, 0.3], xp: 2 },
  patch: { name: "Тыква", gives: ["gourd", 1], xp: 3 },
  fruit: { name: "Яблоня", gives: ["apple", 2], xp: 3 },
  tuber: { name: "Картошка", gives: ["potato", 1, 0.4], xp: 3 },
  kale: { name: "Капуста", gives: ["cabbage", 1], xp: 3 },
};

// at: at which station, and nothing for what he makes with his bare hands. also: there as well, and there he gets more out of it, see
// more() in sets.js.
export const RECIPES = {
  axe: { cost: { log: 3, stone: 3 } },
  pick: { cost: { log: 3, stone: 3 } },
  rope: { cost: { fiber: 3 }, also: "loom" },
  cloth: { cost: { fiber: 4 }, also: "loom" },
  bandage: { cost: { cloth: 1, berry: 1 }, also: "loom" },
  knife: { cost: { stone: 2, log: 1, cloth: 1 } },
  spear: { cost: { log: 4, stone: 2, rope: 1 } },
  // A gun for somebody who has nothing yet.
  zipgun: { cost: { log: 1, nails: 3, tape: 1, bolts: 1 } },
  // The first one is a sack with two ropes: he needs it before there is anything to sit at.
  pack: { cost: { hide: 2, rope: 3, cloth: 2 }, also: "loom" },
  bat: { cost: { log: 5, nails: 2 }, at: "bench" },
  nailbat: { cost: { bat: 1, nails: 6 } },
  // In the weaving room: all that is of cloth and of leather, and what is worn against the worst.
  med: { cost: { bandage: 2, berry: 3, tape: 1 }, at: "loom" },
  cap: { cost: { cloth: 3, rope: 1 }, at: "loom" },
  jacket: { cost: { cloth: 4, hide: 1, rope: 1 }, at: "loom" },
  jeans: { cost: { cloth: 4, rope: 1 }, at: "loom" },
  boots: { cost: { hide: 2, rope: 1 }, at: "loom" },
  hood: { cost: { cloth: 3, rope: 2, fiber: 4 }, at: "loom" },
  cloak: { cost: { cloth: 6, rope: 3, fiber: 10 }, at: "loom" },
  softpants: { cost: { cloth: 5, hide: 1, rope: 1 }, at: "loom" },
  wraps: { cost: { hide: 2, cloth: 3, rope: 2 }, at: "loom" },
  goggles: { cost: { plastic: 2, cloth: 3, rubber: 1 }, at: "loom", lvl: 2 },
  leather: { cost: { hide: 6, cloth: 2, plastic: 2, tape: 1 }, at: "loom", lvl: 2 },
  chaps: { cost: { hide: 4, cloth: 2, plastic: 1 }, at: "loom", lvl: 2 },
  highboots: { cost: { hide: 4, rubber: 2, nails: 4 }, at: "loom", lvl: 2 },
  // The sheets are rolled at the furnace, here they get their rivets and straps.
  mask: { cost: { plate: 2, steel: 1, hide: 1, bolts: 4 }, at: "loom", lvl: 3 },
  platevest: { cost: { plate: 5, hide: 4, bolts: 6, rope: 2 }, at: "loom", lvl: 3 },
  greaves: { cost: { plate: 3, hide: 2, bolts: 4 }, at: "loom", lvl: 3 },
  ironboots: { cost: { plate: 2, hide: 3, rubber: 1, bolts: 2 }, at: "loom", lvl: 3 },
  nvhelmet: { cost: { nightglass: 1, kevlar: 3, titanbar: 1, battery: 1, plastic: 2 }, at: "loom", lvl: 3 },
  platecarrier: { cost: { titanbar: 3, kevlar: 5, plastic: 3, tape: 2 }, at: "loom", lvl: 3 },
  tacpants: { cost: { kevlar: 3, cloth: 3, plastic: 2 }, at: "loom", lvl: 3 },
  assault: { cost: { kevlar: 2, hide: 3, rubber: 2, titanbar: 1 }, at: "loom", lvl: 3 },
  // On the stove in the house.
  skewer: { cost: { meat: 2, berry: 3, log: 1 }, at: "stove" },
  // The water comes from the well in the yard.
  broth: { cost: { meat: 3, log: 1 }, at: "stove" },
  ragout: { cost: { meat: 3, gourd: 1, log: 1 }, at: "stove" },
  porridge: { cost: { corn: 4, honey: 1, log: 1 }, at: "stove" },
  pie: { cost: { apple: 4, corn: 2, honey: 1, log: 1 }, at: "stove" },
  soup: { cost: { gourd: 2, corn: 2, log: 1 }, at: "stove" },
  omelet: { cost: { egg: 3, potato: 1, log: 1 }, at: "stove" },
  // What is of iron is forged where the fire is, never on a table and never out of the backpack.
  machete: { cost: { ingot: 3, log: 2, tape: 1 }, at: "furnace" },
  pedals: { cost: { ingot: 2, bolts: 2 }, at: "bench" },
  carrier: { cost: { plank: 3, nails: 4 }, at: "bench" },
  vest: { cost: { ingot: 5, hide: 2, tape: 2 }, at: "loom", lvl: 3 },
  crowbar: { cost: { ingot: 3, tape: 1 }, at: "furnace" },
  cutter: { cost: { motor: 1, battery: 1, disc: 2, steel: 3, plastic: 2 }, at: "bench" },
  bigpack: { cost: { pack: 1, hide: 4, cloth: 5, rope: 4 }, at: "loom", lvl: 2 },
  armypack: { cost: { bigpack: 1, kevlar: 3, plastic: 3, hide: 4 }, at: "loom", lvl: 3 },
  helmet: { cost: { steel: 3, hide: 1, cloth: 2 }, at: "furnace" },
  armor: { cost: { vest: 1, kevlar: 4, steel: 4, tape: 2 }, at: "loom", lvl: 3 },
  pads: { cost: { jeans: 1, kevlar: 2, plastic: 2 }, at: "loom", lvl: 2 },
  berets: { cost: { boots: 1, kevlar: 1, hide: 2 }, at: "loom", lvl: 2 },
  // who: the one who has to live here for it. lvl: the level the station needs.
  sledge: { cost: { steel: 4, oakplank: 1, tape: 2 }, at: "furnace", who: "smelter" },
  // Only in the second furnace: until then he has seen what the fog does to somebody with a knife of stone, and the far roads lie before him.
  armyknife: { cost: { steel: 2, hide: 1, rope: 1 }, at: "furnace", lvl: 2 },
  chainsaw: { cost: { engine: 1, steel: 4, spring: 2, plastic: 4, copperbar: 2 }, at: "saw", lvl: 2, who: "carpenter" },
  // Михалыч knows how a big spanner has to be, and makes petrol from the corn of the farm.
  wrench: { cost: { steel: 3, tape: 1 }, at: "furnace", who: "mechanic" },
  fuel: { cost: { corn: 5, coal: 1 }, at: "garage", lvl: 2, who: "mechanic" },
  titanbar: { cost: { titan: 2, coal: 2 }, at: "furnace", lvl: 2, who: "smelter" },
  // The saw and the furnace. Everything is ready at once.
  plank: { cost: { log: 1 }, at: "saw" },
  birchplank: { cost: { birchlog: 1 }, at: "saw" },
  oakplank: { cost: { oaklog: 2 }, at: "saw" },
  mapleplank: { cost: { maplelog: 2 }, at: "saw" },
  ingot: { cost: { iron: 2, log: 1 }, at: "furnace" },
  copperbar: { cost: { copper: 2, log: 1 }, at: "furnace" },
  steel: { cost: { ingot: 2, coal: 2 }, at: "furnace" },
  spring: { cost: { steel: 1 }, at: "furnace" },
  tube: { cost: { steel: 2, coal: 1 }, at: "furnace" },
  receiver: { cost: { steel: 2, ingot: 1, coal: 1 }, at: "furnace" },
  plate: { cost: { ingot: 2 }, at: "furnace" },
  disc: { cost: { steel: 1, stone: 2 }, at: "furnace", n: 2 },
  // order: nobody makes it with his own hands, it has to be ordered from the master, see works.js.
  armorplate: { cost: { steel: 2, ingot: 1, coal: 1 }, at: "smeltery", who: "smelter", order: true },
  beam: { cost: { oakplank: 2, ingot: 2, bolts: 1 }, at: "sawmill", who: "carpenter", order: true },
  section: { cost: { steel: 1, ingot: 1, bolts: 1 }, at: "smithy", who: "gunsmith", order: true },
  titanarmor: { cost: { titanbar: 4, armorplate: 2, kevlar: 4, hide: 2 }, at: "smithy", who: "gunsmith", order: true },
  cararmor: { cost: { armorplate: 4, plate: 4, bolts: 8 }, at: "smithy", who: "gunsmith", order: true },
  powder: { cost: { sulfur: 1, coal: 1 }, at: "gunbench", n: 3 },
  // An ordinary pistol: four things, and it lasts long once it is made. In the bigger ones is also what their rounds used to cost.
  pistol: { cost: { tube: 1, receiver: 1, spring: 1, birchplank: 1 }, at: "gunbench" },
  shotgun: { cost: { tube: 2, receiver: 1, spring: 1, birchplank: 3, copperbar: 3, powder: 6 }, at: "gunbench" },
  rifle: { cost: { tube: 2, receiver: 2, spring: 2, oakplank: 3, copperbar: 4, powder: 8 }, at: "gunbench" },
  // What he puts on them later. Laser and magazine are too much for him alone: the gunsmith has to be there, and with him comes the second level.
  silencer: { cost: { tube: 1, steel: 1, rubber: 2, tape: 1 }, at: "gunbench" },
  longbarrel: { cost: { tube: 2, steel: 1, copperbar: 2 }, at: "gunbench" },
  foregrip: { cost: { birchplank: 2, steel: 1, rubber: 1, bolts: 2 }, at: "gunbench" },
  laser: { cost: { battery: 1, bulb: 1, wire: 2, plastic: 3, tape: 2 }, at: "gunbench", who: "gunsmith" },
  bigmag: { cost: { plate: 2, spring: 2, plastic: 2, bolts: 3 }, at: "gunbench", who: "gunsmith" },
  // "lvl" is the level the station needs.
  crossbow: { cost: { birchplank: 4, spring: 2, rope: 3, ingot: 3, nails: 10 }, at: "gunbench", lvl: 2 },
  smg: { cost: { tube: 2, receiver: 2, spring: 3, plastic: 5, copperbar: 6, lead: 12, powder: 12 }, at: "gunbench", lvl: 2 },
  minigun: { cost: { tube: 6, receiver: 3, spring: 4, plastic: 6, chip: 1, copperbar: 12, lead: 20, powder: 20 }, at: "gunbench", lvl: 3 },
};
export const BUILDS = {
  floor: { name: "Настил", cost: { log: 2 }, note: "Пол для новой комнаты." },
  wall: { name: "Стена", cost: { log: 3 }, note: "Задерживает заражённых. Стену можно улучшить и починить, а сломанную собрать заново." },
  loop: { name: "Стена с бойницей", cost: { log: 2, plank: 2, nails: 2 }, note: "Через щель можно стрелять и бить копьём, а враг вас не достанет." },
  gate: { name: "Ворота", cost: { oakplank: 2, log: 2, nails: 2, bolts: 1 }, note: "Пропускают только вас. Через щель в створке тоже можно стрелять." },
  // town: only in a settlement, see works.js. It stands at once as strong as a wall of steel.
  steelfence: { name: "Стальной забор", cost: { section: 1 }, town: true, note: "Сквозь прутья можно стрелять и бить копьём. Сразу прочный, как стальная стена. Секции куют в кузнице." },
  bench: { name: "Верстак", cost: { log: 6, stone: 4, nails: 4 }, hand: true, note: "Делается руками и ставится на базе. На нём точат биты и делают детали велосипеда.", once: true },
  loom: { name: "Ткацкий станок", cost: { log: 10, stone: 4, rope: 2, nails: 4 }, note: "На нём ткут ткань и шьют всю одежду, от кепки до брони.", once: true, at: "bench" },
  // Shelves: places in the one storehouse. The small one is knocked together by hand and listed with the things the hero
  // makes alone.
  smallbox: { name: "Малая полка", cost: { log: 4, nails: 2 }, cells: 10, shelf: true, hand: true, note: "Ещё 10 мест на складе. Делается руками и ставится на базе." },
  box: { name: "Полка", cost: { plank: 4, ingot: 2 }, cells: 15, shelf: true, note: "Ещё 15 мест на складе. По вещам на полке видно, сколько занято." },
  wardrobe: { name: "Большой стеллаж", cost: { ingot: 6, mapleplank: 4, bolts: 4 }, cells: 30, shelf: true, note: "Ещё 30 мест на складе. Сюда поместится всё, что вы унесли из городка." },
  saw: { name: "Столярный стол", cost: { log: 8, iron: 2, nails: 4 }, note: "Распиливает брёвна на доски. Из какого дерева бревно, из такого и доска.", once: true, at: "bench" },
  furnace: { name: "Плавильная печь", cost: { stone: 12, iron: 3 }, note: "Плавит руду в слитки, варит сталь и отливает части оружия.", once: true, at: "bench" },
  gunbench: { name: "Оружейный верстак", cost: { ingot: 4, plank: 6, bolts: 4 }, note: "Здесь смешивают порох и собирают огнестрел из частей.", once: true, at: "bench" },
  // The four big buildings of a settlement. instead: what they take the place of. It is taken down, its whole price comes back.
  barn: { name: "Большой склад", cost: { plank: 40, oakplank: 6, stone: 20, nails: 20, ingot: 8 }, cells: 240, shelf: true, once: true, town: true, instead: ["smallbox", "box", "wardrobe"], note: "Вместо всех полок. Всё, что на них лежит, переедет само, а за полки вернётся материал." },
  smeltery: { name: "Плавильня", cost: { stone: 40, ingot: 14, steel: 4, plank: 12, bolts: 6 }, once: true, town: true, who: "smelter", instead: ["furnace"], note: "Вместо печи. Тимур плавит на заказ, даже когда вас нет дома." },
  smithy: { name: "Кузница", cost: { stone: 24, oakplank: 8, steel: 8, ingot: 12, bolts: 8, coal: 8 }, once: true, town: true, who: "gunsmith", instead: ["bench", "gunbench"], note: "Вместо обоих верстаков. Семён куёт на заказ: оружие, броню, заборы из стали." },
  sawmill: { name: "Лесопилка", cost: { log: 24, plank: 16, ingot: 8, steel: 4, bolts: 6, rope: 4 }, once: true, town: true, who: "carpenter", instead: ["saw"], note: "Вместо столярного стола. Егор пилит на заказ и сушит доски." },
  mine: { name: "Шахта", cost: { log: 12, plank: 10, steel: 3, bolts: 6, rope: 4 }, note: "Даёт руду, камень и уголь, вагонетка везёт их прямо на склад. Работает, только когда у вас живёт шахтёр.", once: true, hands: "smelter" },
  bike: { name: "Велосипед с багажником", cost: { bikeframe: 1, wheel: 2, chain: 1, bikebar: 1, bikeseat: 1, pedals: 1, carrier: 1, bolts: 5, tape: 10, ingot: 5 }, note: "На нём доезжают до депо, дубового леса и глубокого рудника. В багажнике 15 ячеек, дома всё из него само ложится на склад.", cells: 15, once: true, at: "bench" },
  garage: { name: "Гараж", cost: { plank: 16, ingot: 8, stone: 10, nails: 12, bolts: 6 }, note: "Крыша для велосипеда и место для работы. Здесь собирают мотоцикл.", once: true },
  // The room for the car. He builds it with his own hands, nobody has to live here for it, see carbay.js.
  carbay: { name: "Место для «Грома»", cost: { plank: 20, ingot: 10, stone: 16, nails: 16, bolts: 8 }, note: "Большой гараж для «Грома»: ворота, яма, свет. Закатите машину внутрь, руками, и собирайте её узел за узлом.", once: true },
  moto: { name: "Мотоцикл", cost: { frame: 1, block: 1, gastank: 1, tyre: 2, battery: 1, steel: 4, bolts: 8, tape: 2 }, note: "Две большие сумки сзади, 45 мест. На нём доезжают до фермы, городка и бункера. На поездку сквозь туман нужна канистра бензина.", cells: 45, once: true, at: "garage" },
  // Everybody who lives here eats out of it, see village.js.
  pot: { name: "Общий котёл", cost: { ingot: 3, log: 6, stone: 6 }, note: "Горячая еда для всех, кто живёт у вас, и длинный стол со скамьями. Горячему все рады, и продуктов уходит меньше.", once: true, at: "bench" },
  // Food of his own, see field.js. most: so many of them. What grows there he chooses at the bed itself.
  field: { name: "Грядка", cost: { plank: 4, stone: 4 }, note: "Картошка, капуста, кукуруза или тыква: одна штука на семена. Созревает за день, с фермером урожай вдвое больше. До четырёх грядок.", most: 4 },
  coop: { name: "Курятник", cost: { plank: 10, nails: 8, cloth: 2, corn: 4 }, note: "Пять кур придут на кукурузу. Несут яйца, пока им есть что клевать: две кукурузы в день.", once: true },
  // For the eye only. Whoever has brought one from the market on the roof finds it here, see curios.js.
  gnome: { name: "Садовый гном", cost: { gnome: 1 }, note: "Украсит двор. Держит фонарь и улыбается.", decor: true },
  flamingo: { name: "Розовый фламинго", cost: { flamingo: 1 }, note: "Украсит двор. Стоит на одной ноге и не жалуется.", decor: true },
  owl: { name: "Каменная сова", cost: { owl: 1 }, note: "Украсит двор. Смотрит за всеми сразу.", decor: true },
};
// It is put together node by node: what all of them take, see nodes.js and rig.js.
BUILDS.moto.cost = total("moto");
// What the garage makes of the bicycle: a bigger box on its rack. No building of its own, the bicycle carries it, see bay.js.
export const TRUNK = { name: "Большой короб", cost: { plank: 4, ingot: 2, bolts: 4 }, cells: 20, at: "garage", note: "Встаёт на велосипед вместо старого. В багажнике станет 20 ячеек вместо 15." };
// What it takes to put a broken wall of the old house together again.
export const MEND = { log: 4, nails: 2 };
// What came with the house. He may put it elsewhere and turn it, but it cannot be taken apart.
export const LOOSE = { chest: "Старая полка", fire: "Костёр", sofa: "Диван", stove: "Кухонная плита", table: "Стол", chair: "Стул", rug: "Ковёр", board: "Доска с планами", junk: "Куча хлама", tire: "Старые шины", barrel: "Бочка", stump: "Пенёк" };
// Which big building does the work of an old station, and how good it is at it as soon as it stands.
// What is forged at the fire: whatever he can hold or wear. Everything else that comes from the furnace is poured.
export const forged = (k) => ["furnace", "smeltery"].includes(RECIPES[k]?.at) && !!ITEMS[k].slot;
export const STANDS = { bench: ["smithy", 1], gunbench: ["smithy", 2], furnace: ["smeltery", 2], saw: ["sawmill", 2] };
// Level two takes a rescued specialist, level three also a full blueprint.
// The weaving room takes nobody: what he wears he makes himself.
export const LEVELS = {
  loom: [
    { cost: { plank: 14, ingot: 4, cloth: 6, nails: 10, bolts: 4 }, gives: ["goggles", "leather", "chaps", "highboots", "pads", "berets", "bigpack"] },
    { cost: { steel: 8, oakplank: 8, plastic: 6, bolts: 10, copperbar: 3 }, gives: ["mask", "platevest", "greaves", "ironboots", "nvhelmet", "platecarrier", "tacpants", "assault", "vest", "armor", "armypack"] },
  ],
  gunbench: [
    { who: "gunsmith", cost: { steel: 4, oakplank: 4, plastic: 4, bolts: 4 }, gives: ["crossbow", "smg"] },
    { who: "gunsmith", cost: { steel: 8, plastic: 8, lead: 6, chip: 1 }, gives: ["minigun"] },
  ],
  saw: [{ who: "carpenter", cost: { steel: 4, birchplank: 14, bolts: 6, tape: 3 }, gives: ["chainsaw"] }],
  furnace: [{ who: "smelter", cost: { steel: 6, stone: 16, copperbar: 4, coal: 6 }, gives: ["armyknife", "titanbar"] }],
  // cells: so many places the storehouse has then.
  barn: [{ who: "carpenter", cost: { beam: 6, plank: 30, steel: 6, bolts: 10 }, cells: 400, gives: [] }],
  smithy: [{ who: "gunsmith", cost: { steel: 8, plastic: 8, lead: 6, chip: 1 }, gives: ["minigun"] }],
  // The third one is for the car, see grom.js. opens: what that is good for, in words.
  garage: [
    { who: "mechanic", cost: { steel: 8, oakplank: 6, plastic: 6, bolts: 12, tape: 4 }, gives: ["fuel"] },
    { who: "mechanic", cost: { steel: 12, mapleplank: 8, plastic: 8, bolts: 16, copperbar: 4 }, gives: [], opens: "ремонт «Грома», обвес и покраска" },
  ],
  // The old house itself. The plan hangs on the board in it.
  house: [{ who: "carpenter", cost: { plank: 20, birchplank: 16, stone: 24, nails: 16, bolts: 8, steel: 4 }, gives: [] }],
};
// A strong house: so much more health, so much stronger walls and gates.
export const HEARTY = 15, STURDY = 1.4;
// What comes out of the mine, one after the other.
export const ORES = ["coal", "iron", "lead", "coal", "sulfur", "iron", "coal", "copper", "lead", "iron", "coal", "sulfur", "stone", "iron", "coal", "lead", "copper", "sulfur", "coal", "iron"];
// Where people sit and wait: behind locked doors in ordinary places, with a mattress, a candle and something to eat. zone: in which
// place, title and text: how the task is called, tool: what opens it, one of these will do. room: a door inside of a house, box: a
// closed box with one door that stands by itself: which door and which box is told by rooms.js. The others have rules of their own.
export const SPOT = {
  cell: { zone: 3, title: "Голос в эфире", text: "Найти человека в депо", tool: ["crowbar", "cutter"] },
  office: { zone: 3, title: "Голос в эфире", text: "Найти человека в депо", tool: ["crowbar"], box: "booth" },
  trailer9: { zone: 9, title: "Стук из леса", text: "Найти, кто стучит в дубовом лесу", tool: [], box: "trailer" },
  wagon9: { zone: 9, title: "Стук из леса", text: "Найти, кто стучит в дубовом лесу", tool: ["crowbar"], box: "wagon" },
  wagon10: { zone: 10, title: "Стук с рудника", text: "Найти, кто стучит на руднике", tool: ["crowbar"], box: "wagon" },
  trailer10: { zone: 10, title: "Стук с рудника", text: "Найти, кто стучит на руднике", tool: [], box: "trailer" },
  // Nothing opens the cab: he needs time, and the hero has to give it to him, see combine.js.
  cab: { zone: 4, title: "Гудки с фермы", text: "Найти, кто сигналит на ферме", tool: [] },
  study: { zone: 4, title: "Огонёк на ферме", text: "Найти, кто заперт на ферме", tool: ["crowbar"], room: true },
  nursery: { zone: 4, title: "Огонёк на ферме", text: "Найти, кто заперт на ферме", tool: [], room: true },
  // More of them than anybody can beat: they have to be led away, see lure.js.
  shop: { zone: 5, title: "Свет в магазине", text: "Найти, кто заперся в магазине", tool: [] },
  flat: { zone: 5, title: "Стук в городке", text: "Найти, кто стучит в городке", tool: ["crowbar"], room: true },
  store: { zone: 5, title: "Стук в городке", text: "Найти, кто стучит в городке", tool: ["crowbar"], room: true },
  cells: { zone: 5, title: "Стук в городке", text: "Найти, кто стучит в городке", tool: [], room: true },
  ward: { zone: 6, title: "Огонёк в больнице", text: "Найти, кто заперт в больнице", tool: ["crowbar"], room: true },
  children: { zone: 6, title: "Огонёк в больнице", text: "Найти, кто заперт в больнице", tool: [], room: true },
};
// Who can be found. at: the station he makes better. gifts: what he has ready now and then, pause: seconds until the next
// one, brings: what he has with him. own: what he hands to the hero when he is free, and how much of it is left.
export const FOLK = {
  gunsmith: { name: "Семён", job: "оружейник", title: "Семён", line: "side", at: "gunbench", home: ["Палатка Семёна", "Дом Семёна"], gifts: [["spring", 1], ["tube", 1], ["receiver", 1]], pause: 1440, own: ["smg", 225] },
  carpenter: { name: "Егор", job: "плотник", title: "Егор", line: "wood", at: "saw", home: ["Палатка Егора", "Дом Егора"], gifts: [["birchplank", 2], ["oakplank", 1], ["nails", 4]], pause: 720, brings: [["engine", 1]], own: ["chainsaw", 40] },
  smelter: { name: "Тимур", job: "шахтёр", title: "Тимур", line: "ore", at: "furnace", home: ["Палатка Тимура", "Дом Тимура"], gifts: [["ingot", 1], ["copperbar", 1], ["coal", 2]], pause: 720, own: ["sledge", 70] },
  mechanic: { name: "Михалыч", job: "механик", title: "Михалыч", line: "wheels", at: "garage", home: ["Палатка Михалыча", "Дом Михалыча"], gifts: [["bolts", 3], ["tape", 1], ["fuel", 1]], pause: 720, own: ["wrench", 60] },
  farmer: { name: "Галина", job: "фермер", title: "Галина", line: "land", at: "field", home: ["Палатка Галины", "Дом Галины"], gifts: [["potato", 2], ["cabbage", 1], ["egg", 2]], pause: 600, own: ["fork", 60] },
};
export const isTree = (t) => t === "tree" || t === "birch" || t === "oak" || t === "maple";
// Where a thing is made: by hand, at a station, or with the wall button.
export const madeAt = (k) => (RECIPES[k] ? RECIPES[k].at || "items" : BUILDS[k].hand ? "items" : BUILDS[k].at || "build");
// Is it on the list there? What his bare hands can do the loom can do as well.
export const makesAt = (k, t) => !!(RECIPES[k] || BUILDS[k]) && (madeAt(k) === t || (!!t && RECIPES[k]?.also === t));
// How far the burglar has to be trained.
export const HEAVY = 3, SAFES = 5;
// Ten skills, ten ranks each, in the order in which he gets something out of them. The first five ranks cost one point, the other five
// two, and one comes with every level: for all of it that is not enough, he has to know what he wants. first: what the very first rank
// brings, he has to feel it at once, step: what every one after that adds. note: the one thing it promises. marks: what comes on top at a
// rank. What all of that does in the game, and the numbers of its page: skills.js.
export const RANKS = 10;
export const TOP = 100;
export const SKILLS = {
  gather: { name: "Добытчик", art: "axe", first: 0.2, step: 0.075, note: "Больше с дерева, камня, куста и туши", marks: { 5: "Дерево и камень: на удар меньше", 10: "Топор и кирка не ломаются" } },
  smith: { name: "Мастер", art: "bench", first: 0.15, step: 0.05, note: "Делаете быстрее, иногда сразу две вещи", marks: { 3: "Чините инструменты и биты", 5: "Оружие и вещи в 1,5 раза крепче", 10: "Чините оружие одной тряпкой" } },
  legs: { name: "Ноги", art: "boots", first: 0.08, step: 0.02, note: "Быстрее бег, быстрее крадётесь", marks: { 5: "Бьёте и стреляете на ходу", 10: "Бегуны не слышат ваших шагов" } },
  // Without the first rank of it he cannot do it at all, so that one is the whole roll, and what every next one adds makes it longer.
  roll: { name: "Кувырок", art: "roll", first: 1, step: 0.06, note: "Уходите кувырком из-под удара", marks: { 1: "Дважды быстро «Пригнуться»", 5: "Кувырок вдвое дешевле", 10: "После кувырка рывок" } },
  // The same here: the first rank is the third place, and what every next one adds makes his hands quicker.
  hands: { name: "Ловкие руки", art: "hands", first: 1, step: 0.06, note: "Третье место под рукой, и руки быстрее", marks: { 1: "Открыто третье место", 5: "Бинты из рюкзака под рукой", 10: "Перевязка не замедляет бег" } },
  shoot: { name: "Стрелок", art: "pistol", first: 0.12, step: 0.035, note: "Меньше тратите выстрелов, чаще попадаете", marks: { 5: "Стрельба на 25% быстрее", 10: "Первый выстрел точный" } },
  stamina: { name: "Выносливость", art: "water", first: 0.15, step: 0.05, note: "Меньше тратите еды и воды", marks: { 5: "Раны заживают и натощак", 10: "Ещё один ряд в рюкзаке" } },
  melee: { name: "Сила", art: "machete", first: 0.1, step: 0.03, note: "Бьёте сильнее и чаще", marks: { 5: "Удар может оглушить", 10: "Каждый 4-й удар мощный" } },
  health: { name: "Здоровье", art: "med", first: 0.1, step: 0.03, note: "Больше здоровья, лучше лечат бинты", marks: { 5: "Раны заживают вдвое быстрее", 10: "Второй шанс раз за вылазку" } },
  lock: { name: "Взломщик", art: "crowbar", first: 0.2, step: 0.04, note: "Замки и сейфы быстрее и тише", marks: { 3: "Режете решётки пилой", 5: "Вскрываете сейфы", 10: "Взлом почти бесшумный" } },
};
// What a worn thing needs to be as good as new. Guns are mended at their own bench and nowhere else, see CARE in gunmods.js. Tools take a trained hand, clothes and
// armour anybody can mend, with a little of what they are made of.
export const FIXES = {
  axe: { log: 1, stone: 1 }, pick: { log: 1, stone: 1 }, spear: { log: 1, stone: 1 }, bat: { log: 1 }, nailbat: { log: 1, nails: 2 }, machete: { ingot: 1 },
  crowbar: { ingot: 1 }, wrench: { ingot: 1 }, fork: { log: 1, ingot: 1 }, titanpick: { steel: 1 }, sledge: { steel: 1 }, armyknife: { steel: 1 },
  cap: { cloth: 1 }, jacket: { cloth: 2 }, jeans: { cloth: 2 }, boots: { hide: 1 }, berets: { hide: 1 }, flightjacket: { hide: 1 },
  pads: { plastic: 1 }, vest: { ingot: 1 }, helmet: { steel: 1 }, visor: { steel: 1 }, armor: { steel: 1 }, suit: { kevlar: 1 }, titanarmor: { titanbar: 1 },
  hood: { cloth: 1 }, cloak: { cloth: 2 }, softpants: { cloth: 1 }, wraps: { cloth: 1 }, goggles: { plastic: 1 }, leather: { hide: 1 }, chaps: { hide: 1 }, highboots: { hide: 1 },
  mask: { plate: 1 }, platevest: { plate: 1 }, greaves: { plate: 1 }, ironboots: { hide: 1 }, nvhelmet: { kevlar: 1 }, platecarrier: { kevlar: 1 }, tacpants: { kevlar: 1 }, assault: { hide: 1 },
};
// What is sewn, with needle and thread. All the rest is mended.
export const SEWN = ["cap", "jacket", "flightjacket", "jeans", "pads", "hood", "cloak", "softpants", "wraps", "leather", "chaps", "tacpants"];
// Less than this part of it is left: from here on one sees it on him as well.
export const RAGS = 1 / 3;
// Where raw things come from. Recipes add their own workplace. The place he can get to first stands first: in one line of his phone the others are cut off,
// and no hint leads him where it is still closed as long as the thing lies nearer, see severLadder.test.ts.
export const FROM = {
  log: "ветки на земле, сосны топором", birchlog: "берёзы в ближнем бору, топор", oaklog: "дубы, Дубовый лес и ферма", maplelog: "клёны, Чёрный лес и городок", stone: "камни на земле, валуны киркой", iron: "рыжие жилы в бору и карьере, кирка", copper: "зелёные жилы в карьере, кирка", coal: "чёрные глыбы в карьере, кирка",
  fiber: "сухая трава", hide: "олени и волки в бору", meat: "олени и волки в бору", nails: "ящики, карманы зомби", seeds: "карманы зомби и ящики, очень редко, мешки на Тихой ферме", tape: "ящики в бору, карьере и депо", bolts: "ящики, громилы", powder: "карьер, депо, громилы", lead: "Глубокий рудник, серые глыбы", sulfur: "Глубокий рудник, жёлтые глыбы", plastic: "ящики карьера и депо",
  jeans: "шкафы и чемоданы", boots: "шкафы и чемоданы", stew: "магазины и подвалы городка", crackers: "магазины и кухни", choco: "магазины, столы, шкафчики", jam: "погреба и кухни", honey: "ульи на ферме", apple: "яблони на ферме", corn: "своя грядка, поле на ферме", gourd: "своя грядка, огород на ферме", potato: "своя грядка, огород на ферме", cabbage: "своя грядка, огород на ферме", egg: "свой курятник", soda: "магазины, холодильники", kit: "больница, сейфы, солдаты",
  kevlar: "ящики в лесу и на руднике, полиция, больница, солдаты", motor: "Глубокий рудник, ферма, автосервис в городке", battery: "ящики депо, разбитые мотоциклы, автосервис", disc: "гаражи, котельная больницы", wheel: "старые велосипеды в бору и карьере, изредка ящики", chain: "старые велосипеды в бору и карьере, изредка ящики", bikeframe: "в траве ближнего бора, её видно издалека", bikebar: "старые велосипеды в бору и карьере, изредка ящики", bikeseat: "старые велосипеды в бору и карьере, изредка ящики", helmet: "полиция, солдаты", pads: "запертые комнаты", berets: "полиция, армейские грузовики",
  gold: "торговый город, ювелирный", gem: "торговый город, ювелирный", jacket: "торговый город, магазин одежды", carbine: "Барс, крыша торгового города", sabre: "Барс, крыша торгового города", visor: "Барс, крыша торгового города", suit: "Барс, крыша торгового города", gnome: "Матвей, крыша торгового города", flamingo: "Матвей, крыша торгового города", owl: "Матвей, крыша торгового города",
  bluecard: "бункер, на офицере в душевых", redcard: "бункер, у дежурного в кинозале",
  plan: "старый бункер, нижний этаж", plan2: "торговый город, автосалон", plan3: "старый аэродром, мастерская",
  dural: "старый аэродром, ангар и мастерская", airradio: "старый аэродром, вышка", flightjacket: "аэродром, комната пилотов",
  v8: "Грузовое депо, на поддоне", radiator: "Тихая ферма, у сломанного пикапа", gearbox: "Пустой городок, автосервис", pump: "Чёрный лес", bigwheel: "Глубокий рудник",
  titan: "Глубокий рудник, светлые жилы, покажет шахтёр", engine: "из старой пилы плотника", frame: "Дубовый лес, разбитый мотоцикл", gastank: "Грузовое депо, разбитый мотоцикл", tyre: "Дубовый лес", block: "Глубокий рудник, лебёдка", fuel: "депо, багажники, гаражи",
  silencer: "полицейские и оружейные, очень редко", longbarrel: "оружейные, очень редко", laser: "солдаты и оружейные, очень редко", bigmag: "солдаты и оружейные, очень редко", foregrip: "оружейные, очень редко",
  nightglass: "старый бункер, оружейная и хранилище, Барс на крыше торгового города", goggles: "торговый город, спорттовары", leather: "торговый город, магазин одежды", chaps: "торговый город, магазин одежды", highboots: "шкафы городка, торговый город",
  chip: "красные ящики в депо", berry: "ягодные кусты", roast: "жарят на костре, дома или в лагере", can: "ящики, карманы зомби", water: "ящики и полки, дома из колодца", spring: "Дубовый и Чёрный лес, сундуки охотников", receiver: "сейфы, оружейные за решётками", zipgun: "ящики в бору", pistol: "полиция, карманы полицейских", shotgun: "ферма, ружейный шкаф", rifle: "оружейные за решётками", smg: "солдаты, сейфы",
};
// Walls, embrasures and gates share these grades.
export const FORT = ["wall", "loop", "gate", "steelfence"];
export const GRADES = [
  { name: "Дерево", hp: 90, fix: { log: 1 } },
  { name: "Кирпич", hp: 220, cost: { stone: 4 }, fix: { stone: 2 } },
  { name: "Сталь", hp: 500, cost: { plate: 1, bolts: 1 }, fix: { ingot: 1 } },
];

export const FOES = {
  walker: { name: "Зомби", hp: 40, speed: 1.35, hit: 12, sight: 6.5, delay: 1.5, size: 1, xp: 14, loot: { cloth: 0.35, nails: 0.3, rope: 0.2, water: 0.14, can: 0.14 } },
  // ear: so many times as far as the others he hears, and he comes running, see noise() in game.js.
  runner: { name: "Бегун", hp: 30, speed: 3.7, hit: 10, sight: 8.5, ear: 2.6, delay: 1.1, size: 0.96, xp: 18, loot: { cloth: 0.4, bandage: 0.45, tape: 0.2 } },
  heavy: { name: "Громила", hp: 240, speed: 1.1, hit: 34, sight: 6.5, delay: 1.9, size: 1.24, xp: 32, loot: { bolts: 0.5, nails: 0.5, tape: 0.35, can: 0.35, powder: 0.4, gasket: [1, 2, 0.2] } },
  boss: { name: "Смотритель", hp: 620, speed: 1.75, hit: 34, sight: 9, delay: 1.7, size: 1.45, xp: 90, loot: { med: 1, tape: 1, bolts: 1, can: 1 } },
  wolf: { name: "Волк", hp: 22, speed: 4, hit: 7, sight: 7, delay: 1.2, size: 1, xp: 16, animal: true, loot: { meat: 1, hide: 1 } },
  // The big places. Without armour a few blows are enough.
  farmer: { name: "Фермер", hp: 60, speed: 1.6, hit: 16, sight: 7, delay: 1.35, size: 1, xp: 20, loot: { nails: 0.3, rope: 0.25, apple: [1, 1, 0.3], corn: [1, 1, 0.25], cloth: 0.25, rubber: [1, 1, 0.12], seeds: [1, 1, 0.1] } },
  citizen: { name: "Горожанин", hp: 75, speed: 1.9, hit: 19, sight: 8, delay: 1.25, size: 1, xp: 24, loot: { cloth: 0.3, tape: [1, 1, 0.18], nails: 0.2, can: [1, 1, 0.14], choco: [1, 1, 0.12], bandage: [1, 1, 0.15], bulb: [1, 1, 0.06] } },
  sprinter: { name: "Спринтер", hp: 55, speed: 4.05, hit: 14, sight: 10, ear: 2.6, delay: 1, size: 0.97, xp: 30, quick: true, loot: { cloth: 0.4, bandage: [1, 2, 0.35], soda: [1, 1, 0.3], tape: [1, 1, 0.25] } },
  cop: { name: "Полицейский", hp: 210, speed: 1.75, hit: 24, sight: 8.5, delay: 1.35, size: 1.06, xp: 55, armor: 0.25, loot: { pistol: [1, 1, 0.3], powder: [1, 2, 0.4], bandage: [1, 1, 0.35], kevlar: [1, 1, 0.35], tape: [1, 1, 0.3], silencer: [1, 1, 0.03] } },
  brute: { name: "Мясник", hp: 480, speed: 1.45, hit: 48, sight: 7.5, delay: 1.8, size: 1.34, xp: 90, big: true, loot: { stew: [1, 3, 0.7], bolts: [1, 3, 0.6], steel: [1, 2, 0.4], med: [1, 1, 0.3], powder: [2, 4, 0.5] } },
  patient: { name: "Пациент", hp: 65, speed: 2.5, hit: 17, sight: 7, delay: 1.1, size: 0.97, xp: 26, loot: { bandage: [1, 2, 0.45], cloth: 0.35 } },
  medic: { name: "Санитар", hp: 170, speed: 1.9, hit: 24, sight: 8, delay: 1.3, size: 1.06, xp: 48, loot: { bandage: [1, 3, 0.7], med: [1, 1, 0.3], tape: [1, 1, 0.3] } },
  soldier: { name: "Солдат", hp: 260, speed: 1.8, hit: 28, sight: 9, delay: 1.35, size: 1.08, xp: 75, armor: 0.3, loot: { smg: [1, 1, 0.25, 0.1, 0.3], powder: [1, 3, 0.5], lead: [1, 3, 0.4], kevlar: [1, 1, 0.45], kit: [1, 1, 0.08], stew: [1, 1, 0.4], nightglass: [1, 1, 0.03], laser: [1, 1, 0.03], bigmag: [1, 1, 0.03] } },
  // A soldier whose relief never came: he keeps his post and shoots, see sentry.js.
  sentry: { name: "Часовой", hp: 120, speed: 1.6, hit: 20, sight: 9.5, delay: 1.35, size: 1.06, xp: 60, armor: 0, lone: true, hue: "#ff4a34", loot: { powder: [1, 2, 0.5], lead: [1, 3, 0.4], spring: [1, 1, 0.35], receiver: [1, 1, 0.12], kevlar: [1, 1, 0.3], bandage: [1, 1, 0.3] } },
  // The one who gave the orders under the ground, see commandant.js.
  commandant: { name: "Комендант", hp: 900, speed: 2.5, hit: 56, sight: 13, delay: 1.5, size: 1.6, xp: 420, big: true, boss: true, armor: 0.75, hue: "#b7e04a", loot: { kit: [1, 2, 1], kevlar: [3, 5, 1], chip: [2, 3, 1], titanbar: [2, 3, 1], smg: [1, 1, 1, 0.7, 0.9], berets: [1, 1, 0.6] } },
  // The one with the trolleys in the hall of the trading city, see storekeeper.js.
  storekeeper: { name: "Кладовщик", hp: 1300, speed: 2.1, hit: 60, sight: 15, delay: 1.42, size: 1.6, xp: 520, big: true, boss: true, armor: 0.68, hue: "#ff8a1e", loot: { gold: [4, 6, 1], kit: [1, 2, 1], plate: [5, 8, 1], steel: [5, 8, 1], chip: [1, 2, 1], stew: [3, 5, 1], motor: [1, 1, 1] } },
  // The one who pushes a tractor for planes before him on the old airfield, see tug.js.
  tug: { name: "Буксир", hp: 1550, speed: 2.3, hit: 58, sight: 17, delay: 1.45, size: 1.62, xp: 620, big: true, boss: true, armor: 0.68, hue: "#ffd02e", loot: { kit: [1, 2, 1], dural: [6, 10, 1], steel: [5, 8, 1], fuel: [2, 3, 1], motor: [1, 1, 1], kevlar: [2, 4, 1], stew: [2, 4, 1] } },
  // Who still waits for his flight, who has loaded the cases, the dogs of the guard. And a fireman who has changed sides, see burner.js.
  passenger: { name: "Пассажир", hp: 55, speed: 1.8, hit: 17, sight: 7.5, delay: 1.3, size: 1, xp: 20, loot: { cloth: 0.35, choco: [1, 1, 0.2], bandage: [1, 1, 0.18], water: [1, 1, 0.16], gold: [1, 1, 0.05] } },
  loader: { name: "Грузчик", hp: 240, speed: 1.55, hit: 27, sight: 7.5, delay: 1.45, size: 1.14, xp: 52, loot: { bolts: [1, 3, 0.5], tape: [1, 2, 0.35], dural: [1, 1, 0.3], stew: [1, 1, 0.3], bandage: [1, 1, 0.25], bearing: [1, 2, 0.18] } },
  hound: { name: "Сторожевой пёс", hp: 55, speed: 4.5, hit: 15, sight: 10, ear: 2.6, delay: 1.1, size: 1.02, xp: 28, animal: true, loot: { meat: [1, 1, 0.8], hide: [1, 1, 0.8] } },
  burner: { name: "Поджигатель", hp: 250, speed: 1.5, hit: 20, sight: 9, delay: 1.6, size: 1.1, xp: 74, hue: "#ff5a1e", loot: { fuel: [1, 1, 0.35], kevlar: [1, 2, 0.6], bandage: [1, 2, 0.4], axe: [1, 1, 0.2, 0.3, 0.6] } },
  zero: { name: "Нулевой пациент", hp: 1300, speed: 2.1, hit: 42, sight: 11, delay: 1.5, size: 1.55, xp: 320, big: true, boss: true, loot: { kit: [1, 2, 1], chip: [2, 3, 1], kevlar: [2, 4, 1], smg: [1, 1, 1, 0.6, 0.8], motor: [1, 1, 0.6] } },
  // Each of these asks for another answer, see kinds.js. hue: his mark on the small map, low: he goes on all fours.
  leaper: { name: "Прыгун", hp: 75, speed: 3.3, hit: 22, sight: 9.5, delay: 1.5, size: 1, xp: 34, hue: "#ff7a22", low: true, loot: { hide: [1, 1, 0.9], rope: 0.2 } },
  bloater: { name: "Бурдюк", hp: 90, speed: 0.9, hit: 32, sight: 7, delay: 1.6, size: 1.12, xp: 34, hue: "#ffc02e", loot: { cloth: [1, 2, 0.9], stew: [1, 1, 0.5] } },
  spitter: { name: "Плевун", hp: 45, speed: 1.7, hit: 5, sight: 9.5, delay: 1.5, size: 1, xp: 28, hue: "#86ff3c", loot: { sulfur: [1, 1, 0.8], cloth: 0.3 } },
  screamer: { name: "Крикун", hp: 40, speed: 1.6, hit: 0, sight: 10, delay: 1.5, size: 1.14, xp: 28, hue: "#ff3a78", loot: { tape: [1, 1, 0.75], cloth: 0.35 } },
  riot: { name: "Щитоносец", hp: 180, speed: 1.35, hit: 10, sight: 8, delay: 1.7, size: 1.1, xp: 62, hue: "#5fb0ff", loot: { kevlar: [1, 1, 0.6], plastic: [1, 2, 0.75], bandage: [1, 1, 0.2] } },
  listener: { name: "Слухач", hp: 170, speed: 3.6, hit: 38, sight: 11, delay: 1.3, size: 1.08, xp: 58, big: true, hue: "#f6e9e2", loot: { bandage: [1, 2, 0.8], cloth: 0.3 } },
  deer: { name: "Олень", hp: 20, speed: 5.3, hit: 0, sight: 5.2, delay: 1, size: 1, xp: 10, animal: true, timid: true, loot: { meat: [2, 3, 1], hide: 1 } },
};

export const ZONES = [
  { name: "Старый дом", to: "До дома", here: "Туман позади", risk: "Дом", info: "Крыша над головой, колодец и костёр", at: [50, 51], marks: ["tree", "rock", "crate"] },
  { name: "Сосновый бор", to: "До бора", here: "Вы в Сосновом бору", risk: "Легко", info: "Сосны, берёзы, олени и чуть железа", at: [32, 29], marks: ["birch", "tree", "ore", "deer", "wolf", "zombie", "crate", "rock"] },
  { name: "Ржавый карьер", to: "До карьера", here: "Вы в карьере", risk: "Средне", info: "Железо, медь и уголь", at: [70, 26], marks: ["ore", "copper", "coal", "rock", "zombie", "wolf", "crate", "tree"] },
  { name: "Грузовое депо", to: "До депо", here: "Вы в депо", risk: "Сложно", info: "Платы и Смотритель", at: [15, 12], marks: ["crate", "zombie", "friend", "tree"] },
  { name: "Тихая ферма", to: "До фермы", here: "Вы на ферме", risk: "Средне", info: "Дубы, кукуруза, яблоки, мёд, детали и погреб с припасами", at: [29, 71], marks: ["oak", "zombie", "wolf", "locked", "stairs", "tree", "rock"] },
  { name: "Пустой городок", to: "До городка", here: "Вы в городке", risk: "Смертельно", info: "Толпы сильных зомби. Без брони не выжить", at: [85, 85], marks: ["maple", "zombie", "locked", "stairs", "crate"] },
  { name: "Старая больница", to: "До больницы", here: "Вы у больницы", risk: "Смертельно", info: "Лекарства, броня военных и тот, с кого всё началось", at: [67, 69], marks: ["maple", "zombie", "locked", "stairs", "crate", "tree", "rock"] },
  { name: "Старый бункер", to: "До бункера", here: "Вы у бункера", risk: "Смертельно", info: "Три этажа под землёй, без света. Внутри солдаты", at: [88, 46], marks: ["zombie", "locked", "stairs", "crate"] },
  { name: "Торговый город", to: "До торгового города", here: "Вы у торгового города", risk: "Смертельно", info: "Двенадцать магазинов, на крыше живой рынок", at: [87.5, 57.4], marks: ["zombie", "locked", "stairs", "crate", "friend"] },
  { name: "Дубовый лес", to: "До дубового леса", here: "Вы в дубовом лесу", risk: "Сложно", info: "Дубы, волки и брошенные машины", at: [22, 40], marks: ["oak", "birch", "tree", "zombie", "wolf", "crate", "rock"] },
  { name: "Глубокий рудник", to: "До рудника", here: "Вы на руднике", risk: "Сложно", info: "Свинец, сера и титан", at: [78, 36], marks: ["lead", "sulfur", "coal", "ore", "rock", "zombie", "crate"] },
  { name: "Чёрный лес", to: "До чёрного леса", here: "Вы в чёрном лесу", risk: "Смертельно", info: "Клёны и туман. Без хорошего оружия не ходят", at: [12, 60], marks: ["maple", "oak", "zombie", "wolf", "crate", "rock"] },
  { name: "Старый аэродром", to: "До аэродрома", here: "Вы на аэродроме", risk: "Смертельно", info: "Полоса, где «Гром» разгонится, дюраль и бензин", at: [80, 82], marks: ["zombie", "locked", "stairs", "crate"] }
];

import { PLACES, told } from "./boxes.js";
// Where the small parts lie is told by the places themselves, see boxes.js: the two nearest ones he can get to, so that it is one line. All the others
// show it on their cards on the map.
for (const k of new Set(Object.values(PLACES).flatMap((p) => Object.keys(p.parts)))) FROM[k] = told(k).map((i) => ZONES[i].name).join(", ");

// least, most, how often. A gun in a box or a pocket is an old one: the last two numbers say how much of it is left.
export const LOOT = {
  crate: { nails: [2, 4, 0.75], rope: [1, 2, 0.4], cloth: [1, 2, 0.4], tape: [1, 1, 0.5], bolts: [1, 2, 0.5], can: [1, 1, 0.35], water: [1, 1, 0.35], bandage: [1, 1, 0.3], zipgun: [1, 1, 0.1, 0.3, 0.7], seeds: [1, 1, 0.04] },
  // The same boxes as long as the first road is not free: he needs something to shoot with, so its parts lie on top.
  field: { nails: [2, 4, 0.85], tape: [1, 1, 0.6], bolts: [1, 2, 0.6], zipgun: [1, 1, 0.15, 0.3, 0.8], rope: [1, 2, 0.4], cloth: [1, 2, 0.4], can: [1, 1, 0.35], water: [1, 1, 0.35], bandage: [1, 1, 0.3], seeds: [1, 1, 0.04] },
  // Quarry and depot.
  army: { nails: [2, 3, 0.5], bolts: [1, 2, 0.5], tape: [1, 1, 0.35], powder: [1, 2, 0.4], plastic: [1, 3, 0.65], can: [1, 1, 0.35], water: [1, 1, 0.35], bandage: [1, 1, 0.45], pistol: [1, 1, 0.05, 0.1, 0.35] },
  // The depot had trucks: now and then a canister stands in a box, or a battery. Without one there is no motorcycle.
  depot: { fuel: [1, 1, 0.3], battery: [1, 1, 0.14], nails: [2, 3, 0.5], bolts: [1, 2, 0.5], tape: [1, 1, 0.35], powder: [1, 2, 0.4], plastic: [1, 3, 0.65], can: [1, 1, 0.35], water: [1, 1, 0.35], bandage: [1, 1, 0.45], pistol: [1, 1, 0.05, 0.1, 0.35] },
  // The oak wood and the deep mine: canisters as in the depot, but no battery.
  oak: { fuel: [1, 1, 0.3], nails: [2, 3, 0.5], bolts: [1, 2, 0.5], tape: [1, 1, 0.35], powder: [1, 2, 0.4], plastic: [1, 3, 0.65], can: [1, 1, 0.35], water: [1, 1, 0.35], bandage: [1, 1, 0.45], pistol: [1, 1, 0.05, 0.1, 0.35] },
  deep: { fuel: [1, 1, 0.3], nails: [2, 3, 0.5], bolts: [1, 2, 0.5], tape: [1, 1, 0.35], powder: [1, 2, 0.4], plastic: [1, 3, 0.65], can: [1, 1, 0.35], water: [1, 1, 0.35], bandage: [1, 1, 0.45], pistol: [1, 1, 0.05, 0.1, 0.35] },
  // The black wood: whoever left these had come to stay.
  black: { powder: [2, 4, 0.6], lead: [2, 4, 0.5], steel: [1, 2, 0.35], bolts: [2, 4, 0.5], bandage: [1, 2, 0.5], med: [1, 1, 0.2], kevlar: [1, 1, 0.25], fuel: [1, 1, 0.35], stew: [1, 1, 0.4], tape: [1, 2, 0.4], spring: [1, 1, 0.2], tube: [1, 1, 0.08], pistol: [1, 1, 0.08, 0.2, 0.5] },
};

// Chapters. A task counts an event; "fresh" tasks start counting with the step.
const t = (key, n, text, goal, extra) => ({ key, n, text, goal, ...extra });
export const CHAPTERS = [
  // part: here one of the three great parts of the game begins.
  { title: "Заселение", part: "Один", story: "Вы очнулись у разбитой машины. Рядом кто-то шевелится.", steps: [
    { say: "Как же болит голова... Где я?", tasks: [t("open:truck", 1, "Открыть багажник машины", "truck")] },
    { say: "Бита! Уже спокойнее.", tasks: [t("equip:weapon", 1, "Вооружиться битой", "bag")] },
    { say: "Он поднимается... Ударил и сразу назад.", tasks: [t("kill", 1, "Убить зомби", "foe", { fresh: true })] },
    // Whatever he gathered before counts too: with the automatic mode the yard can be empty when the task comes.
    { tasks: [t("get:berry", 3, "Собрать ягоды", "bush")] },
    { tasks: [t("eat", 1, "Съесть ягоды", "bag", { fresh: true })] },
  ] },
  { title: "Порядок дома", story: "За деревьями стоит брошенный дом. Стены ещё держатся, но две из них сломаны.", steps: [
    { tasks: [t("house", 1, "Осмотреть дом", "house"), t("kill:home", 1, "Убрать зомби у дома, лучше тихо", "foe")] },
    { say: "Тут можно жить. Но сперва порядок.", tasks: [t("open:chest", 1, "Осмотреть полку", "chest")] },
    { tasks: [t("get:stone", 3, "Собрать известняк", "pebble"), t("get:log", 3, "Собрать брёвна", "stick"), t("get:fiber", 4, "Собрать волокно", "grass")] },
  ] },
  { title: "Свои руки", story: "Голыми руками сосну не свалить. Нужны инструменты.", steps: [
    { tasks: [t("craft:axe", 1, "Сделать топор", "craft:axe")] },
    { say: "Острый. То, что надо.", tasks: [t("cut:tree", 2, "Срубить сосны", "tree")] },
    { tasks: [t("craft:pick", 1, "Сделать кирку", "craft:pick")] },
    { tasks: [t("cut:rock", 2, "Разбить валуны", "rock")] },
    { say: "В поле кто-то бродит. Нож спасёт от захвата.", tasks: [t("craft:knife", 1, "Сделать нож", "craft:knife")] },
  ] },
  { title: "Сквозь туман", story: "Сосновый бор за полем. Там дичь, но в тумане ходят заражённые. Со всеми не справиться. Остаётся бежать.", steps: [
    { say: "До бора через поле. Бежать и не останавливаться.", tasks: [t("zone:1", 1, "Пробежать поле до Соснового бора", "zone:1")] },
    { say: "Наконец-то бор. А это что за ящик?", tasks: [t("once:gate", 1, "Осмотреть ящик у тропы", "gift:1")] },
  ] },
  { title: "Тихая охота", story: "Олени пугливы. Подкрадывайтесь пригнувшись. Мясо потом жарят на костре у дома.", steps: [
    { say: "Пригнусь, чтобы не спугнуть.", tasks: [t("kill:deer", 2, "Добыть оленей", "deer")] },
    { say: "Сырым есть нельзя. Дома пожарю мясо на костре.", tasks: [t("roast", 2, "Пожарить мясо на костре", "fire"), t("craft:pack", 1, "Сшить рюкзак", "craft:pack")] },
  ] },
  { title: "Шорох в бору", story: "Ночью из бора доносились шаги. Много шагов.", steps: [
    { tasks: [t("craft:spear", 1, "Сделать копьё", "craft:spear")] },
    { say: "Их много. Буду брать по одному, со спины.", tasks: [t("kill:1", 6, "Убить заражённых в бору", "foe:1", { fresh: true }), t("open:crate", 2, "Обыскать ящики", "crate:1", { fresh: true })] },
    { say: "Перебью всех в тумане, и откроется путь дальше.", tasks: [t("clear:bor", 16, "Очистить дорогу до Соснового бора", "road:bor")] },
  ] },
  { title: "Ржавая жила", story: "Нужно железо. Его много в старом карьере.", steps: [
    // The furnace, the saw and the first three bars take eleven of them.
    { tasks: [t("get:iron", 12, "Добыть железо в карьере", "ore:2")] },
    // The first two things he builds. Whoever has mended his house before does not hear of it (had).
    { tasks: [t("build:bench", 1, "Построить верстак дома", "build:bench"), t("build:home", 1, "Починить дом", "build:home", { had: true })] },
  ] },
  { title: "Огонь и металл", story: "Руда сама по себе бесполезна. Её нужно расплавить.", steps: [
    { tasks: [t("build:furnace", 1, "Построить плавильную печь", "build:furnace"), t("build:saw", 1, "Построить столярный стол", "build:saw")] },
    { say: "Руда на складе. Теперь к печи и к столу.", tasks: [t("craft:ingot", 3, "Выплавить слитки железа", "craft:ingot"), t("craft:plank", 6, "Распилить сосну на доски", "craft:plank")] },
    // The weaving room stands beside it, in the same step: running games know the later ones by their number.
    { tasks: [t("craft:machete", 1, "Выковать мачете", "craft:machete"), t("build:loom", 1, "Построить ткацкую", "build:loom")] },
  ] },
  { title: "На двух колёсах", story: "До депо пешком не дойти: зомби там слишком быстрые. От велосипеда они отстанут.", steps: [
    // Two steps, as many as there have always been here: running games know the later ones by their number.
    { say: "Начну с рамы. Где-то же хоть одна ржавеет.", tasks: [t("own:bikeframe", 1, "Найти раму велосипеда", "own:bikeframe"), t("rig:bikeframe", 1, "Поставить раму дома", "build:bike")] },
    { say: "Дальше деталь за деталью.", tasks: [t("build:bike", 1, "Собрать велосипед", "build:bike")] },
  ] },
  // The first part of the game is over: until here he has done everything with his own hands. with: what counts is the first human
  // being, whoever it is and wherever he was found, see inventory.js.
  { title: "Голос в эфире", part: "Люди", story: "Всё своими руками, и конца этому не видно. А приёмник по ночам хрипит чужим голосом: где-то в депо живой человек.", steps: [
    { say: "Его заперли. Без лома замок не сбить.", tasks: [t("craft:crowbar", 1, "Выковать лом у печи", "craft:crowbar")] },
    { tasks: [t("zone:3", 1, "Доехать до грузового депо", "zone:3")] },
    { tasks: [t("with:out", 1, "Вызволить человека", "voice")] },
    { tasks: [t("with:home", 1, "Привести его домой", "zone:0")] },
    { tasks: [t("with:place", 1, "Сказать ему, где он будет спать", "guest")] },
    { say: "Теперь это не только моя работа.", tasks: [t("with:order", 1, "Дать ему первую работу", "order")] },
  ] },
  { title: "Хозяин депо", story: "Смотритель до сих пор охраняет склад. В красных ящиках лежат платы.", steps: [
    { say: "Аптечки, вода, оружие. Проверю всё ещё раз.", tasks: [t("kill:boss", 1, "Победить Смотрителя", "boss:3"), t("get:chip", 3, "Найти платы", "cache:3")] },
  ] },
  { title: "Оружейник", story: "Огнестрел в магазине не купишь. Его придётся собрать по частям.", steps: [
    { say: "Пистолет из стали, а для стали нужен уголь.", tasks: [t("get:coal", 6, "Добыть уголь в карьере", "coal:2")] },
    { tasks: [t("craft:steel", 2, "Сварить сталь в печи", "craft:steel")] },
    { tasks: [t("build:gunbench", 1, "Построить оружейный верстак", "build:gunbench")] },
    { say: "Ствол, затвор, пружина. Соберу как конструктор.", tasks: [t("craft:pistol", 1, "Собрать пистолет из частей", "craft:pistol")] },
  ] },
  { title: "Мотор", story: "Дальше дубового леса на велосипеде не уехать. Мотоцикл можно собрать и самому, были бы детали.", steps: [
    // From small parts that lie in boxes everywhere: this many of them, and he knows what they are good for. Two steps, as before.
    { say: "Прокладки, спицы, шестерёнки. Всё пойдёт в дело.", tasks: [t("bits:moto", 20, "Набрать деталей для мотоцикла", "part:moto")] },
    { tasks: [t("build:garage", 1, "Построить гараж", "build:garage"), t("build:moto", 1, "Собрать мотоцикл", "build:moto")] },
  ] },
  { title: "Золотые руки", story: "Машину в одиночку не поднять. За дубовым лесом видели человека, который чинил всё, что ездит.", steps: [
    { say: "Он где-то там: на ферме или в городке.", tasks: [t("with:mechanic", 1, "Найти механика: ферма или городок", "mechanic")] },
  ] },
  // The last one for now. The dead come to his house by themselves, see siege.js.
  { title: "Крепость", part: "Рубеж", story: "Мертвецы под окнами. Забор решит всё.", steps: [
    { say: "Двор открыт со всех сторон. Нужен забор.", tasks: [t("build:fort", 1, "Поставить забор вокруг дома", "build:wall")] },
    { say: "Дерево долго не простоит.", tasks: [t("up", 1, "Укрепить забор кирпичом и сталью", "fort")] },
  ] },
];
export const STEPS = CHAPTERS.flatMap((c, chapter) => c.steps.map((s) => ({ ...s, chapter })));
export const LOOKS = {
  skin: [0xe2b08c, 0xc98f68, 0x9a6544, 0x6b4430, 0xf0c9ab],
  tone: [0x2a1d17, 0x5a3820, 0x8f5a2b, 0xb98a4a, 0x7b7a78, 0x8c3419],
  hair: ["Короткая", "Ёжик", "Ирокез", "Хвост", "Длинная", "Без волос"],
  beard: ["Нет", "Щетина", "Борода", "Усы"],
};
