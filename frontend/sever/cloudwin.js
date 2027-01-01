// What he sees of the copy on the server, see cloud.js: the question on the start page when another phone has gone on, the part «Сохранение»
// in the settings with the code for another phone, and the card with a game that was found. Names come from other phones: they are only
// ever written as text.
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

// On the start page, before the game is loaded: the other phone has gone on. He chooses once. tap: what a tap on this page does besides.
export function question({ boot, ask, tap = () => {} }) {
  return new Promise((go) => {
    const side = (head, i) => el("div", "phone", "", el("h3", "", head), el("b", "", "ур. " + i.level), el("span", "", i.title), el("small", "", when(i.at))), since = performance.now();
    const choose = (what) => press(async () => {
      // The finger was still on its way to the button that stood here before.
      if (performance.now() - since < 450 || box.classList.contains("done")) return;
      box.classList.add("done");
      // Whatever goes wrong here, the game starts.
      try { tap(); } catch { /* No full screen. */ }
      try { await what(); } catch { /* Then with what lies here, and he is asked once more the next time. */ }
      box.remove();
      boot.classList.remove("asking");
      go();
    });
    const there = choose(ask.take), here = choose(ask.stay);
    there.textContent = "Продолжить оттуда";
    here.textContent = "Остаться здесь";
    // The one that is ahead is the golden one.
    (ask.behind ? here : there).className = "gold";
    const box = el("div", "choice", "", el("h2", "", ask.why === "found" ? "Нашлась ваша прежняя игра" : ask.behind ? "Игра шла и на другом телефоне" : "На другом телефоне вы ушли дальше"), side("Там", ask.there), side("Здесь", ask.here), there, here);
    boot.classList.add("asking");
    boot.append(box);
  });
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
    const other = c.way === "other" && c.rival?.why === "phone";
    const line = other ? "Игра открыта и на другом телефоне" : c.waits ? "Ждёт связи" : c.code ? "На сервере: " + ago(c.at) : c.begun ? "Код появится через минуту" : "Код появится, когда вы начнёте играть";
    return '<section class="plan narrow cloud"><header>' + CLOUD + '<h2>Сохранение</h2></header><p class="kept' + (other ? " off" : c.code && !c.waits ? " on" : "") + '">' + line + "</p>" +
      (other ? '<p class="there">Там: ур. ' + c.rival.level + (c.rival.at ? ", " + when(c.rival.at) : "") + "</p>" : "") +
      (c.code ? '<p class="code" aria-label="Код для другого телефона">' + groups(c.code).map((v) => "<b>" + v + "</b>").join("") + "</p>" : "") +
      '<div class="stack">' + (other ? button("copy:choose", "Выбрать игру", "gold") : "") + (c.code ? button("copy:copy", "Копировать") + (navigator.share ? button("copy:send", "Отправить себе") : "") : "") + button("copy:type", "Ввести код") + "</div></section>";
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
    if (what === "type") return enter();
    if (what === "choose") return cloud.again();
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
  // What was found, and one golden button. stay: he goes on with what is here.
  function show(card, title, stay = () => {}) {
    open({
      title, body: '<p class="found"><b>' + safe(told(card)) + "</b>" + (card.title ? "<span>Глава «" + safe(card.title) + "»</span>" : "") + "</p>",
      actions: [["Играть эту игру", async () => { say("Загрузка игры…", 20000); const line = await cloud.take(card); if (line) say(line, 5000); }], ["Остаться здесь", stay]],
    });
  }
  return { view, run,
    // The game is there, see join() in cloud.js.
    join(game) { cloud.join({ say, offer: (card) => show(card, "Нашлась ваша прежняя игра", cloud.stay), ...game }); if (cloud.state.on) takers.set(12, typed); },
  };
}
