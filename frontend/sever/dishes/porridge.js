// The rules of the porridge, without a picture. His pot is a net of little squares, and every one of them knows which way it flows, how much corn is in it, how high it stands there and how long
// no spoon has come by. He goes round and round: water runs round with him and climbs the wall, over the rim if he is too quick; what gets thick only moves where he is, and where he has not been
// for a while it swells up, bursts and catches at the bottom. In the end a thread of honey runs on it. Lengths in millimetres, from the middle of the pot, x to the right, z to him.
export const ready = true;
const { max, min, hypot, sqrt, exp, sin, cos, floor, abs } = Math, clamp = (v, a = 0, b = 1) => max(a, min(b, v)), TAU = Math.PI * 2, mix = (a, b, u) => a + (b - a) * u;

// ---------- the pot ----------
// So many squares side by side, and how large one is. WIDE: half as wide as the porridge is, FREE: so far is it up to the rim. SPOON: so far around it everything goes along.
export const N = 48, SIZE = 296, CELL = SIZE / N, WIDE = 141, FREE = 30, SPOON = 31;
export const at = (i) => (i + 0.5) * CELL - SIZE / 2;
// What lies in the pot, once and for all: the squares, where they are, and which of their neighbours are in it as well.
const INSIDE = new Uint8Array(N * N), LIST = [], X = new Float32Array(N * N), Z = new Float32Array(N * N), R = new Float32Array(N * N);
for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const n = j * N + i; X[n] = at(i); Z[n] = at(j); R[n] = hypot(X[n], Z[n]); if (R[n] < WIDE) { INSIDE[n] = 1; LIST.push(n); } }
const IN = Int32Array.from(LIST), SIDES = [1, -1, N, -N], BESIDE = new Int32Array(N * N * 4);
for (const n of IN) SIDES.forEach((d, k) => (BESIDE[n * 4 + k] = INSIDE[n + d] ? n + d : n));
export { IN, INSIDE };

// ---------- the numbers ----------
// falls: so many seconds until all of the corn is in, as long as he stirs. boils: and so many more until it is thick. spot: there it falls in.
export const CORN = { falls: 2.9, boils: 6.6, spot: [-52, -44] };
// calm: so long it lies quiet where no spoon comes by, swells: so long a bubble swells there, in which he can still drive through it, most: so many of them at once, wide: how large they are. from: as thick
// as this it has to be. scorch: so much of the bottom has caught under one that has burst.
export const CATCH = { calm: 1.65, swells: 1.45, most: 4, wide: [23, 32], from: 0.22, reach: 33, scorch: 0.046 };
// So much of the bottom may have caught, so much may have gone over the rim, and so much of it may stay without honey: nothing at all, and a small mistake.
export const BURNT = [0.06, 0.24], SLOPPED = [0.12, 0.6], BARE = [0.46, 0.7];

// soft: his first one ever. brief: this part of the time it takes a trained hand.
export function begin({ soft = false, brief = 1, dice = Math.random } = {}) {
  const net = () => new Float32Array(N * N), a = dice() * TAU;
  const q = { soft, dice, pace: 1 / brief ** 0.6, t: 0, u: net(), v: net(), p: net(), d: net(), c: net(), h: net(), w: net(), s: net(), b: net(), f: net(), heat: net(), t1: net(), t2: net(), corn: 0, thick: 0, spin: 0, domes: [], next: 0, burnt: 0, slopped: 0, wave: 0, spoon: { x: 74, z: 36, vx: 0, vz: 0, in: false, fast: 0 }, ready: false, honey: null };
  // No fire is equally hot everywhere, and the wall is cooler than the middle.
  for (const n of IN) { q.heat[n] = (1 + 0.22 * sin(X[n] * 0.031 + a) * cos(Z[n] * 0.037 - a * 1.7)) * (1 - 0.45 * clamp((R[n] - 96) / 45)); q.s[n] = 0.5 * dice(); }
  return q;
}

// ---------- his spoon ----------
// It goes where he wants it, and the thicker it gets, the later. Past the wall there is no way.
export const heavy = (q) => mix(26, 8.5, q.thick ** 1.3);
export function follow(q, dt, [x, z]) {
  const s = q.spoon, r = hypot(x, z), rim = WIDE - 24, k = r > rim ? rim / r : 1, e = 1 - exp(-dt * heavy(q)), top = mix(2400, 1050, q.thick) * dt; let dx = (x * k - s.x) * e, dz = (z * k - s.z) * e; const l = hypot(dx, dz);
  if (l > top) { dx *= top / l; dz *= top / l; }
  return [s.x + dx, s.z + dz];
}

// ---------- how it flows ----------
// Something is carried along: every square asks where it was a moment ago. to: into this one.
const sample = (a, x, z) => { const i = clamp(x, 0, N - 1.001), j = clamp(z, 0, N - 1.001), i0 = floor(i), j0 = floor(j), f = i - i0, g = j - j0, n = j0 * N + i0; return (a[n] * (1 - f) + a[n + 1] * f) * (1 - g) + (a[n + N] * (1 - f) + a[n + N + 1] * f) * g; };
export function carried(q, dt, a, to) { const { u, v } = q, k = dt / CELL; for (const n of IN) to[n] = sample(a, (n % N) - u[n] * k, floor(n / N) - v[n] * k); for (const n of IN) a[n] = to[n]; }
// The same for a cloud that has to keep its edges: it is sent back again, and what is missing then was only blurred.
function drawn(q, dt, a, to, back) {
  const { u, v } = q, k = dt / CELL; for (const n of IN) to[n] = sample(a, (n % N) - u[n] * k, floor(n / N) - v[n] * k);
  for (const n of IN) back[n] = sample(to, (n % N) + u[n] * k, floor(n / N) + v[n] * k);
  for (const n of IN) back[n] = to[n] + 0.5 * (a[n] - back[n]);
  for (const n of IN) { const b = n * 4; a[n] = clamp(back[n], min(to[n], to[BESIDE[b]], to[BESIDE[b + 1]], to[BESIDE[b + 2]], to[BESIDE[b + 3]]), max(to[n], to[BESIDE[b]], to[BESIDE[b + 1]], to[BESIDE[b + 2]], to[BESIDE[b + 3]])); }
}
function flows(q, dt) {
  const { u, v, p, d, t1, t2, thick, spoon } = q, k = dt / CELL;
  // It carries itself along.
  for (const n of IN) { const x = (n % N) - u[n] * k, z = floor(n / N) - v[n] * k; t1[n] = sample(u, x, z); t2[n] = sample(v, x, z); }
  // The thicker, the sooner it stands still again; and it drags along what lies beside it.
  const stays = exp(-dt * mix(0.3, 11, thick ** 1.1)), drags = clamp(dt * mix(2, 16, thick), 0, 0.24);
  for (const n of IN) { const b = n * 4, a0 = BESIDE[b], a1 = BESIDE[b + 1], a2 = BESIDE[b + 2], a3 = BESIDE[b + 3], wall = 1 - dt * 6 * clamp((R[n] - WIDE + 9) / 9); u[n] = (t1[n] + (t1[a0] + t1[a1] + t1[a2] + t1[a3] - 4 * t1[n]) * drags) * stays * wall; v[n] = (t2[n] + (t2[a0] + t2[a1] + t2[a2] + t2[a3] - 4 * t2[n]) * drags) * stays * wall; }
  if (spoon.in) { const r2 = (SPOON * 0.95) ** 2, k2 = 1 - exp(-dt * 40); for (const n of IN) { const e = ((X[n] - spoon.x) ** 2 + (Z[n] - spoon.z) ** 2) / r2; if (e > 5) continue; const w = exp(-e) * k2; u[n] += (spoon.vx - u[n]) * w; v[n] += (spoon.vz - v[n]) * w; } }
  // Nothing vanishes and nothing comes from nowhere: what is pushed away has to go round.
  for (const n of IN) { const b = n * 4, r = BESIDE[b], l = BESIDE[b + 1], o = BESIDE[b + 2], m = BESIDE[b + 3]; d[n] = 0.5 * ((r === n ? 0 : u[r]) - (l === n ? 0 : u[l]) + (o === n ? 0 : v[o]) - (m === n ? 0 : v[m])); p[n] *= 0.9; }
  for (let i = 0; i < 9; i++) for (const n of IN) { const b = n * 4; p[n] += 1.55 * ((p[BESIDE[b]] + p[BESIDE[b + 1]] + p[BESIDE[b + 2]] + p[BESIDE[b + 3]] - d[n]) / 4 - p[n]); }
  let turn = 0, all = 0;
  for (const n of IN) { const b = n * 4; u[n] -= 0.5 * (p[BESIDE[b]] - p[BESIDE[b + 1]]); v[n] -= 0.5 * (p[BESIDE[b + 2]] - p[BESIDE[b + 3]]); turn += X[n] * v[n] - Z[n] * u[n]; all += R[n] * R[n]; }
  // How fast all of it goes round, in turns of one radian a second.
  q.spin = turn / all;
}

// ---------- how high it stands ----------
// Water swings and is level again, porridge keeps the road his spoon has drawn. What runs round climbs the wall and leaves a hollow in the middle, and before a quick spoon a wave stands up.
function stands(q, dt, on) {
  const { h, w, t1, t2, spoon, thick } = q, { vx, vz, fast } = spoon, calm = mix(2.6, 420, thick ** 2.2), runs = mix(340, 195, clamp(thick / 0.35)), c2 = runs ** 2 / (CELL * CELL), thin = (1 - thick) ** 2, bowl = (5.4 * q.spin * q.spin * thin) / 19620, rush = spoon.in ? (0.62 * fast * fast * thin) / 19620 : 0;
  for (const n of IN) t2[n] = bowl * (R[n] * R[n] - (WIDE * WIDE) / 2);
  if (rush > 0.3) for (const n of IN) { const dx = X[n] - spoon.x, dz = Z[n] - spoon.z, e = (dx * dx + dz * dz) / 1500; if (e < 5) t2[n] += rush * 1.65 * exp(-e) * ((dx * vx + dz * vz) / (fast * 39)); }
  if (spoon.in && fast > 20) {
    // His spoon drives it aside: what was before it lies beside its road now.
    const deep = mix(3, 27, thick ** 1.4) * clamp(fast / 260), ex = vx / fast, ez = vz / fast, r1 = 19, r2 = 46; let gone = 0, sum = 0;
    for (const n of IN) { const dx = X[n] - spoon.x, dz = Z[n] - spoon.z, l = hypot(dx, dz); if (l > r2) { t1[n] = 0; continue; } const low = -deep * (1 - (l / (r1 + 6)) ** 2); if (l < r1 + 6 && h[n] > low) { const v = (h[n] - low) * (1 - exp(-dt * 30)); h[n] -= v; gone += v; } const s = clamp((l - r1 + 4) / 8) * clamp((r2 - l) / 14), a = l ? (dx * ex + dz * ez) / l : 0; sum += t1[n] = s * max(0, 0.34 + 0.66 * a); }
    if (sum > 0) for (const n of IN) if (t1[n]) h[n] += (gone * t1[n]) / sum;
  }
  let over = 0, lost = 0, mean = 0;
  // A wave may not run farther than to the next square in one go.
  const goes = Math.ceil(dt * runs * 0.29), step = dt / goes, slack = 1 / (1 + step * calm);
  for (let go = 0; go < goes; go++) {
    for (const n of IN) { const b = n * 4, e = BESIDE[b], f = BESIDE[b + 1], g = BESIDE[b + 2], i = BESIDE[b + 3]; t1[n] = h[e] + h[f] + h[g] + h[i] - 4 * h[n] - (t2[e] + t2[f] + t2[g] + t2[i] - 4 * t2[n]); }
    for (const n of IN) {
      // What is thick does not flow any more where it is nearly level.
      const a = t1[n], firm = thick > 0.55 ? clamp(abs(a) / (5 * (thick - 0.55)) - 0.15) : 1; w[n] = (w[n] + step * c2 * a * firm) * slack; h[n] = clamp(h[n] + w[n] * step, -44, 60);
      // At the rim it runs over.
      if (R[n] > WIDE - 11 && h[n] > FREE) { const v = h[n] - FREE; h[n] -= v * 0.7; w[n] *= 0.3; lost += v; if (v > over) { over = v; q.edge = Math.atan2(Z[n], X[n]); } }
    }
  }
  // All of it together is as much as before.
  for (const n of IN) mean += h[n]; mean /= IN.length; q.wave = 0; for (const n of IN) { h[n] -= mean; if (R[n] > WIDE - 11) q.wave = max(q.wave, h[n]); }
  if (lost > 0) { q.slopped += min(lost * 0.0022, dt * 0.5) * (q.soft ? 0.6 : 1); q.slops = (q.slops || 0) - dt; if (q.slops <= 0) { q.slops = 0.22; on.push("slops"); } } else q.slops = 0;
}

// ---------- one picture ----------
// to: where he wants to have the spoon, or nothing when he has let go of it. Returns what has happened.
export function stir(q, dt, to = null) {
  const on = [], s = q.spoon, { c, f, b, thick } = q; q.t += dt;
  if (to) { const [x, z] = follow(q, dt, to), e = 1 - exp(-dt * 30); if (!s.in) { s.in = true; s.vx = s.vz = 0; on.push("in"); } s.vx += ((x - s.x) / max(dt, 1e-3) - s.vx) * e; s.vz += ((z - s.z) / max(dt, 1e-3) - s.vz) * e; s.x = x; s.z = z; } else { s.in = false; s.vx *= exp(-dt * 20); s.vz *= exp(-dt * 20); }
  s.fast = hypot(s.vx, s.vz); const busy = s.in ? clamp(s.fast / 230) : 0;
  flows(q, dt); stands(q, dt, on);
  // ---------- the corn ----------
  // His other hand lets it run as long as he stirs: a cloud of gold that is drawn out and turned in.
  q.falls = q.corn < 1 && busy > 0.25;
  if (q.falls) { const d = min(1 - q.corn, (dt * q.pace) / CORN.falls), [x, z] = CORN.spot; q.corn += d; const r2 = 2 * 17 ** 2, k = (d * IN.length * CELL * CELL) / (Math.PI * r2); for (const n of IN) { const e = ((X[n] - x) ** 2 + (Z[n] - z) ** 2) / r2; if (e < 6) c[n] += k * exp(-e); } if (q.corn >= 1) on.push("all"); }
  if (q.corn > 0 && thick < 0.5) drawn(q, dt, c, q.t1, q.t2);
  // It mixes the faster the more it is stirred.
  const even = clamp(dt * (0.06 + 0.3 * clamp(s.fast / 700) + 3.4 * thick * thick * 2)); let sum = 0, dirt = 0; for (const n of IN) { sum += c[n]; dirt += f[n]; } sum /= IN.length; dirt /= IN.length;
  for (const n of IN) c[n] += (sum - c[n]) * even + (sum > 0 ? c[n] * (q.corn / sum - 1) : 0);
  if (dirt > 0.0005) { carried(q, dt, f, q.t1); for (const n of IN) f[n] += (dirt - f[n]) * even * 0.5; }
  // ---------- it gets thick ----------
  q.thick = q.corn < 1 ? 0.24 * q.corn : min(1, q.thick + ((dt * q.pace) / CORN.boils) * 0.76 * (0.22 + 0.78 * busy));
  // ---------- it catches ----------
  const hot = clamp((thick - CATCH.from) / 0.12);
  for (const n of IN) {
    // Where his spoon goes, and where all of it runs, nothing lies still.
    const e = s.in ? ((X[n] - s.x) ** 2 + (Z[n] - s.z) ** 2) / CATCH.reach ** 2 : 9, fresh = (e < 4 ? 26 * exp(-e * e) * clamp(s.fast / 120) : 0) + clamp((hypot(q.u[n], q.v[n]) - 50) / 220) * 2.4 * (1 - thick * 0.6);
    q.s[n] = max(0, q.s[n] + dt * (q.heat[n] * hot - fresh * q.s[n]));
    // What has caught comes up in brown crumbs as soon as he scrapes over it; some of it a bubble that bursts has brought up already.
    if (b[n] > 0.02 && e < 1) { const v = min(b[n], dt * 2.2 * clamp(s.fast / 200)); b[n] -= v * 0.6; f[n] += v * 1.6; }
  }
  // ---------- what swells there ----------
  if (!q.ready && hot > 0 && (q.next -= dt) <= 0) {
    q.next = 0.14; let best = -1, top = CATCH.calm * (q.soft ? 1.25 : 1);
    if (q.domes.length < CATCH.most) for (let i = 0; i < 70; i++) { const n = IN[floor(q.dice() * IN.length)]; if (R[n] < 106 && q.s[n] > top && hypot(X[n] - s.x, Z[n] - s.z) > 52 && q.domes.every((o) => hypot(o.x - X[n], o.z - Z[n]) > 64)) { top = q.s[n]; best = n; } }
    if (best >= 0) { q.domes.push({ x: X[best], z: Z[best], r: mix(...CATCH.wide, q.dice()), u: 0, age: 0, seed: q.dice() }); on.push("swells"); }
  }
  for (const o of q.domes) {
    o.age += dt; if (o.u > 1) { o.gone = (o.gone || 0) + dt; continue; }
    const was = o.u; o.u += dt / (CATCH.swells * (q.soft ? 1.3 : 1));
    // He drives through it, and it sinks with a sigh.
    if (s.in && s.fast > 60 && hypot(o.x - s.x, o.z - s.z) < o.r * (0.45 + 0.45 * o.u) + 14) { o.w = o.u; o.u = 2; o.hit = true; on.push("sighs"); for (const n of IN) if (hypot(X[n] - o.x, Z[n] - o.z) < 44) q.s[n] *= 0.15; continue; }
    if (was <= 1 && o.u > 1) { o.u = 2; on.push("bursts"); q.burst = o; const r = o.r * 0.8 + 8; q.burnt += CATCH.scorch; for (const n of IN) { const l = hypot(X[n] - o.x, Z[n] - o.z); if (l < r) { const v = 1 - (l / r) ** 2; b[n] = min(1, b[n] + 0.75 * v); f[n] += 0.5 * v; } if (l < 48) q.s[n] *= 0.35; } }
  }
  q.domes = q.domes.filter((o) => !(o.gone > 0.7));
  // It is done: what still swells there only sinks. He has his spoon out of it by now, so nothing may go wrong any more.
  if (!q.ready && q.thick >= 1) { q.ready = true; on.push("ready"); for (const o of q.domes) if (o.u <= 1) { o.w = o.u; o.u = 2; o.hit = true; } }
  return on;
}
// So much brown there is in every bowl: what swims in it, and most of what still lies at the bottom, for the ladle goes down there.
export const brown = (q) => { let v = 0; for (const n of IN) v += q.f[n] + 1.6 * q.b[n]; return v / IN.length; };
// Nobody can leave it there until nothing of it is yellow any more.
export const gone = (q) => q.burnt > 0.9;
// Where a good hand has its spoon now: round and round, not far from the wall, and through whatever swells. a: how far round it is.
export function leads(q, a) { const o = q.domes.filter((v) => v.u < 1 && v.u > 0.12).sort((v, w) => w.u - v.u)[0]; return o ? [o.x, o.z] : [cos(a) * 92, sin(a) * 92]; }

// ---------- the honey ----------
// It lies on the porridge in his bowl, on a net of its own: how thick, in millimetres. What is thick runs until it is thin, and then it stays. SWEET: half as wide as the porridge is there.
export const M = 84, WIDTH = 246, GRAIN = WIDTH / M, SWEET = 113, HONEY = { pours: 3.5, much: 10500, drop: 3, runs: 1.5 };
export const on2 = (i) => (i + 0.5) * GRAIN - WIDTH / 2;
export const fill = (q) => (q.honey = { a: new Float32Array(M * M), b: new Float32Array(M * M), left: 1, lost: 0, bare: 1, rest: 0, count: 0 });
// It falls here, or nowhere. Returns how much is left of it. Honey is in no hurry, for a trained hand hardly more than for any other.
export function sweetens(q, dt, spot = null) {
  const o = q.honey, { a } = o;
  // It is one thread: between two pictures it does not fall in drops.
  if (spot && o.left > 0) {
    const d = min(o.left, (dt * q.pace ** 0.55) / HONEY.pours), [x1, z1] = spot, [x0, z0] = o.was || spot, steps = max(1, Math.ceil(hypot(x1 - x0, z1 - z0) / 2)), r2 = 2 * HONEY.drop ** 2, k = ((d / steps) * HONEY.much) / (Math.PI * r2); o.left -= d; o.was = spot;
    for (let s = 1; s <= steps; s++) {
      const x = mix(x0, x1, s / steps), z = mix(z0, z1, s / steps); if (hypot(x, z) > SWEET + 2) { o.lost += d / steps; continue; }
      const i0 = floor((x + WIDTH / 2) / GRAIN), j0 = floor((z + WIDTH / 2) / GRAIN); for (let j = max(1, j0 - 4); j <= min(M - 2, j0 + 4); j++) for (let i = max(1, i0 - 4); i <= min(M - 2, i0 + 4); i++) a[j * M + i] += k * exp(-((on2(i) - x) ** 2 + (on2(j) - z) ** 2) / r2);
    }
  } else o.was = null;
  // It runs: the thicker it lies the faster, down to where it is thin.
  for (o.rest += min(dt, 0.05); o.rest >= 1 / 60; o.rest -= 1 / 60) for (let j = 1; j < M - 1; j++) for (let i = 1; i < M - 1; i++) { const n = j * M + i, e = a[n]; for (const m of [n + 1, n + M]) { const g = a[m]; if (e < 0.05 && g < 0.05) continue; const up = max(e, g), v = clamp(((e - g) * up * up * HONEY.runs) / 600, -up * 0.2, up * 0.2); if (abs(v) > 1e-4 && up > 0.34) { a[n] -= v; a[m] += v; } } }
  // How much of it is still without any: looked at now and then.
  if ((o.count -= dt) <= 0) { o.count = 0.15; let all = 0, dry = 0; for (let z = -SWEET; z <= SWEET; z += 11) for (let x = -SWEET; x <= SWEET; x += 11) { if (hypot(x, z) > SWEET - 9) continue; all++; let wet = false; for (let k = 0; k < 13 && !wet; k++) { const r = k ? (k < 5 ? 6 : 12) : 0, w = (k * TAU) / (k < 5 ? 4 : 8), i = floor((x + cos(w) * r + WIDTH / 2) / GRAIN), j = floor((z + sin(w) * r + WIDTH / 2) / GRAIN); wet = a[clamp(j, 0, M - 1) * M + clamp(i, 0, M - 1)] > 0.3; } if (!wet) dry++; } o.bare = dry / all; }
  return o.left;
}
// The way a good hand draws it: from the edge round and round to the middle. u: from 0 to 1.
export const spiral = (u) => { const r = 97 * (1 - u) ** 0.62 + 4, a = -2.2 + 3.15 * TAU * (1 - (1 - u) ** 1.25); return [cos(a) * r, sin(a) * r]; };

// ---------- how well he has done it ----------
// 0: right, a half: a small mistake, 1: spoilt.
const fault = (v, [a, b], soft) => (v <= a * (soft ? 1.6 : 1) ? 0 : v <= b * (soft ? 1.6 : 1) ? 0.5 : 1);
export const faults = (q) => ({ burnt: fault(q.burnt, BURNT, q.soft), slopped: fault(q.slopped, SLOPPED, q.soft), bare: q.honey ? fault(q.honey.bare + q.honey.lost * 0.8, BARE, q.soft) * 0.8 : 0 });
// As yieldOf() in labor.js wants to know it. The first one costs nothing.
export const worth = (q) => { const { burnt, slopped, bare } = faults(q), bad = burnt + slopped + bare; return !bad ? 1 : bad < 1 || q.soft ? 0 : -min(1, bad * 0.6); };
