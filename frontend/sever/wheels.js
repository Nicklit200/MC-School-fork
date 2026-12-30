// The four parts of the motorcycle: where each of them lies, which one comes next, and what is said when he finds one.
// Each is there once. As long as he has it, or the motorcycle stands, its place is empty; one that got lost lies there again.
// Rules and words without a screen, so that tests can cover them. Petrol and the choice of the vehicle are in cycle.js, the
// pictures in moto.js.
import { BUILDS, FROM, ITEMS } from "./data.js";
import { moto, own } from "./cycle.js";
import { lockOf } from "./roads.js";

// In the order in which the places open one after the other. bar: it lies behind a gate that takes the crowbar.
// take: what the hand says, busy: while he is at it, spy: what he says when he sees it for the first time on a trip.
export const LIE = {
  frame: { zone: 4, take: "Забрать раму мотоцикла", busy: "Снимаю раму с подпорок", spy: "Рама от мотоцикла. Кто-то её берёг." },
  gastank: { zone: 3, take: "Снять бензобак", busy: "Откручиваю бензобак", spy: "Мотоцикл всмятку, а бак целый." },
  tyre: { zone: 6, bar: true, take: "Забрать мотоколёса", busy: "Собираю колёса", spy: "У скорой стоят колёса от мотоцикла." },
  block: { zone: 5, bar: true, take: "Снять двигатель", busy: "Снимаю двигатель", spy: "Старый мотоцикл. Двигатель на месте." },
  // The same for the car, see grom.js.
  bigwheel: { zone: 2, car: 4, take: "Забрать широкие колёса", busy: "Собираю колёса", spy: "Широкие колёса. «Грому» как раз." },
  v8: { zone: 3, car: 1, take: "Забрать двигатель «Грома»", busy: "Снимаю цепи с двигателя", spy: "Восемь цилиндров на поддоне. Это для «Грома»!" },
  radiator: { zone: 4, car: 1, take: "Забрать радиатор", busy: "Отсоединяю шланги", spy: "Радиатор. Кто-то снял и не донёс." },
  pump: { zone: 6, bar: true, car: 1, take: "Забрать бензонасос", busy: "Откручиваю бензонасос", spy: "Бензонасос со скорой. «Грому» подойдёт." },
  gearbox: { zone: 5, car: 1, take: "Забрать коробку передач", busy: "Снимаю коробку передач", spy: "Коробка передач. И вроде целая." },
};
// The four of the motorcycle.
export const SET = Object.keys(LIE).filter((k) => !LIE[k].car), WHOLE = 5;
export const due = (k) => LIE[k]?.car || BUILDS.moto.cost[k];
// He may have left it in a cupboard far away, or in a box of the yard.
const put = (s, k) => Object.values(s.places || {}).some((p) => Object.values(p?.loot || {}).some((v) => v?.s?.some?.((o) => o?.[0] === k))) || Object.values(s.rests || {}).some((l) => l?.some?.((o) => o?.k === k));
export const lies = (s, k) => (LIE[k].car ? !s.grom?.on?.[k] : !moto(s)) && own(s, k) < due(k) && !put(s, k);
// So many of the five he has, and which one he is after now: one that lies right here, else the first he can get to.
export const got = (s) => SET.reduce((a, k) => a + Math.min(due(k), own(s, k)), 0);
export function next(s) {
  const miss = moto(s) ? [] : SET.filter((k) => own(s, k) < due(k));
  return miss.find((k) => LIE[k].zone === s.zone) || miss.find((k) => !lockOf(s, LIE[k].zone)) || miss[0] || null;
}
// The one that lies in this place, for the map.
export const partIn = (s, zone) => SET.find((k) => LIE[k].zone === zone && lies(s, k)) || null;
export const where = (k) => ITEMS[k].name + ": " + FROM[k];

// ---------- words ----------
const SAYS = { frame: "Рама тяжёлая, но ровная.", gastank: "Бак помят, но не течёт.", tyre: "Оба колеса держат воздух.", block: "Поршни ходят. Живой.", all: "Все части есть." };
const known = (s) => !!s.folk?.mechanic && !s.folk.mechanic.raw;
export const says = (s, k, all) => SAYS[all ? "all" : k] + (known(s) ? (all ? " Михалыч соберёт." : " Отвезу Михалычу.") : " Нужен механик.");
export const RUNS = "Слышите, как рычит? С ним и туман не страшен.";

// Did he get one since he was told last? { k, n } or nothing. n: so many of the five there are now, "moto": it stands.
export function found(s) {
  const q = s.cycle, was = q.parts || {}, k = SET.find((v) => own(s, v) > (was[v] || 0)), built = !!moto(s), stood = !!was.moto;
  q.parts = { ...Object.fromEntries(SET.map((v) => [v, own(s, v)])), moto: built };
  return built ? (stood ? null : { k: "moto" }) : k ? { k, n: got(s) } : null;
}
// What an older game says about it, as far as it makes sense.
export const settle = (s, v) => ({ ...Object.fromEntries(SET.map((k) => [k, v ? Math.min(9, Math.max(0, Math.floor(+v[k]) || 0)) : own(s, k)])), moto: !!moto(s) });
