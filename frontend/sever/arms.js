// What those who have been freed fight with, one line for each of them: how he carries it, how he strikes, and what can be
// seen and heard of it. The first moment (moment.js) and the way out (ally.js) both use it.
import { fitted, sizeOf } from "./inhand.js";
import { item, pose } from "./models.js";
import { FOLK, ITEMS } from "./data.js";
import { wield } from "./gunhold.js";
import { live } from "./gunlive.js";
import { createMoves, smokes } from "./gunmoves.js";
import { lance, rest, second } from "./folk3d.js";
import { brace, spin } from "./saw.js";
import { hush, more, throttle } from "./sound.js";

const P = Math.PI, mix = (a, b, k) => a + (b - a) * k, ease = (u) => { const v = Math.max(0, Math.min(1, u)); return v * v * (3 - 2 * v); };

// way: saw, gun, cleave (everything heavy that is swung with both hands) or thrust (a long one, straight ahead). reach: how far it goes, arc: how far to each
// side, most: so many at once. beat: seconds one blow or burst takes, hits: at which parts of it it bites, harm: what one
// bite takes from a zombie, rest: his breath after it, push: how hard it throws them. pace: how fast he goes for somebody.
// near: whoever comes closer makes him step back. stop: how often a bite spoils the blow of a small one. hide: so much of a
// blow he feels, less for those who stand in the middle of them.
// save: what he shouts in the first moment.
export const ARMS = {
  carpenter: { k: "chainsaw", way: "saw", reach: 1.95, arc: 1.15, most: 2, beat: 0.95, hits: [0.34, 0.62], harm: 12, rest: 0.55, push: 1.7, pace: 2.9, stop: 0.4, hide: 0.22, save: "Сзади!" },
  gunsmith: { k: "smg", way: "gun", reach: 9, arc: 0, most: 1, beat: 0.45, hits: [0.06, 0.38, 0.7], harm: 12, rest: 1.2, push: 1.3, pace: 2.7, near: 2.7, stop: 0.25, hide: 0.9, save: "Не дёргайся!" },
  smelter: { k: "sledge", way: "cleave", reach: 2.05, arc: 0.75, most: 2, beat: 1.05, hits: [0.54], harm: 34, rest: 0.8, push: 6.5, pace: 2.6, stop: 1, hide: 0.36, save: "Сзади!" },
  mechanic: { k: "wrench", way: "cleave", reach: 1.85, arc: 0.6, most: 1, beat: 0.8, hits: [0.54], harm: 22, rest: 0.55, push: 5, pace: 2.8, stop: 1, hide: 0.36, save: "Сзади гости!" },
  farmer: { k: "fork", way: "thrust", reach: 2.5, arc: 0.34, most: 2, beat: 0.85, hits: [0.5], harm: 25, rest: 0.62, push: 4.4, pace: 2.8, stop: 1, hide: 0.36, save: "А ну, брысь!" },
};
// Somebody without a line of his own swings what he has brought.
export const armsOf = (k) => ARMS[k] || { ...ARMS.mechanic, k: FOLK[k]?.own?.[0] || "crowbar" };
export const BLOOD = [0x6b1010, 0x861a14, 0x450a0a], SPARK = [0xffd060, 0xff9030, 0xfff0b0];

// Puts it into his hand. Returns the line of his weapon, with everything that changes while he uses it.
export function arm(m) {
  if (m.tool) return m.tool;
  const a = armsOf(m.k), gun = a.way === "gun", mesh = fitted(gun ? live(a.k) : item(a.k).mesh(m.hold), a.k);
  mesh.rotation.x = gun ? P : P / 2 - 0.25;
  // up: how ready he is, from 0 to 1, kick: the recoil, on: what his motor does, look: how saw.js wants to hold it.
  // A gun has its own mind, see gunmoves.js. left: so many shots are in it, load: so long he has been loading it, quiet: since his last one.
  const moves = gun ? createMoves() : null;
  if (gun) { m.hold.add(mesh); moves.take(a.k, mesh.scale.x); }
  return (m.tool = { ...a, mesh, moves, left: gun ? ITEMS[a.k].mag : 0, load: null, quiet: 0, flash: false, g: null, up: 0, kick: 0, on: "off", t: 0, far: 0, smoke: 0, look: { run: 0, load: 0, fell: 0, sway: 0, pull: 0, step: 0, move: 0, crouch: 0 } });
}

// ---------- how he holds it ----------
// So far along it is his other hand.
const GRIP = { sledge: 0.24, wrench: 0.16, crowbar: 0.2 };
// He stands with his gun like the hero, and loads it like him: when it is empty, and when nobody has been near for a while. Until it is in again he is not ready.
function shoulder(m, a, dt, near, crouch) {
  const { moves, mesh, g } = a, { mag, fill } = ITEMS[a.k];
  a.quiet += dt;
  if (a.load === null ? a.left < mag && a.quiet > (a.left ? 2.2 : 0.3) : (a.load += dt) >= fill) { if (a.load === null) a.load = 0; else { a.load = null; a.left = mag; } }
  moves.load(a.load === null ? null : a.load / fill);
  if (a.load !== null) a.up = Math.min(a.up, 0.6);
  moves.step(dt, { aim: near && a.load === null, near: near || a.load !== null, move: m.move, phase: m.phase, crouch, empty: !a.left, still: !!g?.s?.steady });
  wield(m.rig, moves, mesh, { standing: Math.max(0, 1 - m.move * 5), crouch, calm: near || a.load !== null ? 0 : ease(1 - a.up * 3 - m.move * 8) });
  // What comes out of it. The yard has the things for that.
  if (g?.fx) {
    if (a.flash) g.fx.flash(mesh, a.k);
    for (const e of moves.heard) if (e === "brass") g.fx.brass(mesh, a.k); else if (e === "out") g.fx.drop(mesh.userData.live.part.mag); else g.play(e, 0.4);
    g.fx.breath(mesh, smokes(moves), dt);
  }
  a.flash = false; moves.heard.length = 0;
}
// The old figure of balls and tubes. k: from low before his belly, to the shoulder.
function level(r, k, kick) {
  const lean = r.torso.rotation.x * (1 - 0.6 * k), [left, right] = r.arms;
  r.torso.rotation.set(lean, mix(0.22, 0, k), 0);
  right.up.rotation.set(mix(-0.36, -1.42 - lean - kick * 0.35, k), 0, mix(0.12, -0.06, k));
  right.low.rotation.set(mix(-0.86, -0.08, k), 0, 0);
  left.up.rotation.set(mix(-0.74, -1.25 - lean - kick * 0.35, k), 0, mix(0.42, 0.62, k));
  left.low.rotation.set(mix(-0.86, -0.3, k), 0, 0);
  r.head.rotation.x = -lean * 0.55;
  return 1;
}
// k: from the shoulder, where he carries it, to both hands. u: how far the blow is, from 0 to 1: up behind his head, down
// with his whole weight at one half, and slowly up again.
function heave(r, k, u) {
  const [left, right] = r.arms, up = ease(u / 0.4) * (1 - ease((u - 0.45) / 0.09)), hit = ease((u - 0.45) / 0.09) * (1 - ease((u - 0.76) / 0.24)), both = Math.max(k, up, hit);
  const a = mix(mix(mix(-0.3, -0.92, k), -2.75, up), -0.66, hit), b = mix(mix(mix(-1.98, -1.1, k), -1, up), -0.1, hit);
  // Before the middle of him, where his other hand can reach it as well.
  right.up.rotation.set(a, 0, mix(0.16, r.fists ? -0.42 : -0.05, both));
  right.low.rotation.set(b, 0, 0);
  left.up.rotation.set(mix(left.up.rotation.x, a + 0.04, both), 0, mix(left.up.rotation.z, 0.5, both));
  left.low.rotation.x = mix(left.low.rotation.x, b - 0.12, both);
  r.torso.rotation.x += -0.34 * up + 0.52 * hit;
  r.torso.rotation.y += 0.45 * up - 0.5 * hit;
  r.head.rotation.x = 0.2 * up - 0.24 * hit;
  // One foot goes forward with it.
  for (const [i, l] of r.legs.entries()) { l.up.rotation.x += (i ? 0.34 : -0.62) * hit; l.low.rotation.x += (i ? 0.12 : 0.6) * hit; }
  r.hips.position.y -= 0.1 * hit;
  r.hips.position.z = -0.1 * up + 0.24 * hit;
  return both;
}
// The same for a long one: from the shoulder down to the hip, then back and straight ahead with the whole body behind it. The
// handle has its own mind about where it points, whatever the arm does.
function thrust(r, mesh, k, u) {
  const [left, right] = r.arms, back = ease(u / 0.38) * (1 - ease((u - 0.42) / 0.08)), hit = ease((u - 0.42) / 0.08) * (1 - ease((u - 0.68) / 0.32)), both = Math.max(k, back, hit);
  right.up.rotation.set(mix(mix(mix(-0.22, -0.1, k), 0.62, back), -1.12, hit), 0, mix(0.2, 0.12, both));
  right.low.rotation.set(mix(mix(mix(-1.75, -1.22, k), -1.62, back), -0.32, hit), 0, 0);
  left.up.rotation.set(mix(left.up.rotation.x, mix(mix(-0.98, -0.62, back), -1.45, hit), both), 0, mix(left.up.rotation.z, 0.5, both));
  left.low.rotation.x = mix(left.low.rotation.x, mix(mix(-0.72, -0.86, back), -0.16, hit), both);
  r.torso.rotation.x += -0.1 * back + 0.4 * hit;
  r.torso.rotation.y += 0.5 * back - 0.34 * hit;
  r.head.rotation.x = 0.08 * back - 0.3 * hit;
  for (const [i, l] of r.legs.entries()) { l.up.rotation.x += (i ? 0.4 : -0.66) * hit; l.low.rotation.x += (i ? 0.1 : 0.62) * hit; }
  r.hips.position.y -= 0.09 * hit;
  r.hips.position.z = -0.14 * back + 0.34 * hit;
  // How steep it stands: over the shoulder, or level.
  mesh.rotation.x = P / 2 - mix(1.2, mix(0.06, -0.04, hit), both) - r.torso.rotation.x - right.up.rotation.x - right.low.rotation.x;
  if (r.fists) { r.torso.rotation.y += 0.4 * both; lance(r, mesh, [0.17 - 0.06 * hit, 1.13 + 0.05 * hit, -0.04 - 0.16 * back + 0.36 * hit], [-0.2 + 0.16 * hit, -0.02, 1], 0.42, both); }
  return both;
}
// His whole posture. ready: somebody is near. act: how far his blow is, from 0 to 1.
export function bear(m, dt, { ready = false, act = 0, crouch = 0 } = {}) {
  const a = arm(m), r = m.rig, soft = (v, to, k) => v + (to - v) * Math.min(1, dt * k);
  a.up = soft(a.up, ready || act ? 1 : 0, 9);
  a.kick = Math.max(0, a.kick - dt * 6);
  pose(r, { phase: m.phase, move: m.move, idle: m.idle, crouch });
  // Nobody is near and he does not walk: he stands at ease, as the hero does.
  rest(r, m.idle, act ? 0 : 1 - a.up * 3 - m.move * 8 - crouch * 4, { taken: true });
  r.hips.position.z = 0;
  if (a.moves && r.fists) return shoulder(m, a, dt, ready || act > 0, crouch);
  // Both his hands are on it as soon as he needs them: k, how much of the other one.
  const k = a.way === "gun" ? level(r, ease(a.up), a.kick) : a.way === "cleave" ? heave(r, ease(a.up), act) : a.way === "thrust" ? thrust(r, a.mesh, ease(a.up), act) : 1;
  r.fists?.(true, k > 0.5);
  if (a.way === "cleave") second(r, a.mesh, (GRIP[a.k] ?? 0.2) * sizeOf(a.k), k);
  if (a.way !== "saw") return;
  // The saw: it sweeps from one side to the other, and he turns with it from the hips.
  const l = a.look, run = a.on === "run";
  l.run = soft(l.run, run ? 1 : a.on === "off" ? 0 : 0.45, 9);
  l.load = soft(l.load, run && a.bit > 0 ? 1 : 0, 11);
  l.pull = a.on === "cord" ? Math.min(1, a.t / 0.3) : 0;
  l.sway = act ? -Math.cos(act * P) : Math.sin(m.idle * 2.2) * 0.4;
  a.bit = Math.max(0, (a.bit || 0) - dt);
  brace(r, a.mesh, Object.assign(l, { step: m.phase, move: m.move, crouch }));
  if (act) r.torso.rotation.y -= Math.cos(act * P) * 0.75 * Math.sin(act * P) ** 0.5;
}

// ---------- his motor ----------
// want: 0 off, 1 it turns over, 2 it runs. One pull at the cord, and it is there. loud: how near he is, from 0 to 1.
// mine: the saw of the hero runs, there is only one voice for both.
export function motor(m, g, dt, want, loud = 1, mine = false) {
  const a = arm(m);
  if (a.way !== "saw") return;
  a.t += dt;
  if (a.on === "off") { if (!want) return; a.on = "cord"; a.t = 0; g.play("cord"); return; }
  if (a.on === "cord") { if (a.t < 0.3) return; a.on = "run"; a.t = 0; }
  if (want !== 2 && a.on === "run") { a.on = "idle"; a.t = 0; }
  if (want === 2) a.on = "run";
  // It turns over for a while before it dies.
  if (a.on === "idle" && !want && a.t > 1.3) { a.on = "off"; if (!mine) hush(true); return; }
  const run = a.on === "run";
  if (!mine) throttle(run ? 1 : 0, run ? a.look.load : 0, false, loud);
  if (run) spin((a.far = (a.far + dt * 11) % 1));
  if ((a.smoke -= run ? dt : dt * 0.6) < 0) {
    a.smoke = 0.15;
    const c = Math.cos(m.dir), n = Math.sin(m.dir);
    g.puff(m.x + n * 0.66 - c * 0.2, 0.95, m.z + c * 0.66 + n * 0.2, 0x929ca3, run ? 0.5 : 0.36, 0.7);
  }
}
// One shot out of his gun: fire before the barrel, and a streak to where it goes.
export function shoot(m, g, x, z) {
  const a = arm(m);
  a.kick = 1;
  if (a.moves) { a.left = Math.max(0, a.left - 1); a.quiet = 0; a.g = g; a.flash = true; a.moves.shot(0.14, !a.left); }
  g.play("burst");
  if (!a.moves || !g.fx || !m.rig.fists) g.muzzle(m, m.dir);
  g.tracer(x, z, m, m.dir);
}

more(({ tone, hiss, growl, rnd, sfx, echo }) => ({
  // The world holds its breath: everything sinks into the deep.
  sink(t) { tone(124, t, 0.9, 0.5, "sine", sfx(), 0.03, 0.28); hiss(t, 0.7, 900, 0.16, { attack: 0.02, bend: 0.2, wet: 0.7 }); },
  // The chain goes through somebody.
  rip(t) { for (let i = 0; i < 6; i++) hiss(t + i * 0.035 + rnd(0, 0.012), 0.06, rnd(420, 1100), 0.42, { q: 1.1 }); growl(t, 74, 0.4, 0.5, 0.7); tone(118, t, 0.2, 0.42, "sine", sfx(), 0.002, 0.4); hiss(t + 0.05, 0.3, 240, 0.4, { type: "lowpass" }); },
  // A heavy blade: the air before it, the blow, and the metal that sings afterwards.
  hew(t, v = 1) { tone(96, t, 0.22, 0.55 * v, "sine", sfx(), 0.002, 0.4); hiss(t, 0.1, 640, 0.5 * v); hiss(t, 0.2, 230, 0.42 * v, { type: "lowpass" }); for (const f of [1420, 2310, 3870]) tone(f * rnd(0.99, 1.01), t + 0.012, 0.5, 0.032 * v, "sine", sfx(), 0.002).connect(echo()); },
  // A body falls onto soft ground.
  flop(t) { tone(84, t, 0.17, 0.5, "sine", sfx(), 0.003, 0.45); hiss(t, 0.14, 380, 0.42, { type: "lowpass" }); hiss(t + 0.05, 0.12, 900, 0.14); },
  // Four tines go in.
  stab(t, v = 1) { tone(132, t, 0.16, 0.5 * v, "sine", sfx(), 0.002, 0.45); for (const d of [0, 0.012, 0.026]) hiss(t + d, 0.05, rnd(1300, 2100), 0.3 * v, { q: 1.4 }); hiss(t, 0.18, 260, 0.4 * v, { type: "lowpass" }); tone(1760 * rnd(0.98, 1.02), t + 0.02, 0.4, 0.022 * v, "sine", sfx(), 0.002).connect(echo()); },
  heave(t, v = 1) { hiss(t, 0.34, 380, 0.26 * v, { bend: 2.6, attack: 0.16, q: 1.4 }); },
}));
