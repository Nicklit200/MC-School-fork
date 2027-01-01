// Packing before an outing, as in games about raids: on the left all he owns at home by its use, on the right he himself.
// First the rules without a screen, so that tests can cover them, then the window.
import { BUFFS, BUILDS, ITEMS, RAGS, RECIPES, WEARS, ZONES } from "./data.js";
import { KIN, POCKETS, buffed, cureOf, findTool, guard, isCure, lasts, leftOf, maxHp, missing, packSize, pass, put, remedy as healer, shift, slotCount, slotOf, sumOf } from "./inventory.js";
import { arrange, attempt, carry, forgot, stow, wider } from "./stock.js";
import { isGun, num, shots, sureOf } from "./guns.js";
import { cuts, might, powered } from "./power.js";
import { bike, lineOf, moto, rides } from "./cycle.js";
import { GOOD, OBJECT, armed } from "./vault.js";
import { cleared } from "./roads.js";
import { bar as strip, how } from "./clearing.js";
import { glyph } from "./icons.js";
import { play } from "./sound.js";
import { lineOf as wearLine, share } from "./wear.js";

// ---------- what there is ----------
// The big buttons, in the order in which he needs them: the name, its glyph, a short name. He seldom takes materials.
export const CLASSES = { arms: ["Оружие", "gun"], cure: ["Лечение", "heart"], tools: ["Инструменты", "craft", "Инструмент"], wear: ["Броня и рюкзаки", "shirt", "Броня"], food: ["Еда и вода", "food", "Еда"], raw: ["Материалы", "logs"] };
// What cuts, digs or breaks something open. He takes it for a task, not for a fight.
export const TOOLS = [...new Set([...Object.values(KIN).flat(), "crowbar"])];
export const classOf = (k) => { const it = ITEMS[k]; return WEARS.includes(it.slot) ? "wear" : TOOLS.includes(k) || it.carry ? "tools" : it.slot ? "arms" : it.quick ? "cure" : it.food || it.water ? "food" : "raw"; };
// The places on him, the four big ones first. The knife leads: it is only for the way.
export const PLACES = ["knife", "gun", "quick", "weapon", "head", "body", "legs", "feet", "back"];
const high = (k) => ITEMS[k].max || 1, HOME = { chest: (s) => s.chest, closet: (s) => s.closet, mine: (s) => s.bag, bag: (s) => s.bag };
// How good something is in its place. A gun: the hits it is good for, a dozen of them is enough for a road. A blade that is
// about to break is no good any more, and what was made for fighting comes before a tool.
// Clothes hold off as much as ever until they are through, but of two of a kind the one in rags is the worse one.
export function worth(s, { k, w }) {
  const it = ITEMS[k], slot = slotOf(k);
  if (it.def) return it.def + 0.9 * Math.min(1, leftOf({ k, w }) / RAGS);
  if (slot === "gun") return Math.min(12, w) * sureOf(s, k);
  if (slot === "weapon") return it.dmg * Math.min(1, w / 8) * (TOOLS.includes(k) ? 0.5 : 1);
  return (slot === "back" ? it.cells : it.hp) || 0;
}
// With this nobody runs through the fog: it is for the horde before his own fence. On the page he sees it, but it stays at home.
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
// Inside a class: knife, guns, blades. Tools by what they are for. Then the best first.
const GROUP = ["knife", "gun", "weapon", "body", "head", "legs", "feet", "back"], ORDER = Object.keys(ITEMS);
function sorted(s, list, fit) {
  const group = (k) => (isHeavy(k) ? 99 : fit === "quick" ? ["cure", "arms", "tools", "food"].indexOf(classOf(k)) : fit ? 0 : TOOLS.includes(k) ? TOOLS.indexOf(k) : GROUP.indexOf(slotOf(k)) + 10), meal = (k) => (ITEMS[k].buff ? 1000 : 0) + (ITEMS[k].food || 0) * 2 + (ITEMS[k].water || 0);
  return list.sort((a, b) => group(a.k) - group(b.k) || worth(s, b) - worth(s, a) || meal(b.k) - meal(a.k) || ORDER.indexOf(a.k) - ORDER.indexOf(b.k) || (b.w || 0) - (a.w || 0));
}
// His second hand takes anything. To choose from he sees what is of use in it on the way.
const goesInto = (fit, k) => slotOf(k) === fit || (fit === "quick" && slotOf(k) !== "knife" && ["arms", "tools", "food"].includes(classOf(k)));
// All of a class that lies on the shelves and hangs in the wardrobe: piles of the same kind as one, single things one by
// one. fit: only what belongs into this place, and then what he carries in the backpack as well.
export function goods(s, cls, fit = null) {
  const out = [];
  for (const where of fit ? (s.zone ? ["mine"] : ["mine", "chest", "closet"]) : ["chest", "closet"])
    HOME[where](s).forEach((o, i) => {
      if (!o || (fit ? !goesInto(fit, o.k) || isHeavy(o.k) : classOf(o.k) !== cls)) return;
      const id = (where === "mine" ? "mine " : "") + o.k + (high(o.k) > 1 ? "" : " " + o.w), twin = out.find((v) => v.id === id);
      if (twin) twin.n += o.n; else out.push({ id, where, i, ...o });
    });
  return sorted(s, out, fit);
}
export const best = (s, slot) => goods(s, null, slot)[0] || null;
// What an empty place could take. Clothes may also be better than those he has on, his hands choose for themselves.
export const offer = (s, slot) => { const f = slot === "quick" ? goods(s, null, slot).find(isCure) : best(s, slot), old = s.gear[slot]; return f && (!old || (WEARS.includes(slot) && worth(s, f) > worth(s, old))) ? f : null; };
// The tools for his task that lie at home while he has nothing with him that does the same work.
export const needs = (s, tools = []) => (s.zone ? [] : forgot(s, tools).filter((k) => !findTool(s, k)));

// ---------- there and back ----------
// One tap takes so much of a pile, the next tap as much again.
const LOT = { bandage: 5, med: 2, kit: 1 };
export const lot = (k) => LOT[k] || (high(k) < 2 ? 1 : (ITEMS[k].food || ITEMS[k].water) && high(k) <= 10 ? 3 : 5);
// What is of use in the backpack as well: a spare gun, more to heal with, tools. Everything else he puts down goes home.
const spare = (k) => ["gun", "quick"].includes(slotOf(k)) || TOOLS.includes(k);
const same = (o, n) => ({ k: o.k, n, ...(o.w === undefined ? {} : { w: o.w }) });
// Everything he carries into the first cells, for a smaller backpack or none.
function squeeze(s, limit) {
  for (let i = limit; i < s.bag.length; i++) { const o = s.bag[i]; s.bag[i] = null; if (o && put(s.bag, limit, o.k, o.n, o.w)) return false; }
  return true;
}
// Home with it. On full shelves it lies on top: nothing is thrown away.
function shelve(s, o) { const rest = stow(s, o.k, o.n, o.w); if (rest) s.chest.push(same(o, rest)); }
// Takes something along, from the shelves, from the wardrobe or out of the backpack ("mine"). It goes into its place when
// that is empty or holds something worse, otherwise into the backpack. to: the side and the very place he let go of it over.
// Returns { k, n, to: [[side, place]], old }, or in one word why nothing happened.
export function grab(s, where, i, [side, spot] = []) {
  const from = HOME[where](s), o = from[i];
  if (!o) return "gone";
  if (isHeavy(o.k) && !s.zone) return "heavy";
  const { k } = o, slot = side === "gear" && spot === "quick" ? spot : slotOf(k), pile = high(k) > 1, own = where === "mine", old = s.gear[slot];
  const hand = !!slot && (side === "gear" || own || (side !== "bag" && (!old || (pile && old.k === k ? old.n < high(k) : worth(s, o) > worth(s, old)))));
  let got = "full";
  attempt(s, () => {
    // Out of its place first: of a pile one portion, from as many cells as it takes.
    const want = pile && !own ? Math.min(lot(k), sumOf(from, k)) : o.n, to = [];
    let left = want, out = null;
    for (let j = own || !pile ? i : from.length - 1, m = want; j >= 0 && m; j--) if (from[j]?.k === k) { const n = Math.min(m, from[j].n); from[j] = n < from[j].n ? same(from[j], from[j].n - n) : null; m -= n; }
    // With a smaller backpack everything has to fit into that one.
    if (hand && slot === "back" && old && !squeeze(s, POCKETS + packSize(s, o))) { got = "tight"; return false; }
    if (hand) {
      const more = pile && old?.k === k, add = Math.min(left, high(k) - (more ? old.n : 0));
      s.gear[slot] = more ? same(old, old.n + add) : same(o, add);
      left -= add;
      if (add) to.push(["gear", slot]);
      if (!more) out = old;
    }
    if (left) {
      const was = s.bag.map((v) => v?.n || 0), free = slotCount(s), cell = s.bag[spot];
      // Into the very cell he chose, if there is room in it.
      if (side === "bag" && spot < free && (!cell || (pile && cell.k === k))) { const add = Math.min(left, high(k) - (cell?.n || 0)); if (add) { s.bag[spot] = same(o, (cell?.n || 0) + add); left -= add; } }
      if (left) left = put(s.bag, free, k, left, o.w);
      s.bag.forEach((v, j) => (v?.n || 0) > was[j] && to.push(["bag", j]));
    }
    if (left === want) return false;
    // What found no room stays where it was.
    if (left) put(from, from.length, k, left);
    // What came out of his hands: into the backpack if it is of use there, otherwise home.
    let home = 0;
    if (out) { home = spare(out.k) || s.zone ? put(s.bag, slotCount(s), out.k, out.n, out.w) : out.n; if (home) { if (s.zone) return false; shelve(s, same(out, home)); } }
    if (!s.zone) arrange(s);
    got = { k, n: want - left, to, ...(out ? { old: { k: out.k, n: out.n, home: home > 0 } } : {}) };
    return true;
  });
  return got;
}
// Puts something back from him or out of the backpack to its place at home. Far from home, or over a cell of the backpack
// (j), what he takes off goes in there. Returns the same as above.
export function giveBack(s, side, spot, j) {
  const o = (side === "gear" ? s.gear : s.bag)[spot], inside = side === "gear" && (s.zone > 0 || j !== undefined);
  let got = inside ? "full" : "shelf";
  if (!o) return "gone";
  attempt(s, () => {
    (side === "gear" ? s.gear : s.bag)[spot] = null;
    // Without the backpack only his pockets are left.
    if (spot === "back" && !squeeze(s, POCKETS)) { got = "back"; return false; }
    let rest = 0, to = [["home"]];
    if (inside) {
      const free = slotCount(s), at = j < free && !s.bag[j] ? +j : s.bag.findIndex((v, i) => !v && i < free);
      if (at < 0) return false;
      s.bag[at] = o;
      to = [["bag", at]];
    } else {
      rest = stow(s, o.k, o.n, o.w);
      if (rest === o.n) return false;
      if (rest) (side === "gear" ? s.gear : s.bag)[spot] = same(o, rest);
      arrange(s);
    }
    got = { k: o.k, n: o.n - rest, to };
    return true;
  });
  return got;
}
// Fills every empty place with the best there is. Returns what it took.
export const takeBest = (s) => PLACES.flatMap((slot) => { const f = offer(s, slot), got = f && grab(s, f.where, f.i, ["gear", slot]); return got?.k ? [got] : []; });

// ---------- the words ----------
const cap = (t) => t[0].toUpperCase() + t.slice(1), small = (k) => ITEMS[k].name.toLowerCase();
// Where a thing is when it is in its place.
const WORN = { knife: "на поясе", gun: "в руках", quick: "во второй руке", weapon: "в руке", head: "на голове", body: "на вас", legs: "на вас", feet: "на ногах", back: "за спиной" };
// Above the list when it shows only what fits, and what helps when there is nothing.
const FIT = {
  knife: ["Нож", "Нож делают руками: известняк, бревно и ткань."], gun: ["Огнестрел", "Самопал собирают руками, остальное на оружейном верстаке."], quick: ["Вторая рука", "Сюда ляжет что угодно: бинт, топор, пистолет."], weapon: ["Холодное оружие", "Биту и копьё делают руками."],
  head: ["На голову", "Кепку шьют руками, каску куют на верстаке."], body: ["На тело", "Бронежилет делают на верстаке."], legs: ["На ноги", "Ищите в шкафах и чемоданах."], feet: ["Обувь", "Ищите в шкафах и чемоданах."], back: ["Рюкзаки", "Рюкзак шьют руками из шкур, верёвки и ткани."],
};
// What is still missing, the worst first. fog: he has to run, and somebody may get hold of him. On a motorcycle nobody does.
// to: where it leads, for a place that asks for more than all the others.
export function lacks(s, fog, engine, to = 0) {
  if (engine) fog = false;
  const { knife, gun, weapon } = s.gear;
  if (s.hp < maxHp(s) / 2) return "Здоровья мало, сначала подлечитесь";
  if (fog && !knife) return "Без ножа захват отнимет здоровье";
  if (fog && !gun) return "Огнестрела нет: в тумане только уклоняться";
  if (to === OBJECT && !armed(s, GOOD)) return "Туда лучше с дробовиком или автоматом";
  if (!healer(s)) return "Лечиться в пути будет нечем";
  return weapon ? "" : "В руке пусто, вблизи драться нечем";
}
// How he goes, how far, and what kind of a way it is. The first one: see journey() in game.js. on: what he sits on, see rides() in
// cycle.js: with that he goes, there is nothing to choose here. goal: where all of it leads. box: how much goes into it.
const HOW = { bike: "На велосипеде", moto: "На мотоцикле", grom: "На «Громе»" };
// He cannot set out like that, see afoot() in cycle.js: then the button leads him to what he has to sit on.
const LEAD = { bike: "К велосипеду", moto: "К мотоциклу", grom: "К «Грому»", feet: "Понятно" };
export const boxOf = (s, on = rides(s)) => (on === "grom" ? s.truck.length : on ? (on === "moto" ? moto(s) : bike(s))?.store?.length || BUILDS[on].cells : 0);
export function route({ road, stop }, place, zone = 0, on = "") {
  const to = road ? stop : place, engine = ["moto", "grom"].includes(on), more = { goal: place, on, ...(engine ? { engine } : {}), to, how: HOW[on] || "Пешком" };
  return road ? { ...more, go: on ? "Ехать" : "Бежать", fog: true, risk: to || 3, word: to ? ZONES[to].risk : "Опасно", more: " через туман", far: road.length + " м", road } : { ...more, go: "В путь", fog: false, risk: to, word: ZONES[to].risk, far: "" };
}

// ---------- the window ----------
const ALAS = '<svg viewBox="0 0 24 24" fill="currentColor" fill-rule="evenodd" aria-hidden="true"><path d="M12 2.500 22.500 21h-21ZM10.900 9v6h2.200V9Zm0 7.300v2.200h2.200v-2.200Z"/></svg>';
// What it gets from panel.js: art and btn draw, facts tells a thing in numbers, tracked wraps whatever moves his things,
// render draws the window anew. trip: the way he has chosen on the map.
export function createPack({ g, s, root, art, btn, facts, tracked, render, trip }) {
  // The class on the left or the place it is narrowed down to, what was said last, what has just moved, the last tap.
  // seen and order: where everything lies on the left and in the backpack. What has gone leaves a hole, so that nothing
  // moves under a quick finger. rolled: how far the backpack is rolled down.
  let cls = "arms", fit = null, said = "", moved = [], fresh = [], last = null, seen = [], order = [], rolled = 0;
  const name = (k, n = 1) => ITEMS[k].name + (n > 1 ? ", " + n : ""), bagged = () => (s.gear.back ? "в рюкзаке" : "в карманах");
  // How much of it is left, for the words that are read aloud. On the glass it is only a line, see lineOf() in wear.js.
  const part = share, state = () => "", bar = wearLine;
  const number = (o) => { const it = ITEMS[o.k]; return high(o.k) > 1 || o.n > 1 ? o.n : it.def ? glyph("shield") + it.def : it.cells ? "+" + it.cells : ""; };
  const label = (o) => name(o.k, o.n) + (isGun(o.k) ? ", " + shots(o.w) : powered(o.k) ? ", " + cuts(o.w) : ITEMS[o.k].wear ? (ITEMS[o.k].def ? ", защита " + ITEMS[o.k].def + "%" : "") + ", цело на " + part(o) + "%" : "");
  const pop = (ref) => (fresh.includes(ref) ? " pop" : "");

  // ---------- on the left ----------
  function ware(o, wanted) {
    const ref = o.where + ":" + o.i, n = number(o);
    const heavy = isHeavy(o.k);
    return '<button class="ware' + (heavy ? " heavy" : wanted ? " " + wanted : "") + pop(ref) + '" data-slot="' + ref + '" aria-label="' + label(o) + '">' + art(o.k) + (n === "" ? "" : '<b class="' + state(o) + '">' + n + "</b>") + bar(o) + (heavy ? "<u>" + glyph("lock") + "</u>" : o.where === "mine" ? "<u>" + glyph("pack") + "</u>" : "") + "<span>" + ITEMS[o.k].name + (heavy ? "<small>тяжёлый</small>" : "") + "</span></button>";
  }
  function home() {
    const tools = needs(s, g.tools?.()), has = Object.keys(CLASSES).filter((c) => goods(s, c).length), open = PLACES.map((p) => offer(s, p)).filter(Boolean), dots = new Set(open.filter((o) => o.where !== "mine").map((o) => classOf(o.k)));
    if (!fit && !has.includes(cls) && !said) cls = has[0] || cls;
    const list = goods(s, cls, fit), want = new Map(open.map((o) => [o.where + ":" + o.i, "best"]));
    for (const { id } of list) if (!seen.includes(id)) seen.push(id);
    while (seen.length && !list.some((o) => o.id === seen.at(-1))) seen.pop();
    const nav = Object.entries(CLASSES).map(([c, [long, icon, short]]) => '<button data-op="kit:class:' + c + '" aria-label="' + long + '" aria-pressed="' + (c === cls) + '"' + (c === cls ? ' class="on"' : "") + (has.includes(c) ? "" : " disabled") + ">" + glyph(icon) + "<span>" + (short || long) + "</span>" + (c === "tools" && tools.length ? '<i class="task"></i>' : dots.has(c) ? "<i></i>" : "") + "</button>").join("");
    const errand = tools.length ? '<button class="errand" data-op="kit:tools">' + art(tools[0]) + "<span><b>" + cap(tools.map(small).join(", ")) + "</b>для вашего задания</span><i>Взять</i></button>" : "";
    const bare = fit ? "<b>Дома ничего такого нет.</b>" + FIT[fit][1] : has.length ? "Всё отсюда уже с вами" : "Дома пока пусто. Всё, что вы принесёте, ляжет сюда";
    return '<section class="hoard" data-drop="home"><nav class="classes">' + nav + '</nav><div class="goods"><header><h2>' + (fit ? FIT[fit][0] : CLASSES[cls][0]) + "</h2></header>" + errand + '<div class="bin">' + (list.length ? '<div class="wares">' + seen.map((id) => list.find((o) => o.id === id)).map((o) => (o ? ware(o, tools.includes(o.k) ? "task" : want.get(o.where + ":" + o.i)) : '<i class="ware"></i>')).join("") + "</div>" : '<p class="bare">' + bare + "</p>") + "</div>" + word("Касание берёт вещь с собой, касание справа возвращает.") + "</div></section>";
  }
  const word = (idle) => '<p class="note' + (said ? "" : " idle") + '" role="status">' + (said || idle) + "</p>";
  // Far from home: his backpack.
  function carried() {
    const free = slotCount(s), full = s.bag.slice(0, free).filter(Boolean).length;
    return '<section class="hoard far" data-drop="bag"><div class="goods"><header>' + glyph("pack") + "<h2>" + (s.gear.back ? "Рюкзак" : "Карманы") + "</h2><span>свободно " + (free - full) + " из " + free + '</span></header><div class="bin"><div class="cells">' + s.bag.slice(0, free).map((o, i) => slot("bag:" + i, o)).join("") + "</div></div>" + word("До склада далеко, с вами только то, что вы несёте. Коснитесь вещи, чтобы взять её в руки.") + "</div></section>";
  }

  // ---------- on the right ----------
  const slot = (ref, o, ghost = "") => '<button class="cell' + (o ? "" : " none") + pop(ref) + '" data-slot="' + ref + '" aria-label="' + (o ? label(o) : "Пусто") + '">' + (o ? art(o.k) + (number(o) === "" ? "" : '<b class="' + state(o) + '">' + number(o) + "</b>") + bar(o) : ghost) + "</button>";
  // What it could be if he takes it now, or only the glyph of the place.
  const ghost = (p, icon, f) => (f ? '<i class="ghost can">' + art(f.k) + "</i>" + glyph("plus") : '<i class="ghost">' + glyph(icon) + "</i>");
  // bare: its name while it is empty, why it matters, what he does without.
  function place(p, icon, full, bare) {
    const o = s.gear[p], list = o ? [] : goods(s, null, p), f = list[0], make = !o && !f && p === "knife", lack = make ? missing(s, RECIPES.knife.cost) : [];
    const text = o ? full(o) : "<b>" + bare[0] + "</b>" + (bare[1] ? bare[1] + "<br>" : "") + (f ? "<i>" + (list.length > 1 ? "выбрать слева" : f.where === "mine" ? "взять из " + (s.gear.back ? "рюкзака" : "карманов") : "взять со склада") + "</i>" : lack.length ? "<small>нет: " + lack.map(([k, n]) => art(k) + n).join(" ") + "</small>" : bare[2]);
    const pic = o ? art(o.k) + bar(o) : ghost(p, icon, f || (make && !lack.length ? { k: "knife" } : null));
    // Without a knife one can be made here, right in its place.
    if (make && !lack.length) return '<button class="place forge knife' + pop("gear:knife") + '" data-op="kit:make:knife"><span>' + pic + "</span><p><b>Сделать нож</b>спасёт от захвата в тумане</p></button>";
    return '<button class="place ' + p + (o ? "" : f ? " can" : " none") + (fit === p ? " chosen" : "") + pop("gear:" + p) + '" data-slot="gear:' + p + '" aria-label="' + (o ? label(o) : bare[0] + (lack.length ? ", не хватает: " + lack.map(([k, n]) => small(k) + " " + n).join(", ") : "")) + '"><span>' + pic + "</span><p>" + text + "</p></button>";
  }
  // What he sits on and how much its box holds: he has chosen it in the yard, by getting on.
  const seat = ({ on }) => (on ? '<span class="seat">' + glyph(on === "grom" ? "car" : on) + "<b>" + boxOf(s, on) + "</b>" + glyph("pack") + "</span>" : "");
  // How far the road before him is cleared, and as long as it is not free what clears it. up: what he has to sit on first.
  function clearing({ road, on }, up) {
    const n = road ? cleared(s, road) : 100;
    if (n >= 100) return strip(n);
    return strip(n) + '<p class="how">' + how({ on: on || (up !== "feet" && up) || "", gun: !!s.gear.gun, spare: !!best(s, "gun"), ram: !!s.grom?.kit?.ram, first: !s.count?.["once:gate"] }) + "</p>";
  }
  function self() {
    const way = trip(), { to, fog } = way, up = g.stand?.(way.goal), lack = lacks(s, fog, way.engine, way.goal || to), hurt = s.hp < maxHp(s), cure = hurt && remedy(), free = slotCount(s), bag = s.bag.slice(0, free), full = bag.filter(Boolean).length, more = PLACES.some((p) => offer(s, p));
    const big = place("knife", "knife", () => "<b>Нож</b>спасёт от захвата в тумане", ["Нож", "спасёт от захвата"]) +
      place("gun", "gun", (o) => "<b>" + ITEMS[o.k].name + "</b>" + might(o.k) + " урона<br>точность " + sureOf(s, o.k) + "%", ["Огнестрел", "", "нет, только уклоняться"]) +
      place("quick", "hand", (o) => "<b>" + name(o.k, o.n) + "</b>" + (isCure(o) ? "+" + cureOf(s, o.k) + " здоровья" : ITEMS[o.k].dmg ? might(o.k) + (powered(o.k) ? " урона/с" : " урона") : "во второй руке"), ["Вторая рука", "", healer(s) ? "бинт возьмёте из " + (s.gear.back ? "рюкзака" : "кармана") : "пусто, лечиться нечем"]) +
      place("weapon", "sword", (o) => "<b>" + ITEMS[o.k].name + "</b>" + (powered(o.k) ? might(o.k) + " урона/с" : might(o.k) + " урона"), ["В руку", "", "нет, драться нечем"]);
    const body = [["head", "hair"], ["body", "shirt"], ["legs", "craft"], ["feet", "sneak"], ["back", "pack"]].map(([p, icon]) => { const o = s.gear[p], f = !o && offer(s, p); return slot("gear:" + p, o, ghost(p, icon, f)).replace('class="cell', 'class="cell' + (f ? " can" : "") + (fit === p ? " chosen" : "")); }).join("");
    // What lies in the backpack when the window opens comes first, so that he sees all of it without rolling.
    if (order.length !== free) order = [...bag.keys()].sort((a, b) => !bag[a] - !bag[b]);
    const cells = s.zone ? "" : '<div class="load"><p class="sum">' + glyph("pack") + "<b>" + (free - full) + "</b>место</p><div class=\"cells\">" + order.map((i) => slot("bag:" + i, bag[i])).join("") + "</div></div>";
    return '<section class="self' + (s.zone ? " outside" : "") + '" data-drop="' + (s.zone ? "gear" : "bag") + '"><div class="hands">' + big + '</div><div class="worn"><p class="sum">' + glyph("shield") + "<b>" + guard(s) + "%</b>защита</p>" + body + "</div>" + cells +
      '<div class="leave"><h1>' + ((to === way.goal && way.wood) || ZONES[to].name) + '<small class="risk' + way.risk + '">' + way.word + "</small></h1>" + (up ? '<p class="walk">' + lineOf(s, way.goal) : "<p>" + way.how + (way.more ? "<span>" + way.more + "</span>" : "") + (way.far && ", " + way.far) + seat(way)) + (buffed(s) ? '<u>' + glyph(BUFFS[s.buff.k].icon) + lasts(s) + "</u>" : "") + "</p>" + clearing(way, up) + '<p class="lack' + (lack ? "" : " ok") + '">' + (lack ? ALAS : glyph("check")) + (lack || "Всё нужное с вами") + "</p><footer>" + btn("tomap", glyph("map"), "square") +
      (hurt ? '<button data-op="kit:heal" class="square health' + (s.hp < maxHp(s) / 2 ? " low" : "") + '" aria-label="Здоровье ' + Math.ceil(s.hp) + " из " + maxHp(s) + (cure ? ". Подлечиться" : "") + '"' + (cure ? "" : " disabled") + ">" + glyph("heart") + "<b>" + Math.ceil(s.hp) + "</b>" + (cure ? "<i>" + glyph("plus") + "</i>" : "") + "</button>" : "") +
      (more ? btn("kit:best", "Взять лучшее", "teal") : "") + btn("depart", up ? LEAD[up] : way.go, "gold wide") + "</footer></div></section>";
  }
  // What he heals with before he goes: the weakest that lies at home, then what he carries.
  function remedy() {
    const weak = (list) => list.map((o, i) => [list, i, o]).filter(([, , o]) => o && ITEMS[o.k].quick).sort((a, b) => ITEMS[a[2].k].hp - ITEMS[b[2].k].hp)[0];
    return (!s.zone && weak(s.chest)) || weak(s.bag) || (isCure(s.gear.quick) ? [s.gear, "quick"] : null);
  }

  // ---------- what a finger does ----------
  const WHY = { heavy: () => "<b>Слишком тяжёлый.</b> С ним не побежишь, он остаётся дома. В поход берут лёгкое.", full: () => "<b>Места нет.</b> Сначала уберите что-нибудь из " + (s.gear.back ? "рюкзака" : "карманов") + ".", tight: () => "<b>Не поместится.</b> В этот рюкзак войдёт меньше, чем вы несёте.", back: () => "<b>В рюкзаке вещи.</b> Сначала уберите их, коснитесь каждой.", shelf: () => "<b>Склад полон.</b> " + wider(s) + ", и места станет больше." };
  // Says what has happened, plays the sound of it and lets the thing fly to its new place.
  function tell(got, from) {
    if (typeof got === "string") { if (WHY[got]) { said = WHY[got](); play("full"); } return false; }
    const [side, at] = got.to[0], old = got.old, more = got.to.find(([v]) => v === "bag"), back = side === "home";
    const away = (k) => (WEARS.includes(ITEMS[k].slot) ? "снова в шкафу" : "снова на складе");
    said = "<b>" + name(got.k, got.n) + "</b> " + (back ? away(got.k) : side === "gear" ? WORN[at] + (more ? ", часть " + bagged() : "") : bagged()) + (old ? ", " + small(old.k) + " " + (old.home ? away(old.k) : bagged()) : "") + ". " +
      (back ? "" : cap(facts(got.k, { ...got, w: (side === "gear" ? s.gear[at] : s.bag[at])?.w }) || ITEMS[got.k].note).replace(/\.?$/, "."));
    play(back ? "drop" : side === "gear" ? "equip" : "pick");
    for (const [v, spot] of got.to) moved.push({ k: got.k, from, to: v === "home" ? null : v + ":" + spot });
    return true;
  }
  const box = (ref) => root.querySelector('[data-slot="' + ref + '"]')?.getBoundingClientRect(), shelf = (k) => root.querySelector('[data-op="kit:class:' + classOf(k) + '"]')?.getBoundingClientRect();
  const act = (ref, fn) => { const from = box(ref), got = tracked(fn); tell(got, from); };
  // Back to the whole class, without what was said about something else.
  function narrow(p) { fit = p; said = ""; anew(); const f = best(s, p); cls = f ? classOf(f.k) : cls; }
  // Another list: from the top and without holes.
  function anew() { seen = []; const bin = root.querySelector(".goods .bin"); if (bin) bin.scrollTop = 0; }
  // One tap does it. ref: what is under the finger, [side, place].
  function tap(ref) {
    const [side, at] = ref, id = ref.join(":"), now = performance.now(), el = root.querySelector('[data-slot="' + id + '"]');
    const thing = () => (side === "gear" ? s.gear[at] : HOME[side](s)[at])?.k || null, spot = side + ([...(el?.parentNode.children || [])].indexOf(el) + 1), k = thing();
    // Two quick taps on the same spot are meant for one thing: what has moved up under the finger meanwhile stays.
    if (last && last.spot === spot && now - last.at < 380 && last.k !== k) return;
    last = { spot, at: now, k };
    if (side === "gear" && !k) {
      const list = goods(s, null, at);
      // With only one thing to choose, or at the second tap, he gets the best there is.
      if (list.length && (list.length < 2 || fit === at)) act(list[0].where + ":" + list[0].i, () => grab(s, list[0].where, list[0].i, ["gear", at]));
      else { narrow(at); play(list.length ? "click" : "full"); if (!list.length && s.zone) said = "<b>" + FIT[at][0] + ":</b> с собой ничего такого нет."; }
    } else if (!k) return;
    else if (side === "gear" || (side === "bag" && !s.zone)) act(id, () => giveBack(s, side, at));
    else if (side === "bag" && !slotOf(k)) { said = "<b>" + name(k) + ".</b> " + ITEMS[k].note; play("click"); }
    // While he chooses for his second hand, everything he taps goes there.
    else act(id, () => grab(s, side === "bag" ? "mine" : side, +at, fit === "quick" ? ["gear", fit] : []));
    render();
  }
  // Something is dragged from a to b. It need not be a place: somewhere on the other side is enough.
  function move(a, b) {
    const [side, at] = a, [to, spot] = b, o = side === "gear" ? s.gear[at] : HOME[side](s)[at], left = ["chest", "closet", "home", "mine"], id = a.join(":");
    if (!o) return;
    const place = spot === "quick" ? spot : slotOf(o.k), meant = to === "gear" && (spot === undefined || spot === place) ? ["gear", place] : null;
    if (side === "chest" || side === "closet") { if (!left.includes(to)) act(id, () => grab(s, side, +at, meant || (to === "bag" && spot !== undefined ? ["bag", +spot] : []))); }
    else if (left.includes(to)) { if (side !== "mine") act(id, () => giveBack(s, side, at)); }
    else if (side === "gear" && to === "gear") { if (spot && tracked(() => pass(s, at, spot))) { said = "<b>" + name(o.k, o.n) + "</b> " + WORN[spot] + "."; play("equip"); } }
    else if (side === "gear") { if (to === "bag") act(id, () => giveBack(s, "gear", at, spot === undefined ? -1 : +spot)); }
    else if (meant && place) act(id, () => grab(s, "mine", +at, meant));
    else if (to === "bag" && side === "bag" && spot !== undefined && tracked(() => shift(s.bag, +at, s.bag, +spot))) { said = ""; play("drop"); }
  }
  function run(what, a) {
    last = null;
    if (what === "class") { cls = a; fit = null; said = ""; anew(); play("click"); }
    else if (what === "best") {
      const from = Object.fromEntries(PLACES.map((p) => { const f = offer(s, p); return [p, f && (box((f.where === "mine" ? "bag" : f.where) + ":" + f.i) || shelf(f.k))]; })), all = tracked(() => takeBest(s));
      for (const got of all) moved.push({ k: got.k, from: from[slotOf(got.k)], to: "gear:" + slotOf(got.k) });
      said = !all.length ? "" : all.length > 3 ? "<b>Взято " + num(all.length, "вещь", "вещи", "вещей") + ".</b> Каждая на своём месте." : "<b>Теперь с вами:</b> " + all.map((v) => small(v.k)).join(", ") + ".";
      fit = null;
      anew();
      play(all.length ? "equip" : "full");
    } else if (what === "tools") {
      const list = needs(s, g.tools?.()), full = tracked(() => carry(s, list));
      said = full.length ? WHY.full() : "<b>" + cap(list.map(small).join(", ")) + "</b> " + bagged() + ". Герой сам возьмёт, когда понадобится.";
      if (!full.length) for (const k of list) moved.push({ k, from: root.querySelector(".errand")?.getBoundingClientRect(), to: "bag:" + s.bag.findIndex((o) => o?.k === k) });
      play(full.length ? "full" : "pick");
    } else if (what === "make") {
      const from = root.querySelector(".forge")?.getBoundingClientRect();
      if (g.craft(a, 1)) { said = "<b>" + ITEMS[a].name + "</b> готов и уже " + WORN[slotOf(a)] + ". В тумане он спасёт вас один раз."; moved.push({ k: a, from, to: "gear:" + slotOf(a) }); }
    } else if (what === "heal") {
      const [list, i] = remedy() || [];
      if (list) { const { k } = list[i], was = s.hp; g.consume(list, i); if (!s.zone) arrange(s); said = "<b>" + ITEMS[k].name + ":</b> здоровье " + Math.ceil(s.hp) + " из " + maxHp(s) + (s.hp > was ? "." : ""); g.changed(); }
    }
    render();
  }
  // After the window has been drawn: what has moved flies to its new place, which jumps when it arrives.
  function after() {
    const list = moved, cells = root.querySelector(".load .cells");
    moved = [];
    fresh = [];
    if (cells && rolled) cells.scrollTop = rolled;
    // Whole rows only, unless something lies further down: then half a row tells that there is more.
    if (cells?.offsetHeight) {
      const one = cells.firstElementChild.offsetHeight + 4, row = Math.max(1, Math.floor((cells.offsetHeight + 4) / one)), last = Math.ceil(cells.querySelectorAll(".cell:not(.none)").length / 5);
      if (last <= row) cells.style.maxHeight = row * one - 4 + "px";
    }
    if (!list.length || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    list.forEach(({ k, from, to }, i) => {
      const goal = to ? box(to) : root.querySelector('.ware[aria-label^="' + ITEMS[k].name + '"]')?.getBoundingClientRect() || shelf(k), el = document.createElement("div");
      if (!from || !goal || !el.animate) return;
      const at = (r, size) => "translate(" + (r.left + r.width / 2) + "px," + (r.top + r.height / 2) + "px) translate(-50%,-50%) scale(" + size + ")";
      el.className = "drag fly";
      el.innerHTML = art(k);
      document.body.append(el);
      el.animate([{ transform: at(from, 1) }, { transform: at(goal, 0.7), opacity: 0.7 }], { duration: 260, delay: i * 45, easing: "cubic-bezier(0.3, 0, 0.3, 1)", fill: "backwards" }).onfinish = () => el.remove();
    });
  }
  // A new outing: the weapons lie on top.
  let heavy = null;
  const begin = () => { cls = "arms"; fit = last = null; said = ""; moved = []; seen = []; order = []; heavy = isHeavy(s.gear.gun?.k) ? { ...s.gear.gun } : null; const left = tracked(() => lighten(s)); if (left?.length) said = "<b>" + ITEMS[left[0]].name + " остаётся дома.</b> С ним не побежишь, возьмите что-нибудь легче."; };
  // He closes the page and stays at home: what was too heavy to come along is in his hands again, for the horde may be near.
  const undo = () => { const i = heavy && !s.zone && !s.gear.gun ? s.chest.findIndex((o) => o?.k === heavy.k && o.w === heavy.w) : -1; heavy = null; if (i < 0) return; tracked(() => { s.gear.gun = s.chest[i]; s.chest[i] = null; arrange(s); }); };
  return { begin, undo, tap, move, run, after, view: () => { fresh = moved.map((v) => v.to).filter(Boolean); rolled = root.querySelector(".load .cells")?.scrollTop || 0; return (s.zone ? carried() : home()) + self(); } };
}
