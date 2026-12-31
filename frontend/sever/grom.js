// «Гром»: what it takes until the old car runs again, what can be hung on it, what it has gone through and what it carries.
// Rules and words without a screen, so that tests can cover them. How it looks: car.js, its window: gromview.js, the work in
// its room: fitting.js, the ride: roads.js and dash.js.
import { FROM, ITEMS } from "./data.js";
import { count, levelOf, missing, take } from "./inventory.js";
import { lives } from "./people.js";
import { hallOf, homed } from "./carbay.js";
import { lists, own } from "./cycle.js";
import { LIE } from "./wheels.js";
import { lockOf } from "./roads.js";

// ---------- what a game knows about it ----------
// on: the parts that are in it. hp: how whole it is, out of a hundred. kit: what hangs on it. paint: which of the colours.
// plans: the pieces of the drawing the mechanic has seen. tank: like the one of the motorcycle, see cycle.js: 1, it is full and
// nothing has come of it yet, 2, he is out with it. left: it stands on the road somewhere and he is out on foot. had: what he
// was told of. from: where in the yard he has taken it from, [x, z, rot, how it stood in its room], as long as he drives about.
export const blank = () => ({ on: {}, hp: 100, kit: {}, paint: 0, plans: [], tank: 0, left: 0, had: {} });
export const HP = 100, CELLS = 60, MORE = 15, CANS = 2;
const g = (s) => s.grom || blank();

// ---------- the repair ----------
// Six things, each of them mounted on its own, in any order.
export const PARTS = ["bigwheel", "v8", "radiator", "gearbox", "pump", "battery"];
export const NEED = { bigwheel: 4, v8: 1, radiator: 1, gearbox: 1, pump: 1, battery: 1 };
export const GARAGE = 3;
export const isOn = (s, k) => !!g(s).on[k];
export const done = (s) => PARTS.filter((k) => isOn(s, k)).length;
export const runs = (s) => done(s) === PARTS.length;
// How many of them there are, wherever they lie: on the shelves, in his backpack, in the boot of the car itself.
export const have = (s, k) => Math.min(NEED[k], own(s, k));
export const ready = (s, k) => !isOn(s, k) && have(s, k) >= NEED[k];
function pull(s, k, n) {
  for (const l of lists(s)) for (let i = l.length; i-- && n; ) if (l[i]?.k === k) { const c = Math.min(n, l[i].n); n -= c; if (!(l[i].n -= c)) l[i] = null; }
}
// The pieces of the drawing: under which name each of them lies about, and where.
export const PLANS = { 1: ["plan", "Старый бункер, хранилище на нижнем этаже"], 2: ["plan2", "Торговый город, автосалон"], 3: ["plan3", "Старый аэродром, ангар"] };
export const drawn = (s, n) => !n || g(s).plans.includes(n) || own(s, PLANS[n][0]) > 0;
// He shows it to the mechanic: from then on it hangs in the garage and takes no place on the shelves.
function study(s, n) {
  if (!n || g(s).plans.includes(n)) return;
  s.grom.plans.push(n);
  pull(s, PLANS[n][0], 1);
}
// It is worked on in peace, and only at home.
const away = (s) => (s.zone ? "Сначала вернитесь домой" : s.wave ? "Сначала отбейте атаку" : "");
// What has to be there before anything can be done to it, or nothing: the room, the car in it, the man, the garage. k: this part: what
// is light he puts on by himself as soon as the car stands in there, only what is heavy takes the mechanic and his hoist.
export const HEAVY = ["v8", "gearbox"];
export function barred(s, k) {
  if (!hallOf(s)) return "Сначала постройте гараж с воротами";
  if (!homed(s)) return "Сначала закатите «Гром» в гараж";
  if (k && !HEAVY.includes(k)) return "";
  if (!lives(s, "mechanic")) return "Нужен механик. Ищите живых людей: кто-то из них это умеет";
  return levelOf(s, "garage") < GARAGE ? "Сначала улучшите гараж до " + GARAGE + " уровня" : "";
}
// Why this part cannot be mounted now, or nothing.
export function fitNo(s, k) {
  if (isOn(s, k)) return "Уже стоит";
  if (away(s)) return away(s);
  if (have(s, k) < NEED[k]) return ITEMS[k].name + ": " + FROM[k];
  return barred(s, k) || (k === "v8" && !drawn(s, 1) ? "Нужна схема, часть 1 из 3. " + PLANS[1][1] : "");
}
export function fit(s, k) {
  if (fitNo(s, k)) return false;
  pull(s, k, NEED[k]);
  if (k === "v8") study(s, 1);
  s.grom.on[k] = 1;
  // Now it runs: it is whole, its boot is as big as it gets, and it is the first he thinks of when he wants to drive.
  if (runs(s)) { s.grom.hp = HP; roomy(s); delete s.cycle?.pick; }
  return true;
}
// What he can mount right now, and what he is after: what lies where he is, then the first he can get to.
export const next = (s) => PARTS.find((k) => !fitNo(s, k)) || null;
export const missed = (s) => PARTS.filter((k) => !isOn(s, k) && own(s, k) < NEED[k]);
export function wanted(s) {
  const miss = missed(s), zone = (k) => LIE[k]?.zone;
  return miss.find((k) => zone(k) !== undefined && zone(k) === s.zone) || miss.find((k) => zone(k) !== undefined && !lockOf(s, zone(k))) || miss[0] || null;
}

// ---------- how it looks by now ----------
// Every part that is in it takes away some of the rust, and something of its own can be seen: see car.js. Once it runs, what the
// road has done to it can be seen as well: first the windscreen, then the wing, a lamp and a tyre, and in the end it stands there
// like a wreck.
const RUST = [1, 0.82, 0.66, 0.5, 0.33, 0.16, 0], SCARS = [[75, "crack"], [50, "dent"], [35, "drop"], [20, "gone"], [0, "flat"]];
// Paint: the old orange first. ink: the stripes and the bolt.
export const PAINTS = [
  { name: "Огонь", hex: 0xa83a08, ink: "#121010" }, { name: "Вишня", hex: 0x7a0d12, ink: "#e8e2d2" }, { name: "Гроза", hex: 0x123a78, ink: "#e8e2d2" },
  { name: "Уголь", hex: 0x17191c, ink: "#c8501a" }, { name: "Болото", hex: 0x3a4a18, ink: "#121010" },
];
export function shape(s) {
  const q = g(s), n = done(s), { on, kit } = q, p = PAINTS[q.paint] || PAINTS[0], fresh = n === PARTS.length, hp = fresh ? q.hp : HP;
  return {
    rust: RUST[n], hex: n || q.paint ? p.hex : undefined, ink: p.ink, flat: !on.bigwheel, worn: on.bigwheel ? 0 : 1, gone: !on.radiator, crack: !on.pump, drop: !on.pump, dent: !on.gearbox, door: on.gearbox ? 0 : 0.42,
    bay: { v8: !!on.v8, radiator: !!on.radiator, battery: !!on.battery }, lit: fresh,
    kit: { ram: !!kit.ram, plates: !!kit.plates, spikes: !!kit.spikes, rack: !!kit.rack, lamps: !!kit.rack, pipes: !!kit.turbo },
    // Scratched to the bare metal, the more the less is left of it.
    ...(hp < HP ? { rust: hp > 75 ? 0.1 : hp > 40 ? 0.3 : hp > 0 ? 0.52 : 0.85, ...Object.fromEntries(SCARS.filter(([at]) => hp <= at).map(([, k]) => [k, true])), ...(hp ? {} : { door: 0.2, lit: false }) } : {}),
  };
}

// ---------- what can be hung on it ----------
// plan: which piece of the drawing it takes. gives: what it is good for, in a few words.
export const KIT = {
  ram: { name: "Таран", cost: { steel: 10, bolts: 8 }, plan: 2, gives: "Громилы летят, а не стоят", note: "Плуг из труб и шипов перед решёткой. Здоровяки больше не останавливают машину." },
  plates: { name: "Броня", cost: { plate: 8, bolts: 10 }, plan: 2, gives: "Вдвое меньше урона машине", note: "Стальные листы по бортам и решётки на стёклах." },
  rack: { name: "Рама с фарами", cost: { ingot: 8, bolts: 6, battery: 1, plastic: 3 }, gives: "Ещё " + MORE + " мест, в тумане видно дальше", note: "Решётка на крыше для груза и четыре фары в ряд." },
  spikes: { name: "Шипы на колёсах", cost: { steel: 4, nails: 12 }, gives: "Кто стоит рядом, тот падает", note: "Заточенные прутья на колёсах и порогах." },
  turbo: { name: "Турбина", cost: { steel: 6, copperbar: 6, motor: 1, chip: 1 }, plan: 3, gives: "Кнопка «Форсаж»: 3 секунды огня", note: "Трубы вдоль порогов и через капот. На форсаже летят все." },
};
export const KITS = Object.keys(KIT);
export const hung = (s, k) => !!g(s).kit[k];
// Armour that the smithy of the settlement has forged on order fits at once: no drawing and no other iron.
export const forged = (s, k) => k === "plates" && count(s, "cararmor") > 0;
export const priceOf = (s, k) => (forged(s, k) ? { cararmor: 1 } : KIT[k].cost);
export function kitNo(s, k) {
  const q = KIT[k];
  if (hung(s, k)) return "Уже стоит";
  if (!drawn(s, q.plan) && !forged(s, k)) return "Нужна схема, часть " + q.plan + " из 3. " + PLANS[q.plan][1];
  if (!runs(s)) return "Сначала почините «Гром»";
  if (away(s)) return away(s);
  return barred(s);
}
export const canKit = (s, k) => !kitNo(s, k) && !missing(s, priceOf(s, k)).length;
export function hang(s, k) {
  if (!canKit(s, k)) return false;
  const ready = forged(s, k);
  for (const [i, n] of Object.entries(priceOf(s, k))) take(s, i, n);
  if (!ready) study(s, KIT[k].plan);
  s.grom.kit[k] = 1;
  roomy(s);
  return true;
}
export const TIN = { plastic: 3, cloth: 2 };
// The colour it has already costs nothing and changes nothing.
export const paintNo = (s, i) => (!PAINTS[i] ? "Такой краски нет" : !runs(s) ? "Сначала почините «Гром»" : away(s) || barred(s) || (g(s).paint === i ? "Уже в этом цвете" : ""));
export const canPaint = (s, i) => !paintNo(s, i) && !missing(s, TIN).length;
export function paint(s, i) {
  if (!canPaint(s, i)) return false;
  for (const [k, n] of Object.entries(TIN)) take(s, k, n);
  s.grom.paint = i;
  return true;
}

// What his hand means beside the car in its room: the picture in which he puts it together, then steel, then the window. sub: in
// small letters how far it is.
export function chore(s) {
  // As long as it does not run all its parts are put in in one picture, see rigview.js.
  if (!runs(s)) return { k: next(s) || "", text: "Собирать «Гром»", sub: done(s) + " из " + PARTS.length };
  if (hurt(s)) return mendNo(s) ? { k: "", text: "«Гром» побит, нужна сталь: " + bars(s) } : { k: "mend", text: "Починить «Гром», уйдёт стали: " + Math.min(bars(s), count(s, "steel")) };
  return { k: "", text: "Обвес и покраска «Грома»" };
}

// ---------- its boot ----------
export const cells = (s) => (runs(s) ? CELLS + (hung(s, "rack") ? MORE : 0) : 15);
// Never fewer places than there are things in it.
function roomy(s) { while (s.truck.length < cells(s)) s.truck.push(null); }

// ---------- what it goes through ----------
export const PLATE = 20;
export const hurt = (s) => runs(s) && g(s).hp < HP;
export const dead = (s) => runs(s) && g(s).hp <= 0;
// So many bars of steel make it whole again. He may do as much of it as he has steel for.
export const bars = (s) => Math.ceil((HP - g(s).hp) / PLATE - 1e-9);
export const mendNo = (s) => (!runs(s) ? "Сначала почините «Гром»" : !hurt(s) ? "«Гром» цел" : away(s) || (count(s, "steel") ? "" : "Нужна сталь"));
export function mend(s) {
  if (mendNo(s)) return 0;
  const n = Math.min(bars(s), count(s, "steel"));
  take(s, "steel", n);
  s.grom.hp = Math.min(HP, Math.round(s.grom.hp) + n * PLATE);
  return n;
}
// On the way: whatever it has lost is lost at once, so that neither a run that is broken off nor a new start brings it back.
export function dents(s, hp) {
  s.grom.hp = Math.max(0, Math.min(HP, Math.round(hp)));
  if (!s.grom.hp && s.riding === "grom") s.riding = "";
  // It stands on the road, and he goes on by foot. From home nobody has to fetch it far.
  if (!s.grom.hp && s.zone) s.grom.left = 1;
}
export const towed = (s) => !!s.zone && s.cycle?.out === "grom" && !!g(s).left;

// ---------- did he find something? ----------
// The next thing nobody has told him yet: { k, n }: so many of the six he has or has mounted, or nothing.
export const got = (s) => PARTS.filter((k) => isOn(s, k) || own(s, k) >= NEED[k]).length;
export function found(s) {
  const q = s.grom, k = PARTS.find((v) => v !== "battery" && !q.on[v] && own(s, v) > (q.had[v] || 0));
  q.had = Object.fromEntries(PARTS.map((v) => [v, own(s, v)]));
  return k ? { k, n: got(s) } : null;
}

// ---------- words ----------
const known = (s) => !!s.folk?.mechanic && !s.folk.mechanic.raw;
const SAYS = { bigwheel: "Все четыре круглые. Уже хорошо.", v8: "Восемь цилиндров. Вот это сердце!", radiator: "Соты целые, течь не будет.", gearbox: "Тяжёлая, зато передачи щёлкают.", pump: "Качает. Мелочь, а без неё никуда." };
export const says = (s, k, n) => (n === PARTS.length && known(s) && drawn(s, 1) ? "Для «Грома» есть всё." : SAYS[k]);
// What the mechanic says when it starts, and what stands in the title.
export const ROAR = "Поёт!", TITLE = ["Гром на ходу", "мест: " + CELLS + ", две канистры на поездку"];
// What comes next with the car, for the list of the mechanic, see people.js. Nothing when it runs.
export function task(s) {
  if (runs(s)) return null;
  const n = got(s), all = PARTS.length;
  // What he can put on by himself needs no better garage.
  if (levelOf(s, "garage") < GARAGE && homed(s) && next({ ...s, zone: 0, wave: 0 })) return { id: "mount", text: "Поставить детали на «Гром»", p: done(s), n: all, goal: "grom:mount" };
  if (levelOf(s, "garage") < GARAGE) return { id: "up3", text: "Улучшить гараж до 3 уровня", goal: "up:garage" };
  if (!hallOf(s)) return { id: "carbay", text: "Построить гараж с воротами для «Грома»", goal: "build:carbay" };
  if (!homed(s)) return { id: "roll", text: "Закатить «Гром» в гараж", goal: "grom:roll" };
  // What he can do about it at home counts wherever he is, and in the middle of an attack as well.
  if (next({ ...s, zone: 0, wave: 0 })) return { id: "mount", text: "Поставить детали на «Гром»", p: done(s), n: all, goal: "grom:mount" };
  if (missed(s).length) return { id: "hunt", text: "Найти детали для «Грома»", p: n, n: all, goal: "part:" + wanted(s) };
  // Everything is found: only the drawing can still be missing. Else it is the people or the room he lacks, and that is told at the car.
  return drawn(s, 1) ? { id: "mount", text: "Поставить детали на «Гром»", p: done(s), n: all, goal: "grom:mount" } : { id: "plan", text: "Найти схему двигателя в бункере", goal: "grom:plan" };
}

// ---------- older games ----------
const whole = (v, top) => Math.min(top, Math.max(0, Math.floor(+v) || 0));
// Whatever a game says about it, only what makes sense is used.
export function revive(s) {
  const v = s.grom && typeof s.grom === "object" && !Array.isArray(s.grom) ? s.grom : {}, fine = (o, keys) => Object.fromEntries(keys.filter((k) => o && typeof o === "object" && o[k]).map((k) => [k, 1])), q = (s.grom = blank());
  q.on = fine(v.on, PARTS);
  q.kit = runs(s) ? fine(v.kit, KITS) : {};
  q.hp = v.hp === undefined ? HP : whole(v.hp, HP);
  q.paint = PAINTS[v.paint] ? +v.paint : 0;
  q.plans = [1, 2, 3].filter((n) => Array.isArray(v.plans) && v.plans.includes(n));
  q.tank = runs(s) ? whole(v.tank, 2) : 0;
  q.had = v.had && typeof v.had === "object" ? Object.fromEntries(PARTS.map((k) => [k, whole(v.had[k], 99)])) : Object.fromEntries(PARTS.map((k) => [k, own(s, k)]));
  q.left = runs(s) && s.zone && v.left ? 1 : 0;
  if (!s.zone && Array.isArray(v.from) && v.from.length > 2 && v.from.every(Number.isFinite)) q.from = v.from.slice(0, 4);
  if (!Array.isArray(s.truck)) s.truck = [];
  while (s.truck.length < 15) s.truck.push(null);
  roomy(s);
  return s;
}
