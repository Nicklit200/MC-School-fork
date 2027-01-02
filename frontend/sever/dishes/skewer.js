// The rules of meat with berries, without a picture. Nine pieces lie in the hot pan, each browns on the side it lies on. A flick of the pan throws them up, they turn in the air and come down on the
// palest side they have left. Once all of them are brown berries roll in between them, he crushes them, and their juice boils down to a sauce. In that he tosses the meat once more. Lengths in
// millimetres, from the middle of the pan, x to the right, z to him.
export const ready = true;
const { max, min, abs, hypot, sqrt, exp, sin, cos, floor, round } = Math, clamp = (v, a = 0, b = 1) => max(a, min(b, v)), TAU = Math.PI * 2;

// ---------- the pan ----------
// FLOOR: so far its bottom goes. HALF: half as long, as high and as wide as a piece is. ROOM: so far apart two of them lie at least.
export const FLOOR = 141, MANY = 9, HALF = [22, 17.5, 20], ROOM = 48;
// The sauce is a net of squares: so many side by side, and how large one is.
export const N = 46, CELL = 6.44, EDGE = (N * CELL) / 2;
const at = (i) => (i + 0.5) * CELL - EDGE;

// ---------- the numbers ----------
// sec: so long a side needs until it is 1, and for the second, third and fourth one it takes this part of it: everything is hot by then. slow: past gold it goes on so much slower.
export const SEAR = { sec: 2, next: [1, 0.84, 0.72, 0.64], slow: 0.6 };
// From here on a side is golden, here a good hand throws them, from here on it is burnt, and here it is coal. PATIENCE: if he lets them lie like that for so long he takes them off himself.
export const GOLD = 0.7, RIPE = 0.96, DARK = 1.5, COAL = 2.2, PATIENCE = 9;
// SOFT, GOOD: a flick of so many points a second: below it they only hop, from there on all of them turn. high: how high they fly then, in metres, last: how long.
export const FLICK = 30, WITHIN = 0.13, SOFT = 300, GOOD = 620, FAST = 2000, FLY = { high: [0.085, 0.19], last: [0.42, 0.62] };
// many: so many berries, juice: so much is in one of them. press: so far around the middle of the spoon nothing stays whole. bursts: after so long the heat does it.
export const BERRY = { many: 12, r: 9.4, juice: 9800, press: 31, bursts: 7 };
// thick: so long the juice boils until it is a sauce, left: so much of it is left then. waits: so long it stays good, and so long after that until it is black.
export const SAUCE = { thick: 1.7, left: 0.62, waits: 3.2, black: 3.4 };
// So many sides of all may be black, and so far may the sauce be burnt: nothing at all, and a small mistake.
export const BLACK = [0.05, 0.2], BITTER = [0.12, 0.5];

// What goes into the pan slides down a board at his left: LIP: its edge, over the rim of the pan, and how steep it stands then. They lie there in rows: [so far from the edge, to him].
export const LIP = { x: -152, high: 62, steep: 0.42, slide: 0.24, fall: 0.17 };
const waits = (i, room) => [34 + room * floor(i / 3) + (i % 3) * 5, ((i % 3) - 1) * room * 1.02];
export function tip(q) { q.meat.forEach((p, i) => { const [far, z] = waits(i, 50); p.air = { t: -0.3 - i * 0.045, last: LIP.slide + LIP.fall, high: 0, far, z0: z, x0: LIP.x, x: p.x, z: p.z, next: p.down, roll: 0, spin: 0, in: true }; q.flying++; }); }

// n places in the pan, none too near to another one.
export function places(n, dice = Math.random, far = FLOOR - 25, room = ROOM) {
  const a0 = dice() * TAU, list = Array.from({ length: n }, (_, i) => { const r = sqrt((i + 0.45) / n) * far, a = a0 + i * 2.39996; return [cos(a) * r + (dice() - 0.5) * 16, sin(a) * r + (dice() - 0.5) * 16]; });
  for (let k = 0; k < 40; k++) spread(list, room, far);
  return list;
}
// Whatever is too near to its neighbour moves aside, and nothing climbs the wall.
function spread(list, room, far, pull = 0.5) {
  for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) { const p = list[i], v = list[j], dx = v[0] - p[0], dz = v[1] - p[1], d = hypot(dx, dz) || 1, o = (room - d) * pull; if (o > 0) { p[0] -= (dx / d) * o; p[1] -= (dz / d) * o; v[0] += (dx / d) * o; v[1] += (dz / d) * o; } }
  for (const p of list) { const r = hypot(p[0], p[1]); if (r > far) { p[0] *= far / r; p[1] *= far / r; } }
}

// soft: his first one ever. brief: this part of the time it takes a trained hand: he begins when one side is done already.
export function begin({ soft = false, brief = 1, dice = Math.random } = {}) {
  const spots = places(MANY, dice), early = brief < 0.62 ? 1 : 0;
  return {
    soft, dice, pace: 1 / brief ** 0.62, t: 0, phase: "meat", throws: 0, good: early, flying: 0, over: 0, black: 0, pale: 1, on: true, tx: 0, tz: 0,
    // sides: how brown each of four is: lower, upper, back and front, as they were at first. down: on which it lies, yaw: how it is turned.
    meat: spots.map(([x, z], i) => ({ i, x, z, vx: 0, vz: 0, sides: [0, early * (0.9 + 0.2 * dice()), 0, 0], down: 0, yaw: dice() * TAU, hot: 0.93 + 0.14 * dice(), coat: 0, air: null })),
    berries: [], s: new Float32Array(N * N), wall: new Uint8Array(N * N), solid: new Uint8Array(N * N), juice: 0, thick: 0, bitter: 0, spoon: null, rest: 0,
  };
}
export const heatAt = (x, z) => 1.1 - 0.24 * (hypot(x, z) / FLOOR) ** 2;
// How brown they are from below, all of them together: he sees it at their edges.
export const below = (q) => q.meat.reduce((a, p) => a + p.sides[p.down], 0) / q.meat.length;
export const done = (p, least = GOLD * 0.86) => p.sides.every((v) => v >= least);
// All of them have seen the iron from every side.
export const brown = (q) => q.meat.filter((p) => done(p, GOLD * (q.soft ? 0.7 : 0.86))).length >= q.meat.length - 1;

// ---------- he throws them ----------
// fast: how quick his flick was. Every one of them gets a flight of its own: air: { t, last, high, x0, z0, x, z: where it comes down, next: on which side, turn: how often and about which axis, yaw }.
export function toss(q, fast) {
  if (q.flying || !q.on) return false;
  const u = clamp((fast - SOFT) / (GOOD - SOFT)), more = clamp((fast - GOOD) / (FAST - GOOD)), real = u > 0.5, to = real ? places(q.meat.length, q.dice) : null, [h0, h1] = FLY.high, [l0, l1] = FLY.last; q.throws++;
  // The places are dealt out anew: each one goes to one that is not far.
  const free = to ? to.map((v) => v) : [];
  for (const p of q.meat) {
    const spot = real ? free.splice(free.map((v, k) => [hypot(v[0] - p.x, v[1] - p.z) + 90 * q.dice(), k]).sort((a, b) => a[0] - b[0])[0][1], 1)[0] : [p.x + (q.dice() - 0.5) * 14, p.z + (q.dice() - 0.5) * 14];
    const k = real ? 0.86 + 0.28 * q.dice() : 0.14 + 0.2 * u, pale = real ? palest(p, q.dice) : p.down;
    p.air = { t: real ? -0.05 * q.dice() : 0, high: (h0 + (h1 - h0) * more) * k, last: real ? (l0 + (l1 - l0) * more) * sqrt(k) : 0.2, x0: p.x, z0: p.z, x: spot[0], z: spot[1], next: pale, ...turnOf(p, pale, q.dice, more), spin: real ? (q.dice() - 0.5) * 1.7 : 0 };
    q.flying++;
  }
  return true;
}
// The side it has to come down on: the palest one, and of two that are alike the one on top.
const palest = (p, dice) => [0, 1, 2, 3].filter((k) => k !== p.down).map((k) => [p.sides[k] * (1 + 0.1 * dice()) + (k === (p.down ^ 1) ? -0.02 : 0), k]).sort((a, b) => a[0] - b[0])[0][1];
// Where a side looks when it lies on that one: [right, up, to him], before it is turned round its own axis.
const AXES = [[0, -1, 0], [0, 1, 0], [0, 0, -1], [0, 0, 1]], LAID = [[0, 0], [0, Math.PI], [0, -Math.PI / 2], [0, Math.PI / 2]];
// As it lies: how far it is turned about its long axis.
export const laid = (down) => LAID[down][1];
// From one side on to another it rolls about its long axis: so far, once more around if it flies high, and rather towards him than away.
function turnOf(p, next, dice, more) { let a = laid(next) - laid(p.down); const full = Math.PI * 2; a = ((a % full) + full) % full; if (next === p.down) a = 0; else { if (a < 2.4) a += full * (dice() < 0.35 + 0.5 * more ? 1 : 0); if (dice() < 0.3) a -= full; } return { roll: a }; }

// ---------- what goes on in the pan ----------
// tx, tz: how far he leans it. Returns what has happened: ["lands", piece], "brown", "thick", "gone".
export function fry(q, dt, [tx, tz] = [0, 0]) {
  const on = [], { meat } = q; q.t += dt; q.tx = tx; q.tz = tz;
  const wet = q.juice > 0;
  for (const p of meat) {
    const a = p.air;
    if (a) {
      a.t += dt; if (a.t < a.last) continue;
      p.air = null; q.flying--; Object.assign(p, { x: a.x, z: a.z, down: a.next, yaw: p.yaw + a.spin, vx: (a.x - a.x0) * 0.25, vz: (a.z - a.z0) * 0.25 }); if (wet) p.coat = 1; on.push(["lands", p, a.in]); continue;
    }
    if (q.on && !wet) { const v = p.sides[p.down], sec = SEAR.sec * SEAR.next[min(3, q.good)]; p.sides[p.down] = min(COAL, v + ((dt * heatAt(p.x, p.z) * p.hot) / sec) * (v < GOLD ? q.pace : v < RIPE ? 1 : SEAR.slow * (q.soft ? 0.65 : 1))); }
    // They glide a little when he shakes the pan.
    const e = 1 - exp(-dt * 9); p.vx += (tx * 95 - p.vx) * e; p.vz += (tz * 95 - p.vz) * e; p.x += p.vx * dt; p.z += p.vz * dt;
  }
  const lie = meat.filter((p) => !p.air), list = lie.map((p) => [p.x, p.z]); spread(list, ROOM, FLOOR - 24, 0.3); lie.forEach((p, i) => { [p.x, p.z] = list[i]; });
  q.black = meat.reduce((a, p) => a + p.sides.filter((v) => v > DARK).length, 0) / (meat.length * 4); q.pale = 1 - meat.filter((p) => done(p)).length / meat.length;
  if (on.length && !q.flying) { if (!on.some((e) => e[2])) q.good++; on.push(["down"]); }
  if (q.phase === "meat") { if (!q.flying && brown(q) && below(q) > GOLD * 0.86) { q.phase = "brown"; on.push(["brown"]); } else { q.over = below(q) >= DARK ? q.over + dt : 0; if (q.over > PATIENCE) { q.phase = "gone"; on.push(["gone"]); } } }
  if (q.berries.length) roll(q, dt, on);
  if (wet) boil(q, dt, on);
  return on;
}

// ---------- the berries ----------
// They roll down the same board and in between the pieces.
export function pour(q) {
  q.phase = "berries"; q.since = 0;
  q.berries = Array.from({ length: BERRY.many }, (_, i) => { const far = 24 + 21 * floor(i / 4) + 8 * q.dice(), z = ((i % 4) - 1.5) * 27 + 9 * (q.dice() - 0.5); return { i, far, z0: z, x: -104 + 30 * q.dice(), z: z + 10 * (q.dice() - 0.5), vx: 260 + 520 * q.dice(), vz: (q.dice() - 0.5) * 420, r: BERRY.r * (0.88 + 0.24 * q.dice()), t: -0.62 - 0.035 * ((i * 5) % 12), whole: true, flat: 0 }; });
}
// t: below 0 it is still in the air. whole: nobody has crushed it. What is left of it then is a skin that swims in its juice.
function roll(q, dt, on) {
  q.since += dt;
  for (const b of q.berries) {
    const was = b.t; b.t += dt; if (b.t < 0) continue; if (was < 0) on.push(["drops", b]);
    if (!b.whole) { b.flat = min(1, b.flat + dt * 9); continue; }
    const e = exp(-dt * 2.1); b.vx = (b.vx + q.tx * 420 * dt) * e; b.vz = (b.vz + q.tz * 420 * dt) * e; b.x += b.vx * dt; b.z += b.vz * dt;
    for (const p of q.meat) { if (p.air) continue; const dx = b.x - p.x, dz = b.z - p.z, d = hypot(dx, dz) || 1, o = ROOM * 0.47 + b.r - d; if (o > 0) { b.x += (dx / d) * o; b.z += (dz / d) * o; const k = (b.vx * dx + b.vz * dz) / d; if (k < 0) { b.vx -= (1.4 * k * dx) / d; b.vz -= (1.4 * k * dz) / d; } } }
    for (const v of q.berries) if (v !== b && v.whole && v.t >= 0) { const dx = b.x - v.x, dz = b.z - v.z, d = hypot(dx, dz) || 1, o = (b.r + v.r - d) * 0.5; if (o > 0) { b.x += (dx / d) * o; b.z += (dz / d) * o; v.x -= (dx / d) * o; v.z -= (dz / d) * o; } }
    const r = hypot(b.x, b.z), o = r - (FLOOR - b.r); if (o > 0) { b.x -= (b.x / r) * o; b.z -= (b.z / r) * o; const k = (b.vx * b.x + b.vz * b.z) / r; if (k > 0) { b.vx -= (1.5 * k * b.x) / r; b.vz -= (1.5 * k * b.z) / r; } }
    // Nobody has to wait for the last one: in the end the heat does it.
    if (b.t > BERRY.bursts + b.i * 0.25) burst(q, b, on);
  }
}
function burst(q, b, on) { if (!b.whole) return; b.whole = false; b.flat = 0; wets(q, b.x, b.z, BERRY.juice); q.juice += 1 / BERRY.many; on.push(["bursts", b]); }
// spot: where his spoon presses, or nothing. Whatever its way has touched is crushed, however quick it is.
export function press(q, spot, on = []) {
  const s = q.spoon; if (!spot) { q.spoon = null; return on; }
  const [x, z] = spot, [x0, z0] = s || spot, l2 = (x - x0) ** 2 + (z - z0) ** 2; q.spoon = [x, z];
  for (const b of q.berries) { if (!b.whole || b.t < 0.05) continue; const u = l2 ? clamp(((b.x - x0) * (x - x0) + (b.z - z0) * (z - z0)) / l2) : 1; if (hypot(b.x - x0 - (x - x0) * u, b.z - z0 - (z - z0) * u) < BERRY.press) burst(q, b, on); }
  // In the sauce it pushes a furrow.
  if (q.juice > 0) for (let j = max(0, floor((z - 26 + EDGE) / CELL)); j <= min(N - 1, floor((z + 26 + EDGE) / CELL)); j++) for (let i = max(0, floor((x - 26 + EDGE) / CELL)); i <= min(N - 1, floor((x + 26 + EDGE) / CELL)); i++) { const d = hypot(at(i) - x, at(j) - z), n = j * N + i; if (d > 24 || !q.s[n]) continue; const k = 0.25 * (1 - d / 24), m = clamp(round((at(j) + (z - z0) * 2 + EDGE) / CELL - 0.5), 0, N - 1) * N + clamp(round((at(i) + (x - x0) * 2 + EDGE) / CELL - 0.5), 0, N - 1); if (m === n || q.wall[m]) continue; const v = q.s[n] * k; q.s[n] -= v; q.s[m] += v; }
  return on;
}
export const whole = (q) => q.berries.filter((b) => b.whole);

// ---------- the sauce ----------
// So much juice comes out at a place, as a soft lump.
function wets(q, x, z, much) {
  const list = []; let sum = 0;
  for (let n = 0; n < N * N; n++) { const d = (at(n % N) - x) ** 2 + (at(floor(n / N)) - z) ** 2; if (d < 900 && hypot(at(n % N), at(floor(n / N))) < FLOOR) { const v = exp(-d / 220); list.push(n, v); sum += v; } }
  for (let i = 0; i < list.length; i += 2) q.s[list[i]] += (much * list[i + 1]) / sum / (CELL * CELL);
}
// It runs wherever it can, around the meat, and the longer it boils the thicker and the less it gets.
function boil(q, dt, on) {
  const { s, wall, solid, meat } = q;
  if (!q.lined) { q.lined = true; for (let n = 0; n < N * N; n++) wall[n] = hypot(at(n % N), at(floor(n / N))) > FLOOR + 3 ? 1 : 0; }
  solid.set(wall); for (const p of meat) { if (p.air) continue; for (let j = max(0, floor((p.z - 15 + EDGE) / CELL)); j <= min(N - 1, floor((p.z + 15 + EDGE) / CELL)); j++) for (let i = max(0, floor((p.x - 15 + EDGE) / CELL)); i <= min(N - 1, floor((p.x + 15 + EDGE) / CELL)); i++) if (hypot(at(i) - p.x, at(j) - p.z) < 15) solid[j * N + i] = 1; }
  const k = 0.25 * (1 - 0.66 * q.thick), sx = 0.3 * q.tx * CELL, sz = 0.3 * q.tz * CELL, still = 0.008 + 0.05 * q.thick;
  for (q.rest += min(dt, 0.1); q.rest >= 1 / 90; q.rest -= 1 / 90) for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const n = j * N + i; if (wall[n]) continue;
    for (let w = 0; w < 2; w++) {
      const m = w ? n + N : n + 1; if ((w ? j : i) === N - 1 || wall[m] || s[n] + s[m] < 0.02) continue;
      const d = s[n] - s[m] + (w ? sz : sx), up = d > 0 ? n : m, low = d > 0 ? m : n; if (solid[low] || abs(d) < still || s[up] < 0.02) continue;
      const v = min(s[up] * 0.22, k * (abs(d) - still) * min(1, s[up] / 0.9)); s[up] -= v; s[low] += v;
    }
  }
  const live = whole(q).length, much = clamp(q.juice * 1.25 - 0.1); if (q.phase === "berries" && !live && q.berries.every((b) => b.t > 0)) { q.phase = "sauce"; on.push(["sauce"]); }
  if (!q.on) return;
  const was = q.thick; q.thick = min(1, q.thick + (dt / SAUCE.thick) * q.pace ** 0.7 * much ** 2 * (live ? 0.45 : 1)); if (q.thick > was) { const f = 1 - ((q.thick - was) * (1 - SAUCE.left)) / (1 - was * (1 - SAUCE.left)); for (let n = 0; n < N * N; n++) s[n] *= f; }
  for (const p of meat) if (!p.air) p.coat = max(p.coat, 0.0);
  if (q.thick >= 1) { if (was < 1) { q.good2 = 0; on.push(["thick"]); } q.good2 += dt; if (q.good2 > SAUCE.waits * (q.soft ? 1.6 : 1)) q.bitter = min(1, q.bitter + dt / SAUCE.black); if (q.bitter >= 1 && q.phase !== "gone") { q.phase = "gone"; on.push(["gone"]); } }
}
// Now it is a sauce, and one toss in it is enough. A little before that it counts as well: nobody has to hit a moment.
export const clings = (q) => q.phase === "sauce" && q.thick > 0.9;

// ---------- how well he has done it ----------
const fault = (v, [a, b], soft) => (v <= a * (soft ? 2.4 : 1) ? 0 : v <= b * (soft ? 1.6 : 1) ? 0.5 : 1);
export const faults = (q) => ({ black: fault(q.black, BLACK, q.soft), bitter: fault(q.bitter, BITTER, q.soft), raw: q.pale > 0.5 ? 1 : 0 });
export const worth = (q) => { const { black, bitter, raw } = faults(q), bad = black + bitter + raw; return !bad ? 1 : bad < 1 || q.soft ? 0 : -min(1, bad * 0.55); };

// ---------- his thumb ----------
// It holds the pan: LEAN points aside or to him, and it leans as far as it goes. A flick up throws what is in it: how quick it was says how high.
export const LEAN = 70;
export const grip = () => ({ held: false, x: 0, y: 0, lean: [0, 0], way: [], t: 0, fast: 0, spent: false });
export function hold(h, dt, thumb) {
  h.t += dt; h.fast = 0;
  if (!thumb.down) { h.held = h.spent = false; h.lean = [0, 0]; h.way.length = 0; return h; }
  if (thumb.hit || !h.held) { Object.assign(h, { held: true, spent: false, x: thumb.x, y: thumb.y }); h.way = [[h.t, thumb.x, thumb.y]]; }
  const dx = thumb.x - h.x, dy = thumb.y - h.y, l = hypot(dx, dy); if (l > LEAN) { h.x = thumb.x - (dx / l) * LEAN; h.y = thumb.y - (dy / l) * LEAN; }
  h.lean = [(thumb.x - h.x) / LEAN, (thumb.y - h.y) / LEAN];
  h.way.push([h.t, thumb.x, thumb.y]); while (h.way.length > 2 && h.t - h.way[1][0] >= WITHIN) h.way.shift();
  const [t0, x0, y0] = h.way[0], up = y0 - thumb.y;
  // One flick is one throw: for the next one his thumb has to come down again, or to be lifted.
  if (h.spent) { if (up < -6) { h.spent = false; h.way = [[h.t, thumb.x, thumb.y]]; } return h; }
  if (up > FLICK && up > abs(thumb.x - x0) * 1.1) { h.fast = up / max(0.016, h.t - t0); h.spent = true; h.way = [[h.t, thumb.x, thumb.y]]; }
  return h;
}
void AXES;
