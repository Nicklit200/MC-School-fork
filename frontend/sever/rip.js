// The rules of the round blade, without a picture. The log is pushed through it: x: metres that are through, w: how fast the blade
// turns, from 0 to 1. Clear wood follows his finger, a knot wants patience.
export const LOT = 6, LONG = 1;
const { max, min, exp, abs } = Math, clamp = (v, a = 0, b = 1) => max(a, min(b, v));
// own: so many boards of a log he saws himself. hard: the wood itself, knots: so many of them [from, to], tough: how much harder a knot is. scorch: slower than this (metres in a
// second) it burns, if he keeps pushing. pinch: here the cut closes on the blade.
export const WOOD = {
  plank: { own: 6, hard: 1, knots: [1, 2], tough: 2.6 },
  birchplank: { own: 6, hard: 1.1, knots: [0, 1], tough: 1.8, scorch: 0.42 },
  oakplank: { own: 4, hard: 1.45, knots: [2, 3], tough: 3 },
  mapleplank: { own: 4, hard: 1.3, knots: [0, 1], tough: 2.2, pinch: [0.42, 0.6] },
};
export const BLADE = { feed: 1.5, up: 2.2, eat: 1.5, press: 3.4, stall: 0.32, sing: 0.42, stuck: 0.7, back: 0.03, ahead: 0.13, burn: 0.45 };
// The knots of one log: where along it, and how wide. They lie at the same places for every board of it. r: a die.
export function knotsOf(k, r) { const [a, b] = WOOD[k].knots, n = a + Math.floor(r() * (b - a + 0.999)); return Array.from({ length: n }, (_, i) => ({ x: 0.2 + ((i + 0.2 + r() * 0.6) * 0.68) / max(1, n), w: 0.042 + r() * 0.024 })); }
export const hardAt = (w, knots, x) => w.hard + knots.reduce((a, q) => a + w.tough * exp(-(((x - q.x) / q.w) ** 2)), 0);
// soft: the first log ever of this wood: the blade hardly sticks.
export const cut = (k, knots, soft = false) => ({ w: WOOD[k], knots, soft, x: 0, u: 0, turn: 0, v: 0, jam: 0, slow: 0, scar: "", t: 0 });
// move: so far his finger has pushed since the last picture, in metres; down: it lies on the glass. Returns true when it is through.
export function feed(q, dt, move, down) {
  const { w } = q, B = BLADE;
  q.t += dt; q.stuck = false;
  if (q.jam > 0) { q.jam -= dt; q.turn = min(1, q.turn + dt * 1.6); q.u = q.x; q.v = 0; return false; }
  const h = hardAt(w, q.knots, q.x);
  q.hard = h / w.hard;
  q.u = clamp(q.u + max(0, move), 0, q.x + B.ahead);
  // It follows him as fast as the blade can take it. What he pushes beyond that only holds the blade up.
  const want = (q.u - q.x) / 0.07, can = (B.feed * q.turn) / h, v = down || q.u > q.x + 0.004 ? min(want, can) : 0, over = down ? max(0, min(want, 2.5) - can) / B.feed : 0;
  q.v += (v - q.v) * (1 - exp(-dt * 18));
  q.x = min(LONG, q.x + v * dt);
  q.turn = clamp(q.turn + (B.up * (1 - q.turn) - (B.eat * v * h) / B.feed - B.press * over * (q.soft ? 0.5 : 1)) * dt);
  if (q.x > 0.02) {
    if (q.turn < B.stall) { q.jam = B.stuck; q.stuck = true; q.x = max(0, q.x - B.back); q.turn = 0.5; q.scar = "stuck"; }
    else if (q.turn < B.sing) q.scar ||= "rough";
    // Only as long as he pushes: whoever lifts his finger draws the log a finger's breadth back.
    q.slow = down && w.scorch && !q.soft && (q.v * h) / w.hard < w.scorch ? q.slow + dt : max(0, q.slow - dt * 2);
    if (q.slow > B.burn) q.scar ||= "burnt";
  }
  return q.x >= LONG;
}
