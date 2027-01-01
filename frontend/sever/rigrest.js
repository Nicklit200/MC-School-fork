// How the bicycle leans against its wall in the large picture, see lean.js: with every part it has got it looks for another rest, when a part
// seats itself it gives way a little, comes off the wall and falls back against it, and in the end it comes away from it and stands upright.
// Without wheels it stands on a low crate with two bricks; with both of them on, that goes aside. The crate is the one from the yard, see
// rigstand.js, drawn for somebody who looks closely.
import * as T from "three";
import { box, cyl } from "./models.js";
import { CRATE, lay, propped, rest, steer } from "./lean.js";
import { underIt } from "./rigstand.js";
import { Shop } from "./rigkit.js";

const { max, min, abs, exp, sin, cos, PI: P } = Math, soft = (u) => { u = max(0, min(1, u)); return u * u * (3 - 2 * u); }, ease = (a, b, u) => a + (b - a) * u;
const KEYS = ["tilt", "turn", "yaw", "pitch", "lift", "gap"];

// Boards, nails, and two bricks on top that have seen better houses.
function crate() {
  const b = new Shop(), h = CRATE.high, tone = [0xd8b080, 0xc09464, 0xe2c090, 0xb88c5c];
  for (const [i, y] of [0.04, 0.113, 0.186].entries()) {
    for (const e of [-1, 1]) { b.add("wood", box, tone[(i + (e > 0 ? 1 : 0)) % 4], [e * 0.137, y, 0], [0.014, 0.064, 0.418], [0, 0, e * 0.012 * (i - 1)]).add("wood", box, tone[(i * 2 + (e > 0 ? 3 : 1)) % 4], [0, y, e * 0.2], [0.262, 0.064, 0.014]); for (const z of [-0.185, 0.185]) b.add("chrome", cyl, 0x8a7a6c, [e * 0.1455, y, z], [0.008, 0.006, 0.008], [0, 0, P / 2]); }
  }
  for (const x of [-1, 1]) for (const z of [-1, 1]) b.add("wood", box, 0xa07a4e, [x * 0.118, h / 2 - 0.006, z * 0.182], [0.024, h - 0.02, 0.024]);
  for (let i = 0; i < 3; i++) b.add("wood", box, tone[(i * 2 + 1) % 4], [-0.094 + i * 0.094, h - 0.008, 0], [0.086, 0.016, 0.424], [0, (i - 1) * 0.008, 0]);
  const brick = (y, turn, hex, chip) => { b.add("rock", box, hex, [0, y, 0], [0.104, CRATE.brick - 0.004, 0.236], [0, turn, 0]).add("rock", box, 0xd8b8a0, [0.03 * chip, y + CRATE.brick / 2 - 0.006, 0.085 * chip], [0.04, 0.012, 0.05], [0.1, turn + 0.5, 0.06]); };
  brick(h + CRATE.brick / 2, 0.05, 0xc8704e, 1); brick(h + CRATE.brick * 1.5, -0.045, 0xd88460, -1);
  return b.mesh();
}

// stage: the picture, the wall is the plane x = far in it. car: everything of the bicycle. play, puff: from rigview.js.
export function createRest({ stage, car, body, far, play, puff }) {
  const front = new T.Group(), turning = [front], base = crate(), now = {}, was = {};
  let on = null, goal = null, t = 1, long = 0.5, off = 0, v = 0, hits = 0, move = null, free = 0, swing = 0, legs = null;
  body.add(front);
  stage.add(base);
  // on: what it has by now, at: is it there at once?
  function set(o, at) {
    const q = rest(o), had = on;
    if (had && goal === q && had.wheel === o.wheel) return;
    on = { ...o }; goal = q; t = 1;
    if (at || !had) { Object.assign(now, q); aside(!propped(o.wheel), true); return pose(); }
    for (const k of KEYS) was[k] = now[k];
    t = 0; long = 0.34 + min(0.5, abs(q.yaw - was.yaw) * 1.6);
    if (propped(had.wheel) !== propped(o.wheel)) aside(!propped(o.wheel));
    else if (propped(o.wheel)) move = { from: [base.position.z, base.position.x, base.rotation.y], to: underIt(o, far), u: 0, slow: 0.4, low: true };
  }
  function aside(yes, at) {
    const to = underIt(yes ? { wheel: 2 } : on, far);
    if (at) { base.position.set(to[1], 0, to[0]); base.rotation.y = to[2]; move = null; return; }
    move = { from: [base.position.z, base.position.x, base.rotation.y], to, u: -0.25, slow: 0.95 };
  }
  // A part has come to sit: so hard.
  function give(f) { if (!free) v = max(v, f); }
  const p = new T.Vector3();
  function slide(dt) {
    const m = move;
    m.u += dt / m.slow;
    const u = soft(m.u), out = m.low ? 0 : sin(soft(m.u * 1.15) * P) * 0.34;
    base.position.set(ease(m.from[1], m.to[1], u) - out, m.low ? 0 : abs(sin(max(0, m.u) * P * 2)) * 0.012, ease(m.from[0], m.to[0], u));
    base.rotation.y = ease(m.from[2], m.to[2], u);
    if (!m.low && m.u > 0 && !m.rung) { m.rung = true; play("rig-slide", 0.7); }
    if (m.u < 1) return;
    if (!m.low) { play("drop", 0.6); puff(p.set(base.position.x - 0.1, 0.03, base.position.z).applyMatrix4(stage.matrixWorld), 5, 0.9); }
    move = null;
  }
  // How it stands now. off: so far off the wall, as an angle, free: 0 against the wall, 1 upright by itself.
  function pose() {
    lay(car, now, far, off);
    if (free > 0) {
      const u = soft(free);
      car.rotation.x *= 1 - u; car.rotation.y *= 1 - u; car.rotation.z *= 1 - u;
      car.position.x -= u * 0.3; car.position.y = ease(now.lift, 0.004, u);
    }
    const a = now.turn * (1 - soft(free)) + swing;
    for (const g of turning) steer(g, a);
  }
  return {
    front, turning, base, set, give, pose, now,
    get off() { return off; }, get moving() { return t < 1 || !!move || off !== 0; },
    // u: how far it has come away from the wall, w: how far the front wheel looks to the side by then, legs: folded up at 1.
    stand(u, w = 0) { free = u; swing = w; pose(); },
    step(dt) {
      let moved = false;
      if (t < 1) { t = min(1, t + dt / long); const u = soft(t); for (const k of KEYS) now[k] = ease(was[k], goal[k], u); moved = true; if (t >= 1 && !free) { v = max(v, 0.16); } }
      // It tips away from the wall and falls back, each time a little less, with a knock of wood.
      if (v || off) {
        moved = true;
        v -= 3.4 * dt; off += v * dt;
        if (off <= 0) { off = 0; if (v < -0.1) { if (hits++ < 9) play("hand-tap", min(0.7, abs(v) * 1.6)); v *= -0.34; } else { v = 0; hits = 0; } }
        if (off > 0.12) { off = 0.12; v = min(v, 0); }
      }
      if (move) slide(dt);
      if (moved && !free) pose();
      void legs; void exp; void cos;
    },
    dispose() { base.traverse((m) => m.isMesh && m.geometry.dispose()); base.removeFromParent(); },
  };
}
