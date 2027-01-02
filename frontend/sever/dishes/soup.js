// The rules of the pumpkin soup, without a picture. One strong pull, and the knife splits the pumpkin. Then its cubes swim in the pot and get soft, one sooner, the next one later. What his spoon meets it
// pushes before it to the wall, and there it is squeezed: a hard one withstands him, a soft one gives way and colours all that is around it. Whatever is left in there for too long falls apart by itself, and
// that leaves brown threads. Lengths in millimetres, from the middle of the pot, x to the right, z to him.
import { AX, AZ, N, NUM, SQUARES, WALL, carries, pot, runs, stir } from "./swirl.js";
export const ready = true;
const { max, min, hypot, exp, round, PI } = Math, clamp = (v, a = 0, b = 1) => max(a, min(b, v)), TAU = PI * 2;

// ---------- the numbers ----------
// DEEP: points his thumb has to go down until the knife is through, BITE: so far it goes in at once. BLOW: whoever is that quick, in points a second, needs only the half of it. TAP: so far it goes in with a
// short tap.
export const DEEP = 125, BITE = 0.24, BLOW = 750, TAP = 0.34;
// many: so many cubes, and so many of them are left for a trained hand. half: half as wide as one is, spoon: as the spoon is.
export const CUBE = { many: 13, least: 0.55, half: 17, spoon: 23 };
// first, last: after so many seconds the first and the last of them is soft. holds: so long it stays as it has to be, and after that it falls apart.
export const SOFT = { first: 0.5, last: 4.4, holds: 9 };
// gives: so many seconds it takes until a soft one has given way, hard: so far a hard one can be squeezed, slips: after so long it is gone from under his spoon. chain: so near to one that bursts another soft
// one at the wall bursts as well. jams: so many millimetres a soft one is squeezed when it cannot get out of his way, and after stuck seconds of that it gives way wherever it is: also in a heap, and also when
// his spoon does not go all the way to the wall.
export const PRESS = { gives: 0.13, hard: 0.16, slips: 0.32, bursts: 0.62, chain: 2.5, jams: 3, stuck: 0.2 };
// So many of them may fall apart by themselves: nothing at all, and a small mistake.
export const LOST = [0.08, 0.24];

// ---------- the pumpkin ----------
// u: how far the knife is in it, from 0 over it to 1 through it. high: where his thumb began this pull. since, far: when he put it down, and how far it has gone. more: where a tap drives the knife. It stays in
// there when he lets go.
export const wedge = () => ({ u: 0, high: null, base: 0, in: false, split: false, way: [], t: 0, since: 0, far: 0, more: 0 });
// Returns what has happened: "bites", "splits".
export function splits(h, dt, thumb) {
  const on = [], was = h.u; h.t += dt; if (h.split) return on; let goal = 0;
  if (!thumb.down) { if (h.high !== null && h.t - h.since < 0.25 && h.far < 12) h.more = clamp(max(h.more, h.u) + TAP); h.high = null; h.way.length = 0; }
  else {
    if (thumb.hit || h.high === null) { h.high = h.from = thumb.y; h.base = h.u; h.way.length = 0; h.since = h.t; h.far = 0; }
    // Up again is only a new beginning.
    if (thumb.y < h.high) { h.high = thumb.y; h.base = h.u; }
    h.far = max(h.far, Math.abs(thumb.y - h.from)); h.way.push([h.t, thumb.y]); while (h.way.length > 2 && h.t - h.way[0][0] > 0.12) h.way.shift();
    const [t0, y0] = h.way[0], fast = (thumb.y - y0) / max(0.02, h.t - t0); goal = clamp(h.base + ((thumb.y - h.high) / DEEP) * (fast > BLOW ? 2 : 1));
  }
  h.u = max(h.u, min(max(goal, h.more), h.u + dt * 9)); if (!h.in && h.u > BITE) { h.in = true; on.push("bites"); }
  if (h.u >= 0.999 && was < 0.999) { h.split = true; on.push("splits"); }
  return on;
}

// ---------- the pot ----------
// soft: his first one ever. brief: this part of the time it takes a trained hand: fewer of them, and some are soft already.
export function begin({ soft = false, brief = 1, dice = Math.random } = {}) {
  const n = max(5, round(CUBE.many * (CUBE.least + (1 - CUBE.least) * brief))), early = (1 - brief) * 0.75;
  const cubes = Array.from({ length: n }, (_, i) => ({ i, x: 0, z: 0, vx: 0, vz: 0, r: CUBE.half * (1.02 + 0.16 * dice()), yaw: dice() * TAU, in: false, done: 0, takes: SOFT.first + (SOFT.last - SOFT.first) * max(0, (i + 0.6 * dice()) / n - early), press: 0, give: 0, held: 0, push: [0, 1], gone: false, lost: false }));
  return { soft, dice, brief, t: 0, phase: "knife", cubes, pool: pot(), b: new Float32Array(N * N), s: new Float32Array(N * N), crushed: 0, lost: 0, brown: 0, ran: 0, spoon: null, row: 0, rested: 0, on: true };
}
// One of them has fallen in, somewhere where there is room.
export function falls(q, c) { let best = [0, 0], far = -1; for (let k = 0; k < 12; k++) { const a = q.dice() * TAU, r = Math.sqrt(q.dice()) * (WALL - 46), x = Math.cos(a) * r, z = Math.sin(a) * r, d = min(99, ...q.cubes.filter((v) => v.in && !v.gone).map((v) => hypot(v.x - x, v.z - z))); if (d > far) { far = d; best = [x, z]; } } [c.x, c.z] = best; c.in = true; if (q.cubes.every((v) => v.in)) q.phase = "crush"; return c; }
// How soft it is: below 1 it is hard, from 1 on he can crush it, at 2 it falls apart.
export const isSoft = (c) => c.done >= 1;
export const left = (q) => q.cubes.filter((c) => c.in && !c.gone);

// It gives way, and its colour runs out of it: to both sides along the wall, where there is room.
function bursts(q, c, on, by = false) {
  if (c.gone) return; c.gone = true; c.lost = by; const list = []; let sum = 0;
  for (let i = 0; i < NUM.length; i++) { const d = (AX[i] - c.x) ** 2 + (AZ[i] - c.z) ** 2; if (d > 4200) continue; const v = exp(-d / 900); list.push(NUM[i], v); sum += v; }
  const all = (SQUARES.length / q.cubes.length) * (by ? 0.7 : 1.04); q.ran += all; for (let i = 0; i < list.length; i += 2) { q.b[list[i]] += (all * list[i + 1]) / sum; if (by) q.s[list[i]] += (150 * list[i + 1]) / sum; }
  if (by) q.lost++; else { q.crushed++; q.row++; q.rested = 0; }
  const r = hypot(c.x, c.z) || 1, nx = c.x / r, nz = c.z / r; for (const s of [-1, 1]) q.pool.wakes.push({ x: c.x - nx * 14 - nz * s * 24, z: c.z - nz * 14 + nx * s * 24, vx: (-nz * s * 0.9 - nx * 0.5) * 330, vz: (nx * s * 0.9 - nz * 0.5) * 330 });
  on.push([by ? "falls" : "bursts", c, q.row]);
}
// goal: where his thumb wants the spoon, or nothing when it is out. Returns what has happened: ["softens", c], ["meets", c], ["knocks", c] a hard one, ["slips", c], ["bursts", c, how many in a row], ["falls", c],
// ["smooth"].
export function crushes(q, dt, goal) {
  const on = [], { pool, cubes } = q; if (q.phase !== "crush" && q.phase !== "smooth") return on; q.t += dt; q.rested += dt; if (q.rested > 0.9) q.row = 0;
  const live = left(q), p = q.spoon, reach = WALL - 15; let at = null;
  if (goal) {
    let [gx, gz] = goal; const g = hypot(gx, gz); if (g > reach) { gx *= reach / g; gz *= reach / g; }
    if (!p) { q.spoon = at = { x: gx, z: gz }; }
    else {
      // The spoon goes there, as fast as what is before it lets it.
      const e = 1 - exp(-dt * 24), dx = (gx - p.x) * e, dz = (gz - p.z) * e, far = hypot(dx, dz), steps = max(1, Math.ceil(far / 6)); at = p;
      for (let k = 0; k < steps; k++) { p.x += dx / steps; p.z += dz / steps; for (const c of live) if (!c.gone) meets(q, c, [dx, dz], far, dt / steps, on); }
    }
  } else q.spoon = null;
  stir(pool, dt, at ? [at.x, at.z] : null, q.brown * 0.8);
  // ---------- how they swim ----------
  const e = 1 - exp(-dt * 6), v = [0, 0];
  for (const c of live) {
    if (c.gone) continue; const pressed = c.press > 0.02; runs(pool, c.x, c.z, v);
    // What runs there takes them along, but not as fast as his spoon is, and at the wall they rub: or they would always be before it.
    const k = hypot(c.x, c.z) > WALL - c.r - 9 ? 0.12 : 0.5; c.vx += (v[0] * k - c.vx) * e; c.vz += (v[1] * k - c.vz) * e; if (!pressed) { c.x += c.vx * dt; c.z += c.vz * dt; c.yaw += (pool.turn * 0.8 + c.vx * 0.004) * dt; }
    if (!at || !pressed) { c.give = max(0, c.give - dt * 3); c.held = max(0, c.held - dt); } if (!at) c.press = 0;
  }
  for (let i = 0; i < live.length; i++) for (let j = i + 1; j < live.length; j++) { const a = live[i], b = live[j]; if (a.gone || b.gone) continue; const dx = b.x - a.x, dz = b.z - a.z, d = hypot(dx, dz) || 1, o = ((a.r + b.r) * 0.96 - d) * 0.3; if (o > 0) { const wa = a.press > 0.02 ? 0 : 1, wb = b.press > 0.02 ? 0 : 1; a.x -= (dx / d) * o * wa; a.z -= (dz / d) * o * wa; b.x += (dx / d) * o * wb; b.z += (dz / d) * o * wb; } }
  for (const c of live) if (!c.gone) { const r = hypot(c.x, c.z), o = r - (WALL - c.r * (1 - 0.5 * c.press)); if (o > 0) { c.x -= (c.x / r) * o; c.z -= (c.z / r) * o; } }
  if (at) for (const c of live) { if (c.gone) continue; c.stuck = c.touched && isSoft(c) && CUBE.spoon + c.r - hypot(c.x - at.x, c.z - at.z) > PRESS.jams ? (c.stuck || 0) + dt : 0; if (c.stuck > PRESS.stuck) bursts(q, c, on); }
  // ---------- how soft they get ----------
  if (q.phase === "crush" && q.on) for (const c of live) { if (c.gone) continue; const k = c.done; c.done += k < 1 ? dt / c.takes : dt / (SOFT.holds * (q.soft ? 1.6 : 1)); if (k < 1 && c.done >= 1) { c.done = 1; on.push(["softens", c]); } if (c.done >= 2) bursts(q, c, on, true); }
  carries(pool, q.b, dt, q.phase === "smooth" ? 9 : 1.4); { const { b } = q; let sum = 0; for (let i = 0; i < NUM.length; i++) { const n = NUM[i]; if (b[n] > 2.4) b[n] = 2.4; sum += b[n]; } if (sum > q.ran) { const k = q.ran / sum; for (let i = 0; i < NUM.length; i++) b[NUM[i]] *= k; } } if (q.lost) carries(pool, q.s, dt, 0.4);
  q.brown = (q.crushed + q.lost) / cubes.length;
  if (q.phase === "crush" && !left(q).length) { q.phase = "smooth"; on.push(["smooth"]); }
  return on;
}
// The spoon and one of them: it is pushed on, and at the wall it is squeezed. A soft one sticks where it touches the wall, so he may run along there and squash one after the other.
function meets(q, c, [dx, dz], far, dt, on) {
  const p = q.spoon, need = CUBE.spoon + c.r, wall = WALL - c.r, soft = isSoft(c); let nx = c.x - p.x, nz = c.z - p.z, d = hypot(nx, nz); if (d >= need) { if (c.touched) c.touched = false; c.press = 0; return; }
  if (!c.touched) { c.touched = true; on.push(["meets", c]); }
  if (d < 0.5) { nx = dx || 1; nz = dz; d = hypot(nx, nz) || 1; } nx /= d; nz /= d; const r0 = hypot(c.x, c.z) || 1, out = (nx * c.x + nz * c.z) / r0, sticks = soft && r0 > wall - 4 && out > -0.45;
  if (!sticks) {
    // It comes before the middle of the spoon: so it does not slip away from him.
    if (far > 0.2) { const k = min(0.5, far * 0.05); nx += (dx / far) * k; nz += (dz / far) * k; const l = hypot(nx, nz) || 1; nx /= l; nz /= l; }
    const x = p.x + nx * need, z = p.z + nz * need, r = hypot(x, z); c.push = [nx, nz]; if (r <= wall) { c.x = x; c.z = z; c.press = 0; c.give = max(0, c.give - dt * 3); return; }
    c.x = (x * wall) / r; c.z = (z * wall) / r;
  } else c.push = [nx, nz];
  // At the wall it can go no farther, and the spoon only as far as it gives way.
  const ux = p.x - c.x, uz = p.z - c.z, gap = hypot(ux, uz) || 1, over = clamp((need - gap) / (2 * c.r)); c.held += dt; c.give = min(soft ? 1 : PRESS.hard, c.give + (dt / PRESS.gives) * PRESS.bursts * (soft ? 1 : 0.5)); c.press = min(over, c.give);
  if (over > c.give) { const back = (over - c.give) * 2 * c.r; p.x += (ux / gap) * back; p.z += (uz / gap) * back; }
  if (soft) { if (c.press >= PRESS.bursts) { bursts(q, c, on); for (const v of left(q)) if (isSoft(v) && hypot(v.x - c.x, v.z - c.z) < c.r * PRESS.chain && hypot(v.x, v.z) > WALL - v.r * 1.9) bursts(q, v, on); } return; }
  // A hard one knocks at the wall, and after a moment it is gone from under his spoon.
  if (!c.hit || q.t - c.hit > 0.5) { c.hit = q.t; on.push(["knocks", c]); }
  if (c.held > PRESS.slips) { const s = c.x * p.z - c.z * p.x > 0 ? -1 : 1, a = s * (need + 6); c.x = p.x - (c.z / wall) * a; c.z = p.z + (c.x / wall) * a; const l = hypot(c.x, c.z); if (l > wall) { c.x *= wall / l; c.z *= wall / l; } c.held = -0.2; c.press = c.give = 0; on.push(["slips", c]); }
}
// How much of its colour it has at a place: what has run there, and a little of it everywhere, the more of them are crushed.
export const shown = (q, n) => min(1.2, q.b[n] * 0.85 + 0.3 * q.brown);
// Where a good hand goes now: through the nearest soft one and on to the wall behind it. Nothing: none of them is soft yet.
export function next(q, from) {
  const p = from || (q.spoon ? [q.spoon.x, q.spoon.z] : [0, 0]), list = left(q).filter((c) => isSoft(c)).map((c) => [hypot(c.x - p[0], c.z - p[1]) - 26 * c.done - (c.press > 0 ? 60 : 0), c]).sort((a, b) => a[0] - b[0]); if (!list.length) return null;
  const c = list[0][1]; let dx = c.x - p[0], dz = c.z - p[1]; const d = hypot(dx, dz), r = hypot(c.x, c.z) || 1; if (d < 4) { dx = c.x; dz = c.z; }
  // Not straight across the whole pot: a little to the wall that is near.
  const l = hypot(dx, dz) || 1, ux = (dx / l) * 0.75 + (c.x / r) * 0.6, uz = (dz / l) * 0.75 + (c.z / r) * 0.6, u = hypot(ux, uz) || 1; return d > CUBE.spoon + c.r + 12 ? [c.x - (c.x / r) * 8, c.z - (c.z / r) * 8] : [c.x + (ux / u) * 70, c.z + (uz / u) * 70];
}

// ---------- how well he has done it ----------
const fault = (v, [a, b], soft) => (v <= a * (soft ? 2 : 1) ? 0 : v <= b * (soft ? 1.6 : 1) ? 0.5 : 1);
export const faults = (q) => ({ lost: fault(q.lost / q.cubes.length, LOST, q.soft) });
// The more of them have fallen apart the worse it is.
export const worth = (q) => { const { lost } = faults(q); return !lost ? 1 : lost < 1 || q.soft ? 0 : -clamp((1.3 * q.lost) / q.cubes.length, 0.3, 1); };
