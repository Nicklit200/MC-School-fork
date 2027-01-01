// A rider made of rules, for the tests and for measuring how hard a ride is: how long he needs from seeing to doing, how well he judges the ring,
// how often he does not look. He knows nothing that is not in the picture, see robot.js for his brother on foot.
import { dice, widthAt } from "../crowd.js";
import { ROADS, canShoot } from "../roads.js";
import { elbow } from "../chase.js";

// skip: so often he does not see somebody at all, err: so many seconds he is off, calm: how well he keeps away from a group.
export const RIDERS = { good: { react: 0.26, err: 0.06, skip: 0.03, calm: 1 }, normal: { react: 0.4, err: 0.13, skip: 0.17, calm: 0.45 }, sleepy: { asleep: true } };

export function rider({ react = 0.4, err = 0.13, skip = 0.17, calm = 0.5, asleep = false, seed = 1, shoots = false, wrecks = true }) {
  const rnd = dice(seed * 37 + 11), bell = () => (rnd() + rnd() + rnd() + rnd() - 2) * 1.73, plans = [], seen = new Map(), blows = [];
  let goal = 0, next = 0, fire = null, aimAt = 0, turnAt = 0, turn = 1, hitAt = { "-1": 0, 1: 0 };
  // Every spot across the way, and what it would cost him to be there.
  function choose(run, road) {
    const { feel } = run, W = widthAt(road, run.m, feel.side) - 0.4, v = feel.speed * run.pace, hang = run.chase.hang[-1] ? -1 : run.chase.hang[1] ? 1 : 0;
    let best = run.x, least = 1e9;
    for (let x = -W; x <= W; x += 0.5) {
      let cost = abs(x - run.x) * 0.05 + abs(x) * 0.03 + max(0, abs(x) - W + 1.6) * 0.4;
      for (const o of run.things) {
        const dz = o.z - o.d - run.m;
        if (o.z + o.d < run.m || o.hit) continue;
        if (dz > 30) break;
        const t = max(0, dz) / v, d = abs(x - o.x) - o.w;
        if (d < 0.7) cost += 6 / (0.4 + t);
        // Somebody hangs there: close past something high, and he is gone.
        else if (wrecks && hang && o.high && d < 1.3 && (o.x - x) * hang > 0 && t < 2.2 && t > 0.3) cost -= 3 / (0.5 + t);
      }
      for (const f of run.near) {
        const dz = f.z - run.m;
        if (dz < 0.5 || dz > 40 || f.state !== "seen" || ["chase", "reach"].includes(f.do)) continue;
        const d = abs(x - f.x);
        if (d < 1.2) cost += (f.slow ? 9 : 5) / (0.4 + dz / v); else cost += (calm * max(0, 9 - d) * 0.12) / (0.6 + dz / v);
      }
      if (cost < least) { least = cost; best = x; }
    }
    return best;
  }
  return (run, armed = 0) => {
    const c = run.chase, road = ROADS[run.road], { feel } = run, out = { dir: 0, armed, blow: 0, tap: false };
    if (asleep) return out;
    if (run.off) return { ...out, tap: run.off.t > 1.5 + react };
    if (run.t >= next) {
      next = run.t + 0.12;
      plans.push([run.t + react, choose(run, road)]);
    }
    while (plans.length && plans[0][0] <= run.t) goal = plans.shift()[1];
    const d = goal - run.x, slide = (run.vx * abs(run.vx) * feel.brake) / (2 * feel.strafe);
    out.dir = abs(d - slide) < 0.35 ? 0 : Math.sign(d - slide);
    for (const s of [-1, 1]) {
      const f = c.ring[s], h = c.hang[s];
      // Once for everybody who reaches for him he decides when to strike.
      if (f && !seen.has(f)) { const blind = rnd() < skip; seen.set(f, true); if (!blind) blows.push({ f, s, at: max(run.t + react, run.t + f.rest - 0.14 + bell() * err) }); }
      if (h) { if (!hitAt[s]) hitAt[s] = run.t + react + rnd() * 0.15; else if (run.t >= hitAt[s]) { out.blow |= s < 0 ? 1 : 2; hitAt[s] = run.t + 0.31 + rnd() * react * 0.4; } }
      else hitAt[s] = 0;
    }
    for (let i = blows.length; i--; ) { const b = blows[i]; if (c.ring[b.s] !== b.f) blows.splice(i, 1); else if (run.t >= b.at) { out.blow |= b.s < 0 ? 1 : 2; blows.splice(i, 1); if (b.f.rest > 0.5) blows.push({ ...b, at: run.t + 0.5 }); } }
    // Somebody sits behind him: left, right, left.
    if (c.seat && c.seat.t > react) { if (run.t > turnAt) { turnAt = run.t + 0.2 + react * 0.3 + rnd() * 0.1; turn = -turn; } out.dir = turn; }
    if (shoots && armed > 0 && run.wait <= 0 && run.t > aimAt) {
      const f = run.near.filter((o) => canShoot(run, o) && abs(o.x - run.x) < (o.z - run.m) * 1.1).sort((a, b) => a.z - b.z)[0];
      if (f) { if (fire === f) { out.shoot = f.id; aimAt = run.t + react * 0.6; fire = null; } else { fire = f; aimAt = run.t + react * 0.5; } }
    }
    if (out.dir && elbow(run, out.dir)) out.dir = 0;
    const kit = run.trim;
    if (kit?.kit.turbo && !kit.cool && (c.hang[-1] || c.hang[1])) out.boost = true;
    return out;
  };
}
const { abs, max } = Math;
