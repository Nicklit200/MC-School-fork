// His gun as he sees it himself, on foot on the road: the same guns with the same mind as in the yard (gunmoves.js), only here one is as near to them as he is. Two
// gloves, one of them around the grip, the other one under the barrel, at the magazine, at his belt. Everything hangs on his eyes.
import * as T from "three";
import { Batch } from "./batch.js";
import { createGunfx } from "./gunfx.js";
import { live } from "./gunlive.js";
import { C, HOLD, createMoves, smokes } from "./gunmoves.js";
import { bare, specOf } from "./gunmods.js";
import { sizeOf } from "./inhand.js";
import { dispose } from "./models.js";

const { abs, cos, exp, max, min, sin } = Math, clamp = (v) => max(0, min(1, v)), ease = (u) => { const v = clamp(u); return v * v * (3 - 2 * v); }, mix = (a, b, k) => a + (b - a) * k;
export const GLOVE = { skin: 0x8a7550, palm: 0x5f4d37, seam: 0x40372b, guard: 0x2e302d, cloth: 0x6a7458, cuff: 0x565f48, stud: 0xb8a878 };
// So large everything is before his eyes, measured by what it is in his hand in the yard: as large as it would be beside a real hand.
const near = (k) => (k === "minigun" ? 0.7 : 0.84);

// ---------- where he has it ----------
// Seen from his eyes, x to the right, y up, z ahead. run: nobody is near, aim: he has somebody before him. at: the middle of his fist, to: [aside, up, tipped over] as in gunmoves.js. free: his other hand
// swings with his steps. step: how much it goes along with them: to the side, up and down, and how far it turns. work: where it goes while he loads it, so that he sees what he does, and how much
// of its nodding is left, see WORK. kick: one whose single shot hardly throws it up needs more of that here, or one would not see it at all.
const EYES = {
  pistol: { run: { at: [0.17, -0.19, 0.44], to: [-0.1, -0.12, 0.04], free: 1 }, aim: { at: [0.1, -0.152, 0.48], to: [-0.05, 0.045, 0] }, step: [0.01, 0.014, 0.05], work: [-0.045, 0.085, 0, 0.62] },
  zipgun: { run: { at: [0.22, -0.2, 0.52], to: [-0.12, 0.22, 0.25], free: 1 }, aim: { at: [0.16, -0.15, 0.6], to: [-0.06, 0.05, 0.2] }, step: [0.016, 0.018, 0.1], work: [-0.05, 0.06, 0, 0.6] },
  smg: { run: { at: [0.16, -0.2, 0.34], to: [-0.5, -0.12, -0.16] }, aim: { at: [0.115, -0.165, 0.36], to: [-0.05, 0.015, 0] }, step: [0.018, 0.016, 0.07], kick: 2 },
  shotgun: { run: { at: [0.17, -0.24, 0.32], to: [-0.42, 0.18, 0.1] }, aim: { at: [0.13, -0.19, 0.36], to: [-0.06, 0.02, 0] }, step: [0.024, 0.022, 0.08] },
  rifle: { run: { at: [0.18, -0.25, 0.32], to: [-0.62, 0.42, 0.12] }, aim: { at: [0.105, -0.175, 0.35], to: [-0.04, 0.01, 0] }, step: [0.02, 0.018, 0.06] },
  carbine: { run: { at: [0.17, -0.22, 0.34], to: [-0.3, 0.36, 0.06] }, aim: { at: [0.11, -0.17, 0.37], to: [-0.045, 0.012, 0] }, step: [0.016, 0.016, 0.05] },
  crossbow: { run: { at: [0.15, -0.23, 0.33], to: [-0.3, -0.34, 0.14] }, aim: { at: [0.105, -0.185, 0.38], to: [-0.045, 0.01, 0] }, step: [0.018, 0.02, 0.07], work: [-0.03, 0.13, 0.05, 0.2] },
  minigun: { run: { at: [0.34, -0.34, 0.36], to: [-0.62, 0.05, 0.1] }, aim: { at: [0.22, -0.34, 0.36], to: [-0.12, 0.05, 0.1] }, step: [0.03, 0.03, 0.06] },
};
// Where his other hand finds something on him: below the edge of the picture. And where both elbows are.
const ON = { belt: [-0.19, -0.35, 0.36], chest: [-0.1, -0.33, 0.33], quiver: [-0.33, -0.3, 0.22] }, ELBOW = [[0.34, -0.42, -0.06], [-0.36, -0.42, -0.06]];
// A bar on top of a gun, as on the one with six barrels: around that he closes his fist from the left, its thumb towards him. Everything else lies on his open hand.
const onTop = (h) => h.fore[1] < -0.1;
// How much of what the figure does is to be seen from so near: places, the turns of his work, the turn of a kick.
const WORK = [0.55, 0.82], SEES = [-0.02, 0.035, 0, 0.6], UP = 0.3, BACK = 1.15;

// ---------- two gloves ----------
// What both have: the sleeve, its hem, the strap around the wrist. From here (the wrist) to there (the elbow).
function sleeve(b, [x, y, z], [X, Y, Z]) {
  const k = 1 / Math.hypot(X - x, Y - y, Z - z), at = (d) => [x + (X - x) * k * d, y + (Y - y) * k * d, z + (Z - z) * k * d], band = (m, hex, from, to, r, r2 = r) => b.rod(m, hex, ...at(from), ...at(to), r, 18, r2);
  band("plain", GLOVE.skin, -0.03, 0.092, 0.041, 0.051);
  band("plain", GLOVE.guard, 0.012, 0.034, 0.0478, 0.0496);
  b.soft("plain", GLOVE.seam, ...at(0.023).map((v, i) => v + [-0.006, 0.047, 0.004][i]), 0.03, 0.008, 0.019, 0.003, 0.42);
  band("fabric", GLOVE.cuff, 0.074, 0.09, 0.0665, 0.0675); band("fabric", GLOVE.cloth, 0.08, 0.5, 0.062, 0.096);
}
// Around a grip: seen from his wrist, the grip stands upright in it, its thumb is on the left. The other one is its mirror. finger: one of them lies at the trigger.
function fist(finger) {
  const b = new Batch(), k = ["plain", GLOVE.skin], dark = ["plain", GLOVE.palm];
  b.at(0, 0);
  sleeve(b, [0.014, -0.012, 0.05], [0.05, -0.2, 0.5]);
  // The back of his hand, the heel behind the grip, and the ball of the thumb.
  b.soft(...k, 0.0335, -0.0005, 0.006, 0.031, 0.098, 0.082, 0.0145).ball(...k, 0.03, -0.001, 0.014, 0.029, 0.054, 0.05, 14, 10).ball(...k, 0.008, -0.004, 0.034, 0.041, 0.051, 0.034, 14, 10).ball(...k, -0.012, 0.026, 0.03, 0.025, 0.029, 0.03, 12, 8);
  // A hard guard over his knuckles, and a padded back.
  b.soft("plain", GLOVE.guard, 0.0495, 0.0005, -0.0165, 0.011, 0.092, 0.024, 0.005).soft("plain", GLOVE.seam, 0.0535, 0.0, 0.015, 0.011, 0.056, 0.03, 0.005, 0, 0.1);
  for (let i = finger ? 1 : 0; i < 4; i++) {
    const y = 0.037 - i * 0.0248, w = [1, 1.02, 0.98, 0.88][i];
    b.soft(...k, 0.0335, y, -0.032, 0.0262, 0.0236, 0.048 * w, 0.0108).soft(...k, 0.006, y, -0.0485, 0.058, 0.0232, 0.0245, 0.0108).soft(...k, -0.0262, y, -0.027, 0.0225, 0.0224, 0.043 * w, 0.01);
    b.soft("plain", GLOVE.guard, 0.0465, y, -0.041, 0.008, 0.0165, 0.021, 0.0035).soft(...dark, -0.0268, y, -0.0135, 0.0215, 0.021, 0.013, 0.006);
  }
  // The finger that pulls lies along the gun and bends before the trigger.
  if (finger) b.soft(...k, 0.033, 0.04, -0.036, 0.0245, 0.0228, 0.06, 0.0105, 0, 0.1).soft(...k, 0.022, 0.0415, -0.071, 0.03, 0.0205, 0.0215, 0.009, 0, 0.5).soft("plain", GLOVE.guard, 0.0455, 0.04, -0.03, 0.007, 0.0155, 0.026, 0.003, 0, 0.1);
  // The thumb, in two parts.
  b.soft(...k, -0.0275, 0.0455, 0.004, 0.0255, 0.0265, 0.056, 0.0125, 0.05, 0.1).soft(...k, -0.027, 0.0465, -0.0335, 0.0226, 0.0232, 0.036, 0.0108, 0.02, -0.05).soft(...dark, -0.0272, 0.0465, -0.0475, 0.0215, 0.0222, 0.0115, 0.006, 0.02, -0.05);
  return b.mesh();
}
// Under a barrel: its middle is where the barrel lies on his palm. Four fingers come up on the right, the thumb lies along the left.
function cradle() {
  const b = new Batch(), k = ["plain", GLOVE.skin], dark = ["plain", GLOVE.palm];
  b.at(0, 0);
  sleeve(b, [-0.026, -0.046, 0.06], [-0.19, -0.28, 0.5]);
  b.soft(...dark, -0.003, -0.017, 0.002, 0.08, 0.026, 0.1, 0.013, 0, 0, -0.1).ball(...k, -0.004, -0.024, 0.01, 0.046, 0.025, 0.059, 14, 10).ball(...k, -0.028, -0.014, 0.036, 0.027, 0.028, 0.035, 12, 8).soft("plain", GLOVE.seam, -0.002, -0.0475, 0.0, 0.05, 0.008, 0.05, 0.003, 0, 0, -0.06);
  for (let i = 0; i < 4; i++) { const z = -0.038 + i * 0.0252, w = [0.92, 1, 1, 0.9][i]; b.soft(...k, 0.04, -0.012, z, 0.031, 0.027, 0.0236, 0.011, 0, 0, 0.5).soft(...k, 0.0475, 0.015, z, 0.0222, 0.042 * w, 0.023, 0.0106, 0, 0, -0.06).soft(...dark, 0.04, 0.0365 * w, z, 0.0245, 0.019, 0.0218, 0.009, 0, 0, -0.3).soft("plain", GLOVE.guard, 0.0585, 0.006, z, 0.006, 0.02, 0.0155, 0.0026, 0, 0, 0.1).soft("plain", GLOVE.guard, 0.0545, -0.017, z, 0.007, 0.018, 0.0165, 0.003, 0, 0, 0.62); }
  b.soft(...k, -0.0405, 0.008, 0.002, 0.0265, 0.0285, 0.054, 0.0125, -0.05, -0.05).soft(...k, -0.0405, 0.0135, -0.038, 0.0236, 0.0242, 0.04, 0.011, -0.02, 0.03).soft(...dark, -0.0405, 0.0138, -0.0535, 0.0222, 0.023, 0.0115, 0.006, -0.02, 0.03);
  return b.mesh();
}

// Smoke before his eyes: it stays where it is, and he runs through it.
function createAir(cam, soft) {
  const all = Array.from({ length: 8 }, () => { const p = new T.Sprite(new T.SpriteMaterial({ map: soft, transparent: true, opacity: 0, depthWrite: false, fog: false })); p.renderOrder = 7; p.visible = false; p.userData = { t: 0, long: 1, wide: 0.1 }; cam.add(p); return p; });
  let next = 0;
  return {
    puff(x, y, z, hex, wide, long) { const p = all[next], u = p.userData; next = (next + 1) % all.length; p.position.set(x, y, z); p.material.color.setHex(hex); u.t = u.long = long; u.wide = wide; p.visible = true; },
    step(dt) { for (const p of all) if (p.visible) { const u = p.userData, k = (u.t -= dt) / u.long; if (k <= 0) { p.visible = false; continue; } p.position.y += dt * 0.16; p.position.z += dt * 0.7; p.scale.setScalar(u.wide * (1 + (1 - k) * 1.8)); p.material.opacity = 0.34 * k * min(1, (1 - k) * 9); } },
    warm(on) { for (const p of all) p.visible = on; },
    clear() { for (const p of all) { p.removeFromParent(); p.material.dispose(); } },
  };
}

const V = () => new T.Vector3(), turn = new T.Quaternion(), e = new T.Euler(0, 0, 0, "YXZ"), base = new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(new T.Vector3(-1, 0, 0), new T.Vector3(0, 0, -1), new T.Vector3(0, -1, 0))), o = V(), off = V(), a = V(), b = V(), la = V(), lb = V(), X = V(), Y = V(), Z = V(), basis = new T.Matrix4(), q1 = new T.Quaternion(), V1 = V();

// guns: the looks of all he may take into his hands on this road. steady: nothing shakes.
export function createEyes(cam, { guns = [], steady = false, soft = null, play = () => {} } = {}) {
  const air = createAir(cam, soft), all = new T.Group(), m = createMoves(), fx = createGunfx(cam, { size: 0.62, puff: air.puff, order: 7, glow: false, close: true }), ready = {}, s = { k: "", look: "", mesh: null };
  // swap: how far he is with the change of his gun: below a half the old one goes down, above it the new one comes up. next: that one. down: how far all of it is out of sight.
  let swap = 1, sec = 0.8, next = null, down = 0, shown = false, left = 0, sway = 0;
  const hands = [fist(true), fist(false), fist(false), cradle()], [right, work, other, under] = hands.map((g) => { const h = new T.Group(); h.add(g); all.add(h); return h; });
  // The left one is the mirror of the right one.
  other.children[0].scale.x = -1;
  for (const look of guns) if (!ready[look]) { const g = (ready[look] = live(look)); g.scale.setScalar(near(bare(look)) * sizeOf(look)); g.visible = false; all.add(g); }
  all.traverse((v) => { if (v.isMesh) { v.frustumCulled = false; v.castShadow = v.receiveShadow = false; v.renderOrder = 6; } });
  cam.add(all);
  function take(look) { if (s.mesh) s.mesh.visible = false; s.look = look || ""; s.k = look ? bare(look) : ""; s.mesh = ready[look] || null; if (s.mesh) s.mesh.visible = true; m.take(s.k, s.mesh?.scale.x || 1); }
  take(guns[0]);
  // He sets out and draws it.
  swap = 0.4;
  // A place on the gun in the numbers of its drawing. hand: 1 for his left one: what lies at the side of the gun lies at the side of that hand.
  function seat(name, hand) {
    const h = HOLD[s.k], size = s.mesh.scale.x, { parts } = m;
    const q = name === "under" ? h.mag || h.fore : name === "off" ? h.side : h[name] || h.fore, flip = hand && name !== "bolt" ? -1 : 1;
    off.set(q[2] * flip, q[0], q[1]);
    if (name === "fore" && onTop(h)) off.x = 0;
    else if (name === "under") off.z += 0.12 / size;
    else if (name === "off") off.x += 0.1 / size;
    else if (name === "bolt") { off.y -= parts.bolt * h.back; if (s.k === "rifle") { const t = parts.lift * 1.05, { x } = off, z = off.z - h.mouth[1]; off.x = x * cos(t) - z * sin(t); off.z = x * sin(t) + z * cos(t) + h.mouth[1]; } }
    else if (name === "string") off.y -= parts.draw * 0.2;
    else if (h.hinge && (name === "fore" || name === "breech") && parts.hinge) { const t = parts.hinge * h.hinge[2], y = off.y - h.hinge[0], z = off.z - h.hinge[1]; off.y = y * cos(t) - z * sin(t) + h.hinge[0]; off.z = y * sin(t) + z * cos(t) + h.hinge[1]; }
    return off;
  }
  // The same before his eyes, and the line through his fist there.
  function spot(name, hand, to, line) {
    const on = ON[name], h = HOLD[s.k];
    if (on) { to.set(on[0], on[1], -on[2]); line.set(0.25, 0.9, -0.35).normalize(); return to; }
    to.copy(seat(name, hand)).multiplyScalar(s.mesh.scale.x).applyQuaternion(s.mesh.quaternion).add(o);
    const how = name === "grip" ? "up" : (h[name] || (name === "under" ? h.mag || h.fore : h.side))[3];
    if (name === "fore" && onTop(h)) line.set(0, -1, 0); else if (how === "in") line.set(hand ? 0.5 : -0.35, 0.1, -0.85); else line.set(0, sin(h.rake), -cos(h.rake));
    line.normalize().applyQuaternion(s.mesh.quaternion);
    return to;
  }
  function way(p, hand, to, line, plain) {
    const from = plain(p.from), end = plain(p.to);
    spot(from, hand, to, line);
    if (p.u > 0 && end !== from) { spot(end, hand, b, lb); to.lerp(b, p.u); line.lerp(lb, p.u).normalize(); }
    return to;
  }
  // A fist there, around this line, its arm comes from below. i: 0 the right one, 1 the left one.
  // steep: straight down beside the gun.
  function lay(g, at, line, i, steep = false) {
    g.position.copy(at);
    Y.copy(line); if (steep) Z.set(-0.66, -0.75, 0); else { Z.set(ELBOW[i][0], ELBOW[i][1], -ELBOW[i][2]).sub(at); Z.y += 0.22; } Z.addScaledVector(Y, -Z.dot(Y)).normalize(); X.crossVectors(Y, Z);
    g.quaternion.setFromRotationMatrix(basis.makeBasis(X, Y, Z));
  }
  const both = (v) => v, noBolt = (v) => (v === "bolt" ? "fore" : v), onlyBolt = (v) => (v === "bolt" ? "bolt" : "grip");
  return {
    all, m, fx,
    get mesh() { return s.mesh; }, get gun() { return s.look; },
    // Is the gun in the picture?
    get seen() { return all.visible && down < 0.5; },
    // Another gun comes up, in so many seconds.
    arm(look, long = 0.8) { if (look === s.look && swap >= 1) return; next = look; swap = s.mesh ? 0 : 0.5; sec = max(0.1, long); },
    shot(gap, last, quiet) { m.shot(gap, last); shown = quiet ? "quiet" : "loud"; },
    load(share) { m.load(share); },
    jam() { m.jam(); },
    // Where the barrel ends, in the world.
    mouth(to) { if (!s.mesh) return null; s.mesh.updateWorldMatrix(true, false); return s.mesh.localToWorld(to.copy(s.mesh.userData.live.mouth)); },
    get kick() { return steady ? 0 : m.rise.x * 0.05 + m.climb * 0.1; },
    // How far his hands are free of it, from 0 to 1: then his fists are to be seen, see fog.js.
    get down() { return s.mesh || next ? down : 1; },
    // sight: he has somebody before him. step: his steps, on: he runs, from 0 to 1. side: how fast he goes to the side. hide: his hands are needed elsewhere, one: only the left one is. dead: it has
    // jammed. empty: nothing is in it. turned: so far whoever he aims at is to the left. wide: how wide the picture is, 1 for a phone.
    move(dt, { sight = false, step = 0, on = 1, side = 0, hide = false, one = false, dead = false, empty = false, turned = 0, wide = 1 } = {}) {
      m.step(dt, { aim: sight, near: true, move: 0, phase: step, still: steady, dead, empty });
      fx.step(dt); air.step(dt);
      down += ((hide ? 1 : 0) - down) * (1 - exp(-dt * (hide ? 13 : 8)));
      sway += (side - sway) * (1 - exp(-dt * 8));
      if (swap < 1) { const was = swap; swap = min(1, swap + dt / sec); if (was < 0.4 && swap >= 0.4 && next !== null) { take(next); next = null; } else if (next !== null && !s.mesh) { take(next); next = null; } }
      all.visible = !!s.mesh && down < 0.97;
      if (!all.visible) { m.heard.length = 0; return; }
      const r = EYES[s.k], h = HOLD[s.k], size = s.mesh.scale.x, { run, aim } = r, up = m.up, w = m.work, kc = m.kicks, long = !!h.butt;
      // ---------- where the gun is ----------
      const beat = sin(step), fall = abs(cos(step)), go = on * (1 - up * 0.55) * (steady ? 0.4 : 1), busy = m.does && m.wait <= 0 && m.does !== "cycle" ? ease(m.u * 8) * (1 - ease((m.u - 0.88) * 9)) : 0;
      let x = mix(run.at[0], aim.at[0], up) * wide + beat * r.step[0] * go + sway * 0.016, y = mix(run.at[1], aim.at[1], up) - (1 - fall) * r.step[1] * go * 1.6 + sin(m.t * 1.7) * 0.0015, z = mix(run.at[2], aim.at[2], up) - (1 - fall) * 0.006 * go;
      let yaw = mix(run.to[0], aim.to[0], up) + beat * 0.03 * go + sway * 0.05 - turned * (1 - busy), pitch = mix(run.to[1], aim.to[1], up) + sin(step * 2 + 0.5) * r.step[2] * 0.3 * go, roll = mix(run.to[2], aim.to[2], up) - beat * r.step[2] * go - sway * 0.06;
      // What his hands do he does where he can see it: a little higher, and nearer to the middle.
const [dx, dy, dz, nods] = r.work || SEES;
      x += w[C.x] * WORK[0] + busy * dx; y += w[C.y] * WORK[0] + busy * dy; z += w[C.z] * WORK[0] * (long ? 1 : 0.5) + busy * dz; yaw += w[C.yaw] * WORK[1]; pitch += w[C.pitch] * WORK[1] * nods; roll += w[C.roll] * WORK[1];
      x += kc[C.x] * 0.5; y += kc[C.y] * 0.5 + m.rise.x * (long ? 0.02 : 0.035); z += kc[C.z] * BACK; yaw += kc[C.yaw] * 0.5; pitch += kc[C.pitch] * (long ? UP : UP * 1.25) * (r.kick || 1); roll += kc[C.roll];
      // ---------- the change of guns ----------
      const gone = swap < 0.4 ? ease(swap / 0.4) : 0, come = swap >= 0.4 && swap < 1 ? 1 - ease((swap - 0.4) / 0.6) : 0;
      if (gone) { y -= gone * 0.34; pitch += gone * (long ? 0.5 : -0.5); yaw += gone * 0.25; roll += gone * 0.4; }
      // A long one swings round from his shoulder, a short one comes up from his hip with a turn of the wrist.
      if (come) { if (long) { x += come * 0.2; y -= come * 0.1; z -= come * 0.12; pitch += come * 1.15; yaw += come * 0.7; roll -= come * 0.7; } else { x += come * 0.05; y -= come * 0.36; pitch -= come * 0.95; roll += come * 0.9; yaw -= come * 0.25; } }
      // It has jammed and hangs, or he needs his hands.
      const hangs = m.dead * (1 - up); x += hangs * 0.05; y -= hangs * 0.16 + down * 0.45; pitch -= hangs * 0.7; roll += hangs * 0.25;
      e.set(pitch, -yaw, roll); turn.setFromEuler(e);
      s.mesh.quaternion.copy(turn).multiply(base);
      o.set(x, y, -z).sub(off.set(h.grip[2], h.grip[0], h.grip[1]).multiplyScalar(size).applyQuaternion(s.mesh.quaternion));
      s.mesh.position.copy(o);
      // ---------- his right hand ----------
      // A bolt is on the right side of a gun: that hand works it, and the left one holds it meanwhile.
      const pulls = (m.two.from === "bolt" || m.two.to === "bolt") && m.does;
      const away = way(pulls ? m.two : m.one, 0, a, la, pulls ? onlyBolt : both);
      const off1 = pulls ? (m.two.from === "bolt" && m.two.to === "bolt" ? 1 : m.two.to === "bolt" ? m.two.u : 1 - m.two.u) : 0;
      right.visible = off1 < 0.2; work.visible = !right.visible;
      lay(right.visible ? right : work, away, la, 0);
      // ---------- his left hand ----------
      const free = mix(run.free || 0, 0, up) * (1 - busy) * (1 - ease(m.work[C.pitch] ? 1 : 0)), two = m.two;
      left += ((free > 0.5 || one || (come > 0.35 && long) || hangs > 0.5 ? 1 : 0) - left) * (1 - exp(-dt * 11));
      const plain = onTop(h) ? false : h.fore[3] === "on" && noBolt(two.from) === "fore" && noBolt(two.to) === "fore" || (h.fore[3] === "on" && noBolt(two.from) === "fore" && two.u < 0.12) || (h.fore[3] === "on" && noBolt(two.to) === "fore" && two.u > 0.9);
      under.visible = plain && left < 0.25; other.visible = !under.visible;
      if (under.visible) { a.copy(seat("fore", 1)).multiplyScalar(size).applyQuaternion(s.mesh.quaternion).add(o); under.position.copy(a); under.quaternion.copy(turn); if (h.hinge && m.parts.hinge) under.quaternion.multiply(q1.setFromAxisAngle(X.set(1, 0, 0), -m.parts.hinge * h.hinge[2])); }
      way(two, 1, a, la, noBolt);
      if (left > 0.01) {
        // It swings with his steps, or reaches for the barrel that comes round.
        const swings = V1.set(-0.27 + cos(step) * 0.012 + sway * 0.02, -0.3 + max(0, beat) * 0.075 * on - (1 - on) * 0.1, -0.54 + beat * 0.1 * on);
        a.lerp(swings, left); la.lerp(b.set(1, 0.12, -0.1), left).normalize();
      }
      if (one) under.visible = other.visible = false;
      if (other.visible) lay(other, a, la, 1, onTop(h) && left < 0.25);
      // ---------- what moves on it ----------
      s.mesh.userData.live.set(m.parts);
      const t = s.mesh.userData.live.held;
      if (t) {
        t.position.set(0, 0, 0);
        if (m.carries) {
          t.visible = true;
          a.copy(other.position).sub(o).applyQuaternion(q1.copy(s.mesh.quaternion).invert()).multiplyScalar(1 / size);
          if (s.k === "crossbow") off.set(0, 0.34, -0.047); else if (s.k === "shotgun") off.set(0, 0.25, -0.014); else if (h.mag) off.set(h.mag[2], h.mag[0], h.mag[1]); else off.set(0, 0, 0);
          if (t.parent !== s.mesh && t.parent?.parent) { const j = t.parent.parent, x1 = -j.rotation.x, y1 = a.y - j.position.y, z1 = a.z - j.position.z; a.y = y1 * cos(x1) - z1 * sin(x1) + j.position.y; a.z = y1 * sin(x1) + z1 * cos(x1) + j.position.z; }
          t.position.copy(a.sub(off));
        }
      }
      // ---------- what comes out of it ----------
      if (shown) { fx.flash(s.mesh, s.k, shown === "quiet"); shown = false; }
      for (const q of m.heard) { const part = s.mesh.userData.live.part; if (q === "brass") fx.brass(s.mesh, s.k); else if (q === "out") { if (s.k === "shotgun") fx.shells(s.mesh); else fx.drop(part.mag); } else play(q, 0.75); }
      m.heard.length = 0;
      fx.breath(s.mesh, smokes(m) && !specOf(s.look)?.quiet, dt);
    },
    warm(on) { fx.warm(on); air.warm(on); all.visible = true; for (const h of [right, work, other, under]) h.visible = on; for (const g of Object.values(ready)) g.visible = on || g === s.mesh; },
    clear() { fx.clear(); air.clear(); all.removeFromParent(); dispose(all); },
  };
}

