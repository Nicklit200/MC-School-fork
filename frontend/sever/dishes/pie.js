// The rules of the apple pie, without a picture. First the dough: a net of points lies on it and goes along with it. Where the pin rolls it gets thinner, and what lies before and behind the pin is
// pushed apart by as much; whenever he comes back over its near edge it is turned, and so it gets round. Then slices of apple, in one go along the rim. Then the oven: at the back it is hotter, so he
// turns it until it is golden all around. Lengths in millimetres, from the middle of the iron sheet it lies on, x to the right, z to him.
export const ready = true;
const { max, min, abs, hypot, sqrt, exp, sin, cos, floor, atan2, PI } = Math, clamp = (v, a = 0, b = 1) => max(a, min(b, v)), TAU = PI * 2, mix = (a, b, u) => a + (b - a) * u, wrap = (a) => a - TAU * Math.round(a / TAU);

// ---------- the dough ----------
// So many rings from its middle to its edge, the nearer to the edge the closer, and so many points in each of them.
export const RINGS = 30, ROUND = 84, N = (RINGS + 1) * ROUND, ring = (i) => 1 - (1 - i / RINGS) ** 1.5;
// The lump he begins with, the iron sheet below it, so far has the dough to go, and the pin: how thick and how long it is.
export const LUMP = { r: 69, high: 31 }, IRON = 168, GOAL = 157, PIN = { r: 24, long: 250 };
// press: this part of what is there goes aside when the pin comes over it once. least: thinner than this it never gets. wide: so far before and behind its middle the pin touches it. turn: so far it is
// turned after a stroke there and back, and so long that takes. quick: how fast the pin gets on at most, where it is empty and on the thick lump.
export const ROLL = { press: 0.255, least: 1.5, wide: 11, turn: 0.95, sec: 0.17, quick: [1900, 560] };
// Thinner than this the iron shines through it, and here it tears. HOLES: so much of it may be that thin: nothing at all, and a small mistake.
export const THIN = 2.5, TORN = 1.95, HOLES = [0.02, 0.1];

// soft: his first one ever. brief: this part of the time it takes a trained hand.
export function begin({ soft = false, brief = 1, dice = Math.random } = {}) {
  const net = () => new Float32Array(N), a = dice() * TAU, q = { soft, dice, pace: 1 / brief ** 0.6, t: 0, x: net(), z: net(), h: net(), vol: net(), area: net(), pin: { z: 112, v: 0, h: 0, on: false, load: 0, spun: 0, up: 0 }, low: 112, high: 112, far: 0, turning: 0, turns: 0, done: false, cover: 0, thin: 0, holes: 0, fan: null, oven: null };
  for (let i = 0, n = 0; i <= RINGS; i++) for (let j = 0; j < ROUND; j++, n++) { const w = (j / ROUND) * TAU, u = ring(i), r = LUMP.r * u * (1 + u * (0.035 * sin(w * 2 + a) + 0.028 * sin(w * 3 - a * 2) + 0.018 * sin(w * 7 + a * 3))); q.x[n] = sin(w) * r; q.z[n] = cos(w) * r; q.h[n] = LUMP.high * (1 - 0.45 * u ** 6) * (1 + 0.03 * sin(w * 4 + a * 5) * u); }
  spread(q); for (let n = 0; n < N; n++) q.vol[n] = q.area[n] * q.h[n];
  return q;
}
// How much of it belongs to every point: as large as a quarter of each square beside it.
function spread({ x, z, area }) {
  area.fill(0);
  for (let i = 0; i < RINGS; i++) for (let j = 0; j < ROUND; j++) { const a = i * ROUND + j, b = i * ROUND + ((j + 1) % ROUND), c = a + ROUND, d = b + ROUND, s = abs((x[d] - x[a]) * (z[c] - z[b]) - (z[d] - z[a]) * (x[c] - x[b])) / 8; area[a] += s; area[b] += s; area[c] += s; area[d] += s; }
}
const BINS = 26, HALF = 190, push = new Float32Array(BINS), even = new Float32Array(BINS);
// The pin rolls so far on, over whatever lies there.
function rolls(q, d) {
  const { x, z, h, area } = q, { wide, press, least } = ROLL, p = q.pin.z + d / 2, way = Math.sign(d), rate = (0.75 * press * q.pace * abs(d)) / wide; let under = 0, sum = 0; push.fill(0);
  for (let n = 0; n < N; n++) {
    const u = (z[n] - p) / wide; if (u <= -1 || u >= 1) continue;
    const w = 1 - u * u, gone = rate * w * max(0, h[n] - least), b = clamp(((x[n] + HALF) / (2 * HALF)) * BINS - 0.5, 0, BINS - 1.001), i = floor(b), f = b - i, s = ((0.86 * gone * area[n]) / h[n] / (2 * HALF)) * BINS;
    push[i] += s * (1 - f); push[i + 1] += s * f; under += w * h[n] * area[n]; sum += w * area[n];
  }
  q.pin.h = sum ? under / sum : 0; q.pin.load = clamp(q.pin.h / LUMP.high); if (!sum) return;
  // It is one sheet: what lies side by side goes along.
  for (let k = 0; k < 3; k++) { for (let i = 0; i < BINS; i++) even[i] = 0.5 * push[i] + 0.25 * (push[max(0, i - 1)] + push[min(BINS - 1, i + 1)]); push.set(even); }
  for (let n = 0; n < N; n++) {
    const b = clamp(((x[n] + HALF) / (2 * HALF)) * BINS - 0.5, 0, BINS - 1.001), i = floor(b), f = b - i, t = push[i] * (1 - f) + push[i + 1] * f, u = clamp((z[n] - p) / wide, -1, 1), s = (u * (3 - u * u)) / 2;
    // More of it goes the way he rolls than back.
    z[n] += t * (0.5 * s + 0.12 * way); if (abs(u) < 1) x[n] += x[n] * (1 - u * u) * rate * 0.16 * clamp((h[n] - least) / h[n]);
  }
  q.far += abs(d); settles(q);
}
// Its middle stays one point, what hangs over the iron falls off, and it is as thick as the room it has allows.
function settles(q) {
  const { x, z, h, vol, area } = q; let a = 0, b = 0, low = 0; for (let j = 0; j < ROUND; j++) { a += x[j]; b += z[j]; } for (let j = 0; j < ROUND; j++) { x[j] = a / ROUND; z[j] = b / ROUND; }
  for (let n = ROUND; n < N; n++) { const r = hypot(x[n], z[n]), most = IRON - 4 - 8 * (1 - ring(floor(n / ROUND))); if (r > most) { x[n] *= most / r; z[n] *= most / r; } }
  spread(q);
  for (let n = 0; n < N; n++) { const s = max(0.3, area[n]), r = hypot(x[n], z[n]); vol[n] = min(vol[n], s * mix(LUMP.high * 1.04, 7.5, clamp((r - GOAL + 14) / 12))); h[n] += (vol[n] / s - h[n]) * 0.75; }
  for (let j = 0; j < ROUND; j++) low += h[j]; for (let j = 0; j < ROUND; j++) h[j] = low / ROUND;
}
function turned({ x, z }, a) { const c = cos(a), s = sin(a); for (let n = 0; n < N; n++) { const u = x[n]; x[n] = u * c + z[n] * s; z[n] = z[n] * c - u * s; } }
// How far its edge is from the middle, where j points to, and all around.
export const edge = (q, j) => { const n = RINGS * ROUND + (((j % ROUND) + ROUND) % ROUND); return hypot(q.x[n], q.z[n]); };
export const wide = (q) => { let s = 0; for (let j = 0; j < ROUND; j++) s += edge(q, j); return s / ROUND; };
// to: how far down his thumb wants to have the pin, or nothing when he has let go. Returns what has happened.
export function roll(q, dt, to = null) {
  const on = [], p = q.pin, was = p.v; q.t += dt; if (q.done) return on;
  const r = wide(q);
  if (q.turning > 0) { const d = min(q.turning, (ROLL.turn * dt * q.pace) / ROLL.sec); q.turning -= d; turned(q, d); if (q.turning <= 1e-4) { q.turning = 0; q.low = q.high = p.z; q.far = 0; on.push("lies"); } }
  if (to !== null) {
    if (!p.on) { p.on = true; on.push("takes"); }
    const goal = clamp(to, -GOAL - 24, GOAL + 26), top = mix(...ROLL.quick, p.load) * q.pace * dt, d = clamp((goal - p.z) * (1 - exp(-dt * 24)), -top, top), had = p.load; p.v = d / max(dt, 1e-3);
    if (q.turning > 0) { p.z += d; p.h = p.load = 0; } else for (let n = Math.ceil(abs(d) / 7), s = d / max(1, n); n > 0; n--) { rolls(q, s); p.z += s; }
    if (!had && p.load && q.turning <= 0) on.push("meets"); p.spun += d / PIN.r; q.low = min(q.low, p.z); q.high = max(q.high, p.z);
  } else { p.v *= exp(-dt * 12); if (p.on) { p.on = false; on.push("lets"); } }
  // He has been at its far end and is back at its near one: it is turned. So it is when he goes up again after some short strokes, and when he lets go.
  if (q.turning <= 0 && ((q.low < -r * 0.5 && p.z > r * 0.62 && p.v > -40) || (was > 0 && p.v < 0 && q.far > r * 1.7) || (to === null && q.far > r * 1.1))) { q.turning = ROLL.turn; q.turns++; on.push("turns"); }
  let c = 0, thin = 0, torn = 0, all = 0; for (let j = 0; j < ROUND; j++) c += edge(q, j) > GOAL - 7; q.cover = c / ROUND;
  for (let n = 0; n < N; n++) { all += q.area[n]; if (q.h[n] < THIN) thin += q.area[n]; if (q.h[n] < TORN) torn += q.area[n]; } q.thin = thin / all; q.holes = torn / all;
  if (q.cover > 0.94) { q.done = true; on.push("done"); }
  return on;
}
// The last bit it does by itself: round as the iron, and its middle comes to lie in the middle of it, or the pieces would have no point. u: how far that is, from 0 to 1, told once and again.
export function rounds(q, u) { const { x, z } = q; q.was ??= { x: x.slice(), z: z.slice(), f: Float32Array.from({ length: ROUND }, (_, j) => GOAL / edge(q, j)) }; const { x: x0, z: z0, f } = q.was; for (let i = 0, n = 0; i <= RINGS; i++) for (let j = 0; j < ROUND; j++, n++) { const v = ring(i) ** 2, k = 1 + (f[j] - 1) * u * v, w = (1 - v) * u; x[n] = x0[n] * k - x0[0] * w; z[n] = z0[n] * k - z0[0] * w; } settles(q); }

// ---------- the fan ----------
// Slices of apple: so many in the outer ring, in the inner one and in the middle, and so far from the middle they lie. FOLD: there the rim of the dough curls over.
export const FAN = { outer: 22, inner: 14, rose: 9, far: [85, 49, 13] }, FOLD = 121;
// at: the angle under his thumb, as atan2(x, z) tells it, or nothing. a0: there he has begun, way: and so he goes around, done: so far he is, from 0 to a whole turn.
export const fans = (q) => (q.fan = { a0: null, way: 0, done: 0, laid: 0, ready: false });
export function lays(q, dt, at = null) {
  const on = [], f = q.fan; if (f.ready || at === null) return on;
  if (f.a0 === null) { f.a0 = at; f.laid = 1; on.push("lays"); return on; }
  // The way he goes around is the way he begins.
  if (!f.way) { const d = wrap(at - f.a0); if (abs(d) < 0.16) return on; f.way = Math.sign(d); }
  // It follows his thumb as long as that is ahead, as fast as slices can fall; what lies behind him lies.
  const here = f.a0 + f.way * f.done, ahead = ((((at - here) * f.way) % TAU) + TAU) % TAU; if (ahead > PI * 1.1 && f.done < TAU - 1.2) return on;
  f.done = min(TAU, f.done + min(ahead > PI * 1.1 ? 0.3 : ahead + 0.03, dt * 9 * q.pace));
  for (const step = TAU / FAN.outer; f.laid < FAN.outer && f.done >= f.laid * step - 1e-3; f.laid++) on.push("lays");
  if (f.done > TAU - 0.24) { f.done = TAU; f.laid = FAN.outer; f.ready = true; on.push("round"); }
  return on;
}

// ---------- the oven ----------
// So many parts has its rim, each of them browns for itself. warm: so long nothing happens yet. here, more, near: how fast it browns everywhere, how much faster at the back, and how far around that goes.
export const PARTS = 36, BAKE = { warm: 0.7, here: 0.1, more: 0.52, near: 0.78, stops: 6.5 };
// From here on a part is golden, from here on it is dark, and here it is coal. PALE, DARK: so much of the rim may be too pale or too dark: nothing at all, and a small mistake.
export const GOLDEN = 0.78, BURNT = 1.62, COAL = 2.7, PALE = [0.06, 0.3], DARK = [0.06, 0.3];
export const bakes = (q) => (q.oven = { b: new Float32Array(PARTS), a: 0, v: 0, t: 0, rise: 0, golden: 0, dark: 0, all: false, on: true });
// How hot it is there: a: away from the back.
export const heat = (a) => BAKE.here + BAKE.more * exp(-(wrap(a) ** 2) / (2 * BAKE.near ** 2));
// turn: so far he has turned it since the last picture, or nothing when he has let go of it: then it runs out.
export function bake(q, dt, turn = null) {
  const on = [], o = q.oven; o.t += dt;
  if (turn !== null) { o.a += turn; o.v += (turn / max(dt, 1e-3) - o.v) * (1 - exp(-dt * 18)); } else { o.v *= exp(-dt * BAKE.stops); o.a += o.v * dt; }
  o.rise = min(1, o.rise + (dt * q.pace) / 2.6); if (!o.on) return on;
  const hot = dt * q.pace ** 0.55 * clamp((o.t * q.pace - BAKE.warm) / 0.5); let gold = 0, dark = 0;
  for (let i = 0; i < PARTS; i++) { o.b[i] = min(COAL, o.b[i] + hot * heat((i / PARTS) * TAU + o.a)); gold += o.b[i] >= GOLDEN; dark += o.b[i] > BURNT; }
  o.golden = gold / PARTS; if (!o.dark && dark) on.push("smokes"); o.dark = dark / PARTS;
  if (!o.all && o.golden > 1 - PALE[0]) { o.all = true; on.push("golden"); }
  return on;
}
// Where it is too pale still, and where it is the brownest: a good hand turns the pale side to the back.
export const palest = (q) => { const { b } = q.oven; let x = 0, z = 0; for (let i = 0; i < PARTS; i++) { const w = (i / PARTS) * TAU, v = 1 / (0.25 + b[i]); x += sin(w) * v; z += cos(w) * v; } return atan2(x, z); };
// It comes out as soon as it is golden all around, or when it begins to smoke and he wants to save what there is. Before that he only tugs at it.
export const lets = (q) => q.oven.all || q.oven.dark > 0.03;
// Nobody can leave it there until nothing of it is left.
export const gone = (q) => q.oven.dark > 0.82;

// ---------- how well he has done it ----------
// 0: right, a half: a small mistake, 1: spoilt.
const fault = (v, [a, b], soft) => (v <= a * (soft ? 1.6 : 1) ? 0 : v <= b * (soft ? 1.6 : 1) ? 0.5 : 1);
export const faults = (q) => ({ holes: fault(q.holes, HOLES, q.soft), pale: q.oven ? fault(1 - q.oven.golden, PALE, q.soft) : 1, dark: q.oven ? fault(q.oven.dark, DARK, q.soft) : 0 });
// As yieldOf() in labor.js wants to know it. The first one costs nothing.
export const worth = (q) => { const { holes, pale, dark } = faults(q), bad = holes + pale + dark; return !bad ? 1 : bad < 1 || q.soft ? 0 : -min(1, bad * 0.6); };
