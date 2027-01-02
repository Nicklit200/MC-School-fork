// The red light of a laser: a thin line through the air from the gun to what he aims at, and the dot where it ends. In the yard, on the road and
// on everything he rides it is the same one. Where it leaves the gun: eyeOf() in gunextras.js. Nothing of it is there for a gun without one.
import * as T from "three";
import { eyeOf } from "./gunextras.js";

const { sin, max, min } = Math;
// As long as it shines the dead notice him from so many times as far, and on the road a shot with it is heard so many metres farther.
export const SEEN = 1.3, HEARD = 3;
let soft = null;
// A bright point in a glow.
function glow() {
  if (soft) return soft;
  const c = document.createElement("canvas"), x = c.getContext("2d");
  c.width = c.height = 64;
  const g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  for (const [at, hue] of [[0, "rgba(255,255,255,1)"], [0.16, "rgba(255,190,180,1)"], [0.3, "rgba(255,70,50,.75)"], [0.6, "rgba(255,40,30,.2)"], [1, "rgba(255,30,20,0)"]]) g.addColorStop(at, hue);
  x.fillStyle = g;
  x.fillRect(0, 0, 64, 64);
  return (soft = new T.CanvasTexture(c));
}
// wide: how large the dot is, seen from near it has to be less. thick: how thick the line is, from high above it has to be more. clear: with his own
// eyes one sees the dot always, also on somebody who stretches out his arms before it.
// DEEP: so far before the middle of somebody the light falls on him.
const DEEP = 0.3;
export function createBeam(scene, { wide = 1, thick = wide, clear = false, order = 5 } = {}) {
  const more = { transparent: true, depthWrite: false, fog: false, toneMapped: false, blending: T.AdditiveBlending }, line = new T.Mesh(new T.BoxGeometry(0.016, 0.016, 1), new T.MeshBasicMaterial({ color: 0xff3a24, opacity: 0, ...more })), dot = new T.Sprite(new T.SpriteMaterial({ map: glow(), opacity: 0, depthTest: !clear, ...more }));
  const from = new T.Vector3(), to = new T.Vector3(), at = new T.Vector3(), way = new T.Vector3();
  let t = 0, k = 0, fresh = true;
  line.frustumCulled = false;
  line.renderOrder = order; dot.renderOrder = order + 1;
  line.visible = dot.visible = false;
  scene.add(line, dot);
  const show = () => { line.visible = dot.visible = k > 0.02; line.material.opacity = 0.5 * k; dot.material.opacity = k; };
  return {
    get on() { return k > 0.3; }, get from() { return from; }, get to() { return to; }, line, dot,
    // mesh: the gun as item() has drawn it, k0: which one. end: where the light falls, [x, y, z]. hits: on somebody, then it is the middle of him, and
    // not only on a wall.
    shine(mesh, k0, [x, y, z], dt, hits = true) {
      const [along, down, across] = eyeOf(k0);
      t += dt;
      k = min(1, k + dt * 9);
      mesh.updateWorldMatrix(true, false);
      mesh.localToWorld(from.set(across, along, down));
      // No hand is quite still, and from one to the other it goes quickly, but one sees it go.
      at.set(x + 0.035 * sin(t * 7.1), y + 0.03 * sin(t * 9.3 + 1), z + 0.03 * sin(t * 6.3 + 2));
      // One sees the dot on his chest, and not inside him.
      if (hits) at.addScaledVector(way.copy(from).sub(at).normalize(), min(DEEP, from.distanceTo(at) * 0.4));
      if (fresh) to.copy(at); else to.lerp(at, 1 - Math.exp(-dt * 22));
      fresh = false;
      line.position.copy(from).lerp(to, 0.5);
      line.scale.set(thick, thick, max(0.01, from.distanceTo(to)));
      line.lookAt(to);
      dot.position.copy(to);
      dot.scale.setScalar((hits ? 0.34 : 0.22) * wide * (1 + 0.12 * sin(t * 23)));
      show();
    },
    // Drawn once behind the curtain, so that the first time costs no picture.
    warm(on) { line.visible = dot.visible = on; },
    off(dt = 1) { if (!k) return; k = max(0, k - dt * 7); if (!k) fresh = true; show(); },
    dispose() { line.removeFromParent(); dot.removeFromParent(); line.geometry.dispose(); line.material.dispose(); dot.material.dispose(); },
  };
}
