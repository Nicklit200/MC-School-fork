// The small signs of the map, drawn on a grid of 24 like those in icons.js, and what has happened out there in a few words.
import { flareSign, glyph, mark, sign } from "./icons.js";
import { PINS, WAYS } from "./atlas.js";
import { ROADS } from "./roads.js";
import { lookOf, noteOf } from "./fallen.js";

const D = {
  foot: "M7 2h7.500v8.800l4.800 2.900c1.700 1 2.400 2.400 2.400 4.300H7Zm-.3 17.300h15.200V22H6.700ZM8.600 4v1.500h4.300V4Zm0 3v1.500h4.300V7Z",
  mine: "M12 1.300a3.600 3.600 0 1 1 0 7.200 3.600 3.600 0 0 1 0-7.200Zm0 2.100a1.500 1.500 0 1 0 0 3 1.500 1.500 0 0 0 0-3ZM9.800 9h4.400L18.700 22.500h-2.900L14.600 19H9.400l-1.200 3.500H5.300Zm1.700 3-.8 2.400h2.600l-.8-2.400Zm-1.500 4.500-.2.600h4.400l-.2-.6Z",
  depot: "M1.500 3h21v3.200h-2.300V9h-2.500V6.200H6.300V22H3.800V6.200H1.500ZM9 11h11.500v4.600H9Zm-1.200 5.900h6.600v5.100H7.800Zm7.900 0h6.300v5.100h-6.300Z",
  farm: "M12 1.500 19.500 5l2 5.500h-1.300V22H3.800V10.500H2.500l2-5.500ZM7 12v10h10V12Zm1.700 1.700h6.600L12 16.800Zm-.7 1.500 2.900 2.600L8 20.400Zm8 0v5.200l-2.900-2.600Zm-4 3.600 2.300 2.200H9.700ZM10 6v3.200h4V6Z",
  town: "M1.500 12.500 6.800 8l5.200 4.500V22H1.500Zm3.300 2.700v3h3.800v-3ZM17.100 1h1.500v1.400H20v1.400h-1.400v1.300c2.400 1 3.700 2.600 3.700 4.700V22h-8.800V9.800c0-2.100 1.200-3.700 3.600-4.700V3.800h-1.400V2.400h1.400Zm-.7 14.500V22h3v-6.500Zm1.500-5.700a1.400 1.400 0 1 0 0 2.800 1.400 1.400 0 0 0 0-2.800Z",
  hospital: "M8.700 2.500h6.600v6.200h6.200v6.600h-6.200v6.200H8.700v-6.200H2.500V8.700h6.200Z",
  bunker: "M12 3.500c6.200 0 10.300 5.500 10.500 17.500h-4.300v-9.500H5.800V21H1.500C1.700 9 5.800 3.500 12 3.500ZM8 13.700h3.400V21H8Zm4.600 0H16V21h-3.400Z",
  city: "M1.500 22V8.500h6V22Zm7.500 0V1.500h6.500V22Zm8 0V10.500h5.500V22ZM3.300 10.500v2h2.400v-2Zm0 4v2h2.400v-2ZM10.800 3.700v2h2.900v-2Zm0 4v2h2.900v-2Zm0 4v2h2.900v-2Zm0 4v2h2.900v-2ZM18.700 12.700v2h2.100v-2Zm0 4v2h2.100v-2Z",
  plane: "M12 1.200c1.200 0 1.900 1.600 1.900 3.200v4.400l8.600 5.200v2.600l-8.600-2.700v4.600l2.600 2v2L12 21.200l-4.500 1.300v-2l2.600-2v-4.600l-8.600 2.700V14l8.600-5.200V4.400c0-1.600.7-3.200 1.900-3.200Z",
  dead: "M10.700 23v-7.800L5.500 10.600 7 8.800l3.700 3.200V7L7.900 4.200l1.600-1.600L12 5.100l2.500-2.500 1.600 1.600L13.300 7v3.500l3.700-3.300 1.500 1.800-5.200 4.700V23Z",
  camp: "M10.800 2.500h2.400L22.800 21h-8.300L12 14.300 9.500 21H1.200Z",
  train: "M6.500 2h11A2.500 2.500 0 0 1 20 4.500V15a3 3 0 0 1-2.700 3l2.500 4h-2.900l-1.500-2.500H8.600L7.100 22H4.200l2.500-4A3 3 0 0 1 4 15V4.500A2.500 2.500 0 0 1 6.500 2Zm.2 3v5h10.600V5Zm1.500 7.200a1.600 1.600 0 1 0 0 3.200 1.600 1.600 0 0 0 0-3.200Zm7.600 0a1.600 1.600 0 1 0 0 3.200 1.600 1.600 0 0 0 0-3.200Z",
  convoy: "M1.500 4.500H14v12H10a3 3 0 0 0-6 0H1.500ZM15.200 8h4l3.300 4.200v4.300H21a3 3 0 0 0-5.800-.6Zm1.600 1.700v2.700h3.600l-2-2.700ZM7 14.700a2.200 2.200 0 1 1 0 4.400 2.200 2.200 0 0 1 0-4.400Zm11.100 0a2.200 2.200 0 1 1 0 4.400 2.200 2.200 0 0 1 0-4.400Z",
  post: "M12 1.7c3.9 0 6.7 2.5 7 6l2.2 1v1.6H2.8V8.7l2.2-1c.3-3.5 3.100-6 7-6ZM2 12.8h6.3v4H2Zm7.3 0h5.4v4H9.3Zm6.4 0H22v4h-6.3ZM4.4 17.9h7.1v4H4.4Zm8.100 0h7.1v4h-7.1Z",
  trailer: "M1.500 7.500A3 3 0 0 1 4.500 4.500h11.200A4.600 4.600 0 0 1 20.300 9v6.500h2.200v2H14a3 3 0 0 0-6 0H1.500Zm3-.2v3.600h5.300V7.300Zm8.300 0v8.200h3.600V7.300ZM11 15.400a2.200 2.200 0 1 1 0 4.400 2.200 2.200 0 0 1 0-4.400Z",
  whole: "M3 3h6.500v2.500H7.200l3.300 3.300-1.700 1.700-3.300-3.300v2.300H3Zm11.500 0H21v6.500h-2.500V7.200l-3.300 3.300-1.700-1.700 3.300-3.300h-2.300ZM8.800 13.500l1.700 1.700-3.300 3.300h2.300V21H3v-6.500h2.500v2.300Zm6.400 0 3.300 3.300v-2.300H21V21h-6.500v-2.500h2.300l-3.300-3.300Z",
  near: "M12 2a7.300 7.300 0 0 1 7.300 7.300c0 4.800-4.600 9.300-7.300 12.700-2.700-3.400-7.300-7.900-7.300-12.700A7.300 7.300 0 0 1 12 2Zm0 4.300a3 3 0 1 0 0 6 3 3 0 0 0 0-6Z",
};
const own = (k) => '<svg viewBox="0 0 24 24" fill="currentColor" fill-rule="evenodd" aria-hidden="true"><path d="' + D[k] + '"/></svg>';
const plain = (k) => mark(k).replace(/ style="[^"]*"/, ' fill="currentColor" aria-hidden="true"');
// The sign of a kind of place: what one would draw for a child.
const OF = { 12: () => own("plane"), 1: () => plain("tree"), 9: () => plain("oak"), 11: () => own("dead"), 2: () => own("mine"), 10: () => own("mine"), 0: () => glyph("home"), 3: () => own("depot"), 4: () => own("farm"), 5: () => own("town"), 6: () => own("hospital"), 7: () => own("bunker"), 8: () => own("city"), far: () => own("plane") };
export const placeSign = (zone) => (OF[zone] || (() => glyph("map")))();
export const mapGlyph = own;
// What gets him somewhere, as a sign and in a word: feet, bicycle, motorcycle, car.
export const BY = { foot: [() => own("foot"), "пешком"], cycle: [() => glyph("bike"), "велосипед"], moto: [() => glyph("moto"), "мотоцикл"], car: [() => glyph("car"), "машина"] };
export const NEED = ["foot", "cycle", "moto", "car"];

// What can have happened, as long as nobody says it better, see KINDS in events.js: a name and what stands on the map.
export const HAPPENED = {
  moto: { name: "Разбитый мотоцикл", hint: "Кто-то разбился на мотоцикле" }, camp: { name: "Лагерь", hint: "Палатки и тёплый костёр" }, plane: { name: "Упавший самолёт", hint: "Борт упал, виден дым" }, train: { name: "Поезд", hint: "Поезд сошёл с рельсов" },
  convoy: { name: "Колонна", hint: "Здесь встала колонна" }, trailer: { name: "Трейлер", hint: "Кто-то бросил трейлер" }, den: { name: "Логово", hint: "Волки держатся этого места" },
  post: { name: "Застава", hint: "Кто-то до сих пор держит пост" },
};
export const happenedSign = (kind) => (D[kind] ? own(kind) : kind === "moto" ? glyph("moto") : kind === "den" ? plain("wolf") : (() => { try { return sign(kind); } catch { return glyph("search"); } })());
// "ещё 2 вылазки"
export const trips = (n) => (n === 1 ? "последняя вылазка" : "ещё " + n + (n % 10 > 1 && n % 10 < 5 && (n % 100 < 10 || n % 100 > 20) ? " вылазки" : n % 10 === 1 && n % 100 !== 11 ? " вылазка" : " вылазок"));

// ---------- the backpack he has lost ----------
// Where it lies on the map, and the place a tap on it leads to: on the line of that road as far along it as he has come, or beside the pin of the
// place. { x, z, key }, or null.
const BESIDE = { 0: [3, 3], 3: [-5, 2.4], 4: [-5.4, 3.4], 5: [-5.4, 2.6], 6: [-4.4, 2.2], 7: [-4, 1.8], 8: [-6.6, 2.6], 12: [-4.8, 2] };
export function strayAt(s) {
  const at = s.fallen?.at;
  if (!at) return null;
  if (!at.road) { const p = PINS.find((q) => q.zone === at.zone && (q.spot || null) === (at.spot || null)), [dx, dz] = BESIDE[at.zone] || [-2.7, 0.4]; return p && { x: p.at[0] + dx, z: p.at[1] + dz, key: p.key }; }
  const way = WAYS.find((w) => w.road === at.road && (!at.spot || w.key.endsWith(":" + at.spot))), { path } = way, far = path.map((p, i) => (i ? Math.hypot(p[0] - path[i - 1][0], p[1] - path[i - 1][1]) : 0)), all = far.reduce((a, b) => a + b, 0);
  // Never so near to either end that it seems to lie in the yard or in the place itself.
  let left = Math.max(0.2, Math.min(0.84, at.m / ROADS[at.road].length)) * all, i = 1;
  while (i < path.length - 1 && left > far[i]) left -= far[i++];
  const u = Math.min(1, left / far[i]), [a, b] = [path[i - 1], path[i]];
  return { x: a[0] + (b[0] - a[0]) * u, z: a[1] + (b[1] - a[1]) * u, key: way.key };
}
// Its sign: a flare that glows, see fallen.css. mapview.js puts it where it belongs.
export const flareOn = (s) => { const p = strayAt(s); return p ? '<button data-op="place:' + p.key + '" data-flare="' + p.x.toFixed(2) + "," + p.z.toFixed(2) + '" class="flare" aria-label="' + (lookOf(s.fallen) ? "Ваш рюкзак" : "Ваши вещи") + '">' + flareSign() + "</button>" : ""; };
// One line for the card of a place: it lies there, or on the way there. Else nothing.
export const strayLine = (s, zone, spot) => { const t = noteOf(s, zone, spot); return t && '<p class="stray">' + flareSign() + t + "</p>"; };
