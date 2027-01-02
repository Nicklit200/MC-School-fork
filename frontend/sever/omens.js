// What stands on the ground before one of the six kinds does something, and what is left there afterwards: a ring that fills
// up, the line of a leap, a puddle that burns, a wave that runs outwards, a beam that somebody aims
// with. All of them in one draw call, and what flies through
// the air in a second one. When something is about to happen is told by kinds.js.
import * as T from "three";

const MOST = 40, BALLS = 110;
// BEAM: narrow where it comes from and wide where it goes to, own: how long it is in metres, fill: 1: it gets lost on its way, as a lamp does. SPOT: where it ends.
export const RING = 0, LINE = 1, PUDDLE = 2, WAVE = 3, BEAM = 4, SPOT = 5;
export function createOmens(scene) {
  const plane = new T.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), tint = new T.InstancedBufferAttribute(new Float32Array(MOST * 3), 3), state = new T.InstancedBufferAttribute(new Float32Array(MOST * 4), 4);
  const m4 = new T.Matrix4(), q = new T.Quaternion(), UP = new T.Vector3(0, 1, 0), at = new T.Vector3(), size = new T.Vector3(), color = new T.Color(), time = { value: 0 };
  for (const [name, a] of [["tint", tint], ["state", state]]) { a.setUsage(T.DynamicDrawUsage); plane.setAttribute(name, a); }
  // state: which shape, how full, how bright, and a number of its own, for a line its length in metres.
  const m = new T.InstancedMesh(plane, new T.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: { time },
    vertexShader: `attribute vec3 tint; attribute vec4 state; varying vec2 vAt; varying vec3 vTint; varying vec4 vState;
      void main() { vAt = position.xz; vTint = tint; vState = state; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.); }`,
    fragmentShader: `uniform float time; varying vec2 vAt; varying vec3 vTint; varying vec4 vState;
      float dots(vec2 p) { p = fract(p * vec2(.1031, .1127)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.y * 17.); }
      float soft(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(dots(i), dots(i + vec2(1, 0)), f.x), mix(dots(i + vec2(0, 1)), dots(i + 1.), f.x), f.y); }
      void main() {
        float a = 0., r = length(vAt), e = fwidth(r) * 1.2, fill = vState.y; vec3 c = vTint;
        if (vState.x < .5) {
          float rim = smoothstep(.93 - e, .93, r) * (1. - smoothstep(1. - e, 1., r)), disc = (1. - smoothstep(fill * .93 - e, fill * .93, r)) * (.2 + .34 * r / max(fill, .05));
          a = max(rim * .95, disc);
          c = mix(c, vec3(1.), rim * .1 + smoothstep(.88, 1., fill) * .3);
        } else if (vState.x < 1.5) {
          float u = vAt.y * .5 + .5, side = abs(vAt.x), w = fwidth(side) * 1.2, metres = u * vState.w;
          float rim = smoothstep(.84 - w, .84, side) * (1. - smoothstep(1. - w, 1., side)), ends = smoothstep(0., .03, u) * (1. - smoothstep(.97, 1., u));
          float arrow = smoothstep(.55, .62, fract(metres * 1.1 - side * .45 - time * 2.2)) * (1. - smoothstep(.78, .8, side)), body = 1. - smoothstep(fill, fill + .02, u);
          a = (max(rim * .95, arrow * .5) + body * .34 * (1. - rim)) * ends;
          c = mix(c, vec3(1.), arrow * .1 * body + rim * .05);
        } else if (vState.x < 2.5) {
          vec2 d = vAt / max(r, .001); float edge = .8 + .17 * soft(d * 2.3 + vState.w) + .03 * sin(time * 3. + vState.w), in1 = 1. - smoothstep(edge - .05, edge, r), foam = soft(vAt * 5. + vState.w + time * .5) * .6 + soft(vAt * 11. - time * .8) * .4;
          float bubble = smoothstep(.72, .8, foam), rim = smoothstep(edge - .17, edge - .04, r) * in1;
          a = in1 * (.5 + .3 * rim + .35 * bubble);
          c = mix(c * .42, mix(c, vec3(1.), .35), clamp(bubble + rim * .55, 0., 1.));
        } else if (vState.x > 4.5) {
          float glow = exp(-r * r * 4.2), core = exp(-r * r * 26.);
          a = (glow * .62 + core * .5) * (1. - smoothstep(.8, 1., r));
          c = mix(c, vec3(1.), core * .45);
        } else if (vState.x > 3.5) {
          float u = vAt.y * .5 + .5, metres = u * vState.w, broad = mix(.16, .86, u), side = abs(vAt.x) / broad, dust = .78 + .44 * soft(vec2(vAt.x * 3., metres * 2.3 - time * 1.3));
          float glow = exp(-side * side * 2.6), core = exp(-side * side * 42.);
          a = (glow * mix(.5, .4, u) * dust + core * mix(.62, .3, u) * (1. - fill * .6)) * smoothstep(0., .5, metres) * (1. - smoothstep(mix(.985, .35, fill), 1., u));
          c = mix(c, vec3(1.), core * .35);
        } else {
          float w = max(.02, (.16 - vState.w) * (1. - fill)); a = smoothstep(fill - w, fill, r) * (1. - smoothstep(fill, fill + e, r)) * (1. - smoothstep(.97, 1., r));
          c = mix(c, vec3(1.), .25);
        }
        gl_FragColor = vec4(c, a * vState.z);
        #include <colorspace_fragment>
      }`,
  }), MOST);
  m.frustumCulled = false;
  m.renderOrder = 1;
  m.count = 0;
  m.visible = false;
  // Drops that fly: they shine, whatever the light is.
  const balls = new T.InstancedMesh(new T.IcosahedronGeometry(0.5, 1), new T.MeshBasicMaterial({ toneMapped: false }), BALLS);
  balls.frustumCulled = false;
  balls.count = 0;
  balls.visible = false;
  balls.setColorAt(0, color.setHex(0xffffff));
  scene.add(m, balls);
  let n = 0, k = 0;
  return {
    begin(dt) { time.value += dt; n = k = 0; },
    // x, y, z: its middle. wide, long: half of what it measures across and along, turn: where a line points.
    put(shape, hex, x, y, z, wide, { fill = 0, light = 1, own = 0, long = wide, turn = 0 } = {}) {
      if (n >= MOST || light <= 0) return;
      m.setMatrixAt(n, m4.compose(at.set(x, y + 0.075 + n * 0.0006, z), q.setFromAxisAngle(UP, turn), size.set(wide, 1, long)));
      color.setHex(hex).toArray(tint.array, n * 3);
      state.setXYZW(n++, shape, fill, light, own);
    },
    ball(hex, x, y, z, s) { if (k >= BALLS) return; balls.setMatrixAt(k, m4.compose(at.set(x, y, z), q.identity(), size.setScalar(s))); balls.setColorAt(k++, color.setHex(hex)); },
    end() {
      m.count = n;
      m.visible = n > 0;
      if (n) m.instanceMatrix.needsUpdate = tint.needsUpdate = state.needsUpdate = true;
      balls.count = k;
      balls.visible = k > 0;
      if (k) balls.instanceMatrix.needsUpdate = balls.instanceColor.needsUpdate = true;
    },
    get drawn() { return n; }, BEAM, SPOT,
  };
}
