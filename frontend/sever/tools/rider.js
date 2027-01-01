// A rider made of rules, for the tests and for measuring how hard a ride is: how long he needs from seeing to doing, how well he judges how near he
// passes something, how often he does not think of it. He knows nothing that is not in the picture, see robot.js for his brother on foot.
import { dice, widthAt } from "../crowd.js";
import { ROADS, canShoot } from "../roads.js";

const { min, max, abs, sign } = Math, DEADLY = 60;
// react: seconds from seeing to doing, err: so many metres he is off, skip: so often he does not think of leading somebody against something, calm:
// how well he keeps away from a group. slow: somebody who plays it for the first time. wild: he only steers to and fro. sleepy: he does nothing.
export const RIDERS = { good: { react: 0.26, err: 0.12, skip: 0.03, calm: 1 }, normal: { react: 0.4, err: 0.3, skip: 0.17, calm: 0.45 }, slow: { react: 0.6, err: 0.5, skip: 0.35, calm: 0.3 }, wild: { wild: true }, sleepy: { asleep: true } };

export function rider({ react = 0.4, err = 0.3, skip = 0.17, calm = 0.5, asleep = false, wild = false, seed = 1, shoots = false, wrecks = true }) {
  const rnd = dice(seed * 37 + 11), bell = () => (rnd() + rnd() + rnd() + rnd() - 2) * 1.73, plans = [], off = new Map();
  let goal = 0, next = 0, fire = null, aimAt = 0, turnAt = 0, turn = 1;
  // So far he is off with this one, or null: he does not think of it.
  const judge = (o) => { if (!off.has(o)) off.set(o, rnd() < skip ? null : bell() * err); return off.get(o); };
  // Every spot across the way, and what it would cost him to be there.
  function choose(run, road) {
    const { feel } = run, W = widthAt(road, run.m, feel.side) - 0.4, v = feel.speed * run.pace, c = run.chase;
    // On which side is somebody? Whoever hangs there comes first.
    const side = c.hang[-1] ? -1 : c.hang[1] ? 1 : c.beside[-1]?.do === "reach" ? -1 : c.beside[1]?.do === "reach" ? 1 : 0;
    // Where he will be by then when he sets out for a spot now: his thumb needs its moment, and the handlebar as well. was: what he has decided before.
    const was = plans.length ? plans.at(-1)[1] : goal, from = run.x + run.vx * min(react, 0.3) * 0.7, top = feel.strafe * (c.hang[-1] || c.hang[1] ? 0.68 : 0.9);
    const then = (x, t) => { const far = top * max(0, t - react - 0.16); return from + max(-far, min(far, x - from)); };
    let best = run.x, least = 1e9;
    for (let x = -W; x <= W; x += 0.25) {
      let cost = abs(x - run.x) * 0.05 + abs(x - was) * 0.06 + abs(x) * 0.03 + max(0, abs(x) - W + 1.6) * (side ? 0.1 : 0.4);
      for (const o of run.things) {
        const dz = o.z - o.d - run.m;
        if (o.z + o.d < run.m || o.hit || o.bumped) continue;
        if (dz > max(30, v * 3)) break;
        const t = max(0, dz) / v, at = then(x, t), wrong = judge(o), d = (o.x + (wrong || 0) - at) * (side || 1) - o.w;
        // Somebody is there: close past something, and he is gone.
        if (wrecks && side && o.high && wrong !== null && d > 0.35 && d < 1.3 && t > 0.1) cost -= 14 / (0.7 + t);
        else if (abs(at - o.x - (wrong || 0)) < o.w + 0.7) cost += (o.high ? DEADLY : 5) / (0.4 + t);
      }
      for (const f of run.near) {
        const dz = f.z - run.m;
        if (dz < 1.6 || dz > max(40, v * 2.6) || f.state !== "seen" || ["chase", "reach"].includes(f.do)) continue;
        const d = abs(x - f.x);
        if (abs(then(x, dz / v) - f.x) < 1.35) cost += (f.slow ? DEADLY : 5) / (0.4 + dz / v); else cost += (calm * max(0, 9 - d) * 0.12) / (0.6 + dz / v);
      }
      // Whoever leaps comes down on the line that one sees.
      for (const f of run.near) if (f.do === "aim" || f.do === "pounce") cost += max(0, 2.2 - abs(x - f.mark)) * 6;
      if (cost < least) { least = cost; best = x; }
    }
    return best;
  }
  return (run, armed = 0) => {
    const c = run.chase, road = ROADS[run.road], { feel } = run, out = { dir: 0, armed, tap: false };
    if (asleep) return out;
    // One of them has got to him while he lies there: his knife, if he has one.
    if (run.held) return { ...out, stab: run.held.t > react };
    if (run.off) return { ...out, tap: run.off.t > 1.5 + react };
    if (wild) { if (run.t > turnAt) { turnAt = run.t + 0.15 + rnd() * 0.5; turn = -turn; } return { ...out, dir: turn }; }
    if (run.t >= next) {
      next = run.t + 0.12;
      plans.push([run.t + react, choose(run, road)]);
    }
    while (plans.length && plans[0][0] <= run.t) goal = plans.shift()[1];
    const d = goal - run.x, slide = (run.vx * abs(run.vx) * feel.brake) / (2 * feel.strafe);
    out.dir = abs(d - slide) < 0.3 ? 0 : sign(d - slide);
    // Somebody sits behind him: left, right, left.
    if (c.seat && c.seat.t > react) { if (run.t > turnAt) { turnAt = run.t + 0.2 + react * 0.3 + rnd() * 0.1; turn = -turn; } out.dir = turn; }
    if (shoots && armed > 0 && run.wait <= 0 && run.t > aimAt) {
      const f = run.near.filter((o) => canShoot(run, o) && abs(o.x - run.x) < (o.z - run.m) * 1.1).sort((a, b) => a.z - b.z)[0];
      if (f) { if (fire === f) { out.shoot = f.id; aimAt = run.t + react * 0.6; fire = null; } else { fire = f; aimAt = run.t + react * 0.5; } }
    }
    // Fire behind him: for whoever hangs there.
    const kit = run.trim;
    if (kit?.kit.turbo && !kit.cool && (c.hang[-1] || c.hang[1])) out.boost = true;
    return out;
  };
}
