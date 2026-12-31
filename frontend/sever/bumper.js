// Whoever is in the way of something he drives himself, seen from above. His own people step aside, a small zombie flies, a big one
// stops him: that takes him off his bicycle, and puts a dent into the car. What it costs in numbers, and how it is done.
import { around, beside, seen, touched } from "./drive.js";

const { abs, min, max, sin, cos, hypot, sign } = Math;
// from: slower than that it only pushes somebody. small: what a small one takes for every metre a second, keep: so much of its
// speed is left, stun: how long he lies there. big: the same for a big one, off: from this speed on that one throws him out of the
// saddle, hurt: what the fall costs. dent: what a small one and a big one take from the car.
export const BLOW = {
  bike: { from: 2.1, small: 0, keep: 0.35, stun: 0.7, big: 0, off: 2.3, hurt: 6 },
  moto: { from: 3, small: 3.2, keep: 0.72, stun: 1.6, big: 2, off: 4.2, hurt: 12 },
  grom: { from: 1.4, small: 9, keep: 0.94, stun: 1.5, big: 7, dent: [0.8, 9] },
};
const RAM = { small: 14, keep: 0.98, big: 16, dent: [0, 1.5] };
// The one before the wheel of the motorcycle is smaller: a big one is pushed aside and takes some of his speed, but not him.
const PROW = { small: 6, keep: 0.88, big: 6, slow: 0.45 };
const isBig = (f) => !!f.spec.big || !!f.spec.boss || f.kind === "heavy";

// g: what the game lends. b: the body, hull: half as wide and half as long. kit: what hangs on the car, or on the motorcycle.
// Returns { thrown: who threw him off, dent: what the car has lost, hits: how many it was }.
export function bumps(g, b, k, [hw, hd], dt, kit = null) {
  const q = BLOW[k], ram = kit?.ram && (k === "grom" ? RAM : PROW), out = { thrown: null, dent: 0, hits: 0 }, speed = abs(b.v), way = sign(b.v) || 1, near = hd + 3;
  for (const f of [...g.foes]) {
    if (f.sleep || (f.l || 0) || f.hp <= 0 || abs(f.x - b.x) > near || abs(f.z - b.z) > near) continue;
    // Who pushes something before him says himself which part of it the car meets, and what comes of it, see tug.js.
    const at = k === "grom" ? f.shell?.(b) : null, t = touched(b, at || f, [hw, hd], at?.r ?? 0.28 * (f.spec.size || 1));
    if (!t.on) continue;
    const to = beside(b, t, [hw, hd]), big = isBig(f), ahead = t.v * way > hd * 0.4;
    // Whoever stands beside it is only pushed. Whoever has been hit just now flies already.
    if (speed > q.from && ahead && !(f.rammed > g.time)) {
      f.rammed = g.time + 0.7;
      out.hits++;
      const own = at && f.rams?.(b, speed, kit);
      if (own) { g.ram(f, own.n, 0, 0, 0, 0); out.dent += own.dent * (kit?.plates ? 0.5 : 1); b.v *= own.keep; continue; }
      const n = Math.round((big ? (ram ? ram.big : q.big) : ram ? ram.small : q.small) * speed), side = sign(t.u) || (Math.random() < 0.5 ? -1 : 1), s = sin(b.rot) * way, c = cos(b.rot) * way, x = s * 0.75 + c * side * 0.65, z = c * 0.75 - s * side * 0.65;
      g.ram(f, n, x, z, big ? 2.4 : 3 + speed * 0.55, big && !ram ? 0.6 : q.stun);
      if (q.dent) out.dent += (ram ? ram.dent : q.dent)[big ? 1 : 0] * (kit?.plates ? 0.5 : 1) * min(1.4, speed / 5);
      if (big && !ram) {
        if (q.off && speed > q.off) { out.thrown = f; b.v = 0; return out; }
        b.v *= 0.08;
      } else b.v *= ram ? (big && ram.slow) || ram.keep : q.keep;
      continue;
    }
    // Nobody is under it: he is pushed out to the nearer side. Only before it he has to catch himself: whoever runs beside or behind two
    // wheels goes on striking.
    // What he pushes before him goes on before the car as well, and holds it.
    if (at && ahead) { const x = f.x, z = f.z, m = speed * way * dt * 1.05; g.slide(f, sin(b.rot) * m, cos(b.rot) * m, 0.3, "foe"); b.v *= 1 - min(1, dt * (hypot(f.x - x, f.z - z) < speed * dt * 0.5 ? 12 : 2.6)); }
    if (!f.spec.boss) { const l = hypot(to.x - f.x, to.z - f.z), m = min(1, (dt * 7) / max(l, 0.01)); g.slide(f, (to.x - f.x) * m, (to.z - f.z) * m, 0.2, "foe"); if (ahead || k === "grom") f.stun = max(f.stun || 0, 0.12); }
  }
  // His own people make room as soon as it comes near, with a quick step.
  for (const p of g.folk()) {
    if (abs(p.x - b.x) > near || abs(p.z - b.z) > near) continue;
    const wide = [hw + 0.35, hd + 0.35 + speed * 0.12], t = touched(b, p, wide, 0.25);
    if (!t.on) continue;
    const to = beside(b, t, wide), l = hypot(to.x - p.x, to.z - p.z), m = min(1, (dt * (2.4 + speed)) / max(l, 0.01));
    g.slide(p, (to.x - p.x) * m, (to.z - p.z) * m, 0.2, "hero");
  }
  return out;
}
// Somebody of his own stands on the way ahead: then it rings, or hoots.
export function ahead(g, b, hd) {
  if (b.v < 2.5) return null;
  return g.folk().find((p) => { const [u, v] = seen(b, p); return abs(u) < 0.9 && v > hd && v < hd + 1 + b.v * 0.55; }) || null;
}
export { around };
