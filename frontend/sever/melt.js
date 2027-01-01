// The rules of the fire and of the pouring, without a picture. Everything is told in seconds and shares, places in steps of the row.
// So many moulds stand in a row, and so many of them a trained hand still fills itself.
export const LOT = 5, FEW = 3;
const { max, min, abs, exp, floor, round } = Math, clamp = (v, a = 0, b = 1) => max(a, min(b, v));
// gold: where the needle belongs. gain: what a whole breath gives, cool: how fast it dies. long: how much longer than iron it melts. dips: when a lump falls in. wide: the opening of a mould
// as a share of one step, brim: here it runs over. flow: seconds to fill one. spare: seconds of metal he may lose and still gets all that he has ordered.
export const METAL = {
  ingot: { gold: [0.54, 0.80], gain: 0.22, cool: 0.10, long: 1, dips: [0.5], wide: 0.7, brim: 1.15, flow: 0.95, spare: 0.4 },
  copperbar: { gold: [0.42, 0.58], gain: 0.22, cool: 0.10, long: 1.05, dips: [0.5], wide: 0.66, brim: 1.13, flow: 0.8, spare: 0.36, slag: 1, green: 1 },
  steel: { gold: [0.68, 0.84], gain: 0.26, cool: 0.075, long: 1.2, dips: [0.35, 0.7], wide: 0.62, brim: 1.11, flow: 0.95, spare: 0.32, coal: 2 },
  titanbar: { gold: [0.80, 0.95], gain: 0.24, cool: 0.08, long: 1.35, dips: [0.35, 0.7], wide: 0.58, brim: 1.08, flow: 0.9, spare: 0.3, coal: 2, pair: 1, dip: 1 },
};
for (const [k, coal] of [["spring", 0], ["tube", 1], ["receiver", 1], ["disc", 0]]) METAL[k] = { ...METAL.steel, coal };
METAL.plate = { ...METAL.ingot };
// ---------- the fire ----------
// down, up: so many ways of the lever in a second. lag: so long the air needs into the coals.
export const AIR = { down: 4, up: 1 / 0.42, lag: 0.3, cold: 0.32, hot: 0.5, dip: 0.09, grace: 0.4 };
// soft: the first time ever with this metal: the gold is wider on both sides. brief: this part of the time it takes a trained hand.
export const fire = (k, lot, { hot = false, soft = false, brief = 1 } = {}) => { const m = METAL[k], w = soft ? 0.04 : 0; return { m, lot, gold: [m.gold[0] - w, m.gold[1] + w], brief, T: hot ? AIR.hot : AIR.cold, p: [0, 0], air: 0, melt: 0, over: 0, bad: 0, dips: 0, sec: (3.2 + 1.1 * (lot - 1)) * m.long * brief }; };
// want: how far his thumb has pulled each of the two levers, from 0 to 1. Returns true when all of it is liquid and hot enough.
export function blow(q, dt, want) {
  const { m } = q, [lo, hi] = q.gold;
  for (let i = 0; i < 2; i++) { const d = clamp((want[i] || 0) - q.p[i], (-AIR.up * dt) / q.brief, AIR.down * dt); q.p[i] += d; if (d > 0) q.air += d * m.gain; }
  const b = q.air * (1 - exp(-dt / AIR.lag));
  q.air -= b;
  q.T = clamp(q.T + b - m.cool * (0.35 + q.T) * dt, 0, 1.12);
  const at = (q.T - lo) / (hi - lo);
  // Nearer to the upper end it goes faster: whoever dares is ready sooner.
  q.rate = q.T < lo - 0.12 ? 0 : at < 0 ? 0.35 : at <= 1 ? 1 + 0.6 * at : q.over > AIR.grace ? 0.7 : 1.3;
  if (at > 1) { q.over += dt; if (q.over > AIR.grace) q.bad += dt; } else q.over = max(0, q.over - dt);
  q.melt = min(1, q.melt + (q.rate * dt) / q.sec);
  if (q.dips < m.dips.length && q.melt > m.dips[q.dips]) { q.dips++; q.T -= AIR.dip; q.fell = true; } else q.fell = false;
  return q.melt >= 1 && q.T >= lo - 0.04;
}
// ---------- the ladle in his hand ----------
// All of it in points of the glass. Aside it goes along with his thumb, a little faster than he does, and nothing runs out. Down: for the first DEAD
// points it only leans, from there on it runs, from a thin stream to a broad one FAR points further. Up again it rights itself BACK times as fast as
// it was tipped, and SLACK is a thumb that trembles. Nobody pulls straight down: so far to the side, and a quarter of the way, is no going aside.
export const DEAD = 14, FAR = 70, BACK = 5, SLACK = 4, GAIN = 1.4, STRAY = 18;
// x: over which mould he has it, tip: how far it is tipped, from 0 to 1, near: how much of the dead way is behind him.
export const grip = () => ({ x: 0, tip: 0, near: 0, held: false, tipped: false, px: 0, py: 0, vx: 0, vy: 0, top: 0, low: 0, side: 0 });
// Over a mould it settles in its middle, so nobody has to hit it to the point.
export const settled = (x) => { const i = round(x), d = x - i; return i + Math.sign(d) * 0.5 * (2 * abs(d)) ** 2.4; };
// thumb: { down, hit, x, y }, w: so many points from one mould to the next, last: the last mould he can have it over.
export function lead(h, dt, thumb, w, last) {
  const middle = () => { h.x = clamp(round(h.x), 0, last); };
  // Lifted it rights itself, and waits over the nearest mould.
  if (!thumb.down) { if (h.held) middle(); h.held = h.tipped = false; h.tip = h.near = 0; return h; }
  if (thumb.hit || !h.held) { Object.assign(h, { held: true, tipped: false, px: thumb.x, py: thumb.y, top: thumb.y, low: thumb.y, vx: 0, vy: 0, side: 0 }); middle(); }
  const dx = thumb.x - h.px, dy = thumb.y - h.py, a = 1 - exp(-dt * 20);
  h.px = thumb.x; h.py = thumb.y;
  h.vx += (dx / dt - h.vx) * a; h.vy += (dy / dt - h.vy) * a;
  let pull;
  if (!h.tipped) {
    h.x = clamp(h.x + (dx * GAIN) / w, -0.3, last + 0.3);
    // What a thumb sinks while it goes aside is no pull. Where it last stood highest, there the pull begins.
    if (dy > 0) h.top += dy * (1 - clamp((abs(h.vy) / (abs(h.vx) + 1) - 0.75) / 0.6));
    h.top = min(h.top, thumb.y);
    pull = thumb.y - h.top;
    if (pull > DEAD) { h.tipped = true; h.low = thumb.y; h.side = 0; middle(); }
  } else {
    h.low = max(h.low, thumb.y);
    pull = min(h.low - h.top, DEAD + FAR) - max(0, h.low - thumb.y - SLACK) * BACK;
    // Whoever goes aside now takes it along, and it runs out beside.
    h.side += dx;
    const over = abs(h.side) - STRAY - max(0, pull) / 4;
    if (over > 0) { h.side -= Math.sign(h.side) * over; h.x = clamp(h.x + (Math.sign(h.side) * over * GAIN) / w, -0.3, last + 0.3); }
    if (pull <= 0) { h.tipped = false; h.top = thumb.y; pull = 0; middle(); }
  }
  h.near = clamp(pull / DEAD); h.tip = clamp((pull - DEAD) / FAR);
  return h;
}

// ---------- the moulds ----------
// FULL: here is the mark. THIN, BROAD: how fast it runs, as against flow. DROP: seconds of metal that nobody sees.
export const FULL = 0.8, THIN = 0.4, BROAD = 1.5, DROP = 0.06, SLOW = [0, 1.9, 1.4, 1.15, 1, 1], dropOf = (soft) => DROP * (soft ? 2 : 1);
// How fast it is led aside, in moulds a second: upright, and when it is tipped and heavy.
const UPRIGHT = 12, TIPPED = 1.7;
// hot: so many seconds the fire was too hot: the metal that is burnt goes into the first of them. bad: seconds of metal that are lost by now, spoil: the
// same for every mould. prize: one more can be won, and it waits as long as nothing is lost (gift). brief: as in fire(). He has to do it himself, so that
// gets faster by less.
export function moulds(k, lot, hot = 0, soft = false, brief = 1, prize = lot === LOT) {
  const m = METAL[k], drop = dropOf(soft), spoil = Array(lot).fill(0);
  for (let i = 0, rest = hot; rest > 0 && i < lot; i++, rest -= 0.5) spoil[i] = i === lot - 1 ? rest : min(0.5, rest);
  return { m, lot, n: lot, x: 0, on: 0, rate: 0, runs: false, late: 0, lv: Array(lot).fill(0), bad: hot, spoil, spare: m.spare * (soft ? 2 : 1), drop, gift: prize && hot <= drop, flow: m.flow * SLOW[prize ? LOT : lot] * brief ** 0.5 };
}
// x: where his hand has it, in steps of the row, tip: how far he tips it. Returns true when all of them are full and nothing runs any more.
export function pour(q, dt, x, tip) {
  // However quick he is: it runs only when it has come to its mould. And what still falls falls where it was poured: until then it stays there.
  const pours = tip > 0 && (q.on > 0 || abs(x - q.x) < 0.1), far = (pours ? TIPPED : q.on > 0 ? 0 : UPRIGHT) * dt, full = () => q.lv.every((v) => v >= FULL);
  q.x += clamp((x - q.x) * (1 - exp(-dt * 16)), -far, far);
  if (pours) q.rate += (THIN + (BROAD - THIN) * tip ** 1.2 - q.rate) * (1 - exp(-dt * 20));
  // It takes a moment until it has come over the lip and down. When he rights it the stream breaks off at once, and only its end still falls.
  q.on = clamp(q.on + (pours ? dt / 0.12 : -dt / 0.07));
  q.runs = pours ? q.on >= 1 : q.on > 0;
  const i = round(q.x), into = i >= 0 && i < q.n && abs(q.x - i) < q.m.wide / 2;
  q.into = into ? i : -1;
  if (q.runs) { const falls = dt * q.rate * (pours ? 1 : q.on); if (into && q.lv[i] < q.m.brim) q.lv[i] += falls / q.flow; else { q.bad += falls; q.spoil[clamp(i, 0, q.n - 1)] += falls; } }
  if (q.gift && q.bad > q.drop) { q.gift = false; if (q.n > q.lot) { q.n--; q.lv.pop(); } }
  if (!full()) return false;
  // There is enough left for one more, and he pours it himself.
  if (q.on <= 0 && q.gift && q.n === q.lot) { q.n++; q.lv.push(0); q.spoil.push(0); return false; }
  // Whoever does not stop at all is stopped.
  q.late = pours ? q.late + dt : 0;
  return q.on <= 0 || q.late > 1.5;
}
// How well he did it, as yieldOf() in labor.js wants to know it: not a drop beside, a little within what this metal forgives, or the part of the moulds that
// went wrong.
export const worth = (q) => (q.bad <= q.drop ? 1 : q.bad <= q.spare ? 0 : -max(1, q.spoil.slice(0, q.lot).filter((v) => v > 0.12).length) / q.lot);
