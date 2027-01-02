// His stove, seen by somebody who stands at it: an iron top with two fires in it, enamel around it, an oven with a little window in its door, and the
// pipe up the wall. Everything is told from its foot: x to the right, y up, z to him. What stands on it: cookware.js, the scene: kitchen.js.
import * as T from "three";
import { apart, rand } from "./dice.js";
import { EU, mesh } from "./layers.js";
import { V } from "./palms.js";

const P = Math.PI, E = P / 2, { sin, cos, max, min } = Math, wob = (v) => (rand() - 0.5) * v;
// How high the iron lies, half its width and half its depth, where the middle of each fire is, how wide its hole, and so much higher stands whatever stands on it.
export const TOP = 0.92, WIDE = 0.5, DEEP = 0.315, FIRES = [-0.235, 0.235], RING = 0.108, LUG = 0.02, STAND = TOP + LUG;
// The oven: its middle, half its width, half its height, and how deep it is from the door.
export const OVEN = { y: 0.47, w: 0.255, h: 0.165, d: 0.46 };

// ---------- paints ----------
// They are made once and stay, as at the furnace: whoever comes back does not wait until they are compiled again.
const kept = {};
export const paint = (name, o) => (kept[name] ??= new T.ShaderMaterial({ fog: false, toneMapped: false, ...o }));
// Noise that comes back to where it began after so many steps: it runs around a ring.
const RUNS = "float h(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); } float n(vec2 p, float per) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); float a = mod(i.x, per), b = mod(i.x + 1., per); return mix(mix(h(vec2(a, i.y)), h(vec2(b, i.y)), f.x), mix(h(vec2(a, i.y + 1.)), h(vec2(b, i.y + 1.)), f.x), f.y); }";
// The flames of both fires: they come out from under what stands there and lick up around it, and the iron around them glows. One drawing. set(i, how high they burn, how wide the crown
// of them is at its foot and at its tips, how high it is, how much wind is in them).
const ROUND = 72, STEPS = 7;
export function blaze(n = 2) {
  const mat = paint("blaze", {
    transparent: true, depthWrite: false, side: T.DoubleSide, uniforms: { t: { value: 0 } },
    // Its columns say how wide it is at its tips, how high, and how wide at its foot.
    vertexShader: "attribute vec3 way; uniform float t; varying vec3 q; varying vec3 c; void main() { q = way; c = instanceColor; float a = fract(way.x) * 6.2831853 + .05 * sin(t * 2.3 + fract(way.x) * 25.1327412 + c.y * 9.) * way.y, v = way.y, r1 = instanceMatrix[0].x, r0 = instanceMatrix[2].z, r = way.z < .5 ? mix(r0, r1, pow(v, .8)) : way.z < 1.5 ? mix(r0 - .004, mix(r0, r1, .62), pow(v, 1.2)) : mix(r0 * .9, r1 * 1.55, v), y = way.z < 1.5 ? v * instanceMatrix[1].y * (way.z < .5 ? .8 : 1.) : .0015; gl_Position = projectionMatrix * modelViewMatrix * vec4(instanceMatrix[3].xyz + vec3(sin(a) * r, y, cos(a) * r), 1.); }",
    fragmentShader: `uniform float t; varying vec3 q, c; ${RUNS}
      void main() {
        if (c.x < .01) discard;
        if (q.z > 1.5) { float g = pow(1. - q.y, 2.2) * (.8 + .2 * sin(t * 9. + c.y * 20.) * sin(t * 5.3)); gl_FragColor = vec4(vec3(1., .36, .07), g * .5 * min(1., c.x)); }
        else {
          float per = q.z < .5 ? 15. : 11., s = c.y * 37. + q.z * 11., w = q.x * per, side = (n(vec2(w * 2., t * 1.1 + s), per * 2.) - .5) * .5 * q.y;
          float reach = n(vec2(w + side, t * 1.9 + s), per) * .72 + n(vec2(w * 3., t * 3.7 + s), per * 3.) * .28, top = min(1., c.x * (.2 + 1.02 * smoothstep(.16, .84, reach)) + c.z * .25);
          float u = q.y / max(top, .03), m = n(vec2(w * 2. + side * 2., q.y * 5. - t * 5.2), per * 2.) * .6 + n(vec2(w * 4., q.y * 11. - t * 9.), per * 4.) * .4;
          float f = smoothstep(1.06, .16, u + (m - .5) * .8) * smoothstep(0., .1, q.y + .03);
          vec3 k = mix(vec3(.72, .1, .01), vec3(1., .36, .04), smoothstep(.06, .4, f)); k = mix(k, vec3(1., .74, .24), smoothstep(.4, .78, f)); k = mix(k, vec3(1., .95, .7), smoothstep(.78, 1., f));
          // The nearer to the coals, the deeper.
          k = mix(k, vec3(1., .3, .025), smoothstep(.42, .1, q.y) * .8); k = mix(k, vec3(.5, .07, .012), smoothstep(.2, .0, q.y) * .8);
          float a = smoothstep(.04, .34, f) * mix(.88, .95, smoothstep(.0, .3, q.y)); if (a < .012) discard;
          gl_FragColor = vec4(k, a);
        }
        #include <colorspace_fragment>
      }` }), g = new T.BufferGeometry(), way = [], pos = [], idx = [];
  for (const l of [2, 1, 0]) { const from = way.length / 3, rows = l > 1 ? 3 : STEPS; for (let j = 0; j <= rows; j++) for (let i = 0; i <= ROUND; i++) { way.push(i / ROUND, j / rows, l); pos.push(0, 0, 0); } for (let j = 0; j < rows; j++) for (let i = 0; i < ROUND; i++) { const a = from + j * (ROUND + 1) + i, b = a + ROUND + 1; idx.push(a, a + 1, b, b, a + 1, b + 1); } }
  g.setAttribute("position", new T.Float32BufferAttribute(pos, 3)); g.setAttribute("way", new T.Float32BufferAttribute(way, 3)); g.setIndex(idx);
  const m = new T.InstancedMesh(g, mat, n), M = new T.Matrix4(), C = new T.Color(), at = Array.from({ length: n }, () => V());
  m.frustumCulled = false; m.renderOrder = 5; m.instanceMatrix.setUsage(T.DynamicDrawUsage);
  const set = (i, u, [foot, tips, high] = [0.13, 0.2, 0.09], wind = 0) => { m.setMatrixAt(i, M.makeScale(tips, high, foot).setPosition(at[i])); m.setColorAt(i, C.setRGB(u, (i * 0.37 + 0.11) % 1, wind)); m.instanceMatrix.needsUpdate = m.instanceColor.needsUpdate = true; };
  for (let i = 0; i < n; i++) set(i, 0);
  return { m, at, set, tick(t) { mat.uniforms.t.value = t % 500; } };
}

// ---------- the stove ----------
// The iron top is one piece with two holes in it.
function slab() {
  const s = new T.Shape(), w = WIDE + 0.012, d = DEEP + 0.012, r = 0.03;
  s.moveTo(-w + r, -d); s.lineTo(w - r, -d); s.absarc(w - r, -d + r, r, -E, 0, false); s.lineTo(w, d - r); s.absarc(w - r, d - r, r, 0, E, false); s.lineTo(-w + r, d); s.absarc(-w + r, d - r, r, E, P, false); s.lineTo(-w, -d + r); s.absarc(-w + r, -d + r, r, P, P + E, false);
  for (const x of FIRES) { const h = new T.Path(); h.absarc(x, 0, RING + 0.014, 0, 2 * P, true); s.holes.push(h); }
  return new T.ExtrudeGeometry(s, { depth: 0.026, bevelEnabled: true, bevelThickness: 0.005, bevelSize: 0.005, bevelSegments: 2, curveSegments: 28 }).rotateX(-E).translate(0, TOP - 0.031, 0);
}
// hex: its enamel. fine: on the first level of the house it has seen better days.
export function stove({ hex = 0xd8d2c0, fine = true } = {}) {
  const iron = 0x35363a, dark = 0x1d1e20, brass = 0xc89a48, { y, w, h, d } = OVEN, front = DEEP - 0.012, low = 0.1, high = TOP - 0.034;
  return mesh((b) => apart(611, () => {
    b.geo("metal", iron, slab(), 0, 0, 0, [1, 1, 1], 0, 0, 0, 0.5);
    for (const x of FIRES) {
      // The collar around the hole and four lugs. What is under it: pits().
      b.lathe("*metal", 0x2c2d30, [[RING + 0.022, 0.001], [RING + 0.018, 0.0055], [RING + 0.003, 0.0055], [RING + 0.0005, 0.002], [RING + 0.0005, -0.006]], x, TOP, 0, 40);
      for (let i = 0; i < 4; i++) b.frame(x, TOP, 0, 0, P / 4 + i * E, 0, () => b.soft("*metal", 0x414246, 0, 0.002, RING + 0.006, 0.014, LUG - 0.002, 0.05, 0.003));
    }
    // Enamel around the oven: two flanks, what is over it and what is under it. Above all that, where the fires lie in it, it is hollow: there is only a band around it.
    const side = WIDE - w, mid = TOP - 0.118;
    for (const s of [-1, 1]) b.soft("*plain", hex, s * (WIDE - side / 2 - 0.004), low, 0, side, mid - low, 2 * DEEP - 0.03, 0.012).box("*plain", hex, s * (WIDE - 0.019), mid, 0, 0.03, high - mid, 2 * DEEP - 0.05);
    b.soft("*plain", hex, 0, mid + 0.003, front - 0.018, 2 * WIDE - 0.008, high - mid - 0.003, 0.03, 0.008).box("*plain", hex, 0, y + h, 0, 2 * w, mid - y - h, 2 * DEEP - 0.034).box("*plain", hex, 0, low, 0, 2 * w, y - h - low, 2 * DEEP - 0.034).box("concrete", dark, 0, y - h, -DEEP + 0.03, 2 * w, 2 * h, 0.02);
    b.box("concrete", 0x2a2624, 0, y - h - 0.001, 0, 2 * w, 0.004, 2 * DEEP - 0.04).box("*metal", 0x3a3c3f, 0, 0.0, 0, 2 * WIDE - 0.08, low, 2 * DEEP - 0.1);
    // A rail of brass before it: there hangs his towel.
    b.rod("*metal", brass, -WIDE + 0.05, high - 0.05, front + 0.06, WIDE - 0.05, high - 0.05, front + 0.06, 0.0085, 10); for (const s of [-1, 1]) b.rod("*metal", brass, s * (WIDE - 0.07), high - 0.05, front - 0.01, s * (WIDE - 0.07), high - 0.05, front + 0.06, 0.007, 8).ball("*metal", brass, s * (WIDE - 0.05), high - 0.05, front + 0.06, 0.013, 0.013, 0.013, 9, 6);
    b.soft("plaid", 0xfff6e8, 0.375, high - 0.3, front + 0.072, 0.17, 0.262, 0.012, 0.005).soft("plaid", 0xf4e6d4, 0.375, high - 0.24, front + 0.046, 0.165, 0.2, 0.01, 0.004).soft("plaid", 0xfff6e8, 0.375, high - 0.05, front + 0.059, 0.17, 0.02, 0.036, 0.009);
    for (const x of [-0.3, -0.16, 0.02]) b.cyl("*metal", brass, x, high - 0.02, front + 0.012, 0.018, 0.022, 14, 0.015, E).box("*plain", dark, x, high - 0.032, front + 0.026, 0.004, 0.022, 0.006);
    // The pipe, up behind the left fire.
    if (fine) b.cyl("*metal", 0x4c5054, -0.37, TOP - 0.004, -0.235, 0.064, 1.9, 20).cyl("*metal", 0x3d4044, -0.37, TOP - 0.004, -0.235, 0.078, 0.02, 20, 0.072).cyl("*metal", 0x5a5e62, -0.37, TOP + 0.5, -0.235, 0.067, 0.025, 20); else b.cyl("*metal", 0x5c4a40, -0.37, TOP - 0.004, -0.235, 0.064, 1.9, 18).cyl("*metal", 0x4a3c34, -0.37, TOP - 0.004, -0.235, 0.08, 0.02, 18, 0.072).cyl("*metal", 0x6a5346, -0.37, TOP + 0.42, -0.235, 0.068, 0.04, 18);
  }));
}
// Where the coals of both fires lie: two pits of iron, red from below as long as it burns. live: how hard each of them does.
export function pits() {
  const mat = paint("pits", { side: T.BackSide, uniforms: { live: { value: new T.Vector2() }, t: { value: 0 } }, vertexShader: "varying vec3 q; void main() { q = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }", fragmentShader: `uniform vec2 live; uniform float t; varying vec3 q; ${RUNS} void main() { float u = (q.x < 0. ? live.x : live.y) * (.9 + .1 * sin(t * 5.1 + q.x * 9.)), low = smoothstep(.0, -.1, q.y), a = n(q.xz * 60., 999.); vec3 k = vec3(.016, .013, .012) * (.6 + .8 * a) + mix(vec3(.16, .022, .003), vec3(.75, .17, .018), low * low) * u * (.55 + .6 * a) * low; gl_FragColor = vec4(k, 1.);\n#include <colorspace_fragment>\n}` });
  const g = new T.LatheGeometry([[0, -0.1], [0.088, -0.1], [RING, -0.05], [RING + 0.0008, -0.0055]].map(([r, h]) => new T.Vector2(r, h)), 40), m = new T.Group();
  for (const x of FIRES) { const q = new T.Mesh(g.clone().translate(x, 0, 0), mat); q.position.y = TOP; m.add(q); }
  g.dispose(); return { g: m, mat };
}
// What lies over a fire that does not burn: a lid of iron with two grooves and a slot for the hook.
export const cover = () => mesh((b) => { b.lathe("*metal", 0x3b3c40, [[RING + 0.001, 0], [RING + 0.001, 0.005], [RING - 0.006, 0.0075], [0.078, 0.0075], [0.076, 0.0055], [0.073, 0.0055], [0.071, 0.0075], [0.045, 0.0075], [0.043, 0.0055], [0.04, 0.0055], [0.038, 0.0075], [0, 0.0075]], 0, 0, 0, 40).box("*plain", 0x141517, 0.022, 0.0068, 0, 0.02, 0.0012, 0.006); });
// What is behind the door: walls of iron, a rack of rods, and under it slots through which one sees the coals. heat: how hot it is in there. RACK: so high stands what is pushed in.
export const RACK = OVEN.y - 0.066;
export function oven() {
  const { y, w, h } = OVEN, dark = 0x2b2826, z0 = -DEEP + 0.045, z1 = DEEP - 0.03, mid = (z0 + z1) / 2, long = z1 - z0, g = new T.Group();
  const box = mesh((b) => {
    for (const s of [-1, 1]) { b.box("*plain", dark, s * (w - 0.002), y - h, mid, 0.006, 2 * h, long); for (const q of [RACK - 0.008, RACK + 0.1]) b.soft("*metal", 0x4a4846, s * (w - 0.012), q - 0.008, mid, 0.018, 0.007, long - 0.02, 0.002); }
    b.box("*plain", dark, 0, y + h - 0.006, mid, 2 * w, 0.006, long).box("*plain", 0x332e2b, 0, y - h, z0, 2 * w, 2 * h, 0.006);
    for (let i = 0; i < 13; i++) b.rod("*metal", 0x8a8d90, -w + 0.05 + (i * (2 * w - 0.1)) / 12, RACK - 0.003, z0 + 0.02, -w + 0.05 + (i * (2 * w - 0.1)) / 12, RACK - 0.003, z1 - 0.03, 0.003, 6);
    for (const q of [z0 + 0.03, mid, z1 - 0.035]) b.rod("*metal", 0x8a8d90, -w + 0.01, RACK - 0.008, q, w - 0.01, RACK - 0.008, q, 0.004, 6);
  });
  const mat = paint("ovenglow", { uniforms: { t: { value: 0 }, heat: { value: 0 } }, vertexShader: "varying vec2 q; void main() { q = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }", fragmentShader: `uniform float t, heat; varying vec2 q; ${RUNS} void main() { float s = abs(fract(q.y / .052) - .5) * 2., slot = smoothstep(.62, .78, s) * smoothstep(.215, .2, abs(q.x)), a = n(q * 46. + vec2(0., t * .22), 999.), b = n(q * 130. - t * .3, 999.); float l = (.5 + .7 * a + .25 * (b - .5)) * (.86 + .14 * sin(t * 2.1 + q.x * 19.)) * heat; vec3 k = mix(vec3(.05, .042, .038) * (.5 + .5 * b), mix(vec3(.5, .05, .005), vec3(1., .46, .1), l) * l * 1.5 + .012, slot); k += vec3(.3, .09, .02) * heat * (1. - slot) * (.25 + .5 * smoothstep(.3, .78, s)); gl_FragColor = vec4(k, 1.);\n#include <colorspace_fragment>\n}` });
  const glow = new T.Mesh(new T.PlaneGeometry(2 * w, long).rotateX(-E), mat); glow.position.set(0, y - h + 0.004, mid); g.add(box, glow);
  return { g, mat };
}
// The door of the oven, around its lower edge, with a pane of glass: u: how far it is open.
export function door() {
  const { w, h } = OVEN, g = new T.Group(), t = 0.018, W = w + 0.012, H = 2 * h + 0.02, a = 0.06, frame = mesh((b) => {
    const k = 0x2b2d30;
    b.soft("*plain", k, 0, 0, 0, 2 * W, a, t, 0.005).soft("*plain", k, 0, H - a, 0, 2 * W, a, t, 0.005); for (const s of [-1, 1]) b.soft("*plain", k, s * (W - a / 2), a - 0.004, 0, a, H - 2 * a + 0.008, t, 0.005);
    // A thin edge of brass holds the glass.
    for (const [x, y, u, v] of [[0, a - 0.002, 2 * (W - a), 0.005], [0, H - a - 0.003, 2 * (W - a), 0.005], [-W + a, a, 0.005, H - 2 * a], [W - a, a, 0.005, H - 2 * a]]) b.box("*metal", 0xb89850, x, y, t / 2, u, v, 0.004);
    b.rod("*metal", 0xc8b070, -0.14, H - 0.03, 0.036, 0.14, H - 0.03, 0.036, 0.0075, 9); for (const s of [-1, 1]) b.rod("*metal", 0xc8b070, s * 0.12, H - 0.03, 0.005, s * 0.12, H - 0.03, 0.036, 0.006, 7);
  });
  const mat = paint("ovenpane", { transparent: true, depthWrite: false, side: T.DoubleSide, uniforms: { heat: { value: 0 } }, vertexShader: "varying vec2 q; varying vec3 e; void main() { q = uv; vec4 v = modelViewMatrix * vec4(position, 1.); e = v.xyz; gl_Position = projectionMatrix * v; }", fragmentShader: "uniform float heat; varying vec2 q; varying vec3 e; void main() { float s = q.x * 1.5 + q.y, band = smoothstep(.5, .56, s) * smoothstep(.84, .78, s) + .6 * smoothstep(.92, .95, s) * smoothstep(1.04, 1.01, s), rim = 1. - smoothstep(.0, .1, min(min(q.x, 1. - q.x), min(q.y, 1. - q.y))); vec3 k = mix(vec3(.05, .04, .035), vec3(.5, .2, .06), heat * .5); float a = .34 + .3 * rim; k += vec3(.9, .8, .7) * band * .16; a += band * .05; gl_FragColor = vec4(k, a);\n#include <colorspace_fragment>\n}" });
  const pane = new T.Mesh(new T.PlaneGeometry(2 * (W - a), H - 2 * a), mat), flap = new T.Group(); pane.position.y = H / 2; pane.renderOrder = 4; flap.add(frame, pane); g.add(flap);
  return { g, mat, high: H, set(u) { flap.rotation.x = u * 1.5; } };
}
// Lumps of coal for the beds of both fires, for embers() in roasting.js.
export const coals = () => apart(613, () => FIRES.flatMap((x) => Array.from({ length: 30 }, () => { const a = rand() * 2 * P, r = Math.sqrt(rand()) * 0.088, s = 0.014 + rand() * 0.013; return { at: V(x + cos(a) * r, TOP - 0.062 + 0.022 * (1 - (r / 0.09) ** 2) + wob(0.008), sin(a) * r), size: V(s, s * 0.8, s * (0.8 + 0.4 * rand())), turn: EU(rand() * 6, rand() * 6, rand() * 6), hot: min(1.25, max(0.4, 1 + wob(0.6))), seed: rand() }; })));
