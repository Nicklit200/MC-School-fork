// The rules of the round blade, without a picture. The log is pushed through it: x: so much of it is through, from 0 to 1, turn: how
// fast the blade turns, from 0 to 1. Clear wood follows his finger, a knot wants patience.
export const LOT = 6, LONG = 1;
const { max, min, exp } = Math, clamp = (v, a = 0, b = 1) => max(a, min(b, v));
// own: so many boards of his log he saws himself, they stand for all that he has ordered. hard: the wood itself, knots: so many of them [from, to], tough: how much harder a knot
// is. scorch: slower than this (logs in a second) it burns, if he keeps pushing. pinch: here the cut closes on the blade. mind: how
// much clear wood minds being pushed too fast, from 0 to 1: in pine only the knots do.
export const WOOD = {
  plank: { own: 6, hard: 1, knots: [1, 2], tough: 2.6, mind: 0.15 },
  birchplank: { own: 6, hard: 1.1, knots: [0, 1], tough: 1.8, mind: 0.5, scorch: 0.42 },
  oakplank: { own: 4, hard: 1.45, knots: [2, 3], tough: 3, mind: 0.6 },
  mapleplank: { own: 4, hard: 1.3, knots: [0, 1], tough: 2.2, mind: 0.5, pinch: [0.42, 0.6] },
};
// feed: so much clear wood it eats in a second at full speed. up: how soon it is fast again, eat: what sawing costs it, press: what it costs
// when he pushes faster than it can eat, and most: more than so much too fast does not count, or nobody could answer in time. stall: here it sticks, sing: below this it tears the wood.
// stuck: seconds it stands, back: so far it throws the log back. lag, slack: how close the log follows his finger. soft: the first time.
export const BLADE = { feed: 1.5, up: 2.2, eat: 1.5, press: 6, most: 0.35, stall: 0.32, sing: 0.38, stuck: 0.7, back: 0.03, lag: 0.055, slack: 0.02, burn: 0.45, soft: 0.7 };
// The knots of one log: where along it, and how wide. They lie at the same places for every board of it. r: a die.
export function knotsOf(k, r) { const [a, b] = WOOD[k].knots, n = a + Math.floor(r() * (b - a + 0.999)); return Array.from({ length: n }, (_, i) => ({ x: 0.2 + ((i + 0.2 + r() * 0.6) * 0.68) / max(1, n), w: 0.042 + r() * 0.024 })); }
export const hardAt = (w, knots, x) => w.hard + knots.reduce((a, q) => a + w.tough * exp(-(((x - q.x) / q.w) ** 2)), 0);
// soft: the first log ever of this wood: the blade forgives more, and nothing burns. brief: this part of the time it takes a trained hand.
export const cut = (k, knots, soft = false, brief = 1) => ({ w: WOOD[k], knots, soft, brief, x: 0, u: 0, deep: 0, push: 0, turn: 0, v: 0, hard: 1, jam: 0, slow: 0, scar: "", t: 0 });
// move: so far his finger has pushed since the last picture, in logs; down: it lies on the glass. Returns true when it is through.
export function feed(q, dt, move, down) {
  const { w } = q, B = BLADE;
  q.t += dt; q.stuck = false;
  if (q.jam > 0) { q.jam -= dt; q.turn = min(1, q.turn + dt * 1.6); q.u = q.x; q.v = q.push = 0; return false; }
  // Where the blade has been already there is nothing left to cut.
  const h = q.x < q.deep - 0.001 ? w.hard * 0.3 : hardAt(w, q.knots, q.x), can = (B.feed * q.turn) / h / q.brief;
  q.hard = h / w.hard;
  // It follows him as fast as the blade can take it. What he pushes beyond that is lost and holds the blade up, but only as long as he does it:
  // whoever slows down helps it at once.
  q.push = down ? q.push + (max(0, move) / dt - q.push) * (1 - exp(-dt * 16)) : 0;
  q.u = clamp(q.u + max(0, move), 0, q.x + can * B.lag + B.slack);
  const v = down || q.u > q.x + 0.004 ? min((q.u - q.x) / B.lag, can) : 0, over = down ? clamp(q.push - can, 0, B.most) / B.feed : 0, grip = w.mind + (1 - w.mind) * min(1, (h / w.hard - 1) / 1.2);
  q.v += (v - q.v) * (1 - exp(-dt * 24));
  q.x = min(LONG, q.x + v * dt);
  q.turn = clamp(q.turn + (B.up * (1 - q.turn) - (B.eat * v * h * q.brief) / B.feed - B.press * over * grip * (q.soft ? B.soft : 1)) * dt);
  if (q.x > 0.02) {
    if (q.turn < B.stall) { q.jam = B.stuck; q.stuck = true; q.x = max(0, q.x - B.back); q.turn = 0.5; q.scar = "stuck"; }
    else if (q.turn < B.sing) q.scar ||= "rough";
    // Only as long as he pushes: whoever lifts his finger draws the log a finger's breadth back.
    q.slow = down && w.scorch && !q.soft && q.x > q.deep - 0.001 && (q.v * h) / w.hard < w.scorch ? q.slow + dt : max(0, q.slow - dt * 2);
    if (q.slow > B.burn) q.scar ||= "burnt";
  }
  q.deep = max(q.deep, q.x);
  return q.x >= LONG;
}
