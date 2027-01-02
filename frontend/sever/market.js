// The market on the roof of the trading city: what everything is worth, what each of the four gives and what she takes for it.
// Rules and words without a screen, so that tests can cover them. Who stands there and how the window looks: stalls.js.
// One table of values for everything, and nobody trades for less than he gives: whatever goes round in circles gets less.
import { ITEMS } from "./data.js";
import { PLANS, knows, learn } from "./prints.js";
import { count, give, make, put, slotCount, take } from "./inventory.js";
import { hash, random } from "./loot.js";
import { MALL } from "./mall.js";

// What a thing is worth. A nail is less than one. What is made of something is never worth more than what it was made of, or
// whoever makes it could buy what it takes and sell what comes out, for ever.
export const WORTH = {
  log: 1, birchlog: 1.2, oaklog: 1.4, maplelog: 1.6, plank: 1, birchplank: 1.2, oakplank: 2.8, mapleplank: 3.2, stone: 0.8, iron: 1.6, copper: 2, coal: 1.6, titan: 8, dural: 7, sulfur: 2, lead: 1.6, fiber: 0.5, hide: 4,
  ingot: 4, copperbar: 5, steel: 9, titanbar: 19, plate: 8, spring: 9, tube: 19, receiver: 23, disc: 5, powder: 1.2, nails: 0.8, bolts: 1.6, tape: 3, nightglass: 62, plastic: 2.5, cloth: 1.5, rope: 1.5, kevlar: 12, chip: 16, battery: 15, motor: 22, engine: 60, fuel: 9.5,
  berry: 0.8, meat: 3, can: 4, stew: 7, crackers: 2.2, choco: 3, jam: 4, honey: 6, apple: 1.6, corn: 1.6, gourd: 4, potato: 1.8, cabbage: 1.8, egg: 2.2, roast: 5, soda: 3, water: 3, skewer: 9, broth: 9.5, ragout: 13, porridge: 13, pie: 16, soup: 12, omelet: 9,
  bandage: 2.3, med: 10, kit: 26,
  axe: 5, pick: 5, crowbar: 14, cutter: 75, bat: 6, nailbat: 10, spear: 7, machete: 16, wrench: 28, fork: 22, titanpick: 24, sledge: 44, chainsaw: 130, knife: 4, armyknife: 23, zipgun: 7, pistol: 50, shotgun: 80, rifle: 110, crossbow: 45, smg: 140, minigun: 330, sabre: 105, carbine: 170,
  cap: 5, helmet: 30, visor: 95, jacket: 8, vest: 32, armor: 110, suit: 200, jeans: 5, pads: 32, boots: 5, berets: 24, pack: 14, bigpack: 42, armypack: 96,
  gold: 20, gem: 65, gnome: 45, flamingo: 45, owl: 60,
};
// Of everything he brings so much comes back to him.
export const SHARE = 0.84;
// More than that nobody counts out on a table.
const MOST = 20;
// The blueprint of a weapon has no place in a bag. It is sold only to somebody who still lacks one, the simplest first.
export const PRINT = "print", PRINT_WORTH = 200;
const worth = (k) => (k === PRINT ? PRINT_WORTH : WORTH[k]);

// ---------- the four of them ----------
// gives: what, how many at least and at most, how often it is on the table, how many times he has it. takes: what for.
export const TRADERS = {
  food: {
    name: "Зоя", trade: "еда за железо", note: "Берёт детали и металл, даёт еду.", hello: ["Не ел, поди? Подходи.", "Суп был. Остались банки."], done: ["Ешь, не спеши.", "Хорошая еда, свежая."], idle: ["Помидоры! Свои, с крыши!", "Кому тушёнки?", "Тыква в этом году крупная."],
    takes: ["bolts", "tape", "plastic", "ingot", "steel", "copperbar", "battery", "disc", "nails", "fuel", "dural"],
    gives: [["stew", 2, 4, 5, 3], ["can", 3, 6, 4, 3], ["jam", 2, 4, 3, 2], ["honey", 1, 3, 3, 2], ["choco", 3, 6, 2, 2], ["roast", 2, 4, 3, 2], ["water", 3, 6, 3, 3], ["pie", 1, 1, 1.4, 2], ["porridge", 1, 1, 1.4, 2], ["omelet", 1, 1, 1.4, 2]],
  },
  parts: {
    name: "Гайка", trade: "детали за еду", note: "Берёт еду и лекарства, даёт детали.", hello: ["Есть хочу, сил нет.", "Железо есть. Еды нет."], done: ["Во, другое дело!", "Сгодится в хозяйстве."], idle: ["Болты, гайки, что надо?", "Мотор! Почти не гудит!", "Меняю на тушёнку!"],
    takes: ["stew", "can", "jam", "honey", "roast", "med", "kit", "bandage", "choco", "porridge"],
    gives: [["steel", 2, 4, 5, 3], ["plate", 2, 5, 5, 3], ["bolts", 6, 12, 4, 3], ["battery", 1, 1, 3, 2], ["motor", 1, 1, 3, 1], ["chip", 1, 2, 3, 2], ["copperbar", 2, 5, 3, 2], ["spring", 1, 2, 2, 2], ["receiver", 1, 1, 1.5, 1], ["tube", 1, 1, 1.5, 1], ["disc", 2, 4, 3, 2], ["fuel", 1, 2, 4, 2], ["titanbar", 1, 1, 1.5, 1]],
  },
  arms: {
    name: "Барс", trade: "оружие за золото", note: "Берёт только золото и камни, даёт редкое оружие и броню.", hello: ["Золото есть? Показывай.", "Руками не трогать."], done: ["Береги. Второго нет.", "Хороший выбор."], idle: ["Сталь. Не жесть.", "За золото. Только за золото.", "Этот карабин меня пережил."],
    takes: ["gold", "gem"],
    // The first two: something for his hands and something to wear.
    sets: [["sabre", "carbine", "smg", "rifle"], ["visor", "suit", "armor", "berets"]],
    gives: [["sabre", 1, 1, 3, 1], ["carbine", 1, 1, 3, 1], ["smg", 1, 1, 2, 1], ["rifle", 1, 1, 2, 1], ["visor", 1, 1, 3, 1], ["suit", 1, 1, 3, 1], ["armor", 1, 1, 2, 1], ["berets", 1, 1, 1, 1], ["kevlar", 2, 4, 3, 2], ["powder", 12, 20, 3, 3], ["lead", 12, 20, 2, 2], ["kit", 1, 1, 2, 1], ["spring", 2, 4, 1.5, 2], ["nightglass", 1, 1, 2, 1]],
  },
  maps: {
    name: "Матвей", trade: "диковины", note: "Семена, гномы, старые чертежи. Берёт сладкое и блестящее.", hello: ["О, живая душа. Гляди.", "Тут каждой вещи сто лет."], done: ["Она вам обрадуется.", "Носите на здоровье."], idle: ["Семена! Сам собирал!", "Гном. Смотрит за огородом.", "Была карта. Куда я её дел?"],
    takes: ["gold", "choco", "honey", "soda", "jam", "gem", "chip"],
    sets: [[PRINT, "gnome", "flamingo", "owl"]],
    gives: [["gnome", 1, 1, 3, 1], ["flamingo", 1, 1, 3, 1], ["owl", 1, 1, 2, 1], [PRINT, 1, 1, 4, 1], ["potato", 4, 8, 3, 2], ["cabbage", 4, 8, 3, 2], ["corn", 6, 12, 2, 2], ["gourd", 1, 3, 2, 2], ["knife", 1, 1, 2, 1], ["tape", 2, 5, 2, 2], ["bandage", 3, 6, 2, 2]],
  },
};
export const ROWS = 4;
// The blueprints he has not found yet.
export const lackPrints = (s) => Object.keys(PLANS).filter((k) => !knows(s, k));

// So many of a stand for m of b, or nothing when that would be too many, or when it would be a bad joke: a ruby for a pumpkin.
const FAIR = 0.62;
export function amount(a, b, m) {
  const n = Math.ceil((worth(b) * m) / (SHARE * worth(a)) - 1e-9), max = Math.min(MOST, ITEMS[a]?.max || 1);
  return n >= 1 && n <= max && worth(b) * m >= FAIR * worth(a) * n ? n : 0;
}
// What lies on a table on this outing: the same after a new start of the page, something else on the next one.
// Every row: { take, n, give, m, left } and how many of it are still there.
export function offers(s, k) {
  const t = TRADERS[k], r = random(hash("roof" + s.trips + k)), list = [], used = new Set(), paid = {}, can = (q) => (q[0] !== PRINT || lackPrints(s).length || sold(s)[k + ":" + PRINT]);
  const pick = (pool) => { const all = pool.filter((q) => can(q) && !used.has(q[0])), sum = all.reduce((a, q) => a + q[3], 0); let v = r() * sum; return all.find((q) => (v -= q[3]) < 0) || all[0]; };
  for (let i = 0; i < ROWS; i++) {
    const set = t.sets?.[i];
    for (let q; (q = pick(set ? t.gives.filter((v) => set.includes(v[0])) : t.gives.filter((v) => !t.sets?.some((l) => l.includes(v[0]))))); ) {
      used.add(q[0]);
      // Every fair way to pay for it, whatever number of them he puts down. Nobody asks for the same thing three times.
      const ways = Array.from({ length: q[2] - q[1] + 1 }, (_, j) => q[1] + j).flatMap((m) => t.takes.filter((a) => a !== q[0] && amount(a, q[0], m) && (t.takes.length < 3 || (paid[a] || 0) < 2)).map((a) => [a, m]));
      if (!ways.length) continue;
      const [a, m] = ways[Math.floor(r() * ways.length)];
      paid[a] = (paid[a] || 0) + 1;
      list.push({ take: a, n: amount(a, q[0], m), give: q[0], m, stock: q[4] });
      break;
    }
  }
  return list.map((o) => ({ ...o, left: Math.max(0, o.stock - (sold(s)[k + ":" + o.give] || 0)) }));
}
// What has been sold on this outing. On the next one the tables are full again.
export function sold(s) {
  const p = s.places?.[MALL]?.market;
  return p && p.of === s.trips ? p.sold : {};
}
// Why this cannot be done now, or nothing.
export function dealNo(s, o) {
  if (!o || !o.left) return "Больше нет";
  if (count(s, o.take) < o.n) return "Не хватает: " + ITEMS[o.take].name.toLowerCase();
  return fits(s, o) ? "" : "Рюкзак полон";
}
// Would it find a place in his bag, once what he gives for it is gone?
function fits(s, o) {
  if (o.give === PRINT) return true;
  const bag = s.bag.map((v) => v && { ...v }), q = { ...s, bag };
  for (let i = bag.length, n = o.n; i-- && n; ) if (bag[i]?.k === o.take) { const c = Math.min(n, bag[i].n); n -= c; if (!(bag[i].n -= c)) bag[i] = null; }
  return !put(bag, slotCount(q), o.give, o.m, make(o.give).w);
}
// One tap: it is done. Returns the row as it was, or nothing.
export function deal(s, k, i) {
  const o = offers(s, k)[i];
  if (dealNo(s, o)) return null;
  take(s, o.take, o.n);
  if (o.give === PRINT) learn(s, lackPrints(s)[0]); else give(s, o.give, o.m, make(o.give).w);
  const p = (s.places[MALL] ??= {});
  if (p.market?.of !== s.trips) p.market = { of: s.trips, sold: {} };
  const id = k + ":" + o.give;
  p.market.sold[id] = (p.market.sold[id] || 0) + 1;
  return o;
}
