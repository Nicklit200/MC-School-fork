// Orders and work on the screen: the window of a station with what is under way there, the row of orders of its master and the
// two ways to get a thing, by his own hands or ordered, and the page "Работа" in the window "Посёлок": who has what to do, for
// how long, and what is missing. What an order costs and how the masters work comes from works.js, what his own work costs
// him from labor.js, how it looks is in orders.css.
import { gradeTag } from "./rarity.js";
import { PARTS as GUNPARTS, has as tabled, mastered, skillLine, stateOf as onTable } from "./table.js";
import { BUILDS, FOLK, ITEMS, RECIPES, forged, madeAt } from "./data.js";
import { built, count, replaced, sumOf } from "./inventory.js";
import { glyph } from "./icons.js";
import { isMod } from "./gunmods.js";
import { isGun } from "./guns.js";
import { form, lives } from "./people.js";
import { most, wider } from "./stock.js";
import * as labor from "./labor.js";
import { AFTER, gone, news, told as said } from "./forage.js";
import * as village from "./village.js";
import * as works from "./works.js";

const low = (t) => t[0].toLowerCase() + t.slice(1), pieces = (k, n) => n * (RECIPES[k].n || 1);
const arrow = glyph("next");
// A thing of which nobody needs more than one is ordered one by one.
const single = (k) => !!ITEMS[k].one || ITEMS[k].slot === "gun" || (ITEMS[k].max || 1) < 2;
// The cards of a building in groups, where it makes many things.
const GROUPS = { smithy: [["Только на заказ", (k) => RECIPES[k]?.order], ["Оружие", (k) => ["weapon", "gun"].includes(ITEMS[k]?.slot) || isMod(k) || k === "powder"], ["Броня и вещи", (k) => !!ITEMS[k]], ["Для двора", (k) => !!BUILDS[k]]] };
export const LOGO = { barn: "shelf", smeltery: "fire", smithy: "craft", sawmill: "logs" };
// What his own button says, and where something is made: "to the furnace".
const DO = { gunbench: "Собрать", stove: "Приготовить", saw: "Распилить", furnace: "Выплавить", sawmill: "Распилить", smeltery: "Выплавить" };
const INTO = { bench: "К верстаку", loom: "К станку", gunbench: "К верстаку", saw: "К столярному столу", furnace: "К печи", stove: "К плите", garage: "В гараж", smeltery: "В плавильню", smithy: "В кузницу", sawmill: "На лесопилку" };
const secs = (v) => (v < 100 ? labor.secs(v) : works.span(v));

// g: what the game lends it. tell(k, text): this one says it over his head when the hero stands near, begin(): whoever has
// something to do begins, hurry(k): he goes to his station now, open(id, o): a window, float(at, text, k): over a place in the yard,
// station(t): where it stands, where(k): where this one is, or nothing when he is out, sees(k): the hero has him before his
// eyes, and there is nothing else to read.
export function createOrders(g) {
  const { s } = g;
  // sure: the order he has touched once, the second touch takes it back.
  let sure = "", count2 = 0, mark = "", markAt = -1;
  const was = {};
  // For the plate, that asks many times a second: looked up once a second, and at once after something was ordered.
  const sign = () => { if (markAt < 0 || Math.abs(s.time - markAt) > 1) { markAt = s.time; mark = works.alarm(s); } return mark; };

  // ---------- what is under way ----------
  const share = (job) => (100 * (job.done + (job.now ? job.now.t / job.now.all : 0))) / job.n;
  const own = (q) => (100 * (q.done + q.t / labor.ownOf(q.k))) / q.n;
  // Every slot shows the thing, how many are ready, how long it still takes and a line for it. [text, small, how full].
  const ofJob = (q, i) => { const job = q.jobs[i]; return [pieces(job.k, job.done) + " / " + pieces(job.k, job.n), q.lacks[i] ? "ждёт" : works.span(works.rest(s, job)), share(job)]; };
  const ofMine = (t, q) => [pieces(q.k, q.done) + " / " + pieces(q.k, q.n), q.full !== undefined ? "ждёт" : labor.played(t, q.k) && !labor.burns(t, q) ? "ждёт вас" : secs(labor.rest(q, s)), own(q)];
  const slot = (id, op, k, [text, small, full], art, cls = "") => '<button data-op="' + op + '" data-live="' + id + '" class="job ' + cls + (sure === id ? " sure" : "") + '" aria-label="' + ITEMS[k].name + ", готово " + text.replace(" / ", " из ") + '">' + art(k) + "<span>" + (sure === id ? "<b>Отменить?</b>" : "<b>" + text + "</b><small>" + small + "</small>") + '</span><i class="line"><i style="width:' + full.toFixed(1) + '%"></i></i></button>';
  const missing = (lack, art) => '<i class="miss">' + Object.entries(lack).slice(0, 3).map(([k, n]) => art(k) + n).join("") + "</i>";
  // Somebody has no order and nothing in his hands either: [sign, how it is, what about it, whether all is well]. small: for the narrow place
  // beside his face.
  function idle(k, art, small) {
    const { why, k: what } = works.waits(s, k);
    if (why === "dead") return [glyph("boot"), "Ждёт, у дома мертвецы", "Потом пойдёт " + AFTER[k], true];
    if (why === "walk") return [glyph("boot"), "Собирается " + AFTER[k], "Скоро выйдет", true];
    if (why === "lack") return [art(what), small ? 'Ждёт: <i class="miss">' + art(what) + "</i>" : "Ждёт материал", sumOf(s.chest, what) ? "Последнее оставляет вам" : ITEMS[what].name];
    if (why === "full") return [glyph("shelf"), "На складе мало места", wider(s)];
    if (why === "done") return [glyph("turn"), "Запас готов", "Можно заказать ещё", true];
    return [glyph("plus"), small ? form(k, "Свободен", "Свободна") : "Заказов нет", form(k, "Свободен, ждёт дела", "Свободна, ждёт дела")];
  }
  // He is out, and there is an order for which everything lies there: that calls him home.
  const called = (q) => !!q.out && q.lacks.some((v) => !v);
  // In words beside his face. What is missing is shown in pictures: words would push his name out of the row.
  const state = (q, art) => (q.off ? form(q.who, "Голодный", "Голодная") + ", не работает" : q.full ? "Склад полон" : called(q) ? "Идёт домой" : q.out ? (q.out.here ? "Уже во дворе" : gone(q.who)) : q.stuck ? "Нет: " + missing(q.stuck, art) : q.jobs.length ? "Ещё " + works.span(q.sum) : q.extra ? "Делает запас" : idle(q.who, art, true)[1]);
  const face = (k) => '<i class="pic" style="background-image:url(' + g.views.face(k) + ')"></i>';
  // His own work at this station: over the fire it goes on while he looks, with his hands it waits until he is back at it.
  function mine(t, art) {
    const q = labor.mineOf(s, t), fire = q && labor.burns(t, q);
    return !q ? "" : '<div class="queue own' + (q.full !== undefined ? " short" : "") + '"><i class="pic">' + glyph(fire ? "fire" : "hand") + "</i><p><b>" + (fire ? "На огне" : "Начато") + "</b>" + (q.full !== undefined ? "Склад полон" : ITEMS[q.k].name) + '</p><div class="jobs one">' + slot("mine", "order:quit", q.k, ofMine(t, q), art, "now") + "</div></div>";
  }
  // The master of this station and his three orders, as soon as he lives here.
  function row(t, art) {
    const q = works.stateOf(s, t);
    if (!q.home) return "";
    const jobs = [0, 1, 2].map((i) => (q.jobs[i] ? slot("job" + i, "order:drop:" + i, q.jobs[i].k, ofJob(q, i), art, (q.jobs[i] === q.at ? "now" : "") + (q.lacks[i] ? " lack" : "")) : i === q.jobs.length && q.extra ? '<i class="job extra">' + art(q.extra.k) + "<span><small>запас</small></span></i>" : '<i class="job none">' + (i === q.jobs.length ? glyph("plus") : "") + "</i>"));
    return '<div class="queue' + (q.stuck || q.full || q.off ? " short" : "") + '">' + face(q.who) + "<p><b>" + FOLK[q.who].name + '</b><span data-live="state">' + state(q, art) + '</span></p><div class="jobs">' + jobs.join("") + "</div></div>";
  }
  const rows = (t, art) => mine(t, art) + row(t, art);
  // What the window shows, in one line: as long as it stays the same only the numbers in it change.
  const sum = (t) => { const q = works.stateOf(s, t), m = labor.mineOf(s, t); return JSON.stringify([q.jobs.map((v, i) => [v.k, v.n, v.done, v === q.at, !!q.lacks[i]]), q.extra?.k, q.stuck, q.full, q.off, !!q.out, !!q.out?.here, q.free && !q.extra && works.waits(s, t), m && [m.k, m.n, m.done, m.full !== undefined]]); };
  // Does anything go on here now? Whoever is on his way home for an order is waited for as well.
  const alive = (t) => (!!labor.mineOf(s, t) && !labor.waits(s, t)) || !!works.busyAt(s, works.masterOf(t)) || (!!works.outOf(s, works.masterOf(t)) && called(works.stateOf(s, t)));
  // The numbers run on where they stand: no button is exchanged under his finger.
  function live(t, root) {
    const q = works.stateOf(s, t), m = labor.mineOf(s, t), put = (e, text) => { if (e && e.textContent !== text) e.textContent = text; };
    const set = (id, [text, small, full]) => { const e = root.querySelector('[data-live="' + id + '"]'); if (!e) return; if (sure !== id) { put(e.querySelector("b"), text); put(e.querySelector("small"), small); } e.querySelector(".line > i").style.width = full.toFixed(1) + "%"; };
    if (m) set("mine", ofMine(t, m));
    q.jobs.forEach((_, i) => set("job" + i, ofJob(q, i)));
    if (q.jobs.length && !q.stuck) put(root.querySelector('[data-live="state"]'), state(q));
  }

  // ---------- the window of a big building ----------
  // recipe, times: what he has chosen and how many. tools: what panel.js lends.
  function view(t, recipe, times, tools) {
    const { art, able } = tools, all = [...works.makes(t), ...Object.keys(BUILDS).filter((k) => t === "smithy" && BUILDS[k].at === "bench" && !replaced(s, k))], n = works.jobsOf(s, t).length;
    const card = (k) => { const r = RECIPES[k], dark = r && works.unknown(s, k), n = able(k, r || BUILDS[k]), can = r?.order ? works.able(s, k) && !Object.keys(works.plan(s, k, 1).lack).length : n, open = r ? works.able(s, k) : true; return '<button data-op="recipe:' + k + '" class="card' + (k === recipe ? " on" : "") + (can ? " ready" : "") + (r?.order ? " only" : "") + (dark ? " dark" : "") + '">' + art(k) + "<span>" + (BUILDS[k] || ITEMS[k]).name + "</span>" + (n ? "<em>" + (r && (ITEMS[k].max || 1) > 1 ? n : glyph("check")) + "</em>" : "") + badge(k) + (open && !dark ? "" : "<u>" + glyph("lock") + "</u>") + "</button>"; };
    const next = t === "smithy" && works.hall(s, t) && !works.hall(s, t).grade ? '<button data-op="recipe:up" class="card up' + (recipe === "up" ? " on" : "") + '">' + art(t) + "<span>Улучшить кузницу</span></button>" : "";
    // Where there is much to choose from the cards lie in groups, those that have to be ordered first.
    const rest = new Set(all), first = (tools.yours?.(t) || "") + next, groups = !GROUPS[t] ? first + all.map(card).join("") : GROUPS[t].map(([name, fits], i) => { const list = [...rest].filter(fits); for (const k of list) rest.delete(k); return list.length ? "<h3>" + name + "</h3>" + (i ? "" : first) + list.map(card).join("") : ""; }).join("");
    const left = '<section class="recipes hall"><header>' + glyph(LOGO[t]) + "<h2>" + BUILDS[t].name + "</h2><span>" + (n ? "Заказов: " + n + " из " + works.ROW : "Заказов нет") + "</span></header>" + rows(t, art) + '<div class="list">' + groups + "</div></section>";
    return { left, all, plan: () => plan(t, recipe, times, tools) };
  }
  // A sign on what its master always keeps ready.
  // So many of it he is to keep ready: what the hero has chosen, and without that what is usual.
  const ready = (k, n) => (n > 1 ? pieces(k, Math.min(n, works.MOST)) : works.usual(s, k) || works.STOCK);
  const badge = (k) => (works.kept(s, k) ? '<i class="keeps" aria-label="Держит на складе: ' + works.kept(s, k) + '">' + glyph("turn") + works.kept(s, k) + "</i>" : "");

  // ---------- one thing ----------
  // How many can be chosen: as much as there is for his own hands, and with a master so many as fit into one order.
  const top = (k) => { const n = most(s, k); return works.stateOf(s, works.standOf(s, k)).home ? Math.max(works.MOST, n) : n; };
  // What it takes, how many, and the two buttons: his own work, which takes his time, and the order, which takes the master's.
  function plan(t, k, times, { art, btn, facts, have, answer, num, source, tale, pin, seek, own }) {
    const r = RECIPES[k], it = ITEMS[k], hall = works.isHall(t), who = works.masterOf(t), home = works.stateOf(s, t).home, one = single(k), begun = labor.mineOf(s, t), hands = !r.order && works.able(s, k), gun = isGun(k), dark = works.unknown(s, k);
    // He has never seen how it is built: only its shape, and where the blueprint may be. One that he has found he can make better and mend all the same.
    if (dark) return '<section class="plan make dark"><div class="blue">' + art(k) + "<h2>" + it.name + "</h2><small>" + [gradeTag(k), facts(k)].filter(Boolean).join(", ") + "</small>" + pin(k) + "</div>" + tale(k) + (own?.(k) || "") + '<p class="wait">' + glyph("lock") + "<span><b>Нужен чертёж.</b> " + dark.replace("Чертёж: ", "Искать: ") + "</span></p></section>";
    const can = hands ? most(s, k) : 0, n = one ? 1 : Math.max(1, Math.min(times, top(k) || 1)), mineN = Math.min(n, Math.max(1, can)), m = Math.min(n, works.MOST), p = works.plan(s, k, m), no = home ? works.refuses(s, k, m) : "", lack = Object.keys(p.lack), cheap = works.price(k, m, t);
    const line = (i) => {
      // What lies in his backpack counts as well: at home the masters take it from there, too.
      const has = count(s, i), once = r.cost[i] * n, less = cheap[i], lies = sumOf(s.chest, i) + (s.zone ? 0 : sumOf(s.bag, i)), self = home && lies < less && works.standOf(s, i) === t && !lack.length, short = r.order || (home && !hands) ? lies < less && !self : has < once;
      return '<div class="' + (short ? "short" : "") + '">' + art(i) + "<span>" + ITEMS[i].name + (short && source(i) ? "<small>" + source(i) + "</small>" : "") + "</span>" + (hall ? "<b>" + has + "</b>" + (r.order ? "" : '<b class="' + (has < once ? "no" : "") + '">' + once + "</b>") + '<b class="' + (self ? "does" : lies < less ? "no" : "") + '">' + less + "</b>" : "<b>" + has + " / " + once + "</b>") + "</div>";
    };
    const order = Object.keys(r.cost).sort((a, b) => (count(s, a) >= r.cost[a] * n) - (count(s, b) >= r.cost[b] * n));
    const mats = '<div class="mats' + (hall ? " duo" + (r.order ? " mono" : "") : "") + '"><div class="head"><span>' + (s.zone ? "Материалы из рюкзака" : "Материалы дома") + "</span>" + (hall ? "<b>есть</b>" + (r.order ? "" : "<b>руками</b>") + "<b>заказ</b>" : "<b>есть / нужно</b>") + "</div>" + order.map(line).join("") + "</div>";
    // What is made next door nobody has to bring: one tap leads there.
    const part = lack.find((i) => RECIPES[i]?.at && works.standOf(s, i) !== t), need = Object.keys(r.cost).find((i) => RECIPES[i]?.at && count(s, i) < r.cost[i] * n && works.standOf(s, i) !== t), to = part || (!home && need);
    const lead = to ? btn("order:to:" + to + ":" + Math.ceil((part ? p.lack[to] : r.cost[to] * n - count(s, to)) / (RECIPES[to].n || 1)), works.stands(s, works.standOf(s, to)) ? INTO[works.standOf(s, to)] : "Построить", "teal") : "";
    const locked = !hands && !r.order ? (r.town && !s.town ? "Нужен посёлок: пять жителей" : r.who && !lives(s, r.who) ? "Нужен " + FOLK[r.who].job + ". " + seek : built(s, r.at) ? "Сначала улучшите: " + BUILDS[t].name.toLowerCase() + ", уровень " + r.lvl : "Сначала постройте дома: " + BUILDS[t].name.toLowerCase()) : "";
    const word = locked ? '<p class="warn">' + locked + ".</p>" : no && !works.lesson(s, k) ? '<p class="warn">' + no + ".</p>" : home && lack.length ? '<p class="wait"><span>Не хватает: ' + missing(p.lack, art) + (lead ? "" : ". Начнёт, как привезёте.") + "</span>" + lead + "</p>" : lead ? '<p class="wait"><span>Нет детали: ' + missing({ [to]: r.cost[to] * n - count(s, to) }, art) + "</span>" + lead + "</p>" : "";
    const dial = one || locked ? "" : '<div class="dial' + (home ? " five" : "") + '">' + btn("times:" + (n - 1), glyph("minus"), "step", n < 2) + "<b>" + pieces(k, n) + "</b>" + btn("times:" + (n + 1), glyph("plus"), "step", n >= top(k)) + (home ? btn("times:10", pieces(k, 10) + "", "", n === 10) + (can > 1 ? btn("times:" + can, "Всё", "", n === can) : "") : btn("times:" + can, "Всё", "", can < 2 || n >= can)) + "</div>";
    const many = (v) => (pieces(k, v) > 1 ? ", " + pieces(k, v) : ""), less = Object.keys(r.cost).some((i) => cheap[i] < r.cost[i] * n), small = (text) => (text ? "<small>" + text + "</small>" : "");
    // His own hands. A weapon has no time: he puts it together himself. What waits half done here goes on with this button. As long as
    // nobody does it for him yet, this is the golden one.
    const made = !!GUNPARTS[k] && !mastered(s, k), laid = made ? onTable(s, k).n : 0, goes = begun && !labor.burns(t, begun) && begun.k === k, self = labor.played(t, k) && !mastered(s, k), sure = (!!GUNPARTS[k] || labor.played(t, k)) && mastered(s, k), lesson = works.lesson(s, k), mine = home && !lesson ? "teal" : "gold wide", own1 = locked || r.order ? "" : goes ? btn("order:go", "<span>Продолжить" + small(labor.count(begun) + (self || sure ? "" : ", " + secs(labor.rest(begun, s)))) + "</span>", mine) : btn("make", "<span>" + (laid ? "Продолжить, " + laid + " из " + GUNPARTS[k].length : gun || it.power ? "Собрать" : forged(k) ? "Выковать" : DO[t] || "Сделать") + many(mineN) + small(!can ? "" : sure ? "сразу" : gun ? "" : begun && begun.k !== k && !made ? "вместо: " + low(ITEMS[begun.k].name) : self || made ? "своими руками" : secs(labor.takes(s, k, mineN))) + "</span>", mine, !can);
    const put = home ? btn("order:put", "<span>Заказать" + many(m) + small(lesson ? "сначала сами: " + lesson[0] + " из " + lesson[1] : works.span(p.sec) + (less ? ", дешевле" : "")) + "</span>", (lesson ? "teal" : "gold wide") + (no || s.count["once:order"] ? "" : " first"), !!no) : "";
    // Beside the order: so many of it always lie ready, if he says so once.
    const kept = works.kept(s, k), keep = home && works.piles(k) && works.able(s, k) && !lesson ? btn("order:keep", "<span>" + (kept || ready(k, n)) + small(kept ? "держит" : "держать") + "</span>", "keep" + (kept ? " on" : "")) : "";
    return '<section class="plan make' + (home || hall ? " hall" : "") + (word ? " told" : "") + '"><div class="blue">' + art(k) + "<h2>" + it.name + "</h2><small>" + (answer(k) || [gradeTag(k), r.n > 1 && num(r.n, "штука", "штуки", "штук") + " за раз", facts(k)].filter(Boolean).join(", ")) + "</small>" + have(k) + pin(k) + "</div>" + tale(k) + ((tabled(k) || labor.played(t, k)) && !locked && !r.order && hands !== false ? skillLine(s, k) : "") + (own?.(k) || "") + mats + word + dial + (own1 + put ? "<footer" + (keep ? ' class="trio">' : ">") + own1 + put + keep + "</footer>" : "") + "</section>";
  }

  // ---------- the page about the work ----------
  // Where he leads who has nothing to do at a station of his own.
  const WHERE = { mechanic: ["garage", "Гараж"], farmer: ["field", "Грядки"] };
  function line(k, art, doing) {
    const big = works.hallOf(k), seat = works.seatsOf(s, k).filter((t) => !WHERE[k] || works.jobsOf(s, k).length || works.hands(s, k) || works.outOf(s, k))[0] || null, q = seat ? works.stateOf(s, k) : null, job = works.hands(s, k), head = "<b>" + FOLK[k].name + "</b>, " + FOLK[k].job;
    const what = job?.now && works.busyAt(s, k) ? works.doing(works.seatAt(s, job), job.k) + (job.keep ? ", для запаса" : ", ещё " + works.span((job.now.all - job.now.t) / (works.speedOf(s, k) || 1))) : doing;
    let more, cls = "", right, own = q && job ? works.seatAt(s, job) : seat;
    if (q) {
      const [sign, word, about, fine] = !q.free ? [] : q.extra ? [art(q.extra.k), "Делает запас", low(ITEMS[q.extra.k].name), true] : idle(k, art);
      cls = q.off || q.stuck || q.full ? "short" : q.free && !fine ? "free" : "busy";
      more = q.out && !q.jobs.length ? '<span class="offer none">' + glyph("boot") + "<span><b>" + (q.out.here ? "Уже во дворе" : "Скоро вернётся") + "</b>Находки отнесёт на склад</span></span>" : q.free ? '<span class="offer none">' + sign + "<span><b>" + word + "</b>" + about + "</span></span>" : [0, 1, 2].map((i) => { const job = q.jobs[i], lack = q.lacks[i]; return job ? '<i class="job' + (job === q.at ? " now" : "") + (lack ? " lack" : "") + '">' + art(job.k) + "<span><b>" + ofJob(q, i)[0] + "</b>" + (lack ? "<small>" + missing(lack, art) + "</small>" : "<small>" + ofJob(q, i)[1] + "</small>") + '</span><i class="line"><i style="width:' + share(job).toFixed(1) + '%"></i></i></i>' : ""; }).join("");
      right = q.off ? "Голод" : q.full ? "Склад полон" : q.stuck ? "Не хватает" : q.sum ? works.span(q.sum) : "";
    } else if (WHERE[k]) {
      const [at, name] = WHERE[k], made = at === "field" ? village.madeOf(s).reduce((a, p) => a + p.units, 0) : 0, here = at === "field" ? s.built.some((v) => v.t === "field" || v.t === "coop") : !!built(s, at);
      own = at;
      more = '<span class="offer">' + art(at === "field" ? "potato" : "garage") + "<span><b>" + name + "</b>" + (at === "field" ? (here ? "+" + made + " еды в день" : "Пока нет ни одной") : here ? (built(s, "moto") ? "Мотоцикл на ходу" : "Собирает мотоцикл") : "Пока не построен") + "</span></span>";
      right = here ? "" : "Построить";
    } else {
      own = s.town ? big : FOLK[k].at;
      more = '<span class="offer">' + art(own) + "<span><b>" + BUILDS[own].name + "</b>Построить, и " + form(k, "он сможет", "она сможет") + " брать заказы</span></span>";
      right = "Построить";
    }
    return '<li><button data-op="town:hall:' + own + '" class="' + cls + '">' + face(k) + '<span class="who2"><span>' + head + "</span><small>" + what + '</small></span><span class="has">' + more + '</span><em>' + right + "</em>" + arrow + "</button></li>";
  }
  function page(art, tabs, doing) {
    const people = village.souls(s), order = ["smelter", "gunsmith", "carpenter", "mechanic", "farmer"], all = [...order.filter((k) => people.includes(k)), ...people.filter((k) => !order.includes(k))], none = works.BIG.filter((t) => !works.hall(s, t)).length;
    return '<section class="works"><header>' + tabs + "<span>" + (none && s.town ? "Больших зданий: " + (works.BIG.length - none) + " из " + works.BIG.length : "Довольные работают быстрее на пятую часть") + "</span></header><ul>" + all.map((k) => line(k, art, doing(k))).join("") + "</ul></section>";
  }
  // One tap leads to the station: into its window, or, when it does not stand yet, to its plan.
  function go(t, o = {}) {
    if (t === "field") return void (s.built.some((b) => b.t === "field") ? g.open("field") : g.open("craft", { tab: "build", recipe: "field" }));
    if (works.stands(s, t) || built(s, t)) return void g.open("craft", { tab: t, ...o });
    g.open("craft", { tab: madeAt(t), recipe: t });
  }

  // ---------- giving orders ----------
  // Returns what has happened, for the sound: nothing when it was refused.
  function run(op, a, b, { recipe, times, tab }) {
    markAt = -1;
    // What he touched once and then left alone is forgotten.
    if (!["drop", "quit"].includes(op)) sure = "";
    if (op === "put") {
      if (!works.order(s, recipe, single(recipe) ? 1 : Math.max(1, Math.min(times, works.MOST)))) return g.play("full"), false;
      const k = works.masterOf(works.standOf(s, recipe));
      s.count["once:order"] = 1;
      g.play("craft");
      g.tell(k, works.says("took", k, count2++));
      g.begin();
      g.hurry(k);
      return true;
    }
    if (op === "keep") {
      const on = works.kept(s, recipe);
      works.hoard(s, recipe, on ? 0 : ready(recipe, times));
      g.play(on ? "drop" : "task");
      if (!on) { s.count["once:order"] = 1; g.begin(); g.hurry(works.masterOf(works.standOf(s, recipe))); }
      return true;
    }
    if (op === "to") { g.play("click"); go(works.standOf(s, a), { recipe: a, times: +b || 1 }); return true; }
    const id = op === "drop" ? "job" + a : "mine";
    if (sure !== id) { sure = id; g.play("click"); return true; }
    sure = "";
    g.play((op === "drop" ? works.cancel(s, tab, +a) : labor.drop(s, tab)) ? "drop" : "full");
    return true;
  }

  // ---------- what the masters have done ----------
  // list: what works.work() says, every two seconds. What was made while he is out stands on the card at home. At home it can
  // be read over the station: several pieces together, so that a row of boards does not fill the picture.
  const PAUSE = 6;
  let pile = {}, shown = {};
  function done(list) {
    if (s.zone) return void (pile = {});
    for (const { t, k, n, out } of list) if (!out) (pile[t] ??= {})[k] = (pile[t][k] || 0) + n;
    // What somebody has brought is read where he puts it down, and when there is no room for any of it, that.
    const come = list.filter((q) => q.out), put = come.filter((q) => q.n);
    (put.length ? put : come.slice(0, 1)).forEach(({ who, k, n }, i) => { const o = g.where?.(who); if (o) g.float({ x: o.x, z: o.z + i * 0.6 }, n ? "+" + n + " " + ITEMS[k].name : "Склад полон", n ? k : ""); });
    for (const [t, made] of Object.entries(pile)) {
      if (s.time - (shown[t] ?? -PAUSE) < PAUSE && !list.some((q) => q.t === t && q.all)) continue;
      const o = g.station(t);
      if (o) Object.entries(made).forEach(([k, n], i) => g.float({ x: o.x, z: o.z + i * 0.6 }, "+" + n + " " + ITEMS[k].name));
      shown[t] = s.time;
      delete pile[t];
    }
    for (const q of list) if (q.all && !g.tell(q.who, works.says("done", q.who, count2++))) g.say(FOLK[q.who].name + ": готово, " + low(ITEMS[q.k].name) + (q.sum > 1 ? ", " + q.sum : ""));
    // Whoever has to stop says what he needs, once each time, as soon as the hero is near enough to hear it.
    for (const k of Object.keys(s.orders || {})) { const { stuck } = works.stateOf(s, k), now = stuck ? Object.keys(stuck).join() : ""; if (!now) was[k] = ""; else if ((was[k] || "") !== now && g.tell(k, works.says("lack", k, count2, stuck))) { was[k] = now; count2++; } }
    begins();
  }
  // From now on somebody works by himself, or goes out by himself: he says so once, as soon as the hero is near enough. One after the other.
  // wish: this one has just said it. As soon as he has nothing to do he says once as well what he needs.
  let spoke = -1e9, wish = "";
  function begins() {
    if (Math.abs(s.time - spoke) < 9) return;
    const k = village.souls(s).find((w) => news(s, w) && (g.sees?.(w) ?? true) && g.tell(w, news(s, w)));
    if (k) { said(s, k); spoke = s.time; g.play("task"); return void (wish = k); }
    if (!wish || !works.stateOf(s, wish).free || works.hands(s, wish)) return;
    const { why, k: what } = works.waits(s, wish);
    if (why !== "lack" || g.tell(wish, sumOf(s.chest, what) ? works.spares(what) : works.says("lack", wish, 0, { [what]: 1 }))) wish = "";
  }
  // For the card at home: { who, things: [thing, how many], more: in words, lack: [thing, how many] }.
  const told = () => works.harvest(s).map(([k, made, stuck, full]) => ({ who: FOLK[k].name, things: made, more: full ? "склад полон" : stuck.length ? "не хватает" : "", lack: full ? [] : stuck }));
  return { view, rows, plan, page, go, run, done, told, badge, sum, live, alive, top, calm() { sure = ""; }, sign, label: (t) => works.label(s, t) };
}
