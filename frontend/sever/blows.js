// How a blow announces itself: the enemy draws back, a red circle around it fills up, and when that is full it strikes.
import * as T from "three";

export const quick = (f) => f.kind === "runner" || !!f.spec.quick || !!f.spec.animal;
export const heavy = (f) => f.spec.size > 1.2;
// A blow takes so long, and lands after the first half of it.
const long = (f) => (quick(f) ? 0.6 : 0.95), HALF = 0.49;
// Seconds from the first sign to the blow: time enough to see it and to roll away, and the longer the heavier it is. The
// pause between two blows ("delay" in data.js) stays as it is, so the sign has to fit into it.
export const signOf = (f) => Math.min(heavy(f) ? 1 : quick(f) ? 0.6 : 0.7, f.spec.delay - long(f) * (1 - HALF) - 0.03);
// So much of that comes before the blow begins: on the last steps to him, and while it gets its breath back. That way
// nobody strikes later or less often than he would without a sign.
export const leadOf = (f) => signOf(f) - long(f) * HALF;
// And so much from its beginning until it lands: so long he throws himself forward.
export const windOf = (f) => long(f) * HALF;
// How far it is, from 0 to 1: the blow lands at one half.
export const stage = (f) => f.act || (f.alert && f.aim ? (0.5 * f.aim) / signOf(f) : 0);
export const tempo = (f) => (f.act < 0.5 ? 0.5 / signOf(f) : 1 / long(f));
// How far a blow reaches.
export const reach = (spec) => 1.5 * spec.size + 0.25;
// Is he at its side or behind its back? Both arms come down in front of it.
export const flank = (f, o) => Math.cos(Math.atan2(o.x - f.x, o.z - f.z) - f.dir) < 0.5;

const ease = (u) => { const v = Math.max(0, Math.min(1, u)); return v * v * (3 - 2 * v); };
// The posture, on top of the usual pose: up and back while it takes aim, then down with the whole weight. "act" is the
// stage of the blow.
export function threaten(r, act) {
  if (!act) { r.hips.position.z = 0; if (r.beast) r.hips.rotation.x = 0; return; }
  const up = ease(act / 0.2) * (1 - ease((act - 0.42) / 0.09)), hit = ease((act - 0.42) / 0.09) * (1 - ease((act - 0.6) / 0.4)), shiver = act < 0.42 ? Math.sin(act * 190) * 0.05 * up : 0;
  if (r.beast) {
    // A wolf crouches back and jumps.
    r.hips.position.z = -0.26 * up + 0.62 * hit;
    r.hips.position.y += -0.17 * up + 0.12 * hit;
    r.hips.rotation.x = 0.16 * up - 0.3 * hit;
    r.head.rotation.x = 0.1 - 0.5 * up;
    return;
  }
  const k = Math.max(up, hit);
  for (const [i, a] of r.arms.entries()) {
    const s = i ? 1 : -1;
    a.up.rotation.x += ((up > hit ? -2.95 + shiver : -0.75) - a.up.rotation.x) * k;
    a.up.rotation.z += (s * (up > hit ? 0.42 : 0.06) - a.up.rotation.z) * k;
    a.low.rotation.x += ((up > hit ? -0.35 : -0.2) - a.low.rotation.x) * k;
  }
  r.torso.rotation.x += -0.55 * up + 0.5 * hit;
  r.torso.rotation.y *= 1 - k;
  r.head.rotation.x = 0.25 * up - 0.2 * hit;
  r.hips.position.z = -0.1 * up + 0.24 * hit;
}

// The circles on the ground, all in one draw call. "state" holds how full a circle is, how bright, and 1 for a heavy
// blow: that one is drawn bolder.
const MOST = 24;
export function createSigns(scene) {
  const flat = new T.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), state = new T.InstancedBufferAttribute(new Float32Array(MOST * 3), 3), m4 = new T.Matrix4(), q = new T.Quaternion(), at = new T.Vector3(), size = new T.Vector3();
  state.setUsage(T.DynamicDrawUsage);
  flat.setAttribute("state", state);
  const m = new T.InstancedMesh(flat, new T.ShaderMaterial({
    transparent: true, depthWrite: false,
    vertexShader: `attribute vec3 state; varying vec2 vAt; varying vec3 vState;
      void main() { vAt = position.xz; vState = state; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.); }`,
    fragmentShader: `varying vec2 vAt; varying vec3 vState;
      void main() {
        float r = length(vAt), e = fwidth(r) * 1.2, fill = vState.x, edge = mix(.962, .925, vState.z);
        float rim = smoothstep(edge - e, edge, r) * (1. - smoothstep(1. - e, 1., r)), disc = (1. - smoothstep(fill * edge - e, fill * edge, r)) * (.16 + .3 * r / max(fill, .05));
        gl_FragColor = vec4(mix(vec3(1., .17, .07), vec3(1., .035, .02), max(fill, vState.z * .5)), max(rim * mix(.72, .95, vState.z), disc) * vState.y);
        #include <colorspace_fragment>
      }`,
  }), MOST);
  m.frustumCulled = false;
  m.renderOrder = 1;
  m.count = 0;
  m.visible = false;
  scene.add(m);
  return {
    // list: enemies with their height above the ground.
    show(list, high) {
      let n = 0;
      for (const f of list) {
        const a = f.at || !f.g.visible ? 0 : stage(f);
        if (!a || a > 0.64 || n >= MOST) continue;
        // After the blow the circle flares up and is gone.
        const fill = Math.min(1, a / 0.5), r = reach(f.spec);
        m.setMatrixAt(n, m4.compose(at.set(f.x, high(f) + 0.07, f.z), q, size.set(r, 1, r)));
        state.setXYZ(n++, fill, a < 0.5 ? Math.min(1, a / 0.09) : 1.5 * (1 - (a - 0.5) / 0.14), +heavy(f));
      }
      m.count = n;
      m.visible = n > 0;
      if (!n) return;
      m.instanceMatrix.needsUpdate = state.needsUpdate = true;
    },
  };
}
