// Something thick in a pot that his spoon goes through, without a picture: it pushes aside what is before it, that runs around the spoon to both sides and closes behind it, and whoever goes round and round
// sets all of it turning. Colours run along in it, and so does whatever swims there. Lengths in millimetres, from the middle of the pot, x to the right, z to him.
const { max, min, abs, hypot, exp, floor } = Math, clamp = (v, a = 0, b = 1) => max(a, min(b, v));

// WALL: so far it goes. The net: so many squares side by side, and how large one is. BOWL: half as wide as what the spoon takes along.
export const WALL = 143, N = 60, CELL = 5, HALF = (N * CELL) / 2, BOWL = 30;
export const at = (i) => (i + 0.5) * CELL - HALF;
const INSIDE = Uint8Array.from({ length: N * N }, (_, n) => (hypot(at(n % N), at(floor(n / N))) < WALL ? 1 : 0));
// The squares that lie in the pot, as [number, x, z], and how many.
export const SQUARES = Array.from(INSIDE, (v, n) => (v ? [n, at(n % N), at(floor(n / N))] : null)).filter(Boolean);

// wakes: where the spoon has just been, and how quick it was there: it goes on moving for a while. turn: how fast all of it goes round.
export const pot = () => ({ x: 0, z: 0, vx: 0, vz: 0, in: false, wakes: [], turn: 0, since: 0, back: new Float32Array(N * N) });
// spoon: where he has it, or nothing when it is out. heavy: how thick it is, from 0 to 1: the thicker, the sooner it is still. Returns how far the spoon has gone.
export function stir(p, dt, spoon, heavy = 0) {
  let far = 0;
  if (spoon) {
    const [x, z] = spoon; if (!p.in) Object.assign(p, { in: true, x, z, vx: 0, vz: 0 });
    const dx = x - p.x, dz = z - p.z, e = 1 - exp(-dt * 22); far = hypot(dx, dz); p.vx += (clamp(dx / max(dt, 1e-3), -900, 900) - p.vx) * e; p.vz += (clamp(dz / max(dt, 1e-3), -900, 900) - p.vz) * e; p.x = x; p.z = z;
    // Around the middle: that turns all of it.
    p.turn += clamp(((x * p.vz - z * p.vx) / (WALL * WALL * 0.4) - p.turn) * 0.9, -9, 9) * dt * 1.4;
    p.since += dt; if (p.since > 0.07) { p.since = 0; p.wakes.push({ x, z, vx: p.vx * 0.7, vz: p.vz * 0.7 }); if (p.wakes.length > 5) p.wakes.shift(); }
  } else { p.in = false; p.vx *= exp(-dt * 12); p.vz *= exp(-dt * 12); }
  p.turn *= exp(-dt * (0.7 + 2.2 * heavy)); const k = exp(-dt * (2.2 + 4 * heavy)); for (const w of p.wakes) { w.vx *= k; w.vz *= k; } p.wakes = p.wakes.filter((w) => abs(w.vx) + abs(w.vz) > 4);
  return far;
}
// How it runs at a place: [aside, to him], in millimetres a second.
const OUT = [0, 0];
export function runs(p, x, z, to = OUT) {
  const r2 = x * x + z * z, rim = max(0, 1 - r2 / (WALL * WALL)), slow = rim / (0.18 + rim); let u = -p.turn * z * min(1, slow * 1.2), v = p.turn * x * min(1, slow * 1.2);
  const push = (w, k) => { const dx = x - w.x, dz = z - w.z, d2 = dx * dx + dz * dz, a2 = BOWL * BOWL; if (d2 < a2) { u += w.vx * k * slow; v += w.vz * k * slow; return; } if (d2 > 26000) return; const q = (a2 / d2) * k * slow, n = (2 * (w.vx * dx + w.vz * dz)) / d2; u += q * (n * dx - w.vx); v += q * (n * dz - w.vz); };
  if (p.in) push(p, 0.8); for (const w of p.wakes) push(w, 0.35);
  to[0] = u; to[1] = v; return to;
}
// A colour runs along: field: how much of it is in every square. spread: so much of it goes to its neighbours by itself in a second.
export function carries(p, field, dt, spread = 0) {
  const { back } = p; back.set(field);
  const pick = (i, j) => { const n = clamp(j, 0, N - 1) * N + clamp(i, 0, N - 1); return INSIDE[n] ? back[n] : -1; }, v = [0, 0];
  for (const [n, x, z] of SQUARES) {
    runs(p, x, z, v); let a = x - v[0] * dt, b = z - v[1] * dt; const r = hypot(a, b); if (r > WALL - 3) { a *= (WALL - 3) / r; b *= (WALL - 3) / r; }
    const fx = (a + HALF) / CELL - 0.5, fz = (b + HALF) / CELL - 0.5, i = floor(fx), j = floor(fz), s = fx - i, t = fz - j, own = back[n]; let p00 = pick(i, j), p10 = pick(i + 1, j), p01 = pick(i, j + 1), p11 = pick(i + 1, j + 1); if (p00 < 0) p00 = own; if (p10 < 0) p10 = own; if (p01 < 0) p01 = own; if (p11 < 0) p11 = own;
    let q = (p00 * (1 - s) + p10 * s) * (1 - t) + (p01 * (1 - s) + p11 * s) * t;
    if (spread) { const w = min(0.24, spread * dt); let sum = 0, m = 0; for (const o of [n - 1, n + 1, n - N, n + N]) if (INSIDE[o]) { sum += back[o]; m++; } q += (sum / m - q) * w * 4 * 0.25; }
    field[n] = q;
  }
}
// What swims in it: every one is { x, z, vx, vz, r, out }. r: how much room it needs, out: so far it sticks out to the wall. They go where it runs, push each other aside, and the spoon pushes them before it.
export function drifts(p, list, dt, stiff = 7) {
  const e = 1 - exp(-dt * stiff), v = [0, 0];
  for (const c of list) { runs(p, c.x, c.z, v); c.vx += (v[0] * 0.9 - c.vx) * e; c.vz += (v[1] * 0.9 - c.vz) * e; c.x += c.vx * dt; c.z += c.vz * dt; if (p.in) { const dx = c.x - p.x, dz = c.z - p.z, d = hypot(dx, dz) || 1, o = BOWL * 0.72 + c.r - d; if (o > 0) { c.x += (dx / d) * o * 0.4; c.z += (dz / d) * o * 0.4; } } }
  for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) { const a = list[i], b = list[j], dx = b.x - a.x, dz = b.z - a.z, d = hypot(dx, dz) || 1, o = ((a.r + b.r) * 0.92 - d) * 0.28; if (o > 0) { a.x -= (dx / d) * o; a.z -= (dz / d) * o; b.x += (dx / d) * o; b.z += (dz / d) * o; } }
  for (const c of list) { const r = hypot(c.x, c.z), o = r - (WALL - (c.out ?? c.r)); if (o > 0) { c.x -= (c.x / r) * o; c.z -= (c.z / r) * o; } }
}
