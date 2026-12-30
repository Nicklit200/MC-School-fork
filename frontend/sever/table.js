// He puts his weapons together himself, part by part, on a table. What belongs to each of them and in which order it goes in,
// how often he has to do it before his gunsmith can, and what is kept of a work that is not finished. Pure rules, no picture:
// how the parts look is in gunparts.js, the table itself in tabletop.js.
import { ITEMS } from "./data.js";

// The parts in the order in which they go in, with the name he reads. One can think it out: nothing goes in where something
// else lies over it already, and what is loaded comes last. Whatever the recipe asks for is here under the same name.
export const PARTS = {
  zipgun: [["wood", "Деревяшка"], ["tube", "Трубка"], ["tape", "Изолента"], ["bolt", "Болт"]],
  pistol: [["grip", "Рукоять"], ["barrel", "Ствол"], ["spring", "Пружина"], ["slide", "Затвор"], ["latch", "Защёлка"], ["mag", "Магазин"]],
  shotgun: [["stock", "Приклад"], ["body", "Затвор"], ["spring", "Пружина"], ["barrels", "Стволы"], ["fore", "Цевьё"], ["shells", "Патроны"]],
  rifle: [["stock", "Приклад"], ["trigger", "Спуск"], ["barrel", "Ствол"], ["spring", "Пружина"], ["bolt", "Затвор"], ["scope", "Прицел"], ["mag", "Магазин"]],
  crossbow: [["stock", "Приклад"], ["spring", "Пружина"], ["hook", "Крюк"], ["bow", "Дуга"], ["string", "Тетива"], ["arrow", "Стрела"]],
  smg: [["body", "Корпус"], ["barrel", "Ствол"], ["spring", "Пружина"], ["bolt", "Затвор"], ["cover", "Крышка"], ["fore", "Цевьё"], ["stock", "Приклад"], ["mag", "Магазин"]],
  minigun: [["body", "Корпус"], ["motor", "Мотор"], ["spring", "Пружина"], ["bolt", "Затвор"], ["chip", "Плата"], ["handle", "Рукоять"], ["barrels", "Стволы"], ["ring", "Кольцо"], ["box", "Короб"]],
};
// So often he does it himself before the gunsmith has seen enough. The home made gun stays his own work for ever.
export const TIMES = { pistol: 2, shotgun: 2, rifle: 2, crossbow: 2, smg: 2, minigun: 1, zipgun: Infinity };
// Without a mistake it lasts so much longer.
export const CLEAN = 1.15;

const whole = (v) => Math.max(0, Math.floor(+v) || 0);
export const has = (k) => Object.hasOwn(PARTS, k);
export const doneOf = (s, k) => whole(s.hands?.[k]);
// May the gunsmith make it by order? What is not put together on the table nobody has to learn.
export const learned = (s, k) => !has(k) || doneOf(s, k) >= TIMES[k];
// The same in numbers, for a sign or a line: [how often, how often it takes], or nothing where there is nothing to learn.
export const twice = (s, k) => (has(k) && Number.isFinite(TIMES[k]) ? [Math.min(TIMES[k], doneOf(s, k)), TIMES[k]] : null);
// Has he ever sat at the table with it? Until then every right place shows itself.
export const known = (s, k) => s.count?.["table:" + k] > 0;

// ---------- what lies on the table ----------
// s.table: { pistol: { n: so many parts are in, bad: so many mistakes } }. It stays as he has left it.
export const stateOf = (s, k) => { const o = s.table?.[k]; return { n: Math.min(PARTS[k].length, whole(o?.n)), bad: whole(o?.bad) }; };
export function keep(s, k, n, bad) {
  if (n || bad) (s.table ??= {})[k] = { n, bad };
  else if (s.table) delete s.table[k];
  if (s.table && !Object.keys(s.table).length) delete s.table;
}
// The part whose turn it is, or nothing when all of them are in.
export const next = (k, n) => PARTS[k][n]?.[0] ?? null;
export const nameOf = (k, id) => PARTS[k].find(([v]) => v === id)?.[1] || "";
// He has put it together: that is one more he has done himself. Returns whether the gunsmith can do it from now on.
export function did(s, k) {
  const before = learned(s, k);
  (s.hands ??= {})[k] = doneOf(s, k) + 1;
  s.count["table:" + k] = (s.count["table:" + k] || 0) + 1;
  keep(s, k, 0, 0);
  return !before && learned(s, k);
}
// So many shots it has: his own work without a mistake is good for more, and never for less.
export const shotsFor = (n, bad) => Math.round(n * (bad ? 1 : CLEAN));

// ---------- older games ----------
// Whoever made this weapon before there was a table has done it often enough. Runs at every start, so it also throws out
// whatever makes no sense.
export function handy(s) {
  const own = s.hands && typeof s.hands === "object" && !Array.isArray(s.hands) ? s.hands : null;
  const made = (k) => { const n = whole(s.count?.["craft:" + k]); return n && Number.isFinite(TIMES[k]) ? TIMES[k] : n; };
  s.hands = Object.fromEntries(Object.keys(PARTS).map((k) => [k, own ? whole(own[k]) : made(k)]).filter(([, n]) => n > 0));
  const lies = s.table && typeof s.table === "object" ? s.table : {};
  delete s.table;
  for (const k of Object.keys(PARTS)) { const { n, bad } = stateOf({ table: lies }, k); keep(s, k, n, bad); }
  // What the gunsmith still wants to say about it.
  if (typeof s.watched !== "string" || !has(s.watched) || !learned(s, s.watched)) delete s.watched;
  return s;
}
// He has watched for the last time: these are his words at the next meeting.
export const word = (k) => "Понял, как ты " + (ITEMS[k].she ? "её" : "его") + " собираешь. Дальше я сам.";
