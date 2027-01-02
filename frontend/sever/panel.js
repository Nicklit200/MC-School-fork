// Full screen windows: inventory, storehouse, stations, journal, map, settings.
import { gradeOf, gradeTag } from "./rarity.js";
import * as attire from "./sets.js";
import { ITEMS, BUFFS, SLOTS, RECIPES, BUILDS, madeAt, makesAt, ZONES, CHAPTERS, STEPS, LOOKS, SHEET, GRADES, FROM, FIXES, FOLK, SPOT, LEVELS, STANDS, FORT, forged } from "./data.js";
import { POCKETS, enough, hasOne, replaced, slotCount, shift, split, tidy, pour, equip, pass, unequip, dress as putOnBest, slotOf, suits, placeFor, remedy, guard, buffed, lasts, level, maxHp, cureOf, count, missing, progress, howFar, note, sumOf, built, fortHp, upgrade, repair, isFort, packSize, canMend, mend, leftOf, staffed, levelOf, nextLevel, canRaise, raise, rollCost } from "./inventory.js";
import { glyph, mark, sign } from "./icons.js";
import { play, setVolume } from "./sound.js";
import { isGun, num, shots, sureOf } from "./guns.js";
import { bare as plainOf, canTune, isMod, jammed, looks, ownOf, specOf } from "./gunmods.js";
import * as armoury from "./gunview.js";
import { cuts, might, powered } from "./power.js";
import * as pit from "./campfire.js";
import { arrange, barnOf, boxes, loads, many, most, packed, putAll, room, spoils, stow, unload, used, where, wider } from "./stock.js";
import { form, guest, heard, jobOf, lines, lives, met, nameOf, open as led } from "./people.js";
import { IDS, PARTS as PLACES, can as canBuild, later, levelOf as levelOfPart, partOf } from "./estate.js";
import { CLASSES, HOUSE, PALE, classOf, createPack, shut } from "./pack.js";
import { HANDS, SHUT, bladeOf, fights, gunOf, kindOf, refuses, relief } from "./inhand.js";
import { aims, inLine } from "./haul.js";
import { afar, mountOf } from "./cycle.js";
import { WHOLE7, errand as object, heard as calledUp } from "./vault.js";
import { WHOLE8, errand as shopping, heard as invited } from "./mall.js";
import { WHOLE12, errand as flight, heard as hailed } from "./flight.js";
import { OVER, TITLE, WHOLE, errand as posts, heard as warned } from "./posts.js";
import { NONE, createChart, keyOf } from "./mapcard.js";
import * as bay from "./bayview.js";
import * as car from "./gromview.js";
import { homed } from "./carbay.js";
import { createSkillpage } from "./skillpage.js";
import { brisk, costs, force, plain } from "./skills.js";
import { runs } from "./grom.js";
import * as rig from "./rig.js";
import { addTrunk, berthOf } from "./bay.js";
import { DAY, EATS, TOWN } from "./village.js";
import { CROWD, MOST, WHO, isHall, unknown } from "./works.js";
import { has as tabled, mastered, readyLine, skillLine } from "./table.js";
import * as labor from "./labor.js";
import * as pins from "./pins.js";
import { lineOf as wearLine, mendWord, share } from "./wear.js";
import { PICTURES } from "./data.js";
import { isBlade } from "./blades.js";
import { enter, takers } from "./keypad.js";
import * as voice from "./notes.js";

// What lies at home by its use: the same tabs as when he packs, see pack.js.
const KINDS = { all: ["Все", "all"], ...CLASSES };
// Where a thing can be at home, with its glyph and in words.
// He has read on the plate over his finger what a thing is.
const TOLD = "hint:about";
const SPOTS = { chest: ["shelf", "на складе"], bag: ["pack", "в рюкзаке"], gear: ["hand", "уже в руках"] };
// What nobody puts anywhere by hand any more.
const FORTS = [...FORT, "floor"];
// Rows of the second sheet of pictures.
const LINES = Math.ceil(PICTURES.length / 8);
const cap = (t) => t.replace(/[&<>"]/g, (c) => "&#" + c.charCodeAt(0) + ";");
export function createPanel(g) {
  const { s } = g, root = document.getElementById("overlay");
  let times = 1, mode = null, sel = null, store = null, recipe = "axe", tab = "items", place = 0, spot = null, page = 0, trash = false, tapped = null, onClose = null, look = null, part = "", sift = "all", word = "", made = null, lately = -1e3;
  const btn = (op, label, cls = "", off = false) => '<button data-op="' + op + '" class="' + cls + '"' + (off ? " disabled" : "") + ">" + label + "</button>";
  // k: a thing, or a gun with what is on it, as "pistol+silencer".
  const art = (k, extra = "") => {
    const own = isBlade(k), n = own ? -1 : SHEET.indexOf(k), q = own ? -1 : PICTURES.indexOf(k), kind = plainOf(k);
    // How rare it is goes with the picture wherever that is shown.
    const rare = gradeOf(kind) && " " + gradeOf(kind);
    if (q >= 0) return '<i class="art things' + rare + '" style="background-position:' + ((q % 8) * 100) / 7 + "% " + (Math.floor(q / 8) * 100) / (LINES - 1) + "%;background-size:800% " + LINES * 100 + "%" + extra + '"></i>';
    return n < 0 ? '<i class="art' + rare + '" style="background-image:url(' + g.icon(k) + ')' + extra + '"></i>'
      : '<i class="art sheet' + rare + '" style="background-position:' + ((n % 4) * 100) / 3 + "% " + (Math.floor(n / 4) * 100) / 3 + "%" + extra + '"></i>';
  };
  const listOf = (where) => (where === "bag" || where === "mine" ? s.bag : BOXES[where] ? boxes(s)[where] : where === "chest" || mode === "stock" ? s.chest : store?.list);
  // So many places has the best backpack.
  const MOST = Math.max(...Object.values(ITEMS).filter((v) => v.slot === "back").map((v) => v.cells || 0));
  // The boxes of what he rides, as they stand under his backpack when he comes home. goes: what one tap would put on the shelves now.
  const BOXES = { bike: "Багажник", moto: "Сумки", grom: "Багажник", fallen: "С дороги" };
  let goes = new Set();
  const at = (ref) => ref && (ref[0] === "gear" ? s.gear[ref[1]] : listOf(ref[0])?.[ref[1]]);
  const same = (a, b) => a && b && a[0] === b[0] && String(a[1]) === String(b[1]);
  function cell(where, i, o, locked, hint, more = "") {
    const it = o && ITEMS[o.k], chosen = same(sel, [where, i]);
    return '<button class="cell' + more + (locked ? " locked" : "") + (chosen ? " chosen" : "") + (where === "store" && pins.wants(s, o?.k) ? " want" : "") + (where === "store" && o && o.k === store?.list.gift ? " gift" : "") + (mode === "stock" && o && !athome(where) && goes.has(o.k) ? " goes" : "") + '" data-slot="' + where + ":" + i + '" aria-label="' + (it ? it.name + (o.n > 1 ? ", " + o.n : jammed(o) ? ", заклинило" : isGun(o.k) ? ", " + shots(o.w) : powered(o.k) ? ", " + cuts(o.w) : it.wear ? ", цело на " + share(o) + "%" : "") : locked ? "Нужен рюкзак" : "Пусто") + '"' + (locked ? " disabled" : "") + ">" +
      (o ? art(looks(o)) + (it.max > 1 ? "<b>" + o.n + "</b>" : "") + wearLine(o) : hint || "") + "</button>";
  }
  const grid = (where, list, from, n, lock) => '<div class="cells">' + Array.from({ length: n }, (_, i) => cell(where, from + i, list[from + i], lock)).join("") + "</div>";

  // Every item says where it comes from and what it is good for.
  // Nothing of a settlement is spoken of before there is one.
  const uses = (k) => [...Object.entries(RECIPES).filter(([, r]) => r.cost[k] && (!r.order || s.town)).map(([i]) => ITEMS[i].name), ...Object.entries(BUILDS).filter(([t, b]) => b.cost[k] && !partOf(t) && !b.decor && !FORTS.includes(t)).map(([, b]) => b.name), ...IDS.filter((i) => later(s, i).some((l) => l.cost[k])).map((i) => (PLACES[i].name + (levelOfPart(s, i) ? ", улучшение" : ""))) ];
  const PLACE = { bench: "верстак", loom: "ткацкая", saw: "столярный стол", furnace: "печь", gunbench: "оружейный верстак", garage: "гараж", smeltery: "плавильня", smithy: "кузница", sawmill: "лесопилка" };
  // Where something is made: in the big building, if it stands in the place of the old station.
  const madeIn = (k) => { const { at, order } = RECIPES[k]; return PLACE[STANDS[at] && replaced(s, at) ? STANDS[at][0] : at] + (order ? ", на заказ" : ""); };
  const source = (k) => (RECIPES[k] ? (RECIPES[k].at === "stove" ? "готовят на плите в доме" : RECIPES[k].at ? madeIn(k) : RECIPES[k].also ? "крафт, " + PLACE[RECIPES[k].also] : "крафт") + (FROM[k] ? ", " + FROM[k] : "") : FROM[k]);
  // The set a piece of clothing belongs to, how much of that he has on, and what all of it gives him.
  const suite = (k) => { const set = attire.SETS[attire.setOf(k)]; return set ? '<br><b class="named r' + set.rare + '">' + set.name + ", " + attire.have(s.gear, attire.setOf(k)) + " из 4.</b> Весь набор: " + set.gives.replace(/^./, (c) => c.toLowerCase()) + "." : ""; };
  function about(k) {
    const to = aims(s, k, uses(k));
    return ITEMS[k].note + suite(k) + (isMod(k) ? "<br>" + inLine("Подходит", armoury.fitting(k), " и другое") : canTune(k) && !Object.values(spots(k)).some(Boolean) ? "<br>" + inLine("Ставится", armoury.parts(k), " и другое") : "") + (to.length ? "<br>" + inLine("Для чего", to, " и другое") : "");
  }
  // What a thing does, in numbers. o: this very one, it may be worn.
  const facts = (k, o) => { const it = ITEMS[k] || {}; return [it.dmg && (o && isGun(k) ? Math.round(specOf(o).dmg) : might(k)) + (it.power ? " урона в секунду" : " урона"), it.toll && costs(s, k), it.aim && "точность " + sureOf(s, o || k) + "%", it.def && "защита " + it.def + "%", ...attire.words(k), it.food && "+" + it.food + " еды", it.water > 0 && "+" + it.water + " воды", it.hp && (it.hp > 0 ? "+" + cureOf(s, k) : "−" + -it.hp) + " здоровья"].filter(Boolean).join(", "); };
  const verb = (it) => (["weapon", "gun"].includes(it.slot) ? "В руки" : it.slot === "knife" ? "На пояс" : it.slot ? "Надеть" : it.quick ? "Лечиться" : it.water && !it.food ? "Выпить" : it.food ? "Съесть" : "Применить"), usable = (it) => !!(it.food || it.water || it.hp || it.slot);
  // How much of a thing is left is told by its line, never by a number.
  // What wears out and what it takes to make it whole again: how much of that there is, as long as it is not enough.
  const fixing = (o) => (canMend(s, o) && leftOf(o) < 1 ? "<b>" + mendWord(o.k) + ":</b> " + Object.entries(FIXES[o.k]).map(([k, n]) => ITEMS[k].name.toLowerCase() + " " + n + (count(s, k) < n ? ", есть " + count(s, k) : "")).join(", ") + ".<br>" : "");
  const mender = (o) => btn("mend", mendWord(o.k), "", leftOf(o) >= 1 || !!missing(s, FIXES[o.k]).length);
  // The storehouse in one line, for the backpack.
  const load = () => { const all = room(s), n = used(s), free = all - n; return { all, n, free, mark: free < 1 ? "full" : free <= Math.max(2, all / 10) ? "tight" : "" }; };
  const shelves = () => { const { all, n, mark } = load(); return '<span class="shelves ' + mark + '">' + glyph("shelf") + (mark === "full" ? "Склад полон, " : "Склад: ") + n + " / " + all + "</span>"; };
  function inventory() {
    // What lies on the shelves has its own buttons there.
    const o = mode === "stock" && athome(sel?.[0]) ? null : at(sel), it = o && ITEMS[o.k], name = !it ? "Применить" : it.slot && sel[0] === "gear" ? "Снять" : verb(it);
    // The places a better backpack would give him are there already, only pale and shut: nothing can be put there.
    const wide = packSize(s), more = wide - (ITEMS[s.gear.back?.k]?.cells || ITEMS.pack.cells), from = s.gear.back ? wide : 0, all = MOST + more;
    const shut = from < all ? '<div class="cells">' + '<button class="cell locked" data-op="bigger" aria-label="Нужен рюкзак больше"></button>'.repeat(all - from) + "</div>" : "";
    const boxes = mode === "stock" ? Object.entries(loads(s)).filter(([, l]) => l?.some(Boolean)) : [], box = ([k, l]) => '<div class="shelf box"><label>' + BOXES[k] + "</label>" + only(k, l) + "</div>";
    return '<section data-drop="bag" class="mine' + (boxes.length || more ? " huge" : " roomy") + '"><header>' + glyph("pack") + "<h2>Инвентарь</h2><span>" + (it ? '<b class="named ' + gradeOf(o.k) + '">' + it.name + "</b>" : "") + "</span></header>" +
      // What he has fetched back from the road comes first, see fallen.js: that is what he wants to see.
      '<div class="bags">' + boxes.filter(([k]) => k === "fallen").map(box).join("") + '<div class="shelf"><label>Карманы</label>' + grid("bag", s.bag, 0, POCKETS) + "</div>" +
      '<div class="shelf"><label>Рюкзак</label>' + grid("bag", s.bag, POCKETS, s.gear.back ? packSize(s) : 0) + shut + "</div>" +
      boxes.filter(([k]) => k !== "fallen").map(box).join("") + "</div>" +
      '<footer>' + btn("use", name, "gold", !it || !usable(it)) + (it?.wear && canMend(s, o) ? mender(o) : btn("split", "Разделить", "", !(o?.n > 1 && sel[0] !== "gear"))) + btn("sort", glyph("sort"), "square teal") + btn("trash", trash && o ? "Точно?" : glyph("trash"), "square" + (trash && o ? " red" : ""), !o) + "</footer></section>";
  }
  // What his clothes cost him, for his eyes: a boot for how fast he is, an ear for how far he is heard, each with an arrow when it is not as in a
  // shirt. tried: he holds something over himself, that is how it would be.
  const SIGNS = { pace: ["boot", "Бежать легче", "Бежать тяжелее"], loud: ["ear", "Слышно дальше", "Слышно хуже"] };
  const price = (gear, tried) => attire.signs(gear).map(({ id, way, good }) => '<span class="cost' + (way ? (way > 0 ? " up" : " down") + (good ? " good" : " bad") : "") + (tried ? " try" : "") + '"' + (way ? ' role="img" aria-label="' + SIGNS[id][way > 0 ? 1 : 2] + '"' : "") + ">" + glyph(SIGNS[id][0]) + "<em>" + glyph("rise") + "</em></span>").join("");
  function weigh(ref) {
    const box = root.querySelector(".vital .price"), o = ref && at(ref), slot = ITEMS[o?.k]?.slot, b = root.querySelector(".vital .guard");
    if (!box || (ref && !attire.WORN.includes(slot))) return;
    const gear = !ref ? s.gear : ref[0] === "gear" ? { ...s.gear, [slot]: null } : attire.wearing(s.gear, o), now = guard(s), then = guard({ ...s, gear });
    box.innerHTML = price(gear, !!ref);
    b.lastChild.textContent = then + "%";
    b.className = "guard" + (then > now ? " more" : then < now ? " less" : "");
    // With that one on the set is no longer whole: what it gives fades.
    root.querySelector(".vital ~ .suite")?.classList.toggle("off", !!ref && attire.wholeOf(gear) !== attire.wholeOf(s.gear));
  }
  // At home his inventory has the shelves beside it, see pack.js: under himself he reads what he has chosen there, and what can be done with it.
  function below() {
    const o = at(sel), it = o && ITEMS[o.k], lying = o && !["bag", "gear"].includes(sel[0]), worn = o && sel[0] === "gear" && it.slot, { mark } = load();
    const over = (cls) => btn("kit:carry", lying ? "Взять" : worn ? "Снять" : "На склад", cls), act = (cls) => (usable(it) && !worn ? btn("use", verb(it), cls) : "");
    return (o ? "" : advice("Коснитесь дважды, чтобы переложить")) + "<footer>" + (!o ? (mark === "full" ? btn("more", glyph("plus") + "Улучшить склад", "gold wide") : spare() ? btn("unload", glyph("shelf") + "Разгрузить рюкзак", "gold wide") : "")
      // Hurt as he is he wants to put it on, wherever it lies.
      : ((lying && !(it.quick && s.hp < maxHp(s) * 0.6)) || !act("") ? over("gold wide") + act("teal wide") : act("gold wide") + over("teal wide")) + (canMend(s, o) && leftOf(o) < 1 ? (worn ? mender(o) : btn("mend", glyph("craft"), "square teal", !!missing(s, FIXES[o.k]).length).replace("<button", '<button aria-label="' + mendWord(o.k) + '"')) : "") + btn("trash", trash ? "Точно?" : glyph("trash"), "square" + (trash ? " red" : ""))) + "</footer>";
  }
  // waits: the empty place on him that he has touched, at home something for it is looked for then.
  function hero(waits) {
    // His hands are at the top, below them the third place, with a small lock on it as long as he has not learnt it.
    const l = level(s), w = bladeOf(s), bare = (slot) => cell("gear", slot, s.gear[slot], false, '<span class="ghost">' + glyph(shut(s, slot) ? "lock" : PALE[slot]) + "</span>", " at-" + slot + (waits === slot ? " waits" : "") + (shut(s, slot) ? " shut" : ""));
    return '<section class="hero"><header><h1>' + String(l.l).padStart(2, "0") + "</h1><div><span>" + cap(s.look.name) + "<small>" + Math.ceil(s.hp) + " / " + maxHp(s) + '</small></span><i class="line"><i style="width:' + (100 * s.hp) / maxHp(s) + '%"></i></i></div></header>' +
      '<div class="vital"><span>' + glyph("food") + Math.round(s.food) + "</span><span>" + glyph("drop") + Math.round(s.water) + "</span><span>" + glyph("sword") + Math.round((w ? might(w.k) : 8) * force(s)) + "</span><span class=\"guard\">" + glyph("shield") + "<b>" + guard(s) + "%</b></span><span class=\"price\">" + price(s.gear) + "</span></div>" + (attire.wholeOf(s.gear) ? '<p class="meal suite r' + attire.SETS[attire.wholeOf(s.gear)].rare + '">' + glyph("shirt") + attire.SETS[attire.wholeOf(s.gear)].gives + "</p>" : "") + (buffed(s) ? '<p class="meal">' + glyph(BUFFS[s.buff.k].icon) + BUFFS[s.buff.k].name + ", ещё " + lasts(s) + "</p>" : "") +
      '<div class="doll" data-drop="gear"><div class="gears">' + [...HANDS, "knife", "back"].map(bare).join("") + '</div><div class="figure"></div><div class="gears">' + ["head", "body", "legs", "feet"].map(bare).join("") + "</div></div>" +
      (housed() ? below() : advice("Коснитесь дважды, чтобы применить")) + "</section>";
  }
  function container() {
    const n = store.list.length;
    return '<section class="store' + (n > 15 ? " deep" : "") + '"><header>' + art(store.art || store.list.art || "crate") + "<h2>" + store.name + "</h2><span>" + store.list.filter(Boolean).length + " / " + n + '</span></header><div class="bin">' + grid("store", store.list, 0, n) + "</div>" +
      advice("Коснитесь дважды, чтобы переложить") + "<footer>" + btn("takeall", "Взять всё", "teal wide", !store.list.some(Boolean)) + btn("sortstore", glyph("sort"), "square teal") + (store.find ? "" : btn("putall", "Сложить всё", "teal wide", !s.bag.some(Boolean))) + "</footer></section>";
  }
  // The storehouse: everything at home in one list, always in order, and a tab for every kind of thing.
  const lies = (kind) => kind === "all" || s.chest.some((o) => o && classOf(o.k) === kind);
  const only = (where, list, kind) => '<div class="cells">' + list.map((o, i) => (o && (!kind || classOf(o.k) === kind) ? cell(where, i, o) : "")).join("") + "</div>";
  // What a thing is, for the plate over his finger: what it can do beside what he has in its place, a word about it, what it is needed for.
  const words = (o) => {
    const it = ITEMS[o.k], on = it.slot === "weapon" ? bladeOf(s) : it.slot === "gun" ? gunOf(s) : s.gear[it.slot], old = on !== o && ITEMS[on?.k], gain = BUFFS[it.buff], to = it.dmg || it.def ? [] : aims(s, o.k, uses(o.k));
    const what = facts(o.k, o) + (!old ? "" : it.def ? ", на вас " + old.def + "%" : it.slot === "weapon" && !it.power && !old.power ? ", в руках " + old.dmg : "");
    return armoury.told(s, o) + fixing(o) + (what ? "<b>" + what[0].toUpperCase() + what.slice(1) + ".</b> " : "") + (it.hp > 0 && /\d/.test(it.note) ? "" : armoury.noteOf(o)) + suite(o.k) + (gain ? "<br><b>" + gain.name + ", " + it.long / 60 + " минут:</b> " + gain.note + "." : "") + (to.length ? "<br>" + inLine("Для чего", to, " и другое") : "");
  };
  // How things are handled he reads until he has done it once: what two touches do, and then that a finger resting on a thing tells what it is.
  const advice = (two) => '<p class="note">' + (!s.count[HOUSE] ? two : !s.count[TOLD] ? "Подержите палец на вещи: узнаете, что это" : "") + "</p>";
  function stock() {
    const { all, n, free, mark } = load(), mine = !!sel && !athome(sel[0]), o = at(sel), loot = goes.size > 0, it = o && ITEMS[o.k];
    const bin = sift === "all" ? grid("store", s.chest, 0, s.chest.length) : lies(sift) ? only("store", s.chest, sift) : '<p class="bare">Пусто</p>', tabs = '<nav class="classes">' + Object.entries(KINDS).map(([k, [name, icon]]) => '<button data-op="sift:' + k + '" aria-label="' + name + '" aria-pressed="' + (k === sift) + '"' + (k === sift ? ' class="on"' : "") + (lies(k) || k === sift ? "" : " disabled") + ">" + glyph(icon) + "</button>").join("") + "</nav>";
    const hint = mark === "full" ? "<b>Склад полон.</b> Новое останется в рюкзаке. " + wider(s) + ", и места станет больше." : mark ? "<b>Осталось " + num(free, "место", "места", "мест") + ".</b> " + wider(s) + "." : loot ? "Можно и закрыть: тогда всё останется в рюкзаке." : "Станции берут материалы прямо отсюда.";
    return '<section class="store deep stock" data-drop="store">' + tabs + '<div class="rack"><header>' + glyph("shelf") + "<h2>Склад</h2>" + (sift === "all" ? "" : "<small>" + KINDS[sift][0] + "</small>") + '<span class="' + mark + '">' + n + " / " + all + '</span></header><i class="line fill ' + mark + '"><i style="width:' + Math.min(100, (100 * n) / all) + '%"></i></i><div class="bin">' + bin + "</div>" +
      '<p class="note">' + (word || hint) + "</p><footer>" +
      (home && unpacked ? btn("close", "Готово", "gold wide") : o && !mine ? btn("fetch", "Взять", "gold wide") + (usable(it) ? btn("use", verb(it), "teal wide") : "") + (canMend(s, o) && leftOf(o) < 1 ? btn("mend", glyph("craft"), "square teal", !!missing(s, FIXES[o.k]).length) : "") + btn("trash", trash ? "Точно?" : glyph("trash"), "square" + (trash ? " red" : "")) : (o ? btn("fetch", "На склад", "gold wide") : sift === "wear" && !loot ? btn("dress", "Надеть лучшее", "gold wide", !s.chest.some((v) => v && ITEMS[v.k].def)) : (loot && mark !== "full") || barnOf(s)?.grade ? "" : btn("more", glyph("plus") + "Улучшить склад", mark === "full" || canBuild(s, "store") ? "gold wide" : "wide")) + (loot ? btn("unload", glyph("pack") + "Разгрузить рюкзак", o || mark === "full" ? "teal wide" : "gold wide") : spare() ? btn("unload", "Сложить всё", "teal wide") : "")) + "</footer></div></section>";
  }
  // home: he has just come home, unpacked: and has put away what he brought. What he sees then are his own things on their way: each of them
  // flies from its cell to where it lies now.
  let home = false, unpacked = false;
  const flying = () => [...root.querySelectorAll(".mine .cell.goes, .mine .cell:not(.goes), .own .cell")].filter((c) => c.dataset.slot && c.querySelector(".art")).map((c) => { const r = c.getBoundingClientRect(), o = at(c.dataset.slot.split(":")); return { k: o?.k, look: o && looks(o), x: r.left + r.width / 2, y: r.top + r.height / 2, slot: c.dataset.slot }; });
  function land(from, moved) {
    const gone = new Set(moved.map(([k]) => k)), list = from.filter((q) => gone.has(q.k) && at(q.slot.split(":"))?.k !== q.k).slice(0, 18), rack = root.querySelector(".stock .bin, .house .goods .bin");
    if (!list.length || !rack?.animate || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const box = rack.getBoundingClientRect();
    list.forEach((q, i) => {
      const to = [...root.querySelectorAll(".stock .bin .cell, .goods .bin button.cell")].find((c) => at(c.dataset.slot.split(":"))?.k === q.k && c.getBoundingClientRect().bottom < box.bottom + 8)?.getBoundingClientRect() || box, el = document.createElement("div");
      const spot = (x, y, size) => "translate(" + x + "px," + y + "px) translate(-50%,-50%) scale(" + size + ")", X = to.left + to.width / 2, Y = to.top + Math.min(to.height / 2, 60);
      el.className = "drag";
      el.innerHTML = art(q.look);
      root.append(el);
      el.animate([{ transform: spot(q.x, q.y, 0.85) }, { transform: spot(q.x + (X - q.x) * 0.4, Math.min(q.y, Y) - 34, 1.15), offset: 0.45 }, { transform: spot(X, Y, 0.7), opacity: 0.7 }], { duration: 430, delay: i * 45, easing: "ease-in-out", fill: "backwards" }).onfinish = () => { el.remove(); if (i % 3 === 0) play("drop", 0.5); };
    });
  }
  // Is there anything to put away? Weapons and tools stay with him.
  const spare = () => s.bag.some((o) => o && !["weapon", "gun", "knife"].includes(ITEMS[o.k].slot)) || Object.values(loads(s)).some((l) => l?.some(Boolean));
  // How much of a thing he has, and where. After he has made some the number there jumps.
  const spots = (k) => ({ chest: s.zone ? 0 : sumOf(s.chest, k), bag: sumOf(s.bag, k), gear: Object.values(s.gear).reduce((a, o) => a + (o?.k === k ? o.n : 0), 0) });
  const have = (k) => { const list = Object.entries(spots(k)).filter(([, n]) => n); return list.length ? '<p class="have">У вас' + list.map(([w, n]) => '<i class="' + (made?.k === k && made.to.includes(w) ? "new" : "") + '" aria-label="' + SPOTS[w][1] + ": " + n + '">' + glyph(SPOTS[w][0]) + n + "</i>").join("") + "</p>" : ""; };
  const answer = (k) => (made?.k === k ? '<b class="won">' + (made.line ? made.line + "</b>" : "Готово" + (made.n > 1 ? ", " + made.n : "") + ": " + (ITEMS[k].slot === "knife" && made.to[0] === "gear" ? "уже на поясе" : SPOTS[made.to[0] || "bag"][1]) + "</b>") : "");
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
      '<div class="mats"><div class="head"><span>' + (s.zone ? "Из рюкзака" : "Со склада и из рюкзака") + '</span><b>есть / нужно</b></div>' + line("meat", "Сырое мясо", count(s, "meat"), n) + line("log", logs ? "Любое бревно" : "Бревно ещё горит", pit.fuel(s), logs) + "</div>" + '<p class="note">' + pit.advice(s) + "</p>" + skillLine(s, "roast") + dial(top) +
      "<footer>" + (sumOf(s.bag, "roast") + (s.zone ? 0 : sumOf(s.chest, "roast")) ? btn("eat:roast", "Съесть", "teal") : "") + btn("roast", "Пожарить" + (n > 1 ? ", " + n : ""), "gold wide", !top) + "</footer></section>";
  }
  // How many at once. A finger that stays on minus or plus counts on, see below.
  function dial(top) {
    const n = Math.max(1, Math.min(times, top || 1));
    return '<div class="dial">' + btn("times:" + (n - 1), glyph("minus"), "step", n < 2) + "<b>" + n + "</b>" + btn("times:" + (n + 1), glyph("plus"), "step", n >= top) + btn("times:" + top, "Всё", "", top < 2 || n >= top) + "</div>";
  }
  const SEEK = "Ищите живых людей: кто-то из них это умеет";
  // So many of it he can make now. A building counts once.
  const able = (k, v) => (rig.has(k) ? +(rig.ready(s, k).length > 0) : !staffed(s, v) ? 0 : RECIPES[k] ? most(s, k) * (v.n || 1) : +(!missing(s, v.cost).length && !enough(s, k)));
  // The bricks of the build window, the fire of furnace and stove, and so on.
  const STATION = { items: ["craft", "Сделать руками"], bench: ["craft", "Верстак"], loom: ["shirt", "Ткацкая"], gunbench: ["gun", "Оружейный верстак"], stove: ["fire", "Кухонная плита"], saw: ["craft", "Столярный стол"], furnace: ["fire", "Плавильная печь"], garage: ["gears", "Гараж"], carbay: ["gears", "Гараж: «Гром»"], smeltery: ["fire", "Плавильня"], smithy: ["craft", "Кузница"], sawmill: ["logs", "Лесопилка"] };
  // What he sits at there changes with every level, and so does its name.
  const nameAt = (t) => (t === "loom" ? PLACES.tailor.levels[Math.max(1, levelOfPart(s, "tailor")) - 1].name : STATION[t][1]);
  const DO = { gunbench: "Собрать", stove: "Приготовить", saw: "Распилить", furnace: "Выплавить", sawmill: "Распилить", smeltery: "Выплавить", garage: "Сделать" };
  const SEWS = { cloth: "Соткать", rope: "Свить", bandage: "Сделать", med: "Собрать", mask: "Собрать", goggles: "Собрать", nvhelmet: "Собрать" };
  // Who and what the next level takes, with the button.
  function takes(next, b) {
    const who = FOLK[next.who], home = !who || lives(s, next.who), need = (ok, text) => '<li class="' + (ok ? "ok" : "") + '">' + glyph(ok ? "check" : "lock") + text + "</li>";
    return (!who ? "" : '<ul class="needs">' + need(home, home ? who.name + ", " + who.job + ", живёт у вас" : "Нужен " + who.job + ". " + SEEK) + "</ul>") + mats(next.cost) + "<footer>" + btn("base:" + partOf(b.t), "Открыть «Базу»", "gold wide", !!s.zone) + "</footer>";
  }
  // What a thing is for, over what it takes.
  const tale = (k) => { const it = ITEMS[k]; return "<p" + (it.buff ? ' class="tale"' : "") + ">" + about(k) + "</p>" + (it.buff ? '<p class="gain">' + glyph(BUFFS[it.buff].icon) + "<b>" + BUFFS[it.buff].name + ", " + it.long / 60 + " минут</b>" + BUFFS[it.buff].note + "</p>" : ""); };
  const lent = { art, btn, facts, have, answer, yours: (t) => armoury.card(s, t, art), own: (k) => armoury.row(s, k, art, count(s, k)), able: (k, v) => able(k, v), num, source, tale, pin: (k) => pin(k), seek: SEEK };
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
    const all = Object.fromEntries([...Object.entries(BUILDS), ...Object.entries(RECIPES)].filter(([k, r]) => makesAt(k, tab) && known(k) && !(BUILDS[k] && (partOf(k) || r.decor))).sort(([a], [b]) => first(b) - first(a) || forged(a) - forged(b)));
    const bench = LEVELS[tab] ? built(s, tab) : null, next = nextLevel(bench);
    // The room of the car has only the car, and what can be done to it.
    if (tab === "carbay") { if (!car.RECIPES.includes(recipe)) recipe = "grom"; const n = car.able(s); return '<section class="recipes"><header>' + glyph("gears") + "<h2>" + STATION.carbay[1] + "</h2>" + (n ? "<span>можно: " + n + "</span>" : "") + '</header><div class="list">' + car.cards(s, recipe, art) + "</div></section>" + car.plan(s, recipe, { art, btn, mats, part, pin }); }
    const garage = tab === "garage", extra = garage && bay.EXTRA.includes(recipe);
    if (!all[recipe] && !(recipe === "up" && next) && !extra) recipe = Object.keys(all)[0];
    const card = ([k, v]) => { const n = able(k, v), dark = RECIPES[k] && unknown(s, k); return '<button data-op="recipe:' + k + '" class="card' + (k === recipe ? " on" : "") + (n ? " ready" : "") + (first(k) ? " up" : "") + (dark ? " dark" : "") + '">' + art(k) + "<span>" + (BUILDS[k] || ITEMS[k]).name + "</span>" + (n ? "<em>" + (RECIPES[k] && many(k) ? n : glyph("check")) + "</em>" : "") + (RECIPES[k] ? g.orders.badge(k) : "") + (!staffed(s, v) || dark ? "<u>" + glyph("lock") + (!staffed(s, v) && v.lvl > 1 ? "<b>" + v.lvl + "</b>" : "") + "</u>" : "") + "</button>"; };
    // Clothes lie set by set, each under its name in its colour, and how much of it he has on.
    let cards = tab === "loom" ? attire.SHELF.map(([name, list, set]) => '<h3 class="' + (set ? "set r" + attire.SETS[set].rare : "") + '">' + name + (set ? "<i>" + "<b></b>".repeat(attire.have(s.gear, set)) + "<u></u>".repeat(4 - attire.have(s.gear, set)) + "</i>" : "") + "</h3>" + list.map((k) => card([k, all[k]])).join("")).join("") : Object.entries(all).map(card).join("");
    if (garage) cards = bay.cards(s, recipe, art, cards);
    cards = armoury.card(s, tab, art) + (next ? '<button data-op="recipe:up" class="card up' + (recipe === "up" ? " on" : "") + (canRaise(s, bench) ? " ready" : "") + (tab === "loom" ? " slim" : "") + '">' + art(tab === "loom" ? "loom" + (levelOf(s, tab) + 1) : tab) + "<span>" + (tab === "loom" ? "Улучшить: " + PLACES.tailor.levels[levelOf(s, tab)].name.toLowerCase() : "Улучшить до " + (levelOf(s, tab) + 1) + " уровня") + "</span></button>" : "") + cards;
    const can = Object.entries(all).filter(([k, v]) => able(k, v)).length + (garage ? bay.ready(s) : 0);
    const shelf = '<section class="recipes"><header>' + glyph(STATION[tab][0]) + "<h2>" + nameAt(tab) + "</h2><span>" + [bench && (next || bench.grade) && "Ур. " + levelOf(s, tab), can && (bench && (next || bench.grade) ? "можно: " : "Можно сделать: ") + can].filter(Boolean).join(", ") + "</span></header>" + (WHO[tab] ? g.orders.rows(tab, art) : "") + '<div class="list">' + cards + "</div>" + (tab === "build" ? "<footer>" + btn("arrange", glyph("move") + "Переставить вещи", "teal wide", !!s.zone) + "</footer>" : "") + "</section>";
    if (recipe === "up") {
      return shelf + '<section class="plan"><h1>Уровень ' + (levelOf(s, tab) + 1) + "</h1><p>Откроется: " + [...Object.values(BUILDS).filter((v) => v.at === tab && v.lvl === levelOf(s, tab) + 1).map((v) => v.name), ...next.gives.map((k) => ITEMS[k].name), ...(next.opens ? [next.opens] : [])].join(", ").replace(/^./, (c) => c.toLowerCase()).replace(/, [А-Я]/g, (c) => c.toLowerCase()) + ".</p>" + takes(next, bench) + "</section>";
    }
    if (extra || rig.has(recipe)) return shelf + bay.plan(s, recipe, { art, btn, mats, pin, answer: made?.k === recipe ? '<b class="won">Готово</b>' : "", part });
    // At a station with its own time and its own master, see orders.js. By hand it is ready in a moment.
    return shelf + (RECIPES[recipe] && WHO[tab] ? g.orders.plan(tab, recipe, times, lent) : paper(all[recipe]));
  }
  // What he wants to have before his eyes all the time.
  const pin = (k) => pins.button(s, pins.idOf(k), { glyph });
  // The right side: one thing, what it takes, how many, and the button.
  function paper(r) {
    const build = !!BUILDS[recipe], it = build ? r : ITEMS[recipe], miss = Object.fromEntries(missing(s, r.cost)), done = build && enough(s, recipe), locked = !staffed(s, r);
    const several = !build && many(recipe), top = several ? most(s, recipe) : 0, n = several ? Math.max(1, Math.min(times, top || 1)) : 1;
    const gift = !build && tab === "loom" && r.also && several ? attire.more(s, recipe, n, true) : 0;
    const stats = [r.n > 1 && num(r.n, "штука", "штуки", "штук") + " за раз", !build && tab === "loom" && r.also && several && "из каждых трёх выходит четыре", !build && facts(recipe), r.cells && "мест: " + r.cells].filter(Boolean).join(", "), where = build ? (r.shelf ? '<p class="have">' + shelves() + "</p>" : "") : have(recipe);
    return (
      '<section class="plan make"><div class="blue' + (!build && attire.words(recipe).length ? " worn" : "") + '">' + art(recipe) + "<h2>" + it.name + "</h2><small>" + (answer(recipe) || [gradeTag(recipe), stats].filter(Boolean).join(", ")) + "</small>" + where + pin(recipe) + "</div><p" + (it.buff ? ' class="tale"' : "") + ">" + (build ? it.note : about(recipe, true)) + "</p>" + (it.buff ? '<p class="gain">' + glyph(BUFFS[it.buff].icon) + "<b>" + BUFFS[it.buff].name + ", " + it.long / 60 + " минут</b>" + BUFFS[it.buff].note + "</p>" : "") + (!build && tabled(recipe) && !locked && !hasOne(s, recipe) ? skillLine(s, labor.knack(tab, recipe)) : "") + mats(r.cost, n) +
      (locked ? '<p class="warn">' + (r.town && !s.town ? "Нужен посёлок: пять жителей." : r.who && !lives(s, r.who) ? "Нужен " + FOLK[r.who].job + ". " + SEEK + "." : !r.at ? "" : built(s, r.at) ? "Сначала улучшите: " + BUILDS[r.at].name.toLowerCase() + ", уровень " + r.lvl + "." : "Сначала постройте дома: " + BUILDS[r.at].name.toLowerCase() + ".") + "</p>" : build && s.zone ? '<p class="warn">Поставить можно только дома.</p>' : "") +
      (several && !locked ? dial(top) : "") + "<footer>" + btn("make", "<span>" + (done ? "Уже построено" : hasOne(s, recipe) ? "Уже есть" : (g.table?.begun(recipe) || (build || powered(recipe) ? "Собрать" : tab === "loom" ? SEWS[recipe] || "Сшить" : DO[tab] || "Сделать")) + (n * (r.n || 1) > 1 ? ", " + n * (r.n || 1) : "") + (gift ? " + " + gift : "")) + (!build && !locked && !Object.keys(miss).length && !hasOne(s, recipe) ? "<small>" + (tabled(recipe) && mastered(s, labor.knack(tab, recipe)) ? "сразу" : "своими руками") + "</small>" : "") + "</span>", "gold wide", !!Object.keys(miss).length || locked || done || hasOne(s, recipe) || (build && s.zone)) + "</footer></section>");
  }
  // Those who live here, and what is known of the others: a sign of life, but neither a name nor a trade.
  function folk() {
    const all = lines(s), mark = (e) => (e ? btn("trace:" + e.line, s.track === e.line ? "Метка здесь" : "Метку сюда", s.track === e.line ? "on" : "") : ""), row = (cls, pic, name, text, more, e) => '<li class="' + cls + '">' + glyph(pic) + "<span><b>" + name + "</b>" + text + (more ? "<small>" + more + "</small>" : "") + "</span>" + mark(e) + "</li>";
    const home = Object.keys(s.folk).filter((k) => FOLK[k]).map((k) => {
      const p = FOLK[k], e = all.find((v) => v.who === k), good = (LEVELS[p.at] || []).flatMap((v) => v.gives).map((v) => ITEMS[v].name.toLowerCase());
      return guest(s, k) ? row("", "next", nameOf(s, k) + (jobOf(s, k) && ", " + jobOf(s, k)), "Ждёт, где ему можно спать", "", e) : row(e ? "" : "ok", e ? "next" : "check", p.name + ", " + p.job, e ? e.text : "Живёт у вас, все " + form(k, "его", "её") + " дела сделаны", form(k, "С ним", "С ней") + " у вас будут: " + [...good, ...({ saw: ["крепкий дом"], furnace: ["шахта"], garage: ["мотоцикл"], field: ["урожай вдвое больше", "свои яйца"] }[p.at] || [])].join(", "), e);
    });
    const out = Object.keys(SPOT).filter((v) => s.cast[v] && !s.folk[s.cast[v]]).map((v) => {
      const e = all.find((q) => q.spot === v);
      return s.follow?.k === s.cast[v] ? row("", "next", nameOf(s, s.cast[v]) + (jobOf(s, s.cast[v]) && ", " + jobOf(s, s.cast[v])), s.follow.go ? "Пробивается с вами к выходу" : form(s.cast[v], "Свободен", "Свободна") + ". Ждёт вашего ответа") : e && led(s, s.cast[v]) && met(s, s.cast[v]) ? row("", "next", nameOf(s, s.cast[v]) + ", " + jobOf(s, s.cast[v]), "Ждёт у своей двери, позовите " + form(s.cast[v], "его", "её") + ": " + ZONES[SPOT[v].zone].name, "", e) : e && s.count[heard(v)] ? row("", "next", SPOT[v].title, "Там кто-то живой: " + ZONES[SPOT[v].zone].name, "", e) : null;
    }), hid = out.filter((v) => v === null).length;
    return '<section class="plan story folk"><small>Кого можно найти</small><h1>Выжившие</h1><ul>' + home.join("") + out.filter(Boolean).join("") + (hid ? row("", "lock", "Где-то ещё", "Есть и другие живые. Слушайте и смотрите по сторонам") : "") + below() + market() + field() + outposts() + "</ul></section>";
    // What was heard in the radio has its line here as well, see vault.js and mall.js.
    function market() { const e = shopping(s); return invited(s) ? row(e ? "" : "ok", e ? "next" : "check", "Торговый город", e ? e.text : "Рынок на крыше вам рад, часть схемы у вас", e ? "Шаг " + (e.step + 1) + " из " + WHOLE8 : "", e) : ""; }
    function outposts() { const e = posts(s); return warned(s) ? row(e ? "" : "ok", e ? "next" : "check", TITLE, e ? e.text : OVER, e ? "Шаг " + (e.step + 1) + " из " + WHOLE : "", e) : ""; }
    function field() { const e = flight(s); return hailed(s) ? row(e ? "" : "ok", e ? "next" : "check", "Последний рейс", e ? e.text : "Огни полосы горят, схема собрана", e ? "Шаг " + (e.step + 1) + " из " + WHOLE12 : "", e) : ""; }
    function below() { const e = object(s); return calledUp(s) ? row(e ? "" : "ok", e ? "next" : "check", "Объект под землёй", e ? e.text : "Бункер свободен, часть схемы у вас", e ? "Шаг " + (e.step + 1) + " из " + WHOLE7 : "", e) : ""; }
  }
  // An older game may have passed the chapter about the bicycle without having one.
  const skipped = (key) => /^own:|:bike$/.test(key), over = (i, now) => i < now && CHAPTERS[i].steps.every((v) => v.tasks.every((t) => !skipped(t.key) || progress(s, t) >= t.n));
  function journal() {
    const now = s.step >= STEPS.length ? CHAPTERS.length : STEPS[s.step].chapter, c = CHAPTERS[Math.max(0, page)];
    let first = STEPS.findIndex((x) => x.chapter === page);
    return '<section class="recipes"><header>' + glyph("journal") + '<h2>Журнал</h2></header><div class="chapters">' + btn("page:-1", "<b>" + glyph("people") + "</b>Выжившие", page < 0 ? "on" : "") + CHAPTERS.map((v, i) => btn("page:" + i, "<b>" + (over(i, now) ? glyph("check") : i + 1) + "</b>" + (i > now ? "Скоро" : v.title), (i === page ? "on" : "") + (i < now ? " done" : ""), i > now)).join("") + "</div></section>" + (page < 0 ? folk() :
      '<section class="plan story"><small>Глава ' + (page + 1) + " из " + CHAPTERS.length + "</small><h1>" + c.title + "</h1><p>" + c.story + "</p><ul>" +
      c.steps.flatMap((step, i) => { const n = first + i; return n > s.step ? [] : step.tasks.map((t) => { const p = n < s.step && !skipped(t.key) ? t.n : Math.max(0, progress(s, t)); return '<li class="' + (p >= t.n ? "ok" : "") + '">' + glyph(p >= t.n ? "check" : "next") + t.text + (howFar(s, t, " / ", p) && "<b>" + howFar(s, t, " / ", p) + "</b>") + "</li>"; }); }).join("") + "</ul>" +
      '<p class="note">Побеждено врагов: ' + s.kills + ". Опыт: " + s.xp + "." + (s.step >= STEPS.length ? " Главная история пройдена." : "") + "</p></section>");
  }
  // The map of the district: what is said about every place is in mapcard.js, the landscape and how it is moved in mapview.js.
  const chart = createChart({ g, s, btn, art, at: () => [place, spot] }), chartview = g.mapview?.(chart);
  // Another place has been tapped: only the card changes, land and pins stay where they are.
  function point(i, which = null) {
    place = i;
    spot = i < 0 ? null : which || chart.pick(i);
    const key = i === NONE ? "" : keyOf(i, spot), old = root.querySelector(".plan");
    old?.remove();
    root.querySelector(".window").insertAdjacentHTML("beforeend", chart.card());
    if (!old) root.querySelector(".plan")?.classList.add("fresh");
    root.querySelectorAll("[data-pin]").forEach((e) => e.classList.toggle("on", e.dataset.pin === key));
    if (i >= 0 && !chart.closed(i)) g.warm(i);
    chartview?.redraw();
    chartview?.choose();
    if (key) chartview?.show(key);
  }
  // Puts it on. What he had on before goes where such things lie at home.
  function don(list, i, to) {
    if (!equip(s, list, i, to)) return false;
    const old = list === s.chest && list[i];
    // On full shelves it lies on top: nothing is thrown away.
    if (old) { list[i] = null; const rest = stow(s, old.k, old.n, ownOf(old)); if (rest) s.chest.push({ ...old, n: rest }); }
    if (!s.zone) arrange(s);
    return true;
  }
  // Packing before an outing, and the box of what he rides beside all he owns, see pack.js.
  const skills = createSkillpage({ s, art, play });
  // He would like to have the third place: the page of the skills opens at the one that opens it.
  let wished = "";
  const wish = () => { wished = "hands"; note(s, "third"); };
  const kit = createPack({ g, s, root, wish, art, tracked, render, trip: () => ({ ...chart.trip(place, spot), on: mountOf(s, place) }), hero: (waits) => hero(waits), chosen: (...ref) => (ref.length ? (sel = ref[0]) : sel), eat: (ref) => { const it = ITEMS[at(ref)?.k]; if (!it || it.slot || !(it.food || it.water || it.hp)) return false; eat(ref); return true; } });
  // His inventory: far from home only what he has with him, at home with the shelves beside it.
  const housed = () => mode === "bag" && !s.zone, kitted = () => mode === "packing" || mode === "boot" || housed();
  function settings() {
    // What lies on the server, and the code for another phone, see cloudwin.js.
    const copy = g.copy?.view({ btn }) || "";
    const bar = (k, label) => '<label class="slide">' + label + '<input type="range" min="0" max="1" step="0.05" value="' + s.sound[k] + '" data-volume="' + k + '" /></label>';
    return '<section class="plan narrow"><header>' + glyph("gear") + "<h2>Настройки</h2></header>" + bar("music", "Музыка и природа") + bar("sfx", "Звуки") +
      '<div class="stack">' + btn("help", "Как играть") + btn("trial", "Проба забега") + btn("steady", "Камера в забеге: " + (s.steady ? "ровно" : "покачивание")) + btn("face", "Изменить внешность") + btn("full", "На весь экран") + btn("leave", "Выйти к играм") + btn("reset", trash ? "Точно начать заново?" : "Новая игра", trash ? "red" : "") + (takers.size && !copy ? btn("code", "Ввести код") : "") + (voice.listens() === null ? "" : btn("mic", "Микрофон: " + (voice.listens() ? "включён" : "выключен"))) + "</div>" + (copy && g.saved() ? "" : '<p class="note">' + (g.saved() ? "Прогресс сохраняется в этом браузере." : "Хранилище браузера недоступно: прогресс не сохранится.") + "</p>") + "</section>" + copy;
  }
  const HELP = [["Забег сквозь туман", "Между домом и другими местами герой бежит сам. Палец слева или справа, A и D: уклониться. Стреляет только круглая кнопка, всегда в ближайшего зомби. Здоровье то же, что и в игре, броня бережёт его и здесь. С собой нож и то, что в руках: чем стреляете и чем лечитесь. Второй ствол берётся одним касанием. Перевязка идёт пару секунд, большая аптечка дольше: герой сбавляет ход и не стреляет. Перед дорогой пустую руку можно наполнить одним касанием, прямо со склада. Чем ближе зомби, тем проще попасть, а после промаха можно выстрелить ещё раз. Перед дорогой видно, на сколько она зачищена. Кого вы застрелили на бегу, тот не вернётся, если вы добежали. На 100% бежать больше не нужно, и откроются места дальше"], ["Две руки", "В каждую можно положить что угодно: оружие, второй ствол, бинт, еду. Перетащите вещь на руку, и она там. У каждой вещи своя кнопка: бьёт, стреляет, лечит или кормит. Второй ствол меняется местами с первым одним касанием, на клавиатуре G, а если первый заклинило, герой сразу берёт второй. Третье место под рукой открывает навык «Ловкие руки». Всё, что при вас, видно на герое: топор и бита в руках или на поясе, пистолет в кобуре, автомат на ремне, винтовка за спиной"], ["Если вы погибли", "Вне дома это всерьёз, и в тумане, и на любой карте: всё, что лежало в рюкзаке, пропадает. То, что в обеих руках, одежда и сам рюкзак остаются, и то, чего второй раз не найти, как чертежи «Грома». Велосипед, мотоцикл и «Гром» вернутся домой, и всё, что лежало в их багажнике, тоже. Во дворе вы ничего не теряете. В забеге можно нажать паузу и повернуть назад: рюкзак цел, но убитые не в счёт"], ["Кухня", "На плите в доме готовят блюда. Каждое даёт усиление на несколько минут: быстрее бег, больше здоровья, сильнее удар. Действует только последнее блюдо, и в забеге тоже"], ["База", "Кнопка с домом: весь ваш дом перед вами, поверните его пальцем. Коснитесь части дома или картинки внизу: видно, какой она станет, что даст, что для неё нужно и кто должен жить у вас. Одна кнопка, и она вырастает на своём месте сама. Ставить ничего не надо"], ["Забор", "Частокол, кирпич со сталью, каменная стена с башней. Мертвецы давят на секции и ворота, стрелять можно прямо через щели. Повреждённое место чинят рукой, а всё сразу в «Базе»"], ["Дом", "Одежда и броня висят на складе: «Надеть лучшее» переоденет вас сразу. На диване восстанавливают здоровье"], ["Ресурсы", "Всё отрастает примерно за 12 минут игры. Если вернуться раньше, часть деревьев, руды и кустов ещё не выросла"], ["Деревья", "Каждое дерево можно срубить топором. Дома растут только сосны. Берёзы ищите в Сосновом бору, дубы в Дубовом лесу, клёны в Чёрном лесу и городке"], ["Закрытые двери", "Доски отрывают ломом, решётки режут дисковой пилой с отрезным диском. Для решёток нужен «Взломщик» 3 ступени, для сейфов 5"], ["Обыск", "Кнопка с лупой: шкафы, холодильники, багажники, полки. Что видно на полке, то и лежит внутри"], ["Этажи", "По лестнице просто идите, вверх или вниз"], ["Городок и больница", "Без каски, бронежилета и оружия там долго не прожить. Шум собирает зомби со всей улицы"], ["Навыки", "За каждый уровень даётся очко. Кнопка со звездой, K: восемь навыков по десять ступеней. Первые пять ступеней стоят по одному очку, остальные по два"], ["Крафт", "Кнопка с инструментами: простые вещи, которые делают руками, топор, кирка, повязки. Всё остальное делают на станках, а станки стоят в комнатах вашего дома"], ["Огнестрел", "Отдельная кнопка с оружием, Q. Герой сам целится в ближнего врага. Кольцо вокруг кнопки показывает, сколько оно ещё прослужит, промах тоже считается. Потом его заклинит, но вы его не теряете: почините на оружейном верстаке. Там же на него ставят глушитель, лазер и другое. Точнее всего стрелять вблизи, стоя или пригнувшись"], ["Самопал", "Собирается руками из бревна, гвоздей, болта и изоленты. Быстро разваливается, зато можно сделать где угодно"], ["Станции", "Материалы берутся сами, со склада и из рюкзака. Число на карточке показывает, сколько можно сделать сейчас. Удерживайте плюс, чтобы набрать много"], ["Стройка", "Кнопка с кирпичами на базе. Выберите вещь и нажмите «Разместить»: база откроется сверху. Вещь тянут пальцем, «Повернуть» поворачивает её. Два пальца приближают и отдаляют. «Переставить вещи»: всё, что уже стоит, и мебель старого дома можно передвинуть, повернуть или починить"], ["Переставить вещи", "Кнопка в окне стройки. Коснитесь того, что уже стоит, чтобы передвинуть, повернуть, починить или убрать"], ["Стены", "Подойдите к стене, чтобы улучшить или починить её. Сломанную стену дома и обломки своей можно собрать заново. Стреляют через бойницы и окна"], ["Мертвецы у дома", "Приходят сами, пока вас нет. Шум зовёт новых"], ["Движение", "Джойстик, на компьютере WASD"], ["Удар", "Круглая кнопка с оружием, пробел. Удерживайте, чтобы бить подряд"], ["Действие", "Кнопка с рукой, E: собрать, обыскать, открыть"], ["Тише", "Ящик скрипит, и враги рядом могут услышать. Пригнитесь, чтобы открыть его тише"], ["Пригнуться", "Кнопка с фигурой, Ctrl или X. Вас хуже замечают, первый удар сильнее"], ["Авто", "F: герой сам собирает всё на карте и защищается. Когда рюкзак полон, он относит собранное в багажник велосипеда, мотоцикла или «Грома» и собирает дальше. Лучшее оружие, инструменты, бинты и еда на дорогу остаются при нём"], ["Инструменты", "Ветки, камни и траву берут руками. Для сосен нужен топор, для валунов и руды кирка"], ["Еда и вода", "Если они на нуле, здоровье тает. Сытый герой лечится сам"], ["Зелёная граница", "Дойдите до неё и перейдите, чтобы выбрать другое место. Дома можно не ходить: коснитесь маленькой карты справа вверху"], ["Клавиши", "I рюкзак, C крафт, B стройка, J журнал, H лечение, Esc закрыть. В стройке: R повернуть, Enter поставить, Esc отмена"]];
  // As he stands before a mirror: two signs above him, on both sides what can be chosen, a ring below him that says he can be turned.
  // What he has turned at last is lit up. His name is as wide as it is written, so the pencil stands right behind it.
  let picked = "";
  function creator() {
    const arrow = (k, way, n, label) => '<button class="step ' + (way < 0 ? "prev" : "next") + '" data-op="look:' + k + ":" + way + ":" + n + '" aria-label="' + label + (way < 0 ? ", назад" : ", дальше") + '"><svg viewBox="0 0 22 34" aria-hidden="true"><path d="' + (way < 0 ? "M20.5 2 2 17l18.500 15Z" : "M1.500 2 20 17 1.500 32Z") + '"/></svg></button>';
    const row = (k, label, icon, n) => '<div class="pickrow' + (k === picked ? " on" : "") + '"><span>' + label + "</span>" + arrow(k, -1, n, label) + "<b>" + glyph(icon) + "</b>" + arrow(k, 1, n, label) + "</div>";
    const sign = (n, label, path) => '<button data-op="sex:' + n + '"' + (!!look.sex === !!n ? ' class="on"' : "") + ' aria-label="' + label + '"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="' + path + '"/></svg></button>';
    return '<section class="creator"><div class="sex">' + sign(0, "Мужчина", "M14.500 9.500 20.500 3.500M16 3.500h4.500V8M10 20.500a6 6 0 1 0 0-12 6 6 0 0 0 0 12Z") + sign(1, "Женщина", "M12 14.500a6 6 0 1 0 0-12 6 6 0 0 0 0 12ZM12 14.500v7M9 18.500h6") + "</div>" +
      '<div class="side">' + row("skin", "Цвет кожи", "hand", LOOKS.skin.length) + row("tone", "Цвет волос", "brush", LOOKS.tone.length) + '</div><div class="figure"><svg class="ring" viewBox="0 0 220 84" aria-hidden="true"><path d="M112 5C52 3 8 20 8 42c0 17 26 31 62 36C36 71 20 58 20 43c0-18 40-31 92-31v9l34-12L112-2ZM108 79c60 2 104-15 104-37 0-17-26-31-62-36 34 7 50 20 50 35 0 18-40 31-92 31v-9L74 75l34 11Z"/></svg></div><div class="side">' + row("hair", "Причёска", "hair", LOOKS.hair.length) + (look.sex ? "" : row("beard", "Борода", "beard", LOOKS.beard.length)) +
      '</div><label class="sign"><span class="nick" data-name="' + cap(look.name) + '"><input id="nick" maxlength="14" aria-label="Имя героя" autocomplete="off" spellcheck="false" value="' + cap(look.name) + '" /></span>' + glyph("pencil") + "</label>" + btn("accept", "Принять", "gold go") + "</section>";
  }
  HELP.splice(1, 0, ["Погоня", "На велосипеде и мотоцикле зомби бежит прямо на вас и хватается за руль. Увернитесь, пока он бежит, или сбросьте: на дороге стоят машины, ящики и камни, объезжайте их впритирку, чтобы преграда прошла с его стороны. Если долго его не сбрасывать, он перевернёт вас. А врезаться нельзя: лоб в лоб это конец. Обе руки на руле, поэтому в седле не стреляют и не перевязываются. На «Гром» они прыгают с обочины и виснут на бортах: сбивайте их так же, или из пистолета, шипами и форсажем. Трое с одной стороны перевернут и машину."]);
  HELP.splice(1, 0, ["Потерянный рюкзак", "Кто погиб вне дома, приходит в себя без рюкзака: он остаётся там, где вы упали, вместе с вещами. Над ним горит красный дым, его видно издалека, и на карте он отмечен. Пробегите рядом, и рюкзак снова у вас, а на месте он ляжет рядом с вами. Упадёте снова с вещами, и прежний пропадёт"], ["Толпа в тумане", "Кто стоит спиной, вас ещё не заметил. Кто поднял руки, идёт к вам. В последний миг он уже не свернёт: тогда и уходите в сторону. Бегуна слышно раньше, чем видно. В траве могут ползти и лежать. О бревно можно споткнуться, а за стогом могут ждать. Убитые идут в счёт дороги, только если вы добрались до конца. На велосипеде всё быстрее: догоняют и сбоку, а руль слушается не сразу"]);
  HELP.unshift(["Большие здания", "Когда у вас живут " + CROWD + " человек, двор становится посёлком, и в «Базе» открываются последние уровни мастерской, столярной, плавильни и склада: кузница, лесопилка, большая печь и второй ярус. Они встают на место старых станков, вещи и уровни останутся"], ["Заказы", "Каждый, кто живёт у вас, берёт заказы на своём станке: плотник пилит, шахтёр плавит, оружейник куёт, Галина готовит, механик возится в гараже. Скажите только, сколько нужно: до трёх заказов подряд, до " + MOST + " штук в каждом. Мастер работает и тогда, когда вас нет. Материалы он берёт со склада и из рюкзака, готовое кладёт на склад. Кнопка «Держать»: столько штук всегда будет лежать наготове. В больших зданиях посёлка заказ вдвое быстрее и на пятую часть дешевле. Оружие оружейник собирает тогда, когда вы сами собрали его пару раз. Кто чем занят и чего не хватает, видно в окне «Посёлок», на странице «Работа»"], ["Работа", "Руками вещь готова за пару секунд. За верстаком и столярным столом герой работает сам, пока стоит рядом. Отойдёте, и начатое подождёт: нажмите кнопку руки, и работа пойдёт дальше. На плите вы готовите сами: смотрите на еду, она покажет, когда пора"]);
  HELP.unshift(["Посёлок", "Каждый, кто живёт у вас, тоже ест: " + EATS + " еды в день, а день длится " + DAY / 60 + " минут игры. Еду они сами берут со склада, сначала ту, что проще. Вверху справа видно, сколько у вас людей, сколько еды и на сколько её хватит. Коснитесь этих чисел: там видно, кто чего хочет, и можно закрыть еду, которую нельзя брать. Довольные чаще делают подарки, голодные перестают работать, но никто не уходит"], ["Грядки и куры", "Грядки разбивают в «Базе», часть «Задний двор»: сначала две, потом четыре и куры, в конце теплица, в ней всё растёт в полтора раза быстрее. Подойдите к грядке и выберите, что посеять: картошка, капуста, кукуруза или тыква, одна штука на семена. Пакетики семян лежат в ящиках в бору и на Тихой ферме, из такого вырастет что захотите. Урожай созревает за день посёлка, растёт и без вас. Одному достаётся половина, с Галиной весь: она сама собирает и сеет снова. Зомби вытаптывают грядки, прячьте их за забором. Пять кур несут яйца, пока на складе есть кукуруза"], ["Общий котёл", "Он стоит на террасе большой кухни, её строят в «Базе». Горячее из котла нравится всем больше, чем еда из банки, и продуктов уходит меньше. Включите «Каждый день», и он будет варить сам"]);
  HELP.unshift(["Выжившие", "Дым, стук, гудки, голос в эфире или мигающий свет: где-то рядом живой человек. Освободите его и позовите к себе: к тропе вы прорвётесь вдвоём, он сражается рядом с вами. Если он упадёт, подойдите и нажмите кнопку с рукой. Скажете «Не сейчас», и он подождёт у своей двери. Дома он спросит, где ему спать. У каждого своя комната там, где он работает, а пока её нет, он спит у костра. Подойдите к нему и нажмите кнопку с рукой, и он скажет, что ему нужно"]);
  HELP.unshift(["Велосипед", "Рама лежит в траве Соснового бора. Колёса, цепь, руль и седло снимают со старых велосипедов в бору и карьере. Собирают его дома, у стены под навесом. Готовый он всегда с вами: куда бы вы ни собрались, вы едете на нём, и обратно тоже. Сядете на него дома, и сразу откроется карта. Сзади у него багажник, 15 ячеек: слева всё, что у вас есть, справа он. Что вы положили туда сами, там и останется"]);
  HELP.unshift(["Машины", "Сзади открывается багажник, у двери водителя можно сесть. Кто не видел, как вы сели, тот вас не найдёт, а кто видел, вытащит через несколько секунд. Сигнал собирает к машине всех вокруг: так уводят толпу. С любой другой стороны держите кнопку руки и ведите джойстиком: машина катится, и ею можно перегородить проход."]);
  HELP.unshift(["Гараж", "Сначала это навес с верстаком: велосипед стоит под крышей и едет чуть быстрее, а на верстаке делают большой короб, 20 ячеек вместо 15, и собирают мотоцикл. С механиком навес становится гаражом с воротами и ямой для «Грома», там куют разводной ключ и гонят бензин из кукурузы. На 3 уровне чинят и красят «Гром»"]);
  HELP.unshift(["Мотоцикл", "В сумках 45 мест, втрое больше, чем у велосипеда, и едет он намного быстрее. Одна канистра бензина уходит на всю вылазку, туда и обратно. Где дорога уже свободна, бензин не тратится. Канистры попадаются в багажниках, в гаражах и в ящиках депо. Куда велосипед не доедет, вы берёте его сами собой, а сядете на него дома, поедете на нём куда угодно. Сумки открываются сзади, улучшения у переднего колеса. В тумане мотоцикл сбивает мелких зомби, но каждый удар отнимает немного здоровья. Громилу и дерево объезжайте: вылетите из седла. В гараже на него ставят таран, щитки, прожектор, шипы, вторую пару сумок, форсаж и канистру на раму"]);
  HELP.unshift(["«Гром»", "Постройте гараж с воротами и закатите туда машину со двора: держите кнопку руки и ведите. Собирают её прямо там, узел за узлом: колёса, двигатель, карбюратор, радиатор, коробку, насос и электрику. В каждый узел идёт мелочь из ящиков, прокладки, клапаны, свечи: ставьте сколько есть и в любом порядке, она останется на месте. Так же собирают и мотоцикл. Если повезёт найти двигатель или колёса целиком, узел готов сразу, а схема двигателя заменит половину его деталей. На поездку сквозь туман уходят две канистры, зато мест 60. В тумане машина давит мелких, а громилы, деревья и камни мнут железо. Если она заглохнет, дальше вы бежите сами, а механик привезёт её домой. Чинят её сталью. Там же вешают таран, броню и всё остальное, для этого нужны механик и гараж 3 уровня"]);
  HELP.unshift(["Сборы", "Слева лежит всё, что есть дома: в первой вкладке всё сразу, в других что-то одно, лучшее первым. Справа вы сами, рюкзак и багажник того, на чём вы едете. Одно касание берёт вещь, справа касание возвращает её домой, и всё можно перетащить. Линия под вещью показывает, сколько от неё осталось. Крестик ведёт обратно на карту"]);
  HELP.unshift(["Печь и пила", "Металл и доски вы делаете своими руками. У печи тяните рычаг мехов вниз и держите стрелку в золотом, пока руда не расплавится, потом ведите струю по формам. Бревно толкайте через пилу, на сучках медленнее. Медь, сталь и титан просят больше внимания, у каждого дерева тоже свой характер. За чистую работу получается один слиток или одна доска сверху. Начатое подождёт, руда и брёвна не пропадают. Когда у вас живёт шахтёр или плотник, он делает всё это на заказ"]);
  HELP.unshift(["Ткацкая", "Здесь ткут и шьют всё, что вы носите. Из той же травы станок даёт на треть больше ткани, верёвок и бинтов, чем руки. Челнок бросайте вбок, а когда он долетел, тяните раму на себя. Наборов одежды пять, и за защиту вы платите: железо тяжёлое и гремит, накидка следопыта тихая, но тонкая. Сапог и ухо рядом со щитом в инвентаре показывают, легче ли бежать и далеко ли вас слышно. Весь набор целиком даёт ещё кое-что. Вещь, сшитая без ошибок, носится на пятую часть дольше"]);
  HELP.unshift(["Костёр", "Нужно сырое мясо и любое бревно, одного хватает на три куска. Костёр есть у дома и в каждом лагере выживших: там жарите то, что несёте с собой. Жарите вы сами, на решётке над углями. Смотрите на край куска: он румянится снизу вверх. Дошло до середины, и сверху выступил сок: смахните вверх, кусок перевернётся. Красная полоса сбоку пропала: готово, тяните к себе и разрежьте. С одной стороны огонь жарче, там быстрее. Упал жир и вспыхнуло пламя: отодвиньте мясо пальцем и верните назад. По одному куску видно, как удались остальные: румяная корочка с двух сторон даёт кусок сверху, сырое и горелое отнимает. Пока мясо на огне, можно уйти, и ничего не пропадёт. Жареное сытно и лечит, от сырого плохо"]);
  HELP.unshift(["Мастерство", "Чем чаще вы делаете вещь, тем быстрее идёт дело. С десятого раза, или после трёх раз без ошибок, она готова сразу, без сборки. Так же у печи, у пилы, у ткацкого станка и у костра. Добавка за чистую работу выходит, только когда вы делаете сами"]);
  HELP.unshift(["Тихий удар", "Пригнитесь и зайдите сзади или сбоку. Над тем, кого можно взять, появится клинок, и такой же будет на кнопке удара. Один удар, и никто не услышит, заметит только тот, кто стоит вплотную. Сильного это лишь ранит. Чем бить, неважно, нож на поясе тоже годится и от этого не ломается. Опыта за тихую работу в полтора раза больше"], ["Бой", "Когда враг замахивается, вокруг него растёт красный круг. Отойдите, пока он не заполнился, и сразу шагните обратно и бейте. Двое сразу уже опасны, от троих лучше уйти. Топором и битой бить долго, мачете и пистолет решают быстро"]);
  HELP.splice(2, 0, ["Кувырок", "Сначала его нужно выучить, это навык. Потом быстро нажмите «Пригнуться» два раза (X или Ctrl): герой катится туда, куда тянет джойстик, и удар проходит мимо. Кувырок стоит немного воды и еды: сейчас %WATER и %FOOD. Без сил не получится, поэтому ешьте и пейте. Полторы секунды после кувырка герой не приседает, чтобы лишнее нажатие не мешало в бою"], ["Склад", "Всё, что вы приносите домой, лежит у вас в рюкзаке, пока вы его не разгрузите: кнопка есть на складе и в инвентаре. То, что вы взяли с собой из дома, остаётся при вас. Что вы сделали дома, сразу лежит на полках. По полкам видно, сколько занято. Подойдите к любой: круглые кнопки покажут только материалы, оружие, еду или одежду. Чтобы взять вещь, коснитесь её дважды или перетащите. Нет места: поставьте ещё полку"]);
  function dialog() {
    const d = store;
    // list: several short pieces of news, each with its sign. body: more than words. look: the whole window looks different, see doom.css.
    const told = d.body ? d.body : d.list ? '<ul class="tell">' + d.list.map(([k, t]) => "<li>" + sign(k) + "<span>" + t + "</span></li>").join("") + "</ul>" : "<p>" + d.text + "</p>";
    return '<section class="plan narrow dialog' + (d.list ? " told" : "") + '"><h1>' + d.title + "</h1>" + told + '<div class="stack">' + d.actions.map(([label], i) => btn("choose:" + i, label, i ? "" : "gold")).join("") + "</div></section>";
  }
  const VIEWS = { packing: () => kit.view(), boot: () => kit.view(), bag: () => (housed() ? kit.view() : inventory() + hero()), store: () => inventory() + container(), craft: crafting, journal, map: chart.view, settings, look: creator, dialog, village: () => g.settle.view({ art, btn }), pot: () => g.settle.pot({ art, btn }), trade: () => g.trade.view({ art, glyph }), field: () => g.plots.view({ art, btn }), stock: () => { goes = new Set(spoils(s).map(([k]) => k)); return inventory() + stock(); }, fire: hearth, skills: () => skills.view(), help: () => '<section class="plan help"><header>' + glyph("journal") + "<h2>Как играть</h2></header><dl>" + HELP.map(([a, b]) => "<dt>" + a + "</dt><dd>" + b.replace("%WATER", plain(rollCost(s).water)).replace("%FOOD", plain(rollCost(s).food)) + "</dd>").join("") + "</dl></section>" };
  // ---------- by hand ----------
  // Out of the backpack a thing takes him about two seconds, see labor.js: the window stays open, the button fills, and the next
  // tap on it stops him. Nothing is taken before a piece is ready, so nothing is lost whatever he does.
  // hand: { op: the button, k, n: so many times, done, t, all: seconds for one, then: what happens then }.
  let hand = null, knock = 0;
  const SOFT = { bandage: "bandage", cloth: "rummage", rope: "rummage", pack: "rummage", cap: "rummage", med: "bandage", roast: "fire", axe: "rasp", pick: "rasp", spear: "rasp", knife: "rasp" };
  function begin(op, k, n, all, then) { hand = { op, k, n, done: 0, t: 0, all: all * (1 - brisk(s)), then }; knock = 0; }
  // The button he works with: it fills, and says what the next tap does.
  function dress() {
    const h = hand, b = h && root.querySelector('[data-op="' + h.op + '"]');
    if (!b) return;
    b.disabled = false;
    b.classList.add("busy");
    b.innerHTML = '<i class="flow"></i><span>' + (h.k === "roast" ? "Жарю" : h.k === "trunk" ? "Собираю" : "Делаю") + (h.n > 1 && h.k !== "roast" ? ": " + (h.done + 1) + " из " + h.n : "") + "<small>стоп</small></span>";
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
    // What his hands know is there at once, all of it, wherever it is made, and he may tap as fast as he can.
    const k = recipe, cast = labor.played(tab, k), sure = (tabled(k) || cast) && mastered(s, labor.knack(tab, k)), now = performance.now(), quick = now - lately < (sure ? 120 : 260);
    lately = now;
    if (quick) return;
    if (hand) return void (hand = null);
    const n = RECIPES[k] && many(k) ? Math.max(1, Math.min(times, most(s, k) || 1)) : 1;
    if (BUILDS[k]) {
      const set = () => { close(); g.place(k); };
      return BUILDS[k].hand ? begin("make", k, 1, labor.handOf(k), set) : set();
    }
    // Everything else he makes himself on the table, part by part: of small things the first one, the others go fast then.
    if (g.table?.has(k) && !cast) return g.table.open(k, n, tab);
    if (!sure && !WHO[tab] && !cast) return begin("make", k, n, labor.handOf(k), () => { times = Math.max(1, times - 1); return g.craft(k, 1, tab); });
    if (!sure && (cast || labor.ownOf(k))) { times = 1; return g.toil(tab, k, n); }
    const was = spots(k), got = g.craft(k, sure ? n : 1, tab);
    if (got) { finished(k, got, was, sure ? readyLine(k, got) : ""); render(); fly(); }
  }
  // The answer stays for a moment: how many, and where they lie now.
  let fading = 0;
  function finished(k, n, was, line) {
    const now = spots(k);
    answered(k, n, Object.keys(now).filter((w) => now[w] > was[w]), line);
  }
  function answered(k, n, to, line = "") {
    made = { k, n, to, line };
    clearTimeout(fading);
    fading = setTimeout(() => { made = null; if (["craft", "fire"].includes(mode)) redraw(); }, 2400);
  }
  // The new thing flies to where it lies now, and the number there jumps. off: [x, y, how wide] it comes from the table, where he has just
  // seen it.
  function fly(off) {
    const from = root.querySelector(".blue > .art, .spit i"), to = root.querySelector(".have .new");
    if (!from?.animate || !to || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const el = document.createElement("div"), at = (e, size) => { const r = e.getBoundingClientRect(); return "translate(" + (r.left + r.width / 2) + "px," + (r.top + r.height / 2) + "px) translate(-50%,-50%) scale(" + size + ")"; };
    el.className = "drag";
    el.innerHTML = art(made.k);
    root.append(el);
    if (off) return void (el.animate([{ transform: "translate(" + off[0] + "px," + off[1] + "px) translate(-50%,-50%) scale(" + off[2] / (el.offsetWidth || 80) + ")" }, { transform: at(to, 0.3), opacity: 0.6 }], { duration: 420, easing: "cubic-bezier(0.5, 0, 0.7, 1)" }).onfinish = () => el.remove());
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
  const settle = () => { g.turns?.(root.querySelector(".turns")); root.querySelectorAll(".mats").forEach((e) => e.classList.toggle("rolls", e.scrollHeight > e.clientHeight + 10)); dress(); };
  function render() {
    const scroll = root.querySelector(".list,.bin")?.scrollTop;
    const lockedOpen = mode === "look" || mode === "dialog";
    root.className = "view-" + mode + (housed() ? " house" : mode === "dialog" && store.look ? " " + store.look : "");
    root.innerHTML = '<div class="window">' + VIEWS[mode]() + "</div>" + (lockedOpen ? "" : '<button id="close" data-op="close">' + glyph("close") + "<span>" + (mode === "packing" ? "Назад" : "Закрыть") + "</span></button>");
    const list = root.querySelector(".list,.bin"), mats = root.querySelector(".plan .mats");
    if (list && scroll) list.scrollTop = scroll;
    if (mats) (mats.onscroll = () => mats.classList.toggle("below", mats.scrollHeight - mats.clientHeight - mats.scrollTop > 6))();
    settle();
    const figure = root.querySelector(".figure");
    if (figure) g.figure(figure, mode === "look" ? look : null);
    if (kitted()) kit.after();
    seen = busy() ? g.orders.sum(tab) : "";
    unfold();
    if (mode === "map") chartview?.open(root, place === NONE ? "" : keyOf(place, spot));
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
    if (on) g.flow(dt, busy() ? tab : "");
    // The last piece ends it, and that is to be seen as well.
    if (!busy() || (glance -= dt) > 0) return;
    glance = 0.2;
    if (g.orders.sum(tab) === seen) g.orders.live(tab, root); else if (!pressed() && !hold) render();
  }
  // Something of his own has become ready over the fire while he looks at it.
  function ready2(k, n, home) { if (busy() && recipe === k) answered(k, n, [home ? "chest" : "bag"]); }
  let fresh = false, since = 0;
  function open(id, o = {}) {
    // Whatever belongs to the house is built in one window, see basewin.js.
    const to = id === "home" ? "house" : id === "base" ? o : id === "craft" && (o.tab === "build" || (BUILDS[o.recipe] && partOf(o.recipe))) ? partOf(o.recipe) || "" : null;
    if (to !== null) return g.base(to);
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
    // He comes back from the table: here he reads that it is ready and where it lies. His next tap counts at once.
    if (o.made) { answered(o.made.k, o.made.n, o.made.to, o.made.line); since = -1e9; }
    trash = false;
    sift = KINDS[o.tab] ? o.tab : "all";
    word = "";
    lately = -1e3;
    onClose = o.onClose || null;
    home = !!o.home; unpacked = false;
    if (["store", "dialog"].includes(id)) store = o;
    if (id === "boot") kit.begin(o.box); else if (housed()) kit.begin("", true);
    // He is hurt: what heals him is chosen already, in his backpack or on the shelves, and the golden button puts it on.
    if (id === "bag" && o.cure) { const [list, i] = remedy(s) || [s.chest, s.zone ? -1 : s.chest.findIndex((v) => ITEMS[v?.k]?.quick)]; if (list !== s.gear && i >= 0) sel = [list === s.bag ? "bag" : "chest", i]; }
    // The story may ask for several at once.
    times = Math.max(1, o.times || 1);
    // What was done at an old station is done in the big building that stands in its place.
    if (id === "craft") { part = ""; if (o.tab) tab = STANDS[o.tab] && replaced(s, o.tab) ? STANDS[o.tab][0] : o.tab; if (o.recipe) recipe = o.recipe; }
    if (id === "skills") { skills.open(wished); wished = ""; }
    if (id === "journal") page = s.step >= STEPS.length ? CHAPTERS.length - 1 : STEPS[s.step].chapter;
    if (id === "map") { place = o.place ?? s.zone; spot = o.spot || chart.pick(place); g.warm(place); }
    if (id === "look") picked = "", look = { sex: 0, skin: 0, tone: 0, hair: 0, beard: 2, name: "Выживший", ...s.look };
    root.hidden = false;
    render();
    // He comes back from his work: the list is where he has left it.
    if (o.down) { const list = root.querySelector(".list"); if (list) list.scrollTop = o.down; }
    // The list of the weaving room is long: it opens where the piece lies that is asked for.
    else if (mode === "craft" && tab === "loom") { const list = root.querySelector(".list"), on = list?.querySelector(".card.on"); if (on && on.offsetTop + on.offsetHeight > list.offsetTop + list.clientHeight) list.scrollTop = on.offsetTop - list.offsetTop - (list.clientHeight - on.offsetHeight) / 2; }
    if (o.made?.from) fly(o.made.from);
    // It takes a moment to knead the land: the finger that opened the map may still be on the glass after that.
    if (id === "map") since = performance.now();
  }
  // The land goes away with the window. While he packs it stays: he may come back to it.
  const unfold = () => { if (mode !== "map" && mode !== "packing") chartview?.close(); document.body.classList.toggle("mapping", mode === "map"); };
  function close(force) {
    if (!mode || (!force && (mode === "look" || mode === "dialog"))) return;
    // What his hands have begun is finished while he gets up: only a second tap on the button stops it, or somebody who attacks.
    const done = onClose, was = mode, late = !force && hand && !BUILDS[hand.k] ? hand : null;
    mode = store = onClose = hand = null;
    root.hidden = true;
    root.innerHTML = "";
    unfold();
    g.figure(null);
    g.turns?.(null);
    if (was !== "dialog") play("drop");
    if (was === "packing") kit.undo();
    done?.();
    g.resume();
    if (late?.then(late)) g.say("Готово: " + (ITEMS[late.k]?.name || "багажник").toLowerCase());
  }
  // The cross: out of the window before an outing it leads back to the map, and only from there back into the game.
  function out() {
    if (mode !== "packing") return close();
    kit.undo();
    mode = "map";
    fresh = true;
    since = performance.now();
    play("drop");
    render();
  }
  // Finding loot counts for the campaign, moving things at home does not.
  function tracked(fn) {
    const mine = () => { const m = {}; for (const o of [...s.bag, ...Object.values(s.gear)]) if (o) m[o.k] = (m[o.k] || 0) + o.n; return m; };
    const before = mine(), armed = bladeOf(s), r = packed(s, fn);
    if (mode === "store" && store.loot) for (const [k, n] of Object.entries(mine())) if (n > (before[k] || 0)) { g.unheard?.(k); note(s, "get:" + k, n - (before[k] || 0)); }
    if (bladeOf(s) && bladeOf(s) !== armed) note(s, "equip:weapon");
    g.changed();
    return r;
  }
  function transfer(a, b) {
    if (kitted()) return void kit.move(a, b);
    const o = at(a);
    if (!o || same(a, b)) return false;
    // Changing places works both ways, so both things have to fit.
    let ok = false;
    // On the shelves everything finds its place by itself, and what comes from there takes the place he chose.
    if (mode === "stock" && (athome(a[0]) || athome(b[0]))) { if (!athome(a[0])) putAway(a); else if (b[0] === "bag") fetch(a, b[1]); return false; }
    // Over himself: he puts it on, takes it in his hand, or it goes into his mouth.
    if (b[0] === "gear" && b[1] === undefined) { if (a[0] !== "gear" && usable(ITEMS[o.k])) useItem(a); return false; }
    // Dropped somewhere beside the cells.
    if (b[1] === undefined) return false;
    // A knife has its place on his belt, over which of his hands he lets go of it is the same. What they do not take says why.
    if (HANDS.includes(b[1]) && slotOf(o.k) === "knife") b = ["gear", "knife"];
    const why = b[0] === "gear" && refuses(s, b[1], o.k);
    if (why) { if (why === SHUT) wish(); play("full"); g.say(why); return false; }
    tracked(() => {
      if (b[0] === "gear") {
        ok = a[0] === "gear" ? pass(s, a[1], b[1]) : suits(s, b[1], o.k) && equip(s, listOf(a[0]), +a[1], b[1]);
      } else if (a[0] === "gear") {
        const to = listOf(b[0]), t = to[b[1]];
        ok = t ? suits(s, a[1], t.k) && equip(s, to, +b[1], a[1]) : unequip(s, a[1], to, +b[1]);
        if (!ok && a[1] === "back") g.say("Сначала освободите рюкзак");
      } else ok = shift(listOf(a[0]), +a[1], listOf(b[0]), +b[1]);
    });
    if (ok) { play(b[0] === "gear" ? "equip" : "drop"); s.count[HOUSE] = 1; }
    return ok;
  }
  const athome = (where) => ["store", "chest"].includes(where);
  // One thing onto the shelves, or as much of it as finds a place.
  function putAway(ref) {
    const list = listOf(ref[0]), o = list[ref[1]], rest = tracked(() => { const n = stow(s, o.k, o.n, ownOf(o)); list[ref[1]] = n ? { ...o, n } : null; return n; });
    play(rest ? "full" : "drop");
    word = rest ? "<b>Склад полон.</b> " + wider(s) + ", и места станет больше." : "";
  }
  // From the shelves into the backpack. j: the cell he let go of it over, if there is room.
  function fetch(ref, j) {
    const list = listOf(ref[0]), i = +ref[1], o = list[i], free = j !== undefined && (!s.bag[j] || s.bag[j].k === o.k);
    const rest = tracked(() => { if (free) shift(list, i, s.bag, +j); if (list[i]) { const one = [list[i]]; pour(one, 1, s.bag, slotCount(s)); list[i] = one[0]; } const n = list[i]?.n || 0; arrange(s); return n; });
    play(rest ? "full" : "drop");
    word = rest ? "<b>Рюкзак полон.</b> Сначала уберите из него лишнее." : "";
  }
  function quick(ref) {
    const o = at(ref);
    if (!o) return;
    if (mode === "stock") { (athome(ref[0]) ? fetch : putAway)(ref);
    } else if (mode === "store") {
      const from = listOf(ref[0]), to = ref[0] === "store" ? s.bag : store.list, limit = ref[0] === "store" ? slotCount(s) : store.list.length, one = [o];
      tracked(() => { if (!pour(one, 1, to, limit)) g.say(ref[0] === "store" ? "Ваш инвентарь полон" : "Ящик полон"); from[ref[1]] = one[0]; });
      play("drop");
    } else useItem(ref);
    s.count[HOUSE] = 1;
    sel = null;
  }
  function useItem(ref) {
    const o = at(ref), it = ITEMS[o.k];
    if (ref[0] === "gear" && (it.slot || !(it.food || it.water || it.hp))) {
      if (tracked(() => unequip(s, ref[1]))) play("equip");
      else g.say(ref[1] === "back" ? "Сначала освободите рюкзак" : "Ваш инвентарь полон");
      sel = null;
    } else if (it.slot) {
      // What he fights with goes into the hand that is still free, and with both of them full in exchange for its own kind.
      const to = relief(s, o) || placeFor(s, o.k);
      if (tracked(() => don(listOf(ref[0]), +ref[1], to))) play("equip");
      else if (it.slot === "back") return void g.say("Сначала освободите нижние ряды рюкзака");
      sel = mode === "stock" ? null : ["gear", to];
      if (mode === "stock") word = "<b>" + it.name + ":</b> " + (fights(o.k) ? "уже в руках" : it.slot === "knife" ? "уже на поясе" : "уже на вас") + ".";
    } else if (it.food || it.water || it.hp) eat(ref);
  }
  // Eats, drinks or heals, from the backpack or straight from the shelves. There the next one of its kind is chosen.
  function eat(ref) {
    const list = ref[0] === "gear" ? s.gear : listOf(ref[0]), { k, n } = at(ref);
    g.consume(list, ref[1]);
    if (at(ref)?.k === k && at(ref).n === n) return;
    if (athome(ref[0])) { arrange(s); g.changed(); }
    if (mode === "stock" || mode === "fire") word = "Еда " + Math.round(s.food) + ", вода " + Math.round(s.water) + ", здоровье " + Math.ceil(s.hp) + " из " + maxHp(s) + ".";
    if (at(ref)?.k !== k) { const i = (mode === "stock" || housed()) && athome(ref[0]) ? s.chest.findIndex((o) => o?.k === k) : -1; sel = i < 0 ? null : [ref[0], i]; }
  }
  function run(op) {
    const [cmd, a, b, n] = op.split(":");
    if (!["trash", "reset"].includes(cmd)) trash = false;
    word = "";
    tapped = null;
    if (cmd === "close") return out();
    // What he makes by hand he leaves as soon as he does something else.
    if (hand && op !== hand.op) hand = null;
    if (cmd === "kit") return kit.run(a, b);
    // Pinned or taken off: what is missing for it stands on the left of the game from now on.
    if (cmd === "pin") { if (pins.toggle(s, op.slice(4))) g.say(pins.said(pins.pinned(s).name)); play("click"); g.changed(); return render(); }
    if (cmd === "copy") { play("click"); return g.copy.run(a); }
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
        if (!s.zone) arrange(s);
        sel = null;
        play("drop");
        g.changed();
      }
    } else if (cmd === "takeall") { const all = tracked(() => (store.first?.(), pour(store.list, store.list.length, s.bag, slotCount(s)))); play("pick"); if (all && (store.loot || store.once)) return close(); if (!all) g.say("Ваш инвентарь полон"); }
    else if (cmd === "putall") { if (!tracked(() => putAll(s, store.list))) g.say("Ящик полон"); play("drop"); }
    else if (cmd === "dress") { if (tracked(() => putOnBest(s))) { play("equip"); g.say("Надето лучшее из того, что есть"); } else g.say("На вас уже лучшее"); }
    // What he puts together part by part has a picture of its own: the button opens it, or a second tap on its card.
    else if (cmd === "rig" || (cmd === "recipe" && a === recipe && rig.opens(s, a))) { play("click"); return g.rig(a); }
    else if (cmd === "recipe") { recipe = a; times = 1; made = null; part = ""; }
    // One of the five parts of the motorcycle: where does it lie?
    else if (cmd === "part") { part = a; play("click"); return redraw(); }
    // The car: a look at one of its parts or colours, or something is done to it before his eyes.
    else if (cmd === "grom") { if (a === "see") { part = b; play("click"); return redraw(); } close(); return g.garage(b === undefined ? a : a + ":" + b); }
    else if (cmd === "tune") { play("click"); return g.tune(a, b); }
    else if (cmd === "base") return g.base(a);
    // Something for his motorcycle, see outfit.js: it is put on where that stands.
    else if (cmd === "moto") { close(); return g.hang(a); }
    else if (cmd === "trunk") { if (hand) hand = null; else begin("trunk", "trunk", 1, labor.FIT, () => { if (!addTrunk(s)) return 0; g.fitted(); return 1; }); }
    else if (cmd === "seek") { s.track = a; close(); return g.changed(); }
    // Only the plan changes, the list stays where it is.
    else if (cmd === "times") { times = Math.max(1, +a); play("click"); return redraw(); }
    // He roasts it himself, or his hands know it and it is there at once. Otherwise five pieces fit on the spit.
    else if (cmd === "roast") {
      const was = spots("roast"), n = Math.min(times, pit.most(s)), now = performance.now(), quick = now - lately < 120, done = hand || quick ? 0 : g.grill(n);
      lately = now;
      if (done === true || quick) return;
      if (done > 0) { finished("roast", done, was); g.changed(); render(); return fly(); }
      if (hand) hand = null; else if (done === false) { let left = n; begin("roast", "roast", Math.ceil(left / 5), labor.ROAST, () => { const n = g.roast(Math.min(5, left)); left -= 5; times = Math.max(1, left); return typeof n === "number" ? n : 0; }); }
    }
    else if (cmd === "unload") {
      // First what he has found: what he took along stays with him. A second tap puts that away as well.
      const loot = spoils(s).length > 0, from = flying(), { moved, lack } = tracked(() => unload(s, !loot));
      if (lack.length && s.news) s.news.full = true;
      play(lack.length ? "full" : "drop");
      word = lack.length ? "<b>Склад полон.</b> Часть вещей осталась " + where(lack) + ". " + wider(s) + "." : loot ? "<b>Всё на полках.</b> Что вы взяли с собой, осталось при вас." : "<b>Всё на складе.</b> Оружие и инструменты остались при вас.";
      if (housed()) kit.say(lack.length ? '<b class="no">Склад полон</b>' : "");
      sel = null;
      unpacked = moved.length > 0;
      g.changed();
      render();
      return land(from, moved);
    }
    else if (cmd === "bigger") return g.say("Нужен рюкзак больше");
    else if (cmd === "sift") { sift = a; if (sel && athome(sel[0])) sel = null; }
    else if (cmd === "fetch") { quick(sel); sel = null; }
    else if (cmd === "more") return g.base("store");
    else if (cmd === "eat") { const i = s.bag.findIndex((o) => o?.k === a); eat(i < 0 ? ["chest", s.chest.findIndex((o) => o?.k === a)] : ["bag", i]); }
    else if (cmd === "skill") skills.pick(a);
    else if (cmd === "learn") skills.learn(a);
    // Needle and thread, or the hammer.
    else if (cmd === "mend") { const o = at(sel), done = mend(s, o); if (done && !s.zone) arrange(s); play(!done ? "full" : mendWord(o.k) === "Зашить" ? "bandage" : "craft"); }
    else if (cmd === "make") { make(); if (!mode) return; }
    else if (cmd === "page") page = +a;
    else if (cmd === "trace") { s.track = a; g.say("Метка ведёт: " + (lines(s).find((v) => v.line === a)?.text.toLowerCase() || "")); }
    else if (cmd === "place") { play("click"); return point(+a, b); }
    // A finger on the land itself: the place it means, or he only wants to see more of the map.
    else if (cmd === "ground") { const [i, which] = (chartview?.under() || "").split(":"); play("click"); return i ? point(+i, which) : point(NONE); }
    else if (cmd === "whole") { play("click"); if (!root.querySelector(".whole").classList.contains("on")) point(NONE); return chartview?.overview(); }
    else if (cmd === "depart") { const to = place, at = spot; close(); g.travel(to, at); return; }
    else if (cmd === "go") {
      if (chart.packs(place, spot)) { mode = "packing"; sel = null; kit.begin(); fresh = true; since = performance.now(); play("open"); }
      else { const to = place, at = spot, stay = chart.here(to, at); close(); if (!stay) g.travel(to, at); return; }
    }
    else if (cmd === "help") mode = "help";
    else if (cmd === "face") return open("look");
    else if (cmd === "full") return g.fullscreen();
    else if (cmd === "leave") return g.leave();
    else if (cmd === "trial") { close(); return g.trial(); }
    else if (cmd === "code") return void enter(() => mode && render());
    else if (cmd === "mic") return void voice.toggle().then(() => mode && render());
    else if (cmd === "steady") s.steady = !s.steady;
    else if (cmd === "reset") { if (trash) return g.reset(); trash = true; }
    else if (cmd === "sex") { look.sex = +a; look.hair = look.sex ? 4 : 0; }
    else if (cmd === "look") { picked = a; look[a] = (look[a] + +b + +n) % n; }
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
    if (e.target.id === "nick") e.target.parentElement.dataset.name = e.target.value;
    const k = e.target.dataset.volume;
    if (!k) return;
    s.sound[k] = +e.target.value;
    setVolume(s.sound);
  });
  // While one finger is down the browser makes no click of another one, and after a walk over the border the thumb still
  // rests on the stick. So a second finger counts at once, as on the buttons of the game, but not on what has just come up.
  root.addEventListener("pointerdown", (e) => {
    const b = e.target.closest("[data-op]");
    if (e.isPrimary || e.pointerType === "mouse" || !b || b.disabled || b.matches(".step") || e.target.closest("[data-slot], .atlas") || performance.now() - since < 400) return;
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
  // A finger that rests on a thing, or a mouse over it: a plate right above it says what it is. It goes when the finger is lifted or carries the
  // thing away.
  let plate = null, soon = 0;
  const hush = () => { clearTimeout(soon); plate?.remove(); plate = null; root.querySelector(".held")?.classList.remove("held"); };
  function describe(ref) {
    const o = at(ref), c = root.querySelector('[data-slot="' + ref.join(":") + '"]');
    hush();
    if (!mode || !o || !c) return;
    plate = document.createElement("div");
    plate.className = "about";
    plate.innerHTML = "<h4>" + ITEMS[o.k].name + gradeTag(o.k) + "</h4><p>" + words(o) + "</p>";
    root.append(plate);
    c.classList.add("held");
    s.count[TOLD] = 1;
    // In the top row there is no room over it: then beside it, on the side where there is more.
    const r = c.getBoundingClientRect(), all = root.getBoundingClientRect(), rim = parseFloat(getComputedStyle(root).paddingLeft) || 8, w = plate.offsetWidth, h = plate.offsetHeight, top = r.top - h - 9, side = r.left + r.width / 2 < all.width / 2;
    plate.style.left = Math.round(top >= 4 ? Math.max(rim, Math.min(all.width - w - 8, r.left + r.width / 2 - w * (side ? 0.4 : 0.6))) : side ? r.right + 10 : r.left - w - 10) + "px";
    plate.style.top = Math.round(Math.max(4, top)) + "px";
  }
  root.addEventListener("pointerover", (e) => {
    if (e.pointerType !== "mouse" || drag) return;
    const ref = e.target.closest("[data-slot]")?.dataset.slot.split(":");
    hush();
    if (ref && at(ref)) soon = setTimeout(() => describe(ref), 320);
  });
  root.addEventListener("pointerleave", () => drag || hush());
  // Tap selects, a second tap acts, dragging moves.
  let drag = null;
  root.addEventListener("pointerdown", (e) => {
    const c = e.target.closest("[data-slot]");
    if (!c || drag || e.button) return;
    const ref = c.dataset.slot.split(":");
    // In a long list a finger that moves up or down rolls it, always: also when it sets out a little slantwise, and also when it has rested on a
    // thing first. Only what he leads clearly to the side goes with the finger, and what he has rested on as soon as he leads it out of its list,
    // on whichever side. What he carries himself lies in one list with both his hands before an outing: what he has rested on there is his at once.
    const list = c.closest(".bin, .bags, .list, .own .cells"), long = !!list && !list.matches(".bags") && list.scrollHeight > list.clientHeight + 4;
    const mine = (drag = { ref, id: e.pointerId, x: e.clientX, y: e.clientY, has: !!at(ref), rolls: e.pointerType === "touch" && getComputedStyle(c).touchAction === "pan-y", long, list });
    hush();
    if (mine.has) soon = setTimeout(() => drag === mine && describe(ref), 240);
    if ((kitted() || mine.rolls) && mine.has) mine.rest = setTimeout(() => { if (drag !== mine || mine.ghost) return; mine.held = true; if (!mine.rolls || !mine.long) { lift(); trail(mine.x, mine.y); } }, kitted() ? 300 : 380);
  });
  function lift() {
    drag.ghost = document.createElement("div");
    drag.ghost.className = "drag";
    drag.ghost.innerHTML = art(looks(at(drag.ref)));
    root.append(drag.ghost);
    root.querySelector('[data-slot="' + drag.ref.join(":") + '"]')?.classList.add("away");
    weigh(drag.ref);
  }
  // Metres a second do not matter here, pixels a millisecond do: it runs out within half a second, or stops under the next finger.
  function glide(list, v) {
    let last = performance.now();
    const on = (now) => {
      const dt = Math.min(40, now - last);
      last = now;
      if (drag || Math.abs(v) < 0.03 || !list.isConnected) return;
      list.scrollTop += v * dt;
      v *= Math.exp(-dt / 190);
      requestAnimationFrame(on);
    };
    requestAnimationFrame(on);
  }
  const trail = (x, y) => { drag.ghost.style.transform = "translate(" + x + "px," + y + "px) translate(-50%,-60%)"; names(x, y); };
  // Over a place on him a line above the thing says which one that is, or why it does not go there.
  function names(x, y) {
    const c = drag.far && document.elementFromPoint?.(x, y)?.closest?.('[data-slot^="gear:"]'), p = c && c.dataset.slot.slice(5), { k } = at(drag.ref) || {}, why = !p || !k ? "" : kitted() ? kit.why(p, k) : refuses(s, p, k), text = why || (p && k && suits(s, p, k) ? SLOTS[p] : "");
    if (drag.over === c) return;
    drag.over?.classList.remove("over");
    drag.over = c;
    if (text && !why) c.classList.add("over");
    drag.ghost.querySelector("u")?.remove();
    if (text) drag.ghost.insertAdjacentHTML("beforeend", "<u" + (why ? ' class="no"' : "") + ">" + text + "</u>");
  }
  // Once a thing is his, or the list is rolled from here, the browser keeps its hands off it.
  root.addEventListener("touchmove", (e) => { if ((drag?.ghost || drag?.held) && e.cancelable) e.preventDefault(); }, { passive: false });
  // The list goes with the finger, and what he has rested on stays under it. Says whether it still does: only out of the list a thing that he
  // has rested on is his. That the list has come to its end is no reason.
  function roll(e) {
    const { list, held } = drag, now = performance.now();
    if (drag.top === undefined) { drag.top = list?.scrollTop ?? 0; drag.y0 = held ? drag.y : e.clientY; drag.speed = 0; drag.was = [e.clientY, now]; }
    const [y, t] = drag.was, want = drag.top + drag.y0 - e.clientY;
    if (now > t) { drag.speed = drag.speed * 0.4 + ((y - e.clientY) / (now - t)) * 0.6; drag.was = [e.clientY, now]; }
    if (!list) return !held;
    list.scrollTop = want;
    if (!held) return true;
    const r = list.getBoundingClientRect();
    return e.clientY > r.top - 4 && e.clientY < r.bottom + 4 && e.clientX > r.left - 4 && e.clientX < r.right + 4;
  }
  window.addEventListener("pointermove", (e) => {
    if (!drag || drag.id !== e.pointerId || !drag.has) return;
    const dx = Math.abs(e.clientX - drag.x), dy = Math.abs(e.clientY - drag.y);
    if (Math.hypot(dx, dy) >= 7) { drag.far = true; clearTimeout(drag.rest); hush(); }
    if (!drag.ghost) {
      if (!drag.far) return;
      if (drag.rolls) {
        // A browser that rolls the list by itself takes the finger away from here at once. Where it does not it is done here.
        const aside = drag.held && dx > 22 && dx > dy;
        if (!aside && (drag.top !== undefined || dy > dx * 0.55)) {
          if (roll(e)) return;
          // It is a thing he carries: the list goes back to where it was.
          if (drag.list) drag.list.scrollTop = drag.top;
        } else if (!aside && dx < 18) return;
        drag.top = undefined;
      }
      lift();
    }
    // As long as the finger only rests on it he reads. Where it can go is shown as soon as it moves.
    if (drag.far) { root.dataset.drag = drag.ref[0]; if (kindOf(at(drag.ref)?.k)) root.dataset.held = "hand"; }
    trail(e.clientX, e.clientY);
    if (kitted()) kit.hover(e.clientX, e.clientY);
  });
  function drop(e) {
    if (!drag || drag.id !== e.pointerId) return;
    const { ref, ghost, has, far, rest, top: rolled, list, speed } = drag, read = !!plate;
    drag = null;
    clearTimeout(rest);
    hush();
    kit.hover();
    if (!mode) return void ghost?.remove();
    // He has rolled the list: nothing was touched in it, and it runs on a little.
    if (rolled !== undefined) return void (e.type === "pointerup" && list && Math.abs(speed) > 0.25 && glide(list, speed));
    if (ghost && !far && e.type === "pointerup") ghost.remove();
    else if (ghost) {
      ghost.remove();
      delete root.dataset.drag;
      delete root.dataset.held;
      // The browser took over to scroll. A new list under the finger would stop it at once.
      if (e.type === "pointercancel") { weigh(); return void root.querySelector(".away")?.classList.remove("away"); }
      word = "";
      // It need not be a cell: somewhere on the other side is enough.
      const on = e.type === "pointerup" && document.elementFromPoint(e.clientX, e.clientY), to = on && (on.closest("[data-slot]:not([disabled])")?.dataset.slot || on.closest("[data-drop]")?.dataset.drop);
      if (to) { const b = to.split(":"); if (transfer(ref, b)) sel = b; else if (mode === "stock") sel = null; }
      return render();
    }
    if (e.type !== "pointerup") return;
    // He has rested on it and read what it is: nothing goes anywhere, only the buttons know now which one he means.
    if (read && !far) { tapped = null; trash = false; if (!kitted() || housed()) sel = ref; return render(); }
    if (kitted()) return kit.tap(ref);
    const now = performance.now();
    trash = false;
    word = "";
    // The place he has still to learn says what opens it.
    if (ref[0] === "gear" && shut(s, ref[1])) { tapped = null; wish(); play("full"); g.say(SHUT); return; }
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
    const mine = document.createElement("div"), side = (id, k) => document.getElementById(id)?.getBoundingClientRect()[k] || 0, from = Math.max(side("quest", "right"), side("me", "right")) + 8, to = (side("kit", "left") || side("map", "left")) - 8;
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
    const from = Math.max(side("quest", "right"), side("me", "right")) + 8, room = (side("kit", "left") || side("map", "left")) - 8 - from, row = Math.max(5, Math.min(8, Math.floor((room - 2 * em) / (3.7 * em)))), fits = row * (first || lack.length || extra.length ? 1 : 2);
    const list = [...moved].sort(([a], [b]) => (ITEMS[a].max || 1) - (ITEMS[b].max || 1)), shown = list.length > fits ? list.slice(0, fits - 1) : list;
    mine.className = "brought";
    if (room > 0) Object.assign(mine.style, { left: from + room / 2 + "px", maxWidth: room + "px" });
    mine.innerHTML = "<h3>" + (first ? "Теперь это ваш склад" : moved.length ? title : lack.length ? "Склад полон" : extra.some((v) => v.things.length) ? "На складе прибавилось" : "Пока вас не было") + '</h3><div style="--row:' + Math.min(row, list.length) + '">' + shown.map(([k, n], i) => '<i style="--i:' + i + '">' + art(k) + "<b>" + plus + n + "</b></i>").join("") + (shown.length < list.length ? '<i class="rest" style="--i:' + shown.length + '">ещё<b>' + (list.length - shown.length) + "</b></i>" : "") + "</div>" +
      (lack.length ? "<p>" + (moved.length ? "Склад полон, часть вещей осталась " : "Всё осталось ") + where(lack) + ". " + wider(s) + ".</p>" : first ? "<p>Сюда вы разгружаете рюкзак, когда приходите домой.</p>" : "");
    // Pictures with numbers: more than so many of one kind nobody looks at, and more than four lines would hang over the hero. With five people
    // who have all brought something they are a little smaller, every one of them has one line that stays within the card, and nobody is left out.
    const full = extra.length > 4, goods = (list, n) => list.slice(0, n).map(([k, m]) => '<i aria-label="' + ITEMS[k].name.toLowerCase() + ", " + m + '">' + art(k) + "<b>" + m + "</b></i>").join("") + (list.length > n ? "<small>и ещё " + (list.length - n) + "</small>" : ""), told = [...extra].sort((a, b) => !!b.first - !!a.first || !!b.things.length - !!a.things.length).slice(0, full ? 5 : 4);
    if (extra.length) mine.innerHTML += '<ul class="deeds' + (full ? " full" : "") + '">' + told.map((v) => "<li><b>" + v.who + "</b><span>" + goods(v.things, full && v.more ? 3 : 5) + (v.more ? "<small" + (v.lack.length ? ' class="lack">' : ">") + (full && v.lack.length ? "нет" : v.more) + "</small>" + goods(full ? v.lack.slice(0, 1) : v.lack, 2) : "") + "</span></li>").join("") + "</ul>";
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
    if (mine) return (labor.waits(s, t) && !labor.played(t, labor.mineOf(s, t).k) ? "" : STATION[t][1] + ": ") + mine;
    if (his) return his;
    const n = [...Object.entries(BUILDS), ...Object.entries(RECIPES)].filter(([k, v]) => makesAt(k, t) && able(k, v)).length + (t === "garage" ? bay.ready(s) : 0);
    if (t === "carbay") { const m = car.able(s); return !homed(s) && !runs(s) ? "Закатите сюда «Гром»" : STATION[t][1] + (m ? ": можно поработать" : ""); }
    return nameAt(t) + (n ? ": можно " + (t === "stove" ? "приготовить " + num(n, "блюдо", "блюда", "блюд") : "сделать " + num(n, "вещь", "вещи", "вещей")) : "");
  }
  return { open, close, out, art, from: source, station, tell, sheet, tick, ready: ready2, get mode() { return mode; }, refresh: () => mode && render(), brought, sumOf };
}
