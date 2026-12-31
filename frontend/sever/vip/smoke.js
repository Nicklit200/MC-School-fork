// The smoke over the wood: a calm column from the chimney of the lodge, a thin veil that drifts low over the ground to where
// he comes in, so that he can follow it from there, and the little one on the map of the district.
import * as T from "three";

// So many puffs rise, so many veils drift. All of them are one mesh, and only the clock moves them.
const PUFFS = 15, VEILS = 16;
export function createSmoke(root, clock, { pot, to }) {
  const n = PUFFS + VEILS, g = new T.InstancedBufferGeometry(), lot = new Float32Array(n * 4), rnd = (i, k) => { const v = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453; return v - Math.floor(v); };
  // lot: when its life began, which way it leans, how it is turned, and 1 for a veil.
  for (let i = 0; i < n; i++) { const low = i >= PUFFS; lot.set([low ? (i - PUFFS) / VEILS + rnd(i, 1) * 0.03 : i / PUFFS, rnd(i, 2) * 2 - 1, rnd(i, 3) * 6.28, +low], i * 4); }
  g.setAttribute("position", new T.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
  g.setIndex([0, 1, 2, 0, 2, 3]);
  g.setAttribute("lot", new T.InstancedBufferAttribute(lot, 4));
  g.instanceCount = n;
  const m = new T.ShaderMaterial({
    transparent: true, depthWrite: false, side: T.DoubleSide, uniforms: { time: clock, pot: { value: new T.Vector3(...pot) }, to: { value: new T.Vector2(...to) }, thick: { value: 1 } },
    vertexShader: `uniform float time; uniform vec3 pot; uniform vec2 to; attribute vec4 lot; varying vec2 vAt; varying vec2 vUp; varying float vThick, vSeed, vLow;
      void main() {
        vAt = position.xy; vSeed = lot.z; vLow = lot.w;
        vec2 way = to - pot.xz, along = normalize(way), side = vec2(-along.y, along.x);
        if (lot.w < .5) {
          // Up it goes, bends in the wind and spreads to the side from which he comes.
          float u = fract(time / 11. + lot.x), h = 2.7 * (1. - exp(-4.2 * u)) + .5 * u, size = mix(.3, 1.9, pow(u, .8)), a = lot.z + u * lot.y * 1.4, c = cos(a), s = sin(a);
          vec2 drift = along * 10.5 * pow(u, 1.7) + side * (sin(time * .35 + u * 5.) * .22 + lot.y * .5) * u;
          vec4 v = viewMatrix * vec4(pot.x + drift.x, pot.y + h, pot.z + drift.y, 1.);
          vUp = mat2(c, s, -s, c) * position.xy;
          v.xy += vUp * size;
          vThick = smoothstep(0., .04, u) * (1. - smoothstep(.38, 1., u)) * .5;
          gl_Position = projectionMatrix * v;
        } else {
          // Flat over the ground, long in the direction of the wind.
          float u = fract(time / 95. + lot.x), far = u * length(way);
          vec2 at = pot.xz + along * (far + 1.) + side * (lot.y * (1.2 + u * 3.) + sin(far * .22 + lot.z) * 1.3) + (along * position.x * 4.6 + side * position.y * (1.5 + .5 * lot.y));
          vUp = position.yx;
          // Not before the door: there he has to see what he does.
          vThick = smoothstep(5., 10., far) * (1. - smoothstep(.88, 1., u)) * .34;
          gl_Position = projectionMatrix * viewMatrix * vec4(at.x, .55 + .5 * fract(lot.z * 3.) + .35 * sin(position.x * 1.5 + lot.z), at.y, 1.);
        }
      }`,
    fragmentShader: `uniform float time, thick; varying vec2 vAt; varying vec2 vUp; varying float vThick, vSeed, vLow;
      float dots(vec2 p) { p = fract(p * vec2(.1031, .1127)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.y * 17.); }
      float soft(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(dots(i), dots(i + vec2(1, 0)), f.x), mix(dots(i + vec2(0, 1)), dots(i + 1.), f.x), f.y); }
      void main() {
        vec2 p = vLow > .5 ? vAt * vec2(3.2, 1.5) + vec2(-time * .12, 0.) : vAt * 1.7;
        float n = soft(p + vSeed * 9.) * .65 + soft(p * 2.3 - vSeed * 5.) * .35, d = length(vAt) + (.5 - n) * .85;
        // Lit by the low sun from the upper left, grey below.
        vec3 tone = mix(vec3(.34, .36, .39), vec3(.78, .75, .7), clamp(.5 + vUp.y * .42 - vUp.x * .22 + (n - .5) * .5, 0., 1.));
        gl_FragColor = vec4(mix(tone, vec3(.66, .68, .68), vLow * .75), smoothstep(1., .3, d) * vThick * thick);
        if (gl_FragColor.a < .004) discard;
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new T.Mesh(g, m);
  mesh.frustumCulled = false;
  mesh.renderOrder = 4;
  root.add(mesh);
  let out = false;
  return {
    mesh,
    // Nobody feeds the stove any more.
    fade() { out = true; },
    move(dt) { if (out && mesh.visible) { m.uniforms.thick.value = Math.max(0, m.uniforms.thick.value - dt * 0.16); mesh.visible = m.uniforms.thick.value > 0; } },
    gone() { m.dispose(); g.dispose(); mesh.removeFromParent(); },
  };
}
// Over the pin of the wood, as long as somebody makes smoke there.
export const plume = '<em class="plume" aria-hidden="true"><b></b><b></b><b></b><b></b><b></b></em>';
