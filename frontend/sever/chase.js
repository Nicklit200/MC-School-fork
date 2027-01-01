// The ride through the fog, on the bicycle and on the motorcycle. On foot he slips through a crowd. Here a few fast ones stand about with their
// backs to him: they hear the chain or the engine, let him pass, come after him, run beside him, reach for the handlebar, hang on to it and tip him
// over. What he does about it: he shoots them as long as they stand, strikes with his elbow as soon as somebody is beside him, or rides so close past
// a wreck that whoever hangs there is torn off. An early blow pushes him back, and he comes again. One in the last part of it, or a second one, knocks him off for good.
// An elbow that comes too late costs health. But whoever lies on the ground while one of them gets to him is caught: his knife, or it is over.
// Rules without a picture: chaseview.js draws them, runner.js reads his thumbs, roads.js hands every step of such a ride over to stepChase().
import { THINGS, widthAt } from "./crowd.js";
import { ROADS, RUN, blast, canShoot, drop, fall, gap, gripped, ram, say, seize } from "./roads.js";
import { break8 } from "./ramming.js";
import { grabs } from "./wayside.js";

const { abs, min, max, sign, hypot, round, floor, sqrt, sin, cos } = Math, clamp = (v, a, b) => (v < a ? a : v > b ? b : v), mix = (a, b, t) => a + (b - a) * t, smooth = (t) => t * t * (3 - 2 * t);

// Metres and seconds, on top of RIDE and MOTO in roads.js.
// side: so far he can go to each side: the way is narrower than the field is for his feet, so everything flies past him. range: from here on he can
// shoot. start, span, tail, quiet: before the first group, from one to the next, after the last one, and the last metres, where nobody is any more.
// ear: so far the first of them hears him when he comes straight at them, aside: every metre to the side counts as so many: whoever keeps to the
// other side of the way wakes fewer. turn: so long one of them needs until he runs, meet: so fast he comes on to the way then, wide: so far beside him,
// bend: so near he turns round and begins to run along. behind: so far he lets him get ahead before he is as fast as he, the first and the last of them:
// that is the time in which one sees him come in the mirror.
// ring: so long one runs beside him and reaches for him, win: struck in the last part of it he flies, late: and so little after the end, crack: a
// perfect one. Struck before that he only falls back. rest: the arm after such a push, again: after one that has hit hard. claw: what it costs to be caught, fall: to be tipped over.
// pull, over: how fast one who hangs there tips him over, at the beginning and at the end, drift: so fast he is drawn to that side when it lies
// all the way over, scrape: so near past something high, and whoever hangs on that side is torn off.
// near: how much faster than he somebody is at most, legs: how quickly he gets that fast, breath: so long he can, the least and the most.
// beat: from one who reaches for him to the next, in the first group and in the last.
export const BICYCLE = {
  side: 7.8, appear: 56, clear: 37, range: 45, lay: 96, strafe: 9, ease: 0.5, brake: 0.45, gear: 2.2, drag: 0.5,
  start: 84, span: 95, tail: 58, quiet: 60, ear: 30, aside: 3, turn: 0.45, meet: 2.6, wide: 1.9, bend: 7, behind: [4, 7],
  ring: 1.5, win: 1.2, late: 0.16, crack: 0.22, rest: 0.35, again: 0.3, claw: 14, fall: 22,
  pull: 0.2, over: 0.22, back: 0.32, drift: 6, scrape: 1.45, near: 2.6, legs: 9, breath: [7, 11], beat: [2.1, 1.3], more: 0, posts: [13, 20],
};
export const MOTORCYCLE = {
  side: 8.4, range: 56, strafe: 9.5, ease: 0.6, brake: 0.5,
  start: 104, span: 116, tail: 84, quiet: 60, ear: 46, aside: 3.3, turn: 0.32, meet: 3.4, wide: 2.5, bend: 13, behind: [5, 8.5],
  ring: 1.25, win: 1, late: 0.14, crack: 0.2, rest: 0.32, again: 0.27, claw: 10, fall: 25,
  pull: 0.24, over: 0.25, back: 0.32, drift: 7, scrape: 1.6, near: 4.2, legs: 15, breath: [7, 10], beat: [1.5, 0.95], more: 1, posts: [17, 26],
};
// He lies there for so long before he can get up with a tap, and not longer than this in any case. up: then nobody touches him for a moment.
// Whoever gets to him before that has him. bend: so long it takes until one who is there already bends down to him, arm: so near he has to be, run: so
// much of the speed of a ride they come with, hears: so far the crash wakes whoever still stands there. breath: with so much of his health at least he rides on
// when he has cut himself free.
export const LIE = { least: 1.5, most: 3, up: 1.2, bend: 0.55, arm: 1.25, run: 0.74, hears: 16, breath: 0.3 };
// Somebody leaps: so long he presses himself down, so long he flies, and so near to the spot he has to be to be hit. ring: so long before he lands the
// button on his side is an elbow: until then it steers, out of his line.
export const LEAP = { sign: 0.85, air: 0.55, hit: 1.05, ring: 0.85 };
// So many blows that came too early one of them takes before he stays down, a light one and a big one.
const SOFT = [2, 3];
// Somebody reaches for him: in the first part of the ring he comes up from behind, then he runs along where the hero can see him, and in the last part his
// claws are at the handlebar. at: when each part ends, x, z: where he is by then, beside him and before him.
const BESIDE = [{ at: 0.25, x: 1.34, z: 1.3 }, { at: 0.78, x: 1.12, z: 1.42 }, { at: 1, x: 0.88, z: 1.2 }];
// Whoever is left hanging there bites as well: the first time after so long, then every so often, and every time it costs so much more.
export const GNAW = { first: 1.35, every: 1.1, bite: 7, more: 5, most: 22 };
// On the seat behind him: so many quick turns to the other side shake him off, each of them within so long. bite: what he takes, every so often.
export const SEAT = { turns: 3, within: 1, bite: 6, every: 1.3, first: 1.1 };
// The very first ride of all is gentle: the ring closes slowly for the first ones, there are fewer of them, and they leave him time.
const GENTLE = { rings: [2.4, 2.1, 1.9], ring: 1.75, win: 1.4, beat: 1.45, claw: 0.75 };

// What comes between the first group and the last one, every road in its own order. side: one group beside the way, pair: one on each side, jump:
// leapers crouch beside it, block: they stand across it, around somebody who never runs.
const ORDER = { bor: ["side"], quarry: ["block"], depot: ["side", "block", "pair"], oak: ["jump", "side", "pair"], deep: ["block", "side", "pair"], farm: ["side", "jump", "pair"], hospital: ["pair", "block", "jump"], town: ["pair", "jump", "block", "side"], black: ["jump", "block", "side", "pair"], bunker: ["block", "pair", "jump", "side"] };
// Who runs here, and what he sees between two of them, see chaseview.js.
const QUICK = { hospital: ["patient", "sprinter"], bor: ["runner", "sprinter"], quarry: ["runner", "sprinter"] };
const SIGHTS = { bor: ["crows", "watcher"], quarry: ["crows", "watcher"], depot: ["watcher", "crows"], oak: ["wolves", "crows", "watcher"], deep: ["watcher", "crows"], farm: ["crows", "wolves", "watcher"], town: ["watcher", "crows"], black: ["wolves", "watcher", "crows"], bunker: ["watcher", "wolves"] };
const huge = (f) => f.look === "heavy";
// Whoever has been hit stays there for so long until he flies: only then one sees what the elbow has done to his face.
export const HOLD = 0.13;

// ---------- before he sets out ----------
// The numbers of such a ride. hung: what hangs on the motorcycle: with the searchlight he hits them from farther away.
export function ridden(feel, hung) {
  if (!feel.engine) return { ...feel, ...BICYCLE, chase: true };
  const far = feel.appear + 6, more = hung?.lamp ? 1.22 : 1;
  return { ...feel, ...MOTORCYCLE, strafe: MOTORCYCLE.strafe * (hung?.spikes ? 1.3 : 1), ease: MOTORCYCLE.ease * (hung?.spikes ? 0.75 : 1), drag: feel.drag || 0.55, appear: far, clear: feel.clear + 4, lay: far + 40, range: round(MOTORCYCLE.range * more), chase: true };
}
// Everybody and everything on the way is known from the start: the same for the same seed. gentle: the first ride ever.
export function beginChase(run, road, feel, gentle = false) {
  const { rnd } = run, L = road.length, W = feel.side, moto = feel.engine, jump = moto || (road.wild || []).includes("leaper"), burst = !moto && (road.wild || []).includes("bloater"), hard = road.hard || 0;
  const pick = (l) => l[floor(rnd() * l.length)], order = ORDER[road.id] || ["side", "block", "pair"], quick = QUICK[road.id] || ["sprinter", "sprinter", "runner"], slow = [...new Set(road.groups.flatMap((g) => g.look))].filter((k) => k !== "heavy");
  const c = {
    gentle, waves: [], sights: [], next: 0, wave: -1, tilt: 0, lean: 0, one: 0, gap: 0, met: 0, over: false,
    // What is on each of his sides, -1 and 1: who reaches for him, who hangs there, and his arm: rest until it can strike again.
    ring: { "-1": null, 1: null }, hang: { "-1": null, 1: null }, arm: { "-1": { rest: 0, keep: false }, 1: { rest: 0, keep: false } },
    // way: where his thumb steers, held: it did so already when somebody came up on that side, so it goes on steering until he lifts it.
    way: 0, held: { "-1": false, 1: false },
    seat: null, stats: { rings: 0, hits: 0, cracks: 0, early: 0, late: 0, blows: 0, falls: 0, torn: 0, spent: 0 },
  };
  const first = feel.start, last = L - feel.quiet - feel.tail, n = max(2, floor((last - first) / feel.span + 0.02) + 1), shift = floor(rnd() * order.length);
  let side = rnd() < 0.5 ? -1 : 1;
  const put = (look, x, z, wave, more = {}) => {
    const big = look === "heavy" || look === "bloater";
    run.foes.push({
      look, do: "stand", x: clamp(x, 0.6 - W, W - 0.6), z, side: rnd() < 0.5 ? -1 : 1, vx: 0, vz: 0, state: "hidden", hit: false, aim: null, t: 0, r: feel.touch + (big ? 0.14 : 0), v: 0, wake: 0, deaf: rnd() < 0.5, turn: rnd() * 6.3,
      closes: false, loud: false, close: false, gone: false, least: 9, fell: 0, from: 0, wide: 0, start: 0,
      wave, hp: look === "heavy" ? 2 : 1, slow: false, breath: mix(...feel.breath, rnd()), dash: mix(0.85, 1.15, rnd()), lag: rnd(), ...more,
    });
  };
  // So many of them around a spot, none upon the other.
  const crowd = (many, x, z, wave, looks = quick) => { const a0 = rnd() * 6.3; for (let i = 0; i < many; i++) { const a = a0 + i * 2.4, r = 1.25 * sqrt(i + 0.25); put(pick(looks), x + cos(a) * r, z + sin(a) * r * 1.2, wave); } };
  // On a long road there are more groups, and a few less in each of them.
  const thin = (v) => max(2, round(v * run.dense * min(1, 5 / n))), more = feel.more + (hard > 0.5 ? 1 : 0) - (gentle ? 1 : 0), short = n < 3 && !gentle ? 1 : 0;
  for (let i = 0; i < n; i++) {
    const at = first + ((last - first) * i) / (n - 1) + (i && i < n - 1 ? (rnd() - 0.5) * 12 : 0);
    let kind = !i ? "few" : i === n - 1 ? "many" : order[(i - 1 + shift) % order.length];
    if (kind === "jump" && (!jump || gentle)) kind = "block";
    const w = { i, at, kind, side, beat: mix(...feel.beat, i / (n - 1)) * (gentle ? GENTLE.beat : 1), two: !gentle && (kind === "pair" || kind === "many" || !!short || (moto && i > 0)), cried: null };
    c.waves.push(w);
    if (kind === "few") crowd(gentle ? 2 : thin(3 + feel.more + short), side * (2.6 + rnd() * 1.6), at, i);
    else if (kind === "side") crowd(thin(4 + more), side * (3 + rnd() * 1.8), at, i);
    else if (kind === "pair") { crowd(thin(3 + feel.more), side * 4.6, at, i); crowd(thin(3), side * -4.4, at + 11 + rnd() * 5, i); }
    else if (kind === "block") {
      put(moto || hard > 0.3 ? "heavy" : pick(slow), (rnd() - 0.5) * 2, at, i, { slow: true, deaf: true });
      for (const s of [-1, 1]) for (let j = 0, k = thin(4 + more) / 2; j < k; j++) put(pick(quick), s * (2.1 + j * 1.5 + rnd() * 0.4), at + (rnd() - 0.5) * 4, i);
    } else if (kind === "jump") {
      [side, -side, ...(moto ? [side] : [])].forEach((s, j) => put("leaper", s * (5 + rnd() * 1.6), at + j * (moto ? 24 : 15), i, { do: "perch", side: s }));
      crowd(thin(2 + feel.more), side * -3.8, at + 6, i);
    } else {
      const all = thin(6 + more + short), here = Math.ceil(all * 0.6);
      crowd(here, side * (3.4 + rnd()), at, i);
      crowd(all - here, side * -4.2, at + 7 + rnd() * 4, i);
      if (moto || hard > 0.25) put("heavy", side * (0.6 + rnd()), at + 14, i, { slow: true, deaf: true });
    }
    // Somebody full of gas stands right among them now and then: one shot, and all of them lie there.
    if (burst && i && !gentle && rnd() < 0.5) put("bloater", side * 3.6, at + 0.4, i, { slow: true, deaf: true });
    // Between two of them he can breathe for a moment, and there is something to see.
    if (i < n - 1) c.sights.push({ at: at + (last - first) / (n - 1) * 0.72, k: (SIGHTS[road.id] || ["crows", "watcher"])[(i + shift) % (SIGHTS[road.id]?.length || 2)], side: -side, n: i });
    side = -side;
  }
  run.foes.sort((a, b) => a.z - b.z).forEach((f, i) => Object.assign(f, { n: i, id: "f" + i }));
  // Along both edges stands what tears off whoever hangs there, and now and then something lies in the way, never where two hands are needed.
  const field = (m, high) => { const at = run.back ? L - m : m, kinds = (road.field.find(([a, b]) => at >= a && at <= b) || road.field[at < L / 2 ? 0 : road.field.length - 1])[3].filter((k) => !!THINGS[k].high === high); return kinds.length ? pick(kinds) : pick(high ? road.field.flatMap((v) => v[3]).filter((k) => THINGS[k].high) : ["log", "tyres", "stump"]); };
  run.things = [];
  const lay = (k, x, m) => { const o = THINGS[k]; if (run.things.some((q) => abs(q.z - m) < q.d + o.d + 1 && abs(q.x - x) < q.w + o.w + 1.2)) return; run.things.push({ k, x, z: m, w: o.w, d: o.d, high: o.high || 0, hit: false, bumped: false, turn: k === "tree" || k === "rock" || k === "bale" ? rnd() * 6.3 : (rnd() - 0.5) * 0.24 }); };
  for (const s of [-1, 1]) for (let m = 30 + rnd() * 12; m < L - 34; m += mix(...feel.posts, rnd())) { const k = field(m, true), w = THINGS[k].w; lay(k, s * (widthAt(road, m, W) - 0.25 - w * 0.55 + rnd() * 0.4), m); }
  for (const w of c.waves) { if (w.i) lay(field(w.at - 24, rnd() < 0.35), (rnd() - 0.5) * 5, w.at - 20 - rnd() * 12); if (w.i && moto) lay(field(w.at - 44, false), (rnd() - 0.5) * 7, w.at - 42 - rnd() * 8); }
  run.things.sort((a, b) => a.z - b.z).forEach((o, i) => (o.n = i));
  for (const f of run.foes) for (const o of run.things) if (abs(o.z - f.z) < o.d + 0.6 && abs(o.x - f.x) < o.w + 0.6) f.x = clamp(o.x + (sign(f.x - o.x) || 1) * (o.w + 0.75), 0.6 - W, W - 0.6);
  Object.assign(run, { chase: c, pace: 1, off: null, next: Infinity, near: [], kinds: [...new Set(run.foes.map((f) => f.look))], fast: quick[0], wild: [] });
  known(run, feel);
}
// Whoever is near enough to matter, and nobody who has stayed far behind.
function known(run, feel) {
  const c = run.chase;
  let n = 0;
  for (const f of run.near) if (f.z > run.m - 34) run.near[n++] = f;
  run.near.length = n;
  while (c.next < run.foes.length && run.foes[c.next].z - run.m < feel.lay) run.near.push(run.foes[c.next++]);
}

// ---------- what his thumbs do ----------
// Whoever is on one of his sides right now, or nobody: then the button on that side is an elbow and does not steer. s: -1 on the left, 1 on the right.
export const elbow = (run, s) => (run.chase && !run.off && run.state === "run" ? run.chase.hang[s] || run.chase.ring[s] : null);
// How far the ring around it has closed, from 0 to 1, or null when there is none: somebody who hangs there is simply beaten off.
export const closing = (run, s) => { const f = run.chase?.ring[s]; return f ? clamp(1 - f.rest / f.ring, 0, 1) : null; };
// A thumb that was on its way already when somebody reached for him wanted to steer: for so long that is no blow.
const FRESH = 0.12;
// Would a blow throw him off now?
export const ripe = (run, s) => { const f = run.chase?.ring[s]; return !!f && f.rest <= winOf(run) && f.ring - f.rest >= FRESH; };
const winOf = (run) => (run.chase.gentle ? GENTLE.win : run.feel.win);

function strike(run, tell, s) {
  const c = run.chase, { feel } = run, arm = c.arm[s], h = c.hang[s], f = c.ring[s];
  if (!h && (!f || f.ring - f.rest < FRESH)) return;
  // His arm is not back yet: a tap that comes only a moment too soon is kept.
  if (arm.rest > 0) { arm.keep = arm.rest < 0.14; return; }
  arm.keep = false;
  // Both hands are needed for that: he lets go of the bandage, and it is still his.
  run.cure = null;
  c.stats.blows++;
  if (h) {
    arm.rest = feel.again;
    c.tilt = s > 0 ? max(-0.06, c.tilt - feel.back) : min(0.06, c.tilt + feel.back);
    h.left--;
    tell("pound", h, { side: s, left: h.left });
    if (h.left <= 0) { c.hang[s] = null; away(run, h, s, 1); tell("off", h, { side: s }); }
  } else if (f.rest > winOf(run) && f.look !== "leaper" && (f.do !== "reach" || (f.soft = (f.soft || 0) + 1) < SOFT[huge(f) ? 1 : 0])) {
    // Too early for a hard one, but he is there: a push, and he falls back. Only who stands still somewhere ahead is not within reach yet.
    arm.rest = feel.rest;
    c.stats.early++;
    if (f.do === "reach") { c.ring[s] = null; Object.assign(f, { do: "stumble", state: "seen", t: 0, vx: run.vx * 0.5 + s * 2.2, vz: feel.speed * run.smooth * run.pace * 0.45 }); }
    tell("early", f, { side: s, push: f.do === "stumble" });
  } else {
    const crack = f.rest < (c.gentle ? 0.2 : feel.crack) && f.rest > -0.05;
    arm.rest = feel.again;
    c.ring[s] = null;
    c.stats.hits++;
    if (crack) c.stats.cracks++;
    // The big one only staggers, he stays where he stands.
    away(run, f, s, crack ? 1.35 : 1);
    tell("elbow", f, { side: s, crack });
    // A perfect one sends him into the next one behind him.
    if (crack) { const q = run.near.filter((o) => o.do === "chase" && o.side === s && o.z < run.m - 0.4 && o.z > run.m - 8).sort((a, b) => b.z - a.z)[0]; if (q) { q.do = "stumble"; q.t = 0; q.breath -= 1.5; tell("domino", q, { side: s }); } }
  }
}
// He flies off, rolls and stays behind. He is not dead for it: that counts for nothing. hard: how well he was hit.
function away(run, f, s, hard) {
  // still: somebody who stood there and never ran stays where he is. The others are beside him for one moment more, then they are gone.
  Object.assign(f, { do: "fly", state: "past", still: f.slow && f.do !== "hang", t: 0, flung: s, hard, vx: 0, vz: 0, loose: false });
}

// ---------- what they do ----------
// One of them has got hold of him.
function grip(run, tell, f, s) {
  const c = run.chase, { feel } = run, was = c.hang[s], n = max(1, round(feel.claw * (c.gentle ? GENTLE.claw : 1) * (feel.hurt || 1) * (1 - run.armor / 100)));
  // There is room for one on every side: whoever hung there before has lost his hold.
  if (was && was !== f) away(run, was, s, 0.6);
  c.ring[s] = null;
  c.hang[s] = f;
  c.stats.late++;
  c.met = run.t;
  // So many blows it takes. Spikes at the wheels get at his legs: he holds out less.
  Object.assign(f, { do: "hang", state: "grab", hit: true, t: 0, gnaw: GNAW.first, bites: 0, side: s, left: max(1, (huge(f) ? 4 : f.n % 3 ? 2 : 3) - (run.trim?.kit.spikes ? 1 : 0)) });
  c.tilt = clamp(c.tilt + s * 0.1, -0.9, 0.9);
  c.gap = max(c.gap, 0.7);
  hurt(run, tell, "grip", f, n, { side: s });
}
function hurt(run, tell, what, f, n, more) {
  run.hp = max(0, run.hp - n);
  tell(what, f, { ...more, n });
  if (run.hp) return;
  if (run.rise) { run.rise = false; run.hp = round(run.max / 2); tell("rise"); return; }
  // He cannot hold on any more: down he goes, and whoever has done it has him.
  const s = f.side || 1;
  run.chase.stats.falls++;
  lost(run, run.chase.seat ? 0 : s);
  run.hp = 1;
  Object.assign(run, { off: { t: 0, id: f.id, tip: true, side: s, weak: true }, vx: 0 });
  tell("thrown", f, { n: 0, tip: true, side: s });
}
// It lies on its side, with him, and whoever has done it does not let go of him.
function topple(run, out, tell, s) {
  const c = run.chase, f = c.hang[s];
  c.stats.falls++;
  lost(run, s);
  fall(run, out, f || { id: null }, run.feel, 1);
  for (const e of out) if (e.t === "thrown") Object.assign(e, { tip: true, side: s });
  if (run.off) Object.assign(run.off, { tip: true, side: s });
}
// Who has him now? The one who hung there, or whoever stands or comes near enough.
function upon(run) {
  let best = null, least = 1e9;
  for (const f of run.near) {
    if (f.state === "down" || f.state === "past" || f.state === "hidden" || f.do === "perch" || f.do === "aim") continue;
    const d = f.do === "pin" ? 0 : hypot(f.x - run.x, f.z - run.m) - (f.slow ? 1.1 : 0);
    if (d < LIE.arm && d < least) { least = d; best = f; }
  }
  return best;
}
// He has gone down, whatever it was. Whoever hung on him lies there as well and holds on to him, first the one on the side s, whoever reached for him has
// to come again, and everybody who stands near has heard it.
function lost(run, s0 = 0) {
  const c = run.chase, pin = c.hang[s0] || c.seat?.f || c.hang[-1] || c.hang[1] || null;
  for (const s of [-1, 1]) { const h = c.hang[s], f = c.ring[s]; if (h && h !== pin) away(run, h, s, 0.6); if (f) Object.assign(f, f.look === "leaper" ? { do: "sprawl", state: "past" } : { do: f.slow ? "stand" : "chase", state: "seen" }); c.hang[s] = c.ring[s] = null; c.arm[s] = { rest: 0, keep: false }; }
  if (c.seat && c.seat.f !== pin) away(run, c.seat.f, c.tilt > 0 ? 1 : -1, 0.6);
  if (pin) Object.assign(pin, { do: "pin", state: "grab", hit: true, t: 0, side: s0 || pin.side || 1 });
  for (const f of run.near) if (f.do === "stand" && !f.slow && f.state !== "down" && hypot(f.x - run.x, f.z - run.m) < LIE.hears) f.roused = min(f.roused ?? 1e9, run.t + f.lag * 0.35);
  c.seat = c.turn = null;
  c.gap = 1;
}
// Torn off at something high beside the way: he is dead, and that counts.
function torn(run, tell, f, s, o) {
  const c = run.chase;
  if (c.hang[s] === f) { c.hang[s] = null; c.tilt *= 0.25; }
  drop(run, f);
  c.stats.torn++;
  Object.assign(f, { do: "smash", t: 0, flung: s, vx: 0, vz: 0, x: o.x - sign(o.x - run.x) * (o.w * 0.6), z: o.z - o.d * 0.5 });
  tell("wrecked", f, { side: s, thing: o.k, o });
}

// Legs that need a moment until they run as they want to.
function legs(f, vx, vz, push, dt) { const ax = vx - f.vx, az = vz - f.vz, l = hypot(ax, az), k = l > push * dt ? (push * dt) / l : 1; f.vx += ax * k; f.vz += az * k; f.x += f.vx * dt; f.z += f.vz * dt; }

// One of them for one step. v: how fast the hero really is.
function behave(run, tell, f, v, feel, dt) {
  const c = run.chase, dz = f.z - run.m, dx = f.x - run.x, pace = feel.speed * run.smooth, s = sign(dx) || f.side;
  f.t += dt;
  // He lies there: whoever runs comes straight for him. Once he has cut himself free they keep away from his knife for a moment.
  if (run.off && ["come", "chase", "stumble"].includes(f.do)) {
    const d = hypot(dx, dz) || 1, stay = run.off.free ? 3.2 : 0.7, fast = d > stay ? pace * LIE.run : run.off.free && d < stay - 0.5 ? -2 : 0;
    f.do = "chase";
    f.breath = max(f.breath, 4);
    legs(f, (-dx / d) * fast, (-dz / d) * fast, feel.legs * 2.6, dt);
    return;
  }
  switch (f.do) {
    // He lies beside him and does not let go.
    case "pin": f.x = run.x + f.side * 0.55; f.z = run.m + 0.5; f.vx = f.vz = 0; return;
    case "stand": {
      const w = c.waves[f.wave], d = hypot(max(0, dz), dx * feel.aside);
      // He never runs: he waits until the hero comes by, and then he reaches out.
      if (f.slow) {
        const left = (dz - 0.7) / max(3, v);
        if (f.look !== "bloater" && left > 0.1 && left < ringOf(run) && abs(dx) < 2.2 && abs(dx) > f.r && !c.ring[s] && !c.hang[s] && run.mercy <= 0) reach(run, tell, f, s, left);
        return;
      }
      if (!w || dz < -6) return;
      // The first of them hears him, or a shot. His cry wakes the others, one after the other, whoever is not too far from him.
      const heard = w.cried === null ? d < feel.ear * (f.lead ? 1 : 0.92) : run.t > w.cried + 0.15 + f.lag * 0.55 && d < feel.ear * 1.12;
      if (!heard && !(run.t > f.roused)) return;
      const first = w.cried === null;
      if (first) w.cried = run.t;
      c.wave = max(c.wave, w.i);
      f.do = "turn";
      f.t = 0;
      tell(first ? "cry" : "wake", f);
      return;
    }
    case "turn":
      if (f.t < feel.turn) return;
      // He chooses his side: the one where he is, or the one where fewer of them run.
      { const n = (q) => run.near.reduce((a, o) => a + (o !== f && o.side === q && (o.do === "come" || o.do === "chase" || o.do === "reach") ? 1 : 0), 0); f.side = n(s) > n(-s) + (abs(dx) < 2 ? 0 : 1) ? -s : s; }
      f.do = "come";
      f.t = 0;
      return;
    case "come": {
      // As long as he is ahead he comes on to the way, along his own side. Then he turns round on his heel and begins to run.
      const bend = feel.bend * (0.8 + f.lag * 0.4);
      if (dz > bend) { const tx = run.x + s * feel.wide - f.x, tz = min(-2, -(dz - bend * 0.6)), l = hypot(tx * 1.6, tz) || 1, run1 = feel.meet * f.dash; legs(f, ((tx * 1.6) / l) * run1, (tz / l) * run1, feel.legs * 0.8, dt); }
      // He lets the hero pass and is not as fast as he yet: so he falls behind, and comes from there.
      else { const tx = run.x + s * 1.9 - f.x; legs(f, clamp(tx * 4, -6, 6) + (dz < 5 ? run.vx : 0), v * (dz > 0 ? 0.35 : 0.6), feel.legs, dt); if (dz < -mix(feel.behind[0], feel.behind[1], f.lag)) { f.do = "chase"; f.t = 0; } }
      return;
    }
    case "stumble":
      legs(f, 0, pace * 0.35, feel.legs * 2, dt);
      if (f.t > 0.7) { f.do = "chase"; f.t = 0; }
      return;
    case "chase": {
      // Out of breath: he stands there with his hands on his knees.
      if ((f.breath -= dt) <= 0 && c.turn !== f) { f.do = "spent"; f.state = "past"; f.t = 0; c.stats.spent++; tell("spent", f); return; }
      // Each of them has his place behind him, one after the other. Whoever is next comes close.
      let j = 0;
      // Somebody else got there first: it is not his turn any more.
      if (c.turn === f && (c.ring[f.side] || c.hang[f.side])) c.turn = null;
      for (const o of run.near) if (o !== f && o.do === "chase" && o.side === f.side && (o === c.turn || (f !== c.turn && o.z > f.z))) j++;
      // While somebody hangs on his other side the next one is already at his wheel.
      const mine = c.turn === f, tz = mine ? 0.5 : !j && c.hang[-f.side] ? -1.3 : -3 - j * 2.1, tx = f.side * (mine ? 1.45 : 1.05 + j * 0.35) + sin(run.t * 2.1 + f.turn) * 0.25, top = run.trim?.boost > 0 ? pace * 0.95 : pace + feel.near;
      // As long as he is beside him he keeps his distance, whichever way the hero steers. To his other side he gets behind his back, never through him.
      const level = dz > -1.4 && !mine, wx = level ? clamp((s * 1.75 - dx) * 5, -6, 6) + run.vx : clamp((run.x + tx - f.x) * 2.6, -4.5, 4.5) + run.vx * 0.5, wz = clamp(v + clamp((tz - dz) * 1.9, -5, feel.near), 0, top);
      legs(f, wx, wz, feel.legs, dt);
      if (mine && abs(dz - tz) < 0.8 && abs(dx - tx) < 0.7) { c.turn = null; reach(run, tell, f, f.side, ringOf(run)); }
      return;
    }
    case "reach": {
      // Where he is follows from the ring, so what can be seen and what counts are the same.
      f.rest -= dt;
      const u = clamp(1 - f.rest / f.ring, 0, 1);
      let x = f.from, z = f.start, was = 0;
      for (const q of BESIDE) { const e = smooth(clamp((u - was) / (q.at - was), 0, 1)); x = mix(x, f.side * q.x, e); z = mix(z, q.z, e); was = q.at; }
      const nx = run.x + x, nz = run.m + z;
      f.vx = (nx - f.x) / dt; f.vz = (nz - f.z) / dt; f.x = nx; f.z = nz;
      return;
    }
    case "snatch":
      // He stands still, it is the hero who comes closer.
      f.rest = (dz - 0.7) / max(3, v);
      if (abs(dx) > 2.7 || dz < 0) { if (c.ring[f.side] === f) c.ring[f.side] = null; f.do = "stand"; f.slow = false; f.state = "past"; tell("close", f); }
      return;
    case "hang":
      f.x = run.x + f.side * 0.9; f.z = run.m + 0.95; f.vx = run.vx; f.vz = v;
      if (f.t >= f.gnaw) { f.gnaw = f.t + GNAW.every; hurt(run, tell, "claw", f, max(1, round(min(GNAW.most, GNAW.bite + GNAW.more * f.bites++) * (c.gentle ? GENTLE.claw : 1) * (feel.hurt || 1) * (1 - run.armor / 100))), { side: f.side }); }
      return;
    case "ride": f.x = run.x; f.z = run.m - 0.75; f.vz = v; return;
    case "perch": {
      const left = dz / max(3, v);
      if (left > LEAP.sign + LEAP.air || left < 0.5 || run.mercy > 0.6) return;
      // Both hands are busy on that side already: this one comes too late.
      if (c.ring[s] || c.hang[s]) { f.do = "stand"; f.slow = true; return; }
      f.side = s;
      f.mark = clamp(run.x + run.vx * 0.3, 0.6 - feel.side, feel.side - 0.6);
      f.line = [f.x, f.mark - s * 0.5];
      f.sign = LEAP.sign;
      f.do = "aim";
      f.t = 0;
      tell("coil", f);
      return;
    }
    case "aim": case "pounce": {
      const left = (f.do === "aim" ? LEAP.sign - f.t + LEAP.air : LEAP.air - f.t);
      if (f.do === "aim" && f.t >= LEAP.sign) { Object.assign(f, { do: "pounce", t: 0, state: "grab", vx: (f.mark - f.x) / LEAP.air, vz: 0 }); tell("pounce", f); }
      if (f.do === "pounce") { f.x += f.vx * dt; f.z += (run.m + 0.7 + v * max(0, left) - f.z) * min(1, dt * 7); }
      if (!c.ring[f.side] && !c.hang[f.side] && left <= LEAP.ring && !f.ring) { f.ring = LEAP.ring; c.ring[f.side] = f; c.held[f.side] = c.way === f.side; c.stats.rings++; tell("reach", f, { side: f.side }); }
      if (c.ring[f.side] === f) f.rest = left;
      // Whoever is somewhere else by then has nothing to fear from him any more.
      if (f.do === "pounce" && abs(run.x - f.mark) > LEAP.hit + 0.5 && c.ring[f.side] === f) c.ring[f.side] = null;
      if (left > 0 || f.do === "aim") return;
      if (c.ring[f.side] === f) return;
      f.do = "sprawl"; f.t = 0; f.vx = 0; f.state = "past";
      tell("close", f);
      return;
    }
  }
}
const ringOf = (run) => { const c = run.chase; return c.gentle ? GENTLE.rings[c.stats.rings] || GENTLE.ring : run.feel.ring; };
// He reaches for the hero: from now on a ring closes around that button. left: so long until he has him.
function reach(run, tell, f, s, left) {
  const c = run.chase, ring = ringOf(run);
  Object.assign(f, { do: f.slow ? "snatch" : "reach", state: "grab", side: s, ring, rest: min(ring, left), from: f.x - run.x, start: f.z - run.m });
  c.ring[s] = f;
  c.held[s] = c.way === s;
  c.stats.rings++;
  tell("reach", f, { side: s });
}
// Who comes next, and when. It never gets unfair: nobody reaches for him while something lies right ahead, and two at once only where that belongs.
function direct(run, v, feel, dt) {
  const c = run.chase, w = c.waves[max(0, c.wave)];
  if (!w) return;
  c.gap -= dt;
  // Whoever does not get there in time leaves it to the next one.
  if (c.turn && (c.turn.do !== "chase" || c.turn.state === "past" || (c.due -= dt) < 0)) c.turn = null;
  if (c.turn || c.gap > 0 || run.mercy > 0 || c.over) return;
  const busy = (s) => c.ring[s] || c.hang[s], held = (s) => c.ring[s] || (c.hang[s] && c.hang[s].t < 0.3), long = ringOf(run) + 0.9;
  // Somebody who lets them hang there gets the next one on his other side, in every group.
  if (!w.two && (held(-1) || held(1))) return;
  if (w.two && ((c.ring[-1] && c.ring[-1].rest > c.ring[-1].ring - 0.3) || (c.ring[1] && c.ring[1].rest > c.ring[1].ring - 0.3))) return;
  for (const o of run.things) { if (o.z + o.d < run.m) continue; if (o.z - o.d > run.m + v * long) break; if (!o.hit && abs(o.x - run.x) < o.w + 0.7) return; }
  for (const f of run.near) if (f.slow && f.do === "stand" && f.z > run.m && f.z < run.m + v * long && abs(f.x - run.x) < 1.5) return;
  let best = null, least = 1e9;
  for (const f of run.near) {
    if (f.do !== "chase" || busy(f.side)) continue;
    const q = abs(f.z - run.m + 2) + abs(f.x - run.x - f.side * 1.5) + (c.was === f.side ? 1.5 : 0);
    if (q < least) { least = q; best = f; }
  }
  if (!best) return;
  c.turn = best;
  c.due = 4;
  c.was = best.side;
  c.gap = w.beat * (run.cure ? 0.75 : 1) * (0.85 + run.rnd() * 0.3);
}

// ---------- one step of the clock ----------
// input as in stepRun(), and blow: 1 for his left elbow, 2 for the right one, 3 for both. tap: a finger has come down, wherever: he gets up with it.
export function stepChase(run, { dir = 0, shoot = null, armed = 0, stab = false, heal = 0, long = 0, boost = false, blow = 0, tap = false } = {}, dt = RUN.step) {
  const out = [], road = ROADS[run.road], { feel, chase: c, trim: fire } = run, tell = (t, f, more) => { say(run, out, t, f); if (more) Object.assign(out.at(-1), more); };
  if (run.state !== "run") return out;
  run.t += dt;
  if (fire) {
    fire.boost = max(0, fire.boost - dt);
    fire.cool = max(0, fire.cool - dt);
    if (boost && fire.kit.turbo && !fire.cool && !run.off) {
      fire.boost = break8.FIRE; fire.cool = break8.FIRE + 15; run.slow = 0;
      tell("boost");
      // Fire from both sides: nobody holds on there.
      for (const s of [-1, 1]) { const h = c.hang[s], f = c.ring[s]; if (h) { away(run, h, s, 1.2); c.hang[s] = null; tell("off", h, { side: s }); } if (f && f.do === "reach") { f.do = "chase"; c.ring[s] = null; } }
      if (c.seat) { away(run, c.seat.f, 1, 1.2); tell("off", c.seat.f, { side: 1 }); c.seat = null; }
      c.turn = null; c.gap = break8.FIRE;
    }
  }
  const hot = fire?.boost > 0;
  // Who has got hold of him has torn the bandage off as well. It is still his.
  if (run.cure && (run.off || c.hang[-1] || c.hang[1] || c.seat || run.hp < run.cure.was)) { run.cure = null; tell("torn"); }
  if (run.cure) run.cure.was = run.hp;
  if (run.off) {
    if (!run.held) run.off.t += dt;
    run.vx = 0;
    // Tipped over it slides on for some metres, whoever flew over the handlebar lies where he is.
    if (run.off.tip) { run.pace *= 1 - min(1, dt * 3.4); run.m = min(road.length - 1, run.m + feel.speed * run.smooth * run.pace * dt); }
    c.tilt *= 1 - min(1, dt * 2);
    // In his grip nothing else moves. Free again he can get up at once, and until he rides nobody touches him a second time.
    const who = run.held ? null : (crowd(run, tell, 0, feel, dt), !run.off.free && run.off.t > LIE.bend && upon(run));
    if (run.held || who) {
      if (who) { who.state = "grab"; seize(run, out, who); } else gripped(run, out, stab, dt);
      if (!run.held && run.state === "run") { Object.assign(run.off, { free: true, t: max(run.off.t, LIE.least) }); run.hp = max(run.hp, round(run.max * LIE.breath)); }
      return out;
    }
    // After a moment one tap is enough, and he sits on it again.
    if (run.off.t < LIE.least || (!tap && run.off.t < LIE.most)) return out;
    Object.assign(run, { off: null, mercy: LIE.up, pace: 0.25, slow: 0 });
    c.tilt = 0; c.gap = max(c.gap, LIE.up + 0.1);
    tell("mount");
    return out;
  }
  run.wait -= dt;
  run.mercy -= dt;
  run.balm -= dt;
  c.one = max(0, c.one - dt);
  run.slow = max(0, run.slow - dt);
  for (const s of [-1, 1]) { const arm = c.arm[s]; arm.rest = max(0, arm.rest - dt); if (arm.keep && !arm.rest) strike(run, tell, s); }
  if (heal && run.hp < run.max && run.balm <= 0 && !run.cure && !c.hang[-1] && !c.hang[1]) { run.cure = { t: 0, long, hp: heal, was: run.hp }; if (long) tell("cure"); }
  if (run.cure && shoot && armed > 0) run.cure = null;
  if (run.cure && (run.cure.t += dt) >= run.cure.long) { run.hp = min(run.max, run.hp + run.cure.hp); run.balm = RUN.salve; run.cure = null; tell("heal"); }
  if (shoot && armed > 0 && run.wait <= 1e-9) shot(run, out, tell, shoot);
  if (blow & 1) strike(run, tell, -1);
  if (blow & 2) strike(run, tell, 1);
  if (spent(run, tell)) return out;
  // ---------- where he goes ----------
  const m0 = run.m, x0 = run.x, one = c.hang[-1] || c.hang[1], both = c.hang[-1] && c.hang[1];
  // A button that is an elbow does not steer. But a thumb that steered there before goes on with it.
  for (const s of [-1, 1]) if (dir !== s || c.hang[s]) c.held[s] = false;
  c.way = dir;
  const way = dir && (!elbow(run, dir) || c.held[dir]) ? dir : 0;
  c.lean = one && !both ? way : 0;
  // With one hand at the gun, or with somebody who pulls, he gets to the side more slowly.
  const most = feel.strafe * run.quick * run.smooth * (c.one > 0 ? 0.72 : 1), want = way * most * (run.slow > 0 ? feel.drag : run.cure ? RUN.duck : one ? 0.5 : 1), stop = !way || way * run.vx < 0, push = (most / (stop ? feel.brake : feel.ease)) * dt, W = widthAt(road, m0, feel.side);
  run.vx += clamp(want - run.vx, -push, push);
  run.x += (run.vx + c.tilt * feel.drift) * dt;
  const load = (c.hang[-1] ? 0.86 : 1) * (c.hang[1] ? 0.86 : 1), goal = hot ? break8.FAST : (run.slow > 0 ? feel.drag : 1) * (run.cure ? RUN.tend : 1) * load;
  run.pace += (goal - run.pace) * min(1, dt * (goal < run.pace - 0.02 ? 6 : feel.gear * (hot ? 2.4 : 1)));
  const v = feel.speed * run.smooth * run.pace;
  run.m += v * dt;
  if (abs(run.x) > W) { const s = sign(run.x); run.x = s * W; if (run.vx * s > 0) { if (run.vx * s > 2) tell("edge"); run.vx = 0; } }
  if (beside(run, out, tell, feel, m0, x0, dt)) return out;
  if (grabs(run, x0, m0)) tell("pack");
  // He is as good as there: they stand still and look after him.
  if (!c.over && run.m > road.length - feel.quiet) { c.over = true; release(run, tell); }
  crowd(run, tell, v, feel, dt, m0, x0, out);
  if (spent(run, tell) || run.off) return out;
  // ---------- who has him ----------
  for (const s of [-1, 1]) { const f = c.ring[s]; if (f && f.rest < -feel.late) { if (f.look === "leaper" && feel.engine && !c.seat) mounted(run, tell, f); else grip(run, tell, f, s); } if (run.state !== "run") return out; }
  tilting(run, out, tell, feel, dt);
  if (run.off || run.state !== "run") return out;
  if (c.seat) shaking(run, tell, way || (blow & 1 ? -1 : blow & 2 ? 1 : 0), dt);
  if (run.state !== "run") return out;
  direct(run, v, feel, dt);
  if (run.m >= road.length) { run.m = road.length; run.state = "done"; tell("done"); }
  return out;
}
// Somebody has burst beside him, and that was the last of his health.
function spent(run, tell) { if (run.hp <= 0 && run.state === "run") { run.state = "lost"; tell("lost"); } return run.state !== "run"; }
// A shot takes the one he aims at, and everybody hears it: the rest of them wake sooner. Whoever stands still cannot be missed. A big one needs two.
function shot(run, out, tell, id) {
  const c = run.chase, f = run.near.find((o) => o.id === id);
  if (!f || !canShoot(run, f)) return;
  const still = f.do === "stand" || f.do === "perch", luck = run.luck() * 100, hit = still || !run.aim || (run.calm > 0 && run.t - run.last >= run.calm) || luck < run.aim((f.z - run.m) / run.feel.appear);
  run.wait = run.rate;
  run.last = run.t;
  run.shots++;
  c.one = 0.55;
  const dead = hit && --f.hp <= 0;
  if (dead) { if (c.ring[f.side] === f) c.ring[f.side] = null; drop(run, f); f.vx = f.vz = 0; }
  tell(hit ? "shot" : "miss", f, { dead });
  if (dead && f.look === "bloater") blast(run, out, f);
  const w = c.waves[f.wave];
  for (const o of run.near) if (o.state !== "down" && o.do === "stand" && !o.slow && hypot(o.x - f.x, o.z - f.z) < run.noisy) { o.roused = min(o.roused ?? 1e9, run.t + 0.2 + o.lag * 0.6); if (w && w.cried === null) w.cried = run.t + 0.2; }
}
// Everything that stands or lies in his way, and what it is good for.
function beside(run, out, tell, feel, m0, x0, dt) {
  const c = run.chase;
  for (const o of run.things) {
    if (o.z + o.d < run.m - 1) continue;
    if (o.z - o.d > run.m + 3) break;
    if (o.hit) continue;
    const dx = run.x - o.x, s = -(sign(dx) || 1), near = abs(dx) - o.w, in0 = o.z - o.d - 0.3, level = run.m + 0.75 > o.z - o.d && run.m < o.z + o.d + 0.2;
    if (o.high && level && near < 1.7) o.passed = run.t;
    // Close past it: whoever hangs on that side stays there, and the handlebar is free again. He is soft, so it costs the hero nothing.
    if (o.high && level && c.hang[s] && near < feel.scrape) { torn(run, tell, c.hang[s], s, o); if (near < 0.5) { run.x = o.x - s * (o.w + 0.55); run.vx = -s * 2.6; } o.bumped = true; continue; }
    if (abs(dx) > o.w + 0.28 || run.m < in0 || run.m > o.z + o.d + 0.2) continue;
    // Past it on the side where there is room: outside, along the edge, nobody gets through.
    const by = abs(o.x + (sign(dx) || 1) * (o.w + 0.45)) > feel.side ? -sign(o.x) : sign(dx) || 1;
    if (o.high && m0 > in0 + 0.25) { run.x = o.x + by * (o.w + 0.29); run.vx = 0; continue; }
    if (!o.bumped) {
      o.bumped = true;
      if (feel.engine && o.high && run.mercy <= 0 && abs(dx) < o.w - 0.05) { lost(run); fall(run, out, o, feel); run.m = min(run.m, in0); run.x = o.x + by * (o.w + 0.4); return true; }
      run.slow = feel.stumble;
      if (run.mercy <= 0) run.hp = max(1, run.hp - max(1, round(feel.knock * (feel.hurt || 1) * (1 - run.armor / 100))));
      tell("trip", null, { thing: o.k, high: !!o.high });
    }
    if (!o.high) { o.hit = true; continue; }
    run.m = min(run.m, in0);
    run.x = x0 + by * 5.2 * dt;
    run.vx = by * 2;
  }
  return false;
}
// Everybody who matters now.
function crowd(run, tell, v, feel, dt, m0 = run.m, x0 = run.x, out = []) {
  const c = run.chase;
  known(run, feel);
  for (const f of run.near) {
    if (f.state === "down" || f.state === "past") { f.t += dt; roll(run, f, v, dt); continue; }
    const fx = f.x, fz = f.z;
    if (f.state === "hidden" && f.z - run.m <= feel.appear) { f.state = "seen"; tell("seen", f); }
    behave(run, tell, f, v, feel, dt);
    if (f.state === "past" || f.state === "down" || f.state === "hidden") continue;
    // Something high: they run around it. But when he has led them close past it himself, whoever looks only at him runs into it, and stays there.
    if (f.do === "chase" || f.do === "come") for (const o of run.things) { if (o.z + o.d < f.z - 1) continue; if (o.z - o.d > f.z + 1) break; if (o.high && abs(f.x - o.x) < o.w + 0.22 && abs(f.z - o.z) < o.d + 0.3) { if (run.off || !(run.t - o.passed < 1.6)) { f.x = o.x + (sign(f.x - o.x) || 1) * (o.w + 0.24); continue; } if (c.turn === f) c.turn = null; torn(run, tell, f, sign(f.x - run.x) || 1, o); break; } }
    if (f.state === "down" || ["reach", "hang", "ride", "pounce"].includes(f.do) || f.hit || run.off) continue;
    if (f.z - run.m > 2 || f.z - run.m < -1 || gap(x0 - fx, fz - m0, run.x - f.x, f.z - run.m) > f.r) continue;
    // Whoever runs beside him is only pushed away when he swerves into him, and stumbles.
    if ((f.do === "chase" || f.do === "come") && v - f.vz < 5) { const s = sign(f.x - run.x) || f.side; if (c.turn === f) c.turn = null; f.x = run.x + s * (f.r + 0.25); f.vx = run.vx * 0.5 + s * 4; run.vx *= 0.35; f.do = "stumble"; f.t = 0; tell("bump", f, { side: s }); continue; }
    // He rides right into somebody.
    f.hit = true;
    if (meet(run, out, tell, f, feel)) return;
  }
}
// A motorcycle knocks the small ones aside, as it always did: that costs it something, and they are dead. Who sits on a bicycle has them on the handlebar.
function meet(run, out, tell, f, feel) {
  const c = run.chase, s = sign(f.x - run.x) || f.side;
  if (c.ring[f.side] === f) c.ring[f.side] = null;
  if (c.turn === f) c.turn = null;
  if (feel.engine) { const was = out.length, off = ram(run, out, f, feel); for (const e of out.slice(was)) if (e.t === "ram") e.small = !huge(f); if (off) lost(run); return off || run.state !== "run"; }
  if (f.look === "bloater" && run.mercy <= 0) { drop(run, f); blast(run, out, f); run.slow = feel.stumble; return run.state !== "run"; }
  if (huge(f) && run.mercy <= 0) { lost(run); fall(run, out, f, feel, 1); return true; }
  if (run.mercy > 0 || c.hang[s]) { away(run, f, s, 0.8); tell("bump", f, { side: s }); return false; }
  run.slow = max(run.slow, 0.3);
  grip(run, tell, f, s);
  return run.state !== "run";
}
// What is left of him rolls to a stop.
function roll(run, f, v, dt) {
  if (f.do === "fly") {
    if (!f.loose) {
      if (f.still) f.vz = 0; else { f.vx = run.vx + f.flung * 1.4; f.vz = v; }
      if (f.t > HOLD) Object.assign(f, { loose: true, vx: f.flung * (huge(f) ? 1.2 : 2.8 + 1.7 * f.hard), vz: f.still ? 0 : v * 0.86 });
    } else { f.vz = max(0, f.vz - (f.t < 0.36 ? 5 : 15) * dt); f.vx *= 1 - min(1, dt * (f.t < 0.4 ? 0.6 : 3.4)); }
  }
  else if (f.do === "spent" || f.do === "halt") { f.vz = max(0, f.vz - 7 * dt); f.vx *= 1 - min(1, dt * 3); }
  else return;
  f.x += f.vx * dt; f.z += f.vz * dt;
}
// They let him go.
function release(run, tell) {
  const c = run.chase;
  for (const s of [-1, 1]) { const h = c.hang[s]; if (h) { away(run, h, s, 0.5); tell("off", h, { side: s }); } c.hang[s] = c.ring[s] = null; }
  if (c.seat) { away(run, c.seat.f, 1, 0.5); tell("off", c.seat.f, { side: 1 }); c.seat = null; }
  c.turn = null;
  for (const f of run.near) if (f.state !== "down" && f.state !== "past" && ["turn", "come", "chase", "reach", "stumble", "snatch", "aim", "perch"].includes(f.do)) Object.assign(f, { do: "halt", state: "past", t: 0 });
  tell("calm");
}
// Whoever hangs there pulls. One on each side hold each other upright.
function tilting(run, out, tell, feel, dt) {
  const c = run.chase, weight = (s) => (c.hang[s] ? (huge(c.hang[s]) ? 1.5 : 1) : 0), pull = weight(1) - weight(-1), s = sign(pull);
  if (!pull) { c.tilt -= c.tilt * min(1, dt * 3.4); return; }
  const rate = feel.pull + feel.over * max(0, c.tilt * s);
  // Leaning to the other side holds one of them, a big one only slows that down.
  c.tilt += s * (rate * abs(pull) - (c.lean === -s ? rate + 0.06 : 0)) * dt;
  if (c.tilt * s >= 1) topple(run, out, tell, s);
}
// A leaper has landed on the seat behind him: he looks over his shoulder, and a few quick turns shake him off.
function mounted(run, tell, f) {
  const c = run.chase;
  c.ring[f.side] = null;
  Object.assign(f, { do: "ride", state: "grab", hit: true, t: 0 });
  c.seat = { f, t: 0, n: 0, last: 0, at: -9, bite: SEAT.first };
  tell("seat", f);
}
function shaking(run, tell, way, dt) {
  const q = run.chase.seat;
  q.t += dt;
  if (run.t - q.at > SEAT.within) q.n = 0;
  if (way && way !== q.last) { q.n++; q.at = run.t; tell("shake", q.f, { side: way, n: q.n }); }
  if (way) q.last = way;
  if (q.n >= SEAT.turns) { run.chase.seat = null; away(run, q.f, q.last, 1.1); tell("off", q.f, { side: q.last, seat: true }); return; }
  if (q.t >= q.bite) { q.bite = q.t + SEAT.every; hurt(run, tell, "claw", q.f, max(1, round(SEAT.bite * (run.feel.hurt || 1) * (1 - run.armor / 100)))); }
}
