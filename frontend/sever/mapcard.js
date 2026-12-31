// What the map says: which place is closed and why, the pins over the landscape, and the narrow card of the place that has been
// tapped. Rules and words only: the landscape itself is in mapland.js, how it moves in mapview.js.
import { BUILDS, ITEMS, ZONES } from "./data.js";
import { AIRFIELD, PINS, RINGS, WAYS, isWild, spotOf, spotsOf } from "./atlas.js";
import { count, missing } from "./inventory.js";
import { MARKS, glyph, mark } from "./icons.js";
import { ROADS, feelOf, isClear, left, lockOf, opensWith, progressOf, total } from "./roads.js";
import { WORDS, caller, lives } from "./people.js";
import * as cycle from "./cycle.js";
import { partIn, where as lying } from "./wheels.js";
import { BY, HAPPENED, NEED, happenedSign, mapGlyph, placeSign, trips } from "./mapsigns.js";
import * as bay from "./bayview.js";

const { NEAR, WHY, farOf, grounded, isBeyond, lack, owns, rides } = cycle;
const CLASS = { bike: "bike", moto: "moto", grom: "car" }, RIDDEN = { bike: "На велосипеде", moto: "На мотоцикле", grom: "На «Громе»" }, SEEK = { bike: "К велосипеду", moto: "К мотоциклу", grom: "К «Грому»" };
export const AIR = -1, NONE = -2;

// Which of the many woods or mines he is in. An older game does not say so: then it is the first one of its kind.
export const spotHere = (s) => (!isWild(s.zone) ? null : spotOf(s.wild?.spot)?.zone === s.zone ? s.wild.spot : spotsOf(s.zone)[0].id);
export const keyOf = (place, spot) => (place === AIR ? "far" : isWild(place) ? place + ":" + (spot || spotsOf(place)[0].id) : String(place));
// What he has heard of or has seen with his own eyes at one point of the map. WILD writes it, see events.js.
export const signsAt = (s, spot) => (Array.isArray(s.signs) ? s.signs : []).filter((q) => q && q.spot === spot && q.left > 0 && (q.told !== false || q.seen));
// So far everything is clear: as far as the best thing gets him that he owns.
export const reachOf = (s) => (owns(s, "grom") ? 150 : RINGS[owns(s, "moto") ? 2 : owns(s, "bike") ? 1 : 0].edge);
// What he sits on now, part RIDE writes it. As long as nobody does, what he would take.
export const seat = (s, place) => (typeof s.riding === "string" ? s.riding : rides(s, place));

export function createChart({ g, s, btn, art, at }) {
  // A place that cannot be reached yet: what he needs for it, or the road that has to be free first.
  const closed = (i) => (i > 0 && i !== s.zone ? (grounded(s, i) ? { ride: grounded(s, i) } : lockOf(s, i)) : null);
  const afoot = (i) => (i !== s.zone && !closed(i) && cycle.afoot?.(s, i)) || "";
  // From one wood into the other he goes past his own door: that is one road twice, and he has to be able to walk it.
  const beside = (i, spot) => i === s.zone && isWild(i) && !!spot && spot !== spotHere(s);
  const trip = (i, spot) => {
    if (!beside(i, spot)) return g.journey(i);
    const home = g.journey(0);
    return home.guide ? { ...home, wait: home.guide } : { ...home, stop: home.road ? 0 : i };
  };
  const fields = (road) => { const rest = left(s, road); return '<ul class="fields">' + road.groups.map((v, i) => '<li class="' + (rest[i] ? "" : "ok") + '">' + v.name + "<b>" + (rest[i] || glyph("check")) + "</b></li>").join("") + "</ul>"; };
  // Why it is worth clearing.
  const reward = (road) => { const list = opensWith(road).filter((i) => lockOf(s, i) === road).map((i) => ZONES[i].name + (grounded(s, i) ? " (нужен " + BY[NEED[farOf(i)]][1].replace("машина", "«Гром»") + ")" : "")); return list.length ? '<p class="note">Очистите дорогу, и откроется: ' + list.join(", ") + ".</p>" : ""; };
  // The mechanic has told him what to look for: then the map knows where it lies.
  const partOf = (i) => { const k = lives(s, "mechanic") && partIn(s, i); return k ? '<p class="afar">' + mark("moto") + lying(k) + ".</p>" : ""; };
  // Somebody has been heard. In a wood he sits where something has happened, or at the first of them.
  const heardAt = (i, spot) => { const who = caller(s, i); if (!who || !isWild(i)) return who; const box = spotsOf(i).find((p) => signsAt(s, p.id).some((q) => ["train", "trailer"].includes(q.kind))) || spotsOf(i)[0]; return box.id === (spot || spotsOf(i)[0].id) ? who : null; };
  const whoIn = (i, spot) => { const t = WORDS[heardAt(i, spot)]?.afar; return t ? '<p class="afar">' + mark("friend") + t + ".</p>" : ""; };
  const kindOf = (kind) => ({ ...HAPPENED[kind], ...g.events?.[kind] });
  const told = (spot) => signsAt(s, spot).map((q) => { const v = kindOf(q.kind); return '<p class="told"><i>' + happenedSign(q.kind) + "</i><span>" + (v.hint || v.name || "Там что-то случилось") + "<b>" + trips(q.left) + "</b></span></p>"; }).join("");
  const head = (i, name, cls = "") => '<section class="plan ' + cls + '"><small class="risk' + i + '">' + ZONES[i].risk + "</small><h1>" + name + "</h1>";
  // What is to be found there, in pictures. The rarest thing of all comes first.
  const finds = (i) => '<div class="marks">' + (NEAR.includes(i) && lack(s).length ? '<i class="rare" role="img" aria-label="Части велосипеда, очень редко">' + mark("bike") + "</i>" : "") + ZONES[i].marks.map((k) => '<i role="img" aria-label="' + MARKS[k][0] + '">' + mark(k) + "</i>").join("") + "</div>";
  // How he goes, how far it is and how long it takes, and what waits on the way.
  // sit: what he could go on, as soon as he sits on it.
  function way({ road, stop, free, guide, wait, tow }, place, spot, sit) {
    const here = place === s.zone && !beside(place, spot), by = CLASS[sit] ? sit : seat(s, place), how = (road?.by === "foot" ? glyphOf("") : glyphOf(by)), word = road?.by === "foot" || !by ? "Пешком" : RIDDEN[by];
    if (wait) return '<p class="trail">' + glyph("lock") + "Сначала вернитесь домой вдвоём</p>";
    if (tow && !here) return '<p class="trail free">' + glyph("check") + tow + " едет за вами и заберёт «Гром». Дорога спокойная</p>";
    if (guide && !here) return '<p class="trail free">' + glyph("check") + guide + " знает тропу в обход тумана</p>";
    if (!road) return free && !here ? '<p class="trail free">' + glyph("check") + "Дорога свободна. Безопасно в обе стороны</p>" : "";
    const rest = left(s, road), n = rest.reduce((a, b) => a + b, 0), been = progressOf(s, road).been, known = been || n < total(road);
    return (stop === place ? "" : '<p class="note">Дорога туда идёт не прямо. Сначала ' + ZONES[stop].to.toLowerCase() + ".</p>") + '<p class="trail">' + how + "<b>" + road.length + "\u00a0м</b>" + word.toLowerCase().replace("громе", "Громе") + ", около " + Math.round(road.length / feelOf(road, by || undefined).speed) + "\u00a0с. " + (known ? "В тумане " + (n === 1 ? "остался " : "осталось ") + n + " из " + total(road) : "В тумане кто-то бродит") + "</p>" + (known ? fields(road) : "") + (sit ? "" : reward(road));
  }
  const glyphOf = (by) => (CLASS[by] ? glyph(CLASS[by]) : mapGlyph("foot"));
  // Another road has to be free first.
  function barred(place, name, lock) {
    const rest = left(s, lock), ready = !lockOf(s, lock.to), goal = ZONES[lock.to];
    return head(place, name) + finds(place) + '<p class="info">' + ZONES[place].info + '.</p><p class="trail">' + glyph("lock") + "Пока закрыто</p><p>Сначала очистите дорогу " + goal.to.toLowerCase() + (ready ? ": в тумане осталось " + rest.reduce((a, b) => a + b, 0) + " из " + total(lock) : ". Она пока тоже закрыта") + ".</p>" + (ready ? fields(lock) : "") +
      "<footer>" + btn("place:" + keyOf(lock.to), goal.name, "wide") + "</footer></section>";
  }
  // Too far for him: why, and what he still needs. What lies at home counts wherever he looks at the map.
  function tooFar(place, name, { ride }) {
    if (isBeyond(place)) return bay.beyond(s, { ...ZONES[place], name }, place, WHY[ride], ride === "stable" || ride === "boxed" ? "<footer>" + btn("place:0", "Домой", "gold wide") + "</footer>" : "").replace("</h1><p>", "</h1>" + finds(place) + '<p class="info">');
    const home = { ...s, zone: 0 }, lock = lockOf(s, place), rare = lack(s).length, ready = !missing(home, BUILDS.bike.cost).length, top = head(place, name, "far") + finds(place) + '<p class="info">' + ZONES[place].info + '.</p><p class="trail">' + glyph("bike") + WHY[ride] + "</p>", road = lock ? '<p class="note">И очистите дорогу ' + ZONES[lock.to].to.toLowerCase() + ".</p>" : "";
    if (ride !== "none") return top + road + "<footer>" + (s.zone ? btn("place:0", "Домой", "gold wide") : "") + "</footer></section>";
    return top + '<div class="tiles"><p><span>Для велосипеда</span>есть / нужно</p>' + Object.entries(BUILDS.bike.cost).map(([k, n]) => { const own = count(home, k); return '<i class="' + (own < n ? "short" : "") + '" aria-label="' + ITEMS[k].name + ": " + own + " из " + n + '">' + art(k) + "<b>" + own + " / " + n + "</b></i>"; }).join("") + "</div>" +
      '<p class="note">' + (rare ? (lock ? "Колёса и цепь ищите в лесу и на рудниках." : "Колёса и цепь изредка попадаются в лесу и на рудниках: в ящиках и в траве.") : ready ? "Всё есть. Соберите его дома на верстаке." : "Всё редкое есть. Соберите его дома на верстаке.") + (lock ? " И очистите дорогу " + ZONES[lock.to].to.toLowerCase() + "." : "") + "</p>" +
      "<footer>" + (rare ? [[1, "В лес"], [2, "На рудник"]].filter(([i]) => i !== s.zone && !lockOf(s, i)).map(([i, word]) => btn("place:" + keyOf(i), word, "wide")).join("") : "") + "</footer></section>";
  }
  // Before a run, and before every trip from home, he packs. On a safe way back nobody needs that.
  const packs = (place, spot) => !here(place, spot) && (!s.zone || !!trip(place, spot).road);
  const here = (place, spot) => place === s.zone && !beside(place, spot);
  function card() {
    const [place, spot] = at();
    if (place === NONE) return "";
    if (place === AIR) return bay.airfield(s);
    const z = ZONES[place], name = spotOf(spot)?.name || z.name, lock = closed(place);
    if (lock?.ride) return tooFar(place, name, lock);
    if (lock) return barred(place, name, lock);
    // Whoever leads somebody home, or waits for the mechanic, walks.
    const t = trip(place, spot), run = !!t.road, sit = t.wait || t.guide || t.tow ? "" : afoot(place), stay = here(place, spot), word = stay ? "Остаться здесь" : packs(place, spot) ? "Собраться" : place ? "Перейти" : "Домой";
    // The way to the other wood leads through his yard, and somebody still waits on it: first he goes home.
    const past = beside(place, spot) && run && !t.wait, line = sit ? '<p class="trail sit">' + glyphOf(sit) + (cycle.lineOf?.(s, place) || cycle.SIT?.[sit] || "") + "</p>" : "";
    return head(place, name) + (place ? finds(place) : "") + '<p class="info">' + z.info + ".</p>" + told(spot) + whoIn(place, spot) + partOf(place) + line + way(t, place, spot, sit) +
      "<footer>" + (sit ? btn("sit:" + sit, SEEK[sit] || "Понятно", "gold wide") : past ? btn("place:0", "Домой", "gold wide") : btn("go", word, "gold wide", (!!s.wave || !!t.wait) && !stay)) + "</footer></section>";
  }

  // Of the many woods and mines the one to show first: where he is, where somebody has been heard, where something has happened,
  // else another one than last time.
  function pick(i) {
    const list = spotsOf(i), other = list.filter((p) => p.id !== s.wild?.spot);
    if (!list.length) return null;
    return i === s.zone ? spotHere(s) : (list.find((p) => heardAt(i, p.id)) || list.find((p) => signsAt(s, p.id).length) || other[(s.trips || 0) % other.length] || list[0]).id;
  }

  // ---------- the pins ----------
  const pin = ({ key, zone, name, spot }) => {
    const [place, chosen] = at(), i = key === "far" ? AIR : zone, lock = i === AIR ? { ride: "moto" } : closed(i), me = i === s.zone && spot === spotHere(s), who = i > 0 && heardAt(i, spot), sit = i > 0 && afoot(i), task = i !== s.zone && i === g.aim?.();
    // What he needs to get there, or that another road comes first. Everything else shows what it is.
    const sign = me ? mapGlyph("near") : lock ? (lock.ride && i !== AIR && farOf(i) ? BY[NEED[farOf(i)]][0]() : glyph("lock")) : placeSign(i);
    return '<button data-op="' + (i === AIR ? "far" : "place:" + key) + '" data-pin="' + key + '" class="pin ' + (lock ? "shut" : "risk" + i) + (me ? " me" : "") + (i === place && (i === AIR || (spot || null) === (chosen || null)) ? " on" : "") + '"><i>' + sign + "</i><span>" + name + "</span>" + (me ? "<small>Вы здесь</small>" : "") + (task ? "<b></b>" : "") + (sit ? "<u>" + glyphOf(sit) + "</u>" : "") + (who === "lodge" ? '<em class="plume" aria-hidden="true">' + "<b></b>".repeat(5) + "</em>" : "") + (who ? '<em class="who">' + mark("friend") + "</em>" : "") + "</button>";
  };
  const pins = () => [...PINS, { key: "far", zone: null, name: ROADS.air.name, spot: null }].map(pin).join("");
  // What has been announced: it glows, and everybody sees how long it is still there.
  const news = () => PINS.filter((p) => p.spot).flatMap((p) => signsAt(s, p.spot).map((q) => '<button data-op="place:' + p.key + '" data-news="' + p.spot + '" class="news ' + q.kind + '" aria-label="' + p.name + ": " + (kindOf(q.kind).name || "") + ", " + trips(q.left) + '">' + "<i>" + happenedSign(q.kind) + "</i><span>" + trips(q.left) + "</span></button>")).join("");
  const rings = () => RINGS.map(({ by }, i) => '<em class="ring" data-ring="' + i + '">' + BY[by][0]() + BY[by][1] + "</em>").join("");
  const view = () => '<div class="atlas" data-op="ground"><div class="pins">' + rings() + pins() + news() + "</div></div>" + '<button data-op="whole" class="whole" aria-label="Вся карта"><i>' + mapGlyph("whole") + "</i><i>" + mapGlyph("near") + "</i></button>" + card();

  // What the landscape has to know of his game, see build() in mapland.js.
  function state() {
    const ways = WAYS.map(({ road, key }) => {
      const r = ROADS[road], shut = r.to === null || !!closed(r.to), rest = shut ? [] : left(s, r);
      return { road, key, how: shut ? "shut" : isClear(s, r) ? "free" : "open", rest, at: r.groups.map((v) => v.at / r.length) };
    });
    return { reach: reachOf(s), town: !!s.town, estate: { ...s.estate }, built: (s.built || []).map(({ t, x, z, rot, car }) => ({ t, x, z, rot, car })), ways, signs: PINS.filter((p) => p.spot).flatMap((p) => signsAt(s, p.spot).map((q) => ({ spot: p.spot, kind: q.kind }))) };
  }
  // Where he is and where a place lies on the map.
  const point = (key) => (key === "far" ? AIRFIELD : PINS.find((p) => p.key === key)?.at || [0, 0]);
  return { card, view, state, closed, packs, trip, here, pick, point, get me() { return keyOf(s.zone, spotHere(s)); } };
}
