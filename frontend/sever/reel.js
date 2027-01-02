// What a blow does to whom it hits: for two or three pictures he stands as still as the one who has struck, while the world goes on, and then he is thrown
// where the weapon went: his head first, his trunk after it. It changes nothing of how strong or how fast anybody is: what he has stood still he makes up for.
const { cos, exp, hypot, max, min, sin } = Math;
// x, z: where the weapon went, in the world, up: and how much up or down. much: how hard, long: so long he stands still.
export function thrown(f, x, z, up, much, long) { f.reel = { t: 0, x, z, up, much }; f.halt = long; }
// The seconds that pass for him in this picture.
export function passes(f, dt) {
  if (f.halt > 0) { f.halt -= dt; f.owes = (f.owes || 0) + dt; return 0; }
  if (!(f.owes > 0)) return dt;
  const more = min(f.owes, dt * 0.6);
  f.owes -= more;
  return dt + more;
}
// Whoever goes on all fours: whatever hits him hits him lower. bleeds: so high above the ground that is.
export const onFours = (f) => !!(f.spec.animal || f.spec.low), bleeds = (f) => (f.spec.timid ? 1 : onFours(f) ? 0.68 : 1.15) * f.spec.size;
// After everything else that moves him.
export function reel(f, dt) {
  const q = f.reel, r = f.rig;
  if (!q || r.beast) return;
  if ((q.t += dt) > 0.6) { f.reel = null; return; }
  const c = cos(f.dir), n = sin(f.dir), side = q.x * c - q.z * n, ahead = q.x * n + q.z * c, a = (q.t < 0.05 ? q.t / 0.05 : exp(-(q.t - 0.05) * 8)) * q.much, h = (q.t < 0.03 ? q.t / 0.03 : exp(-(q.t - 0.03) * 11)) * q.much, low = max(0, -q.up);
  r.torso.rotation.z -= side * 0.6 * a; r.torso.rotation.y += side * 0.75 * a; r.torso.rotation.x += (ahead * 0.5 + low * 0.55) * a - max(0, q.up) * 0.45 * a;
  r.head.rotation.z -= side * 0.7 * h; r.head.rotation.x += (ahead * 0.5 + low * 0.5) * h - max(0, q.up) * 0.7 * h;
  r.hips.position.y -= low * 0.14 * a;
  r.arms.forEach((arm, i) => { arm.up.rotation.z += (i ? 1 : -1) * 0.35 * a - side * 0.5 * a; });
}
// How he falls: along with the blow, on his back, or on his face when it came from behind. x, z: where he is thrown. turn: where he looks then, on: -1 for on his face.
export function falls(f, x, z) { const a = Math.atan2(x, z); return hypot(x, z) < 0.1 ? { turn: f.dir, on: 1 } : cos(a - f.dir) > 0.3 ? { turn: a, on: -1 } : { turn: a + Math.PI, on: 1 }; }
