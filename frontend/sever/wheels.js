// The four parts of the motorcycle: where each of them lies, which one comes next, and what is said when he finds one.
// Each is there once. As long as he has it, or the motorcycle stands, its place is empty; one that got lost lies there again.
// Rules and words without a screen, so that tests can cover them. Petrol and the choice of the vehicle are in cycle.js, the
// pictures in moto.js.
import { BUILDS, FROM, ITEMS } from "./data.js";
import { moto, own } from "./cycle.js";
import { on } from "./rig.js";

// In the order in which the places open one after the other. bar: it lies behind a gate that takes the crowbar.
// take: what the hand says, busy: while he is at it, spy: what he says when he sees it for the first time on a trip.
export const LIE = {
  frame: { zone: 9, take: "Забрать раму мотоцикла", busy: "Вытаскиваю раму", spy: "Рама от мотоцикла. И ровная!" },
  gastank: { zone: 3, take: "Снять бензобак", busy: "Откручиваю бензобак", spy: "Мотоцикл всмятку, а бак целый." },
  tyre: { zone: 9, take: "Забрать мотоколёса", busy: "Собираю колёса", spy: "Колёса от мотоцикла. Резина живая." },
  block: { zone: 10, take: "Снять двигатель", busy: "Снимаю двигатель", spy: "Мотор с лебёдки. Для мотоцикла в самый раз." },
  // The same for the car, see grom.js.
  bigwheel: { zone: 10, car: 4, take: "Забрать широкие колёса", busy: "Собираю колёса", spy: "Широкие колёса. «Грому» как раз." },
  v8: { zone: 3, car: 1, take: "Забрать двигатель «Грома»", busy: "Снимаю цепи с двигателя", spy: "Восемь цилиндров на поддоне. Это для «Грома»!" },
  radiator: { zone: 4, car: 1, take: "Забрать радиатор", busy: "Отсоединяю шланги", spy: "Радиатор. Кто-то снял и не донёс." },
  pump: { zone: 11, car: 1, take: "Забрать бензонасос", busy: "Откручиваю бензонасос", spy: "Бензонасос с фуры. «Грому» подойдёт." },
  gearbox: { zone: 5, car: 1, take: "Забрать коробку передач", busy: "Снимаю коробку передач", spy: "Коробка передач. И вроде целая." },
};
// The four of the motorcycle.
export const SET = Object.keys(LIE).filter((k) => !LIE[k].car), WHOLE = 5;
export const due = (k) => LIE[k]?.car || BUILDS.moto.cost[k];
// So many of it he has: what is on the stand already counts as well, see rig.js.
export const kept = (s, k) => own(s, k) + (LIE[k]?.car || moto(s) ? 0 : on(s, "moto", k));
// He may have left it in a cupboard far away, or in a box of the yard.
const put = (s, k) => Object.values(s.places || {}).some((p) => Object.values(p?.loot || {}).some((v) => v?.s?.some?.((o) => o?.[0] === k))) || Object.values(s.rests || {}).some((l) => l?.some?.((o) => o?.k === k));
export const could = (s, k) => (LIE[k].car ? !s.grom?.on?.[k] : !moto(s)) && kept(s, k) < due(k) && !put(s, k);
// Motorcycle and car grow out of small parts, see nodes.js. One of these in one piece is a stroke of luck now: about one outing in
// fifteen has one, see turn() in haul.js, and it lies at the spot that has always been its own in that place.
export const SPOTS_OF = { 2: ["bigwheel"], 3: ["gastank", "v8"], 4: ["frame", "radiator"], 5: ["gearbox", "block"], 6: ["pump", "tyre"], 9: ["frame", "tyre"], 10: ["block", "bigwheel"], 11: ["pump"] };
export const lies = (s, k) => s.luck?.big === k && !!SPOTS_OF[s.zone]?.includes(k) && could(s, k);
// So many of the five he has, and the one that lies right here. Nobody is sent out for one of them any more.
export const got = (s) => SET.reduce((a, k) => a + Math.min(due(k), kept(s, k)), 0);
export const next = (s) => SET.find((k) => lies(s, k)) || null;
// The one that lies in this place, for the map.
export const partIn = (s, zone) => SET.find((k) => LIE[k].zone === zone && lies(s, k)) || null;
export const where = (k) => ITEMS[k].name + ": " + FROM[k];

// ---------- words ----------
const SAYS = { frame: "Рама тяжёлая, но ровная.", gastank: "Бак помят, но не течёт.", tyre: "Оба колеса держат воздух.", block: "Поршни ходят. Живой.", all: "Все части есть." };
export const says = (s, k, all) => SAYS[all ? "all" : k] + (all ? " Соберу в гараже." : "");
export const RUNS = "Слышите, как рычит? С ним и туман не страшен.";

// Did he get one since he was told last? { k, n } or nothing. n: so many of the five there are now, "moto": it stands.
export function found(s) {
  const q = s.cycle, was = q.parts || {}, k = SET.find((v) => kept(s, v) > (was[v] || 0)), built = !!moto(s), stood = !!was.moto;
  q.parts = { ...Object.fromEntries(SET.map((v) => [v, kept(s, v)])), moto: built };
  return built ? (stood ? null : { k: "moto" }) : k ? { k, n: got(s) } : null;
}
// What an older game says about it, as far as it makes sense.
export const settle = (s, v) => ({ ...Object.fromEntries(SET.map((k) => [k, v ? Math.min(9, Math.max(0, Math.floor(+v[k]) || 0)) : kept(s, k)])), moto: !!moto(s) });
