// The rules of the fire and of the pouring, without a picture. Everything is told in seconds and shares, places in steps of the row.
export const LOT = 5;
const { max, min, abs, exp, floor, round } = Math, clamp = (v, a = 0, b = 1) => max(a, min(b, v));
// gold: where the needle belongs. gain: what a whole breath gives, cool: how fast it dies. long: how much longer than iron it melts. dips: when a lump falls in. wide: the opening of a mould
// as a share of one step. flow: seconds to fill one. spare: seconds of slips that still count as clean.
export const METAL = {
  ingot: { gold: [0.54, 0.80], gain: 0.22, cool: 0.10, long: 1, dips: [0.5], wide: 0.7, flow: 0.95, spare: 0.4 },
  copperbar: { gold: [0.42, 0.58], gain: 0.22, cool: 0.10, long: 1.05, dips: [0.5], wide: 0.66, flow: 0.8, spare: 0.36, slag: 1, green: 1 },
  steel: { gold: [0.68, 0.84], gain: 0.26, cool: 0.075, long: 1.2, dips: [0.35, 0.7], wide: 0.62, flow: 0.95, spare: 0.32, coal: 2 },
  titanbar: { gold: [0.80, 0.95], gain: 0.24, cool: 0.08, long: 1.35, dips: [0.35, 0.7], wide: 0.58, flow: 0.9, spare: 0.3, coal: 2, pair: 1, dip: 1 },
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
// ---------- the moulds ----------
export const FULL = 0.86, BRIM = 1.1, RIM = 0.16, SLOW = [0, 1.9, 1.4, 1.15, 1, 1];
// brief: as in fire(). He has to follow the stream himself, so that gets faster by less.
export const moulds = (k, lot, bad = 0, soft = false, brief = 1) => ({ m: METAL[k], lot, n: lot, x: -0.6, on: 0, lv: Array(lot).fill(0), bad, slip: 0, spare: METAL[k].spare * (soft ? 2 : 1), gift: lot === LOT && bad <= METAL[k].spare * (soft ? 2 : 1), flow: METAL[k].flow * SLOW[lot] * brief ** 0.5 });
// x: where his thumb wants the stream, down: it runs, more: how far he tips it, from 1 to 1.5. Returns true when all of them are full.
export function pour(q, dt, x, down, more = 1) {
  q.x += clamp((x - q.x) * (1 - exp(-dt * 14)), -5 * dt, 5 * dt);
  // It runs only when it has come to where he points.
  q.on = clamp(q.on + (down && (q.on > 0 || abs(x - q.x) < 0.2) ? dt / 0.12 : -dt / 0.1));
  if (q.on >= 1) {
    const i = round(q.x), into = i >= 0 && i < q.n && abs(q.x - i) < q.m.wide / 2;
    q.slip = into ? 0 : q.slip + dt;
    // From one mould to the next it may fall on the rim, as long as he does not linger there.
    if (into && q.lv[i] < BRIM) q.lv[i] += (dt / q.flow) * more; else if (into || q.slip > RIM) q.bad += dt;
  }
  // Once it stands open for him it stays won.
  if (q.gift && q.n === q.lot && q.bad > q.spare) q.gift = false;
  // There is enough left for one more, and he pours it himself.
  if (q.gift && q.n === q.lot && q.lv.every((v) => v >= FULL)) { q.n++; q.lv.push(0); }
  return q.lv.every((v) => v >= FULL) && !(down && q.lv[round(clamp(q.x, 0, q.n - 1))] < 1);
}
