// How he goes down with his bicycle or his motorcycle: it tips over and slides, he rolls off, or he flies over the handlebar because something stood in his
// way. Straight into a tree, and its front wheel stops dead: he is flung past it, and does not move any more. Otherwise he fights with whoever is over him,
// strikes with his knife, gets on one knee beside it, lifts it up, runs along with it and swings himself into the saddle while it rolls already. When all of
// that happens is told by chase.js and roads.js, who uses it: behind.js.
import * as T from "three";
import { hold } from "./grasp.js";
import { HEAD, J, LOW0, LOW1, SHIN0, SHIN1, THIGH0, THIGH1, TORSO, UP0, UP1, follow } from "./joints.js";
import { sit } from "./mounts.js";

const P = Math.PI, { sin, cos, min, max, abs, exp, random } = Math, clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v), mix = (a, b, t) => a + (b - a) * t, ease = (t) => { const v = clamp(t); return v * v * (3 - 2 * v); };
const A = new T.Vector3(), B = new T.Vector3(), C = new T.Vector3(), X = new T.Vector3(1, 0, 0), Y = new T.Vector3(0, 1, 0), Z = new T.Vector3(0, 0, 1), Q = new T.Quaternion(), R = new T.Quaternion(), M = new T.Matrix4(), HALF = new T.Quaternion().setFromAxisAngle(Y, P);
// Seconds: until he has hit the ground, until he lies still, and until he rides again once he has been told to get up.
const LAND = 0.3, STILL = 0.95, UP = 0.95;
// all: the group of both of them, it goes where the rules say he is. m: what he rides, see mount(). r: his bones. lies: how far it leans when it lies there. knife: it lies in
// his right hand as long as somebody holds him.
export function createTumble({ all, m, r, moto, knife, bits, puffs, dirt }) {
  const man = { r }, LIES = moto ? 1.16 : 1.38, SEAT = m.seat[1] + 0.06, NOSE = moto ? 0.75 : 0.64;
  // at: where his hips are beside that place, in the world, turn: how he lies. it: the same for what he rides.
  const at = new T.Vector3(), turn = new T.Quaternion(), flat = new T.Quaternion(), it = new T.Vector3(), chest = new T.Vector3();
  let on = false, over = false, wall = null, s = 1, t = 0, up = 0, risen = 0, hips = 0.92, lean0 = 0, aside = 0, struck = 0, roll = 0, nose = 0, head = 0, v0 = 0, spin = 0, foe = null;
  // From where he is in the world to where he is in that group, which looks the other way.
  function place(g, p, q) { g.position.set(-p.x, p.y, -p.z); g.quaternion.copy(HALF).multiply(q); }
  function dust(n, x, z, hard) { for (let i = 0; i < n; i++) { puffs.add(all.position.x + x + (random() - 0.5) * 0.9, 0.1, all.position.z + z + (random() - 0.5) * 0.9, (random() - 0.5) * 3 * hard, 0.7 + random() * 1.3 * hard, (random() - 0.7) * 4 * hard, 0.45, 2.2, dirt, 0.5, 0.45 + random() * 0.35); if (i % 2) bits.add(all.position.x + x, 0.1, all.position.z + z, (random() - 0.5) * 5 * hard, 1.5 + random() * 3 * hard, (random() - 0.7) * 6 * hard, 0.05 + random() * 0.06, random() < 0.5 ? 0x5a4630 : 0x8a6a42, 0.9, 0.7); } }
  return {
    get on() { return on; }, get rises() { return up > 0; },
    // How far he is on the ground, for the camera, and how much of his own legs he stands on again.
    get lies() { return on ? ease(t / 0.45) * (1 - ease(up * 1.15)) : 0; },
    get chest() { return chest; },
    // So far ahead of that place is the middle of it all.
    get ahead() { return wall !== null ? 0.8 : over ? 1.25 : 0.55; },
    get beside() { return wall !== null ? (wall + aside) * 0.5 : 0; },
    // Whoever is over him right now: where his chest is, or nothing.
    set foe(p) { foe = p; },
    // side: to which side it falls, tip: somebody has pulled it over, otherwise he flies over the handlebar. lean: how far it leaned already, v: how fast he was, shift: so
    // far to the side he was of where the rules have put him. beyond: he has ridden straight into something, and so far to the side is the place where he gets past it.
    begin({ side, tip, lean, v, shift = 0, beyond = null }) {
      on = true; over = !tip; wall = beyond; s = side || 1; t = up = risen = struck = roll = nose = head = 0; hips = SEAT; lean0 = lean; aside = shift; v0 = v; spin = v; foe = null;
      // At the end he lies on his back across the way, his head to that side. Flung past something he lies along it, his head to where he came from.
      flat.setFromRotationMatrix(M.makeBasis(A.set(0, 0, s), B.set(s, 0, 0), Y));
      if (wall !== null) flat.premultiply(Q.setFromAxisAngle(Y, s * -0.95));
      r.fists?.(false, false);
    },
    stab() { struck = 1; },
    // Returns how fast its wheels still turn.
    move(run, dt, clock) {
      const was = t, rides = !run.off && run.state === "run", held = run.held || run.taken;
      t += dt;
      if (rides) up = min(1, up + dt / UP);
      if (up >= 1) { on = false; m.g.position.set(0, 0, 0); m.g.rotation.set(0, 0, 0); r.fists?.(true, true); return 0; }
      // ---------- what he rides ----------
      const hard = wall !== null, fell = ease(over ? (t - 0.34) / 0.42 : t / LAND), slid = 1 - exp(-t * 3.2), bounce = abs(sin(clamp((t - LAND) / 0.3) * P)) * 0.1 * (1 - ease((t - LAND) / 0.5)), lift = ease(up / 0.42), side = over ? -s : s;
      nose = over ? sin(clamp(t / (hard ? 0.52 : 0.4)) * P) * (hard ? 1.1 : 0.62) : 0;
      roll = mix(mix(lean0, side * LIES, fell) - side * bounce, 0, lift);
      if (hard) it.set(aside - s * 0.2 * fell, 0, mix(0.35, 0.95, ease(t / 0.1)) - (1 - cos(nose)) * NOSE); else if (over) it.set(s * -0.25 + aside * (1 - ease(t / 0.3)), 0, 0.55); else it.set(-s * 0.55 * slid, 0, -1.75 * slid);
      it.multiplyScalar(1 - lift); it.y = 0.12 * fell * (1 - lift) + (hard ? sin(nose) * NOSE : nose * 0.25);
      head = (over ? s * 0.25 : s * -0.7) * ease(t / 0.8) * (1 - lift);
      place(m.g, it, Q.setFromAxisAngle(Y, P + head).multiply(R.setFromAxisAngle(X, nose)).multiply(R.setFromAxisAngle(Z, roll)));
      spin *= exp(-dt * (rides ? 0 : 1.1));
      // ---------- he himself ----------
      // Nobody is over him, and he has come to rest: he gets on one knee beside it.
      const calm = !held && !foe && run.state === "run" && t > STILL;
      risen = clamp(risen + (calm ? dt / (rides ? 0.24 : 0.45) : -dt / 0.12));
      const e = ease(risen), down = ease(t / LAND), go = ease(up / 0.3), jump = ease((up - 0.56) / 0.44);
      if (up < 0.56 || !rides) {
        // Where he comes down, and how often he turns over. Later he is beside it, and then he runs along with it.
        const x1 = hard ? wall : s * 0.35, z1 = hard ? -1.5 - 0.4 * (1 - exp(-max(0, t - 0.55) * 5)) : over ? -1.35 : 0.1, u = clamp(t / (over ? 0.55 : LAND)), arc = over ? sin(min(1, u * 0.86 + 0.14) * P) * (hard ? 0.8 : 0.95) : 0;
        if (over) at.set(mix(aside, x1, hard ? 1 - (1 - u) ** 2 : u), mix(SEAT, 0.2, u * u) + arc, mix(0.3, z1, u)); else at.set(mix(sin(lean0) * SEAT, s * 0.86, u) + (x1 - s * 0.86) * ease((t - LAND) / 0.6), mix(cos(lean0) * SEAT, 0.2, u * u) + 0.13 * abs(sin(clamp((t - LAND) / 0.55) * P * 1.5)), mix(0.3, z1, u));
        if (over) turn.copy(Q.setFromAxisAngle(X, -1.5 * P * ease(t / 0.6))).multiply(HALF);
        else turn.setFromAxisAngle(X, -1.5 * P * ease((t - 0.2) / 0.62)).multiply(Q.setFromAxisAngle(Z, -mix(lean0, s * P / 2, down))).multiply(HALF);
        turn.slerp(flat, ease((t - (over ? 0.5 : 0.72)) / 0.25));
        // On one knee beside it, turned to it, and then upright.
        const kx = over ? -s * 0.1 : s * 0.42, kz = over ? -0.45 : -1.3;
        at.lerp(A.set(mix(kx, s * 0.5, go), mix(0.5, 0.92, go), mix(kz, 0.1, go)), e);
        turn.slerp(Q.setFromAxisAngle(Y, P + s * mix(over ? 2.3 : 0.75, 0.25, go)).multiply(R.setFromAxisAngle(X, mix(0.35, 0.3, go))), e);
        hips = mix(hips, 0.92, min(1, dt * 12));
        limbs(run, dt, clock, e, go, held, run.state === "lost" && !held);
      } else {
        // One leg over it: from here on he sits.
        at.set(mix(s * 0.5, 0, jump), mix(0.92, SEAT, jump) + sin(jump * P) * 0.16, mix(0.1, -m.seat[2], jump));
        turn.setFromAxisAngle(Y, P + s * 0.25 * (1 - jump)).multiply(Q.setFromAxisAngle(X, 0.3 * (1 - jump)));
        hips = mix(0.92, SEAT, jump); r.hips.position.y = hips;
        sit(r, m, max(0.15, jump), 0, { hurry: 0.8, over: sin(jump * P) * 0.9 });
      }
      r.hips.position.y = hips; r.hips.position.z = 0;
      B.set(0, hips, 0).applyQuaternion(turn);
      A.copy(at).sub(B);
      place(r.g, A, turn);
      // Dust where they hit the ground, and sparks from iron that slides.
      if (was < LAND && t >= LAND) dust(moto ? 12 : 8, over ? 0 : s * 0.5, over ? 0.3 : 0, 1);
      if (over && was < 0.55 && t >= 0.55) dust(hard ? 12 : 7, hard ? wall : s * 0.3, -1.3, hard ? 1 : 0.8);
      if (!over && t > 0.12 && t < 0.75 && random() < dt * 60) { puffs.add(all.position.x + it.x, 0.1, all.position.z + it.z + 0.4, (random() - 0.5) * 2, 0.6, 1 + random(), 0.5, 2.4, dirt, 0.6, 0.6); for (let i = 0; i < 2; i++) bits.add(all.position.x + it.x + s * 0.35, 0.06, all.position.z + it.z + random() * 0.6, s * random() * 2, 1 + random() * 2.2, -v0 * 0.3 * random(), 0.03, random() < 0.5 ? 0xffd27a : 0xff8a2a, 0.4, 2.6); }
      all.updateMatrixWorld(true);
      chest.set(0, 0.3, 0.06).applyMatrix4(r.torso.matrixWorld);
      foe = null;
      return rides ? run.feel.speed * run.pace : spin;
    },
  };
  // e: how far he is on one knee, go: how far he runs along with it already, limp: he will not get up again.
  function limbs(run, dt, clock, e, go, held, limp) {
    const w = clock * 11, kick = held ? 1 : 0, wild = t < STILL ? 1 - t / STILL : 0, k = min(1, dt * (t < 0.5 ? 9 : 14)), step = clock * 15;
    struck = max(0, struck - dt * 2.6);
    if (limp && t > 0.5) {
      J(TORSO, 0.04); J(HEAD, 0.1, 0.9 * s, 0.1); J(THIGH0, -0.3, 0, -0.3); J(SHIN0, 0.55); J(THIGH1, -0.06, 0, 0.22); J(SHIN1, 0.2); J(UP0, -0.1, 0, -1.25); J(LOW0, -0.5); J(UP1, -0.2, 0, 1.9); J(LOW1, -0.8);
    } else if (e < 0.5) {
      // He lies on his back, his knees drawn up. Whoever is over him gets his feet and both his arms.
      J(TORSO, 0.24 - 0.3 * wild, 0.25 * sin(w * 0.5) * kick, 0); J(HEAD, 0.5 - 0.2 * wild, 0.2 * sin(w * 0.4) * kick, 0);
      J(THIGH0, -0.85 - 0.5 * sin(w) * kick - sin(w * 0.9) * wild, 0, -0.2); J(SHIN0, 1.25 + 0.5 * sin(w + 1) * kick); J(THIGH1, -0.35 + 0.5 * sin(w) * kick + sin(w * 0.9) * wild, 0, 0.16); J(SHIN1, 0.7 + 0.5 * cos(w) * kick);
      J(UP0, -0.5 - wild * 1.6, 0, -0.7 - 0.4 * wild); J(LOW0, -0.7); J(UP1, -0.5 - wild * 1.3, 0, 0.7 + 0.5 * wild); J(LOW1, -0.7);
    } else if (go < 0.5) {
      // One knee on the ground, one hand on what lies there. He looks around.
      J(TORSO, 0.5, 0, 0); J(HEAD, -0.35, 0.8 * sin(clock * 2.6), 0); J(THIGH0, -1.5, 0, -0.1); J(SHIN0, 1.5); J(THIGH1, 0.05, 0, 0.1); J(SHIN1, 1.5); J(UP0, -1, 0, -0.1); J(LOW0, -0.5); J(UP1, -1.1, 0, 0.1); J(LOW1, -0.35);
    } else {
      // He pushes it and runs.
      const q = sin(step), c = cos(step);
      J(TORSO, 0.35, 0, 0); J(HEAD, -0.3); J(THIGH0, -q * 0.95 - max(0, c) * 0.3); J(SHIN0, 0.2 + max(0, -c) * 1.4); J(THIGH1, q * 0.95 - max(0, -c) * 0.3); J(SHIN1, 0.2 + max(0, c) * 1.4); J(UP0, -1.1, 0, 0.2); J(LOW0, -0.4); J(UP1, -1.1, 0, -0.2); J(LOW1, -0.4);
    }
    follow(man, k);
    for (const a of r.arms) a.hand.rotation.set(a.hand.rotation.x * (1 - k), a.hand.rotation.y * (1 - k), a.hand.rotation.z * (1 - k));
    const armed = (run.held && run.knife > 0) || struck > 0;
    knife.visible = armed;
    if (!held && !struck) return;
    // His left hand at that throat. The right one holds the knife back, and when he strikes it goes in from the side.
    all.updateMatrixWorld(true);
    const blow = struck > 0 ? sin(min(1, (1 - struck) * 2.4) * P) : 0;
    if (foe) A.copy(foe); else A.set(0, 0.35, 0.6).applyMatrix4(r.torso.matrixWorld);
    hold(r.arms[1], B.copy(A).add(C.set(0, 0.06, 0.14)), Y, 0.9);
    if (armed) C.set(s * mix(0.62, 0.14, blow), mix(0.16, 0.02, blow), 0.22); else C.set(s * 0.12, 0, 0.1);
    hold(r.arms[0], B.copy(A).add(C), Y, 0.9);
  }
}
