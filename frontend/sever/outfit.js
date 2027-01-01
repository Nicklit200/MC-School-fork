// What he can hang on his motorcycle: what it takes, what it is good for, and how many bags it carries. Rules and words without a
// screen, so that tests can cover them. How it looks: motokit.js, from the saddle: cockpit.js, its page in the garage: motoview.js, the
// moment it is put on: hanging.js, what it does in the fog: roads.js (TRIM), on the maps: bumper.js. It is written down on the motorcycle
// itself: { t: "moto", store, kit: { ram: 1 } }.
import { BUILDS, FROM, RECIPES } from "./data.js";
import { built, missing, take } from "./inventory.js";
import { arrange } from "./stock.js";

// cost: the metal first, then what he finds by the handful. Nothing of it is rare, all of it is work: together it is as much as the
// motorcycle itself. gives: what it is good for, on one line.
export const KIT = {
  ram: { name: "Таран", cost: { steel: 8, bolts: 12, rubber: 8, bearing: 4, gasket: 6 }, gives: "Громилы отлетают сами", note: "Плуг из труб перед колесом. Громила больше не сбросит вас с седла." },
  plates: { name: "Щитки", cost: { plate: 8, bolts: 14, rubber: 8, gasket: 8 }, gives: "Вдвое меньше урона", note: "Сталь по бокам и щиты на руле. Удары и падения бьют вдвое слабее." },
  lamp: { name: "Прожектор", cost: { ingot: 4, copperbar: 2, wire: 12, bulb: 6, fuse: 4 }, gives: "В тумане видно дальше", note: "Большая фара и две малых. Громилу видно почти на секунду раньше." },
  spikes: { name: "Шипы", cost: { steel: 4, nails: 20, rubber: 10, spoke: 16 }, gives: "Быстрее уворот, меньше заминок", note: "Стальные зубья на шинах. Мотоцикл держит землю и резко уходит вбок." },
  bags: { name: "Большие сумки", cost: { hide: 8, cloth: 10, bolts: 6, spoke: 10, rubber: 5 }, gives: "Ещё 15 мест", note: "Вторая пара на баке и баул сзади. Больше добычи за одну поездку." },
  turbo: { name: "Форсаж", cost: { steel: 6, hose: 6, valve: 8, gasket: 10, cog: 4 }, gives: "Кнопка: 3 секунды огня", note: "Баллон и трубы по бокам. Пока горит огонь, летят все, даже громилы." },
  can: { name: "Канистра на раме", cost: { steel: 4, bolts: 8, hose: 3, gasket: 6, rubber: 5 }, gives: "Две поездки на одной канистре", note: "Красная канистра у вилки. Залили один раз, съездили дважды." },
};
export const KITS = Object.keys(KIT);
export const CELLS = BUILDS.moto.cells, MORE = 15;

export const mine = (s) => built(s, "moto") || null;
export const kitOf = (s) => mine(s)?.kit || {};
export const hung = (s, k) => !!kitOf(s)[k];
export const cells = (s) => CELLS + (hung(s, "bags") ? MORE : 0);
export const many = (s) => KITS.filter((k) => hung(s, k)).length;

// Why it cannot be put on now, or nothing. What it lacks is told by its price.
export function hangNo(s, k) {
  if (hung(s, k)) return "Уже стоит";
  if (!mine(s)) return "Сначала соберите мотоцикл";
  if (!built(s, "garage")) return "Сначала гараж";
  return s.zone ? "Сначала вернитесь домой" : s.wave ? "Сначала отбейте атаку" : "";
}
export const canHang = (s, k) => !hangNo(s, k) && !missing(s, KIT[k].cost).length;
export function hang(s, k) {
  if (!canHang(s, k)) return false;
  for (const [p, n] of Object.entries(KIT[k].cost)) take(s, p, n);
  const b = mine(s);
  b.kit = { ...b.kit, [k]: 1 };
  roomy(s);
  arrange(s);
  return true;
}
// Never fewer places than there are things in it, and as many as the bags have today: what lies in them stays where it lies.
export function roomy(s) {
  const b = mine(s);
  if (!b) return s;
  b.store = Array.isArray(b.store) ? b.store : [];
  while (b.store.length < cells(s)) b.store.push(null);
  return s;
}
// ---------- words ----------
// What he lacks most of a price, and where a thing of it is to be had.
export const lacks = (s, k) => missing(s, KIT[k].cost).sort(([a, n], [b, m]) => m / KIT[k].cost[b] - n / KIT[k].cost[a])[0]?.[0] || "";
const MAKES = { loom: "ткут и шьют в ткацкой", furnace: "плавят в печи", saw: "пилят на столярном столе", smithy: "куют в кузнице" };
export const whence = (k) => FROM[k] || (RECIPES[k] ? MAKES[RECIPES[k].at] || (RECIPES[k].at ? "делают на верстаке" : "делают руками") : "ящики и старые машины");

// What a thing is good for on the motorcycle once that stands: [{ id, name, n }], for its page. Those that hang there already want nothing more.
export const usesOf = (part, s = null) => KITS.filter((k) => KIT[k].cost[part] && !(s && hung(s, k))).map((k) => ({ id: k, name: KIT[k].name, n: KIT[k].cost[part] }));

// ---------- older games ----------
// Whatever a game says about it, only what makes sense is used: and the motorcycle of an older one gets its bigger bags.
export function fitted(s) {
  for (const b of Array.isArray(s.built) ? s.built : []) if (b?.kit !== undefined) { const fine = b.t === "moto" && b.kit && typeof b.kit === "object" ? Object.fromEntries(KITS.filter((k) => b.kit[k]).map((k) => [k, 1])) : {}; if (Object.keys(fine).length) b.kit = fine; else delete b.kit; }
  return roomy(s);
}
