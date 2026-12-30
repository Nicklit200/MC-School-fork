// The talk after he has stepped out: who he is, what we are, and whether he comes along. First the words and the way from
// one to the next, without a screen, so that a test can go through all of it. Then the window: his face, what he says in
// large letters, and what the hero can say to it. Whoever speaks at home speaks in the same window.
// Nothing here may depend on whether the hero is a man or a woman, and nobody says a name or a trade before its time.
import { FOLK } from "./data.js";
import { lives } from "./people.js";
import { glyph } from "./icons.js";
import { more, play } from "./sound.js";

// ---------- who says what ----------
// Everybody by himself, whatever place he was in.
//   out: still out of breath, about what has just happened and about this place. any: a place that has no words of its own.
//   joke: what one could say to the way he fights. one: his answer to thanks, to a question, to that joke.
//   whom: he hears of our house, first when nobody lives there, then when somebody does. who: his trade and his name.
//   need: how he is invited, and yes: what he says to each. there: the word for the place in his plan.
//   short: all of it at once, for those who do not want to talk. back: he has been out before, but nobody asked him who he is.
//   again: they know each other. recall: what he thinks of at home, by what the hero has said, and of the way out.
export const MEN = {
  gunsmith: {
    out: {
      lodge: "Сзади всегда один лишний. Четыре дня они сидели под дверью. Я считал.",
      adit: "Три дня под скалой, тишина. Вышел, и сразу стрелять. Отвык, но попал.",
      cell: "Сидел в клетке с автоматом. Замок пулей не взять, рикошет. Проверено.",
      any: "Сзади смотри. Всегда. Одна очередь, и разговор окончен.",
    },
    joke: "У самого уха просвистело.",
    one: {
      warm: "Не за что. Теперь мы в расчёте. Откуда идёшь?",
      ask: "Один. Остальные слишком шумели. Откуда идёшь?",
      joke: "Два пальца от уха. Я мерил. Откуда идёшь?",
    },
    whom: ["Дом, вода, огонь. Правильный порядок. Кто нужен?", "Поселение, значит. Стены есть? Ладно, увижу. Кто нужен?"],
    who: {
      warm: "Работы не боюсь. Боюсь грязных стволов. Семён, оружейник.",
      ask: "Чиню то, что стреляет. Тридцать лет. Оружейник. Семён.",
      joke: "Храплю. Зато оружие чиню тихо. Семён, оружейник.",
    },
    need: ["Хороший оружейник %нужен. Пойдёшь %with?", "Пистолеты ломаются через день. Выручишь?"],
    yes: ["Пойду. Условие одно: спать буду лёжа.", "Ломаются у тех, кто не чистит. Пойду. Научу чистить."],
    plan: "План простой: %there они повсюду. Спина к спине, и до тропы. Без геройства.",
    short: "Семён, оружейник. Иду с тобой. Остальное потом.",
    back: "Опять ты. В тот раз не до разговоров было. Откуда идёшь?",
    again: "Опять ты. Хорошо. Второй раз я уже не удивлюсь.",
    recall: {
      warm: "Про работу было сказано честно. Её тут много.",
      ask: "Спроси ещё раз, что я умею. Теперь покажу.",
      joke: "Насчёт храпа. Соседи молчат. Значит, терпят.",
      need: "Ствол свой покажи. Так и думал: грязный.",
      way: "Прорыв был грязный. Но обе спины целы. Зачёт.",
    },
  },
  carpenter: {
    out: {
      lodge: "Фух... Дай отдышаться. Пятый день они вокруг топтались. Брёвна выдержали.",
      adit: "Ох, свет... Глаза отвыкли. А крепь там добрая, лиственница. Она и спасла.",
      cell: "Фух... Кругом железо, ни щепочки. Думал, засохну я в этой клетке.",
      any: "Фух... Дай отдышаться. Чуть он тебя не достал. Пила выручила.",
    },
    joke: "Громко ты дрова пилишь.",
    one: {
      warm: "Сочтёмся. Не каждый пойдёт к чужому человеку. Откуда ты, добрая душа?",
      ask: "Один. Были ещё двое, ушли за водой. Неделя уж прошла... А ты откуда?",
      joke: "Дрова лежат смирно, а эти ходят. Пилить неудобно. А ты откуда?",
    },
    whom: ["Дом и костёр... Это уже немало. А люди какие нужны?", "Значит, живут люди... Аж на душе теплее. А кто вам ещё нужен?"],
    who: {
      warm: "Не боюсь. Двадцать лет дома рублю. Плотник я. Егор.",
      ask: "Дома рублю двадцать лет. Любую доску уговорю. Плотник я, Егор.",
      joke: "Храплю. Зато крыша над тобой будет крепкая. Плотник я, Егор.",
    },
    need: ["Хороший плотник %нужен. Пойдёшь %with?", "Дом скрипит, стены в дырах. Выручишь?"],
    yes: ["Пойду. Только чур, вечером чай с чабрецом, и топор мой не трогать.", "Скрипит, говоришь? Не могу, когда дом плачет. Пойду."],
    plan: "Теперь слушай: %there их полно, до самой тропы. Держись рядом, и пробьёмся.",
    short: "Егор я, плотник. Иду с тобой. Держись рядом, а поговорим дома.",
    back: "А, это ты! В тот раз и познакомиться не вышло. Откуда ты, добрая душа?",
    again: "Опять за мной? Упрямая ты душа. Ну, теперь уж дойдём.",
    recall: {
      warm: "Тех, кто работы не боится... Хорошо было сказано. Руки сами чешутся.",
      ask: "Спрашиваешь, что умею? Вот, гляди, какая стружка пошла.",
      joke: "Ну как, не мешает мой храп? Вот и славно.",
      need: "Дом-то и правда скрипит. Ничего, вылечим.",
      way: "Как мы к тропе прорывались... Пила до сих пор дрожит. И я с ней.",
    },
  },
  smelter: {
    out: {
      lodge: "Этот остывает. А я пятый день в деревянном доме. Топил и боялся чихнуть.",
      adit: "Этот остывает. Внизу плюс восемь, круглый год. Я там был самым тёплым.",
      cell: "Этот остывает. А клетку варили левой ногой. И ведь держит. Обидно.",
      any: "Всё, этот остывает. Минус один. Отличная погода, правда?",
    },
    joke: "А хлеб этим резать можно?",
    one: {
      warm: "Пожалуйста. Благодарность принимаю углём. Где живёшь?",
      ask: "Один. Зато никто не спорит. Правда, никто и не смеётся. Где живёшь?",
      joke: "Можно. Титан держит тысячу шестьсот градусов. Хлеб нет. Где живёшь?",
    },
    whom: ["Колодец есть, костёр есть. Уже не пещера. Кого ищешь?", "Поселение. И никто никого не съел? Подозрительно. Кого ищете?"],
    who: {
      warm: "Я боюсь только холодной печи. Руду плавлю. Тимур, плавильщик.",
      ask: "Беру камень, отдаю металл. Фокус долгий, но честный. Тимур, плавильщик.",
      joke: "Печь гудит громче. Никто не жаловался, все оглохли. Тимур, плавильщик.",
    },
    need: ["Хороший плавильщик %нужен. Пойдёшь %with?", "Без металла тут не выжить. Выручишь?"],
    yes: ["Пойду. Но шутки у меня плохие, предупреждаю сразу. Других нет.", "Выручу. С тебя печь, с меня чудеса. Чудеса по будням."],
    plan: "План такой: %there их полно, тропа там, мы тут. Исправим это. Держись рядом.",
    short: "Тимур, плавильщик. Иду с тобой. Держись рядом, шутки потом.",
    back: "Снова ты. В прошлый раз даже не познакомились. Невежливо. Где живёшь?",
    again: "Опять ты? Я как раз начал скучать. План тот же, градус тот же.",
    recall: {
      warm: "Работы не боюсь, как и обещал. Работа меня уже боится.",
      ask: "Фокус с камнем: был камень, стал металл. Хлопать не обязательно.",
      joke: "Насчёт храпа. Печь победила с большим отрывом.",
      need: "С тебя печь, с меня чудеса. Уговор дороже титана.",
      way: "Вспоминаю прорыв. Сорок два удара. Считал, чтобы не скучать.",
    },
  },
  // He is not in the game yet, only his words are ready.
  mechanic: {
    name: "Михалыч", job: "механик",
    out: {
      lodge: "Ух, зараза, прямо со спины! А я пятый день в избе, без единой гайки. Тоска!",
      adit: "Ух! Принесла нелёгкая! Третий день тут сижу, с лебёдкой разговариваю.",
      cell: "Ух, зараза! Кругом тепловозы, а мне до них не дотянуться. Издевательство!",
      any: "Ух, зараза! Шёл на тебя, как электричка. Ничего, сняли с рейса.",
    },
    joke: "Гаечным ключом? Красиво.",
    one: {
      warm: "Да брось! Ключ сам в руку прыгнул, он у меня умный. Ты откуда?",
      ask: "Один! Если моторы не считать. Те хоть отвечали, пока бензин был. Ты откуда?",
      joke: "На тридцать два! Подходит ко всем, даже к мёртвым. Ты откуда?",
    },
    whom: ["Дом с колодцем! Санаторий! А кого берёшь?", "Целое поселение! А я тут с железками болтаю! И кого берёте?"],
    who: {
      warm: "Да у меня руки в масле с пелёнок! Механик я. Михалыч, все так зовут.",
      ask: "Мотор по кашлю узнаю! Любую железку уговорю. Механик я, Михалыч.",
      joke: "Храплю, как дизель! Зато дизели у меня не храпят. Михалыч, механик.",
    },
    need: ["Хороший механик %нужен. Пойдёшь %with?", "Моторы у нас мёртвые. Оживишь?"],
    yes: ["А то! Только руки мыть не заставляй. Масло, оно греет!", "Оживлю! Главное, ласково. Мотор, он как кот: любит тепло."],
    plan: "Значит, так: %there их, как гаек в ведре. Держись рядом, прорвёмся до тропы!",
    short: "Михалыч, механик! Иду с тобой, держись рядом! Поболтаем дома!",
    back: "О, снова ты! А в прошлый раз и слова сказать не дали. Ты откуда?",
    again: "О, снова ты! А я уж думал, заглох наш план. Заводим по новой!",
    recall: {
      warm: "Работы навалом! Вот это по-нашему, без обмана!",
      ask: "Спрашиваешь, что умею? Дай гвоздь и моток проволоки, удивлю!",
      joke: "Ну как, не громко храплю? Это я ещё на малых оборотах!",
      need: "Моторы твои пока спят. Но уже ворочаются!",
      way: "Эх, как мы прорывались! Ключ погнулся, а мы нет!",
    },
  },
};
// What each of those who live with us does all day, for the one who asks.
const DOES = { gunsmith: "чинит оружие", carpenter: "рубит дома", smelter: "плавит руду", mechanic: "чинит моторы" };
const THERE = { lodge: "в лесу", adit: "в карьере", cell: "в депо" };
const nameOf = (k) => FOLK[k]?.name || MEN[k].name, jobOf = (k) => FOLK[k]?.job || MEN[k].job;
// What the hero says of his home. It is true in every game: who lives there is counted.
export function ours(s) {
  const home = Object.keys(DOES).filter((k) => FOLK[k] && lives(s, k));
  return home.length ? "У нас поселение. " + home.map((k) => nameOf(k) + " " + DOES[k]).join(", ") + ". Собираем людей." : "У меня дом, колодец и костёр. Собираю людей, будет поселение.";
}
export const OFF = "Прорываемся вместе", AGREED = 25;

// ---------- the way from one to the next ----------
// All of it at once: { first, steps }. A step is what he says, how he looks while he says it, whether his name is known by
// then, and what the hero can answer: the words, the next step, and what is remembered of it. Nothing after it: off they go.
// p: the place, k: who he is. known: they have met before. back: he has been out before, but had no time to talk.
export function script(s, p, k, { known = false, back = false } = {}) {
  const m = MEN[k], many = Object.keys(DOES).some((v) => FOLK[v] && lives(s, v)), there = THERE[p] || "вокруг", off = [{ text: OFF }];
  const fill = (t) => t.replace("%нужен", many ? "нам очень нужен" : "мне очень нужен").replace("%with", many ? "с нами" : "со мной").replace("%there", there);
  if (known) return { first: "again", steps: { again: { he: m.again, mood: "grin", known: true, you: off } } };
  const tell = [{ text: ours(s), to: "whom" }], tones = (names, to) => names.map(([text, tone]) => ({ text, to: to + ":" + tone, tone }));
  const steps = {
    out: { he: m.out[p] || m.out.any, mood: "puff", you: tones([["Спасибо. Ещё миг, и всё.", "warm"], ["Ты здесь один?", "ask"], [m.joke, "joke"]], "one") },
    back: { he: m.back, mood: "warm", you: tell },
    "one:warm": { he: m.one.warm, mood: "warm", you: tell },
    "one:ask": { he: m.one.ask, mood: "sad", you: tell },
    "one:joke": { he: m.one.joke, mood: "grin", you: tell },
    whom: { he: m.whom[+many], mood: "calm", you: tones([["Тех, кто работы не боится.", "warm"], ["А что ты умеешь?", "ask"], ["Тех, кто не храпит.", "joke"]], "who") },
    ...Object.fromEntries(Object.entries(m.who).map(([tone, he]) => ["who:" + tone, { he, mood: tone === "joke" ? "grin" : "warm", known: true, you: m.need.map((text, i) => ({ text: fill(text), to: "yes:" + i, ...(i ? { tone: "need" } : {}) })) }])),
    ...Object.fromEntries(m.yes.map((he, i) => ["yes:" + i, { he, mood: i ? "warm" : "grin", known: true, seal: true, you: [{ text: "По рукам.", to: "plan" }] }])),
    plan: { he: fill(m.plan), mood: "firm", known: true, you: off },
    short: { he: m.short, mood: "firm", known: true, seal: true, you: off },
  };
  return { first: back ? "back" : "out", steps, skip: "short" };
}
// What he thinks of when somebody speaks to him at home later: one thing at a time, the last thing the hero has said first.
export const memories = (said = []) => [...new Set([...said].reverse())].slice(0, 1).concat("way");
export const remembers = (s, k, what) => (what === "need" && k === "carpenter" && s.home.grade ? "" : MEN[k]?.recall[what] || "");

// ---------- the window ----------
// How long a letter takes, in thousandths of a second, and how long he waits after the end of a sentence.
const LETTER = 21, REST = { ".": 230, "!": 230, "?": 230, ",": 110, ":": 150 }, VOWEL = /[аеёиоуыэюя]/i;
// Short words stay with their neighbours, or they would stand alone at the end of a line. (\u00a0: a blank that does not break.)
export const bind = (t) => t.replace(/(^|[\s«(])([А-Яа-яЁё]{1,2}) (?=\S)/g, "$1$2\u00a0").replace(/ (?=[А-Яа-яЁё]{1,2}[.,!?:]+(?:\s|$))/g, "\u00a0");
// Every letter with the time at which it comes. open: how far his mouth is open then.
export function spell(text) {
  const all = [...text];
  let t = 160;
  const list = all.map((c, i) => { const v = { c, t, open: VOWEL.test(c) ? 1 : /[а-яё]/i.test(c) ? 0.35 : 0 }; t += c === "." && all[i + 1] === "." ? 150 : LETTER + (i < all.length - 1 && REST[c] || 0); return v; });
  return { list, long: t };
}
// His voice: no words, only its tune. low: how deep it is, dry: how rough, quick: how short every syllable is.
const VOICE = { gunsmith: [88, 0.9, 0.07], carpenter: [98, 0.35, 0.1], smelter: [116, 0.5, 0.075], mechanic: [132, 0.55, 0.07] };
more(({ tone, hiss, rnd, sfx }) => ({
  voice(t, v, [k, lift]) {
    const [low, dry, long] = VOICE[k] || VOICE.gunsmith, f = low * lift * rnd(0.92, 1.1);
    tone(f, t, long, 0.11 * v, "sawtooth", sfx(), 0.012, 0.93);
    tone(f * 4.6, t, long * 0.8, 0.018 * v, "sine", sfx(), 0.015, rnd(0.8, 1.15));
    hiss(t, long * 0.7, 620 * lift, 0.09 * v * dry, { q: 2.4 });
  },
  // They shake hands: a warm chord.
  deal(t, v) { [220, 277.2, 329.6, 440].forEach((f, i) => tone(f, t + i * 0.07, 1.5, 0.06 * v, "triangle", sfx(), 0.02)); hiss(t, 0.09, 900, 0.3 * v, { type: "lowpass" }); },
}));

// root: where the windows are drawn, art: the picture of a thing, face: his head, see bust.js, close: closes the window.
export function createTalk({ root, art, face, close }) {
  let o = null, now = null, id = "", you = "", began = 0, voice = null, shown = false, next = 0, timer = 0, said = [], ready = 0;
  const q = (v) => root.querySelector(v);
  // Either a whole script, or some pages one after the other and what can be done after the last one.
  function begin(way) {
    const { pages, actions } = way;
    o = pages ? { ...way, first: 0, steps: pages.map((v, i) => ({ known: way.known !== false, mood: "calm", ...v, you: i < pages.length - 1 ? [{ text: v.next || "Дальше", to: i + 1, mute: !v.next }] : actions.map(([text, run]) => ({ text, run })) })) } : way;
    said = [];
    you = "";
    face?.show(o.k);
    go(o.first, true);
  }
  function go(to, first) {
    id = to;
    now = o.steps[to];
    voice = spell(bind(now.he));
    began = performance.now();
    shown = false;
    next = 0;
    clearTimeout(timer);
    timer = setTimeout(all, voice.long);
    if (now.seal) play("deal");
    if (!first) fill();
  }
  // Everything is there at once.
  function all() {
    clearTimeout(timer);
    if (shown) return;
    shown = true;
    ready = performance.now();
    q(".talk")?.classList.add("told");
  }
  const plate = () => (now.known ? "<h1>" + nameOf(o.k) + "<small>" + jobOf(o.k) + "</small></h1>" : "<h1>Незнакомец</h1>");
  // Letters keep together in words, so that no line breaks inside of one.
  const letters = () => { let i = 0; return bind(now.he).split(" ").map((w) => { const s = "<span>" + [...w].map(() => { const { c, t } = voice.list[i++]; return '<i style="--t:' + Math.round(t) + 'ms">' + c + "</i>"; }).join("") + "</span>"; i++; return s; }).join(" "); };
  const words = () => plate() + (you ? '<p class="you">' + you + "</p>" : "") + '<p class="he" aria-label="' + now.he + '">' + letters() + "</p>" + (now.note ? '<p class="gift">' + (now.art ? art(now.art) : "") + "<span>" + now.note + "</span></p>" : "") +
    '<div class="answers' + (o.pages ? " row" : "") + '">' + now.you.map((v, i) => '<button data-op="talk:' + i + '" style="--i:' + i + '" class="' + (v.to === undefined || !o.steps[v.to] ? "gold" : "") + '">' + bind(v.text) + "</button>").join("") + "</div>";
  const seal = () => (now.seal ? '<div class="seal"><small>Теперь с вами</small><b>' + nameOf(o.k) + ", " + jobOf(o.k) + "</b><em>+" + AGREED + " опыта</em></div>" : "");
  function fill() {
    const box = q(".talk");
    if (!box) return;
    box.classList.remove("told");
    // The old letters are gone at once, the new ones start from the beginning.
    q(".said").innerHTML = words();
    q(".seal")?.remove();
    if (now.seal) box.insertAdjacentHTML("beforeend", seal());
    if (!o.skip || now.seal || id === "plan") q(".skip")?.remove();
  }
  function answer(i) {
    const v = now.you[i];
    if (!v) return;
    clearTimeout(timer);
    if (v.tone) said.push(v.tone);
    play("click");
    if (o.steps[v.to]) { you = v.mute ? "" : v.text; return go(v.to); }
    const { over } = o, done = v.run || (over && (() => over(said)));
    close();
    done?.();
  }
  return {
    begin,
    // How he looks and speaks at this moment, for his face.
    get mood() { return now?.mood || "calm"; },
    get k() { return o?.k; },
    view: () => '<section class="talk' + (shown ? " told" : "") + '"><canvas class="bust" aria-hidden="true"></canvas><div class="said">' + words() + "</div>" + seal() + (o.skip && !now.seal ? '<button class="skip" data-op="talk:skip">Пропустить' + glyph("next") + "</button>" : "") + "</section>",
    // A tap: on an answer, on the button in the corner, or anywhere, then all of it is there at once. finger: a real one, and
    // not a key or a test. What it leaves behind after the last tap is no answer.
    run(a, finger) {
      if (a === "skip") return go(o.skip);
      if (a === "all" || (finger && !shown)) return all();
      if (finger && performance.now() - ready < 220) return;
      answer(+a);
    },
    key(k) {
      if (!shown) return all();
      const i = /^(Digit|Numpad)[1-9]$/.test(k) ? +k.slice(-1) - 1 : ["Space", "Enter", "KeyE"].includes(k) ? 0 : -1;
      if (i >= 0) answer(i);
    },
    // In every picture: his face, and a sound for every syllable.
    step(dt) {
      if (!now) return;
      const t = performance.now() - began, { list } = voice;
      let open = 0;
      if (!shown) {
        const i = list.findIndex((v) => v.t > t), at = list[(i < 0 ? list.length : i) - 1];
        open = at?.open || 0;
        if (at?.open === 1 && t > next) {
          next = t + 78;
          const rest = list.length - list.indexOf(at), asks = now.he.slice(list.indexOf(at)).match(/[.!?]/)?.[0] === "?";
          play("voice", 0.5, [o.k, asks ? 1 + Math.max(0, 0.3 - rest * 0.012) : 1.06 - 0.12 * Math.min(1, list.indexOf(at) / list.length)]);
        }
      }
      face?.draw(q(".bust"), dt, { mood: now.mood || "calm", open, talks: !shown });
    },
  };
}
