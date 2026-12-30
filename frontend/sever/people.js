// The people of the village: who waits where, what they ask for, what they open, and what they say.
// Only rules and words, no picture, so that tests can cover them.
import { FOLK, PRINTS } from "./data.js";
import { built, levelOf } from "./inventory.js";
import { lockOf } from "./roads.js";

// He sits where he was found last, and nobody has got him out yet.
export const waits = (s, k) => !FOLK[k].soon && !s.folk[k] && s.follow?.k !== k;
// Whether he has made himself heard already.
export const heard = (k) => (k === "gunsmith" ? "call" : "call:" + k);

// The way of each of them, read from the state, so that any game can join: found, brought home, his station made better,
// the thing he is proud of.
const made = (s, k) => s.count["craft:" + k] > 0;
const WAY = {
  gunsmith(s) {
    if (waits(s, "gunsmith")) return built(s, "gunbench") ? { id: "find", text: "Освободить оружейника в депо", goal: "cell:3" } : null;
    if (!built(s, "gunbench")) return { id: "bench", text: "Построить оружейный верстак", goal: "build:gunbench" };
    if (levelOf(s, "gunbench") < 2) return { id: "up2", text: "Улучшить оружейный верстак", goal: "up:gunbench" };
    if (!made(s, "crossbow") && !made(s, "smg")) return { id: "arm", text: "Собрать арбалет или автомат", goal: "craft:crossbow" };
    if (s.prints.length < PRINTS) return { id: "prints", text: "Найти части схемы минигана", p: s.prints.length, n: PRINTS, goal: "print:" + [1, 2, 3].find((z) => !s.prints.includes(z)) };
    if (levelOf(s, "gunbench") < 3) return { id: "up3", text: "Улучшить верстак до 3 уровня", goal: "up:gunbench" };
    return made(s, "minigun") ? null : { id: "mini", text: "Собрать миниган", goal: "craft:minigun" };
  },
  carpenter(s) {
    if (waits(s, "carpenter")) return built(s, "saw") && !lockOf(s, 1) ? { id: "find", text: "Найти, кто подаёт дым в бору", goal: "lodge:1" } : null;
    if (!built(s, "saw")) return { id: "bench", text: "Построить столярный стол", goal: "build:saw" };
    if (levelOf(s, "saw") < 2) return { id: "up2", text: "Улучшить столярный стол", goal: "up:saw" };
    if (!made(s, "chainsaw")) return { id: "saw", text: "Собрать бензопилу", goal: "craft:chainsaw" };
    return levelOf(s, "house") < 2 ? { id: "house", text: "Построить крепкий дом", goal: "up:house" } : null;
  },
  smelter(s) {
    if (waits(s, "smelter")) return built(s, "furnace") && s.folk.carpenter && !lockOf(s, 2) ? { id: "find", text: "Найти, кто стучит в карьере", goal: "adit:2" } : null;
    if (!built(s, "furnace")) return { id: "bench", text: "Построить плавильную печь", goal: "build:furnace" };
    if (levelOf(s, "furnace") < 2) return { id: "up2", text: "Улучшить плавильную печь", goal: "up:furnace" };
    if (!built(s, "mine")) return { id: "mine", text: "Построить шахту во дворе", goal: "build:mine" };
    return made(s, "titanbar") ? null : { id: "titan", text: "Выплавить титан", goal: "craft:titanbar" };
  },
};
// What this one is after now, or nothing: not heard of yet, or everything done.
export function line(s, k) {
  const p = FOLK[k], at = p.soon ? null : s.follow?.k === k ? { id: "lead", text: "Довести " + p.of + " домой", goal: "zone:0" } : WAY[k](s);
  return at && { line: p.line, title: p.title, who: k, ...at };
}
// Who makes himself heard from this place, and nobody has come yet.
export const caller = (s, zone) => Object.keys(FOLK).find((k) => { const e = s.count[heard(k)] && line(s, k); return e?.id === "find" && +e.goal.split(":")[1] === zone; });
export const lines = (s) => Object.keys(FOLK).map((k) => line(s, k)).filter(Boolean);

// ---------- what they say ----------
const HURT = " Зомби могут напасть и на него. Если он упадёт, подойдите и поднимите его.", MARK = " Нажмите на задание слева, чтобы метка вела к нему.";
export const TALK = {
  gunsmith: {
    call: ["Голос в эфире", "Из старого приёмника на верстаке хрипит голос: «Меня зовут Семён, я оружейник. Сижу под замком в грузовом депо, в клетке у восточного забора. Вокруг мертвецы. Если кто слышит, вытащите меня»." + MARK, "Пойду за ним"],
    open: "Сбить замок", busy: "Сбиваю замок...",
    free: "«Думал, уже никто не придёт. Тише... Они слышали замок. Веди меня к зелёной границе, я за тобой»." + HURT,
    meet: "«Крыша будет, а руки у меня на месте. Поставлю палатку, потом срублю себе дом. Приноси сталь, дубовые доски и пластик, переделаем твой верстак. Соберём арбалет и автомат». Теперь оружейный верстак можно улучшить до 2 уровня.",
    bench: "Поставь оружейный верстак, тогда и поговорим.",
    up2: "Для верстака нужны сталь, дубовые доски, пластик и болты. Пластик ищи в ящиках депо и карьера.",
    arm: "Верстак готов. Арбалет тихий, с ним хорошо подкрадываться. Автомат для тех, кто не прячется.",
    prints: "Когда-то я видел схему минигана. Её разорвали на три части: одна в бору, одна в карьере, одна в депо. Ищи синий тубус, рядом всегда стоит громила.",
    up3: "Схема целая! Неси материалы, поднимем верстак до 3 уровня.",
    mini: "Осталось собрать миниган. Тяжёлый будет, зверь.",
    last: "Лучше этого я уже ничего не соберу. Береги себя.",
    ask: "Что нужно для верстака", take: "Взять деталь: ", gift: "Он выточил деталь для вашего нового оружия.", later: "Следующая деталь для оружия ещё не готова, загляните позже.",
  },
  carpenter: {
    call: ["Дым над бором", "Над Сосновым бором второй день стоит дым. Ровный, как из печной трубы. Лес так не горит: там кто-то живой подаёт знак." + MARK, "Пойду на дым"],
    open: "Сторожка: прорубить дверь", busy: "Рублю доски...", need: "Заколочено: нужен топор или лом",
    // What he smells when he comes into the wood, the post at the path, the card on the map.
    smell: "Дымом тянет. Кто-то топит печь.", post: "Указатель: сторожка лесника", afar: "Над лесом дым. Там кто-то живой",
    // Through the door: at the first blow, half way, and when it is quiet again.
    door: ["Кто там? Живые? Руби, я отойду!", "Слышишь? Из леса идут. Отбейся, дверь подождёт.", "Тихо. Руби дальше, немного осталось."],
    // With his old saw, without it, and when he has been fetched once before.
    free: "«На совесть заколотил, сам потом выйти не смог. Держи мою пилу, бензина на дне, но на этих хватит. И веди домой, я за тобой». Держите кнопку удара, и пила работает. Если Егор упадёт, подойдите и поднимите его.",
    bare: "«На совесть заколотил, сам потом выйти не смог. Тише... Топор весь бор слышал. Веди меня к зелёной границе, я за тобой. Только мотор от пилы прихвачу»." + HURT,
    call2: "Сторожка: позвать Егора", again: "Думал, уже не дождусь. Дверь я больше не заколачиваю, пошли.",
    meet: "«Двор хороший, а дом держится на честном слове. Поставлю палатку, потом срублю себе избу. Мотор от моей старой пилы уже лежит у тебя на складе. Укрепим столярный стол, и соберу тебе бензопилу». Теперь столярный стол можно улучшить до 2 уровня.",
    bench: "Поставь столярный стол. Без него я как без рук.",
    up2: "Столу нужны сталь, берёзовые доски, болты и изолента. Тогда он выдержит большую пилу.",
    saw: "Стол готов. Для бензопилы нужны мотор, сталь, пружина, медь и пластик. Пластик ищи в ящиках депо и карьера.",
    house: "Теперь возьмёмся за твой дом. Подойди к доске с планами, там всё нарисовано. Дубы растут на Тихой ферме.",
    last: "Дом крепкий, пила рычит. Что ещё человеку надо? Береги себя.",
    ask: "Что нужно для стола", take: "Взять: ", gift: "Он напилил для вас досок.", later: "Следующие доски ещё не готовы, загляните позже.",
  },
  smelter: {
    call: ["Стук из карьера", "Из Ржавого карьера доносится звон: три удара, пауза, снова три. Так бьют по рельсу, когда зовут на помощь." + MARK, "Пойду на звук"],
    open: "Разбить завал", busy: "Разбиваю завал...", need: "Проход завален камнем: нужна кирка",
    free: "«Воздуха оставалось на час, не больше. Я уже перестал считать удары. Выводи меня отсюда, я иду следом»." + HURT,
    meet: "«Печь у тебя слабая, но это поправимо. Поставлю палатку, потом и дом. В карьере я нашёл титан, теперь ты его тоже увидишь. А ещё выкопаем шахту прямо во дворе». Теперь плавильную печь можно улучшить до 2 уровня.",
    bench: "Поставь плавильную печь, тогда и начнём.",
    up2: "Печи нужны сталь, известняк, медь и уголь. Тогда она возьмёт и титан.",
    mine: "Рыть будем прямо во дворе. Построй шахту, и руда сама пойдёт на склад.",
    titan: "В карьере три титановые жилы, они голубые. Принеси руду, и выплавим первый слиток.",
    last: "Металл хороший, работа есть. Береги себя.",
    ask: "Что нужно для печи", take: "Взять: ", gift: "Он выплавил для вас металл.", later: "Следующая плавка ещё не готова, загляните позже.",
  },
};
