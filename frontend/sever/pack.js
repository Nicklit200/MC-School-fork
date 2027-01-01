// Packing before an outing, as in games about raids: on the left all he owns at home, section after section in one list, on the right his
// inventory. The same list stands beside the box of what he rides, see boot(). First the rules without a screen, so that tests can cover
// them, then the window.
import { ITEMS, RAGS, WEARS } from "./data.js";
import { KIN, POCKETS, findTool, leftOf, packSize, pass, put, shift, slotCount, slotOf, sumOf } from "./inventory.js";
import { arrange, attempt, boxes, forgot, stow } from "./stock.js";
import { isGun, shots, sureOf } from "./guns.js";
import { cuts, powered } from "./power.js";
import { gradeOf } from "./rarity.js";
import { glyph } from "./icons.js";
import { play } from "./sound.js";
import { lineOf, share } from "./wear.js";

// ---------- what there is ----------
// The sections, in the order in which he needs them, each with its sign. He seldom takes materials.
export const CLASSES = { arms: ["Оружие", "gun"], cure: ["Лечение", "heart"], tools: ["Инструменты", "craft"], wear: ["Одежда и рюкзаки", "shirt"], food: ["Еда и вода", "food"], raw: ["Материалы", "logs"] };
// What cuts, digs or breaks something open. He takes it for a task, not for a fight.
export const TOOLS = [...new Set([...Object.values(KIN).flat(), "crowbar"])];
export const classOf = (k) => { const it = ITEMS[k]; return WEARS.includes(it.slot) ? "wear" : TOOLS.includes(k) || it.carry ? "tools" : it.slot ? "arms" : it.quick ? "cure" : it.food || it.water ? "food" : "raw"; };
const high = (k) => ITEMS[k].max || 1;
// The boxes of what he rides have the names of what they belong to.
const BOXES = { bike: "Багажник", moto: "Сумки", grom: "Багажник" }, isBox = (where) => where in BOXES;
// Where something of his lies: on the shelves, in the wardrobe, in such a box, in his backpack, on him.
export const listOf = (s, where) => (isBox(where) ? boxes(s)[where] : { chest: s.chest, closet: s.closet, bag: s.bag, gear: s.gear }[where]);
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
// With this nobody runs through the fog: it is for the horde before his own fence. He sees it, but it stays at home.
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
// Inside a section: knife, guns, blades. Tools by what they are for. Then the best first.
const GROUP = ["knife", "gun", "weapon", "body", "head", "legs", "feet", "back"], ORDER = Object.keys(ITEMS);
function sorted(s, list) {
  const group = (k) => (isHeavy(k) ? 99 : TOOLS.includes(k) ? TOOLS.indexOf(k) : GROUP.indexOf(slotOf(k)) + 10), meal = (k) => (ITEMS[k].buff ? 1000 : 0) + (ITEMS[k].food || 0) * 2 + (ITEMS[k].water || 0);
  return list.sort((a, b) => group(a.k) - group(b.k) || worth(s, b) - worth(s, a) || meal(b.k) - meal(a.k) || ORDER.indexOf(a.k) - ORDER.indexOf(b.k) || (b.w || 0) - (a.w || 0));
}
// All of a section that lies at home: on the shelves, in the wardrobe and in the boxes of everything he does not set out on, so that nothing
// of his lies where he does not see it. Piles of the same kind as one, single things one by one. on: whose box stands on the other side.
export function goods(s, cls, on = "") {
  const out = [];
  for (const where of ["chest", "closet", ...Object.keys(BOXES).filter((k) => k !== on)])
    listOf(s, where)?.forEach((o, i) => {
      if (!o || classOf(o.k) !== cls) return;
      const kind = (isBox(where) ? where + " " : "") + o.k + (high(o.k) > 1 ? "" : " " + o.w), twins = out.filter((v) => v.kind === kind);
      if (high(o.k) > 1 && twins.length) twins[0].n += o.n; else out.push({ id: kind + (high(o.k) > 1 ? "" : " #" + twins.length), kind, where, i, ...o });
    });
  return sorted(s, out);
}
// Could this lie in that place on him? His second hand takes anything that is of use on the way.
export const fits = (slot, k) => !isHeavy(k) && (slotOf(k) === slot || (slot === "quick" && slotOf(k) !== "knife" && ["arms", "tools", "food"].includes(classOf(k))));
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
  if (left) left = put(list, limit, o.k, left, o.w);
  was.forEach((n, i) => (list[i]?.n || 0) > n && to.push([side, i]));
  return left;
}
// Takes something along, from the shelves, from the wardrobe, out of a box or out of the backpack. It goes into its place when
// that is empty or holds something worse, otherwise into the backpack. to: the side and the very place he let go of it over.
// Returns { k, n, to: [[side, place]], old }, or in one word why nothing happened.
export function grab(s, where, i, [side, spot] = []) {
  const from = listOf(s, where), o = from?.[i];
  if (!o) return "gone";
  if (isHeavy(o.k) && !s.zone) return "heavy";
  const { k } = o, slot = side === "gear" && spot === "quick" ? spot : slotOf(k), pile = high(k) > 1, own = where === "bag", heap = pile && !own && !isBox(where), old = s.gear[slot];
  const hand = !!slot && (side === "gear" || own || (side !== "bag" && (!old || (pile && old.k === k ? old.n < high(k) : worth(s, o) > worth(s, old)))));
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
    // What came out of his hands: into the backpack if it is of use there, otherwise home.
    let home = 0;
    if (off) { home = spare(off.k) || s.zone ? put(s.bag, slotCount(s), off.k, off.n, off.w) : off.n; if (home) { if (s.zone) return false; shelve(s, same(off, home)); } }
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
    const rest = !inside ? stow(s, o.k, o.n, o.w) : side === "gear" && at < 0 ? o.n : into(s.bag, slotCount(s), o, at, "bag", to);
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
    const heap = high(o.k) > 1 && ["chest", "closet"].includes(where), want = heap ? Math.min(lot(o.k), sumOf(from, o.k)) : o.n, cells = [];
    if (where === "gear") from[i] = null; else out(from, +i, want, heap);
    if (where === "gear" && i === "back" && !squeeze(s, POCKETS)) { got = "back"; return false; }
    const left = into(to, to.length, same(o, want), +j, box, cells);
    if (left === want) return false;
    if (left) { if (where === "gear") from[i] = same(o, left); else put(from, from.length, o.k, left, o.w); }
    if (!s.zone) arrange(s);
    got = { k: o.k, n: want - left, to: cells };
    return true;
  });
  return got;
}

// ---------- the window ----------
// Why something stays where it is, in two words.
const WHY = { heavy: "Слишком тяжёлый", full: "Места нет", tight: "Не поместится", back: "Сначала освободите рюкзак", shelf: "Склад полон" };
// The places on him as they stand in the inventory, with the same pale signs: what is in his hands, in the holster and at his belt, and
// what he wears.
const HANDS = [["weapon", "fist"], ["quick", "hand"], ["gun", "gun"], ["knife", "knife"]], WORN = [["head", "hair"], ["body", "shield"], ["legs", "craft"], ["feet", "sneak"], ["back", "pack"]];
// He has packed before: nobody has to tell him how.
const KNOWN = "hint:pack";
// What it gets from panel.js: art draws, tracked wraps whatever moves his things, render draws the window anew. trip: the way he has chosen
// on the map, { road, on }: a road that is not free, or nothing, and what he sets out on.
export function createPack({ g, s, root, art, tracked, render, trip }) {
  // cls: the section that is lit up, aim: the one he has chosen by its sign. box: whose box it is, as long as that is what he looks into.
  // glow: an empty place he has touched. said: a name or two words. seen: where everything lies on the left: what has gone leaves a hole, so
  // that nothing moves under a quick finger. rolled: how far the right side is rolled down.
  let cls = "arms", aim = "", box = "", glow = "", said = "", moved = [], fresh = [], last = null, seen = {}, rolled = 0;
  // Whose box stands on the right.
  const on = () => box || trip().on || "", mine = (side) => (box ? side === box : side === "gear" || side === "bag" || (side === on() && isBox(side)));
  const label = (o) => ITEMS[o.k].name + (o.n > 1 ? ", " + o.n : "") + (isGun(o.k) ? ", " + shots(o.w) : powered(o.k) ? ", " + cuts(o.w) : ITEMS[o.k].wear ? ", цело на " + share(o) + "%" : "");
  // A cell as it is everywhere. more: what else is to be seen of it, pale: what stands in an empty one, u: a small sign in its corner.
  const cell = (ref, o, { more = "", pale = "", u = "" } = {}) => '<button class="cell' + (o ? "" : " none") + more + (fresh.includes(ref) ? " pop" : "") + '" data-slot="' + ref + '" aria-label="' + (o ? label(o) : "Пусто") + '">' + (o ? art(o.k) + (high(o.k) > 1 || o.n > 1 ? "<b>" + o.n + "</b>" : "") + lineOf(o) + (u && "<u>" + u + "</u>") : pale && '<span class="ghost">' + glyph(pale) + "</span>") + "</button>";

  // ---------- on the left ----------
  const sign = (c, name, icon, off, task) => '<button data-op="kit:class:' + c + '" aria-label="' + name + '" aria-pressed="' + (c === cls) + '"' + (c === cls ? ' class="on"' : "") + (off ? " disabled" : "") + ">" + glyph(icon) + (task ? '<i class="task"></i>' : "") + "</button>";
  const part = (c, name, cells, drop = "") => '<div class="sect" data-part="' + c + '"' + (drop && ' data-drop="' + drop + '"') + "><h3>" + name + '</h3><div class="cells">' + cells + "</div></div>";
  // Before the box of what he rides his own backpack comes first.
  const carried = () => part("bag", s.gear.back ? "Рюкзак" : "Карманы", s.bag.slice(0, slotCount(s)).map((o, i) => cell("bag:" + i, o)).join(""), "bag");
  function home() {
    const tools = needs(s, g.tools?.()), signs = { bike: glyph("bike"), moto: glyph("moto"), grom: glyph("car") }, all = Object.entries(CLASSES).map(([c, [name, icon]]) => {
      const list = goods(s, c, on()), ids = (seen[c] ||= []);
      for (const { id } of list) if (!ids.includes(id)) ids.push(id);
      const cells = ids.map((id) => list.find((o) => o.id === id)).map((o) => (o ? cell(o.where + ":" + o.i, o, { more: " ware" + (isHeavy(o.k) ? " heavy" : glow && fits(glow, o.k) ? " fits" : tools.includes(o.k) ? " task" : ""), u: isHeavy(o.k) ? glyph("lock") : signs[o.where] || "" }) : '<i class="cell ware"></i>'));
      return { c, name, icon, cells, task: list.some((o) => tools.includes(o.k)) };
    });
    const there = (c) => (c === "bag" ? !!box : all.some((v) => v.c === c && v.cells.length));
    if (!there(cls)) cls = box ? "bag" : all.find((v) => v.cells.length)?.c || cls;
    return '<section class="hoard" data-drop="home"><nav class="classes">' + (box ? sign("bag", "Рюкзак", "pack") : "") + all.map((v) => sign(v.c, v.name, v.icon, !v.cells.length, v.task)).join("") + '</nav><div class="goods"><div class="bin">' + (box ? carried() : "") +
      (all.filter((v) => v.cells.length).map((v) => part(v.c, v.name, v.cells.join(""))).join("") || '<p class="bare">Дома пока пусто</p>') + "</div>" + (s.count[KNOWN] || s.trips > 0 ? "" : '<p class="note">Коснитесь вещи, чтобы взять её с собой</p>') + "</div></section>";
  }

  // ---------- on the right ----------
  const shelf = (name, cells, more = "", drop = "") => '<div class="shelf' + more + '"' + (drop && ' data-drop="' + drop + '"') + ">" + (name && "<label>" + name + "</label>") + '<div class="cells">' + cells + "</div></div>";
  const places = (list) => list.map(([p, pale]) => cell("gear:" + p, s.gear[p], { pale, more: " at-" + p + (glow === p ? " chosen" : "") })).join("");
  function self() {
    const { road } = trip(), by = on(), list = by && listOf(s, by);
    return '<section class="mine huge kit" data-drop="bag"><header>' + glyph("pack") + "<h2>Инвентарь</h2><span>" + said + '</span></header><div class="bags">' + shelf("", places(HANDS), " hands") + shelf("", places(WORN)) +
      shelf(s.gear.back ? "Рюкзак" : "Карманы", s.bag.slice(0, slotCount(s)).map((o, i) => cell("bag:" + i, o)).join("")) + (list ? shelf(BOXES[by], list.map((o, i) => cell(by + ":" + i, o)).join(""), " box", by) : "") +
      '</div><footer><button data-op="depart" class="gold wide">' + (by ? "Ехать" : road ? "Бежать" : "В путь") + "</button></footer></section>";
  }
  function trunk() {
    const list = listOf(s, box) || [];
    return '<section class="store' + (list.length > 15 ? " deep" : "") + '" data-drop="' + box + '"><header>' + art(box === "grom" ? "grom" : box) + "<h2>" + BOXES[box] + "</h2><span>" + (said || list.filter(Boolean).length + " / " + list.length) + '</span></header><div class="bin"><div class="cells">' + list.map((o, i) => cell(box + ":" + i, o)).join("") + "</div></div></section>";
  }

  // ---------- what a finger does ----------
  const at = (ref) => root.querySelector('[data-slot="' + ref + '"]'), spot = (ref) => at(ref)?.getBoundingClientRect();
  // One thing has gone from here to there: its name for a moment, its sound, and it flies. Or nothing has happened, and why.
  function act(ref, fn) {
    const from = spot(ref), [side0, i0] = ref.split(":"), o = !mine(side0) && listOf(s, side0)?.[i0], own = o && goods(s, classOf(o.k), on()).find((v) => v.where === side0 && v.i === +i0), got = tracked(fn);
    glow = "";
    if (typeof got === "string") { if (WHY[got]) { said = '<b class="no">' + WHY[got] + "</b>"; play("full"); } return false; }
    const [side] = got.to[0];
    said = '<b class="named ' + gradeOf(got.k) + '">' + ITEMS[got.k].name + (got.n > 1 ? ", " + got.n : "") + "</b>";
    s.count[KNOWN] = 1;
    // Of several that are quite the same the one he has touched is gone, and not the last of them.
    if (own && high(o.k) < 2) { const ids = seen[classOf(o.k)] || [], a = ids.indexOf(own.id), b = ids.findLastIndex((id) => id.startsWith(own.kind + " #") && !goods(s, classOf(o.k), on()).some((v) => v.id === id)); if (a >= 0 && b >= 0) [ids[a], ids[b]] = [ids[b], ids[a]]; }
    play(side === "home" ? "drop" : side === "gear" ? "equip" : "pick");
    for (const [v, i] of got.to) moved.push({ k: got.k, from, to: v === "home" ? null : v + ":" + i });
    return true;
  }
  // An empty place on him has been touched: the list rolls to where such things lie, and what fits there glows.
  function show(p) {
    const list = Object.keys(CLASSES), c = (p === "quick" ? ["cure", ...list] : list).find((v) => goods(s, v, on()).some((o) => fits(p, o.k)));
    glow = glow === p || !c ? "" : p;
    play(c ? "click" : "full");
    if (glow) aim = cls = c;
  }
  // One tap does it. ref: what is under the finger, [side, place].
  function tap(ref) {
    const [side, i] = ref, id = ref.join(":"), now = performance.now(), { k } = listOf(s, side)?.[i] || {};
    // Two quick taps on the same spot are meant for one thing: what lies there instead of it by now stays.
    if (last && last.id === id && now - last.at < 380 && last.k !== k) return;
    last = { id, at: now, k };
    said = "";
    if (!k) { if (side === "gear" && !s.zone) show(i); else glow = ""; }
    else if (box) act(id, () => (side === box ? giveBack(s, side, +i) : stash(s, side, +i, box)));
    // Far from home one tap puts it on or takes it off.
    else if (s.zone && side === "bag") { if (slotOf(k)) act(id, () => grab(s, side, +i)); else said = '<b class="named ' + gradeOf(k) + '">' + ITEMS[k].name + "</b>"; }
    else if (mine(side)) act(id, () => giveBack(s, side, side === "gear" ? i : +i));
    else {
      // What fits into the empty place he has touched before goes there. Without room in the backpack it goes into the box.
      const to = glow && fits(glow, k) ? ["gear", glow] : [], by = on();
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
    if (to === "gear") {
      const place = j === "quick" ? j : slotOf(o.k);
      if (side === "gear") { if (j && tracked(() => pass(s, i, j))) play("equip"); } else if (place && (j === undefined || j === place)) act(id, () => grab(s, side, n, ["gear", place])); else play("full");
    } else if (to === "bag") {
      if (side === "bag") { if (j !== undefined && tracked(() => shift(s.bag, n, s.bag, +j))) play("drop"); }
      else if (mine(side)) act(id, () => giveBack(s, side, n, j === undefined ? -1 : +j)); else act(id, () => grab(s, side, n, j === undefined ? (box ? ["bag"] : []) : ["bag", +j]));
    } else if (isBox(to) && mine(to)) {
      const list = listOf(s, to);
      if (side !== to) act(id, () => stash(s, side, n, to, j === undefined ? -1 : +j)); else if (j !== undefined && tracked(() => shift(list, n, list, +j))) play("drop");
    } else if (mine(side) || (box && side === "bag")) act(id, () => giveBack(s, side, n));
  }
  function run(what, a) {
    last = null;
    if (what !== "class") return;
    aim = cls = a;
    glow = said = "";
    play("click");
    render();
  }
  // Something hangs on his finger near the end of a list: the list rolls on under it. Without x it has gone.
  let rolls = 0;
  function hover(x, y) {
    cancelAnimationFrame(rolls);
    rolls = 0;
    if (x === undefined) return;
    const list = [...root.querySelectorAll(".bin, .bags")].find((e) => { const r = e.getBoundingClientRect(); return x > r.left && x < r.right && y > r.top - 30 && y < r.bottom + 60; }), r = list?.getBoundingClientRect(), v = !r ? 0 : y > r.bottom - 34 ? 5 : y < r.top + 26 ? -5 : 0;
    if (v) rolls = requestAnimationFrame(function on() { list.scrollTop += v; rolls = requestAnimationFrame(on); });
  }

  // ---------- after the window has been drawn ----------
  const still = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
  // The sign of the section he looks at is lit up, or of the one he has chosen, until he rolls on himself.
  function light(bin) {
    const list = [...bin.querySelectorAll("[data-part]")], low = bin.scrollTop + bin.clientHeight >= bin.scrollHeight - 2 && bin.scrollTop > 0;
    const now = aim || (low ? list.at(-1) : list.filter((e) => e.offsetTop - bin.scrollTop < 20).at(-1) || list[0])?.dataset.part;
    if (!now || now === cls) return;
    cls = now;
    root.querySelectorAll(".classes button").forEach((e) => { const yes = e.dataset.op === "kit:class:" + cls; e.classList.toggle("on", yes); e.setAttribute("aria-pressed", yes); });
  }
  function after() {
    const bin = root.querySelector(".goods .bin"), bags = root.querySelector(".kit .bags"), list = moved;
    moved = [];
    fresh = [];
    if (bags && rolled) bags.scrollTop = rolled;
    if (bin) {
      bin.addEventListener("scroll", () => light(bin), { passive: true });
      for (const type of ["pointerdown", "wheel"]) bin.addEventListener(type, () => { aim = ""; }, { passive: true });
      const to = aim && bin.querySelector('[data-part="' + aim + '"]');
      if (to) { if (bin.scrollTo && !still()) bin.scrollTo({ top: to.offsetTop, behavior: "smooth" }); else bin.scrollTop = to.offsetTop; }
    }
    if (!list.length || still()) return;
    const seenIn = (e) => { const r = e?.getBoundingClientRect(), b = e?.closest(".bin, .bags")?.getBoundingClientRect(); return r && (!b || (r.bottom > b.top + 8 && r.top < b.bottom - 8)) ? r : null; };
    // What has moved flies to its new place, which jumps when it arrives. What lies out of sight flies to the sign of its section.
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
  // A new look into it. k: the box of this one, or nothing for an outing: then what is too heavy to come along goes onto the shelves.
  let heavy = null;
  function begin(k = "") {
    box = k; cls = k ? "bag" : "arms"; aim = glow = said = ""; last = null; moved = []; seen = {}; rolled = 0; heavy = null;
    if (k) return;
    heavy = isHeavy(s.gear.gun?.k) ? { ...s.gear.gun } : null;
    const left = tracked(() => lighten(s));
    if (left?.length) said = '<b class="no">' + ITEMS[left[0]].name + " остаётся дома</b>";
  }
  // He goes back and stays at home: what was too heavy to come along is in his hands again, for the horde may be near.
  function undo() {
    const i = heavy && !s.zone && !s.gear.gun ? s.chest.findIndex((o) => o?.k === heavy.k && o.w === heavy.w) : -1;
    heavy = null;
    if (i >= 0) tracked(() => { s.gear.gun = s.chest[i]; s.chest[i] = null; arrange(s); });
  }
  function view() {
    fresh = moved.map((v) => v.to).filter(Boolean);
    rolled = root.querySelector(".kit .bags")?.scrollTop || 0;
    // Far from home there is nothing to choose from: he sees himself, and what he carries.
    return box ? home() + trunk() : (s.zone ? '<section class="hero"><div class="figure"></div></section>' : home()) + self();
  }
  return { begin, undo, tap, move, run, hover, after, view };
}
