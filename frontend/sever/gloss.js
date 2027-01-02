// What everything wet in his kitchen has in common, for the painters of egg and broth and oil: the little mirror of the room in it, with the window to his right and the lamp over his head,
// drops and bubbles, and a smooth skin over the squares of a net. Pieces of shader to put together, and how they get into one of the materials that know light and shadow.
import * as T from "three";
import { grains } from "./steak.js";

const num = (v) => v.toFixed(4);
// What it takes at the head of a painter. hills, slopes: the two grains of steak.js, they repeat themselves every 17 centimetres.
export const WET = `uniform sampler2D hills, slopes; uniform mat3 normalMatrix; uniform float t;
  float h1(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
  vec2 h2(vec2 p) { return vec2(h1(p), h1(p + 17.3)); }
  // Drops and bubbles, one in every cell of so many metres: where in it we are in xy, how high it is there in z, and whether there is one in w. full: how many of them and how large, live: they
  // swell and burst, so many of them in a second.
  vec4 beads(vec2 p, float cell, float full, float live) {
    vec2 g = p / cell, i = floor(g), k = h2(i + 3.1), r = h2(i + 9.7); float born = k.x * .8, grown = smoothstep(born, born + .32, full), age = live > 0. ? fract(t * live * (.6 + .8 * r.y) + r.x) : 1.;
    if (live > 0.) { float n = floor(t * live * (.6 + .8 * r.y) + r.x); k = h2(i + n * 1.7 + 3.1); grown *= smoothstep(0., .5, age) * step(age, .9); }
    float R = mix(.2, .42, r.x * r.x) * grown; vec2 d = g - i - mix(vec2(R + .05), vec2(.95 - R), k), px = fwidth(g); float l = length(d) / max(R, .001), w = min(.9, max(px.x, px.y) / max(R, .001));
    return vec4(d / max(R, .001), sqrt(max(0., 1. - l * l)), smoothstep(1. + w * .5, 1. - w, l) * step(.02, grown) * smoothstep(.7, .4, w));
  }
  // What the room looks like in something that mirrors: r: the way the eye goes on, told in the world. soft: 0 a mirror, 1 dull.
  vec3 room(vec3 r, float soft) {
    vec3 W = vec3(.7767, .5876, .2266), X = vec3(-.2801, 0., .96), Y = vec3(.5641, -.8091, .1646); float k = dot(r, W), e = mix(.03, .5, soft); vec2 q = vec2(dot(r, X), -dot(r, Y)) / max(k, .05);
    float pane = smoothstep(.5 + e, .5 - e, abs(q.x)) * smoothstep(.62 + e, .62 - e, abs(q.y)), cross2 = max(smoothstep(.055 + e * .6, .055 - e * .6, abs(q.x)), smoothstep(.055 + e * .6, .055 - e * .6, abs(q.y - .12))) * (1. - soft);
    vec3 c = vec3(1., .83, .6) * pane * (1. - .85 * cross2) * step(0., k) * mix(5.5, 1.3, soft);
    float lamp = dot(r, vec3(-.31, .8, -.514)); c += vec3(1., .72, .42) * (smoothstep(mix(.978, .75, soft), mix(.99, 1., soft), lamp) * mix(3.2, .7, soft) + .16 * smoothstep(.55, 1., lamp));
    return c + mix(vec3(.10, .075, .06), vec3(.17, .145, .125), smoothstep(-.2, .9, r.y));
  }
  vec3 mirror(vec3 n, vec3 eye, float soft) { return room(inverseTransformDirection(reflect(-eye, n), viewMatrix), soft); }
  float sheen(vec3 n, vec3 eye, float f0) { return f0 + (1. - f0) * pow(1. - clamp(dot(n, eye), 0., 1.), 5.); }`;
// A smooth skin over a net of n by n squares: four of its numbers at once, at a place from 0 to 1.
export const SPLINE = `vec4 spline(sampler2D s, vec2 uv, float n) {
    vec2 p = uv * n - .5, f = fract(p), f2 = f * f, f3 = f2 * f, w0 = (1. - f) * (1. - f) * (1. - f) / 6., w1 = (4. - 6. * f2 + 3. * f3) / 6., w3 = f3 / 6., g0 = w0 + w1, g1 = 1. - g0; p -= f;
    vec2 a = (p - .5 + w1 / g0) / n, b = (p + 1.5 + w3 / g1) / n;
    return (texture2D(s, a) * g0.x + texture2D(s, vec2(b.x, a.y)) * g1.x) * g0.y + (texture2D(s, vec2(a.x, b.y)) * g0.x + texture2D(s, b) * g1.x) * g1.y;
  }`;
// The net itself as a small picture: put(i, four numbers), then done().
export function net(n) {
  const data = new Uint16Array(n * n * 4), tex = new T.DataTexture(data, n, n, T.RGBAFormat, T.HalfFloatType), half = T.DataUtils.toHalfFloat;
  tex.minFilter = tex.magFilter = T.LinearFilter; tex.generateMipmaps = false; tex.needsUpdate = true;
  return { tex, put(i, r, g, b, a) { i *= 4; data[i] = half(r); data[i + 1] = half(g); data[i + 2] = half(b); data[i + 3] = half(a); }, done() { tex.needsUpdate = true; } };
}

// ---------- a material of the house that is painted anew ----------
// name: under it the phone keeps what it has compiled. head: what stands before main, place: what happens to a corner, paint: sets diffuseColor and the float gloss, and the vec3 lie: how the
// surface leans, beside its own axes, or nothing. light: adds to totalEmissiveRadiance, eye and normal are there. The materials are kept: another one would have to be compiled every time he comes.
const shelf = {};
export function dye(name, { head = "", vertex = "", place = "", paint, light = "", uni = {}, flat = "", ...more }) {
  const pile = (shelf[name] ??= []), old = pile.find((m) => !m.userData.used);
  if (old) { old.userData.used = true; return old; }
  const [hills, slopes] = grains(), m = new T.MeshStandardMaterial(more), all = { hills: { value: hills }, slopes: { value: slopes }, t: { value: 0 }, ...Object.fromEntries(Object.entries(uni).map(([k, v]) => [k, { value: v?.clone ? v.clone() : v }])) };
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, all);
    sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\n" + vertex).replace("#include <begin_vertex>", "#include <begin_vertex>\n" + place);
    sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\n" + WET + head).replace("#include <map_fragment>", "float gloss = .5; vec3 lie = vec3(0.), up = vec3(0., 1., 0.);\n" + paint).replace("#include <roughnessmap_fragment>", "float roughnessFactor = gloss;")
      .replace("#include <normal_fragment_begin>", "#include <normal_fragment_begin>\n" + (flat || "normal = normalize(normal - normalMatrix * lie);")).replace("#include <emissivemap_fragment>", "vec3 eye = normalize(vViewPosition);\n" + light);
  };
  const key = JSON.stringify([name, paint.length]);
  m.customProgramCacheKey = () => key;
  m.userData = { used: true, uni: all };
  pile.push(m);
  return m;
}
// He has gone: the next one may have it.
export const back = (m) => { m.userData.used = false; };
// Colours for a painter: a hex as the numbers it counts with, and a row of them, each from its place on.
export const lin = (hex) => { const c = new T.Color(hex); return "vec3(" + [c.r, c.g, c.b].map(num).join(", ") + ")"; };
export const ramp = (name, list) => "vec3 " + name + "(float v) { vec3 c = " + lin(list[0][1]) + "; " + list.slice(1).map(([at, hex], i) => "c = mix(c, " + lin(hex) + ", smoothstep(" + list[i][0].toFixed(3) + ", " + at.toFixed(3) + ", v));").join(" ") + " return c; }\n";
