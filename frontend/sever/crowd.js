// The crowd in the fog: who stands where, what he does when the hero comes near, and the rhythm in which it all comes.
// Pure rules without a picture. roads.js keeps the clock and the health, fog.js draws.

// Numbers that look random and are the same for the same run.
export const dice = (seed) => () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const { abs, min, max, sign, hypot } = Math, clamp = (v, a, b) => (v < a ? a : v > b ? b : v), mix = (a, b, t) => a + (b - a) * t;

// Things that lie and stand in the field. w and d: half of the width and of the depth, high ones have to be passed,
// over low ones he stumbles. In front of a high one somebody can wait unseen.
export const THINGS = {
  log: { w: 1.7, d: 0.32 }, rail: { w: 2.3, d: 0.16 }, pipe: { w: 1.8, d: 0.4 }, barrier: { w: 1.3, d: 0.3 }, tyres: { w: 0.8, d: 0.5 },
  bale: { w: 0.86, d: 0.86, high: 1.5 }, tree: { w: 0.3, d: 0.3, high: 6 }, stump: { w: 0.42, d: 0.42 }, rock: { w: 1.25, d: 1, high: 1.7 }, pole: { w: 0.16, d: 0.16, high: 6 },
  drum: { w: 0.75, d: 0.95, high: 1.7 }, tub: { w: 0.85, d: 1.15, high: 1.4 }, wreck: { w: 1, d: 2.1, high: 1.5 }, crates: { w: 0.8, d: 0.7, high: 1.4 }, box: { w: 1.3, d: 3, high: 2.6 }, pallets: { w: 0.7, d: 0.5 },
};

// The free width to each side of the middle. Behind the first gate the field opens, before the last one it closes again.
export const NARROW = 4.1;
export function widthAt(road, m, side) {
  const k = clamp(min((m + 3) / 20, (road.length - m) / 30), 0, 1);
  return NARROW + (side - NARROW) * k * k * (3 - 2 * k);
}

// What lies about on this road, from one end to the other. It is there before anybody comes.
export function scatter(road, side, rnd, back) {
  const list = [], parts = road.field || [], L = road.length;
  for (const [from, to, every, kinds] of parts) {
    for (let m = from + every * rnd() * 0.6; m < to; m += every * (0.55 + rnd() * 0.9)) {
      const k = kinds[Math.floor(rnd() * kinds.length)], o = THINGS[k], W = widthAt(road, m, side) - o.w - 0.5;
      if (W < 6) continue;
      const x = (rnd() * 2 - 1) * W;
      if (list.some((q) => abs(q.z - m) < q.d + o.d + 2.2 && abs(q.x - x) < q.w + o.w + 2.4)) continue;
      list.push({ k, x, z: m, w: o.w, d: o.d, high: o.high || 0, hit: false, bumped: false, turn: k === "tree" || k === "rock" || k === "bale" ? rnd() * 6.3 : (rnd() - 0.5) * 0.24, n: list.length });
    }
  }
  // Somebody who starts at the far end meets the same things the other way round.
  if (back) for (const o of list) { o.z = L - o.z; o.x = -o.x; }
  return list.sort((a, b) => a.z - b.z);
}

// ---------- the rhythm ----------
// q: quiet, p: pressure, P: a peak, s: a surprise, r: he can breathe.
const BEATS = { q: ["strays", "cross"], p: ["turn", "clump", "crawl", "herd", "cross"], P: ["line", "slalom", "line"], s: ["charge", "rise", "ambush"], r: [] };
const RIDE_BEATS = { q: ["strays", "cross"], p: ["clump", "cut", "herd", "strays"], P: ["line", "slalom", "line"], s: ["chase", "cut", "charge"], r: [] };
// Nobody catches up with a motorcycle. What stands in its way are the big ones, with small ones between them.
const MOTO_BEATS = { q: ["strays", "cross"], p: ["wall", "herd", "clump", "strays"], P: ["wall", "wall", "wall", "slalom"], s: ["brutes", "cut", "charge"], r: [] };
// A car goes through whole crowds. What it has to look out for are the big ones: they stand among them, side by side, or one
// behind the other.
const CAR_BEATS = { q: ["strays", "herd"], p: ["mob", "wall", "herd", "mob"], P: ["wall", "gauntlet", "mob", "wall"], s: ["brutes", "charge", "gauntlet"], r: [] };
const SONG = "qppPrspPrspPrsPprPsPrpPsPrsPP";
// On some roads two special kinds are among them, see "wild" in roads.js. sign: so long the line of a leap is seen before it
// comes, and on wheels, where everything is quicker, ride. air: so long he flies, wide: how far beside the way he sits.
// blast: how far it goes when somebody bursts, clear: from here on the hero gets nothing of it, share: nearer than that so
// much of a bite, plug: how often one of them stands in a row.
export const WILD = { sign: 0.7, ride: 0.95, air: 0.4, wide: 5.2, blast: 3.1, clear: 5, share: 0.3, plug: 0.4 };

// Everything that a figure of the crowd needs to be put somewhere.
function maker(run, road, feel, z) {
  const { rnd } = run, hard = run.hard + 0.55 * (z / road.length), W = widthAt(road, z, feel.side) - 0.7, x = clamp(run.x, -W, W), side = rnd() < 0.5 ? -1 : 1;
  // On wheels everything comes faster, so it is drawn out along the way.
  const long = feel.long || (feel.speed > 8 ? 1.75 : 1);
  // A car is there so soon that only what stands before it matters: they are all put into its way, none at the far edge.
  const lane = feel.lane || 99, from0 = max(-W, x - lane), to0 = min(W, x + lane);
  const c = {
    run, road, feel, z, W, x, side, hard, rnd, long, laid: [],
    // How much wider the gaps are than for somebody on foot.
    wide: feel.engine ? 1.2 : long > 1 ? 1.35 : 1,
    // How many of n: fewer when many of this road are gone, more on a hard one.
    many: (n) => max(1, Math.round(n * (feel.few || 1) * run.dense * (0.9 + 0.25 * hard) + (rnd() - 0.5) * 0.8)),
    in: (v) => clamp(v, -W, W),
    small: () => run.kinds[Math.floor(rnd() * (run.kinds.length - 1))],
    put(how, px, pz, more) {
      if (run.alive + c.laid.length >= feel.most - (more?.full || !feel.spare ? 0 : feel.spare)) return null;
      // For a motorcycle some of those who are on their feet are big ones. They are the last of its kinds.
      const n = run.foes.length, kinds = feel.engine ? run.kinds.slice(0, -1) : run.kinds, look = more?.look || (feel.engine && (how === "stand" || how === "drift") && rnd() < feel.big ? "heavy" : kinds[(n * 7 + Math.floor(rnd() * 3)) % kinds.length]), big = look === "heavy" || look === "bloater";
      const f = {
        id: "f" + n, n, look, do: how, x: c.in(px), z: z + (pz - z) * long, side: rnd() < 0.5 ? -1 : 1, vx: 0, state: "hidden", hit: false, aim: null, t: 0, r: how === "crawl" ? feel.touch + 0.12 : feel.touch + (big ? 0.12 : 0),
        // How fast he comes, how near he has to be to notice, and whether he notices at all.
        v: (mix(1.1, 2.3, min(1, hard)) + rnd() * 0.4) * (big ? 0.72 : 1), wake: (mix(8, 13, min(1, hard)) + rnd() * 3) * (feel.loud || 1), deaf: rnd() < 0.64 - 0.3 * hard, turn: rnd() * 6.3,
        closes: false, loud: false, close: false, gone: false, least: 9, fell: 0, from: 0, wide: 0, start: 0,
      };
      if (more) for (const k in more) f[k] = k === "wake" ? more[k] * (feel.loud || 1) : more[k];
      run.foes.push(f);
      c.laid.push(f);
      return f;
    },
    // n places over the whole width, none of them empty, in no order.
    spread(n, from = from0, to = to0) { const l = Array.from({ length: n }, (_, i) => from + ((i + 0.5 + (rnd() - 0.5) * 0.8) * (to - from)) / n); for (let i = n; i-- > 1; ) { const j = Math.floor(rnd() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; } return l; },
  };
  return c;
}
const PATTERNS = {
  // Single ones all over the field, one of them right in his way.
  strays(c) {
    for (const x of c.spread(c.many(9))) c.put(c.rnd() < 0.25 ? "drift" : "stand", x, c.z + c.rnd() * 18, { vx: c.rnd() < 0.5 ? -0.8 : 0.8 });
    return 19;
  },
  // They wander over from one side and are there when he is.
  cross(c) {
    const n = c.many(4), at = c.run.m, v0 = 0.9 + 0.5 * c.hard;
    for (let i = 0; i < n; i++) { const z = c.z + 1 + i * 4, v = v0 + c.rnd() * 0.5, t = (z - at) / c.feel.speed; c.put("drift", c.x + c.side * v * t + (c.rnd() - 0.5) * 4, z, { vx: -c.side * v }); }
    for (const x of c.spread(c.many(6))) c.put("stand", x, c.z + c.rnd() * 16);
    return 17;
  },
  // All with their backs to him, until they hear his steps.
  turn(c) {
    const n = c.many(5);
    for (let i = 0; i < n; i++) c.put("stand", c.x + (i - (n - 1) / 2) * 3.3 + (c.rnd() - 0.5) * 1.4, c.z + c.rnd() * 5, { deaf: false, wake: 13 + c.rnd() * 4 });
    for (const x of c.spread(c.many(5))) c.put("stand", x, c.z + 6 + c.rnd() * 8);
    return 15;
  },
  // Two tight groups. The way leads between them or around them.
  clump(c) {
    const n = c.many(6), x = c.x + (c.rnd() - 0.5) * 2;
    for (let i = 0; i < n; i++) { const a = i * 2.4, r = 0.95 * Math.sqrt(i); c.put("stand", x + Math.cos(a) * r * 1.25, c.z + 4 + Math.sin(a) * r, { deaf: i % 3 > 0, wake: 8 + c.rnd() * 3 }); }
    for (let i = 0; i < c.many(3); i++) c.put("stand", x + c.side * (7 + i * 1.3), c.z + 6 + c.rnd() * 5);
    c.put("drift", x - c.side * 8, c.z + 9, { vx: c.side * 0.9 });
    return 17;
  },
  // From one edge to the other with one way through.
  line(c) {
    const gap = (mix(5.4, 4, min(1, c.hard)) / 2) * c.wide, step = 2.05 / min(1, c.run.dense + 0.12), far = 4 + c.rnd() * 5;
    let g = c.x + c.side * far;
    if (abs(g) > c.W - 2.5) g = c.x - c.side * far;
    for (let x = g + gap, i = 0; x < c.W + 0.6; x += step * (0.9 + c.rnd() * 0.25), i++) c.put("stand", x, c.z + 2 + c.rnd() * 2.6, { deaf: i > 1 && c.rnd() < 0.6, wake: 9, v: 1.1 + 0.5 * c.hard, closes: !i });
    for (let x = g - gap, i = 0; x > -c.W - 0.6; x -= step * (0.9 + c.rnd() * 0.25), i++) c.put("stand", x, c.z + 2 + c.rnd() * 2.6, { deaf: i > 1 && c.rnd() < 0.6, wake: 9, v: 1.1 + 0.5 * c.hard, closes: !i });
    // Right before him one stands among them who bursts: a shot from afar opens another way.
    if (c.run.wild.includes("bloater") && c.rnd() < WILD.plug) {
      const f = c.laid.filter((o) => o.do === "stand" && !o.closes && abs(o.x - c.x) < 5).sort((a, b) => abs(a.x - c.x) - abs(b.x - c.x))[0];
      // Nobody stands before him, or the shot would get the wrong one.
      if (f) Object.assign(f, { look: "bloater", deaf: true, z: c.z + 1.3 });
    }
    return 13;
  },
  // Three rows, the way through swings from one side to the other.
  slalom(c) {
    let x = c.x, s = c.side;
    for (let i = 0; i < 3; i++) {
      x = c.in(x + s * (3.4 + c.rnd() * 2.4));
      if (abs(x) > c.W - 2) { s = -s; x = c.in(x + s * 6); }
      const z = c.z + 1 + i * 8.5;
      for (const k of [-1, 1]) for (let j = 0; j < (c.hard > 0.5 || k === -s ? 3 : 2); j++) c.put("stand", x + k * ((2.35 - 0.3 * min(1, c.hard)) * c.wide + j * 2.05), z + c.rnd() * 1.6, { deaf: j > 0, wake: 8 });
      s = -s;
    }
    return 28;
  },
  // Runners. They are heard before they are seen.
  charge(c) {
    const n = max(1, Math.round((c.hard > 0.75 ? 3 : c.hard > 0.3 ? 2.5 : 2) + (c.rnd() - 0.5) * 0.8));
    for (let i = 0; i < n; i++) c.put("charge", c.x + (i ? -c.side : c.side) * (2 + c.rnd() * 5), c.z + 12 + i * 8, { look: c.run.fast, v: 4.3 + 1.5 * min(1, c.hard) + c.rnd() * 0.5 });
    for (const x of c.spread(c.many(6))) c.put("stand", x, c.z + c.rnd() * 16);
    return 17;
  },
  // In the grass, seen late.
  crawl(c) {
    for (const x of c.spread(c.many(6), max(-c.W, c.x - 10), min(c.W, c.x + 10))) c.put("crawl", x, c.z + c.rnd() * 13);
    c.put("crawl", c.x, c.z + 3 + c.rnd() * 3);
    for (const x of c.spread(c.many(2))) c.put("stand", x, c.z + 4 + c.rnd() * 10);
    return 16;
  },
  // Behind something high. Two step out to one side, one to the other.
  ambush(c) {
    const near = c.run.things.filter((o) => o.high && o.w > 0.5 && o.z > c.z + 1 && o.z < c.z + 17).sort((a, b) => abs(a.x - c.x) - abs(b.x - c.x))[0];
    if (!near) return PATTERNS.rise(c);
    [c.side, c.side, -c.side].forEach((s, i) => c.put("lurk", near.x + (i - 1) * 0.55, near.z + near.d + 0.7 + (i % 2) * 0.5, { side: s, from: near.x, wide: near.w, wake: 12.5 + c.rnd() * 2, v: 1.7 + 0.6 * c.hard }));
    for (const x of c.spread(c.many(4))) c.put(c.rnd() < 0.3 ? "drift" : "stand", x, c.z + c.rnd() * 17, { vx: c.rnd() < 0.5 ? -0.8 : 0.8 });
    return 18;
  },
  // They lie in the grass like the dead they are.
  rise(c) {
    const n = c.many(5);
    for (const x of c.spread(n, max(-c.W, c.x - 9), min(c.W, c.x + 9))) c.put("lie", x, c.z + c.rnd() * 11, { wake: 12 + c.rnd() * 3 });
    for (const x of c.spread(c.many(3))) c.put("stand", x, c.z + 2 + c.rnd() * 12);
    return 16;
  },
  // Beside the way somebody sits on all fours. He leaps to where the hero will be, and the ground shows where that is.
  pounce(c) {
    const n = c.hard > 1 ? 2 : 1;
    for (let i = 0; i < n; i++) {
      let s = i ? -c.side : c.side;
      if (abs(c.x + s * WILD.wide) > c.W) s = -s;
      c.put("perch", c.x + s * (WILD.wide + c.rnd()), c.z + 7 + i * 9, { look: "leaper", side: s });
    }
    for (const x of c.spread(c.many(5))) c.put("stand", x, c.z + c.rnd() * 17);
    return 18;
  },
  // A whole herd on its way: before the first one or behind the last.
  herd(c) {
    const n = c.many(8), v = 1 + 0.5 * c.hard, t = (c.z + 4 - c.run.m) / c.feel.speed, x = c.x + c.side * v * t;
    for (let i = 0; i < n; i++) c.put("drift", x + (i - (n - 1) / 2) * 2.5 + (c.rnd() - 0.5), c.z + 2 + c.rnd() * 5, { vx: -c.side * (v + (c.rnd() - 0.5) * 0.2), deaf: true });
    return 15;
  },
  // Only for somebody on wheels: they come from behind, draw level and cut in.
  chase(c) {
    const n = c.hard > 0.6 ? 2 : 1;
    for (let i = 0; i < n; i++) c.put("chase", c.x + (i ? -c.side : c.side) * 5, c.z, { look: c.run.fast, side: i ? -c.side : c.side, start: c.z - 46 + i * 16 });
    for (const x of c.spread(c.many(5))) c.put("stand", x, c.z + c.rnd() * 26);
    return 28;
  },
  // Only for a motorcycle: shoulder to shoulder from edge to edge. There is no gap, he has to go through the small ones.
  wall(c) {
    if (c.feel.car) return PATTERNS.rows(c);
    // From his side to the other one: should there be too many at once, the hole is where he is not.
    const way = c.run.x > 0 ? -1 : 1;
    let last = 1;
    for (let x = -c.W, end = false; !end; x += 1.52 + c.rnd() * 0.14) {
      // The last one stands right at the edge, or there would be a way past them.
      end = x > c.W - 1.2;
      // Never two big ones side by side.
      const big = last < 1 && c.rnd() < c.feel.rows;
      last = big ? 2 : last - 1;
      c.put("stand", x * way, c.z + 2 + c.rnd() * 1.4, { look: big ? "heavy" : c.small(), deaf: true, full: true });
    }
    return 7;
  },
  // Only for a car: thick as at a fair, a big one or two in the middle of them.
  mob(c) {
    const n = c.many(18), x = c.x + (c.rnd() - 0.5) * 6, big = c.rnd() < 0.45 + 0.4 * min(1, c.hard) ? 1 + (c.rnd() < 0.5 * c.hard ? 1 : 0) : 0;
    for (let i = 0; i < n; i++) { const a = i * 2.4 + c.rnd() * 0.5, r = 1.15 * Math.sqrt(i + 0.4); c.put("stand", x + Math.cos(a) * r * 1.9, c.z + 6 + Math.sin(a) * r * 1.2, { look: c.small(), deaf: i % 3 > 0, wake: 9, full: true }); }
    for (let i = 0; i < big; i++) c.put("stand", x + (c.rnd() - 0.5) * 8, c.z + 4 + i * 5 + c.rnd() * 2, { look: "heavy", deaf: true, full: true });
    return 18;
  },
  // Only for a car: two rows shoulder to shoulder right across its way. Now and then a big one stands in the first one.
  rows(c) {
    for (let j = 0; j < 2; j++) {
      let last = 1;
      for (let x = max(-c.W, c.x - 9.5) + j * 0.8; x < min(c.W, c.x + 9.5); x += 1.62 + c.rnd() * 0.2) {
        const big = !j && last < 1 && c.rnd() < c.feel.rows;
        last = big ? 2 : last - 1;
        c.put("stand", x, c.z + 2 + j * 3.4 + c.rnd() * 1.2, { look: big ? "heavy" : c.small(), deaf: true, full: true });
      }
    }
    return 11;
  },
  // Only for a car: big ones left and right, one after the other, small ones run between them.
  gauntlet(c) {
    let s = c.side;
    for (let i = 0; i < 3; i++) { c.put("stand", c.x + s * (0.4 + c.rnd() * 1.8), c.z + 2 + i * 15, { look: "heavy", deaf: true }); c.put("stand", c.x + s * (5.4 + c.rnd() * 2), c.z + 3 + i * 15, { look: "heavy", deaf: true }); for (let j = 0; j < 3; j++) c.put(j ? "stand" : "drift", c.x - s * (1.5 + j * 2 + c.rnd()), c.z + 4 + i * 15 + c.rnd() * 6, { look: c.small(), vx: s * 0.9 }); s = -s; }
    return 46;
  },
  // Only for a motorcycle: big ones side by side, and small ones in the gaps between them. Through there, or all the way
  // around.
  brutes(c) {
    const n = max(2, Math.round(2.4 + c.hard + (c.rnd() - 0.5))), wide = 5.2, from = c.x - ((n - 1) / 2) * wide + (c.rnd() - 0.5) * 2;
    for (let i = 0; i < n; i++) {
      c.put("stand", from + i * wide, c.z + 5 + c.rnd() * 1.5, { look: "heavy", deaf: true });
      if (i < n - 1 && c.rnd() < 0.7) c.put("stand", from + (i + 0.5) * wide + (c.rnd() - 0.5), c.z + 5 + c.rnd() * 3);
    }
    for (const x of c.spread(c.many(3))) c.put("stand", x, c.z + 9 + c.rnd() * 6);
    return 16;
  },
  // Fast ones from the edge, straight across his way.
  cut(c) {
    const n = c.many(2.4);
    for (let i = 0; i < n; i++) { const s = i % 2 ? -c.side : c.side; c.put("cut", s * c.W, c.z + 6 + i * 9, { look: c.run.fast, side: s, v: 5.2 + 1.4 * min(1, c.hard) + c.rnd() * 0.6, deaf: false }); }
    for (const x of c.spread(c.many(4))) c.put("stand", x, c.z + c.rnd() * 24);
    return 26;
  },
};
export const PATTERN_NAMES = Object.keys(PATTERNS);

// On a road that is free there are only a few who have strayed onto it: single ones, small, and they do not look round. Every
// other one stands right in his way.
export function stroll(run, road, feel, from) {
  const step = feel.speed * 1.15, c = maker(run, road, feel, from);
  c.long = 1;
  for (let z = from + feel.speed * 1.7, i = 0; z < road.length - feel.quiet * 0.55; z += step * (0.75 + run.rnd() * 0.5), i++) {
    c.laid.length = 0;
    const pair = i % 3 === 2 ? 2 : 1, x = i % 2 ? (run.rnd() < 0.5 ? -1 : 1) * (2 + run.rnd() * 3) : (run.rnd() - 0.5) * 1.4;
    for (let j = 0; j < pair; j++) c.put(i % 4 === 1 ? "drift" : "stand", x + j * 1.5, z + j * 1.2, { look: c.small(), deaf: true, full: true, vx: i % 4 === 1 ? -Math.sign(x) * 0.7 : 0 });
    run.near.push(...c.laid);
  }
}

// Puts the next piece of the way behind the fog. Everything that comes is known before he can see it.
export function lay(run, road, feel) {
  const z = run.next, last = road.length - feel.quiet;
  if (z >= last) { run.next = Infinity; return; }
  const beat = SONG[run.beat++ % SONG.length], ride = feel.speed > 8, all = (feel.car ? CAR_BEATS : feel.engine ? MOTO_BEATS : ride ? RIDE_BEATS : BEATS)[beat], pool = beat === "s" && run.wild.includes("leaper") ? [...all, "pounce"] : all, hard = run.hard + 0.55 * (z / road.length);
  // So much longer the breaks are than on foot. On a motorcycle they are short.
  const air = feel.air || feel.speed / 6;
  if (!pool.length) { run.next += mix(12, 5, min(1, hard)) * air; return; }
  let name = pool[Math.floor(run.rnd() * pool.length)];
  // Never the same twice in a row, if there is something else.
  if (name === run.pattern && pool.length > 1) name = pool[(pool.indexOf(name) + 1) % pool.length];
  // On a motorcycle no two rides are alike: on some of them fewer rows stand in his way, see startRun().
  if (feel.engine && name === "wall" && run.rnd() < run.thin) name = "herd";
  run.pattern = name;
  run.song.push(name);
  const c = maker(run, road, feel, z);
  // Right where he is now somebody waits for him each time: who only runs on, or holds one finger down, runs into his arms.
  // Whoever rides a motorcycle along the edge finds a big one there.
  c.put("stand", c.x, z + 2 + run.rnd() * 5, { ...(feel.engine && abs(run.x) > c.W - 1.6 && { look: "heavy" }), x: clamp(run.x + (run.rnd() - 0.5) * 0.7, -c.W - 0.4, c.W + 0.4), deaf: false, wake: 6 });
  const l = PATTERNS[name](c) * c.long;
  settle(run, road, feel, c.laid, z + l, last);
  run.next = z + l + mix(6.5, 1.5, min(1, hard)) * air * (0.7 + run.rnd() * 0.6);
}
// Nobody stands inside of something, nobody in front of the last gate, and there is always a way through.
function settle(run, road, feel, laid, to, last) {
  for (const f of laid) {
    if (f.do === "lurk") continue;
    for (const o of run.things) if (abs(o.z - f.z) < o.d + 0.6 && abs(o.x - f.x) < o.w + 0.6) f.x = o.x + (sign(f.x - o.x) || 1) * (o.w + 0.75);
  }
  for (let i = 0; i < 12; i++) {
    const shut = blocked(run, road, feel, to);
    if (!shut) break;
    // The one who stands most in the way goes.
    shut.gone = true;
    run.foes.splice(run.foes.indexOf(shut), 1);
    laid.splice(laid.indexOf(shut), 1);
  }
  for (const f of [...laid]) if (f.z > last) { run.foes.splice(run.foes.indexOf(f), 1); laid.splice(laid.indexOf(f), 1); }
  // Their numbers stay in order, the picture counts on that.
  for (let i = run.foes.length - laid.length; i < run.foes.length; i++) { run.foes[i].n = i; run.foes[i].id = "f" + i; }
  run.near.push(...laid);
}

// ---------- the way through ----------
// The field in stripes of half a metre: which of them can he be in? Goes on from the last piece, so that there is one
// way from the first metre to the last. Returns somebody who has to go, or null.
const CELL = 0.5, HALF = 34, FULL = HALF * 2 + 1;
export const cells = () => new Uint8Array(FULL).fill(1);
const spare = new Uint8Array(FULL), closed = new Uint8Array(FULL);
// Where somebody will be when the hero gets there.
export const meets = (f, m, speed) => (f.do === "drift" ? f.x + f.vx * max(0, (f.z - m) / speed) : f.x);
function blocked(run, road, feel, to) {
  // A car is so fast that it gets one stripe further to the side only every other metre.
  const reach = run.reach.slice(), wide = Math.max(1, Math.floor((feel.strafe / feel.speed) * 0.7 / CELL)), side = feel.car ? feel.nose : 0.3;
  let at = run.sure;
  for (; at < to; at++) {
    const W = widthAt(road, at, feel.side), pace = feel.car && Math.round(at) % 2 ? 0 : wide;
    closed.fill(0);
    let who = null;
    for (const f of run.foes) {
      if (f.state === "down" || abs(f.z - at) > 1 || f.do === "charge" || f.do === "chase" || f.do === "cut" || (feel.engine && f.look !== "heavy")) continue;
      const x = meets(f, run.m, feel.speed), r = feel.engine ? f.r + 0.15 : feel.touch + 0.35 + (f.do === "stand" && !f.deaf ? 0.25 : 0);
      for (let i = Math.ceil((x - r) / CELL); i <= (x + r) / CELL; i++) closed[clamp(i + HALF, 0, FULL - 1)] = 1;
      who ||= f;
    }
    for (const o of run.things) if (abs(o.z - at) <= o.d + 0.5) for (let i = Math.ceil((o.x - o.w - side) / CELL); i <= (o.x + o.w + side) / CELL; i++) closed[clamp(i + HALF, 0, FULL - 1)] = 1;
    let any = false;
    for (let i = 0; i < FULL; i++) {
      let on = 0;
      if (!closed[i] && abs(i - HALF) * CELL <= W) for (let j = -pace; j <= pace && !on; j++) on = reach[i + j] || 0;
      spare[i] = on;
      any ||= !!on;
    }
    if (!any) {
      // Who stands nearest to where he could come from?
      let best = null, least = 1e9;
      for (const f of run.foes) { if (f.z < run.sure - 1 || abs(f.z - at) > 1 || f.state === "down" || (feel.engine && f.look !== "heavy")) continue; const c = Math.round(meets(f, run.m, feel.speed) / CELL) + HALF; let d = 1e9; for (let i = 0; i < FULL; i++) if (reach[i]) d = min(d, abs(i - c)); if (d < least) { least = d; best = f; } }
      return best;
    }
    reach.set(spare);
  }
  run.reach.set(reach);
  run.sure = at;
  return null;
}

// ---------- what they do ----------
// One step of somebody in the crowd. say(what, who) tells what can be heard.
export function act(run, f, away, feel, dt, say) {
  const dx = run.x - f.x, near = hypot(dx, away);
  f.t += dt;
  switch (f.do) {
    case "stand":
      // He hears the steps, turns round and comes. Who hears nothing still reaches for somebody who brushes past.
      if (!f.deaf && near < f.wake) { f.do = "turn"; f.t = 0; say("wake", f); }
      else if (away < 3.4 && abs(dx) < 1.9 && f.state === "seen") { f.state = "grab"; f.aim = f.x + clamp(dx, -0.55, 0.55); say("grab", f); }
      if (f.state === "grab") f.x += clamp(f.aim - f.x, -1.8 * dt, 1.8 * dt);
      return;
    case "turn":
      if (f.t > 0.5) f.do = "hunt";
      if (f.closes) f.x += clamp(dx, -0.7 * dt, 0.7 * dt);
      return;
    case "drift":
      f.x += f.vx * dt;
      if (abs(f.x) > feel.side - 0.6 && f.x * f.vx > 0) f.vx = -f.vx;
      if (away < 5 && abs(dx) < 2.4 && f.state === "seen") { f.state = "grab"; f.do = "hunt"; f.aim = run.x; say("grab", f); }
      else if (!f.deaf && near < f.wake * 0.8) { f.do = "hunt"; say("wake", f); }
      return;
    case "lie":
      if (near < f.wake) { f.do = "rise"; f.t = 0; say("wake", f); }
      return;
    case "rise":
      if (f.t > 0.95) f.do = "hunt";
      return;
    case "crawl":
      if (near < 14) { f.x += clamp(dx, -0.75 * dt, 0.75 * dt); f.z -= 0.35 * dt; }
      if (away < 3 && abs(dx) < 1.5 && f.state === "seen") { f.state = "grab"; f.aim = run.x; say("grab", f); }
      return;
    case "lurk":
      if (away < f.wake) { f.do = "step"; say("wake", f); }
      return;
    case "step": {
      const goal = f.from + f.side * (f.wide + 1.25);
      f.x += clamp(goal - f.x, -3.4 * dt, 3.4 * dt);
      f.z -= 0.8 * dt;
      if (abs(goal - f.x) < 0.1 || away < 5) f.do = "hunt";
      return;
    }
    case "perch":
      // It takes him as long to press himself down and to fly as the hero to get there.
      f.sign = feel.speed > 8 ? WILD.ride : WILD.sign;
      if (away > feel.speed * (f.sign + WILD.air) || away < feel.speed * 0.7) return;
      f.do = "aim";
      f.t = 0;
      f.mark = clamp(run.x + run.vx * 0.3, -feel.side + 0.6, feel.side - 0.6);
      // He goes on a little behind that spot.
      f.line = [f.x, f.mark + sign(f.mark - f.x) * 0.5];
      say("coil", f);
      return;
    case "aim":
      if (f.t < f.sign) return;
      f.do = "pounce";
      f.t = 0;
      f.state = "grab";
      f.vx = (f.line[1] - f.x) / WILD.air;
      say("pounce", f);
      return;
    case "pounce":
      f.x += f.vx * dt;
      if (f.t >= WILD.air) { f.do = "sprawl"; f.t = f.vx = 0; }
      return;
    case "charge": {
      if (away > feel.heard) return;
      if (!f.loud) { f.loud = true; say("howl", f); }
      f.z -= f.v * dt;
      const left = away / (f.v + feel.speed);
      // Until he has chosen his line he runs to where they will meet.
      if (f.state !== "grab") {
        f.vx += clamp(clamp(dx / max(0.35, left), -3, 3) - f.vx, -9 * dt, 9 * dt);
        if (away < feel.leap && f.state === "seen") { f.state = "grab"; f.vx = clamp(f.vx, -1.2, 1.2); say("grab", f); }
      }
      f.x += f.vx * dt;
      return;
    }
    case "cut": {
      // From the edge straight to where he will be. Then only on and on.
      if (away > feel.appear - 3) return;
      if (!f.loud) { f.loud = true; say("howl", f); }
      const left = max(0.3, away / feel.speed);
      if (f.state !== "grab") { f.vx += clamp(clamp(dx / left, -f.v, f.v) - f.vx, -16 * dt, 16 * dt); if (away < feel.leap && f.state === "seen") { f.state = "grab"; say("grab", f); } }
      f.x += f.vx * dt;
      f.z -= 1.2 * dt;
      return;
    }
    case "chase": {
      // Starts behind his back as soon as the hero has come so far, and is there a moment later.
      if (run.m < f.start) return;
      if (!f.loud) { f.loud = true; f.state = "seen"; f.x = clamp(run.x + f.side * 4.5, -feel.side, feel.side); f.z = run.m - 9; f.t = 0; say("howl", f); }
      const level = f.z - run.m, pace = feel.speed + (level < 1.2 ? 3.4 : level > 2.6 ? -2 : 0.3);
      f.z += (f.t > 5.2 ? feel.speed - 4 : pace) * dt;
      if (f.t < 5.2 && level > 0.2) {
        if (f.state !== "grab") { f.state = "grab"; f.t = max(f.t, 4); say("grab", f); }
        f.x += clamp(dx, -4.4 * dt, 4.4 * dt);
      } else if (level < 0 && f.t < 5.2) f.x += clamp(run.x + f.side * 3.2 - f.x, -3 * dt, 3 * dt);
      return;
    }
    case "hunt": {
      if (f.state === "grab") { f.x += clamp(f.aim - f.x, -feel.lunge * dt, feel.lunge * dt); f.z -= 0.4 * dt; return; }
      const want = clamp(dx * 2, -f.v, f.v);
      f.vx += clamp(want - f.vx, -7 * dt, 7 * dt);
      f.x += f.vx * dt;
      f.z -= f.v * 0.4 * dt;
      // For the last steps he has chosen his spot. That is the moment to swerve.
      if (away < feel.grab && f.state === "seen") { f.state = "grab"; f.aim = clamp(run.x + run.vx * 0.1, f.x - feel.lunge * 0.8, f.x + feel.lunge * 0.8); say("grab", f); }
    }
  }
}
