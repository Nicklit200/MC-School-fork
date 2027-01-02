// Somebody knocks at a closed door from inside, and nobody knows who before it is open: the dead, who rush out, nobody any more but the
// things he had with him, or a living human being. On every trip one or two doors of a place are like that. Rules, words and dice
// without a screen, so that tests can cover them. What goes on at such a door: knocker.js, which doors there are: rooms.js.
import { SPOT } from "./data.js";
import { SPOTS, isWild } from "./atlas.js";
import { FLEET, RANGE, farOf, owns } from "./cycle.js";
import { lockOf } from "./roads.js";
import { heard, open, sought, there, waits } from "./people.js";
import { BOXES, ROOMS, roomsIn } from "./rooms.js";
import { been } from "./posts.js";

// From so far one hears it. Three knocks, a short breath, three knocks, a long one: seconds. SHY: whoever is in there keeps quiet as
// long as one of them is so near his door. HAND: so long it takes to push back a bolt.
export const EAR = 14, BEAT = 0.42, BREATH = [2.6, 5.4], SHY = 5, HAND = 2;

// ---------- which doors, and who is behind them ----------
// what: "one": one of the five, "dead", "left": only his things, "guest": a stranger who goes his own way.
// Half of them are dead, a quarter has left his things, a quarter lives. The dice are drawn out of a bag, so that nobody is unlucky for
// long, and never more than two dead ones come one after the other.
const BAG = ["dead", "dead", "left", "guest"];
export function lot(k, dice = Math.random) {
  if (!k.bag?.length) {
    const bag = [...BAG].map((v) => [dice(), v]).sort((a, b) => a[0] - b[0]).map((v) => v[1]);
    // The first ones of the new bag go on where the old one has ended.
    if (k.was === "dead" && bag[0] === "dead") bag.push(bag.shift());
    if (k.was === "dead" && bag[0] === "dead") bag.push(bag.shift());
    k.bag = bag;
  }
  return (k.was = k.bag.shift());
}
// How many of the dead are behind it, and which: weaker ones near his house, those of the place farther out.
const W = "walker", R = "runner", H = "heavy", F = "farmer", S = "sprinter", C = "citizen", O = "cop", P = "patient", M = "medic", X = "soldier";
const TEAMS = {
  1: [[W], [R], [W, W], [W, R]], 2: [[W, W], [R], [W, R], [H]],
  3: [[W, R], [H], [W, W, R], [R, R]], 9: [[W, R], [F, F], [H], [F, R]], 10: [[H], [W, R], [W, W, R], [H, R]], 11: [[X], [H, R], [C, C], [R, R, W]],
  4: [[F, F], [F, S], [F, F, F], [S]], 5: [[C, C], [C, S], [O], [C, C, S]], 6: [[P, P], [P, M], [P, P, P], [M]],
  12: [["passenger", "passenger"], ["loader"], ["passenger", S], ["passenger", "passenger", "passenger"]],
};
const pick = (l, dice) => l[Math.min(l.length - 1, Math.floor(dice() * l.length))];
// The doors that can be knocked at in this place. boxes: what stands there that has a door of its own.
const doorsOf = (zone, boxes) => [...roomsIn(zone), ...boxes.map((t) => "box:" + t)];
const lockAt = (s, id, zone, dice) => ROOMS[id]?.lock || (isWild(zone) && (zone < 3 || SPOT[id]?.tool.length === 0) ? (dice() < 0.72 ? "latch" : "bar") : BOXES[(SPOT[id]?.box || id.slice(4))]?.lock || "bar");
// He comes to a place: at which doors there is knocking, and who or what is behind them. The same as long as the trip goes on, also
// after a new start of the page. On his first trip there only somebody knocks of whom he has been told.
// [{ id, what, lock, who: one of the five, team: the dead, face: which stranger, seed, open: from which side it was opened }]
export function knockAt(s, zone, boxes = [], dice = Math.random) {
  const old = s.knock || {};
  if (old.trip === s.trips && old.zone === zone && old.list) return old.list;
  const k = (s.knock = { trip: s.trips, zone, list: [], bag: old.bag || [], was: old.was || "", met: old.met || [] }), first = !(s.count["zone:" + zone] > 0);
  const p = Object.keys(SPOT).find((q) => SPOT[q].zone === zone && waits(s, s.cast[q]) && there(s, q)), locked = p && (SPOT[p].room || SPOT[p].box);
  const make = (id, what, more) => k.list.push({ id, what, lock: SPOT[id] && !SPOT[id].tool.length ? "latch" : lockAt(s, id, zone, dice), seed: Math.floor(dice() * 1e6), ...more });
  // One of the five. Who has been out before stands at his open door and does not knock.
  if (locked && open(s, s.cast[p])) make(p, "one", { who: s.cast[p], open: 1 });
  else if (locked && (s.count[heard(p)] || !first || sought(s, p))) make(p, "one", { who: s.cast[p] });
  if (first || !zone) return k.list;
  // The others. Beside a living human being nobody else lives, and then there is something else as a rule: he has to find out.
  const alone = !k.list.some((q) => !q.open), free = doorsOf(zone, boxes).filter((id) => !k.list.some((q) => q.id === id || (SPOT[q.id]?.box && "box:" + SPOT[q.id].box === id)));
  const n = Math.min(free.length, alone ? (dice() < 0.5 ? 1 : 2) : dice() < 0.75 ? 1 : 0);
  for (let i = 0; i < n; i++) {
    const id = free.splice(Math.floor(dice() * free.length), 1)[0];
    let what = lot(k, dice);
    if (what === "guest" && !alone) what = "left";
    make(id, what, what === "dead" ? { team: pick(TEAMS[zone] || TEAMS[1], dice) } : what === "guest" ? { face: stranger(s, k, dice) } : {});
  }
  return k.list;
}
// The box that has to stand in this wood or mine because one of the five waits in it, and what has happened there then: a train has left
// its rails, or a trailer stands there. For whoever builds the wood, see wild.js.
export function needs(s, zone) {
  const p = Object.keys(SPOT).find((q) => SPOT[q].zone === zone && SPOT[q].box && SPOT[q].box !== "booth" && waits(s, s.cast[q]) && there(s, q) && (s.count["zone:" + zone] > 0 || s.count[heard(q)] || open(s, s.cast[q])));
  return p ? { box: SPOT[p].box, event: { wagon: "train", trailer: "trailer" }[SPOT[p].box] } : null;
}

// ---------- strangers ----------
// Nobody of them comes to live with him. Each says one sentence, gives something or shows him a place on the map, and goes. gives: what
// he puts into his hand, shows: what has happened there, see events.js, or: what he gives if there is nothing to show, instead of that.
// face: how he looks, see human() in models.js.
export const GUESTS = {
  old: { says: "Спасибо! Бери тушёнку. Пойду своих искать.", gives: [["stew", 2], ["can", 1]], face: { who: "old", skin: 0xd9a585, hairColor: 0xd8d4cc, hair: 0, beard: 2, top: 0x5b5a4a, trim: 0x44453a, jacket: true, pants: 0x3f3d38, boots: 0x2a2521, cap: 0x4a4238, capTrim: 0x5a5044 } },
  nurse: { says: "Живём! Возьми аптечку, тебе нужнее.", gives: [["med", 1], ["bandage", 2]], face: { who: "nurse", female: true, skin: 0xe6b898, hairColor: 0x5a2f1c, hair: 3, top: 0xe8ecea, coat: 0xdfe6e4, pants: 0x6f9c96, boots: 0xd8d8d4 } },
  soldier: { says: "Колонна наша так и стоит. Вот, отмечу на карте.", shows: ["convoy"], or: [["powder", 3], ["bandage", 1]], face: { who: "soldier", skin: 0xc98f68, hairColor: 0x2a211b, hair: 1, beard: 1, top: 0x56603f, trim: 0x404a30, jacket: true, armor: 0x4a5238, pants: 0x4c5638, boots: 0x1f1c18, helmet: 0x4c553c } },
  // The one the sentries have waited for, see posts.js.
  relief: { says: "Я их смена. Не дошёл. Вот тут они стоят.", shows: ["post"], or: [["powder", 3], ["stew", 1]], face: { who: "soldier", skin: 0xd6a07c, hairColor: 0x6a4a2c, hair: 0, beard: 2, top: 0x66704a, trim: 0x4c5638, jacket: true, pants: 0x545e42, boots: 0x1f1c18, cap: 0x4c5638, capTrim: 0x3a4430, pack: 1 } },
  student: { says: "Самолёт упал, я видела дым. Вот тут, на карте.", shows: ["plane"], or: [["choco", 2], ["water", 1]], face: { who: "student", female: true, skin: 0xe8bfa0, hairColor: 0xb8863c, hair: 4, top: 0xc24a5a, trim: 0x8e3240, jacket: true, pants: 0x34507c, boots: 0x6a4a34, pack: 1 } },
  hunter: { says: "Лагерь там бросили. Вещи лежат, людей нет.", shows: ["camp", "den"], or: [["roast", 2], ["hide", 1]], face: { who: "hunter", skin: 0xc88a62, hairColor: 0x6a3f22, hair: 0, beard: 2, top: 0x6f6a3c, trim: 0x4c4a2c, jacket: true, pants: 0x4a4632, boots: 0x3a2a1c, hat: 0x8a7a50, pack: 1 } },
  railman: { says: "Состав сошёл с рельсов. Два вагона ещё заперты.", shows: ["train"], or: [["bolts", 3], ["fuel", 1]], face: { who: "railman", skin: 0xd8a080, hairColor: 0x3a2c22, hair: 1, beard: 3, top: 0xd8701e, hivis: true, pants: 0x39424a, boots: 0x231f1c, cap: 0x28323c, capTrim: 0xc23a2c, wide: 1.08 } },
  mother: { says: "Сына ищу, рыжего. Увидишь, скажи: жду у реки.", gives: [["jam", 1], ["crackers", 3]], face: { who: "mother", female: true, skin: 0xe2b08c, hairColor: 0xa8421c, hair: 4, top: 0x4f7a5a, trim: 0x3a5c44, jacket: true, coat: 0x7a4a5a, pants: 0x4a4048, boots: 0x3c2c24 } },
  biker: { says: "Байк мой вошёл в дерево. Забирай, что осталось.", shows: ["moto"], or: [["fuel", 1], ["tape", 1]], face: { who: "biker", skin: 0xd09a78, hairColor: 0x1c1816, hair: 2, beard: 1, top: 0x1e1f22, trim: 0x34363c, jacket: true, pants: 0x25262a, boots: 0x141312 } },
  welder: { says: "Держи, налегке дойду. Спасибо тебе!", gives: [["tape", 2], ["bolts", 3], ["ingot", 1]], face: { who: "welder", skin: 0xa8714d, hairColor: 0x241c18, hair: 0, beard: 1, top: 0x48505a, apron: 0x6a4a30, pants: 0x3c4450, boots: 0x2a2420, cap: 0x7a828a, capTrim: 0x5a626a } },
};
// Where something of this kind can have happened, see KINDS in events.js, and how many marks may lie on the map at the same time.
const NAMES = { moto: "разбитый мотоцикл", camp: "брошенный лагерь", plane: "упавший самолёт", train: "поезд без рельсов", convoy: "брошенная колонна", post: "мёртвая застава", den: "волчье логово" };
export const told = (spot, kind) => NAMES[kind] + ", " + (SPOTS.find((p) => p.id === spot)?.name || "").toLowerCase();
const HAPPENS = { moto: [1, 9, 11], camp: [1, 9, 11], plane: [1, 9, 11], train: [1, 2, 9, 10], convoy: [9, 10, 11], post: [9, 11], den: [1, 9, 11] }, MARKS = 2;
// The points of the map he can get to where it could be. Nothing where he is now, and nothing that lies there already.
function rooms(s, kinds) {
  const signs = s.signs || [];
  if (signs.filter((q) => !q.waits).length >= MARKS) return [];
  const can = (z) => !lockOf(s, z) && (!farOf(z) || FLEET.some((k) => RANGE[k] >= farOf(z) && owns(s, k)));
  return kinds.filter((k) => (k !== "post" || been(s) > 0) && !signs.some((q) => q.kind === k)).flatMap((kind) => SPOTS.filter((p) => HAPPENS[kind].includes(p.zone) && can(p.zone) && p.id !== s.wild?.spot && !signs.some((q) => q.spot === p.id)).map((p) => ({ spot: p.id, kind })));
}
// Which stranger it is: all of them take their turn, whoever has something to show only when there is a place for it.
export function stranger(s, k, dice = Math.random) {
  const all = Object.keys(GUESTS), last = k.met.at(-1);
  let list = all.filter((g) => !k.met.includes(g));
  if (!list.length) { k.met = [last]; list = all.filter((g) => g !== last); }
  const good = list.filter((g) => !GUESTS[g].shows || rooms(s, GUESTS[g].shows).length), face = pick(good.length ? good : list, dice);
  k.met.push(face);
  return face;
}
// What he does for the hero: { gives: [[thing, how many]] } or { sign: the new mark on the map }.
export function thanks(s, face, dice = Math.random) {
  const g = GUESTS[face], list = g.shows ? rooms(s, g.shows) : [];
  if (!list.length) return { gives: g.gives || g.or, says: g.shows ? "Спасибо тебе! Возьми, больше у меня ничего нет." : g.says };
  // The farther out the better, as with everything on the map.
  const { spot, kind } = pick(list, dice), sign = { spot, kind, left: 3, told: 1 };
  (s.signs ??= []).push(sign);
  return { sign, says: g.says };
}

// ---------- what somebody has left ----------
// Everything he had to live on, and one good thing. [thing, least, most, how often, and how much is left of a weapon, from, to].
const NEAR = [["can", 1, 2, 1], ["water", 1, 2, 1], ["bandage", 1, 2, 0.9], ["nails", 3, 6, 0.7], ["tape", 1, 2, 0.7], ["bolts", 1, 3, 0.6], ["rope", 1, 3, 0.6], ["cloth", 1, 3, 0.5]],
  MIDDLE = [["stew", 1, 2, 1], ["water", 1, 2, 1], ["med", 1, 1, 0.8], ["bandage", 1, 2, 0.8], ["tape", 1, 3, 0.8], ["bolts", 2, 4, 0.8], ["plastic", 2, 4, 0.7], ["powder", 2, 4, 0.6], ["crackers", 2, 4, 0.5]],
  FAR = [["stew", 2, 3, 1], ["water", 2, 3, 1], ["med", 1, 1, 1], ["kit", 1, 1, 0.3], ["powder", 3, 7, 0.8], ["kevlar", 1, 2, 0.6], ["bolts", 2, 5, 0.6], ["choco", 1, 3, 0.6], ["steel", 1, 2, 0.5]];
const PRIZE = {
  near: [["pistol", 0.25, 0.5], ["knife"], ["med"], ["battery"], ["fuel"]],
  middle: [["pistol", 0.4, 0.7], ["fuel"], ["battery"], ["motor"], ["spring"], ["shotgun", 0.2, 0.4]],
  far: [["shotgun", 0.4, 0.7], ["rifle", 0.3, 0.6], ["motor"], ["disc"], ["fuel"], ["helmet", 0.5, 0.78], ["receiver"], ["smg", 0.15, 0.3]],
};
const ringOf = (zone) => (zone < 3 ? "near" : [4, 5, 6, 11, 12].includes(zone) ? "far" : "middle");
// [[thing, how many, how much is left of it]]. make(k, part) is up to the caller: only he knows how things look in a box. not: what
// lies in this place already and is there only once, see haul.js: then he had something else.
export function bag(zone, dice = Math.random, not = []) {
  const may = (v) => !not.includes(v[0]), ring = ringOf(zone), list = { near: NEAR, middle: MIDDLE, far: FAR }[ring].filter((v) => may(v) && dice() < v[3]).slice(0, 8).map(([k, a, b]) => [k, a + Math.floor(dice() * (b - a + 1))]);
  const [k, from, to] = pick(PRIZE[ring].filter(may), dice);
  return [[k, 1, ...(from ? [from + dice() * (to - from)] : [])], ...list.filter((v) => v[0] !== k)];
}

// ---------- what the hand says ----------
export const SAYS = { hear: "Кто-то стучит", bar: "отрывайте доски ломом", latch: "снимите засов", none: "нужен лом", busy: { bar: "Отрываю доски", latch: "Снимаю засов" } };
// Once in his life: the first time he hears it. Then what he says when it was not a human being.
export const FIRST = "Стучат изнутри. Человек? Или уже нет?", OVER = ["Не человек. Уже нет.", "Опять они. А стучат как живые."], EMPTY = ["Не дождался. Вещи остались.", "Поздно. Никто уже не откроет."];
