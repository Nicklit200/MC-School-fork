// What one thumb can do: carry something to its glowing place, strike when the ring closes, press and hold, turn, pull, draw
// along. Every one of them is a small story of its own (a generator: it gets the seconds of every picture), all of them forgive
// everything, and each tells in k.want what it waits for: for the small hand that shows it, and for the robot of the tests.
// What is built with them is in chores.js.
import * as T from "three";
import { V, around, against, Hand } from "./palms.js";

const P = Math.PI, { sin, cos, max, min, abs, hypot, exp, sign } = Math;
export const ease = (u) => u * u * (3 - 2 * u), out = (u) => 1 - (1 - u) ** 3, hard = (u) => u * u, clamp = (v, a = 0, b = 1) => max(a, min(b, v)), span = (v, a, b) => clamp((v - a) / (b - a));
const I = new T.Quaternion(), M = new T.Matrix4();
// What he has done another day is done at once and without a picture: everything below knows it, see story() in handiwork.js.
export const past = { on: false };
// How fast everything goes that goes by itself: at furnace and saw the faster the more often he has done it, see crafts.js, elsewhere as it is.
export const tempo = { of: 1 };
// So long something takes: fn gets 0 to 1.
export function* over(sec, fn) { if (past.on) return void fn(1, sec); let t = 0; while (t < sec) { t += (yield) * tempo.of; fn(min(1, t / sec), t); } }
export function* wait(sec) { if (past.on) return; let t = 0; while (t < sec) t += (yield) * tempo.of; }
// Two stories at the same time, until both are over.
export function* both(...list) { let live = [...list]; for (const g of live) g.next(); while (live.length) { const dt = yield; live = live.filter((g) => !g.next(dt).done); } }
// Turned so that y points along axis and -z along front, as the tools are drawn.
export function facing(axis, front) { const y = V().copy(axis).normalize(), z = V().copy(front).negate(), x = V().crossVectors(y, z).normalize(); z.crossVectors(x, y); return new T.Quaternion().setFromRotationMatrix(M.makeBasis(x, y, z)); }

// A tool in a hand: at: where the hand holds it, axis: to the side of the thumb, front: what it works towards.
export function wield(k, h, name, at, axis, front, pose = "fist", deep = 0.03, ahead = 0.028) {
  const t = k.tool(name), [p, q] = around(at, axis, h.elbow, h.side, deep, ahead);
  h.aim(p, q, pose);
  t.visible = true;
  t.userData.goal = { p: at, q: facing(axis, front) };
  t.userData.hand = h;
  return t;
}

// ---------- carry ----------
// put(p, q): moves the thing. from, to: { p, q }: where it is offered to him, and where it belongs. hold(p, q, near): where his
// hands are on it. n: the wall or floor looks this way. ghost: its glowing place. near: from here it is drawn there by itself.
export function* carry(k, o) {
  const { thumb } = k, { from, to, n } = o, near = o.near || 0.17, p = from.p.clone(), q = from.q.clone(), goal = V(), off = V(), vel = V(), was = V(), lean = new T.Quaternion(), ax = V(), grip = o.grip || V(), face = V().copy(to.p).add(grip).addScaledVector(n, o.lift ?? 0.07), g1 = V(), g2 = V();
  let held = false, t = 0, fly = false;
  if (past.on) { o.put(to.p, to.q); return void o.seat?.(to.p); }
  const place = (Q1 = q) => { o.put(p, Q1); o.hold?.(p, Q1, clamp(1 - p.distanceTo(to.p) / 0.6)); };
  k.play(o.take || "hand-lift", 0.8);
  k.glow(o.ghost, true);
  for (;;) {
    const dt = yield;
    t += dt;
    k.want = { how: "drag", from: k.safe(g1.copy(p).add(grip)), to: g2.copy(to.p).add(grip), free: t > 0.12 };
    was.copy(p);
    if (thumb.hit) {
      const m = k.ray(thumb.x, thumb.y, face, n);
      held = true;
      off.copy(p).add(grip).sub(m);
      // He may simply touch the place itself.
      const a = k.pixels(g2), d = hypot(a[0] - thumb.x, a[1] - thumb.y);
      fly = d < 48 && off.length() > 0.12;
      if (off.length() > 0.42) off.setLength(0.42);
    }
    if (held && !thumb.down) { held = false; if (fly || p.distanceTo(to.p) < near * 2.4) break; }
    if (held) {
      off.multiplyScalar(exp(-dt * 5));
      goal.copy(k.ray(thumb.x, thumb.y - (o.above ?? 26), face, n)).add(off).sub(grip);
      if (fly) goal.copy(to.p);
      const d = goal.distanceTo(to.p), w = 0.86 * span(d, near * 2.4, near * 0.8);
      goal.lerp(to.p, w);
      p.lerp(goal, 1 - exp(-dt * 15));
      if (p.distanceTo(to.p) < near * 0.6) break;
    } else { goal.copy(from.p).addScaledVector(k.up, 0.008 * sin(t * 2.1)); p.lerp(goal, 1 - exp(-dt * 5)); }
    // It leans into the way it goes.
    vel.lerp(goal.copy(p).sub(was).divideScalar(max(dt, 0.004)), 1 - exp(-dt * 9));
    q.slerpQuaternions(from.q, to.q, span(p.distanceTo(to.p), near * 3.2, near * 0.6));
    ax.crossVectors(k.up, vel);
    const a = min(0.16, ax.length() * 0.09) * (o.stiff ?? 1);
    lean.setFromAxisAngle(ax.length() > 1e-4 ? ax.normalize() : k.up, a);
    place(lean.multiply(q));
    o.move?.(p);
  }
  // The last bit goes by itself, and it sits.
  k.want = null;
  k.glow(o.ghost, false);
  const a = p.clone(), b = q.clone(), high = o.high ?? 0.05;
  yield* over(o.sec || 0.17, (u) => { const w = ease(u); p.lerpVectors(a, to.p, w).addScaledVector(o.hop || n, high * sin(min(1, u * 1.15) * P) * (u < 0.87 ? 1 : 0)); q.slerpQuaternions(b, to.q, w); place(); o.move?.(p); });
  p.copy(to.p);
  q.copy(to.q);
  place();
  k.play(o.sound || "hand-board", o.loud || 1);
  k.jolt(o.weight ?? 0.5, n);
  k.buzz(o.weight > 0.8 ? 18 : 9);
  o.seat?.(p);
}

// ---------- strike ----------
// at: what he strikes, axis: how the handle lies, front: where the blow goes. show(deep, bent): how the nail looks.
// Three good blows; a crooked one takes one more. There is nothing he can lose.
export function* strike(k, o) {
  const { thumb, right } = k, name = o.tool || "hammer", need = o.blows || 3, HEAD = V(...({ hammer: [0, 0.193, -0.083], sledge: [0, 0.418, -0.107], mallet: [0, 0.187, -0.066], smith: [0, 0.235, -0.068] }[name])), axis = V().copy(o.axis).normalize(), front = V().copy(o.front).normalize(), swing = V().crossVectors(axis, front).normalize(), q0 = facing(axis, front), at = V(), a1 = V(), f1 = V(), turn = new T.Quaternion();
  let deep = 0, blows = 0, bent = 0, s = 0.25, t = 0, T0 = o.beat || 0.66, tries = 0;
  const T1 = T0 + 0.16, big = o.swing || 1.12, pose = () => {
    const target = o.at(deep);
    turn.setFromAxisAngle(swing, -s * big);
    a1.copy(axis).applyQuaternion(turn); f1.copy(front).applyQuaternion(turn);
    at.copy(HEAD).applyQuaternion(q0).negate().add(target).addScaledVector(front, -(0.012 + (o.back || 0.09)) * s).addScaledVector(axis, 0.03 * s);
    if (o.bend) at.addScaledVector(o.bend, s);
    wield(k, right, name, at, a1, f1, "fist", o.deep, o.ahead);
    if (o.both) { const l = k.left, [p, q] = around(at.clone().addScaledVector(a1, -0.3), a1, l.elbow, -1); l.aim(p, q, "fist"); }
  };
  if (past.on) { o.show(1, 0); return void o.blow?.(1, true); }
  right.stiff = 30;
  pose();
  for (;;) {
    const dt = (yield) * tempo.of;
    t += dt;
    if (t > T1) { t = 0; if (tries++ > 2) k.nudge = true; }
    // Whoever has done it a few times strikes as he likes: every blow is a good one.
    const u = min(1, t / T0), hot = abs(t - T0) < 0.17 * tempo.of;
    s += (0.35 + 0.65 * ease(min(1, u * 1.5)) - s) * (1 - exp(-dt * 16));
    pose();
    k.ring(o.at(deep), u, hot);
    k.want = { how: "tap", at: o.at(deep), good: hot, due: max(0, T0 - t) / tempo.of };
    if (!thumb.hit) continue;
    const good = hot || thumb.easy || tempo.of > 1.3, s0 = s;
    k.ring(null);
    k.want = null;
    yield* over(0.062, (w) => { s = s0 * (1 - hard(w)); pose(); });
    s = 0;
    if (good) { blows++; bent *= 0.25; } else { bent = clamp(bent + (thumb.x > k.pixels(o.at(deep))[0] ? -1 : 1) * 0.42, -0.6, 0.6); blows += 0.34; }
    deep = min(1, blows / need);
    const last = blows > need - 0.36;
    if (last) deep = 1;
    o.show(deep, last ? 0 : bent);
    o.blow?.(deep, good);
    k.play(good || o.dull ? (last ? o.last || "hand-flush" : o.sound || "hand-nail") : "hand-bent", 1, deep);
    k.jolt((good ? 0.75 : 0.4) * (o.force || 1), V().copy(front).negate(), 1);
    k.buzz(good ? 14 : 7);
    k.burst(o.at(deep), V().copy(front).negate(), good ? 9 : 5, o.spark || "steel");
    pose();
    k.halt(good ? 0.045 : 0.02);
    // It springs back.
    yield* over(0.1, (w) => { s = 0.36 * out(w); pose(); });
    if (last) break;
    t = T0 * 0.12;
  }
  right.stiff = 14;
}

// ---------- press and hold ----------
// step(u, dt, on): what happens meanwhile. sec: so long it takes him.
export function* press(k, o) {
  if (past.on) return void o.step(1, 0, false, 0);
  let u = 0, t = 0;
  for (;;) {
    const dt = yield, on = k.thumb.down;
    t += dt;
    k.want = { how: "hold", at: o.at(u), u };
    k.mark(o.at(u), on ? u : 0, on);
    if (on) u = min(1, u + dt / (o.sec || 1.4));
    o.step(u, dt, on, t);
    if (u >= 1) break;
  }
  k.want = null;
  k.mark(null);
}

// ---------- turn ----------
// Around the middle, or simply to and fro: every way he goes counts. rounds: how far.
export function* turning(k, o) {
  if (past.on) return void o.step(1, 0, false);
  const { thumb } = k, all = (o.rounds || 1.5) * 2 * P;
  let sum = 0, a0 = null, notch = 0, x = 0, y = 0;
  for (;;) {
    const dt = yield, [cx, cy] = k.pixels(o.at);
    k.want = { how: "turn", at: o.at, r: o.r || 46, dir: o.dir || 1 };
    k.mark(o.at, sum / all, thumb.down);
    if (thumb.hit || !thumb.down) { a0 = null; x = thumb.x; y = thumb.y; }
    if (thumb.down) {
      const dx = thumb.x - cx, dy = thumb.y - cy, r = hypot(dx, dy), a = Math.atan2(dy, dx), way = hypot(thumb.x - x, thumb.y - y);
      let d = way / 52;
      if (a0 !== null && r > 14) { let v = a - a0; if (v > P) v -= 2 * P; if (v < -P) v += 2 * P; d = max(abs(v), way / 90); }
      a0 = a; x = thumb.x; y = thumb.y;
      sum += min(d, dt * 13);
    }
    const u = clamp(sum / all);
    o.step(u, dt, thumb.down);
    if (Math.floor(sum / (o.notch || 0.62)) > notch) { notch = Math.floor(sum / (o.notch || 0.62)); k.play(o.sound || "hand-notch", 0.8, u); k.buzz(5); }
    if (u >= 1) break;
  }
  k.want = null;
  k.mark(null);
  k.play(o.last || "hand-tight");
  k.jolt(0.45, k.front);
  k.buzz(14);
}

// ---------- pull ----------
// Downwards, as often as it takes: step(u, dt, held, hand): u: how far all of it is, hand: how far this pull is, from 0 to 1.
// pulls: how many, long: so many points one of them has. any: it counts whichever way he goes, and a thumb that still lies there from before begins where it is now.
export function* pull(k, o) {
  if (past.on) return void o.step(1, 0, false, 0);
  const { thumb } = k, all = o.pulls || 3, long = o.long || 105, dir = o.dir || [0, 1];
  let sum = 0, base = 0, now = 0, t = 0, { x: x0, y: y0 } = thumb;
  for (;;) {
    const dt = yield;
    t += dt;
    // Wherever he takes hold: there has to be room for the whole pull.
    const grab = k.safe(o.at, dir[0] * long * 1.15, dir[1] * long * 1.15);
    k.want = { how: "pull", at: grab, dir, long: long * 1.15, free: t > 0.1 };
    if (thumb.hit) { base = sum; now = 0; x0 = thumb.x0; y0 = thumb.y0; k.play(o.grab || "hand-lift", 0.5); }
    if (thumb.down) {
      const d = o.any ? hypot(thumb.x - x0, thumb.y - y0) : (thumb.x - thumb.x0) * dir[0] + (thumb.y - thumb.y0) * dir[1], v = clamp(d / long, 0, 1.15), want = base + max(now, min(v, 1));
      const was = Math.floor(sum * (o.notch || 4));
      now = max(now, min(v, 1));
      sum += (want - sum) * (1 - exp(-dt * 13));
      if (Math.floor(sum * (o.notch || 4)) > was) { k.play(o.sound || "hand-rope", 0.8); k.buzz(6); }
    } else { if (now > 0) { base = sum = Math.max(sum, base + (now > 0.8 ? 1 : now)); if (now > 0.8) sum = Math.min(sum, base); now = 0; o.free?.(sum / all); } }
    const u = clamp(sum / all);
    o.step(u, dt, thumb.down, clamp(sum - Math.floor(min(sum, all - 1e-3))));
    k.mark(thumb.down ? null : grab, u);
    if (sum >= all - 0.06) break;
  }
  k.want = null;
  k.mark(null);
}

// ---------- draw along ----------
// Along a line from a to b (mortar, glue, a plane), or over a field (paint, a rag): spots: the points that have to be reached,
// reach: how near he has to come. move(p, u, down): the tool follows. touch(i): this one is done.
export function* draw(k, o) {
  if (past.on) { o.spots.forEach((v, i) => o.touch(i, v, true)); return void o.move(o.spots[o.spots.length - 1], 1, false, 0); }
  const { thumb } = k, left = new Set(o.spots.map((_, i) => i)), p = V().copy(o.rest || o.spots[0]), goal = V(), all = left.size, enough = Math.ceil(all * (o.enough || 0.9)), was = V().copy(p);
  // How near he is, seen on the surface: a cable may lie a little higher here and there.
  const gap = (a, b) => { const d = V().copy(a).sub(b); return d.addScaledVector(o.n, -d.dot(o.n)).length(); };
  const near = (q) => { const [x, y] = k.pixels(q); return hypot(x - thumb.x, y - thumb.y) < 30; };
  let t = 0, gone = 0;
  for (;;) {
    const dt = yield;
    t += dt;
    const next = o.spots.find((_, i) => left.has(i)) || o.spots[all - 1];
    k.want = { how: "swipe", path: o.path || [o.spots[0], o.spots[all - 1]], next, spots: o.spots, left };
    was.copy(p);
    if (thumb.down) goal.copy(k.ray(thumb.x, thumb.y - (o.above ?? 0), o.deep ? next : o.spots[0], o.n)); else goal.copy(o.rest || next).addScaledVector(o.n, 0.05);
    if (thumb.down && o.line) { const a = o.spots[0], d = V().copy(o.spots[all - 1]).sub(a), l = d.length(); const along = clamp(V().copy(goal).sub(a).dot(d.divideScalar(l)), -0.04, l + 0.04); goal.copy(a).addScaledVector(d, along); }
    p.lerp(goal, 1 - exp(-dt * (thumb.down ? 26 : 8)));
    const step = p.distanceTo(was);
    if (thumb.down) for (const i of [...left]) if (gap(o.spots[i], p) < o.reach || (step > 1e-4 && lineTo(V().copy(o.spots[i]).addScaledVector(o.n, V().copy(p).sub(o.spots[i]).dot(o.n)), was, p) < o.reach) || (o.deep && near(o.spots[i]))) { left.delete(i); o.touch(i, p); }
    if (thumb.down && (gone += step) > (o.every || 0.16)) { gone = 0; k.play(o.sound, 0.9); k.buzz(4); }
    o.move(p, 1 - left.size / all, thumb.down, step / max(dt, 0.004));
    if (all - left.size >= enough) break;
  }
  k.want = null;
  // What is still missing does not have to be looked for.
  for (const i of left) o.touch(i, p, true);
}
const lineTo = (c, a, b) => { const d = V().copy(b).sub(a), l = d.lengthSq() || 1, u = clamp(V().copy(c).sub(a).dot(d) / l); return V().copy(a).addScaledVector(d, u).distanceTo(c); };

// ---------- tap ----------
// One place after the other: seeds, a knock with the handle.
export function* taps(k, o) {
  if (past.on) { for (let i = 0; i < o.spots.length; i++) yield* o.touch(i); return; }
  const left = new Set(o.spots.map((_, i) => i));
  while (left.size) {
    yield;
    const list = [...left], next = o.spots[list[0]];
    k.want = { how: "tap", at: next, good: true, due: 0 };
    k.mark(next, 0);
    if (!k.thumb.hit) continue;
    let best = list[0], bd = 1e9;
    for (const i of list) { const [x, y] = k.pixels(o.spots[i]), d = hypot(x - k.thumb.x, y - k.thumb.y); if (d < bd) { bd = d; best = i; } }
    left.delete(best);
    k.mark(null);
    k.want = null;
    yield* o.touch(best);
  }
  k.mark(null);
  k.want = null;
}
export { V, I, around, against, Hand, sign, P };
