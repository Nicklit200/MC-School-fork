// He puts his weapons together himself, part by part, on a table. What belongs to each of them and in which order it goes in,
// how often he has to do it before his gunsmith can, how his hands get faster with every time, and what is kept of a work that is not
// finished. Pure rules, no picture: how the parts look is in gunparts.js, the table itself in tabletop.js.
import { ITEMS, RECIPES, WEARS } from "./data.js";
import { cooked } from "./dishes.js";
import { KITS } from "./kits.js";

// The parts in the order in which they go in, with the name he reads. One can think it out: nothing goes in where something
// else lies over it already, and what is loaded comes last. Whatever the recipe asks for is here under the same name.
export const PARTS = {
  zipgun: [["wood", "Деревяшка"], ["tube", "Трубка"], ["tape", "Изолента"], ["bolt", "Болт"]],
  pistol: [["grip", "Рукоять"], ["barrel", "Ствол"], ["spring", "Пружина"], ["slide", "Затвор"], ["latch", "Защёлка"], ["mag", "Магазин"]],
  shotgun: [["stock", "Приклад"], ["body", "Затвор"], ["spring", "Пружина"], ["barrels", "Стволы"], ["fore", "Цевьё"], ["shells", "Заряды"]],
  rifle: [["stock", "Приклад"], ["trigger", "Спуск"], ["barrel", "Ствол"], ["spring", "Пружина"], ["bolt", "Затвор"], ["scope", "Прицел"], ["mag", "Магазин"]],
  crossbow: [["stock", "Приклад"], ["spring", "Пружина"], ["hook", "Крюк"], ["bow", "Дуга"], ["string", "Тетива"], ["arrow", "Стрела"]],
  smg: [["body", "Корпус"], ["barrel", "Ствол"], ["spring", "Пружина"], ["bolt", "Затвор"], ["cover", "Крышка"], ["fore", "Цевьё"], ["stock", "Приклад"], ["mag", "Магазин"]],
  minigun: [["body", "Корпус"], ["motor", "Мотор"], ["spring", "Пружина"], ["bolt", "Затвор"], ["chip", "Плата"], ["handle", "Рукоять"], ["barrels", "Стволы"], ["ring", "Кольцо"], ["box", "Короб"]],
  // Everything else he makes himself: axe, cap, soup.
  ...Object.fromEntries(Object.entries(KITS).map(([k, q]) => [k, q.parts.map((p) => [p.id, p.name])])),
};
// So often he does it himself before the gunsmith has seen enough. The home made gun stays his own work for ever.
export const TIMES = { pistol: 2, shotgun: 2, rifle: 2, crossbow: 2, smg: 2, minigun: 1, zipgun: Infinity };
// Without a mistake it lasts so much longer.
export const CLEAN = 1.15;
// And what he wears by a fifth: that is worth doing well.
export const SEAM = 1.2;

const whole = (v) => Math.max(0, Math.floor(+v) || 0);
export const has = (k) => Object.hasOwn(PARTS, k);
export const doneOf = (s, k) => whole(s.hands?.[k]);
// Is it something the gunsmith has to learn from him first? Only a weapon is.
export const taughtBy = (k) => Object.hasOwn(TIMES, k);
// May the gunsmith make it by order?
export const learned = (s, k) => !taughtBy(k) || doneOf(s, k) >= TIMES[k];
// The same in numbers, for a sign or a line: [how often, how often it takes], or nothing where there is nothing to learn.
export const twice = (s, k) => (taughtBy(k) && Number.isFinite(TIMES[k]) ? [Math.min(TIMES[k], doneOf(s, k)), TIMES[k]] : null);
// Has he ever sat at the table with it? Until then every right place shows itself.
export const known = (s, k) => s.count?.["table:" + k] > 0;

// ---------- what lies on the table ----------
// s.table: { pistol: { n: so many parts are in, bad: so many mistakes, open: what his hand has to do with the last of them is not done
// yet } }. It stays as he has left it.
export const stateOf = (s, k) => { const o = s.table?.[k], n = Math.min(PARTS[k].length, whole(o?.n)); return { n, bad: whole(o?.bad), ...(o?.open && n ? { open: 1 } : {}) }; };
export function keep(s, k, n, bad, open) {
  if (n || bad) (s.table ??= {})[k] = { n, bad, ...(open ? { open: 1 } : {}) };
  else if (s.table) delete s.table[k];
  if (s.table && !Object.keys(s.table).length) delete s.table;
}
// The part whose turn it is, or nothing when all of them are in.
export const next = (k, n) => PARTS[k][n]?.[0] ?? null;
export const nameOf = (k, id) => PARTS[k].find(([v]) => v === id)?.[1] || "";

// ---------- what his hands know ----------
// Every time he has made a thing it is counted, at the table, at the furnace and at the saw: "table:" stands for all of them. What he had
// made before there was such a count lies under "before:", see handy(). What was on his stove then cooked by itself: that has taught his hands nothing.
const sat = (s, k) => whole(s.count?.["table:" + k]);
export const timesOf = (s, k) => sat(s, k) + (cooked(k) ? 0 : whole(s.count?.["before:" + k]));
export const counted = (s, k) => (s.count["table:" + k] = sat(s, k) + 1);
// From the tenth time on there is no game any more: it is there at once.
export const TENTH = 10;
export const leftTo = (s, k) => Math.max(0, TENTH - 1 - timesOf(s, k));
// With every time all that goes by itself goes faster: as it is shown to him the first time, by a third the third time, twice as fast the
// seventh time.
export const paceOf = (s, k) => 1 + Math.min(TENTH - 1, timesOf(s, k)) / 6;
// And what he is shown at the end gets shorter: 2 the whole of it, with its page, 1 only a glance, 0 nothing, he is at the next one already.
export const showOf = (s, k) => (timesOf(s, k) < 2 ? 2 : timesOf(s, k) < 4 ? 1 : 0);
// Three times without a single mistake do it as well. It is as good as his best then. The same for the furnace and the saw, see crafts.js.
export const CLEANS = 3;
export const cleanOf = (s, k) => Math.min(CLEANS, whole(s.count?.["clean:" + k]));
export const mastered = (s, k) => cleanOf(s, k) >= CLEANS || !leftTo(s, k);
export const clean = (s, k) => { if (cleanOf(s, k) < CLEANS) s.count["clean:" + k] = cleanOf(s, k) + 1; return cleanOf(s, k); };
// He has put it together: that is one more he has done himself. Returns whether the gunsmith can do it from now on.
export function did(s, k, bad = 1) {
  const before = learned(s, k);
  if (!bad) clean(s, k);
  if (taughtBy(k)) (s.hands ??= {})[k] = doneOf(s, k) + 1;
  counted(s, k);
  keep(s, k, 0, 0);
  return !before && learned(s, k);
}
// So many shots it has: his own work without a mistake is good for more, and never for less.
export const shotsFor = (n, bad) => Math.round(n * (bad ? 1 : CLEAN));
// The same for everything else that wears out.
const seam = (k) => (WEARS.includes(ITEMS[k].slot) ? SEAM : CLEAN);
export const wearFor = (k, bad) => Math.round(ITEMS[k].wear * (bad ? 1 : seam(k)));
export const betterBy = (k) => "на " + Math.round((seam(k) - 1) * 100) + "% прочнее";
// For the page of the recipe: ten dots, one for every time, those without a mistake shine, and the tenth is the one for which there is no game.
export const skillLine = (s, k) => {
  const n = TENTH - 1 - leftTo(s, k), c = Math.min(n, cleanOf(s, k));
  return mastered(s, k) ? '<p class="knack on"><b></b><span>Освоено</span></p>' : '<p class="knack">' + '<i class="clean"></i>'.repeat(c) + "<i></i>".repeat(n - c) + "<u></u>".repeat(TENTH - 1 - n) + "<b></b><span>Ещё " + leftTo(s, k) + ", и делаете сразу</span></p>";
};
// "The axe is ready": in Russian this depends on the word itself. Of several pieces: how many there are.
const ODD = { cloth: "готова", ragout: "готово" };
export const isReady = (k) => { const w = ITEMS[k].name.split(" ")[0]; return ODD[k] || (/[ая]$/.test(w) ? "готова" : /[ыи]е$/.test(w) ? "готовы" : /[оеё]$/.test(w) ? "готово" : /[ыи]$/.test(w) ? "готовы" : "готов"); };
export const readyLine = (k, n = 1) => ITEMS[k].name + (n > 1 ? ": " + n : " " + isReady(k));
// The moment his hands know it, as one line.
export const knownLine = (k) => ITEMS[k].name + ": дальше сразу";
// What clean work is worth to him. "shots": more of them, "wear": it lasts longer, "more": one on top for every five of a small thing,
// "left": one piece of the material is left over: the one there is most of.
// A knife for the road does what it does, clean or not: of that something is left over.
export const prizeOf = (k) => (ITEMS[k].slot === "gun" ? "shots" : ITEMS[k].wear && ITEMS[k].slot !== "knife" ? "wear" : (ITEMS[k].max || 1) > 1 ? "more" : "left");
export const leftOf = (k) => KITS[k]?.left || Object.entries(RECIPES[k].cost).sort((a, b) => b[1] - a[1])[0][0];

// ---------- older games ----------
// Whoever made this weapon before there was a table has done it often enough. Runs at every start, so it also throws out
// whatever makes no sense.
export function handy(s) {
  const own = s.hands && typeof s.hands === "object" && !Array.isArray(s.hands) ? s.hands : null;
  const made = (k) => { const n = whole(s.count?.["craft:" + k]); return n && Number.isFinite(TIMES[k]) ? TIMES[k] : n; };
  s.hands = Object.fromEntries(Object.keys(TIMES).map((k) => [k, own ? whole(own[k]) : made(k)]).filter(([, n]) => n > 0));
  const lies = s.table && typeof s.table === "object" ? s.table : {};
  delete s.table;
  for (const k of Object.keys(PARTS)) { const { n, bad, open } = stateOf({ table: lies }, k); keep(s, k, n, bad, open); }
  // Before every time was counted: what he had made by then is behind him, once. Later on "craft:" also tells what others make for him.
  if (!s.tenth) for (const [k, r] of Object.entries(RECIPES)) { const n = Math.floor(whole(s.count?.["craft:" + k]) / (r.n || 1)) - sat(s, k); if (n > 0 && !r.order) s.count["before:" + k] = n; }
  s.tenth = 1;
  // What the gunsmith still wants to say about it.
  if (typeof s.watched !== "string" || !taughtBy(s.watched) || !learned(s, s.watched)) delete s.watched;
  return s;
}
// He has watched for the last time: these are his words at the next meeting.
export const word = (k) => "Понял, как ты " + (ITEMS[k].she ? "её" : "его") + " собираешь. Дальше я сам.";
