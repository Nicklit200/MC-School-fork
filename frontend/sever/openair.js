// A wood or a mine through his own eyes, when he sits there and does something with his hands: the same sun, the same fog and the same weather as he sees them from above, see SKIES in wild.js. It stands in
// for daylight() of worksite.js, where the hours go by. mood: that light, at: [x, z] he sits there.
import * as T from "three";
import { dome } from "./stripview.js";
import { near } from "./weather.js";

// So far he sees. Nearer to the ground the fog begins sooner than from above.
export const FAR = 34;
const LOW = 12, LESS = 6, REACH = 5;

export function openair(scene, mood, [x, z]) {
  const sun = new T.DirectionalLight(mood.sun, mood.power), sky = new T.HemisphereLight(mood.sky, mood.earth, mood.fill), dir = new T.Vector3(...mood.dir).normalize(), round = dome(mood), state = { at: 1, turn: 0 };
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.bias = -0.0005; sun.shadow.normalBias = 0.012;
  Object.assign(sun.shadow.camera, { left: -REACH, right: REACH, top: REACH, bottom: -REACH, near: 1, far: 40 });
  sun.target.position.set(x, 0, z); sun.position.copy(sun.target.position).addScaledVector(dir, 20);
  scene.fog = new T.Fog(mood.fog, Math.max(1.5, mood.near - LOW), mood.far - LESS);
  round.material.uniforms.k.value = 1;
  const air = near(mood, x, z);
  scene.add(sun, sun.target, sky, round, air.g);
  sun.target.updateMatrixWorld();
  return {
    sun, sky, dir, state, set: () => state, size() {},
    step(t, dt, eye) { round.position.set(eye.x, 0, eye.z); },
    dispose() { round.geometry.dispose(); round.material.dispose(); round.removeFromParent(); air.dispose(); sun.shadow.map?.dispose(); sun.shadow.map = null; sun.dispose(); sky.dispose(); },
  };
}
