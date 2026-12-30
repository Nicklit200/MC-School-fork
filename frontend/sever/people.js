// The people of the village. Places and persons are two things: who sits in the lodge, in the adit or in the cage is drawn
// anew in every game, and nobody knows his name and his trade before he lives at the base.
// Only rules and words, no picture, so that tests can cover them.
import { FOLK, PRINTS, SPOT, STEPS } from "./data.js";
import { built, levelOf } from "./inventory.js";
import { lockOf } from "./roads.js";
import { WHOLE, got, next } from "./wheels.js";

// ---------- who sits where ----------
// Whoever is at home already, or is on his way, is no longer drawn. Those the player has been told about stay where they
// were said to be.
export function draw(s, dice = Math.random) {
  // The mechanic is drawn with the others as soon as there is a fourth place.
  const cast = {}, places = Object.keys(SPOT), all = Object.keys(FOLK).filter((k) => k !== "mechanic" || places.length > 3 || s.folk?.[k]);
  for (const [p, k] of Object.entries(s.cast || {})) if (SPOT[p] && FOLK[k] && !Object.values(cast).includes(k)) cast[p] = k;
  // Before there was a draw everybody had his own place.
  for (const k of all) if (!Object.values(cast).includes(k) && (s.folk[k] || s.follow?.k === k || s.count["out:" + k] || (k === "gunsmith" && s.count.call))) { const p = places.find((v) => SPOT[v].first === k); if (!cast[p]) cast[p] = k; }
  const rest = all.filter((k) => !Object.values(cast).includes(k));
  for (const p of places) if (!cast[p] && rest.length) cast[p] = rest.splice(Math.floor(dice() * rest.length), 1)[0];
  return cast;
}
export const spotOf = (s, k) => Object.keys(s.cast).find((p) => s.cast[p] === k);
// He sits where he was found last, and nobody has got him out yet.
export const waits = (s, k) => !!spotOf(s, k) && !s.folk[k] && s.follow?.k !== k;
// He was led out once, but not home: the way in is free now, and he waits inside.
export const open = (s, k) => !!s.count["out:" + k];
// Whether somebody has made himself heard from there already.
export const heard = (p) => (p === "cell" ? "call" : "call:" + p);
// He lives here, but he has not told yet who he is: first he wants to know where he may sleep.
export const guest = (s, k) => !!s.folk[k]?.raw;
// He has a place of his own and works for him.
export const lives = (s, k) => !!s.folk[k] && !guest(s, k);
// They have talked after he was free: since then his name and his trade are known.
export const met = (s, k) => (s.follow?.k === k ? !!s.follow.met : !!s.folk[k] && (!guest(s, k) || !!s.folk[k].met));
export const nameOf = (s, k) => (met(s, k) ? FOLK[k].name : "Незнакомец");
export const jobOf = (s, k) => (met(s, k) ? FOLK[k].job : "");

const SMOKE = STEPS.findIndex((v) => v.tasks.some((t) => t.key === "craft:spear")), at = (s, p) => s.cast[p], calm = (s) => Object.keys(FOLK).every((k) => !guest(s, k)) && !s.follow;
// When somebody can be heard from there. One after the other: the next one only when the one before has a roof.
const HEARD = {
  lodge: (s) => s.step >= SMOKE || !!built(s, "saw"),
  adit: (s) => !!built(s, "furnace") && !lockOf(s, 2) && !waits(s, at(s, "lodge")),
  cell: (s) => !!built(s, "bench") && !lockOf(s, 3) && (!!built(s, "bike") || !!s.count["zone:3"]) && !waits(s, at(s, "lodge")),
};
// Somebody waits there and can be heard. Who has been heard once does not fall silent.
export const calling = (s, p) => waits(s, at(s, p)) && (!!s.count[heard(p)] || HEARD[p](s));
// Who makes himself heard from this place of the map.
export const caller = (s, zone) => Object.keys(SPOT).find((p) => SPOT[p].zone === zone && s.count[heard(p)] && calling(s, p)) || null;

// What those who live here ask for, one thing after the other: his station made better, then the thing he is proud of.
const made = (s, k) => s.count["craft:" + k] > 0;
const WAY = {
  gunsmith(s) {
    if (!built(s, "gunbench")) return { id: "bench", text: "Построить оружейный верстак", goal: "build:gunbench" };
    if (levelOf(s, "gunbench") < 2) return { id: "up2", text: "Улучшить оружейный верстак", goal: "up:gunbench" };
    if (!made(s, "crossbow") && !made(s, "smg")) return { id: "arm", text: "Собрать арбалет или автомат", goal: "craft:crossbow" };
    if (s.prints.length < PRINTS) return { id: "prints", text: "Найти части схемы минигана", p: s.prints.length, n: PRINTS, goal: "print:" + [1, 2, 3].find((z) => !s.prints.includes(z)) };
    if (levelOf(s, "gunbench") < 3) return { id: "up3", text: "Улучшить верстак до 3 уровня", goal: "up:gunbench" };
    return made(s, "minigun") ? null : { id: "mini", text: "Собрать миниган", goal: "craft:minigun" };
  },
  carpenter(s) {
    if (!built(s, "saw")) return { id: "bench", text: "Построить столярный стол", goal: "build:saw" };
    if (levelOf(s, "saw") < 2) return { id: "up2", text: "Улучшить столярный стол", goal: "up:saw" };
    if (!made(s, "chainsaw")) return { id: "saw", text: "Собрать бензопилу", goal: "craft:chainsaw" };
    return levelOf(s, "house") < 2 ? { id: "house", text: "Укрепить дом", goal: "up:house" } : null;
  },
  smelter(s) {
    if (!built(s, "furnace")) return { id: "bench", text: "Построить плавильную печь", goal: "build:furnace" };
    if (levelOf(s, "furnace") < 2) return { id: "up2", text: "Улучшить плавильную печь", goal: "up:furnace" };
    if (!made(s, "titanbar")) return { id: "titan", text: "Выплавить титан", goal: "craft:titanbar" };
    if (!made(s, "titanpick") && !made(s, "blade")) return { id: "tool", text: "Сделать титановую кирку", goal: "craft:titanpick" };
    return built(s, "mine") ? null : { id: "mine", text: "Построить шахту", goal: "build:mine" };
  },
  mechanic(s) {
    if (!built(s, "garage")) return { id: "bench", text: "Построить гараж", goal: "build:garage" };
    if (levelOf(s, "garage") < 2) return { id: "up2", text: "Улучшить гараж", goal: "up:garage" };
    if (next(s)) return { id: "parts", text: "Найти части мотоцикла", p: got(s), n: WHOLE, goal: "part:" + next(s) };
    return built(s, "moto") ? null : { id: "moto", text: "Собрать мотоцикл", goal: "build:moto" };
  },
};
// What this one is after now, or nothing.
export function line(s, k) {
  if (s.follow?.k === k) return { line: "lead", title: nameOf(s, k), who: k, id: "lead", text: "Пробиться к тропе вместе", goal: "zone:0" };
  const p = FOLK[k], e = s.folk[k] && !guest(s, k) && WAY[k](s);
  return e ? { line: p.line, title: p.title, who: k, ...e } : null;
}
// Somebody out there, seen from here: nobody knows who it is.
export const signal = (s, p) => (calling(s, p) ? { line: p, title: SPOT[p].title, spot: p, id: "find", text: SPOT[p].text, goal: p + ":" + SPOT[p].zone } : null);
export const lines = (s) => [...Object.keys(FOLK).map((k) => line(s, k)), ...Object.keys(SPOT).map((p) => signal(s, p))].filter(Boolean);
export const rested = calm;

// ---------- what they say ----------
const HURT = " Он сам пойдёт к тропе, по которой вы пришли. Держите зомби подальше от него. Если он упадёт, подойдите и поднимите его.", ONE = " Зомби бросаются и на него. Если он упадёт, подойдите и поднимите его.";
// What belongs to the place, whoever sits in it. call: title, text and answer of the first sign of him. post: what the hand
// says before a signpost, afar: the card of that place on the map, door: at the first blow, half way, and when it is quiet.
export const WORDS = {
  lodge: {
    call: ["Дым над бором", "Над Сосновым бором второй день поднимается ровный дым. Это не пожар: кто-то топит печь. Там живой человек.", "Пойду посмотрю"],
    news: "Над Сосновым бором дым: кто-то топит печь. Там живой человек.",
    soon: "Над Сосновым бором теперь бывает дым: там кто-то живой. Дойдите до бора.",
    smell: "Дымом тянет. Кто-то топит печь.", post: "Указатель: сторожка лесника", afar: "Над лесом дым. Там кто-то живой",
    open: "Сторожка: прорубить дверь", busy: "Рублю доски...", need: "Заколочено: нужен топор или лом", enter: "Позвать его",
    door: ["Кто там? Живые? Руби, я отойду!", "Слышишь? Из леса идут. Отбейся, дверь подождёт.", "Тихо. Руби дальше, немного осталось."],
    free: "«На совесть заколотил, сам потом выйти не смог. Тише... Стук весь бор слышал».",
    again: "«Думал, уже не дождусь. Дверь я больше не заколачиваю, пошли».",
  },
  adit: {
    call: ["Стук из карьера", "Со стороны карьера ветер приносит стук: три удара, тишина, опять три. Так бьют по рельсу. В карьере есть старая штольня, и кого-то в ней завалило.", "Пойду на стук"],
    smell: "Стучат по рельсу. Где-то под скалой.", post: "Рельсы ведут к штольне", afar: "Из карьера стучат. Там кто-то живой",
    open: "Завал: разобрать киркой", busy: "Разбираю завал...", need: "Завал: нужна кирка", enter: "Позвать его",
    door: ["Слышу! Бей, я с этой стороны помогу!", "Погоди! По рельсам топот, гости к тебе.", "Давай дальше. Я уже вижу свет."],
    free: "«Воздух... Я уж думал, мертвецы копают, а тут человек. Третий день по рельсу стучу».",
    again: "«Снова ты? Я уж собрался сам идти. Пошли».",
  },
  cell: {
    call: ["Голос в эфире", "Старый приёмник на верстаке вдруг хрипит: «...в депо... сижу в клетке... замок ржавый, голыми руками не взять... если кто слышит...» Дальше только шум.", "Пойду за ним"],
    smell: "Кто-то стучит по железу. Он ещё жив.", post: "", afar: "В эфире был голос. Там кто-то живой",
    open: "Сбить замок", busy: "Сбиваю замок...", need: "Ржавый замок: нужен лом или пила", enter: "Позвать его",
    // With the disc saw, without a disc for it, and what he says to himself when he has neither.
    cut: "Спилить замок", saw: "Пилю замок...", disc: "Для пилы нужен отрезной диск", lack: "Голыми руками не взять. Надо выковать лом на верстаке.",
    door: ["Живой! Бей по замку, он ржавый!", "Сзади! Они идут!", "Ещё немного. Дужка уже гнётся."],
    free: "«Думал, уже никто не придёт. Тише... Они слышали замок».",
    again: "«Опять ты? Хорошо. Второй раз я уже не удивлюсь».",
  },
};
export const lead = (p, again) => WORDS[p][again ? "again" : "free"] + (again ? ONE : HURT);
// The first words at home, before anybody knows who he is.
export const ARRIVED = ["Незнакомец у вас дома", "«Крыша, колодец, костёр... Я уж забыл, что так бывает. Где мне поставить палатку? Скажи, а я потом расскажу, чем могу быть полезен».", "Выбрать место для палатки"];
// What belongs to the person. gives: what he puts into the hands of the hero when he is free, and what he says to it.
// who: who he is, told at the fire when his tent stands. opens: what that is good for. bare: both, when the station he works
// at has not been built yet. gifts: what he says to a thing he has put on the shelf, "" for all the others.
export const TALK = {
  gunsmith: {
    gives: "«Держи мой автомат. Долго он не протянет, береги».",
    who: "«Хорошее место. Меня Семёном зовут. До всего этого я чинил оружие, и руки ещё помнят. Приноси сталь, дубовые доски и пластик, переделаем твой верстак».",
    opens: "Теперь оружейный верстак можно улучшить: будут арбалет и автомат, а потом и миниган.",
    bare: "«Хорошее место. Меня Семёном зовут. До всего этого я чинил оружие, и руки ещё помнят. Поставь оружейный верстак, и я покажу, на что он способен». Когда верстак будет стоять, его можно будет улучшить: арбалет, автомат, а потом и миниган.",
    bench: "Поставь оружейный верстак, тогда и поговорим.",
    up2: "Для верстака нужны сталь, дубовые доски, пластик и болты. Дубы растут на ферме, пластик ищи в ящиках карьера.",
    arm: "Верстак готов. Арбалет тихий, с ним хорошо подкрадываться. Автомат для тех, кто не прячется.",
    prints: "Когда-то я видел схему минигана. Её разорвали на три части: одна в бору, одна в карьере, одна в депо. Ищи синий тубус, рядом всегда стоит громила.",
    up3: "Схема целая! Неси материалы, поднимем верстак до 3 уровня.",
    mini: "Осталось собрать миниган. Тяжёлый будет, зверь.",
    last: "Лучше этого я уже ничего не соберу. Береги себя.",
    horde: "Хорошо стреляли. Я слушал из палатки.",
    ask: "Что нужно для верстака", gifts: { "": "Выточил тебе деталь. Лежит на полке." },
  },
  carpenter: {
    gives: "«Держи мою пилу. Бензина на дне, но на этих хватит. Держи кнопку, и она работает».",
    who: "«Хорошее место, ровное. Егор меня зовут, я плотник. Дом у тебя крепкий, только щели в палец. Неси сталь, берёзовые доски, болты и изоленту, переделаем твой стол. Соберём новую пилу, мотор у меня есть».",
    opens: "Теперь можно улучшить столярный стол, собрать бензопилу и укрепить дом.",
    bare: "«Хорошее место, ровное. Егор меня зовут, я плотник. Дом у тебя крепкий, только щели в палец. Поставь столярный стол, и соберём новую пилу: мотор у меня есть». Когда стол будет стоять, его можно будет улучшить, а потом собрать бензопилу и укрепить дом.",
    bench: "Без стола я не плотник, а гость. Нужны брёвна, гвозди и немного руды. Руда рыжая, в карьере.",
    up2: "Столу нужны сталь, берёзовые доски, болты и изолента. Берёза растёт в бору, сталь варят из железа и угля.",
    saw: "Стол теперь что надо. Мотор есть, неси сталь, пружину, пластик и медь. И помни: пилу слышит весь лес.",
    old: "Стол теперь что надо. Мотор пока сидит в старой пиле: допили её до конца. И неси сталь, пружину, пластик и медь.",
    house: "Теперь возьмёмся за дом. Подойди к доске с планами, я там всё нарисовал.",
    last: "Стены не скрипят, вода сама идёт. Давно я так не спал.",
    horde: "Слышишь? Тишина. А стены стоят.",
    ask: "Что нужно для стола", gifts: { nails: "Гвоздей тебе надёргал. Лежат на полке.", "": "Напилил тебе досок. Лежат на полке." },
  },
  mechanic: {
    gives: "«Держи ключ. Им я и гайки крутил, и черепа. Мне другой выкуешь».",
    who: "«Ну, хозяйство вижу. Михалыч я, механик. Всё, что ездит, у меня поедет. Гараж есть, только тесный. Неси сталь, дубовые доски, пластик и болты, сделаем подъёмник».",
    opens: "Теперь гараж можно улучшить, а потом собрать в нём мотоцикл.",
    bare: "«Ну, хозяйство вижу. Михалыч я, механик. Всё, что ездит, у меня поедет. Поставь гараж, под открытым небом я гайки терять не буду». Когда гараж будет стоять, его можно будет улучшить и собрать в нём мотоцикл.",
    bench: "Гараж нужен. Крыша, стены и чтобы ключи не ржавели.",
    up2: "Подъёмник, лампа, верстак. Неси сталь, дубовые доски, пластик, болты и изоленту.",
    parts: "Рама на ферме, бак в депо, колёса в больнице, двигатель в городке. Привезёшь, соберу зверя.",
    moto: "Всё на месте, я уже примерил. Неси сталь, болты, изоленту и аккумулятор, и он зарычит.",
    last: "Мурлычет, слышишь? Не мотор, а кот.",
    horde: "Отбились? А я под машиной лежал, думал, гроза.",
    ask: "Что нужно для гаража", gifts: { tape: "Изоленту нашёл. На ней полмира держится.", fuel: "Слил тебе канистру. Не спрашивай откуда.", "": "Болтов тебе насыпал. Лежат на полке." },
  },
  smelter: {
    gives: "«Держи клинок. Титановый, сам выковал. Зазубрился, но режет».",
    who: "«Хорошее место, земля тёплая. Я Тимур, руду плавил всю жизнь. Печка у тебя есть, только жар слабый, титан его не заметит. Неси сталь, известняк, медь и уголь, переложу её заново».",
    opens: "Теперь можно улучшить плавильную печь, добывать титан и построить шахту.",
    bare: "«Хорошее место, земля тёплая. Я Тимур, руду плавил всю жизнь. Поставь печь, а я научу её плавить титан». Когда печь будет стоять, её можно будет улучшить, а потом добывать титан и построить шахту.",
    bench: "Поставь плавильную печь, тогда и начнём.",
    up2: "Печке нужны сталь, известняк, слитки меди и уголь. Камня не жалей, он держит жар.",
    titan: "В карьере ищи серебристые жилы, их всего три. Бить долго, зато вещь из титана переживёт хозяина.",
    tool: "Титан есть. Начни с кирки, ей работы больше. Клинок потом, когда слитки останутся.",
    mine: "Во дворе под камнем руда, я такое чую. Неси брёвна, доски, сталь, болты и верёвку. Вагонетка сама довезёт до склада.",
    last: "Печь гудит, вагонетка катится. Живём.",
    horde: "Шумные у тебя соседи.",
    ask: "Что нужно для печи", gifts: { coal: "Угля тебе отложил. Лежит на полке.", "": "Отлил тебе слитков. Лежат на полке." },
  },
};
