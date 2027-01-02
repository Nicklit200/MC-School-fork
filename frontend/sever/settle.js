// The settlement on the screen: the small plate in the corner at home, the window "Посёлок" behind it, and the window of the
// common pot. What counts and what is said comes from village.js, how it looks is in settle.css.
import { FOLK, ITEMS } from "./data.js";
import { built } from "./inventory.js";
import { form, nameOf } from "./people.js";
import { gone } from "./forage.js";
import { glyph } from "./icons.js";
import { LID, lick } from "./pot.js";
import { play } from "./sound.js";
import * as village from "./village.js";
import * as works from "./works.js";

// Signs of its own: a bowl, three faces, two small arrows, an open lock.
const ROUND = "M12 1.500a10.500 10.500 0 1 1 0 21 10.500 10.500 0 0 1 0-21ZM8.300 7.300a1.700 1.700 0 1 0 0 3.400 1.700 1.700 0 0 0 0-3.400ZM15.700 7.300a1.700 1.700 0 1 0 0 3.400 1.700 1.700 0 0 0 0-3.400Z";
const SIGNS = {
  bowl: "M2 11.500h20c0 3.900-2.300 7-5.700 8.400V21.500H7.700v-1.600C4.300 18.500 2 15.400 2 11.500ZM7.600 2.500h1.900c-1.100 1.500 1.300 3 0 6.500H7.600c1.300-3.500-1.100-5 0-6.500ZM11.500 2.500h1.900c-1.100 1.500 1.300 3 0 6.500h-1.900c1.300-3.500-1.100-5 0-6.500ZM15.400 2.500h1.900c-1.100 1.500 1.300 3 0 6.500h-1.900c1.300-3.500-1.100-5 0-6.500Z",
  glad: ROUND + "M6 13.200h12a6 6 0 0 1-12 0Z",
  calm: ROUND + "M7.500 15h9v2h-9Z",
  sad: ROUND + "M7 18.300a5.200 5.200 0 0 1 10 0h-2.200a3.200 3.200 0 0 0-5.600 0Z",
  less: "M12 19 4.500 7h15Z", more: "M12 5 4.500 17h15Z",
  open: "M7 10V8a5 5 0 0 1 9.700-1.700l-2.300.900A2.500 2.500 0 0 0 9.500 8v2H19v11H5V10Z",
};
export const sign = (k, cls = "") => '<svg class="' + cls + '" viewBox="0 0 24 24" fill="currentColor" fill-rule="evenodd" aria-hidden="true"><path d="' + SIGNS[k] + '"/></svg>';
const face = (m) => sign(village.faceOf(m), "face " + village.faceOf(m));
const signed = (n) => (n < 0 ? "−" + -n : "+" + n), low = (t) => t[0].toLowerCase() + t.slice(1);
const heads = (n) => ({ 1: "одного", 2: "двоих", 3: "троих", 4: "четверых", 5: "пятерых", 6: "шестерых", 7: "семерых" }[n] || n + " человек");

// What he is doing right now, in a few words. p: how life.js has him, nothing when he cannot be seen from here.
export function doing(s, k, p, nameOf = (q) => FOLK[q]?.name) {
  // Who is out is out, and as long as he is still seen in the yard it says what he is about.
  if (works.outOf(s, k) && !p?.trip) return gone(k);
  if (village.idle(s)) return "Не работает, сидит у костра";
  if (!p) return village.housed(s, k) ? form(k, "Занят", "Занята") + " своими делами" : "Живёт пока у костра";
  if (p.inside) return "Дома, за закрытой дверью";
  const { at } = p;
  if (!at || at.id === "wait") return "Гуляет по двору";
  if (at.tells) return at.tells;
  if (at.id === "table") return "Ест за общим столом";
  if (at.id === "meal") return "Ест у костра";
  if (at.id === "company") return "Сидит рядом с вами";
  if (at.id === "chat") { const who = p.pal?.k || at.pal?.k; return who ? "Болтает: " + nameOf(who) : "Болтает с соседом"; }
  // He has an order, or in a big building nothing to do yet, and tidies up.
  const seat = at.id === "work" && works.busyAt(s, k), job = seat && works.hands(s, k);
  if (job) return works.doing(seat, job.k);
  const t = built(s, FOLK[k].at)?.t || FOLK[k].at;
  return { work: works.isHall(t) ? works.TIDY[t] : "Работает: " + low({ bench: "Верстак", saw: "столярный стол", furnace: "плавильная печь", gunbench: "оружейный верстак", garage: "гараж", field: "грядки", smeltery: "плавильня", smithy: "кузница", sawmill: "лесопилка" }[t] || "у станка"), fire: "Греется у костра", well: "Пьёт у колодца", door: "Стоит у своей двери", hide: "Прячется" }[at.id] || "Гуляет по двору";
}

// g: what the game lends it. people(): how life.js has them, tell(words): somebody near says it over his head, table(hot): it is
// time to eat, open(id, o): opens a window.
export function createSettle(g) {
  const { s } = g, plate = document.getElementById("settle");
  let shown = "", asked = -1e9, tone = null, fresh = 0, begun = false;
  const set = (html, cls) => { if (shown === html + cls) return; shown = html + cls; plate.innerHTML = html; plate.className = cls; };
  plate.onclick = () => g.open("village");
  // With the thumb on the joystick a second finger counts at once, like at all the other buttons.
  plate.addEventListener("pointerdown", (e) => { if (e.isPrimary || e.pointerType === "mouse") return; e.preventDefault(); plate.click(); });

  // Only at home, and only as long as somebody lives there.
  // work: a small sign when something is missing for one of the masters.
  const MARK = { short: "Мастеру чего-то не хватает" };
  function hud() {
    const st = s.zone ? null : village.status(s), work = st ? g.works?.sign() || "" : "";
    plate.hidden = !st;
    if (!st) return;
    plate.setAttribute("aria-label", "Посёлок: людей " + st.heads + ", еды " + st.food + ", " + village.lasting(st) + (work ? ". " + MARK[work] : ""));
    set('<span class="n">' + glyph("people") + st.heads + '</span><span class="food">' + sign("bowl") + st.food + "</span><small>" + village.lasting(st) + '</small><span class="day ' + (st.balance < 0 ? "less" : "more") + '">' + sign(st.balance < 0 ? "less" : "more") + signed(st.balance) + "</span>" + face(st.mood) + (work ? '<u class="' + work + '">' + glyph("craft") + "</u>" : ""), [st.tone, fresh > 0 ? "glow" : ""].filter(Boolean).join(" "));
  }

  // ---------- what happens at home ----------
  // Every two seconds. First they eat, then somebody may have a word to say about it.
  function tick() {
    const e = village.live(s);
    if (!e) return null;
    fresh -= 2;
    // From the beds and the hens something lies on the shelves now, and she was not seen bringing it.
    if (Object.keys(e.grown).length) g.changed();
    // Said once, also in a game that is older than the settlement. It counts only when somebody has really said it: he may be
    // far away from all of them, or close the game before.
    const first = !s.count["once:food"];
    if (first && !g.waits()) {
      if (!begun) fresh = 24;
      begun = true;
      g.tell((k) => village.word("eats", k), 600, () => (s.count["once:food"] = 1));
    }
    if (e.meals) {
      if (e.fed) g.table(e.hot);
      if (e.hot) g.tell((k) => village.word(e.hot, k), 40);
      else if (e.full) g.tell((k) => village.word("back", k), 40);
      g.changed();
    }
    const st = village.status(s);
    const low = st.tone === "low" && tone !== "low", wait = s.time - asked, due = !first && !g.waits() && (st.idle ? wait > 70 : low && wait > 240);
    // It counts only when it has been said. As long as nobody is near they try it again, and never with old news.
    if (due) g.tell((k) => { const t = village.status(s); return t?.idle ? village.word("hungry", k) : t?.tone === "low" ? village.word("low", k) : ""; }, 40, () => { asked = s.time; tone = village.status(s)?.tone; });
    // That there is little left waits until the first word has been read.
    if (!low && !first) tone = st.tone;
    return e;
  }
  // He has just come home, and what he brought lies on the shelves. For the card that tells what was going on meanwhile.
  function home() {
    const e = village.live(s);
    tone = null;
    return [Object.keys(e?.grown || {}).length ? { who: "Урожай", things: Object.entries(e.grown) } : null, e && village.report(s, e)];
  }
  // Something is cooking: they come at once.
  function serve(id) {
    if (!village.cook(s, id)) return play("full");
    const e = village.dine(s);
    play("fire");
    g.table(e?.hot || id);
    g.tell((k) => village.word(e?.hot || id, k), 40);
    g.changed();
  }

  // ---------- the window "Посёлок" ----------
  // Two pages: who lives here and what they eat, and what they work at.
  let page = "folk";
  const tabs = () => '<nav class="tabs">' + [["folk", "people", "Жители"], ["work", "craft", "Работа"]].map(([id, pic, name]) => '<button data-op="town:page:' + id + '"' + (page === id ? ' class="on"' : "") + ' aria-pressed="' + (page === id) + '">' + glyph(pic) + name + (id === "work" && g.works.sign() ? '<u class="' + g.works.sign() + '"></u>' : "") + "</button>").join("") + "</nav>";
  const MOODS = { glad: "Все довольны: подарки вдвое чаще, насос и шахта работают быстрее.", calm: "Спокойно. Станут довольнее, и подарков будет вдвое больше.", sad: "Недовольны: подарков пока не будет." };
  function row(k) {
    const m = village.moodOf(s, k), wish = village.wish(s, k);
    return '<li class="' + village.faceOf(m) + '"><i class="pic" style="background-image:url(' + g.views.face(k) + ')"></i><div><p><b>' + FOLK[k].name + "</b>, " + FOLK[k].job + "<span>" + face(m) + m + '</span></p><i class="line"><i style="width:' + m + '%"></i></i><p class="now">' + doing(s, k, g.people().find((p) => p.k === k)) + "<em>" + wish + "</em></p></div></li>";
  }
  function view({ art, btn }) {
    const st = village.status(s);
    if (!st) return '<section class="plan narrow"><h1>Посёлок</h1><p>Здесь пока никто не живёт.</p></section>';
    if (g.works && page === "work") return g.works.page(art, tabs(), (k) => doing(s, k, g.people().find((p) => p.k === k)));
    const people = village.souls(s), guests = Object.keys(s.folk).filter((k) => FOLK[k] && !people.includes(k)), mood = st.idle ? "Голодные: никто не работает. Накормите их, и всё пойдёт как раньше." : st.tone === "none" ? "Есть нечего. Без еды они скоро перестанут работать." : MOODS[village.faceOf(st.mood)];
    const left = '<section class="folks"><header>' + (g.works ? tabs() : glyph("people") + "<h2>Посёлок</h2>") + "<span>Людей: " + st.heads + "</span></header><ul>" + people.map(row).join("") + guests.map((k) => '<li class="guest"><i class="pic">' + glyph("people") + "</i><div><p><b>" + nameOf(s, k) + "</b></p><p>Ждёт, где " + form(k, "ему", "ей") + " спать</p></div></li>").join("") + '</ul><p class="note ' + village.faceOf(st.mood) + '">' + face(st.mood) + mood + "</p></section>";
    const made = village.madeOf(s), tile = (n, text, cls = "") => '<li class="' + cls + '"><b>' + n + "</b>" + text + "</li>", food = village.larder(s);
    const cell = ({ k, n, free }) => { const his = village.spared(k); return '<button data-op="town:lock:' + k + '" class="cell' + (free ? "" : his ? " his" : " locked2") + '" aria-label="' + ITEMS[k].name + ", " + n + (his ? ", только для вас" : free ? ", берут" : ", не трогают") + '" aria-pressed="' + !free + '"' + (his ? " disabled" : "") + ">" + art(k) + "<b>" + n + "</b><u>" + (free ? "" : glyph("lock")) + "</u></button>"; };
    const right = '<section class="larder"><header>' + sign("bowl") + '<h2>Еда</h2><span class="' + st.tone + '">' + (st.tone === "none" ? "Есть нечего" : st.days === Infinity ? "Всегда хватит" : st.days < 1 ? "Хватит меньше чем на день" : "Хватит " + village.lasting(st)) + "</span></header>" +
      '<ul class="tiles3">' + tile(st.food, "на складе", st.tone) + tile(st.day, "едят за день, " + village.DAY / 60 + " минут") + tile(st.made, "делают сами") + "</ul>" +
      // Who makes how much of it.
      (made.length ? '<p class="makes">' + made.map((p) => '<i aria-label="' + p.name + (p.n > 1 ? ", грядок: " + p.n : "") + ": " + p.units + '">' + art(p.what) + "<b>" + signed(p.units) + "</b></i>").join("") + "</p>" : "") +
      (food.length ? '<div class="cells strip">' + food.map(cell).join("") + '</div><p class="note tip2">' + glyph("lock") + "Коснитесь еды, чтобы её не брали.</p>" : '<p class="note none">На складе нет никакой еды.</p>') +
      '<h3>Что их порадует</h3><ol class="wants">' + village.advice(s).map(([id, what, how, go]) => "<li>" + (go ? '<button data-op="town:go:' + go + '">' : "<div>") + "<span><b>" + what + "</b>" + how + "</span>" + (go ? glyph("next") + "</button>" : "</div>") + "</li>").join("") + "</ol></section>";
    return left + right;
  }

  // ---------- the window of the pot ----------
  function pot({ art, btn }) {
    const v = s.village, n = village.souls(s).length;
    if (!v || !n) return '<section class="plan narrow"><h1>Общий котёл</h1><p>Котёл готов, а кормить пока некого. Когда у вас кто-нибудь поселится, здесь будет еда для всех.</p></section>';
    const full = !village.roomy(s), what = v.pot.length ? village.DISHES[v.pot[0][0]].name : "", bowls = Array.from({ length: village.HOLDS }, (_, i) => sign("bowl", i < v.pot.length ? "on" : "")).join("");
    const card = ([id, d]) => {
      const { list, lack } = village.recipe(s, id), auto = village.daily(s) === id;
      return '<article class="' + (lack ? "short" : "") + (auto ? " auto" : "") + '"><h3>' + d.name + "</h3><small>" + d.note + '</small><div class="in">' + (lack ? '<p class="bad">Не хватает ' + lack + "</p>" : list.map(([k, m]) => "<i>" + art(k) + "<b>" + m + "</b></i>").join("")) + '</div><p class="gain">' + face(75).repeat(d.good - 2) + { soup: "Быстро приедается", dinner: "Долго не приедается", feast: "Праздник" }[id] + "</p><footer>" + btn("town:cook:" + id, "Сварить", "gold wide", !!lack || full || !!s.wave) + "</footer>" + btn("town:auto:" + id, "<u></u>Каждый день", "switch" + (auto ? " on" : "")) + "</article>";
    };
    return '<section class="kettle"><header>' + glyph("fire") + '<h2>Общий котёл</h2><span class="fill">' + (v.pot.length ? what + ", ещё на " + v.pot.length + (v.pot.length > 1 && v.pot.length < 5 ? " раза" : " раз") : "В котле пусто") + "</span><i>" + bowls + '</i></header><div class="dishes">' + Object.entries(village.DISHES).map(card).join("") + '</div><p class="note">' + (s.wave ? "Сначала отбейте атаку." : full ? "Котёл полон: этого хватит на два дня." : "Варят на " + heads(n) + " на целый день, продукты берут со склада." + (!village.daily(s) ? "" : village.recipe(s, village.daily(s), village.TIMES, village.unasked(s)).lack && village.daily(s) !== "soup" ? " Завтра котёл сварит что-нибудь попроще." : " Завтра котёл сварит сам.")) + "</p></section>";
  }
  // A tap in one of the two windows.
  function run(op, a, b) {
    if (op === "page") page = a === "work" ? "work" : "folk";
    else if (op === "hall") return void g.works.go(a);
    else if (op === "lock") { const { lock } = s.village; if (lock[a]) delete lock[a]; else lock[a] = 1; }
    else if (op === "cook") serve(a);
    else if (op === "auto") village.choose(s, a);
    else if (op === "go") return void (a === "craft" ? g.open("craft", { tab: "bench", recipe: b }) : g.open(a, b));
    return true;
  }
  // The pot itself, in every picture: its fire, the steam over it, and whether there is something in it.
  let steam = 0;
  function simmer(o, clock, dt) {
    const hot = s.village?.pot.length ? 1 : 0;
    if ((o.fill || 0) !== hot) { o.fill = hot; g.restyle(o); }
    lick(o.g, clock, hot);
    if (!hot || (steam -= dt) > 0 || Math.hypot(o.x - s.x, o.z - s.z) > 15) return;
    steam = 0.36;
    const c = Math.cos(o.rot || 0), n = Math.sin(o.rot || 0), [x, y, z] = LID;
    g.puff(o.x + x * c + z * n + (Math.random() - 0.5) * 0.3, y + 0.12, o.z + z * c - x * n + (Math.random() - 0.5) * 0.3, 0xf0f2ec, 1, 1.9);
  }
  // Beside the button with the hand.
  const said = () => (!village.status(s) ? "Общий котёл" : s.village.pot.length ? "Общий котёл: " + village.DISHES[s.village.pot[0][0]].name.toLowerCase() : "Общий котёл: сварить на всех");
  return { hud, tick, home, view, pot, run, said, simmer };
}
