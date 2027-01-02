// The rules of the ragout, without a picture. Pumpkin and meat lie side by side on the board, and one knife goes through both: it creeps along as long as it is up, and every stroke cuts off what it has passed. So
// whoever cuts in a quick beat gets fine slices, and whoever waits gets lumps. All of it is swept into the pot. There lies what has roasted at the bottom: where his spoon goes it comes up and runs through
// the pale broth in brown streaks, until all of it is brown; where he never goes it catches. Lengths in millimetres; on the board from the left end of what lies there, in the pot from its middle, x to the
// right, z to him.
import { AX, AZ, CELL, N, NUM, SQUARES, carries, drifts, pot, stir } from "./swirl.js";
export const ready = true;
const { max, min, hypot, exp, round, sqrt } = Math, clamp = (v, a = 0, b = 1) => max(a, min(b, v)), TAU = Math.PI * 2;

// ---------- the numbers ----------
// LONG: as long as what he cuts, and so much of it is left for a trained hand. LEAST: no slice is thinner, MOST: here the knife waits for him, CREEP: so far it goes in a second, and slower from EASY on.
// LAST: what is shorter than that is a slice already. FINE: up to here a slice is as it has to be.
export const LONG = 168, SHORT = 0.36, LEAST = 7.5, MOST = 34, CREEP = [36, 13], EASY = 18, LAST = 15, FINE = 23, MANY = 24;
// down, up: so long the blade needs. BEAT: points his thumb has to go until the blade follows it.
export const BLADE = { down: 0.062, up: 0.1 }, BEAT = 13;
// holds: so long something may lie at the bottom until it catches, and so long after that until it is coal. digs: so far from the middle of the spoon it comes up, scrapes: after so many millimetres.
export const FOND = { holds: 8.5, chars: 3.4, digs: 41, scrapes: 19, left: 0.12 };
// So many of the slices may be lumps, and so much may have caught: nothing at all, and a small mistake.
export const COARSE = [0.2, 0.5], BURNT = [0.06, 0.24];

// soft: his first one ever. brief: this part of the time it takes a trained hand: he has cut a part of it already.
export function begin({ soft = false, brief = 1, dice = Math.random } = {}) {
  const long = round(LONG * (SHORT + (1 - SHORT) * brief)), f = new Float32Array(N * N), age = new Float32Array(N * N), a = dice() * TAU, slices = [];
  for (const [n, x, z] of SQUARES) { f[n] = 0.82 + 0.2 * Math.sin(x * 0.05 + a) * Math.sin(z * 0.061 - a) + 0.16 * dice(); age[n] = -1.2 * dice(); }
  // What a trained hand has cut before he looks: before.
  for (let x = LONG; x > long;) { const far = x - long, thick = far < 21 ? far : 12 + 3 * dice(); slices.push({ i: slices.length, x: x - thick / 2, thick, before: true }); x -= thick; }
  return { soft, dice, brief, pace: 1 / brief ** 0.5, t: 0, phase: "cut", long, rest: long, ahead: LEAST, slices, lumps: 0, swept: 0, fallen: 0, pool: pot(), f, age, b: new Float32Array(N * N), c: new Float32Array(N * N), s: new Float32Array(N * N), all: f.reduce((s, v) => s + v, 0), left: 1, brown: 0, burnt: 0, swims: [], on: true };
}

// ---------- the knife ----------
// Where its edge stands, from the left end.
export const edge = (q) => q.rest - min(q.ahead, q.rest);
// It creeps on as long as it is up.
export function creeps(q, dt, up = true) { if (q.phase === "cut" && up) q.ahead = min(MOST, q.rest, q.ahead + CREEP[+(q.ahead > EASY)] * dt); return q.ahead; }
// One stroke: what it has passed falls. Returns the slices: one, and at the end the last little piece as well.
export function chops(q) {
  if (q.phase !== "cut" || q.rest <= 0) return [];
  const on = [], cut = (thick, last = false) => { const s = { i: q.slices.length, x: q.rest - thick / 2, thick, last }; q.slices.push(s); q.rest = max(0, q.rest - thick); on.push(s); };
  // There is room for so many: the knife takes more at once before there are too many of them.
  cut(q.slices.length > MANY - 4 ? max(q.ahead, q.rest / 2) : min(q.ahead, q.rest)); if (q.rest > 0 && q.rest < LAST) cut(q.rest, true);
  q.ahead = LEAST; const own = q.slices.filter((s) => !s.before); q.lumps = own.filter((s) => s.thick > FINE).length / own.length;
  if (q.rest <= 0) q.phase = "sweep";
  return on;
}
// His thumb: the blade goes down where it touches the glass, and after that it goes with it, up and down. u: how far down it is, from 0 to 1, way: 1 on its way down, -1 up, 0 it waits. more: he was quicker than
// the knife, that stroke is still to come. Returns true when it meets the board.
export const hand = () => ({ u: 0, way: 0, more: false, y: null, low: false });
export const up = (h) => h.way < 0 || (!h.way && h.u < 0.5);
export function saws(h, dt, thumb) {
  // Does he want it down or up?
  let down = thumb.hit;
  if (thumb.hit) Object.assign(h, { low: true, y: thumb.y });
  if (!thumb.down) Object.assign(h, { low: false, y: null });
  else if (h.low) { h.y = max(h.y ?? thumb.y, thumb.y); if (h.y - thumb.y > BEAT) Object.assign(h, { low: false, y: thumb.y }); }
  else { h.y = min(h.y ?? thumb.y, thumb.y); if (thumb.y - h.y > BEAT) { Object.assign(h, { low: true, y: thumb.y }); down = true; } }
  if (down) h.more = true;
  if (h.more && h.way <= 0 && h.u < 0.75) { h.more = false; h.way = 1; }
  if (h.way > 0) { h.u = min(1, h.u + dt / BLADE.down); if (h.u >= 1) { h.way = 0; return true; } }
  else if (h.way < 0) { h.u = max(0, h.u - dt / BLADE.up); if (!h.u) h.way = 0; }
  else if (h.u && (!h.low || h.more)) h.way = -1;
  return false;
}

// ---------- into the pot ----------
// Every slice lies at a place of its own on the board, from its left end, the edge over the pot is RIM. His knife pushes all that is before it, and it heaps up there. Returns what falls over the edge.
export const RIM = 388, HEAP = 7;
export function sweeps(q, x) {
  if (q.phase !== "sweep") return [];
  q.swept = max(q.swept, x); const on = [], left = q.slices.filter((s) => !s.gone).sort((a, b) => b.lies - a.lies), n = left.length;
  left.forEach((s, i) => { s.lies = max(s.lies, q.swept + 16 + HEAP * (n - 1 - i)); if (s.lies > RIM) { s.gone = true; on.push(s); } });
  if (on.length && left.length === on.length) { q.phase = "stew"; q.since = 0; }
  return on;
}
// A piece has come down in the broth and swims there. r, out: see drifts() in swirl.js.
export function floats(q, piece, r, out) { const a = q.dice() * TAU, d = Math.sqrt(q.dice()) * 104; Object.assign(piece, { x: Math.cos(a) * d, z: Math.sin(a) * d, vx: 0, vz: 0, r, out }); q.swims.push(piece); return piece; }

// ---------- the spoon ----------
// spoon: where he has it, or nothing. Returns what has happened: "catches" when something begins to burn, "ready", "gone".
export function stews(q, dt, spoon) {
  const on = [], { pool, f, b, c, s: soot, age } = q; if (q.phase !== "stew" && q.phase !== "ready") return on;
  const x0 = pool.x, z0 = pool.z, was = pool.in, far = stir(pool, dt, spoon, q.brown); q.t += dt;
  if (q.phase === "stew" && q.on) {
    // A spoon that stands still turns on its place, and scrapes there as well.
    const reach = FOND.digs * (1 + 0.55 * (1 - q.brief)), dig = spoon && was, l2 = far * far, goes = max(min(far, 40), 48 * dt); let left = 0, sum = 0, coal = 0, catches = false;
    for (let i = 0; i < NUM.length; i++) {
      const n = NUM[i], x = AX[i], z = AZ[i]; age[n] += dt;
      if (dig) {
        // Everything its way has touched, however quick it is.
        const u = l2 > 0.01 ? clamp(((x - x0) * (pool.x - x0) + (z - z0) * (pool.z - z0)) / l2) : 1, dx = x - x0 - (pool.x - x0) * u, dz = z - z0 - (pool.z - z0) * u, d = sqrt(dx * dx + dz * dz);
        if (d < reach) { const w = 1 - (d / reach) ** 2, up = f[n] * (1 - exp((-goes / FOND.scrapes) * w)); f[n] -= up; b[n] += up * 1.12; if (c[n]) { const v = c[n] * 0.9 * w * min(1, goes / 20); c[n] -= v; soot[n] += v; } if (w > 0.25) age[n] = min(age[n], 0); }
      }
      // What lies there for too long catches, and then it is coal.
      if (f[n] > 0.3 && age[n] > FOND.holds * (q.soft ? 1.5 : 1)) { const k = c[n]; c[n] = min(1, k + dt / FOND.chars); if (!k) catches = true; if (c[n] > 0.25 && k <= 0.25) q.coal = (q.coal || 0) + 1; }
      // What is coal does not come up any more: nobody has to wait for it.
      if (c[n] < 0.97) left += f[n]; sum += min(1.3, b[n]); coal += c[n];
    }
    carries(pool, b, dt, 1.6); if (q.coal) carries(pool, soot, dt, 0.5);
    q.left = left / q.all; q.brown = clamp(sum / SQUARES.length); q.burnt = (q.coal || 0) / SQUARES.length; q.chars = coal / SQUARES.length;
    if (catches && !q.told) { q.told = true; on.push("catches"); }
    if (q.chars > 0.7) { q.phase = "gone"; on.push("gone"); } else if (q.left < FOND.left) { q.phase = "ready"; on.push("ready"); }
  } else { const e = exp(-dt * 4); for (let i = 0; i < NUM.length; i++) f[NUM[i]] *= e; carries(pool, b, dt, 3); }
  drifts(pool, q.swims, dt, 7 - 3 * q.brown);
  return on;
}
// How brown it looks at a place: where he has been it stays brown, however the streaks run, and where he has never been it stays pale.
export const shown = (q, n) => max(q.b[n] * (1 - 0.45 * q.f[n]), 0.84 * (1 - min(1, q.f[n] * 1.15)));
// Where a good hand goes now: to the middle of what still lies at the bottom. null: nothing does.
export function pale(q) {
  let best = null, top = 0;
  for (let j = 2; j < N - 2; j += 3) for (let i = 2; i < N - 2; i += 3) { let s = 0; for (let v = -3; v <= 3; v += 1) for (let u = -3; u <= 3; u += 1) { const n = (j + v) * N + i + u; if (q.f[n] > 0) s += q.f[n] * (1 + clamp(q.age[n] / 8)); } const x = (i + 0.5 - N / 2) * CELL, z = (j + 0.5 - N / 2) * CELL; if (hypot(x, z) > 118) continue; s *= 1 - 0.0016 * hypot(x - q.pool.x, z - q.pool.z); if (s > top) { top = s; best = [x, z]; } }
  return top > 0.9 ? best : null;
}

// ---------- how well he has done it ----------
const fault = (v, [a, b], soft) => (v <= a * (soft ? 2 : 1) ? 0 : v <= b * (soft ? 1.6 : 1) ? 0.5 : 1);
export const faults = (q) => ({ coarse: fault(q.lumps, COARSE, q.soft), burnt: fault(q.burnt, BURNT, q.soft) });
export const worth = (q) => { const { coarse, burnt } = faults(q), bad = coarse * 0.8 + burnt; return !bad ? 1 : bad < 0.7 || q.soft ? 0 : -min(1, bad * 0.6); };
