// How a bicycle, a motorcycle and a car are driven, seen from above. The stick says where to, not how: whatever he sits on turns
// after it as well as it can, leans into the bend, slides along a wall and never stays in one. Rules without a picture, so that
// tests can cover them. saddle.js drives what has two wheels with it, cars.js what has four.
//
// The body that is driven: { x, z, rot, v, w }: where it is, how it stands, how fast it rolls and how fast it turns.
const { sin, cos, abs, min, max, hypot, atan2, sign, PI: P } = Math;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const around = (a) => atan2(sin(a), cos(a));

// fast: metres a second, slow: while he turns round. His own feet carry him 4.5: on the bicycle, with all he has on it over rough ground,
// he is slower than that, and nobody quick is left behind by it. The motorcycle is a little faster than whoever runs after him.
// push, brake, roll: how quickly it gets faster, how
// quickly it stands when the stick wants something else, and when his thumb is off it. circle: the smallest one it can ride,
// grip: how hard it can lie in a bend, pivot: how quickly he turns it around himself while it stands, with one foot on the
// ground. long, wide: where its wheels are before and behind the middle, and how much room they need. loud: so far it is heard.
// heel: how far it leans at most.
export const FEEL = {
  bike: { fast: 2.8, slow: 1.3, push: 2.8, brake: 7, roll: 2.8, circle: 1.1, grip: 13, pivot: 2.7, long: 0.72, wide: 0.24, heel: 0.42, loud: 3 },
  moto: { fast: 5, slow: 1.8, push: 5, brake: 11, roll: 4, circle: 1.5, grip: 16, pivot: 2.2, long: 0.84, wide: 0.32, heel: 0.36, loud: 12 },
  // Four wheels: back: so fast the other way round, axle: it turns around the one behind.
  grom: { four: true, fast: 5.6, back: 3.2, push: 4.6, brake: 11, roll: 5.5, circle: 3.7, grip: 14, axle: 1.42, loud: 10 },
};
// Outside, where there is room, the car may run.
export const AFIELD = { ...FEEL.grom, fast: 9, push: 5.5, circle: 4 };

const toward = (v, to, by) => (v < to ? min(to, v + by) : max(to, v - by));
// Where it wants to be a moment later, if nothing is in the way. dir: where the stick pulls in the world, { x, z, k }, k: how
// far it is pulled, or nothing. Changes how fast it rolls and turns, but not yet where it is.
export function roll(b, dir, dt, f) {
  const k = dir ? clamp(dir.k ?? 1, 0.3, 1) : 0, off = dir ? around(atan2(dir.x, dir.z) - b.rot) : 0;
  if (f.four) return axles(b, dir, k, off, dt, f);
  // The more he has to turn the slower he goes. Whoever wants back goes round in the smallest circle.
  // Where he has just backed out of a narrow place he turns on the spot, or he would ride into it again.
  if (b.tight > 0) b.tight -= dt;
  const want = dir && !(b.tight > 0 && abs(off) > 0.9) ? max(f.slow, f.fast * k * max(0, cos(off * 0.62)) ** 1.6) : 0;
  b.v = toward(b.v, want, dt * (want > b.v ? f.push : dir ? f.brake : f.roll));
  const most = max(f.pivot * (1 - min(1, abs(b.v) / 3)), min(abs(b.v) / f.circle, f.grip / max(0.1, abs(b.v))));
  b.w += ((dir ? clamp(off * 5.5, -most, most) : 0) - b.w) * min(1, dt * 12);
  const rot = b.rot + b.w * dt, m = (b.rot + rot) / 2;
  return { x: b.x + sin(m) * b.v * dt, z: b.z + cos(m) * b.v * dt, rot };
}
// It goes where the stick points, nose or tail first, and does not change its mind at every quiver of the thumb.
function axles(b, dir, k, off, dt, f) {
  // Its nose stood against something and the stick points aside: a bit the other way round, and meanwhile it turns, see ride().
  if (!dir) b.out = 0;
  if (b.out > 0) {
    b.out -= dt;
    b.v = toward(b.v, b.away * f.back * 0.8, dt * f.push);
    b.turn = (b.turn || 0) + (clamp((b.gear < 0 ? around(off + P) : off) * 1.7, -1, 1) - (b.turn || 0)) * min(1, dt * 9);
    b.w = (b.turn * abs(b.v)) / f.circle;
    return swung(b, b.w * dt, b.v * dt, f.axle);
  }
  // From standing it goes forwards, as long as the stick does not point behind it.
  if (dir) b.gear = cos(off) > ((b.gear || 1) < 0 ? 0.3 : -0.3) ? 1 : -1; else if (abs(b.v) < 0.2) b.gear = 1;
  const g = b.gear || 1, miss = dir ? (g > 0 ? off : around(off + P)) : 0, want = dir ? g * (g > 0 ? f.fast : f.back) * k * (0.4 + 0.6 * max(0, cos(miss))) : 0;
  b.v = toward(b.v, want, dt * (!dir ? f.roll : want * b.v >= 0 && abs(want) > abs(b.v) ? f.push : f.brake));
  // The front wheels need a moment.
  b.turn = (b.turn || 0) + ((dir ? clamp(miss * 1.7, -1, 1) : 0) - (b.turn || 0)) * min(1, dt * 7);
  b.w = b.turn * min(abs(b.v) / f.circle, f.grip / max(0.1, abs(b.v)));
  return swung(b, b.w * dt, b.v * dt, f.axle);
}
// So far along its axis, and turned by so much around the axle behind.
function swung(b, by, far, axle) {
  const rot = b.rot + by, m = (b.rot + rot) / 2;
  return { x: b.x - sin(b.rot) * axle + sin(m) * far + sin(rot) * axle, z: b.z - cos(b.rot) * axle + cos(m) * far + cos(rot) * axle, rot };
}

// The outline of something on two wheels: a circle in front, one in the middle, one behind. hit(x, z, r): is something there?
export const outline = (f, hit) => (q) => { let n = 0; for (const v of [f.long, 0, -f.long]) if (hit(q.x + sin(q.rot) * v, q.z + cos(q.rot) * v, f.wide)) n++; return n; };
// The same for four wheels: circles along its edges, so close that not even a thin post slips through between them.
export const chassis = ([hw, hd], hit, r = 0.2) => {
  const u = hw - r, v = hd - r, nu = Math.ceil((u * 2) / 0.4), nv = Math.ceil((v * 2) / 0.4), rim = [...Array.from({ length: nv + 1 }, (_, i) => -v + (i / nv) * v * 2).flatMap((y) => [[-u, y], [u, y]]), ...Array.from({ length: nu - 1 }, (_, i) => -u + ((i + 1) / nu) * u * 2).flatMap((x) => [[x, -v], [x, v]])];
  return (q) => { const n = sin(q.rot), c = cos(q.rot); let all = 0; for (const [x, y] of rim) if (hit(q.x + x * c + y * n, q.z + y * c - x * n, r)) all++; return all; };
};
// He slides along what he runs into: a little to the side, or more, and turns after it.
const FAN = [0, 0.3, -0.3, 0.6, -0.6, 0.95, -0.95, 1.25, -1.25], RING = Array.from({ length: 8 }, (_, i) => [sin((i * P) / 4), cos((i * P) / 4)]);
// Where it really gets to. to: where it wants to be, bad(pose): how much of it would be in something there. Whoever is in
// something already may leave it. Returns { x, z, rot, hit }, hit: how hard it was stopped, 0 to 1, stuck: nothing moves at all.
export function slip(b, to, bad, dt, f) {
  const was = bad(b), fits = (q) => { const n = bad(q); return n === 0 || n < was || (was > 0 && n === was); };
  if (f.four) return nudge(b, to, fits, dt, f);
  const dx = to.x - b.x, dz = to.z - b.z, step = max(0.02, 4.5 * dt);
  // Who hardly moves only wants to turn: see below.
  const moves = hypot(dx, dz) > 0.004, turns = abs(around(to.rot - b.rot)) > 1e-4;
  if (moves || (turns && fits({ x: b.x, z: b.z, rot: to.rot })) || !turns) for (const a of FAN) {
    const c = cos(a), n = sin(a), x = b.x + (dx * c + dz * n) * c, z = b.z + (dz * c - dx * n) * c, turned = to.rot + clamp(a, -step, step);
    const q = [turned, to.rot, b.rot].map((rot) => ({ x, z, rot })).find((p, i, all) => (!i || p.rot !== all[i - 1].rot) && fits(p));
    if (!q) continue;
    const hit = 1 - c;
    b.v *= 1 - hit * min(1, dt * 7);
    return { ...q, hit: a ? hit : 0, stuck: false };
  }
  const hard = min(1, abs(b.v) / 6);
  b.v = 0;
  // Nothing ahead: he turns it on the spot, and where a corner is in the way he lifts it a little to the side.
  if (turns || was) for (const d of [0, 0.04, 0.09, 0.16]) for (const [u, v] of d ? RING : [[0, 0]]) {
    const q = { x: b.x + u * d, z: b.z + v * d, rot: to.rot };
    if (fits(q)) return { ...q, hit: hard, stuck: false };
  }
  // Between two walls there is no room to turn it: from here on he pushes it back until there is some, see ride().
  const q = astern(b, dt);
  if (!b.back && fits(q) && turns) { b.back = true; return { ...q, hit: hard, stuck: false }; }
  b.back = false;
  return { x: b.x, z: b.z, rot: b.rot, hit: hard, stuck: true };
}
const astern = (b, dt) => ({ x: b.x - sin(b.rot) * 1.5 * dt, z: b.z - cos(b.rot) * 1.5 * dt, rot: b.rot });
// A corner of the car only brushes something: it turns a little less, or a hand's breadth beside it there is room.
function nudge(b, to, fits, dt, f) {
  const by = around(to.rot - b.rot), far = b.v * dt, side = 0.9 * dt;
  for (const [k, u] of [[1, 0], [0.5, 0], [0, 0], [-0.6, 0], [1, side], [1, -side], [0, side], [0, -side], [-1, side], [-1, -side]]) {
    const q = swung(b, by * k, far, f.axle);
    if (u) { q.x += cos(b.rot) * u; q.z -= sin(b.rot) * u; }
    if (fits(q)) { if (k < 1 || u) b.v *= 1 - min(1, dt * 1.5); return { ...q, hit: 0, stuck: false }; }
  }
  const hit = min(1, abs(b.v) / 5);
  b.v = 0;
  return { x: b.x, z: b.z, rot: b.rot, hit, stuck: true };
}
// In short steps, so that it never jumps over a wall. Returns where it is afterwards and how hard it was stopped.
export function ride(b, dir, dt, f, bad) {
  const n = Math.max(1, Math.ceil((abs(b.v) * dt) / 0.14), Math.ceil(dt / 0.034)), h = dt / n, out = { hit: 0, stuck: false, far: 0 };
  for (let i = 0; i < n; i++) {
    // Is there room to turn it by now, or does he want something else?
    if (b.back) { const off = dir ? around(atan2(dir.x, dir.z) - b.rot) : 0; if (abs(off) < 1.1 || [0.35, 0.7, 1.2].every((a) => !bad({ x: b.x, z: b.z, rot: b.rot + sign(off) * a }))) { b.back = false; b.tight = 1.8; } else b.v = b.w = 0; }
    const { x, z } = b, q = slip(b, b.back ? astern(b, h) : roll(b, dir, h, f), bad, h, f);
    Object.assign(b, { x: q.x, z: q.z, rot: around(q.rot) });
    out.far += hypot(b.x - x, b.z - z);
    out.hit = max(out.hit, q.hit);
    out.stuck = q.stuck;
    if (!f.four) continue;
    // Held up for a moment, and he wants to get past it and not into it: so it backs off by itself.
    b.held = q.stuck && dir ? (b.held || 0) + h : 0;
    if (q.stuck && b.out > 0) b.out = 0;
    else if (b.held > 0.25) { b.held = 0; const o = around(atan2(dir.x, dir.z) - b.rot + (b.gear < 0 ? P : 0)); if (abs(o) > 0.4) { b.out = 1.15; b.away = b.gear < 0 ? 1 : -1; b.v = 0; } }
  }
  // How far it leans into the bend: as far as the bend throws it out.
  if (!f.four) b.lean = (b.lean || 0) + (clamp(atan2(b.v * b.w, 9.8), -f.heel, f.heel) - (b.lean || 0)) * min(1, dt * 9);
  return out;
}
// So fast somebody has to come in to stand after so many metres.
export const coming = (far, f) => Math.sqrt(2 * f.roll * far);

// Nothing holds him for ever: the nearest place where it fits, on this side of every wall, or nothing. near: at least so far away.
export function loose(b, bad, apart, far = 2.4, near = 0.1) {
  for (let r = near; r <= far; r += 0.15) for (let i = 0; i < 16; i++) for (const t of [0, 0.4, -0.4, 0.9, -0.9, P / 2]) {
    const q = { x: b.x + sin((i * P) / 8) * r, z: b.z + cos((i * P) / 8) * r, rot: around(b.rot + t) };
    if (!bad(q) && !apart(b, q)) return q;
  }
  return null;
}
// Whom it touches: how far he stands to its side and before it, and whether that is a hit. hull: half as wide and half as long.
export function touched(b, o, [hw, hd], r = 0.3) {
  const n = sin(b.rot), c = cos(b.rot), dx = o.x - b.x, dz = o.z - b.z, u = dx * c - dz * n, v = dx * n + dz * c;
  return { u, v, on: abs(u) < hw + r && abs(v) < hd + r };
}
// Where somebody goes who is pushed aside by it: to the nearer side, never under it.
export function beside(b, { u, v }, [hw, hd], r = 0.34) {
  const out = hw + r - abs(u) < hd + r - abs(v), n = sin(b.rot), c = cos(b.rot), U = out ? sign(u || 1) * (hw + r) : u, V = out ? v : sign(v || 1) * (hd + r);
  return { x: b.x + U * c + V * n, z: b.z + V * c - U * n };
}
// Seen from something that stands or drives there: u to the side of its driver, v towards its nose. And back.
export const seen = (c, p) => { const n = sin(c.rot), k = cos(c.rot), dx = p.x - c.x, dz = p.z - c.z; return [dx * k - dz * n, dx * n + dz * k]; };
export const spot = (c, u, v) => { const n = sin(c.rot), k = cos(c.rot); return { x: c.x + u * k + v * n, z: c.z + v * k - u * n }; };
