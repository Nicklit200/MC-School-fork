// What happens when «Гром» meets somebody or something: who flies, who stops it, what it costs, and how it breaks down in the
// end. Pure rules without a picture. roads.js keeps the clock, mob.js and outcar.js draw.
const { abs, min, max, sign } = Math;

// OUT: so long it rolls out in its own steam until he is on his feet. FIRE: so many seconds the turbine burns, COOL: until it
// can do so again, FAST: how much faster it is then.
export const break8 = { OUT: 2.2, FIRE: 3, COOL: 8, FAST: 1.45 };
// What is so soft that a car goes through it, and what the ram throws aside as well.
// BREAKS: what goes to pieces before the ram of a motorcycle, and before its fire. A wreck and a stump stay where they are.
export const SOFT = ["bale", "crates", "pallets"], BREAKS = [...SOFT, "drum", "tub"], LIGHT = [...BREAKS, "wreck", "stump"];
// How much of a blow the car feels. On a road that is free it is only for fun.
const share = (run) => (run.tour ? 0 : run.car.kit.plates ? 0.5 : 1);
// Takes it from the car. True when that was the end of it.
function dent(run, n, tell) {
  const { car } = run;
  car.hp = max(0, car.hp - n * share(run));
  if (car.hp > 0) return false;
  run.wreck = { t: 0 };
  car.boost = 0;
  tell("broken", 0);
  return true;
}
const cost = (run, n) => Math.round(n * share(run) * 10) / 10;

// Somebody who hangs on it beats on the tin. True when that was the end of it.
export const beaten = (run, n, tell) => { tell("", cost(run, n)); return dent(run, n, tell); };

// f: whom it hits. drop(f): he is done for, tell(what, how much, hard). True when the car has had enough.
export function plough(run, f, feel, drop, tell) {
  const { car } = run, big = f.look === "heavy", hot = car.boost > 0, hard = big && !car.kit.ram && !hot, dx = f.x - run.x;
  // Whom it hits with the middle of its bonnet flies over the roof, the others to their side.
  Object.assign(f, { flung: sign(dx) || f.side, over: abs(dx) < 0.72 && !hard ? 1 : 0, high: hard ? 0.5 : big ? 1.45 : hot ? 1.3 : 1, speed: run.pace });
  drop(f);
  run.rammed++;
  // One after the other: that is counted, see runner.js.
  car.row = run.t - car.rowAt < 1.1 ? car.row + 1 : 1;
  car.rowAt = run.t;
  if (hard) {
    run.pace = 0.08;
    run.vx = 0;
    run.slow = 0.3;
    run.mercy = 0.7;
  } else if (!hot) run.pace *= big ? 0.8 : 0.968;
  const n = hot ? 0 : run.mercy > 0 && !hard ? 0 : hard ? feel.wall : big ? 3 : feel.bump;
  tell(big ? "slam8" : "bonk", cost(run, n), hard);
  return dent(run, n, tell);
}
// Not hit, but near enough for the spikes on its wheels.
export const runOver = (run, f) => !f.hit && f.state !== "down" && f.state !== "hidden" && f.state !== "past" && abs(f.z - run.m) < 2 && abs(f.x - run.x) < f.r + 0.95 && ((f.hit = true), (f.flung = sign(f.x - run.x) || f.side), (f.over = 0), (f.high = 0.6), (f.speed = run.pace * 0.6), true);

// Something in the field. dx: how far beside its middle, in0: where its front begins, m0: where the car was before this step.
// W: so far to the side he gets. Where something stands so close to the edge that the car does not fit between the two it goes past on the other side.
export function bumped(run, o, dx, in0, m0, feel, tell, W = 99) {
  const near = sign(dx) || 1, by = abs(o.x + near * (o.w + 0.87)) > W ? -near : near;
  const { car } = run, hot = car.boost > 0, light = SOFT.includes(o.k) || ((car.kit.ram || hot) && LIGHT.includes(o.k));
  if (light || !o.high) {
    o.hit = true;
    // What is light flies to pieces, over the rest it jumps.
    if (light) o.burst = true;
    const n = hot ? 0 : light ? (car.kit.ram ? 1 : 3) : feel.hop * (car.kit.ram ? 0.6 : 1);
    run.pace *= light ? 0.93 : 0.86;
    tell(light ? "burst8" : "hop8", cost(run, n));
    return dent(run, n, tell);
  }
  // From the side it only scrapes along.
  if (m0 > in0 + 0.6 || abs(dx) > o.w + 0.55) {
    run.x = o.x + by * (o.w + 0.87);
    run.vx = 0;
    if (o.bumped) return false;
    o.bumped = true;
    run.pace *= 0.8;
    tell("scrape", cost(run, 4));
    return dent(run, 4, tell);
  }
  // A tree is a tree, also for a car.
  run.m = min(run.m, in0);
  run.x = o.x + by * (o.w + 0.95);
  run.vx = 0;
  run.pace = 0.05;
  run.mercy = 0.5;
  o.bumped = true;
  const n = feel.crash * (car.kit.ram ? 0.6 : 1);
  tell("crash8", cost(run, n));
  return dent(run, n, tell);
}

// He is out of it. What was laid out for a car is gone in the steam, from here on a crowd comes for somebody on foot.
export function alight(run, road, feel, cells) {
  for (const f of run.near) if (f.state !== "down") Object.assign(f, { state: "past", gone: true, z: -99 });
  for (const f of run.foes) if (f.state !== "down" && f.z > run.m) Object.assign(f, { state: "past", gone: true, z: -99 });
  run.near = run.near.filter((f) => f.state === "down");
  Object.assign(run, { by: "foot", feel, wreck: null, left: run.m, pace: 1, vx: 0, slow: 0, mercy: 2, alive: 0, reach: cells(), sure: run.m + 12, next: run.living ? run.m + feel.start : Infinity });
}
