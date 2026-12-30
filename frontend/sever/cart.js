// The cart of the mine and what is said about the mine. Both are read from the state, the rule itself is in income.js.
// No picture here, so that tests can cover it.
import { ITEMS, ORES } from "./data.js";
import { SOURCES, everyOf, manned } from "./income.js";
import { idle } from "./village.js";
import { wider } from "./stock.js";

// So many seconds it needs from the dark to the end of the rails, for tipping its tub there, and for the way back.
export const RISE = 5, SPILL = 1.5, BACK = 4;
// So long after it began to tip the ore lies in the box. And so many pieces are a full cart.
export const LANDED = 0.68, FULL = 6;
const nth = (n, many) => Array.from({ length: Math.min(FULL, many) }, (_, i) => SOURCES.mine.what(n + i));
// Between two trips it gives only so much. After that the full cart waits until he has been out.
export const rests = (s) => { const q = s.income.mine, { trip } = SOURCES.mine; return !!q && !!trip && q.wait === 0 && q.go === s.trips && q.of >= trip; };
// Seconds until the next piece is there.
export const until = (s) => { const q = s.income.mine; return q ? Math.max(0, q.t + everyOf(s, "mine") - s.time) : SOURCES.mine.every; };

// What the picture remembers: seen: how many pieces it has shown, run: how far up the cart is, from 0 in the dark to 1 at
// the end, spill: since when it tips, load: what lies in it.
export const ready = () => ({ seen: null, run: 0, spill: -1, load: [], sort: -1 });
const carry = (m, n, many) => { const sort = n * 100 + many; if (m.sort !== sort) { m.sort = sort; m.load = nth(n, many); } };
// One step of the cart. Returns true at the moment when its load falls into the box.
export function drive(s, m, dt) {
  const q = s.income.mine, wait = q && !s.zone ? q.wait : 0, rest = rests(s);
  // A mine that has just been built has shown nothing yet, not even the piece that was booked in the same moment. One that
  // stood here before has nothing to catch up on, and its full cart stands where it stood.
  if (m.seen === null) { m.seen = !q || (q.n === 1 && s.time - q.t < 1) ? 0 : q.n; m.run = +!!(wait || rest); }
  if (m.spill >= 0) {
    const was = m.spill;
    m.spill += dt;
    if (m.spill >= SPILL) { m.spill = -1; m.load = []; m.sort = -1; }
    return was < LANDED && (m.spill < 0 || m.spill >= LANDED);
  }
  const left = until(s), late = q ? q.n - m.seen : 0;
  if (late > 0) carry(m, m.seen, late);
  else if (wait) carry(m, q.n, wait);
  else if (rest) carry(m, q.n, FULL);
  else if (q && left < RISE) carry(m, q.n, 1);
  else {
    m.run = Math.max(0, m.run - dt / BACK);
    return false;
  }
  m.run = Math.min(1, late > 0 || wait || rest ? m.run + dt / RISE : Math.max(m.run, 1 - left / RISE));
  // What lies on the shelves already is only tipped out here. Everything else has to wait in the cart.
  if (late > 0 && m.run === 1) { m.seen = q.n; m.spill = 0; }
  return false;
}

// ---------- in words ----------
const low = (k) => ITEMS[k].name.toLowerCase(), sec = (s) => { const t = Math.max(1, Math.ceil(until(s))); return t > 75 ? "полторы минуты" : t > 50 ? "минуту" : t + " с"; };
const next = (s) => SOURCES.mine.what(s.income.mine.n);
// Beside the button with the hand.
export function label(s) {
  const q = s.income.mine;
  if (!q) return "Шахта";
  if (!manned(s) && !q.wait) return "Шахта стоит: нужен шахтёр";
  if (idle(s) && !q.wait) return "Шахта стоит: люди голодные";
  return "Шахта: " + (q.wait ? "склад полон, в вагонетке " + q.wait : rests(s) ? "вагонетка ждёт вашей вылазки" : low(next(s)) + " через " + sec(s));
}
// All of it, when he presses the button. art: draws a thing. The first pictures are what comes next, or what lies in the cart.
export function tale(s, art = () => "") {
  const q = s.income.mine, { trip, most } = SOURCES.mine, often = {};
  for (const k of ORES) often[k] = (often[k] || 0) + 1;
  const kinds = Object.keys(often).sort((a, b) => often[b] - often[a]).map(low);
  const now = !q ? "" : q.wait ? "<b>Склад полон.</b> В вагонетке ждёт: " + q.wait + " из " + most + ". " + wider(s) + ", и она разгрузится." : rests(s) ? "<b>Вагонетка полная.</b> Её разгрузят, когда вы вернётесь из следующей вылазки." : !manned(s) ? "<b>Шахта стоит.</b> Нужен шахтёр: ищите живых людей, кто-то из них знает это дело." : idle(s) ? "<b>Сейчас никто не работает:</b> люди голодные." : "<b>На подъёме:</b> " + low(next(s)) + ", будет через " + sec(s) + ".";
  return "Шахтёр поднимает руду, вагонетка возит её на склад, до " + trip + " кусков между вылазками. Чаще всего " + kinds.slice(0, 2).join(" и ") + ", реже " + kinds.slice(2).join(", ") + "." +
    (q ? '<span class="belt' + (q.wait || rests(s) ? "" : " on") + '">' + nth(q.n, q.wait || FULL).map((k) => art(k)).join("") + "</span>" : "<br>") + now;
}
