// The ride through the fog, on the bicycle and on the motorcycle. On foot he slips through a crowd. Here there are few of them, one or two at a time,
// and whoever hears the chain or the engine runs straight at him, throws himself at the handlebar and pulls until he tips over. What he does about it: he
// shoots them as long as they stand, he swerves away before one gets to him, and whoever has got hold of him he leads so close past something that
// stands in his way that he is torn off. Most of that stands in the middle of the way, every second or two: a wreck, crates, a rock, now and then one on
// each side with the way between them. He has to get around it anyway: whoever rides straight into it is dead. There is no blow, and nothing to hammer on: his
// thumbs only steer. Nobody is very strong, so there is time for it. But whoever lets them pull for long is tipped over, and who gets to him while he lies
// there has him: his knife, or it is over.
// Rules without a picture: chaseview.js draws them, runner.js reads his thumbs, roads.js hands every step of such a ride over to stepChase().
import { THINGS, widthAt } from "./crowd.js";
import { ROADS, RUN, blast, canShoot, drop, fall, gap, gripped, ram, say, seize } from "./roads.js";
import { BREAKS, break8 } from "./ramming.js";
import { grabs } from "./wayside.js";

const { abs, min, max, sign, hypot, round, floor, sqrt, sin, cos } = Math, clamp = (v, a, b) => (v < a ? a : v > b ? b : v), mix = (a, b, t) => a + (b - a) * t, smooth = (t) => t * t * (3 - 2 * t);

// Metres and seconds, on top of RIDE and MOTO in roads.js.
// side: so far he can go to each side: the way is narrower than the field is for his feet, so everything flies past him. range: from here on he can
// shoot. start, span, tail, quiet: before the first group, from one to the next, after the last one, and the last metres, where nobody is any more.
// ear: so far the first of them hears him when he comes straight at them, aside: every metre to the side counts as so many: whoever keeps to the
// other side of the way wakes fewer. turn: so long one of them needs until he runs, meet: so fast he comes at him then, wide: to a spot so far beside him.
// dash: from so near he throws himself at the handlebar, dodge: whoever is farther to the side by then is missed.
// along: so long it takes until he has hold of it. claw: what that costs, fall: to be tipped over.
// pull, over: how fast one who hangs there tips him over, at the beginning and at the end, drift: so fast he is drawn to that side when it lies
// all the way over, not enough to get him to the edge by itself, scrape: so near past something high, and whoever hangs on that side is torn off.
// near: how much faster than he somebody is who has missed him, legs: how quickly he gets that fast, breath: so long he can, the least and the most.
// beat: from one who comes beside him to the next, in the first group and in the last. gates: from one of the things in his way to the next, posts: the same
// along the edges.
export const BICYCLE = {
  side: 7.8, appear: 56, clear: 37, range: 45, lay: 96, strafe: 9, ease: 0.5, brake: 0.45, gear: 2.2, drag: 0.5,
  start: 74, span: 122, tail: 58, quiet: 60, ear: 34, aside: 3, turn: 0.35, meet: 4.4, wide: 1.5, dash: 8, dodge: 3.1,
  along: 1.15, claw: 0, fall: 22,
  pull: 0.08, over: 0.09, drift: 1, scrape: 1.9, near: 4, legs: 9, breath: [3.5, 5.5], beat: [3, 2], more: 0, gates: [17, 24], posts: [44, 66],
};
export const MOTORCYCLE = {
  side: 8.4, range: 56, strafe: 9.5, ease: 0.6, brake: 0.5,
  start: 100, span: 170, tail: 84, quiet: 60, ear: 52, aside: 3.3, turn: 0.3, meet: 5.4, wide: 1.9, dash: 11.5, dodge: 3.5,
  along: 1, claw: 0, fall: 25,
  pull: 0.1, over: 0.1, drift: 1.2, scrape: 2.1, near: 6, legs: 15, breath: [3, 4.5], beat: [2.5, 1.7], more: 1, gates: [26, 36], posts: [54, 80],
};
// He lies there for so long before he can get up with a tap, and not longer than this in any case. up: then nobody touches him for a moment.
// Whoever gets to him before that has him. bend: so long it takes until one who is there already bends down to him, arm: so near he has to be, run: so
// much of the speed of a ride they come with, hears: so far the crash wakes whoever still stands there. breath: with so much of his health at least he rides on
// when he has cut himself free.
export const LIE = { least: 1.5, most: 3, up: 1.2, bend: 0.55, arm: 1.25, run: 0.74, hears: 16, breath: 0.3 };
// Somebody leaps: so long he presses himself down, so long he flies, and so near to the spot he has to be to be hit.
export const LEAP = { sign: 0.85, air: 0.55, hit: 1.05 };
// He throws himself at him: in the first part of that time he comes up beside him, then his claws go out to the handlebar. at: when each part ends, x, z:
// where he is by then, beside him and before him.
const ALONG = [{ at: 0.52, x: 1.34, z: 1.3 }, { at: 0.86, x: 1.12, z: 1.4 }, { at: 1, x: 0.88, z: 1.2 }];
// Whoever hangs there bites as well: the first time after so long, then every so often, and every time it costs so much more.
export const GNAW = { first: 2.6, every: 1.8, bite: 3, more: 2, most: 11 };
// On the seat behind him: so many quick turns to the other side shake him off, each of them within so long. bite: what he takes, every so often.
export const SEAT = { turns: 3, within: 1, bite: 6, every: 1.3, first: 1.1 };
// The very first ride of all is gentle: the first ones need longer until they have hold of him, and they leave him time. pull: so much weaker they are.
const GENTLE = { along: [2, 1.8, 1.6], after: 1.5, beat: 1.45, claw: 0.75, pull: 0.75 };

// What comes between the first of them and the last ones, every road in its own order. side: one beside the way, pair: one on each side, jump: a leaper
// crouches beside it, block: a big one stands in the middle of it, for the motorcycle only.
const ORDER = { bor: ["side"], quarry: ["block"], depot: ["side", "block", "pair"], oak: ["jump", "side", "pair"], deep: ["block", "side", "pair"], farm: ["side", "jump", "pair"], hospital: ["pair", "block", "jump"], town: ["pair", "jump", "block", "side"], black: ["jump", "block", "side", "pair"], bunker: ["block", "pair", "jump", "side"] };
// Who runs here, and what he sees between two of them, see chaseview.js.
const QUICK = { hospital: ["patient", "sprinter"], bor: ["runner", "sprinter"], quarry: ["runner", "sprinter"] };
const SIGHTS = { oak: ["wolves", "crows"], farm: ["crows", "wolves"], black: ["wolves", "crows"], bunker: ["crows", "wolves"] };
const huge = (f) => f.look === "heavy";
// Whoever has lost his hold stays there for so long until he flies.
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
  const pick = (l) => l[floor(rnd() * l.length)], order = ORDER[road.id] || ["side", "block", "pair"], quick = QUICK[road.id] || ["sprinter", "sprinter", "runner"];
  const c = {
    gentle, waves: [], sights: [], next: 0, wave: -1, tilt: 0, lean: 0, one: 0, gap: 0, over: false,
    // Who is on each of his sides, -1 and 1: who runs along there, and who hangs on the handlebar.
    beside: { "-1": null, 1: null }, hang: { "-1": null, 1: null },
    seat: null, stats: { came: 0, grips: 0, falls: 0, torn: 0, off: 0, spent: 0 },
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
  // One of those who run, beside the way. Where many of this road are gone already, one or the other of them is not there.
  const runs = (q, z, wave, sure = false) => { if (sure || rnd() < 0.35 + 0.65 * run.dense) put(pick(quick), q * (3 + rnd() * 2), z + (rnd() - 0.5) * 3, wave); };
  for (let i = 0; i < n; i++) {
    const at = first + ((last - first) * i) / (n - 1) + (i && i < n - 1 ? (rnd() - 0.5) * 12 : 0);
    let kind = !i ? "few" : i === n - 1 ? "many" : order[(i - 1 + shift) % order.length];
    if ((kind === "jump" && (!jump || gentle)) || (kind === "block" && !moto) || (kind === "pair" && gentle)) kind = "side";
    const w = { i, at, kind, side, beat: mix(...feel.beat, i / (n - 1)) * (gentle ? GENTLE.beat : 1), two: !gentle && i > 0, cried: null };
    c.waves.push(w);
    if (kind !== "jump" && kind !== "block") runs(side, at, i, true);
    if (kind === "pair") runs(-side, at + 14 + rnd() * 6, i);
    else if (kind === "jump") put("leaper", -side * (5 + rnd() * 1.6), at + 18, i, { do: "perch", side: -side });
    else if (kind === "block") put("heavy", (rnd() - 0.5) * 2, at + 10, i, { slow: true, deaf: true });
    // At the end there are two of them.
    else if (kind === "many" && !gentle) runs(-side, at + 12, i, true);
    // Somebody full of gas stands right beside them now and then: one shot, and all of them lie there.
    if (burst && i && !gentle && kind !== "jump" && rnd() < 0.25) put("bloater", side * 3.6, at + 2.4, i, { slow: true, deaf: true });
    // Between two of them he can breathe for a moment, and there is something to see.
    if (i < n - 1) c.sights.push({ at: at + (last - first) / (n - 1) * 0.72, k: (SIGHTS[road.id] || ["crows"])[(i + shift) % (SIGHTS[road.id]?.length || 1)], side: -side, n: i });
    side = -side;
  }
  run.foes.sort((a, b) => a.z - b.z).forEach((f, i) => Object.assign(f, { n: i, id: "f" + i }));
  // Most of what tears them off stands in the middle of his way, now and then a little beside it, or one on each side with the way between them. Here and there
  // something lies there over which one only stumbles, never twice in a row: whoever has one of them on him does not wait for long.
  const field = (m, high) => { const at = run.back ? L - m : m, kinds = (road.field.find(([a, b]) => at >= a && at <= b) || road.field[at < L / 2 ? 0 : road.field.length - 1])[3].filter((k) => !!THINGS[k].high === high); return kinds.length ? pick(kinds) : pick(high ? road.field.flatMap((v) => v[3]).filter((k) => THINGS[k].high) : ["log", "tyres", "stump"]); };
  run.things = [];
  const lay = (k, x, m) => { const o = THINGS[k]; if (run.things.some((q) => abs(q.z - m) < q.d + o.d + 1 && abs(q.x - x) < q.w + o.w + 1.2)) return; run.things.push({ k, x, z: m, w: o.w, d: o.d, high: o.high || 0, hit: false, bumped: false, turn: k === "tree" || k === "rock" || k === "bale" ? rnd() * 6.3 : (rnd() - 0.5) * 0.24 }); };
  const slim = (k) => THINGS[k].w < 0.4, tall = [...new Set(road.field.flatMap((v) => v[3]))].filter((k) => THINGS[k].high), one = (l, k) => (l.length ? pick(l) : k);
  // In the middle stands what is wide: a car that has been left there, crates, whatever this part of the road has.
  const broad = (m) => { const k = field(m, true); return rnd() < 0.3 ? "wreck" : slim(k) ? one(tall.filter((q) => !slim(q)), "crates") : k; };
  for (let m = 34 + rnd() * 8, q = rnd() < 0.5 ? -1 : 1, j = 0, u = 0; m < L - 40; m += mix(...feel.gates, rnd()), j++) {
    u = j && u < 0.9 ? rnd() : rnd() * 0.9;
    const k = broad(m), w = THINGS[k].w;
    // Never the same side twice, and the first one is an easy one: right before him, with all the time he needs.
    if (!j || u < 0.5) lay(k, (rnd() - 0.5) * 2.2, m);
    else if (u < 0.74) { q = -q; lay(k, q * (1.7 + rnd() * 1.3), m); }
    else if (u < 0.9) { const k2 = broad(m), free = feel.scrape * (0.86 + rnd() * 0.1), x = (rnd() - 0.5) * 1.6; lay(k, x - w - free, m); lay(k2, x + THINGS[k2].w + free, m + (rnd() - 0.5) * 1.2); }
    else lay(field(m, false), (rnd() - 0.5) * 3, m);
  }
  // Along the edges there is less of it. What is slim stands right behind the edge: whoever rides along there passes it so closely that nobody stays on that
  // side, and never runs into it. Every second one is wide and stands right on the edge, so nobody gets there with one thumb held down.
  for (const s of [-1, 1]) for (let m = 30 + rnd() * 12, j = floor(rnd() * 2); m < L - 34; m += mix(...feel.posts, rnd()), j++) {
    let k = field(m, true);
    if (slim(k) !== !!(j % 2)) k = j % 2 ? one(tall.filter(slim), "pole") : one(tall.filter((q) => !slim(q)), "crates");
    const w = THINGS[k].w, edge = widthAt(road, m, W);
    lay(k, s * (slim(k) ? edge + 0.46 + w + rnd() * 0.15 : edge - w * 0.3), m);
  }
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

// ---------- who is there ----------
// Whoever is on one of his sides right now, or nobody. s: -1 on the left, 1 on the right.
export const at = (run, s) => (run.chase && !run.off && run.state === "run" ? run.chase.hang[s] || run.chase.beside[s] : null);
// How near the one who runs along there is to getting hold of him, from 0 to 1, or null when nobody does.
export const closing = (run, s) => { const f = run.chase?.beside[s]; return f ? clamp(1 - f.rest / f.along, 0, 1) : null; };
// The next thing ahead that would tear off whoever is on that side, or nothing. Past it there has to be room for him, and he has to get there in time.
const past = (o, s) => o.x - s * (o.w + 1);
export const scraper = (run, s) => run.things.find((o) => o.high && !o.bumped && o.z > run.m + 1.5 && o.z < run.m + 34 && abs(past(o, s)) < run.feel.side - 0.3 && abs(past(o, s) - run.x) < 1 + ((o.z - run.m) / (run.feel.speed * run.smooth)) * run.feel.strafe * 0.7) || null;
// Which way he has to steer for that: -1, 1, or 0 when he only has to go on.
export const lead = (run, s) => { const o = scraper(run, s), d = o ? past(o, s) - run.x : 0; return abs(d) < 0.45 ? 0 : sign(d); };
// He loses his hold, rolls and stays behind. He is not dead for it: that counts for nothing. hard: how far he flies.
function away(run, f, s, hard) {
  // still: somebody who stood there and never ran stays where he is. The others are beside him for one moment more, then they are gone.
  Object.assign(f, { do: "fly", state: "past", still: f.slow && f.do !== "hang", t: 0, flung: s, hard, vx: 0, vz: 0, loose: false });
}

// ---------- what they do ----------
// One of them has got hold of him.
function grip(run, tell, f, s) {
  const c = run.chase, { feel } = run, was = c.hang[s], n = feel.claw ? max(1, round(feel.claw * (c.gentle ? GENTLE.claw : 1) * (feel.hurt || 1) * (1 - run.armor / 100))) : 0;
  // There is room for one on every side: whoever hung there before has lost his hold.
  if (was && was !== f) away(run, was, s, 0.6);
  c.beside[s] = null;
  c.hang[s] = f;
  c.stats.grips++;
  Object.assign(f, { do: "hang", state: "grab", hit: true, t: 0, gnaw: GNAW.first, bites: 0, side: s });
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
  for (const s of [-1, 1]) { const h = c.hang[s], f = c.beside[s]; if (h && h !== pin) away(run, h, s, 0.6); if (f) Object.assign(f, f.look === "leaper" ? { do: "sprawl", state: "past" } : { do: f.slow ? "stand" : "chase", state: "seen" }); c.hang[s] = c.beside[s] = null; }
  if (c.seat && c.seat.f !== pin) away(run, c.seat.f, c.tilt > 0 ? 1 : -1, 0.6);
  if (pin) Object.assign(pin, { do: "pin", state: "grab", hit: true, t: 0, side: s0 || pin.side || 1 });
  for (const f of run.near) if (f.do === "stand" && !f.slow && f.state !== "down" && hypot(f.x - run.x, f.z - run.m) < LIE.hears) f.roused = min(f.roused ?? 1e9, run.t + f.lag * 0.35);
  c.seat = c.turn = null;
  c.gap = 1;
}
// Torn off at something high: he is dead, and that counts.
function torn(run, tell, f, s, o) {
  const c = run.chase;
  if (c.hang[s] === f) { c.hang[s] = null; c.tilt *= 0.25; } else c.beside[s] = null;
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
        if (f.look !== "bloater" && left > 0.1 && left < 1.2 && abs(dx) < 2.2 && abs(dx) > f.r && !c.beside[s] && !c.hang[s] && run.mercy <= 0) reach(run, tell, f, s, left);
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
      // He runs straight at him, along his own side. Near enough he throws himself at the handlebar. Whoever has swerved away by then is missed, and the other
      // one lies in the grass. When somebody is there already he has to wait for his turn.
      if (dz > feel.dash) { const tx = run.x + f.side * feel.wide - f.x, tz = -(dz - feel.dash * 0.4), l = hypot(tx * 1.7, tz) || 1, fast = feel.meet * f.dash; legs(f, ((tx * 1.7) / l) * fast, (tz / l) * fast, feel.legs * 1.5, dt); return; }
      const two = c.waves[f.wave]?.two;
      if (dz > 0 && abs(dx) >= feel.dodge) { away(run, f, -s, 0.7); f.still = true; tell("close", f); return; }
      if (dz > 0 && run.mercy <= 0 && !c.over && !c.beside[f.side] && !c.hang[f.side] && (two || !(c.beside[-f.side] || c.hang[-f.side]))) { f.side = abs(dx) > 0.9 && !c.beside[s] && !c.hang[s] ? s : f.side; if (c.turn) c.turn = null; c.gap = max(c.gap, 0.6); return reach(run, tell, f, f.side); }
      f.do = "chase";
      f.t = 0;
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
      if (c.turn === f && (c.beside[f.side] || c.hang[f.side])) c.turn = null;
      for (const o of run.near) if (o !== f && o.do === "chase" && o.side === f.side && (o === c.turn || (f !== c.turn && o.z > f.z))) j++;
      // While somebody hangs on his other side the next one is already at his wheel.
      const mine = c.turn === f, tz = mine ? 0.5 : !j && c.hang[-f.side] ? -1.3 : -3 - j * 2.1, tx = f.side * (mine ? 1.45 : 1.05 + j * 0.35) + sin(run.t * 2.1 + f.turn) * 0.25, top = run.trim?.boost > 0 ? pace * 0.95 : pace + feel.near;
      // As long as he is beside him he keeps his distance, whichever way the hero steers. To his other side he gets behind his back, never through him.
      const level = dz > -1.4 && !mine, wx = level ? clamp((s * 1.75 - dx) * 5, -6, 6) + run.vx : clamp((run.x + tx - f.x) * (mine ? 5 : 2.6), mine ? -7 : -4.5, mine ? 7 : 4.5) + run.vx * 0.5, wz = clamp(v + clamp((tz - dz) * 1.9, -5, feel.near), 0, top);
      legs(f, wx, wz, feel.legs, dt);
      if (mine && abs(dz - tz) < 0.8 && abs(dx - tx) < 0.7) { c.turn = null; reach(run, tell, f, f.side); }
      return;
    }
    case "reach": {
      // Where he is follows from the time that is left, so what can be seen and what counts are the same.
      f.rest -= dt;
      const u = clamp(1 - f.rest / f.along, 0, 1);
      let x = f.from, z = f.start, was = 0;
      for (const q of ALONG) { const e = smooth(clamp((u - was) / (q.at - was), 0, 1)); x = mix(x, f.side * q.x, e); z = mix(z, q.z, e); was = q.at; }
      const nx = run.x + x, nz = run.m + z;
      f.vx = (nx - f.x) / dt; f.vz = (nz - f.z) / dt; f.x = nx; f.z = nz;
      return;
    }
    case "snatch":
      // He stands still, it is the hero who comes closer.
      f.rest = (dz - 0.7) / max(3, v);
      if (abs(dx) > 2.7 || dz < 0) { if (c.beside[f.side] === f) c.beside[f.side] = null; f.do = "stand"; f.slow = false; f.state = "past"; tell("close", f); }
      return;
    case "hang":
      f.x = run.x + f.side * 0.9; f.z = run.m + 0.95; f.vx = run.vx; f.vz = v;
      if (f.t >= f.gnaw) { f.gnaw = f.t + GNAW.every; hurt(run, tell, "claw", f, max(1, round(min(GNAW.most, GNAW.bite + GNAW.more * f.bites++) * (c.gentle ? GENTLE.claw : 1) * (feel.hurt || 1) * (1 - run.armor / 100))), { side: f.side }); }
      return;
    case "ride": f.x = run.x; f.z = run.m - 0.75; f.vz = v; return;
    case "perch": {
      const left = dz / max(3, v);
      if (left > LEAP.sign + LEAP.air || left < 0.5 || run.mercy > 0.6) return;
      // Somebody is on that side already: this one comes too late.
      if (c.beside[s] || c.hang[s]) { f.do = "stand"; f.slow = true; return; }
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
      if (!c.beside[f.side] && !c.hang[f.side] && left <= 0.9 && !f.along) { f.along = 0.9; c.beside[f.side] = f; c.stats.came++; tell("reach", f, { side: f.side }); }
      if (c.beside[f.side] === f) f.rest = left;
      // Whoever is somewhere else by then has nothing to fear from him any more.
      if (f.do === "pounce" && abs(run.x - f.mark) > LEAP.hit + 0.5 && c.beside[f.side] === f) c.beside[f.side] = null;
      if (left > 0 || f.do === "aim") return;
      if (c.beside[f.side] === f) return;
      f.do = "sprawl"; f.t = 0; f.vx = 0; f.state = "past";
      tell("close", f);
      return;
    }
  }
}
const alongOf = (run) => { const c = run.chase; return c.gentle ? GENTLE.along[c.stats.came] || GENTLE.after : run.feel.along; };
// He is beside him and reaches for the handlebar. left: so long until he has it.
function reach(run, tell, f, s, left = alongOf(run)) {
  const c = run.chase;
  Object.assign(f, { do: f.slow ? "snatch" : "reach", state: "grab", side: s, along: left, rest: left, from: f.x - run.x, start: f.z - run.m });
  c.beside[s] = f;
  c.stats.came++;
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
  const busy = (s) => c.beside[s] || c.hang[s], held = (s) => c.beside[s] || (c.hang[s] && c.hang[s].t < 2.5), fresh = (s) => c.beside[s] && c.beside[s].rest > c.beside[s].along - 0.6, long = 0.5;
  // One after the other. But whoever lets somebody hang there gets the next one on his other side, in every group.
  if (!w.two && (held(-1) || held(1))) return;
  if (w.two && (fresh(-1) || fresh(1))) return;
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
// input as in stepRun(), and tap: a finger has come down, wherever: he gets up with it.
export function stepChase(run, { dir = 0, shoot = null, armed = 0, stab = false, heal = 0, long = 0, boost = false, tap = false } = {}, dt = RUN.step) {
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
      for (const s of [-1, 1]) { const h = c.hang[s], f = c.beside[s]; if (h) { away(run, h, s, 1.2); c.hang[s] = null; tell("off", h, { side: s }); } if (f && f.do === "reach") { f.do = "chase"; c.beside[s] = null; } }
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
  if (heal && run.hp < run.max && run.balm <= 0 && !run.cure && !c.hang[-1] && !c.hang[1]) { run.cure = { t: 0, long, hp: heal, was: run.hp }; if (long) tell("cure"); }
  if (run.cure && shoot && armed > 0) run.cure = null;
  if (run.cure && (run.cure.t += dt) >= run.cure.long) { run.hp = min(run.max, run.hp + run.cure.hp); run.balm = RUN.salve; run.cure = null; tell("heal"); }
  if (shoot && armed > 0 && run.wait <= 1e-9) shot(run, out, tell, shoot);
  if (spent(run, tell)) return out;
  // ---------- where he goes ----------
  const m0 = run.m, x0 = run.x, one = c.hang[-1] || c.hang[1], both = c.hang[-1] && c.hang[1];
  c.lean = one && !both ? dir : 0;
  // With one hand at the gun, or with somebody who pulls, he gets to the side more slowly.
  const most = feel.strafe * run.quick * run.smooth * (c.one > 0 ? 0.72 : 1), want = dir * most * (run.slow > 0 ? feel.drag : run.cure ? RUN.duck : one ? 0.75 : 1), stop = !dir || dir * run.vx < 0, push = (most / (stop ? feel.brake : feel.ease)) * dt, W = widthAt(road, m0, feel.side);
  run.vx += clamp(want - run.vx, -push, push);
  run.x += (run.vx + c.tilt * feel.drift) * dt;
  const load = (c.hang[-1] ? 0.86 : 1) * (c.hang[1] ? 0.86 : 1), goal = hot ? break8.FAST : (run.slow > 0 ? feel.drag : 1) * (run.cure && !run.nimble ? RUN.tend : 1) * load;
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
  for (const s of [-1, 1]) { const f = c.beside[s]; if (f && f.rest <= 0) { if (f.look === "leaper" && feel.engine && !c.seat) mounted(run, tell, f); else grip(run, tell, f, s); } if (run.state !== "run") return out; }
  tilting(run, out, tell, feel, dt);
  if (run.off || run.state !== "run") return out;
  if (c.seat) shaking(run, tell, dir, dt);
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
  if (dead) { if (c.beside[f.side] === f) c.beside[f.side] = null; drop(run, f); f.vx = f.vz = 0; }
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
    // Close past it: whoever is on that side stays there, and the handlebar is free again. He is soft, so it costs the hero nothing. Whoever runs along is a
    // little ahead of him and farther out. Over something low he only stumbles: he has lost his hold, but he gets up again.
    const f = c.hang[s] || (c.beside[s]?.do === "reach" && c.beside[s].along - c.beside[s].rest > 0.3 ? c.beside[s] : null), runs = f && f.do === "reach";
    if (f && (runs ? f.z + 0.3 > o.z - o.d && f.z - 0.5 < o.z + o.d : level) && near < (o.high ? feel.scrape + (runs ? 0.3 : 0) : runs ? 1.5 : -9)) {
      if (o.high) torn(run, tell, f, s, o);
      else { c.hang[s] = c.beside[s] = null; c.tilt *= 0.25; c.stats.off++; away(run, f, s, 0.8); tell("off", f, { side: s, thing: o.k }); }
      if (near < 0.5) { run.x = o.x - s * (o.w + 0.55); run.vx = -s * 2.6; }
      o.bumped = true;
      continue;
    }
    if (abs(dx) > o.w + 0.28 || run.m < in0 || run.m > o.z + o.d + 0.2) continue;
    // Past it on the side where there is room: outside, along the edge, nobody gets through.
    const by = abs(o.x + (sign(dx) || 1) * (o.w + 0.45)) > feel.side ? -sign(o.x) : sign(dx) || 1;
    if (o.high && m0 > in0 + 0.25) { run.x = o.x + by * (o.w + 0.29); run.vx = 0; continue; }
    // Behind a ram, and as long as the fire burns, he goes right through what is light: boards, straw and drums fly, and he is only a little slower.
    if (o.high && !o.bumped && (run.trim?.kit.ram || run.trim?.boost > 0) && BREAKS.includes(o.k)) { o.hit = o.burst = true; run.pace *= run.trim.boost > 0 ? 0.97 : 0.82; tell("through", null, { o, thing: o.k, side: -(sign(dx) || 1) }); continue; }
    if (!o.bumped) {
      o.bumped = true;
      // Straight into it: that is the end. Whoever only catches the edge of it stumbles: he has to get near it, so that much is forgiven.
      // In the fire it only costs him the fire.
      const burns = run.trim?.boost > 0;
      if (burns) run.trim.boost = 0;
      if (o.high && run.mercy <= 0 && !burns && abs(dx) < max(0.2, o.w * 0.6)) { crash(run, tell, o, by, in0); return true; }
      const n = max(1, round(feel.knock * (feel.hurt || 1) * (1 - run.armor / 100)));
      if (o.high && run.mercy <= 0 && run.hp <= n) { crash(run, tell, o, by, in0); return true; }
      run.slow = feel.stumble;
      if (run.mercy <= 0) run.hp = max(1, run.hp - n);
      tell("trip", null, { thing: o.k, high: !!o.high });
    }
    if (!o.high) { o.hit = true; continue; }
    run.m = min(run.m, in0);
    run.x = x0 + by * 5.2 * dt;
    run.vx = by * 2;
  }
  return false;
}
// He has ridden into something that does not give way. Only iron health gets him up once more, beside it.
function crash(run, tell, o, by, in0) {
  lost(run);
  run.m = min(run.m, in0);
  const n = run.hp;
  Object.assign(run, { hp: 0, vx: 0, pace: 0, off: { t: 0, id: null, crash: true } });
  tell("thrown", null, { n, thing: o.k, dead: !run.rise });
  if (!run.rise) { run.state = "lost"; tell("lost"); return; }
  Object.assign(run, { rise: false, hp: round(run.max / 2), x: o.x + by * (o.w + 0.5) });
  run.off.free = true;
  tell("rise");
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
    // Something high: whoever runs behind him runs around it.
    if (f.do === "chase" || f.do === "come") for (const o of run.things) { if (o.z + o.d < f.z - 1) continue; if (o.z - o.d > f.z + 1) break; if (o.high && abs(f.x - o.x) < o.w + 0.22 && abs(f.z - o.z) < o.d + 0.3) f.x = o.x + (sign(f.x - o.x) || 1) * (o.w + 0.24); }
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
  if (c.beside[f.side] === f) c.beside[f.side] = null;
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
  for (const s of [-1, 1]) { const h = c.hang[s]; if (h) { away(run, h, s, 0.5); tell("off", h, { side: s }); } c.hang[s] = c.beside[s] = null; }
  if (c.seat) { away(run, c.seat.f, 1, 0.5); tell("off", c.seat.f, { side: 1 }); c.seat = null; }
  c.turn = null;
  for (const f of run.near) if (f.state !== "down" && f.state !== "past" && ["turn", "come", "chase", "reach", "stumble", "snatch", "aim", "perch"].includes(f.do)) Object.assign(f, { do: "halt", state: "past", t: 0 });
  tell("calm");
}
// Whoever hangs there pulls. One on each side hold each other upright.
function tilting(run, out, tell, feel, dt) {
  const c = run.chase, weight = (s) => (c.hang[s] ? (huge(c.hang[s]) ? 1.5 : 1) : 0), pull = weight(1) - weight(-1), s = sign(pull);
  if (!pull) { c.tilt -= c.tilt * min(1, dt * 3.4); return; }
  const rate = (feel.pull + feel.over * max(0, c.tilt * s)) * (c.gentle ? GENTLE.pull : 1);
  // Leaning to the other side only slows that down: he has to be got rid of.
  c.tilt += s * rate * (abs(pull) - (c.lean === -s ? 0.25 : 0)) * dt;
  if (c.tilt * s >= 1) topple(run, out, tell, s);
}
// A leaper has landed on the seat behind him: he looks over his shoulder, and a few quick turns shake him off.
function mounted(run, tell, f) {
  const c = run.chase;
  c.beside[f.side] = null;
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
