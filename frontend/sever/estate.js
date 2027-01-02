// The estate: one great house that grows part by part. What every part is on each of its levels, what it takes, who has to live
// here for it, and what it brings. He never puts anything anywhere: a part writes its stations into s.built at their fixed
// places, so everything else in the game finds them as before. Rules without a screen, so that tests can cover them. Where it all
// stands: plot.js, how it looks: wings.js and estateground.js, the window: basewin.js, how it grows before his eyes: growth.js.
import { BUILDS, FOLK, GRADES, ITEMS } from "./data.js";
import { HEARTS, built, count, fortHp, isFort, missing, note, put, take } from "./inventory.js";
import { ARRIVE, AT, BAGS, CHAMBERS, CLEAR, GARDEN, LINE, PASSAGES, WINGS, inside, passages } from "./plot.js";
import { lives } from "./people.js";
import { park } from "./bay.js";
import { held, worth } from "./works.js";
import { arrange, isShelf, pay, stow } from "./stock.js";

// ---------- the parts ----------
// levels: what each of them is. cost: what it takes, who: somebody of this trade has to live here, town: five of them, at: this
// station has to stand already. gives: what he has of it, a sign and a few words; what the one who works there does by himself from then on
// is a rule of its own, see ROOM in forage.js. marks: what the story counts when it stands,
// goal: under which names the tasks ask for it, "up:" for a station that gets better.
export const PARTS = {
  house: { name: "Дом", levels: [
    { name: "Починенный дом", say: "Крыша не течёт, стены целые", cost: { log: 8, stone: 4, nails: 4 }, gives: [["heart", "+5 здоровья"], ["home", "Стены и крыша"]], marks: ["build:home"], goal: ["house", "build:home"] },
    { name: "Крепкий дом", say: "Веранда, балки, свой насос", who: "carpenter", cost: { plank: 20, birchplank: 16, stone: 24, nails: 16, bolts: 8, steel: 4 }, gives: [["heart", "Ещё +10 здоровья"], ["shield", "Забор на 40% крепче"], ["drop", "Своя вода"]], goal: ["up:house"] },
    { name: "Усадьба", say: "Второй этаж, стекло и терраса", who: "carpenter", cost: { oakplank: 14, mapleplank: 8, stone: 20, steel: 8, plastic: 8, copperbar: 6, bolts: 12 }, gives: [["heart", "Ещё +10 здоровья"], ["home", "Второй этаж"], ["mend", "Дома раны заживают вдвое быстрее"]] },
  ] },
  workshop: { name: "Мастерская", folk: "gunsmith", levels: [
    { name: "Верстак", say: "Навес и верстак для первых вещей", cost: { log: 6, stone: 4, nails: 4 }, gives: [["craft", "Бита, педали, багажник"]], marks: ["build:bench"], goal: ["build:bench"] },
    { name: "Оружейная", say: "Четыре стены и оружейный верстак", at: "bench", cost: { ingot: 4, plank: 6, bolts: 4 }, gives: [["gun", "Порох и огнестрел"], ["turn", "Оружейник сам делает гвозди"]], marks: ["build:gunbench"], goal: ["build:gunbench"] },
    { name: "Большая оружейная", say: "Свет, тиски, стена с инструментом", who: "gunsmith", cost: { steel: 4, oakplank: 4, plastic: 4, bolts: 4 }, gives: [["gun", "Арбалет и автомат"], ["boot", "Сам ходит за железом"]], goal: ["up:gunbench"] },
    { name: "Цех оружейника", say: "Станки, вытяжка и стенд", who: "gunsmith", cost: { steel: 8, plastic: 8, lead: 6, chip: 1 }, gives: [["gun", "Миниган"]], goal: ["up:gunbench"] },
    { name: "Кузница", say: "Горн, молот и наковальня", who: "gunsmith", town: true, cost: { stone: 20, oakplank: 6, ingot: 8, coal: 8, steel: 4 }, gives: [["sword", "Титановая броня и броня машины"], ["craft", "Заказы на пятую часть дешевле"]], marks: ["build:smithy"], goal: ["build:smithy"] },
  ] },
  // What he wears is made here, and cloth and bandages. Nobody has to live here for it, and it comes early: right after the first bench.
  tailor: { name: "Ткацкая", levels: [
    { name: "Ткацкая", say: "Станок, прялка, корзины шерсти", at: "bench", cost: { log: 10, stone: 4, rope: 2, nails: 4 }, gives: [["shirt", "Вся одежда и «Следопыт»"], ["mend", "Ткани и бинтов на треть больше"]], marks: ["build:loom"], goal: ["build:loom"], shows: ["jacket", "jeans", "boots", "hood", "cloak"] },
    { name: "Швейная", say: "Машинка, манекен, рулоны ткани", cost: { plank: 14, ingot: 4, cloth: 6, nails: 10, bolts: 4 }, gives: [["shirt", "Набор «Байкер»"], ["pack", "Большой рюкзак"]], goal: ["up:loom"], shows: ["goggles", "leather", "chaps", "highboots", "bigpack"] },
    { name: "Мастерская защиты", say: "Большой стол, пресс и хороший свет", cost: { steel: 8, oakplank: 8, plastic: 6, bolts: 10, copperbar: 3 }, gives: [["shield", "«Железная маска» и «Спецназ»"], ["pack", "Бронежилеты, армейский рюкзак"]], goal: ["up:loom"], shows: ["mask", "platevest", "armor", "nvhelmet", "platecarrier"] },
  ] },
  carpentry: { name: "Столярная", folk: "carpenter", levels: [
    { name: "Пила под навесом", say: "Столярный стол и крыша над ним", at: "bench", cost: { log: 8, iron: 2, nails: 4 }, gives: [["logs", "Доски из любого дерева"]], marks: ["build:saw"], goal: ["build:saw"] },
    { name: "Столярная", say: "Тёплый цех, где пахнет смолой", who: "carpenter", cost: { steel: 4, birchplank: 14, bolts: 6, tape: 3 }, gives: [["turn", "Сам делает доски"], ["logs", "Бензопила"]], goal: ["up:saw"] },
    { name: "Лесопилка", say: "Рама с пилами, бревно идёт само", who: "carpenter", town: true, cost: { log: 16, plank: 14, ingot: 8, rope: 4 }, gives: [["boot", "Сам ходит за брёвнами"], ["logs", "Усиленные балки"], ["craft", "Заказы на пятую часть дешевле"]], marks: ["build:sawmill"], goal: ["build:sawmill"] },
  ] },
  smeltery: { name: "Плавильня", folk: "smelter", levels: [
    { name: "Печь", say: "Печь в кирпичной нише и наковальня", at: "bench", cost: { stone: 12, iron: 3 }, gives: [["fire", "Слитки, сталь, части оружия"], ["sword", "Мачете, лом, каска"]], marks: ["build:furnace"], goal: ["build:furnace"] },
    { name: "Плавильня", say: "Кирпич, труба и новая печь", who: "smelter", cost: { steel: 6, stone: 16, copperbar: 4, coal: 6 }, gives: [["turn", "Сам льёт слитки и сталь"], ["fire", "Титан"], ["sword", "Армейский нож"]], goal: ["up:furnace"] },
    { name: "Большая плавильня", say: "Печь до потолка, ковш и кран", who: "smelter", town: true, cost: { stone: 16, ingot: 12, plank: 12, bolts: 6, steel: 2 }, gives: [["boot", "Сам ходит за рудой"], ["fire", "Бронеплиты"], ["craft", "Заказы на пятую часть дешевле"]], marks: ["build:smeltery"], goal: ["build:smeltery"] },
  ] },
  store: { name: "Склад", levels: [
    { name: "Полки в доме", say: "Ещё одна полка у стены", cost: { log: 4, nails: 2 }, gives: [["shelf", "25 мест"]], marks: ["build:smallbox"], goal: ["build:smallbox"] },
    { name: "Кладовая", say: "Отдельная комната за гостиной", cost: { plank: 12, ingot: 6, nails: 8, bolts: 4 }, gives: [["shelf", "70 мест"]], marks: ["build:box", "build:wardrobe"], goal: ["build:box", "build:wardrobe"] },
    { name: "Амбар", say: "Большая пристройка с воротами", who: "carpenter", cost: { plank: 36, oakplank: 6, stone: 20, nails: 18 }, gives: [["shelf", "240 мест"]], marks: ["build:barn"], goal: ["build:barn"] },
    { name: "Большой склад", say: "Второй ярус под крышей", who: "carpenter", town: true, cost: { beam: 6, plank: 30, steel: 6, bolts: 10 }, gives: [["shelf", "400 мест"]], goal: ["up:barn"] },
  ] },
  garage: { name: "Гараж", folk: "mechanic", levels: [
    { name: "Навес", say: "Крыша для велосипеда и верстак", cost: { plank: 16, ingot: 8, stone: 10, nails: 12, bolts: 6 }, gives: [["bike", "Большой короб"], ["wheel", "Здесь собирают мотоцикл"]], marks: ["build:garage"], goal: ["build:garage"] },
    { name: "Гараж", say: "Ворота, яма и место для «Грома»", who: "mechanic", cost: { plank: 20, ingot: 10, stone: 16, steel: 8, oakplank: 6, bolts: 20, plastic: 6 }, gives: [["gears", "«Гром» под крышей"], ["fuel", "Сам делает бензин"]], marks: ["build:carbay"], goal: ["up:garage", "build:carbay"] },
    { name: "Автомастерская", say: "Подъёмник, краска и свет", who: "mechanic", cost: { steel: 12, mapleplank: 8, plastic: 8, bolts: 16, copperbar: 4 }, gives: [["gears", "Ремонт «Грома», обвес, краска"], ["boot", "Сам ходит за деталями"]], goal: ["up:garage"] },
  ] },
  kitchen: { name: "Кухня", folk: "farmer", levels: [
    { name: "Кухня", say: "Плита у окна и дверь на задний двор", cost: { plank: 10, stone: 10, nails: 6 }, gives: [["fire", "Своя кухня"], ["people", "Комната для фермера"]], marks: ["build:kitchen"], goal: ["build:kitchen"] },
    { name: "Большая кухня", say: "Котёл и длинный стол на террасе", at: "bench", cost: { ingot: 3, log: 6, stone: 6, plank: 6 }, gives: [["food", "Общий котёл: еды уходит меньше"], ["turn", "Фермер сама готовит обеды"]], marks: ["build:pot"], goal: ["build:pot"] },
  ] },
  farm: { name: "Задний двор", short: "Двор", folk: "farmer", levels: [
    { name: "Две грядки", say: "Земля за кухней", cost: { plank: 8, stone: 8 }, gives: [["sprout", "Своя еда"]], marks: ["build:field", "build:field"], goal: ["build:field"] },
    { name: "Огород и куры", say: "Четыре грядки и курятник", cost: { plank: 18, stone: 8, nails: 8, cloth: 2, corn: 4 }, gives: [["sprout", "Вдвое больше грядок"], ["egg", "Яйца"]], marks: ["build:field", "build:field", "build:coop"], goal: ["build:coop", "build:field"] },
    { name: "Теплица", say: "Стекло, тепло и свет", who: "farmer", cost: { plank: 10, steel: 6, plastic: 10, copperbar: 3, bolts: 6 }, gives: [["sprout", "Всё созревает в полтора раза быстрее"], ["boot", "Сама ходит за ягодами"]] },
  ] },
  fence: { name: "Забор", levels: [
    { name: "Частокол", say: "Брёвна, заострённые сверху, и ворота", cost: { log: 24, plank: 4, nails: 8 }, gives: [["wall", "Орда останется снаружи"], ["gun", "Стрелять можно через щели"]], marks: ["build:fort", "build:wall", "build:loop", "build:gate"], goal: ["build:wall", "build:loop", "build:fort", "build:gate"] },
    { name: "Кирпич и сталь", say: "Кирпичные столбы, стальные прутья", cost: { stone: 36, ingot: 10, bolts: 8 }, gives: [["wall", "Вдвое крепче"]], marks: ["up"], goal: ["fort"] },
    { name: "Стена", say: "Каменная стена, фонари и башня", cost: { stone: 40, plate: 10, steel: 6, bolts: 10, copperbar: 4 }, gives: [["wall", "Впятеро крепче брёвен"], ["gun", "Башня для стрелка"]], marks: ["up", "build:steelfence"], goal: ["build:steelfence"] },
  ] },
  mast: { name: "Мачта", levels: [
    { name: "Сирена", say: "Рупор на крыше", at: "bench", cost: { ingot: 2, copperbar: 1, tape: 1 }, gives: [["horn", "Созывает Орду, когда вы готовы"]], marks: ["build:siren"], goal: ["build:siren"] },
    { name: "Радиостанция", say: "Антенна и рация в доме", at: "bench", cost: { chip: 3, ingot: 4, bolts: 4, tape: 2 }, gives: [["sound", "Связь со спасателями"]], marks: ["build:radio"], goal: ["build:radio"] },
  ] },
  mine: { name: "Шахта", folk: "smelter", levels: [
    { name: "Шахта", who: "smelter", say: "Под двором руда. Копает шахтёр", cost: { log: 12, plank: 10, steel: 3, bolts: 6, rope: 4 }, gives: [["gears", "Руда, камень и уголь сами"]], marks: ["build:mine"], goal: ["build:mine"] },
  ] },
};
export const IDS = Object.keys(PARTS);
// Seconds of play it takes to build it with one pair of hands, level by level. The first things stand soon, a storey takes half
// an hour. The site itself: site.js.
export const SECS = {
  house: [120, 900, 1800], workshop: [90, 480, 900, 1200, 1800], tailor: [120, 600, 1200], carpentry: [90, 600, 1500], smeltery: [90, 600, 1500], store: [60, 360, 900, 1800],
  garage: [420, 1200, 1500], kitchen: [360, 480], farm: [180, 480, 1200], fence: [600, 1200, 1800], mast: [180, 600], mine: [900],
};
export const levelOf = (s, id) => s.estate?.[id] || 0;
export const topOf = (id) => PARTS[id].levels.length;
// All levels that are still to come.
export const later = (s, id) => PARTS[id].levels.slice(levelOf(s, id));
export const next = (s, id) => PARTS[id].levels[levelOf(s, id)] || null;
export const nameOf = (s, id) => PARTS[id].levels[levelOf(s, id) - 1]?.name || PARTS[id].name;
// How far the whole estate has come, from 0 to 1: the garden, the ways and the lights grow with it.
export const share = (e) => IDS.reduce((a, id) => a + (e?.[id] || 0), 0) / IDS.reduce((a, id) => a + topOf(id), 0);
export const stageOf = (e) => Math.min(5, Math.floor(share(e) * 6.4));

// ---------- what a level takes ----------
// Everything but the material, met or not: [{ ok, text, folk }].
export function needs(s, id) {
  const l = next(s, id), list = [];
  if (!l) return list;
  if (l.at) list.push({ ok: !!built(s, l.at), text: "Сначала верстак" });
  if (l.who) { const p = FOLK[l.who], home = lives(s, l.who); list.push({ ok: home, folk: l.who, text: home ? p.name + ", " + p.job : "Нужен " + p.job }); }
  if (l.town) list.push({ ok: !!s.town, text: s.town ? "Пять жителей" : "Нужно пять жителей", icon: "people" });
  // A station that is there already need not be told.
  return list.filter((q) => !(q.ok && q.text === "Сначала верстак"));
}
// Why nothing can be built just now at all, or nothing.
export const hindered = (s) => (s.wave ? "Сначала отбейте атаку" : s.zone ? "Строить можно только дома" : s.site ? "Сначала достроим: " + PARTS[s.site.id].levels[s.site.to - 1].name.toLowerCase() : "");
export const ready = (s, id) => !!next(s, id) && needs(s, id).every((q) => q.ok);
export const can = (s, id) => !hindered(s) && ready(s, id) && !missing(s, next(s, id).cost).length;
// So many parts could be built now, for the button.
export const open = (s) => (s.site ? [] : IDS.filter((id) => can(s, id)));

// Closed rooms with a roof of their own, from this level on: while one of them is being built its new walls stand already as far as
// they have come. Of everything else one sees only a frame of beams until it is finished, see scaffold.js.
const ROOMS = { house: 1, kitchen: 1, tailor: 1, workshop: 2, carpentry: 2, smeltery: 2, store: 2, garage: 2 };
export const roomy = (id, level) => level >= (ROOMS[id] || 99);
// How the house is drawn and walked through: as it is, or with the rooms that are being built.
export const plan = (s) => (s.site && roomy(s.site.id, s.site.to) ? { ...s.estate, [s.site.id]: s.site.to } : s.estate);

// Which part a task means: "build:saw", "up:gunbench". lvl: how far it has to be then.
export function aimOf(s, goal) {
  for (const id of IDS) { const i = PARTS[id].levels.findIndex((l, i) => l.goal?.includes(goal) && i >= levelOf(s, id)); if (i >= 0) return { id, lvl: i + 1 }; }
  return null;
}
// The part a station belongs to.
export const partOf = (t) => ({ bench: "workshop", gunbench: "workshop", smithy: "workshop", loom: "tailor", saw: "carpentry", sawmill: "carpentry", furnace: "smeltery", smeltery: "smeltery", garage: "garage", carbay: "garage", smallbox: "store", box: "store", wardrobe: "store", barn: "store", field: "farm", coop: "farm", pot: "kitchen", siren: "mast", radio: "mast", mine: "mine", house: "house" }[t] || null);

// ---------- the stations ----------
const at = ([x, z, rot]) => ({ x, z, rot });
// Everything that has to stand somewhere at these levels, with its place: { t, x, z, rot, mod, grade, i }. i: which one of several.
// p: where they stand while something is being built: in the new room already, as good as they were.
export function stations(s, e = s.estate, p = e) {
  const list = [], put = (mod, t, where, more) => list.push({ t, ...at(where), mod, ...more });
  if (e.workshop > 4) put("workshop", "smithy", AT.smithy, { grade: 1 });
  else { if (e.workshop) put("workshop", "bench", AT.bench[+(p.workshop > 1)]); if (e.workshop > 1) put("workshop", "gunbench", AT.gunbench, { grade: e.workshop - 2 }); }
  if (e.tailor) put("tailor", "loom", AT.loom[Math.min(3, e.tailor) - 1], { grade: e.tailor - 1 });
  if (e.carpentry > 2) put("carpentry", "sawmill", AT.sawmill); else if (e.carpentry) put("carpentry", "saw", AT.saw[Math.min(2, p.carpentry) - 1], { grade: e.carpentry - 1 });
  if (e.smeltery > 2) put("smeltery", "smeltery", AT.smeltery); else if (e.smeltery) put("smeltery", "furnace", AT.furnace[Math.min(2, p.smeltery) - 1], { grade: e.smeltery - 1 });
  if (e.store > 2) put("store", "barn", AT.barn, { grade: e.store - 3 });
  else { const k = +(e.store > 1); if (e.store) put("store", "smallbox", AT.shelves.smallbox[k]); if (k) { put("store", "box", AT.shelves.box[1]); put("store", "wardrobe", AT.shelves.wardrobe[1]); } }
  if (e.garage) put("garage", "garage", AT.garage[+(p.garage > 1)], { grade: e.garage - 1 });
  if (e.garage > 1) put("garage", "carbay", AT.carbay);
  if (e.kitchen > 1) put("kitchen", "pot", AT.pot);
  AT.fields.slice(0, [0, 2, 4, 4][e.farm]).forEach((q, i) => put("farm", "field", q, { i }));
  if (e.farm > 1) put("farm", "coop", AT.coop);
  if (e.mast) put("mast", "siren", AT.siren);
  if (e.mast > 1) put("mast", "radio", AT.radio);
  if (e.mine) put("mine", "mine", AT.mine);
  if (e.fence) LINE.forEach((q, i) => { if (!s.ruins.some((v) => v.mod === "fence" && v.i === i)) list.push({ ...section(q, i, e.fence) }); });
  return list;
}
// One piece of the fence, or a gate. Through all of them one can shoot.
export const section = (q, i, level) => ({ t: q.gate ? "gate" : level === 2 ? "steelfence" : "loop", x: q.x, z: q.z, rot: q.along ? 0 : Math.PI / 2, mod: "fence", i, grade: level - 1 });
export const stoveAt = (e) => AT.stove[e?.kitchen || 0];

// What is new in the yard begins like this.
function raise(s, q) {
  const { cells } = BUILDS[q.t], b = { ...q };
  if (cells && !isShelf(q)) b.store = Array(cells).fill(null);
  if (isFort(q)) b.hp = fortHp(q, s);
  if (q.t === "field") Object.assign(b, { crop: "", grown: 0, at: s.time });
  if (q.t === "coop") Object.assign(b, { feed: 2, egg: 0, eggs: 0, at: s.time });
  return b;
}
// Makes s.built agree with the levels: what is there stays what it is and goes to its place, what is missing comes, what
// something better has taken the place of goes. Nothing that lies in it is lost.
export function sync(s) {
  s.home = { t: "house", grade: Math.max(0, levelOf(s, "house") - 1), mod: "house" };
  const p = plan(s), list = stations(s, s.estate, p), walls = [...Object.keys(WINGS).filter((id) => p[id]).map((id) => WINGS[id]), ...passages(p, s.site?.id).map((id) => PASSAGES[id])], own = (b) => !b.mod || b.mod === "garden", left = s.built.filter((b) => !own(b)), now = [];
  for (const q of list) {
    let i = left.findIndex((b) => b.t === q.t && b.i === q.i);
    if (i < 0 && q.mod !== "fence") i = left.findIndex((b) => b.t === q.t);
    if (i < 0 && q.mod === "fence") i = left.findIndex((b) => b.mod === "fence" && b.i === q.i);
    const b = i < 0 ? raise(s, q) : left.splice(i, 1)[0], up = isFort(q) && (b.grade || 0) !== q.grade;
    Object.assign(b, q);
    // A better fence is whole again.
    if (up || (isFort(b) && !(b.hp <= fortHp(b, s)))) b.hp = fortHp(b, s);
    now.push(b);
  }
  // What lay in them, and what lay half done on them, is his. The orders belong to the master and go on by themselves.
  for (const b of left) for (const o of [...(b.store || []), ...Object.entries(held(b)).map(([k, n]) => ({ k, n, w: b.mine.worn?.[k] }))]) if (o) shelve(s, o.k, o.n, o.w);
  // What he rides stays where he has left it, unless a wall stands there now.
  for (const b of s.built) if (b.loose && s.riding !== b.t && [WINGS.house, ...walls].some((r) => inside(b.x, b.z, r, 0.8))) delete b.loose;
  // What he has bought for his garden stands where it stood.
  for (const b of s.built) if (b.mod === "garden") Object.assign(b, at(GARDEN[(b.i || 0) % GARDEN.length]));
  s.built.splice(0, s.built.length, ...s.built.filter(own), ...now);
  // Nothing he has pushed about stands where a wall stands now.
  const car = s.spots?.truck;
  if (car && s.riding !== "grom" && !s.built.find((b) => b.t === "carbay")?.car && walls.some((r) => inside(car[0], car[1], r, 1.5))) delete s.spots.truck;
  for (const [k, h] of Object.entries(s.folk)) Object.assign(h, at(homeOf(s, k).spot));
  // Everything he rides is in its place.
  park(s);
  arrange(s);
  return s;
}
function shelve(s, k, n, w) {
  n = stow(s, k, n, w);
  while (n > 0) { s.chest.push(null); n = put(s.chest, s.chest.length, k, n, w); }
}
// Puts the next level of a part there for its price. Returns the level, or nothing if that is not possible.
export function build(s, id) {
  const l = next(s, id);
  if (!can(s, id)) return null;
  pay(s, l.cost);
  return rise(s, id);
}
// It stands. For whoever has paid for it before, see site.js.
export function rise(s, id) {
  const l = next(s, id);
  if (!l) return null;
  if (id === "fence") s.ruins = s.ruins.filter((v) => v.mod !== "fence");
  const was = HEARTS[levelOf(s, "house")], whole = fence(s).map((b) => [b, b.hp / fortHp(b, s)]);
  s.estate[id] = levelOf(s, id) + 1;
  for (const k of l.marks || []) note(s, k);
  note(s, "estate");
  sync(s);
  // A strong house makes the fence stronger at once: as whole as it was, it stays.
  for (const [b, q] of whole) if (id !== "fence" && s.built.includes(b)) b.hp = q >= 1 ? fortHp(b, s) : +(q * fortHp(b, s)).toFixed(2);
  s.hp += HEARTS[levelOf(s, "house")] - was;
  return l;
}

// ---------- who lives where ----------
// Everybody has his chamber where he works. part, level: which wing that is, shed: it is only a roof yet, bag: he sleeps by the
// fire until it is built. spot: where he stands in it, bed: where he lies.
export function homeOf(s, k) {
  const c = CHAMBERS[k], level = c ? levelOf(s, c.part) : 0;
  // Beside a bed under a roof, or a sleeping bag.
  const by = ([x, z, rot], far) => [x + far * Math.cos(rot), z - far * Math.sin(rot), rot];
  if (!c || !level) return { bag: true, part: c?.part, level: 0, spot: by(BAGS[k] || BAGS.gunsmith, 0.72) };
  // While his room gets its walls his bed stands in it already.
  const shed = Math.max(level, plan(s)[c.part]) < 2 && c.part !== "kitchen";
  return { part: c.part, level, shed, spot: shed ? [...c.by, c.shed[2]] : c.spot, bed: c.bed, r: shed ? null : c.r };
}

// ---------- the fence ----------
export const fence = (s) => s.built.filter((b) => b.mod === "fence");
const broken = (s) => s.ruins.filter((v) => v.mod === "fence");
// What a piece needs to be whole again, and what one costs that has fallen.
export const fixOf = (b) => GRADES[b.grade || 0].fix;
// Whoever has a section of steel from the forge takes that.
// used: so many of them are meant for other pieces already.
export const riseOf = (level, s, used = 0) => (s && level > 1 && count(s, "section") > used ? { section: 1 } : [{ log: 3, nails: 1 }, { stone: 4, ingot: 1 }, { stone: 4, plate: 1 }][level - 1]);
export const hurt = (s) => fence(s).filter((b) => b.hp < fortHp(b, s) - 0.5);
// All of it: what is hurt and what has fallen. n: so many pieces.
export function damage(s) {
  const cost = {}, add = (c) => { for (const [k, n] of Object.entries(c)) cost[k] = (cost[k] || 0) + n; }, a = hurt(s), f = broken(s);
  let used = 0;
  a.forEach((b) => add(fixOf(b)));
  f.forEach(() => { const c = riseOf(levelOf(s, "fence"), s, used); used += c.section || 0; add(c); });
  return { n: a.length + f.length, fallen: f.length, cost };
}
// Is there enough for a single piece of it?
export const mendable = (s) => hurt(s).some((b) => !missing(s, fixOf(b)).length) || (broken(s).length > 0 && !missing(s, riseOf(levelOf(s, "fence"), s)).length);
export function fix(s, b) {
  if (!(b.hp < fortHp(b, s)) || missing(s, fixOf(b)).length) return false;
  pay(s, fixOf(b));
  b.hp = fortHp(b, s);
  return true;
}
// Sets up a fallen piece again. Returns it, or nothing.
export function erect(s, ruin) {
  const level = levelOf(s, "fence"), cost = riseOf(level, s);
  if (!level || missing(s, cost).length) return null;
  pay(s, cost);
  s.ruins.splice(s.ruins.indexOf(ruin), 1);
  const b = raise(s, section(LINE[ruin.i], ruin.i, level));
  s.built.push(b);
  return b;
}
// As much of the damage as there is material for. Returns how many pieces are whole again.
export function mendAll(s) {
  let n = 0;
  for (const v of [...broken(s)]) if (erect(s, v)) n++;
  for (const b of hurt(s)) if (fix(s, b)) n++;
  return n;
}

// ---------- the garden ----------
// What he has brought from the market finds its place by itself.
const DECOR = Object.keys(BUILDS).filter((k) => BUILDS[k].decor);
export function plant(s) {
  const got = [];
  for (const t of DECOR) while (count({ ...s, zone: 0 }, t) > 0) {
    const free = GARDEN.findIndex((_, i) => !s.built.some((b) => b.mod === "garden" && b.i === i));
    if (free < 0 || !take({ ...s, zone: 0 }, t, 1)) break;
    s.built.push({ t, ...at(GARDEN[free]), mod: "garden", i: free });
    got.push(t);
  }
  if (got.length) arrange(s);
  return got;
}

// ---------- older games ----------
export const START = { house: 0, workshop: 0, tailor: 0, carpentry: 0, smeltery: 0, store: 0, garage: 0, kitchen: 0, farm: 0, fence: 0, mast: 0, mine: 0 };
const PLACES = [15, 25, 70, 240, 400];
const sum = (id, from, to) => { const all = {}; for (const { cost } of PARTS[id].levels.slice(from, to)) for (const [k, n] of Object.entries(cost)) all[k] = (all[k] || 0) + n; return all; };
// What a save says about the building site, as far as it makes sense. What stands already, or what nobody knows, is none.
function ground(s) {
  const v = s.site, r = s.ready;
  if (r !== undefined && !(r && PARTS[r.id] && r.to >= 1 && r.to <= levelOf(s, r.id))) delete s.ready;
  if (v === undefined) return;
  if (!v || typeof v !== "object" || !PARTS[v.id] || v.to !== levelOf(s, v.id) + 1 || v.to > topOf(v.id)) return void delete s.site;
  const all = SECS[v.id][v.to - 1], now = Date.now(), num = (x, a, b) => (Number.isFinite(+x) ? Math.max(a, Math.min(b, +x)) : a);
  s.site = { id: v.id, to: v.to, all, t: num(v.t, 0, all), hand: num(v.hand, 0, 1), at: v.at > 0 && v.at <= now ? +v.at : now };
}
// Whoever has a yard full of huts and walls keeps everything: every station becomes the part it belongs to, and what has no place
// any more comes back as material. Called for every game that is opened; one that has an estate already is only looked over.
export function settleIn(s) {
  const fine = Number.isFinite, old = !(s.estate && typeof s.estate === "object"), e = { ...START };
  for (const id of IDS) if (!old && fine(+s.estate[id])) e[id] = Math.max(0, Math.min(topOf(id), Math.floor(+s.estate[id])));
  s.ruins = (Array.isArray(s.ruins) ? s.ruins : []).filter((v) => v?.mod === "fence" && LINE[v.i]);
  if (!old) { s.estate = e; ground(s); return sync(s); }
  delete s.site;
  const all = (...ts) => s.built.filter((b) => ts.includes(b.t)), has = (t) => all(t)[0], up = (id, n) => (e[id] = Math.max(e[id], n)), back = {}, give = (list) => { for (const [k, n] of Object.entries(list)) if (n > 0) back[k] = (back[k] || 0) + n; };
  // What the things were worth, less what the level costs that they have become.
  const rest = (things, cost) => { const w = {}; for (const b of things) for (const [k, n] of [...Object.entries(worth(b)), ...(isFort(b) && b.t !== "steelfence" ? GRADES.slice(1, 1 + (b.grade || 0)).flatMap((q) => Object.entries(q.cost)) : [])]) w[k] = (w[k] || 0) + n; for (const [k, n] of Object.entries(cost)) if (w[k]) w[k] = Math.max(0, w[k] - n); give(w); };
  if (has("bench")) up("workshop", 1);
  if (has("gunbench")) up("workshop", 2 + Math.min(2, has("gunbench").grade || 0));
  if (has("smithy")) up("workshop", 5);
  if (has("saw")) up("carpentry", 1 + Math.min(1, has("saw").grade || 0));
  if (has("sawmill")) up("carpentry", 3);
  if (has("furnace")) up("smeltery", 1 + Math.min(1, has("furnace").grade || 0));
  if (has("smeltery")) up("smeltery", 3);
  if (has("garage")) up("garage", 1 + Math.min(2, has("garage").grade || 0));
  if (has("carbay")) up("garage", 2);
  if (has("pot")) up("kitchen", 2);
  if (s.folk?.farmer && !s.folk.farmer.raw) up("kitchen", 1);
  if (has("coop") || all("field").length > 2) up("farm", 2); else if (has("field")) up("farm", 1);
  if (has("siren")) up("mast", 1);
  if (has("radio")) up("mast", 2);
  if (has("mine")) up("mine", 1);
  // The storehouse has at least as many places as before.
  const shelves = all("smallbox", "box", "wardrobe"), barn = has("barn"), many = barn ? (barn.grade ? 400 : 240) : 15 + shelves.reduce((a, b) => a + BUILDS[b.t].cells, 0);
  e.store = Math.max(0, PLACES.findIndex((n) => n >= many));
  if (many > 400 || e.store < 0) e.store = 4;
  if (!barn) rest(shelves, sum("store", 0, e.store));
  // His walls and gates become the fence, as good as the better half of them.
  const forts = s.built.filter((b) => isFort(b)), sorted = forts.map((b) => b.grade || 0).sort((a, b) => a - b), typical = sorted[Math.floor(sorted.length * 0.6)] || 0;
  if (forts.length > 2 || (s.count?.["build:fort"] || 0) > 2) e.fence = 1 + (forts.length > 3 ? typical : 0);
  rest(forts, sum("fence", 0, e.fence));
  rest(all("floor"), {});
  // The bicycle comes home from wherever he has left it in the old yard.
  for (const b of s.built) delete b.loose;
  // The house itself: strong, mended, or as he found it. Whoever has fought here has a roof over his head.
  e.house = s.home?.grade ? 2 : s.mended?.length || forts.length || (s.count?.["build:fort"] || 0) ? 1 : 0;
  s.estate = e;
  // The story waits for nothing that stands already: what the levels would have told it is told.
  const told = {};
  for (const id of IDS) for (const l of PARTS[id].levels.slice(0, e[id])) for (const k of l.marks || []) told[k] = (told[k] || 0) + 1;
  s.count ||= {};
  for (const [k, n] of Object.entries(told)) s.count[k] = Math.max(s.count[k] || 0, n);
  // The fence is one piece of work now. Two walls in the grass were none yet.
  for (const k of ["build:fort", "up"]) s.count[k] = told[k] || 0;
  // Whoever has mended his house already is not asked to.
  if (told["build:home"]) (s.base ||= {})["build:home"] = 1;
  s.mended = [];
  s.spots = {};
  const gone = ["floor", "wall", "loop", "gate", "steelfence"], keep = [...s.built];
  s.built.splice(0, s.built.length, ...keep.filter((b) => !gone.includes(b.t)));
  // Everything that has a part belongs to it from now on; bicycle and motorcycle are his own.
  let g = 0, f = 0;
  for (const b of s.built) if (BUILDS[b.t]?.decor) Object.assign(b, { mod: "garden", i: g, ...at(GARDEN[g++ % GARDEN.length]) }); else if (partOf(b.t)) Object.assign(b, { mod: partOf(b.t), ...(b.t === "field" ? { i: f++ } : {}) });
  // Beds there are four at most, and what is on them stays on them.
  const car = has("carbay")?.car;
  sync(s);
  if (car && built(s, "carbay")) built(s, "carbay").car = car;
  for (const [k, n] of Object.entries(back)) if (ITEMS[k]) shelve(s, k, n);
  arrange(s);
  if (!s.zone && !clearAt(s.x, s.z)) [s.x, s.z] = ARRIVE;
  // Told once, if there was anything to tell: a game of a few minutes has only the old house.
  if (keep.length || s.home.grade) s.news = { ...s.news, estate: Object.entries(back).filter(([, n]) => n > 0) };
  return s;
}
const clearAt = (x, z) => ![...Object.values(WINGS), ...CLEAR].some((r) => inside(x, z, r, 0.4));
