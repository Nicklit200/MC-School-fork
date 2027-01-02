// What he sees of the copy on the server, see cloud.js: the question on the start page when another phone has gone on, the part «Сохранение»
// in the settings with the code for another phone, and the card with a game that was found. Names come from other phones: they are only
// ever written as text.
import { LINES } from "./cloud.js";
import { enter, takers } from "./keypad.js";
import { OPEN } from "./saves.js";

const two = (n) => String(n).padStart(2, "0"), MONTHS = ["января", "февраля", "марта", "апреля", "мая", "июня", "июля", "августа", "сентября", "октября", "ноября", "декабря"];
const plural = (n, one, few, many) => n + " " + (n % 10 === 1 && n % 100 !== 11 ? one : n % 10 > 1 && n % 10 < 5 && (n % 100 < 10 || n % 100 > 20) ? few : many);
// When somebody played there, by the clock of this phone. Nothing when nobody knows.
export function when(at, now = Date.now()) {
  if (!at) return "";
  const d = new Date(at), day = (t) => new Date(t).setHours(0, 0, 0, 0), days = Math.round((day(now) - day(at)) / 864e5), hour = " " + two(d.getHours()) + ":" + two(d.getMinutes());
  return days < 1 ? "сегодня" + hour : days === 1 ? "вчера" + hour : d.getDate() + " " + MONTHS[d.getMonth()];
}
// How long ago that was.
export function ago(at, now = Date.now()) {
  const m = Math.floor((now - at) / 60000), h = Math.floor(m / 60);
  return m < 1 ? "только что" : m < 60 ? plural(m, "минуту", "минуты", "минут") + " назад" : h < 12 ? plural(h, "час", "часа", "часов") + " назад" : when(at, now);
}
export const groups = (code) => code.match(/.{3}/g) || [];
const safe = (t) => String(t).replace(/[&<>"']/g, (c) => "&#" + c.charCodeAt(0) + ";");
// «Выживший, ур. 9, вчера 21:14»
export const told = (i, now) => [i.name, "ур. " + i.level, when(i.at, now)].filter(Boolean).join(", ");
const el = (tag, cls, text, ...inside) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; e.append(...inside); return e; };
const press = (f) => { const b = el("button"); b.type = "button"; b.onclick = f; return b; };

// On the start page, before the game is loaded: cards with games, and under them what he can do. buttons: [words, what, golden]. what() may
// answer with a line: then it has not worked, he reads that and may choose again. Gives the number of the button that did.
// tap: what a tap on this page does besides.
function choice({ boot, title, cards, buttons, tap = () => {} }) {
  return new Promise((go) => {
    const since = performance.now(), line = el("p"), card = ([head, i]) => el("div", "phone", "", el("h3", "", head), el("b", "", "ур. " + i.level), el("span", "", i.title), el("small", "", when(i.at)));
    line.setAttribute("role", "status");
    const box = el("div", "choice" + (cards.length < 2 ? " one" : ""), "", el("h2", "", title), ...cards.map(card), ...buttons.map(([words, what, gold], n) => {
      const b = press(async () => {
        // The finger was still on its way to the button that stood here before.
        if (performance.now() - since < 450 || box.classList.contains("done")) return;
        box.classList.add("done");
        line.textContent = "";
        const said = await what(tap);
        if (said) { line.textContent = said; return void box.classList.remove("done"); }
        box.remove();
        boot.classList.remove("asking");
        go(n);
      });
      b.textContent = words;
      if (gold) b.className = "gold";
      return b;
    }), line);
    boot.classList.add("asking");
    boot.append(box);
  });
}
// What has happened, in one line: there is another game than the one that is played here.
const TITLE = (i) => (i.why === "found" ? "Нашлась ваша прежняя игра" : i.behind ? "Игра шла и на другом телефоне" : "На другом телефоне вы ушли дальше");
// Another phone has gone on. He chooses once, and with that tap the game begins.
export function question({ boot, ask, tap }) {
  // Whatever goes wrong here, the game starts: without full screen, or with what lies here, and then he is asked once more the next time.
  const then = (what) => async (tap) => { try { tap(); } catch { /* No full screen. */ } try { await what(); } catch { /* The next time. */ } };
  return choice({
    boot, tap, title: TITLE(ask),
    // The one that is ahead is the golden one.
    cards: [["Там", ask.there], ["Здесь", ask.here]], buttons: [["Продолжить оттуда", then(ask.take), !ask.behind], ["Остаться здесь", then(ask.stay), ask.behind]],
  });
}
// The small button on the start page, see open.js: twelve digits bring a game before there is one here. open() shows the keys, and then
// what was found. True: he has that game now.
export function createKeys({ boot, cloud, tap }) {
  let card = null;
  takers.set(12, async (code) => {
    const r = await cloud.find(code);
    card = r.card || null;
    return { ok: !!card, line: r.line || told(card) };
  });
  return () => new Promise((done) => enter(async () => {
    const found = card;
    card = null;
    if (!found) return done(false);
    const mine = await cloud.mine();
    done(!(await choice({
      boot, tap, title: "Игра найдена", cards: [[found.name, found], ...(mine ? [["Здесь", mine]] : [])],
      buttons: [["Играть эту игру", (tap) => { try { tap(); } catch { /* No full screen. */ } return cloud.take(found); }, true], ["Назад", () => ""]],
    })));
  }));
}

const CLOUD = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M7 19a5 5 0 0 1-.6-9.960 6 6 0 0 1 11.500 1.260A4.400 4.400 0 0 1 17.500 19Zm5-8.300-3.500 3.500 1.400 1.400 1.100-1.100V18h2v-3.500l1.100 1.100 1.400-1.400Z"/></svg>';
// g: cloud, say, open: a window with a title and buttons, live: the page of the settings while it is open.
export function createCloudwin({ cloud, say, open, live }) {
  let button = null;
  // ---------- in the settings ----------
  function view({ btn } = {}) {
    button = btn || button;
    const c = cloud.state;
    if (!c.on) return "";
    const other = c.way === "other" && ["phone", "found"].includes(c.rival?.why);
    const line = other ? (c.rival.why === "phone" ? LINES.other : TITLE(c.rival)) : c.refused ? "Копия не обновляется" : c.waits ? "Ждёт связи" : c.code ? "На сервере: " + ago(c.at) : c.begun ? "Код появится через минуту" : "Код появится, когда вы начнёте играть";
    return '<section class="plan narrow cloud"><header>' + CLOUD + '<h2>Сохранение</h2></header><p class="kept' + (other || c.refused ? " off" : c.code && !c.waits ? " on" : "") + '">' + line + "</p>" +
      (other ? '<p class="there">Там: ур. ' + c.rival.level + (c.rival.at ? ", " + when(c.rival.at) : "") + "</p>" : "") +
      (c.code ? '<p class="code" aria-label="Код для другого телефона">' + groups(c.code).map((v) => "<b>" + v + "</b>").join("") + "</p>" : "") +
      '<div class="stack">' + (other ? button("copy:choose", "Выбрать игру", "gold") : "") + (c.code ? button("copy:copy", "Копировать") + (navigator.share ? button("copy:send", "Отправить себе") : "") : "") + button("code", "Ввести код") + (c.left ? button("copy:back", "Вернуть прежнюю игру") : "") + "</div></section>";
  }
  // While the settings are open the line goes with what happens.
  cloud.watch(() => { const old = live()?.querySelector(".cloud"); if (!old || !button) return; const t = document.createElement("template"); t.innerHTML = view(); old.replaceWith(t.content); });
  async function copy(text) {
    try { await navigator.clipboard.writeText(text); return true; } catch { /* An old browser, or it is not allowed in this frame. */ }
    // Read only: otherwise the phone opens its keyboard.
    const t = Object.assign(document.createElement("textarea"), { value: text, readOnly: true });
    t.style.cssText = "position:fixed;left:0;top:0;opacity:0;user-select:text;-webkit-user-select:text";
    document.body.append(t);
    t.select();
    t.setSelectionRange(0, text.length);
    let done = false;
    try { done = document.execCommand("copy"); } catch { /* Then he has to write it down. */ }
    t.remove();
    return done;
  }
  const shown = () => groups(cloud.state.code).join(" ");
  async function run(what) {
    if (what === "choose") return offer(cloud.state.rival);
    if (what === "back") { const { card, line } = await cloud.earlier(); return card ? show(card, "Прежняя игра", { take: () => cloud.back() }) : say(line, 5000); }
    if (what === "copy") return say((await copy(shown())) ? "Код скопирован" : "Не получилось, запишите код");
    // The address is that of the open game, the code stands only in the words.
    if (what === "send") try { await navigator.share({ title: "Северный рубеж", text: "Северный рубеж, код моей игры: " + shown(), ...(OPEN ? { url: location.origin + location.pathname } : {}) }); } catch { /* He has thought better of it. */ }
  }
  // ---------- a code from another phone ----------
  // Twelve digits are a game, see takers in keypad.js: there is one keypad for every code. When it is gone again he sees what was found.
  async function typed(code) {
    const { card, line } = await cloud.find(code);
    if (card) setTimeout(function look() { if (document.getElementById("keypad")) setTimeout(look, 60); else show(card, "Игра найдена"); }, 60);
    return { ok: !!card, line: line || told(card) };
  }
  // What was found, and one golden button: the first one. stay: he goes on with what is here. ahead: the game here is further than the one that
  // was found, and then that is the golden one, as on the start page.
  function show(card, title, { take = () => cloud.take(card), stay = () => {}, word = "Играть эту игру", ahead = false } = {}) {
    const actions = [[word, async () => { say("Загрузка игры…", 20000); const line = await take(); if (line) say(line, 5000); }], ["Остаться здесь", stay]];
    open({
      title, body: '<p class="found"><b>' + safe(told(card)) + "</b>" + (card.title ? "<span>Глава «" + safe(card.title) + "»</span>" : "") + "</p>",
      actions: ahead ? actions.reverse() : actions,
    });
  }
  // Another phone has gone on while he plays, or his old game has come to light: he is asked as soon as nothing else happens.
  const offer = (card) => card && show(card, TITLE(card), { stay: () => cloud.stay(), word: card.why === "phone" ? "Продолжить оттуда" : undefined, ahead: card.behind });
  return { view, run,
    // The game is there, see join() in cloud.js.
    join(game) { cloud.join({ say, offer, ...game }); if (cloud.state.on) takers.set(12, typed); },
  };
}
