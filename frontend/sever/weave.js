// The rules of the loom, without a screen, so that tests can cover them: when the shuttle may fly, when the beam may come, and what goes
// wrong for somebody who cannot wait. How it looks: weaving.js, what is told to the rest of the game: crafts.js.
import { num } from "./guns.js";

const { abs, hypot, max, min, round, sign } = Math, clamp = (v, a = 0, b = 1) => max(a, min(b, v));

// ---------- the numbers ----------
// So many rows he weaves himself, by how often he has sat here: a dozen the first times, the picture in the cloth is whole then, and later
// half of them, the rest comes by itself.
const OWN = [12, 12, 10, 10, 8, 8, 6];
export const rowsOf = (times) => OWN[min(OWN.length - 1, max(0, times))];
// Seconds: a flight of the shuttle, the same where the threads are tight, the beam back to its place, and how long a tangle takes. The
// beam may have gone so far towards him before the shuttle hits it, and as far from its place when he throws.
export const FLY = 0.42, TIGHT = 2.1, BACK = 0.24, KNOT = 0.5, EARLY = 0.32, AWAY = 0.34;
// Points of the glass: so far aside is a throw, so far down and the beam has come home, and so much his thumb may stray before that means
// anything.
export const FLICK = 38, REACH = 74, LOOSE = 9;

// ---------- the threads ----------
// In which rows they are tight: about every fourth, never one of the first two, never two in a row. There the shuttle takes its time, and
// whoever only follows the beat in his head strikes it.
export function tights(rows, dice = Math.random) {
  const list = [];
  for (let i = 2; i < rows; i++) if (i - (list.at(-1) ?? -9) > 1 && dice() < 0.36) list.push(i);
  if (!list.length && rows > 4) list.push(3 + Math.floor(dice() * (rows - 4)));
  return list;
}

// ---------- one piece of work ----------
// side: where the shuttle lies, -1 on the left. phase: "throw" it waits for his thumb, "fly", "knot" it has fallen, "beat" the beam is
// awaited, "done". beam: how far that has come towards him, 0 to 1, free: it springs back by itself. bad: the rows that went wrong. brief:
// how much shorter everything takes a practised hand.
export const begin = (rows, { brief = 1, tight = tights(rows) } = {}) => ({ rows, row: 0, side: -1, phase: "throw", t: 0, long: 1, beam: 0, free: false, bad: [], tight, brief });
// hand: { flick: -1, 0 or 1: aside, pull: 0 to 1: down }. Returns what has happened.
export function step(q, dt, { flick = 0, pull = 0 } = {}) {
  const on = [], spoil = () => { if (!q.bad.includes(q.row)) q.bad.push(q.row); }, lands = () => { q.side = -q.side; q.phase = "beat"; on.push("land"); };
  if (q.free) { q.beam = max(0, q.beam - dt / (BACK * q.brief)); if (!q.beam) q.free = false; }
  // Without a thread before it there is nothing to beat: then it only gives way a little.
  else { const goal = q.phase === "beat" ? pull : q.phase === "fly" ? pull * 0.8 : min(0.12, pull * 0.2); q.beam += clamp(goal - q.beam, -9 * dt, 13 * dt); }
  if (q.phase === "throw" && flick === -q.side) {
    q.t = 0;
    // The beam is still on its way back: the shuttle hits it and falls where it was.
    if (q.beam > AWAY) { spoil(); q.phase = "knot"; q.hit = "bump"; on.push("bump"); }
    else { q.phase = "fly"; q.long = FLY * q.brief * (q.tight.includes(q.row) ? TIGHT : 1); on.push("fly"); }
  } else if (q.phase === "fly") {
    q.t += dt;
    if (pull > EARLY && q.t < q.long * 0.92) { spoil(); q.at = flown(q); q.phase = "knot"; q.hit = "crash"; q.t = 0; on.push("crash"); }
    else if (q.t >= q.long) lands();
  } else if (q.phase === "knot") {
    q.t += dt;
    if (q.t >= KNOT * q.brief) { if (q.hit === "crash") lands(); else { q.phase = "throw"; on.push("again"); } }
  } else if (q.phase === "beat" && q.beam >= 0.985) {
    on.push(q.bad.includes(q.row) ? "loose" : "row");
    q.row++; q.free = true; q.t = 0;
    q.phase = q.row >= q.rows ? "done" : "throw";
  }
  return on;
}
// How far across the shuttle is, 0 to 1. Where the threads are tight it nearly stands in the middle.
export function flown(q) {
  const u = clamp(q.t / q.long);
  return q.tight.includes(q.row) ? (u < 0.3 ? 0.42 * (1 - (1 - u / 0.3) ** 2) : u < 0.78 ? 0.42 + 0.16 * ((u - 0.3) / 0.48) : 0.58 + 0.42 * ((u - 0.78) / 0.22) ** 1.3) : 1 - (1 - u) ** 1.35;
}

// ---------- his thumb ----------
// Aside it throws, down it pulls. The same touch can do one after the other: after every throw and every beat it is measured anew, and for
// "down" from where it stood highest.
export const thumb = () => ({ on: false, x: 0, y: 0, way: "" });
export function read(h, { down, x, y }) {
  if (!down) { h.on = false; h.way = ""; return { flick: 0, pull: 0 }; }
  if (!h.on) Object.assign(h, { on: true, x, y, way: "" });
  h.y = min(h.y, y);
  const dx = x - h.x, dy = y - h.y;
  // After a throw his thumb slides on a little: whoever goes down now means the beam all the same.
  if (h.way === "side" && dy > LOOSE * 1.5 && dy > abs(dx)) Object.assign(h, { way: "down", y: y - LOOSE * 1.5 });
  if (!h.way && hypot(dx, dy) > LOOSE) h.way = abs(dx) > abs(dy) ? "side" : "down";
  if (h.way === "side" && abs(dx) >= FLICK) { anew(h, x, y); return { flick: sign(dx), pull: 0 }; }
  return { flick: 0, pull: h.way === "down" ? clamp((dy - LOOSE) / REACH) : 0 };
}
export const anew = (h, x, y) => Object.assign(h, { x, y, way: "" });

// ---------- what comes out of it ----------
// As at the saw and at the furnace: without a mistake one more for every nine, from five on, one bad row of a dozen costs nothing, and the
// more of them the fewer, up to every sixth piece. 1: clean, 0: a small mistake, below that the part that went wrong.
export const skillOf = (q) => (!q.bad.length ? 1 : q.bad.length < 2 ? 0 : -q.bad.length / q.rows);
export function yields(n, skill) {
  if (skill > 0) return n + round(n / 9);
  if (!(skill < 0)) return n;
  return max(1, n - (n < 5 ? 1 : max(1, round((n * min(1, -skill)) / 6))));
}
// n: so many there should have been, got: so many there are.
export const verdict = (n, got, skill) => (got < n ? "Испорчено " + (n - got) + ": вышло " : skill > 0 ? "Чисто! " : n > 1 ? "Ровно " : "Готово: ") + num(got, "отрез", "отреза", "отрезов") + (got > n ? " вместо " + n : "");
