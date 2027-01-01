// A rider made of rules, for the tests and for measuring how hard a ride is: how long he needs from seeing to doing, how well he judges the ring,
// how often he does not look. He knows nothing that is not in the picture, see robot.js for his brother on foot.
import { dice, widthAt } from "../crowd.js";
import { ROADS, canShoot } from "../roads.js";
import { elbow } from "../chase.js";

// skip: so often he does not see somebody at all, err: so many seconds he is off, calm: how well he keeps away from a group. hasty: he strikes as soon
// as he sees somebody beside him. slow: somebody who plays it for the first time.
export const RIDERS = { good: { react: 0.26, err: 0.06, skip: 0.03, calm: 1 }, normal: { react: 0.4, err: 0.13, skip: 0.17, calm: 0.45 }, slow: { react: 0.55, err: 0.24, skip: 0.28, calm: 0.3 }, hasty: { react: 0.38, err: 0.1, skip: 0.1, calm: 0.3, hasty: true }, sleepy: { asleep: true } };

export function rider({ react = 0.4, err = 0.13, skip = 0.17, calm = 0.5, asleep = false, hasty = false, seed = 1, shoots = false, wrecks = true }) {
  const rnd = dice(seed * 37 + 11), bell = () => (rnd() + rnd() + rnd() + rnd() - 2) * 1.73, plans = [], seen = new Map(), blows = [];
  let goal = 0, next = 0, fire = null, aimAt = 0, turnAt = 0, turn = 1, thumb = 0, hitAt = { "-1": 0, 1: 0 };
  // Every spot across the way, and what it would cost him to be there.
  function choose(run, road) {
    const { feel } = run, W = widthAt(road, run.m, feel.side) - 0.4, v = feel.speed * run.pace, hang = run.chase.hang[-1] ? -1 : run.chase.hang[1] ? 1 : 0;
    // Where he will be by then when he sets out for a spot now: his thumb needs its moment, and the handlebar as well. So he does not cut in right before
    // somebody. A button that is an elbow does not steer until that one is off: he may still be here then, or he may have got away. was: what he has
    // decided before.
    const was = plans.length ? plans.at(-1)[1] : goal, from = run.x + run.vx * min(react, 0.3) * 0.7, top = feel.strafe * 0.9;
    const then = (x, t) => { const far = top * max(0, t - react - 0.16); return from + max(-far, min(far, x - from)); };
    const meets = (x, t, at, wide) => abs(then(x, t) - at) < wide || (abs(from - at) < wide && !!elbow(run, sign(x - from)));
    let best = run.x, least = 1e9;
    for (let x = -W; x <= W; x += 0.5) {
      let cost = abs(x - run.x) * 0.05 + abs(x - was) * 0.06 + abs(x) * 0.03 + max(0, abs(x) - W + 1.6) * 0.4;
      for (const o of run.things) {
        const dz = o.z - o.d - run.m;
        if (o.z + o.d < run.m || o.hit) continue;
        if (dz > max(30, v * 2.6)) break;
        const t = max(0, dz) / v, d = abs(x - o.x) - o.w;
        if (meets(x, t, o.x, o.w + 0.7)) cost += (o.high ? DEADLY : 5) / (0.4 + t);
        // Somebody hangs there: close past something high, and he is gone.
        else if (wrecks && hang && o.high && d < 1.3 && (o.x - x) * hang > 0 && t < 2.2 && t > 0.3) cost -= 3 / (0.5 + t);
      }
      for (const f of run.near) {
        const dz = f.z - run.m;
        if (dz < 0.5 || dz > max(40, v * 2.6) || f.state !== "seen" || ["chase", "reach"].includes(f.do)) continue;
        const d = abs(x - f.x);
        if (meets(x, dz / v, f.x, 1.35)) cost += (f.slow ? DEADLY : 5) / (0.4 + dz / v); else cost += (calm * max(0, 9 - d) * 0.12) / (0.6 + dz / v);
      }
      if (cost < least) { least = cost; best = x; }
    }
    return best;
  }
  return (run, armed = 0) => {
    const c = run.chase, road = ROADS[run.road], { feel } = run, out = { dir: 0, armed, blow: 0, tap: false };
    if (asleep) return out;
    // One of them has got to him while he lies there: his knife, if he has one.
    if (run.held) return { ...out, stab: run.held.t > react };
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
      if (f && !seen.has(f)) { const blind = rnd() < skip; seen.set(f, true); if (!blind) blows.push({ f, s, at: hasty ? run.t + react : max(run.t + react, run.t + f.rest - 0.14 + bell() * err) }); }
      // Whoever has not seen him come does not always know at once what hangs there either.
      if (h) { if (!hitAt[s]) hitAt[s] = run.t + react + rnd() * 0.15 + (rnd() < skip * 0.6 ? 0.8 : 0); else if (run.t >= hitAt[s]) { out.blow |= s < 0 ? 1 : 2; hitAt[s] = run.t + 0.31 + rnd() * react * 0.4; } }
      else hitAt[s] = 0;
    }
    for (let i = blows.length; i--; ) { const b = blows[i]; if (c.ring[b.s] !== b.f) blows.splice(i, 1); else if (run.t >= b.at) { out.blow |= b.s < 0 ? 1 : 2; blows.splice(i, 1); if (b.f.rest > 0.5) blows.push({ ...b, at: run.t + 0.5 }); } }
    // He wants to get to that side and puts his thumb down: somebody is there, so it is a blow.
    if (out.dir && out.dir !== thumb && c.ring[out.dir] && c.ring[out.dir].ring - c.ring[out.dir].rest > 0.14) out.blow |= out.dir < 0 ? 1 : 2;
    thumb = out.dir;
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
// What throws him off is worse than anything else.
const DEADLY = 40, { abs, max, min, sign } = Math;
