// What the map says: which place is closed and why, the pins over the landscape, and the narrow card of the place that has been
// tapped. Rules and words only: the landscape itself is in mapland.js, how it moves in mapview.js.
import { BUILDS, ITEMS, ZONES } from "./data.js";
import { PINS, RINGS, WAYS, isWild, spotOf, spotsOf } from "./atlas.js";
import { count } from "./inventory.js";
import * as rig from "./rig.js";
import { glyph, mark } from "./icons.js";
import { PLACES } from "./boxes.js";
import { ROADS, cleared, firstLock, isClear, left, lockOf } from "./roads.js";
import { big } from "./clearing.js";
import { WORDS, caller } from "./people.js";
import { NEAR, WHY, farOf, grounded, isBeyond, lack, mountOf, owns } from "./cycle.js";
import { BY, HAPPENED, NEED, happenedSign, mapGlyph, placeSign, trips } from "./mapsigns.js";

export const NONE = -2;

// Which of the many woods or mines he is in. An older game does not say so: then it is the first one of its kind.
export const spotHere = (s) => (!isWild(s.zone) ? null : spotOf(s.wild?.spot)?.zone === s.zone ? s.wild.spot : spotsOf(s.zone)[0].id);
export const keyOf = (place, spot) => (isWild(place) ? place + ":" + (spot || spotsOf(place)[0].id) : String(place));
// What he has heard of or has seen with his own eyes at one point of the map. WILD writes it, see events.js.
export const signsAt = (s, spot) => (Array.isArray(s.signs) ? s.signs : []).filter((q) => q && q.spot === spot && q.left > 0 && (q.told !== false || q.seen));
// So far everything is clear: as far as the best thing gets him that he owns.
export const reachOf = (s) => (owns(s, "grom") ? 150 : RINGS[owns(s, "moto") ? 2 : owns(s, "bike") ? 1 : 0].edge);

export function createChart({ g, s, btn, art, at }) {
  // A place that cannot be reached yet: what he needs for it, or the road that has to be free first.
  const closed = (i) => (i > 0 && i !== s.zone ? (grounded(s, i) ? { ride: grounded(s, i) } : lockOf(s, i)) : null);
  // From one wood into the other he goes past his own door: that is one road twice.
  const beside = (i, spot) => i === s.zone && isWild(i) && !!spot && spot !== spotHere(s);
  const trip = (i, spot) => {
    if (!beside(i, spot)) return g.journey(i);
    const home = g.journey(0);
    return home.guide ? { ...home, wait: home.guide } : { ...home, stop: home.road ? 0 : i };
  };
  // Somebody has been heard. In a wood he sits where something has happened, or at the first of them.
  const heardAt = (i, spot) => { const who = caller(s, i); if (!who || !isWild(i)) return who; const box = spotsOf(i).find((p) => signsAt(s, p.id).some((q) => ["train", "trailer"].includes(q.kind))) || spotsOf(i)[0]; return box.id === (spot || spotsOf(i)[0].id) ? who : null; };
  const whoIn = (i, spot) => { const t = WORDS[heardAt(i, spot)]?.afar; return t ? '<p class="afar">' + mark("friend") + t + ".</p>" : ""; };
  const kindOf = (kind) => ({ ...HAPPENED[kind], ...g.events?.[kind] });
  // How many outings it is still there says its sign on the map.
  const told = (spot) => signsAt(s, spot).map((q) => { const v = kindOf(q.kind); return '<p class="told"><i>' + happenedSign(q.kind) + "</i>" + (v.hint || v.name || "Там что-то случилось") + "</p>"; }).join("");
  const head = (i, name, cls = "") => '<section class="plan ' + cls + '">' + (i ? '<small class="risk' + i + '">' + ZONES[i].risk + "</small>" : "") + "<h1>" + name + "</h1>";
  // What is to be found there and hardly anywhere else, in six pictures. The rarest thing of all comes first.
  const finds = (i) => '<div class="marks">' + (NEAR.includes(i) && lack(s).length ? '<i class="rare" role="img" aria-label="Части велосипеда, на старых велосипедах">' + mark("bike") + "</i>" : "") + (PLACES[i]?.shows || []).map((k) => '<i class="thing" role="img" aria-label="' + ITEMS[k].name + '">' + art(k) + "</i>").join("") + "</div>";
  // Why he does not get there yet, in one line.
  const why = (sign, line) => '<p class="why">' + sign + "<span>" + line + "</span></p>";
  // Another road comes first: where that one leads, how far it is cleared, and his thumb gets him there.
  const first = (place, name, to, road) => head(place, name) + finds(place) + why(glyph("lock"), "Сначала дорога " + ZONES[to].to.toLowerCase() + ": " + cleared(s, road) + "%") +
    "<footer>" + btn("place:" + keyOf(to), ZONES[to].name, "gold wide") + "</footer></section>";
  // Too far for him: what he needs, and as long as that is the bicycle what it is made of. What lies at home counts wherever he looks at the map.
  function tooFar(place, name, ride) {
    const home = { ...s, zone: 0 }, parts = ride === "none", near = parts && lack(s).length ? [[1, "В лес"], [2, "На рудник"]].filter(([i]) => i !== s.zone && !lockOf(s, i)) : [];
    return head(place, name, parts ? "far" : "") + finds(place) + why(isBeyond(place) ? BY[NEED[farOf(place)]][0]() : glyph("bike"), WHY[ride]) +
      (parts ? '<div class="tiles"><p><span>Для велосипеда</span>есть / нужно</p>' + Object.entries(BUILDS.bike.cost).map(([k, n]) => { const own = count(home, k) + rig.on(s, "bike", k); return '<i class="' + (own < n ? "short" : "") + '" aria-label="' + ITEMS[k].name + ": " + own + " из " + n + '">' + art(k) + "<b>" + own + " / " + n + "</b></i>"; }).join("") + "</div>" : "") +
      "<footer>" + (parts ? near.map(([i, word]) => btn("place:" + keyOf(i), word, "wide")).join("") : s.zone ? btn("place:0", "Домой", "gold wide") : "") + "</footer></section>";
  }
  // Before a run, and before every trip from home, he packs. On a safe way back nobody needs that.
  const packs = (place, spot) => !here(place, spot) && (!s.zone || !!trip(place, spot).road);
  const here = (place, spot) => place === s.zone && !beside(place, spot);
  function card() {
    const [place, spot] = at();
    if (place === NONE) return "";
    const z = ZONES[place], name = spotOf(spot)?.name || z.name, lock = closed(place);
    if (lock?.ride) return tooFar(place, name, lock.ride);
    if (lock) { const road = firstLock(s, place); return first(place, name, road.to, road); }
    const t = trip(place, spot), stay = here(place, spot), past = beside(place, spot) && !!t.road && !t.wait;
    // The dead hold another road before that one: he comes out where it ends.
    if (t.road && !past && !stay && t.stop !== place) return first(place, name, t.stop, t.road);
    const word = stay ? "Остаться здесь" : packs(place, spot) ? "Собраться" : !place ? "Домой" : mountOf(s, place) ? "Ехать" : "Перейти";
    // The way to the other wood leads through his yard, and somebody still waits on it: first he goes home.
    return head(place, name) + (place ? finds(place) : "") + told(spot) + whoIn(place, spot) + (t.wait ? why(glyph("lock"), "Сначала домой вдвоём") : stay ? "" : big(t.road ? cleared(s, t.road) : 100)) +
      "<footer>" + (past ? btn("place:0", "Домой", "gold wide") : btn("go", word, "gold wide", (!!s.wave || !!t.wait) && !stay)) + "</footer></section>";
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
    const [place, chosen] = at(), i = zone, lock = closed(i), me = i === s.zone && spot === spotHere(s), who = i > 0 && heardAt(i, spot), task = i !== s.zone && i === g.aim?.();
    // What he needs to get there, or that another road comes first. Everything else shows what it is.
    const sign = me ? mapGlyph("near") : lock ? (lock.ride && farOf(i) ? BY[NEED[farOf(i)]][0]() : glyph("lock")) : placeSign(i);
    return '<button data-op="place:' + key + '" data-pin="' + key + '" class="pin ' + (lock ? "shut" : "risk" + i) + (me ? " me" : "") + (i === place && (spot || null) === (chosen || null) ? " on" : "") + '"><i>' + sign + "</i><span>" + name + "</span>" + (me ? "<small>Вы здесь</small>" : "") + (task ? "<b></b>" : "") + (who === "lodge" ? '<em class="plume" aria-hidden="true">' + "<b></b>".repeat(5) + "</em>" : "") + (who ? '<em class="who">' + mark("friend") + "</em>" : "") + "</button>";
  };
  const pins = () => PINS.map(pin).join("");
  // What has been announced: it glows, and everybody sees how long it is still there.
  const news = () => PINS.filter((p) => p.spot).flatMap((p) => signsAt(s, p.spot).map((q) => '<button data-op="place:' + p.key + '" data-news="' + p.spot + '" class="news ' + q.kind + '" aria-label="' + p.name + ": " + (kindOf(q.kind).name || "") + ", " + trips(q.left) + '">' + "<i>" + happenedSign(q.kind) + "</i><span>" + trips(q.left) + "</span></button>")).join("");
  // Whoever has a bicycle goes nowhere on foot any more.
  const rings = () => RINGS.map(({ by }, i) => (by === "foot" && owns(s, "bike") ? "" : '<em class="ring" data-ring="' + i + '">' + BY[by][0]() + BY[by][1] + "</em>")).join("");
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
  const point = (key) => PINS.find((p) => p.key === key)?.at || [0, 0];
  return { card, view, state, closed, packs, trip, here, pick, point, get me() { return keyOf(s.zone, spotHere(s)); } };
}
