// A player made of rules, for the tests and for measuring how hard a road is: how far he sees, how long he needs from
// seeing to doing, how well he judges a distance. He knows nothing that is not in the picture.
import { dice, widthAt } from "../crowd.js";
import { ROADS, canShoot, feelOf, startRun, stepRun } from "../roads.js";
import { LIGHT, SOFT } from "../ramming.js";
import { RIDERS, rider } from "./rider.js";

export const KINDS = { sleepy: { react: 0.8, sees: 12, err: 0.55 }, normal: { react: 0.45, sees: 18, err: 0.3 }, good: { react: 0.3, sees: 22, err: 0.15 } };
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export function robot({ react, sees, err = 0.2, seed = 1, shoots = false }) {
  const rnd = dice(seed * 31 + 7), plans = [], shots = [];
  let goal = 0, next = 0, fire = null;
  // What he sees: where they are, how they move, whether they come for him. Then he imagines for every spot of the field how
  // it would go if he ran there, a tenth of a second after the other.
  const N = 40, X = new Float64Array(N), Z = new Float64Array(N), V = new Float64Array(N), R = new Float64Array(N), A = new Float64Array(N), S = new Float64Array(N), K = new Uint8Array(N), x = new Float64Array(N), z = new Float64Array(N), v = new Float64Array(N), a = new Float64Array(N), k = new Uint8Array(N), least = new Float64Array(N), when = new Float64Array(N), H = new Float64Array(N);
  function choose(run, road, feel) {
    // On wheels the fog is thinner, so everybody sees further.
    const far = (sees * feel.appear) / 27, W = widthAt(road, run.m, feel.side) - 0.3, top = feel.strafe * run.quick, dt = feel.car ? 0.05 : 0.1, fire = feel.car ? run.car : run.trim, ram = !!fire && (fire.kit.ram || fire.boost > 0);
    let n = 0;
    for (const f of run.near) {
      const away = f.z - run.m;
      if (n >= N || (f.state !== "seen" && f.state !== "grab") || f.hit || away < (f.do === "chase" ? -4 : -0.6) || away > (f.do === "crawl" || f.do === "lie" ? Math.min(far, 14) : far)) continue;
      // Of somebody who leaps he sees the line on the ground: there he will be.
      X[n] = (f.mark ?? f.x) + (rnd() + rnd() - 1) * err * 1.5; Z[n] = away; R[n] = f.r; A[n] = f.aim ?? f.x; S[n] = f.v;
      // 0 stands, 1 goes his own way, 2 comes for him, 3 has chosen his spot, 4 draws level and cuts in.
      K[n] = f.do === "chase" ? 4 : f.do === "drift" || f.do === "charge" || f.do === "cut" ? 1 : f.state === "grab" ? 3 : f.do === "hunt" || f.do === "turn" || f.do === "step" || f.do === "rise" ? 2 : 0;
      // On a motorcycle the small ones only cost a little, a big one everything. In the fog he sees that somebody stands
      // there before he can tell how big he is.
      // In a car he hardly minds the small ones, and with the ram on it nobody at all.
      H[n] = !feel.engine ? 1 : f.look === "heavy" && away < far * 0.85 ? (!ram ? 1.2 : feel.car ? 0.12 : fire.boost > 0 ? 0.05 : 0.36) : feel.car ? 0.07 : fire.boost > 0 ? 0.05 : 0.24;
      V[n] = f.vx; when[n] = f.do === "charge" ? f.v : f.do === "hunt" ? f.v * 0.4 : 0;
      n++;
    }
    let best = run.x, lowest = 1e9;
    for (let c = -W; c <= W; c += 0.8) {
      let me = run.x, speed = run.vx, m = 0, cost = 0.05 * Math.abs(c - run.x) + Math.max(0, Math.abs(c) - feel.side + 3) * 0.12;
      for (let i = 0; i < n; i++) { x[i] = X[i]; z[i] = Z[i]; v[i] = V[i]; a[i] = A[i]; k[i] = K[i]; least[i] = 9; }
      for (let t = 0; t < (far + 2) / feel.speed; t += dt) {
        const d = c - me, slide = (speed * Math.abs(speed) * feel.brake) / (2 * top), want = Math.abs(d - slide) < 0.3 ? 0 : Math.sign(d - slide) * top, push = (top / (want ? feel.ease : feel.brake)) * dt;
        speed += clamp(want - speed, -push, push);
        me = clamp(me + speed * dt, -W, W);
        m += feel.speed * dt;
        for (let i = 0; i < n; i++) {
          const away = z[i] - m;
          if (away < -1 && k[i] !== 4) continue;
          if (k[i] === 1) x[i] += v[i] * dt;
          else if (k[i] === 2) { v[i] += clamp(clamp((me - x[i]) * 2, -S[i], S[i]) - v[i], -7 * dt, 7 * dt); x[i] += v[i] * dt; if (away < feel.grab) { k[i] = 3; a[i] = clamp(me + speed * 0.1, x[i] - feel.lunge * 0.8, x[i] + feel.lunge * 0.8); } }
          else if (k[i] === 3) x[i] += clamp(a[i] - x[i], -feel.lunge * dt, feel.lunge * dt);
          else if (k[i] === 4) { z[i] += (feel.speed + (away < 1.2 ? 3.4 : -2)) * dt; if (away > 0) x[i] += clamp(me - x[i], -4.4 * dt, 4.4 * dt); }
          z[i] -= when[i] * dt;
          const q = Math.hypot(me - x[i], Math.max(0, Math.abs(away) - 0.35)) - R[i];
          if (q < least[i]) least[i] = q;
          if (q < 0.1 && least[i] > -5) { cost += (9 * H[i]) / (0.45 + t); least[i] = -9; }
        }
        if (cost > lowest) break;
      }
      for (let i = 0; i < n; i++) if (least[i] > -5) cost += H[i] * (least[i] < 0.7 ? (0.7 - least[i]) * 4 : least[i] < 1.8 ? (1.8 - least[i]) * 0.4 : 0) / (0.45 + Z[i] / feel.speed);
      for (const o of run.things) {
        const away = o.z - o.d - run.m;
        if (away > Math.max(18, feel.car ? feel.speed * 2.6 : 0) || away > far) break;
        if (o.z + o.d < run.m || o.hit) continue;
        const t = Math.max(0, away) / feel.speed, reach = top * 0.92 * Math.max(0, t - 0.14), d = Math.abs(run.x + clamp(c - run.x, -reach, reach) - o.x) - o.w - (feel.car ? 0.75 : 0);
        cost += feel.car && (SOFT.includes(o.k) || (ram && LIGHT.includes(o.k)) || !o.high) ? (d < 0.4 ? 0.6 : 0) / (0.45 + t) : (d < 0.4 ? 5 : d < 0.8 ? 1.2 : 0) / (0.45 + t);
      }
      if (cost < lowest) { lowest = cost; best = c; }
    }
    return best;
  }
  return (run, armed = 0) => {
    const road = ROADS[run.road], feel = run.feel || feelOf(road, run.by);
    if (run.t >= next) {
      next = run.t + 0.13;
      plans.push([run.t + react, choose(run, road, feel)]);
      if (shoots && armed > 0) { const f = run.near.filter((v) => canShoot(run, v) && v.z - run.m < Math.min(sees, feel.range) && Math.abs(v.x - run.x) < 5).sort((a, b) => a.z - b.z)[0]; shots.push([run.t + react, f?.id || null]); }
    }
    while (plans.length && plans[0][0] <= run.t) goal = plans.shift()[1];
    while (shots.length && shots[0][0] <= run.t) fire = shots.shift()[1];
    // He lets go a little before he is there.
    const d = goal - run.x, slide = (run.vx * Math.abs(run.vx) * feel.brake) / (2 * feel.strafe);
    return { ...((feel.car ? run.car : run.trim)?.kit.turbo && !(feel.car ? run.car : run.trim).cool && !run.off && run.near.some((f) => f.look === "heavy" && f.state === "seen" && Math.abs(f.x - run.x) < 2 && f.z - run.m < 40 && f.z > run.m) ? { boost: true } : {}), dir: Math.abs(d - slide) < 0.35 ? 0 : Math.sign(d - slide), shoot: run.wait <= 0 ? fire : null, armed, stab: !!run.held && run.held.t > react };
  };
}

// One whole run. dir: a finger that only ever does this. Returns the run and what happened on the way.
export function go(road, { kind = "normal", seed = 1, back = false, dir = null, s = {}, shots = 0, step, react, sees, err, ...hero } = {}) {
  const run = startRun(s, road, back, seed, hero), bot = dir !== null ? () => ({ dir }) : run.chase ? rider({ ...(RIDERS[kind] || { react, err }), seed, shoots: shots > 0 }) : robot({ ...(KINDS[kind] || { react, sees, err }), seed, shoots: shots > 0 }), log = {};
  let first = null, most = 0;
  while (run.state === "run") {
    for (const e of stepRun(run, bot(run, shots), step)) { log[e.t] = (log[e.t] || 0) + 1; if (e.t === "shot" || e.t === "miss") shots--; if ((e.t === "hurt" || e.t === "held" || e.t === "grip") && first === null) first = run.m; }
    let n = 0;
    for (const f of run.near) if (f.state === "seen" || f.state === "grab") n++;
    most = Math.max(most, n);
  }
  return { run, log, first, most, shots };
}
