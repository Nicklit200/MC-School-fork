// The page of the skills: all ten at once on the left, on the right the one he looks at: what it does for him now, what it will do with the
// next rank, and what that costs. Every number comes out of the function that the game asks as well: once as he is, and once as he will be.
// How it looks: skills.css.
import { RANKS, SKILLS, TOP } from "./data.js";
import { canLearn, cureOf, errand, learn, level, maxHp, points, price, rank, rollCost } from "./inventory.js";
import { advice, brisk, creep, deft, deftly, effort, eye, fleet, force, hasty, hush, pick, plain, rollOf, rolls, second, sparing, step, tempo, twin, waters, won as has } from "./skills.js";
import { ROLL } from "./roll.js";
import { glyph } from "./icons.js";
import { num } from "./guns.js";

const pct = (v) => Math.round(v * 100) + "%", more = (v) => (v ? "+" : "") + pct(v), less = (v) => (v ? "−" : "") + pct(v);
// The numbers of each skill, the one it is all about first. of: what the game asks, tell: how it is read, text: what it is, art: a picture of
// that, a thing or, with an @, a sign, see below.
const SHOWS = {
  gather: [{ of: second, tell: pct, text: "шанс на ещё одно бревно", art: "log" }, { of: deft, tell: pct, text: "добыча быстрее", art: "@clock" }],
  smith: [{ of: brisk, tell: pct, text: "работа быстрее", art: "@clock" }, { of: twin, tell: pct, text: "шанс на вторую вещь", art: "plank" }],
  legs: [{ of: (s) => fleet(s) - 1, tell: more, text: "скорость бега", art: "boots" }, { of: (s) => creep(s) - 1, tell: more, text: "скорость присев", art: "@sneak" }],
  // Before he has learnt it there is no number: he cannot do it.
  roll: [{ of: (s) => rollOf(s, ROLL).way, tell: (v) => (v ? plain(v) + " м" : "нет"), text: "длина кувырка", art: "@roll" }, { of: (s) => (rolls(s) ? rollCost(s).water : 0), tell: (v) => (v ? plain(v) : "нет"), text: "воды за кувырок", art: "water" }],
  hands: [{ of: hasty, tell: pct, text: "смена оружия быстрее", art: "@swap" }, { of: deftly, tell: pct, text: "перевязка быстрее", art: "bandage" }],
  shoot: [{ of: sparing, tell: pct, text: "выстрелов даром", art: "pistol" }, { of: (s) => eye(s) / 100, tell: more, text: "точность", art: "@aim" }],
  stamina: [{ of: (s) => 1 - effort(s), tell: less, text: "голод и жажда", art: "water" }, { of: waters, tell: (v) => Math.round(v) + " мин", text: "хватает воды", art: "@clock" }],
  melee: [{ of: (s) => force(s) - 1, tell: more, text: "сила удара", art: "machete" }, { of: (s) => tempo(s) - 1, tell: more, text: "скорость удара", art: "@clock" }],
  health: [{ of: maxHp, tell: String, text: "здоровье", art: "@heart" }, { of: (s) => cureOf(s, "bandage"), tell: (v) => "+" + v, text: "лечит бинт", art: "bandage" }],
  lock: [{ of: pick, tell: pct, text: "взлом быстрее", art: "@clock" }, { of: hush, tell: pct, text: "взлом тише", art: "@ear" }],
};
// He as he will be with one rank more.
const next = (s, k) => ({ ...s, skills: { ...s.skills, [k]: rank(s, k) + 1 } });
// One of these numbers twice, as words: as it is now, and as it will be, or nothing when he knows it all.
const read = (s, k, v) => [v.tell(v.of(s)), rank(s, k) < RANKS ? v.tell(v.of(next(s, k))) : null];

// Each of them in two words, for whoever only looks.
const BRIEF = { gather: "Больше добычи", smith: "Делать быстрее", legs: "Быстрее шаг", roll: "Уйти от удара", hands: "Третье место", shoot: "Беречь выстрелы", stamina: "Меньше голода", melee: "Сильнее удар", health: "Больше жизни", lock: "Замки и сейфы" };
// Signs for what is no thing: time, a somersault, two things that change places, an aim, an ear.
const SIGN = {
  swap: "M8 3.500 3 8l5 4.500V9.300h9V6.700H8ZM16 11.500v3.200H7v2.600h9v3.200l5-4.500Z",
  clock: "M12 3a9 9 0 1 1 0 18 9 9 0 0 1 0-18Zm0 2.200a6.800 6.800 0 1 0 0 13.600 6.800 6.800 0 0 0 0-13.600ZM10.900 7.400h2.200v4.100l3.100 1.900-1.100 1.900-4.200-2.600Z",
  roll: "M12.500 4.500A7.500 7.500 0 1 1 5 13H2.400l3.900-4.800L10.300 13H7.200a5.300 5.300 0 1 0 5.300-6.300Zm0 5.300a3.100 3.100 0 1 1 0 6.200 3.100 3.100 0 0 1 0-6.200Z",
  aim: "M10.900 2h2.200v2.600a7.500 7.500 0 0 1 6.300 6.300H22v2.200h-2.600a7.500 7.500 0 0 1-6.300 6.300V22h-2.200v-2.600a7.500 7.500 0 0 1-6.300-6.300H2v-2.200h2.600a7.500 7.500 0 0 1 6.300-6.300Zm1.100 4.700a5.300 5.300 0 1 0 0 10.600 5.300 5.300 0 0 0 0-10.600Zm0 3.300a2 2 0 1 1 0 4 2 2 0 0 1 0-4Z",
  ear: "M11 2.500c4 0 7 2.900 7 6.700 0 2.600-1.300 4-2.600 5.300-1.100 1.100-1.500 1.900-1.700 3.200-.4 2.400-2 3.800-4.200 3.800-2.300 0-4.100-1.700-4.100-4h2.300c0 1.100.7 1.800 1.800 1.800 1 0 1.700-.6 1.900-1.900.3-1.900 1-3.100 2.400-4.500 1.200-1.200 1.900-2.100 1.900-3.700A4.600 4.600 0 0 0 11 4.700a4.600 4.600 0 0 0-4.700 4.600H4A6.800 6.800 0 0 1 11 2.500Zm0 4a2.900 2.900 0 0 1 2.900 2.900c0 1.700-1.200 2.300-2 3-.6.600-.9 1.100-.9 2.200H8.800c0-2 .8-3 1.700-3.800.7-.600 1.100-.8 1.100-1.400a.7.700 0 0 0-1.400 0H8.100A2.900 2.900 0 0 1 11 6.500Z",
};
const sign = (k) => (SIGN[k] ? '<svg viewBox="0 0 24 24" fill="currentColor"><path fill-rule="evenodd" d="' + SIGN[k] + '"/></svg>' : glyph(k));

export function createSkillpage({ s, art, play }) {
  // at: the one he looks at, won: the one in which he has just learnt something, its number jumps once.
  let at = "", won = "";
  const picture = (k) => (k[0] === "@" ? '<i class="sign">' + sign(k.slice(1)) + "</i>" : art(k));
  const pips = (k) => { const n = rank(s, k); return '<i class="pips">' + Array.from({ length: RANKS }, (_, i) => '<i class="' + (i < n ? "on" : "") + (SKILLS[k].marks[i + 1] ? " big" : "") + '"></i>').join("") + "</i>"; };
  function card(k, tip) {
    const v = SKILLS[k], n = rank(s, k), [now] = read(s, k, SHOWS[k][0]);
    return '<button data-op="skill:' + k + '" class="skill' + (k === at ? " on" : "") + (n >= RANKS ? " mastered" : "") + (canLearn(s, k) ? " open" : "") + '" aria-label="' + v.name + ", ступень " + n + " из " + RANKS + '">' + art(v.art) +
      "<span><b>" + v.name + "</b><small>" + BRIEF[k] + "</small><span>" + pips(k) + (n ? "<em>" + now + "</em>" : "") + "</span></span>" + (tip ? "<u>Совет</u>" : "") + "</button>";
  }
  function plan(k, why) {
    const v = SKILLS[k], n = rank(s, k), full = n >= RANKS, big = step(s, k), l = level(s), both = SHOWS[k].map((o) => read(s, k, o)), can = canLearn(s, k), row = (i, word) => '<tr class="' + (i ? "then" : "now") + '"><th>' + word + "</th>" + both.map((o) => "<td>" + o[i] + "</td>").join("") + "</tr>";
    return '<section class="plan about' + (won === k ? " learnt" : "") + '"><header>' + art(v.art) + "<h2>" + v.name + "</h2><span>" + (full ? "Всё изучено" : "Ступень " + n + " из " + RANKS) + "</span></header><p>" + v.note + "." + (why ? '<b class="tip">Совет: ' + why + "</b>" : "") + "</p>" +
      "<table><tr><th></th>" + SHOWS[k].map((o) => "<td>" + picture(o.art) + "<small>" + o.text + "</small></td>").join("") + "</tr>" + row(0, "Сейчас") + (full ? "" : row(1, "Станет")) + "</table>" +
      (big ? '<p class="mark"><i>Ступень ' + big[0] + "</i>" + big[1] + "</p>" : "") + '<ul class="has">' + has(s, k).map((t) => "<li>" + glyph("check") + t + "</li>").join("") + "</ul>" +
      "<footer>" + (full ? "" : '<button data-op="learn:' + k + '" class="gold wide"' + (can ? "" : " disabled") + ' aria-label="' + v.name + ", ступень " + (n + 1) + '"><span>Изучить<small>' + (can ? num(price(s, k), "очко", "очка", "очков") : points(s) ? "нужно " + num(price(s, k), "очко", "очка", "очков") : l.l < TOP ? "новое очко через " + (l.need - l.xp) + " опыта" : "выше уровня нет") + "</small></span></button>") + "</footer></section>";
  }
  return {
    view() {
      const free = points(s), l = level(s), tip = advice(s, (k) => canLearn(s, k));
      // Whoever opens it looks at what he needs right now for the thing he is after, or else at what would be good for him.
      if (!SKILLS[at]) { const [what, k] = String(errand(s)?.goal || "").split(":"); at = what === "skill" && SKILLS[k] ? k : tip?.[0] || Object.keys(SKILLS)[0]; }
      const html = '<section class="tree"><header>' + glyph("skills") + "<h2>Навыки</h2><span>Уровень " + l.l + '</span><b class="purse' + (free ? " some" : "") + '">' + (free ? num(free, "очко", "очка", "очков") : "Очков нет") + '</b></header><div class="each">' + Object.keys(SKILLS).map((k) => card(k, tip?.[0] === k)).join("") + "</div></section>" + plan(at, tip?.[0] === at ? tip[1] : "");
      won = "";
      return html;
    },
    // k: the one he has just been told about.
    open(k = "") { at = k; },
    pick(k) { if (SKILLS[k]) at = k; play("click"); },
    learn(k) { if (!learn(s, k)) return play("full"); at = won = k; play(SKILLS[k].marks[rank(s, k)] ? "level" : "task"); },
  };
}
