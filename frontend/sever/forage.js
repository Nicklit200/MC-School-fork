// Whoever lives here gets on by himself. From level two of his room on he makes the usual things of his trade without being asked, and some
// of the material always stays for the hero. From level three on he also goes out for what his room works with. Which room that is, how much
// of what he keeps ready, what stays, what he brings and when there is enough of it, and what he says to that. Rules without a screen, so
// that tests can cover them. When he works and when he goes: works.js, how he walks out of the yard and comes back with it: life.js.
import { ITEMS } from "./data.js";
import { PARTS, levelOf, next } from "./estate.js";
import { kept } from "./field.js";
import { sumOf } from "./inventory.js";
import { SMALL as FINE } from "./nodes.js";
import { form, lives } from "./people.js";
import { pinned } from "./pins.js";
import { missing } from "./rig.js";
import { room, tally, used } from "./stock.js";
import { status } from "./village.js";

// ---------- how far his room is ----------
// From this level of this part of the house on he works by himself, and from that one on he goes out. Her kitchen has two levels, so what
// Галина goes out for begins with the greenhouse.
export const ROOM = {
  carpenter: [["carpentry", 2], ["carpentry", 3]], smelter: [["smeltery", 2], ["smeltery", 3]], gunsmith: [["workshop", 2], ["workshop", 3]],
  mechanic: [["garage", 2], ["garage", 3]], farmer: [["kitchen", 2], ["farm", 3]],
};
const far = (s, w, i) => { const [id, l] = ROOM[w]?.[i] || []; return !!id && levelOf(s, id) >= l && lives(s, w); };
export const self = (s, w) => far(s, w, 0);
export const walks = (s, w) => far(s, w, 1);

// ---------- what he makes by himself ----------
// So many of it always lie ready, as long as the hero has said nothing else at the station, see hoard() in works.js.
export const USUAL = {
  carpenter: { plank: 60, birchplank: 20, oakplank: 16, mapleplank: 12 },
  smelter: { ingot: 20, steel: 16, copperbar: 12 },
  gunsmith: { nails: 30, bolts: 20, powder: 12, spring: 4, tube: 4 },
  mechanic: { fuel: 3, gasket: 12 },
  farmer: { broth: 2, omelet: 2, soup: 1, ragout: 1, porridge: 1, pie: 1, skewer: 1 },
};
// The small things everybody needs. He makes them at his own bench and only by himself: no window has them, and whoever looks for nails is
// still sent to the boxes and not to a bench. Springs and barrels can be ordered from the smelter as well.
export const SMALL = {
  nails: { who: "gunsmith", at: "gunbench", cost: { ingot: 1 }, n: 6 }, bolts: { who: "gunsmith", at: "gunbench", cost: { ingot: 1 }, n: 4 },
  spring: { who: "gunsmith", at: "gunbench", cost: { steel: 1 } }, tube: { who: "gunsmith", at: "gunbench", cost: { steel: 2, coal: 1 } },
  gasket: { who: "mechanic", at: "garage", cost: { rubber: 1 }, n: 4 },
};

// ---------- what stays for the hero ----------
// At least so many of it, and never less than the dearest thing takes that he could build next, or than what he has pinned. Of food nothing
// is taken as long as it does not last all of them for two days.
const LEAVE = { log: 10, birchlog: 4, oaklog: 4, maplelog: 4, iron: 4, copper: 4, coal: 6, sulfur: 2, rubber: 4, ingot: 8, steel: 8, corn: 4, meat: 3, berry: 5, egg: 2, potato: 3, gourd: 1, apple: 3, honey: 1 }, DAYS = 2;
// Logs are the fire of the furnace as well, coal goes into powder and ingots into nails: so much more the one leaves to the other, [whom, how many].
const SHARED = { carpenter: { log: ["smelter", 8] }, smelter: { coal: ["gunsmith", 6], ingot: ["gunsmith", 4] } }, others = (s, k, w) => { const [who, n] = SHARED[w]?.[k] || []; return who && self(s, who) ? n : 0; };
const dearest = (s, k) => Object.keys(PARTS).reduce((n, id) => Math.max(n, next(s, id)?.cost[k] || 0), 0);
export const least = (k) => LEAVE[k] ?? 2;
export const leave = (s, k) => Math.max(least(k), dearest(s, k), pinned(s)?.need.find(([q]) => q === k)?.[2] || 0) + kept(s, k);
// How long the food lasts is asked for every dish and everything that goes into it, so it is worked out once for every moment of the game.
let asked = {};
const lasts = (s) => (asked.s === s && asked.at === s.time ? asked.days : (asked = { s, at: s.time, days: status(s)?.days ?? 0 }).days);
// So many of it this one may take for what nobody has asked him for.
export const spare = (s, k, w) => (ITEMS[k].food && !(lasts(s) >= DAYS) ? 0 : Math.max(0, sumOf(s.chest, k) - leave(s, k) - others(s, k, w)));
// So many of a thing still find a place, and the last ones on the shelves are kept free for what the hero brings himself: the twelfth part of
// them, and once more for everybody else who goes out, for what they bring comes on top of all the rest. LOAD: never more than he carries home
// at once.
const FREE = 12, LOAD = 48, going = (s) => Object.keys(ROOM).filter((w) => walks(s, w)).length;
const spaces = (s, n = 1) => Math.max(0, room(s) - used(s) - Math.min(LOAD, Math.ceil(room(s) / FREE) * n));
export const tight = (s, w) => !spaces(s, walks(s, w) ? going(s) : 1);
export const place = (s, k) => { const most = ITEMS[k].max || 1; return s.chest.reduce((n, o) => n + (o?.k === k ? Math.max(0, most - o.n) : 0), 0) + spaces(s) * most; };

// ---------- the way out and home ----------
// Seconds of play: from his bench out there and back to the storehouse, and how long he is at home between two ways at least. HOME: from the
// border of the yard to the storehouse, LATE: so long it waits for him as long as he is seen with it in the yard, AGAIN: until he tries once
// more when something holds him, APART: so soon after somebody else nobody sets out.
export const AWAY = 110, STAY = 130, HOME = 28, LATE = 90, AGAIN = 12, APART = 20;
// The dead are at the house: nobody goes out, and whoever is out waits until they are gone, see siege.js.
export const besieged = (s) => !!s.wave || s.siege?.list?.length > 0;
// What he comes home with, one load after the other like the pieces out of the mine: mostly what everybody needs, now and then something
// better among it. part: whatever still fits one of the vehicles, see nodes.js.
export const LOADS = {
  carpenter: [{ log: 5 }, { log: 4, birchlog: 2 }, { birchlog: 4 }, { log: 5 }, { log: 3, oaklog: 2 }, { log: 5 }, { log: 4, birchlog: 1 }, { birchlog: 4 }, { log: 5 }, { log: 3, maplelog: 2 }, { log: 5 }, { oaklog: 2, birchlog: 2 }],
  smelter: [{ iron: 4 }, { coal: 4 }, { copper: 3, iron: 1 }, { iron: 3, coal: 2 }, { iron: 4 }, { coal: 3, sulfur: 1 }, { copper: 3 }, { iron: 4 }, { coal: 3, lead: 2 }, { iron: 3, copper: 1 }, { coal: 4 }, { iron: 2, titan: 1 }],
  gunsmith: [{ nails: 3, bolts: 2 }, { sulfur: 2, coal: 2 }, { plastic: 2, tape: 1 }, { nails: 4 }, { lead: 2, sulfur: 1 }, { bolts: 3, tape: 1 }, { spring: 1, nails: 3 }, { sulfur: 2, coal: 2 }, { plastic: 2, bolts: 1 }, { nails: 3, bolts: 1 }, { lead: 2, tape: 1 }, { tube: 1, bolts: 2 }],
  mechanic: [{ rubber: 3, bolts: 1 }, { part: 1, bolts: 2 }, { rubber: 2, tape: 1 }, { wire: 2, bolts: 2 }, { part: 1, rubber: 2 }, { bolts: 3, spoke: 2 }, { rubber: 3 }, { part: 1, plastic: 1 }, { bolts: 2, wire: 1 }, { rubber: 2, bolts: 1 }, { part: 1, tape: 1 }, { fuel: 1, bolts: 1 }],
  farmer: [{ berry: 4 }, { hide: 1, meat: 2 }, { berry: 3, fiber: 2 }, { seeds: 1, berry: 2 }, { hide: 2 }, { berry: 4 }, { fiber: 4 }, { meat: 2, hide: 1 }, { seeds: 1, fiber: 2 }, { berry: 4, apple: 1 }, { hide: 1, berry: 2 }, { honey: 1, berry: 2 }],
};
// With so much of it on the shelves he looks for something else, and with enough of everything he stays at home. Of a part: what the vehicles
// still lack, and then no more.
export const ENOUGH = {
  log: 80, birchlog: 40, oaklog: 20, maplelog: 20, iron: 60, coal: 60, copper: 40, lead: 20, sulfur: 20, titan: 4, nails: 60, bolts: 40, tape: 20, plastic: 20, spring: 6, tube: 6,
  rubber: 20, wire: 12, spoke: 12, fuel: 3, berry: 40, hide: 20, fiber: 40, meat: 10, seeds: 4, apple: 10, honey: 4,
};
// The vein of titanium nobody finds for him: he has to have been there himself first.
const open = (s, k) => k !== "titan" || s.count["get:titan"] > 0;
const many = (load) => load.reduce((a, [, m]) => a + m, 0);
// What still fits a motorcycle or a car that is not ready yet, another one every time.
const fitting = (s, n) => { const all = [...new Set(["moto", "grom"].flatMap((k) => missing(s, k)).map(([p]) => p))].filter((p) => FINE.includes(p)); return all[n % (all.length || 1)] || ""; };
// What he goes out for the next time, as [thing, how many], or nothing when there is enough of all of it or no room. n: so often he has been
// out, lacks: what an order of his waits for. First a load with something of that, then one of which nothing is missing, then one of which there
// is at least something. Titanium he only ever finds by luck.
export function find(s, w, n = 0, lacks = []) {
  const row = LOADS[w] || [], [first] = Object.keys(row[0] || {}), lies = tally(s.chest), free = spaces(s, going(s));
  // So many of it still find a place, and are wanted. Of what he goes out for above all there is a pile as long as one can stand anywhere.
  const fits = (k) => { const most = ITEMS[k].max || 1, had = lies[k] || 0, piles = Math.max(free, k === first && !had && spaces(s) ? 1 : 0); return Math.max(0, Math.min(Math.ceil(had / most) * most - had + piles * most, k in ENOUGH ? ENOUGH[k] - had : Infinity)); };
  let whole = null, some = null;
  for (let i = 0; i < row.length; i++) {
    const all = Object.entries(row[(n + i) % row.length]).map(([k, m]) => [k === "part" ? fitting(s, n) : k, m]), load = all.filter(([k]) => k && open(s, k)).map(([k, m]) => [k, Math.min(m, fits(k))]).filter(([, m]) => m > 0);
    if (load.some(([k]) => k !== "titan" && lacks.includes(k))) return load;
    if (many(load) === many(all)) whole ||= load; else if (many(load) > 1) some ||= load;
    if (whole && !lacks.length) break;
  }
  return whole || some;
}

// ---------- in words ----------
export const AFTER = { carpenter: "за брёвнами", smelter: "за рудой", gunsmith: "за железом", mechanic: "за деталями", farmer: "за ягодами" };
export const gone = (w) => form(w, "Ушёл ", "Ушла ") + AFTER[w];
// The moment when it begins: what he says to it once, first when he works by himself, then when he goes out.
export const BEGINS = {
  carpenter: ["Теперь доски на мне!", "За брёвнами теперь хожу сам!"],
  smelter: ["Слитки теперь на мне. Печь не остынет.", "За рудой теперь хожу сам. Дорогу знаю."],
  gunsmith: ["Гвозди, болты и порох теперь на мне.", "Железо теперь добываю сам."],
  mechanic: ["Бензин теперь на мне. Мотор любит порядок.", "Детали теперь сниму сам, с любой развалины."],
  farmer: ["Обеды теперь на мне, цыплятки.", "За ягодами теперь хожу сама. И за семенами."],
};
// Which of the two he has told of already. In the first version of this it was one number, and 2 stood for both of them.
const TOLD = ["self:", "goes:"], heard = (s, w, i) => s.count[TOLD[i] + w] > 0 || s.count["self:" + w] > 1;
// He has not said it yet. Whoever can do both already says only the last of it, and Галина may go out before she cooks.
export const news = (s, w) => { const i = [1, 0].find((n) => far(s, w, n) && !heard(s, w, n)); return i === undefined ? "" : BEGINS[w][i]; };
export const told = (s, w) => TOLD.forEach((id, i) => { if (far(s, w, i) && !heard(s, w, i)) s.count[id + w] = 1; });
