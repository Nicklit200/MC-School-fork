// Who comes running when it gets loud, and from where: out of the picture or from behind a tree, never out of nothing.
import { isTree } from "./data.js";

// The picture of the hero from above, see animate() in game.js: is a place on the ground in it?
const YAW = 0.62, COS = Math.cos(YAW), SIN = Math.sin(YAW), LENS = Math.tan(Math.PI / 12);
export function inView(dx, dz, aspect, all = false) {
  const far = aspect < 1.6 ? 19.5 : 17, a = Math.atan2(0.8 * far - 0.7, 0.6 * far), v = 0.6 * far - (dx * SIN + dz * COS), u = dx * COS - dz * SIN;
  return [0, 1.7][all ? "every" : "some"]((y) => { const h = 0.8 * far - y, deep = v * Math.cos(a) + h * Math.sin(a); return Math.abs(u) < deep * LENS * aspect * (all ? 1 : 1.06) && Math.abs(v * Math.sin(a) - h * Math.cos(a)) < deep * LENS * (all ? 1 : 1.08); });
}
// All of him, from his feet to his head.
export const whole = (dx, dz, aspect) => inView(dx, dz, aspect, true);
// Places from which n of them can come running: behind trees out of his picture, then anywhere out of it, and only if
// there is nothing else behind a tree that he can see. Never near him, never in something, and with a way to him.
// by: whom they come for, if that is not the hero himself.
export function lurk(world, s, n, { by = s, taken = [], aspect = innerWidth / innerHeight } = {}) {
  const list = [], turns = Math.random() * 6.3, from = (x, z, tree) => { const d = Math.hypot(x - by.x, z - by.z), hid = !inView(x - s.x, z - s.z, aspect); if (d > 8 && d < 17 && Math.hypot(x - s.x, z - s.z) > 8.5 && (hid || tree)) list.push({ x, z, a: Math.atan2(x - by.x, z - by.z), worth: d * 0.12 + Math.random() + (hid ? 0 : 9) + (tree ? 0 : 2.2) }); };
  // Behind the trunk and a little to its side, so that nobody runs his head against it.
  for (const o of world.objects) if (isTree(o.t)) { const d = Math.hypot(o.x - s.x, o.z - s.z) || 1, x = (o.x - s.x) / d, z = (o.z - s.z) / d, r = o.r * o.size, a = (r + 0.36) * (Math.random() < 0.5 ? -1 : 1), b = r + 0.3; from(o.x + x * b - z * a, o.z + z * b + x * a, true); }
  for (let i = 0; i < 48; i++) from(by.x + Math.sin(turns + i * 0.4) * (9.5 + (i % 4) * 1.6), by.z + Math.cos(turns + i * 0.4) * (9.5 + (i % 4) * 1.6), false);
  const got = [], fits = (p) => Math.max(Math.abs(p.x), Math.abs(p.z)) < world.edge - 0.8 && !world.blocked(p.x, p.z, 0.4) && [...got, ...taken].every((q) => Math.hypot(p.x - q.x, p.z - q.z) > 1.2) && world.joined(p, s);
  // Not all of them out of the same corner, if there is a choice.
  for (const apart2 of [0.5, 0]) for (const p of list.sort((a, b) => a.worth - b.worth)) {
    if (got.length >= n) return got;
    if (got.every((q) => Math.abs(Math.atan2(Math.sin(p.a - q.a), Math.cos(p.a - q.a))) >= apart2) && fits(p)) got.push(p);
  }
  return got;
}
