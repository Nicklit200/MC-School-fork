// Those who are after him on the bicycle and on the motorcycle, as he sees them from behind and above: how they stand in the fog, turn round, come up,
// run along beside him, get hold of him and are dragged along, and how they are torn off. What happens is said by chase.js, here it only gets a body.
// He himself: behind.js, the road around it: fog.js, mob.js lends the bodies.
import * as T from "three";
import { U } from "./batch.js";
import { stance } from "./brood.js";
import { HOLD, LEAP, scraper } from "./chase.js";
import { hold } from "./grasp.js";
import { HEAD, J, LOW0, LOW1, SHIN0, SHIN1, THIGH0, THIGH1, TORSO, UP0, UP1, follow } from "./joints.js";
import { beast, infected } from "./models.js";

const P = Math.PI, { sin, cos, abs, min, max, sign, atan2, hypot, exp, random } = Math, clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v), mix = (a, b, t) => a + (b - a) * t, ease = (t) => { const v = clamp(t); return v * v * (3 - 2 * v); };
const A = new T.Vector3(), B = new T.Vector3(), C = new T.Vector3(), D = new T.Vector3(), OUT = new T.Vector3(), Q = new T.Quaternion(), M = new T.Matrix4(), EU = new T.Euler();

// ---------- what there is to see between two of them ----------
// Crows that sit on the way and fly up before his wheel, over his head and past his ears.
function createCrows(scene, n = 13) {
  const g = new T.BufferGeometry(), p = [], i = [];
  // A body like a small boat and two wings that are bent in the middle.
  for (const v of [[0, 0.02, -0.17], [0.045, 0.03, 0], [0, -0.03, 0.02], [-0.045, 0.03, 0], [0, 0.02, 0.2], [0.26, 0.1, 0.02], [0.24, 0.1, 0.12], [0.55, 0, 0.1], [-0.26, 0.1, 0.02], [-0.24, 0.1, 0.12], [-0.55, 0, 0.1]]) p.push(...v);
  i.push(0, 1, 2, 0, 2, 3, 4, 2, 1, 4, 3, 2, 0, 3, 1, 4, 1, 3, 1, 5, 6, 1, 6, 4, 5, 7, 6, 3, 9, 8, 3, 4, 9, 8, 9, 10);
  g.setAttribute("position", new T.Float32BufferAttribute(p, 3)); g.setIndex(i); g.computeVertexNormals();
  const m = new T.InstancedMesh(g, new T.MeshStandardMaterial({ color: 0x191b1e, roughness: 0.8, side: T.DoubleSide }), n), birds = Array.from({ length: n }, () => ({}));
  m.frustumCulled = false; m.visible = false;
  scene.add(m);
  let at = null, t = -1;
  return {
    // x and z of the world, and to which side they fly.
    sit(x, z, side) { at = { x, z, side }; t = -1; m.visible = true; birds.forEach((q) => Object.assign(q, { x: x + (random() - 0.5) * 4.4, z: z - random() * 7, v: -3 + random() * 7, out: side * (random() * 5 - 1.2), up: 1.9 + random() * 2.2, lag: random() * 0.5, a: random() * 6 })); },
    fly() { if (at && t < 0) { t = 0; return true; } return false; },
    get near() { return at; },
    move(dt, clock) {
      if (!at) return;
      if (t >= 0) t += dt;
      birds.forEach((q, k) => { const u = max(0, t - q.lag), on = u > 0, flap = on ? sin(clock * 21 + q.a) : -0.9, pick = on ? 0 : 0.35 * max(0, sin(clock * 2.3 + q.a * 3)); m.setMatrixAt(k, M.compose(A.set(q.x + q.out * u, 0.22 + q.up * u * (1 - 0.06 * u), q.z - q.v * u), Q.setFromEuler(EU.set(on ? 0.25 : pick, on ? atan2(-q.out, q.v || 0.1) : q.a, 0)), B.set(on ? 1.35 : 0.5, on ? flap * 1.5 : 1.1, 1.35))); });
      m.instanceMatrix.needsUpdate = true;
      if (t > 4.5) { at = null; m.visible = false; }
    },
    clear() { m.dispose(); },
  };
}

// ---------- wind ----------
// Thin streaks that fly past at the edges of the picture, the faster he is and the more of them are after him. In front of his eyes, so never in the middle.
function createWind(cam, n = 16) {
  const m = new T.InstancedMesh(new T.BoxGeometry(0.006, 0.006, 1), new T.MeshBasicMaterial({ color: 0xf3f6f2, transparent: true, opacity: 0, depthWrite: false, fog: false }), n), list = Array.from({ length: n }, (_, i) => ({ a: (i % 2 ? 0 : P) + (random() - 0.5) * 1.5, r: 1 + random() * 0.9, z: -random() * 9, v: 0.8 + random() * 0.6 }));
  m.frustumCulled = false; m.renderOrder = 5; m.visible = false;
  cam.add(m);
  return {
    move(dt, much, speed) {
      m.material.opacity = much * 0.34;
      m.visible = much > 0.03;
      if (!m.visible) return;
      list.forEach((q, i) => { q.z += speed * q.v * dt; if (q.z > 0) { q.z = -8 - random() * 3; q.a = (random() < 0.5 ? 0 : P) + (random() - 0.5) * 1.5; q.r = 1 + random() * 0.9; } m.setMatrixAt(i, M.compose(A.set(cos(q.a) * q.r * 1.5, sin(q.a) * q.r, q.z), Q.identity(), B.set(1, 1, 0.5 + speed * 0.07))); });
      m.instanceMatrix.needsUpdate = true;
    },
    clear() { m.dispose(); },
  };
}
// A sign over what he can lead them against while somebody is on that side.
function createSign(scene) {
  const c = document.createElement("canvas"), x = c.getContext("2d");
  c.width = c.height = 64;
  x.lineCap = x.lineJoin = "round";
  for (const [w, hex] of [[20, "#2a1602"], [11, "#ffcf4a"]]) { x.lineWidth = w; x.strokeStyle = hex; for (const y of [12, 32]) { x.beginPath(); x.moveTo(14, y); x.lineTo(32, y + 16); x.lineTo(50, y); x.stroke(); } }
  const t = new T.CanvasTexture(c), s = new T.Sprite(new T.SpriteMaterial({ map: t, transparent: true, depthWrite: false, depthTest: false, fog: false, toneMapped: false }));
  t.colorSpace = T.SRGBColorSpace;
  s.visible = false; s.renderOrder = 6;
  scene.add(s);
  return {
    // Over the next high thing on that side that he can still reach.
    move(run, side, now) {
      const o = side && scraper(run, side);
      s.visible = !!o;
      if (!o) return;
      const d = o.z - run.m, k = max(0.55, d * 0.05);
      s.position.set(o.x - sign(o.x) * 0.2, min(3, o.high) + k * (0.75 + 0.16 * sin(now * 9)), -o.z);
      s.scale.set(k, k, 1);
    },
    clear() { t.dispose(); s.material.dispose(); },
  };
}

// What flies when somebody is torn off there: two colours, how many pieces, how large, and how much longer than wide.
const PIECES = { tree: [0x55683a, 0x6a4a30, 30, 0.07, 3.5], bale: [0xe0c070, 0xb8944a, 34, 0.05, 5], crates: [0xb88c58, 0x7a5a38, 22, 0.06, 6], pallets: [0xb88c58, 0x7a5a38, 22, 0.06, 6], pole: [0x8a6a48, 0x5a4430, 18, 0.05, 6], rock: [0x9a9488, 0x6a645a, 20, 0.09, 1], drum: [0x9a5a34, 0x5a5550, 18, 0.06, 2], box: [0x8a8f92, 0xa86a40, 18, 0.06, 2] };

// ---------- all of it ----------
// out: he himself on what he rides, see behind.js.
export function createRide({ scene, cam, feel, out, mild = false, play = () => {} }) {
  const { bits, puffs } = out, stir = U.stir.value[0], crows = createCrows(scene, mild ? 8 : 13), wind = createWind(cam, mild ? 9 : 16), post = createSign(scene);
  // Who sticks to something high right now, and how near its front is.
  const flat = { f: null, z: 0 };
  let mob = null, watcher = null, wolves = null, rush = 0;
  // ---------- the bodies ----------
  const away = new T.Vector3();
  function put(b, run, dt, now) {
    const f = b.f, { r } = b, g = r.g, c = run.chase, dz = f.z - run.m, dx = run.x - f.x, did = f.do, n = f.n;
    // Whoever is dead falls as everybody does in the fog, only who was torn off at something has a picture of his own.
    // The one who was over him sinks down right there.
    if (f.state === "down" && b.upon) { const e = ease(b.sunk = min(1, b.sunk + dt * 3.2)); g.position.y = 0.1 * e; g.rotation.set(-0.5 * e, b.yaw, 1.45 * e * (f.side || 1)); J(TORSO, 0.3); J(HEAD, -0.3, 0, 0.3); J(UP0, -0.9, 0, -0.5); J(LOW0, -0.4); J(UP1, -0.9, 0, 0.5); J(LOW1, -0.4); follow(b, min(1, dt * 9)); return true; }
    if (f.state === "down" && did !== "smash") return false;
    b.idle += dt;
    // dx, dz: where he is beside the hero. A body that was somebody else before begins anew.
    if (b.who !== f) { b.who = f; b.dx = -dx; b.dz = -dz; b.dy = b.home = b.px = b.pz = 0; }
    // He lies there, and this one is over him.
    if (did === "pin" || run.held?.id === f.id || run.taken === f.id) { over(b, run, dt, now); return true; }
    const v = hypot(f.vx, f.vz), t = f.t, [L, R] = r.arms, near = f.side;
    const tied = did === "reach" || did === "hang" || did === "ride";
    let yaw = b.yaw, turn = 8, k = min(1, dt * 14), x = f.x, y = 0, z = -f.z, pitch = 0, roll = 0;
    r.hips.position.y = 0.92;
    if (f.look === "leaper" && b.look === "leaper" && ["perch", "aim", "pounce", "sprawl", "stand"].includes(did)) {
      const u = did === "aim" ? min(1, t / LEAP.sign) : did === "pounce" ? min(1, t / LEAP.air) : 0.5;
      b.yaw += clamp(atan2(sin(atan2(dx, max(0.5, dz)) - b.yaw), cos(atan2(dx, max(0.5, dz)) - b.yaw)), -dt * 9, dt * 9);
      stance("leaper", r, { do: { aim: "coil", pounce: "leap", sprawl: "lie" }[did] || "", u, idle: b.idle, phase: b.phase, move: 0 });
      // Whoever will land on the motorcycle flies over it, on to the seat behind him.
      b.home += ((feel.engine && did === "pounce" && c.beside[f.side] === f ? 1 : 0) - b.home) * min(1, dt * 7);
      g.position.set(x, did === "pounce" ? mix(1.25, 1.9, b.home) * sin(P * min(1, u * mix(0.92, 0.74, b.home))) : 0, mix(z, 0.7 - run.m, b.home * u));
      g.rotation.set(did === "pounce" ? -0.25 : 0, b.yaw, 0);
      b.dx = -dx; b.dy = g.position.y; b.dz = g.position.z + run.m;
      return true;
    }
    if (did === "stand" || did === "halt") {
      // Nobody has woken them yet: heads and arms hang down, and they sway a little, each in his own time.
      const s1 = sin(b.idle * 0.9 + f.turn), s2 = sin(b.idle * 0.53 + f.turn * 2), q = f.slow ? 0.4 : 1;
      yaw = did === "halt" ? P : P + ((f.turn % 2) - 1) * (f.deaf ? 1.5 : 0.8);
      turn = 3;
      J(TORSO, 0.24 + s2 * 0.05, s2 * 0.14, s1 * 0.085); J(HEAD, 0.36 + s1 * 0.1 * q, s2 * 0.3, 0.12 + s1 * 0.1);
      J(UP0, -0.16 + s1 * 0.1, 0, -0.1); J(LOW0, -0.22); J(UP1, -0.1 - s1 * 0.1, 0, 0.1); J(LOW1, -0.34);
      J(THIGH0, -0.06, 0, -0.06); J(SHIN0, 0.12); J(THIGH1, 0.1, 0, 0.07); J(SHIN1, 0.16);
      k = min(1, dt * 5);
    } else if (did === "turn") {
      // First the head comes round, then the rest of him, and he cries out with his head thrown back.
      const u = t / 0.45, a = atan2(dx, max(0.5, dz)), d = atan2(sin(a - b.yaw), cos(a - b.yaw)), cry = ease(clamp((u - 0.35) * 3));
      yaw = u < 0.25 ? b.yaw : a; turn = 11;
      J(TORSO, 0.16 - cry * 0.3, d * 0.3, 0); J(HEAD, 0.1 - cry * 0.55, clamp(d * 0.8, -1.25, 1.25), 0.12 * sin(now * 31) * cry);
      J(UP0, -0.3 - cry * 0.5, 0, -0.2 - cry * 0.75); J(LOW0, -0.7); J(UP1, -0.3 - cry * 0.6, 0, 0.2 + cry * 0.7); J(LOW1, -0.9);
      J(THIGH0, -0.3 * cry, 0, -0.1); J(SHIN0, 0.5 * cry); J(THIGH1, 0.25 * cry, 0, 0.1); J(SHIN1, 0.2);
      k = min(1, dt * 13);
    } else if (did === "snatch") {
      const a = atan2(dx, max(0.4, dz)), w = sin(b.idle * 9) * 0.1;
      yaw = a; turn = 7;
      J(TORSO, 0.42, 0, 0); J(HEAD, -0.3, 0, 0.15); J(UP0, -1.6 + w, 0, -0.06); J(LOW0, -0.16); J(UP1, -1.5 - w, 0, 0.06); J(LOW1, -0.12);
      J(THIGH0, -0.35, 0, -0.05); J(SHIN0, 0.4); J(THIGH1, 0.35, 0, 0.06); J(SHIN1, 0.3);
    } else if (did === "fly" || did === "smash") {
      tumbling(b, run, dt, did, t, now);
      return true;
    } else if (did === "spent") {
      // Hands on his knees, and he looks after him.
      const h = sin(b.idle * 5.5) * 0.05;
      yaw = P; turn = 5; k = min(1, dt * 6);
      J(TORSO, 0.95 + h, 0, 0); J(HEAD, -0.55 - h, 0, 0); J(UP0, -0.95, 0, 0.1); J(LOW0, -0.1); J(UP1, -0.95, 0, -0.1); J(LOW1, -0.1);
      J(THIGH0, -0.5, 0, -0.1); J(SHIN0, 0.55); J(THIGH1, -0.45, 0, 0.1); J(SHIN1, 0.5);
      y = -0.05;
    } else {
      // ---------- they run ----------
      b.phase += dt * (5.5 + min(11.5, v * 0.8));
      const s = sin(b.phase), q = cos(b.phase), long = min(1.15, 0.5 + v * 0.05), style = n % 3, fast = clamp(v / 12), bodyLean = 0.3 + 0.28 * fast;
      yaw = v > 0.6 ? atan2(f.vx, -f.vz) : atan2(dx, dz);
      turn = 9;
      r.hips.position.y = 0.9 + abs(s) * 0.09;
      J(THIGH0, -s * long - max(0, q) * 0.3, 0, -0.05); J(SHIN0, 0.1 + max(0, -q) * 1.6);
      J(THIGH1, s * long - max(0, -q) * 0.3, 0, 0.05); J(SHIN1, 0.1 + max(0, q) * 1.6);
      const to = atan2(dx, dz), see = clamp(atan2(sin(to - b.yaw), cos(to - b.yaw)), -1.1, 1.1);
      J(TORSO, bodyLean, s * 0.26, s * 0.05); J(HEAD, -bodyLean * 0.75 + sin(b.phase * 2) * 0.05, see, 0.1 * sin(b.idle * 3 + n));
      // Each of them runs in his own way: with fists, with stretched out claws, or with arms that fly behind him.
      if (style === 0) { J(UP0, -0.45 + s * 1.1, 0, -0.2); J(LOW0, -1.35); J(UP1, -0.45 - s * 1.1, 0, 0.2); J(LOW1, -1.35); }
      else if (style === 1) { J(UP0, -1.75 + s * 0.28, 0, -0.14); J(LOW0, -0.3 - q * 0.2); J(UP1, -1.6 - s * 0.28, 0, 0.14); J(LOW1, -0.3 + q * 0.2); }
      else { J(UP0, 0.95 + s * 0.16, 0, -0.42); J(LOW0, -0.12 - abs(q) * 0.3); J(UP1, 0.95 - s * 0.16, 0, 0.42); J(LOW1, -0.12 - abs(q) * 0.3); }
      k = min(1, dt * 22);
      // He lies there, and this one stands over him and reaches down.
      if (run.off && v < 2.5 && hypot(dx, dz) < 2) { J(TORSO, 0.75, 0, 0.1 * sin(b.idle * 3)); J(HEAD, -0.4); J(UP0, -1.5 + sin(b.idle * 7) * 0.2, 0, -0.1); J(LOW0, -0.3); J(UP1, -1.4 - sin(b.idle * 7) * 0.2, 0, 0.1); J(LOW1, -0.3); J(THIGH0, -0.5, 0, -0.12); J(SHIN0, 0.6); J(THIGH1, 0.2, 0, 0.12); J(SHIN1, 0.5); r.hips.position.y = 0.84; }
      if (did === "stumble") { J(TORSO, 1.15, 0, s * 0.3); J(UP0, -2.2, 0, -0.3); J(UP1, -2, 0, 0.3); J(HEAD, -0.7); y = -0.12; }
      if (did === "reach") {
        // He runs beside him, turned to him with his trunk and his face, and both arms go out to him: nearer and nearer.
        const u = clamp(1 - f.rest / f.along), lay = ease(u * 2.2);
        z += 0.85 * lay; yaw = P + near * 0.34 * lay; roll = near * 0.1 * lay;
        J(TORSO, 0.24, near * 0.62 * lay, near * -0.1 * lay); J(HEAD, -0.2, near * (0.3 + 0.45 * lay), near * 0.12);
        J(UP0, -1.5, 0, -0.2); J(LOW0, -0.3); J(UP1, -1.4, 0, 0.2); J(LOW1, -0.3);
      } else if (did === "hang") {
        // Both claws in him, and his legs cannot keep up: a few steps, then they only drag behind.
        const w = ease(0.5 + 0.9 * sin(b.idle * 2.6 + n)), jerk = max(0, sin(b.idle * 6.3)) ** 3, low = min(1, t * 1.5) * (0.35 + 0.65 * abs(c.tilt)), big = f.look === "heavy" ? 1.3 : 1;
        out.spot("shoulder", near, A);
        pitch = 0.3 + 0.34 * low; yaw = P + near * (0.75 - 0.2 * low); roll = near * (-0.1 - 0.14 * low - 0.08 * jerk); turn = 12;
        r.hips.position.y = 0.9 - 0.16 * low;
        // Where his own shoulders are: beside and a little behind the one he holds on to, and never higher.
        const tall = (r.hips.position.y + 0.42) * big;
        EU.set(pitch, b.yaw, roll, "YXZ");
        B.set(0, tall, 0).applyEuler(EU);
        x = A.x + near * (0.42 * big + 0.06 * jerk) - B.x; y = max(-0.06, min(0.12, A.y - 0.1 - B.y)); z = A.z + 0.16 - B.z;
        J(TORSO, 0.12 + 0.12 * jerk, near * 0.16, near * 0.1); J(HEAD, -0.34 + sin(b.idle * 11) * 0.06, near * 0.3, near * 0.16 + sin(b.idle * 7) * 0.07);
        J(THIGH0, mix(-s * 0.9, 0.34 + s * 0.16, w), 0, -0.12); J(SHIN0, mix(0.3 + max(0, -q) * 1.3, 0.34 + q * 0.16, w)); J(THIGH1, mix(s * 0.9, 0.5 - s * 0.16, w), 0, 0.12); J(SHIN1, mix(0.3 + max(0, q) * 1.3, 0.3 - q * 0.16, w));
      } else if (did === "ride") {
        // On the seat behind him, both claws on his shoulders, his knees around him.
        out.spot("seat", 0, A);
        x = A.x; y = A.y - 0.62; z = A.z; yaw = P - out.yaw; turn = 20; pitch = 0.1; roll = sin(b.idle * 7) * 0.07 - out.lean;
        r.hips.position.y = 0.62;
        J(TORSO, 0.34, 0, 0); J(HEAD, -0.3 + abs(sin(b.idle * 8)) * 0.3, sin(b.idle * 4) * 0.3, 0);
        J(THIGH0, -1.5, 0, -0.55); J(SHIN0, 1.7); J(THIGH1, -1.5, 0, 0.55); J(SHIN1, 1.7);
      }
    }
    // He does not always lie where the rules have put him down: whoever comes for him comes to where he is. They stand around him, but nobody between him and
    // whoever looks on, and nobody in what he rides.
    let px = 0, pz = 0;
    if (run.off && !tied) {
      const e = clamp(1.25 - hypot(dx, dz) / 3.2);
      out.spot("chest", 0, D);
      px = (D.x - run.x) * e; pz = (D.z + run.m) * e;
      const rx = x + px - D.x, rz = z + pz - D.z;
      if (rz > -1.3 && abs(rx) < 1.35) { if (rz > -0.5) px += (sign(rx) || near) * 1.35 - rx; else pz -= rz + 1.3; }
      const q = out.bike(A), qx = x + px - q.x, qz = z + pz - q.z, far = hypot(qx, qz) || 1;
      if (far < 1.15) { px += qx * (1.15 / far - 1); pz += qz * (1.15 / far - 1); }
    }
    b.px += (px - b.px) * min(1, dt * 7); b.pz += (pz - b.pz) * min(1, dt * 7);
    if (!tied) { x += b.px; z += b.pz; }
    if (run.off && !tied && v <= 0.6) yaw = atan2(D.x - x, D.z - z);
    // Whoever is at him moves with him: from one hold to the next without a jump.
    if (tied) { const e = min(1, dt * 11); b.dx += (x - run.x - b.dx) * e; b.dy += (y - b.dy) * e; b.dz += (z + run.m - b.dz) * e; x = run.x + b.dx; y = b.dy; z = b.dz - run.m; }
    else { b.dx = x - run.x; b.dy = y; b.dz = z + run.m; }
    b.yaw += atan2(sin(yaw - b.yaw), cos(yaw - b.yaw)) * min(1, dt * turn);
    follow(b, k);
    b.x = f.x;
    g.position.set(x, y, z);
    g.rotation.set(pitch, b.yaw, roll);
    if (tied) {
      g.updateMatrixWorld(true);
      const shiver = 0.02 * sin(now * 31 + n), mine = near > 0 ? L : R, other = near > 0 ? R : L;
      if (did === "ride") for (const s of [-1, 1]) { out.spot("shoulder", s, A); hold(s > 0 ? R : L, A, away.set(s * 0.6, 0.6, 0), 0.8); }
      else {
        // One claw on his shoulder, the other one in his backpack or on what is behind his seat.
        const u = did === "hang" ? 0.85 : ease(1 - f.rest / f.along) * 0.75;
        out.spot("shoulder", near, A); A.y += shiver; hold(mine, A, away.set(near, 0.3, 0.2), u);
        out.spot(did === "hang" && n % 3 === 2 ? "rack" : "pack", near, A); A.y -= shiver; hold(other, A, away.set(near, -0.6, 0.4), u);
      }
    }
    return true;
  }
  // Over him who lies there: on his knees on the far side of him, his face to whoever looks on, bent down, both claws on his shoulders.
  function over(b, run, dt, now) {
    const { r } = b, g = r.g, e = ease((b.upon = min(1, (b.upon || 0) + dt * 4.5))), big = b.look === "heavy" ? 1.2 : 1, w = sin(now * 23) * 0.025;
    out.spot("chest", 0, D);
    g.position.set(mix(g.position.x, D.x, 0.2 + 0.8 * e), 0, mix(g.position.z, D.z - 0.62 * big, 0.2 + 0.8 * e));
    b.yaw += atan2(sin(-b.yaw), cos(-b.yaw)) * min(1, dt * 12);
    g.rotation.set(0, b.yaw, w);
    r.hips.position.y = mix(0.92, big > 1 ? 0.3 : 0.44, e);
    J(TORSO, 0.95 * e + w, 0, 0.06); J(HEAD, -0.75 * e + sin(now * 17) * 0.06, 0, 0.16 + w * 2);
    J(UP0, -1.5, 0, -0.2); J(LOW0, -0.3); J(UP1, -1.5, 0, 0.2); J(LOW1, -0.3);
    J(THIGH0, -1.5, 0, -0.3); J(SHIN0, 2.2); J(THIGH1, -0.9, 0, 0.3); J(SHIN1, 2.2);
    follow(b, 0.3 + 0.7 * e);
    g.updateMatrixWorld(true);
    out.foe = g.localToWorld(B.set(0, r.hips.position.y + 0.34, 0.3));
    for (const s of [-1, 1]) { out.spot("shoulder", s, A); A.y += 0.02 * sin(now * 31 + s); hold(near0(r.arms[0], r.arms[1], s), A, away.set(s, 0.6, 0), e * 0.9); }
  }
  // The arm on that side of the picture, whichever way he sits.
  const near0 = (L, R, s) => { L.up.getWorldPosition(C); const l = C.x; R.up.getWorldPosition(C); return l < C.x === s < 0 ? L : R; };
  // Thrown off: his face gives way, he turns over in the air and rolls away. Or something stood in his way.
  function tumbling(b, run, dt, did, t, now) {
    const f = b.f, { r } = b, g = r.g, s = f.flung, h = f.hard || 1, loose = exp(-t * 1.6), w = now * 17 + f.n;
    if (did === "smash") {
      // Flat against it with all four limbs, for a moment. Then he slides down.
      const fall = ease((t - 0.45) / 0.5);
      J(TORSO, -0.1); J(HEAD, 0.2, 1.1 * s, 0); J(UP0, -0.4, 0, -1.9 + fall * 1.2); J(LOW0, -0.2, 0, 0); J(UP1, -0.4, 0, 1.9 - fall * 1.2); J(LOW1, -0.2); J(THIGH0, 0, 0, -0.55); J(SHIN0, 0.1); J(THIGH1, 0, 0, 0.55); J(SHIN1, 0.1);
      b.yaw = P;
      follow(b, 0.7);
      g.position.set(f.x, 0.35 * (1 - fall) + 0.1, 0.35 - (flat.f === f ? flat.z : f.z) + fall * 0.5);
      g.rotation.set(0.06 - fall * 1.5, b.yaw, 0);
      return;
    }
    if (t < HOLD) {
      // The blow has just landed: his head flies back, the rest of him does not know it yet.
      const u = ease((t - 0.045) / 0.06);
      b.x0 ??= 0;
      J(TORSO, 0.2 - u * 0.5, s * (0.5 - u * 0.9), -s * 0.35 * u); J(HEAD, -0.2 - u * 0.6, s * (0.85 - u * 1.9), -s * 0.6 * u); J(UP0, -1.7, 0, -0.5 - u * 0.5); J(LOW0, -0.5); J(UP1, -1.7, 0, 0.5 + u * 0.5); J(LOW1, -0.5);
      J(THIGH0, -0.5, 0, -0.1); J(SHIN0, 0.9); J(THIGH1, 0.4, 0, 0.1); J(SHIN1, 0.5);
      follow(b, u > 0 ? 0.75 : 0.3);
      g.position.set(f.x + s * u * 0.08, u * 0.06, -f.z); g.rotation.set(-0.22 * u, b.yaw, -s * 0.2 * u);
      return;
    }
    t -= HOLD;
    { J(TORSO, sin(w * 0.5) * 0.4 * loose, 0, sin(w * 0.4) * 0.3 * loose); J(HEAD, sin(w * 0.6) * 0.5 * loose, sin(w * 0.37) * 0.6 * loose, 0); J(UP0, -1.4 + sin(w * 0.7) * 1.3 * loose, 0, -0.9); J(LOW0, -0.5); J(UP1, -1.4 + cos(w * 0.7) * 1.3 * loose, 0, 0.9); J(LOW1, -0.5); }
    J(THIGH0, sin(w * 0.55) * 1.1 * loose, 0, -0.25); J(SHIN0, 0.5 + 0.6 * loose); J(THIGH1, -sin(w * 0.55) * 1.1 * loose, 0, 0.25); J(SHIN1, 0.4 + 0.6 * loose);
    follow(b, 0.55);
    // He turns around his middle, not around his feet. It ends with him on his back.
    const turns = (h > 1.1 ? 2 : 1) * 2 * P + P / 2, a = -turns * (1 - exp(-t * 2.3)), up = 0.95 + (2.7 * h * t - 7.4 * t * t), high = max(0.17 + 0.3 * abs(cos(a)) * loose, up);
    b.yaw += s * 1.6 * loose * dt;
    EU.set(a, b.yaw, s * 0.5 * loose, "YXZ");
    A.set(0, -0.92, 0).applyEuler(EU);
    g.position.set(f.x + A.x, high + A.y, -f.z + A.z);
    g.rotation.copy(EU);
  }
  // In the fog everything gets pale, but they stay dark shapes in it for longer: whoever looks ahead sees in time that somebody stands there.
  const darker = new Map(), dark = (m) => {
    if (!darker.has(m)) {
      const q = m.clone(), old = m.onBeforeCompile, name = m.customProgramCacheKey?.() || "";
      q.onBeforeCompile = (sh, R) => { old?.call(m, sh, R); sh.fragmentShader = sh.fragmentShader.replace("#include <fog_fragment>", `{ float thick = 1. - exp(-fogDensity * fogDensity * vFogDepth * vFogDepth); gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor * mix(.3, 1., smoothstep(${(feel.appear * 0.72).toFixed(1)}, ${(feel.appear * 1.3).toFixed(1)}, vFogDepth)), thick); }`); };
      q.customProgramCacheKey = () => name + "dark" + feel.appear;
      darker.set(m, q);
    }
    return darker.get(m);
  };
  const own = {
    dark, near: -4.9,
    shown: (f, far0, far) => f.state !== "hidden" && far0 < far && far0 > -28,
    // Their eyes light up when they have noticed him.
    gleam: (f) => (f.state === "down" || f.state === "past" ? 0 : f.do === "stand" || f.do === "perch" ? 0 : f.do === "turn" ? clamp(f.t * 6) * 1.4 : 1.25),
    put,
  };

  return {
    own,
    // How many of each kind can be there at once: as many bodies are made.
    need(run) {
      const all = {}, far = feel.appear * 1.36 + 34;
      for (const f of run.foes) { const l = (all[f.look] ||= { z: [], n: 0 }); l.z.push(f.z); while (f.z - l.z[0] > far) l.z.shift(); l.n = max(l.n, l.z.length); }
      return Object.fromEntries(Object.entries(all).map(([k, l]) => [k, l.n]));
    },
    meet(run, m) { mob = m; },
    move(run, dt, now) {
      const c = run.chase, v = run.pace, hang = c.hang[-1] || c.hang[1];
      let n = 0;
      for (const f of run.near) if (["come", "chase", "reach", "hang", "ride"].includes(f.do) && f.state !== "down") n++;
      // When they come everything gets faster.
      rush += ((n || hang ? 1 : 0) - rush) * min(1, dt * 1.6);
      wind.move(dt, run.off ? 0 : clamp((0.25 + 0.55 * rush) * v - 0.1 + (run.trim?.boost > 0 ? 0.6 : 0)), feel.speed * v);
      const to = hang || [c.beside[-1], c.beside[1]].find((f) => f?.do === "reach" && f.t > 0.3);
      post.move(run, to ? to.side : 0, now);
      // Towards the end sparks come from whatever scrapes along the ground.
      if (hang && abs(c.tilt) > 0.68 && random() < dt * 70) { const s = sign(c.tilt); for (let i = 0; i < 2; i++) bits.add(run.x + s * (0.5 + random() * 0.2), 0.06, -run.m + 0.1 + random() * 0.4, s * (0.6 + random() * 1.6), 1.2 + random() * 2, -(3 + random() * 4) * v, 0.03, random() < 0.5 ? 0xffd27a : 0xff8a2a, 0.3 + random() * 0.25, 2.6); }
      stir.w = max(0, stir.w - dt * 1.6);
      sights(run, dt, now);
    },
    // ---------- what happens ----------
    // One has got hold of him: he is shaken.
    grip() { out.jerk(); },
    // Torn off at something high: needles, boards, rust or stone fly, and what has leaves shakes them.
    wreck(f, o) {
      const [a, b2, many, size, long] = PIECES[o.k] || PIECES.box, x = mix(f.x, o.x, 0.4), z = -min(f.z, o.z - o.d + 0.2);
      flat.f = f; flat.z = -z;
      out.jerk();
      for (let i = 0; i < many; i++) bits.add(x + (random() - 0.5) * 0.7, 0.5 + random() * 1.4, z, (random() - 0.5) * 6.5, 1.2 + random() * 4, 1.5 - random() * 9, size * (0.5 + random()), i % 2 ? a : b2, 1, i % 3 ? long : 1);
      for (let i = 0; i < 7; i++) puffs.add(x + (random() - 0.5) * 0.6, 0.4 + i * 0.22, z + 0.1, (random() - 0.5) * 3.4, 0.5 + random(), -3 - random() * 3, 0.5, 2.6, a, 0.8, 0.6);
      if (["wreck", "box", "drum", "tub"].includes(o.k)) for (let i = 0; i < 14; i++) bits.add(x, 0.8 + random() * 0.6, z, (random() - 0.5) * 6, 1 + random() * 3.4, -(3 + random() * 7), 0.035, random() < 0.5 ? 0xffe0a0 : 0xff9a3a, 0.45, 2.6);
      if (o.k === "tree") { stir.set(o.x, -o.z, 3.4, 1.6); }
    },
    clear() { stir.w = 0; crows.clear(); wind.clear(); post.clear(); for (const m of darker.values()) m.dispose(); if (watcher) scene.remove(watcher.r.g); },
  };

  // ---------- between two of them ----------
  function sights(run, dt, now) {
    for (const q of run.chase.sights) {
      const dz = q.at - run.m;
      if (q.done || dz > (q.k === "wolves" ? feel.speed * 2.5 : feel.appear * 1.1)) continue;
      if (!q.on) { q.on = true; if (q.k === "crows") crows.sit(run.x * 0.4, -q.at, q.side); else if (q.k === "watcher") watch(q); else pack(q); }
      if (q.k === "crows") { if (dz < feel.speed * 1.25 && crows.fly()) { q.done = true; play("caw", 1); } }
      else if (dz < -10) q.done = true;
    }
    crows.move(dt, now);
    if (watcher) {
      // He stands in the middle of the way and only looks. Whoever comes near finds nobody there: he goes backwards into the fog.
      const dz = watcher.z - run.m;
      if (dz < feel.speed * 1.6) { if (!watcher.v) play("breath", 0.5); watcher.v = min(feel.speed * 1.9, watcher.v + dt * 26); }
      watcher.z += watcher.v * dt;
      const { r } = watcher, h = sin(now * 1.1) * 0.05;
      r.g.position.set(watcher.x, 0, -watcher.z); r.g.rotation.set(0, atan2(run.x - watcher.x, max(1, dz)), h * 0.5);
      r.torso.rotation.set(0.08, 0, h); r.head.rotation.set(0.05, 0, 0.42); r.arms[0].up.rotation.set(-0.05, 0, -0.06); r.arms[1].up.rotation.set(-0.05, 0, 0.06); r.arms[0].low.rotation.x = r.arms[1].low.rotation.x = -0.1;
      r.g.visible = dz > 0 && dz < feel.appear * 1.36;
      if (watcher.v && dz > feel.appear * 1.36) { scene.remove(r.g); watcher = null; }
    }
    if (wolves) {
      wolves.t += dt;
      let gone = true;
      for (const w of wolves.list) {
        const u = max(0, wolves.t - w.lag), x = w.x + wolves.side * -1 * (w.v * u - 15), dz = w.z - run.m, s = sin(u * 15 + w.lag * 9), q = cos(u * 15 + w.lag * 9);
        w.r.g.visible = abs(x) < 15 && dz > -2;
        if (x * -wolves.side < 14) gone = false;
        w.r.g.position.set(x, abs(s) * 0.1, -w.z); w.r.g.rotation.set(s * 0.08, wolves.side * -P / 2, 0);
        w.r.legs.forEach((l, i) => { const a = i < 2 ? s : q; l.up.rotation.x = a * 0.95; l.low.rotation.x = -max(0, -a) * 0.9; });
        w.r.head.rotation.set(-0.1 + s * 0.06, wolves.side * 0.7, 0);
      }
      if (gone) { for (const w of wolves.list) scene.remove(w.r.g); wolves = null; }
    }
  }
  function watch(q) {
    // A woman in a long dress. She never does anything.
    const r = infected("screamer", 1);
    r.g.traverse((o) => { if (o.isMesh) { o.material = dark(o.material); o.castShadow = o.receiveShadow = false; o.frustumCulled = false; } });
    r.g.rotation.order = "YXZ";
    scene.add(r.g);
    watcher = { r, x: q.side * 1.1, z: q.at, v: 0 };
  }
  function pack(q) { play("wolf", 0.9, undefined, q.side * 0.7); const list = [0, 0.42, 0.8].map((lag, i) => { const r = beast("wolf"); r.g.traverse((o) => { if (o.isMesh) { o.castShadow = o.receiveShadow = false; } }); r.g.rotation.order = "YXZ"; scene.add(r.g); return { r, lag, x: 0, z: q.at - 2 + i * 1.5, v: 10.5 }; }); wolves = { side: q.side, t: 0, list }; }
}
