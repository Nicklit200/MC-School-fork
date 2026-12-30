// What the people say to each other and to him while they go about their day. Only words and when they fit, no picture.
// Семён is a gruff gunsmith, Егор a warm and slow carpenter, Тимур a dry smelter. They say "ты". Nothing here may depend on
// whether the hero is a man or a woman.
import { FORT } from "./data.js";
import { built, current, fortHp, maxHp } from "./inventory.js";
import { room, used } from "./stock.js";
import { line } from "./people.js";

const S = "gunsmith", E = "carpenter", T = "smelter";
// What is going on, read from the state once for every talk. news: what has just happened, homes: who is still building his.
// fought: who has broken through to the path side by side with the hero, and not only walked home as in older games.
export function mood(s, news = "", homes = []) {
  // Where somebody was found is another place in every game.
  const from = (k) => Object.keys(s.cast || {}).find((p) => s.cast[p] === k) || { [S]: "cell", [E]: "lodge", [T]: "adit" }[k];
  const all = room(s), n = used(s), forts = s.built.filter((b) => FORT.includes(b.t)), made = (k) => s.count["craft:" + k] > 0, step = (k) => (s.folk[k] ? line(s, k)?.id : "");
  return {
    news, full: !!s.count["open:chest"] && n >= all * 0.9, empty: !!s.count["open:chest"] && n <= Math.max(3, all * 0.2),
    hungry: s.food < 40, thirsty: s.water < 40, hurt: s.hp < maxHp(s) * 0.6, strong: s.home.grade > 0, chainsaw: made("chainsaw"), minigun: made("minigun"), mine: !!built(s, "mine"), titan: made("titanbar"),
    walls: forts.length > 0, cracked: forts.some((b) => b.hp < fortHp(b, s) * 0.6), won: s.hordes > 0, siren: !!built(s, "siren"), bare: !s.gear.gun, few: !!s.gear.gun && s.gear.gun.w < 8,
    furnace: !!built(s, "furnace"), builds: (k) => homes.includes(k), step, from, here: (k) => !!s.folk[k] && !s.folk[k].raw, fought: (k) => !!s.count["way:" + k], task: (k) => !!current(s)?.tasks.some((t) => t.key === k),
  };
}
// Every one: who says what, one after the other, and when it fits. Without a condition it always does.
const talk = (when, ...say) => ({ when, say });
export const TALKS = [
  // ---------- the gunsmith and the carpenter ----------
  talk(null, [S, "Егор, ты вообще спишь?"], [E, "Щели доделаю и посплю."]),
  talk(null, [E, "Семён, не хлопай дверью. Петли живые."], [S, "Петли железные. Потерпят."]),
  talk(null, [S, "Кто гвозди по двору раскидал?"], [E, "Не раскидал, а разложил."]),
  talk(null, [E, "Слышишь, как сосна поёт?"], [S, "Лучше сосна, чем мертвецы."]),
  talk(null, [S, "Опять с рассвета стучишь?"], [E, "Надо же чем-то твой храп перебить."]),
  talk(null, [E, "Приклад из берёзы хочешь?"], [S, "Хочу. Только без петушков."]),
  talk(null, [E, "Чаю бы сейчас. С мёдом."], [S, "Смазки бы сейчас. Без мёда."]),
  talk(null, [S, "Доску держи ровно."], [E, "Она ровная. Это двор косой."]),
  talk(null, [E, "Ты хоть раз что-нибудь строил?"], [S, "Окоп. До сих пор стоит."]),
  talk(null, [E, "Чай с чабрецом будешь?"], [S, "А покрепче?"], [E, "С двумя чабрецами."]),
  talk(null, [S, "Топор у тебя тупой."], [E, "Он не тупой. Он вдумчивый."]),
  talk(null, [E, "Стул тебе сделал."], [S, "Я стоя люблю. Но спасибо."]),
  talk(null, [S, "Это ты утром пел?"], [E, "Я строгал. Рубанок пел."]),
  talk((q) => q.from(S) === "cell", [E, "Когда ты в последний раз отдыхал?"], [S, "В клетке. Два месяца."]),
  talk((q) => q.builds(E), [S, "Избу строишь или дворец?"], [E, "Избу. Но с характером."]),
  talk((q) => q.builds(S), [E, "Угол у тебя гуляет."], [S, "Нагуляется и встанет."]),
  talk((q) => q.strong, [E, "Дом теперь сто лет простоит."], [S, "Мне бы до пятницы."]),
  talk((q) => !q.strong, [S, "Дом скрипит, как мои колени."], [E, "Дом починим. Колени береги."]),
  talk((q) => q.chainsaw, [S, "От твоей пилы мёртвые встают."], [E, "Встанут. И тут же лягут."]),
  talk((q) => q.won, [S, "Выстояли стены. Уважаю."], [E, "Доброе слово и бревну приятно."]),
  talk((q) => q.full, [E, "На полки уже ложку не положишь."], [S, "Ложку за голенище. Порох на полку."]),
  talk((q) => q.empty, [S, "На складе эхо гуляет."], [E, "Пусть гуляет. Полки крепкие."]),
  talk((q) => q.cracked, [S, "Видел стену? Еле дышит."], [E, "Вижу. Бревно ей надо, не доктора."]),
  talk((q) => q.minigun, [E, "Эта твоя штука весь лес скосит."], [S, "Лес не трону. Лес не кусается."]),
  talk((q) => q.fought(S), [E, "Говорят, первым делом ты выстрелил."], [S, "Сначала дело. Знакомство потом."]),
  talk((q) => q.fought(E), [S, "Тебя с пилой за три версты было слышно."], [E, "Так мы и не прятались. Мы прорывались."]),
  // ---------- the carpenter and the smelter ----------
  talk(null, [E, "Кто взял мой рубанок?"], [T, "Топить было нечем. Шучу."]),
  talk(null, [T, "Подай полено."], [E, "Это не полено. Это ножка стула."]),
  talk(null, [E, "Дерево тёплое. Не то что железо."], [T, "Моё железо теплее. Тысяча градусов."]),
  talk(null, [T, "Куда дым идёт?"], [E, "На север. Это к дождю."], [T, "А я думал, в трубу."]),
  talk(null, [E, "Ты хоть иногда улыбаешься?"], [T, "В прошлом году. Обжёгся."]),
  talk(null, [T, "Сколько раз кукушка кричала?"], [E, "Ни разу. Дятел перебил."]),
  talk(null, [E, "Сядь, передохни."], [T, "Сяду, когда металл остынет."]),
  talk(null, [E, "Песню бы спеть."], [T, "Лучше гвозди забей. Звук тот же."]),
  talk((q) => q.here(S), [E, "Тебе дверь на какую сторону?"], [T, "На ту, где нет Семёна."]),
  talk(null, [T, "Сколько весит твой дом?"], [E, "Душевно весит."], [T, "Запишу: много."]),
  talk(null, [E, "Смотри, какой закат."], [T, "Градусов восемьсот."]),
  talk(null, [T, "Дерево горит при трёхстах градусах."], [E, "Вот и держись от него подальше."]),
  talk(null, [E, "Подарю тебе ложку. Резную."], [T, "Расплавлю. Ах да, она деревянная."]),
  talk((q) => q.builds(T), [E, "Криво кладёшь камень."], [T, "Камень ровный. Земля круглая."]),
  talk((q) => q.builds(E), [T, "Дом из дерева. Смело."], [E, "Ты только с огнём не подходи."]),
  talk((q) => q.mine, [E, "Ты мне дом не подкопай."], [T, "Я копаю вниз. Дом стоит вверх."]),
  talk((q) => q.strong, [T, "Дом крепкий. А горит как?"], [E, "Даже не думай."]),
  talk((q) => q.full, [T, "Слитки класть некуда."], [E, "Сколотим полку. Дело доброе."]),
  talk((q) => q.empty, [E, "Полки пустые, аж грустно."], [T, "Зато пыль протирать легко."]),
  talk((q) => q.chainsaw, [T, "Пила громче моей печи."], [E, "Зато печь дрова ест, а пила даёт."]),
  talk((q) => q.won, [E, "Орда ушла, одни щепки остались."], [T, "Щепки мне. Печь голодная."]),
  talk((q) => q.fought(T), [E, "Страшно было к тропе пробиваться?"], [T, "Нет. Я считал удары. Сбился на сороковом."]),
  // ---------- the gunsmith and the smelter ----------
  talk(null, [T, "Порох от печки убери."], [S, "Печку от пороха убери."]),
  talk(null, [S, "Сталь у тебя мягкая."], [T, "Это масло. Сталь левее."]),
  talk(null, [T, "Ствол кривой."], [S, "Ствол прямой. Это ты криво стоишь."]),
  talk(null, [S, "Опять кашляешь?"], [T, "Это не я. Это печь."]),
  talk(null, [T, "Молоток нужен?"], [S, "Мне тишина нужна."], [T, "Тишину не куём."]),
  talk((q) => q.from(T) === "adit", [S, "Когда ты мылся последний раз?"], [T, "В карьере дождь был."]),
  talk(null, [T, "Что чинишь?"], [S, "Характер."], [T, "Деталей не хватит."]),
  talk(null, [T, "Ты во сне командуешь."], [S, "И как, слушаются?"], [T, "Печь погасла."]),
  talk(null, [T, "У тебя сажа в бороде."], [S, "У меня хоть борода есть."]),
  talk(null, [S, "Семь раз отмерь."], [T, "Я уже отлил. Меряй."]),
  talk(null, [S, "Жарко у тебя."], [T, "Это я ещё не начинал."]),
  talk(null, [S, "Дай гвоздь."], [T, "Тебе прямой или честный?"]),
  talk((q) => q.furnace, [S, "Печь потухла."], [T, "Не потухла. Задумалась."]),
  talk((q) => q.won, [T, "Шумные были соседи."], [S, "Были."]),
  talk((q) => q.mine, [S, "Земля под сапогами дрожит."], [T, "Вагонетка. Или мертвецы. Посмотрим."]),
  talk((q) => q.titan, [S, "Титан напильник не берёт."], [T, "Попроси вежливо."]),
  talk((q) => q.cracked, [S, "Стена просела."], [T, "Я тоже. Но меня не чинят."]),
  talk((q) => q.full, [S, "Железа на складе по горло."], [T, "По горло мало. Я высокий."]),
  talk((q) => q.empty, [T, "Плавить нечего."], [S, "Стрелять нечем. Здравствуй, сосед."]),
  talk((q) => q.minigun, [T, "Шесть стволов. Куда столько?"], [S, "Зубов у них больше."]),
  talk((q) => q.fought(S) && q.fought(T), [S, "Тебя как вытащили?"], [T, "Вежливо. Потом мы долго махали железом."]),
  // ---------- all three around the fire ----------
  talk((q) => q.fire, [E, "Может, споём?"], [S, "Нет."], [T, "Нет."]),
  talk((q) => q.fire, [E, "Хорошо у огня."], [S, "Дым в глаза."], [T, "Это не дым. Это уют."]),
  talk(null, [S, "Кто ночью дежурит?"], [T, "Печь."], [E, "И сверчок."]),
  talk(null, [E, "Хорошая у нас деревня."], [S, "Три дома и костёр."], [T, "Столица."]),
  talk((q) => q.fire && [S, E, T].every(q.fought), [E, "А ведь каждого из нас вывели."], [S, "Прорвались. Это другое."], [T, "Я шёл на запах костра."]),

  // ---------- the gunsmith alone, with the hero in sight ----------
  talk(null, [S, "Тихо сегодня. Не нравится мне это."]),
  talk(null, [S, "Порядок в стволе, порядок в голове."]),
  talk(null, [S, "Руки помнят. Глаза уже врут."]),
  talk(null, [S, "Мертвец тоже человек. Был."]),
  talk(null, [S, "Масло, ветошь и тишина. Больше ничего не надо."]),
  talk(null, [S, "Кто рано встаёт, тот первый стреляет."]),
  talk((q) => q.from(S) === "cell", [S, "В клетке я спал сидя. Тут хоть лечь можно."]),
  talk((q) => q.from(S) === "lodge", [S, "В сторожке мыши по мне маршировали. Строем."]),
  talk((q) => q.from(S) === "adit", [S, "В штольне тихо было. Как в хорошем сейфе."]),
  talk((q) => q.fought(S), [S, "Спина к спине. Так и надо ходить."]),
  talk((q) => q.fought(S) && q.from(S) === "lodge", [S, "Дверь сторожки до сих пор снится. Стучит."]),
  talk(null, [S, "Не свисти. Денег у нас и так нет."]),
  talk(null, [S, "Кашу маслом не испортишь. Затвор тоже."]),
  talk(null, [S, "Раньше я часы чинил. Потом время кончилось."]),
  talk(null, [S, "Сначала думай, потом стреляй. Или быстро думай."]),
  talk(null, [S, "Слышишь? Вот и я ничего не слышу. Хорошо."]),
  talk(null, [S, "Хороший нож молчит. Плохой хвастается."]),
  talk(null, [S, "Борода греет лучше печки. Проверено."]),
  talk(null, [S, "Ноги в тепле, ствол в сухости. И живём."]),
  talk(null, [S, "Завтра всё почищу ещё раз. На всякий случай."]),
  talk((q) => q.hungry, [S, "Твой живот у ворот слышно. Поешь."]),
  talk((q) => q.thirsty, [S, "Колодец рядом. Пей, пока вода есть."]),
  talk((q) => q.hurt, [S, "Перевяжись. Кровь они за версту чуют."]),
  talk((q) => q.bare, [S, "Без ствола за ворота? Смело. И глупо."]),
  talk((q) => q.few, [S, "Ствол на исходе. Готовь замену."]),
  talk((q) => q.cracked, [S, "Почини стену. Орда щели любит."]),
  talk((q) => q.full, [S, "Склад забит. Ещё полку ставь."]),
  talk((q) => q.empty, [S, "Полки голые. Стыдно в гости звать."]),
  talk((q) => q.siren, [S, "Сирену без нужды не трогай."]),
  talk((q) => q.step(S) === "up2", [S, "Пластик ищи в депо и карьере, в ящиках."]),
  talk((q) => q.step(S) === "arm", [S, "Верстак готов. Дело за арбалетом."]),
  talk((q) => q.step(S) === "prints", [S, "Где громила, там и синий тубус."]),
  talk((q) => q.step(S) === "up3", [S, "Схема целая. Верстак ждёт материал."]),
  talk((q) => q.step(S) === "mini", [S, "Миниган сам себя не соберёт."]),
  talk((q) => q.task("craft:pistol"), [S, "Ствол, затвор, пружина. Остальное вежливость."]),
  talk((q) => q.task("up"), [S, "Кирпич держит удар. Дерево только скрипит."]),
  talk((q) => q.task("build:siren"), [S, "Поставь сирену. Встретим гостей как надо."]),
  talk((q) => q.task("horde"), [S, "Стены, бинты, ствол. И только потом сирена."]),
  talk((q) => q.builds(S), [S, "Дом как ствол. Главное, без щелей."]),
  talk((q) => q.news === "home", [S, "С возвращением. Ничего не отвалилось?"]),
  talk((q) => q.news === "won", [S, "Хорошо отбились. Дальше будет хуже."]),
  // ---------- the carpenter alone ----------
  talk(null, [E, "Доска к доске, вот и дом."]),
  talk(null, [E, "Хорошо сегодня сосной пахнет."]),
  talk(null, [E, "Не спеши. Дерево спешки не любит."]),
  talk(null, [E, "Дед мерил семь раз. Я восемь."]),
  talk(null, [E, "Птицы вернулись. Значит, жить можно."]),
  talk(null, [E, "Стружку не выметай. Мягче ходить."]),
  talk(null, [E, "Хороший двор. Сюда бы качели."]),
  talk(null, [E, "Топор любит, когда его по имени зовут."]),
  talk(null, [E, "Щепка в пальце, зато дело в руках."]),
  talk(null, [E, "Дом без кота не дом. Где бы кота взять?"]),
  talk(null, [E, "Сучок в доске как родинка. Пусть будет."]),
  talk((q) => q.from(E) === "cell", [E, "В клетке одно железо было. Тоска без дерева."]),
  talk((q) => q.from(E) === "lodge", [E, "Сторожка добрая была. Дверь только жалко."]),
  talk((q) => q.from(E) === "adit", [E, "В штольне темно, как в дупле. Тут светло."]),
  talk((q) => q.fought(E), [E, "Хорошо мы тогда прорвались. Как по маслу."]),
  talk((q) => q.hungry, [E, "Садись к огню, поешь. Силы нужны."]),
  talk((q) => q.thirsty, [E, "Водички попей. Колодец добрый."]),
  talk((q) => q.hurt, [E, "Рана не сучок, сама не зарастёт. Перевяжи."]),
  talk((q) => q.full, [E, "Полки гнутся. Сколоти ещё одну."]),
  talk((q) => q.empty, [E, "Пусто на полках. А бор щедрый."]),
  talk((q) => q.cracked, [E, "Стенка раненая. Подлатай, пока тихо."]),
  talk((q) => q.strong, [E, "Слышишь? Не скрипит. Моя работа."]),
  talk((q) => q.chainsaw, [E, "Пила отдыхает. И лес отдыхает."]),
  talk((q) => q.step(E) === "up2", [E, "Столу нужна берёза. Она в бору, белая."]),
  talk((q) => q.step(E) === "saw", [E, "Стол готов. Теперь бы пилу собрать."]),
  talk((q) => q.step(E) === "house", [E, "Глянь на доску с планами. Красиво вышло."]),
  talk((q) => q.task("build:fort"), [E, "В дом три прохода. Закроем, и спи спокойно."]),
  talk((q) => q.builds(E), [E, "Ещё венец, а там и крыша."]),
  talk((q) => q.builds(E), [E, "Своё бревно, оно теплее."]),
  talk((q) => q.news === "home", [E, "С возвращением. Огонь горит, дом стоит."]),
  talk((q) => q.news === "won", [E, "Слышишь? Тишина. А стены стоят."]),
  // ---------- the smelter alone ----------
  talk(null, [T, "Тысяча градусов. Сегодня прохладно."]),
  talk(null, [T, "Печь гудит. Хоть кто-то не жалуется."]),
  talk(null, [T, "Камень не спорит. Уважаю."]),
  talk(null, [T, "Это была шутка. Смеяться не обязательно."]),
  talk(null, [T, "Дым вверх, металл вниз. Всё по плану."]),
  talk(null, [T, "Обед по расписанию. Расписания нет."]),
  talk(null, [T, "Руки чистые. Непорядок."]),
  talk((q) => q.from(T) === "cell", [T, "Клетку варили криво. Стыдно было сидеть."]),
  talk((q) => q.from(T) === "lodge", [T, "Сторожка вся из дерева. Боялся чихнуть."]),
  talk((q) => q.from(T) === "adit", [T, "Под землёй было тише. И темнее."]),
  talk((q) => q.fought(T), [T, "Прорыв помню. Давно так не согревался."]),
  talk(null, [T, "Говорят, огонь успокаивает. Проверяю."]),
  talk(null, [T, "Я не молчу. Я остываю."]),
  talk(null, [T, "Снег тоже плавится. Но без пользы."]),
  talk((q) => q.hungry, [T, "Человек как печь. Без топлива гаснет."]),
  talk((q) => q.thirsty, [T, "Воды в тебе мало. Колодец вон там."]),
  talk((q) => q.hurt, [T, "Из тебя течёт. Это не по чертежу."]),
  talk((q) => q.full, [T, "Склад полон. Поздравляю, теперь некуда."]),
  talk((q) => q.empty, [T, "На складе чисто. Слишком чисто."]),
  talk((q) => q.strong, [T, "Дом крепкий. Плавить нечего. Жаль."]),
  talk((q) => q.mine, [T, "Вагонетка ходит по часам. Не то что мы."]),
  talk((q) => q.step(T) === "up2", [T, "Печке нужны сталь и уголь. И камень. Много."]),
  talk((q) => q.step(T) === "mine", [T, "Под двором руда. Я её слышу."]),
  talk((q) => q.step(T) === "titan", [T, "Серебристых жил в карьере три. Считал."]),
  talk((q) => q.task("build:radio"), [T, "Платы для рации в депо. В красных ящиках."]),
  talk((q) => q.builds(T), [T, "Стена холодная. Зато честная."]),
  talk((q) => q.news === "home", [T, "С возвращением. Печь скучала. Я нет."]),
  talk((q) => q.news === "won", [T, "Шумные у тебя соседи."]),
];
export const partners = (t) => [...new Set(t.say.map(([k]) => k))];
// What these people could say now. said: when each talk was heard last, a map that belongs to the caller. What has just
// happened comes first, then what fits to the day. Nothing comes twice while there is something new, and an old one only
// when it was heard before the time given in "old": better nobody says a word than the same again.
export function choose(who, q, said, dice = Math.random, old = Infinity) {
  const same = (t) => { const p = partners(t); return p.length === who.length && p.every((k) => who.includes(k)); };
  const list = TALKS.filter((t) => same(t) && (!t.when || t.when(q))), fresh = list.filter((t) => !said.has(t)), any = (l) => l[Math.floor(dice() * l.length)];
  if (!list.length) return null;
  const hot = q.news ? fresh.filter((t) => t.when && !t.when({ ...q, news: "" })) : [];
  if (hot.length) return any(hot);
  if (!fresh.length) { const t = list.reduce((a, t) => (said.get(t) < said.get(a) ? t : a)); return said.get(t) < old ? t : null; }
  const now = fresh.filter((t) => t.when);
  return any(now.length && dice() < 0.65 ? now : fresh);
}
