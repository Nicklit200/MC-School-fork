// How the sentry stands, kneels, fires and loads: the body of a soldier with a real automatic in both his hands, moved by the same numbers as the gun of the hero (gunman.js). What he does, and
// when, is in sentry.js: here it only becomes a movement.
import * as T from "three";
import { distant } from "./gunfar.js";
import { createGunman } from "./gunman.js";
import { HOLD } from "./gunmoves.js";
import { fitted } from "./inhand.js";
import { pose } from "./models.js";
import { reel } from "./reel.js";
import { FIRST, POST } from "./sentry.js";

const { PI: P, cos, max, min, sin } = Math, clamp = (v, a = 0, b = 1) => max(a, min(b, v)), ease = (u) => { const v = clamp(u); return v * v * (3 - 2 * v); };
const GUN = "smg", at = new T.Vector3();
// The gun in his hands, made together with him (see spawn in game.js), not when he comes into the picture. It throws no shadow: nobody misses it, and every shadow costs as much as the thing itself. The old figure of balls and tubes
// has no hands that could close around it: there it only hangs in the right one.
export function armed(r) {
  if (r.arm7) return r.arm7;
  const fine = !!r.crowd && !!r.arms[0].hand;
  if (fine) { r.fists ??= () => {}; for (const { hand } of r.arms) hand.rotation.order = "YXZ"; }
  const man = fine ? createGunman(r, GUN, { mag: FIRST.n, away: true }) : null, mesh = man ? man.mesh : fitted(distant(GUN), GUN);
  if (!man) { mesh.rotation.x = P; r.hold.add(mesh); }
  mesh.traverse((o) => { o.castShadow = false; });
  return (r.arm7 = { man, mesh, free: { p: r.hold.position.clone(), q: r.hold.quaternion.clone(), u: mesh.scale.x }, kick: 0 });
}
// Where his barrel ends, in the world. Until he has been drawn it is a metre before him.
export function mouthOf(f, to = at) { const a = f.rig?.arm7; return a?.man && f.g.visible ? a.man.mouth(to) : to.set(f.x + sin(f.dir) * 0.95, f.g.position.y + 1.32, f.z + cos(f.dir) * 0.95); }

// After the pose of everybody, in every picture. g: for the flash, the casings and the sounds of it.
export function holdSentry(r, f, dt = 0, g = null) {
  const a = armed(r), { man } = a, fires = f.do === "lift" || f.do === "burst", down = ease(f.down || 0), strikes = f.act > 0 || f.aim > 0;
  if (!man) return stiff(r, f, a, dt, down, fires);
  // With the butt he strikes like all of them strike, and what he has in his hand comes along.
  if (strikes) { const { p, q, u } = a.free, h = HOLD[GUN]; r.hold.position.copy(p); r.hold.quaternion.copy(q); a.mesh.position.set(0, h.grip[0] * u, h.grip[1] * u); a.mesh.rotation.set(P, 0, 0); f.shot = false; return; }
  pose(r, { phase: f.phase, move: f.move, idle: f.idle, crouch: down });
  if (f.do === "load" && !man.loads) man.reload((f.mild ? FIRST : POST).load);
  if (f.shot) { f.shot = false; man.shot(POST.every); }
  // At his post he carries it before his chest. As soon as he knows of somebody it is ready, and when it is his turn it comes up to his shoulder.
  man.step(dt, { near: !!f.alert, aim: fires, move: f.move, phase: f.phase, crouch: down, kneel: 1, deep: down, calm: 0, steady: !!g?.s?.steady, fx: g?.fx || null, play: g ? (k, v) => g.cry(k, f, v * 1.6) : null });
  // He is dead all the same: his head hangs to one side, and now and then something goes through him.
  const jerk = max(0, sin(f.idle * 0.9 + 1)) ** 30;
  r.head.rotation.z += 0.16 * (1 - 0.6 * +fires) + 0.3 * jerk; r.head.rotation.y += 0.25 * jerk; r.torso.rotation.z += 0.05 * sin(f.idle * 1.3);
  if (f.reel) reel(f, 0);
}
// The old figure: both arms ahead while he fires, and on his knees he is only lower.
function stiff(r, f, a, dt, down, fires) {
  f.shot &&= ((a.kick = 1), false);
  a.kick = max(0, a.kick - dt * 6);
  if (f.act > 0 || f.aim > 0) return;
  pose(r, { phase: f.phase, move: f.move, idle: f.idle, crouch: down, aim: fires ? 1 + a.kick : 0 });
  if (!fires) { r.arms[1].up.rotation.set(-0.7, 0, 0.1); r.arms[1].low.rotation.set(-0.7, 0, 0); r.arms[0].up.rotation.set(-0.9, 0, 0.5); r.arms[0].low.rotation.set(-0.5, 0, 0); }
}
// He is dead. c: what lies there now, sure: he is the first one of his life. When what he has fired with is in his pockets (see gives in posts.js, and the first one has it in any case: nearly used up, and mended as
// often as it can be) it stays in his hands until it is taken. With all the others it has had its day, and everybody sees that: it falls to pieces.
export const LEFT = { k: GUN, n: 1, w: 45, fix: 3 };
export function yields7(f, c, sure, g) {
  const a = f.rig?.arm7, { list } = c.store, has = () => list.some((o) => o?.k === GUN), free = list.findIndex((o) => !o);
  if (sure && !has() && free >= 0) list[free] = { ...LEFT };
  if (has()) { c.iron = a || null; return; }
  if (!a) return;
  a.mesh.visible = false;
  g.burst(f.x + sin(f.dir) * 0.45, 1, f.z + cos(f.dir) * 0.45, [0x2c3438, 0x59636a, 0x8a949a, 0x7d5a3c], 10, 1, 0.07);
  g.play("snap", 0.6);
}
// Somebody has taken it from him.
export function taken7(c) { if (!c.store.list.some((o) => o?.k === GUN)) { c.iron.mesh.visible = false; c.iron = null; } }
