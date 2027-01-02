// What his own work costs him. Out of the backpack he makes a thing by hand in about two seconds, and nothing is taken for it
// before it is ready. At a station it takes longer: there he works as long as he stands at it, and what he has begun waits for
// him as it is. The fire of furnace and stove works alone, but only while he is at home. Rules and words without a screen, so
// that tests can cover them. How it looks: toil.js, in the windows: orders.js, and what the others make for him: works.js.
import { ITEMS, RECIPES, STANDS, forged } from "./data.js";
import { cooked } from "./dishes.js";
import { built, hasOne, put, staffed, sumOf, take, missing } from "./inventory.js";
import { arrange, attempt, bounty, bring, most, stow } from "./stock.js";
import { isGun, num } from "./guns.js";
import { brisk } from "./skills.js";
import { more } from "./sets.js";
import { mastered } from "./table.js";

// ---------- the numbers ----------
// Seconds for one piece by hand: two of them, for these a little more or less.
const HAND = { axe: 3, knife: 3, spear: 3, bandage: 1.2 }, QUICK = 2;
export const handOf = (k) => HAND[k] || QUICK;
// The big box for the bicycle, and a batch of meat over the campfire.
export const FIT = 3, ROAST = 2.4;
// Seconds for one piece, or for one batch of it, at a station. Weapons have none: he puts them together himself, see table.js.
const OWN = {
  plank: 3, birchplank: 3, oakplank: 5, mapleplank: 5, chainsaw: 75,
  ingot: 5, copperbar: 5, titanbar: 12, steel: 12, spring: 8, tube: 16, receiver: 20, plate: 8, disc: 12,
  crowbar: 25, machete: 30, vest: 45, helmet: 45, armor: 90, pads: 45, berets: 40, bigpack: 45, armypack: 60, cutter: 60, sledge: 45, armyknife: 30,
  powder: 6, wrench: 30, fuel: 15,
  skewer: 8, omelet: 8, broth: 10, ragout: 12, porridge: 12, soup: 15, pie: 18,
};
// What he wears has none either: it is sewn on the table as well, and nothing of it lies half done at the loom.
export const ownOf = (k) => (isGun(k) || !RECIPES[k]?.at || RECIPES[k].at === "loom" ? 0 : OWN[k] || 30);
// So many of a kind in one go.
export const MANY = 99;
// Where the fire works for him. Everywhere else it is his hands.
const FIRE = ["furnace", "stove", "smeltery"];
export const isFire = (t) => FIRE.includes(t);
// Metal, boards and what he cooks himself are games of their own, see crafts.js: there no fire goes on without him. own: 1 on the record says so.
// What burned before there was such a game burns down as it was.
// What is forged has a table of its own, see kits/iron.js.
export const played = (t, k) => ((t === "furnace" || t === "smeltery") && !forged(k)) || ((t === "saw" || t === "sawmill") && /plank$/.test(k)) || (t === "loom" && k === "cloth") || (t === "stove" && cooked(k));
// What his hands learn by it. Cloth from his backpack is knotted by hand, at the loom it is woven: that is another skill, see table.js.
export const knack = (t, k) => (t === "loom" && k === "cloth" ? "weave" : k);
export const burns = (t, q) => isFire(t) && !q.own && !forged(q.k);
// ---------- how well he does it ----------
// One log or one crucible stands for the whole order, and what his hands do with it decides how many come out of it. n: so many pieces were
// ordered, skill: 1 without a mistake, 0 with a small one, and below that the part of it that went wrong, down to -1. Clean work gives one more
// for every nine, from five on, and the worst costs every sixth. Of less than five no more than one is spoilt, and a single one never is.
export function yieldOf(n, skill) {
  if (skill > 0) return n + Math.round(n / 9);
  if (!(skill < 0)) return n;
  return Math.max(1, n - (n < 5 ? 1 : Math.max(1, Math.round((n * Math.min(1, -skill)) / 6))));
}
// bad: so many of all the pieces he has made himself went wrong. One of four or more is a small mistake.
export const skillOf = (bad, all) => (!bad ? 1 : bad < 2 && all > 3 ? 0 : -bad / all);

// ---------- what lies at a station ----------
// The stove belongs to the house and is no building of his.
export const desk = (s, t) => (t === "stove" ? (s.stove ||= { t: "stove" }) : built(s, t));
// mine: { k, n, done, t, took, full }. n: so many pieces or batches, done: so many of them are ready, t: seconds of work in the
// one he is at, took: what lies there for it, worn: how much is left of what was not new, full: when it found no place on the shelves.
export const mineOf = (s, t) => desk(s, t)?.mine || null;
// What he has begun with his hands and not finished: one tap goes on with it.
export const waits = (s, t) => { const q = mineOf(s, t); return !!q && !burns(t, q); };
// All that is under way, as [station, mine].
export const all = (s) => [...s.built, ...(s.stove ? [s.stove] : [])].filter((b) => b.mine).map((b) => [b.t, b.mine]);
// Seconds he needs for so many of them, and until all of it is ready: a trained hand is quicker than the clock of the station.
export const takes = (s, k, n = 1) => ownOf(k) * n * (1 - brisk(s));
export const rest = (q, s) => takes(s, q.k, q.n - q.done - q.t / ownOf(q.k));
export const batch = (k) => RECIPES[k]?.n || 1;

// What is his is never lost: without a free place it lies on top of the full shelves.
export function shelve(s, k, n, w) {
  n = stow(s, k, n, w);
  while (n > 0) { s.chest.push(null); n = put(s.chest, s.chest.length, k, n, w); }
}
const back = (s, took, worn) => { for (const [k, n] of Object.entries(took || {})) shelve(s, k, n, worn?.[k]); arrange(s); };
// The material for one piece goes from the shelves to the station.
function fetch(s, q) {
  const { cost } = RECIPES[q.k];
  if (missing(s, cost).length) return false;
  const worn = {};
  for (const [k, n] of Object.entries(cost)) take(s, k, n, worn);
  arrange(s);
  q.took = { ...cost };
  // The old jeans that become something better are old jeans again if he takes them back.
  if (Object.keys(worn).length) q.worn = worn; else delete q.worn;
  q.t = 0;
  return true;
}

// ---------- the work ----------
// Why he cannot make it there with his own hands, or nothing.
export function refuses(s, t, k) {
  const r = RECIPES[k];
  return !desk(s, t) || !r || r.order || !(ownOf(k) || played(t, k)) || !staffed(s, r) ? "no" : hasOne(s, k) ? "one" : "";
}
// Begins with so many of it. The same thing again: so many more. Something else takes the place of what lay there, and what had
// been taken for that lies on the shelves again.
export function start(s, t, k, n = 1) {
  if (!(n >= 1) || refuses(s, t, k)) return false;
  const b = desk(s, t), old = b.mine;
  // Nothing lies half woven at the loom: what was left there is taken back first.
  if (old?.k === k && t !== "loom") { old.n = Math.min(MANY, old.n + n); if (played(t, k)) old.own = 1; return true; }
  const mine = { k, n: Math.min(MANY, Math.floor(n)), done: 0, t: 0, ...(played(t, k) ? { own: 1 } : {}) };
  // The old one goes first: its material may be what the new one needs.
  if (old) drop(s, t);
  if (!fetch(s, mine)) return false;
  b.mine = mine;
  return true;
}
// So many seconds of it have passed. Returns what is ready: { got: [{ k, n, home }], end }. home: it lies on the shelves, not in
// his backpack. top: it came on top, see bounty() in stock.js. end: "" it goes on, "done": that was the last one, "full": there is no room for it, "short": nothing is left to
// go on with. shots: how good a gun of his is, see guns.js.
export function toil(s, t, sec) {
  const b = desk(s, t), got = [];
  let end = "";
  sec /= 1 - brisk(s);
  while (b?.mine) {
    const q = b.mine, own = ownOf(q.k);
    if (!q.took && !fetch(s, q)) { delete b.mine; end = "short"; break; }
    if (own - q.t > sec) { q.t += sec; break; }
    sec -= Math.max(0, own - q.t);
    q.t = own;
    const n = batch(q.k), had = sumOf(s.bag, q.k);
    if (!attempt(s, () => !bring(s, q.k, n))) { q.full = s.time; end = "full"; break; }
    got.push({ k: q.k, n, home: sumOf(s.bag, q.k) === had }, ...bounty(s, q.k));
    q.done++;
    q.t = 0;
    delete q.took;
    delete q.worn;
    delete q.full;
    if (q.done >= q.n) { delete b.mine; end = "done"; }
  }
  return { got, end };
}
// ---------- by his own hands, in a game of its own ----------
// So many of it he can make now: what lies there already, and what there is material for.
export const reach = (s, t) => { const q = mineOf(s, t); return q ? Math.min(q.n - q.done, (q.took ? 1 : 0) + most(s, q.k)) : 0; };
const lay = (s, k) => { const n = batch(k), had = sumOf(s.bag, k); if (!attempt(s, () => !bring(s, k, n))) shelve(s, k, n); return { k, n, home: sumOf(s.bag, k) === had }; };
// One piece is ready: it is his at once, and the material for the next one lies there. Without a free place it lies on top of the
// full shelves. end as in toil(), but never "full". good: false: it is spoilt, and what was taken for it is gone with it.
export function piece(s, t, good = true) {
  const b = desk(s, t), q = b?.mine;
  if (!q) return { got: [], end: "done" };
  if (!q.took && !fetch(s, q)) { delete b.mine; return { got: [], end: "short" }; }
  const got = good ? [lay(s, q.k), ...bounty(s, q.k)] : [];
  // The loom gets one more out of every third one, see sets.js.
  if (good && t === "loom") for (let i = more(s, q.k, 1); i > 0; i--) got.push({ ...lay(s, q.k), top: true, third: true });
  q.done++;
  q.t = 0;
  delete q.took;
  delete q.worn;
  delete q.full;
  if (q.done >= q.n) { delete b.mine; return { got, end: "done" }; }
  if (!fetch(s, q)) { delete b.mine; return { got, end: "short" }; }
  return { got, end: "" };
}
export const waste = (s, t) => piece(s, t, false);
// What was left over in the crucible, or of the log: one more, for which nothing is taken.
export const gift = (s, k) => lay(s, k);
// Is there room for one of it? Tried out and taken back, so that he does not work for nothing.
export const fits = (s, k) => { let ok = false; attempt(s, () => { ok = !bring(s, k, batch(k)); return false; }); return ok; };
// He takes it back: what lies there half done is material on the shelves again.
export function drop(s, t) {
  const b = desk(s, t);
  if (!b?.mine) return false;
  const { took, worn } = b.mine;
  delete b.mine;
  back(s, took, worn);
  return true;
}
// The fires that burn now. What found no place looks for one again every second, not in every picture.
export const fires = (s) => (s.zone ? [] : all(s).filter(([t, q]) => burns(t, q) && !(q.full !== undefined && Math.abs(s.time - q.full) < 1)).map(([t]) => t));

// ---------- in words ----------
const low = (k) => { const { name } = ITEMS[k]; return name[0].toLowerCase() + name.slice(1); };
export const count = (q) => q.done * batch(q.k) + " из " + q.n * batch(q.k);
export const secs = (v) => Math.max(1, Math.ceil(v)) + "\u00a0с";
// Beside the button with the hand: what waits there, or what burns.
export const label = (s, t) => { const q = mineOf(s, t), of = q && q.n * batch(q.k) > 1; return !q ? "" : burns(t, q) ? (q.full !== undefined ? "склад полон, " : "") + low(q.k) + (of ? ", готово " + count(q) : ", ещё " + secs(rest(q, s))) : played(t, q.k) ? (of ? "" : "начато, ") + low(q.k) + (of ? ", " + count(q) : "") : "Продолжить: " + low(q.k) + (of ? ", " + count(q) : ""); };
// What has become of his order, when he is through: n were ordered, so many have come out of it. skill: as in yieldOf().
const PIECES = { cloth: ["отрез", "отреза", "отрезов", "вышел"], plank: ["доска", "доски", "досок", "вышла"], bar: ["слиток", "слитка", "слитков", "вышел"], spring: ["пружина", "пружины", "пружин", "вышла"], tube: ["ствол", "ствола", "стволов", "вышел"], receiver: ["затвор", "затвора", "затворов", "вышел"], plate: ["лист", "листа", "листов", "вышел"], disc: ["диск", "диска", "дисков", "вышел"], roast: ["кусок", "куска", "кусков", "вышел"], pie: ["кусок", "куска", "кусков", "вышел"] };
for (const k of ["omelet", "skewer"]) PIECES[k] = ["тарелка", "тарелки", "тарелок", "вышла"];
for (const k of ["broth", "ragout", "porridge", "soup"]) PIECES[k] = ["миска", "миски", "мисок", "вышла"];
export function verdict(k, n, made, skill) {
  const lot = batch(k), all = made * lot, [one, few, many, came] = PIECES[/plank$/.test(k) ? "plank" : k] || PIECES.bar, got = num(all, one, few, many);
  if (made < n) return "Испорчено " + (n - made) * lot + ": " + (all % 10 === 1 && all % 100 !== 11 ? came : "вышло") + " " + got;
  return (skill > 0 ? "Чисто! " : n > 1 ? "Ровно " : "Готово: ") + got + (made > n ? " вместо " + n * lot : "");
}
// What he does with his hands, in one word.
const DOES = { saw: "Пилю", sawmill: "Пилю", bench: "Мастерю", gunbench: "Собираю", garage: "Собираю", smithy: "Кую", loom: "Тку" }, SEWN = ["bigpack", "armypack", "pads", "berets"], MIXED = ["powder", "fuel"];
export const doing = (t, k) => (SEWN.includes(k) ? "Шью" : MIXED.includes(k) ? "Смешиваю" : k === "chainsaw" ? "Собираю" : forged(k) ? "Кую" : DOES[t] || "Делаю") + ": " + low(k);

// ---------- older and damaged games ----------
export function sane(s) {
  const fine = Number.isFinite, good = (o) => Object.fromEntries(Object.entries(o && typeof o === "object" ? o : {}).filter(([k, n]) => ITEMS[k] && fine(n) && n > 0).map(([k, n]) => [k, Math.floor(n)]));
  s.stove = { t: "stove", ...(s.stove && typeof s.stove === "object" && s.stove.mine ? { mine: s.stove.mine } : {}) };
  for (const b of [...s.built, s.stove]) {
    const q = b.mine;
    if (q === undefined) continue;
    if (!q || typeof q !== "object" || !ownOf(q.k) || !fine(q.n) || !fine(q.done) || q.done < 0 || q.done >= q.n) { delete b.mine; back(s, good(q?.took), good(q?.worn)); continue; }
    // No clock runs for what his hands know by heart: it waits for one touch, and then all of it is there.
    if (played(b.t, q.k) && mastered(s, q.k)) q.own = 1;
    // What is made somewhere else now lies on the shelves again.
    const home = RECIPES[q.k].at;
    if (b.t !== home && b.t !== STANDS[home]?.[0]) { delete b.mine; back(s, good(q.took), good(q.worn)); continue; }
    const took = good(q.took);
    b.mine = { k: q.k, n: Math.min(MANY, Math.floor(q.n)), done: Math.floor(q.done), t: Object.keys(took).length && fine(q.t) ? Math.max(0, Math.min(ownOf(q.k), q.t)) : 0, ...(Object.keys(took).length ? { took } : {}), ...(Object.keys(good(q.worn)).length ? { worn: good(q.worn) } : {}), ...(q.own ? { own: 1 } : {}), ...(fine(q.full) ? { full: q.full } : {}) };
  }
  return s;
}
