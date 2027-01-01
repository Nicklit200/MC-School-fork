// A new part of his house takes its time: what he has paid for is a building site until it stands. Its minutes are those of the
// clock on the wall: they pass at home, out there and while the game is shut. It goes faster with everybody who lives with him, and one half of it
// he can build himself, see handiwork.js: then only the other half takes its time. One site at a time. Rules and words without a screen, so that tests can cover them. How long: estate.js, how
// it looks: scaffold.js.
import { FOLK } from "./data.js";
import { lives } from "./people.js";
import { PARTS, SECS, can, levelOf, next, rise, sync } from "./estate.js";
import { pay } from "./stock.js";
import { brisk } from "./skills.js";

export const secsOf = (id, level) => SECS[id]?.[level - 1] || 0;
// How many hands are at it, his own apart: the carpenter counts most, then the one whose own wing it is, everybody else a little.
const CARPENTER = 0.4, OWNER = 0.25, OTHER = 0.1, MOST = 2;
export function pace(s, id) {
  let n = 1;
  for (const k of Object.keys(FOLK)) if (lives(s, k)) n += k === "carpenter" ? CARPENTER : PARTS[id]?.folk === k ? OWNER : OTHER;
  // His own trained hand comes on top of all of them.
  return Math.min(MOST, n) / (1 - brisk(s));
}
// Who can be seen working there, the ones who count most first.
export const crew = (s, id) => Object.keys(FOLK).filter((k) => lives(s, k)).sort((a, b) => (b === "carpenter") - (a === "carpenter") || (PARTS[id]?.folk === b) - (PARTS[id]?.folk === a));

// ---------- the site ----------
// s.site: { id, to, t, all, hand, at }: which part, which level it becomes, so many seconds of it are done, of how many, how much of
// his own share he has done, 0 to 1, and until when it has been counted: the time of day. clock: for tests.
export const clock = { now: () => Date.now() };
export const part = (s) => (s.site ? Math.min(1, s.site.t / s.site.all) : 0);
export const due = (s) => !!s.site && s.site.t >= s.site.all;
// So long it still takes, by the clock on the wall.
export const left = (s) => (s.site ? Math.max(0, s.site.all - s.site.t) / pace(s, s.site.id) : 0);
// He presses the button: it is paid, and the site begins. Returns it, or nothing.
export function begin(s, id) {
  if (!can(s, id)) return null;
  const to = levelOf(s, id) + 1;
  pay(s, next(s, id).cost);
  s.site = { id, to, t: 0, all: secsOf(id, to), hand: 0, at: clock.now() };
  sync(s);
  return s.site;
}
// Counts what has passed since the last time, wherever he was. As long as they are attacked nobody holds a hammer. Says whether it is
// ready: the game finishes it when he can look, see finish().
export function work(s) {
  const v = s.site;
  if (!v) return false;
  const now = clock.now(), dt = Math.max(0, (now - v.at) / 1000);
  v.at = now;
  if (!s.wave) v.t = Math.min(v.all, v.t + dt * pace(s, v.id));
  return due(s);
}
// It stands: now it is a part of the house. Returns { id, to }.
export function finish(s) {
  const { id, to } = s.site;
  delete s.site;
  rise(s, id);
  return { id, to };
}

// ---------- his own hands ----------
// One half of the building is his. Whoever goes away in the middle has done his part of that, and can do the rest another time. If only a
// moment would be left after that, it is ready.
export const HALF = 0.5, MOMENT = 30;
// How far the half is that takes its time, 0 to 1: without him it is the whole.
export const alone = (s) => { const v = s.site, own = v ? v.all * HALF * v.hand : 0; return v ? Math.max(0, Math.min(1, (v.t - own) / Math.max(1, v.all - own))) : 0; };
// So long it would still take if he did all of his half now.
export const after = (s) => { const v = s.site, rest = v ? Math.max(0, v.all - v.t - v.all * HALF * (1 - v.hand)) / pace(s, v.id) : 0; return rest < MOMENT ? 0 : rest; };
export const mayHelp = (s) => !!s.site && !s.zone && !s.wave && s.site.hand < 0.999 && !due(s);
// share: how much of the whole scene he has done by now, 0 to 1. Returns the seconds he has saved.
export function lend(s, share) {
  const v = s.site;
  if (!v || !(share > v.hand)) return 0;
  const was = left(s), hand = Math.min(1, share);
  v.t = Math.min(v.all, v.t + v.all * HALF * (hand - v.hand));
  v.hand = hand;
  if (hand >= 1 && left(s) < MOMENT) v.t = v.all;
  return was - left(s);
}

// ---------- words ----------
export const span = (sec) => (sec < 50 ? Math.max(5, Math.ceil(sec / 5) * 5) + " с" : Math.max(1, Math.round(sec / 60)) + " мин");
export const titleOf = ({ id, to }) => PARTS[id].levels[to - 1].name;
const low = (v) => titleOf(v).toLowerCase();
// What the hand says before it.
export const label = (s) => (due(s) ? "Почти готово" : mayHelp(s) ? (s.site.hand ? "Достроить свою половину: ещё " : "Построить свою половину: ещё ") + span(left(s)) : low(s.site)[0].toUpperCase() + low(s.site).slice(1) + ": ещё " + span(left(s)));
// How long it takes with those who live here now, for the window of the base before he begins.
export const promise = (s, id) => span(secsOf(id, levelOf(s, id) + 1) / pace(s, id));
export const begun = (s) => "Стройка на " + span(left(s));
// Where the story waits for it.
export const waits = (s) => (due(s) ? "Построено: " + low(s.site) + (s.zone ? ", ждёт вас дома" : "") : "Стройка: " + low(s.site) + ", ещё " + span(left(s)));
// Told once when he comes home and it has been finished meanwhile.
export const told = (v) => "Готово: " + low(v);
