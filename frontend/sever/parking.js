// What the horn of a car does to those who hear it: they come to it, beat against it for a while and calm down there. He can
// lead a crowd away with it, if he is gone before they come. Rules without a picture.
const { hypot, atan2, sin, cos, random } = Math;
// So long they look for the noise, and so long they beat against the car, in seconds.
export const SEEK = 26, STAY = [5, 9];

// foes: whoever can come. Whoever hunts him already has better things to do. now: the time of the game.
// Returns all who have heard it.
export function horn(foes, c, far, now) {
  const all = foes.filter((f) => !f.alert && hypot(f.x - c.x, f.z - c.z) < far);
  for (const f of all) f.lure = { c, until: now + SEEK, stay: STAY[0] + random() * (STAY[1] - STAY[0]), from: now + random() * 0.8, leave: 0, way: null, look: 0 };
  return all;
}
// The next step of somebody who goes to the noise: where to, or nothing when he stands there. hull: how far he is from it,
// path: the ways of this place, strike: he lifts his arms.
export function follow(f, now, dt, { hull, path, strike }) {
  const q = f.lure;
  if (now > (q.leave || q.until)) { f.lure = null; f.home = { x: f.x, z: f.z }; return null; }
  if (now < q.from) return null;
  if (hull(q.c, f) < 0.62 * f.spec.size + 0.15) {
    q.leave ||= now + q.stay;
    const turn = atan2(q.c.x - f.x, q.c.z - f.z) - f.dir;
    f.dir += atan2(sin(turn), cos(turn)) * Math.min(1, dt * 6);
    if (f.wait <= 0 && !f.act) strike(f, q.c);
    return null;
  }
  if (now > q.look) { q.look = now + 1.2 + random(); q.way = path(f, q.c); }
  while (q.way?.length && hypot(q.way[0].x - f.x, q.way[0].z - f.z) < 0.35) q.way.shift();
  const n = q.way?.[0] || q.c, l = Math.max(0.01, hypot(n.x - f.x, n.z - f.z));
  return [(n.x - f.x) / l, (n.z - f.z) / l];
}
