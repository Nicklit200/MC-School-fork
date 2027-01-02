// What he sees when one of them has got him: that face right before his own, both claws on his shoulders, and when nothing helps any more one of them
// comes straight for his eyes. Then the picture is cut off, see .taken in chase.css. No blood and no teeth: the hands are enough. fog.js and chaseview.js
// put the body before him, here it gets its hold on him, and his eyes are pulled along. runner.js says when.
import * as T from "three";

const P = Math.PI, { sin, cos, acos, abs, min, max } = Math, clamp = (v, a = 0, b = 1) => max(a, min(b, v)), mix = (a, b, t) => a + (b - a) * t;
// So long it takes from the first touch to the last picture.
export const CUT = 0.42;
const A = new T.Vector3(), B = new T.Vector3(), C = new T.Vector3(), D = new T.Vector3(), E = new T.Vector3(), OUT = new T.Vector3(), Q = new T.Quaternion(), M = new T.Matrix4(), N = new T.Matrix4();

// A hand that holds something: shoulder and elbow follow from where it is. at: in the world, out: to which side the elbow points, in the same.
export function hold(arm, at, out, k) {
  const { up, low, hand } = arm, body = up.parent, l1 = abs(low.position.y) || 0.27, l2 = (abs(hand.position.y) || 0.27) + 0.045;
  N.copy(body.matrixWorld).invert();
  A.copy(at).applyMatrix4(N).sub(up.position);
  const far = clamp(A.length(), 0.14, l1 + l2 - 0.004), a = acos(clamp((l1 * l1 + far * far - l2 * l2) / (2 * l1 * far), -1, 1)), e = P - acos(clamp((l1 * l1 + l2 * l2 - far * far) / (2 * l1 * l2), -1, 1));
  A.normalize();
  B.copy(out).transformDirection(N).addScaledVector(A, -B.dot(A)).normalize();
  // C: where the upper arm points, D: to which side the lower one bends.
  C.copy(A).multiplyScalar(cos(a)).addScaledVector(B, sin(a)).normalize();
  D.copy(A).addScaledVector(C, -A.dot(C)).normalize();
  C.negate();
  M.makeBasis(B.crossVectors(C, D).normalize(), C, D);
  up.quaternion.slerp(Q.setFromRotationMatrix(M), k);
  low.rotation.set(low.rotation.x + (-e - low.rotation.x) * k, 0, 0);
}

// cam: his eyes. steady: he wants no shaking picture.
export function createGrasp(cam, steady = false) {
  let on = false, dead = false, t = 0, pull = 0, side = 1, clock = 0, deep = 0, low = 0;
  return {
    get dead() { return dead; },
    // Somebody has hold of him right now.
    get busy() { return on; },
    // at: on which side of him that one came, end: he will not come free any more, grass: he had lain there and got his legs, so both of them are down there.
    seize(at, end, grass = false) { on = true; dead = end; t = end ? min(t, 0.1) : 0; side = at || 1; deep = grass ? 1.02 : 0; },
    // So much lower than usual are his eyes, and that face as well.
    get low() { return low; },
    // He has cut himself free, or is on his feet again.
    free() { on = dead = false; },
    // How hard they pull at him, from 0 to 1.
    move(dt, now) { clock = now; if (on) t += dt; else t = 0; low += ((on ? deep : 0) - low) * min(1, dt * (on ? 13 : 6)); if (low < 0.005) low = 0; pull += ((on ? 1 : 0) - pull) * min(1, dt * (on ? 24 : 9)); return pull < 0.01 ? (pull = 0) : pull; },
    // From 0 to 1: how far it is from the grip to the very end. Nearer and nearer comes that face.
    get near() { return dead ? clamp((t - 0.1) / (CUT - 0.1)) ** 1.5 : 0; },
    // Both claws of this body at his shoulders. Its bones have to know where they are in the world.
    take(r) {
      const u = clamp(t / 0.11), e = this.near, j = steady ? 0.2 : 1;
      cam.updateMatrixWorld(true);
      for (const arm of r.arms) {
        arm.up.getWorldPosition(E).applyMatrix4(D4.copy(cam.matrixWorld).invert());
        // Whichever of his arms is on that side, as he sees it.
        const s = E.x < 0 ? -1 : 1, face = s === side, k = face ? e : 0, w = sin(clock * 31 + s) * 0.008 * j;
        E.set(mix(s * 0.25, s * 0.035, k) + w, mix(-0.2, -0.045, k) + w * 0.6, mix(-0.4, -0.15, k));
        hold(arm, E.applyMatrix4(cam.matrixWorld), OUT.set(s * 0.7, face ? 0.2 : -1, 0).applyQuaternion(cam.quaternion), u);
      }
    },
  };
}
const D4 = new T.Matrix4();
