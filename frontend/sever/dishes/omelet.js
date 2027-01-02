// The rules of eggs with potatoes, without a picture. His pan is a net of little squares, and every one of them knows how high its ground is (the iron, a slice of potato, the wall), how much white
// has set on it, how much still runs over that, and how brown it is from below. What runs goes where he tilts the pan and sets from below: what is thin at once, what is thick slowly, and
// by then the thin edge is dark. So he lets it run around. Lengths in millimetres, from the middle of the pan, x to the right, z to him.
export const ready = true;
const { max, min, abs, hypot, sqrt, exp, sin, cos } = Math, clamp = (v, a = 0, b = 1) => max(a, min(b, v)), TAU = Math.PI * 2;

// ---------- the pan ----------
// So many squares side by side, and how large one is. FLOOR: so far its bottom goes, from there the wall rises. YOLK: how large a yolk is.
export const N = 58, CELL = 5.35, FLOOR = 145, YOLK = 24, HALF = (N * CELL) / 2;
const at = (i) => (i + 0.5) * CELL - HALF;
// Where the three eggs fall, and the slices between them: [x, z, how large, how it lies]. THICK: of a slice.
export const SPOTS = [[8, 62], [-62, -24], [52, -40]], THICK = 9;
export function slices(dice = Math.random) {
  const list = [];
  for (let i = 0; i < 900 && list.length < 10; i++) {
    const a = dice() * TAU, r = sqrt(dice()) * 118, x = cos(a) * r, z = sin(a) * r, s = 24 + dice() * 6.5;
    if (r + s > FLOOR - 1 || SPOTS.some(([u, v]) => hypot(u - x, v - z) < s + 15) || list.some(([u, v, w]) => hypot(u - x, v - z) < (s + w) * (i < 500 ? 1.02 : 0.86))) continue;
    list.push([x, z, s, dice() * TAU]);
  }
  return list;
}

// ---------- the numbers ----------
// white: so much of it is in one egg, falls: so long until all of it is in the pan. set: how fast it sets: [square millimetres a second, and so much is set at once]. brown: how fast, edge: so
// much faster where nothing lies beside it. wet: so much has to run over a square that it stays white from below.
export const EGG = { white: 46000, falls: 0.34, set: [1.3, 0.6], brown: 0.118, edge: 1.75, wet: 0.35 };
// slope: so steep he can tilt the pan, still: so steep it may lie without running. flow: how fast.
const RUN = { slope: 0.37, still: 0.065, flow: 0.19, step: 1 / 120 };
// golden: from here on an edge is golden, dark: from here on it is burnt, coal: here he takes it off himself.
export const GOLDEN = 0.6, DARK = 1.62, COAL = 2.6;
// So much of the white may still run, and so much of the edge may be dark: nothing at all, and a small mistake.
export const RAW = [0.05, 0.16], BURNT = [0.07, 0.24];

// soft: his first one ever. brief: this part of the time it takes a trained hand.
export function begin({ soft = false, brief = 1, dice = Math.random } = {}) {
  const q = { soft, pace: 1 / brief ** 0.6, t: 0, tx: 0, tz: 0, g: new Float32Array(N * N), f: new Float32Array(N * N), w: new Float32Array(N * N), b: new Float32Array(N * N), inside: new Uint8Array(N * N), heat: new Float32Array(N * N), rough: new Float32Array(N * N), deep: new Float32Array(N * N), slices: slices(dice), yolks: [], pours: [], rest: 0, loose: false, slip: { x: 0, z: 0, vx: 0, vz: 0 }, raw: 1, burnt: 0, laid: 0, on: true }, p = dice() * 9;
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const n = j * N + i, x = at(i), z = at(j), r = hypot(x, z);
    q.inside[n] = r < FLOOR + 14 ? 1 : 0;
    q.g[n] = r > FLOOR - 3 ? ((r - FLOOR + 3) ** 2) * 0.1 : 0;
    for (const [u, v, s] of q.slices) { const d = s - hypot(u - x, v - z); if (d > 0) q.g[n] = max(q.g[n], THICK * min(1, d / 3)); }
    // No iron is equally hot everywhere.
    q.rough[n] = 0.45 + 1.1 * (0.5 + 0.5 * sin(x * 0.13 + p * 3) * sin(z * 0.117 + p)) * (0.7 + 0.6 * dice());
    q.heat[n] = (1 + 0.14 * sin(x * 0.041 + p) * sin(z * 0.047 - p * 1.7)) * (r > FLOOR - 4 ? 0.8 : 1);
    // Off a slice of potato it runs down again, and nothing sets up there.
    if (r < FLOOR - 3 && q.g[n] > THICK * 0.5) { q.rough[n] = 0.1; q.heat[n] *= 0.3; }
  }
  return q;
}
// An egg has come out of its shell, over this place.
export function crack(q, [x, z]) { q.pours.push({ x, z, t: 0 }); q.yolks.push({ x, z, vx: 0, vz: 0, fell: 0, age: 0, stuck: 0 }); return q; }
// How much of it runs at a place, and how much lies there at all.
const near = (q, x, z) => clamp(Math.floor((z + HALF) / CELL), 0, N - 1) * N + clamp(Math.floor((x + HALF) / CELL), 0, N - 1);

// ---------- what goes on in the pan ----------
// tx, tz: how far he tilts it, each from -1 to 1. Off the fire nothing sets any more.
export function fry(q, dt, [tx, tz] = [0, 0]) {
  const { g, f, w, b, inside, heat, rough } = q, hot = dt * q.pace * (q.on ? 1 : 0.1);
  q.t += dt; q.tx = tx; q.tz = tz;
  for (const p of q.pours) {
    // It falls as a lump, and the lump gives way.
    const d = min(dt, EGG.falls - p.t); p.t += dt; if (d <= 0) continue;
    const s = 17 + 9 * (p.t / EGG.falls), list = []; let sum = 0;
    for (let n = 0; n < N * N; n++) if (inside[n]) { const e = ((at(n % N) - p.x) ** 2 + (at(Math.floor(n / N)) - p.z) ** 2) / (2 * s * s); if (e < 6) { const v = exp(-e); list.push(n, v); sum += v; } }
    for (let i = 0; i < list.length; i += 2) w[list[i]] += (EGG.white * (d / EGG.falls) * list[i + 1]) / sum / (CELL * CELL);
  }
  q.pours = q.pours.filter((p) => p.t < EGG.falls);
  if (!q.yolks.length) return q;
  // ---------- it runs ----------
  const { slope, still, flow, step } = RUN, sx = slope * tx * CELL, sz = slope * tz * CELL, yields = still * CELL;
  for (q.rest += min(dt, 0.1) * q.pace ** 0.8; q.rest >= step; q.rest -= step) {
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const n = j * N + i; if (!inside[n]) continue;
      const h = g[n] + f[n] + w[n];
      for (let k = 0; k < 2; k++) {
        const m = k ? n + N : n + 1; if ((k ? j : i) === N - 1 || !inside[m] || w[n] + w[m] < 0.04) continue;
        const d = h - (g[m] + f[m] + w[m]) + (k ? sz : sx), a = abs(d) - yields * rough[n]; if (a <= 0) continue;
        const up = d > 0 ? n : m, run = w[up]; if (run < 0.03) continue;
        const v = min(run * 0.23, flow * a * min(1.3, (run / 2) ** 1.5));
        w[up] -= v; w[d > 0 ? m : n] += v;
      }
    }
  }
  // ---------- it sets, and it browns ----------
  const [K, F0] = EGG.set; let runs = 0, all = 0, rim = 0, dark = 0, crust = 0, squares = 0;
  for (let j = 1; j < N - 1; j++) for (let i = 1; i < N - 1; i++) {
    const n = j * N + i; if (!inside[n]) continue;
    const wet = w[n], lies = f[n];
    if (wet > 0) { const d = min(wet, (K * heat[n] * hot) / (lies + F0) + (wet < 0.3 && lies > 0.2 ? hot * 0.5 : 0)); w[n] -= d; f[n] += d; }
    const h = f[n] + w[n]; if (h < 0.3) continue;
    squares++; runs += w[n]; all += h;
    const open = (f[n - 1] + w[n - 1] < 0.3) + (f[n + 1] + w[n + 1] < 0.3) + (f[n - N] + w[n - N] < 0.3) + (f[n + N] + w[n + N] < 0.3);
    if (f[n] > 0.15) b[n] = min(COAL, b[n] + (hot * EGG.brown * heat[n] * (open ? EGG.edge : 1) * (w[n] > EGG.wet ? 0.18 : 1)) / (1 + f[n] * 0.2));
    crust += b[n];
    if (open) { rim++; if (b[n] > DARK) dark++; }
  }
  q.raw = all ? runs / all : 1; q.burnt = rim ? dark / rim : 0; q.laid = squares; q.crust = squares ? crust / squares : 0;
  // ---------- the yolks ----------
  // They ride on what runs, push each other aside, and stay where the white has set around them.
  for (const y of q.yolks) {
    y.fell = min(1, y.fell + dt / 0.12); y.age += dt;
    const n = near(q, y.x, y.z), runs2 = clamp(w[n] / 2.4) * clamp(1.5 - f[n] / 3.2); y.stuck = max(y.stuck, clamp((f[n] - 1.2) / 2.4) * (1 - clamp(w[n] / 2)));
    const e = 1 - exp(-dt * 7), k = 95 * runs2 * (1 - y.stuck); y.vx += (tx * k - y.vx) * e; y.vz += (tz * k - y.vz) * e;
    y.x += y.vx * dt; y.z += y.vz * dt;
    for (const v of q.yolks) if (v !== y) { const dx = y.x - v.x, dz = y.z - v.z, d = hypot(dx, dz) || 1, o = YOLK * 1.9 - d; if (o > 0) { const s = 0.5 * o * (1 - y.stuck); y.x += (dx / d) * s; y.z += (dz / d) * s; } }
    for (const [u, v, s] of q.slices) { const dx = y.x - u, dz = y.z - v, d = hypot(dx, dz) || 1, o = s + YOLK * 0.5 - d; if (o > 0) { y.x += (dx / d) * o * 0.4; y.z += (dz / d) * o * 0.4; } }
    const r = hypot(y.x, y.z), o = r - (FLOOR - YOLK); if (o > 0) { y.x -= (y.x / r) * o; y.z -= (y.z / r) * o; }
  }
  // ---------- it comes off the iron ----------
  // As soon as nearly nothing runs any more and it has a skin below it slides to and fro as one piece: that is how he knows it.
  if (!q.loose && q.yolks.length >= SPOTS.length && !q.pours.length && q.raw < 0.07 && q.crust > 0.24) q.loose = true;
  const s = q.slip;
  if (q.loose) { s.vx += (tx * 900 - s.vx * 5 - s.x * 26) * dt; s.vz += (tz * 900 - s.vz * 5 - s.z * 26) * dt; s.x += s.vx * dt; s.z += s.vz * dt; const r = hypot(s.x, s.z); if (r > SLIP) { s.x *= SLIP / r; s.z *= SLIP / r; s.vx *= 0.4; s.vz *= 0.4; } }
  return q;
}
export const SLIP = 15;
// Nobody can leave it there until the iron has eaten it.
export const gone = (q) => q.burnt > 0.66 && (q.raw < 0.2 || q.burnt > 0.9);

// ---------- how well he has done it ----------
// 0: right, a half: a small mistake, 1: spoilt.
const fault = (v, [a, b], soft) => (v <= a * (soft ? 2 : 1) ? 0 : v <= b * (soft ? 1.6 : 1) ? 0.5 : 1);
export const faults = (q) => ({ raw: fault(q.raw, RAW, q.soft), burnt: fault(q.burnt, BURNT, q.soft) });
// As yieldOf() in labor.js wants to know it. The first one costs nothing.
export const worth = (q) => { const { raw, burnt } = faults(q), bad = raw + burnt; return !bad ? 1 : bad < 1 || q.soft ? 0 : -min(1, bad * 0.7); };

// ---------- his thumb ----------
// A flick down, and the egg meets the rim: so far within so short a time. Then it is pulled open: so far aside. All of it in points of the glass.
export const KNOCK = 26, WITHIN = 0.16, OPEN = 84;
// The pan goes with his thumb: TILT points away from where he holds it, it stands as steep as it can. Whoever goes on takes that place along, so he may run round and round wherever his thumb lies.
// OUT: a straight pull to himself as long as this, and what slides is out of the pan. STRAY: so far beside, as a part of it, and it was a turn and no pull.
export const TILT = 54, OUT = 92, STRAY = 0.34;
export const grip = () => ({ held: false, x: 0, y: 0, lean: [0, 0], top: 0, side: 0, far: 0, pull: 0 });
export function hold(h, thumb) {
  if (!thumb.down) { h.held = false; h.lean = [0, 0]; h.pull = 0; return h; }
  if (thumb.hit || !h.held) Object.assign(h, { held: true, x: thumb.x, y: thumb.y, top: thumb.y, low: thumb.y, side: thumb.x, far: 0, pull: 0 });
  const dx = thumb.x - h.x, dy = thumb.y - h.y, l = hypot(dx, dy);
  if (l > TILT) { h.x = thumb.x - (dx / l) * TILT; h.y = thumb.y - (dy / l) * TILT; }
  h.lean = [(thumb.x - h.x) / TILT, (thumb.y - h.y) / TILT];
  // A pull begins where his thumb last stood highest.
  h.low = max(h.low, thumb.y);
  if (thumb.y < h.top || h.low - thumb.y > 10) Object.assign(h, { top: thumb.y, low: thumb.y, side: thumb.x, far: 0 });
  h.far = max(h.far, abs(thumb.x - h.side)); h.pull = thumb.y - h.top;
  return h;
}
export const pulls = (q, h) => q.loose && q.raw <= RAW[0] * 1.2 && h.pull >= OUT && h.far <= h.pull * STRAY;
