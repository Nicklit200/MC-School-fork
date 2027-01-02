// What one sees of a blow besides himself: the thin light that follows a blade for a moment, in the colour of steel, and the jolt that goes through the
// picture when something heavy comes down. One small mesh for everybody who strikes, and nothing at all while nobody does.
import * as T from "three";

const { cos, exp, max, min, sin } = Math;
// So many can strike at once, so many places of a blade are remembered, and so long one sees them.
const MOST = 3, ROWS = 44, LIFE = 0.15;
export function createGleam(scene) {
  const places = new T.BufferAttribute(new Float32Array(MOST * ROWS * 2 * 3), 3), fades = new T.BufferAttribute(new Float32Array(MOST * ROWS * 2), 1), outer = new Float32Array(MOST * ROWS * 2).map((_, i) => i % 2), index = [], g = new T.BufferGeometry();
  for (let n = 0; n < MOST; n++) for (let i = 0; i < ROWS - 1; i++) { const a = (n * ROWS + i) * 2; index.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  places.setUsage(T.DynamicDrawUsage); fades.setUsage(T.DynamicDrawUsage);
  g.setAttribute("position", places); g.setAttribute("fade", fades); g.setAttribute("outer", new T.BufferAttribute(outer, 1)); g.setIndex(index);
  const stuff = new T.ShaderMaterial({
    transparent: true, depthWrite: false, side: T.DoubleSide, uniforms: { light: { value: 1 } },
    vertexShader: "attribute float fade, outer; varying vec2 vAt; void main() { vAt = vec2(fade, outer); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }",
    // Thin: bright along the way of the tip, and next to nothing of it further in.
    fragmentShader: "uniform float light; varying vec2 vAt; void main() { gl_FragColor = vec4(vec3(.84, .9, .94) * light, vAt.x * (vAt.y * vAt.y * .5 + smoothstep(.72, .98, vAt.y) * .42));\n#include <colorspace_fragment>\n}",
  }), mesh = new T.Mesh(g, stuff);
  mesh.frustumCulled = false; mesh.visible = false; mesh.renderOrder = 2;
  scene.add(mesh);
  // For everybody who strikes the last places of the root and of the tip of his blade, the newest one last, and how old they are.
  const all = Array.from({ length: MOST }, () => ({ who: null, n: 0, at: new Float32Array(ROWS * 6), age: new Float32Array(ROWS), on: false }));
  let clean = true;
  return {
    // who: whoever strikes, root, tip: where his blade is now. high: the ground he stands on.
    add(who, root, tip, high = 0) {
      const o = all.find((v) => v.who === who) || all.find((v) => !v.n) || all[0];
      if (o.who !== who || !o.on) { o.who = who; o.n = 0; }
      if (o.n === ROWS) { o.at.copyWithin(0, 6); o.age.copyWithin(0, 1); o.n--; }
      const i = o.n * 6;
      o.at[i] = root.x; o.at[i + 1] = root.y + high; o.at[i + 2] = root.z; o.at[i + 3] = tip.x; o.at[i + 4] = tip.y + high; o.at[i + 5] = tip.z;
      o.age[o.n++] = 0; o.on = o.now = true;
    },
    // b: what melee.js knows about his blow, with all the places since the last picture.
    follow(who, b, high) { for (let i = 0; i < b.many; i++) this.add(who, b.roots[i], b.tips[i], high); },
    // light: how bright it is where he stands, from 0 to 1.
    step(dt, light = 1) {
      let any = false;
      all.forEach((o, k) => {
        if (!o.now) o.on = false;
        o.now = false;
        for (let i = 0; i < o.n; i++) o.age[i] += dt;
        if (o.n && o.age[o.n - 1] > LIFE) { o.n = 0; o.who = null; }
        if (!o.n) { if (o.was) for (let i = 0; i < ROWS * 2; i++) fades.array[k * ROWS * 2 + i] = 0; o.was = false; return; }
        any = o.was = true;
        for (let i = 0; i < ROWS; i++) {
          // What is not there yet lies on the last place and is not seen.
          const j = min(i, o.n - 1), v = (k * ROWS + i) * 2, q = i < o.n && o.n > 1 ? max(0, 1 - o.age[j] / LIFE) ** 1.4 : 0;
          for (let e = 0; e < 6; e++) places.array[v * 3 + e] = o.at[j * 6 + e];
          // Bright where the blade has just been.
          fades.array[v] = fades.array[v + 1] = q;
        }
      });
      if (!any && clean) return;
      clean = !any; mesh.visible = any;
      places.needsUpdate = fades.needsUpdate = true;
      stuff.uniforms.light.value = 0.3 + 0.7 * light;
    },
  };
}

// The jolt: the picture goes down a little and comes back once, it does not tremble.
export function createJolt() {
  let t = 9, much = 0;
  return { hit(v) { t = 0; much = v; }, step(dt) { t += dt; }, get y() { return t > 0.45 ? 0 : -much * sin(t * 26) * exp(-t * 11); } };
}

// Something heavy has come down on the ground: dust all around, and a few crumbs fly. at: where, high: how high the ground is there. puff, burst: as in the game.
const DUST = 0xa89a80, CRUMBS = [0x6e5a44, 0x8a765a];
export function slam({ x, z }, high, puff, burst) {
  for (let i = 0; i < 5; i++) { const a = i * 1.26 + x; puff(x + sin(a) * 0.3, high + 0.08, z + cos(a) * 0.3, DUST, 0.8, 0.5, 0.2); }
  burst(x, 0.1, z, CRUMBS, 7, 0.9, 0.07);
}
