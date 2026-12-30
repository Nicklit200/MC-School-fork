// The trading city: what opens what, what he has done there, and what comes next. Rules and words without a screen, so that
// tests can cover them. What moves and shines is in works8.js, the plan of the place in city.js, the trade in market.js.
// Everything that is done once stays done: the current, the one with the trolleys, the open safe, the door of the roof.
export const MALL = 8;
// Where the house begins, seen from the middle of the place.
export const X8 = -22, Z8 = -20;
// The names under which it is written down in the counts of the game.
export const DID8 = { call: "call:city", power: "once:power8", boss: "kill:storekeeper", plan: "once:plan8", roof: "once:roof8", home: "once:home8" };
export const did = (s, k) => (s.count?.[DID8[k]] || 0) > 0;
// Current is on in the whole house.
export const lit = (s) => did(s, "power");
// Why a lock of this place does not open, or nothing.
export const barred = (s, lock) => (lock === "shutter" && !lit(s) ? "Роллету поднимет только ток" : "");
// The goods lift runs with current, and nobody up there has anything against him.
export const lifts = (s) => (lit(s) ? "" : "Подъёмник без питания");
export const safe = (s) => (did(s, "boss") ? "" : "Ключ от сейфа у Кладовщика");

// ---------- the line of the story ----------
// It begins with a voice in the radio, as soon as the car runs: six parts are in it then.
export const calls = (s) => Object.keys(s.grom?.on || {}).length > 5 && !did(s, "call");
const STEPS8 = [
  ["go", "Доехать до торгового города", (s) => (s.count?.["zone:" + MALL] || 0) > 0 || lit(s)],
  ["power", "Включить свет в щитовой", lit],
  ["boss", "Победить Кладовщика", (s) => did(s, "boss")],
  ["plan", "Открыть сейф в автосалоне", (s) => did(s, "plan")],
  // The lift stands beside the way out.
  ["roof", "Подняться к торговцам на крышу", (s) => did(s, "roof")],
  ["home", "Отвезти чертёж домой", (s) => did(s, "home")],
];
export const WHOLE8 = STEPS8.length;
export const heard = (s) => did(s, "call");
export function errand(s) {
  if (!did(s, "call")) return null;
  const i = STEPS8.findIndex(([, , done]) => !done(s));
  return i < 0 ? null : { line: "city", title: "Торговый город", id: STEPS8[i][0], text: STEPS8[i][1], goal: "city:" + STEPS8[i][0], step: i };
}
// What the hero says, short and only once each.
export const SAYS8 = {
  call: "Торговый город. И там кто-то жив.",
  hall: "Стоят и смотрят в экраны. Не шуметь.",
  dark: "Щитовая за аптекой. Нужна канистра бензина.",
  shutter: "Роллета. Без тока её не поднять.",
  fuel: "Генератор цел. Нужна канистра бензина.",
  power: "Есть свет! И музыка. Зря музыка.",
  home: "Броня и таран. Теперь «Гром» не остановить.",
  won: "Ключ от сейфа был у него.",
  plan: "Чертёж брони и тарана. То, что нужно.",
  roof: "Живые. Настоящий рынок.",
  toys: "Мишка всё видел. Мишка молчит.",
  film: "Сеанс так и не кончился.",
  food: "Целый гипермаркет. Лишь бы донести.",
  gold: "Золото. Торговцы его любят.",
  book: "Книга по делу. Такую бы дочитать.",
};
// Who sits behind the door to the roof, and who sells there. Only what fits over a head.
export const GUARD8 = { knock: "Кто там? Живой?", in: "Живой? Заходи.", again: "Свой. Проходи.", out: "Береги себя. Дверь закрою." };
export const CALL8 = ["Голос в эфире", "Торговый город"];
