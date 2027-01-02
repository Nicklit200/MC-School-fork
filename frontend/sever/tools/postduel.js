// A shoot-out with the sentries without a picture and without the game: the very rules of sentry.js and cover.js, and a hero made of a few numbers with a thumb that is late. So numbers can be
// tried by the thousand, see severPost.test.ts. Metres and seconds.
import { POST, createSentries } from "../sentry.js";

const { PI, abs, atan2, cos, hypot, max, min, round, sin, sqrt } = Math;
// guard: this part of every hit his clothes keep off. run, slow: how fast, and how much slower for half a second after a shot. sure(d, moves): out of a hundred, from so far. rate, mag, fill: see ITEMS.
// The owner as he was in his save of 2027-01-02, and somebody who has just begun.
export const HEROES = {
  his: { hp: 115, guard: 0.41, run: 4.87, slow: 0.6, range: 9, sure: (d, m) => min(97, 105 - 3 * d - (m ? 8 : 0)), dmg: () => 34, rate: 0.37, mag: 24, fill: 0.9 },
  legs5: { hp: 115, guard: 0.41, run: 5, slow: 0.84, range: 9, sure: (d, m) => min(97, 105 - 3 * d - (m ? 8 : 0)), dmg: () => 34, rate: 0.37, mag: 24, fill: 0.9 },
  green: { hp: 100, guard: 0.17, run: 4.5, slow: 0.6, range: 10, sure: (d, m) => 82 - 2.5 * d - (m ? 8 : 0), dmg: () => 40, rate: 0.37, mag: 12, fill: 0.9 },
  shotgun: { hp: 115, guard: 0.41, run: 4.87, slow: 0.6, range: 6.5, sure: (d, m) => max(35, min(97, 104 - 8.5 * max(0, d - 2)) - (m ? 8 : 0)), dmg: (d) => 62 * max(0.35, 1 - d / 8.8), rate: 1, mag: 2, fill: 1 },
  rifle: { hp: 115, guard: 0.41, run: 4.87, slow: 0.6, range: 13, sure: (d, m) => min(97, 103 - 1.2 * d - (m ? 8 : 0)), dmg: () => 58, rate: 0.64, mag: 5, fill: 1.5 },
  smg: { hp: 115, guard: 0.41, run: 4.87, slow: 0.6, range: 11, sure: (d, m) => min(97, 92 - 2.5 * d - (m ? 8 : 0)), dmg: () => 27, rate: 0.12, mag: 30, fill: 1.3 },
  machete: { hp: 115, guard: 0.41, run: 4.87, blow: [28.6, 0.52, 1.8] },
  axe: { hp: 100, guard: 0.17, run: 4.5, blow: [6, 0.7, 1.7] },
};
const box = (x, z, hw, hd, turn, h) => ({ x, z, hw, hd, c: cos(turn), s: sin(turn), h });
const holds = (o, x, z) => { const dx = x - o.x, dz = z - o.z; return abs(dx * o.c - dz * o.s) < o.hw && abs(dx * o.s + dz * o.c) < o.hd; };
// A world with nothing in it but these boxes.
export function yard(boxes, objects = []) {
  const met = { of: null, high: 0 };
  return { boxes, objects, place: { stops(x, z) { met.of = null; met.high = 0; for (const o of boxes) if (holds(o, x, z) && o.h > met.high) { met.of = o; met.high = o.h; } return met.of && met; } }, between: () => null, path: () => [] };
}
// Out of a seed the same dice every time.
export function dice(seed = 11) { return () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; }; }
let R = Math.random;
const U = (a, b) => a + R() * (b - a);

// n: how many of them, first: the one that is milder. manner: what he does with his thumbs: "stand" and "strafe" never let go of the button, "pre" lets go when it bangs, "rhythm" does that in the open and runs, "hides" never shows himself, "flees" stands so far beside his block (away: metres) and runs behind it when the first bullet falls, with shoots: and has fired until then, "charge" waits until
// one of them loads and runs around his bags. react: so late his thumb is. cover: he stands behind something. far: from so far, roll: he can. watch(S, f, t, s): is asked in every step, eyes: from so near they find him again.
export function duel(H, { n = 1, hp = POST.hp, first = false, manner = "pre", react = [0.35, 0.6], cover = false, far = 7.5, long = 90, spread = 0.55, roll = false, dt = 1 / 30, watch = null, seed = null, crowd = [], eyes = 9.5, away = 3, shoots = false } = {}) {
  if (seed !== null) R = dice(seed);
  const real = Math.random; Math.random = R;
  const s = { x: manner === "flees" ? away : 0, z: 0, l: 0, hp: H.hp, count: first ? {} : { "kill:sentry": 1, "once:fire": 1, "told:loads": 9 } }, foes = [], boxes = [], h = { left: H.mag || 0, cd: 0, fill: 0, shotAt: -9, safe: 0, roll: 0 };
  let t = 0, hits = 0, thumb = !["pre", "rhythm", "charge", "hides", "flees"].includes(manner) || shoots, rolls = 0, shots = 0, at = null;
  const spec = { hp, speed: 1.6, size: 1.06, sight: 9.5, xp: 60, armor: 0, hit: 20, delay: 1.35 };
  for (let i = 0; i < n; i++) { const a = (i - (n - 1) / 2) * spread, x = sin(a) * far, z = cos(a) * far; foes.push({ kind: "sentry", spec, x, z, home: { x, z }, hp, dir: a + PI, idle: i * 3, think: 0, alert: true, act: 0, stun: 0, wait: 0.5, push: {} }); boxes.push(box(x - sin(a) * 0.8, z - cos(a) * 0.8, 1.1, 0.24, a, 0.8)); if (cover) boxes.push(box(sin(a) * 0.7, cos(a) * 0.7, 0.8, 0.28, a, 0.86)); }
  for (const c of crowd) foes.push({ kind: c.kind || "walker", spec: { hp: 60, size: 1, speed: 1.4, ...c }, x: c.x, z: c.z, hp: c.hp || 60, dir: PI, alert: true, push: {} });
  const world = yard(boxes), dist = (f) => hypot(f.x - s.x, f.z - s.z), none = () => {};
  const g = {
    s, foes, world, mate: null, get up() { return thumb && !H.blow && h.fill <= 0 && h.left > 0; }, get safe() { return h.safe > 0; }, gone: false, eyes: () => eyes, hides: false, sneaking: false, glass: () => true, hidden: () => false, straight: () => true,
    takes: (f, k) => k, kill(f) { f.hp = 0; }, hurtMate: none, fight: none, noise(r, at2) { for (const f of foes) if (hypot(f.x - at2.x, f.z - at2.z) < r) f.alert = true; }, cry: none, float: none, burst: none, puff: none, streak: none, shake: none, floor: () => 0, night: 0, slow: none, halt: none, cleared(big, more) { at = { big, more }; },
    reach(k) { if (h.safe > 0) return false; s.hp -= max(1, round(k * (1 - H.guard))); hits++; return true; },
  };
  const S = createSentries(g), track = [];
  let side = 1, turnAt = 0, sees = null, delay = 0, goal = null;
  for (; t < long && s.hp > 0; t += dt) {
    const mine = foes.filter((f) => f.hp > 0 && f.kind === "sentry");
    if (!mine.length) break;
    // What he sees: bullets fall beside him, or nothing does.
    const what = mine.some((f) => f.do === "burst") ? "fire" : "calm";
    if (what !== sees) { sees = what; delay = U(...react); } else delay -= dt;
    if (delay <= 0 && (manner === "pre" || manner === "rhythm")) thumb = sees !== "fire";
    const near = mine.reduce((a, f) => (dist(f) < dist(a) ? f : a)), d = max(0.01, dist(near)), ux = (near.x - s.x) / d, uz = (near.z - s.z) / d;
    let go = null;
    if ((turnAt -= dt) < 0) { turnAt = U(1.6, 3.2); side = -side; }
    if (manner === "charge") {
      if (!goal && delay <= 0 && sees === "calm") goal = mine.find((f) => f.do === "load" && f.n < 1.1) || null;
      if (goal && goal.hp <= 0) goal = null;
      thumb = false;
      if (goal) { const a = atan2(-goal.home.x, -goal.home.z), sx = goal.x + cos(a) * 1.35 * side, sz = goal.z - sin(a) * 1.35 * side, q = hypot(sx - s.x, sz - s.z), shut = S.half(goal) < 1; if (q > 0.3 && (shut || dist(goal) > (H.blow ? H.blow[2] * 0.9 : 2.6))) go = [(sx - s.x) / q, (sz - s.z) / q]; thumb = !shut; }
    } else if (manner === "flees") {
      if (sees === "fire" && delay <= 0) { thumb = false; goal = true; }
      const q = hypot(s.x, s.z);
      if (goal && q > 0.1) go = [-s.x / max(q, 0.3), -s.z / max(q, 0.3)];
    } else if (!cover && (manner === "strafe" || (manner === "rhythm" && !thumb))) go = [-uz * side, ux * side];
    h.safe -= dt; h.roll -= dt;
    if (roll && sees === "fire" && delay <= 0 && h.roll <= 0 && (!cover || goal)) { h.safe = 0.32; h.roll = 0.411 + 0.224; const q = go || [-uz * side, ux * side], l = max(0.01, hypot(...q)); s.x += (q[0] / l) * 1.5; s.z += (q[1] / l) * 1.5; rolls++; }
    if (go) { const v = (H.run * (t - h.shotAt < 0.5 && !H.blow ? H.slow : 1)) / max(1, hypot(...go)); s.x += go[0] * v * dt; s.z += go[1] * v * dt; }
    // What he does with his hands.
    h.cd -= dt;
    if (H.blow) { const [dmg, sec, reach] = H.blow; if (d < reach && h.cd <= 0) { h.cd = sec; S.takes(near, 1, "", s); near.hp -= dmg * U(0.92, 1.08); shots++; if (near.hp <= 0) S.gone(near); } }
    else {
      if (h.fill > 0 && (h.fill -= dt) <= 0) h.left = H.mag;
      if (h.left < H.mag && h.fill <= 0 && t - h.shotAt > 2) h.fill = H.fill;
      const aim = mine.filter((f) => !S.shut(f) && dist(f) < H.range).sort((a, b) => dist(a) - dist(b))[0];
      if (thumb && aim && h.cd <= 0 && h.fill <= 0 && h.left > 0 && !S.dazed && h.safe <= 0) {
        h.cd = H.rate; h.left--; h.shotAt = t; shots++;
        S.fired(true);
        if (R() * 100 < H.sure(dist(aim), !!go) * S.half(aim)) { S.takes(aim, 1, "pistol", s); aim.hp -= H.dmg(dist(aim)) * U(0.92, 1.08); if (aim.hp <= 0) S.gone(aim); }
        if (h.left <= 0) h.fill = H.fill + 0.2;
      }
    }
    for (const f of foes) {
      if (f.hp <= 0) continue;
      f.idle += dt; f.wait -= dt;
      const q = dist(f);
      if (f.kind !== "sentry") { f.x += ((s.x - f.x) / max(0.1, q)) * f.spec.speed * dt; f.z += ((s.z - f.z) / max(0.1, q)) * f.spec.speed * dt; continue; }
      const own = S.act(f, dt, q, s);
      if (own?.go) { f.x += own.go[0] * own.speed * dt; f.z += own.go[1] * own.speed * dt; }
      // He comes up to him and strikes with the butt.
      else if (!own && f.alert) { if (q > 1.2) { f.x += ((s.x - f.x) / q) * 1.6 * dt; f.z += ((s.z - f.z) / q) * 1.6 * dt; } if (q < 1.7 && f.wait <= 0) { f.wait = spec.delay; if (f.struck && R() < 0.6) { s.hp -= round(spec.hit * (1 - H.guard)); hits++; } f.struck = true; } }
      if (s.hp <= 0) break;
    }
    S.tick(dt);
    watch?.(S, foes, t, s);
  }
  Math.random = real;
  return { won: s.hp > 0 && foes.every((f) => f.hp <= 0 || f.kind !== "sentry"), lost: min(H.hp, H.hp - s.hp), sec: t, hits, shots, rolls, end: at, crowd: foes.filter((f) => f.kind !== "sentry" && f.hp <= 0).length };
}
export function many(H, o, m, seed = 11) { R = dice(seed); const a = { won: 0, lost: 0, sec: 0, hits: 0, shots: 0 }; for (let i = 0; i < m; i++) { const r = duel(H, o); for (const k in a) a[k] += +r[k]; } for (const k in a) a[k] /= m; return a; }
