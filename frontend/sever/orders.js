// Orders on the screen: the window of a big building with its row of orders and two ways to get a thing, at once by his own
// hands or ordered, and the page "Работа" in the window "Посёлок": who has what to do, for how long, and what is missing.
// What an order costs and how the masters work comes from works.js, how it looks is in orders.css.
import { BUILDS, FOLK, ITEMS, RECIPES } from "./data.js";
import { built, count, replaced, sumOf } from "./inventory.js";
import { glyph } from "./icons.js";
import { form, lives } from "./people.js";
import { most } from "./stock.js";
import * as village from "./village.js";
import * as works from "./works.js";

const low = (t) => t[0].toLowerCase() + t.slice(1), pieces = (k, n) => n * (RECIPES[k].n || 1);
const arrow = glyph("next");
// A thing of which nobody needs more than one is ordered one by one.
const single = (k) => !!ITEMS[k].one || ITEMS[k].slot === "gun" || (ITEMS[k].max || 1) < 2;
// The cards of a building in groups, where it makes many things.
const GROUPS = { smithy: [["Только на заказ", (k) => RECIPES[k]?.order], ["Оружие", (k) => ["weapon", "gun"].includes(ITEMS[k]?.slot) || k === "powder"], ["Броня и вещи", (k) => !!ITEMS[k]], ["Для двора", (k) => !!BUILDS[k]]] };
// The first two of what is missing, and how many more there are.
const few = (lack) => { const all = Object.entries(lack), more = all.length - 2; return works.list(Object.fromEntries(all.slice(0, 2))) + (more > 0 ? " и ещё " + more : ""); };
export const LOGO = { barn: "shelf", smeltery: "fire", smithy: "craft", sawmill: "logs" };

// g: what the game lends it. tell(k, text): this one says it over his head when the hero stands near, hurry(k): he goes to work
// now, open(id, o): a window, float(at, text): over a place in the yard.
export function createOrders(g) {
  const { s } = g;
  // sure: the order he has touched once, the second touch takes it back.
  let sure = -1, count2 = 0, mark = "", markAt = -1;
  const was = {};
  // For the plate, that asks many times a second: looked up once a second, and at once after something was ordered.
  const sign = () => { if (markAt < 0 || Math.abs(s.time - markAt) > 1) { markAt = s.time; mark = works.alarm(s); } return mark; };

  // ---------- the row of orders ----------
  const share = (job) => (100 * (job.done + (job.now ? job.now.t / job.now.all : 0))) / job.n;
  function slot(t, q, i, art) {
    const job = q.jobs[i];
    if (!job) return '<i class="job none">' + (i === q.jobs.length ? glyph("plus") : "") + "</i>";
    const lack = q.lacks[i], text = sure === i ? "<b>Отменить?</b>" : "<b>" + pieces(job.k, job.done) + " / " + pieces(job.k, job.n) + "</b><small>" + (lack ? "ждёт" : works.span(works.rest(s, t, job))) + "</small>";
    return '<button data-op="order:drop:' + i + '" class="job' + (job === q.at ? " now" : "") + (lack ? " lack" : "") + (sure === i ? " sure" : "") + '" aria-label="' + ITEMS[job.k].name + ", готово " + pieces(job.k, job.done) + " из " + pieces(job.k, job.n) + '">' + art(job.k) + "<span>" + text + '</span><i class="line"><i style="width:' + share(job).toFixed(1) + '%"></i></i></button>';
  }
  const state = (t, q) => { const k = works.masterOf(t); return q.off ? "Голодный, не работает" : q.full ? "Склад полон, готовое ждёт" : q.stuck ? "Не хватает: " + works.list(q.stuck) : q.jobs.length ? "Ещё " + works.span(q.sum) : form(k, "Свободен", "Свободна"); };
  function row(t, art) {
    const q = works.stateOf(s, t), k = works.masterOf(t);
    return '<div class="queue' + (q.stuck || q.full || q.off ? " short" : "") + '"><i class="pic" style="background-image:url(' + g.views.face(k) + ')"></i><p><b>' + FOLK[k].name + "</b>" + state(t, q) + '</p><div class="jobs">' + [0, 1, 2].map((i) => slot(t, q, i, art)).join("") + "</div></div>";
  }

  // ---------- the window of a building ----------
  // recipe, times: what he has chosen and how many. tools: what panel.js lends.
  function view(t, recipe, times, { art, btn, facts, have, answer, able, num, source }) {
    const q = works.stateOf(s, t), all = [...works.makes(t), ...Object.keys(BUILDS).filter((k) => t === "smithy" && BUILDS[k].at === "bench" && !replaced(s, k))];
    const card = (k) => { const r = RECIPES[k], n = able(k, r || BUILDS[k]), can = r?.order ? works.able(s, k) && !Object.keys(works.plan(s, k, 1).lack).length : n, open = r ? works.able(s, k) : true; return '<button data-op="recipe:' + k + '" class="card' + (k === recipe ? " on" : "") + (can ? " ready" : "") + (r?.order ? " only" : "") + '">' + art(k) + "<span>" + (BUILDS[k] || ITEMS[k]).name + "</span>" + (n ? "<em>" + (r && (ITEMS[k].max || 1) > 1 ? n : glyph("check")) + "</em>" : "") + (open ? "" : "<u>" + glyph("lock") + "</u>") + "</button>"; };
    const next = t === "smithy" && works.hall(s, t) && !works.hall(s, t).grade ? '<button data-op="recipe:up" class="card up' + (recipe === "up" ? " on" : "") + '">' + art(t) + "<span>Улучшить кузницу</span></button>" : "";
    // Where there is much to choose from the cards lie in groups, those that have to be ordered first.
    const rest = new Set(all), groups = !GROUPS[t] ? next + all.map(card).join("") : GROUPS[t].map(([name, fits], i) => { const list = [...rest].filter(fits); for (const k of list) rest.delete(k); return list.length ? "<h3>" + name + "</h3>" + (i ? "" : next) + list.map(card).join("") : ""; }).join("");
    const left = '<section class="recipes hall"><header>' + glyph(LOGO[t]) + "<h2>" + BUILDS[t].name + "</h2><span>" + (q.jobs.length ? "Заказов: " + q.jobs.length + " из " + works.ROW : "Заказов нет") + "</span></header>" + row(t, art) + '<div class="list">' + groups + "</div></section>";
    return { left, all, plan: () => plan(t, recipe, times, { art, btn, facts, have, answer, num, source }) };
  }
  // One thing: what it takes at once and as an order, how many, and the two buttons.
  function plan(t, k, times, { art, btn, facts, have, answer, num, source }) {
    const r = RECIPES[k], it = ITEMS[k], one = single(k), top = r.order ? 0 : most(s, k), most2 = Math.max(works.MOST, top), n = one ? 1 : Math.max(1, Math.min(times, most2)), m = Math.min(n, works.MOST), p = works.plan(s, k, m), no = works.refuses(s, k, m), lack = Object.keys(p.lack).length, cheap = works.price(k, m), hand = !r.order && works.able(s, k);
    const line = (i) => {
      // Out of the store for an order, out of everything he has for his own hands.
      const own = count({ ...s, zone: 0 }, i), once = r.cost[i] * n, less = cheap[i], lies = sumOf(s.chest, i) + sumOf(s.closet, i), self = lies < less && works.placeOf(i) === t && !lack, short = r.order ? lies < less && !self : own < once;
      return '<div class="' + (short ? "short" : "") + '">' + art(i) + "<span>" + ITEMS[i].name + (short && source(i) ? "<small>" + source(i) + "</small>" : "") + "</span><b>" + own + "</b>" + (r.order ? "" : '<b class="' + (own < once ? "no" : "") + '">' + once + "</b>") + '<b class="' + (self ? "does" : lies < less ? "no" : "") + '">' + less + "</b></div>";
    };
    const order = Object.keys(r.cost).sort((a, b) => (count(s, a) >= r.cost[a] * n) - (count(s, b) >= r.cost[b] * n));
    const mats = '<div class="mats duo' + (r.order ? " mono" : "") + '"><div class="head"><span>Со склада</span><b>есть</b>' + (r.order ? "" : "<b>сразу</b>") + "<b>заказ</b></div>" + order.map(line).join("") + "</div>";
    const word = no ? '<p class="warn">' + no + ".</p>" : lack ? '<p class="wait">Не хватает: ' + few(p.lack) + ". Начнёт, как привезёте.</p>" : "";
    const dial = one ? "" : '<div class="dial five">' + btn("times:" + (n - 1), glyph("minus"), "step", n < 2) + "<b>" + pieces(k, n) + "</b>" + btn("times:" + (n + 1), glyph("plus"), "step", n >= most2) + btn("times:10", pieces(k, 10) + "", "", n === 10) + (top > 1 ? btn("times:" + top, "Всё", "", n === top) : "") + "</div>";
    const cut = Object.keys(r.cost).some((i) => cheap[i] < r.cost[i] * n), many = (v) => (pieces(k, v) > 1 ? ", " + pieces(k, v) : "");
    return '<section class="plan make hall"><div class="blue">' + art(k) + "<h2>" + it.name + "</h2><small>" + (answer(k) || [r.n > 1 && num(r.n, "штука", "штуки", "штук") + " за раз", facts(k)].filter(Boolean).join(", ")) + "</small>" + have(k) + "</div><p>" + it.note + "</p>" + mats + word + dial + "<footer>" +
      (hand ? btn("make", "Сделать" + many(Math.min(n, Math.max(1, top))), "teal", !top) : "") + btn("order:put", "<span>Заказать" + many(m) + "<small>" + works.span(p.sec) + (cut ? ", дешевле" : "") + "</small></span>", "gold wide", !!no || !!s.wave) + "</footer></section>";
  }

  // ---------- the page about the work ----------
  // Where he leads who has no big building of his own.
  const WHERE = { mechanic: ["garage", "Гараж"], farmer: ["field", "Грядки"] };
  function line(k, art, doing) {
    const t = works.hallOf(k), b = t && works.hall(s, t), q = b ? works.stateOf(s, t) : null, [own, name] = WHERE[k] || [t, t && BUILDS[t].name], face = '<i class="pic" style="background-image:url(' + g.views.face(k) + ')"></i>', head = "<b>" + FOLK[k].name + "</b>, " + FOLK[k].job;
    const what = q?.at && !q.off ? works.doing(t, q.at.k) + ", ещё " + works.span((q.at.now.all - q.at.now.t) / (works.speedOf(s, k) || 1)) : doing;
    let more, cls = "", right;
    if (t && !b) { more = '<span class="offer">' + art(t) + "<span><b>" + BUILDS[t].name + "</b>" + (s.town ? "Построить, и " + form(k, "он сможет", "она сможет") + " брать заказы" : "") + "</span></span>"; right = "Построить"; }
    else if (q) {
      cls = q.off || q.stuck || q.full ? "short" : q.free ? "free" : "busy";
      more = q.free ? '<span class="offer none">' + glyph("plus") + "<span><b>Заказов нет</b>" + form(k, "Свободен, ждёт дела", "Свободна, ждёт дела") + "</span></span>" : [0, 1, 2].map((i) => { const job = q.jobs[i], lack = q.lacks[i]; return job ? '<i class="job' + (job === q.at ? " now" : "") + (lack ? " lack" : "") + '">' + art(job.k) + "<span><b>" + pieces(job.k, job.done) + " / " + pieces(job.k, job.n) + "</b>" + (lack ? '<small class="miss">' + Object.entries(lack).slice(0, 2).map(([i, n]) => art(i) + n).join("") + "</small>" : "<small>" + works.span(works.rest(s, t, job)) + "</small>") + '</span><i class="line"><i style="width:' + share(job).toFixed(1) + '%"></i></i></i>' : ""; }).join("");
      right = q.off ? "Голод" : q.full ? "Склад полон" : q.stuck ? "Не хватает" : q.sum ? works.span(q.sum) : "";
    } else {
      const made = own === "field" ? village.madeOf(s).reduce((a, p) => a + p.units, 0) : 0, here = own === "field" ? s.built.some((v) => v.t === "field" || v.t === "coop") : !!built(s, own);
      more = '<span class="offer">' + art(own === "field" ? "potato" : "garage") + "<span><b>" + name + "</b>" + (own === "field" ? (here ? "+" + made + " еды в день" : "Пока нет ни одной") : here ? (built(s, "moto") ? "Мотоцикл на ходу" : "Собирает мотоцикл") : "Пока не построен") + "</span></span>";
      right = here ? "" : "Построить";
    }
    return '<li><button data-op="town:hall:' + own + '" class="' + cls + '">' + face + '<span class="who2"><span>' + head + "</span><small>" + what + '</small></span><span class="has">' + more + '</span><em>' + right + "</em>" + arrow + "</button></li>";
  }
  function page(art, tabs, doing) {
    const people = village.souls(s), order = ["smelter", "gunsmith", "carpenter", "mechanic", "farmer"], all = [...order.filter((k) => people.includes(k)), ...people.filter((k) => !order.includes(k))], none = works.BIG.filter((t) => !works.hall(s, t)).length;
    return '<section class="works"><header>' + tabs + "<span>" + (none ? "Больших зданий: " + (works.BIG.length - none) + " из " + works.BIG.length : "Довольные работают быстрее на пятую часть") + "</span></header><ul>" + all.map((k) => line(k, art, doing(k))).join("") + "</ul></section>";
  }
  // One tap leads to the building: into its window, or, when it does not stand yet, to its plan.
  function go(t) {
    if (t === "field") return void (s.built.some((b) => b.t === "field") ? g.open("field") : g.open("craft", { tab: "build", recipe: "field" }));
    if (built(s, t)) return void g.open("craft", { tab: t });
    g.open("craft", { tab: "build", recipe: t });
  }

  // ---------- giving orders ----------
  // Returns what has happened, for the sound: nothing when it was refused.
  function run(op, a, { recipe, times, tab }) {
    markAt = -1;
    if (op === "put") {
      sure = -1;
      if (!works.order(s, recipe, single(recipe) ? 1 : Math.max(1, Math.min(times, works.MOST)))) return g.play("full"), false;
      const k = works.masterOf(works.placeOf(recipe));
      s.count["once:order"] = 1;
      g.play("craft");
      g.tell(k, works.says("took", k, count2++));
      g.hurry(k);
      return true;
    }
    if (op === "drop") {
      if (sure !== +a) { sure = +a; g.play("click"); return true; }
      sure = -1;
      g.play(works.cancel(s, tab, +a) ? "drop" : "full");
      return true;
    }
    return false;
  }

  // ---------- what the masters have done ----------
  // list: what works.work() says, every two seconds. What was made while he is out stands on the card at home. At home it can
  // be read over the building: several pieces together, so that a row of boards does not fill the picture.
  const PAUSE = 6;
  let pile = {}, shown = {};
  function done(list) {
    if (s.zone) return void (pile = {});
    for (const { t, k, n } of list) (pile[t] ??= {})[k] = (pile[t][k] || 0) + n;
    for (const [t, made] of Object.entries(pile)) {
      if (s.time - (shown[t] ?? -PAUSE) < PAUSE && !list.some((q) => q.t === t && q.all)) continue;
      const o = g.world.objects.find((v) => v.t === t && v.built);
      if (o) Object.entries(made).forEach(([k, n], i) => g.float({ x: o.x, z: o.z + i * 0.6 }, "+" + n + " " + ITEMS[k].name));
      shown[t] = s.time;
      delete pile[t];
    }
    for (const q of list) if (q.all) {
      const k = works.masterOf(q.t);
      if (!g.tell(k, works.says("done", k, count2++))) g.say(FOLK[k].name + ": готово, " + low(ITEMS[q.k].name) + (q.sum > 1 ? ", " + q.sum : ""));
    }
    // Whoever has to stop says why, once each time.
    for (const b of works.halls(s)) { const { stuck } = works.stateOf(s, b.t), k = works.masterOf(b.t), now = stuck ? Object.keys(stuck).join() : ""; if (now && was[b.t] !== now && was[b.t] !== undefined) g.tell(k, works.says("lack", k, count2++)); was[b.t] = now; }
  }
  // For the card at home: [who, what in words].
  function told() {
    return works.harvest(s).map(([k, made, stuck, full]) => [FOLK[k].name, [made.length && made.map(([i, n]) => low(ITEMS[i].name) + (n > 1 ? ", " + n : "")).join("; "), full ? "склад полон, готовое ждёт" : stuck.length && (made.length ? "дальше не хватает: " : "не хватает: ") + stuck.map(([i, n]) => low(ITEMS[i].name) + ", " + n).join("; ")].filter(Boolean).join(". ")]);
  }
  return { view, page, go, run, done, told, calm() { sure = -1; }, sign, label: (t) => works.label(s, t), lives: (k) => lives(s, k) };
}
