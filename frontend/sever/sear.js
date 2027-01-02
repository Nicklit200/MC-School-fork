// The rules of the meat over the fire, without a picture. It lies on the iron and browns from below, now and then its own fat sets it on fire, and his
// thumb pushes it about, turns it over and takes it off. How brown a side is goes from 0, raw, over 1, golden, to 2, black. Nobody is told how far it is:
// he sees it. Seconds and shares, places on the iron from -1 to 1.
const { max, min, abs, exp } = Math, clamp = (v, a = 0, b = 1) => max(a, min(b, v));
// ---------- the fire ----------
// sec: so long a side needs in the middle of the iron until it is 1. cool, hot: how much slower and faster it goes at both ends.
export const IRON = { sec: 6.4, cool: 0.62, hot: 1.45 };
// gold: here a side is right. fair: so far around it that is only a small mistake, and beyond that it is spoilt. coal: here he takes it off himself.
export const GOLD = [0.86, 1.3], FAIR = [0.6, 1.62], COAL = 2.5, HALF = 0.3;
// runs: from here on the fat drips. first, next: so long until a drop falls that catches fire. falls: until it has come down and hissed: whoever has seen it is out of there by
// then. rise: until the flame stands, most: so long it is fed, dies: without meat over it. near, out: how far beside it is still in it. more: so much faster it browns in there.
export const FLARE = { runs: 0.34, first: [1, 2.2], next: [2.4, 4.2], falls: 0.34, rise: 0.6, most: 2.6, dies: 0.45, near: 0.42, out: 0.8, more: 0.6 };
// So many seconds in the flame until the soot is a small mistake, and until that side is spoilt.
export const SOOT = [0.35, 1.2];

// soft: his first one ever: the gold is wider, the soot later, and nothing is lost. brief: this part of the time it takes a trained hand. hot: which end
// of the iron is the hot one. flares: so many of them on one side at most.
export const raw = ({ soft = false, brief = 1, hot = -1, flares = 2, dice = Math.random } = {}) => ({ soft, pace: 1 / (IRON.sec * brief ** 0.6), hot, flares, dice, x: 0, z: 0, pull: 0, on: true, down: 0, a: [0, 0], soot: [0, 0], turns: 0, left: flares, drip: 0, flare: null, fell: false, t: 0 });
export const heatAt = (q, x) => { const u = (x * q.hot + 1) / 2; return u < 0.5 ? IRON.cool + (1 - IRON.cool) * u * 2 : 1 + (IRON.hot - 1) * (u * 2 - 1); };
// How much of it is in the flame just now.
export const inFlame = (q) => (q.flare && q.on ? clamp((FLARE.out - abs(q.x - q.flare.x)) / (FLARE.out - FLARE.near)) : 0);
const among = (q, [a, b]) => a + (b - a) * q.dice();
// As long as it is in the air only the flame goes on. fell: a drop of fat has just fallen, and there the flame will break out.
export function sear(q, dt) {
  const i = q.down, f = q.flare, over = inFlame(q), heat = heatAt(q, q.x);
  q.t += dt; q.fell = false;
  if (f && (f.t += dt) > FLARE.falls) {
    f.u = clamp(f.u + (over > 0.25 && f.t < FLARE.falls + FLARE.most ? dt / FLARE.rise : -dt / FLARE.dies));
    if (f.u <= 0) { q.flare = null; q.drip = among(q, FLARE.next); }
  }
  if (!q.on) return q;
  const burns = f ? over * clamp((f.u - 0.55) / 0.3) : 0;
  q.a[i] = min(COAL, q.a[i] + dt * q.pace * heat * (1 + FLARE.more * burns));
  q.soot[i] += dt * burns;
  // The hotter it lies the sooner.
  if (!q.flare && q.left > 0 && q.a[i] > FLARE.runs && (q.drip -= dt * heat) <= 0) { q.left--; q.fell = true; q.flare = { x: clamp(q.x + 0.3 * (q.dice() - 0.5), -0.9, 0.9), u: 0, t: 0 }; }
  return q;
}
// It is in the air and comes down on its other side.
export function turn(q) { q.down = 1 - q.down; q.turns++; q.left = q.flares; q.drip = among(q, FLARE.first); return q; }
export const begin = (q) => { q.drip = among(q, FLARE.first); return q; };
// Before both sides have seen the fire it stays on the iron.
export const ready = (q) => min(...q.a) > HALF;
// Nobody can leave it there until the iron has eaten it.
export const gone = (q) => max(...q.a) >= COAL;

// ---------- how well he has done it ----------
// 0: this side is right, a half: a small mistake, 1: spoilt.
export function fault(q, i) { const w = q.soft ? 0.14 : 0, s = q.soot[i] / (q.soft ? 2 : 1), v = q.a[i]; return v >= GOLD[0] - w && v <= GOLD[1] + w && s <= SOOT[0] ? 0 : v >= FAIR[0] - w && v <= FAIR[1] + w && s <= SOOT[1] ? 0.5 : 1; }
// As yieldOf() in labor.js wants to know it: both sides right, one of them a little off, or the part of it that is spoilt. The first one costs nothing.
export const worth = (q) => { const bad = fault(q, 0) + fault(q, 1); return !bad ? 1 : bad < 1 || q.soft ? 0 : -bad / 2; };
// How far the heat has come: v: how deep in it, from the side it comes from, 0, to the other one, 1.
export const deep = (v) => exp(-((v / 0.5) ** 1.35));
export const doneAt = (q, v) => q.a[0] * deep(v) + q.a[1] * deep(1 - v);
// What he reads while it lies there: how high the brown has climbed up its flank, as a share of it: from the iron, and from the side that looks up. He looks down on it and sees little of its lower edge, so
// on the iron it has come to the middle of what he sees when it is time to turn. The red between both of them closes when the second side is right as well: as long as there is some, it is not done.
export const CLIMB = { low: [0.64, 0.7], top: [0.37, 0.8] };
export const climbs = (v, low) => { const [a, b] = CLIMB[low ? "low" : "top"]; return a * max(0, v) ** b; };
// What the cut will show.
export const RARE = 0.5, GREY = 1.03;
export const inside = (q) => { const v = doneAt(q, 0.5); return v < RARE ? "raw" : v > GREY ? "dry" : "juicy"; };
// What a good cook does now, for the small hand and for the robots: "aside" out of the flame, "turn", "off", or "": he waits.
export function calls(q) {
  const i = q.down, f = q.flare, right = (GOLD[0] + GOLD[1]) / 2 - 0.04;
  if (f && f.u > 0.1 && inFlame(q) > 0) return "aside";
  if (q.a[i] < (q.a[1 - i] >= GOLD[0] - 0.06 ? GOLD[0] + 0.08 : right)) return "";
  return q.a[1 - i] >= GOLD[0] - 0.06 && ready(q) ? "off" : "turn";
}
// Out of the flame, and to which side: where there is more room.
export const way = (q) => (q.flare ? clamp(q.flare.x + (q.flare.x > 0 || (q.flare.x === 0 && q.hot > 0) ? -1 : 1) * (FLARE.out + 0.14), -1, 1) : 0);

// ---------- his thumb ----------
// All of it in points of the glass. It lies wherever it likes, and the meat goes along with it. A flick: so far up within so short a time, and not aside.
// After that nothing more happens until he lifts his thumb or lets it rest. OFF: so far he pulls it over the edge of the iron, to himself, and it is off.
export const FLICK = 32, WITHIN = 0.15, REST = 0.22, OFF = 40;
export const grip = () => ({ held: false, spent: false, flick: false, dx: 0, dy: 0, px: 0, py: 0, vx: 0, vy: 0, still: 0, t: 0, way: [] });
// thumb: { down, hit, x, y }. dx, dy: so far it has gone since the last picture, as far as that means the meat.
export function hold(h, dt, thumb) {
  h.t += dt; h.dx = h.dy = 0; h.flick = false;
  if (!thumb.down) { h.held = h.spent = false; h.way.length = 0; return h; }
  const { x, y } = thumb;
  if (thumb.hit || !h.held) { Object.assign(h, { held: true, spent: false, px: x, py: y, vx: 0, vy: 0, still: 0 }); h.way = [[h.t, x, y]]; return h; }
  const dx = x - h.px, dy = y - h.py, a = 1 - exp(-dt * 20);
  h.px = x; h.py = y; h.vx += (dx / dt - h.vx) * a; h.vy += (dy / dt - h.vy) * a;
  h.still = abs(dx) + abs(dy) < 60 * dt ? h.still + dt : 0;
  if (h.spent) { if (h.still > REST) { h.spent = false; h.way = [[h.t, x, y]]; } return h; }
  h.way.push([h.t, x, y]);
  while (h.way.length > 2 && h.t - h.way[1][0] >= WITHIN) h.way.shift();
  const [, x0, y0] = h.way[0], up = y0 - y;
  if (up > FLICK && up > abs(x - x0) * 1.2) { h.flick = h.spent = true; h.way.length = 0; return h; }
  h.dx = dx; h.dy = dy;
  return h;
}
// The meat goes as far as his thumb. w, d: so many points from the middle of the iron to its end, and to its edge before him. Returns true when it is off.
export function push(q, h, w, d) {
  q.x = clamp(q.x + h.dx / w, -1, 1);
  // Whoever pushes it aside sinks a little: that is no pulling.
  const down = h.dy > 0 ? h.dy * clamp((h.vy / (abs(h.vx) + 1) - 0.7) / 0.6) : h.dy;
  if (down < 0) { const back = min(q.pull, -down); q.pull -= back; q.z = max(-1, q.z + (down + back) / d); }
  else { const free = (1 - q.z) * d, on = min(free, down); q.z = min(1, q.z + on / d); q.pull += down - on; }
  if (!h.held) q.pull = 0;
  if (!ready(q)) q.pull = min(q.pull, OFF * 0.35);
  return q.pull >= OFF;
}
