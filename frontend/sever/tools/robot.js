// A player made of rules, for the tests and for measuring how hard a road is: how far he sees, how long he needs from
// seeing to doing, how well he judges a distance. He knows nothing that is not in the picture.
import { dice, widthAt } from "../crowd.js";
import { ROADS, canShoot, feelOf, startRun, stepRun } from "../roads.js";

export const KINDS = { sleepy: { react: 0.8, sees: 12, err: 0.55 }, normal: { react: 0.45, sees: 18, err: 0.3 }, good: { react: 0.3, sees: 22, err: 0.15 } };
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export function robot({ react, sees, err = 0.2, seed = 1, shoots = false }) {
  const rnd = dice(seed * 31 + 7), plans = [], shots = [];
  let goal = 0, next = 0, fire = null;
  const seen = [], xs = new Float64Array(64);
  function choose(run, road, feel) {
    // On wheels the fog is thinner, so everybody sees further.
    const far = (sees * feel.appear) / 27, W = widthAt(road, run.m, feel.side) - 0.3, pace = feel.strafe * run.quick * 0.92, x0 = run.x;
    seen.length = 0;
    for (const f of run.near) {
      const away = f.z - run.m;
      if ((f.state !== "seen" && f.state !== "grab") || f.hit || away < -0.6 || away > (f.do === "crawl" || f.do === "lie" ? Math.min(far, 14) : far)) continue;
      xs[seen.length] = f.x + (rnd() + rnd() - 1) * err * 1.5;
      seen.push(f);
    }
    let best = x0, least = 1e9;
    for (let c = -W; c <= W; c += 0.7) {
      let cost = 0.05 * Math.abs(c - x0) + Math.max(0, Math.abs(c) - feel.side + 3) * 0.12;
      for (let i = 0; i < seen.length && cost < least; i++) {
        const f = seen[i], x = xs[i], t = Math.max(0, f.z - run.m) / (feel.speed + (f.do === "charge" ? f.v : 0)), go = pace * Math.max(0, t - 0.14), me = x0 + clamp(c - x0, -go, go);
        let there = x;
        if (f.do === "drift" || f.do === "charge" || f.do === "cut") there = x + f.vx * t;
        else if (f.state === "grab") there = x + clamp((f.aim ?? x) - x, -2.4 * t, 2.4 * t);
        else if (f.do === "hunt" || f.do === "turn" || f.do === "step" || f.do === "rise") { const q = f.v * Math.max(0, t - 0.8); there = x + clamp(me - x, -q, q); }
        const d = Math.abs(me - there);
        cost += (d < f.r + 0.25 ? 9 : d < 1.7 ? (1.7 - d) * 5 : d < 2.8 ? (2.8 - d) * 0.6 : 0) / (0.45 + t);
      }
      for (const o of run.things) {
        const away = o.z - o.d - run.m;
        if (away > 18 || away > far) break;
        if (o.z + o.d < run.m || o.hit) continue;
        const t = Math.max(0, away) / feel.speed, go = pace * Math.max(0, t - 0.14), d = Math.abs(x0 + clamp(c - x0, -go, go) - o.x) - o.w;
        cost += (d < 0.4 ? 5 : d < 0.8 ? 1.2 : 0) / (0.45 + t);
      }
      if (cost < least) { least = cost; best = c; }
    }
    return best;
  }
  return (run, armed = 0) => {
    const road = ROADS[run.road], feel = feelOf(road);
    if (run.t >= next) {
      next = run.t + 0.13;
      plans.push([run.t + react, choose(run, road, feel)]);
      if (shoots && armed > 0) { const f = run.near.filter((v) => canShoot(run, v) && v.z - run.m < Math.min(sees, feel.range) && Math.abs(v.x - run.x) < 5).sort((a, b) => a.z - b.z)[0]; shots.push([run.t + react, f?.id || null]); }
    }
    while (plans.length && plans[0][0] <= run.t) goal = plans.shift()[1];
    while (shots.length && shots[0][0] <= run.t) fire = shots.shift()[1];
    // He lets go a little before he is there.
    const d = goal - run.x, slide = (run.vx * Math.abs(run.vx) * feel.brake) / (2 * feel.strafe);
    return { dir: Math.abs(d - slide) < 0.35 ? 0 : Math.sign(d - slide), shoot: run.wait <= 0 ? fire : null, armed, stab: !!run.held && run.held.t > react };
  };
}

// One whole run. dir: a finger that only ever does this. Returns the run and what happened on the way.
export function go(road, { kind = "normal", seed = 1, back = false, dir = null, s = {}, shots = 0, step, ...hero } = {}) {
  const run = startRun(s, road, back, seed, hero), bot = dir === null ? robot({ ...KINDS[kind], seed, shoots: shots > 0 }) : () => ({ dir }), log = {};
  let first = null, most = 0;
  while (run.state === "run") {
    for (const e of stepRun(run, bot(run, shots), step)) { log[e.t] = (log[e.t] || 0) + 1; if (e.t === "shot" || e.t === "miss") shots--; if ((e.t === "hurt" || e.t === "held") && first === null) first = run.m; }
    let n = 0;
    for (const f of run.near) if (f.state === "seen" || f.state === "grab") n++;
    most = Math.max(most, n);
  }
  return { run, log, first, most, shots };
}
