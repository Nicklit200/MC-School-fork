// The rules of the broth, without a picture. The pot boils, and grey foam rises out of it in clots: they drift to the wall, cling to each other, and what nobody draws off sinks again and makes it dull.
// Once it wants to run over: then it has to go off the flame until it has calmed down. In the end one ladle goes into the bowl, and whoever hurries spills it. Lengths in millimetres, from the
// middle of the pot, x to the right, z to him.
export const ready = true;
const { max, min, abs, hypot, sqrt, exp, sin, cos, floor } = Math, clamp = (v, a = 0, b = 1) => max(a, min(b, v)), TAU = Math.PI * 2;

// ---------- the numbers ----------
// WIDE: half as wide as the broth is. SCOOP: of the ladle, LOAD: so many clots go into it. DEPTH: so far is it from the broth up to the rim of the pot.
export const WIDE = 141, SCOOP = 45, LOAD = 15, DEPTH = 46;
// first, then: so many clots come before it rises and after that. warm: until the first of them is there, wave: so long they go on coming, sinks: so long one of them floats.
export const FOAM = { first: 34, then: 17, warm: 0.5, wave: [3, 2], sinks: 6.6, size: 15 };
// waits: after so many seconds it rises, over: until it stands at the rim, calms: off the flame until it is quiet again. way: points of the glass until the pot is off it.
export const RISE = { waits: [4.6, 5.4], over: 2.1, calms: 1.15, way: 78 };
// So much of the foam may have sunk, so many seconds may it run over, and so much of the ladle may be spilt: nothing at all, and a small mistake.
export const DULL = [0.1, 0.34], OVER = [0.12, 0.9], SPILT = [0.1, 0.38];

// soft: his first one ever. brief: this part of the time it takes a trained hand.
export function begin({ soft = false, brief = 1, dice = Math.random } = {}) {
  const few = brief ** 0.5, first = Math.round(FOAM.first * few), then = Math.round(FOAM.then * few);
  return { soft, dice, pace: 1 / brief ** 0.6, t: 0, clots: [], born: 0, first, all: first + then, next: 0, wave: 0, rest: 0, boil: 0.25, level: 0, rage: 0, risen: false, off: 0, back: false, over: 0, sunk: 0, taken: 0, ladle: { x: 0, z: 0, in: false, load: 0, vx: 0, vz: 0 }, waits: RISE.waits[0] + (RISE.waits[1] - RISE.waits[0]) * dice(), calm: 0, ready: false, spin: dice() < 0.5 ? -1 : 1, hot: dice() * TAU, spoon: null, spilt: 0 };
}
// A clot comes up where it boils.
function rises(q) {
  const a = q.dice() * TAU, r = sqrt(q.dice()) * WIDE * 0.62; q.born++;
  q.clots.push({ x: cos(a) * r, z: sin(a) * r, x0: cos(a) * r, z0: sin(a) * r, vx: 0, vz: 0, m: 0.7 + 0.6 * q.dice(), age: 0, held: false });
}
// ladle: where he has it, or nothing when it is out of the pot. off: how far he has pushed the pot off the flame, from 0 to 1. Returns what has happened.
export function simmer(q, dt, ladle = null, off = q.off) {
  const on = [], hot = dt * q.pace, L = q.ladle;
  q.t += dt; q.off = clamp(off);
  const fire = 1 - clamp(q.off / 0.75);
  // ---------- how it boils ----------
  const want = q.rage > 0 ? 1 : 0.34 + 0.16 * clamp(q.t / 2); q.boil += (want * (0.25 + 0.75 * fire) - q.boil) * (1 - exp(-hot * (q.rage > 0 ? 1.6 : 2.4)));
  if (!q.risen && q.t * q.pace > q.waits && q.born >= q.first) { q.risen = true; q.rage = 1; on.push("rises"); }
  if (q.rage > 0) {
    if (fire > 0.35) { q.level = min(1.12, q.level + (hot / RISE.over) * (q.soft ? 0.72 : 1) * (0.5 + 0.8 * q.level)); if (q.level >= 1) { if (!q.ran) { q.ran = true; on.push("over"); } q.over += dt; if (q.over > 1.6) { q.rage = 0; on.push("lost"); } } }
    else { q.rage -= hot / RISE.calms; q.level = max(0, q.level - hot * 1.25); if (q.rage <= 0) { q.rage = 0; on.push("calm"); } }
  } else q.level = max(0, q.level - hot * 1.1);
  // ---------- what comes up ----------
  const n = q.risen ? q.all : q.first, wave = FOAM.wave[+q.risen];
  if (q.t > FOAM.warm && q.rage <= 0 && q.born < n && fire > 0.5 && (q.next -= hot) <= 0) { rises(q); q.next = (wave / (q.risen ? q.all - q.first : q.first)) * (0.5 + q.dice()); }
  // ---------- how it drifts ----------
  // It is driven from the middle to the wall, goes round a little, and clots cling to each other.
  const e = 1 - exp(-dt * 5), out = 30 * q.boil, turn = 15 * q.spin;
  for (const c of q.clots) {
    // A trained hand has less foam before it, and no less time for it; while it rises nobody can draw it off.
    c.age += dt * q.pace ** 0.35 * (q.rage > 0 ? 0.3 : 1); if (c.held) continue;
    const r = hypot(c.x, c.z) || 1, k = out * (1 - (r / WIDE) ** 2) * (0.6 + r / WIDE); let ax = (c.x / r) * k - (c.z / r) * turn * (r / WIDE) + 9 * sin(c.z * 0.05 + q.t * 0.7), az = (c.z / r) * k + (c.x / r) * turn * (r / WIDE) + 9 * cos(c.x * 0.047 - q.t * 0.6);
    for (const v of q.clots) if (v !== c && !v.held) { const dx = c.x - v.x, dz = c.z - v.z, d2 = dx * dx + dz * dz; if (d2 > 1500) continue; const d = sqrt(d2) || 1, s = d < FOAM.size ? (FOAM.size - d) * 5 : -(38 - d) * 0.34; ax += (dx / d) * s; az += (dz / d) * s; }
    c.vx += (ax - c.vx) * e; c.vz += (az - c.vz) * e;
  }
  // ---------- his ladle ----------
  if (ladle) {
    const [x, z] = ladle; if (L.in) { L.vx = (x - L.x) / max(dt, 1e-3); L.vz = (z - L.z) / max(dt, 1e-3); } else { L.in = true; L.vx = L.vz = 0; L.x = x; L.z = z; on.push("in"); }
    // Everything its way has touched: however quick he is.
    const x0 = L.x, z0 = L.z, l2 = (x - x0) ** 2 + (z - z0) ** 2; L.x = x; L.z = z;
    for (const c of q.clots) {
      if (c.held) continue;
      const u = l2 ? clamp(((c.x - x0) * (x - x0) + (c.z - z0) * (z - z0)) / l2) : 1, dx = c.x - (x0 + (x - x0) * u), dz = c.z - (z0 + (z - z0) * u), d = hypot(dx, dz) || 1;
      if (d < SCOOP * 0.92 && L.load < LOAD) { Object.assign(c, { held: true, dx: clamp(c.x - x, -24, 24), dz: clamp(c.z - z, -24, 24), at: L.load }); L.load++; on.push("takes"); }
      // A full one only pushes them about.
      else if (d < SCOOP * 1.05) { c.x += (dx / d) * (SCOOP * 1.05 - d); c.z += (dz / d) * (SCOOP * 1.05 - d); }
      else if (d < SCOOP * 1.7) { const s = 0.22 * (1 - (d - SCOOP) / (SCOOP * 0.7)); c.vx += (L.vx * 0.3 - c.vx) * s; c.vz += (L.vz * 0.3 - c.vz) * s; }
    }
  } else if (L.in) { L.in = false; on.push("out"); if (L.load) { const gone = q.clots.filter((c) => c.held); q.taken += gone.reduce((a, c) => a + c.m, 0); q.clots = q.clots.filter((c) => !c.held); q.emptied = L.load; L.load = 0; on.push("empties"); } }
  for (const c of q.clots) {
    if (c.held) continue;
    c.x += c.vx * dt; c.z += c.vz * dt; const r = hypot(c.x, c.z), o = r - (WIDE - 9); if (o > 0) { c.x -= (c.x / r) * o; c.z -= (c.z / r) * o; }
  }
  // ---------- what sinks ----------
  // Nobody has drawn it off: it goes under, and the broth gets dull.
  q.clots = q.clots.filter((c) => { if (c.held || c.age < FOAM.sinks * (q.soft ? 1.5 : 1)) return true; q.sunk += c.m; on.push("sinks"); return false; });
  q.dull = q.sunk / max(1, q.all);
  // ---------- it is clear ----------
  if (!q.ready && q.risen && q.rage <= 0 && q.born >= q.all && q.clots.filter((c) => !c.held).length <= 2) { q.calm += hot; if (q.calm > 0.35) { q.ready = true; on.push("ready"); } }
  return on;
}
// Where a good hand goes now: to the middle of the thickest heap. null: nothing floats.
export function thick(q) {
  let best = null, top = 0; const free = q.clots.filter((c) => !c.held);
  for (const c of free) { let n = 0; for (const v of free) { const d = hypot(c.x - v.x, c.z - v.z); if (d < 55) n += 1 - d / 55; } if (n > top) { top = n; best = c; } }
  return best && [best.x, best.z];
}

// ---------- one ladle into the bowl ----------
// What is in it leans against the way it goes, swings back, and runs over its edge if it leans too far. x, z: where his hand has it, in metres. Returns how much has run over just now.
export const SWING = { beat: 11.5, calm: 2.6, lean: 4.6, edge: 0.34 };
export const fill = (q) => (q.spoon = { x: null, z: null, vx: 0, vz: 0, lx: 0, lz: 0, sx: 0, sz: 0, full: 1 });
export function carries(q, dt, x, z) {
  const s = q.spoon; if (s.x === null) { s.x = x; s.z = z; return 0; }
  const vx = (x - s.x) / max(dt, 1e-3), vz = (z - s.z) / max(dt, 1e-3), e = 1 - exp(-dt * 26), ax = ((vx - s.vx) * e) / max(dt, 1e-3), az = ((vz - s.vz) * e) / max(dt, 1e-3);
  s.vx += (vx - s.vx) * e; s.vz += (vz - s.vz) * e; s.x = x; s.z = z;
  for (const [l, v, a] of [["lx", "sx", ax], ["lz", "sz", az]]) { s[v] += (-(SWING.beat ** 2) * s[l] - 2 * SWING.calm * s[v] - a * SWING.lean) * dt; s[l] = clamp(s[l] + s[v] * dt, -0.9, 0.9); }
  const over = hypot(s.lx, s.lz) - SWING.edge * (q.soft ? 1.3 : 1); if (over <= 0 || s.full <= 0) return 0;
  const lost = min(s.full, over * dt * 2.6); s.full -= lost; q.spilt += lost; return lost;
}

// ---------- how well he has done it ----------
const fault = (v, [a, b], soft) => (v <= a * (soft ? 2 : 1) ? 0 : v <= b * (soft ? 1.6 : 1) ? 0.5 : 1);
export const faults = (q) => ({ dull: fault(q.dull || 0, DULL, q.soft), over: fault(q.over, OVER, q.soft), spilt: fault(q.spilt, SPILT, q.soft) });
export const worth = (q) => { const { dull, over, spilt } = faults(q), bad = dull + over + spilt; return !bad ? 1 : bad < 1 || q.soft ? 0 : -min(1, bad * 0.55); };
void [abs, floor];
