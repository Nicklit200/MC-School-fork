// Packing before an outing, as in games about raids: on the left all he owns at home, everything or one kind of it by its tab, on the right his
// inventory. The same list stands beside the box of what he rides and beside himself when he opens his inventory at home: there his backpack
// lies on top of it and stays, only the shelves below it change with the tabs. First the rules without a screen, so that tests can cover
// them, then the window.
import { ITEMS, RAGS, WEARS } from "./data.js";
import { KIN, POCKETS, findTool, leftOf, packSize, pass, put, shift, slotCount, placeFor, slotOf, suits as lies, sumOf } from "./inventory.js";
import { HANDS, SHUT, fights, freeFor, inHands, kindOf, opened, refuses, relief } from "./inhand.js";
import { jammed, looks, ownOf, withOwn } from "./gunmods.js";
import { arrange, attempt, boxes, forgot, room, stow, used } from "./stock.js";
import { isGun, shots, sureOf } from "./guns.js";
import { cuts, powered } from "./power.js";
import { gradeOf } from "./rarity.js";
import { glyph } from "./icons.js";
import { play } from "./sound.js";
import { lineOf, share } from "./wear.js";

// ---------- what there is ----------
// The tabs, in the order in which he needs them, each with its sign. He seldom takes materials. Before them stands the one with everything.
export const CLASSES = { arms: ["Оружие", "gun"], cure: ["Лечение", "heart"], tools: ["Инструменты", "craft"], wear: ["Одежда и рюкзаки", "shirt"], food: ["Еда и вода", "food"], raw: ["Материалы", "logs"] };
// What cuts, digs or breaks something open. He takes it for a task, not for a fight.
export const TOOLS = [...new Set([...Object.values(KIN).flat(), "crowbar"])];
export const classOf = (k) => { const it = ITEMS[k]; return WEARS.includes(it.slot) ? "wear" : TOOLS.includes(k) || it.carry ? "tools" : it.slot ? "arms" : it.quick ? "cure" : it.food || it.water ? "food" : "raw"; };
const high = (k) => ITEMS[k].max || 1;
// The boxes of what he rides have the names of what they belong to.
const BOXES = { bike: "Багажник", moto: "Сумки", grom: "Багажник" }, isBox = (where) => where in BOXES;
// Where something of his lies: on the shelves, in such a box, in his backpack, on him.
export const listOf = (s, where) => (isBox(where) ? boxes(s)[where] : { chest: s.chest, bag: s.bag, gear: s.gear }[where]);
// How good something is in its place. A gun: the hits it is good for, a dozen of them is enough for a road. A blade that is
// about to break is no good any more, and what was made for fighting comes before a tool.
// Clothes hold off as much as ever until they are through, but of two of a kind the one in rags is the worse one.
export function worth(s, o) {
  const { k, w } = o, it = ITEMS[k], slot = slotOf(k);
  if (it.def) return it.def + 0.9 * Math.min(1, leftOf({ k, w }) / RAGS);
  if (slot === "gun") return Math.min(12, w) * sureOf(s, o);
  if (slot === "weapon") return it.dmg * Math.min(1, w / 8) * (TOOLS.includes(k) ? 0.5 : 1);
  return (slot === "back" ? it.cells : it.hp) || 0;
}
// With this nobody runs through the fog: it is for the crowd at his own fence. He sees it, but it stays at home.
export const isHeavy = (k) => !!ITEMS[k]?.heavy;
// Whatever is too heavy goes onto the shelves before he sets out, wherever he has it. Returns what it was.
export function lighten(s) {
  if (s.zone) return [];
  const out = [], look = (list, i) => { const o = list[i]; if (!o || !isHeavy(o.k)) return; list[i] = null; shelve(s, o); out.push(o.k); };
  for (const p of Object.keys(s.gear)) look(s.gear, p);
  s.bag.forEach((_, i) => look(s.bag, i));
  // Nor does it ride along in the box of his bicycle or in the boot of the car.
  for (const list of [s.truck, ...s.built.map((b) => b.store)]) if (Array.isArray(list)) list.forEach((_, i) => look(list, i));
  if (out.length) arrange(s);
  return out;
}
// Inside a tab: knife, guns, blades. Tools by what they are for. Then the best first.
const GROUP = ["knife", "gun", "weapon", "body", "head", "legs", "feet", "back"], ORDER = Object.keys(ITEMS);
function sorted(s, list) {
  const group = (k) => (isHeavy(k) ? 99 : TOOLS.includes(k) ? TOOLS.indexOf(k) : GROUP.indexOf(slotOf(k)) + 10), meal = (k) => (ITEMS[k].buff ? 1000 : 0) + (ITEMS[k].food || 0) * 2 + (ITEMS[k].water || 0);
  return list.sort((a, b) => group(a.k) - group(b.k) || worth(s, b) - worth(s, a) || meal(b.k) - meal(a.k) || ORDER.indexOf(a.k) - ORDER.indexOf(b.k) || (b.w || 0) - (a.w || 0));
}
// All of a kind that lies at home: on the shelves and in the boxes of everything he does not set out on, so that nothing
// of his lies where he does not see it. Piles of the same kind as one, single things one by one. on: whose box stands on the other side.
export function goods(s, cls, on = "") {
  const out = [];
  for (const where of ["chest", ...Object.keys(BOXES).filter((k) => k !== on)])
    listOf(s, where)?.forEach((o, i) => {
      if (!o || classOf(o.k) !== cls) return;
      const kind = (isBox(where) ? where + " " : "") + looks(o) + (high(o.k) > 1 ? "" : " " + o.w), twins = out.filter((v) => v.kind === kind);
      if (high(o.k) > 1 && twins.length) twins[0].n += o.n; else out.push({ id: kind + (high(o.k) > 1 ? "" : " #" + twins.length), kind, where, i, ...o });
    });
  return sorted(s, out);
}
// Could this lie in that place on him, on the way? Both his hands take anything that is of use there, and the third place as well when it is open.
export const fits = (s, slot, k) => !isHeavy(k) && lies(s, slot, k);
// The tools for his task that lie at home while he has nothing with him that does the same work.
export const needs = (s, tools = []) => (s.zone ? [] : forgot(s, tools).filter((k) => !findTool(s, k)));

// ---------- there and back ----------
// One tap takes so much of a pile, the next tap as much again.
const LOT = { bandage: 5, med: 2, kit: 1 };
export const lot = (k) => LOT[k] || (high(k) < 2 ? 1 : (ITEMS[k].food || ITEMS[k].water) && high(k) <= 10 ? 3 : 5);
// What is of use in the backpack as well: a spare gun, more to heal with, food, tools. Everything else he puts down goes home.
const spare = (k) => (kindOf(k) && kindOf(k) !== "weapon") || TOOLS.includes(k);
const same = (o, n) => withOwn({ k: o.k, n }, ownOf(o));
// Everything he carries into the first cells, for a smaller backpack or none.
function squeeze(s, limit) {
  for (let i = limit; i < s.bag.length; i++) { const o = s.bag[i]; s.bag[i] = null; if (o && put(s.bag, limit, o.k, o.n, ownOf(o))) return false; }
  return true;
}
// Home with it. On full shelves it lies on top: nothing is thrown away.
function shelve(s, o) { const rest = stow(s, o.k, o.n, ownOf(o)); if (rest) s.chest.push(same(o, rest)); }
// So much of it out of where it lies. heap: of a pile on the shelves from its end, out of as many places as it takes.
function out(from, i, n, heap) {
  const { k } = from[i];
  for (let j = heap ? from.length - 1 : i; j >= 0 && n; j--) if (from[j]?.k === k) { const m = Math.min(n, from[j].n); from[j] = m < from[j].n ? same(from[j], from[j].n - m) : null; n -= m; }
}
// Into this very cell if there is room in it, what is left wherever there is room. Returns how many found none, and notes the cells in to.
function into(list, limit, o, j, side, to) {
  const was = Array.from({ length: limit }, (_, i) => list[i]?.n || 0), cell = list[j];
  let left = o.n;
  if (j >= 0 && j < limit && (!cell || (high(o.k) > 1 && cell.k === o.k))) { const add = Math.min(left, high(o.k) - (cell?.n || 0)); if (add > 0) { list[j] = same(o, (cell?.n || 0) + add); left -= add; } }
  if (left) left = put(list, limit, o.k, left, ownOf(o));
  was.forEach((n, i) => (list[i]?.n || 0) > n && to.push([side, i]));
  return left;
}
// Where one tap puts it: what he wears in its own place, what he fights and heals himself with into a hand that is free. With both of them full it
// drives out something worse of its kind. Has he none of its kind at all a gun takes the place of the worse one of two blades, and both take
// that of what he does not fight with. A gun that has jammed is the first to go. Nothing: into the backpack.
function goes(s, o) {
  const { k } = o, kind = kindOf(k), better = (p) => { const q = s.gear[p]; return !q || (q.k === k && high(k) > 1 ? q.n < high(k) : worth(s, o) > worth(s, q)); };
  if (!kind) return slotOf(k) && better(slotOf(k)) ? slotOf(k) : "";
  if (["food", "tool"].includes(kind)) return "";
  const open = HANDS.filter((p) => opened(s, p)), free = relief(s, o) || freeFor(s, k);
  if (free || !fights(k)) return free;
  const of = (v) => open.filter((p) => kindOf(s.gear[p].k) === v).sort((a, b) => worth(s, s.gear[a]) - worth(s, s.gear[b])), same = of(kind), blades = of("weapon");
  return same.length ? same.find(better) || "" : kind === "gun" && blades.length > 1 ? blades[0] : open.reverse().find((p) => !fights(s.gear[p].k)) || "";
}
// Takes something along, from the shelves, out of a box or out of the backpack. to: the side and the very place he let go of it over, there it
// changes places with what lies there. stays: he is not about to leave, at home he may have the heaviest gun in his hands.
// Returns { k, n, to: [[side, place]], old }, or in one word why nothing happened.
export function grab(s, where, i, [side, spot] = [], stays = false) {
  const from = listOf(s, where), o = from?.[i];
  if (!o) return "gone";
  if (isHeavy(o.k) && !s.zone && !stays) return "heavy";
  const { k } = o, aimed = side === "gear" && HANDS.includes(spot), slot = aimed ? (lies(s, spot, k) ? spot : slotOf(k) === "knife" ? "knife" : "") : side === "bag" ? "" : goes(s, o) || (side === "gear" || where === "bag" ? placeFor(s, k) : "");
  if (aimed && !slot) return refuses(s, spot, k);
  const pile = high(k) > 1, own = where === "bag", heap = pile && !own && !isBox(where), old = s.gear[slot], hand = !!slot;
  let got = "full";
  attempt(s, () => {
    // Out of its place first: of a pile on the shelves one portion.
    const want = heap ? Math.min(lot(k), sumOf(from, k)) : o.n, to = [];
    let left = want, off = null;
    out(from, +i, want, heap);
    // With a smaller backpack everything has to fit into that one.
    if (hand && slot === "back" && old && !squeeze(s, POCKETS + packSize(s, o))) { got = "tight"; return false; }
    if (hand) {
      const more = pile && old?.k === k, add = Math.min(left, high(k) - (more ? old.n : 0));
      s.gear[slot] = more ? same(old, old.n + add) : same(o, add);
      left -= add;
      if (add) to.push(["gear", slot]);
      if (!more) off = old;
    }
    if (left) left = into(s.bag, slotCount(s), same(o, left), side === "bag" ? +spot : -1, "bag", to);
    if (left === want) return false;
    // What found no room stays where it was.
    if (left) put(from, from.length, k, left);
    // What came out of his hands: where the other thing was if he has said so himself, else into the backpack if it is of use there, otherwise home. A gun that has
    // jammed is of none on the way.
    let home = 0;
    if (off && aimed && (own || isBox(where)) && !from[i] && (s.zone || !jammed(off))) from[i] = off;
    else if (off) { home = (spare(off.k) && !jammed(off) && !(aimed && where === "chest")) || s.zone ? put(s.bag, slotCount(s), off.k, off.n, ownOf(off)) : off.n; if (home) { if (s.zone) return false; shelve(s, same(off, home)); } }
    if (!s.zone) arrange(s);
    got = { k, n: want - left, to, ...(off ? { old: { k: off.k, n: off.n, home: home > 0 } } : {}) };
    return true;
  });
  return got;
}
// Puts something back from him, out of the backpack or out of a box to its place at home. Far from home, or over a cell of the
// backpack (j), what he takes off or out of a box goes in there. Returns the same as above.
export function giveBack(s, side, spot, j) {
  const from = listOf(s, side), o = from?.[spot], inside = side !== "bag" && (s.zone > 0 || j !== undefined);
  let got = inside ? "full" : "shelf";
  if (!o) return "gone";
  attempt(s, () => {
    from[spot] = null;
    // Without the backpack only his pockets are left.
    if (side === "gear" && spot === "back" && !squeeze(s, POCKETS)) { got = "back"; return false; }
    const to = inside ? [] : [["home"]];
    // What he takes off needs a cell of its own, what comes out of a box lies down beside its kind.
    const at = side !== "gear" ? +j : s.bag[+j] || !(j >= 0) ? s.bag.findIndex((v, i) => !v && i < slotCount(s)) : +j;
    const rest = !inside ? stow(s, o.k, o.n, ownOf(o)) : side === "gear" && at < 0 ? o.n : into(s.bag, slotCount(s), o, at, "bag", to);
    if (rest === o.n) return false;
    if (rest) from[spot] = same(o, rest);
    if (!s.zone) arrange(s);
    got = { k: o.k, n: o.n - rest, to };
    return true;
  });
  return got;
}
// Puts something into the box of what he rides: from the shelves one portion, from him and out of his backpack all of it. j: the cell he let
// go of it over. Returns the same as above.
export function stash(s, where, i, box, j = -1) {
  const from = listOf(s, where), to = listOf(s, box), o = from?.[i];
  if (!o || !to) return "gone";
  if (isHeavy(o.k)) return "heavy";
  let got = "full";
  attempt(s, () => {
    const heap = high(o.k) > 1 && where === "chest", want = heap ? Math.min(lot(o.k), sumOf(from, o.k)) : o.n, cells = [];
    if (where === "gear") from[i] = null; else out(from, +i, want, heap);
    if (where === "gear" && i === "back" && !squeeze(s, POCKETS)) { got = "back"; return false; }
    const left = into(to, to.length, same(o, want), +j, box, cells);
    if (left === want) return false;
    if (left) { if (where === "gear") from[i] = same(o, left); else put(from, from.length, o.k, left, ownOf(o)); }
    if (!s.zone) arrange(s);
    got = { k: o.k, n: want - left, to: cells };
    return true;
  });
  return got;
}

// ---------- the window ----------
// Why something stays where it is, in two words. What his hands do not take says so itself, see inhand.js.
const WHY = { heavy: "Слишком тяжёлый", full: "Места нет", tight: "Не поместится", back: "Сначала освободите рюкзак", shelf: "Склад полон" };
// The pale signs of the places on him, and how they stand in the inventory: what is in his hands and beside them, at his belt, and what he wears.
export const PALE = { weapon: "hand", gun: "hand", quick: "pouch", knife: "knife", back: "pack", head: "hair", body: "shield", legs: "craft", feet: "sneak" };
const HELD = [...HANDS, "knife"], WORN = ["head", "body", "legs", "feet", "back"];
// Has he still to learn this one? Then a small lock lies on it.
export const shut = (s, p) => !opened(s, p) && !s.gear[p];
// The tab with everything.
const ALL = "all";
// He has packed before: nobody has to tell him how. The same for his inventory at home.
const KNOWN = "hint:pack";
export const HOUSE = "hint:house";
// What it gets from panel.js: art draws, tracked wraps whatever moves his things, render draws the window anew. trip: the way he has chosen
// on the map, { road, on }: a road that is not free, or nothing, and what he sets out on. hero draws him with what he wears, chosen: what he has
// touched last in his inventory at home, eat: into his mouth or onto his wounds with it, if it is good for that, wish: he has touched the place he has
// still to learn.
export function createPack({ g, s, root, art, tracked, render, trip, hero, chosen, eat, wish }) {
  // cls: the tab he has open. box: whose box it is, as long as that is what he looks into. glow: an empty place he has touched. said: a name
  // or two words. seen: where everything lies on the left: what has gone leaves a hole, so that nothing moves under a quick finger. rolled:
  // how far the right side is rolled down, anew: another tab begins at its top.
  // house: this is his inventory at home, he goes nowhere.
  let cls = ALL, anew = false, box = "", glow = "", said = "", moved = [], fresh = [], last = null, seen = {}, rolled = 0, slid = 0, house = false;
  // Whose box stands on the right.
  const on = () => (house ? "" : box || trip().on || ""), mine = (side) => (box ? side === box : side === "gear" || side === "bag" || (side === on() && isBox(side)));
  const label = (o) => ITEMS[o.k].name + (o.n > 1 ? ", " + o.n : "") + (jammed(o) ? ", заклинило" : isGun(o.k) ? ", " + shots(o.w) : powered(o.k) ? ", " + cuts(o.w) : ITEMS[o.k].wear ? ", цело на " + share(o) + "%" : "");
  // A cell as it is everywhere. more: what else is to be seen of it, pale: what stands in an empty one, u: a small sign in its corner.
  const cell = (ref, o, { more = "", pale = "", u = "" } = {}) => '<button class="cell' + (o ? "" : " none") + (house && chosen()?.join(":") === ref ? " chosen" : "") + more + (fresh.includes(ref) ? " pop" : "") + '" data-slot="' + ref + '" aria-label="' + (o ? label(o) : "Пусто") + '">' + (o ? art(looks(o)) + (high(o.k) > 1 || o.n > 1 ? "<b>" + o.n + "</b>" : "") + lineOf(o) + (u && "<u>" + u + "</u>") : pale && '<span class="ghost">' + glyph(pale) + "</span>") + "</button>";

  // ---------- on the left ----------
  const sign = (c, name, icon, off, task) => '<button data-op="kit:class:' + c + '" aria-label="' + name + '" aria-pressed="' + (c === cls) + '"' + (c === cls ? ' class="on"' : "") + (off ? " disabled" : "") + ">" + glyph(icon) + (task ? '<i class="task"></i>' : "") + "</button>";
  const part = (name, cells, drop = "") => '<div class="sect"' + (drop && ' data-drop="' + drop + '"') + "><h3>" + name + '</h3><div class="cells">' + cells + "</div></div>";
  // At home the heaviest gun has its place on him as well.
  const suits = (p, k) => fits(s, p, k) || (house && isHeavy(k) && lies(s, p, k));
  // What the open tab shows, everything or one kind.
  const listing = (c = cls) => (c === ALL ? Object.keys(CLASSES) : [c]).flatMap((v) => goods(s, v, on()));
  function home() {
    const tools = needs(s, g.tools?.()), signs = { bike: glyph("bike"), moto: glyph("moto"), grom: glyph("car") }, tabs = Object.entries(CLASSES).map(([c, [name, icon]]) => { const list = goods(s, c, on()); return { c, name, icon, off: !list.length && c !== cls, task: list.some((o) => tools.includes(o.k)) }; });
    const list = listing(), ids = (seen[cls] ||= []);
    for (const { id } of list) if (!ids.includes(id)) ids.push(id);
    const cells = ids.map((id) => list.find((o) => o.id === id)).map((o) => (o ? cell(o.where + ":" + o.i, o, { more: " ware" + (isHeavy(o.k) && !house ? " heavy" : glow && suits(glow, o.k) ? " fits" : tools.includes(o.k) ? " task" : ""), u: isHeavy(o.k) && !house ? glyph("lock") : signs[o.where] || "" }) : '<i class="cell ware"></i>')).join("");
    return '<section class="hoard' + (box || house ? " both" : "") + '" data-drop="home"><nav class="classes">' + sign(ALL, "Все", "all") + tabs.map((v) => sign(v.c, v.name, v.icon, v.off, v.task)).join("") + '</nav><div class="goods">' + (box || house ? pack() : "") + '<div class="bin">' +
      part(box || house ? "Склад" + (cls === ALL ? "" : " <small>" + CLASSES[cls][0] + "</small>") + full() : cls === ALL ? "Все" : CLASSES[cls][0], cells || '<p class="bare">Пусто</p>') + "</div>" + (house || s.count[KNOWN] || s.trips > 0 ? "" : '<p class="note">Коснитесь вещи, чтобы взять её с собой</p>') + "</div></section>";
  }
  // His own backpack over the shelves: it stays as it is, whatever tab he opens. Two rows at least, more than three of them roll. What a better
  // backpack would give him fills up the last one, pale and shut.
  const ROW = 8;
  function pack() {
    const n = slotCount(s), rows = Math.min(3, Math.max(2, Math.ceil(n / ROW)));
    return '<div class="sect own" style="--rows:' + rows + '" data-drop="bag"><h3>' + (s.gear.back ? "Рюкзак" : "Карманы") + (house ? "<span>" + said + "</span>" : "") + '</h3><div class="cells">' + s.bag.slice(0, n).map((o, i) => cell("bag:" + i, o, { more: house && o && glow && suits(glow, o.k) ? " fits" : "" })).join("") +
      '<button class="cell locked" data-op="bigger" aria-label="Нужен рюкзак больше"></button>'.repeat(Math.max(0, rows * ROW - n)) + "</div></div>";
  }
  // How much lies on the shelves, and how much finds room there.
  const full = () => { const all = room(s), n = used(s); return '<span class="' + (n >= all ? "full" : all - n <= Math.max(2, all / 10) ? "tight" : "") + '">' + n + " / " + all + "</span>"; };

  // ---------- on the right ----------
  const shelf = (name, cells, more = "", drop = "") => '<div class="shelf' + more + '"' + (drop && ' data-drop="' + drop + '"') + ">" + (name && "<label>" + name + "</label>") + '<div class="cells">' + cells + "</div></div>";
  const places = (list) => list.map((p) => cell("gear:" + p, s.gear[p], { pale: shut(s, p) ? "lock" : PALE[p], more: " at-" + p + (shut(s, p) ? " shut" : "") + (glow === p ? " chosen" : "") })).join("");
  function self() {
    const { road } = trip(), by = on(), list = by && listOf(s, by);
    return '<section class="mine huge kit" data-drop="bag"><header>' + glyph("pack") + "<h2>Инвентарь</h2><span>" + said + '</span></header><div class="bags">' + shelf("", places(HELD), " hands") + shelf("", places(WORN)) +
      shelf(s.gear.back ? "Рюкзак" : "Карманы", s.bag.slice(0, slotCount(s)).map((o, i) => cell("bag:" + i, o)).join("")) + (list ? shelf(BOXES[by], list.map((o, i) => cell(by + ":" + i, o)).join(""), " box", by) : "") +
      '</div><footer><button data-op="depart" class="gold wide">' + (by ? "Ехать" : road ? "Бежать" : "В путь") + "</button></footer></section>";
  }
  function trunk() {
    const list = listOf(s, box) || [];
    return '<section class="store' + (list.length > 15 ? " deep" : "") + '" data-drop="' + box + '"><header>' + art(box === "grom" ? "grom" : box) + "<h2>" + BOXES[box] + "</h2><span>" + (said || list.filter(Boolean).length + " / " + list.length) + '</span></header><div class="bin"><div class="cells">' + list.map((o, i) => cell(box + ":" + i, o)).join("") + "</div></div></section>";
  }

  // ---------- what a finger does ----------
  const at = (ref) => root.querySelector('[data-slot="' + ref + '"]'), spot = (ref) => at(ref)?.getBoundingClientRect();
  // A whole line takes the place of the name of the window, so that nothing beside it moves.
  const no = (why) => { said = '<b class="no' + (why.length > 24 ? " long" : "") + '">' + why + "</b>"; play("full"); };
  // One thing has gone from here to there: its name for a moment, its sound, and it flies. Or nothing has happened, and why.
  function act(ref, fn) {
    const from = spot(ref), [side0, i0] = ref.split(":"), o = !mine(side0) && listOf(s, side0)?.[i0], own = o && listing().find((v) => v.where === side0 && v.i === +i0), got = tracked(fn);
    glow = "";
    if (typeof got === "string") { const why = WHY[got] || (got.includes(" ") ? got : ""); if (why) no(why); return false; }
    const [side] = got.to[0];
    said = '<b class="named ' + gradeOf(got.k) + '">' + ITEMS[got.k].name + (got.n > 1 ? ", " + got.n : "") + "</b>";
    s.count[KNOWN] = 1;
    // Of several that are quite the same the one he has touched is gone, and not the last of them.
    if (own && high(o.k) < 2) { const ids = seen[cls] || [], left = listing(), a = ids.indexOf(own.id), b = ids.findLastIndex((id) => id.startsWith(own.kind + " #") && !left.some((v) => v.id === id)); if (a >= 0 && b >= 0) [ids[a], ids[b]] = [ids[b], ids[a]]; }
    play(side === "home" ? "drop" : side === "gear" ? "equip" : "pick");
    for (const [v, i] of got.to) moved.push({ k: got.k, from, to: v === "home" ? null : v + ":" + i });
    return true;
  }
  // Why something does not go there on him, as one line: what his hands do not take, and before an outing also what is too heavy for the way.
  const why = (p, k) => (isHeavy(k) && !house && !s.zone ? WHY.heavy : refuses(s, p, k));
  // What is still locked says what opens it.
  const locked = (p) => { if (!shut(s, p)) return false; glow = ""; wish(); no(SHUT); return true; };
  // An empty place on him has been touched: the tab opens in which such things lie, and what fits there glows.
  function show(p) {
    if (locked(p)) return;
    const list = Object.keys(CLASSES), c = (p === "quick" ? ["cure", ...list] : list).find((v) => goods(s, v, on()).some((o) => suits(p, o.k))), own = house && s.bag.some((o) => o && suits(p, o.k));
    glow = glow === p || !(c || own) ? "" : p;
    play(c || own ? "click" : "full");
    if (glow && c) turn(c);
  }
  // What he has on him goes home with a tap, and with full shelves into his backpack: it is off him in any case.
  const off = (side, i) => { const got = giveBack(s, side, side === "gear" ? i : +i); return got === "shelf" && side === "gear" ? giveBack(s, side, i, -1) : got; };
  // In his inventory at home the first tap shows what it is, and a second one on the same thing carries it over.
  function look(side, i, k) {
    if (!k) { chosen(null); if (side === "gear") show(i); else glow = ""; }
    // The empty place he has touched before gets it at once.
    else if (glow && side !== "gear" && suits(glow, k)) { const p = glow; chosen(null); act(side + ":" + i, () => grab(s, side, +i, ["gear", p], true)); }
    else if (chosen()?.join(":") === side + ":" + i) carry();
    else { glow = ""; chosen([side, i]); play("click"); }
  }
  // What he has chosen goes to the other side: from the shelves to him, from him onto the shelves, and into an empty place on him before that,
  // a second weapon into the hand that is still free.
  // Of a pile on the shelves one portion, and the next one may follow at once.
  function carry() {
    const [side, i] = chosen() || [], o = side && listOf(s, side)?.[i], id = side + ":" + i;
    if (!o) return;
    const pile = !mine(side) && high(o.k) > 1 && listing().find((v) => v.where === side && v.i === +i), p = slotOf(o.k), free = side !== "bag" || !p ? "" : kindOf(o.k) ? relief(s, o) || freeFor(s, o.k) : !s.gear[p] ? p : "";
    chosen(null);
    if (mine(side)) act(id, () => (free ? grab(s, side, +i, ["gear", free], true) : off(side, i)));
    else act(id, () => grab(s, side, +i, [], true));
    const more = pile && listing().find((v) => v.id === pile.id);
    if (more) chosen([more.where, more.i]);
    s.count[HOUSE] = 1;
  }
  // One tap does it. ref: what is under the finger, [side, place].
  function tap(ref) {
    const [side, i] = ref, id = ref.join(":"), now = performance.now(), { k } = listOf(s, side)?.[i] || {};
    // Two quick taps on the same spot are meant for one thing: what lies there instead of it by now stays.
    if (last && last.id === id && now - last.at < 380 && last.k !== k) return;
    last = { id, at: now, k };
    said = "";
    if (house) { look(side, i, k); return render(); }
    if (!k) { if (side === "gear" && (!s.zone || shut(s, i))) show(i); else glow = ""; }
    else if (box) act(id, () => (side === box ? giveBack(s, side, +i) : stash(s, side, +i, box)));
    // Far from home one tap puts it on or takes it off.
    else if (s.zone && side === "bag") { if (slotOf(k)) act(id, () => grab(s, side, +i)); else said = '<b class="named ' + gradeOf(k) + '">' + ITEMS[k].name + "</b>"; }
    else if (mine(side)) act(id, () => off(side, i));
    else {
      // What fits into the empty place he has touched before goes there. Without room in the backpack it goes into the box.
      const to = glow && fits(s, glow, k) ? ["gear", glow] : [], by = on();
      act(id, () => { const got = grab(s, side, +i, to); return got === "full" && by ? stash(s, side, +i, by) : got; });
    }
    render();
  }
  // Something is dragged from a to b. It need not be a cell: somewhere on the other side is enough.
  function move(a, b) {
    const [side, i] = a, [to, j] = b, id = a.join(":"), o = listOf(s, side)?.[i], n = side === "gear" ? i : +i;
    if (!o || id === b.join(":")) return;
    last = null;
    said = "";
    if (house) { chosen(null); s.count[HOUSE] = 1; }
    if (to === "gear") {
      // Over one of his hands it lies there, and with a word why not if it does not. Anywhere else over him it goes where it belongs.
      const hand = HANDS.includes(j), place = hand ? j : slotOf(o.k);
      if (side === "gear") { if (j && shut(s, j)) locked(j); else if (j && tracked(() => pass(s, i, j))) play("equip"); } else if (hand || (place && (j === undefined || j === place))) act(id, () => grab(s, side, n, hand ? ["gear", j] : ["gear"], house)); else if (!(house && j === undefined && eat(a))) play("full");
    } else if (to === "bag") {
      if (side === "bag") { if (j !== undefined && tracked(() => shift(s.bag, n, s.bag, +j))) play("drop"); }
      else if (mine(side)) act(id, () => giveBack(s, side, n, j === undefined ? -1 : +j)); else act(id, () => grab(s, side, n, j === undefined ? (box || house ? ["bag"] : []) : ["bag", +j], house));
    } else if (isBox(to) && mine(to)) {
      const list = listOf(s, to);
      if (side !== to) act(id, () => stash(s, side, n, to, j === undefined ? -1 : +j)); else if (j !== undefined && tracked(() => shift(list, n, list, +j))) play("drop");
    } else if (mine(side) || (box && side === "bag")) act(id, () => giveBack(s, side, n));
  }
  function turn(c) { anew ||= c !== cls; cls = c; seen[c] = null; }
  function run(what, a) {
    last = null;
    if (what === "carry") { said = ""; carry(); return render(); }
    if (what !== "class") return;
    // An empty place he has touched still waits for something: it may lie under another tab.
    turn(a);
    said = "";
    play("click");
    render();
  }
  // Something hangs on his finger near the end of a list: the list rolls on under it. Without x it has gone.
  let rolls = 0;
  function hover(x, y) {
    cancelAnimationFrame(rolls);
    rolls = 0;
    if (x === undefined) return;
    const list = [...root.querySelectorAll(".bin, .bags, .own .cells")].find((e) => { const r = e.getBoundingClientRect(); return x > r.left && x < r.right && y > r.top - 30 && y < r.bottom + 60; }), r = list?.getBoundingClientRect(), v = !r ? 0 : y > r.bottom - 34 ? 5 : y < r.top + 26 ? -5 : 0;
    if (v) rolls = requestAnimationFrame(function on() { list.scrollTop += v; rolls = requestAnimationFrame(on); });
  }

  // ---------- after the window has been drawn ----------
  const still = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
  function after() {
    const bin = root.querySelector(".goods .bin"), bags = root.querySelector(".kit .bags"), own = root.querySelector(".own .cells"), list = moved;
    moved = [];
    fresh = [];
    if (bags && rolled) bags.scrollTop = rolled;
    if (bin && anew) bin.scrollTop = 0;
    if (own && slid) own.scrollTop = slid;
    anew = false;
    // Where there is nothing to roll a finger carries the thing away in every direction, up and down as well.
    for (const e of [bin, own]) e?.classList.toggle("still", e.scrollHeight <= e.clientHeight + 3);
    if (!list.length || still()) return;
    const seenIn = (e) => { const r = e?.getBoundingClientRect(), b = e?.closest(".bin, .bags, .own .cells")?.getBoundingClientRect(); return r && (!b || (r.bottom > b.top + 8 && r.top < b.bottom - 8)) ? r : null; };
    // What has moved flies to its new place, which jumps when it arrives. What lies out of sight flies to the tab of its kind.
    list.forEach(({ k, from, to }, i) => {
      const goal = seenIn(to ? at(to) : root.querySelector('.ware[aria-label^="' + ITEMS[k].name + '"]')) || root.querySelector(to ? ".kit footer" : '[data-op="kit:class:' + classOf(k) + '"]')?.getBoundingClientRect(), el = document.createElement("div");
      if (!from || !goal || !el.animate) return;
      const way = (r, size) => "translate(" + (r.left + r.width / 2) + "px," + (r.top + r.height / 2) + "px) translate(-50%,-50%) scale(" + size + ")";
      el.className = "drag fly";
      el.innerHTML = art(k);
      document.body.append(el);
      el.animate([{ transform: way(from, 1) }, { transform: way(goal, 0.7), opacity: 0.7 }], { duration: 240, delay: i * 45, easing: "cubic-bezier(0.3, 0, 0.3, 1)", fill: "backwards" }).onfinish = () => el.remove();
    });
  }
  // A new look into it. k: the box of this one, or nothing for an outing: then what is too heavy to come along goes onto the shelves. home: he
  // has only opened his inventory there.
  let heavy = null;
  function begin(k = "", home = false) {
    box = k; house = home; cls = ALL; anew = true; glow = said = ""; last = null; moved = []; seen = {}; rolled = slid = 0; heavy = null;
    if (k || house) return;
    heavy = inHands(s).find((o) => isHeavy(o.k)) || null;
    const left = tracked(() => lighten(s));
    if (left?.length) said = '<b class="no">' + ITEMS[left[0]].name + " остаётся дома</b>";
  }
  // He goes back and stays at home: what was too heavy to come along is in his hands again, for the dead may be near.
  function undo() {
    const i = heavy && !s.zone ? s.chest.findIndex((o) => o?.k === heavy.k && o.w === heavy.w && looks(o) === looks(heavy)) : -1, to = i < 0 ? "" : freeFor(s, heavy.k);
    heavy = null;
    if (to) tracked(() => { s.gear[to] = s.chest[i]; s.chest[i] = null; arrange(s); });
  }
  function view() {
    fresh = moved.map((v) => v.to).filter(Boolean);
    rolled = root.querySelector(".kit .bags")?.scrollTop || 0;
    slid = root.querySelector(".own .cells")?.scrollTop || 0;
    if (house) return home() + hero(glow);
    // Far from home there is nothing to choose from: he sees himself, and what he carries.
    return box ? home() + trunk() : (s.zone ? '<section class="hero"><div class="figure"></div></section>' : home()) + self();
  }
  // word: what there is to say about his things, for a moment.
  return { begin, undo, tap, move, run, hover, why, after, view, say(word) { said = word; } };
}
