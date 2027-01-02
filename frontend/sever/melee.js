// How he strikes, how he stands ready and how he carries it: with every weapon in its own way. What each of them does is written down in strokes.js
// as a handful of postures along the time of a blow; here they become one movement. It begins in his legs and hips, his trunk follows, the weapon
// comes last and fast, and it stops in what it has hit. His feet stand where they stand and go only in steps. Everything comes after his usual pose,
// see pose() in models.js and stand() in people3d.js, and is laid over it softly.
import * as T from "three";
import { clasp } from "./people3d.js";
import { ACROSS, AT, LEAD, LINE, N, SHAPE, STRIKE, WAYS, kindOf, oneHanded, readyFor, seriesOf } from "./strokes.js";

const { abs, acos, atan2, cos, exp, hypot, max, min, PI: P, sin, sqrt } = Math;
const clamp = (v, a = 0, b = 1) => max(a, min(b, v)), ease = (u) => { const v = clamp(u); return v * v * (3 - 2 * v); }, turned = (a) => atan2(sin(a), cos(a));
const V = () => new T.Vector3(), Q = () => new T.Quaternion(), X = new T.Vector3(1, 0, 0), Y = new T.Vector3(0, 1, 0), Z = new T.Vector3(0, 0, 1);
const a1 = V(), b1 = V(), spot = V(), line = V(), q1 = Q(), q2 = Q(), q4 = Q(), q5 = Q(), hipsQ = Q(), trunkQ = Q(), headQ = Q(), e1 = new T.Euler(), basis = new T.Matrix4(), side = V(), pole = V(), down = V();

// ---------- from one posture to the next ----------
// A posture is a row of numbers, see AT in strokes.js. His hands go around the middle of his chest and not straight through it. u: so far on the way,
// to: the numbers from here to there only.
const MID = 0.36;
function reach(out, a, b, o, u, straight) {
  a1.set(a[o], a[o + 1] - MID, a[o + 2]); b1.set(b[o], b[o + 1] - MID, b[o + 2]);
  const la = a1.length(), lb = b1.length(), c = la * lb > 1e-6 ? clamp(a1.dot(b1) / la / lb, -1, 1) : 1, w = acos(c);
  if (straight || w < 0.05 || w > 2.9) a1.lerp(b1, u);
  else { const s = sin(w), l = la + (lb - la) * u; a1.multiplyScalar(sin(w * (1 - u)) / s / la).addScaledVector(b1, sin(w * u) / s / lb).multiplyScalar(l); }
  out[o] = a1.x; out[o + 1] = a1.y + MID; out[o + 2] = a1.z;
}
// What he holds takes the shortest way from where it points to where it will point, and turns around itself meanwhile.
function spin(out, a, b, o, u) {
  q1.fromArray(a, o); q2.fromArray(b, o);
  a1.copy(Y).applyQuaternion(q1); b1.copy(Y).applyQuaternion(q2);
  if (a1.dot(b1) < -0.98) return void q1.slerp(q2, u).toArray(out, o);
  q4.setFromUnitVectors(a1, b1);
  q5.copy(q4).multiply(q1).invert().multiply(q2);
  const twist = turned(2 * atan2(q5.y, q5.w));
  q5.identity().slerp(q4, u).multiply(q1).multiply(q4.setFromAxisAngle(Y, twist * u)).toArray(out, o);
}
const plain = (out, a, b, from, to, u) => { for (let i = from; i < to; i++) out[i] = a[i] + (b[i] - a[i]) * u; };
const arms = (out, a, b, u, straight) => { reach(out, a, b, AT.hand, u, straight); spin(out, a, b, AT.lie, u); reach(out, a, b, AT.other, u, straight); spin(out, a, b, AT.otherLie, u); plain(out, a, b, AT.join, AT.hips, u); };
// The same for his other side: what is in the one hand is in the other one then. Only for blows with one hand.
function mirror(out, a) {
  for (const [to, from] of [[AT.hand, AT.other], [AT.other, AT.hand]]) { out[to] = -a[from]; out[to + 1] = a[from + 1]; out[to + 2] = a[from + 2]; }
  for (const [to, from] of [[AT.lie, AT.otherLie], [AT.otherLie, AT.lie]]) { out[to] = a[from]; out[to + 1] = -a[from + 1]; out[to + 2] = -a[from + 2]; out[to + 3] = a[from + 3]; }
  out[AT.join] = a[AT.join]; out[AT.far] = a[AT.far]; out[AT.slide] = 0; out[AT.high] = a[AT.high2]; out[AT.high2] = a[AT.high];
  for (let i = AT.hips; i < N; i++) out[i] = a[i];
  for (const i of [AT.hips, AT.roll, AT.trunk, AT.lean, AT.aside]) out[i] = -a[i];
  return out;
}

// A blow at one moment. from: how he stood when it began. Each part of his body is a little ahead of the next one.
function phaseOf(b, u) { const { keys } = b; let i = 0; while (i < keys.length - 1 && keys[i].t <= u) i++; const t0 = i ? keys[i - 1].t : 0, k = keys[i]; return [i, WAYS[k.way](clamp((u - t0) / max(1e-4, k.t - t0)))]; }
function moment(out, b, from, u) {
  const { keys } = b, at = (v, f) => { const [i, k] = phaseOf(b, v); f(i ? keys[i - 1].s : from, keys[i].s, k); };
  at(u, (p, q, k) => arms(out, p, q, k, b.straight));
  at(min(1, u + LEAD.hips), (p, q, k) => plain(out, p, q, AT.hips, AT.trunk, k));
  at(min(1, u + LEAD.trunk), (p, q, k) => plain(out, p, q, AT.trunk, N, k));
  return out;
}

// ---------- his legs ----------
// Thigh, shin down to the sole, and where his weight lies on it: so far before the ankle. HEEL: so far behind it his shoe ends, TOE: before it.
const THIGH = 0.43, SHIN = 0.46, BALL = 0.085, TOE = 0.13, HEEL = 0.065, LONG = THIGH + SHIN - 0.004;
const knee = Q(), foot = V(), hip = V(), want = V(), shinQ = Q(), lift3 = V();
// Both legs so that the ball of each foot is on its place. hipsQ and the place of his hips are known by then. feet: [x, z, turn, how high]. k: how much of it.
function stride(r, feet, k) {
  const at = r.hips.position;
  q2.copy(hipsQ).invert();
  r.legs.forEach((leg, i) => {
    const [x, z, yaw, high] = feet[i], c = cos(yaw), n = sin(yaw);
    hip.copy(leg.up.position).applyQuaternion(hipsQ).add(at);
    let ahead = BALL, y = high, v = 0;
    for (let turn = 0; turn < 4; turn++) {
      // From the ball of his foot back to the sole under his ankle, as his shin leans right now.
      want.set(x - n * ahead, y, z - c * ahead).sub(hip);
      const l = clamp(want.length(), 0.2, LONG), a = acos(clamp((THIGH * THIGH + l * l - SHIN * SHIN) / (2 * THIGH * l), -1, 1));
      v = acos(clamp((l * l - THIGH * THIGH - SHIN * SHIN) / (2 * THIGH * SHIN), -1, 1));
      down.copy(want).normalize();
      pole.set(n, 0, c).addScaledVector(down, -pole.dot(down)).normalize();
      side.crossVectors(pole, down);
      knee.setFromRotationMatrix(basis.makeBasis(side, want.copy(down).negate(), pole)).multiply(q1.setFromAxisAngle(X, -a));
      shinQ.copy(knee).multiply(q1.setFromAxisAngle(X, v));
      // His shoe is stiff: with his heel up it stands on its toe, and with his toe up on its heel.
      lift3.copy(Z).applyQuaternion(shinQ);
      ahead = hypot(lift3.x, lift3.z) * BALL;
      y = high + max(0, -lift3.y * TOE, lift3.y * HEEL);
    }
    foot.copy(down);
    knee.premultiply(q2);
    leg.up.quaternion.slerp(knee, k);
    leg.low.rotation.x += (v - leg.low.rotation.x) * k;
  });
}
// So high his hips can be with his feet there: nobody floats.
function highest(r, feet, x, z) {
  let y = 9;
  r.legs.forEach((leg, i) => { hip.copy(leg.up.position).applyQuaternion(hipsQ); const d = hypot(feet[i][0] - sin(feet[i][2]) * BALL - x - hip.x, feet[i][1] - cos(feet[i][2]) * BALL - z - hip.z); y = min(y, sqrt(max(0.1, LONG * LONG - d * d)) - hip.y + feet[i][3] + (d > 0.42 ? (d - 0.42) * 0.3 : 0)); });
  return y;
}

// ---------- what he is at ----------
const row = () => new Float64Array(N);
// at: where he is and how he stands right now. from: how he stood when the blow began. w, legs: how much of it lies on his arms and on his feet.
function bout(r) {
  return (r.bout ??= {
    at: row(), from: row(), goal: row(), flip: row(), fresh: true, w: 0, w2: 0, planted: 0, blow: null, left: false, swing: 0, n: 0, last: "", since: 9, late: 0, stop: 0, lag: 0, dir: 0, walk: 0,
    feet: [0, 1].map(() => ({ x: 0, z: 0, turn: 0, high: 0, on: false, t: 1, long: 1, x0: 0, z0: 0, turn0: 0, high0: 0, to: [0, 0, 0], forced: 0 })), spots: [[0, 0, 0, 0], [0, 0, 0, 0]], t: 0, tip: V(), root: V(), fast: false, hot: 0,
  });
}
// So long after a blow the next one is still the next one of a series.
const AGAIN = 0.4;
// So long he and whoever he has hit stand still, heavy and light.
export const STOP = { heavy: 0.06, light: 0.036 };
export const stopOf = (k) => (kindOf(k).heavy ? STOP.heavy : STOP.light);
// He has hit something with the blow he is at: he stands still for a moment and makes up for it afterwards, the blow takes no longer.
export function landed(r, k) { if (r.bout) r.bout.stop = stopOf(k); }
// The blow he is at, or nothing: { way: where it goes, as he sees it: to the side of his tool, up, ahead; heavy }.
export const blowOf = (r) => (r.bout?.blow ? r.bout.now ?? null : null);

// Does the way from here to there lead through his head?
const crosses = (st, goal) => { const o = st.left ? AT.otherLie : AT.lie; spin3(st.at, o, line); spin3(goal, o, side); st.side = +((side.z < 0 && line.z >= 0 ? side.x : line.x) * (st.left ? -1 : 1) > 0); return (line.dot(side) < 0.5 || line.x * side.x < 0) && min(line.z, side.z) < 0.2; };

// Where the feet are to stand, as he sees it: [[x, z, turn], the other one].
const REST = [[-0.128 - sin(0.3) * BALL, 0.05 + cos(0.3) * BALL, -0.3], [0.112 + sin(0.2) * BALL, -0.012 + cos(0.2) * BALL, 0.2]];
function steps(st, dt, o, feet, quick) {
  const c = cos(st.dir), n = sin(st.dir), moves = st.feet.some((f) => f.t < 1);
  let worst = null, far = 0.055;
  feet.forEach(([x, z, turn], i) => {
    const f = st.feet[i], to = f.to;
    to[0] = o.x + x * c + z * n; to[1] = o.z + z * c - x * n; to[2] = st.dir + turn;
    if (!f.on) { Object.assign(f, { on: true, t: 1, x: to[0], z: to[1], turn: to[2], high: 0 }); return; }
    const off = hypot(to[0] - f.x, to[1] - f.z) + abs(turned(to[2] - f.turn)) * 0.16;
    if (f.t >= 1 && off > far) { far = off; worst = f; }
  });
  if (worst && (!moves || quick)) Object.assign(worst, { t: 0, long: quick || clamp(0.1 + far * 0.2, 0.11, 0.2), x0: worst.x, z0: worst.z, turn0: worst.turn, high0: worst.high });
  for (const f of st.feet) {
    if (f.t >= 1) { f.high = max(0, f.high - dt); continue; }
    f.t = min(1, f.t + dt / f.long);
    const u = ease(f.t), d = hypot(f.to[0] - f.x0, f.to[1] - f.z0);
    f.x = f.x0 + (f.to[0] - f.x0) * u; f.z = f.z0 + (f.to[1] - f.z0) * u; f.turn = f.turn0 + turned(f.to[2] - f.turn0) * u; f.high = f.high0 * (1 - u) + sin(f.t * P) * (0.045 + 0.13 * min(1, d));
  }
}
// From where they stand in the world to how he sees them.
function seen(st, o) { const c = cos(st.dir), n = sin(st.dir); st.feet.forEach((f, i) => { const s = st.spots[i], x = f.x - o.x, z = f.z - o.z; s[0] = x * c - z * n; s[1] = x * n + z * c; s[2] = turned(f.turn - st.dir); s[3] = f.high; }); return st.spots; }
// As he walks: there his feet are, in case he stops here.
function track(r, st, o) {
  const c = cos(st.dir), n = sin(st.dir);
  r.legs.forEach((leg, i) => { const f = st.feet[i]; foot.set(0, -SHIN, BALL).applyQuaternion(leg.low.quaternion).add(leg.low.position).applyQuaternion(leg.up.quaternion).add(leg.up.position).applyQuaternion(r.hips.quaternion).add(r.hips.position); Object.assign(f, { on: true, t: 1, x: o.x + foot.x * c + foot.z * n, z: o.z + foot.z * c - foot.x * n, turn: st.dir, high: max(0, foot.y) }); });
}

// ---------- what he holds ----------
// A thing in his fist lies as it should, however his hand is turned. lie: as his trunk sees it. box: what it hangs in, m: the thing, or nothing when the box itself is turned.
function lay(r, i, lie, k) {
  const { up, low, hand } = r.arms[i];
  q1.copy(up.quaternion).multiply(low.quaternion).multiply(hand.quaternion).invert().multiply(lie);
  if (i) {
    const m = r.hold.children.at(-1);
    if (!m) return;
    q1.multiply(q2.copy(m.quaternion).invert());
    r.hold.quaternion.slerp(q1, k);
    r.turned = true;
    return m;
  }
  const m = r.kit?.list.find((o) => o.hand?.visible)?.hand;
  if (m) m.quaternion.slerp(q1, k);
  return m;
}

// Nothing he holds goes through himself: it is pushed out of his trunk (an oval column), his head (a ball) and the largest backpack (a box), as his
// trunk sees them. And both his arms are only so long.
const ARM = 0.562, OTHER = 0.57, NEAR = 0.17, WIDE = 0.205, DEEP = 0.172, SKULL = 0.158, PACK = [-0.28, 0.23, 0.02, 0.7, -0.47, -0.13], out3 = V(), n3 = V(), p3 = V(), up3 = V();
// How deep a point is in there, and the way out of it.
function depth(p, head, out) {
  let d = 0;
  if (p.y > -0.12 && p.y < 0.52) {
    const e = hypot(p.x / WIDE, p.z / DEEP);
    if (e < 1) { const n = hypot(p.x / WIDE / WIDE, p.z / DEEP / DEEP) || 1, x = p.x / WIDE / WIDE / n, z = p.z / DEEP / DEEP / n, far = (1 - e) * hypot(p.x, p.z) / max(e, 0.05); d = min(far, DEEP); out.set(e > 0.05 ? x : 0, 0, e > 0.05 ? z : 1); }
  }
  const h = SKULL - p3.copy(p).sub(head).length();
  if (h > d) { d = h; out.copy(p3).normalize(); }
  if (p.x > PACK[0] && p.x < PACK[1] && p.y > PACK[2] && p.y < PACK[3] && p.z > PACK[4] && p.z < PACK[5]) {
    const l = [p.x - PACK[0], PACK[1] - p.x, 9, PACK[3] - p.y, p.z - PACK[4], 9], i = l.indexOf(min(...l));
    if (l[i] > d) { d = l[i]; out.set(i === 0 ? -1 : i === 1 ? 1 : 0, i === 3 ? 1 : 0, i === 4 ? -1 : 0); }
  }
  return d;
}
// hand, line: where it is and which way it points, edge: where its edge looks. far: how far along it his other hand lies, 0 for with one. Returns that, as far as he can reach.
function fit(r, i, k, hand, line, edge, far, slide, high, up) {
  const shape = SHAPE[k];
  if (!shape) return far;
  const low = shape[0] - slide, top = shape[1] - slide, own = r.arms[i].up.position, other = r.arms[1 - i].up.position, head = b1.set(0, 0.145, 0.01).applyQuaternion(r.head.quaternion).add(r.head.position);
  let on = far;
  for (let turn = 0; turn < 5; turn++) {
    let worst = 0;
    // Nothing goes into the ground.
    const end = high + up.dot(p3.copy(hand).addScaledVector(line, top)) - 0.05;
    if (end < 0) line.addScaledVector(up, (-1.1 * end) / top).normalize();
    const test = (y, z) => { a1.copy(hand).addScaledVector(line, y); if (z) a1.addScaledVector(edge, z); const d = depth(a1, head, n3); if (d > worst) { worst = d; out3.copy(n3); } };
    // The closer to his hand the closer together: there it is near him.
    for (const y of [low, low * 0.7, low * 0.4, 0.06, 0.14, 0.24, 0.36, 0.5, 0.66, top]) if (y <= top) test(y, 0);
    for (let n = 2; n < shape.length; n++) test(shape[n][0] - slide, shape[n][1]);
    if (worst > 0) hand.addScaledVector(out3, worst);
    if (far) {
      // His other hand slides along it to where his arm ends.
      a1.copy(hand).sub(other);
      const b = a1.dot(line), c = b * b - a1.lengthSq() + OTHER * OTHER;
      on = c > 0 ? min(far, max(0.07, sqrt(c) - b)) : clamp(-b, 0.07, far);
      const l = a1.addScaledVector(line, on).length(), d = l > OTHER ? l - OTHER : l < NEAR ? l - NEAR : 0;
      if (d) { hand.addScaledVector(a1, -d / l); worst = 1; }
    }
    // Nor does an arm fold up completely.
    const l = a1.copy(hand).sub(own).length(), d = l > ARM ? l - ARM : l < NEAR ? l - NEAR : 0;
    if (d) hand.addScaledVector(a1, -d / l);
    if (!worst) break;
  }
  return on;
}

// ---------- all of it ----------
// r: his rig, after his usual pose. dt: seconds since the last time. tool, other: what is in the one hand and in the other one, as names. swing, long: so many
// seconds of so many are left of the blow, left: he strikes with the other hand. lands: at this part of it it hits. work: "tree" or "ore", dark: nobody has noticed
// him. ready: somebody is near. calm: how much he stands at ease, then somebody else says how. move, phase, crouch: as in pose(). x, z, dir: where he is and looks.
// Returns whether anything of him belongs to it.
const LANDS = 0.48;
export const landsAt = (k) => kindOf(k).lands ?? LANDS;
export function fight(r, dt, { tool = "", other = "", swing = 0, long = 1, left = false, lands = LANDS, work = "", dark = false, ready = false, calm = 0, move = 0, phase = 0, crouch = 0, x = 0, z = 0, dir = 0, off = false }) {
  const st = bout(r), strikes = swing > 0 && !off, o = { x, z };
  st.t += dt; st.since += dt;
  const one = oneHanded(tool, other) || left, mine = !off && (kindOf(tool).own || (!tool && (strikes || ready))), too = !off && !!other && kindOf(other).own;
  // ---------- which blow ----------
  if (!strikes) { if (st.swing > 0 || st.blow) st.since = 0; if (st.blow) st.via = crosses(st, readyFor(tool, other, one, ready).s) ? 0.16 : 0; st.blow = null; st.swing = 0; st.late = 0; st.stop = 0; }
  else if (swing > st.swing || !st.blow) {
    const key = [tool, other, left, work, dark].join(), list = seriesOf(left ? other : tool, { one, work, dark, other: left ? tool : other });
    st.n = key === st.last && (st.blow || st.since < AGAIN) ? (st.n + 1) % list.length : 0;
    st.last = key; st.blow = list[st.n]; st.left = left; st.late = 0;
    st.from.set(st.at);
    st.now = { way: [left ? -st.blow.dir[0] : st.blow.dir[0], st.blow.dir[1], st.blow.dir[2]], heavy: !!kindOf(left ? other : tool).heavy, n: st.n };
  }
  st.swing = strikes ? swing : 0;
  const active = mine || too || strikes;
  if (!active && st.w < 0.01 && st.w2 < 0.01 && !st.planted) { if (st.was) { st.was = false; r.hips.rotation.x = r.hips.rotation.y = 0; r.hips.position.z = 0; } st.fresh = true; return false; }
  st.was = true;
  // He turns to whom he strikes at, he does not jump.
  if (st.fresh) { st.dir = dir; st.fresh = false; st.feet.forEach((f) => (f.on = false)); st.at.set(readyFor(tool, other, one, ready).s); }
  const turn = turned(dir - st.dir);
  st.dir = dir - turn * exp(-dt * (strikes ? 26 : 30));
  if (abs(turn) < 0.002) st.dir = dir;

  // ---------- how he stands ----------
  const stance = readyFor(tool, other, one, ready), goal = st.goal, walks = clamp((move - 0.04) * 6);
  st.walk += (walks - st.walk) * min(1, dt * 14);
  goal.set(stance.s);
  let feet = ready ? stance.feet : REST, hurry = 0, u = 0;
  if (st.blow) {
    const b = st.blow, real = 1 - swing / long;
    // Something has stopped him: he makes up for it with double speed.
    if (st.stop > 0) { st.stop -= dt; st.late += dt; } else st.late = max(0, st.late - dt);
    const v = clamp(real - st.late / long);
    u = v < lands ? (v / lands) * STRIKE : STRIKE + ((v - lands) / (1 - lands)) * (1 - STRIKE);
    if (st.left) { mirror(st.flip, st.from); moment(goal, b, st.flip, u); st.at.set(mirror(st.flip, goal)); } else moment(st.at, b, st.from, u);
    const per = ((u < STRIKE ? lands / STRIKE : (1 - lands) / (1 - STRIKE)) * long);
    let now = b.feet0 || stance.feet;
    for (const s of b.steps) if (u >= s.t) { now = s.feet; if (u < s.till) hurry = max(0.05, (s.till - s.t) * per); }
    feet = st.left ? [now[1], now[0]].map(([fx, fz, ft]) => [-fx, fz, -ft]) : now;
    st.fast = u > b.fast[0] && u < b.fast[1];
  } else {
    st.fast = false;
    const k = 1 - exp(-dt * (ready ? 13 : 10));
    // He breathes, and what is heavy moves a little.
    // From one shoulder to the other what he holds goes before his chest and not through his head.
    if (st.via > 0) { st.via -= dt; const way = ACROSS[one ? "one" : "two"][st.side]; (st.left ? mirror(st.flip, way) : way).forEach((v, i) => { if (st.left ? i >= AT.other && i < AT.join : i < AT.other) goal[i] = v; }); }
    const { sway = [0, 0] } = stance, s1 = sin(st.t * sway[1]), s2 = sin(st.t * sway[1] * 0.5 + 1);
    goal[AT.hand + 1] += s1 * 0.012 * sway[0]; goal[AT.sink] += (s1 * 0.5 + 0.5) * 0.012 * sway[0]; goal[AT.trunk] += s2 * 0.03 * sway[0]; goal[AT.bend] += s1 * 0.012;
    if (!stance.two) goal[AT.other + 1] += s1 * 0.012 * sway[0];
    arms(goal, st.at, goal, k); plain(goal, st.at, goal, AT.hips, N, k);
    st.at.set(goal);
  }

  // ---------- how much of it ----------
  const w = (on, v, fast) => v + (on - v) * (1 - exp(-dt * fast)), busy = strikes || ready || move > 0.05;
  st.w = strikes ? w(1, st.w, 40) : off ? 0 : min(mine ? 1 : 0, w(mine ? (busy ? 1 : 1 - calm) : 0, st.w, 16));
  st.w2 = strikes ? w(1, st.w2, 40) : off ? 0 : w(too || (mine && (stance.two || ready || !tool)) ? (busy ? 1 : 1 - calm) : mine && !other ? 0 : 0, st.w2, 16);
  const body = max(st.w, st.w2), fights = strikes || ready;
  // His feet are his own as long as he walks. In a fight they stand, and after it they go where he stands at ease.
  const rested = !fights && calm > 0.98 && st.feet.every((f) => f.t >= 1);
  if (off || st.walk > 0.5 || (rested && !fights) || (!fights && !st.planted)) st.planted = off ? 0 : max(0, st.planted - dt * 9);
  else if (fights || st.planted) { if (!st.planted) track(r, st, o); st.planted = min(1, st.planted + dt * 12); }

  // ---------- hips and trunk ----------
  const s = st.at, m = 1 - st.planted, held = crouch * 0.24, base = r.hips.position, bob = r.torso.rotation.y;
  const yaw = s[AT.hips] * (1 - 0.72 * m), all = s[AT.hips] + s[AT.trunk] + bob * m, bend = s[AT.bend] * (1 - 0.35 * m) + (r.torso.rotation.x - 0.05) * m + crouch * 0.3 * (1 - m), lean = s[AT.lean];
  hipsQ.setFromEuler(e1.set(s[AT.tip], yaw, s[AT.roll], "YXZ"));
  if (st.planted) { steps(st, dt, o, feet, hurry); seen(st, o); }
  const hx = s[AT.aside], hz = s[AT.ahead];
  r.hips.quaternion.slerp(hipsQ, body);
  hipsQ.copy(r.hips.quaternion);
  const low = 0.92 - s[AT.sink] - held, y = st.planted ? min(low, highest(r, st.spots, hx, hz)) : base.y - s[AT.sink] * 0.5;
  base.x += (hx * st.planted - base.x) * body; base.z = hz * st.planted * body; base.y += (y - base.y) * (st.planted ? max(body * st.planted, 0) : body);
  // As the world sees it: first turned, then bent to the front and to the side, whichever way his hips look.
  trunkQ.setFromEuler(e1.set(bend, 0, lean, "XZY")).multiply(q1.setFromAxisAngle(Y, all));
  q1.copy(hipsQ).invert().multiply(trunkQ);
  r.torso.quaternion.slerp(q1, body);
  // His eyes stay with whoever is before him, as far as his neck goes.
  if (fights || body < 1) {
    headQ.setFromEuler(e1.set(0.06 + s[AT.look], 0, lean * 0.35, "YXZ")); q1.copy(hipsQ).multiply(r.torso.quaternion).invert().multiply(headQ);
    const far = 2 * acos(min(1, abs(q1.w)));
    if (far > 1.15) q1.copy(q2.identity().slerp(q1, 1.15 / far));
    r.head.quaternion.slerp(q1, fights ? body : 0);
  }
  if (st.planted) stride(r, st.spots, st.planted);

  // ---------- hands ----------
  const fist = !tool && !other, two = s[AT.join] > 0.5;
  r.fists?.(!!tool || fist || strikes, two || !!other || (fist && fights));
  const k1 = st.w, k2 = max(st.w2, s[AT.join] * st.w), j = s[AT.join];
  up3.copy(Y).applyQuaternion(q1.copy(r.hips.quaternion).multiply(r.torso.quaternion).invert());
  let far = s[AT.far];
  if (k1 > 0.001) {
    const way = spin3(s, AT.lie, line), edge = side.copy(Z).applyQuaternion(q2.fromArray(s, AT.lie));
    spot.fromArray(s, AT.hand);
    if (tool) {
      far = fit(r, 1, tool, spot, way, edge, j > 0.5 ? far : 0, s[AT.slide] * k1, r.hips.position.y, up3) || far;
      // What has been moved out of his way is where it is, also for the light behind it.
      q2.premultiply(q1.setFromUnitVectors(down.copy(Y).applyQuaternion(q2), way));
    }
    hand3.copy(spot); lie3.copy(q2); way3.copy(way);
    clasp(r, 1, spot, way, k1, s[AT.high]);
    const m1 = lay(r, 1, q3.copy(lie3), k1);
    // He has gone up along the shaft with his hand, nearer to what is heavy.
    if (m1 && s[AT.slide] > 0.004) { m1.position.set(0, -s[AT.slide] * k1, 0).applyQuaternion(m1.quaternion); r.slid = m1; }
  }
  if (k2 > 0.001) {
    spin3(s, AT.otherLie, line); q2.fromArray(s, AT.otherLie); spot.fromArray(s, AT.other);
    if (other && !two) { fit(r, 0, other, spot, line, side.copy(Z).applyQuaternion(q2), 0, 0, r.hips.position.y, up3); q2.premultiply(q1.setFromUnitVectors(down.copy(Y).applyQuaternion(q2), line)); }
    if (left) { hand3.copy(spot); lie3.copy(q2); }
    q3.copy(q2);
    if (j > 0) { spot.lerp(a1.copy(hand3).addScaledVector(way3, far), j); line.lerp(way3, j).normalize(); }
    clasp(r, 0, spot, line, k2, s[AT.high2]);
    if (other && !two) lay(r, 0, q3, k2);
  }
  // Where the end of it is in the world, for the light that follows it.
  const [from, to, aside = 0] = LINE[left ? other : tool] || [0, 0];
  st.hot = to > 0 && st.fast ? 1 : 0;
  if (st.hot) { ends(r, st.root, from, 0, o, st.dir); ends(r, st.tip, to, aside, o, st.dir); }
  return true;
}
const hand3 = V(), way3 = V(), lie3 = Q(), q3 = Q(), spin3 = (s, o, v) => v.set(0, 1, 0).applyQuaternion(q1.fromArray(s, o));
// A point of what he strikes with, so far along it and so far to its edge, in the world: above the ground he stands on.
function ends(r, v, far, edge, o, dir) {
  v.set(0, far, edge).applyQuaternion(lie3).add(hand3).applyQuaternion(r.torso.quaternion).applyQuaternion(r.hips.quaternion).add(r.hips.position);
  const c = cos(dir), n = sin(dir), { x, z } = v;
  v.x = o.x + x * c + z * n; v.z = o.z + z * c - x * n;
}
// Which way he looks in this picture: he turns faster than one sees, but he does not jump.
export const lookOf = (r, dir) => (r.bout && !r.bout.fresh ? r.bout.dir : dir);
