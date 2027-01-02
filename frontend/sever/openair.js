// A wood or a mine through his own eyes, when he sits there and does something with his hands: the same sun, the same fog and the same weather as he sees them from above, see SKIES in wild.js. It stands in
// for daylight() of worksite.js, where the hours go by. mood: that light, at: [x, z] he sits there.
import * as T from "three";
import { dome } from "./stripview.js";
import { near } from "./weather.js";

// So far he sees. Nearer to the ground the fog begins sooner than from above.
export const FAR = 34;
const LOW = 12, LESS = 6, REACH = 1.7;

export function openair(scene, mood, [x, z]) {
  const air = near(mood, x, z), sun = new T.DirectionalLight(mood.sun, air.sky.power), sky = new T.HemisphereLight(mood.sky, mood.earth, air.sky.fill), dir = new T.Vector3(...mood.dir).normalize(), round = dome(mood), state = { at: 1, turn: 0 };
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.bias = -0.0008; sun.shadow.normalBias = 0.008;
  Object.assign(sun.shadow.camera, { left: -REACH, right: REACH, top: REACH, bottom: -REACH, near: 0.4, far: 9 });
  sun.target.position.set(x, 0.3, z); sun.position.copy(sun.target.position).addScaledVector(dir, 4.5);
  scene.fog = new T.Fog(mood.fog, Math.max(1.5, mood.near - LOW), mood.far - LESS);
  round.material.uniforms.k.value = 1;
  scene.add(sun, sun.target, sky, round, air.g);
  sun.target.updateMatrixWorld();
  return {
    sun, sky, dir, state, set: () => state, size() {},
    step(t, dt, eye) { round.position.set(eye.x, 0, eye.z); air.step(t, dt); sun.intensity = air.sky.power; sky.intensity = air.sky.fill; },
    dispose() { round.geometry.dispose(); round.material.dispose(); round.removeFromParent(); air.dispose(); sun.shadow.map?.dispose(); sun.shadow.map = null; sun.dispose(); sky.dispose(); },
  };
}
