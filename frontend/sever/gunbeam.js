// The red light of a laser: one sharp line in the air, that is strongest where it leaves the gun and soon hardly there, and a small bright dot where it ends. In the
// yard, on the road and on everything he rides it is the same one. Where it leaves the gun: eyeOf() in gunextras.js. Nothing of it is there for a gun without one.
import * as T from "three";
import { eyeOf } from "./gunextras.js";

const { sin, max, min } = Math;
// As long as it shines the dead notice him from so many times as far, and on the road a shot with it is heard so many metres farther.
export const SEEN = 1.3, HEARD = 3;
// How strong the line is where it begins, how much of that is left after REACH metres, and how bright the dot is on somebody and on everything else. With REST and DOT at
// nothing it is a short line that goes out in the air.
const START = 0.95, REST = 0.3, REACH = 3.2, DOT = { him: 1, wall: 1 };
let soft = null;
// A white point with a narrow red glow around it.
function glow() {
  if (soft) return soft;
  const c = document.createElement("canvas"), x = c.getContext("2d");
  c.width = c.height = 64;
  const g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  for (const [at, hue] of [[0, "rgba(255,255,255,1)"], [0.2, "rgba(255,225,215,1)"], [0.3, "rgba(255,80,56,.95)"], [0.46, "rgba(255,36,26,.42)"], [0.72, "rgba(255,28,20,.1)"], [1, "rgba(255,24,16,0)"]]) g.addColorStop(at, hue);
  x.fillStyle = g;
  x.fillRect(0, 0, 64, 64);
  return (soft = new T.CanvasTexture(c));
}
// The line always looks at whoever looks at it, and it is never thinner than one point of the glass and never a ribbon: wide is how many points it has, near by it
// may be as thick as a wire. It covers what is behind it a little, so that one sees it in daylight, too, and shines on top of that.
const VERT = `
  uniform vec3 from, to; uniform vec2 glass; uniform float wide, real; varying float vSide, vFar;
  void main() {
    vec3 p = mix(from, to, position.x); vec4 a = projectionMatrix * viewMatrix * vec4(from, 1.), b = projectionMatrix * viewMatrix * vec4(to, 1.), c = projectionMatrix * viewMatrix * vec4(p, 1.);
    vec2 way = normalize((b.xy / max(b.w, .01) - a.xy / max(a.w, .01)) * glass + vec2(1e-5, 0.)); float w = max(wide, real * projectionMatrix[1][1] * glass.y / max(c.w, .01));
    c.xy += vec2(-way.y, way.x) * position.y * 3. * w / glass * c.w; vSide = position.y * 3.; vFar = distance(from, p); gl_Position = c;
  }`;
const FRAG = `
  uniform float power, reach, rest; varying float vSide, vFar;
  void main() {
    float core = smoothstep(1.05, .35, abs(vSide)), halo = exp(-vSide * vSide * .75) * .28, k = power * mix(1., rest, smoothstep(0., reach, vFar)), on = core + halo * (1. - core);
    gl_FragColor = vec4(mix(vec3(1., .05, .03), vec3(1., .42, .34), core * k * .7) * on * k, on * k * .62);
  }`;
// wide: how large the dot is, seen from near it has to be less. thick: how thick the line is, from high above it has to be more. clear: with his own
// eyes one sees the dot always, also on somebody who stretches out his arms before it.
// DEEP: so far before the middle of somebody the light falls on him.
const DEEP = 0.3;
export function createBeam(scene, { wide = 1, thick = wide, clear = false, order = 5 } = {}) {
  const sheet = new T.BufferGeometry(), uniforms = { from: { value: new T.Vector3() }, to: { value: new T.Vector3() }, glass: { value: new T.Vector2(1, 1) }, wide: { value: 1 }, real: { value: 0.0016 * thick }, power: { value: 0 }, reach: { value: REACH }, rest: { value: REST } };
  // Several pieces, so that it can grow weaker on its way.
  sheet.setAttribute("position", new T.Float32BufferAttribute(Array.from({ length: 9 }, (_, i) => [(i / 8) ** 2, -1, 0, (i / 8) ** 2, 1, 0]).flat(), 3));
  sheet.setIndex(Array.from({ length: 8 }, (_, i) => [i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2]).flat());
  const line = new T.Mesh(sheet, new T.ShaderMaterial({ uniforms, vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false, fog: false, toneMapped: false, side: T.DoubleSide, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor })), dot = new T.Sprite(new T.SpriteMaterial({ map: glow(), opacity: 0, depthTest: !clear, transparent: true, depthWrite: false, fog: false, toneMapped: false, blending: T.AdditiveBlending }));
  const { from, to } = { from: uniforms.from.value, to: uniforms.to.value }, at = new T.Vector3(), way = new T.Vector3();
  let t = 0, k = 0, on = 1, fresh = true;
  // How many points the glass has is known only when it is painted.
  line.onBeforeRender = (R) => { R.getDrawingBufferSize(uniforms.glass.value).multiplyScalar(0.5); uniforms.wide.value = 0.62 * Math.max(1, R.getPixelRatio()); };
  line.frustumCulled = false;
  line.renderOrder = order; dot.renderOrder = order + 1;
  line.visible = dot.visible = false;
  scene.add(line, dot);
  const show = () => { line.visible = k > 0.02; dot.visible = k * on > 0.02; uniforms.power.value = START * k; dot.material.opacity = k * on; };
  return {
    get on() { return k > 0.3; }, get from() { return from; }, get to() { return to; }, line, dot,
    // mesh: the gun as item() has drawn it, k0: which one. end: where the light falls, [x, y, z]. hits: on somebody, then it is the middle of him, and
    // not only on a wall.
    shine(mesh, k0, [x, y, z], dt, hits = true) {
      const [along, down, across] = eyeOf(k0);
      t += dt;
      k = min(1, k + dt * 9);
      on = hits ? DOT.him : DOT.wall;
      mesh.updateWorldMatrix(true, false);
      mesh.localToWorld(from.set(across, along, down));
      // No hand is quite still, and from one to the other it goes quickly, but one sees it go.
      at.set(x + 0.035 * sin(t * 7.1), y + 0.03 * sin(t * 9.3 + 1), z + 0.03 * sin(t * 6.3 + 2));
      // One sees the dot on his chest, and not inside him.
      if (hits) at.addScaledVector(way.copy(from).sub(at).normalize(), min(DEEP, from.distanceTo(at) * 0.4));
      if (fresh) to.copy(at); else to.lerp(at, 1 - Math.exp(-dt * 22));
      fresh = false;
      dot.position.copy(to);
      dot.scale.setScalar((hits ? 0.15 : 0.11) * wide * (1 + 0.1 * sin(t * 23)));
      show();
    },
    // Drawn once behind the curtain, so that the first time costs no picture.
    warm(now) { line.visible = dot.visible = now; },
    off(dt = 1) { if (!k) return; k = max(0, k - dt * 7); if (!k) fresh = true; show(); },
    dispose() { line.removeFromParent(); dot.removeFromParent(); line.geometry.dispose(); line.material.dispose(); dot.material.dispose(); },
  };
}
