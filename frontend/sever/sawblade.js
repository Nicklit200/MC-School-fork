// The round blade of the saw, painted point by point on a flat disc: dark steel, brushed in rings, with hooked teeth, slots and a nut
// in the middle. As long as it is slow every tooth can be seen, fast they melt into a pale rim, and only the shine stands still. When
// it has stuck the steel keeps the colours of the heat. What happens with it: sawing.js.
import * as T from "three";

const TEETH = 26, { min, max, exp } = Math, TURN = Math.PI * 2;
const FRAG = `
  uniform float an, sweep, burn, scar, hot, lit, R; uniform vec3 sun, hue, sky; varying vec2 p; varying vec3 w; varying vec3 ex, ey, ez;
  const float TAU = 6.2831853, N = ${TEETH}.;
  float h1(float n) { return fract(sin(n * 127.1) * 43758.5453); }
  float n1(float x) { float i = floor(x), f = fract(x); f = f * f * (3. - 2. * f); return mix(h1(i), h1(i + 1.), f); }
  // One tooth from its upright face along its back down into the round gullet before the next one: how far the steel reaches.
  float tooth(float u) { return u < .56 ? mix(1., .5, pow(u / .56, .9)) : .5 * sqrt(max(0., 1. - pow((u - .56) / .44, 2.))); }
  void main() {
    float r = length(p) / R, th = atan(p.y, p.x), px = fwidth(r) * .8, steel = 0., slot = 0., streak = 0., heat = 0., tip = 0.;
    // What he sees of it while the shutter is open: the disc in eight places, one after the other.
    for (int i = 0; i < 8; i++) {
      float a = th - an + sweep * (float(i) / 7. - .5), e = 1. - .092 * (1. - tooth(fract((a + (r - 1.) * .5) * N / TAU))), s = (fract(a * 6. / TAU + .5) - .5) * TAU / 6. * r - (r - .7) * .1, d = abs(fract((a - scar) / TAU + .5) - .5) * TAU;
      steel += smoothstep(e + px, e - px, r); tip += smoothstep(e - .022, e - .004, r);
      slot += max(smoothstep(.006 + px, .006 - px * .3, abs(s)) * step(.7, r), smoothstep(.021 + px, .021 - px, length(vec2(s, r - .7))));
      streak += n1(a * 26.) * .6 + n1(a * 71. + 9.) * .4; heat += exp(-d * d * 2.2);
    }
    steel /= 8.; slot /= 8.; streak /= 8.; heat /= 8.; tip /= 8.;
    if (steel < .02) discard;
    vec3 v = normalize(cameraPosition - w), n = normalize(ez), t = normalize(-sin(th) * ex + cos(th) * ey), c;
    float rings = n1(r * 210.) * .6 + n1(r * 77.) * .4, fast = smoothstep(.1, .5, sweep * N / TAU);
    c = vec3(.052, .060, .068) * (.72 + .56 * rings);
    // Brushed in rings the light lies on it as two beams. What is not even in it turns with it.
    vec3 h = normalize(sun + v), h2 = normalize(normalize(vec3(-sun.x, .55, -sun.z)) * .8 + n * .5 + v); float d1 = dot(t, h), d2 = dot(t, h2);
    float b1 = pow(max(0., 1. - d1 * d1), 46.), b2 = pow(max(0., 1. - d2 * d2), 26.), un = mix(.35 + 1.3 * streak, 1., .35);
    vec3 shine = hue * b1 * .34 * lit * max(0., dot(n, sun)) * un * (.55 + .7 * rings) + sky * (b2 * .5 * un + .10) * (.5 + .8 * rings);
    // The colours steel takes when it gets hot: straw, brown, violet, blue.
    float z = burn * heat * smoothstep(.42, .97, r); vec3 temper = mix(vec3(1.), vec3(1.25, .8, .36), smoothstep(.0, .25, z)); temper = mix(temper, vec3(.62, .24, .2), smoothstep(.22, .5, z)); temper = mix(temper, vec3(.2, .27, .62), smoothstep(.48, .85, z));
    c *= mix(vec3(1.), temper * 1.5, min(1., z * 2.4)); shine *= mix(vec3(1.), temper, min(1., z * 1.6));
    // Resin near the teeth, bright ground edges, and the pale rim they melt into.
    c = mix(c, c * vec3(.9, .7, .5), smoothstep(.62, .84, r) * smoothstep(.93, .86, r) * .7);
    c += (hue * .05 * lit + sky * .16) * tip * mix(.55, 1., fast) * steel;
    c = mix(c + shine, vec3(.006), slot * .92);
    // The flange and its nut.
    vec2 m = vec2(cos(an) * p.x + sin(an) * p.y, cos(an) * p.y - sin(an) * p.x) / R; float x = max(abs(m.x) * .866 + abs(m.y) * .5, abs(m.y));
    if (r < .17) { float k = smoothstep(.17, .155, r); c = mix(c, vec3(.10, .108, .115) * (.7 + .5 * n1(r * 120.)) + shine * .8 + sky * .06, k); c *= 1. - .6 * smoothstep(.012, 0., abs(r - .165)); }
    if (x < .078) { float q = floor((atan(m.y, m.x) / TAU + .5) * 6. + .5); c = vec3(.16, .165, .17) * (.55 + .75 * h1(q + 3.)) + sky * .12; c *= 1. - .55 * smoothstep(.068, .078, x); if (r < .034) c = vec3(.05) + sky * .08 * smoothstep(.034, .0, r); }
    // Where it is held up it begins to glow.
    c += vec3(1., .34, .06) * hot * smoothstep(.86, 1., r) * exp(-pow((th - .32) * 2.6, 2.)) * 1.6;
    gl_FragColor = vec4(c, steel * mix(1., .82, fast * smoothstep(.9, .95, r)));
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`;
const VERT = `varying vec2 p; varying vec3 w; varying vec3 ex, ey, ez; void main() { p = position.xy; ex = modelMatrix[0].xyz; ey = modelMatrix[1].xyz; ez = modelMatrix[2].xyz; vec4 q = modelMatrix * vec4(position, 1.); w = q.xyz; gl_Position = projectionMatrix * viewMatrix * q; }`;
// Its paint is kept: mixed once, it is there the next time.
let steel = null;

// R: how large it is. lit: how much of the sun reaches it.
export function sawblade(k, R, lit = 1) {
  steel ??= new T.ShaderMaterial({ transparent: true, side: T.DoubleSide, vertexShader: VERT, fragmentShader: FRAG, uniforms: { an: { value: 0 }, sweep: { value: 0 }, burn: { value: 0 }, scar: { value: 0 }, hot: { value: 0 }, lit: { value: 1 }, R: { value: 1 }, sun: { value: new T.Vector3(0, 0.3, 1) }, hue: { value: new T.Color() }, sky: { value: new T.Color() } } });
  const u = steel.uniforms, mesh = new T.Mesh(new T.CircleGeometry(R * 1.01, 56), steel);
  mesh.castShadow = true;
  mesh.renderOrder = 1;
  Object.assign(u, {}); u.R.value = R; u.lit.value = lit; u.burn.value = u.hot.value = 0;
  let an = 1;
  return {
    mesh,
    // It has stuck: the place that was in the wood keeps the colours.
    stain() { u.burn.value = 1; u.scar.value = 0.32 - an; },
    get stained() { return u.burn.value; },
    // speed: radians in a second, hot: how much it is held up. It turns against the log, as it should.
    step(dt, speed, hot = 0) {
      an = (an - speed * dt) % TURN;
      u.an.value = an;
      // The eye keeps a picture for a moment, however fast they come.
      u.sweep.value = min(1.2, speed * max(dt, 1 / 60) * 0.9);
      u.burn.value *= exp(-dt * 0.07);
      u.hot.value += (hot - u.hot.value) * min(1, dt * 9);
      u.sun.value.copy(k.light.dir); u.hue.value.copy(k.light.sun.color).multiplyScalar(k.light.sun.intensity * 0.5); u.sky.value.copy(k.light.sky.color).multiplyScalar(k.light.sky.intensity * 0.16);
    },
    dispose() { mesh.geometry.dispose(); mesh.removeFromParent(); },
  };
}

// ---------- what flies from it ----------
// A jet of sawdust, painted on one sheet that stands at the teeth: threads that run outwards from there, thicker the better he pushes.
const JET = `uniform float t, much; uniform vec3 hue; varying vec2 a;
  float h(vec2 p) { return fract(sin(dot(p, vec2(12.98, 78.23))) * 43758.5453); }
  float n(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h(i), h(i + vec2(1., 0.)), f.x), mix(h(i + vec2(0., 1.)), h(i + vec2(1., 1.)), f.x), f.y); }
  void main() {
    float r = length(a), g = atan(a.y, a.x), u = (g - .16) / 1.18, side = smoothstep(0., .3, u) * smoothstep(1., .55, u);
    float run = r * 5. - t * 15., grains = pow(n(vec2(g * 34., run * 2.2)), 2.6) * 2.4 + pow(n(vec2(g * 78. + 7., run * 5.)), 5.) * 5.;
    float d = side * smoothstep(1., .25, r) * (.24 + grains * .8) * exp(-r * 1.7) * much, mist = side * smoothstep(1., 0., r) * n(vec2(g * 5., r * 3. - t * 4.)) * .22 * much;
    gl_FragColor = vec4(hue * (.7 + .5 * n(vec2(g * 50., run * 3.))), min(.92, d + mist));
    #include <colorspace_fragment>
  }`;
let jet = null;
export function plume(R) {
  jet ??= new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, toneMapped: false, vertexShader: "varying vec2 a; void main() { a = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }", fragmentShader: JET, uniforms: { t: { value: 0 }, much: { value: 0 }, hue: { value: new T.Color() } } });
  const g = new T.PlaneGeometry(R, R).translate(R / 2, R / 2, 0), m = new T.Mesh(g, jet);
  m.renderOrder = 7; m.frustumCulled = false; m.visible = false;
  jet.uniforms.much.value = 0;
  return { mesh: m, hue: jet.uniforms.hue.value, step(dt, much) { const u = jet.uniforms; u.t.value += dt; u.much.value += (much - u.much.value) * min(1, dt * 14); m.visible = u.much.value > 0.02; }, dispose() { g.dispose(); m.removeFromParent(); } };
}
// The light that stands in the dusty air, in sheets between the boards. at: where every sheet begins, from its foot to its head, way: where it goes.
let air = null;
export function sheets(at, way, hue) {
  air ??= new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending, fog: false, toneMapped: false, vertexShader: "attribute vec3 at; varying vec3 a, w; void main() { a = at; vec4 q = modelMatrix * vec4(position, 1.); w = q.xyz; gl_Position = projectionMatrix * viewMatrix * q; }", fragmentShader: "uniform vec3 hue; uniform float k, t; varying vec3 a, w; void main() { float s = smoothstep(0., .2, a.y) * smoothstep(1., .7, a.y), l = smoothstep(1., .55, a.x) * smoothstep(0., .2, a.x), n = .62 + .38 * sin(w.y * 9. + a.z * 7. + t * .5) * sin(w.x * 7. - t * .33 + a.z * 3.) * sin(w.z * 11. + t * .27), d = smoothstep(.45, 1.2, distance(w, cameraPosition)); gl_FragColor = vec4(hue * k * s * l * n * d * (.6 + .4 * sin(a.z * 5.)), 1.); }", uniforms: { hue: { value: new T.Color() }, k: { value: 0.07 }, t: { value: 0 } } });
  const n = at.length, g = new T.BufferGeometry(), p = [], a = [], idx = [];
  at.forEach(([foot, head], i) => { for (const [l, s] of [[0, 0], [0, 1], [1, 1], [1, 0]]) { const v = (s ? head : foot).clone().addScaledVector(way, l); p.push(v.x, v.y, v.z); a.push(l, s, i); } idx.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3); });
  g.setAttribute("position", new T.Float32BufferAttribute(p, 3)); g.setAttribute("at", new T.Float32BufferAttribute(a, 3)); g.setIndex(idx);
  const m = new T.Mesh(g, air);
  air.uniforms.hue.value.copy(hue).lerp(new T.Color(1, 0.86, 0.6), 0.5); m.renderOrder = 6; m.frustumCulled = false; void n;
  return { mesh: m, step(t) { air.uniforms.t.value = t; }, dispose() { g.dispose(); m.removeFromParent(); } };
}
