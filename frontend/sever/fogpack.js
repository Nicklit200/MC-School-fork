// The backpack he has lost, as he sees it on his way through the fog: a red point far ahead, a red column over it, and then it stands there beside the
// way. He comes past and takes it: a hand goes out to the strap, a swing, and it is on his back. Where it stands and when he has it is told by
// wayside.js, how it looks by flare.js. Drawn in the picture of fog.js.
import * as T from "three";
import { Batch } from "./batch.js";
import { STRAP, createFlare, drawFlare, drawPack } from "./flare.js";

const { sin, cos, abs, min, max, exp, PI } = Math, clamp = (v) => max(0, min(1, v)), ease = (t) => t * t * (3 - 2 * t), mix = (a, b, t) => a + (b - a) * t;
// Seconds: until his hand is at the strap, until it hangs on his back, until the hand is back where it was.
const REACH = 0.1, SWING = 0.52, BACK = 0.8;
// From the ground over his shoulder, seen by his own eyes: x to the side he takes it from.
const WAY = [[0.42, -0.42, -0.95], [0.5, -0.04, -0.72], [0.52, 0.3, -0.1], [0.46, 0.34, 0.42]];

// kind: which backpack, or null: a bundle, see drawPack(). soft fog: scene.fog, as it is right now.
export function createFogpack({ scene, cam, at, kind = null, low = false, steady = false }) {
  const place = new T.Group(), side = Math.sign(at.x) || 1, draw = (fn) => { const b = new Batch(); b.at(0, 0); fn(b); const g = b.mesh(); g.traverse((o) => { if (o.isMesh) { o.frustumCulled = false; o.castShadow = o.receiveShadow = false; } }); return g; };
  const pack = new T.Group(), stick = draw((b) => drawFlare(b)), flare = createFlare({ size: 1, high: 11, wind: [3.6 * side, 0.6], low });
  pack.add(draw((b) => drawPack(b, kind)));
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
  const A = new T.Vector3(), B = new T.Vector3(), Q = new T.Quaternion(), E = new T.Euler(), R = new T.Quaternion();
  return {
    at, flare, get taken() { return taken; },
    // He has it. From now on it is in his hand.
    take() {
      if (taken) return;
      cam.updateMatrixWorld();
      pack.updateMatrixWorld();
      const from = pack.getWorldPosition(A).clone(), turn = pack.getWorldQuaternion(Q).clone(), s = Math.sign(from.x - cam.position.x) || side;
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
      if (place.visible) { const away = Math.hypot(max(0, d), at.x - run.x) * thick; flare.move(dt, { seen: exp(-((away * 0.6) ** 2)), glow: clamp(1.15 * exp(-((away * 0.36) ** 2))), far: max(0, d) }); }
      if (!taken) return;
      const t = (taken.t += dt), { s, from, turn } = taken, strap = STRAP[kind] || STRAP.pack;
      if (t > BACK) { if (pack.parent) pack.removeFromParent(); return; }
      // The swing: along a curve through the points of WAY, and it turns with its back to his back.
      const u = clamp((t - REACH) / (SWING - REACH)), e = u * (WAY.length - 1), i = min(WAY.length - 2, Math.floor(e)), k = ease(e - i), a = i ? WAY[i] : null, b = WAY[i + 1];
      if (t < REACH) pack.position.copy(from);
      else pack.position.set(mix(a ? a[0] * s : from.x, b[0] * s, k), mix(a ? a[1] : from.y, b[1], k) - strap * 0.5 * clamp(u * 3), mix(a ? a[2] : from.z, b[2], k));
      pack.quaternion.copy(turn).slerp(R.setFromEuler(E.set(-0.5, s * 2.4, s * -0.7)), ease(u));
      pack.visible = u < 0.94;
      // He bends down for it and comes up again with a jerk.
      const bend = t < REACH ? ease(t / REACH) : 1 - ease(clamp((t - REACH) / 0.2)), heave = sin(clamp((t - REACH) / 0.34) * PI), calm = steady ? 0.35 : 1;
      cam.rotation.x -= bend * 0.1 * calm; cam.rotation.z -= s * (bend * 0.07 - heave * 0.045) * calm; cam.position.y -= bend * 0.14 * calm;
      if (busy) return;
      // The hand of that side holds it by the strap, and is back in its place a moment later.
      const hand = s < 0 ? left : right, hold = t < REACH ? ease(t / REACH) : t < SWING * 0.8 ? 1 : 1 - ease(clamp((t - SWING * 0.8) / (BACK - SWING * 0.8)));
      hand.visible = true;
      if (hand.userData.gun) hand.userData.gun.visible = hold < 0.1;
      B.set(0, strap, -0.06).applyQuaternion(pack.quaternion).add(pack.position);
      B.z = min(B.z, -0.34);
      hand.position.lerp(A.set(B.x - s * 0.02, max(-0.5, B.y + 0.03), B.z + 0.05), hold);
      hand.rotation.set(mix(hand.rotation.x, 0.5, hold), mix(hand.rotation.y, -s * 0.25, hold), mix(hand.rotation.z, s * 0.35, hold));
    },
    clear() { flare.clear(); },
  };
}
