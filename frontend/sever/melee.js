// How he strikes, how he stands ready and how he carries it: with every weapon in its own way. What each of them does is written down in strokes.js
// as a handful of postures along the time of a blow; here they become one movement. It begins in his legs and hips, his trunk follows, the weapon
// comes last and fast, and it stops in what it has hit. His feet stand where they stand and go only in steps. Everything comes after his usual pose,
// see pose() in models.js and stand() in people3d.js, and is laid over it softly.
import * as T from "three";
import { clasp } from "./people3d.js";
import { sizeOf } from "./inhand.js";
import { ACROSS, AT, LEAD, LINE, N, STRIKE, WAYS, WOOD, kindOf, lineOf, mirror, oneHanded, readyFor, seriesOf, shapeOf, shortBy } from "./strokes.js";

const { abs, acos, atan2, ceil, cos, exp, hypot, max, min, PI: P, sin, sqrt } = Math;
const clamp = (v, a = 0, b = 1) => max(a, min(b, v)), ease = (u) => { const v = clamp(u); return v * v * (3 - 2 * v); }, turned = (a) => atan2(sin(a), cos(a));
// So many places of a blade for one picture at most, see trail().
const MANY = 18;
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
// Which posture comes next, and how far he is on the way there.
let next = 0, gone = 0;
function find(keys, u) {
  next = 0;
  while (next < keys.length - 1 && keys[next].t <= u) next++;
  const t0 = next ? keys[next - 1].t : 0, k = keys[next];
  gone = WAYS[k.way](clamp((u - t0) / max(1e-4, k.t - t0)));
}
// A blow at one moment. from: how he stood when it began. Each part of his body is a little ahead of the next one.
function moment(out, { keys, straight }, from, u) {
  find(keys, u); arms(out, next ? keys[next - 1].s : from, keys[next].s, gone, straight);
  find(keys, min(1, u + LEAD.hips)); plain(out, next ? keys[next - 1].s : from, keys[next].s, AT.hips, AT.trunk, gone);
  find(keys, min(1, u + LEAD.trunk)); plain(out, next ? keys[next - 1].s : from, keys[next].s, AT.trunk, N, gone);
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
// at: how he stands right now, from: how he stood when the blow began. w, w2, planted: how much of it lies on the one arm, on the other one and on his feet.
function bout(r) {
  return (r.bout ??= {
    at: row(), from: row(), goal: row(), flip: row(), t: 0, w: 0, w2: 0, planted: 0, walk: 0, dir: 0, was: false, fresh: true,
    // Which blow it is, how far he is with it, how long something has held him up, and how much further than usual he goes with it.
    blow: null, list: null, n: 0, struck: "", left: false, swing: 0, u: 0, since: 9, late: 0, stop: 0, more: 0, pace: 0, low: 0, short: 0, via: 0, side: 0,
    // Where each of his feet stands in the world, or is on its way to. spots: the same as he sees it. feetAt: where they ought to be, hurry: in so many seconds.
    feet: [0, 1].map(() => ({ x: 0, z: 0, turn: 0, high: 0, on: false, t: 1, long: 1, x0: 0, z0: 0, turn0: 0, high0: 0, to: [0, 0, 0] })), spots: [[0, 0, 0, 0], [0, 0, 0, 0]], wish: [[0, 0, 0], [0, 0, 0]], feetAt: REST, hurry: 0,
    // What the game wants to know of this picture: whether his blade flies (then one sees it), whether that has just begun (then one hears it), where it has been
    // since the last picture, and whether something heavy has just come down on the ground, and where. told: the blow he is at.
    flies: false, whoosh: false, seen: -1, roots: Array.from({ length: MANY }, V), tips: Array.from({ length: MANY }, V), many: 0, last: V(), thud: false, down: V(), told: { side: 0, up: 0, ahead: 1, heavy: false, n: 0 },
  });
}
// So long after a blow the next one is still the next one of a series.
const AGAIN = 0.4;
// So long he and whoever he has hit stand still, heavy and light.
export const STOP = { heavy: 0.06, light: 0.036 };
export const stopOf = (k) => (kindOf(k).heavy ? STOP.heavy : STOP.light);
// He has hit something with the blow he is at: he stands still for a moment and makes up for it afterwards, the blow takes no longer.
export function landed(r, k) { if (r.bout?.blow) r.bout.stop = stopOf(k); }
// The blow he is at, or nothing: where it goes, as he sees it, and whether it is a heavy one.
export const blowOf = (r) => (r.bout?.blow ? r.bout.told : null);

// Does the way from here to there lead through his head?
const crosses = (st, goal) => { const o = st.left ? AT.otherLie : AT.lie; spin3(st.at, o, line); spin3(goal, o, side); st.side = +((side.z < 0 && line.z >= 0 ? side.x : line.x) * (st.left ? -1 : 1) > 0); return (line.dot(side) < 0.5 || line.x * side.x < 0) && min(line.z, side.z) < 0.2; };

// Where the feet are to stand, as he sees it: [[x, z, turn], the other one].
const REST = [[-0.128 - sin(0.3) * BALL, 0.05 + cos(0.3) * BALL, -0.3], [0.112 + sin(0.2) * BALL, -0.012 + cos(0.2) * BALL, 0.2]];
function steps(st, dt, x0, z0) {
  const quick = st.hurry;
  const c = cos(st.dir), n = sin(st.dir), moves = st.feet.some((f) => f.t < 1);
  let worst = null, far = 0.055;
  st.feetAt.forEach(([x, z, turn], i) => {
    const f = st.feet[i], to = f.to;
    to[0] = x0 + x * c + z * n; to[1] = z0 + z * c - x * n; to[2] = st.dir + turn;
    // He has only just begun, or he is suddenly somewhere else.
    if (!f.on || abs(to[0] - f.x) + abs(to[1] - f.z) > 1.6) { Object.assign(f, { on: true, t: 1, x: to[0], z: to[1], turn: to[2], high: 0 }); return; }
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
function seen(st, x0, z0) { const c = cos(st.dir), n = sin(st.dir); st.feet.forEach((f, i) => { const s = st.spots[i], x = f.x - x0, z = f.z - z0; s[0] = x * c - z * n; s[1] = x * n + z * c; s[2] = turned(f.turn - st.dir); s[3] = f.high; }); }
// As he walks: there his feet are, in case he stops here.
function track(r, st, x0, z0) {
  const c = cos(st.dir), n = sin(st.dir);
  r.legs.forEach((leg, i) => { const f = st.feet[i]; foot.set(0, -SHIN, BALL).applyQuaternion(leg.low.quaternion).add(leg.low.position).applyQuaternion(leg.up.quaternion).add(leg.up.position).applyQuaternion(r.hips.quaternion).add(r.hips.position); Object.assign(f, { on: true, t: 1, x: x0 + foot.x * c + foot.z * n, z: z0 + foot.z * c - foot.x * n, turn: st.dir, high: max(0, foot.y) }); });
}

// ---------- what he holds ----------
// A thing in his fist lies as it should, however his hand is turned. lie: as his trunk sees it. Returns what it is.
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

// A dog runs lower than any blow goes that is meant for a man: he goes down into his knees and bends, and the whole blow comes down with him from his shoulders. k: how much of it, less than
// nothing for somebody who stands above him on the stairs. s: his posture, it becomes the lower one.
const tilt = Q(), bow = (u) => ease((u - 0.1) / 0.32) * (1 - ease((u - 0.64) / 0.3));
function deeper(s, k) {
  if (abs(k) < 0.001) return;
  s[AT.sink] += 0.17 * max(0, k); s[AT.bend] += 0.3 * k; s[AT.look] += 0.2 * k; s[AT.aim + 1] -= 0.62 * k;
  tilt.setFromAxisAngle(X, 0.45 * k);
  for (let i = 0; i < 2; i++) {
    const h = i ? AT.other : AT.hand, l = i ? AT.otherLie : AT.lie;
    a1.set(s[h], s[h + 1] - MID, s[h + 2]).applyQuaternion(tilt); s[h] = a1.x; s[h + 1] = a1.y + MID; s[h + 2] = a1.z;
    q4.fromArray(s, l).premultiply(tilt).toArray(s, l);
  }
}
// So much of it is needed for the blow he begins, that what hits with it comes to this height above his feet when it lands.
function downTo(st, k, crouch, high) {
  const [low, top] = lineOf(k) || [0, 0.1], h = st.left ? AT.other : AT.hand, l = st.left ? AT.otherLie : AT.lie;
  let best = 0, off = 9;
  for (let n = -5; n <= 13; n++) {
    const p = st.left ? mirror(st.flip, moment(st.goal, st.blow, mirror(st.flip, st.from), STRIKE)) : moment(st.goal, st.blow, st.from, STRIKE);
    deeper(p, n / 10);
    const y = 0.92 - p[AT.sink] - crouch * 0.24;
    trunkQ.setFromEuler(e1.set(p[AT.bend] + crouch * 0.3, 0, p[AT.lean], "XZY")).multiply(q1.setFromAxisAngle(Y, p[AT.hips] + p[AT.trunk])); q2.fromArray(p, l);
    spin3(p, l, line); onTarget(p, spot.fromArray(p, h), line, q2, trunkQ, p[AT.aside], y, p[AT.ahead]);
    const d = abs(spot.addScaledVector(line, (low + top) / 2).applyQuaternion(trunkQ).y + y - high);
    if (d < off - 0.01) { off = d; best = n / 10; }
  }
  return best;
}
// A long thing he takes further up the nearer somebody is, or it would stand out of his back by a metre. to: so far before him it ends otherwise, gap: how far away he is.
const shorter = (k, to, gap) => { const top = shapeOf(k)?.[1] || 0; return top > 1.3 && gap > 0 ? clamp(to - gap, 0, top * 0.48) / sizeOf(k) : 0; };
// A thrust stays on its target, whatever his trunk does meanwhile. hand, line, lie: where it is and how it lies, as his trunk sees it. turn: how his trunk is turned, x, y, z: where
// his hips are.
function onTarget(s, hand, line, lie, turn, x, y, z) {
  const k = s[AT.aims];
  if (k < 0.001) return;
  a1.fromArray(s, AT.aim); a1.x -= x; a1.y -= y; a1.z -= z;
  b1.copy(line).lerp(a1.applyQuaternion(q4.copy(turn).invert()).sub(hand).normalize(), k).normalize();
  lie.premultiply(q4.setFromUnitVectors(line, b1)); line.copy(b1);
}

// Nothing he holds goes through himself: it is pushed out of his trunk (an oval column), his head (a ball) and the largest backpack (a box), as his
// trunk sees them. And both his arms are only so long.
const ARM = 0.562, OTHER = 0.57, NEAR = 0.17, WIDE = 0.205, DEEP = 0.172, SKULL = 0.158, PACK = [-0.28, 0.23, 0.02, 0.7, -0.47, -0.13], out3 = V(), n3 = V(), p3 = V(), up3 = V();
// How deep a point is in there, and the way out of it.
function depth(p, head, out) {
  let d = 0;
  if (p.y > -0.12 && p.y < 0.52) {
    const e = hypot(p.x / WIDE, p.z / DEEP);
    if (e < 1) { const x = p.x / WIDE / WIDE, z = p.z / DEEP / DEEP, n = hypot(x, z) || 1; d = min((1 - e) * hypot(p.x, p.z) / max(e, 0.05), DEEP); if (e > 0.05) out.set(x / n, 0, z / n); else out.set(0, 0, 1); }
  }
  const h = SKULL - p3.copy(p).sub(head).length();
  if (h > d) { d = h; out.copy(p3).normalize(); }
  const left = p.x - PACK[0], right = PACK[1] - p.x, up = PACK[3] - p.y, back = p.z - PACK[4];
  if (left > 0 && right > 0 && p.y > PACK[2] && up > 0 && back > 0 && p.z < PACK[5]) { const l = min(left, right, up, back); if (l > d) { d = l; out.set(l === left ? -1 : l === right ? 1 : 0, l === up ? 1 : 0, l === back ? -1 : 0); } }
  return d;
}
// A point of what he holds, so far along it and so far to its edge. deep: how deep the worst of them is in him so far.
let deep = 0;
function probe(hand, line, edge, head, y, z) { a1.copy(hand).addScaledVector(line, y); if (z) a1.addScaledVector(edge, z); const d = depth(a1, head, n3); if (d > deep) { deep = d; out3.copy(n3); } }
// How long an arm is too long or too short.
const beyond = (l, most) => (l > most ? l - most : l < NEAR ? l - NEAR : 0);
// Along the shaft, the closer to his hand the closer together: there it is near him. Below it: parts of its end there.
const BELOW = [1, 0.7, 0.4], ABOVE = [0.06, 0.14, 0.24, 0.36, 0.5, 0.66, 9];
// hand, line: where it is and which way it points, edge: where its edge looks. far: how far along it his other hand lies, 0 for with one. slide: so far he has gone up along
// it, high, up: how high his belt is and where up is for his trunk. Returns how far along it his other hand can reach.
function fit(r, i, k, hand, line, edge, far, slide, high, up) {
  const shape = shapeOf(k);
  if (!shape) return far;
  const low = shape[0] - slide, top = shape[1] - slide, own = r.arms[i].up.position, other = r.arms[1 - i].up.position, head = b1.set(0, 0.145, 0.01).applyQuaternion(r.head.quaternion).add(r.head.position);
  let on = far;
  for (let turn = 0; turn < 5; turn++) {
    // Nothing goes into the ground.
    const end = high + up.dot(p3.copy(hand).addScaledVector(line, top)) - 0.05;
    if (end < 0) line.addScaledVector(up, (-1.1 * end) / top).normalize();
    deep = 0;
    for (let n = 0; n < BELOW.length; n++) probe(hand, line, edge, head, low * BELOW[n], 0);
    for (let n = 0; n < ABOVE.length; n++) { probe(hand, line, edge, head, min(ABOVE[n], top), 0); if (ABOVE[n] >= top) break; }
    for (let n = 2; n < shape.length; n++) probe(hand, line, edge, head, shape[n][0] - slide, shape[n][1]);
    if (deep > 0) hand.addScaledVector(out3, deep);
    let moved = deep > 0;
    if (far) {
      // His other hand slides along it to where his arm ends.
      a1.copy(hand).sub(other);
      const b = a1.dot(line), c = b * b - a1.lengthSq() + OTHER * OTHER;
      on = c > 0 ? min(far, max(0.07, sqrt(c) - b)) : clamp(-b, 0.07, far);
      const l = a1.addScaledVector(line, on).length(), d = beyond(l, OTHER);
      if (d) { hand.addScaledVector(a1, -d / l); moved = true; }
    }
    const l = a1.copy(hand).sub(own).length(), d = beyond(l, ARM);
    if (d) hand.addScaledVector(a1, -d / l);
    if (!moved) break;
  }
  return on;
}

// ---------- all of it ----------
// At this part of a blow it hits, in the game as well as here.
const LANDS = 0.48;
export const landsAt = (k) => kindOf(k).lands ?? LANDS;
// So far before him stands whom he reaches without a longer step, see WOOD in strokes.js for a tree. NECK: and whom he takes out of the dark.
const arms2 = (k) => 0.75 + (shapeOf(k)?.[1] ?? 0.1) * 0.8;
const NECK = 0.7, bump = (u) => ease((u - 0.28) / 0.2) * (1 - ease((u - 0.68) / 0.24)), near = (u) => ease((u - 0.06) / 0.32) * (1 - ease((u - 0.72) / 0.28));
// r: his rig, after his usual pose. dt: seconds since the last time. tool, other: what is in the one hand and in the other one, as names. swing, long: so many
// seconds of so many are left of the blow, left: he strikes with the other hand, lands: at this part of it it hits. gap: how far away is whom or what he strikes at. work:
// "tree" or "ore", dark: nobody has noticed him. high: so high above his own feet it has to land, if that is not where a man has his chest. ready: somebody is near, and before him so far away. calm: how much he stands at ease, then somebody else says how. move, phase, crouch: as in
// pose(). x, z, dir: where he is and where he looks. off: his hands are needed for something else. sharp: he is drawn looking where dir says at once. now: a single
// moment, nothing of it comes softly. Returns whether anything of him belongs to it.
export function fight(r, dt, { tool = "", other = "", swing = 0, long = 1, left = false, lands = LANDS, gap = 0, work = "", dark = false, high = 0, near: close = 9, ready = false, calm = 0, move = 0, phase = 0, crouch = 0, x = 0, z = 0, dir = 0, off = false, sharp = false, now = false }) {
  const st = bout(r), strikes = swing > 0 && !off, struck = left ? other : tool, one = left || oneHanded(tool, other), fights = strikes || (ready && !off);
  const mine = !off && (strikes || (tool ? kindOf(tool).own : ready)), too = !off && !!other && kindOf(other).own;
  st.t += dt; st.since += dt; st.whoosh = st.thud = false;
  if (!mine && !too && (off || (st.w < 0.01 && st.w2 < 0.01 && !st.planted))) { leave(r); return false; }
  // The heaviest thing he only takes down when he stops.
  const stands = fights && (strikes || !kindOf(tool).hauled || st.walk < 0.4), stance = readyFor(tool, other, one, stands);
  // ---------- which blow ----------
  if (!strikes) {
    if (st.blow) { st.since = 0; st.via = crosses(st, stance.s) ? 0.16 : 0; st.blow = null; }
    st.swing = st.late = st.stop = 0; st.flies = false;
  } else if (swing > st.swing || !st.blow || st.struck !== struck || st.left !== left) {
    const list = seriesOf(struck, { one, work, dark, other: left ? tool : other }), again = st.list === list && (st.blow || st.since < AGAIN);
    st.n = again ? (st.n + 1) % list.length : 0;
    st.list = list; st.blow = list[st.n]; st.left = left; st.struck = struck; st.late = st.u = st.via = 0; st.flies = false;
    st.from.set(st.fresh ? stance.s : st.at);
    // Is it over his shoulder already, he strikes from there.
    if (st.blow.over) { spin3(st.from, AT.lie, line); if (line.y > 0.2 && line.z < -0.2) st.blow = st.blow.over; }
    st.low = high && !work && !dark ? downTo(st, struck, crouch, high) : 0;
    const [aside, up, ahead] = st.blow.dir;
    Object.assign(st.told, { side: left ? -aside : aside, up, ahead, heavy: !!kindOf(struck).heavy, n: st.n });
  }
  st.swing = swing;
  if (st.fresh) { st.fresh = false; st.dir = dir; for (const f of st.feet) f.on = false; st.at.set(stance.s); }
  st.was = true;
  // He turns to whom he strikes at, he does not jump.
  const turn = turned(dir - st.dir);
  st.dir = sharp || abs(turn) < 0.002 ? dir : dir - turn * exp(-dt * 28);
  st.walk += (clamp((move - 0.04) * 6) - st.walk) * min(1, dt * 14);

  // ---------- how he stands ----------
  st.feetAt = fights ? stance.feet : REST; st.hurry = st.more = st.pace = 0;
  st.short = work || dark ? 0 : strikes ? shorter(struck, arms2(struck) - 0.1, gap) : fights ? shorter(tool, (shapeOf(tool)?.[1] || 0) + 0.12, close) : 0;
  if (strikes) swung(st, dt, stance, swing, long, lands, !gap || work === "ore" ? 0 : work ? clamp(gap - WOOD + shortBy(struck), -0.34, 0.4) : dark ? clamp(gap - NECK + shortBy(struck), 0, 0.55) : clamp(gap - arms2(struck), -0.1, 0.4), work || dark);
  else standing(st, dt, stance, one, stands);

  // ---------- how much of it ----------
  const rest = fights || move > 0.05 ? 1 : 1 - calm, soft = (v, to) => (off ? 0 : now ? to : v + (to - v) * (1 - exp(-dt * (strikes ? 40 : 16))));
  st.w = soft(st.w, mine ? rest : 0);
  st.w2 = soft(st.w2, strikes || too || (mine && !other && (stance.two || ready)) ? rest : 0);
  const k = max(st.w, st.w2);
  // He stands at ease, or his hands hang empty: that is not from here.
  if (k < 0.002 && !fights && !st.planted) { leave(r); return false; }
  // His feet are his own as long as he walks. In a fight they stand, and after it they go where he stands at ease.
  if (off || st.walk > 0.5 || (!fights && (!st.planted || (calm > 0.98 && st.feet.every((f) => f.t >= 1))))) st.planted = off ? 0 : max(0, st.planted - dt * 9);
  else { if (!st.planted) track(r, st, x, z); st.planted = now ? 1 : min(1, st.planted + dt * 12); }
  if (st.planted) { steps(st, dt, x, z); seen(st, x, z); }

  // Out of the dark he comes up from his knees, close behind him.
  body(r, st, k, strikes && dark ? crouch * (1 - 0.75 * near(st.u)) : crouch, fights);
  const step = sin(phase) * move * (stance.swing || 0);
  held(r, st, tool, other, left, fights, step);
  if (st.flies) trail(r, st, struck, crouch, x, z); else st.seen = -1;
  if (st.thud) toWorld(st, st.down.set(0, shapeOf(struck)?.[1] ?? 0, 0).applyQuaternion(lie3).add(hand3).applyQuaternion(r.torso.quaternion).applyQuaternion(r.hips.quaternion).add(r.hips.position), x, z);
  return true;
}
// In the middle of a blow.
// how: nothing for a fight, "tree" or "ore" for work, true for out of the dark.
function swung(st, dt, stance, swing, long, lands, far, how) {
  const b = st.blow, s = st.at;
  // Something has stopped him: he stands as he stood when it hit, and makes up for it with double speed.
  if (st.stop > 0) { st.stop -= dt; st.late = max(0, (1 - lands) * long - swing); } else st.late = max(0, st.late - dt);
  const v = clamp(1 - (swing + st.late) / long), before = v < lands, u = before ? (v / lands) * STRIKE : STRIKE + ((v - lands) / (1 - lands)) * (1 - STRIKE), flies = u > b.fast[0] && u < b.fast[1] && !!LINE[st.struck];
  if (st.left) mirror(s, moment(st.goal, b, mirror(st.flip, st.from), u)); else moment(s, b, st.from, u);
  // Whoever stands further away is reached with a longer step. To work he stands where he needs to all the time, and out of the dark he is there before he strikes.
  deeper(s, st.low * bow(u)); s[AT.slide] += st.short * near(u);
  st.more = far * (how === true ? near(u) : how ? 1 : bump(u)); st.pace = st.more * (how ? 1 : 0.8); s[AT.ahead] += st.pace;
  let feet = b.feet0 || stance.feet;
  for (const o of b.steps) if (u >= o.t) { feet = o.feet; if (u < o.till) st.hurry = max(0.05, ((o.till - o.t) * (before ? lands / STRIKE : (1 - lands) / (1 - STRIKE))) * long); }
  for (let i = 0; i < 2; i++) { const f = feet[i], w = st.wish[st.left ? 1 - i : i], m = st.left ? -1 : 1; w[0] = m * f[0]; w[1] = f[1] + st.more * ((how && how !== true) || f[1] >= feet[1 - i][1] ? 1 : 0.3); w[2] = m * f[2]; }
  st.feetAt = st.wish;
  st.whoosh = u > b.fast[0] && st.u <= b.fast[0]; st.flies = flies;
  st.thud = !!b.ground && u >= b.ground && st.u < b.ground;
  st.u = u;
}
// Before it, after it, and when he walks.
function standing(st, dt, { s: to, two, sway: [much, fast] }, one, ready) {
  const k = 1 - exp(-dt * (ready ? 13 : 10)), goal = st.goal, a = sin(st.t * fast), b = sin(st.t * fast * 0.5 + 1);
  goal.set(to);
  // From one shoulder to the other what he holds goes before his chest and not through his head.
  if (st.via > 0) { st.via -= dt; const way = ACROSS[one ? "one" : "two"][st.side], o = st.left ? mirror(st.flip, way) : way; for (let i = st.left ? AT.other : 0, n = i + 7; i < n; i++) goal[i] = o[i]; }
  // He breathes, and what is heavy moves a little.
  goal[AT.hand + 1] += a * 0.012 * much; goal[AT.sink] += (a * 0.5 + 0.5) * 0.012 * much; goal[AT.trunk] += b * 0.03 * much; goal[AT.bend] += a * 0.012 * much;
  if (!two) goal[AT.other + 1] += a * 0.012 * much;
  goal[AT.slide] += st.short;
  arms(st.at, st.at, goal, k); plain(st.at, st.at, goal, AT.hips, N, k);
}
// Hips, trunk, head and legs. k: how much of it.
function body(r, st, k, crouch, fights) {
  // on: how much his feet stand. While he walks his hips belong to his legs, and his shoulders do what is left.
  // veer: meanwhile they may go beside him, see sidle() in models.js.
  const s = st.at, on = st.planted, m = 1 - on, veer = (r.veer || 0) * m, base = r.hips.position, lean = s[AT.lean], yaw = s[AT.hips] + s[AT.trunk] + r.torso.rotation.y * m + veer, bend = s[AT.bend] * (1 - 0.35 * m) + (r.torso.rotation.x - 0.05) * m + crouch * 0.3 * on;
  hipsQ.copy(r.hips.quaternion.slerp(hipsQ.setFromEuler(e1.set(s[AT.tip], s[AT.hips] * (1 - 0.72 * m) + veer, s[AT.roll], "YXZ")), k));
  const y = on ? min(0.92 - s[AT.sink] - crouch * 0.24, highest(r, st.spots, s[AT.aside], s[AT.ahead])) : base.y - s[AT.sink] * 0.5;
  base.x += (s[AT.aside] * on - base.x) * k; base.z = s[AT.ahead] * on * k; base.y += (y - base.y) * k * (on || 1);
  // As the world sees it: first turned, then bent to the front and to the side, whichever way his hips look.
  trunkQ.setFromEuler(e1.set(bend, 0, lean, "XZY")).multiply(q1.setFromAxisAngle(Y, yaw));
  r.torso.quaternion.slerp(q1.copy(hipsQ).invert().multiply(trunkQ), k);
  // His eyes stay with whoever is before him, as far as his neck goes.
  if (fights) {
    headQ.setFromEuler(e1.set(0.06 + s[AT.look], 0, lean * 0.35, "YXZ")); q1.copy(hipsQ).multiply(r.torso.quaternion).invert().multiply(headQ);
    const far = 2 * acos(min(1, abs(q1.w)));
    if (far > 1.15) q1.copy(q2.identity().slerp(q1, 1.15 / far));
    r.head.quaternion.slerp(q1, k);
  }
  if (on) stride(r, st.spots, on);
}
// Both arms, and what is in his hands. step: how far it goes along with his steps.
function held(r, st, tool, other, left, fights, step) {
  const s = st.at, bare = !tool && !other, j = s[AT.join], two = j > 0.5, k1 = st.w, k2 = max(st.w2, j * k1);
  r.fists?.(!!tool || (bare && fights), two || !!other || (bare && fights));
  const { x, y, z } = r.hips.position; trunkQ.copy(r.hips.quaternion).multiply(r.torso.quaternion); up3.copy(Y).applyQuaternion(q1.copy(trunkQ).invert());
  // Both are told along the drawing: how far along it his other hand lies, and how far up he has gone.
  const u = sizeOf(tool), slide = s[AT.slide] * u;
  let far = s[AT.far] * u;
  if (k1 > 0.001) {
    spin3(s, AT.lie, line); lie3.fromArray(s, AT.lie); hand3.fromArray(s, AT.hand); hand3.z += step;
    if (!left) onTarget(s, hand3, line, lie3, trunkQ, x, y, z);
    // What has been moved out of his way is where it is.
    if (tool) { far = fit(r, 1, tool, hand3, line, side.copy(Z).applyQuaternion(lie3), two ? far : 0, slide * k1, y, up3) || far; lie3.premultiply(q1.setFromUnitVectors(down.copy(Y).applyQuaternion(lie3), line)); }
    way3.copy(line);
    clasp(r, 1, spot.copy(hand3), line, k1, s[AT.high]);
    const m = lay(r, 1, lie3, k1);
    // He has gone up along the shaft with his hand, nearer to what is heavy.
    if (m && slide > 0.004) { m.position.set(0, -slide * k1, 0).applyQuaternion(m.quaternion); r.slid = m; }
  }
  if (k2 > 0.001) {
    spin3(s, AT.otherLie, line); q3.fromArray(s, AT.otherLie); spot.fromArray(s, AT.other);
    if (left) onTarget(s, spot, line, q3, trunkQ, x, y, z);
    if (other && !two) { spot.z -= step; fit(r, 0, other, spot, line, side.copy(Z).applyQuaternion(q3), 0, 0, y, up3); q3.premultiply(q1.setFromUnitVectors(down.copy(Y).applyQuaternion(q3), line)); }
    if (left) { hand3.copy(spot); lie3.copy(q3); }
    if (j > 0) { spot.lerp(a1.copy(hand3).addScaledVector(way3, far), j); line.lerp(way3, j).normalize(); }
    clasp(r, 0, spot, line, k2, s[AT.high2]);
    if (other && !two) lay(r, 0, q3, k2);
  }
}
// Where his blade has been since the last picture, for the light that follows it: a place for every hand's breadth of its way, or a fast blow would have corners.
function trail(r, st, struck, crouch, x, z) {
  const from = st.seen < 0 ? st.u - 0.01 : st.seen;
  blade(r, st, struck, crouch, x, z, st.u, 0);
  const n = (st.many = st.seen < 0 ? 1 : clamp(ceil(st.last.distanceTo(st.tips[0]) / 0.14), 1, MANY));
  for (let i = 0; i < n; i++) blade(r, st, struck, crouch, x, z, from + ((st.u - from) * (i + 1)) / n, i);
  st.last.copy(st.tips[n - 1]); st.seen = st.u;
}
// Where it is at the moment u of this blow.
function blade(r, st, struck, crouch, x, z, u, i) {
  const [low, top, wide = 0] = lineOf(struck), h = st.left ? AT.other : AT.hand, l = st.left ? AT.otherLie : AT.lie, p = st.left ? mirror(st.flip, moment(st.goal, st.blow, mirror(st.flip, st.from), u)) : moment(st.goal, st.blow, st.from, u);
  deeper(p, st.low * bow(u));
  const slid = (p[AT.slide] + (st.left ? 0 : st.short * near(u))) * sizeOf(struck);
  trunkQ.setFromEuler(e1.set(p[AT.bend] + crouch * 0.3, 0, p[AT.lean], "XZY")).multiply(q1.setFromAxisAngle(Y, p[AT.hips] + p[AT.trunk])); q2.fromArray(p, l);
  spin3(p, l, line); onTarget(p, spot.fromArray(p, h), line, q2, trunkQ, p[AT.aside], r.hips.position.y, p[AT.ahead] + st.pace);
  for (let e = 0; e < 2; e++) {
    const v = (e ? st.tips : st.roots)[i].set(0, (e ? top : low) - slid, e ? abs(wide) : min(0, wide)).applyQuaternion(q2);
    v.x += p[h]; v.y += p[h + 1]; v.z += p[h + 2]; v.applyQuaternion(trunkQ);
    v.x += p[AT.aside]; v.y += r.hips.position.y; v.z += p[AT.ahead] + st.pace;
    toWorld(st, v, x, z);
  }
}
function toWorld(st, v, x0, z0) { const c = cos(st.dir), n = sin(st.dir), { x, z } = v; v.x = x0 + x * c + z * n; v.z = z0 + z * c - x * n; return v; }
// Nothing of him belongs to it any more: how his hips are turned nobody else would put right. Only when he holds a gun again that has been said already, see gunhold.js.
export function leave(r) {
  const st = r.bout;
  if (!st || !st.was) return;
  st.was = false; st.fresh = true; st.w = st.w2 = st.planted = st.walk = 0; st.blow = null; st.flies = false; st.since = 9;
  if (r.held) return;
  r.hips.rotation.x = 0; r.hips.rotation.y = r.veer || 0; r.hips.position.z = 0;
}
const hand3 = V(), way3 = V(), lie3 = Q(), q3 = Q(), spin3 = (s, o, v) => v.set(0, 1, 0).applyQuaternion(q1.fromArray(s, o));
// Which way he looks in this picture: he turns faster than one sees, but he does not jump.
export const lookOf = (r, dir) => (r.bout && !r.bout.fresh ? r.bout.dir : dir);
