// What he shouts while they fight their way out: short, now and then, and only what fits. Everybody in his own way: Семён is
// dry and exact, Егор warm, Тимур jokes without a smile, Михалыч grumbles.
import { FOLK } from "./data.js";

// Seconds between two of them. LATE: what could not be said within this time is not said at all.
export const GAP = 6.5, LATE = 1.6;
// back: somebody comes from behind the hero. two: two of them are on him. hurt: the hero is in a bad way. pack: the next ones
// come, {n} is how many. kill: he has got one. clear: it is quiet again. near: the path is in sight. free: nobody stands in
// the way any more. wait: the hero is far behind. come: he goes back to him. down, up: he falls, and is on his feet again.
// thanks: the hero has taken one off him. there: he stands at the path.
export const CRIES = {
  gunsmith: {
    back: ["За спиной!", "Сзади. Близко.", "Обернись!", "На шесть часов!", "Спину береги."],
    two: ["Двое. Беру обоих.", "Двое на мне. Справлюсь.", "Двое. Нормально.", "Зажали. Работаю."],
    hurt: ["Бинтуйся. Я держу.", "Стой за мной.", "Перевяжись, я прикрою.", "Дыши. Стреляю я."],
    pack: ["Впереди {n}.", "{n}. По одному, спокойно.", "Вижу {n}. Готовься.", "Встречают. {n}."],
    kill: ["Готов.", "Минус один.", "Есть.", "Экономно вышло.", "Следующий."],
    clear: ["Чисто. Двигаем.", "Тихо. Идём.", "Пока всё. Дальше.", "Чисто. Не стоим."],
    near: ["Тропа. Последний рывок.", "Вижу тропу. И этих.", "Почти вышли. Не спеши."],
    free: ["Тропа свободна. Уходим.", "Всё. Выходим."],
    wait: ["Жду.", "Не отставай.", "Я без тебя не выйду.", "Где ты? Стою."],
    come: ["Возвращаюсь.", "Ладно. Вместе."],
    down: ["Задели... Подними.", "Нога. Помоги встать."],
    up: ["Стою. Спасибо.", "Спасибо. Дальше."],
    thanks: ["Вовремя.", "Должен буду.", "Чистая работа."],
    there: ["Тропа. Я на месте.", "Сюда. Выходим."],
  },
  carpenter: {
    back: ["Сзади! Берегись!", "За спиной у тебя!", "Оглянись, лезет!", "Сзади, сзади!", "Спину прикрой!"],
    two: ["Двое на меня! Ничего!", "Двое! В два распила!", "Ох, лезут как щепки!", "Обложили! Держусь!"],
    hurt: ["Держу их, бинтуйся!", "Вставай за меня, я широкий!", "Перевяжись, я постою!", "Дух переведи, я тут!"],
    pack: ["Впереди {n}! Становись рядом!", "Ещё {n}! Как сучьев на сосне!", "Гляди, {n}! Встретим!", "{n}! Ну, пила, выручай!"],
    kill: ["Как по маслу!", "Сучок долой!", "Ровный рез!", "Вот и щепа!", "Распилил!"],
    clear: ["Чисто. Двигаем!", "Отпилили. Пошли!", "Тихо стало. Идём, идём!", "Ну вот. Дальше!"],
    near: ["Вон тропа! Поднажмём!", "Просвет вижу! Ещё чуть!", "Дошли почти! Навались!"],
    free: ["Путь свободен! Домой!", "Всё! Выходим, живые!"],
    wait: ["Ты где там? Жду!", "Эй, не отставай!", "Стою, жду тебя!", "Без тебя не пойду!"],
    come: ["Иду к тебе!", "Ладно, вместе так вместе!"],
    down: ["Ох... Подсоби, не встану!", "Завалили... Дай руку!"],
    up: ["Вот спасибо! Живём!", "Стою! Крепкий ещё!"],
    thanks: ["Вот спасибо!", "Выручка! Не забуду!", "Ай, хорошо!"],
    there: ["Вот и тропа! Сюда!", "Дошёл! Давай ко мне!"],
  },
  smelter: {
    back: ["Сзади. И он голодный.", "За спиной гость!", "Обернись, там очередь!", "Сзади! Холодный!", "К тебе со спины!"],
    two: ["Двое на меня. Льстит.", "Двое! Будет сплав.", "Двое. По одному на руку.", "Тесно тут. Жарко."],
    hurt: ["Бинтуйся, я их остужу.", "Перевяжись. Смена моя.", "Держу. Запас прочности есть.", "Отдышись, печь горит."],
    pack: ["Впереди {n}. Без билетов.", "Ещё {n}. Конвейер.", "{n}. А я без каски.", "Гости. {n}. Не ждали."],
    kill: ["В переплавку.", "Остыл.", "Твёрдость не та.", "Раскатал.", "Брак. Следующий."],
    clear: ["Чисто. Шлак убрали.", "Тишина. Подозрительно. Идём.", "Остыли все. Двигаем.", "Перекур отменяется. Пошли."],
    near: ["Тропа! Дожимаем!", "Вижу выход. Он занят.", "Последняя плавка. Жми!"],
    free: ["Путь свободен. Даже скучно.", "Всё. Смена окончена."],
    wait: ["Стою один. Неловко.", "Жду. Металл остывает.", "Ты где? Я тут мёрзну.", "Без тебя не так весело."],
    come: ["Ладно, иду за тобой.", "Возвращаюсь. Забыл тебя."],
    down: ["Треснул. Нужна сварка.", "Лежу. Вид так себе."],
    up: ["Спаялся. Дальше.", "Горячий ещё. Пошли."],
    thanks: ["Записал тебе в плюс.", "Чисто снято.", "С меня слиток."],
    there: ["Я у тропы. Занимаю очередь.", "Выход тут. Проверил."],
  },
  mechanic: {
    back: ["Сзади! Едрён карбюратор!", "За спиной, гляди!", "Обернись, ползёт!", "Задний ход, сзади!"],
    two: ["Двое! Куда столько!", "Двое. Разберу на запчасти.", "Ишь, облепили!", "Двое? Ну, разминка!"],
    hurt: ["Бинтуйся, я придержу!", "На ремонт! Я прикрою!", "Подлатайся, я тут!", "Масло течёт? Перевяжись!"],
    pack: ["Впереди {n}! Вот радость!", "{n}! И все без тормозов!", "Ещё {n}! Да что ж такое!", "Гляди, {n}. Заводись!"],
    kill: ["Заглох!", "На запчасти!", "Гайка сорвалась!", "Списан!", "Не заводится!"],
    clear: ["Чисто. Поехали!", "Тихо. Ходу, ходу!", "Заглохли. Двигаем!", "Ну, на передачу, пошли!"],
    near: ["Вон тропа! Газу!", "Выезд вижу! Поднажмём!", "Последний подъём! Жми!"],
    free: ["Дорога свободна! Полный ход!", "Всё, шлагбаум открыт!"],
    wait: ["Ты где? Мотор стынет!", "Не отставай, ну!", "Стою, жду, ворчу!", "Без тебя не поеду!"],
    come: ["Сдаю назад, к тебе!", "Ладно, вместе поедем!"],
    down: ["Заглох... Толкни!", "Колесо отвалилось... Подними!"],
    up: ["Завёлся! Спасибо!", "О, с толкача! Поехали!"],
    thanks: ["Золотые руки!", "Вот это сервис!", "С меня мотор!"],
    there: ["Приехали! Сюда!", "Тропа тут! Жду!"],
  },
};
const HOW = ["", "один", "двое", "трое", "четверо", "пятеро", "шестеро", "семеро", "восьмеро", "девятеро", "десятеро"];
export const howMany = (n) => HOW[n] || String(n);
const first = (text) => text[0].toUpperCase() + text.slice(1);
// The words themselves, with the number in them. nth: which of them, they come one after the other and begin anew.
export function words(k, what, nth, n = 0) {
  const list = (CRIES[k] || CRIES.carpenter)[what] || [];
  return list.length ? first(list[nth % list.length].replace("{n}", howMany(n)).replace(/([.!?] )(\p{Ll})/gu, (_, a, b) => a + b.toUpperCase())) : "";
}

// ---------- the bubble over his head ----------
// spot: where a point of the world is on the screen.
export function createCry({ host, spot }) {
  const el = document.createElement("p"), nth = {};
  let who = null, left = 0, quiet = 0, due = null, html = "", measured = 0, room = [0, 1];
  // From where to where there is room for him between the tasks on the left and the buttons on the right.
  const free = (w) => {
    const all = (ids) => ids.map((id) => document.getElementById(id)?.getBoundingClientRect()).filter((b) => b?.width), a = Math.max(w * 0.2, ...all(["quest", "stick"]).map((b) => b.right - 8)), b = Math.min(w * 0.8, ...all(["fire", "hit", "map"]).map((v) => v.left - 6));
    return b - a > 160 ? [a, b] : [w * 0.25, w * 0.75];
  };
  el.id = "cry";
  el.hidden = true;
  host.append(el);
  function show(m, text, long, loud) {
    who = m;
    left = long ?? 1.5 + text.length * 0.05;
    quiet = GAP;
    due = null;
    el.className = (FOLK[m.k] ? m.k : "") + (loud ? " loud" : "");
    if (html !== text) el.textContent = html = text;
    el.hidden = false;
    // It pops up anew each time.
    el.style.animation = "none";
    void el.offsetWidth;
    el.style.animation = "";
  }
  return {
    get text() { return el.hidden ? "" : html; },
    get silent() { return quiet <= 0; },
    // Right now, whatever he has said before. loud: larger, in the first moment.
    shout(m, text, long, loud) { show(m, text, long, loud); },
    // As soon as it is his turn to speak, or never. now: what cannot wait so long.
    say(m, what, { n = 0, now = false } = {}) {
      if (due?.now && !now) return;
      if (quiet > (now ? GAP - 2.2 : 0)) { if (now || quiet < LATE) due = { m, what, n, now, t: LATE + (now ? GAP - 2.2 : 0) }; return; }
      const at = (nth[what] = (nth[what] ?? Math.floor(Math.random() * 5)) + 1), text = words(m.k, what, at, n);
      if (text) show(m, text);
    },
    tick(dt) {
      quiet -= dt;
      left -= dt;
      if (left <= 0) el.hidden = true;
      if (!due) return;
      if ((due.t -= dt) < 0) return void (due = null);
      if (quiet <= (due.now ? GAP - 2.2 : 0)) { const { m, what, n, now } = due; due = null; this.say(m, what, { n, now }); }
    },
    // Follows his head, and stays off the tasks, the stick, the buttons, a title in the middle and what the hero says himself.
    // titled: a title stands there.
    place(high = 2.3, titled = false) {
      if (el.hidden || !who) return;
      const now = performance.now(), w = innerWidth, h = innerHeight;
      if (now > measured) { measured = now + 400; room = free(w); el.style.maxWidth = Math.round(room[1] - room[0]) + "px"; }
      const [x, y] = spot(who.x, high + (who.high || 0) + (el.classList.contains("loud") ? 0.75 : 0), who.z), half = (el.offsetWidth || 120) / 2, tall = el.offsetHeight || 24;
      const cx = Math.max(room[0] + half, Math.min(room[1] - half, x)), own = document.getElementById("speech"), said = own && !own.hidden && own.getBoundingClientRect();
      let cy = Math.max(titled ? h * 0.44 : h * 0.13 + tall, Math.min(h * 0.62, y));
      if (said?.width && Math.abs(cx - (said.left + said.right) / 2) < half + said.width / 2 && cy > said.top - 4 && cy - tall < said.bottom + 4) cy = said.top - 5 > h * 0.13 + tall && !titled ? said.top - 5 : said.bottom + tall + 5;
      el.style.transform = "translate(" + (cx - half).toFixed(1) + "px," + (cy - tall).toFixed(1) + "px)";
      el.style.setProperty("--tail", Math.max(12, Math.min(half * 2 - 12, x - cx + half)).toFixed(0) + "px");
      // He is not where the bubble is: then it points to nobody.
      el.classList.toggle("far", Math.abs(y - cy) > 26 || Math.abs(x - cx) > half);
    },
    hush() { el.hidden = true; who = due = null; left = quiet = 0; },
  };
}
