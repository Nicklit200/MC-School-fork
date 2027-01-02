// The backpack he has lost, as he sees it on his way through the fog: a red point far ahead, a red column over it, and then it stands there beside the
// way. He comes past and takes it: a hand goes out to the strap, a swing, and it is on his back. Whoever rides leans out of the saddle for it and throws it
// on to what is behind him, see behind.js. Where it stands and when he has it is told by wayside.js, how it looks by flare.js. Drawn in the picture of fog.js.
import * as T from "three";
import { Batch } from "./batch.js";
import { STRAP, createFlare, drawFlare, drawPack } from "./flare.js";

const { sin, abs, min, max, exp, sign, PI } = Math, clamp = (v) => max(0, min(1, v)), ease = (t) => t * t * (3 - 2 * t), mix = (a, b, t) => a + (b - a) * t;
// Seconds: until his hand is at the strap, until it hangs on his back, until the hand is back where it was.
const REACH = 0.09, SWING = 0.56, BACK = 0.84;
// The way of his hand with the strap in it, from the ground over his shoulder, seen by his own eyes: x to the side he takes it from, and when.
const WAY = [[0.2, 0.5, -0.38, -1.12], [0.46, 0.56, 0.02, -1], [0.74, 0.72, 0.2, -0.56], [1, 0.8, 0.16, 0.14]];

// kind: which backpack, or null: a bundle, see drawPack(). soft fog: scene.fog, as it is right now. out: he himself, where he sees himself.
export function createFogpack({ scene, cam, at, kind = null, low = false, steady = false, out = null }) {
  const place = new T.Group(), side = sign(at.x) || 1, draw = (fn) => { const b = new Batch(); b.at(0, 0); fn(b); const g = b.mesh(); g.traverse((o) => { if (o.isMesh) { o.frustumCulled = false; o.castShadow = o.receiveShadow = false; } }); return g; };
  const pack = new T.Group(), stick = draw((b) => drawFlare(b)), flare = createFlare({ size: 1, high: 11, wind: [3.6 * side, 0.6], low });
  pack.add(draw((b) => drawPack(b, kind, true)));
  // It looks at whoever comes, a little to the middle. The flare stands behind it on the outer side, so it hides nothing.
  pack.rotation.set(-0.06, -side * 0.35, side * 0.05);
  stick.position.set(side * 0.52, 0, -0.16);
  flare.g.position.copy(stick.position);
  // Red light on it from the side.
  place.position.set(at.x, 0, -at.m);
  place.add(pack, stick, flare.g);
  scene.add(place);
  flare.air(scene.fog.color);
  let taken = null;
  // He sees himself: an arm goes down to it as he comes up, and from his hand it flies in an arc on to the rack and stays there.
  function aboard(run, dt, d) {
    const strap = STRAP[kind] || STRAP.pack, me = out.all.position, s = sign(at.x - run.x) || side;
    if (!taken) { const k = d > 0 && abs(at.x - run.x) < 1.9 ? ease(clamp(1 - d / 3.2)) : 0; if (k) { out.bow(s * k); out.reach(s, A.set(at.x, strap, -at.m), k); } return; }
    if (taken.home) return;
    // So far beside him it was when he had hold of it, and there it stays while he swings it.
    if (!taken.from) { pack.updateMatrixWorld(); taken.turn = pack.getWorldQuaternion(new T.Quaternion()); taken.from = pack.getWorldPosition(new T.Vector3()).sub(me); taken.s = s; pack.removeFromParent(); scene.add(pack); }
    const t = (taken.t += dt), u = ease(clamp(t / 0.5)), { from } = taken, v = 1 - u;
    out.spot("load", 0, B); out.m.g.getWorldQuaternion(R).multiply(Q.setFromEuler(E.set(-PI / 2, 0, 0)));
    // Out to his side and up over his shoulder.
    A.set(taken.s * 1.15, 1.7, 0.35).add(me);
    pack.position.copy(from).add(me).multiplyScalar(v * v).addScaledVector(A, 2 * u * v).addScaledVector(B, u * u);
    pack.quaternion.copy(taken.turn).slerp(R, u);
    out.bow(taken.s * (1 - ease(clamp(t / 0.3))));
    out.reach(taken.s, pack.localToWorld(A.set(0, strap, 0)), 1 - ease(clamp((t - 0.28) / 0.2)));
    if (t >= 0.5) { taken.home = true; out.m.g.attach(pack); }
  }
  const A = new T.Vector3(), B = new T.Vector3(), grip = new T.Vector3(), Q = new T.Quaternion(), E = new T.Euler(), R = new T.Quaternion();
  return {
    at, flare, get taken() { return taken; },
    // Which of his hands is at it right now, -1 or 1, or none.
    get reaches() { return taken && !out && taken.t < BACK ? taken.s : 0; },
    // He has it. From now on it is in his hand.
    take() {
      if (taken) return;
      if (out) return void (taken = { t: 0, s: side, from: null });
      cam.updateMatrixWorld();
      pack.updateMatrixWorld();
      const from = pack.getWorldPosition(A).clone(), turn = pack.getWorldQuaternion(Q).clone(), s = sign(from.x - cam.position.x) || side;
      cam.worldToLocal(from);
      turn.premultiply(R.setFromRotationMatrix(cam.matrixWorld).invert());
      pack.removeFromParent();
      cam.add(pack);
      pack.position.copy(from); pack.quaternion.copy(turn);
      taken = { t: 0, s, from, turn };
    },
    // Called at the end of every picture, when his eyes and his hands are where they belong. hands: { left, right }, busy: he has none free to be seen.
    move(run, dt, { left, right, busy = false }) {
      const d = at.m - run.m, thick = scene.fog.density;
      // Far behind him there is nothing to draw any more.
      place.visible = d > -9 && d < 120;
      if (place.visible) { const away = Math.hypot(max(0, d), at.x - run.x) * thick; flare.move(dt, { seen: exp(-((away * 0.34) ** 2)), glow: clamp(1.5 * exp(-((away * 0.26) ** 2))), far: max(0, d) }); }
      if (out) return aboard(run, dt, d);
      if (!taken) return;
      const t = (taken.t += dt), { s, from, turn } = taken, strap = STRAP[kind] || STRAP.pack;
      if (t > BACK) { if (pack.parent) pack.removeFromParent(); return; }
      // The swing: the hand goes along the points of WAY, and it hangs from it by the strap, a little behind it as long as it is going up.
      const u = clamp((t - REACH) / (SWING - REACH)), i = max(0, WAY.findIndex((w) => u <= w[0])), b = WAY[i], a = WAY[i - 1], k = ease(a ? (u - a[0]) / (b[0] - a[0]) : u / b[0]);
      grip.set(0, strap, -0.06).applyQuaternion(turn).add(from);
      if (t >= REACH) grip.set(mix(a ? a[1] * s : grip.x, b[1] * s, k), mix(a ? a[2] : grip.y, b[2], k), mix(a ? a[3] : grip.z, b[3], k));
      pack.quaternion.copy(turn).slerp(R.setFromEuler(E.set(-0.75, s * 0.9, s * 0.35)), ease(u));
      pack.position.copy(grip).sub(B.set(0, strap, -0.06).applyQuaternion(pack.quaternion));
      pack.visible = u < 0.98;
      // He bends down for it and comes up again with a jerk.
      const bend = t < REACH ? ease(t / REACH) : 1 - ease(clamp((t - REACH) / 0.2)), heave = sin(clamp((t - REACH) / 0.34) * PI), calm = steady ? 0.35 : 1;
      cam.rotation.x -= bend * 0.1 * calm; cam.rotation.z -= s * (bend * 0.07 - heave * 0.045) * calm; cam.position.y -= bend * 0.14 * calm;
      if (busy) return;
      // The hand of that side holds it by the strap, and is back in its place a moment later.
      const hand = s < 0 ? left : right, hold = t < REACH ? ease(t / REACH) : t < SWING * 0.8 ? 1 : 1 - ease(clamp((t - SWING * 0.8) / (BACK - SWING * 0.8)));
      hand.visible = true;
      hand.position.lerp(A.set(grip.x, grip.y + 0.03, min(grip.z, -0.4) + 0.05), hold);
      hand.rotation.set(mix(hand.rotation.x, 0.24, hold), mix(hand.rotation.y, s * 0.3, hold), mix(hand.rotation.z, s * 0.25, hold));
    },
    clear() { flare.clear(); },
  };
}
