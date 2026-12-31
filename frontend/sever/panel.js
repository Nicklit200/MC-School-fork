// Full screen windows: inventory, storehouse, stations, journal, map, settings.
import { ITEMS, BUFFS, SLOTS, RECIPES, BUILDS, madeAt, ZONES, CHAPTERS, STEPS, LOOKS, SHEET, GRADES, FROM, SKILLS, RANKS, TOP, FIXES, FOLK, SPOT, WEARS, LEVELS, STANDS } from "./data.js";
import { POCKETS, enough, hasOne, replaced, slotCount, shift, split, tidy, pour, equip, unequip, dress, slotOf, guard, buffed, lasts, level, maxHp, cureOf, count, missing, progress, note, sumOf, built, fortHp, upgrade, repair, isFort, packSize, rank, bonus, price, points, canLearn, learn, canMend, mend, staffed, levelOf, nextLevel, canRaise, raise, rollCost } from "./inventory.js";
import { glyph, mark, MARKS, sign } from "./icons.js";
import { play, setVolume } from "./sound.js";
import { isGun, low, num, shots, shotsOf, sureOf } from "./guns.js";
import { cuts, might, powered } from "./power.js";
import { ROADS, feelOf, isClear, left, lockOf, opensWith, progressOf, total } from "./roads.js";
import * as pit from "./campfire.js";
import { plume } from "./smoke.js";
import { arrange, barnOf, many, most, room, stow, unload, used, where, wider } from "./stock.js";
import { WORDS, caller, form, guest, heard, jobOf, lines, lives, met, nameOf, open as led } from "./people.js";
import { plans } from "./plans.js";
import { createPack, route } from "./pack.js";
import { NEAR, PARTS, WHY, afar, farOf, grounded, isBeyond, lack, rides as mounted } from "./cycle.js";
import { WHOLE7, errand as object, heard as calledUp } from "./vault.js";
import { WHOLE8, errand as shopping, heard as invited } from "./mall.js";
import * as bay from "./bayview.js";
import * as car from "./gromview.js";
import { addTrunk, berthOf } from "./bay.js";
import { partIn, where as lying } from "./wheels.js";
import { DAY, EATS } from "./village.js";
import { CROWD, MOST, WHO, isHall, unknown } from "./works.js";
import * as labor from "./labor.js";

// What lies at home by its use: the round buttons beside the shelves.
const KINDS = { all: ["Все вещи", "all"], raw: ["Материалы", "logs"], arms: ["Оружие и инструменты", "sword"], food: ["Еда и лекарства", "food"], wear: ["Одежда и броня", "shirt"] };
export const kindOf = (k) => { const it = ITEMS[k]; return WEARS.includes(it.slot) ? "wear" : it.slot || it.carry ? "arms" : it.food || it.water || it.quick ? "food" : "raw"; };
// Where a thing can be at home, with its glyph and in words.
const SPOTS = { chest: ["shelf", "на складе"], bag: ["pack", "в рюкзаке"], closet: ["shirt", "в шкафу"], gear: ["hand", "уже в руках"] };
const cap = (t) => t.replace(/[&<>"]/g, (c) => "&#" + c.charCodeAt(0) + ";");
export function createPanel(g) {
  const { s } = g, root = document.getElementById("overlay");
  let times = 1, mode = null, sel = null, store = null, recipe = "axe", tab = "items", place = 0, page = 0, trash = false, tapped = null, onClose = null, look = null, part = "", sift = "all", word = "", made = null, lately = -1e3;
  const btn = (op, label, cls = "", off = false) => '<button data-op="' + op + '" class="' + cls + '"' + (off ? " disabled" : "") + ">" + label + "</button>";
  const art = (k, extra = "") => {
    const n = SHEET.indexOf(k);
    return n < 0 ? '<i class="art" style="background-image:url(' + g.icon(k) + ')' + extra + '"></i>'
      : '<i class="art sheet" style="background-position:' + ((n % 4) * 100) / 3 + "% " + (Math.floor(n / 4) * 100) / 3 + "%" + extra + '"></i>';
  };
  const listOf = (where) => (where === "bag" || where === "mine" ? s.bag : where === "closet" ? s.closet : where === "chest" || mode === "stock" ? s.chest : store?.list);
  const at = (ref) => ref && (ref[0] === "gear" ? s.gear[ref[1]] : listOf(ref[0])?.[ref[1]]);
  const same = (a, b) => a && b && a[0] === b[0] && String(a[1]) === String(b[1]);
  function cell(where, i, o, locked, hint) {
    const it = o && ITEMS[o.k], chosen = same(sel, [where, i]);
    return '<button class="cell' + (locked ? " locked" : "") + (chosen ? " chosen" : "") + (PARTS.includes(o?.k) ? " rare" : "") + '" data-slot="' + where + ":" + i + '" aria-label="' + (it ? it.name + (o.n > 1 ? ", " + o.n : isGun(o.k) ? ", " + shots(o.w) : powered(o.k) ? ", " + cuts(o.w) : "") : locked ? "Нужен рюкзак" : "Пусто") + '"' + (locked ? " disabled" : "") + ">" +
      (o ? art(o.k) + (it.max > 1 ? "<b>" + o.n + "</b>" : isGun(o.k) || powered(o.k) ? '<b class="' + (low(o) ? "few" : "") + '">' + Math.ceil(o.w) + "</b>" : "") + (it.wear ? '<em><i style="width:' + Math.min(100, (100 * o.w) / it.wear) + '%"></i></em>' : "") : hint || "") + "</button>";
  }
  const grid = (where, list, from, n, lock) => '<div class="cells">' + Array.from({ length: n }, (_, i) => cell(where, from + i, list[from + i], lock)).join("") + "</div>";

  // Every item says where it comes from and what it is good for.
  // Nothing of a settlement is spoken of before there is one.
  const uses = (k) => [...Object.entries(RECIPES).filter(([, r]) => r.cost[k] && (!r.order || s.town)).map(([i]) => ITEMS[i].name), ...Object.entries(BUILDS).filter(([t, b]) => b.cost[k] && known(t)).map(([, b]) => b.name), ...(GRADES.some((v) => v.cost?.[k]) ? ["улучшение стен"] : [])];
  const PLACE = { bench: "верстак", saw: "столярный стол", furnace: "печь", gunbench: "оружейный верстак", garage: "гараж", smeltery: "плавильня", smithy: "кузница", sawmill: "лесопилка" };
  // Where something is made: in the big building, if it stands in the place of the old station.
  const madeIn = (k) => { const { at, order } = RECIPES[k]; return PLACE[STANDS[at] && replaced(s, at) ? STANDS[at][0] : at] + (order ? ", на заказ" : ""); };
  const source = (k) => (RECIPES[k] ? (RECIPES[k].at === "stove" ? "готовят на плите в доме" : RECIPES[k].at ? madeIn(k) : "крафт") + (FROM[k] ? ", " + FROM[k] : "") : FROM[k]);
  function about(k, crafting) {
    const from = !crafting && source(k), to = uses(k), gain = !crafting && BUFFS[ITEMS[k].buff];
    return ITEMS[k].note + (gain ? "<br><b>" + gain.name + ", " + ITEMS[k].long / 60 + " минут:</b> " + gain.note + "." : "") + (from ? "<br><b>Где взять:</b> " + from + "." : "") + (to.length ? "<br><b>Для чего:</b> " + to.slice(0, 5).join(", ") + (to.length > 5 ? " и другое" : "") + "." : "");
  }
  // What a thing does, in numbers. o: this very one, it may be worn.
  const facts = (k, o) => { const it = ITEMS[k] || {}; return [it.dmg && might(k) + (it.power ? " урона в секунду, " + cuts(o ? o.w : it.wear) : " урона"), it.aim && shots(o ? o.w : shotsOf(s, k)), it.aim && "точность " + sureOf(s, k) + "%", it.wear && !it.aim && !it.power && "ресурс " + (o && o.w < it.wear ? Math.ceil(o.w) + " из " : "") + it.wear, it.def && "защита " + it.def + "%", it.food && "+" + it.food + " еды", it.water > 0 && "+" + it.water + " воды", it.hp && (it.hp > 0 ? "+" + cureOf(s, k) : "−" + -it.hp) + " здоровья"].filter(Boolean).join(", "); };
  const verb = (it) => (["weapon", "gun"].includes(it.slot) ? "В руки" : it.slot === "knife" ? "На пояс" : it.slot ? "Надеть" : it.quick ? "Лечиться" : it.water && !it.food ? "Выпить" : it.food ? "Съесть" : "Применить"), usable = (it) => !!(it.food || it.water || it.hp || it.slot);
  // How often a gun still fires, and how sure it is in his hands.
  const ready = (o) => (isGun(o.k) ? "<b>" + shots(o.w) + "</b>, точность " + sureOf(s, o.k) + "%.<br>" : powered(o.k) ? "<b>" + cuts(o.w) + "</b>, " + might(o.k) + " урона в секунду.<br>" : "");
  // The storehouse in one line, for the backpack.
  const load = () => { const all = room(s), n = used(s), free = all - n; return { all, n, free, mark: free < 1 ? "full" : free <= Math.max(2, all / 10) ? "tight" : "" }; };
  const shelves = () => { const { all, n, mark } = load(); return '<span class="shelves ' + mark + '">' + glyph("shelf") + (mark === "full" ? "Склад полон, " : "Склад: ") + n + " / " + all + "</span>"; };
  function inventory() {
    // What lies on the shelves has its own buttons there.
    const o = mode === "stock" && sel?.[0] !== "bag" ? null : at(sel), it = o && ITEMS[o.k], name = !it ? "Применить" : it.slot && sel[0] === "gear" ? "Снять" : verb(it);
    return '<section data-drop="bag" class="mine' + (packSize(s) > 20 ? " huge" : packSize(s) > 15 ? " roomy" : "") + '"><header>' + glyph("pack") + "<h2>Инвентарь</h2><span>" + (it ? it.name : mode === "bag" && !s.zone ? shelves() : "") + "</span></header>" +
      '<div class="bags"><div class="shelf"><label>Карманы</label>' + grid("bag", s.bag, 0, POCKETS) + "</div>" +
      '<div class="shelf"><label>Рюкзак</label>' + grid("bag", s.bag, POCKETS, packSize(s), !s.gear.back) + "</div></div>" +
      '<footer>' + btn("use", name, "gold", !it || !usable(it)) + (it?.wear && canMend(s, o) ? btn("mend", "Починить", "", o.w >= it.wear || !!missing(s, FIXES[o.k]).length) : btn("split", "Разделить", "", !(o?.n > 1 && sel[0] !== "gear"))) + btn("sort", glyph("sort"), "square teal") + btn("trash", trash && o ? "Точно?" : glyph("trash"), "square" + (trash && o ? " red" : ""), !o) + "</footer></section>";
  }
  function hero() {
    const l = level(s), w = ITEMS[s.gear.weapon?.k], bare = (slot, g2) => cell("gear", slot, s.gear[slot], false, '<span class="ghost">' + glyph(g2) + "</span>");
    const o = at(sel);
    return '<section class="hero"><header><h1>' + String(l.l).padStart(2, "0") + "</h1><div><span>" + cap(s.look.name) + "<small>" + Math.ceil(s.hp) + " / " + maxHp(s) + '</small></span><i class="line"><i style="width:' + (100 * s.hp) / maxHp(s) + '%"></i></i></div></header>' +
      '<div class="vital"><span>' + glyph("food") + Math.round(s.food) + "</span><span>" + glyph("drop") + Math.round(s.water) + "</span><span>" + glyph("sword") + Math.round((w ? might(s.gear.weapon.k) : 8) * (1 + bonus(s, "melee"))) + "</span><span>" + glyph("shield") + guard(s) + "%</span></div>" + (buffed(s) ? '<p class="meal">' + glyph(BUFFS[s.buff.k].icon) + BUFFS[s.buff.k].name + ", ещё " + lasts(s) + "</p>" : "") +
      '<div class="doll"><div class="gears">' + bare("weapon", "sword") + bare("gun", "gun") + bare("knife", "knife") + bare("back", "pack") + bare("quick", "heart") + '</div><div class="figure"></div><div class="gears">' + bare("head", "hair") + bare("body", "shield") + bare("legs", "craft") + bare("feet", "sneak") + "</div></div>" +
      '<p class="note">' + (o ? (canMend(s, o) ? "<b>Починка:</b> " + Object.entries(FIXES[o.k]).map(([k, n]) => ITEMS[k].name.toLowerCase() + " " + n).join(", ") + ".<br>" : "") + ready(o) + about(o.k) : "Перетащите вещь в ячейку или коснитесь её дважды.") + "</p></section>";
  }
  function container() {
    const n = store.list.length;
    return '<section class="store' + (n > 15 ? " deep" : "") + '"><header>' + art(store.only ? "jacket" : store.art || "crate") + "<h2>" + store.name + "</h2><span>" + store.list.filter(Boolean).length + " / " + n + '</span></header><div class="bin">' + grid("store", store.list, 0, n) + "</div>" +
      '<p class="note">' + (at(sel) ? ready(at(sel)) + about(at(sel).k) : store.only ? "Сюда кладут одежду, броню и рюкзаки. Коснитесь вещи дважды, чтобы переложить её." : "Коснитесь вещи дважды, чтобы переложить её.") + "</p><footer>" + (store.only ? btn("dress", "Надеть лучшее", "teal wide", ![...store.list, ...s.bag].some((o) => o && ITEMS[o.k].def)) : btn("takeall", "Взять всё", "teal wide", !store.list.some(Boolean))) + btn("sortstore", glyph("sort"), "square teal") + (store.find ? "" : btn("putall", "Сложить всё", "teal wide", !s.bag.some((o) => o && (!store.only || store.only.includes(ITEMS[o.k].slot))))) + "</footer></section>";
  }
  // The storehouse: everything at home in one list, always in order, and a round button for every kind of thing. The
  // wardrobe keeps the clothes: whoever looks for them finds them here as well.
  const lies = (kind) => kind === "all" || s.chest.some((o) => o && kindOf(o.k) === kind) || (kind === "wear" && s.closet.some(Boolean));
  const only = (where, list, kind) => '<div class="cells">' + list.map((o, i) => (o && (!kind || kindOf(o.k) === kind) ? cell(where, i, o) : "")).join("") + "</div>";
  // One thing in three lines: its name and numbers beside those of what he uses now, a word about it unless that only tells
  // the numbers again, what it is needed for.
  const brief = (o) => { const it = ITEMS[o.k], old = ITEMS[s.gear[it.slot]?.k], what = facts(o.k, o) + (!old ? "" : it.def ? ", на вас " + old.def + "%" : it.slot === "weapon" && !it.power && !old.power ? ", в руках " + old.dmg : ""), to = it.dmg || it.def ? [] : uses(o.k); return "<b>" + it.name + (what ? "</b> " : ".</b> ") + what + (it.hp > 0 && /\d/.test(it.note) ? "" : (what ? ". " : "") + it.note) + (to.length ? "<br><b>Для чего:</b> " + to.slice(0, 2).join(", ") + (to.length > 2 ? " и другое" : "") + "." : ""); };
  function stock() {
    const { all, n, free, mark } = load(), mine = sel?.[0] === "bag", o = at(sel), it = o && ITEMS[o.k], kinds = Object.entries(KINDS).filter(([k]) => lies(k));
    if (!lies(sift)) sift = "all";
    const bin = sift === "all" ? grid("store", s.chest, 0, s.chest.length) : (s.chest.some((v) => v && kindOf(v.k) === sift) ? only("store", s.chest, sift) : "") + (sift === "wear" && s.closet.some(Boolean) ? "<h3>В шкафу для одежды</h3>" + only("closet", s.closet) : "");
    const hint = mark === "full" ? "<b>Склад полон.</b> Новое останется в рюкзаке. " + wider(s) + ", и места станет больше." : mark ? "<b>Осталось " + num(free, "место", "места", "мест") + ".</b> " + wider(s) + "." : "Всё, что вы приносите домой, само ложится сюда. Станции берут материалы прямо отсюда.";
    return '<section class="store deep stock" data-drop="store"><div class="rack"><header>' + art(built(s, "barn") ? "barn" : "box") + "<h2>Склад</h2>" + (sift === "all" ? "" : "<small>" + KINDS[sift][0] + "</small>") + '<span class="' + mark + '">' + n + " / " + all + '</span></header><i class="line fill ' + mark + '"><i style="width:' + Math.min(100, (100 * n) / all) + '%"></i></i><div class="bin">' + bin + "</div>" +
      '<p class="note">' + (word || (o ? brief(o) : hint)) + "</p><footer>" +
      (o && !mine ? btn("fetch", "Взять", "gold wide") + (usable(it) ? btn("use", verb(it), "teal wide") : "") + btn("trash", trash ? "Точно?" : glyph("trash"), "square" + (trash ? " red" : "")) : (o ? btn("fetch", "На склад", "gold wide") : !barnOf(s) ? btn("more", glyph("plus") + "Ещё полка", mark ? "gold wide" : "wide") : barnOf(s).grade ? "" : btn("bigger", glyph("plus") + "Улучшить склад", canRaise(s, barnOf(s)) ? "gold wide" : "wide")) + (spare() ? btn("unload", "Сложить всё", "teal wide") : "")) + "</footer></div>" +
      (kinds.length > 2 ? '<nav class="sift">' + kinds.map(([k, [name, icon]]) => '<button data-op="sift:' + k + '" aria-label="' + name + '" aria-pressed="' + (k === sift) + '"' + (k === sift ? ' class="on"' : "") + ">" + glyph(icon) + "</button>").join("") + "</nav>" : "") + "</section>";
  }
  // The second level of the big storehouse.
  const bigger = () => { const b = barnOf(s), next = nextLevel(b); return '<section class="plan narrow"><h1>' + BUILDS.barn.name + "</h1>" + (next ? "<p>Второй ярус: мест станет " + next.cells + " вместо " + BUILDS.barn.cells + ".</p>" + takes(next, b) : "<p>Больше уже не построить: мест " + room(s) + ".</p>") + "</section>"; };
  // Is there anything to put away? Weapons and tools stay with him.
  const spare = () => s.bag.some((o) => o && !["weapon", "gun", "knife"].includes(ITEMS[o.k].slot));
  // The shelf he can build now, the biggest first. Otherwise the one that takes the least.
  const nextShelf = () => ["wardrobe", "box", "smallbox"].find((k) => !missing(s, BUILDS[k].cost).length) || "smallbox";
  // How much of a thing he has, and where. After he has made some the number there jumps.
  const spots = (k) => ({ chest: s.zone ? 0 : sumOf(s.chest, k), bag: sumOf(s.bag, k), closet: s.zone ? 0 : sumOf(s.closet, k), gear: Object.values(s.gear).reduce((a, o) => a + (o?.k === k ? o.n : 0), 0) });
  const have = (k) => { const list = Object.entries(spots(k)).filter(([, n]) => n); return list.length ? '<p class="have">У вас' + list.map(([w, n]) => '<i class="' + (made?.k === k && made.to.includes(w) ? "new" : "") + '" aria-label="' + SPOTS[w][1] + ": " + n + '">' + glyph(SPOTS[w][0]) + n + "</i>").join("") + "</p>" : ""; };
  const answer = (k) => (made?.k === k ? '<b class="won">Готово' + (made.n > 1 ? ", " + made.n : "") + ": " + (k === "knife" && made.to[0] === "gear" ? "уже на поясе" : SPOTS[made.to[0] || "bag"][1]) + "</b>" : "");
  // What it takes: how much of it there is, and how much is needed for so many.
  // What is missing comes first, so that he sees at once why the button does nothing.
  const mats = (cost, x = 1, where = source) => '<div class="mats"><div class="head"><span>' + (s.zone ? "Материалы из рюкзака" : "Материалы со склада") + "</span><b>есть / нужно</b></div>" + Object.entries(cost).map(([k, one]) => [k, one * x]).sort(([a, n], [b, m]) => (count(s, a) >= n) - (count(s, b) >= m)).map(([k, n]) => { const own = count(s, k), low = own < n; return '<div class="' + (low ? "short" : "") + '">' + art(k) + "<span>" + ITEMS[k].name + (low && where(k) ? "<small>" + where(k) + afar(s, k) + "</small>" : "") + "</span><b>" + own + " / " + n + "</b></div>"; }).join("") + "</div>";
  // Three flames, one inside the other.
  const FLAME = "M24 120C4 88 44 78 38 38C62 50 58 72 72 68C82 44 80 24 100 0C108 30 128 38 124 66C140 62 138 48 156 32C152 72 196 88 176 120Z", BLAZE = [["#d9481c", 1], ["#ff9030", 0.74], ["#ffd766", 0.46]].map(([color, k]) => '<g transform="translate(' + (100 - 100 * k) + " " + (120 - 120 * k) + ") scale(" + k + ')"><path d="' + FLAME + '" fill="' + color + '"/></g>').join("");
  // The campfire: the spit shows what he has chosen, the wood how much of it will burn. All of it is ready at once.
  function hearth() {
    const top = pit.most(s), n = Math.max(1, Math.min(times, top || 1)), logs = pit.logsFor(s, n), { roast, meat } = ITEMS, done = made?.k === "roast" ? made.n : 0, raw = Math.min(count(s, "meat"), n);
    const line = (k, name, own, need) => '<div class="' + (own < need ? "short" : "") + '">' + art(k) + "<span>" + name + "</span><b>" + (need ? own + " / " + need : "хватает") + "</b></div>";
    return '<section class="pit' + (top || done ? " lit" : "") + (done ? " done" : "") + '"><header>' + glyph("fire") + '<h2>Костёр</h2></header><div class="flames"><div class="spit">' + Array.from({ length: Math.min(5, done || raw) }, () => "<i>" + art("meat") + art("roast") + "</i>").join("") + '</div><svg class="blaze" viewBox="0 0 200 120" preserveAspectRatio="none" aria-hidden="true">' + BLAZE + '</svg><div class="wood">' + art("log").repeat(3) + "</div></div>" +
      '<ul class="worth"><li>' + art("roast") + "<span>Жареное мясо: <b>+" + roast.food + " еды, +" + roast.hp + " здоровья</b></span></li><li>" + art("meat") + "<span>От сырого плохо: <b>−" + -meat.hp + " здоровья</b></span></li></ul></section>" +
      '<section class="plan hearth"><h1>Жареное мясо</h1>' + (answer("roast") || have("roast") ? '<div class="got">' + answer("roast") + have("roast") + "</div>" : "") +
      '<div class="mats"><div class="head"><span>Со склада и из рюкзака</span><b>есть / нужно</b></div>' + line("meat", "Сырое мясо", count(s, "meat"), n) + line("log", logs ? "Любое бревно" : "Бревно ещё горит", pit.fuel(s), logs) + "</div>" + '<p class="note">' + pit.advice(s) + "</p>" + dial(top) +
      "<footer>" + (sumOf(s.bag, "roast") + (s.zone ? 0 : sumOf(s.chest, "roast")) ? btn("eat:roast", "Съесть", "teal") : "") + btn("roast", "Пожарить" + (n > 1 ? ", " + n : ""), "gold wide", !top) + "</footer></section>";
  }
  // How many at once. A finger that stays on minus or plus counts on, see below.
  function dial(top) {
    const n = Math.max(1, Math.min(times, top || 1));
    return '<div class="dial">' + btn("times:" + (n - 1), glyph("minus"), "step", n < 2) + "<b>" + n + "</b>" + btn("times:" + (n + 1), glyph("plus"), "step", n >= top) + btn("times:" + top, "Всё", "", top < 2 || n >= top) + "</div>";
  }
  const SEEK = "Ищите живых людей: кто-то из них это умеет";
  // So many of it he can make now. A building counts once.
  const able = (k, v) => (!staffed(s, v) ? 0 : RECIPES[k] ? most(s, k) * (v.n || 1) : +(!missing(s, v.cost).length && !enough(s, k)));
  // The bricks of the build window, the fire of furnace and stove, and so on.
  const STATION = { items: ["craft", "Сделать руками"], bench: ["craft", "Верстак"], gunbench: ["gun", "Оружейный верстак"], build: ["wall", "Стройка"], stove: ["fire", "Кухонная плита"], saw: ["craft", "Столярный стол"], furnace: ["fire", "Плавильная печь"], garage: ["gears", "Гараж"], carbay: ["gears", "Автобокс"], smeltery: ["fire", "Плавильня"], smithy: ["craft", "Кузница"], sawmill: ["logs", "Лесопилка"] };
  const DO = { gunbench: "Собрать", stove: "Приготовить", saw: "Распилить", furnace: "Выплавить", garage: "Сделать" };
  // Who and what the next level takes, with the button.
  function takes(next, b) {
    const who = FOLK[next.who], home = lives(s, next.who), need = (ok, text) => '<li class="' + (ok ? "ok" : "") + '">' + glyph(ok ? "check" : "lock") + text + "</li>";
    return '<ul class="needs">' + need(home, home ? who.name + ", " + who.job + ", живёт у вас" : "Нужен " + who.job + ". " + SEEK) + "</ul>" + mats(next.cost) + "<footer>" + btn(b === s.home ? "strengthen" : b?.t === "barn" ? "enlarge" : "raise", "Улучшить", "gold wide", !canRaise(s, b) || !!s.zone || !!s.wave) + "</footer>";
  }
  // The board with the plans, see plans.js.
  const homely = () => plans(s, { art, btn, mats, views: g.views });
  // What a thing is for, over what it takes.
  const tale = (k) => { const it = ITEMS[k]; return "<p" + (it.buff ? ' class="tale"' : "") + ">" + about(k, true) + "</p>" + (it.buff ? '<p class="gain">' + glyph(BUFFS[it.buff].icon) + "<b>" + BUFFS[it.buff].name + ", " + it.long / 60 + " минут</b>" + BUFFS[it.buff].note + "</p>" : ""); };
  const lent = { art, btn, facts, have, answer, able: (k, v) => able(k, v), num, source, tale, seek: SEEK };
  // One of the big buildings of a settlement, see orders.js: whatever is made there he makes himself, or he orders it.
  function hall() {
    const look = () => g.orders.view(tab, recipe, times, lent), b = built(s, tab), next = nextLevel(b);
    let v = look();
    if (!v.all.includes(recipe) && !(recipe === "up" && next)) { recipe = v.all[0]; v = look(); }
    if (recipe === "up") return v.left + '<section class="plan"><h1>' + BUILDS[tab].name + ", уровень " + (levelOf(s, tab) + 1) + "</h1><p>Откроется: " + next.gives.map((k) => ITEMS[k].name).join(", ").toLowerCase() + ".</p>" + takes(next, b) + "</section>";
    return v.left + (RECIPES[recipe] ? v.plan() : paper(BUILDS[recipe]));
  }
  // What can be made here: nothing that a big building has taken the place of, and nothing big as long as it is only a yard.
  // The big buildings that are still missing come first, a mark of gold on them.
  const first = (k) => +(!!BUILDS[k]?.instead && tab === "build" && !built(s, k));
  const known = (k) => !BUILDS[k] || ((!BUILDS[k].town || !!s.town) && !replaced(s, k));
  function crafting() {
    if (isHall(tab)) return hall();
    const all = Object.fromEntries([...Object.entries(BUILDS), ...Object.entries(RECIPES)].filter(([k, r]) => madeAt(k) === tab && known(k) && !(r.decor && missing(s, r.cost).length)).sort(([a], [b]) => first(b) - first(a)));
    const bench = LEVELS[tab] ? built(s, tab) : null, next = nextLevel(bench);
    // The room of the car has only the car, and what can be done to it.
    if (tab === "carbay") { if (!car.RECIPES.includes(recipe)) recipe = "grom"; const n = car.able(s); return '<section class="recipes"><header>' + glyph("gears") + "<h2>" + STATION.carbay[1] + "</h2>" + (n ? "<span>можно: " + n + "</span>" : "") + '</header><div class="list">' + car.cards(s, recipe, art) + "</div></section>" + car.plan(s, recipe, { art, btn, mats, part }); }
    const garage = tab === "garage", extra = garage && bay.EXTRA.includes(recipe);
    if (!all[recipe] && !(recipe === "up" && next) && !extra) recipe = Object.keys(all)[0];
    let cards = Object.entries(all).map(([k, v]) => { const n = able(k, v), dark = RECIPES[k] && unknown(s, k); return '<button data-op="recipe:' + k + '" class="card' + (k === recipe ? " on" : "") + (n ? " ready" : "") + (first(k) ? " up" : "") + (dark ? " dark" : "") + '">' + art(k) + "<span>" + (BUILDS[k] || ITEMS[k]).name + "</span>" + (n ? "<em>" + (RECIPES[k] && many(k) ? n : glyph("check")) + "</em>" : "") + (RECIPES[k] ? g.orders.badge(k) : "") + (!staffed(s, v) || dark ? "<u>" + glyph("lock") + (!staffed(s, v) && v.lvl > 1 ? "<b>" + v.lvl + "</b>" : "") + "</u>" : "") + "</button>"; }).join("");
    if (garage) cards = bay.cards(s, recipe, art, cards);
    cards = (tab === "build" && nextLevel(s.home) ? '<button data-op="house" class="card up' + (canRaise(s, s.home) ? " ready" : "") + '">' + art("manor") + "<span>Крепкий дом</span></button>" : "") + (next ? '<button data-op="recipe:up" class="card up' + (recipe === "up" ? " on" : "") + (canRaise(s, bench) ? " ready" : "") + '">' + art(tab) + "<span>Улучшить до " + (levelOf(s, tab) + 1) + " уровня</span></button>" : "") + cards;
    const can = Object.entries(all).filter(([k, v]) => able(k, v)).length + (garage ? bay.ready(s) : 0);
    const shelf = '<section class="recipes"><header>' + glyph(STATION[tab][0]) + "<h2>" + STATION[tab][1] + "</h2><span>" + [bench && (next || bench.grade) && "Ур. " + levelOf(s, tab), can && (bench && (next || bench.grade) ? "можно: " : "Можно сделать: ") + can].filter(Boolean).join(", ") + "</span></header>" + (WHO[tab] ? g.orders.rows(tab, art) : "") + '<div class="list">' + cards + "</div>" + (tab === "build" ? "<footer>" + btn("arrange", glyph("move") + "Переставить вещи", "teal wide", !!(s.zone || s.wave)) + "</footer>" : "") + "</section>";
    if (recipe === "up") {
      return shelf + '<section class="plan"><h1>Уровень ' + (levelOf(s, tab) + 1) + "</h1><p>Откроется: " + [...Object.values(BUILDS).filter((v) => v.at === tab && v.lvl === levelOf(s, tab) + 1).map((v) => v.name), ...next.gives.map((k) => ITEMS[k].name), ...(next.opens ? [next.opens] : [])].join(", ").replace(/^./, (c) => c.toLowerCase()).replace(/, [А-Я]/g, (c) => c.toLowerCase()) + ".</p>" + takes(next, bench) + "</section>";
    }
    if (extra || (garage && recipe === "moto")) return shelf + bay.plan(s, recipe, { art, btn, mats, answer: made?.k === recipe ? '<b class="won">Готово</b>' : "", part });
    // At a station with its own time and its own master, see orders.js. By hand it is ready in a moment.
    return shelf + (RECIPES[recipe] && WHO[tab] ? g.orders.plan(tab, recipe, times, lent) : paper(all[recipe]));
  }
  // The right side: one thing, what it takes, how many, and the button.
  function paper(r) {
    const build = !!BUILDS[recipe], it = build ? r : ITEMS[recipe], miss = Object.fromEntries(missing(s, r.cost)), done = build && enough(s, recipe), locked = !staffed(s, r);
    const several = !build && many(recipe), top = several ? most(s, recipe) : 0, n = several ? Math.max(1, Math.min(times, top || 1)) : 1;
    const stats = [r.n > 1 && num(r.n, "штука", "штуки", "штук") + " за раз", !build && facts(recipe), r.cells && "мест: " + r.cells].filter(Boolean).join(", "), where = build ? (r.shelf ? '<p class="have">' + shelves() + "</p>" : "") : have(recipe);
    return (
      '<section class="plan make"><div class="blue">' + art(recipe) + "<h2>" + it.name + "</h2><small>" + (answer(recipe) || stats) + "</small>" + where + "</div><p" + (it.buff ? ' class="tale"' : "") + ">" + (build ? it.note : about(recipe, true)) + "</p>" + (it.buff ? '<p class="gain">' + glyph(BUFFS[it.buff].icon) + "<b>" + BUFFS[it.buff].name + ", " + it.long / 60 + " минут</b>" + BUFFS[it.buff].note + "</p>" : "") + mats(r.cost, n) +
      (locked ? '<p class="warn">' + (r.town && !s.town ? "Нужен посёлок: пять жителей." : r.who && !lives(s, r.who) ? "Нужен " + FOLK[r.who].job + ". " + SEEK + "." : !r.at ? "" : built(s, r.at) ? "Сначала улучшите: " + BUILDS[r.at].name.toLowerCase() + ", уровень " + r.lvl + "." : "Сначала постройте дома: " + BUILDS[r.at].name.toLowerCase() + ".") + "</p>" : build && s.zone ? '<p class="warn">Поставить можно только дома.</p>' : "") +
      (several && !locked ? dial(top) : "") + "<footer>" + btn("make", done ? "Уже построено" : hasOne(s, recipe) ? "Уже есть" : (build && berthOf(s, recipe) ? "Собрать" : build ? "Разместить" : powered(recipe) ? "Собрать" : DO[tab] || "Создать") + (n * (r.n || 1) > 1 ? ", " + n * (r.n || 1) : ""), "gold wide", !!Object.keys(miss).length || locked || done || hasOne(s, recipe) || (build && (s.zone || s.wave))) + "</footer></section>");
  }
  const bill = (cost) => '<div class="mats">' + Object.entries(cost).map(([k, n]) => '<div class="' + (count(s, k) < n ? "short" : "") + '">' + art(k) + "<span>" + ITEMS[k].name + "</span><b>" + count(s, k) + " / " + n + "</b></div>").join("") + "</div>";
  function fortress() {
    const b = store.wall, g = b.grade || 0, next = GRADES[g + 1], hp = fortHp(b, s), { fix } = GRADES[g], hurt = b.hp < hp, all = s.built.filter(isFort);
    return '<section class="plan narrow fort"><small>' + GRADES[g].name + "</small><h1>" + BUILDS[b.t].name + '</h1><div class="hold"><i class="line"><i style="width:' + (100 * b.hp) / hp + '%"></i></i><b>' + Math.ceil(b.hp) + " / " + hp + "</b></div>" +
      '<div class="pair"><div><p>' + (next ? "Улучшить: " + next.name.toLowerCase() + ", прочность " + fortHp({ grade: g + 1 }, s) : "Это самая прочная стена") + "</p>" + (next ? bill(next.cost) + btn("grade", "Улучшить", "gold", !!missing(s, next.cost).length) : "") + "</div><div><p>" + (hurt ? "Починить полностью" : "Стена цела") + "</p>" + bill(fix) + btn("fix", "Починить", "teal", !hurt || !!missing(s, fix).length) + '</div></div><div class="stack">' + btn("fixall", "Починить все стены", "", !all.some((v) => v.hp < fortHp(v, s))) + btn("demolish", trash ? "Точно разобрать?" : "Разобрать", trash ? "red" : "", !!s.wave) + "</div></section>";
  }
  // A broken wall of the house, or what is left of one of his own: what it takes to have a whole one again.
  const WHOLE = { mend: ["Собрать стену", "Будет целая стена дома, зомби её не сломают"], rebuild: ["Собрать заново", "Половина материала уцелела, стена будет деревянной"] };
  function broken() {
    const jobs = store.jobs.filter((v) => WHOLE[v.k]);
    return '<section class="plan narrow fort"><small>' + (store.jobs.length > 1 ? "Разрушено" : "Старый дом") + "</small><h1>" + store.title + '</h1><div class="' + (jobs.length > 1 ? "pair" : "one") + '">' + jobs.map((v) => "<div><p" + (v.no ? ' class="bad">' + v.no : ">" + WHOLE[v.k][1]) + "</p>" + bill(v.cost) + btn("job:" + v.k, WHOLE[v.k][0], "gold", !!v.no || !!missing(s, v.cost).length) + "</div>").join("") + "</div>" +
      (store.jobs.some((v) => v.k === "sweep") ? '<div class="stack">' + btn("job:sweep", "Убрать обломки") + "</div>" : "") + "</section>";
  }
  // Six cards: what he can do now, what one more rank gives, and a button for it.
  function skills() {
    const free = points(s), l = level(s);
    const card = ([k, v]) => {
      const n = rank(s, k), full = n >= RANKS, extra = [[3, v.three], [5, v.five], [RANKS, v.ten]].filter(([, t]) => t);
      return '<article class="skill' + (full ? " full" : "") + '"><header>' + art(v.art) + "<div><h3>" + v.name + "</h3><small>" + (full ? "Всё изучено" : "Ступень " + n + " из " + RANKS) + "</small></div>" +
        (full ? '<span class="done">' + glyph("check") + "</span>" : '<button data-op="learn:' + k + '" aria-label="' + v.name + ", ступень " + (n + 1) + '"' + (canLearn(s, k) ? "" : " disabled") + "><b>+</b><small>" + num(price(s, k), "очко", "очка", "очков") + "</small></button>") + "</header>" +
        '<div class="pips">' + Array.from({ length: RANKS }, (_, i) => '<i class="' + (i < n ? "on" : "") + (extra.some(([r]) => r === i + 1) ? " big" : "") + '"></i>').join("") + "</div>" +
        "<div>" + v.gives.map(([name, tell, unit]) => "<p>" + name + "<span>" + tell(n * v.step) + (full ? unit : " <i>→</i> <b>" + tell((n + 1) * v.step) + unit + "</b>") + "</span></p>").join("") + "</div>" +
        "<ul>" + extra.map(([r, t]) => '<li class="' + (n >= r ? "ok" : "") + '"><i>' + (n >= r ? glyph("check") : r) + "</i>" + t + "</li>").join("") + "</ul></article>";
    };
    return '<section class="tree"><header>' + glyph("skills") + "<h2>Навыки</h2><span>Уровень " + l.l + (l.l < TOP ? "<em>, до следующего " + (l.need - l.xp) + " опыта</em>" : "") + '</span><b class="purse' + (free ? " some" : "") + '">' + (free ? num(free, "свободное очко", "свободных очка", "свободных очков") : "Свободных очков нет") + '</b></header><div class="six">' + Object.entries(SKILLS).map(card).join("") + "</div></section>";
  }
  // Those who live here, and what is known of the others: a sign of life, but neither a name nor a trade.
  function folk() {
    const all = lines(s), mark = (e) => (e ? btn("trace:" + e.line, s.track === e.line ? "Метка здесь" : "Метку сюда", s.track === e.line ? "on" : "") : ""), row = (cls, pic, name, text, more, e) => '<li class="' + cls + '">' + glyph(pic) + "<span><b>" + name + "</b>" + text + (more ? "<small>" + more + "</small>" : "") + "</span>" + mark(e) + "</li>";
    const home = Object.keys(s.folk).filter((k) => FOLK[k]).map((k) => {
      const p = FOLK[k], e = all.find((v) => v.who === k), good = (LEVELS[p.at] || []).flatMap((v) => v.gives).map((v) => ITEMS[v].name.toLowerCase());
      return guest(s, k) ? row("", "next", nameOf(s, k) + (jobOf(s, k) && ", " + jobOf(s, k)), "Ждёт, где вы покажете место для палатки", "", e) : row(e ? "" : "ok", e ? "next" : "check", p.name + ", " + p.job, e ? e.text : "Живёт у вас, все " + form(k, "его", "её") + " дела сделаны", form(k, "С ним", "С ней") + " у вас будут: " + [...good, ...({ saw: ["крепкий дом"], furnace: ["шахта"], garage: ["мотоцикл"], field: ["урожай вдвое больше", "свои яйца"] }[p.at] || [])].join(", "), e);
    });
    const out = Object.keys(SPOT).filter((v) => s.cast[v] && !s.folk[s.cast[v]]).map((v) => {
      const e = all.find((q) => q.spot === v);
      return s.follow?.k === s.cast[v] ? row("", "next", nameOf(s, s.cast[v]) + (jobOf(s, s.cast[v]) && ", " + jobOf(s, s.cast[v])), s.follow.go ? "Пробивается с вами к выходу" : form(s.cast[v], "Свободен", "Свободна") + ". Ждёт вашего ответа") : e && led(s, s.cast[v]) && met(s, s.cast[v]) ? row("", "next", nameOf(s, s.cast[v]) + ", " + jobOf(s, s.cast[v]), "Ждёт у своей двери, позовите " + form(s.cast[v], "его", "её") + ": " + ZONES[SPOT[v].zone].name, "", e) : e && s.count[heard(v)] ? row("", "next", SPOT[v].title, "Там кто-то живой: " + ZONES[SPOT[v].zone].name, "", e) : null;
    }), hid = out.filter((v) => v === null).length;
    return '<section class="plan story folk"><small>Кого можно найти</small><h1>Выжившие</h1><ul>' + home.join("") + out.filter(Boolean).join("") + (hid ? row("", "lock", "Где-то ещё", "Есть и другие живые. Слушайте и смотрите по сторонам") : "") + below() + market() + "</ul></section>";
    // What was heard in the radio has its line here as well, see vault.js and mall.js.
    function market() { const e = shopping(s); return invited(s) ? row(e ? "" : "ok", e ? "next" : "check", "Торговый город", e ? e.text : "Рынок на крыше вам рад, часть схемы у вас", e ? "Шаг " + (e.step + 1) + " из " + WHOLE8 : "", e) : ""; }
    function below() { const e = object(s); return calledUp(s) ? row(e ? "" : "ok", e ? "next" : "check", "Объект под землёй", e ? e.text : "Бункер свободен, часть схемы у вас", e ? "Шаг " + (e.step + 1) + " из " + WHOLE7 : "", e) : ""; }
  }
  // An older game may have passed the chapter about the bicycle without having one.
  const skipped = (key) => /^own:|:bike$/.test(key), over = (i, now) => i < now && CHAPTERS[i].steps.every((v) => v.tasks.every((t) => !skipped(t.key) || progress(s, t) >= t.n));
  function journal() {
    const now = s.step >= STEPS.length ? CHAPTERS.length : STEPS[s.step].chapter, c = CHAPTERS[Math.max(0, page)];
    let first = STEPS.findIndex((x) => x.chapter === page);
    return '<section class="recipes"><header>' + glyph("journal") + '<h2>Журнал</h2></header><div class="chapters">' + btn("page:-1", "<b>" + glyph("people") + "</b>Выжившие", page < 0 ? "on" : "") + CHAPTERS.map((v, i) => btn("page:" + i, "<b>" + (over(i, now) ? glyph("check") : i + 1) + "</b>" + (i > now ? "Скоро" : v.title), (i === page ? "on" : "") + (i < now ? " done" : ""), i > now)).join("") + "</div></section>" + (page < 0 ? folk() :
      '<section class="plan story"><small>Глава ' + (page + 1) + " из " + CHAPTERS.length + "</small><h1>" + c.title + "</h1><p>" + c.story + "</p><ul>" +
      c.steps.flatMap((step, i) => { const n = first + i; return n > s.step ? [] : step.tasks.map((t) => { const p = n < s.step && !skipped(t.key) ? t.n : Math.max(0, progress(s, t)); return '<li class="' + (p >= t.n ? "ok" : "") + '">' + glyph(p >= t.n ? "check" : "next") + t.text + (t.n > 1 ? "<b>" + p + " / " + t.n + "</b>" : "") + "</li>"; }); }).join("") + "</ul>" +
      '<p class="note">Побеждено врагов: ' + s.kills + ". Опыт: " + s.xp + "." + (s.won ? " Кампания пройдена." : "") + "</p></section>");
  }
  // The road to the farm: dashed with a mark for every group until it is free, then a plain line.
  // Every road that has to be run is drawn on the map: dashed and with a red point where somebody waits, green when it is free.
  // The house stands in the middle, everything else lies around it.
  const CURVES = { bor: [80, 45.9, 70, 30, 51.2, 26.1], depot: [51.2, 26.1, 40, 10, 24, 10.8], quarry: [80, 45.9, 90, 27, 112, 23.4], farm: [80, 45.9, 68, 63, 46.4, 63.9], hospital: [80, 45.9, 88, 62, 107.2, 62.1], town: [107.2, 62.1, 124, 62, 136, 76.5], bunker: [112, 23.4, 131, 22, 140.8, 41.4], city: [46.4, 63.9, 94, 92, 140, 51.7] };
  // A place that cannot be reached yet: the road that has to be free first.
  const closed = (i) => (i > 0 && i !== s.zone ? (grounded(s, i) ? { ride: grounded(s, i) } : lockOf(s, i)) : null);
  function roads() {
    return Object.entries(CURVES).map(([id, [x0, y0, cx, cy, x1, y1]]) => {
      const road = ROADS[id], shut = closed(road.to), free = !shut && isClear(s, road), rest = left(s, road), at = (t) => { const u = 1 - t; return [u * u * x0 + 2 * u * t * cx + t * t * x1, u * u * y0 + 2 * u * t * cy + t * t * y1]; };
      const line = '<path d="M' + x0 + " " + y0 + "Q" + cx + " " + cy + " " + x1 + " " + y1 + '" fill="none" ';
      if (shut) return line + 'stroke-width=".7" stroke="#9aa39c5c" stroke-dasharray="1 2"/>';
      return line + 'stroke-width="' + (free ? 1.3 : 0.8) + '" stroke="' + (free ? "#7fe08a" : "#ffb45a") + '"' + (free ? "" : ' stroke-dasharray="2 1.600"') + "/>" +
        (free ? "" : road.groups.map((g, i) => { const [x, y] = at(g.at / road.length); return '<circle cx="' + x.toFixed(1) + '" cy="' + y.toFixed(1) + '" r="1.300" fill="' + (rest[i] ? "#e2503c" : "#7fe08a") + '"/>'; }).join(""));
    }).join("") + '<path d="M46.4 63.9Q34 62 25.6 75.6" fill="none" stroke="#9aa39c5c" stroke-width=".7" stroke-dasharray="1 2"/>';
  }
  // What waits on the way and what the hero has with him.
  function way({ road, stop, free, guide, wait, tow }) {
    if (wait) return '<p class="trail">' + glyph("lock") + "Сначала вернитесь домой вдвоём</p>";
    if (tow && place !== s.zone) return '<p class="trail free">' + glyph("check") + tow + " едет за вами и заберёт «Гром». Дорога спокойная</p>";
    if (guide && place !== s.zone) return '<p class="trail free">' + glyph("check") + guide + " знает тропу в обход тумана</p>";
    if (!road) return free ? '<p class="trail free">' + glyph("check") + "Дорога свободна. Безопасно в обе стороны</p>" : "";
    const rest = left(s, road), n = rest.reduce((a, b) => a + b, 0), been = progressOf(s, road).been;
    return (stop === place ? "" : '<p class="note">Дорога туда идёт не прямо. Сначала ' + ZONES[stop].to.toLowerCase() + ".</p>") + '<p class="trail"><b>' + road.length + " м</b>около " + Math.round(road.length / feelOf(road, mounted(s, place)).speed) + " с, опасно. " + (been || n < total(road) ? "В тумане " + (n === 1 ? "остался " : "осталось ") + n + " из " + total(road) : "В тумане кто-то бродит") + "</p>" +
      (been || n < total(road) ? '<ul class="fields">' + road.groups.map((v, i) => '<li class="' + (rest[i] ? "" : "ok") + '">' + v.name + "<b>" + (rest[i] || glyph("check")) + "</b></li>").join("") + "</ul>" : "") + reward(road);
  }
  // Why it is worth clearing.
  const reward = (road) => { const list = opensWith(road).filter((i) => lockOf(s, i) === road).map((i) => ZONES[i].name + (grounded(s, i) ? " (нужен велосипед)" : "")); return list.length ? '<p class="note">Очистите дорогу, и откроется: ' + list.join(", ") + ".</p>" : ""; };
  function barred(z, lock) {
    const rest = left(s, lock), ready = !lockOf(s, lock.to);
    return '<section class="plan"><small class="risk' + place + '">' + z.risk + "</small><h1>" + z.name + "</h1><p>" + z.info + '.</p><p class="trail">' + glyph("lock") + "Пока закрыто</p><p>Сначала очистите дорогу " + ZONES[lock.to].to.toLowerCase() + (ready ? ": в тумане осталось " + rest.reduce((a, b) => a + b, 0) + " из " + total(lock) : ". Она пока тоже закрыта") + ".</p>" +
      (ready ? '<ul class="fields">' + lock.groups.map((v, i) => '<li class="' + (rest[i] ? "" : "ok") + '">' + v.name + "<b>" + (rest[i] || glyph("check")) + "</b></li>").join("") + "</ul>" : "") + "<footer>" + btn("place:" + lock.to, ZONES[lock.to].name, "wide") + "</footer></section>";
  }
  // Too far for somebody on foot: why, and what the bicycle still takes. What lies at home counts wherever he looks at the map.
  function tooFar(z, { ride }) {
    if (isBeyond(place)) return bay.beyond(s, z, place, WHY[ride], ride === "stable" ? "<footer>" + btn("place:0", "Домой", "gold wide") + "</footer>" : "");
    const home = { ...s, zone: 0 }, lock = lockOf(s, place), rare = lack(s).length, ready = !missing(home, BUILDS.bike.cost).length, head = '<section class="plan far"><small class="risk' + place + '">' + z.risk + "</small><h1>" + z.name + '</h1><p class="info">' + z.info + '.</p><p class="trail">' + glyph("bike") + WHY[ride] + "</p>";
    // What gets that far, and what he has of it.
    if (!["none", "home", "dry"].includes(ride)) return head + car.fleet(s, place) + (lock ? '<p class="note">И очистите дорогу ' + ZONES[lock.to].to.toLowerCase() + ".</p>" : "") + "<footer>" + (s.zone ? btn("place:0", "Домой", "gold wide") : "") + "</footer></section>";
    if (ride === "home") return head + "<footer>" + btn("place:0", "Домой", "gold wide") + "</footer></section>";
    return head + '<div class="tiles"><p><span>Для велосипеда</span>есть / нужно</p>' + Object.entries(BUILDS.bike.cost).map(([k, n]) => { const own = count(home, k); return '<i class="' + (own < n ? "short" : "") + '" aria-label="' + ITEMS[k].name + ": " + own + " из " + n + '">' + art(k) + "<b>" + own + " / " + n + "</b></i>"; }).join("") + "</div>" +
      '<p class="note">' + (rare ? (lock ? "Колёса и цепь ищите в бору и карьере." : "Колёса и цепь изредка попадаются в бору и карьере: в ящиках и в траве.") : ready ? "Всё есть. Соберите его дома на верстаке." : "Всё редкое есть. Соберите его дома на верстаке.") + (lock ? " И очистите дорогу " + ZONES[lock.to].to.toLowerCase() + "." : "") + "</p>" +
      "<footer>" + (rare ? [[1, "В бор"], [2, "В карьер"]].filter(([i]) => i !== s.zone && !lockOf(s, i)).map(([i, name]) => btn("place:" + i, name, "wide")).join("") : "") + "</footer></section>";
  }
  // A small bicycle beside every road that is ridden, or the motorcycle, if he takes that one. In per cent of the map.
  const RIDES = { 3: [25.5, 24], 4: [37, 63.5], 6: [60.5, 62], 5: [79.5, 67.5], 7: [80.5, 27.5], 8: [64.3, 81] };
  const rides = () => Object.entries(RIDES).map(([i, [x, y]]) => '<i class="ride' + (closed(+i) ? " shut" : "") + '" style="left:' + x + "%;top:" + y + '%">' + glyph({ moto: "moto", grom: "car" }[mounted(s, +i)] || ["bike", "bike", "moto", "car"][farOf(+i)]) + "</i>").join("");
  const beyond = () => bay.airfield(s);
  // Before a run, and before every trip from home, he packs. On a safe way back nobody needs that.
  const packs = () => place !== s.zone && (!s.zone || !!g.journey(place).road);
  // Puts it on. What he had on before goes where such things lie at home.
  function don(list, i) {
    if (!equip(s, list, i)) return false;
    const old = list === s.chest && list[i];
    // On full shelves it lies on top: nothing is thrown away.
    if (old) { list[i] = null; const rest = stow(s, old.k, old.n, old.w); if (rest) s.chest.push({ ...old, n: rest }); }
    if (!s.zone) arrange(s);
    return true;
  }
  // The mechanic has told him what to look for: then the map knows where it lies.
  const partOf = (i) => { const k = lives(s, "mechanic") && partIn(s, i); return k ? '<p class="afar">' + mark("moto") + lying(k) + ".</p>" : ""; };
  const signOf = (i) => { const t = WORDS[caller(s, i)]?.afar; return (t ? '<p class="afar">' + mark("friend") + t + ".</p>" : "") + partOf(i); };
  // Packing before an outing, see pack.js.
  const kit = createPack({ g, s, root, art, btn, facts, tracked, render, trip: () => route(g.journey(place), place, s.zone, mounted(s, place)) });
  function district() {
    const z = ZONES[place], t = place < 0 ? {} : g.journey(place), run = !!t.road, road = run || t.free, lock = closed(place);
    const wood = Array.from({ length: 66 }, (_, i) => { const r = Math.sqrt(i / 66), a = i * 2.4; return '<path d="M' + (49 + Math.cos(a) * r * 25).toFixed(1) + " " + (21 + Math.sin(a) * r * 16).toFixed(1) + 'l1.700 4h-3.400Z"/>'; }).join("");
    return '<section class="atlas"><svg viewBox="0 0 160 90" preserveAspectRatio="none" aria-hidden="true"><rect width="160" height="90" fill="#26352f"/><ellipse cx="80" cy="46" rx="15" ry="9" fill="#2f4538"/><path d="M160 34Q143 38 147 48T160 60Z" fill="#1d3942"/><path d="M160 36.500Q146 40 149.500 48T160 57.500" fill="none" stroke="#6d9aa055" stroke-width=".7"/><g fill="none" stroke="#c9d8b51c" stroke-width=".5">' +
      [8, 12, 17, 22].map((r) => '<ellipse cx="112" cy="22" rx="' + r * 1.4 + '" ry="' + r + '"/><ellipse cx="48" cy="68" rx="' + r * 1.5 + '" ry="' + r * 0.8 + '"/>').join("") + '</g><g fill="#3d5a43">' + wood + '</g><g fill="none" stroke-width="1.300" stroke="#d8b45a55"><path d="M29 54l13 3M28 57l13 3M27 60l13 3"/><path d="M52 70l11 2.500M51 73l11 2.500M50 76l11 2.500M49 79l11 2.500" stroke="#8fb35a55"/></g><path d="M128 63h8v5h-8ZM144 64h9v6h-9ZM147 74h8v7h-8ZM126 80h8v6h-8ZM144 84h8v4h-8Z" fill="#9a90825c"/><path d="M119 55h4v4h4v4h-4v4h-4v-4h-4v-4h4Z" fill="#d0686866"/><path d="M11 3h24v16h-24Z" fill="#5d666a55"/><path d="M8 21h30M8 22.500h30" fill="none" stroke="#9a90825c" stroke-width=".6"/>' + roads() + "</svg>" + rides() +
      ZONES.map((v, i) => '<button data-op="place:' + i + '" style="left:' + v.at[0] + "%;top:" + v.at[1] + '%" class="pin ' + (closed(i) ? "shut" : "risk" + i) + (i === place ? " on" : "") + '"><i>' + (closed(i) ? glyph("lock") : "") + "</i><span>" + v.name + "</span>" + (i === s.zone ? "<small>Вы здесь</small>" : "") + (caller(s, i) === "lodge" ? plume : "") + (caller(s, i) ? '<em class="who">' + mark("friend") + "</em>" : "") + "</button>").join("") + '<button data-op="far" class="pin shut' + (place < 0 ? " on" : "") + '" style="left:16%;top:84%"><i>' + glyph("lock") + "</i><span>" + ROADS.air.name + "</span></button></section>" +
      (place < 0 ? beyond() : lock?.ride ? tooFar(z, lock) : lock ? barred(z, lock) : '<section class="plan"><small class="risk' + place + '">' + z.risk + "</small><h1>" + z.name + "</h1><p>" + z.info + ".</p>" + signOf(place) + way(t) + car.fleet(s, place, run) + (run ? "" : '<div class="legend">' + (NEAR.includes(place) && lack(s).length ? "<span>" + mark("bike") + "Части велосипеда, очень редко</span>" : "") + z.marks.map((k) => "<span>" + mark(k) + MARKS[k][0] + "</span>").join("") + "</div>") +
      (road ? "" : '<p class="note aside">' + (place > 3 ? "Враги возвращаются к каждой вылазке, полки наполняются через полчаса игры, за досками и решётками дольше." : "Враги и ящики с добычей возвращаются к каждой вылазке, а деревья, кусты и руда отрастают не сразу.") + "</p>") +
      "<footer>" + btn("go", place === s.zone ? "Остаться здесь" : packs() ? "Собраться" : road ? "Перейти" : "Отправиться", "gold wide", (!!s.wave || !!t.wait) && place !== s.zone) + "</footer></section>");
  }
  function settings() {
    const bar = (k, label) => '<label class="slide">' + label + '<input type="range" min="0" max="1" step="0.05" value="' + s.sound[k] + '" data-volume="' + k + '" /></label>';
    return '<section class="plan narrow"><header>' + glyph("gear") + "<h2>Настройки</h2></header>" + bar("music", "Музыка и природа") + bar("sfx", "Звуки") +
      '<div class="stack">' + btn("help", "Как играть") + btn("trial", "Проба забега") + btn("steady", "Камера в забеге: " + (s.steady ? "ровно" : "покачивание")) + btn("face", "Изменить внешность") + btn("full", "На весь экран") + btn("leave", "Выйти к играм") + btn("reset", trash ? "Точно начать заново?" : "Новая игра", trash ? "red" : "") + '</div><p class="note">' + (g.saved() ? "Прогресс сохраняется в этом браузере." : "Хранилище браузера недоступно: прогресс не сохранится.") + "</p></section>";
  }
  const HELP = [["Забег сквозь туман", "Между домом и другими местами герой бежит сам. Палец слева или справа, A и D: уклониться. Стреляет только круглая кнопка, всегда в ближайшего зомби. Здоровье то же, что и в игре, броня бережёт его и здесь. С собой только то, что в руках: оружие, нож и аптечка. Перед дорогой пустую руку можно наполнить одним касанием, прямо со склада. Чем ближе зомби, тем проще попасть, а после промаха можно выстрелить ещё раз. Когда на дороге никого не останется, бежать больше не нужно, и откроются места дальше"], ["Кухня", "На плите в доме готовят блюда. Каждое даёт усиление на несколько минут: быстрее бег, больше здоровья, сильнее удар. Действует только последнее блюдо, и в забеге тоже"], ["Дом", "В шкафу хранят одежду и броню: «Надеть лучшее» переоденет вас сразу. На диване восстанавливают здоровье"], ["Ресурсы", "Всё отрастает примерно за 12 минут игры. Если вернуться раньше, часть деревьев, руды и кустов ещё не выросла"], ["Деревья", "Каждое дерево можно срубить топором. Дома растут только сосны. Берёзы ищите в Сосновом бору, дубы на Тихой ферме, клёны в городке и у больницы"], ["Закрытые двери", "Доски отрывают ломом, решётки режут дисковой пилой с отрезным диском. Для решёток нужен «Взломщик» 3 ступени, для сейфов 5"], ["Обыск", "Кнопка с лупой: шкафы, холодильники, багажники, полки. Что видно на полке, то и лежит внутри"], ["Этажи", "По лестнице просто идите, вверх или вниз"], ["Городок и больница", "Без каски, бронежилета и оружия там долго не прожить. Шум собирает зомби со всей улицы"], ["Навыки", "За каждый уровень даётся очко. Кнопка со звездой, K: шесть навыков по десять ступеней. Первые пять ступеней стоят по одному очку, остальные по два"], ["Крафт", "Кнопка с инструментами: простые вещи, которые делают руками, верстак и малая полка. Печь, столярный стол, оружейный верстак, сирену и рацию создают на верстаке. Стены и большие полки в окне стройки"], ["Огнестрел", "Отдельная кнопка с оружием, Q. Герой сам целится в ближнего врага. Число на кнопке показывает, сколько выстрелов осталось, промах тоже считается. Потом оружие ломается, и нужно новое. Точнее всего стрелять вблизи, стоя или пригнувшись"], ["Самопал", "Собирается руками из бревна, гвоздей, болта и изоленты. Хватает на 8 выстрелов, зато можно сделать где угодно"], ["Станции", "Печь, столярный стол, верстаки, плита и костёр делают вещь сразу, ждать не нужно. Материалы они сами берут со склада и из рюкзака. Число на карточке показывает, сколько можно сделать сейчас. Удерживайте плюс, чтобы набрать много"], ["Стройка", "Кнопка с кирпичами на базе. Выберите вещь и нажмите «Разместить»: база откроется сверху. Вещь тянут пальцем, «Повернуть» поворачивает её. Два пальца приближают и отдаляют. «Переставить вещи»: всё, что уже стоит, и мебель старого дома можно передвинуть, повернуть или починить"], ["Переставить вещи", "Кнопка в окне стройки. Коснитесь того, что уже стоит, чтобы передвинуть, повернуть, починить или убрать"], ["Стены", "Подойдите к стене, чтобы улучшить или починить её. Сломанную стену дома и обломки своей можно собрать заново. Стреляют через бойницы и окна"], ["Орда", "Зовите её сиреной, когда готовы. Враги приходят с одной стороны и ломают стены. Обломки остаются на месте, собрать их заново вдвое дешевле"], ["Движение", "Джойстик, на компьютере WASD"], ["Удар", "Круглая кнопка с оружием, пробел. Удерживайте, чтобы бить подряд"], ["Действие", "Кнопка с рукой, E: собрать, обыскать, открыть"], ["Тише", "Ящик скрипит, и враги рядом могут услышать. Пригнитесь, чтобы открыть его тише"], ["Пригнуться", "Кнопка с фигурой, Ctrl или X. Вас хуже замечают, первый удар сильнее"], ["Авто", "F: герой сам собирает всё вокруг и защищается"], ["Инструменты", "Ветки, камни и траву берут руками. Для сосен нужен топор, для валунов и руды кирка"], ["Еда и вода", "Если они на нуле, здоровье тает. Сытый герой лечится сам"], ["Зелёная граница", "Дойдите до неё и перейдите, чтобы выбрать другое место. Других выходов нет"], ["Клавиши", "I рюкзак, C крафт, B стройка, J журнал, H лечение, Esc закрыть. В стройке: R повернуть, Enter поставить, Esc отмена"]];
  function creator() {
    const row = (k, label, icon, n) => '<div class="pickrow"><span>' + label + "</span>" + btn("look:" + k + ":-1:" + n, glyph("prev")) + "<b>" + glyph(icon) + "</b>" + btn("look:" + k + ":1:" + n, glyph("next")) + "</div>";
    return '<section class="creator"><div class="sex">' + btn("sex:0", "Мужчина", look.sex ? "" : "on") + btn("sex:1", "Женщина", look.sex ? "on" : "") + '</div><div class="side">' + row("skin", "Цвет кожи", "hand", LOOKS.skin.length) + row("tone", "Цвет волос", "brush", LOOKS.tone.length) + '</div><div class="figure"></div><div class="side">' + row("hair", "Причёска", "hair", LOOKS.hair.length) + (look.sex ? "" : row("beard", "Борода", "beard", LOOKS.beard.length)) + '</div><div class="sign"><input id="nick" maxlength="14" aria-label="Имя героя" value="' + cap(look.name) + '" />' + btn("accept", "Принять", "gold") + "</div></section>";
  }
  HELP.splice(1, 0, ["Толпа в тумане", "Кто стоит спиной, вас ещё не заметил. Кто поднял руки, идёт к вам. В последний миг он уже не свернёт: тогда и уходите в сторону. Бегуна слышно раньше, чем видно. В траве могут ползти и лежать. О бревно можно споткнуться, а за стогом могут ждать. Убитые идут в счёт дороги, только если вы добрались до конца. На велосипеде всё быстрее: догоняют и сбоку, а руль слушается не сразу"]);
  HELP.unshift(["Большие здания", "Когда у вас живут " + CROWD + " человек, двор становится посёлком: места больше, и в окне стройки появляются большой склад, плавильня, кузница и лесопилка. Каждое здание встаёт вместо старых полок и станков. Их разберут сами, материал вернётся целиком, вещи и уровни останутся. Старые станки никто не заставляет менять"], ["Заказы", "Каждый, кто живёт у вас, берёт заказы на своём станке: плотник пилит, шахтёр плавит, оружейник куёт, Галина готовит, механик возится в гараже. Скажите только, сколько нужно: до трёх заказов подряд, до " + MOST + " штук в каждом. Мастер работает и тогда, когда вас нет. Материалы он берёт со склада и из рюкзака, готовое кладёт на склад. Кнопка «Держать»: столько штук всегда будет лежать наготове. В больших зданиях посёлка заказ вдвое быстрее и на пятую часть дешевле. Оружие оружейник собирает тогда, когда вы сами собрали его пару раз. Кто чем занят и чего не хватает, видно в окне «Посёлок», на странице «Работа»"], ["Работа", "Руками вещь готова за пару секунд. За верстаком и столярным столом герой работает сам, пока стоит рядом. Отойдёте, и начатое подождёт: нажмите кнопку руки, и работа пойдёт дальше. В печи и на плите огонь работает один, но только пока вы дома"]);
  HELP.unshift(["Посёлок", "Каждый, кто живёт у вас, тоже ест: " + EATS + " еды в день, а день длится " + DAY / 60 + " минут игры. Еду они сами берут со склада, сначала ту, что проще. Вверху справа видно, сколько у вас людей, сколько еды и на сколько её хватит. Коснитесь этих чисел: там видно, кто чего хочет, и можно закрыть еду, которую нельзя брать. Довольные чаще делают подарки, голодные перестают работать, но никто не уходит"], ["Грядки и куры", "Грядку разбивают в окне стройки, до четырёх. Подойдите к ней и выберите, что посеять: картошка, капуста, кукуруза или тыква, одна штука на семена. Семена растут на Тихой ферме. Урожай созревает за день посёлка, растёт и без вас. Одному достаётся половина, с Галиной весь: она сама собирает и сеет снова. Зомби вытаптывают грядки, прячьте их за стенами. Курятник ставят там же: пять кур несут яйца, пока на складе есть кукуруза"], ["Общий котёл", "Собирается на верстаке. Горячее из котла нравится всем больше, чем еда из банки, и продуктов уходит меньше. Включите «Каждый день», и он будет варить сам"]);
  HELP.unshift(["Выжившие", "Дым, стук, гудки, голос в эфире или мигающий свет: где-то рядом живой человек. Освободите его и позовите к себе: к тропе вы прорвётесь вдвоём, он сражается рядом с вами. Если он упадёт, подойдите и нажмите кнопку с рукой. Скажете «Не сейчас», и он подождёт у своей двери. Дома покажите ему место для палатки. Подойдите к нему и нажмите кнопку с рукой, и он скажет, что ему нужно"]);
  HELP.unshift(["Велосипед", "До депо, фермы, больницы и городка пешком не дойти, туда едут на велосипеде. Два колеса и цепь очень редко попадаются в ящиках Соснового бора и карьера, а иногда в траве ржавеет старый велосипед или тележка. Собирают его на верстаке. Он стоит дома и ждёт у границы, когда вы на нём приехали. В багажнике 15 ячеек"]);
  HELP.unshift(["Машины", "Сзади открывается багажник, у двери водителя можно сесть. Кто не видел, как вы сели, тот вас не найдёт, а кто видел, вытащит через несколько секунд. Сигнал собирает к машине всех вокруг: так уводят толпу. С любой другой стороны держите кнопку руки и ведите джойстиком: машина катится, и ею можно перегородить проход."]);
  HELP.unshift(["Гараж", "Ставится в окне стройки, как шахта, передом туда, где есть место для выезда. Велосипед сам переезжает под крышу и едет чуть быстрее. На верстаке в гараже делают большой короб: 20 ячеек вместо 15. С механиком гараж улучшают до 2 уровня: там собирают мотоцикл, куют разводной ключ и гонят бензин из кукурузы, а на 3 уровне чинят «Гром». Когда гараж переставляют, всё, что в нём стоит, переезжает вместе с ним. Разобрать его можно, пока в нём нет мотоцикла"]);
  HELP.unshift(["Мотоцикл", "Он вдвое вместительнее велосипеда и намного быстрее. Одна канистра бензина уходит на всю вылазку, туда и обратно. Где дорога уже свободна, бензин не тратится. Канистры попадаются в багажниках, в гаражах и в ящиках депо. Перед дальней дорогой в окне сборов выберите, на чём ехать. В тумане мотоцикл сбивает мелких зомби, но каждый удар отнимает немного здоровья. Громилу и дерево объезжайте: вылетите из седла"]);
  HELP.unshift(["«Гром»", "Постройте автобокс и закатите туда машину со двора: держите кнопку руки и ведите. Ей нужны шесть деталей, они лежат в карьере, депо, на ферме, в городке и в больнице, а для двигателя ещё и схема. Ставят их у самой машины, в любом порядке, когда гараж 3 уровня и механик живёт у вас. На поездку сквозь туман уходят две канистры, зато мест 60. В тумане машина давит мелких, а громилы, деревья и камни мнут железо. Если она заглохнет, дальше вы бежите сами, а механик привезёт её домой. Чинят её сталью. Там же вешают таран, броню и всё остальное"]);
  HELP.unshift(["Сборы", "Перед каждой вылазкой слева лежит всё, что есть дома, по классам: лучшее первым, а число показывает выстрелы, запас прочности или сколько штук. Одно касание берёт вещь, справа касание возвращает её домой. Коснитесь пустого места, и слева останется только то, что туда подходит. Нож нужен только в тумане: он спасёт от захвата один раз"]);
  HELP.unshift(["Кувырок", "Быстро нажмите «Пригнуться» два раза (X или Ctrl): герой катится туда, куда тянет джойстик, и удар проходит мимо. Когда враг замахивается, вокруг него растёт красный круг. Успейте, пока он не заполнился. Кувырок стоит немного воды и еды: сейчас %WATER и %FOOD. Без сил не получится, поэтому ешьте и пейте. Полторы секунды после кувырка герой не приседает, чтобы лишнее нажатие не мешало в бою"], ["Склад", "Всё, что вы приносите домой, само ложится на полки. То, что вы взяли с собой из дома, остаётся в рюкзаке. По полкам видно, сколько занято. Подойдите к любой: круглые кнопки покажут только материалы, оружие, еду или одежду. Чтобы взять вещь, коснитесь её дважды или перетащите. Нет места: поставьте ещё полку"], ["Костёр", "Подойдите и нажмите кнопку с огнём. Нужно сырое мясо и любое бревно, одного хватает на три куска. Жареное сытно и лечит, от сырого плохо"]);
  function dialog() {
    const d = store;
    // list: several short pieces of news, each with its sign.
    const told = d.list ? '<ul class="tell">' + d.list.map(([k, t]) => "<li>" + sign(k) + "<span>" + t + "</span></li>").join("") + "</ul>" : "<p>" + d.text + "</p>";
    return '<section class="plan narrow dialog' + (d.list ? " told" : "") + '"><h1>' + d.title + "</h1>" + told + '<div class="stack">' + d.actions.map(([label], i) => btn("choose:" + i, label, i ? "" : "gold")).join("") + "</div></section>";
  }
  const VIEWS = { home: homely, packing: () => kit.view(), bag: () => inventory() + hero(), store: () => inventory() + container(), craft: crafting, journal, map: district, settings, look: creator, dialog, wall: fortress, mend: broken, village: () => g.settle.view({ art, btn }), pot: () => g.settle.pot({ art, btn }), trade: () => g.trade.view({ art, glyph }), field: () => g.plots.view({ art, btn }), stock: () => inventory() + stock(), bigger, fire: hearth, skills, help: () => '<section class="plan help"><header>' + glyph("journal") + "<h2>Как играть</h2></header><dl>" + HELP.map(([a, b]) => "<dt>" + a + "</dt><dd>" + b.replace("%WATER", rollCost(s).water).replace("%FOOD", rollCost(s).food) + "</dd>").join("") + "</dl></section>" };
  // ---------- by hand ----------
  // Out of the backpack a thing takes him about two seconds, see labor.js: the window stays open, the button fills, and the next
  // tap on it stops him. Nothing is taken before a piece is ready, so nothing is lost whatever he does.
  // hand: { op: the button, k, n: so many times, done, t, all: seconds for one, then: what happens then }.
  let hand = null, knock = 0;
  const SOFT = { bandage: "bandage", cloth: "rummage", rope: "rummage", pack: "rummage", cap: "rummage", med: "bandage", roast: "fire", axe: "rasp", pick: "rasp", spear: "rasp", knife: "rasp" };
  function begin(op, k, n, all, then) { hand = { op, k, n, done: 0, t: 0, all, then }; knock = 0; }
  // The button he works with: it fills, and says what the next tap does.
  function dress() {
    const h = hand, b = h && root.querySelector('[data-op="' + h.op + '"]');
    if (!b) return;
    b.disabled = false;
    b.classList.add("busy");
    if (h.op.startsWith("kit")) b.insertAdjacentHTML("afterbegin", '<i class="flow"></i>');
    else b.innerHTML = '<i class="flow"></i><span>' + (h.k === "roast" ? "Жарю" : h.k === "trunk" ? "Собираю" : "Делаю") + (h.n > 1 && h.k !== "roast" ? ": " + (h.done + 1) + " из " + h.n : "") + "<small>стоп</small></span>";
  }
  function work(dt) {
    const h = hand;
    h.t += dt;
    if ((knock -= dt) < 0) { knock = 0.55; play(SOFT[h.k] || "nail", 0.35); }
    const fill = root.querySelector(".busy .flow");
    if (fill) fill.style.width = Math.min(100, (100 * h.t) / h.all).toFixed(1) + "%";
    // The window is not drawn anew under a finger.
    if (h.t < h.all || pressed()) return;
    h.t = 0;
    const was = spots(h.k), n = h.then(h);
    // There is no room for it, or he does something else now.
    if (hand !== h || !mode) return;
    if (!n || ++h.done >= h.n) hand = null;
    if (n) finished(h.k, n, was);
    render();
    if (n) fly();
  }
  // What the gold button does: by hand at once, at a station so long as it takes him, see labor.js. Two quick taps are one.
  function make() {
    const now = performance.now(), quick = now - lately < 260;
    lately = now;
    if (quick) return;
    if (hand) return void (hand = null);
    const k = recipe, n = RECIPES[k] && many(k) ? Math.max(1, Math.min(times, most(s, k) || 1)) : 1;
    if (BUILDS[k]) {
      const set = () => { close(); g.place(k); };
      return BUILDS[k].hand ? begin("make", k, 1, labor.handOf(k), set) : set();
    }
    // A weapon he puts together himself, on the table.
    if (g.table?.has(k)) return g.table.open(k);
    if (!WHO[tab]) return begin("make", k, n, labor.handOf(k), () => { times = Math.max(1, times - 1); return g.craft(k, 1); });
    if (labor.ownOf(k)) { times = 1; return g.toil(tab, k, n); }
    const was = spots(k), got = g.craft(k, 1);
    if (got) { finished(k, got, was); render(); fly(); }
  }
  // The answer stays for a moment: how many, and where they lie now.
  let fading = 0;
  function finished(k, n, was) {
    const now = spots(k);
    answered(k, n, Object.keys(now).filter((w) => now[w] > was[w]));
  }
  function answered(k, n, to) {
    made = { k, n, to };
    clearTimeout(fading);
    fading = setTimeout(() => { made = null; if (["craft", "fire"].includes(mode)) redraw(); }, 2400);
  }
  // The new thing flies to where it lies now, and the number there jumps.
  function fly() {
    const from = root.querySelector(".blue > .art, .spit i"), to = root.querySelector(".have .new");
    if (!from?.animate || !to || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const el = document.createElement("div"), at = (e, size) => { const r = e.getBoundingClientRect(); return "translate(" + (r.left + r.width / 2) + "px," + (r.top + r.height / 2) + "px) translate(-50%,-50%) scale(" + size + ")"; };
    el.className = "drag";
    el.innerHTML = art(made.k);
    root.append(el);
    el.animate([{ transform: at(from, 0.9) }, { transform: at(from, 1.2), offset: 0.3 }, { transform: at(to, 0.3), opacity: 0.5 }], { duration: 560, easing: "ease-in-out" }).onfinish = () => el.remove();
  }
  // Only the plan anew: the list beside it stays where it is.
  function redraw() {
    const t = document.createElement("template");
    t.innerHTML = VIEWS[mode]();
    for (const q of [".plan", ".pit"]) { const old = root.querySelector(q), now = t.content.querySelector(q); if (old && now) old.replaceWith(now); }
    settle();
  }
  // A list of materials that is longer than its place shows that it goes on.
  const settle = () => { root.querySelectorAll(".mats").forEach((e) => e.classList.toggle("rolls", e.scrollHeight > e.clientHeight + 10)); dress(); };
  function render() {
    const scroll = root.querySelector(".list,.bin")?.scrollTop;
    const lockedOpen = mode === "look" || mode === "dialog";
    root.className = "view-" + mode;
    root.innerHTML = '<div class="window">' + VIEWS[mode]() + "</div>" + (lockedOpen ? "" : '<button id="close" data-op="close">' + glyph("close") + "<span>Закрыть</span></button>");
    const list = root.querySelector(".list,.bin"), mats = root.querySelector(".plan .mats");
    if (list && scroll) list.scrollTop = scroll;
    if (mats) (mats.onscroll = () => mats.classList.toggle("below", mats.scrollHeight - mats.clientHeight - mats.scrollTop > 6))();
    settle();
    const figure = root.querySelector(".figure");
    if (figure) g.figure(figure, mode === "look" ? look : null);
    if (mode === "packing") kit.after();
    seen = busy() ? g.orders.sum(tab) : "";
  }
  // ---------- time in a window ----------
  // The world stands still while a window is open, but not his hands, and at home not the fire and the masters either: at a
  // station he sees how it goes on, as long as something goes on there. Only the numbers change, and the window is drawn anew
  // when something has become ready.
  let seen = "", glance = 0, held = -1e9;
  // A finger is on the glass. Should its end never be told, that is forgotten after a while.
  const pressed = () => performance.now() - held < 1500;
  const busy = () => mode === "craft" && !!WHO[tab];
  root.addEventListener("pointerdown", () => (held = performance.now()), true);
  for (const type of ["pointerup", "pointercancel"]) window.addEventListener(type, () => (held = -1e9));
  function tick(dt) {
    const on = !!hand || (busy() && g.orders.alive(tab));
    if (hand) work(dt);
    if (on) g.flow(dt);
    // The last piece ends it, and that is to be seen as well.
    if (!busy() || (glance -= dt) > 0) return;
    glance = 0.2;
    if (g.orders.sum(tab) === seen) g.orders.live(tab, root); else if (!pressed() && !hold) render();
  }
  // Something of his own has become ready over the fire while he looks at it.
  function ready2(k, n, home) { if (busy() && recipe === k) answered(k, n, [home ? "chest" : "bag"]); }
  let fresh = false, since = 0;
  function open(id, o = {}) {
    g.pause();
    fresh = true;
    since = performance.now();
    if (!mode && id !== "dialog") play(id === "store" ? "crate" : "open");
    // One window may follow another: the first one still has to finish.
    const done = onClose;
    onClose = null;
    done?.();
    mode = id;
    hand = null;
    sel = tapped = made = null;
    trash = false;
    sift = "all";
    word = "";
    lately = -1e3;
    onClose = o.onClose || null;
    if (["store", "dialog", "wall", "mend"].includes(id)) store = o;
    // The story may ask for several at once.
    times = Math.max(1, o.times || 1);
    // What was done at an old station is done in the big building that stands in its place.
    if (id === "craft") { part = ""; if (o.tab) tab = STANDS[o.tab] && replaced(s, o.tab) ? STANDS[o.tab][0] : o.tab; if (o.recipe) recipe = o.recipe; }
    if (id === "journal") page = s.step >= STEPS.length ? CHAPTERS.length - 1 : STEPS[s.step].chapter;
    if (id === "map") g.warm(place = o.place ?? s.zone);
    if (id === "look") look = { sex: 0, skin: 0, tone: 0, hair: 0, beard: 2, name: "Выживший", ...s.look };
    root.hidden = false;
    render();
  }
  function close(force) {
    if (!mode || (!force && (mode === "look" || mode === "dialog"))) return;
    const done = onClose, was = mode;
    mode = store = onClose = hand = null;
    root.hidden = true;
    root.innerHTML = "";
    g.figure(null);
    if (was !== "dialog") play("drop");
    done?.();
    g.resume();
  }
  // Finding loot counts for the campaign, moving things at home does not.
  function tracked(fn) {
    const mine = () => { const m = {}; for (const o of [...s.bag, ...Object.values(s.gear)]) if (o) m[o.k] = (m[o.k] || 0) + o.n; return m; };
    const before = mine(), armed = s.gear.weapon, r = fn();
    if (mode === "store" && store.loot) for (const [k, n] of Object.entries(mine())) if (n > (before[k] || 0)) note(s, "get:" + k, n - (before[k] || 0));
    if (s.gear.weapon && s.gear.weapon !== armed) note(s, "equip:weapon");
    g.changed();
    return r;
  }
  // The wardrobe takes clothes and armour only.
  const fitsIn = (o) => !store?.only || !o || store.only.includes(ITEMS[o.k].slot) || (g.say("Сюда кладут только одежду, броню и рюкзаки"), false);
  function transfer(a, b) {
    if (mode === "packing") return void kit.move(a, b);
    const o = at(a);
    if (!o || same(a, b)) return false;
    // Changing places works both ways, so both things have to fit.
    if (mode === "store" && ((b[0] === "store" && a[0] !== "store" && !fitsIn(o)) || (a[0] === "store" && b[0] === "bag" && at(b)?.k !== o.k && !fitsIn(at(b))))) return false;
    let ok = false;
    // On the shelves everything finds its place by itself, and what comes from there takes the place he chose.
    if (mode === "stock" && (athome(a[0]) || athome(b[0]))) { if (a[0] === "bag") putAway(a); else if (b[0] === "bag") fetch(a, b[1]); return false; }
    // Dropped somewhere beside the cells.
    if (b[1] === undefined) return false;
    tracked(() => {
      if (b[0] === "gear") {
        if (a[0] !== "gear" && slotOf(o.k) === b[1]) ok = equip(s, listOf(a[0]), +a[1]);
      } else if (a[0] === "gear") {
        const to = listOf(b[0]), t = to[b[1]];
        ok = t ? (slotOf(t.k) === a[1] ? equip(s, to, +b[1]) : false) : unequip(s, a[1], to, +b[1]);
        if (!ok && a[1] === "back") g.say("Сначала освободите рюкзак");
      } else ok = shift(listOf(a[0]), +a[1], listOf(b[0]), +b[1]);
    });
    if (ok) play(b[0] === "gear" ? "equip" : "drop");
    return ok;
  }
  const athome = (where) => ["store", "chest", "closet"].includes(where);
  // One thing onto the shelves, or as much of it as finds a place.
  function putAway(ref) {
    const list = listOf(ref[0]), o = list[ref[1]], hung = sumOf(s.closet, o.k), rest = tracked(() => { const n = stow(s, o.k, o.n, o.w); list[ref[1]] = n ? { ...o, n } : null; return n; });
    play(rest ? "full" : "drop");
    word = rest ? "<b>Склад полон.</b> " + wider(s) + ", и места станет больше." : sumOf(s.closet, o.k) > hung ? "<b>" + ITEMS[o.k].name + "</b> теперь в шкафу для одежды." : "";
  }
  // From the shelves or the wardrobe into the backpack. j: the cell he let go of it over, if there is room.
  function fetch(ref, j) {
    const list = listOf(ref[0]), i = +ref[1], o = list[i], free = j !== undefined && (!s.bag[j] || s.bag[j].k === o.k);
    const rest = tracked(() => { if (free) shift(list, i, s.bag, +j); if (list[i]) { const one = [list[i]]; pour(one, 1, s.bag, slotCount(s)); list[i] = one[0]; } const n = list[i]?.n || 0; arrange(s); return n; });
    play(rest ? "full" : "drop");
    word = rest ? "<b>Рюкзак полон.</b> Сначала уберите из него лишнее." : "";
  }
  function quick(ref) {
    const o = at(ref);
    if (!o) return;
    if (mode === "stock") { (ref[0] === "bag" ? putAway : fetch)(ref);
    } else if (mode === "store") {
      if (ref[0] !== "store" && !fitsIn(o)) return;
      const from = listOf(ref[0]), to = ref[0] === "store" ? s.bag : store.list, limit = ref[0] === "store" ? slotCount(s) : store.list.length, one = [o];
      tracked(() => { if (!pour(one, 1, to, limit)) g.say(ref[0] === "store" ? "Ваш инвентарь полон" : store.only ? "Шкаф полон" : "Ящик полон"); from[ref[1]] = one[0]; });
      play("drop");
    } else useItem(ref);
    sel = null;
  }
  function useItem(ref) {
    const o = at(ref), it = ITEMS[o.k];
    if (ref[0] === "gear" && it.slot) {
      if (tracked(() => unequip(s, ref[1]))) play("equip");
      else g.say(ref[1] === "back" ? "Сначала освободите рюкзак" : "Ваш инвентарь полон");
      sel = null;
    } else if (it.slot) {
      if (tracked(() => don(listOf(ref[0]), +ref[1]))) play("equip");
      else if (it.slot === "back") return void g.say("Сначала освободите нижние ряды рюкзака");
      sel = mode === "stock" ? null : ["gear", it.slot];
      if (mode === "stock") word = "<b>" + it.name + ":</b> " + ({ weapon: "уже в руках", gun: "уже в руках", knife: "уже на поясе" }[it.slot] || "уже на вас") + ".";
    } else if (it.food || it.water || it.hp) eat(ref);
  }
  // Eats, drinks or heals, from the backpack or straight from the shelves. There the next one of its kind is chosen.
  function eat(ref) {
    const list = ref[0] === "gear" ? s.gear : listOf(ref[0]), { k, n } = at(ref);
    g.consume(list, ref[1]);
    if (at(ref)?.k === k && at(ref).n === n) return;
    if (athome(ref[0])) { arrange(s); g.changed(); }
    if (mode === "stock" || mode === "fire") word = "Еда " + Math.round(s.food) + ", вода " + Math.round(s.water) + ", здоровье " + Math.ceil(s.hp) + " из " + maxHp(s) + ".";
    if (at(ref)?.k !== k) { const i = mode === "stock" && athome(ref[0]) ? s.chest.findIndex((o) => o?.k === k) : -1; sel = i < 0 ? null : ["store", i]; }
  }
  function run(op) {
    const [cmd, a, b, n] = op.split(":");
    if (!["trash", "reset", "demolish"].includes(cmd)) trash = false;
    word = "";
    tapped = null;
    if (cmd === "close") return close();
    // What he makes by hand he leaves as soon as he does something else.
    if (hand && op !== hand.op) hand = null;
    if (cmd === "kit" && a === "make" && RECIPES[b]) { if (hand) hand = null; else begin(op, b, 1, labor.handOf(b), () => { hand = null; kit.run(a, b); }); return render(); }
    if (cmd === "kit") return kit.run(a, b);
    if (cmd === "town" && !g.settle.run(a, b, n)) return;
    if (cmd === "plot" && !g.plots.run(a, b)) return;
    // The orders at a station, see orders.js. What he has touched once is forgotten with the next tap elsewhere. What waits half
    // done at it he goes on with.
    if (cmd === "order" && a === "go") return g.toil(tab);
    if (cmd === "order") { g.orders.run(a, b, n, { recipe, times, tab }); g.changed(); return mode && render(); }
    g.orders.calm();
    if (cmd === "trade" && !g.trade.run(a)) return;
    if (cmd === "use") useItem(sel);
    else if (cmd === "split") { if (split(listOf(sel[0]), sel[0] === "bag" ? slotCount(s) : listOf(sel[0]).length, +sel[1])) play("drop"); else g.say("Нет свободной ячейки"); }
    else if (cmd === "sort") { tidy(s.bag, slotCount(s)); sel = null; play("drop"); }
    else if (cmd === "sortstore") { tidy(store.list, store.list.length); sel = null; play("drop"); }
    else if (cmd === "trash") {
      // What there is only one of in the whole world is not thrown away, not even with two taps.
      if (ITEMS[(sel[0] === "gear" ? s.gear[sel[1]] : listOf(sel[0])[sel[1]])?.k]?.dear) { play("full"); g.say("Такой второй не найти. Пусть лежит"); }
      else if (!trash) trash = true;
      else {
        trash = false;
        if (sel[0] === "gear") { if (sel[1] === "back" && s.bag.slice(POCKETS).some(Boolean)) g.say("Сначала освободите рюкзак"); else s.gear[sel[1]] = null; }
        else listOf(sel[0])[sel[1]] = null;
        if (mode === "stock") arrange(s);
        sel = null;
        play("drop");
        g.changed();
      }
    } else if (cmd === "takeall") { const all = tracked(() => pour(store.list, store.list.length, s.bag, slotCount(s))); play("pick"); if (all && (store.loot || store.once)) return close(); if (!all) g.say("Ваш инвентарь полон"); }
    else if (cmd === "putall") { if (!tracked(() => pour(s.bag, slotCount(s), store.list, store.list.length, (o) => (store.only ? !store.only.includes(ITEMS[o.k].slot) : ITEMS[o.k].slot === "weapon" || isGun(o.k))))) g.say(store.only ? "Шкаф полон" : "Ящик полон"); play("drop"); }
    else if (cmd === "dress") { if (tracked(() => dress(s))) { play("equip"); g.say("Надето лучшее из того, что есть"); } else g.say("На вас уже лучшее"); }
    else if (cmd === "recipe") { recipe = a; times = 1; made = null; part = ""; }
    // One of the five parts of the motorcycle: where does it lie?
    else if (cmd === "part") { part = a; play("click"); return redraw(); }
    // The car: a look at one of its parts or colours, or something is done to it before his eyes.
    else if (cmd === "grom") { if (a === "see") { part = b; play("click"); return redraw(); } close(); return g.garage(b === undefined ? a : a + ":" + b); }
    // The second bay of the garage grows before his eyes: the window makes room for it.
    else if (cmd === "raise" && tab === "garage") { if (!g.improve(built(s, tab), raise)) return void play("full"); close(); return g.grown(true); }
    else if (cmd === "raise") { if (g.improve(built(s, tab), raise)) { play("level"); g.say(BUILDS[tab].name + ": уровень " + levelOf(s, tab)); } }
    else if (cmd === "trunk") { if (hand) hand = null; else begin("trunk", "trunk", 1, labor.FIT, () => { if (!addTrunk(s)) return 0; g.fitted(); return 1; }); }
    else if (cmd === "strengthen") g.strengthen();
    else if (cmd === "seek") { s.track = a; close(); return g.changed(); }
    // Only the plan changes, the list stays where it is.
    else if (cmd === "times") { times = Math.max(1, +a); play("click"); return redraw(); }
    // Five pieces fit on the spit.
    else if (cmd === "roast") { if (hand) hand = null; else { let left = Math.min(times, pit.most(s)); begin("roast", "roast", Math.ceil(left / 5), labor.ROAST, () => { const n = g.roast(Math.min(5, left)); left -= 5; times = Math.max(1, left); return typeof n === "number" ? n : 0; }); } }
    else if (cmd === "unload") { const { lack } = tracked(() => unload(s, true)); play(lack.length ? "full" : "drop"); word = lack.length ? "<b>Склад полон.</b> Часть вещей осталась " + where(lack) + ". " + wider(s) + "." : "<b>Всё на складе.</b> Оружие и инструменты остались при вас."; sel = null; }
    else if (cmd === "sift") { sift = a; if (sel && sel[0] !== "bag") sel = null; }
    else if (cmd === "fetch") { quick(sel); sel = null; }
    else if (cmd === "bigger") { play("click"); return open("bigger"); }
    else if (cmd === "enlarge") { if (g.improve(barnOf(s), raise)) { arrange(s); play("level"); g.say("Большой склад: мест " + room(s)); g.changed(); } else play("full"); return open("stock"); }
    else if (cmd === "more") { const k = nextShelf(); play("click"); return open("craft", { tab: madeAt(k), recipe: k }); }
    else if (cmd === "eat") { const i = s.bag.findIndex((o) => o?.k === a); eat(i < 0 ? ["chest", s.chest.findIndex((o) => o?.k === a)] : ["bag", i]); }
    else if (cmd === "learn") { if (learn(s, a)) play(rank(s, a) % 5 ? "task" : "level"); }
    else if (cmd === "mend") play(mend(s, at(sel)) ? "craft" : "full");
    else if (cmd === "arrange") { close(); return g.place(); }
    else if (cmd === "make") { make(); if (!mode) return; }
    else if (cmd === "grade") { if (g.improve(store.wall, upgrade)) { play("build"); g.graded(); } }
    else if (cmd === "fix") { if (g.improve(store.wall, repair)) play("build"); }
    else if (cmd === "fixall") {
      const hurt = s.built.filter((v) => isFort(v) && v.hp < fortHp(v, s)), n = hurt.filter((v) => g.improve(v, repair)).length;
      play(n ? "build" : "full");
      g.say(n === hurt.length ? "Все стены починены" : "Починено " + n + " из " + hurt.length + ", не хватает материалов");
    } else if (cmd === "demolish") { if (!trash) trash = true; else { const b = store.wall; close(); return g.demolish(b); } }
    else if (cmd === "job") { const { jobs, run: fn } = store, job = jobs.find((v) => v.k === a); close(); return fn(a, job.o); }
    else if (cmd === "page") page = +a;
    else if (cmd === "house") return open("home");
    else if (cmd === "trace") { s.track = a; g.say("Метка ведёт: " + (lines(s).find((v) => v.line === a)?.text.toLowerCase() || "")); }
    else if (cmd === "place") { place = +a; if (!closed(place)) g.warm(place); }
    else if (cmd === "far") place = -1;
    else if (cmd === "tomap") { mode = "map"; sel = null; }
    else if (cmd === "depart") { const to = place; close(); g.travel(to); return; }
    else if (cmd === "go") {
      if (packs()) { mode = "packing"; sel = null; kit.begin(); fresh = true; since = performance.now(); play("open"); }
      else { const to = place; close(); if (to !== s.zone) g.travel(to); return; }
    }
    else if (cmd === "help") mode = "help";
    else if (cmd === "face") return open("look");
    else if (cmd === "full") return g.fullscreen();
    else if (cmd === "leave") return g.leave();
    else if (cmd === "trial") { close(); return g.trial(); }
    else if (cmd === "steady") s.steady = !s.steady;
    else if (cmd === "reset") { if (trash) return g.reset(); trash = true; }
    else if (cmd === "sex") { look.sex = +a; look.hair = look.sex ? 4 : 0; }
    else if (cmd === "look") look[a] = (look[a] + +b + +n) % n;
    else if (cmd === "accept") { const first = !s.look; s.look = { ...look, name: root.querySelector("#nick").value.trim() || "Выживший" }; play("task"); g.changed(true); close(true); return first && g.begin?.(); }
    else if (cmd === "choose") { const fn = store.actions[+a][1]; close(true); return fn?.(); }
    if (!["make", "use", "split", "sort", "trash", "learn", "mend", "raise", "trunk", "roast", "unload", "fetch", "eat"].includes(cmd)) play("click");
    g.changed();
    if (mode) render();
  }
  // The finger that opened a window is still on the glass. What it leaves behind when it goes up is no tap on the button
  // that has just appeared under it, and neither is the second of two quick taps. Keys and tests have no finger: detail is 0.
  root.addEventListener("pointerdown", () => (fresh = false), true);
  root.addEventListener("click", (e) => {
    if (e.detail && (fresh || performance.now() - since < 300)) return;
    const b = e.target.closest("[data-op]");
    // The finger has counted already.
    if (hold?.ran) return release();
    if (!b || b.disabled) return;
    if (mode === "look") look.name = root.querySelector("#nick").value;
    run(b.dataset.op);
  });
  root.addEventListener("input", (e) => {
    const k = e.target.dataset.volume;
    if (!k) return;
    s.sound[k] = +e.target.value;
    setVolume(s.sound);
  });
  // While one finger is down the browser makes no click of another one, and after a walk over the border the thumb still
  // rests on the stick. So a second finger counts at once, as on the buttons of the game, but not on what has just come up.
  root.addEventListener("pointerdown", (e) => {
    const b = e.target.closest("[data-op]");
    if (e.isPrimary || e.pointerType === "mouse" || !b || b.disabled || b.matches(".step") || e.target.closest("[data-slot]") || performance.now() - since < 400) return;
    e.preventDefault();
    b.click();
  });
  // A finger that stays on minus or plus counts on, faster and faster.
  let hold = null;
  root.addEventListener("pointerdown", (e) => {
    const b = e.target.closest(".step"), now = Math.min(times, top()) || 1;
    release();
    if (!b || b.disabled || e.button) return;
    const by = Math.sign(b.dataset.op.split(":")[1] - now), mine = (hold = { by, id: e.pointerId, wait: 130 });
    const on = () => {
      const n = Math.min(times, top()) + by;
      if (hold !== mine || !mode || n < 1 || n > top()) return;
      mine.ran = true;
      times = n;
      play("click");
      redraw();
      mine.timer = setTimeout(on, (mine.wait = Math.max(38, mine.wait * 0.93)));
    };
    mine.timer = setTimeout(on, 360);
  });
  const release = () => { clearTimeout(hold?.timer); hold = null; };
  const top = () => (mode === "fire" ? pit.most(s) : !RECIPES[recipe] ? 0 : WHO[tab] ? g.orders.top(recipe) : most(s, recipe));
  for (const type of ["pointerup", "pointercancel"]) window.addEventListener(type, (e) => { if (hold?.id === e.pointerId) clearTimeout(hold.timer); });
  // Tap selects, a second tap acts, dragging moves.
  let drag = null;
  root.addEventListener("pointerdown", (e) => {
    const c = e.target.closest("[data-slot]");
    if (!c || drag || e.button) return;
    const ref = c.dataset.slot.split(":");
    // In a long list a finger that moves up or down scrolls, one that moves sideways carries the thing away.
    drag = { ref, id: e.pointerId, x: e.clientX, y: e.clientY, has: !!at(ref), rolls: e.pointerType === "touch" && getComputedStyle(c).touchAction === "pan-y" };
  });
  window.addEventListener("pointermove", (e) => {
    if (!drag || drag.id !== e.pointerId || !drag.has) return;
    if (!drag.ghost) {
      const dx = Math.abs(e.clientX - drag.x), dy = Math.abs(e.clientY - drag.y);
      if (Math.hypot(dx, dy) < 7 || (drag.rolls && dy > dx)) return;
      drag.ghost = document.createElement("div");
      drag.ghost.className = "drag";
      drag.ghost.innerHTML = art(at(drag.ref).k);
      root.append(drag.ghost);
      root.dataset.drag = drag.ref[0];
      root.querySelector('[data-slot="' + drag.ref.join(":") + '"]')?.classList.add("away");
    }
    drag.ghost.style.transform = "translate(" + e.clientX + "px," + e.clientY + "px) translate(-50%,-60%)";
  });
  function drop(e) {
    if (!drag || drag.id !== e.pointerId) return;
    const { ref, ghost, has } = drag;
    drag = null;
    if (!mode) return;
    if (ghost) {
      ghost.remove();
      delete root.dataset.drag;
      // The browser took over to scroll. A new list under the finger would stop it at once.
      if (e.type === "pointercancel") return void root.querySelector(".away")?.classList.remove("away");
      word = "";
      // It need not be a cell: somewhere on the other side is enough.
      const on = e.type === "pointerup" && document.elementFromPoint(e.clientX, e.clientY), to = on && (on.closest("[data-slot]:not([disabled])")?.dataset.slot || on.closest("[data-drop]")?.dataset.drop);
      if (to) { const b = to.split(":"); if (transfer(ref, b)) sel = b; else if (mode === "stock") sel = null; }
      return render();
    }
    if (e.type !== "pointerup") return;
    if (mode === "packing") return kit.tap(ref);
    const now = performance.now();
    trash = false;
    word = "";
    if (has && tapped && same(tapped.ref, ref) && now - tapped.at < 380) { tapped = null; quick(ref); }
    else { tapped = { ref, at: now }; sel = has ? ref : null; play("click"); }
    render();
  }
  window.addEventListener("pointerup", drop);
  window.addEventListener("pointercancel", drop);
  // What he brought home, on a card that goes away by itself. It hangs between the tasks and the map, so it covers no button.
  // The rare things come first, what finds no room on it is only counted. lack: something had to stay in the backpack.
  let card = null, going = 0;
  // Hangs a card between the tasks and the map, and lets it go again.
  function hang(mine, long) {
    clearTimeout(going);
    document.body.append((card = mine));
    going = setTimeout(() => { mine.classList.add("gone"); setTimeout(() => mine.remove(), 700); }, long);
  }
  // Something he only has to know. It goes by itself: a tap keeps it, the next one closes it.
  function tell(title, html, long = Math.min(14000, 3000 + html.replace(/<[^>]*>/g, "").length * 50)) {
    card?.remove();
    const mine = document.createElement("div"), side = (id, k) => document.getElementById(id)?.getBoundingClientRect()[k] || 0, from = Math.max(side("quest", "right"), side("me", "right")) + 8, to = side("map", "left") - 8;
    mine.className = "brought told";
    if (to - from > 200) Object.assign(mine.style, { left: (from + to) / 2 + "px", maxWidth: to - from + "px" });
    mine.innerHTML = "<h3>" + title + "</h3>" + html;
    mine.addEventListener("click", () => { play("click"); if (mine.classList.contains("kept")) return mine.remove(); clearTimeout(going); mine.classList.remove("gone"); mine.classList.add("kept"); });
    play("open");
    hang(mine, long);
  }
  // extra: what was made at home meanwhile, one line for everybody: { who, things: [what, how many], more: in words, lack }. title: if
  // it has not been brought by him.
  function brought(moved, first, lack = [], extra = [], title = "Принесли на склад", plus = "+") {
    card?.remove();
    const mine = document.createElement("div"), side = (id, k) => document.getElementById(id)?.getBoundingClientRect()[k] || 0, em = parseFloat(getComputedStyle(document.body).fontSize) || 14;
    const from = Math.max(side("quest", "right"), side("me", "right")) + 8, room = side("map", "left") - 8 - from, row = Math.max(5, Math.min(8, Math.floor((room - 2 * em) / (3.7 * em)))), fits = row * (first || lack.length || extra.length ? 1 : 2);
    const list = [...moved].sort(([a], [b]) => (ITEMS[a].max || 1) - (ITEMS[b].max || 1)), shown = list.length > fits ? list.slice(0, fits - 1) : list;
    mine.className = "brought";
    if (room > 0) Object.assign(mine.style, { left: from + room / 2 + "px", maxWidth: room + "px" });
    mine.innerHTML = "<h3>" + (first ? "Теперь это ваш склад" : moved.length ? title : lack.length ? "Склад полон" : extra.some((v) => v.things.length) ? "На складе прибавилось" : "Пока вас не было") + '</h3><div style="--row:' + Math.min(row, list.length) + '">' + shown.map(([k, n], i) => '<i style="--i:' + i + '">' + art(k) + "<b>" + plus + n + "</b></i>").join("") + (shown.length < list.length ? '<i class="rest" style="--i:' + shown.length + '">ещё<b>' + (list.length - shown.length) + "</b></i>" : "") + "</div>" +
      (lack.length ? "<p>" + (moved.length ? "Склад полон, часть вещей осталась " : "Всё осталось ") + where(lack) + ". " + wider(s) + ".</p>" : first ? "<p>Всё, что вы приносите домой, само ложится на полки.</p>" : "");
    // Pictures with numbers: more than so many of one kind nobody looks at, and more than four lines would hang over the hero.
    const goods = (list, n) => list.slice(0, n).map(([k, m]) => '<i aria-label="' + ITEMS[k].name.toLowerCase() + ", " + m + '">' + art(k) + "<b>" + m + "</b></i>").join("") + (list.length > n ? "<small>и ещё " + (list.length - n) + "</small>" : ""), told = [...extra].sort((a, b) => !!b.things.length - !!a.things.length).slice(0, 4);
    if (extra.length) mine.innerHTML += '<ul class="deeds">' + told.map((v) => "<li><b>" + v.who + "</b><span>" + goods(v.things, 5) + (v.more ? "<small" + (v.lack.length ? ' class="lack">' : ">") + v.more + "</small>" + goods(v.lack, 2) : "") + "</span></li>").join("") + "</ul>";
    hang(mine, first || lack || extra.length ? 6500 : 3800 + 130 * shown.length);
  }
  // The blueprint he has found: a blue sheet with the weapon on it. draw: what the table of the gunsmith has as its picture, see table.js.
  function sheet(k) {
    const own = g.sheet?.(k), home = lives(s, "gunsmith");
    card?.remove();
    const mine = document.createElement("div");
    mine.className = "brought drawn";
    mine.innerHTML = "<h3>Чертёж найден</h3>" + (own ? '<img alt="" src="' + own + '">' : '<span class="blueprint">' + art(k) + "</span>") + "<b>" + ITEMS[k].name + "</b><p>" + (built(s, "gunbench") ? "Теперь его можно собрать на верстаке" : "Собирают на оружейном верстаке") + (home ? ". " + FOLK.gunsmith.name + " тоже сможет" : "") + ".</p>";
    hang(mine, 7600);
  }
  // For the words beside the button with the hand: a station, and how many things can be made there now.
  function station(t) {
    if (!STATION[t]) return "";
    // What he has begun there himself, then what its master does.
    const mine = labor.label(s, t), his = WHO[t] ? g.orders.label(t) : "";
    if (mine) return (labor.isFire(t) ? STATION[t][1] + ": " : "") + mine;
    if (his) return his;
    const n = [...Object.entries(BUILDS), ...Object.entries(RECIPES)].filter(([k, v]) => madeAt(k) === t && able(k, v)).length + (t === "garage" ? bay.ready(s) : 0);
    if (t === "carbay") { const m = car.able(s); return STATION[t][1] + (m ? ": можно поработать" : ""); }
    return STATION[t][1] + (n ? ": можно " + (t === "stove" ? "приготовить " + num(n, "блюдо", "блюда", "блюд") : "сделать " + num(n, "вещь", "вещи", "вещей")) : "");
  }
  return { open, close, art, station, tell, sheet, tick, ready: ready2, get mode() { return mode; }, refresh: () => mode && render(), brought, sumOf };
}
