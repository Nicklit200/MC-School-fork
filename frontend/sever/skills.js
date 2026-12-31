// What he has learnt, and what it does for him. Every number on the page of the skills comes out of the same function that the game asks:
// the page asks it twice, as he is and as he will be with the next rank. Rules and words without a screen, so that tests can cover them.
// How the page looks: skillpage.js. Names, promises and what comes on top at a rank: SKILLS in data.js.
import { ITEMS, RANKS, SAFES, SKILLS } from "./data.js";
import { ROLL } from "./roll.js";

export const rank = (s, k) => (SKILLS[k] && s.skills?.[k]) || 0;
// The very first rank counts twice: he has to feel the first point he spends.
export const bonus = (s, k) => { const n = rank(s, k); return n ? (n + 1) * (SKILLS[k].step || 0) : 0; };
const has = (s, k, n) => rank(s, k) >= n;

// ---------- the one who gathers ----------
// second: how often one piece more comes out of a tree, a stone, a bush or a carcass. deft: this part of the time he saves at it.
export const second = (s) => bonus(s, "gather");
export const deft = (s) => bonus(s, "gather") / 2;
export const hitsOf = (s, node) => Math.max(1, node.hits - (has(s, "gather", 5) ? 1 : 0));
export const unbroken = (s) => has(s, "gather", 10);
export const lucky = (s) => second(s) > 0 && Math.random() < second(s);
// A carcass: of everything it gives there may be one more.
export function butcher(s, list) { for (const o of list) if (o && o.n < (ITEMS[o.k].max || 1) && lucky(s)) o.n++; return list; }

// ---------- the one who makes things ----------
// brisk: this part of the time he saves, by hand, at a station, at the table and on the building site. twin: how often there are two
// instead of one, or a piece of the material is left of a big thing.
export const brisk = (s) => bonus(s, "smith");
export const twin = (s) => bonus(s, "smith") * 0.6;
export const twins = (s) => twin(s) > 0 && Math.random() < twin(s);
export const MENDS = 3, SOLID = 1.5;
// So many times as long a new gun is good for, and so much longer everything else he uses and wears.
export const solid = (s) => (has(s, "smith", 5) ? SOLID : 1);

// ---------- his legs ----------
// fleet: so many times as fast he is on his feet, on the maps and in the fog. leap: so many times as far he rolls.
export const fleet = (s) => 1 + bonus(s, "legs");
export const leap = (s) => 1 + bonus(s, "legs") * 2;
// How he rolls: how far, how long it takes, and the pause before the next one. r: the roll of a beginner, see roll.js.
export const rollOf = (s, r) => ({ way: r.way * leap(s), time: r.time * (1 - bonus(s, "legs") * 0.75), rest: r.rest * (1 - bonus(s, "legs") * 4) });
// What is left of his pace while he strikes or takes aim. v: that of a beginner.
export const stride = (s, v) => (has(s, "legs", 5) ? 1 - (1 - v) * 0.4 : v);
// After a roll he shoots off: so many times as fast, for so many seconds.
export const RUSH = { fast: 1.3, long: 1.5 };
export const rushes = (s) => has(s, "legs", 10);

// ---------- the one who shoots ----------
// sparing: how often a shot takes nothing from the gun. eye: so much surer he hits, out of a hundred.
export const sparing = (s) => bonus(s, "shoot");
export const eye = (s) => Math.round(bonus(s, "shoot") * 50);
export const spares = (s) => sparing(s) > 0 && Math.random() < sparing(s);

// ---------- what he can stand ----------
// This part of the food and the water is left that everything else would cost: hunger and thirst, a roll, a heavy blow.
export const effort = (s) => 1 - bonus(s, "stamina");
// From rank five on a roll costs half, and less with every one after that.
export const rollPrice = (s) => effort(s) * (has(s, "stamina", 5) ? 0.7 : 1);
export const roomy = (s) => has(s, "stamina", 10);
// What one blow takes out of him with this in his hand, or nothing. He keeps the last SIP of both for himself: with less than that a
// heavy thing is too heavy for him. Then he swings it slowly, and it does little.
export const SIP = 10, LIMP = { slow: 1.7, weak: 0.4 };
export const tollOf = (s, k) => { const t = ITEMS[k]?.toll; return t ? { water: t.water * effort(s), food: t.food * effort(s) } : null; };
export const limp = (s, k) => { const t = tollOf(s, k); return !!t && (s.water - t.water < SIP || s.food - t.food < SIP); };
// The same in words, for the page of the thing. plain: a number as one reads it.
export const plain = (v) => v.toFixed(1).replace(/\.0$/, "").replace(".", ",");
export const costs = (s, k) => { const t = tollOf(s, k); return "удар стоит " + plain(t.water) + " воды и " + plain(t.food) + " еды"; };
// He has struck. True if it took something out of him.
export function exert(s, k) {
  const t = tollOf(s, k);
  if (!t || limp(s, k)) return false;
  s.water -= t.water;
  s.food -= t.food;
  return true;
}

// ---------- his arms ----------
// force: so many times as hard he strikes, tempo: so many times as often.
export const force = (s) => 1 + bonus(s, "melee");
export const tempo = (s) => 1 + (bonus(s, "melee") * 2) / 3;
export const stuns = (s) => has(s, "melee", 5);
export const mighty = (s) => has(s, "melee", 10);

// ---------- his health ----------
export const life = (s) => Math.round(100 * (1 + bonus(s, "health")));
// care: so many times as much a bandage heals, and in the fog it is on so much sooner.
export const care = (s) => 1 + (bonus(s, "health") * 4) / 3;
export const heals = (s, k) => Math.round((ITEMS[k].hp || 0) * (ITEMS[k].quick ? care(s) : 1));
export const tend = (s, sec) => sec * (2 - care(s));
export const hale = (s) => (has(s, "health", 5) ? 2 : 1);
export const rises = (s) => has(s, "health", 10);

// ---------- the burglar ----------
// pick: this part of the time he saves at a lock, hush: so much quieter he is at it.
export const pick = (s) => bonus(s, "lock");
export const hush = (s) => (has(s, "lock", 10) ? 0.65 : bonus(s, "lock"));

// ---------- the page ----------
const pct = (v) => Math.round(v * 100) + "%", more = (v) => (v ? "+" : "") + pct(v), less = (v) => (v ? "−" : "") + pct(v), metres = (v) => plain(v) + " м";
// The numbers of each skill, the one it is all about first. of: what the game asks, tell: how it is read, text: what it is, art: a picture of
// that, a thing or, with an @, a sign of skillpage.js.
export const SHOWS = {
  gather: [{ of: second, tell: pct, text: "шанс на ещё одно бревно", art: "log" }, { of: deft, tell: pct, text: "добыча быстрее", art: "@clock" }],
  smith: [{ of: brisk, tell: pct, text: "работа быстрее", art: "@clock" }, { of: twin, tell: pct, text: "шанс на вторую вещь", art: "plank" }],
  legs: [{ of: (s) => fleet(s) - 1, tell: more, text: "скорость бега", art: "boots" }, { of: (s) => rollOf(s, ROLL).way, tell: metres, text: "перекат", art: "@roll" }],
  shoot: [{ of: sparing, tell: pct, text: "выстрелов даром", art: "pistol" }, { of: (s) => eye(s) / 100, tell: more, text: "точность", art: "@aim" }],
  stamina: [{ of: (s) => 1 - effort(s), tell: less, text: "голод и жажда", art: "water" }, { of: (s) => 1 - rollPrice(s), tell: less, text: "цена переката", art: "@roll" }],
  melee: [{ of: (s) => force(s) - 1, tell: more, text: "сила удара", art: "machete" }, { of: (s) => tempo(s) - 1, tell: more, text: "скорость удара", art: "@clock" }],
  health: [{ of: life, tell: String, text: "здоровье", art: "@heart" }, { of: (s) => heals(s, "bandage"), tell: (v) => "+" + v, text: "лечит бинт", art: "bandage" }],
  lock: [{ of: pick, tell: pct, text: "взлом быстрее", art: "@clock" }, { of: hush, tell: pct, text: "взлом тише", art: "@ear" }],
};
// He as he will be with one rank more.
const next = (s, k) => ({ ...s, skills: { ...s.skills, [k]: rank(s, k) + 1 } });
// One of these numbers twice, as words: as it is now, and as it will be, or nothing when he knows it all.
export const read = (s, k, v) => [v.tell(v.of(s)), rank(s, k) < RANKS ? v.tell(v.of(next(s, k))) : null];
// The next big step: [rank, what it brings], or nothing any more. Then what the steps behind him have brought.
export const step = (s, k) => Object.entries(SKILLS[k].marks).map(([n, t]) => [+n, t]).find(([n]) => n > rank(s, k)) || null;
export const won = (s, k) => Object.entries(SKILLS[k].marks).filter(([n]) => n <= rank(s, k)).map(([, t]) => t);

// What would be good for him, judged by what he does most. Whatever he knows well already moves back in the row. Returns [skill, why].
const WHY = {
  gather: "вы много рубите и собираете", smith: "вы много мастерите", legs: "вы всё время на ногах", shoot: "вы много стреляете",
  stamina: "вам часто хочется есть и пить", melee: "вы много дерётесь", health: "вас часто ранят", lock: "вы часто вскрываете замки", barred: "замки вам пока не поддаются",
};
export function advice(s) {
  const c = s.count || {}, all = (pre) => Object.keys(c).reduce((a, k) => a + (k.startsWith(pre) ? +c[k] || 0 : 0), 0), n = (k) => +c[k] || 0;
  const does = {
    gather: all("cut:") + (n("get:log") + n("get:stone") + n("get:fiber") + n("get:berry")) / 6, smith: all("craft:") * 0.8, legs: n("roll") * 2 + (s.trips || 0) * 2, shoot: n("shot") * 1.5,
    stamina: n("dry") * 14, melee: (s.kills || 0) * 1.2, health: n("heal") * 5, lock: (n("pry") + n("saw") + n("safe")) * 8,
  };
  // He has stood before locks that are too good for him.
  const barred = rank(s, "lock") < SAFES && n("barred") > 0;
  if (barred) does.lock += n("barred") * 20;
  const open = Object.keys(SKILLS).filter((k) => rank(s, k) < RANKS), best = open.reduce((a, k) => (does[k] / (rank(s, k) + 1) > does[a] / (rank(s, a) + 1) ? k : a), open[0]);
  return best ? [best, does[best] > 0 ? WHY[barred && best === "lock" ? "barred" : best] : "с него легко начать"] : null;
}
