// Full screen windows: inventory, boxes, crafting, journal, map, settings.
import { ITEMS, BUFFS, SLOTS, RECIPES, BUILDS, madeAt, ZONES, CHAPTERS, STEPS, LOOKS, SHEET, GRADES, FROM, SKILLS, RANKS, TOP, FIXES, FOLK } from "./data.js";
import { POCKETS, hasOne, slotCount, shift, split, tidy, pour, equip, unequip, dress, slotOf, guard, buffed, lasts, level, maxHp, cureOf, count, missing, progress, note, sumOf, built, fortHp, upgrade, repair, isFort, secondsOf, loaded, running, choose, load, suits, fill, batches, packSize, rank, bonus, price, points, canLearn, learn, canMend, mend, staffed, levelOf, nextLevel, canRaise, raise, rollCost } from "./inventory.js";
import { glyph, mark, MARKS } from "./icons.js";
import { play, setVolume } from "./sound.js";
import { isGun, low, num, shots, shotsOf, sureOf } from "./guns.js";
import { ROADS, RUN, isClear, left, lockOf, opensWith, progressOf, total } from "./roads.js";
import * as pit from "./campfire.js";

const cap = (t) => t.replace(/[&<>"]/g, (c) => "&#" + c.charCodeAt(0) + ";");
export function createPanel(g) {
  const { s } = g, root = document.getElementById("overlay");
  let book = false, mode = null, sel = null, store = null, recipe = "axe", tab = "items", place = 0, page = 0, trash = false, tapped = null, onClose = null, look = null;
  const btn = (op, label, cls = "", off = false) => '<button data-op="' + op + '" class="' + cls + '"' + (off ? " disabled" : "") + ">" + label + "</button>";
  const art = (k, extra = "") => {
    const n = SHEET.indexOf(k);
    return n < 0 ? '<i class="art" style="background-image:url(' + g.icon(k) + ')' + extra + '"></i>'
      : '<i class="art sheet" style="background-position:' + ((n % 4) * 100) / 3 + "% " + (Math.floor(n / 4) * 100) / 3 + "%" + extra + '"></i>';
  };
  const listOf = (where) => (where === "bag" ? s.bag : where === "in" || where === "out" ? store?.b?.[where] : store?.list);
  const at = (ref) => ref && (ref[0] === "gear" ? s.gear[ref[1]] : listOf(ref[0])?.[ref[1]]);
  const same = (a, b) => a && b && a[0] === b[0] && String(a[1]) === String(b[1]);
  function cell(where, i, o, locked, hint) {
    const it = o && ITEMS[o.k], chosen = same(sel, [where, i]);
    return '<button class="cell' + (locked ? " locked" : "") + (chosen ? " chosen" : "") + '" data-slot="' + where + ":" + i + '" aria-label="' + (it ? it.name + (o.n > 1 ? ", " + o.n : isGun(o.k) ? ", " + shots(o.w) : "") : locked ? "Нужен рюкзак" : "Пусто") + '"' + (locked ? " disabled" : "") + ">" +
      (o ? art(o.k) + (it.max > 1 ? "<b>" + o.n + "</b>" : isGun(o.k) ? '<b class="' + (low(o) ? "few" : "") + '">' + o.w + "</b>" : "") + (it.wear ? '<em><i style="width:' + Math.min(100, (100 * o.w) / it.wear) + '%"></i></em>' : "") : hint || "") + "</button>";
  }
  const grid = (where, list, from, n, lock) => '<div class="cells">' + Array.from({ length: n }, (_, i) => cell(where, from + i, list[from + i], lock)).join("") + "</div>";

  // Every item says where it comes from and what it is good for.
  const uses = (k) => [...Object.entries(RECIPES).filter(([, r]) => r.cost[k]).map(([i]) => ITEMS[i].name), ...Object.values(BUILDS).filter((b) => b.cost[k]).map((b) => b.name), ...(GRADES.some((v) => v.cost?.[k]) ? ["улучшение стен"] : [])];
  const PLACE = { bench: "верстак", saw: "столярный стол", furnace: "печь", gunbench: "оружейный верстак" };
  const source = (k) => (RECIPES[k] ? (RECIPES[k].at === "stove" ? "готовят на плите в доме" : RECIPES[k].at ? PLACE[RECIPES[k].at] : "крафт") + (FROM[k] ? ", " + FROM[k] : "") : FROM[k]);
  function about(k, crafting) {
    const from = !crafting && source(k), to = uses(k), gain = !crafting && BUFFS[ITEMS[k].buff];
    return ITEMS[k].note + (gain ? "<br><b>" + gain.name + ", " + ITEMS[k].long / 60 + " минут:</b> " + gain.note + "." : "") + (from ? "<br><b>Где взять:</b> " + from + "." : "") + (to.length ? "<br><b>Для чего:</b> " + to.slice(0, 5).join(", ") + (to.length > 5 ? " и другое" : "") + "." : "");
  }
  // How often a gun still fires, and how sure it is in his hands.
  const ready = (o) => (isGun(o.k) ? "<b>" + shots(o.w) + "</b>, точность " + sureOf(s, o.k) + "%.<br>" : "");
  function inventory() {
    const o = ["in", "out"].includes(sel?.[0]) ? null : at(sel), it = o && ITEMS[o.k], usable = it && (it.food || it.water || it.hp || it.slot), name = !it ? "Применить" : it.slot ? (sel[0] === "gear" ? "Снять" : "Надеть") : it.quick ? "Лечиться" : it.water && !it.food ? "Выпить" : it.food ? "Съесть" : "Применить";
    // At the campfire the button puts meat and wood into the fire, or a beginner eats the meat raw.
    const burns = o && stoking(o.k);
    return '<section class="mine' + (packSize(s) > 20 ? " huge" : packSize(s) > 15 ? " roomy" : "") + '"><header>' + glyph("pack") + "<h2>Инвентарь</h2><span>" + (it ? it.name : "") + "</span></header>" +
      '<div class="bags"><div class="shelf"><label>Карманы</label>' + grid("bag", s.bag, 0, POCKETS) + "</div>" +
      '<div class="shelf"><label>Рюкзак</label>' + grid("bag", s.bag, POCKETS, packSize(s), !s.gear.back) + "</div></div>" +
      '<footer>' + (burns ? btn("lay", "В костёр", "gold") : btn("use", name, "gold", !usable)) + (it?.wear && canMend(s, o) ? btn("mend", "Починить", "", o.w >= it.wear || !!missing(s, FIXES[o.k]).length) : btn("split", "Разделить", "", !(o?.n > 1 && sel[0] !== "gear"))) + btn("sort", glyph("sort"), "square teal") + btn("trash", trash ? "Точно?" : glyph("trash"), "square" + (trash ? " red" : ""), !o) + "</footer></section>";
  }
  function hero() {
    const l = level(s), w = ITEMS[s.gear.weapon?.k], bare = (slot, g2) => cell("gear", slot, s.gear[slot], false, '<span class="ghost">' + glyph(g2) + "</span>");
    const o = at(sel);
    return '<section class="hero"><header><h1>' + String(l.l).padStart(2, "0") + "</h1><div><span>" + cap(s.look.name) + "<small>" + Math.ceil(s.hp) + " / " + maxHp(s) + '</small></span><i class="line"><i style="width:' + (100 * s.hp) / maxHp(s) + '%"></i></i></div></header>' +
      '<div class="vital"><span>' + glyph("food") + Math.round(s.food) + "</span><span>" + glyph("drop") + Math.round(s.water) + "</span><span>" + glyph("sword") + Math.round((w?.dmg || 8) * (1 + bonus(s, "melee"))) + "</span><span>" + glyph("shield") + guard(s) + "%</span></div>" + (buffed(s) ? '<p class="meal">' + glyph(BUFFS[s.buff.k].icon) + BUFFS[s.buff.k].name + ", ещё " + lasts(s) + "</p>" : "") +
      '<div class="doll"><div class="gears">' + bare("weapon", "sword") + bare("gun", "gun") + bare("knife", "knife") + bare("back", "pack") + bare("quick", "heart") + '</div><div class="figure"></div><div class="gears">' + bare("head", "hair") + bare("body", "shield") + bare("legs", "craft") + bare("feet", "sneak") + "</div></div>" +
      '<p class="note">' + (o ? (canMend(s, o) ? "<b>Починка:</b> " + Object.entries(FIXES[o.k]).map(([k, n]) => ITEMS[k].name.toLowerCase() + " " + n).join(", ") + ".<br>" : "") + ready(o) + about(o.k) : "Перетащите вещь в ячейку или коснитесь её дважды.") + "</p></section>";
  }
  function container() {
    const n = store.list.length;
    return '<section class="store' + (n > 15 ? " deep" : "") + '"><header>' + art(store.only ? "jacket" : "box") + "<h2>" + store.name + "</h2><span>" + store.list.filter(Boolean).length + " / " + n + '</span></header><div class="bin">' + grid("store", store.list, 0, n) + "</div>" +
      '<p class="note">' + (at(sel) ? ready(at(sel)) + about(at(sel).k) : store.only ? "Сюда кладут одежду, броню и рюкзаки. Коснитесь вещи дважды, чтобы переложить её." : "Коснитесь вещи дважды, чтобы переложить её.") + "</p><footer>" + (store.only ? btn("dress", "Надеть лучшее", "teal wide", ![...store.list, ...s.bag].some((o) => o && ITEMS[o.k].def)) : btn("takeall", "Взять всё", "teal wide", !store.list.some(Boolean))) + btn("sortstore", glyph("sort"), "square teal") + (store.find ? "" : btn("putall", "Сложить всё", "teal wide", !s.bag.some((o) => o && (!store.only || store.only.includes(ITEMS[o.k].slot))))) + "</footer></section>";
  }
  // A machine: raw things on the left turn into finished ones on the right and wait there.
  const share = (b) => (b.t === "fire" ? 100 * pit.done(b) : running(b) ? 100 * (1 - (b.left ?? RECIPES[b.k].sec) / RECIPES[b.k].sec) : 0);
  function state(b) {
    if (b.t === "fire") return pit.status(b);
    if (!b.k || !b.in.some(Boolean)) return b.out.some(Boolean) ? "Готово" : "Пусто";
    if (running(b)) return secondsOf(s, b) + " с";
    return loaded(b) ? "Нет места" : "Не хватает сырья";
  }
  // Only the bar and the number change, so buttons and scrolling stay untouched.
  function tick() {
    const el = root.querySelector(".flow .time");
    if (!el) return;
    const text = state(store.b);
    if (el.textContent !== text) el.textContent = text;
    root.querySelector(".flow .bar i").style.width = share(store.b) + "%";
    root.querySelector(".roaster")?.style.setProperty("--p", pit.done(store.b));
  }
  function station() {
    if (store.b.t === "fire") return hearth();
    const { b } = store, mine = Object.entries(RECIPES).filter(([, r]) => r.at === b.t), r = RECIPES[b.k], cost = Object.entries(r?.cost || {}), saw = b.t === "saw";
    const faint = (k) => '<span class="shade">' + art(k) + "</span>";
    const o = at(sel), head = '<section class="machine"><header>' + glyph(saw ? "craft" : "fire") + "<h2>" + BUILDS[b.t].name + "</h2></header>";
    if (book) {
      const can = b.k ? Math.min(batches(s), ...cost.map(([k, n], i) => Math.floor(((b.in[i]?.n || 0) + count(s, k)) / n))) : 0;
      return inventory() + head + btn("book", glyph("prev") + "Назад к станку", "books") + '<div class="list rows">' + mine.map(([k, v]) => '<button data-op="pick:' + k + '" class="row' + (k === b.k ? " on" : "") + '">' + Object.entries(v.cost).map(([i, n]) => { const have = count(s, i) + (k === b.k ? b.in[Object.keys(v.cost).indexOf(i)]?.n || 0 : 0); return '<i class="bit">' + art(i) + '<b class="' + (have < n ? "warn" : "") + '">' + have + "/" + n + "</b></i>"; }).join("") + glyph("next") + '<i class="bit">' + art(k) + (v.n ? "<b>" + v.n + "</b>" : "") + "</i><span>" + ITEMS[k].name + "<small>" + v.sec + " с</small></span></button>").join("") + "</div>" +
        '<p class="note">' + (b.k ? "В станке сырья на " + loaded(b) + " из " + batches(s) + "." : "Выберите, что делать.") + "</p><footer>" + btn("fill", "Заполнить", "gold wide", can <= loaded(b)) + "</footer></section>";
    }
    const extra = b.out.map((v, i) => [v, i]).slice(1).filter(([v]) => v);
    return inventory() + head + btn("book", glyph("journal") + "Все рецепты" + glyph("next"), "books") +
      '<div class="flow"><div class="ins">' + cost.map(([k, n], i) => '<div>' + cell("in", i, b.in[i], false, faint(k)) + "<small>" + ITEMS[k].name + (n > 1 ? ", по " + n : "") + "</small></div>").join("") + "</div>" + glyph("next") +
      '<div class="outs">' + cell("out", 0, b.out[0], false, r ? faint(b.k) : "") + '<i class="bar"><i style="width:' + share(b) + '%"></i></i><span class="time">' + state(b) + "</span>" + (extra.length ? '<div class="more">' + extra.map(([v, i]) => cell("out", i, v)).join("") + "</div>" : "") + "</div></div>" +
      '<p class="note">' + (o && !cost.some(([k]) => k === o.k) && o.k !== b.k ? ITEMS[o.k].note : saw ? "Положите бревно: какое дерево, такая и доска. Готовое ждёт внутри, пока вы его не заберёте." : "Положите руду и топливо. Готовое ждёт внутри, пока вы его не заберёте.") + "</p><footer>" + btn("fill", "Заполнить", "teal wide", !b.k || !fillable(b)) + btn("empty", "Забрать готовое", "gold wide", !b.out.some(Boolean)) + "</footer></section>";
  }
  // The campfire: meat over the flames in the middle, what is finished waits on the right.
  const stoking = (k) => mode === "station" && store.b.t === "fire" && pit.cellOf(k) >= 0;
  function hearth() {
    const { b } = store, n = pit.burns(b), ready = pit.ready(b), roast = ITEMS.roast, worth = (k, text) => "<li>" + art(k) + "<span>" + text + "</span></li>";
    const side = (i, k, name) => "<div>" + cell("in", i, b.in[i], false, '<span class="shade">' + art(k) + "</span>") + "<small>" + name + "</small></div>";
    return inventory() + '<section class="machine hearth"><header>' + glyph("fire") + "<h2>Костёр</h2></header>" +
      '<ul class="worth">' + worth("roast", "Жареное мясо: <b>+" + roast.food + " еды, +" + roast.hp + " здоровья</b>") + worth("meat", "От сырого плохо: <b>−" + -ITEMS.meat.hp + " здоровья</b>") + worth("ragout", "На плите в доме из мяса готовят блюда") + "</ul>" +
      '<div class="flow"><div class="ins">' + side(0, "meat", "Сырое мясо") + side(1, "log", n ? "Дрова, на " + n + (n < 2 ? " кусок" : n < 5 ? " куска" : " кусков") : "Любое бревно") + "</div>" +
      '<div class="roaster' + (pit.roasting(b) ? " on" : "") + '" style="--p:' + pit.done(b) + '"><div class="turn">' + art("meat") + art("roast") + '</div><div class="blaze">' + glyph("fire").repeat(3) + '</div><i class="bar"><i style="width:' + share(b) + '%"></i></i><span class="time">' + state(b) + "</span></div>" +
      '<div class="outs">' + cell("out", 0, b.out[0], false, '<span class="shade">' + art("roast") + "</span>") + "<small>Готовое</small>" + (b.out.slice(1).some(Boolean) ? '<div class="more">' + b.out.slice(1).map((v, i) => (v ? cell("out", i + 1, v) : "")).join("") + "</div>" : "") + "</div></div>" +
      '<p class="note">' + pit.advice(s, b) + "</p><footer>" + btn("feed", b.in[0] ? "Добавить" : "Жарить", (ready ? "teal" : "gold") + " wide", !pit.hungry(s, b)) + btn("empty", "Забрать", (ready ? "gold" : "teal") + " wide", !ready) + "</footer></section>";
  }
  const fillable = (b) => { const cost = Object.entries(RECIPES[b.k].cost); return Math.min(batches(s), ...cost.map(([k, n], i) => Math.floor(((b.in[i]?.n || 0) + count(s, k)) / n))) > loaded(b); };
  function crafting() {
    const all = Object.fromEntries([...Object.entries(BUILDS), ...Object.entries(RECIPES)].filter(([k]) => madeAt(k) === tab));
    const bench = tab === "gunbench" ? built(s, tab) : null, next = nextLevel(bench);
    if (!all[recipe] && !(recipe === "up" && next)) recipe = Object.keys(all)[0];
    const cards = (next ? '<button data-op="recipe:up" class="card up' + (recipe === "up" ? " on" : "") + (canRaise(s, bench) ? " ready" : "") + '">' + art(tab) + "<span>Улучшить до " + (levelOf(s, tab) + 1) + " уровня</span></button>" : "") +
      Object.entries(all).map(([k, v]) => '<button data-op="recipe:' + k + '" class="card' + (k === recipe ? " on" : "") + (!missing(s, v.cost).length && staffed(s, v) && !hasOne(s, k) ? " ready" : "") + '">' + art(k) + "<span>" + (BUILDS[k] || ITEMS[k]).name + "</span>" + (!staffed(s, v) ? "<u>" + glyph("lock") + (v.lvl > 1 ? "<b>" + v.lvl + "</b>" : "") + "</u>" : "") + "</button>").join("");
    const shelf = '<section class="recipes"><header>' + glyph({ gunbench: "gun", build: "wall", stove: "fire" }[tab] || "craft") + "<h2>" + { items: "Сделать руками", bench: "Верстак", gunbench: "Оружейный верстак", build: "Стройка", stove: "Кухонная плита" }[tab] + "</h2>" + (bench ? "<span>Уровень " + levelOf(s, tab) + "</span>" : "") + '</header><div class="list">' + cards + "</div>" + (tab === "build" ? "<footer>" + btn("arrange", glyph("move") + "Переставить вещи", "teal wide", !!(s.zone || s.wave)) + "</footer>" : "") + "</section>";
    // What is missing comes first, so that he sees at once why the button does nothing.
    const mats = (cost) => '<div class="mats">' + Object.entries(cost).sort(([a, n], [b, m]) => (count(s, a) >= n) - (count(s, b) >= m)).map(([k, n]) => { const have = count(s, k), low = have < n; return '<div class="' + (low ? "short" : "") + '">' + art(k) + "<span>" + ITEMS[k].name + (low && source(k) ? "<small>" + source(k) + "</small>" : "") + "</span><b>" + have + " / " + n + "</b></div>"; }).join("") + "</div>";
    if (recipe === "up") {
      const who = FOLK[next.who], home = !!s.folk[next.who], need = (ok, text) => '<li class="' + (ok ? "ok" : "") + '">' + glyph(ok ? "check" : "lock") + text + "</li>";
      return shelf + '<section class="plan"><h1>Уровень ' + (levelOf(s, tab) + 1) + "</h1><p>Откроется: " + next.gives.map((k) => ITEMS[k].name.toLowerCase()).join(", ") + '.</p><ul class="needs">' + need(home, home ? who.name + ", " + who.job + ", живёт у вас" : "Нужен " + who.job + ": спасите его в месте «Грузовое депо»") +
        (next.prints ? need(s.prints.length >= next.prints, "Части схемы: " + s.prints.length + " из " + next.prints) : "") + "</ul>" + mats(next.cost) + "<footer>" + btn("raise", "Улучшить", "gold wide", !canRaise(s, bench)) + "</footer></section>";
    }
    const r = all[recipe], build = !!BUILDS[recipe], it = build ? r : ITEMS[recipe], miss = Object.fromEntries(missing(s, r.cost)), done = r.once && s.built.some((b) => b.t === recipe), locked = !staffed(s, r);
    const stats = [r.n > 1 && r.n + " штук за раз", r.sec && r.sec + " секунд", it.dmg && it.dmg + " урона", it.aim && shots(shotsOf(s, recipe)), it.aim && "точность " + sureOf(s, recipe) + "%", it.wear && !it.aim && "ресурс " + it.wear, it.def && "защита " + it.def + "%", it.food && "+" + it.food + " еды", it.water > 0 && "+" + it.water + " воды", it.hp > 0 && "+" + it.hp + " здоровья"].filter(Boolean).join(" · ");
    return shelf +
      '<section class="plan"><div class="blue">' + art(recipe) + "<h2>" + it.name + "</h2><small>" + stats + "</small></div><p" + (it.buff ? ' class="tale"' : "") + ">" + (build ? it.note : about(recipe, true)) + "</p>" + (it.buff ? '<p class="gain">' + glyph(BUFFS[it.buff].icon) + "<b>" + BUFFS[it.buff].name + ", " + it.long / 60 + " минут</b>" + BUFFS[it.buff].note + "</p>" : "") + mats(r.cost) +
      (locked ? '<p class="warn">' + (built(s, r.at) ? "Нужен верстак " + r.lvl + " уровня." : "Сначала постройте дома: " + BUILDS[r.at].name.toLowerCase() + ".") + "</p>" : build && s.zone ? '<p class="warn">Поставить можно только дома.</p>' : s.zone || tab === "stove" ? "" : '<p class="note">Дома материалы берутся и из ящиков.</p>') +
      "<footer>" + btn("make", done ? "Уже построено" : hasOne(s, recipe) ? (sumOf(s.bag, recipe) ? "Уже есть" : "Уже есть, лежит дома") : build ? "Разместить" : tab === "gunbench" ? "Собрать" : tab === "stove" ? "Приготовить" : "Создать", "gold wide", !!Object.keys(miss).length || locked || done || hasOne(s, recipe) || (build && (s.zone || s.wave))) + "</footer></section>";
  }
  const bill = (cost) => '<div class="mats">' + Object.entries(cost).map(([k, n]) => '<div class="' + (count(s, k) < n ? "short" : "") + '">' + art(k) + "<span>" + ITEMS[k].name + "</span><b>" + count(s, k) + " / " + n + "</b></div>").join("") + "</div>";
  function fortress() {
    const b = store.wall, g = b.grade || 0, next = GRADES[g + 1], hp = fortHp(b), { fix } = GRADES[g], hurt = b.hp < hp, all = s.built.filter(isFort);
    return '<section class="plan narrow fort"><small>' + GRADES[g].name + "</small><h1>" + BUILDS[b.t].name + '</h1><div class="hold"><i class="line"><i style="width:' + (100 * b.hp) / hp + '%"></i></i><b>' + Math.ceil(b.hp) + " / " + hp + "</b></div>" +
      '<div class="pair"><div><p>' + (next ? "Улучшить: " + next.name.toLowerCase() + ", прочность " + next.hp : "Это самая прочная стена") + "</p>" + (next ? bill(next.cost) + btn("grade", "Улучшить", "gold", !!missing(s, next.cost).length) : "") + "</div><div><p>" + (hurt ? "Починить полностью" : "Стена цела") + "</p>" + bill(fix) + btn("fix", "Починить", "teal", !hurt || !!missing(s, fix).length) + '</div></div><div class="stack">' + btn("fixall", "Починить все стены", "", !all.some((v) => v.hp < fortHp(v))) + btn("demolish", trash ? "Точно разобрать?" : "Разобрать", trash ? "red" : "", !!s.wave) + "</div></section>";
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
  function journal() {
    const now = s.step >= STEPS.length ? CHAPTERS.length : STEPS[s.step].chapter, c = CHAPTERS[page];
    let first = STEPS.findIndex((x) => x.chapter === page);
    return '<section class="recipes"><header>' + glyph("journal") + '<h2>Журнал</h2></header><div class="chapters">' + CHAPTERS.map((v, i) => btn("page:" + i, "<b>" + (i < now ? glyph("check") : i + 1) + "</b>" + (i > now ? "Скоро" : v.title), (i === page ? "on" : "") + (i < now ? " done" : ""), i > now)).join("") + "</div></section>" +
      '<section class="plan story"><small>Глава ' + (page + 1) + " из " + CHAPTERS.length + "</small><h1>" + c.title + "</h1><p>" + c.story + "</p><ul>" +
      c.steps.flatMap((step, i) => { const n = first + i; return n > s.step ? [] : step.tasks.map((t) => { const p = n < s.step ? t.n : Math.max(0, progress(s, t)); return '<li class="' + (p >= t.n ? "ok" : "") + '">' + glyph(p >= t.n ? "check" : "next") + t.text + (t.n > 1 ? "<b>" + p + " / " + t.n + "</b>" : "") + "</li>"; }); }).join("") + "</ul>" +
      '<p class="note">Побеждено врагов: ' + s.kills + ". Опыт: " + s.xp + "." + (s.won ? " Кампания пройдена." : "") + "</p></section>";
  }
  // The road to the farm: dashed with a mark for every group until it is free, then a plain line.
  // Every road that has to be run is drawn on the map: dashed and with a red point where somebody waits, green when it is free.
  // The house stands in the middle, everything else lies around it.
  const CURVES = { bor: [80, 45.9, 70, 30, 51.2, 26.1], depot: [51.2, 26.1, 40, 10, 24, 10.8], quarry: [80, 45.9, 90, 27, 112, 23.4], farm: [80, 45.9, 68, 63, 46.4, 63.9], hospital: [80, 45.9, 88, 62, 107.2, 62.1], town: [107.2, 62.1, 124, 62, 136, 76.5] };
  // A place that cannot be reached yet: the road that has to be free first.
  const closed = (i) => (i > 0 && i !== s.zone ? lockOf(s, i) : null);
  function roads() {
    return Object.entries(CURVES).map(([id, [x0, y0, cx, cy, x1, y1]]) => {
      const road = ROADS[id], shut = lockOf(s, road.to), free = !shut && isClear(s, road), rest = left(s, road), at = (t) => { const u = 1 - t; return [u * u * x0 + 2 * u * t * cx + t * t * x1, u * u * y0 + 2 * u * t * cy + t * t * y1]; };
      const line = '<path d="M' + x0 + " " + y0 + "Q" + cx + " " + cy + " " + x1 + " " + y1 + '" fill="none" ';
      if (shut) return line + 'stroke-width=".7" stroke="#9aa39c5c" stroke-dasharray="1 2"/>';
      return line + 'stroke-width="' + (free ? 1.3 : 0.8) + '" stroke="' + (free ? "#7fe08a" : "#ffb45a") + '"' + (free ? "" : ' stroke-dasharray="2 1.600"') + "/>" +
        (free ? "" : road.groups.map((g, i) => { const [x, y] = at(g.at / road.length); return '<circle cx="' + x.toFixed(1) + '" cy="' + y.toFixed(1) + '" r="1.300" fill="' + (rest[i] ? "#e2503c" : "#7fe08a") + '"/>'; }).join(""));
    }).join("") + '<path d="M46.4 63.9Q34 62 25.6 75.6" fill="none" stroke="#9aa39c5c" stroke-width=".7" stroke-dasharray="1 2"/>';
  }
  // What waits on the way and what the hero has with him.
  function way({ road, stop, free, guide, wait }) {
    if (wait) return '<p class="trail">' + glyph("lock") + "Сначала отведите домой: " + wait + "</p>";
    if (guide && place !== s.zone) return '<p class="trail free">' + glyph("check") + guide + " знает тропу в обход тумана</p>";
    if (!road) return free ? '<p class="trail free">' + glyph("check") + "Дорога свободна. Безопасно в обе стороны</p>" : "";
    const rest = left(s, road), n = rest.reduce((a, b) => a + b, 0), been = progressOf(s, road).been;
    return (stop === place ? "" : '<p class="note">Дорога туда идёт не прямо. Сначала ' + ZONES[stop].to.toLowerCase() + ".</p>") + '<p class="trail"><b>' + road.length + " м</b>около " + Math.round(road.length / RUN.speed) + " с, опасно. " + (been || n < total(road) ? "В тумане " + (n === 1 ? "остался " : "осталось ") + n + " из " + total(road) : "В тумане кто-то бродит") + "</p>" +
      (been || n < total(road) ? '<ul class="fields">' + road.groups.map((v, i) => '<li class="' + (rest[i] ? "" : "ok") + '">' + v.name + "<b>" + (rest[i] || glyph("check")) + "</b></li>").join("") + "</ul>" : "") + reward(road);
  }
  // Why it is worth clearing.
  const reward = (road) => { const list = opensWith(road).filter((i) => lockOf(s, i) === road).map((i) => ZONES[i].name); return list.length ? '<p class="note">Очистите дорогу, и откроется: ' + list.join(", ") + ".</p>" : ""; };
  function barred(z, lock) {
    const rest = left(s, lock), ready = !lockOf(s, lock.to);
    return '<section class="plan"><small class="risk' + place + '">' + z.risk + "</small><h1>" + z.name + "</h1><p>" + z.info + '.</p><p class="trail">' + glyph("lock") + "Пока закрыто</p><p>Сначала очистите дорогу " + ZONES[lock.to].to.toLowerCase() + (ready ? ": в тумане осталось " + rest.reduce((a, b) => a + b, 0) + " из " + total(lock) : ". Она пока тоже закрыта") + ".</p>" +
      (ready ? '<ul class="fields">' + lock.groups.map((v, i) => '<li class="' + (rest[i] ? "" : "ok") + '">' + v.name + "<b>" + (rest[i] || glyph("check")) + "</b></li>").join("") + "</ul>" : "") + "<footer>" + btn("place:" + lock.to, ZONES[lock.to].name, "wide") + "</footer></section>";
  }
  const beyond = () => '<section class="plan"><small>Далеко</small><h1>' + ROADS.air.name + '</h1><p class="trail">' + glyph("lock") + 'Нужен мотоцикл</p><p>Пешком туда не дойти: дорога длинная, и бродят по ней большие стаи.</p><ul class="needs"><li>' + glyph("next") + 'Механик, который соберёт мотоцикл</li><li>' + glyph("next") + 'Гараж 2 уровня</li><li>' + glyph("next") + 'Мотор, аккумулятор и два колеса</li></ul><p class="note">Эта дорога откроется в следующих обновлениях.</p></section>';
  // Before a run, and before every trip from home, he packs. On a safe way back nobody needs that.
  const packs = () => place !== s.zone && (!s.zone || !!g.journey(place).road);
  // What he could take into an empty hand: the gun that is good for the most hits, the strongest medicine.
  const fitting = (slot) => {
    const worth = (o) => (slot === "gun" ? Math.min(12, o.w) * sureOf(s, o.k) : ITEMS[o.k].hp || 0);
    return s.bag.filter((o) => o && slotOf(o.k) === slot).sort((a, b) => worth(b) - worth(a))[0];
  };
  function reach(slot) {
    const o = !s.gear[slot] && fitting(slot);
    if (!o || !tracked(() => equip(s, s.bag, s.bag.indexOf(o)))) return false;
    sel = tapped = null;
    play("equip");
    return true;
  }
  // Packing: the backpack beside what he holds in his hands and wears. Only that goes with him through the fog.
  function packing() {
    const { road, stop } = g.journey(place), h = g.hands(), it = ITEMS[h.gun];
    const slot = (k, icon) => cell("gear", k, s.gear[k], false, '<span class="ghost">' + glyph(icon) + "</span>");
    // An empty hand says what is missing, one tap on the cell or on the words takes it out of the backpack.
    const empty = (k, name, without) => "<b>" + name + "</b>" + (fitting(k) ? btn("reach:" + k, "взять из рюкзака") : without);
    const gun = it ? "<b>" + it.name + "</b>" + (h.few ? "<em>" + shots(h.shots) + "</em>" : shots(h.shots) + "<br>") + "точность " + h.sure + "%" : empty("gun", "Без оружия", "только уклоняться");
    const cure = h.balm ? "<b>" + ITEMS[h.balm.k].name + "</b>+" + cureOf(s, h.balm.k) + " здоровья" : empty("quick", "Без аптечки", "лечиться нечем");
    const knife = h.knife ? "<b>Нож</b>спасёт от захвата" : empty("knife", "Без ножа", "захват отнимет здоровье");
    return '<section class="hero packing"><header><h1>' + ZONES[road ? stop : place].name + "</h1><small>" + (road ? "Через туман, " + road.length + " м" : "Дорога свободна") + '</small></header><div class="life' + (h.hp < h.max * 0.5 ? " low" : "") + '"><span>Здоровье</span><i class="line"><i style="width:' + (100 * h.hp) / h.max + '%"></i></i><b>' + h.hp + " / " + h.max + '</b></div><h3>В руках</h3><div class="hands">' +
      [[slot("gun", "gun"), gun], [slot("knife", "knife"), knife], [slot("quick", "heart"), cure]].map(([c, t]) => "<div>" + c + "<p>" + t + "</p></div>").join("") + '</div><h3>На себе, защита ' + h.armor + '%' + (buffed(s) ? ". " + BUFFS[s.buff.k].name + ", ещё " + lasts(s) : "") + '</h3><div class="worn">' +
      [["weapon", "sword"], ["head", "hair"], ["body", "shield"], ["legs", "craft"], ["feet", "sneak"], ["back", "pack"]].map(([k, i]) => slot(k, i)).join("") + "</div>" +
      '<p class="note">' + (road ? (h.hp < h.max * 0.5 ? "Здоровья мало, сначала подлечитесь." : "На бегу есть только то, что в руках.") : "Проверьте, всё ли нужное с вами.") + "</p>" +
      "<footer>" + btn("tomap", "Карта") + btn("depart", road ? "Бежать" : "В путь", "gold wide") + "</footer></section>";
  }
  function district() {
    const z = ZONES[place], t = place < 0 ? {} : g.journey(place), run = !!t.road, road = run || t.free, lock = closed(place);
    const wood = Array.from({ length: 66 }, (_, i) => { const r = Math.sqrt(i / 66), a = i * 2.4; return '<path d="M' + (49 + Math.cos(a) * r * 25).toFixed(1) + " " + (21 + Math.sin(a) * r * 16).toFixed(1) + 'l1.700 4h-3.400Z"/>'; }).join("");
    return '<section class="atlas"><svg viewBox="0 0 160 90" preserveAspectRatio="none" aria-hidden="true"><rect width="160" height="90" fill="#26352f"/><ellipse cx="80" cy="46" rx="15" ry="9" fill="#2f4538"/><path d="M160 34Q143 38 147 48T160 60Z" fill="#1d3942"/><path d="M160 36.500Q146 40 149.500 48T160 57.500" fill="none" stroke="#6d9aa055" stroke-width=".7"/><g fill="none" stroke="#c9d8b51c" stroke-width=".5">' +
      [8, 12, 17, 22].map((r) => '<ellipse cx="112" cy="22" rx="' + r * 1.4 + '" ry="' + r + '"/><ellipse cx="48" cy="68" rx="' + r * 1.5 + '" ry="' + r * 0.8 + '"/>').join("") + '</g><g fill="#3d5a43">' + wood + '</g><g fill="none" stroke-width="1.300" stroke="#d8b45a55"><path d="M29 54l13 3M28 57l13 3M27 60l13 3"/><path d="M52 70l11 2.500M51 73l11 2.500M50 76l11 2.500M49 79l11 2.500" stroke="#8fb35a55"/></g><path d="M128 63h8v5h-8ZM144 64h9v6h-9ZM147 74h8v7h-8ZM126 80h8v6h-8ZM144 84h8v4h-8Z" fill="#9a90825c"/><path d="M119 55h4v4h4v4h-4v4h-4v-4h-4v-4h4Z" fill="#d0686866"/><path d="M11 3h24v16h-24Z" fill="#5d666a55"/><path d="M8 21h30M8 22.500h30" fill="none" stroke="#9a90825c" stroke-width=".6"/>' + roads() + "</svg>" +
      ZONES.map((v, i) => '<button data-op="place:' + i + '" style="left:' + v.at[0] + "%;top:" + v.at[1] + '%" class="pin ' + (closed(i) ? "shut" : "risk" + i) + (i === place ? " on" : "") + '"><i>' + (closed(i) ? glyph("lock") : "") + "</i><span>" + v.name + "</span>" + (i === s.zone ? "<small>Вы здесь</small>" : "") + "</button>").join("") + '<button data-op="far" class="pin shut' + (place < 0 ? " on" : "") + '" style="left:16%;top:84%"><i>' + glyph("lock") + "</i><span>" + ROADS.air.name + "</span></button></section>" +
      (place < 0 ? beyond() : lock ? barred(z, lock) : '<section class="plan"><small class="risk' + place + '">' + z.risk + "</small><h1>" + z.name + "</h1><p>" + z.info + ".</p>" + way(t) + (run ? "" : '<div class="legend">' + z.marks.map((k) => "<span>" + mark(k) + MARKS[k][0] + "</span>").join("") + "</div>") +
      (road ? "" : '<p class="note aside">' + (place > 3 ? "Враги возвращаются к каждой вылазке, полки наполняются через полчаса игры, за досками и решётками дольше." : "Враги и ящики с добычей возвращаются к каждой вылазке, а деревья, кусты и руда отрастают не сразу.") + "</p>") +
      "<footer>" + btn("go", place === s.zone ? "Остаться здесь" : packs() ? "Собраться" : road ? "Перейти" : "Отправиться", "gold wide", (!!s.wave || !!t.wait) && place !== s.zone) + "</footer></section>");
  }
  function settings() {
    const bar = (k, label) => '<label class="slide">' + label + '<input type="range" min="0" max="1" step="0.05" value="' + s.sound[k] + '" data-volume="' + k + '" /></label>';
    return '<section class="plan narrow"><header>' + glyph("gear") + "<h2>Настройки</h2></header>" + bar("music", "Музыка и природа") + bar("sfx", "Звуки") +
      '<div class="stack">' + btn("help", "Как играть") + btn("trial", "Проба забега") + btn("steady", "Камера в забеге: " + (s.steady ? "ровно" : "покачивание")) + btn("face", "Изменить внешность") + btn("full", "На весь экран") + btn("leave", "Выйти к играм") + btn("reset", trash ? "Точно начать заново?" : "Новая игра", trash ? "red" : "") + '</div><p class="note">' + (g.saved() ? "Прогресс сохраняется в этом браузере." : "Хранилище браузера недоступно: прогресс не сохранится.") + "</p></section>";
  }
  const HELP = [["Забег сквозь туман", "Между домом и другими местами герой бежит сам. Палец слева или справа, A и D: уклониться. Второй палец или круглая кнопка стреляют в ближайшего зомби. Здоровье то же, что и в игре, броня бережёт его и здесь. С собой только то, что в руках: оружие, нож и аптечка. Чем ближе зомби, тем проще попасть, а после промаха можно выстрелить ещё раз. Когда на дороге никого не останется, бежать больше не нужно, и откроются места дальше"], ["Кухня", "На плите в доме готовят блюда. Каждое даёт усиление на несколько минут: быстрее бег, больше здоровья, сильнее удар. Действует только последнее блюдо, и в забеге тоже"], ["Дом", "В шкафу хранят одежду и броню, на диване восстанавливают здоровье"], ["Ресурсы", "Всё отрастает примерно за 12 минут игры. Если вернуться раньше, часть деревьев, руды и кустов ещё не выросла"], ["Деревья", "Каждое дерево можно срубить топором. Дома растут только сосны. Берёзы ищите в Сосновом бору, дубы на Тихой ферме, клёны в городке и у больницы"], ["Закрытые двери", "Доски отрывают ломом, решётки режут дисковой пилой с отрезным диском. Для решёток нужен «Взломщик» 3 ступени, для сейфов 5"], ["Обыск", "Кнопка с лупой: шкафы, холодильники, багажники, полки. Что видно на полке, то и лежит внутри"], ["Этажи", "По лестнице просто идите, вверх или вниз"], ["Городок и больница", "Без каски, бронежилета и оружия там долго не прожить. Шум собирает зомби со всей улицы"], ["Навыки", "За каждый уровень даётся очко. Кнопка со звездой, K: шесть навыков по десять ступеней. Первые пять ступеней стоят по одному очку, остальные по два"], ["Крафт", "В своём крафте то, что делается руками, и верстак с маленьким ящиком. Печь, столярный и оружейный верстак, сирену и рацию создают на верстаке. Стены открывает кнопка со стеной"], ["Огнестрел", "Отдельная кнопка с оружием, Q. Герой сам целится в ближнего врага. Число на кнопке показывает, сколько выстрелов осталось, промах тоже считается. Потом оружие ломается, и нужно новое. Точнее всего стрелять вблизи, стоя или пригнувшись"], ["Самопал", "Собирается руками из бревна, гвоздей, болта и изоленты. Хватает на 8 выстрелов, зато можно сделать где угодно"], ["Станки", "Положите сырьё в печь или на столярный стол и займитесь делами. Готовое ждёт внутри"], ["Стройка", "Кнопка с кирпичами на базе. Выберите вещь и нажмите «Разместить»: база откроется сверху. Вещь тянут пальцем, «Повернуть» поворачивает её. Два пальца приближают и отдаляют. «Переставить вещи»: всё, что уже стоит, и мебель старого дома можно передвинуть, повернуть или починить"], ["Переставить вещи", "Кнопка в окне стройки. Коснитесь того, что уже стоит, чтобы передвинуть, повернуть, починить или убрать"], ["Стены", "Подойдите к стене, чтобы улучшить или починить её. Сломанную стену дома и обломки своей можно собрать заново. Стреляют через бойницы и окна"], ["Орда", "Зовите её сиреной, когда готовы. Враги приходят с одной стороны и ломают стены. Обломки остаются на месте, собрать их заново вдвое дешевле"], ["Движение", "Джойстик, WASD или нажатие на землю"], ["Удар", "Круглая кнопка с оружием, пробел. Удерживайте, чтобы бить подряд"], ["Действие", "Кнопка с рукой, E: собрать, обыскать, открыть"], ["Тише", "Ящик скрипит, и враги рядом могут услышать. Пригнитесь, чтобы открыть его тише"], ["Пригнуться", "Кнопка с фигурой, Ctrl или X. Вас хуже замечают, первый удар сильнее"], ["Авто", "F: герой сам собирает всё вокруг и защищается"], ["Инструменты", "Ветки, камни и траву берут руками. Для сосен нужен топор, для валунов и руды кирка"], ["Еда и вода", "Если они на нуле, здоровье тает. Сытый герой лечится сам"], ["Зелёная граница", "Дойдите до неё и перейдите, чтобы выбрать другое место. Других выходов нет"], ["Клавиши", "I рюкзак, C крафт, B стройка, J журнал, H лечение, Esc закрыть. В стройке: R повернуть, Enter поставить, Esc отмена"]];
  function creator() {
    const row = (k, label, icon, n) => '<div class="pickrow"><span>' + label + "</span>" + btn("look:" + k + ":-1:" + n, glyph("prev")) + "<b>" + glyph(icon) + "</b>" + btn("look:" + k + ":1:" + n, glyph("next")) + "</div>";
    return '<section class="creator"><div class="sex">' + btn("sex:0", "Мужчина", look.sex ? "" : "on") + btn("sex:1", "Женщина", look.sex ? "on" : "") + '</div><div class="side">' + row("skin", "Цвет кожи", "hand", LOOKS.skin.length) + row("tone", "Цвет волос", "brush", LOOKS.tone.length) + '</div><div class="figure"></div><div class="side">' + row("hair", "Причёска", "hair", LOOKS.hair.length) + (look.sex ? "" : row("beard", "Борода", "beard", LOOKS.beard.length)) + '</div><div class="sign"><input id="nick" maxlength="14" aria-label="Имя героя" value="' + cap(look.name) + '" />' + btn("accept", "Принять", "gold") + "</div></section>";
  }
  HELP.unshift(["Кувырок", "Быстро нажмите «Пригнуться» два раза (X или Ctrl): герой катится туда, куда тянет джойстик, и удар проходит мимо. Когда враг замахивается, вокруг него растёт красный круг. Успейте, пока он не заполнился. Кувырок стоит немного воды и еды: сейчас %WATER и %FOOD. Без сил не получится, поэтому ешьте и пейте"], ["Костёр", "Подойдите и нажмите кнопку с огнём. Кладите сырое мясо и любое бревно, одного хватает на три куска. Мясо жарится само, даже без вас, и не сгорает. Жареное сытно и лечит, от сырого плохо"]);
  function dialog() {
    const d = store;
    return '<section class="plan narrow dialog"><h1>' + d.title + "</h1><p>" + d.text + '</p><div class="stack">' + d.actions.map(([label], i) => btn("choose:" + i, label, i ? "" : "gold")).join("") + "</div></section>";
  }
  const VIEWS = { packing: () => inventory() + packing(), bag: () => inventory() + hero(), store: () => inventory() + container(), craft: crafting, journal, map: district, settings, look: creator, dialog, wall: fortress, mend: broken, station, skills, help: () => '<section class="plan help"><header>' + glyph("journal") + "<h2>Как играть</h2></header><dl>" + HELP.map(([a, b]) => "<dt>" + a + "</dt><dd>" + b.replace("%WATER", rollCost(s).water).replace("%FOOD", rollCost(s).food) + "</dd>").join("") + "</dl></section>" };
  function render() {
    const scroll = root.querySelector(".list,.bin")?.scrollTop;
    const lockedOpen = mode === "look" || mode === "dialog";
    root.className = "view-" + mode;
    root.innerHTML = '<div class="window">' + VIEWS[mode]() + "</div>" + (lockedOpen ? "" : '<button id="close" data-op="close">' + glyph("close") + "<span>Закрыть</span></button>");
    const list = root.querySelector(".list,.bin"), mats = root.querySelector(".plan .mats");
    if (list && scroll) list.scrollTop = scroll;
    if (mats) (mats.onscroll = () => mats.classList.toggle("below", mats.scrollHeight - mats.clientHeight - mats.scrollTop > 6))();
    const figure = root.querySelector(".figure");
    if (figure) g.figure(figure, mode === "look" ? look : null);
  }
  function open(id, o = {}) {
    g.pause();
    if (!mode && id !== "dialog") play(id === "store" ? "crate" : "open");
    // One window may follow another: the first one still has to finish.
    const done = onClose;
    onClose = null;
    done?.();
    mode = id;
    sel = tapped = null;
    trash = false;
    onClose = o.onClose || null;
    if (["store", "dialog", "wall", "mend", "station"].includes(id)) store = o;
    book = false;
    if (id === "craft") { if (o.tab) tab = o.tab; if (o.recipe) recipe = o.recipe; }
    if (id === "journal") page = s.step >= STEPS.length ? CHAPTERS.length - 1 : STEPS[s.step].chapter;
    if (id === "map") g.warm(place = o.place ?? s.zone);
    if (id === "look") look = { sex: 0, skin: 0, tone: 0, hair: 0, beard: 2, name: "Выживший", ...s.look };
    root.hidden = false;
    render();
  }
  function close(force) {
    if (!mode || (!force && (mode === "look" || mode === "dialog"))) return;
    const done = onClose, was = mode;
    mode = store = onClose = null;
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
    const o = at(a);
    if (!o || same(a, b)) return false;
    // Changing places works both ways, so both things have to fit.
    if (mode === "store" && ((b[0] === "store" && a[0] !== "store" && !fitsIn(o)) || (a[0] === "store" && b[0] === "bag" && at(b)?.k !== o.k && !fitsIn(at(b))))) return false;
    let ok = false;
    if (b[0] === "out" || (b[0] === "in" && a[0] !== "bag")) return false;
    if (b[0] === "in") return insert(a);
    if (a[0] === "in" || a[0] === "out") {
      // Taking out never swaps: the thing goes to the cell or wherever it fits.
      const from = listOf(a[0]), to = s.bag[b[1]];
      if (b[0] !== "bag") return false;
      if (to && to.k !== o.k) return takeOut(a);
      ok = shift(from, +a[1], s.bag, +b[1]);
      if (ok) play("drop");
      g.changed();
      return ok;
    }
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
  function insert(ref) {
    const { k } = at(ref), fire = store.b.t === "fire", ok = (fire ? pit.lay : load)(s, store.b, s.bag, +ref[1]);
    if (ok) play("drop");
    else { play("full"); g.say(fire ? pit.refusal(k) : suits(store.b, k) ? "В станке больше нет места" : "Это сюда не подходит"); }
    g.changed();
    return ok;
  }
  function takeOut(ref) {
    const list = listOf(ref[0]), one = [list[ref[1]]], ok = pour(one, 1, s.bag, slotCount(s));
    list[ref[1]] = one[0];
    play(ok ? "pick" : "full");
    if (!ok) g.say("Ваш инвентарь полон");
    g.changed();
    return ok;
  }
  function quick(ref) {
    const o = at(ref);
    if (!o) return;
    if (mode === "station" && ref[0] !== "bag") takeOut(ref);
    else if (stoking(o.k) || (mode === "station" && suits(store.b, o.k))) insert(ref);
    else if (mode === "store") {
      if (ref[0] !== "store" && !fitsIn(o)) return;
      const from = listOf(ref[0]), to = ref[0] === "store" ? s.bag : store.list, limit = ref[0] === "store" ? slotCount(s) : store.list.length, one = [o];
      tracked(() => { if (!pour(one, 1, to, limit)) g.say(ref[0] === "store" ? "Ваш инвентарь полон" : store.only ? "Шкаф полон" : "Ящик полон"); from[ref[1]] = one[0]; });
      play("drop");
    } else useItem(ref);
    sel = null;
  }
  function useItem(ref) {
    const o = at(ref), it = ITEMS[o.k];
    // While he packs, everything that can be of use on the road goes into his hands.
    if (mode === "packing" && ref[0] === "bag" && it.quick) { if (tracked(() => equip(s, s.bag, +ref[1]))) play("equip"); sel = null; return; }
    if (mode === "packing" && ref[0] === "gear" && ref[1] === "quick") { if (tracked(() => unequip(s, "quick"))) play("equip"); else g.say("Ваш инвентарь полон"); sel = null; return; }
    if (ref[0] === "gear" && it.slot) {
      if (tracked(() => unequip(s, ref[1]))) play("equip");
      else g.say(ref[1] === "back" ? "Сначала освободите рюкзак" : "Ваш инвентарь полон");
      sel = null;
    } else if (it.slot) {
      if (tracked(() => equip(s, listOf(ref[0]), +ref[1]))) play("equip");
      else if (it.slot === "back") return void g.say("Сначала освободите нижние ряды рюкзака");
      sel = ["gear", it.slot];
    } else if (it.food || it.water || it.hp) {
      g.consume(ref[0] === "gear" ? s.gear : listOf(ref[0]), ref[1]);
      if (!at(ref)) sel = null;
    }
  }
  function run(op) {
    const [cmd, a, b, n] = op.split(":");
    if (!["trash", "reset", "demolish"].includes(cmd)) trash = false;
    if (cmd === "close") return close();
    if (cmd === "use") {
      const o = mode === "packing" && at(sel);
      if (o && ITEMS[o.k].quick && s.hp < maxHp(s)) { g.consume(sel[0] === "gear" ? s.gear : listOf(sel[0]), sel[1]); if (!at(sel)) sel = null; } else useItem(sel);
    }
    else if (cmd === "split") { if (split(listOf(sel[0]), sel[0] === "bag" ? slotCount(s) : store.list.length, +sel[1])) play("drop"); else g.say("Нет свободной ячейки"); }
    else if (cmd === "sort") { tidy(s.bag, slotCount(s)); sel = null; play("drop"); }
    else if (cmd === "sortstore") { tidy(store.list, store.list.length); sel = null; play("drop"); }
    else if (cmd === "trash") {
      if (!trash) trash = true;
      else {
        trash = false;
        if (sel[0] === "gear") { if (sel[1] === "back" && s.bag.slice(POCKETS).some(Boolean)) g.say("Сначала освободите рюкзак"); else s.gear[sel[1]] = null; }
        else listOf(sel[0])[sel[1]] = null;
        sel = null;
        play("drop");
        g.changed();
      }
    } else if (cmd === "takeall") { const all = tracked(() => pour(store.list, store.list.length, s.bag, slotCount(s))); play("pick"); if (all && store.loot) return close(); if (!all) g.say("Ваш инвентарь полон"); }
    else if (cmd === "putall") { if (!tracked(() => pour(s.bag, slotCount(s), store.list, store.list.length, (o) => (store.only ? !store.only.includes(ITEMS[o.k].slot) : ITEMS[o.k].slot === "weapon" || isGun(o.k))))) g.say(store.only ? "Шкаф полон" : "Ящик полон"); play("drop"); }
    else if (cmd === "dress") { if (tracked(() => dress(s))) { play("equip"); g.say("Надето лучшее из того, что есть"); } else g.say("На вас уже лучшее"); }
    else if (cmd === "recipe") recipe = a;
    else if (cmd === "raise") { if (g.improve(built(s, tab), raise)) { play("level"); g.say(BUILDS[tab].name + ": уровень " + levelOf(s, tab)); } }
    else if (cmd === "book") book = !book;
    else if (cmd === "pick") { if (!choose(s, store.b, a)) g.say("Ваш инвентарь полон"); }
    else if (cmd === "fill") { const n = fill(s, store.b); play(n ? "smelt" : "full"); if (n) book = false; }
    else if (cmd === "lay") { insert(sel); if (!at(sel)) sel = null; }
    else if (cmd === "feed") play(pit.feed(s, store.b) ? "fire" : "full");
    else if (cmd === "empty") { const all = store.b.out.map((o, i) => !o || takeOut(["out", i])).every(Boolean); if (all) sel = null; }
    else if (cmd === "learn") { if (learn(s, a)) play(rank(s, a) % 5 ? "task" : "level"); }
    else if (cmd === "mend") play(mend(s, at(sel)) ? "craft" : "full");
    else if (cmd === "arrange") { close(); return g.place(); }
    else if (cmd === "make") { if (BUILDS[recipe]) { const t = recipe; close(); return g.place(t); } g.craft(recipe); }
    else if (cmd === "grade") { if (g.improve(store.wall, upgrade)) { play("build"); g.graded(); } }
    else if (cmd === "fix") { if (g.improve(store.wall, repair)) play("build"); }
    else if (cmd === "fixall") {
      const hurt = s.built.filter((v) => isFort(v) && v.hp < fortHp(v)), n = hurt.filter((v) => g.improve(v, repair)).length;
      play(n ? "build" : "full");
      g.say(n === hurt.length ? "Все стены починены" : "Починено " + n + " из " + hurt.length + ", не хватает материалов");
    } else if (cmd === "demolish") { if (!trash) trash = true; else { const b = store.wall; close(); return g.demolish(b); } }
    else if (cmd === "job") { const { jobs, run: fn } = store, job = jobs.find((v) => v.k === a); close(); return fn(a, job.o); }
    else if (cmd === "page") page = +a;
    else if (cmd === "place") { place = +a; if (!closed(place)) g.warm(place); }
    else if (cmd === "far") place = -1;
    else if (cmd === "reach") reach(a);
    else if (cmd === "tomap") { mode = "map"; sel = null; }
    else if (cmd === "depart") { const to = place; close(); g.travel(to); return; }
    else if (cmd === "go") {
      if (packs()) { mode = "packing"; sel = tapped = null; play("open"); }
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
    else if (cmd === "accept") { s.look = { ...look, name: root.querySelector("#nick").value.trim() || "Выживший" }; play("task"); g.changed(true); return close(true); }
    else if (cmd === "choose") { const fn = store.actions[+a][1]; close(true); return fn?.(); }
    if (cmd !== "make" && !["use", "split", "sort", "trash", "learn", "mend", "fill", "empty", "raise", "lay", "feed"].includes(cmd)) play("click");
    g.changed();
    if (mode) render();
  }
  root.addEventListener("click", (e) => {
    const b = e.target.closest("[data-op]");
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
  // Tap selects, a second tap acts, dragging moves.
  let drag = null;
  root.addEventListener("pointerdown", (e) => {
    const c = e.target.closest("[data-slot]");
    if (!c || drag || e.button) return;
    const ref = c.dataset.slot.split(":");
    drag = { ref, id: e.pointerId, x: e.clientX, y: e.clientY, has: !!at(ref) };
  });
  window.addEventListener("pointermove", (e) => {
    if (!drag || drag.id !== e.pointerId || !drag.has) return;
    if (!drag.ghost) {
      if (Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 7) return;
      drag.ghost = document.createElement("div");
      drag.ghost.className = "drag";
      drag.ghost.innerHTML = art(at(drag.ref).k);
      root.append(drag.ghost);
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
      const to = e.type === "pointerup" && document.elementFromPoint(e.clientX, e.clientY)?.closest("[data-slot]:not([disabled])");
      if (to) { const b = to.dataset.slot.split(":"); if (transfer(ref, b)) sel = b; }
      return render();
    }
    if (e.type !== "pointerup") return;
    const now = performance.now();
    trash = false;
    if (has && tapped && same(tapped.ref, ref) && now - tapped.at < 380) { tapped = null; quick(ref); }
    else if (mode === "packing" && !has && ref[0] === "gear" && reach(ref[1])) tapped = null;
    else { tapped = { ref, at: now }; sel = has ? ref : null; play("click"); }
    render();
  }
  window.addEventListener("pointerup", drop);
  window.addEventListener("pointercancel", drop);
  return { open, close, art, get mode() { return mode; }, tick, refresh: () => mode && render(), sumOf };
}
