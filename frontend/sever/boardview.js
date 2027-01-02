// Those who jump on to «Гром», as one sees them from behind: how they press themselves down beside the way, fly with both arms ahead, hang on its flank with
// their claws on the roof, the window or the lid of the boot while their legs drag behind, beat on glass and tin, and what flies when they are torn off.
// The rules: boarders.js, the car they hang on: outcar.js, mob.js lends the bodies.
import * as T from "three";
import { LEAP, SLOTS, WEIGHT } from "./boarders.js";
import { hold } from "./grasp.js";

const { sin, cos, min, max, abs, exp, atan2, random, PI: P } = Math, clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v), mix = (a, b, t) => a + (b - a) * t, ease = (t) => { t = clamp(t); return t * t * (3 - 2 * t); }, wob = (n) => (random() - 0.5) * 2 * n;
// Where the two claws are at each of the three places, seen from the middle of the car on the side of the driver: the one in front, the one behind.
const CLAWS = [[[0.8, 0.95, 0.6], [0.62, 1.29, 0.02]], [[0.62, 1.29, -0.36], [0.75, 1.03, -1.06]], [[0.74, 1, -1.5], [0.6, 0.98, -2.16]]];
// How far he lies over the tin there.
const OVER = [0.12, 0.16, 0.5];
const A = new T.Vector3(), B = new T.Vector3(), OUT = new T.Vector3(), Q = new T.Quaternion(), EU = new T.Euler(0, 0, 0, "YXZ");

// body: the car they hang on, with its springs. plume, pieces: what flies, splat: something red on the paint.
export function createBoardView({ body, plume, pieces, splat, soil }) {
  // Dust where his feet or the whole of him have been.
  const dust = (x, z, n, wide, hex = soil) => { for (let i = 0; i < n; i++) plume.add(x + wob(wide * 0.5), 0.2, z + wob(wide * 0.5), wob(1.6), 0.4 + random() * 0.8, wob(1.2), 0.2, 1.3, hex, 0.55, 0.6 + random() * 0.3); };
  // How he holds himself, k: how soon he does it. Trunk and head, one arm after the other, one leg after the other: the upper half, how far it is spread, the
  // lower half.
  let how = 1;
  const to = (o, x, z = 0, y = 0) => { const q = o.rotation; q.set(q.x + (x - q.x) * how, q.y + (y - q.y) * how, q.z + (z - q.z) * how); };
  const trunk = (r, k, hips, x, z, y, hx, hz, hy) => { how = k; r.hips.position.y += (hips - r.hips.position.y) * k; to(r.torso, x, z, y); to(r.head, hx, hz, hy); };
  const limb = (o, up, wide, low) => { to(o.up, up, wide); to(o.low, low); };
  return {
    // True when he holds himself as it is done here.
    put(b, run, dt) {
      const f = b.f, { r } = b, g = r.g, s = f.side, size = g.scale.y;
      if (!f.board || f.state === "down") return false;
      b.idle += dt;
      b.x = f.x;
      if (f.board === "sign") {
        // Down on his heels like a spring, his arms behind him, his face to the car that comes.
        const u = ease(f.t / 0.16), last = ease((f.t - LEAP.sign + 0.09) / 0.09), to = atan2(run.x - f.x, max(1, f.z - run.m + 3)), shiver = sin(b.idle * 60) * 0.02;
        b.yaw += atan2(sin(to - b.yaw), cos(to - b.yaw)) * min(1, dt * 14);
        trunk(r, min(1, dt * 22), 0.92 - 0.44 * u + 0.3 * last, 0.95 * u - last * 0.4 + shiver, 0, 0, -0.8 * u, 0, 0);
        limb(r.arms[0], 0.9 * u - last * 2.6, -0.3, -0.7); limb(r.arms[1], 0.9 * u - last * 2.6, 0.3, -0.7);
        limb(r.legs[0], -1.75 * u + last * 0.9, -0.22, 2.3 * u - last * 1.4); limb(r.legs[1], -1.55 * u + last * 0.9, 0.22, 2.2 * u - last * 1.4);
        g.position.set(f.x, 0, -f.z); g.rotation.set(0.06, b.yaw, 0);
        // His eyes flare up: that one sees from far away.
        g.updateMatrixWorld(true); r.head.getWorldPosition(A);
        plume.shine(A.x, A.y + 0.18 * size, A.z + 0.12, 0.3 + 0.16 * sin(f.t * 30), 0xff8a2a, 0.9 * u);
        return true;
      }
      if (f.board === "leap") {
        // In one bow to the flank, stretched out, claws first.
        const u = min(1, f.t / LEAP.air), to = atan2((run.x - f.x) || -s, mix(1.4, 0, u));
        b.yaw += atan2(sin(to - b.yaw), cos(to - b.yaw)) * min(1, dt * 16);
        trunk(r, min(1, dt * 24), 0.92, 0.25, 0, 0, -0.75, 0, 0);
        limb(r.arms[0], -2.75, -0.16, -0.1); limb(r.arms[1], -2.6, 0.16, -0.1); limb(r.legs[0], 0.35 + 0.5 * u, -0.1, 0.5); limb(r.legs[1], -0.35 + 0.9 * u, 0.1, 0.9);
        g.position.set(f.x, 0.34 * u + 1.15 * sin(P * min(1, u * 0.94)) * (1 - 0.3 * u), -f.z);
        g.rotation.set(mix(0.5, 0.95, sin(u * P)), b.yaw, 0);
        return true;
      }
      // ---------- he hangs there ----------
      // All of it on the side of the driver, and mirrored for the other one. hit: how he is thrown about when he has just got hold of it, sore: and when a bullet
      // has hit him.
      const t = f.t, side = -s, i = f.slot, n = f.n, w = b.idle, sore = b.sore > 0 ? (b.sore = max(0, b.sore - dt * 1.7)) : 0, hit = exp(-t * 4.5) * sin(t * 17) + sore * sore * sin((1 - sore) * 26) * 1.3, calm = 1 - exp(-t * 6), fast = min(1, run.pace), flap = sin(w * 7.3 + n) * 0.05 * fast, big = size;
      const wait = f.beat - t, since = WEIGHT.every - wait, up = ease(1 - wait / 0.34), blow = t > WEIGHT.first + 0.01 && since < 0.3 ? 1 - ease(since / 0.3) : 0;
      // His hips beside the sill, his feet on the road far behind him, his head over the edge of the roof.
      const roll = s * (0.5 + flap + 0.3 * hit + 0.12 * sin(w * 2.1 + n * 2)), pitch = OVER[i] + 0.06 * sin(w * 3.3 + n) + blow * 0.18 - up * 0.14, yaw = s * P * 0.5;
      const hip = A.set(side * (1.17 + 0.1 * abs(hit) + up * 0.05), 0.8 + 0.05 * sin(w * 5.1 + n) + hit * 0.12 - sore * 0.2, SLOTS[i] - 0.12 - 0.1 * hit);
      EU.set(pitch, yaw, roll);
      B.set(0, -0.92 * big, 0).applyEuler(EU).add(hip);
      body.localToWorld(g.position.copy(B));
      g.quaternion.setFromEuler(EU).premultiply(body.getWorldQuaternion(Q));
      b.yaw = yaw + P;
      // One foot drags over the ground and jumps, the other one looks for the sill, and sometimes it is the other way round.
      const drag = sin(w * 11 + n) * 0.22 * fast, step = sin(w * 2.7 + n * 1.7), a = ease(0.5 + sin(w * 0.9 + n) * 1.4);
      trunk(r, min(1, dt * 16), 0.92, 0.16 + blow * 0.2, s * 0.06, s * (0.1 + up * 0.35), -0.35 + 0.14 * sin(w * 6 + n) + blow * 0.3, 0.1 * sin(w * 2.3), -s * 0.35 + sin(w * 3.1 + n) * 0.25);
      limb(r.arms[0], -1.9, -0.2, -0.5); limb(r.arms[1], -1.9, 0.2, -0.5);
      for (let i = 0; i < 2; i++) { const k = i ? 1 - a : a; limb(r.legs[i], mix(0.3 + drag, -1.15 + 0.45 * step, k), i ? 0.1 : -0.1, mix(0.45 - drag, 1.6 - 0.5 * step, k)); }
      g.updateMatrixWorld(true);
      // front: the arm on the side of the bonnet. The other one is raised and comes down on whatever is there.
      const front = side > 0 ? 1 : 0, [c1, c2] = CLAWS[i], tight = min(1, calm + 0.35) * (1 - ease(sore * 2 - 0.9) * 0.9);
      OUT.set(0, -0.6, 1).applyQuaternion(Q);
      hold(r.arms[front], body.localToWorld(A.set(side * c1[0], c1[1], c1[2])), OUT, tight);
      const high = max(up, blow * 0.2);
      A.set(side * mix(c2[0], c2[0] + 0.16, high), c2[1] + 0.55 * up - 0.05 * blow, c2[2] - 0.12 * high);
      OUT.set(side, 0.5, -0.6).applyQuaternion(Q);
      hold(r.arms[1 - front], body.localToWorld(A), OUT, tight);
      return true;
    },
    // What flies there. f: whom it happens to.
    event(e, f) {
      const s = e.side || 1, b = f?.body;
      // One of his claws comes off, he slips, and gets hold of it again.
      if (e.t === "hit8") { if (b && f.board === "on") b.sore = 1; }
      else if (e.t === "leap8") dust(f.x, -f.z, 3, 0.5);
      else if (e.t === "missed8") { if (b) b.how = "miss"; dust(f.x, -f.z, 3, 0.7); }
      else if (e.t === "aboard") { body.localToWorld(A.set(-s * 0.95, 0.7, SLOTS[f.slot])); dust(A.x, A.z, 2, 0.4); for (let i = 0; i < 3; i++) pieces.add("wreck", A.x + s * 0.1, 0.7, A.z, s * (1 + random() * 2), 1.5 + random() * 2, -14 + wob(3), 0.9); }
      else if (e.t === "bang8") {
        const [x, y, z] = CLAWS[f.slot][1];
        body.localToWorld(A.set(-s * x, y, z));
        for (let i = 0; i < 3; i++) pieces.add(f.slot < 2 ? "glass" : "sparks", A.x, A.y, A.z, s * (0.5 + random() * 2), 1 + random() * 1.8, -16 + wob(4), 0.7);
      } else if (e.t === "torn8") {
        if (b) b.how = "torn";
        const wood = ["tree", "pole", "crates", "bale", "pallets", "stump"].includes(e.thing), x = f.x + s * 0.25, z = -f.z;
        for (let i = 0; i < 7; i++) pieces.add(wood ? (e.thing === "bale" ? "bale" : "crates") : i % 2 ? "sparks" : "wreck", x, 0.5 + random() * 0.9, z, -s * random() * 3 + wob(2), 1.5 + random() * 3.5, -3 - random() * 7, 1.1);
        dust(x, z, 4, 0.9, 0x8a7c6c);
        splat(-s * 0.86, 0.9, SLOTS[f.slot]);
      } else if (e.t === "shed8") {
        if (b) b.how = "shed";
        for (let i = 0; i < 7; i++) plume.add(f.x + wob(0.4), 0.5 + random() * 0.9, -f.z + wob(0.4), s * (2 + random() * 3), 1 + random() * 2, -14, 0.16, 1.4, i % 2 ? 0xffa030 : 0xff5a14, 0.7, 0.28, FIRE);
        for (let i = 0; i < 3; i++) plume.add(f.x, 0.9, -f.z, s * (1 + random() * 2), 1.4, -9, 0.25, 1.5, 0x3a3634, 0.5, 0.9);
      } else if (e.t === "knock8") dust(f.x, -f.z, 4, 0.8);
    },
  };
}
const FIRE = { glow: 1, drag: 2.4, lift: 1 };
