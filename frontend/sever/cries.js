// What he shouts while they fight their way out: short, now and then, and only what fits. Everybody in his own way: Семён is
// dry and exact, Егор warm, Тимур jokes without a smile, Михалыч grumbles.

// Seconds between two of them, and at least so many when something has changed: nobody likes to read while he fights. LATE:
// what could not be said within this time is not said at all.
export const GAP = 7.5, SOON = 3.2, LATE = 1.6;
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
// Stand-in until the builder of the shop has joined, who brings her own.
CRIES.farmer ??= CRIES.carpenter;
const HOW = ["", "один", "двое", "трое", "четверо", "пятеро", "шестеро", "семеро", "восьмеро", "девятеро", "десятеро"];
export const howMany = (n) => HOW[n] || String(n);
const first = (text) => text[0].toUpperCase() + text.slice(1);
// The words themselves, with the number in them. nth: which of them, they come one after the other and begin anew.
export function words(k, what, nth, n = 0) {
  const list = (CRIES[k] || CRIES.carpenter)[what] || [];
  return list.length ? first(list[nth % list.length].replace("{n}", howMany(n)).replace(/([.!?] )(\p{Ll})/gu, (_, a, b) => a + b.toUpperCase())) : "";
}

// ---------- when he says it ----------
// The plate over his head is the same as for everybody else, see bubble.js.
export function createCry({ bubble }) {
  const nth = {};
  let quiet = 0, due = null;
  function show(m, text, long) { bubble.say(m, text, long ?? 1.5 + text.length * 0.05); quiet = GAP; due = null; }
  const wait = (now) => (now ? GAP - SOON : 0);
  return {
    // Right now, whatever he has said before.
    shout(m, text, long) { show(m, text, long); },
    // As soon as it is his turn to speak, or never. n: a number for his words. now: something has changed, that cannot wait so
    // long. Never into a question of his own, and small talk not while somebody else speaks.
    say(m, what, { n = 0, now = false } = {}) {
      if ((due?.now && !now) || bubble.asks(m) || (!now && bubble.busy)) return;
      if (quiet > wait(now)) { if (now || quiet < LATE) due = { m, what, n, now, t: LATE + wait(now) }; return; }
      const at = (nth[what] = (nth[what] ?? Math.floor(Math.random() * 5)) + 1), text = words(m.k, what, at, n);
      if (text) show(m, text);
    },
    tick(dt) {
      quiet -= dt;
      if (!due) return;
      if ((due.t -= dt) < 0) return void (due = null);
      if (quiet <= wait(due.now)) { const { m, what, n, now } = due; due = null; this.say(m, what, { n, now }); }
    },
    hush() { due = null; quiet = 0; },
  };
}
