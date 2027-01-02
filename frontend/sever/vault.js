// The object under the ground: what opens what, what he has done down there, and what comes next. Rules and words without a
// screen, so that tests can cover them. What moves and shines is in circuit.js, the plan of the place in bunker.js.
// Everything that is done once stays done: the current, the cards, the one who gave the orders, the open vault.
import { ITEMS } from "./data.js";
import { built } from "./inventory.js";
import { inHands } from "./inhand.js";

// What is good enough for the way down, and what for the one who waits at the bottom: against him a shotgun loses.
export const GOOD = ["smg", "rifle", "shotgun", "minigun", "crossbow"], STRONG = ["smg", "rifle", "minigun"];
export const armed = (s, list = STRONG) => [...inHands(s), ...(s.bag || [])].some((o) => o && list.includes(o.k) && (o.w ?? ITEMS[o.k].wear) > ITEMS[o.k].wear * 0.35);

export const OBJECT = 7;
// The names under which it is written down in the counts of the game.
export const DID = { call: "call:bunker", power: "once:power7", blue: "once:bluecard", red: "once:redcard", boss: "kill:commandant", vault: "once:vault7", plan: "once:plan7", deep: "once:deep7", home: "once:home7" };
export const did = (s, k) => (s.count?.[DID[k]] || 0) > 0;
// Current is on in the whole bunker.
export const lit = (s) => did(s, "power");
// The card for a lock. Whoever had it in his hands once can always open with it, wherever the card itself lies now.
export const CARD = { blue: "bluecard", red: "redcard" };
export const holds = (s, lock) => did(s, lock);
export const isCard = (lock) => !!CARD[lock];
// Why a lock of this place does not open, or nothing.
export function barred(s, lock) {
  if (lock === "guard") return "Закрыто изнутри";
  if (!lit(s)) return "Нет питания: запустите генератор";
  if (lock === "vault") return did(s, "boss") ? "" : "Код хранилища у Коменданта";
  return holds(s, lock) ? "" : "Нужна " + ITEMS[CARD[lock]].name.toLowerCase();
}
// The lift runs when there is current and he has been at the bottom once: whoever faints down there need not fight his way
// through all the floors again.
export const lifts = (s) => (!lit(s) ? "Лифт без питания" : !did(s, "boss") && !did(s, "deep") ? "Лифт отпирают с нижнего этажа" : "");

// ---------- the line of the story ----------
// It begins with a voice in the radio, as soon as the motorcycle stands.
export const calls = (s) => !!built(s, "moto") && !did(s, "call");
const STEPS7 = [
  ["go", "Доехать до старого бункера", (s) => (s.count?.["zone:" + OBJECT] || 0) > 0 || lit(s)],
  ["power", "Запустить генератор", lit],
  ["blue", "Найти синюю карту", (s) => did(s, "blue")],
  ["red", "Найти красную карту", (s) => did(s, "red")],
  // Only for somebody who has nothing good enough. The way to the red door leads past the armoury.
  ["arms", "Взять оружие в оружейной", (s) => did(s, "boss") || did(s, "deep") || armed(s)],
  ["boss", "Победить Коменданта", (s) => did(s, "boss")],
  ["vault", "Открыть хранилище", (s) => did(s, "vault")],
  ["plan", "Забрать схему", (s) => did(s, "plan")],
  // Out of there and home: the mark leads to the lift first.
  ["home", "Отвезти схему Михалычу", (s) => did(s, "home")],
];
export const WHOLE7 = STEPS7.length;
export const heard = (s) => did(s, "call");
export function errand(s) {
  if (!did(s, "call")) return null;
  const i = STEPS7.findIndex(([, , done]) => !done(s));
  return i < 0 ? null : { line: "bunker", title: "Объект под землёй", id: STEPS7[i][0], text: STEPS7[i][1], goal: "bunker:" + STEPS7[i][0], step: i };
}
// What the hero says, short and only once each.
export const SAYS7 = {
  call: "Бункер за карьером. И там кто-то есть.",
  dark: "Темно, хоть глаз выколи. Где-то тут генератор.",
  fuel: "Генератор цел. Нужна канистра бензина.",
  power: "Есть свет! И нас услышали.",
  noblue: "Синий замок. Где-то есть карта офицера.",
  blue: "Синяя карта. Теперь на жилой уровень.",
  red: "Красная карта. Теперь к командному пункту.",
  film: "Кино до сих пор крутится.",
  food: "Вот это запасы. Тут на годы.",
  home: "Михалыч! Гляди, что я привёз.",
  won: "Код от хранилища был у него.",
  plan: "Чертёж мотора. Покажу Михалычу.",
};
export const CALL7 = ["Голос в эфире", "Объект под землёй"];
