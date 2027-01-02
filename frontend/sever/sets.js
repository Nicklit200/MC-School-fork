// What he wears is a choice: five sets of four pieces, step by step better, and each of them is paid for with something. The ordinary
// clothes cost nothing and hold off little, the green ones make no noise, the leather is for the road, the iron one goes into the crowd
// and everybody hears it, the last one is good at all of it and takes what only the far places have. Here is what all he wears together
// does: how fast he is, how far he is heard, from how far he is seen, and what a whole set adds. Rules without a screen, so that tests
// can cover them. The pieces themselves: ITEMS in data.js, how they look on him: tools/people, where they are made: RECIPES.
import { ITEMS } from "./data.js";

// ---------- the sets ----------
// of: head, body, legs, feet. rare: the colour of the set is that of its rarity, see rarity.js. gives: what the whole of it does besides.
export const SETS = {
  plain: { name: "Обычная", rare: 1, of: ["cap", "jacket", "jeans", "boots"], gives: "Есть и пить нужно реже" },
  scout: { name: "Следопыт", rare: 2, of: ["hood", "cloak", "softpants", "wraps"], gives: "Крадётесь на четверть быстрее" },
  biker: { name: "Байкер", rare: 3, of: ["goggles", "leather", "chaps", "highboots"], gives: "Падение с колёс ранит вдвое слабее" },
  iron: { name: "Железная маска", rare: 4, of: ["mask", "platevest", "greaves", "ironboots"], gives: "Кто ударит вас, поранится сам" },
  army: { name: "Спецназ", rare: 5, of: ["nvhelmet", "platecarrier", "tacpants", "assault"], gives: "Стреляете точнее" },
};
export const WORN = ["head", "body", "legs", "feet"];
const OF = Object.fromEntries(Object.entries(SETS).flatMap(([id, q]) => q.of.map((k) => [k, id])));
// The set a piece belongs to, or nothing: what was found one by one belongs to none and has a price of its own.
export const setOf = (k) => OF[k] || "";
// gear: what he has on. Which set he wears from head to foot, or nothing. have: how many pieces of a set.
export const wholeOf = (gear) => { const id = setOf(gear?.head?.k); return id && WORN.every((slot, i) => gear[slot]?.k === SETS[id].of[i]) ? id : ""; };
export const have = (gear, id) => WORN.filter((slot, i) => gear?.[slot]?.k === SETS[id].of[i]).length;
const wears = (s, id) => wholeOf(s.gear) === id;

// ---------- what it costs him ----------
const all = (gear, what) => +WORN.reduce((a, slot) => a * (ITEMS[gear?.[slot]?.k]?.[what] ?? 1), 1).toFixed(3);
// Asked by every one of the dead in every picture: worked out anew only when he has put on something else.
const WHAT = ["pace", "loud", "seen"], last = { k: [], of: [1, 1, 1] };
const now = (gear, i) => { if (WORN.some((slot, n) => last.k[n] !== gear?.[slot]?.k)) { last.k = WORN.map((slot) => gear?.[slot]?.k); last.of = WHAT.map((w) => all(gear, w)); } return last.of[i]; };
// How fast he is, how far his steps and his blows are heard, from how far the dead see him: 1 is somebody in his shirt.
export const paceOf = (s) => now(s.gear, 0);
export const loudOf = (s) => now(s.gear, 1);
export const seenOf = (s) => now(s.gear, 2);
// His steps and his blows, for noise() in game.js. soft: as loud as that in a shirt, and then only good ears hear it. Returns how far
// everybody hears it and how far only the good ears do: what is no louder than a shirt nobody else hears, iron everybody does, the more of it
// the further, a step seven metres away.
const CLATTER = 2.5;
export const clatter = (s, soft) => { const l = loudOf(s); return [Math.max(0, l - 1) * CLATTER * soft, soft * l]; };

// ---------- what a whole set gives ----------
// Food and water: so much of what he would need. Crouched: so much faster. A fall from what he rides: so much of it reaches him.
export const thrift = (s) => (wears(s, "plain") ? 0.9 : 1);
export const creep = (s) => (wears(s, "scout") ? 1.25 : 1);
export const cushion = (s) => (wears(s, "biker") ? 0.5 : 1);
// Whoever strikes at him with his bare hands runs into iron: so much it costs him.
export const thorns = (s) => (wears(s, "iron") ? 6 : 0);
// So many shots of a hundred more that hit.
export const steady = (s) => (wears(s, "army") ? 8 : 0);

// ---------- for his eyes ----------
// Two small signs beside his protection: a boot and an ear. 1: an arrow up, -1: one down, 0: nothing to see. good: whether that is to his
// liking: quick feet and quiet ones are.
const NEAR = { pace: 0.012, loud: 0.06 };
export function signs(gear) {
  const way = (what) => { const v = all(gear, what) - 1; return Math.abs(v) < NEAR[what] ? 0 : Math.sign(v); }, pace = way("pace"), loud = way("loud");
  return [{ id: "pace", way: pace, good: pace > 0 }, { id: "loud", way: loud, good: loud < 0 }];
}
// The same of one piece in words, for its page.
export const words = (k) => { const it = ITEMS[k] || {}, say = (what, more, less, near = NEAR[what] || 0.05) => { const v = (it[what] ?? 1) - 1; return v > near ? more : v < -near ? less : ""; }; return [say("pace", "легче бежать", "тяжелее бежать", 0.005), say("loud", "громче", "тише", 0.025), say("seen", "заметнее", "незаметнее")].filter(Boolean); };
// How it would be with this one on, for the moment in which he holds it over himself.
export const wearing = (gear, o) => { const slot = ITEMS[o?.k]?.slot; return WORN.includes(slot) ? { ...gear, [slot]: o } : gear; };

// ---------- at the loom ----------
// Rope, cloth and bandages come out of his backpack as well. At the loom every third one brings one more out of the same material, however
// few he makes at a time. Returns how many more there are now. try: only asks.
const THIRD = ["cloth", "rope", "bandage"];
export function more(s, k, n, only = false) {
  if (!THIRD.includes(k)) return 0;
  const key = "loom:" + k, had = Math.max(0, Math.floor(s.count?.[key]) || 0), sum = had + n;
  if (!only) s.count[key] = sum % 3;
  return Math.floor(sum / 3);
}
// What can be made there, in groups, as the window shows it.
export const SHELF = [
  ["Ткань и лекарства", ["cloth", "rope", "bandage", "med"]],
  ...Object.entries(SETS).map(([id, q]) => [q.name, q.of, id]),
  ["Рюкзаки", ["pack", "bigpack", "armypack"]],
  ["Отдельные вещи", ["vest", "pads", "berets", "armor"]],
];
