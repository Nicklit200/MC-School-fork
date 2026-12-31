// What glows. Hot metal has one scale, from 0, cold, over 0.5, orange, to 1 and a little more, white: as a colour for everything that is drawn
// anyway (warm), and as surfaces that move: the pool in the crucible, the metal in the moulds, the stream, the soft light around all of them. And
// the round eye of the furnace. Small shaders and no pictures; what they have in common is one clock.
import * as T from "three";

const { max, min, abs, sqrt, hypot } = Math, clamp = (v, a = 0, b = 1) => max(a, min(b, v)), step = (a, b, v) => { const u = clamp((v - a) / (b - a)); return u * u * (3 - 2 * u); };
// How hot, and its light: red, green, blue.
const SCALE = [[0, 0.014, 0.004, 0.003], [0.26, 0.09, 0.007, 0.002], [0.46, 0.52, 0.042, 0.005], [0.63, 1, 0.17, 0.014], [0.79, 1, 0.42, 0.055], [0.93, 1, 0.72, 0.25], [1.08, 1, 0.95, 0.76]];
const C = new T.Color();
export function glow(t, to = C) {
  let [, r, g, b] = SCALE[0];
  for (let i = 1; i < SCALE.length; i++) { const u = step(SCALE[i - 1][0], SCALE[i][0], t); r += (SCALE[i][1] - r) * u; g += (SCALE[i][2] - g) * u; b += (SCALE[i][3] - b) * u; }
  return to.setRGB(r, g, b);
}
const num = (v) => v.toFixed(4), RAMP = "vec3 ramp(float x) { vec3 c = vec3(" + SCALE[0].slice(1).map(num) + "); " + SCALE.slice(1).map(([a, ...c], i) => "c = mix(c, vec3(" + c.map(num) + "), smoothstep(" + num(SCALE[i][0]) + ", " + num(a) + ", x));").join(" ") + " return c; }";
const NOISE = "float h(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); } float n(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h(i), h(i + vec2(1., 0.)), f.x), mix(h(i + vec2(0., 1.)), h(i + vec2(1., 1.)), f.x), f.y); }";
const time = { value: 0 };
export const tick = (t) => { time.value = t; };
// They are made once and stay: whoever comes back to his furnace does not wait until they are compiled again.
const kept = {}, shader = (name, vertexShader, fragmentShader, uniforms = {}, more = {}) => {
  const m = (kept[name] ??= new T.ShaderMaterial({ fog: false, toneMapped: false, uniforms: { t: time }, vertexShader, fragmentShader, ...more }));
  for (const [k, value] of Object.entries(uniforms)) (m.uniforms[k] ??= {}).value = value;
  return m;
};
const ADD = { transparent: true, depthWrite: false, depthTest: false, blending: T.AdditiveBlending };
const free = (m, order = 0) => { m.frustumCulled = false; m.renderOrder = order; return m; };

// ---------- the colours of a drawing ----------
// The corners from..to of it get as hot as they are told: a number, or a function of (which corner, x, y, z). Cold they are lit by the room like
// everything else, from a dark red on they give light of their own. The metal itself stays to be seen under it. strip: so many corners belong
// together: whether a surface gives light is one word for all of them, or it would fray where hot and cold meet. own: it keeps its colour.
export function warm(g, from = 0, to = g.attributes.tint.count, strip = to - from, own = false) {
  const t = g.attributes.tint, a = t.array, was = a.slice(from * 4, to * 4), p = g.attributes.position.array.slice(from * 3, to * 3), heat = new Float32Array(to - from);
  t.setUsage(T.DynamicDrawUsage);
  let last = NaN;
  return (how, k = 1) => {
    const one = typeof how === "number";
    if (one) { if (abs(how - last) < 0.004) return; last = how; } else last = NaN;
    for (let n = 0; n < to - from; n += strip) {
      let top = 0;
      for (let i = n; i < n + strip; i++) top = max(top, (heat[i] = one ? how : how(i, p[i * 3], p[i * 3 + 1], p[i * 3 + 2])));
      const lit = top > 0.3;
      for (let i = n; i < n + strip; i++) {
        const w = (from + i) * 4, o = i * 4, h = heat[i], code = was[o + 3] & 63;
        if (!lit && h <= 0.02) { a[w] = was[o]; a[w + 1] = was[o + 1]; a[w + 2] = was[o + 2]; a[w + 3] = code; continue; }
        glow(h);
        // What gives light of its own shows less of the room. While it cools it is browner than it will be: iron has scale on it.
        const hot = step(0.12, 0.44, h), left = lit ? 0.17 * (1 - hot) + 0.012 : 1 - 0.8 * step(0.02, 0.3, h), e = (lit ? 0.52 * k : 1) * hot, scale = own ? 0 : step(0.02, 0.24, h), b0 = was[o] / 255, b1 = was[o + 1] / 255, b2 = was[o + 2] / 255, gray = 0.3 * b0 * b0 + 0.6 * b1 * b1 + 0.1 * b2 * b2;
        // The room is warm: what shines by itself has to bring that along.
        const wr = lit ? 1.35 : 1, wg = lit ? 0.84 : 1, wb = lit ? 0.5 : 1;
        a[w] = min(255, 255 * sqrt(left * wr * (b0 * b0 + (gray * 1.15 - b0 * b0) * scale) + e * C.r)); a[w + 1] = min(255, 255 * sqrt(left * wg * (b1 * b1 + (gray * 0.86 - b1 * b1) * scale) + e * C.g)); a[w + 2] = min(255, 255 * sqrt(left * wb * (b2 * b2 + (gray * 0.7 - b2 * b2) * scale) + e * C.b)); a[w + 3] = lit ? code | 64 : code;
      }
    }
    t.needsUpdate = true;
  };
}

// ---------- the pool in the crucible ----------
// A level surface as large as the crucible is at its height, however far it is tipped. The dark skin swims in from the wall, and what is too hot
// boils. back: from the world into the crucible. wide: how wide it is inside, from its floor to its rim, deep: the two heights.
export function pool([low, high], [r0, r1], lip) {
  const m = free(new T.Mesh(new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), shader("pool",
    "varying vec3 w; void main() { vec4 p = modelMatrix * vec4(position, 1.); w = p.xyz; gl_Position = projectionMatrix * viewMatrix * p; }",
    `uniform float t, heat, skin, boil, flash; uniform vec3 tone; uniform mat4 back; varying vec3 w; ${NOISE} ${RAMP}
    void main() {
      vec3 p = (back * vec4(w, 1.)).xyz; float up = clamp((p.y - ${num(low)}) / ${num(high - low)}, 0., 1.), an = atan(p.x, p.z), r = length(p.xz), R = mix(${num(r0)}, ${num(r1)}, sqrt(up)) * (1. + ${num(lip)} * exp(-an * an / .11) * smoothstep(.55, 1., up));
      if (r > R || p.y < ${num(low)} || p.y > ${num(high + 0.012)}) discard;
      vec2 q = p.xz * 24.; float e = r / R, a = n(q + t * vec2(.5, .3)), b = n(q * 2.6 + a * 2.2 - t * vec2(.4, .9)), c = n(q * .9 - t * .23);
      float crust = smoothstep(.5, .72, e * e * .62 + (c - .5) * .62 + (a - .5) * .3 + skin * .36), v = heat + .13 * (1. - e * e) + (b - .5) * .1 - crust * (.3 - .12 * boil);
      v += .11 * smoothstep(.12, .0, abs(crust - .5)) * (1. - boil);
      for (int i = 0; i < 2; i++) {
        vec2 g = p.xz * (i == 0 ? 26. : 44.) + float(i) * 3.7, s = floor(g); float o = h(s), l = t * (.9 + o * 1.3) + o * 9.; vec2 z = vec2(h(s + floor(l)), h(s.yx - floor(l))); l = fract(l);
        float d = length(fract(g) - .5 - (z - .5) * .4), B = .09 + .25 * l, on = step(z.x, boil * .85) * smoothstep(1., .82, l);
        v += on * (.34 * smoothstep(.075, .0, abs(d - B)) - .12 * smoothstep(B, B * .5, d));
      }
      v += flash * (.3 + .5 * smoothstep(.16, .0, abs(e - 1.25 * (1. - flash))));
      gl_FragColor = vec4(ramp(v) * tone, 1.);
      #include <colorspace_fragment>
    }`, { heat: 0.5, skin: 0, boil: 0, flash: 0, tone: new T.Color(1, 1, 1), back: new T.Matrix4() })));
  m.visible = false;
  return { m, u: m.material.uniforms };
}

// ---------- the metal in the moulds ----------
// n of them side by side in one drawing: set(i, matrix, how hot, how much it trembles, where the stream falls in). As it cools a skin grows from
// the edge to the middle, and what shows through its cracks is still bright.
export function castings(n) {
  const m = free(new T.InstancedMesh(new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), shader("castings",
    "varying vec2 q; varying vec3 c; void main() { q = position.xz * 2.; c = instanceColor; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.); }",
    `uniform float t; uniform vec3 tone; varying vec2 q; varying vec3 c; ${NOISE} ${RAMP}
    void main() {
      vec2 p = q * vec2(1., 2.15); float edge = max(abs(q.x), abs(q.y) * 1.02), r = length(p - vec2(c.z, .1)), k = floor(c.z * 40.), a = n(p * 2.1 + k + t * .08) * .6 + n(p * 5.3 - k + t * .13) * .4, b = n(p * 7. - t * vec2(.5, 1.1) * (.2 + c.y));
      float wave = sin(r * 15. - t * 38.) * exp(-r * 1.1) * c.y, age = clamp((.98 - c.x) * 2.1, 0., 1.), grown = age * 1.5 + edge * edge * edge * .55 - .62 - (a - .5) * 1.3, skin = smoothstep(-.12, .3, grown) * (1. - c.y);
      float vein = smoothstep(.09, .0, abs(n(p * 3.4 + k * 1.7 + a * 1.2) - .5)) * skin * (1. - age * .8);
      float v = c.x + wave * .12 + (b - .5) * .08 * (.3 + c.y) * (1. - skin) - skin * (.13 - .05 * age) + vein * .1 - smoothstep(.8, 1.02, edge) * .06 - age * .1 * edge * edge + (a - .5) * .07 * skin + c.y * exp(-r * r * 2.6) * .22;
      gl_FragColor = vec4(ramp(v) * tone * mix(.62, 1., smoothstep(.3, .6, c.x)), 1.);
      #include <colorspace_fragment>
    }`, { tone: new T.Color(1, 1, 1) }), n)), M0 = new T.Matrix4().makeScale(0, 0, 0);
  m.instanceMatrix.setUsage(T.DynamicDrawUsage);
  for (let i = 0; i < n; i++) { m.setMatrixAt(i, M0); m.setColorAt(i, C.setRGB(0, 0, 0)); }
  return { m, u: m.material.uniforms, set(i, mat, heat, wave = 0, at = 0) { m.setMatrixAt(i, mat); m.setColorAt(i, C.setRGB(heat, wave, at)); m.instanceMatrix.needsUpdate = m.instanceColor.needsUpdate = true; }, hide(i) { m.setMatrixAt(i, M0); m.instanceMatrix.needsUpdate = true; } };
}

// ---------- the stream ----------
// From the lip (a) in a bow down to where it falls (b). head, tail: which part of its way is filled just now, from 0 to 1.
export function jet() {
  const m = free(new T.Mesh(new T.CylinderGeometry(1, 1, 1, 9, 16, true), shader("jet",
    `uniform vec3 a, b; uniform float t, thick; varying float s, e; void main() { s = .5 - position.y; vec3 p = mix(a, b, vec3(sqrt(s), s, sqrt(s))); float r = thick * (1.15 - .5 * sqrt(s)) * (1. + .16 * sin(s * 31. - t * 47.) * s + .1 * sin(s * 13. + t * 29.));
      vec3 o = vec3(position.x, 0., position.z); vec4 v = viewMatrix * vec4(p + o * r, 1.); e = abs(normalize((viewMatrix * vec4(o, 0.)).xyz).z); gl_Position = projectionMatrix * v; }`,
    `uniform float t, head, tail; uniform vec3 tone; varying float s, e; ${NOISE} ${RAMP} void main() { if (s > head || s < tail) discard; float v = .84 + .24 * e + .1 * (n(vec2(s * 14. - t * 21., e * 2.)) - .5); gl_FragColor = vec4(ramp(v) * tone, 1.);
      #include <colorspace_fragment>
    }`, { a: new T.Vector3(), b: new T.Vector3(), thick: 0.007, head: 0, tail: 0, tone: new T.Color(1, 1, 1) })));
  m.visible = false;
  return { m, u: m.material.uniforms };
}

// ---------- soft light around what glows ----------
// Spots that always look at him: set(i, where, how wide, how strong, how high): one drawing, laid over the picture.
export function halos(n, hex = 0xff9a3c) {
  const m = free(new T.InstancedMesh(new T.PlaneGeometry(2, 2), shader("halos",
    "varying vec2 q; varying vec3 c; void main() { q = position.xy; c = instanceColor; vec4 m = modelViewMatrix * instanceMatrix * vec4(0., 0., 0., 1.); m.xy += q * vec2(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz)); gl_Position = projectionMatrix * m; }",
    "varying vec2 q; varying vec3 c; void main() { float f = max(0., 1. - length(q)); gl_FragColor = vec4(c * f * f * (.55 + .45 * f), 1.); }", {}, ADD), n), 8), M = new T.Matrix4(), base = new T.Color(hex).convertLinearToSRGB();
  m.instanceMatrix.setUsage(T.DynamicDrawUsage);
  const set = (i, p, w = 0.1, k = 0, high = w, tint) => { const v = k > 0.004 ? 1 : 0; M.makeScale(w * v, high * v, v).setPosition(p); m.setMatrixAt(i, M); m.setColorAt(i, C.copy(tint || base).multiplyScalar(k)); m.instanceMatrix.needsUpdate = true; m.instanceColor.needsUpdate = true; };
  for (let i = 0; i < n; i++) set(i, new T.Vector3());
  return { m, set };
}

// ---------- the round eye ----------
// Its scale runs over the top from the left to the right. gold: where the needle belongs. u.now: where the needle is, u.good: it is in the gold.
export const TURN = 3.95, LEFT = 2.2;
export function dial(gold, r) {
  const m = free(new T.Mesh(new T.CircleGeometry(1, 40), shader("dial",
    "varying vec2 q; void main() { q = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }",
    `uniform float t, now, good, over, fire; uniform vec2 rich; varying vec2 q;
    float line(vec2 p, vec2 d, float a, float b, float w0, float w1) { float l = dot(p, d), s = abs(dot(p, vec2(-d.y, d.x))), k = clamp((l - a) / (b - a), 0., 1.); return max(s - mix(w0, w1, k), max(a - l, l - b)); }
    void main() {
      float r = length(q), e = fwidth(q.x) * 1.1, s = (${num(LEFT)} - atan(-q.x, q.y)) / ${num(TURN)};
      vec3 c = mix(vec3(.021, .016, .013), vec3(.007, .005, .004), smoothstep(.1, 1., r)) + vec3(.12, .034, .007) * fire * smoothstep(.35, -1.1, q.y) * r;
      float scale = step(0., s) * step(s, 1.12), band = smoothstep(e, -e, abs(r - .7) - .125) * scale, k = fract(s * 10. + .5) - .5, tooth = smoothstep(e, -e, abs(k) * .395 * r - .011) * smoothstep(e, -e, abs(r - .885) - .035) * scale;
      vec3 cold = vec3(.05, .038, .03), gold = mix(vec3(.5, .2, .016), vec3(1., .47, .045), .35 + .65 * good) * (.84 + .32 * smoothstep(.58, .82, r)), hot = mix(vec3(.17, .013, .005), vec3(1., .09, .02), over * (.6 + .4 * sin(t * 26.)));
      float w = e * .5, a = smoothstep(rich.x - w, rich.x + w, s), b = smoothstep(rich.y - w, rich.y + w, s);
      c = mix(c, mix(mix(cold, gold, a), hot, b), band); c += vec3(.42, .33, .24) * tooth * .5;
      float mid = clamp(s, rich.x, rich.y), far = length(vec2(r - .7, (s - mid) * ${num(TURN)} * .7)); c += vec3(.55, .22, .02) * good * exp(-max(0., far - .1) * 9.) * .42 * scale * (1. - band);
      float n = ${num(LEFT)} - now * ${num(TURN)}; vec2 d = vec2(-sin(n), cos(n));
      float shade = line(q - vec2(.03, -.045), d, -.2, .84, .06, .022), dark = line(q, d, -.23, .9, .085, .042), body = line(q, d, -.2, .85, .052, .014);
      c *= 1. - .6 * smoothstep(.05, -.02, shade); c = mix(c, vec3(.006, .004, .003), smoothstep(e, -e, dark)); c = mix(c, mix(vec3(1., .86, .66), vec3(1., .25, .08), over), smoothstep(e, -e, body));
      c = mix(c, vec3(.01, .007, .005), smoothstep(e, -e, r - .15)); c = mix(c, vec3(.5, .27, .07) * (.75 + .5 * q.y / .12), smoothstep(e, -e, r - .115));
      c += vec3(.05, .046, .04) * smoothstep(.02, -.02, abs(length(q - vec2(-.1, .12)) - .83) - .04) * smoothstep(-.1, .7, q.y - q.x * .7) * .5;
      gl_FragColor = vec4(c, 1.);
      #include <colorspace_fragment>
    }`, { now: 0, good: 0, over: 0, fire: 0, rich: new T.Vector2(...gold) })));
  m.scale.setScalar(r);
  return { m, u: m.material.uniforms };
}
export { hypot };
