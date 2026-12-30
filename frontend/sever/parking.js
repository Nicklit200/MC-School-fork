// What the horn of a car does to those who hear it: they come to it, beat against it for a while and calm down there. He can
// lead a crowd away with it, if he is gone before they come. Rules without a picture.
const { hypot, atan2, random } = Math;
export const STAY = [5, 9];

// foes: whoever can come. Whoever hunts him already has better things to do.
export function horn(foes, c, far) {
  for (const f of foes) if (!f.alert && hypot(f.x - c.x, f.z - c.z) < far) f.lure = { c, t: 26, left: STAY[0] + random() * (STAY[1] - STAY[0]), wait: random() * 0.8, way: null, look: 0 };
}
// The next step of somebody who goes to the noise: where to, or nothing when he stands there. hull: how far he is from it,
// path: the ways of this place, bang: he strikes.
export function follow(f, dt, { hull, path, strike }) {
  const q = f.lure, d = hull(q.c, f);
  q.t -= dt;
  if (q.t < 0 || q.left < 0) { f.lure = null; f.home = { x: f.x, z: f.z }; return null; }
  if ((q.wait -= dt) > 0) return null;
  if (d < 0.62 * f.spec.size + 0.15) {
    q.left -= dt;
    f.dir += Math.atan2(Math.sin(atan2(q.c.x - f.x, q.c.z - f.z) - f.dir), Math.cos(atan2(q.c.x - f.x, q.c.z - f.z) - f.dir)) * Math.min(1, dt * 6);
    if (f.wait <= 0 && !f.act) strike(f, q.c);
    return null;
  }
  if ((q.look -= dt) < 0) { q.look = 1.2 + random(); q.way = path(f, q.c); }
  while (q.way?.length && hypot(q.way[0].x - f.x, q.way[0].z - f.z) < 0.35) q.way.shift();
  const n = q.way?.[0] || q.c, l = Math.max(0.01, hypot(n.x - f.x, n.z - f.z));
  return [(n.x - f.x) / l, (n.z - f.z) / l];
}
