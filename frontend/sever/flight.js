// The old airfield: what opens what, what he has done there, and what comes next. Rules and words without a screen, so that
// tests can cover them. What moves and shines is in works12.js, the plan of the place in airfield.js, the one with the tug in
// tug.js. Everything that is done once stays done: the current, the lights of the runway, the one with the tug, the drawing.
export const FIELD = 12;
// The names under which it is written down in the counts of the game.
export const DID12 = { call: "call:air", power: "once:power12", hush: "once:hush12", lights: "once:lights12", boss: "kill:tug", plan: "once:plan12", radio: "once:radio12", home: "once:home12" };
export const did = (s, k) => (s.count?.[DID12[k]] || 0) > 0;
// The generator beside the tower runs.
export const lit = (s) => did(s, "power");
// Why a lock of this place does not open, or nothing. The door of the tower is held by a magnet, the gate of the first hangar by
// somebody who waits behind it, and the key of the workshop hangs on his belt.
export const LOCKS = ["tower12", "den12", "shop12"];
export const barred = (s, lock) => (lock === "tower12" ? (lit(s) ? "" : "Замок вышки ждёт тока") : lock === "den12" ? (did(s, "lights") ? "" : "Закрыто изнутри. Там кто-то дышит") : did(s, "boss") ? "" : "Ключ от мастерской у Буксира");
// The switch for the lights: first somebody has to feed it.
export const dark = (s) => (lit(s) ? "" : "Пульт без тока");

// ---------- the line of the story ----------
// It begins with a voice in the radio: the car runs, and the second piece of the drawing is his. Whoever drives there without
// being asked hears it in the car.
export const calls = (s) => Object.keys(s.grom?.on || {}).length > 5 && !did(s, "call") && (s.count?.["once:plan8"] || 0) > 0;
const STEPS12 = [
  ["go", "Доехать до старого аэродрома", (s) => (s.count?.["zone:" + FIELD] || 0) > 0 || lit(s)],
  ["power", "Запустить генератор у вышки", lit],
  ["hush", "Успокоить Крикуна в вышке", (s) => did(s, "hush") || did(s, "lights")],
  ["lights", "Включить огни в диспетчерской", (s) => did(s, "lights")],
  ["boss", "Победить Буксира", (s) => did(s, "boss")],
  ["plan", "Забрать чертёж в мастерской", (s) => did(s, "plan")],
  ["home", "Отвезти чертёж домой", (s) => did(s, "home")],
];
export const WHOLE12 = STEPS12.length;
export const heard = (s) => did(s, "call");
export function errand(s) {
  if (!did(s, "call")) return null;
  const i = STEPS12.findIndex(([, , done]) => !done(s));
  return i < 0 ? null : { line: "air", title: "Последний рейс", id: STEPS12[i][0], text: STEPS12[i][1], goal: "air:" + STEPS12[i][0], step: i };
}
export const CALL12 = ["Голос в эфире", "Последний рейс"];
// What comes out of the radio, before and after the lights are on: somebody who has been calling for a long time.
export const HER = { name: "Борт 07", call: "Борт ноль семь, ответьте...", said: ["Меня слышно? Я жива.", "Мне нужен самолёт."] };
// The voice of the field itself. Nobody sits there any more, it only goes on speaking. In the fight it says what is coming.
export const TOWER = {
  name: "Диспетчер",
  lights: "Борт ноль семь, полоса свободна.", tug: "Внимание. Буксир вышел на полосу.", run: ["Буксир, разгон.", "Буксир, освободите полосу."], stuck: "Буксир сошёл с бетона.", down: "Буксир не отвечает. Рейс задержан.",
  idle: ["Рейс задержан. Ждите.", "Пассажиры, не выходите на поле.", "Посадка окончена.", "Борт ноль семь, ответьте."],
};
// What the hero says, short and only once each.
export const SAYS12 = {
  call: "Аэродром. Там кто-то на связи.",
  field: "Тут есть где разогнаться.",
  power: "Есть ток. Вышка открыта.",
  fuel: "Генератор цел. Бензин есть на складе.",
  store: "Бензина тут на год вперёд.",
  hush: "Тихо. Теперь наверх.",
  howler: "Наверху Крикун. Тихо, пригнувшись.",
  top: "Всё поле как на ладони.",
  answer: "Живая! Самолёт мы найдём.",
  won: "Ключ от мастерской был у него.",
  plan: "Чертёж турбины. «Гром» полетит.",
  home: "Последняя часть схемы. Собрана вся.",
  belt: "Багаж приехал. Разбирай, кто успел.",
  liner: "Маски висят. Никто не долетел.",
  plane: "Почти целый. Когда-нибудь взлетит.",
};
// How much of the table of departures every line has: what stood there when the current went out.
export const FLIGHTS = [["07", "СЕВЕРНЫЙ", "ЗАДЕРЖАН"], ["12", "ПОРТОВЫЙ", "ОТМЕНЁН"], ["31", "СТОЛИЦА", "ОТМЕНЁН"], ["44", "ОЗЁРНЫЙ", "ОТМЕНЁН"], ["58", "ГОРНЫЙ", "ОТМЕНЁН"]];

// ---------- what goes round on the belt ----------
// So many cases are on it, one behind the other, and each of them holds something else. What has been opened is gone until the
// belt has been loaded again: after so many seconds of play.
export const CASES = 9, RELOAD = 14400;
const BAGS = [
  [["dural", 2, 4]], [["cloth", 2, 5], ["choco", 1, 3]], [["med", 1, 2], ["bandage", 1, 3]], [["gold", 1, 3]], [["jacket", 1, 1], ["soda", 1, 2]], [["chip", 1, 1], ["battery", 1, 1]], [["stew", 1, 3], ["crackers", 2, 6]], [["powder", 3, 8], ["tape", 1, 3]], [["kevlar", 1, 3], ["water", 1, 2]], [["gem", 1, 1], ["cloth", 1, 2]], [["dural", 1, 3], ["bolts", 2, 5]], [["rope", 1, 3], ["cap", 1, 1]],
];
// What lies in the case number i on this trip: the same after a new start of the page. dice: from 0 to 1.
export function inside(i, trip, dice) {
  const list = BAGS[(i * 5 + trip * 3) % BAGS.length];
  return list.map(([k, a, b], j) => [k, a + Math.floor(dice(i * 7 + j + trip * 31) * (b - a + 1))]);
}

// ---------- where the ground bears something ----------
// Half as long and half as wide as all of it. The runway, the apron, the two ways between them and the road to the gate:
// [x0, z0, x1, z1]. Everything else out there is soft.
export const EDGE12 = 34;
export const RUNWAY = [-34, -1, 34, 9], APRON12 = [-23, -19.6, 33.4, -6], TAXI = [[-15, -6, -9, -1], [13, -6, 19, -1]], ROAD = [[-20.6, 9, -14.4, 34], [-14.4, 23, -5.6, 33]];
export const FIRM = [RUNWAY, APRON12, ...TAXI, ...ROAD];
// m: so much further than its edge.
// ashore: the nearest place that bears, so far inside of its edge.
export const ashore = (x, z, m = 1.4) => FIRM.map(([a, b, c, d]) => { const X = Math.max(a + m, Math.min(c - m, x)), Z = Math.max(b + m, Math.min(d - m, z)); return { x: X, z: Z, d: Math.hypot(X - x, Z - z) }; }).sort((p, q) => p.d - q.d)[0];
export const firm = (x, z, m = 0) => FIRM.some(([a, b, c, d]) => x > a - m && x < c + m && z > b - m && z < d + m);
