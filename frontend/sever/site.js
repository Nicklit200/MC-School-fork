// A new part of his house takes its time: what he has paid for is a building site until it stands. It goes on while he plays, at
// home and out there, faster with everybody who lives with him, and what is left takes half as long when he lends a hand himself,
// see handiwork.js. One site at a time. Rules and words without a screen, so that tests can cover them.
import { FOLK } from "./data.js";
import { lives } from "./people.js";
import { PARTS, can, hindered, levelOf, next, rise } from "./estate.js";
import { pay } from "./stock.js";

// Seconds of play for one pair of hands, level by level. The first things stand soon, a storey takes half an hour.
export const SECS = {
  house: [300, 900, 1800], workshop: [90, 480, 900, 1200, 1800], carpentry: [90, 600, 1500], smeltery: [90, 600, 1500], store: [60, 360, 900, 1800],
  garage: [420, 1200, 1500], kitchen: [360, 480], farm: [180, 480, 1200], fence: [600, 1200, 1800], mast: [180, 600], mine: [900],
};
export const secsOf = (id, level) => SECS[id]?.[level - 1] || 0;
// How many hands are at it: his own work apart. The carpenter counts most, then the one whose own wing it is, everybody else a little.
const CARPENTER = 0.4, OWNER = 0.25, OTHER = 0.1, MOST = 2;
export function pace(s, id) {
  let n = 1;
  for (const k of Object.keys(FOLK)) if (lives(s, k)) n += k === "carpenter" ? CARPENTER : PARTS[id]?.folk === k ? OWNER : OTHER;
  return Math.min(MOST, n);
}
// Who can be seen working there, the ones who count most first.
export const crew = (s, id) => Object.keys(FOLK).filter((k) => lives(s, k)).sort((a, b) => (b === "carpenter") - (a === "carpenter") || (PARTS[id]?.folk === b) - (PARTS[id]?.folk === a));

// ---------- the site ----------
// s.site: { id, to, t, all, hand }: which part, which level it becomes, so many seconds of it are done, of how many, and how much of
// his own share he has done, 0 to 1.
export const siteOf = (s) => s.site || null;
export const part = (s) => (s.site ? Math.min(1, s.site.t / s.site.all) : 0);
// So long it still takes, by the clock on the wall.
export const left = (s) => (s.site ? Math.max(0, s.site.all - s.site.t) / pace(s, s.site.id) : 0);
// Why nothing new can be begun just now, or nothing.
export const busy = (s) => hindered(s) || (s.site ? "Сначала достроим: " + titleOf(s.site) : "");
export const free = (s, id) => !busy(s) && can(s, id);
// He presses the button: it is paid, and the site begins. Returns it, or nothing.
export function begin(s, id) {
  if (!free(s, id)) return null;
  const l = next(s, id), to = levelOf(s, id) + 1;
  pay(s, l.cost);
  return (s.site = { id, to, t: 0, all: secsOf(id, to), hand: 0 });
}
// So many seconds have passed. As long as they are attacked nobody holds a hammer. Returns { id, to } when it stands.
export function work(s, dt) {
  const v = s.site;
  if (!v || s.wave || !(dt > 0)) return null;
  v.t += dt * pace(s, v.id);
  if (v.t < v.all) return null;
  return finish(s);
}
// It stands: now it is a part of the house.
export function finish(s) {
  const { id, to } = s.site;
  delete s.site;
  rise(s, id);
  return { id, to };
}

// ---------- his own hands ----------
// What is left takes half as long when he has done all that is his. Whoever goes away in the middle gets his part of that, and can
// do the rest another time.
export const HALF = 0.5;
const factor = (hand) => 1 - (1 - HALF) * hand;
export const mayHelp = (s) => !!s.site && !s.zone && !s.wave && s.site.hand < 0.999 && left(s) > 8;
// share: how much of the whole scene he has done by now, 0 to 1. Returns the seconds he has saved.
export function lend(s, share) {
  const v = s.site;
  if (!v || !(share > v.hand)) return 0;
  const was = left(s), hand = Math.min(1, share);
  v.t = v.all - ((v.all - v.t) * factor(hand)) / factor(v.hand);
  v.hand = hand;
  return was - left(s);
}

// ---------- words ----------
export const span = (sec) => (sec < 50 ? Math.max(5, Math.ceil(sec / 5) * 5) + " с" : Math.max(1, Math.round(sec / 60)) + " мин");
export const titleOf = ({ id, to }) => PARTS[id].levels[to - 1].name.toLowerCase();
// What the hand says before it, and in small letters under it.
export const label = (s) => (mayHelp(s) ? "Помочь строить" : "Стройка: " + titleOf(s.site));
export const sub = (s) => "ещё " + span(left(s)) + (mayHelp(s) ? ", с вами вдвое быстрее" : "");
// What the window of the base says before he begins: how long it takes with those who live here now.
export const promise = (s, id) => span(secsOf(id, levelOf(s, id) + 1) / pace(s, id));
// Told once when he comes home and it has been finished meanwhile.
export const told = ({ id, to }) => "Готово: " + titleOf({ id, to });

// What a save says about it, as far as it makes sense. Something that stands already, or that nobody knows, is no site.
export function settle(s) {
  const v = s.site;
  if (v === undefined) return s;
  const ok = v && typeof v === "object" && PARTS[v.id] && v.to === levelOf(s, v.id) + 1 && v.to <= PARTS[v.id].levels.length;
  if (!ok) { delete s.site; return s; }
  const all = secsOf(v.id, v.to), num = (x, a, b, or) => (Number.isFinite(+x) ? Math.max(a, Math.min(b, +x)) : or);
  s.site = { id: v.id, to: v.to, all, t: num(v.t, 0, all - 1, 0), hand: num(v.hand, 0, 1, 0) };
  return s;
}
