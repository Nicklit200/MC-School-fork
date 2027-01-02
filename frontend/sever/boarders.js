// Those who jump on to «Гром». Whoever stands beside its way and is not run over presses himself down, leaps at its flank as it comes past, and holds
// on there: he beats on the tin, and he pulls. One of them is a nuisance, three on the same side tip it over. What the driver does about it: he runs
// them over before they leap, he steers away from them in the last moment, and whoever hangs there he leads close past a wreck, a tree or a post. Fire
// from the pipes throws all of them off. Rules without a picture: outcar.js draws them, boardglass.js shows on which side they are, roads.js keeps the
// clock and calls stepBoard() for every step of a ride in the car.
import { THINGS, widthAt } from "./crowd.js";

const { abs, min, max, sign, round } = Math, clamp = (v, a, b) => (v < a ? a : v > b ? b : v), mix = (a, b, t) => a + (b - a) * t;

// Seconds and metres. sign: so long he presses himself down, and everybody can see it, air: so long he flies, near, reach: so far beside the car he may stand
// for it, turn: so much of its way to the side he still reckons with while he flies, gap: from one who leaps to the next, at the beginning of the road and
// at its end, side, most: so many have room on one side, and on the whole car.
export const LEAP = { sign: 0.45, air: 0.36, near: 1.5, reach: 4.4, turn: 0.8, gap: [2.6, 1.5], side: 3, most: 5, first: 120 };
// Where they hold on, seen from the middle of the car: at the front door, behind it, at the boot. MID: so far its middle is behind the point that counts
// in the rules, HALF: half as wide as it is there.
export const SLOTS = [0.45, -0.75, -1.85], MID = 1.26, HALF = 0.9;
// What they do to it. first, every: when one of them beats on it, dent: what that takes. pull: how fast one of them tips it over, over: how much faster
// when it leans already, back: how fast it comes back when as many hang on both sides, draw: so fast every one of them draws it to his side, drag: so
// much of its speed each of them takes. scrape: so near past something high, and it takes him along. spikes: so long he holds out beside them.
export const WEIGHT = { first: 1.5, every: 1.4, dent: 0.7, pull: 0.044, over: 0.06, back: 0.9, draw: 0.55, drag: 0.03, scrape: 1.15, spikes: 3.5 };

// So much a bullet has to do before somebody lets go, and so long it takes until he shoots again with one hand at the wheel.
export const TOUGH = 60, AGAIN = 0.6;
// Along both edges stands something high every so many metres, so that there is always something to lead them against.
export const POSTS = [56, 84];
// But most of what takes them along stands in his way: a wreck, a stone, whatever this road has, one every two seconds or so. Now and then there is one on
// each side with the way between the two: then both flanks are free again.
export const GATES = [44, 62];
// calm: so many times longer they leave him alone on this road, for the one he drives first, without a ram.
export function beginBoard(run, road, feel, calm = 1) {
  run.board = { on: { "-1": [], 1: [] }, gap: 0, tilt: 0, calm, long: road.length, stats: { leaps: 0, aboard: 0, missed: 0, torn: 0, shed: 0, shot: 0, bangs: 0, hung: 0 } };
  const high = [...new Set(road.field.flatMap((v) => v[3]).filter((k) => THINGS[k].high && !["bale", "crates"].includes(k)))], kinds = high.length ? high : ["wreck"];
  for (const s of [-1, 1]) for (let m = 64 + run.rnd() * 30; m < road.length - feel.quiet * 0.6; m += mix(...POSTS, run.rnd())) {
    const k = kinds[Math.floor(run.rnd() * kinds.length)], o = THINGS[k], x = s * (widthAt(road, m, feel.side) - o.w * 0.6 - 0.2);
    if (run.things.some((q) => abs(q.z - m) < q.d + o.d + 3 && abs(q.x - x) < q.w + o.w + 2.6)) continue;
    run.things.push({ k, post: true, x, z: m, w: o.w, d: o.d, high: o.high, hit: false, bumped: false, turn: k === "tree" || k === "rock" ? run.rnd() * 6.3 : (run.rnd() - 0.5) * 0.24, n: 0 });
  }
  const slim = (k) => THINGS[k].w < 0.4, broad = kinds.filter((k) => !slim(k)), wide = () => (broad.length && run.rnd() > 0.3 ? broad[Math.floor(run.rnd() * broad.length)] : "wreck");
  for (let m = 96 + run.rnd() * 24, q = run.rnd() < 0.5 ? -1 : 1, j = 0; m < road.length - feel.quiet * 0.8; m += mix(...GATES, run.rnd()), j++) {
    const u = run.rnd(), k = wide(), w = THINGS[k].w;
    // What lay there before makes room: past each of them he gets on one side at least.
    run.things = run.things.filter((o) => abs(o.z - m) > o.d + 6 || abs(o.x) - o.w > 7);
    const lay = (k2, x) => { const o = THINGS[k2]; run.things.push({ k: k2, gate: true, x, z: m, w: o.w, d: o.d, high: o.high, hit: false, bumped: false, turn: k2 === "tree" || k2 === "rock" ? run.rnd() * 6.3 : (run.rnd() - 0.5) * 0.24, n: 0 }); };
    // The first one is right before him, with all the time he needs. Never the same side twice.
    if (!j || u < 0.5) lay(k, (run.rnd() - 0.5) * 2.6);
    else if (u < 0.76) lay(k, (q = -q) * (2.2 + run.rnd() * 1.6));
    else { const k2 = wide(), free = HALF + WEIGHT.scrape * (0.74 + run.rnd() * 0.1), x = (run.rnd() - 0.5) * 2; lay(k, x - w - free); lay(k2, x + THINGS[k2].w + free); }
  }
  run.things.sort((a, b) => a.z - b.z).forEach((o, i) => (o.n = i));
}
// Everybody who hangs on that side, and on both. s: -1 on the left, 1 on the right.
export const aboard = (run, s) => run.board?.on[s] || [];
export const many = (run) => aboard(run, -1).length + aboard(run, 1).length;
// The next thing ahead that would take along who hangs on that side, or nothing: he passes it with that flank. There has to be room for the car, and he has to
// get there in time.
const past = (o, s) => o.x - s * (o.w + HALF + WEIGHT.scrape * 0.5);
export const scraper = (run, s) => run.things.find((o) => o.high && !o.hit && !o.bumped && o.z - o.d > run.m + 2 && o.z < run.m + 62 && abs(past(o, s)) < run.feel.side - 0.4 && abs(past(o, s) - run.x) < 1 + ((o.z - o.d - run.m) / run.feel.speed) * run.feel.strafe * 0.7) || null;
// Which way he has to steer for that: -1, 1, or 0 when he only has to go on. Where more of them hang counts.
export const lead = (run) => { const r = aboard(run, 1).length - aboard(run, -1).length, s = r ? sign(r) : sign(run.board?.tilt || 1), o = many(run) ? scraper(run, s) : null, d = o ? past(o, s) - run.x : 0; return abs(d) < 0.4 ? 0 : sign(d); };

// He is off the car. how: torn off at something (then it is o), thrown off by the fire, shot, or his hold is gone.
function off(run, f, s, how, drop, tell, o) {
  const b = run.board;
  b.on[s] = b.on[s].filter((q) => q !== f);
  f.board = "";
  b.stats[{ torn8: "torn", shot8: "shot" }[how] || "shed"]++;
  Object.assign(f, { hit: true, flung: s, over: 0, high: how === "torn8" ? 0.7 : 0.9, speed: run.pace * 0.7, t: 0 });
  drop(f);
  tell(how, f, { side: s, o, thing: o?.k });
}
// Before the car meets what stands there: whoever hangs on that side gets it between his ribs, and the tin behind him nothing.
export function scrapes(run, drop, tell) {
  const b = run.board, mid = run.m - MID;
  for (const o of run.things) {
    if (o.z + o.d < run.m - 5) continue;
    if (o.z - o.d > run.m + 3) break;
    if (!o.high || o.hit) continue;
    // On that side of it, and nothing of it under the bonnet.
    for (const s of [-1, 1]) {
      if (!b.on[s].length) continue;
      const gap = (o.x - run.x) * s - o.w - HALF;
      if (gap > WEIGHT.scrape || gap < -o.w - HALF) continue;
      let soft = false;
      for (const f of [...b.on[s]]) { const z = mid + SLOTS[f.slot]; if (z + 0.5 < o.z - o.d || z - 0.5 > o.z + o.d) { soft ||= z < o.z; continue; } off(run, f, s, "torn8", drop, tell, o); soft = true; }
      // He is soft: as long as one of them is between the two the car takes no harm from its side.
      if (soft && gap > -0.5) o.bumped = true;
    }
  }
}
// Something light bursts under the bonnet: what flies along the flanks takes along who hangs right behind the wheel, and everybody on the side where it stood.
export function showered(run, o, drop, tell) {
  const s = sign(o.x - run.x) || 1;
  for (const q of [-1, 1]) for (const f of [...run.board.on[q]]) if (q === s || !f.slot) off(run, f, q, "torn8", drop, tell, o);
}
// Whom a shot out of the window gets: on the side where more of them hang, the one who is nearest to the window. Nobody else can be aimed at from a car.
export function shootable(run) {
  const l = aboard(run, -1), r = aboard(run, 1), side = l.length > r.length || (l.length === r.length && run.board?.tilt < 0) ? l : r;
  return side.reduce((a, f) => (!a || f.slot < a.slot ? f : a), null);
}
// punch: how hard the gun hits. Most of them need two of those before they let go. True when he is off, else he only slips a little.
export function shotOff(run, f, punch, drop) {
  if ((f.hurt = (f.hurt || 0) + punch) < TOUGH) { f.beat = f.t + WEIGHT.every; return false; }
  off(run, f, f.side, "shot8", drop, () => {});
  return true;
}
// Who leaps next? Somebody small who stands beside its way, as near as possible to where a leap ends, and only when he has the time for it.
function pick(run, feel, tell) {
  const b = run.board, v = feel.speed * run.pace, need = LEAP.sign + LEAP.air;
  let best = null, least = 1e9;
  for (const f of run.near) {
    if (f.state !== "seen" || f.hit || f.board || f.look === "heavy" || !["stand", "drift", "turn", "hunt", "step"].includes(f.do)) continue;
    const s = sign(f.x - run.x) || 1, x = run.x + run.vx * need * 0.6, dx = abs(f.x - x);
    if (b.on[s].length >= LEAP.side || dx < LEAP.near || dx > LEAP.reach || sign(f.x - x) !== s) continue;
    // Where the car takes him along: at the first place on that side that is free, from the back to the front.
    const slot = [1, 2, 0].find((i) => !b.on[s].some((q) => q.slot === i)), t = (f.z - (run.m - MID + SLOTS[slot])) / max(4, v);
    if (t < need || t > need + 0.1) continue;
    const q = abs(dx - 2.6);
    if (q < least) { least = q; best = { f, s, slot }; }
  }
  if (!best) return;
  const { f, s, slot } = best;
  Object.assign(f, { board: "sign", do: "crouch", side: s, slot, t: 0, vx: 0, from: f.x, state: "grab" });
  b.gap = mix(...LEAP.gap, min(1, run.m / b.long)) * b.calm * (0.8 + run.rnd() * 0.4);
  b.stats.leaps++;
  tell("crouch8", f, { side: s });
}

// One step of the clock, after the car has moved. drop(f): he is dead, and that counts. tell(what, whom, more), dent(n): takes it from the car, true when that
// was the end of it. Returns true when it lies on its side.
export function stepBoard(run, feel, dt, { drop, tell, dent }) {
  const b = run.board, { car } = run, hot = car.boost > 0, mid = run.m - MID;
  b.gap -= dt;
  for (const f of run.near) {
    if (!f.board || f.state === "down") continue;
    f.t += dt;
    const s = f.side, at = run.x + s * (HALF + 0.12), z = mid + SLOTS[f.slot];
    if (f.board === "sign") {
      if (f.t >= LEAP.sign) { Object.assign(f, { board: "leap", do: "leap8", t: 0, from: f.x, mark: at + clamp(run.vx * LEAP.air, -LEAP.turn, LEAP.turn) }); tell("leap8", f, { side: s }); }
    } else if (f.board === "leap") {
      const u = min(1, f.t / LEAP.air);
      f.x = mix(f.from, f.mark, u);
      // The car is there: he has hold of it, or it has gone past in front of his claws.
      if (u < 1 && z < f.z) continue;
      // Steered right into him: he gets the wheel instead of the door.
      if ((f.x - run.x) * s < HALF - 0.5) { f.board = ""; Object.assign(f, { hit: true, flung: s, over: 0, high: 0.5, speed: run.pace, t: 0 }); drop(f); tell("knock8", f, { side: s }); continue; }
      if (abs(f.x - at) > 0.75 || b.on[s].length >= LEAP.side || hot) { Object.assign(f, { board: "", do: "sprawl8", state: "past", t: 0 }); b.stats.missed++; tell("missed8", f, { side: s }); continue; }
      Object.assign(f, { board: "on", do: "cling", t: 0, beat: WEIGHT.first, hit: true });
      b.on[s].push(f);
      b.stats.aboard++;
      tell("aboard", f, { side: s, n: b.on[s].length });
    } else {
      f.x = at; f.z = z; f.vx = run.vx; b.stats.hung += dt;
      if (hot && f.t > 0.12 * f.slot) { off(run, f, s, "shed8", drop, tell); continue; }
      if (car.kit.spikes && f.slot < 2 && f.t > WEIGHT.spikes) { off(run, f, s, "shed8", drop, tell); continue; }
      if (f.t < f.beat) continue;
      f.beat = f.t + WEIGHT.every;
      b.stats.bangs++;
      if (dent(WEIGHT.dent, (n) => tell("bang8", f, { side: s, n }))) return true;
    }
  }
  // All of them pull, and it leans over to where more of them hang.
  const pull = b.on[1].length - b.on[-1].length, s = sign(pull);
  if (!pull) b.tilt -= b.tilt * min(1, dt * WEIGHT.back);
  else b.tilt += s * (WEIGHT.pull * abs(pull) + WEIGHT.over * max(0, b.tilt * s)) * dt;
  run.x += pull * WEIGHT.draw * dt;
  if (b.tilt * s >= 1) return tip(run, s, drop, tell);
  if (b.gap <= 0 && run.m > LEAP.first && run.m < b.long - feel.quiet && !hot && many(run) < LEAP.most) pick(run, feel, tell);
  return false;
}
// It lies on its side and slides, whoever hung there lies under it, and the others are gone. For this time it is broken: he goes on on foot.
function tip(run, s, drop, tell) {
  const b = run.board, n = run.car.hp;
  for (const q of [-1, 1]) for (const f of [...b.on[q]]) { b.on[q] = []; f.board = ""; if (q === s) { Object.assign(f, { flung: q, over: 0, high: 0.3, speed: 0.5 }); drop(f); } else Object.assign(f, { do: "sprawl8", state: "past", t: 0 }); }
  run.car.hp = 0;
  run.car.boost = 0;
  run.wreck = { t: 0, tip: s };
  tell("tipped", null, { side: s, n: round(n * 10) / 10 });
  return true;
}
// So much of its speed is left with everybody who hangs there.
export const slowed = (run) => 1 - WEIGHT.drag * many(run);
// He gets out, or he is there: they let go.
export function leave(run) { for (const s of [-1, 1]) for (const f of aboard(run, s)) Object.assign(f, { board: "", do: "sprawl8", state: "past", t: 0 }); if (run.board) run.board.on = { "-1": [], 1: [] }; }
