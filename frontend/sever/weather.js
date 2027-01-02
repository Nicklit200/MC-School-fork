// What is in the air of a wood: rain with its rings on the ground, snow, fog that lies between the trees, and the smoke of whatever
// burns there. Each of them is one mesh that only follows the clock, so none of it costs time while he plays. What the weather is
// is told by SKIES in wild.js.
import * as T from "three";
import { U } from "./batch.js";
import { desk, play } from "./sound.js";
import "./alarms.js";

const NOISE = `
  float dots(vec2 p) { p = fract(p * vec2(.1031, .1127)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.y * 17.); }
  float soft(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(dots(i), dots(i + vec2(1, 0)), f.x), mix(dots(i + vec2(0, 1)), dots(i + 1.), f.x), f.y); }`;
const END = "\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n";
// A seed for everything that has to look the same for as long as the page lives and not at all like its neighbour.
const rnd = (i, k) => { const v = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453; return v - Math.floor(v); };

// n little sheets in one mesh. lot: four numbers of its own for each of them.
function sheets(W, n, order, uniforms, vertexShader, fragmentShader, more = {}, lots = null) {
  const g = new T.InstancedBufferGeometry(), lot = new Float32Array(n * 4);
  for (let i = 0; i < n * 4; i++) lot[i] = lots ? lots(Math.floor(i / 4))[i % 4] : rnd(i, 1);
  g.setAttribute("position", new T.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
  g.setIndex([0, 1, 2, 0, 2, 3]);
  g.setAttribute("lot", new T.InstancedBufferAttribute(lot, 4));
  g.instanceCount = n;
  const m = new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, uniforms: { time: U.wind, hero: { value: U.focus.value[0] }, ...uniforms }, vertexShader: "uniform float time; uniform vec4 hero; attribute vec4 lot; varying vec2 vAt; varying vec4 vLot;" + vertexShader, fragmentShader: "uniform float time; varying vec2 vAt; varying vec4 vLot;" + NOISE + fragmentShader, ...more }), mesh = new T.Mesh(g, m);
  mesh.frustumCulled = false;
  mesh.renderOrder = order;
  W.root.add(mesh);
  W.junk.push({ material: m });
  return mesh;
}

// The box of air around the hero that rain and snow fill: what leaves it on one side comes in on the other. Through his own eyes it is a small one, and whatever falls in it is small as well: q is
// how small, and nothing hangs right before his eyes.
const BOX = (q) => "vec3 size = vec3(" + (q ? "8., 2.8, 8." : "30., 11., 26.") + "), at = lot.xyz * size; ", CLEAR = (q) => (q ? "if (v.z > -.5) v.xy += 99.;" : ""), f = (v) => v.toFixed(4);
function rain(W, much, q = 0, own = {}) {
  sheets(W, Math.round((q ? 420 : 820) * much), 5, own, `
    void main() {
      vAt = position.xy; vLot = lot;
      ${BOX(q)}
      at.y = mod(at.y - time * (15. + lot.w * 5.), size.y);
      at.x += (size.y - at.y) * .12;
      at.xz = hero.xz + mod(at.xz - hero.xz, size.xz) - size.xz * .5;
      vec4 v = viewMatrix * vec4(at, 1.), w = viewMatrix * vec4(at + vec3(-.05, .42 + lot.w * .2, 0.), 1.);
      vec2 along = normalize(w.xy - v.xy), aside = vec2(-along.y, along.x);
      v.xyz = mix(v.xyz, w.xyz, position.y * .5 + .5); v.xy += aside * position.x * ${f(q ? 0.0022 : 0.0085)}; ${CLEAR(q)}
      gl_Position = projectionMatrix * v;
    }`, `
    void main() { gl_FragColor = vec4(vec3(.62, .72, .82), .34 * (1. - abs(vAt.y)) * (1. - vAt.x * vAt.x)); ${END} }`);
  // Where a drop falls a small ring opens, each time somewhere else.
  sheets(W, Math.round(170 * much), 2, own, `
    float hash(float n) { return fract(sin(n) * 43758.5453); }
    void main() {
      float k = time * 1.7 + lot.w * 9., turn = floor(k), u = fract(k);
      vec2 at = (vec2(hash(turn * 1.7 + lot.x * 91.), hash(turn * 2.3 + lot.y * 57.)) - .5) * ${q ? "vec2(9.)" : "vec2(26., 22.)"} + hero.xz;
      vAt = position.xy; vLot = vec4(u);
      gl_Position = projectionMatrix * viewMatrix * vec4(at.x + position.x * (.05 + u * .17) * ${f(q ? 0.45 : 1)}, .035, at.y + position.y * (.05 + u * .17) * ${f(q ? 0.45 : 1)}, 1.);
    }`, `
    void main() { float d = length(vAt); gl_FragColor = vec4(vec3(.7, .8, .88), smoothstep(.62, .85, d) * smoothstep(1., .9, d) * (1. - vLot.x) * .5); ${END} }`);
}
function snow(W, much, q = 0, own = {}) {
  sheets(W, Math.round(620 * much), 5, own, `
    void main() {
      vAt = position.xy; vLot = lot;
      ${BOX(q)}
      at.y = mod(at.y - time * (.75 + lot.w * .7), size.y);
      at.x += sin(time * (.5 + lot.w) + lot.x * 40.) * .55 + time * .35;
      at.z += cos(time * (.4 + lot.w * .7) + lot.z * 40.) * .4;
      at.xz = hero.xz + mod(at.xz - hero.xz, size.xz) - size.xz * .5;
      vec4 v = viewMatrix * vec4(at, 1.);
      v.xy += position.xy * (.024 + lot.w * .034) * ${f(q ? 0.3 : 1)}; ${CLEAR(q)}
      gl_Position = projectionMatrix * v;
    }`, `
    void main() { float d = length(vAt); gl_FragColor = vec4(vec3(.93, .96, 1.), smoothstep(1., .35, d) * .92); ${END} }`);
}
// Fog in two thin layers over the ground. It gives way around him, or he would not see what he does.
function fog(W, much, tone) {
  const s = W.edge + 5;
  sheets(W, 2, 4, { tone: { value: new T.Color(tone) } }, `
    void main() { vLot = vec4(lot.x, hero.xz, lot.y); vec2 at = position.xy * ${s.toFixed(1)}; vAt = at; gl_Position = projectionMatrix * viewMatrix * vec4(at.x, .45 + lot.x * .75, at.y, 1.); }`, `
    uniform vec3 tone;
    void main() {
      float n = soft(vAt * .11 + vec2(time * .045, vLot.x * 7.)) * .6 + soft(vAt * .31 - vec2(time * .06, vLot.x * 3.)) * .4, near = smoothstep(1.6, 6.5, length(vAt - vLot.yz));
      gl_FragColor = vec4(tone, smoothstep(.36, .82, n) * ${(0.54 * much).toFixed(2)} * (.25 + .75 * near)); ${END}
    }`, {}, (i) => [i, i * 0.37, 0, 0]);
}
// A calm column over every fire. dark: something burns there that should not.
const PUFFS = 13;
function smoke(W, list) {
  sheets(W, list.length * PUFFS, 4, { from: { value: Array.from({ length: 8 }, (_, i) => new T.Vector4(...(list[i] ? [list[i].x, list[i].y, list[i].z, list[i].k * (list[i].dark ? -1 : 1)] : [0, -99, 0, 0]))) } }, `
    uniform vec4 from[8];
    varying vec2 vUp;
    void main() {
      vec4 p = from[int(lot.x + .5)];
      float k = abs(p.w), u = fract(time / (8. + k * 3.) + lot.y), h = (3.1 * (1. - exp(-3.6 * u)) + 1.2 * u) * (.6 + k * .5), size = mix(.24, 1.7, pow(u, .75)) * (.55 + k * .5), a = lot.z * 6.28 + u * (lot.w - .5) * 3., c = cos(a), s = sin(a);
      vec4 v = viewMatrix * vec4(p.x + (u * u * 3.4 + sin(time * .4 + u * 5.) * .2 * u + (lot.w - .5) * u) * (.5 + k * .5), p.y + h, p.z - u * u * 1.3 + (lot.z - .5) * u, 1.);
      vAt = position.xy; vUp = mat2(c, s, -s, c) * position.xy; vLot = vec4(smoothstep(0., .05, u) * (1. - smoothstep(.4, 1., u)), lot.z, step(p.w, 0.), u);
      v.xy += vUp * size;
      gl_Position = projectionMatrix * v;
    }`, `
    varying vec2 vUp;
    void main() {
      vec2 p = vAt * 1.6; float n = soft(p + vLot.y * 9.) * .65 + soft(p * 2.3 - vLot.y * 5.) * .35, d = length(vAt) + (.5 - n) * .85, lit = clamp(.5 + vUp.y * .4 - vUp.x * .24 + (n - .5) * .5, 0., 1.);
      vec3 pale = mix(vec3(.2, .22, .25), vec3(.6, .57, .52), lit), black = mix(vec3(.012), vec3(.11, .1, .1), lit) + vec3(.5, .16, .03) * (1. - smoothstep(0., .14, vLot.w));
      gl_FragColor = vec4(mix(pale, black, vLot.z), smoothstep(1., .3, d) * vLot.x * mix(.42, .74, vLot.z)); ${END}
    }`, {}, (i) => [Math.floor(i / PUFFS), (i % PUFFS) / PUFFS + rnd(i, 2) * 0.04, rnd(i, 3), rnd(i, 4)]);
}

// What one hears of it: rain on leaves as long as he is there, and thunder a moment after the sky was bright.
function patter(W, much) {
  let src = null, g = null;
  W.movers.push(() => {
    const d = !src && desk();
    if (!d) return;
    const f = d.ac.createBiquadFilter(), low = d.ac.createBiquadFilter();
    src = d.ac.createBufferSource(); g = d.ac.createGain();
    Object.assign(src, { buffer: d.noise, loop: true });
    f.type = "highpass"; f.frequency.value = 900; low.type = "lowpass"; low.frequency.value = 5200;
    g.gain.value = 0; g.gain.setTargetAtTime(0.045 * much, d.ac.currentTime, 0.8);
    src.connect(f).connect(low).connect(g).connect(d.sfx);
    src.start();
  });
  W.junk.push({ material: { dispose() { if (!src) return; g.gain.setTargetAtTime(0, g.context.currentTime, 0.25); src.stop(g.context.currentTime + 1.5); } } });
}
function lightning(W, sky) {
  // calm: how bright it is between two of them.
  const { power, fill } = (sky.calm ??= { power: sky.power, fill: sky.fill });
  let next = 9 + Math.random() * 14, t = 0;
  W.movers.push((_, dt) => {
    if ((next -= dt) < 0) { next = 16 + Math.random() * 26; t = 0.42; setTimeout(() => W.wild && play("boom", 0.3), 700 + Math.random() * 1500); }
    if (t <= 0) return;
    t -= dt;
    // Twice in a row, and dark again.
    const k = t > 0.3 ? 1 : t > 0.2 ? 0.1 : t > 0 ? t * 4 : 0;
    sky.power = power + k * 2.4; sky.fill = fill + k * 3.4;
  });
  W.junk.push({ material: { dispose() { W.wild = null; } } });
}

export function weather(W, plan) {
  const { rain: r, snow: s, mist: m } = plan.sky, fires = W.wild?.smokes || [];
  if (r) { rain(W, r); patter(W, r); }
  if (r > 1) lightning(W, plan.sky);
  if (s) snow(W, s);
  if (m) fog(W, m, plan.sky.haze ?? 0x8fa4a6);
  if (fires.length) smoke(W, fires.slice(0, 8));
}
// The same rain, snow and lightning for a picture seen through his own eyes, see openair.js: around [x, z], where he sits. What can be heard of it goes on by itself. sky: how bright it is just now.
export function near(mood, x, z) {
  const W = { root: new T.Group(), junk: [], movers: [], wild: {} }, own = { hero: { value: new T.Vector4(x, 0, z, 0) } }, sky = { ...mood, ...mood.calm };
  if (sky.rain) rain(W, sky.rain, 1, own);
  if (sky.snow) snow(W, sky.snow, 1, own);
  if (sky.rain > 1) lightning(W, sky);
  return { g: W.root, sky, step(t, dt) { for (const f of W.movers) f(t, dt); }, dispose() { for (const q of W.junk) q.material.dispose(); } };
}
