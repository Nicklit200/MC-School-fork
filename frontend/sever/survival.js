// The totals in inv stay compatible with the original save. Slots remember
// placement and player-made stacks, including after crafting or travelling.
export const capacity = 15;
export const tools = { tree: "axe", stone: "pick", scrap: "pick" };
export const durability = { axe: 12, pick: 14 };
export const hits = { tree: 2, stone: 2, scrap: 3 };
export const yields = { tree: 4, stone: 3, scrap: 3, berry: 2, cache: 1 };
export const damage = { axe: 15, pick: 13, spear: 26 };
export const recipes = {
  pick: [
    { tree: 4 },
    "Закрепите найденный наконечник на рукояти. Добывает камень и железо.",
  ],
  spear: [
    { tree: 4, stone: 3 },
    "26 урона. Достаёт до зомби раньше, чем он укусит.",
  ],
  axe: [{ tree: 2, stone: 2 }, "Рубит сосны. Запасной топор есть в палатке."],
  med: [{ berry: 3 }, "Восстанавливает 45 здоровья."],
  armor: [
    { scrap: 6, tree: 3 },
    "Вдвое снижает урон от укусов. Нужен верстак.",
  ],
  floor: [{ tree: 2 }, "Основание для лагеря. Поверх можно поставить стену."],
  wall: [{ tree: 3 }, "Не даёт зомби пройти напрямую. Поворот — R."],
  bench: [{ tree: 6, stone: 4 }, "Открывает бронежилет и радиостанцию."],
  radio: [
    { scrap: 8, cache: 3, tree: 5 },
    "Передайте координаты лагеря. Нужен верстак.",
  ],
};
export const notes = {
  axe: "Для рубки сосен. При добыче вы сами берёте топор в руки.",
  pick: "Раскалывает валуны и железные жилы. При добыче вы берёте её автоматически.",
  spear: "Дальний удар. Экипируйте, чтобы держать зомби на расстоянии.",
  armor: "Снижает урон от зомби вдвое, пока надет.",
  med: "Лечит 45 здоровья. Быстрое применение — H.",
  berry: "Восстанавливает 10 здоровья. Из трёх ягод можно сделать аптечку.",
  tree: "Брёвна для инструментов, оружия и построек. Рубите сосны топором.",
  stone: "Для верстака, копья и топора. Разбивайте серые валуны киркой.",
  scrap: "Для брони и передатчика. Добывайте киркой из рыжих жил в карьере.",
  cache: "Плата радиостанции из красного ящика в депо. При гибели сохраняется.",
};
export function upgrade(s) {
  const v = s.inv;
  for (const k of Object.keys(notes)) v[k] ??= 0;
  if (!s.story) {
    // All returning survivors also receive the starter axe.
    v.axe = 1;
    s.hand = v.spear ? "spear" : "axe";
    s.vest = !!v.armor;
    s.wear = { ...durability };
    s.story = { pick: false, forest: 0, ore: 0, boss: false, won: false };
    s.slots = Array(capacity).fill(null);
  }
  s.dead ??= [];
  s.wave ??= 0;
  s.story.pick ||= !!v.pick;
  syncSlots(s);
}
export function organize(s) {
  s.slots = Object.keys(notes)
    .filter((k) => s.inv[k] > 0)
    .map((k) => ({ k, n: s.inv[k] }));
  while (s.slots.length < capacity) s.slots.push(null);
}
export function syncSlots(s) {
  for (const k of Object.keys(notes)) {
    let rest = s.inv[k];
    let first = -1;
    for (let i = 0; i < capacity; i++) {
      const slot = s.slots[i];
      if (slot?.k !== k) continue;
      if (!rest) {
        s.slots[i] = null;
        continue;
      }
      if (first === -1) first = i;
      slot.n = Math.min(slot.n, rest);
      rest -= slot.n;
    }
    if (!rest) continue;
    if (first >= 0) s.slots[first].n += rest;
    else {
      const empty = s.slots.indexOf(null);
      if (empty < 0) return organize(s);
      s.slots[empty] = { k, n: rest };
    }
  }
}
export function move(s, from, to) {
  if (from === to || !s.slots[from]) return;
  if (s.slots[to]?.k === s.slots[from].k) {
    s.slots[to].n += s.slots[from].n;
    s.slots[from] = null;
  } else [s.slots[to], s.slots[from]] = [s.slots[from], s.slots[to]];
}
export function split(s, i) {
  const empty = s.slots.indexOf(null),
    slot = s.slots[i];
  if (!slot || slot.n < 2 || empty === -1) return false;
  const n = Math.floor(slot.n / 2);
  slot.n -= n;
  s.slots[empty] = { k: slot.k, n };
  return true;
}
export function chapters(s) {
  const built = (t) => s.built.some((o) => o.t === t),
    v = s.inv,
    q = s.story;
  const check = (done, text, hint, link) => ({
    done: !!done,
    text,
    hint,
    link,
  });
  const count = (n, max) => Math.min(max, n) + " / " + max;
  return [
    {
      title: "Первый инструмент",
      story:
        "У разбитого грузовика нашёлся наконечник кирки. Нужна прочная рукоять.",
      tasks: [
        check(
          q.pick,
          "Смастерить кирку",
          v.tree >= 4
            ? "Создайте кирку в крафте"
            : "Срубите сосну топором · " + count(v.tree, 4),
          v.tree >= 4 ? "pick" : null,
        ),
      ],
    },
    {
      title: "Шорох в бору",
      story: "За соснами слышны шаги. Прочистите дорогу к карьеру.",
      tasks: [
        check(
          v.spear,
          "Изготовить копьё",
          v.stone < 3
            ? "Разбейте валун киркой"
            : v.tree < 4
              ? "Нарубите брёвен для копья"
              : "Создайте копьё",
          "spear",
        ),
        check(
          q.forest >= 3,
          "Убить зомби в бору · " + count(q.forest, 3),
          "Сосновый бор · зомби " + count(q.forest, 3),
          "map",
        ),
      ],
    },
    {
      title: "Ржавая жила",
      story:
        "Для передатчика нужны железо и верстак. Ищите ржавые прожилки среди серых камней.",
      tasks: [
        check(
          q.ore >= 6,
          "Добыть железо в карьере · " + count(q.ore, 6),
          !v.pick
            ? "Создайте новую кирку"
            : "Карьер · железо " + count(q.ore, 6),
          !v.pick ? "pick" : "map",
        ),
        check(
          built("bench"),
          "Построить верстак в лагере",
          "Постройте верстак в лагере",
          s.zone ? "map" : "bench",
        ),
      ],
    },
    {
      title: "Хозяин депо",
      story:
        "Смотритель охраняет склад на севере депо. В красных ящиках лежат платы для радио.",
      tasks: [
        check(q.boss, "Победить Смотрителя", "Депо · убейте Смотрителя", "map"),
        check(
          built("radio") || v.cache >= 3,
          "Найти три платы в депо",
          "Депо · платы " + count(v.cache, 3),
          "map",
        ),
      ],
    },
    {
      title: "На связи",
      story:
        "Передайте координаты спасателям. Звук сирены привлечёт две волны зомби. Заранее запаситесь аптечками.",
      tasks: [
        check(
          built("radio"),
          "Построить радиостанцию",
          "Постройте радиостанцию",
          s.zone ? "map" : "radio",
        ),
        check(
          s.wave || q.won,
          "Включить рацию в лагере",
          "Подойдите к радиостанции",
          s.zone ? "map" : null,
        ),
        check(
          q.won,
          "Отбить две волны зомби",
          "Оборона лагеря · волна " + s.wave + " / 2",
          null,
        ),
      ],
    },
  ];
}
export const enemies = {
  walker: {
    name: "Зомби",
    hp: 40,
    speed: 1.55,
    hit: 10,
    range: 7.6,
    delay: 1.25,
    size: 1,
    xp: 14,
  },
  runner: {
    name: "Бегун",
    hp: 30,
    speed: 3.25,
    hit: 7,
    range: 9,
    delay: 0.91,
    size: 0.92,
    xp: 17,
  },
  heavy: {
    name: "Громила",
    hp: 86,
    speed: 1.18,
    hit: 18,
    range: 7,
    delay: 1.65,
    size: 1.18,
    xp: 24,
  },
  boss: {
    name: "Смотритель",
    hp: 215,
    speed: 1.74,
    hit: 26,
    range: 9,
    delay: 1.55,
    size: 1.39,
    xp: 60,
  },
};
