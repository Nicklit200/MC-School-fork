// The big things of motorcycle and car: a whole frame, a whole engine. Nobody needs them any more, every node is put together from small
// parts, see rig.js. But now and then one of them does lie in its old place, and whoever comes across it has a whole node at once: a rare
// stroke of luck, and nothing tells him to look for it. Where each of them may lie, and what is said when he finds one.
// Rules and words without a screen, so that tests can cover them. Petrol and the choice of the vehicle are in cycle.js, the
// pictures in moto.js.
import { moto, own } from "./cycle.js";
import { allOf } from "./fallen.js";
import { hash, random } from "./loot.js";
import { BIG, isIn } from "./rig.js";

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
export const BIGS = { moto: Object.keys(LIE).filter((k) => !LIE[k].car), grom: Object.keys(LIE).filter((k) => LIE[k].car) };
const kindOf = (k) => (LIE[k].car ? "grom" : "moto");
// So many of it make the node of the same name complete.
export const due = (k) => BIG[kindOf(k)][k][k];
// The number of the outing settles it, so neither a new start of the page nor going in and out of a door changes anything.
export const LUCK = 0.06;
export const lucky = (s, k) => random(hash(["big", k, s.trips || 0].join()))() < LUCK;
// He may have left it in a cupboard far away, or in a box of the yard, or it is in the backpack he has lost: there is still only one of it.
const put = (s, k) => allOf(s.fallen).some((o) => o.k === k) || Object.values(s.places || {}).some((p) => Object.values(p?.loot || {}).some((v) => v?.s?.some?.((o) => o?.[0] === k))) || Object.values(s.rests || {}).some((l) => l?.some?.((o) => o?.k === k));
export const lies = (s, k) => lucky(s, k) && !isIn(s, kindOf(k), k) && own(s, k) < due(k) && !put(s, k);

// ---------- words ----------
const SAYS = { frame: "Рама тяжёлая, но ровная. Целиком!", gastank: "Бак помят, но не течёт.", tyre: "Оба колеса держат воздух.", block: "Поршни ходят. Живой, и весь целиком." };
export const says = (k) => SAYS[k];
export const RUNS = "Слышите, как рычит? С ним и туман не страшен.";

// Did he get one since he was told last? { k } or nothing. "moto": it stands.
export function found(s) {
  const q = s.cycle, was = q.parts || {}, k = BIGS.moto.find((v) => own(s, v) > (was[v] || 0)), built = !!moto(s), stood = !!was.moto;
  q.parts = { ...Object.fromEntries(BIGS.moto.map((v) => [v, own(s, v)])), moto: built };
  return built ? (stood ? null : { k: "moto" }) : k ? { k } : null;
}
// What an older game says about it, as far as it makes sense.
export const settle = (s, v) => ({ ...Object.fromEntries(BIGS.moto.map((k) => [k, v ? Math.min(9, Math.max(0, Math.floor(+v[k]) || 0)) : own(s, k)])), moto: !!moto(s) });
