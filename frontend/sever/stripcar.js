// The car he takes apart, see stripview.js: the one that stands on the map, drawn for somebody who bends down to it. Whatever comes off is a
// thing of its own with the nuts that hold it, and where it has been one sees what was behind it: the hub, the bay, the seats. When he has
// gone the same drawing stands on the map, joined to a few pieces, with everything missing that he has in his backpack.
// Along the car is z, its nose looks to +z, the driver sits on the side of +x, 0 is the ground. One metre is one.
import * as T from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { Batch } from "./batch.js";
import { apart } from "./dice.js";
import { random } from "./loot.js";
import { MEASURES } from "./chassis.js";
import { car as plainCar } from "./outdoor.js";
import { SPOTS, gone, planOf, spotsOf, undone } from "./strip.js";

const { sin, cos, abs, min, max, hypot, sqrt, exp, PI: P } = Math, E = P / 2;
const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v), mix = (a, b, t) => a + (b - a) * t, V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
const seq = (n, f) => Array.from({ length: n + 1 }, (_, i) => f(i / n, i));
// A soft line through points.
const curve = (pts) => (z) => {
  let i = 1;
  while (i < pts.length - 1 && z > pts[i][0]) i++;
  const a = pts[i - 1], b = pts[i], h = b[0] - a[0], t = clamp((z - a[0]) / h), t2 = t * t, t3 = t2 * t, m = (j) => { const p = pts[j - 1] || pts[j], q = pts[j + 1] || pts[j]; return (q[1] - p[1]) / (q[0] - p[0] || 1); };
  return (2 * t3 - 3 * t2 + 1) * a[1] + (t3 - 2 * t2 + t) * h * m(i - 1) + (3 * t2 - 2 * t3) * b[1] + (t3 - t2) * h * m(i);
};

// ---------- rust, dust and a sky to shine in ----------
// What the sky looks like where he is, see shine() below. Everything that is painted or bare metal mirrors a little of it.
const SKY = { high: { value: new T.Color(0x6a86a4) }, low: { value: new T.Color(0xe8b48a) }, sun: { value: new T.Color(0xffd9a8) }, way: { value: V(0.5, 0.6, 0.4) }, bright: { value: 1 } };
export function shine(mood) {
  SKY.low.value.setHex(mood.fog).lerp(new T.Color(mood.sun), 0.42);
  SKY.high.value.setHex(mood.sky);
  SKY.sun.value.setHex(mood.sun);
  SKY.way.value.set(...mood.dir).normalize();
  SKY.bright.value = clamp(0.25 + mood.power * 0.2 + mood.fill * 0.14, 0.3, 1.1);
}
const NOISE = `
uniform vec3 own, skyHigh, skyLow, skySun, skyWay; uniform float skyBright; varying vec4 vFin; varying vec3 vOwn; varying float vUp;
float h31(vec3 p) { p = fract(p * .1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
float n31(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); vec2 o = vec2(0., 1.);
  return mix(mix(mix(h31(i), h31(i + o.yxx), f.x), mix(h31(i + o.xyx), h31(i + o.yyx), f.x), f.y), mix(mix(h31(i + o.xxy), h31(i + o.yxy), f.x), mix(h31(i + o.xyy), h31(i + o.yyy), f.x), f.y), f.z); }
float cloud(vec3 p) { return n31(p) * .55 + n31(p * 2.13 + 7.1) * .28 + n31(p * 4.37 + 3.7) * .17; }
vec3 skyAt(vec3 a) { vec3 s = mix(skyLow, skyHigh, smoothstep(.02, .62, a.y)); return (mix(vec3(.07, .058, .045), s, smoothstep(-.12, .05, a.y)) + skySun * smoothstep(.9, .99, dot(a, skyWay)) * 1.7) * skyBright; }`;
// fin: how much it is metal, how much it shines, how rusty and how dusty it is. Where a lot of rust is meant the paint is gone.
const WEAR = `
  float a1 = cloud(vOwn * 3.7), b1 = cloud(vOwn * 13.), c1 = n31(vOwn * 47.), g1 = n31(vOwn * 131.), e1 = a1 * .56 + b1 * .29 + c1 * .1 + g1 * .05, lim = mix(.84, .13, vFin.z);
  float wRust = smoothstep(lim, lim + .03, e1), rim1 = smoothstep(lim - .07, lim, e1) * (1. - wRust);
  diffuseColor.rgb *= .9 + .2 * b1;
  diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * .5 + vec3(.05, .02, .008), rim1 * .7);
  diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(.085, .027, .012), vec3(.4, .15, .045), b1 * .75 + c1 * .25) * (.55 + .5 * c1 + .45 * g1), wRust);
  float wDust = clamp(vFin.w * (.16 + .84 * smoothstep(-.25, .9, vUp)) * (.3 + .95 * a1) * (1. - .4 * wRust), 0., .84);
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.33, .275, .2) * (.8 + .4 * c1), wDust);
  float wShine = vFin.y * (1. - wRust) * (1. - min(1., wDust * 1.2));`;
const LIGHT = `{ vec3 eye = normalize(vViewPosition), away = inverseTransformDirection(reflect(-eye, normal), viewMatrix); float f4 = pow(1. - clamp(dot(normal, eye), 0., 1.), 4.);
  totalEmissiveRadiance += skyAt(away) * wShine * (mix(.05, .62, vFin.x) + f4 * .6) * mix(vec3(1.), diffuseColor.rgb * 1.5, vFin.x * .75); }`;
const VERTEX = ["#include <common>", "#include <common>\nattribute vec4 fin; varying vec4 vFin; varying vec3 vOwn; varying float vUp; uniform vec3 own;\n#ifdef USE_INSTANCING\nattribute float crust;\n#endif"];
const PLACE = ["#include <begin_vertex>", `#include <begin_vertex>
  vFin = fin; vOwn = position + own;
  #ifdef USE_INSTANCING
  vFin.z = mix(fin.z, 1., crust); vOwn = (instanceMatrix * vec4(position, 1.)).xyz * 9. + own; vUp = (mat3(modelMatrix) * mat3(instanceMatrix) * objectNormal).y * 8.;
  #else
  vUp = (mat3(modelMatrix) * objectNormal).y;
  #endif`];
function worn(m, seed, glass) {
  const own = { value: V(seed % 97, (seed >> 7) % 89, (seed >> 14) % 83) };
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, { own, skyHigh: SKY.high, skyLow: SKY.low, skySun: SKY.sun, skyWay: SKY.way, skyBright: SKY.bright });
    sh.vertexShader = sh.vertexShader.replace(...VERTEX).replace(...PLACE);
    sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\n" + NOISE).replace("#include <color_fragment>", "#include <color_fragment>\n" + (glass
      // Old glass: dark, blind with dust from below, and washed clear in streaks.
      ? "float a1 = cloud(vOwn * vec3(2.6, 1.9, 2.6)), b1 = cloud(vOwn * vec3(19., 5., 19.)), blind = clamp(smoothstep(.3, .72, a1 * .72 + b1 * .28) * vFin.w * 1.25, 0., 1.), wShine = 1. - blind * .8; diffuseColor = vec4(mix(diffuseColor.rgb, vec3(.3, .262, .2), blind), mix(.42, .9, blind));"
      : WEAR))
      .replace("#include <roughnessmap_fragment>", "float roughnessFactor = mix(.93, .26, wShine);").replace("#include <metalnessmap_fragment>", "float metalnessFactor = " + (glass ? "0." : "vFin.x * (1. - wRust) * .28") + ";")
      .replace("#include <emissivemap_fragment>", LIGHT.replace("mix(.05, .62, vFin.x)", glass ? ".16" : "mix(.05, .62, vFin.x)"));
  };
  m.customProgramCacheKey = () => (glass ? "strip:glass" : "strip:skin");
  return m;
}
// Every car wears its own rust. The nuts are drawn with the same.
export const skinOf = (seed) => worn(new T.MeshStandardMaterial({ vertexColors: true }), seed);
const glassOf = (seed) => worn(new T.MeshStandardMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: T.DoubleSide }), seed, true);

// ---------- surfaces ----------
const m4 = new T.Matrix4(), q1 = new T.Quaternion(), e1 = new T.Euler(), v1 = V(), v2 = V(), v3 = V(), v4 = V(), hue = new T.Color(), UP = V(0, 1, 0);
// Which way a skin looks: out says it, or nothing: away from its own middle.
function facing(g, out) {
  const p = g.attributes.position, i = g.index, mid = V();
  if (!out) { for (let k = 0; k < p.count; k++) mid.add(v1.fromBufferAttribute(p, k)); mid.divideScalar(p.count); }
  let sum = 0;
  for (let k = 0; k < i.count; k += 3) { v1.fromBufferAttribute(p, i.getX(k)); v2.fromBufferAttribute(p, i.getX(k + 1)).sub(v1); v3.fromBufferAttribute(p, i.getX(k + 2)).sub(v1); v4.crossVectors(v2, v3); sum += out ? v4.dot(v2.set(...out)) : v4.dot(v1.sub(mid)); }
  if (sum < 0) for (let k = 0; k < i.count; k += 3) { const a = i.getX(k + 1); i.setX(k + 1, i.getX(k + 2)); i.setX(k + 2, a); }
  g.computeVertexNormals();
  return g;
}
// A skin over rows of points, bent softly everywhere.
function sheet(rows, out = null) {
  const n = rows[0].length, idx = [];
  for (let j = 0; j < rows.length - 1; j++) for (let i = 0; i < n - 1; i++) { const a = j * n + i, c = a + n; idx.push(a, a + 1, c, a + 1, c + 1, c); }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(rows.flat(2), 3));
  g.setIndex(idx);
  return facing(g, out);
}
// The same as a plate of sheet metal: [its outside, its inside, its edge].
function slab(rows, out, t) {
  const g = sheet(rows, out), p = g.attributes.position, q = g.attributes.normal, n = rows[0].length, m = rows.length, at = (k, d) => [p.getX(k) - q.getX(k) * d, p.getY(k) - q.getY(k) * d, p.getZ(k) - q.getZ(k) * d];
  const ring = [...Array(n).keys(), ...seq(m - 2, (_, j) => (j + 1) * n + n - 1), ...seq(n - 2, (_, i) => m * n - 2 - i), ...seq(m - 2, (_, j) => (m - 2 - j) * n)];
  return [g, sheet(rows.map((r, j) => r.map((_, i) => at(j * n + i, t))), out.map((v) => -v)), sheet([ring.map((k) => at(k, 0)), ring.map((k) => at(k, t))])];
}
// far: the one on the map is seen from twenty metres. It has few corners, and nothing on it that is smaller than a hand.
let far = false;
const box = (w, h, d) => new T.BoxGeometry(w, h, d);
// A box with its edges broken: three points in every corner, one for each face that meets there, so it looks round and has few triangles.
function soft(w, h, d, r = 0.02) {
  const H = [w / 2, h / 2, d / 2], pos = [], nor = [], idx = [], id = (i, f) => i * 3 + f, tri = (a, b, c, out) => idx.push(a, out ? b : c, out ? c : b), g = new T.BufferGeometry();
  if (far && max(w, h, d) < 0.6) return box(w, h, d);
  r = min(r, w * 0.46, h * 0.46, d * 0.46);
  for (let i = 0; i < 8; i++) for (let f = 0; f < 3; f++) { const s = [i & 1 ? 1 : -1, i & 2 ? 1 : -1, i & 4 ? 1 : -1]; pos.push(...s.map((v, j) => v * (H[j] - (j === f ? 0 : r)))); nor.push(...s.map((v, j) => (j === f ? v : 0))); }
  for (let f = 0; f < 3; f++) {
    const u = 1 << ((f + 1) % 3), v = 1 << ((f + 2) % 3), n = 1 << f, a = (f + 1) % 3, b = (f + 2) % 3;
    for (const s of [0, n]) { tri(id(s, f), id(s | u, f), id(s | u | v, f), !!s); tri(id(s, f), id(s | u | v, f), id(s | v, f), !!s); }
    for (const p of [0, u]) for (const q of [0, v]) { const e = p | q, out = !!p === !!q; tri(id(e, a), id(e | n, a), id(e | n, b), !out); tri(id(e, a), id(e | n, b), id(e, b), !out); }
  }
  for (let i = 0; i < 8; i++) tri(id(i, 0), id(i, 1), id(i, 2), (((i & 1) + ((i >> 1) & 1) + (i >> 2)) & 1) === 1);
  g.setAttribute("position", new T.Float32BufferAttribute(pos, 3)); g.setAttribute("normal", new T.Float32BufferAttribute(nor, 3)); g.setIndex(idx);
  return g;
}
// The same for what is stuffed.
const plump = (w, h, d, r) => (far ? soft(w, h, d, r) : new RoundedBoxGeometry(w, h, d, 2, min(r, w * 0.48, h * 0.48, d * 0.48)));
// Round things: along y, or along x or z when turned.
const few = (n, least = 5) => (far ? max(least, Math.round(n * 0.34)) : n);
const rod = (r, h, n = 12, top = r) => new T.CylinderGeometry(top, r, h, few(n)), lathe = (pts, n = 24) => new T.LatheGeometry(pts.map(([r, y]) => new T.Vector2(max(r, 1e-4), y)), few(n, 8)), ball = (r, n = 10) => new T.SphereGeometry(r, few(n), max(3, few(n) >> 1)), ring = (R, r, n = 20, k = 7) => new T.TorusGeometry(R, r, few(k, 3), few(n, 8));
const pipe = (pts, r, n = 6, seg = pts.length * 4) => new T.TubeGeometry(new T.CatmullRomCurve3(pts.map((p) => V(...p)), false, "centripetal"), few(seg, 3), r, few(n, 3));
const bar = (a, b, w, h = w) => { v1.set(...a); v2.set(...b); const l = v1.distanceTo(v2), g = soft(w, l, h, min(w, h) * 0.3); return g.applyMatrix4(m4.compose(v3.addVectors(v1, v2).multiplyScalar(0.5), q1.setFromUnitVectors(UP, v4.subVectors(v2, v1).normalize()), V(1, 1, 1))); };
const X90 = [0, 0, -E], Z90 = [E, 0, 0];

// Everything of one piece: where it is, its colour and its wear.
class Form {
  list = [];
  // look: [metal, shine, rust, dust], or a function of the place that tells it.
  add(list, hex, look, at, turn, size) {
    for (let g of [].concat(list)) {
      if (!g.index) g.setIndex([...Array(g.attributes.position.count).keys()]);
      for (const k of Object.keys(g.attributes)) if (k !== "position" && k !== "normal") g.deleteAttribute(k);
      if (at || turn || size) g.applyMatrix4(m4.compose(v1.set(...(at || [0, 0, 0])), q1.setFromEuler(e1.set(...(turn || [0, 0, 0]), "YXZ")), v2.set(...(size || [1, 1, 1]))));
      const p = g.attributes.position, n = p.count, co = new Float32Array(n * 3), fin = new Uint8Array(n * 4);
      hue.setHex(hex);
      for (let i = 0; i < n; i++) { hue.toArray(co, i * 3); const l = typeof look === "function" ? look(p.getX(i), p.getY(i), p.getZ(i)) : look; for (let j = 0; j < 4; j++) fin[i * 4 + j] = clamp(l[j]) * 255; }
      g.setAttribute("color", new T.BufferAttribute(co, 3));
      g.setAttribute("fin", new T.BufferAttribute(fin, 4, true));
      this.list.push(g);
    }
    return this;
  }
  // The same on both sides.
  both(f) { for (const s of [1, -1]) f(s); return this; }
  move(x, y, z) { for (const g of this.list) g.translate(x, y, z); return this; }
  into(o, m) { for (const g of this.list) o.list.push(m ? g.applyMatrix4(m) : g); this.list = []; return o; }
  mesh(mat, { cast = true } = {}) {
    const m = new T.Mesh(mergeGeometries(this.list), mat);
    this.list.forEach((g) => g.dispose());
    this.list = [];
    m.castShadow = cast && !mat.transparent;
    m.receiveShadow = !mat.transparent;
    if (mat.transparent) m.renderOrder = 3;
    return m;
  }
}

// ---------- what it is made of ----------
const CHROME = 0x8b9294, STEEL = 0x7d8589, IRON = 0x565c60, CAST = 0x9aa0a0, GUM = 0x191a1b, BLACK = 0x0d0e0f, TRIM = 0x1d1f21, PAINTS = [0x7f9aa6, 0xb0483a, 0xd8cfba, 0x55735c, 0x8a8f92, 0xc89a48, 0x3f5a78, 0x9a6a50];
// rust: how much of it the whole car has. more: what this one part has besides.
const looksOf = (rust, dust) => ({
  rust, dust,
  paint: [0, 0.82, rust, dust], chrome: [1, 0.95, rust * 0.75, dust * 0.5], steel: [0.85, 0.5, rust * 0.9 + 0.06, dust * 0.5], iron: [0.7, 0.3, rust + 0.14, dust * 0.5], cast: [0.8, 0.45, rust * 0.35, dust * 0.5],
  gum: [0, 0.2, 0, dust * 0.4], trim: [0, 0.3, 0, dust * 0.7], dark: [0, 0.04, rust * 0.7, dust * 0.5], cloth: [0, 0, 0, dust * 0.8], bright: [0.9, 0.85, rust * 0.3, dust * 0.3], lens: [0.25, 1, 0, dust * 0.5],
});
const more = (l, n) => (typeof l === "function" ? (...p) => more(l(...p), n) : [l[0], l[1] * (1 - n * 0.7), clamp(l[2] + n), l[3]]);

// ---------- its shape ----------
const SILL = 0.235, LINE = 0.775, ARCH = 0.415, HUB = 0.33;
// belt and roof: between these two one looks through glass, h0 and h1: half as wide is it there, f0 and f1: where the windscreen begins and ends.
// eye: how high its lamps are, and lx how far apart. tr: how far its wheels stand out. hx: the hinge of a door, hinges and bolts: how high they
// are. bay: the middle of its engine, across, up and along, and how large that is.
function shapeOf(kind) {
  if (kind === "van") {
    const W = curve([[-2.5, 0.925], [-2.3, 0.94], [-1, 0.946], [1, 0.946], [1.7, 0.942], [2.2, 0.92], [2.5, 0.885]]), deck = curve([[1.7, 1.098], [1.8, 1.062], [2.1, 1.01], [2.4, 0.945], [2.5, 0.915]]);
    return { kind, van: true, ax: 1.55, nose: 2.46, tail: -2.5, wide: W, deck, top: (z) => (z < 1.74 ? 1.104 : deck(z)), belt: 1.1, roof: 1.925, h0: 0.93, h1: 0.86, f0: 1.735, f1: 1.235, back: -2.5, crown: -2.47, door: [0.56, 1.5], bonnet: [1.79, 2.43, 0.8], bay: [0, 0.13, 2.045, 0.82], eye: 0.735, lx: 0.66, tr: 0.845, hx: 0.885, hinges: [0.85, 1.02], bolts: [1.03, 0.93, 0.83], floor: 0.5, seat: 0.86 };
  }
  const truck = kind === "pickup", hatch = kind === "hatch", W = curve([[-2.1, 0.812], [-1.95, 0.838], [-1.6, 0.856], [-1, 0.862], [0, 0.862], [1, 0.862], [1.6, 0.856], [1.95, 0.838], [2.1, 0.812]]);
  const deck = curve([[-2.1, 0.868], [-1.9, 0.894], [-1.5, 0.914], [-1, 0.918], [0.5, 0.918], [0.95, 0.912], [1.5, 0.88], [1.9, 0.838], [2.1, 0.806]]);
  return { kind, truck, hatch, ax: 1.32, nose: 2.075, tail: -2.075, wide: W, top: (z) => (truck && z < -0.42 ? 1.135 : deck(z)), deck, belt: 0.912, roof: 1.372, h0: 0.776, h1: 0.618, f0: 0.945, f1: 0.325, door: [-0.285, 0.755], back: truck ? -0.37 : hatch ? -1.93 : -1.5, crown: truck ? -0.26 : hatch ? -1.55 : -0.97, bonnet: [0.985, 2.035, 0.695], bay: [0, 0, 1.4, 1], eye: 0.636, lx: 0.574, tr: 0.76, hx: 0.8, hinges: [0.42, 0.72], bolts: [0.74, 0.57, 0.4], floor: 0.275, seat: -0.05 };
}
// How high the bonnet and the lid of the boot lie at this spot: a little bent, and the middle of the bonnet stands out between two lines that
// run out before the nose.
const brow = (S, x, z) => S.deck(z) + 0.004 + 0.02 * (1 - (x / (S.bonnet[2] + 0.005)) ** 2), lift = (S, x, z) => brow(S, x, z) + 0.012 * clamp((0.37 - abs(x)) / 0.07) * clamp((S.bonnet[1] - 0.02 - z) / 0.22);
const ACROSS = [-1, -0.86, -0.7, -0.53, -0.425, -0.3, -0.15, 0, 0.15, 0.3, 0.425, 0.53, 0.7, 0.86, 1];
// How far its flank reaches out at this spot: pulled in below, a hard line along it, drawn out a little around the wheels.
function reach(S, z, y) {
  const w = S.wide(z), r = min(hypot(z - S.ax, y - HUB), hypot(z + S.ax, y - HUB)) - ARCH;
  return w * (y < 0.42 ? 1 - 0.05 * ((0.42 - y) / 0.19) ** 1.6 : y <= LINE ? 1 : 0.991 - 0.034 * min(1, (y - LINE) / 0.14) ** 1.3) + (y > 0.3 ? 0.017 * exp(-((max(0, r) / 0.045) ** 2)) : 0);
}
// Its lower edge: higher under the tail, where tank and silencer hang.
const sill = (S, z) => SILL + 0.125 * clamp((-z - S.ax - ARCH) / 0.1) + 0.03 * clamp((z - S.ax - ARCH) / 0.1);
const archAt = (S, z) => { const d = min(abs(z - S.ax), abs(z + S.ax)); return d <= ARCH ? HUB + sqrt(max(0, ARCH * ARCH - d * d)) : sill(S, z); };
// Where its skin has to have a seam, so that the wheel houses are round.
function seams(S, z0, z1) {
  const n = max(2, Math.ceil((z1 - z0) / (far ? 0.6 : 0.16))), all = seq(n, (t) => mix(z0, z1, t)), m = far ? 8 : 18;
  for (const a of [S.ax, -S.ax]) { for (let i = 0; i <= m; i++) all.push(a - cos((i / m) * P) * ARCH); all.push(a - ARCH - 0.003, a + ARCH + 0.003); }
  return all.filter((z) => z >= z0 - 1e-6 && z <= z1 + 1e-6).sort((a, b) => a - b).filter((z, i, l) => !i || z - l[i - 1] > (far ? 0.0029 : 0.0025));
}
// Where a flank ends before and behind, at this height: it goes around the corner with the nose, which leans back above and below. more: how far
// the shoulder leans back with it.
function corner(S, y, more = 0) { const f = S.nose - 0.011 - 0.04 * clamp((0.33 - y) / 0.065) - more, b = S.tail + (S.van ? 0.029 : 0.011 + 0.026 * clamp((0.39 - y) / 0.03) + (S.truck ? 0 : more)); return (z) => min(f, max(b, z)); }
// One flank between two places, s: 1 the side of the driver. inner: how far in the shoulder reaches. Three skins, so that the lines stay hard.
function flank(S, z0, z1, s, inner = null) {
  const zs = seams(S, z0, z1), out = [s, 0, 0], low = (far ? [0, 0.3, 1] : [0, 0.14, 0.34, 0.58, 0.8, 1]).map((t) => zs.map((z) => { const y = mix(archAt(S, z), LINE, t); return [s * reach(S, z, y), y, corner(S, y)(z)]; })), high = (far ? [0, 1] : [0, 0.3, 0.65, 1]).map((t) => zs.map((z) => { const y = mix(LINE + 0.0005, S.top(z) - 0.03, t); return [s * (reach(S, z, y) - (t ? 0 : 0.005)), y, corner(S, y, 0.008 * t)(z)]; }));
  const list = [sheet(low, out), sheet(high, out)];
  if (inner) list.push(sheet([[0, -0.03, 0.008], [0.008, -0.012, 0.019], [0.026, -0.001, 0.036]].map(([d, h, e]) => zs.map((z) => [s * (reach(S, z, S.top(z) - 0.03) - d), S.top(z) + h, corner(S, 1, e)(z)])).concat([zs.map((z) => [s * inner(z), S.top(z) + 0.003, corner(S, 1, 0.036)(z)])]), [s * 0.4, 1, 0]));
  return list;
}
// More rust where the water stands: along the sill, and around the wheels.
const low = (L, S) => (x, y, z) => { const r = min(hypot(z - S.ax, y - HUB), hypot(z + S.ax, y - HUB)) - ARCH; return [0, 0.82, clamp(L.rust + 0.3 * clamp((0.42 - y) / 0.2) + 0.26 * exp(-((max(0, r) / 0.06) ** 2))), L.dust]; };

// ---------- the body, as it stays ----------
// f: the heap it is drawn on, top: what is over the heads of those inside, glass: what one looks through. after(id): the heap for what is left
// behind this part when it is gone, or nothing.
function shell(f, top, glass, S, L, o, hex, after) {
  const { nose, tail, door: [d0, d1], bonnet: [b0, b1, bw], truck, hatch, van, back, crown, belt: GLASS, roof: ROOF, eye: ly, lx, tr, hx } = S, burnt = !!o.burnt, skin = low(L, S), inside = burnt ? 0x14100e : 0x1a1918;
  const ledge = (z) => (z > b0 - 0.004 ? bw : truck && z < -0.42 ? 0.79 : z < -1.53 && !hatch && !van ? 0.666 : S.h0 - 0.004), at = (x, z) => brow(S, x, z);
  for (const s of [1, -1]) {
    f.add(flank(S, tail, d0 - 0.005, s, ledge), hex, skin).add(flank(S, d1 + 0.005, nose, s, ledge), hex, skin);
    // Over the door the shoulder goes with the door, under it there is the sill.
    const e1 = min(d1, S.ax - ARCH);
    f.add(soft(0.1, 0.085, e1 - d0 + 0.06, 0.015), hex, more(L.paint, 0.26), [s * (hx - 0.025), SILL + 0.03, (d0 + e1) / 2]);
    // What he sees at the edges of the opening: the post with the lock, the post with the hinges.
    for (const [z, way] of [[d0 - 0.005, 1], [d1 + 0.005, -1]]) f.add(sheet([0, 0.25, 0.5, 0.75, 1].map((t) => { const y = mix(max(SILL + 0.06, archAt(S, z)), GLASS - 0.004, t), x = reach(S, z, y); return [[s * x, y, z], [s * (x - 0.035), y, z + way * 0.012], [s * (hx - 0.1), y, z + way * 0.012]]; }), [0, 0, way]), hex, more(L.paint, 0.12));
    f.add(box(0.012, 0.56, 0.05), BLACK, L.gum, [s * (hx - 0.01), 0.6, d0 - 0.002]);
    // Hinges stay where they are.
    for (const y of S.hinges) f.add(soft(0.07, 0.075, 0.016, 0.006), STEEL, more(L.steel, 0.2), [s * (hx - 0.01), y, d1 - 0.012]).add(rod(0.013, 0.085, 10), STEEL, L.steel, [s * (hx + 0.032), y, d1 - 0.016]);
    // The rear door does not come off, its gaps are drawn.
    if (!truck) for (const z of van ? [-0.72, 0.36] : [-1.2]) f.add(sheet(seq(6, (t) => { const y = mix(max(SILL + 0.03, archAt(S, z)), GLASS - 0.03, t); return [[s * (reach(S, z, y) + 0.0025), y, z - 0.004], [s * (reach(S, z, y) + 0.0025), y, z + 0.004]]; }), [s, 0, 0]), BLACK, L.gum);
    if (!truck) f.add(soft(0.018, 0.026, 0.14, 0.006), CHROME, L.chrome, [s * (reach(S, -0.45, 0.82) + 0.01), van ? 0.94 : 0.825, van ? 0.24 : -0.46]);
    // A rubber strip with a line of chrome along the flank, broken by the wheels.
    for (const [a, b] of [[tail + 0.05, -S.ax - ARCH - 0.02], [-S.ax + ARCH + 0.02, d0 - 0.012], [d1 + 0.012, S.ax - ARCH - 0.015], [S.ax + ARCH + 0.02, nose - 0.05]]) if (b - a > 0.05 && !burnt) strip(f, S, L, s, a, b);
    // The wheel houses: a dark arch, closed towards the middle, and the lip of the wing around it.
    for (const a of [S.ax, -S.ax]) {
      const arc = seq(far ? 8 : 16, (t) => t * P), R = ARCH - 0.004, xi = tr - 0.29, xo = S.wide(a) - 0.03;
      f.add(sheet([arc.map((t) => [s * xo, HUB + sin(t) * R, a + cos(t) * R]), arc.map((t) => [s * xi, HUB + sin(t) * R * 0.97, a + cos(t) * R * 0.97])]), inside, more(L.dark, 0.2)).add(sheet([arc.map((t) => [s * xi, HUB + sin(t) * R * 0.97, a + cos(t) * R * 0.97]), arc.map((t) => [s * xi, HUB - 0.08, a + cos(t) * R * 0.97])], [s, 0, 0]), inside, more(L.dark, 0.2));
      f.list.at(-2).index.array.reverse(); f.list.at(-2).computeVertexNormals();
      f.add(sheet([[0.0, 0.006], [0.018, 0.012], [0.02, -0.03]].map(([d, x]) => seq(far ? 9 : 20, (t) => { const u = mix(-0.03, 1.03, t) * P, r = ARCH - d, y = max(SILL, HUB + sin(u) * r), z = a + cos(u) * r; return [s * (S.wide(z) * 1 + 0.014 + x), y, z]; })), [s, 0, 0]), hex, more(L.paint, 0.2));
    }
  }
  // The floor, the tunnel, what is under the tail.
  f.add(box(hx * 2 - 0.1, 0.05, (S.ax - ARCH) * 2 - 0.03), BLACK, L.dark, [0, SILL + 0.03, 0]).add(box(0.94, 0.05, 1.0), BLACK, L.dark, [0, 0.4, tail + 0.575]).add(box(0.94, 0.04, nose - S.ax + 0.36), BLACK, L.dark, [0, 0.27, (nose + S.ax - 0.36) / 2]);
  if (!van) f.add(soft(0.24, 0.13, 1.7, 0.04), 0x262422, L.cloth, [0, 0.33, 0.02]).add(box(0.96, 0.42, 0.03), 0x141312, L.dark, [0, 0.58, -1.02]);
  axles(f, S, L);
  // The nose: a skin with a soft edge, a dark band for lamps and grille, the bumper.
  const w0 = S.wide(nose), face = (z0, way) => [...(way > 0 ? [[SILL + 0.03, -0.05], [0.33, -0.012]] : [[0.36, -0.03], [0.39, -0.006]]), [0.5, 0], [0.7, 0, 1], [0.76, -0.002, 1], [0, -0.006, 2, -0.02, 0.004], [0, -0.016, 2, -0.006, 0.015], [0, -0.036, 2, 0, 0.03]].map(([y, d, k, h, e]) => {
    const up = S.deck(z0), yy = k ? y + up - 0.81 : y, q = k > 1 ? reach(S, z0, up - 0.03) - e : reach(S, z0, yy);
    return seq(14, (t) => { const x = mix(-q, q, t), z = z0 + way * (d - 0.018 * (x / q) ** 2 + 0.006); return [x, k > 1 ? brow(S, x, z) - 0.003 + h : yy, z]; });
  });
  f.add(sheet(face(nose, 1), [0, 0.2, 1]), hex, more(L.paint, 0.08));
  f.add(soft(w0 * 1.91, 0.205, 0.02, 0.008), 0x0a0b0b, L.dark, [0, ly, nose + 0.002]);
  for (const y of [ly - 0.101, ly + 0.102]) f.add(soft(w0 * 1.935, 0.014, 0.03, 0.005), CHROME, L.chrome, [0, y, nose + 0.01]);
  for (let i = 0; i < 6; i++) f.add(soft((lx - 0.21) * 2, 0.0085, 0.022, 0.003), i % 2 ? TRIM : CHROME, i % 2 ? L.trim : L.chrome, [0, ly - 0.076 + i * 0.03, nose + 0.014]);
  for (const x of [0.206 - lx, lx - 0.206]) f.add(soft(0.014, 0.19, 0.03, 0.005), CHROME, L.chrome, [x, ly, nose + 0.01]);
  f.add(soft(0.1, 0.045, 0.012, 0.006), 0x9a2018, L.lens, [0, ly + 0.004, nose + 0.03]).both((s) => f.add(soft(0.055, 0.17, 0.03, 0.01), burnt ? BLACK : 0xd87a1e, L.lens, [s * (lx + 0.198), ly, nose - 0.002]));
  bumper(f, L, nose + 0.05, 0.43, 1, w0); bumper(f, L, tail - 0.05, 0.43, -1, w0);
  // Where a lamp has been there is a hole, and a few wires hang out of it.
  for (const [id, s] of [["l0", 1], ["l1", -1]]) { const x = s * lx; f.add(box(0.31, 0.172, 0.012), BLACK, [0, 0, 0, 0], [x, ly, nose + 0.009]); for (const q of [[0.17, 0.02], [0.02, 0.19]]) for (const k of [-1, 1]) f.add(soft(q[0] * 2, q[1], 0.02, 0.006), STEEL, L.steel, [x + (q[0] > q[1] ? 0 : k * 0.165), ly + (q[0] > q[1] ? k * 0.093 : 0), nose + 0.01]); if (!burnt && after(id)) wires(after(id), L, [x - 0.03, ly + 0.024, nose + 0.01], [0, -0.13, 0.05]); }
  // The tail.
  if (!van) f.add(sheet(face(tail, -1), [0, 0.2, -1]), hex, more(L.paint, 0.08));
  if (van) rearDoors(f, top, glass, S, L, hex, burnt); else if (truck) tailgate(f, S, L, hex);
  else {
    f.add(soft(0.5, 0.14, 0.014, 0.01), TRIM, L.trim, [0, 0.68, tail - 0.004]);
    f.both((s) => { const x = s * (hatch ? 0.7 : 0.58), [w, h] = hatch ? [0.17, 0.26] : [0.36, 0.155]; f.add(soft(w + 0.026, h + 0.026, 0.02, 0.008), CHROME, L.chrome, [x, 0.69, tail - 0.002]); for (const [i, c] of (burnt ? [0x14100e, 0x14100e, 0x14100e] : [0xa81c14, 0xc8641a, 0xa81c14]).entries()) f.add(soft(hatch ? w : w / 3 - 0.004, hatch ? h / 3 - 0.004 : h, 0.03, 0.006), c, L.lens, [x + (hatch ? 0 : s * (i - 1) * (w / 3)), 0.69 + (hatch ? (i - 1) * (h / 3) : 0), tail - 0.008]); });
    if (!hatch) {
      // The lid of the boot with its gaps, and the strip under the glass.
      f.add(sheet(seq(5, (t) => { const z = mix(tail + 0.04, -1.535, t); return seq(8, (u) => { const x = mix(-0.659, 0.659, u); return [x, at(x, z), z]; }); }), [0, 1, 0]), hex, L.paint).add(box(1.36, 0.01, 0.6), BLACK, L.dark, [0, 0.86, -1.79]).add(sheet([-1.53, -1.47].map((z) => seq(8, (u) => { const x = mix(-0.775, 0.775, u); return [x, at(x, z) - 0.004, z]; })), [0, 1, 0]), hex, L.paint);
      f.add(soft(0.34, 0.012, 0.02, 0.004), CHROME, L.chrome, [0, 0.765, tail - 0.012]);
    } else f.add(box(1.5, 0.012, 0.42), TRIM, L.cloth, [0, 0.885, -1.62]);
  }
  plates(f, S, L);
  // Before the glass: a slot with two wipers, and the wall behind the engine.
  f.add(sheet([b0 - 0.005, S.f0 - 0.015].map((z) => seq(8, (u) => { const x = mix(0.001 - S.h0, S.h0 - 0.001, u); return [x, S.deck(z) + 0.001 + 0.016 * (1 - (x / S.h0) ** 2), z]; })), [0, 1, 0]), 0x17181a, L.trim);
  if (!burnt) for (const [x, a] of [[0.34, 0.42], [-0.22, 0.4]]) { const v = (h) => S.f0 + 0.022 - ((S.f0 - S.f1) * (h - GLASS)) / (ROOF - GLASS); f.add(pipe([[x, GLASS + 0.022, v(GLASS + 0.01)], [x - 0.2, GLASS + 0.073, v(GLASS + 0.073) + 0.012], [x - a, GLASS + 0.098, v(GLASS + 0.098) + 0.014]], 0.0065, 5, 6), TRIM, L.trim); }
  bay(f, S, L, o, hex, after);
  cabin(f, S, L, o);

  // ---------- over their heads ----------
  const up = (y) => (y - GLASS) / (ROOF - GLASS), half = (y) => mix(S.h0, S.h1, up(y)), fore = (y) => mix(S.f0, S.f1, up(y)), aft = (y) => mix(back, crown, up(y)), edge = S.h1 + 0.027;
  top.add(slab(seq(8, (v) => { const z = mix(crown - 0.03, S.f1 + 0.025, v), e = min(v, 1 - v) < 0.06 ? 0.016 : 0; return [[-1, 0], [-0.97, 0.022], [-0.87, 0.036], [-0.47, 0.045], [0, 0.048], [0.47, 0.045], [0.87, 0.036], [0.97, 0.022], [1, 0]].map(([x, h]) => [x * edge, ROOF + h - e, z]); }), [0, 1, 0], 0.03), hex, L.paint);
  for (const s of [1, -1]) {
    const A = [s * (S.h0 - 0.004), GLASS - 0.01, S.f0 - 0.01], B = [s * (S.h1 + 0.004), ROOF + 0.004, S.f1];
    top.add(bar(A, B, 0.05, 0.045), hex, more(L.paint, 0.1)).add(bar([s * (S.h0 + 0.004), GLASS - 0.01, d0 - 0.035], [s * (S.h1 + 0.012), ROOF, d0 - 0.045], 0.035, 0.07), hex, more(L.paint, 0.06));
    top.add(pipe([[s * (edge - 0.003), ROOF + 0.006, S.f1 + 0.015], [s * (edge + 0.007), ROOF + 0.008, S.f1 - 0.22], [s * (edge + 0.007), ROOF + 0.008, crown + 0.1], [s * (edge - 0.003), ROOF + 0.006, crown]], 0.0085, 6, 8), burnt || van ? hex : CHROME, burnt || van ? L.paint : L.chrome);
    if (van) {
      // Behind the seats it is closed: two pressed fields, and the gap of the door that slides. Before the door there is a small pane.
      top.add(slab(seq(4, (v) => { const y = mix(GLASS - 0.008, ROOF + 0.002, v); return seq(6, (u) => [s * (half(y) + 0.009), y, mix(tail + 0.02, d0 - 0.05, u)]); }), [s, 0.2, 0], 0.025), hex, L.paint);
      for (const z of [-0.72, 0.36]) top.add(sheet([GLASS, 1.5, ROOF - 0.03].map((y) => [[s * (half(y) + 0.0115), y, z - 0.004], [s * (half(y) + 0.0115), y, z + 0.004]]), [s, 0, 0]), BLACK, L.gum);
      for (const y of [1.16, 1.84]) for (const [a, b] of [[tail + 0.14, -0.8], [-0.64, 0.28]]) top.add(bar([s * (half(y) + 0.011), y, a], [s * (half(y) + 0.011), y, b], 0.012, 0.03), hex, more(L.paint, 0.06));
      if (!burnt) glass.add(sheet(seq(3, (v) => { const y = mix(GLASS, ROOF - 0.02, v), a = mix(d1 + 0.02, S.f1 - 0.03, v); return [a, max(a, fore(y) - 0.03)].map((z) => [s * half(y), y, z]); }), [s, 0.2, 0]), 0x10191c, [0, 1, 0, L.dust]);
    } else if (!truck) {
      // The post behind the rear door, broad on a car with a boot.
      const z2 = -1.215, g0 = [z2, hatch ? z2 - 0.07 : back - 0.02], g1 = [hatch ? z2 + 0.06 : -0.9, hatch ? z2 - 0.01 : crown - 0.02];
      top.add(slab(seq(4, (v) => { const y = mix(GLASS - 0.008, ROOF + 0.002, v), x = s * (half(y) + 0.008); return seq(3, (u) => [x, y, mix(mix(g0[0], g1[0], v), mix(g0[1], g1[1], v), u)]); }), [s, 0.3, 0], 0.03), hex, L.paint);
      if (hatch) top.add(bar([s * (S.h0 - 0.008), GLASS - 0.01, back], [s * (S.h1 + 0.004), ROOF, crown], 0.05, 0.06), hex, more(L.paint, 0.08));
      if (!burnt) {
        glass.add(sheet(seq(3, (v) => { const y = mix(GLASS, ROOF - 0.01, v); return seq(3, (u) => [s * half(y), y, mix(mix(z2, g1[0], v), d0 - 0.05, u)]); }), [s, 0.3, 0]), 0x10191c, [0, 1, 0, L.dust * 1.1]);
        if (hatch) glass.add(sheet(seq(3, (v) => { const y = mix(GLASS, ROOF - 0.01, v); return seq(3, (u) => [s * half(y), y, mix(aft(y), mix(g0[1], g1[1], v), u)]); }), [s, 0.3, 0]), 0x10191c, [0, 1, 0, L.dust * 1.1]);
      }
      top.add(bar([s * (S.h0 + 0.01), GLASS - 0.002, d0 - 0.07], [s * (S.h0 + 0.01), GLASS - 0.002, z2], 0.016, 0.014), CHROME, L.chrome);
    } else top.add(bar([s * (S.h0 - 0.004), GLASS - 0.01, back], [s * (S.h1 + 0.004), ROOF, crown], 0.06, 0.07), hex, more(L.paint, 0.08));
  }
  if (truck) f.add(box(1.5, 0.62, 0.03), 0x1b1a19, L.dark, [0, 0.6, back - 0.03]);
  if (!burnt) {
    // The windscreen and the one behind, bent a little outwards.
    const pane = (zOf, way) => sheet(seq(5, (v) => { const y = mix(GLASS - 0.004, ROOF + 0.004, v), w = half(y) - 0.02; return seq(8, (u) => { const x = mix(-w, w, u); return [x, y, zOf(y) + way * (0.035 * (1 - (x / w) ** 2) - 0.012)]; }); }), [0, 0.5, way]);
    glass.add(pane(fore, 1), 0x10191c, [0, 1, 0, L.dust * 1.15]);
    if (!van) glass.add(pane(aft, -1), 0x10191c, [0, 1, 0, L.dust * 1.3]);
    top.add(bar([0.016 - S.h0, GLASS - 0.004, S.f0], [S.h0 - 0.016, GLASS - 0.004, S.f0], 0.02, 0.018), BLACK, L.gum);
  }
  if (o.bar) { const z = van ? 0.75 : -0.3; top.add(soft(0.92, 0.05, 0.2, 0.015), TRIM, L.trim, [0, ROOF + 0.068, z]); for (const s of [-1, 1]) top.add(soft(0.36, 0.115, 0.17, 0.035), s < 0 ? 0xc22419 : o.bar, [0.1, 1, 0, L.dust * 0.5], [s * 0.26, ROOF + 0.145, z]); }
  if (o.roof) {
    for (const z of [-0.72, 0.02]) top.add(pipe([[-0.62, ROOF + 0.03, z], [-0.6, ROOF + 0.1, z], [0.6, ROOF + 0.1, z], [0.62, ROOF + 0.03, z]], 0.014, 6, 9), IRON, L.iron);
    top.add(soft(0.72, 0.22, 0.86, 0.07), 0x7a6b50, L.cloth, [-0.18, ROOF + 0.225, -0.34]).add(soft(0.32, 0.25, 0.7, 0.03), 0x6a3226, L.cloth, [0.4, ROOF + 0.24, -0.3]).add(pipe([[-0.6, ROOF + 0.1, -0.2], [-0.4, ROOF + 0.345, -0.2], [0.3, ROOF + 0.37, -0.2], [0.6, ROOF + 0.1, -0.2]], 0.011, 5, 12), 0x8a7a54, L.cloth);
  }
}
function strip(f, S, L, s, a, b) {
  const y = 0.56, zs = seq(4, (t) => mix(a, b, t));
  for (const [dy, d, h, c, l] of [[0, 0.013, 0.026, TRIM, L.gum], [0, 0.0165, 0.007, CHROME, L.chrome]]) f.add(sheet([[-h, 0.001], [-h, d], [h, d], [h, 0.001]].map(([q, x]) => zs.map((z) => [s * (reach(S, z, y + dy) + x), y + dy + q, z])), [s, 0, 0]), c, l);
}
function bumper(f, L, z, y, way, w) {
  f.add(soft(w * 2 - 0.02, 0.108, 0.085, 0.022), CHROME, more(L.chrome, 0.06), [0, y, z + way * 0.016]).add(soft(w * 2 - 0.1, 0.034, 0.016, 0.006), TRIM, L.gum, [0, y, z + way * 0.062]);
  f.both((s) => f.add(soft(0.05, 0.108, 0.27, 0.02), CHROME, more(L.chrome, 0.06), [s * (w + 0.005), y, z - way * 0.1]).add(soft(0.06, 0.05, 0.12, 0.01), IRON, L.iron, [s * 0.46, y, z - way * 0.07]));
}
// Short wires with bare ends.
function wires(f, L, [x, y, z], [dx, dy, dz], n = 3) { for (let i = 0; i < n; i++) { const c = [0xa82a1c, 0x2458a0, 0xc8a02c, 0x1a1a1a][i % 4], u = (i - (n - 1) / 2) * 0.028, k = 1 - i * 0.16; f.add(pipe([[x + u, y, z - 0.02], [x + u * 1.5 + dx * 0.4, y + dy * 0.25, z + dz * k], [x + u * 2.2 + dx * k, y + dy * k, z + dz * k * 0.9]], 0.0055, 5, 7), c, L.trim).add(ball(0.0062, 6), 0xc87a42, L.bright, [x + u * 2.2 + dx * k, y + dy * k - 0.004, z + dz * k * 0.9]); } }
// The plates with its number: dark signs on white, nobody reads them from so near.
function plates(f, S, L) {
  for (const [z, y, way] of [[S.nose + 0.122, 0.425, 1], [S.tail - 0.016, S.van ? 0.6 : 0.68, -1]]) {
    f.add(soft(0.42, 0.1, 0.01, 0.006), 0xd8d6cc, [0, 0.4, L.rust * 0.6, L.dust], [0, y, z]);
    if (!far) for (const [i, x] of [-0.17, -0.11, -0.07, -0.03, 0.03, 0.07, 0.14].entries()) { const h = i > 5 ? 0.034 : 0.05; f.add(box(0.024, h, 0.004), 0x15171a, L.trim, [x * way, y, z + way * 0.0055]).add(box(0.01, h * 0.34, 0.0042), 0xd8d6cc, L.trim, [x * way, y + (i % 3 ? 0.009 : -0.008), z + way * 0.0058]); }
  }
}
// The back of a van: two doors with a pane in each, their hinges outside, the lamps upright beside them.
function rearDoors(f, top, glass, S, L, hex, burnt) {
  const z = S.tail, B = S.belt, R = S.roof, half = (y) => (y < B ? S.wide(z) : mix(S.h0, S.h1, (y - B) / (R - B)) + 0.008), rows = (ys) => sheet(ys.map((y) => seq(4, (u) => { const w = half(y), x = mix(-w, w, u); return [x, y, z + 0.03 * (x / w) ** 4 - (y > R - 0.02 ? -0.03 : 0)]; })), [0, 0, -1]);
  f.add(rows([0.36, 0.5, LINE, B + 0.002]), hex, more(L.paint, 0.1)); top.add(rows([B, 1.5, 1.8, R - 0.03, R + 0.006]), hex, more(L.paint, 0.06));
  f.add(box(0.008, B - 0.5, 0.006), BLACK, L.gum, [0, (B + 0.5) / 2, z - 0.003]); top.add(box(0.008, R - B, 0.006), BLACK, L.gum, [0, (R + B) / 2, z - 0.003]);
  for (const s of [1, -1]) {
    if (burnt) top.add(soft(0.5, 0.42, 0.012, 0.03), BLACK, [0, 0, 0, 0], [s * 0.42, 1.5, z - 0.002]); else { glass.add(sheet([1.29, 1.71].map((y) => [[s * 0.42 - 0.25, y, z - 0.008], [s * 0.42 + 0.25, y, z - 0.008]]), [0, 0, -1]), 0x10191c, [0, 1, 0, L.dust * 1.1]); top.add(soft(0.55, 0.47, 0.01, 0.03), BLACK, L.gum, [s * 0.42, 1.5, z - 0.001]); }
    f.add(soft(0.1, 0.34, 0.03, 0.014), burnt ? 0x14100e : 0xa81c14, L.lens, [s * 0.865, 0.88, z - 0.004]).add(soft(0.1, 0.09, 0.033, 0.012), burnt ? 0x14100e : 0xc8641a, L.lens, [s * 0.865, 0.75, z - 0.004]);
    for (const y of [0.62, 1.02]) f.add(soft(0.09, 0.05, 0.02, 0.006), STEEL, more(L.steel, 0.1), [s * 0.78, y, z - 0.01]);
    top.add(soft(0.09, 0.05, 0.02, 0.006), STEEL, more(L.steel, 0.1), [s * 0.78, 1.62, z - 0.01]);
  }
  f.add(soft(0.05, 0.16, 0.03, 0.01), CHROME, L.chrome, [0.06, 0.94, z - 0.014]);
}
// An open bed of boards behind the cab.
function tailgate(f, S, L, hex) {
  const z0 = S.tail, h = 1.135;
  f.add(box(1.6, 0.04, 1.62), 0x17181a, L.dark, [0, 0.76, -1.24]);
  for (let i = 0; i < 9; i++) f.add(soft(0.168, 0.022, 1.58, 0.005), [0x8a7558, 0x7c6a50, 0x957f60][i % 3], [0, 0, 0.1, L.dust], [-0.7 + i * 0.175, 0.795, -1.24]);
  f.both((s) => f.add(box(0.016, 0.34, 1.6), hex, more(L.paint, 0.12), [s * 0.787, 0.96, -1.24]).add(soft(0.095, 0.03, 1.66, 0.012), hex, more(L.paint, 0.1), [s * 0.822, h + 0.004, -1.25]).add(soft(0.1, 0.2, 0.03, 0.012), 0xa81c14, L.lens, [s * 0.77, 0.7, z0 - 0.006]));
  f.add(slab([0.8, 0.95, h].map((y) => seq(6, (u) => [mix(-0.78, 0.78, u), y, z0 + 0.012])), [0, 0, -1], 0.03), hex, more(L.paint, 0.08)).add(soft(1.56, 0.03, 0.05, 0.012), hex, more(L.paint, 0.1), [0, h, z0 + 0.026]).add(box(1.58, 0.35, 0.02), hex, L.paint, [0, 0.96, -0.44]).add(soft(0.5, 0.14, 0.014, 0.01), TRIM, L.trim, [0, 0.68, z0 - 0.004]);
}

// What the wheels are on: it goes down to the ground with the body when one of them is gone.
function axles(f, S, L) {
  const a = S.ax, tr = S.tr;
  f.add(rod(0.036, tr * 2 - 0.2, 12), IRON, more(L.iron, 0.12), [0, HUB, -a], X90).add(ball(0.115, 14), IRON, more(L.iron, 0.12), [0, HUB, -a]).add(rod(0.03, 1.3, 10), IRON, L.iron, [0, 0.33, -a + 0.66], Z90);
  f.both((s) => {
    for (let i = 0; i < 3; i++) f.add(soft(0.05, 0.011, 0.86 - i * 0.2, 0.004), IRON, more(L.iron, 0.15), [s * 0.5, 0.285 - i * 0.012, -a]);
    f.add(bar([s * 0.26, 0.27, a + 0.02], [s * (tr - 0.1), 0.245, a], 0.05, 0.035), IRON, L.iron).add(bar([s * 0.3, 0.3, a - 0.3], [s * (tr - 0.12), 0.25, a - 0.02], 0.035), IRON, L.iron).add(rod(0.03, 0.44, 10), IRON, L.iron, [s * (tr - 0.175), 0.52, a], [0, 0, s * 0.1]);
    if (!far) for (let i = 0; i < 5; i++) f.add(ring(0.062, 0.0095, 16, 6), 0x3a4248, L.iron, [s * (tr - 0.168 - i * 0.004), 0.44 + i * 0.045, a], [E + 0.14, 0, 0]);
    for (const z of [a, -a]) {
      const x = s * (tr - 0.08), turn = [0, 0, -s * E];
      f.add(lathe([[0.02, -0.045], [0.15, -0.045], [0.15, -0.03], [0.145, -0.02], [0.142, 0.036], [0.128, 0.046], [0.06, 0.05], [0.055, 0.07], [0.02, 0.07]], 26), IRON, more(L.iron, 0.18), [x, HUB, z], turn).add(rod(0.03, 0.04, 12), STEEL, L.steel, [s * (tr + 0.005), HUB, z], turn);
      if (!far) for (let i = 0; i < 4; i++) { const t = (i / 4) * 2 * P + P / 4; f.add(rod(0.009, 0.05, 8), STEEL, more(L.steel, 0.1), [s * (tr - 0.01), HUB + cos(t) * STUD, z + sin(t) * STUD], turn); }
    }
  });
}
const STUD = 0.084;

// ---------- under the bonnet ----------
function bay(f, S, L, o, hex, after) {
  const [, up, z] = S.bay, [b0, b1, bw] = S.bonnet, y0 = S.deck(b0) - 0.912, y1 = S.deck(b1) - 0.819, xs = bw - 0.12, wall = more(L.paint, 0.1), dark = new T.Color(hex).multiplyScalar(0.62).getHex(), m = (b0 + b1) / 2, d = b1 - b0;
  f.add(box(bw * 2 + 0.03, 0.62 + y0, 0.03), dark, wall, [0, 0.58 + y0 / 2, b0 - 0.03]).add(box(bw * 2 - 0.01, 0.06, 0.03), dark, wall, [0, 0.725 + y1, b1 - 0.03]).add(box(bw * 2 - 0.09, 0.05, 0.05), dark, wall, [0, 0.35, b1 - 0.05]);
  f.both((s) => {
    f.add(box(0.03, 0.13 + y1, d), dark, wall, [s * (bw - 0.005), 0.82 + y1 / 2, m]).add(box(0.03, 0.5, b1 - S.ax - ARCH), dark, wall, [s * (bw - 0.005), 0.55, (b1 + S.ax + ARCH) / 2]).add(box(0.05, 0.1, d - 0.1), dark, wall, [s * 0.4, 0.32, m]);
    // The wheel house from this side: its flat top and its two walls.
    f.add(soft(0.25, 0.02, S.ax + ARCH - b0 + 0.02, 0.008), dark, wall, [s * xs, 0.752, (b0 + S.ax + ARCH) / 2]).add(box(0.02, 0.46, S.ax + ARCH - b0 + 0.02), dark, wall, [s * (xs - 0.117), 0.52, (b0 + S.ax + ARCH) / 2]).add(box(0.24, 0.46, 0.02), dark, wall, [s * (xs - 0.005), 0.52, S.ax + ARCH + 0.01]);
    // The dome over the spring.
    if (S.ax > b0) f.add(lathe([[0.1, 0], [0.095, 0.03], [0.05, 0.04], [0.03, 0.055], [0, 0.056]], 18), dark, wall, [s * 0.575, 0.76, S.ax]); if (S.ax > b0 && !far) for (let i = 0; i < 3; i++) f.add(rod(0.011, 0.018, 6), STEEL, L.steel, [s * 0.575 + cos(i * 2.1) * 0.066, 0.799, S.ax + sin(i * 2.1) * 0.066]);
  });
  // The brake and a bottle stay, and the loom of wires.
  f.add(lathe([[0.09, -0.06], [0.108, -0.03], [0.108, 0.02], [0.1, 0.055], [0.04, 0.07], [0, 0.07]], 20), 0x1b1d1f, L.trim, [0.42, 0.735 + y0, b0 + 0.08], [E, 0, 0]).add(soft(0.05, 0.05, 0.13, 0.014), CAST, L.cast, [0.42, 0.745 + y0, b0 + 0.19]).add(soft(0.07, 0.05, 0.1, 0.014), o.burnt ? 0x2a211d : 0xd8d4c4, L.trim, [0.42, 0.79 + y0, b0 + 0.19]);
  if (!o.burnt) f.add(soft(0.13, 0.18, 0.15, 0.03), 0xcfd2c4, [0, 0.4, 0, L.dust], [bw - 0.165, 0.64, b1 - 0.19]).add(rod(0.026, 0.02, 12), 0x2458a0, L.trim, [bw - 0.165, 0.74, b1 - 0.19]);
  f.add(pipe([[bw - 0.055, 0.83 + y1, b0 + 0.05], [bw - 0.04, 0.835 + y1, m], [bw - 0.075, 0.81 + y1, b1 - 0.12]], 0.011, 6), BLACK, L.gum).add(pipe([[0.055 - bw, 0.83 + y0, b0 + 0.05], [-0.3, 0.85 + y0, b0 + 0.02], [0.3, 0.84 + y0, b0 + 0.02]], 0.012, 6), BLACK, L.gum);
  // Two arms that hold the engine.
  f.both((s) => f.add(bar([s * 0.38, 0.36, z - 0.02], [s * 0.16, 0.42 + up * 0.8, z - 0.02], 0.06, 0.05), IRON, L.iron));
  f.both((s) => f.add(soft(0.06, 0.012, 0.2, 0.005), STEEL, more(L.steel, 0.12), [s * (bw - 0.065), S.deck(b0) - 0.019, b0 + 0.085], [0.06, 0, 0]));
  const e = after("engine"), k = after("battery");
  f.add(soft(0.27, 0.02, 0.19, 0.006), IRON, more(L.iron, 0.15), [0.195 - bw, 0.545 + up * 0.4, b1 - 0.175]);
  if (e) { e.add(rod(0.1, 0.06, 16), IRON, L.iron, [0, 0.47, b0 + 0.02], Z90); if (!o.burnt) { wires(e, L, [-0.2, 0.74, b0 + 0.03], [0.05, -0.12, 0.09], 4); e.add(pipe([[0.2, 0.7, b0 + 0.0], [0.19, 0.69, b0 + 0.14], [0.14, 0.56, b0 + 0.2]], 0.019, 8), GUM, L.gum).add(pipe([[0.06, 0.28, z + 0.1], [0.02, 0.33, z + 0.24], [-0.06, 0.3, z + 0.3]], 0.024, 8), IRON, more(L.iron, 0.2)); } }
  if (k && !o.burnt) wires(k, L, [0.255 - bw, 0.74 + up * 0.4, b1 - 0.25], [-0.07, -0.13, 0.05], 2);
}
// A plain engine of four cylinders: [the block, the cover with its plugs, the filter, the fan with its belt]. Seen from its middle.
function engine(S, L, o) {
  const a = new Form(), b = new Form(), c = new Form(), d = new Form(), red = o.burnt ? 0x3a2c26 : 0x9c2c1c, z = (i) => -0.165 + i * 0.11;
  a.add(soft(0.3, 0.25, 0.5, 0.02), IRON, L.iron, [0, -0.17, 0]).add(soft(0.23, 0.11, 0.42, 0.03), IRON, more(L.iron, 0.1), [0, -0.33, 0]).add(soft(0.215, 0.095, 0.5, 0.012), CAST, L.cast, [0, -0.005, 0]);
  if (!far) for (let i = 0; i < 4; i++) a.add(soft(0.014, 0.17, 0.05, 0.005), IRON, L.iron, [0.152, -0.17, z(i)]).add(pipe([[-0.1, -0.01, z(i)], [-0.19, -0.02, z(i)], [-0.215, -0.1, mix(z(i), 0, 0.5)], [-0.21, -0.2, 0]], 0.021, 8), 0x6e5a48, more(L.iron, 0.3));
  a.add(pipe([[-0.21, -0.18, 0], [-0.22, -0.32, -0.04], [-0.2, -0.38, -0.2]], 0.03, 8), 0x6e5a48, more(L.iron, 0.3)).add(soft(0.09, 0.1, 0.13, 0.014), CAST, L.cast, [0.19, 0.03, -0.03]).add(pipe([[0.1, -0.01, -0.13], [0.17, 0, -0.06], [0.17, 0, 0.0], [0.1, -0.01, 0.07]], 0.022, 8), CAST, L.cast).add(rod(0.05, 0.13, 16), CAST, L.cast, [0.2, -0.13, 0.2], Z90).add(rod(0.045, 0.1, 14), 0x1d1f21, L.trim, [-0.15, -0.16, 0.19]);
  // The cover with ribs, the cap, four white plugs and their red wires to the black head of the distributor.
  b.add(soft(0.185, 0.085, 0.47, 0.034), red, more(L.paint, 0), [0, 0.078, 0]); for (const x of [-0.05, 0, 0.05]) b.add(soft(0.013, 0.014, 0.37, 0.005), red, more(L.paint, -0.1), [x, 0.122, 0]);
  b.add(soft(0.205, 0.012, 0.49, 0.004), CAST, L.cast, [0, 0.04, 0]).add(rod(0.03, 0.026, 14), BLACK, L.trim, [0.0, 0.135, -0.1]).add(rod(0.032, 0.05, 14), BLACK, L.trim, [-0.15, -0.085, 0.19]).add(lathe([[0.03, 0], [0.034, 0.02], [0.02, 0.03]], 12), BLACK, L.trim, [-0.15, -0.06, 0.19]);
  for (let i = 0; i < 4; i++) { const Z = z(i); if (far) { b.add(box(0.07, 0.03, 0.03), 0xb0301e, L.trim, [-0.17, 0.05, Z]); continue; } b.add(rod(0.011, 0.05, 8), 0xe8e4d8, L.lens, [-0.125, 0.02, Z], [0, 0, 0.9]).add(rod(0.0155, 0.04, 8), BLACK, L.gum, [-0.152, 0.042, Z], [0, 0, 0.9]); if (!o.burnt) b.add(pipe([[-0.165, 0.052, Z], [-0.2, 0.085, Z], [-0.19, 0.075, mix(Z, 0.19, 0.6)], [-0.15 + (i - 1.5) * 0.012, -0.03, 0.19]], 0.0078, 6, 12), 0xb0301e, L.trim); }
  c.add(lathe([[0, -0.036], [0.125, -0.036], [0.135, -0.03], [0.137, 0.02], [0.13, 0.034], [0.05, 0.036], [0.045, 0.03], [0, 0.03]], 28), o.burnt ? 0x3a302a : 0xc06a22, more(L.paint, 0), [0.24, 0.13, -0.03]).add(rod(0.013, 0.02, 8), STEEL, L.steel, [0.24, 0.17, -0.03]).add(pipe([[0.24, 0.12, 0.1], [0.25, 0.12, 0.2], [0.28, 0.1, 0.28]], 0.03, 10), GUM, L.gum);
  for (const [x, y, r] of [[0, -0.25, 0.07], [0, -0.05, 0.055], [0.2, -0.13, 0.04]]) d.add(lathe([[0.01, -0.012], [r * 0.9, -0.014], [r, -0.01], [r * 0.86, 0], [r, 0.01], [r * 0.9, 0.014], [0.01, 0.012]], 20), STEEL, L.steel, [x, y, 0.285], Z90);
  if (!o.burnt) d.add(pipe([[-0.066, -0.25, 0.285], [-0.054, -0.05, 0.285], [0, 0.006, 0.285], [0.06, -0.02, 0.285], [0.22, -0.095, 0.285], [0.232, -0.15, 0.285], [0.05, -0.305, 0.285], [-0.04, -0.3, 0.285], [-0.066, -0.25, 0.285]], 0.0085, 6, 40), GUM, L.gum);
  d.add(rod(0.03, 0.05, 12), STEEL, L.steel, [0, -0.05, 0.315], Z90); for (let i = 0; i < 5; i++) { const t = (i / 5) * 2 * P + 0.3; d.add(soft(0.055, 0.13, 0.006, 0.002), o.burnt ? 0x2a2320 : 0xc8b23c, more(L.paint, 0), [sin(t) * 0.095, -0.05 + cos(t) * 0.095, 0.325], [0, 0.5, -t]); }
  return [b, c, d, a];
}
const battery = (S, L, o) => {
  const a = new Form(), c = o.burnt ? 0x1d1815 : 0x1f2327;
  a.add(soft(0.25, 0.175, 0.165, 0.012), c, L.trim, [0, 0, 0]).add(soft(0.255, 0.03, 0.17, 0.008), o.burnt ? c : 0x30363b, L.trim, [0, 0.085, 0]).add(soft(0.19, 0.075, 0.004, 0.002), o.burnt ? c : 0xd8a41c, L.trim, [0, 0, 0.0835]).add(soft(0.19, 0.016, 0.005, 0.002), BLACK, L.trim, [0, 0.012, 0.0845]);
  if (!far) for (let i = 0; i < 6; i++) a.add(rod(0.0115, 0.008, 10), BLACK, L.trim, [-0.075 + i * 0.03, 0.103, -0.045]);
  for (const [x, k] of [[-0.085, 0xb02a1c], [0.085, 0x26364a]]) { a.add(rod(0.016, 0.03, 10, 0.014), CAST, L.cast, [x, 0.112, 0.03]).add(soft(0.05, 0.016, 0.036, 0.005), CAST, L.cast, [x, 0.112, 0.03]); if (!o.burnt) a.add(pipe([[x, 0.115, 0.045], [x * 0.9, 0.13, 0.085], [x + 0.06, 0.11, 0.11], [x + 0.11, 0.03, 0.1]], 0.0105, 6, 12), k, L.trim); }
  return [a];
};
const radiator = (S, L, o) => {
  const a = new Form(), b = new Form();
  a.add(box(0.58, 0.33, 0.03), 0x16181a, L.dark, [0, -0.02, 0]).add(soft(0.62, 0.05, 0.07, 0.014), 0x2a2e31, L.trim, [0, 0.168, 0]).add(soft(0.62, 0.045, 0.06, 0.014), 0x2a2e31, L.trim, [0, -0.205, 0]);
  for (let i = 0; i < 27; i += far ? 4 : 1) a.add(box(0.007, 0.325, 0.046), 0x8a9294, L.cast, [-0.279 + i * 0.02146, -0.02, 0]);
  for (const s of [-1, 1]) a.add(soft(0.022, 0.4, 0.06, 0.006), 0x24282b, L.iron, [s * 0.3, -0.02, 0]).add(soft(0.07, 0.012, 0.05, 0.004), STEEL, L.steel, [s * 0.31, 0.2, 0]);
  a.add(rod(0.028, 0.02, 14), CHROME, L.bright, [0.1, 0.2, 0]).add(soft(0.07, 0.008, 0.022, 0.003), CHROME, L.bright, [0.1, 0.213, 0]);
  if (!o.burnt) b.add(pipe([[-0.18, 0.165, -0.03], [-0.17, 0.17, -0.12], [-0.08, 0.1, -0.2], [-0.03, 0.07, -0.25]], 0.024, 10), GUM, L.gum).add(lathe([[0.029, -0.008], [0.029, 0.008]], 14), CHROME, L.bright, [-0.18, 0.166, -0.055], Z90).add(lathe([[0.029, -0.008], [0.029, 0.008]], 14), CHROME, L.bright, [-0.05, 0.082, -0.228], [E, 0.6, 0]);
  else b.add(box(0.1, 0.03, 0.03), 0x241d19, L.iron, [-0.1, 0.16, -0.03]);
  return [a, b];
};

// ---------- where they sat ----------
function cabin(f, S, L, o) {
  const burnt = !!o.burnt, hide = burnt ? 0x1b1512 : 0x4a3c30, dark = burnt ? 0x14100e : 0x1e1e1f, { truck, van } = S, up = van ? 0.215 : 0, on = van ? 0.79 : 0, k = van ? 1.19 : 1, X = S.van ? 0.42 : 0.36, Y = S.floor;
  const at = (x, y, z) => [x, y + up, z + on];
  f.add(box(van ? 1.7 : 1.44, 0.02, van ? 4.1 : truck ? 1.25 : 2.0), van ? 0x2c2f31 : 0x191716, van ? L.iron : L.cloth, [0, Y, van ? -0.42 : truck ? 0.28 : -0.08]);
  // Behind the seats of a van there is a wall of sheet metal.
  if (van) f.add(box(1.72, 0.95, 0.02), 0x24282a, L.iron, [0, 0.97, 0.47]).add(box(1.72, 0.3, 0.02), 0x1b1d1f, L.iron, [0, 0.38, S.ax - ARCH + 0.02]);
  f.add(soft(1.5 * k, 0.19, 0.27, 0.05), dark, L.trim, at(0, 0.82, 0.76)).add(soft(1.48 * k, 0.05, 0.24, 0.02), dark, L.trim, at(0, 0.905, 0.79)).add(soft(0.4, 0.09, 0.15, 0.035), dark, L.trim, at(X, 0.935, 0.66)).add(soft(0.34, 0.06, 0.006, 0.01), BLACK, L.lens, at(X, 0.93, 0.584));
  if (!far) for (const x of [0.27, 0.45]) f.add(ring(0.031, 0.0035, 16, 5), CHROME, L.chrome, at(x + X - 0.36, 0.93, 0.58));
  f.add(soft(0.3, 0.12, 0.012, 0.008), 0x2c2a28, L.trim, at(-X, 0.81, 0.622)).add(soft(0.14, 0.1, 0.014, 0.006), 0x101112, L.trim, at(0, 0.81, 0.622));
  // The wheel he held, the lever, the pedals.
  f.add(ring(0.178, 0.0135, 28, 7), BLACK, L.trim, at(X, 0.885, 0.455), [-0.42, 0, 0]).add(soft(0.1, 0.07, 0.03, 0.02), BLACK, L.trim, at(X, 0.885, 0.462), [-0.42, 0, 0]).add(soft(0.31, 0.024, 0.014, 0.006), BLACK, L.trim, at(X, 0.885, 0.462), [-0.42, 0, 0]).add(rod(0.022, 0.26, 10), BLACK, L.trim, at(X, 0.84, 0.57), [1.15, 0, 0]);
  if (!far) f.add(pipe([at(0, 0.38, 0.2), at(0.01, 0.52, 0.16), at(0, 0.64, 0.2)], 0.0085, 6, 8), STEEL, L.steel).add(ball(0.026, 12), BLACK, L.trim, at(0, 0.655, 0.203)).add(lathe([[0.06, 0], [0.04, 0.05], [0.012, 0.09]], 12), BLACK, L.gum, at(0, 0.385, 0.19));
  if (!far) for (const x of [0.26, 0.36, 0.46]) f.add(soft(0.05, 0.065, 0.012, 0.006), STEEL, L.steel, at(x + X - 0.36, 0.42, 0.7), [0.5, 0, 0]);
  if (!truck && !van) f.add(plump(1.26, 0.17, 0.5, 0.06), hide, L.cloth, [0, 0.44, -0.8]).add(plump(1.28, 0.54, 0.15, 0.06), hide, L.cloth, [0, 0.72, -1.05], [-0.24, 0, 0]).add(box(1.5, 0.015, 0.36), dark, L.cloth, [0, 0.902, -1.34]);
  // The rails the seats run on.
  for (const s of [1, -1]) for (const x of [X - 0.19, X + 0.19]) f.add(soft(0.034, 0.024, 0.5, 0.006), STEEL, more(L.steel, 0.16), [s * x, Y + 0.025, S.seat - 0.01]);
  // In a van they sit on boxes over the wheels.
  if (van) for (const s of [1, -1]) f.add(soft(0.5, 0.16, 0.5, 0.02), 0x2c2f31, L.iron, [s * X, Y + 0.09, S.seat]);
}
// [the cushion, the back of it], seen from the middle of the cushion.
const seatOf = (S, L, o) => {
  const a = new Form(), b = new Form();
  if (o.burnt) {
    // Fire has left the frame and its springs.
    for (const s of [-1, 1]) a.add(bar([s * 0.21, 0, -0.24], [s * 0.21, 0, 0.24], 0.022), IRON, L.iron).add(bar([-0.21, 0, s * 0.24], [0.21, 0, s * 0.24], 0.022), IRON, L.iron).add(bar([s * 0.21, 0, -0.24], [s * 0.2, 0.56, -0.36], 0.022), IRON, L.iron);
    b.add(bar([-0.2, 0.56, -0.36], [0.2, 0.56, -0.36], 0.022), IRON, L.iron);
    for (let x = -1; x < 2; x++) for (let z = -1; z < 2; z++) a.add(pipe(seq(18, (t) => [x * 0.13 + cos(t * 25) * 0.035, -0.01 + t * 0.085, z * 0.14 + sin(t * 25) * 0.035]), 0.0045, 4, 36), 0x6a5a4c, L.iron);
    return [a, b];
  }
  const hide = 0x5c4a3a, pale = 0x7a664e;
  a.add(plump(0.5, 0.14, 0.5, 0.06), hide, L.cloth, [0, 0.03, 0]).add(plump(0.31, 0.04, 0.43, 0.019), pale, L.cloth, [0, 0.092, 0.01]).add(soft(0.4, 0.05, 0.42, 0.01), IRON, L.iron, [0, -0.055, 0]);
  b.add(plump(0.49, 0.6, 0.15, 0.065), hide, L.cloth, [0, 0.36, -0.29], [-0.2, 0, 0]).add(plump(0.3, 0.49, 0.05, 0.024), pale, L.cloth, [0, 0.35, -0.216], [-0.2, 0, 0]).add(plump(0.26, 0.15, 0.1, 0.045), hide, L.cloth, [0, 0.755, -0.37], [-0.14, 0, 0]);
  for (const x of [-0.07, 0.07]) b.add(rod(0.007, 0.12, 6), STEEL, L.steel, [x, 0.67, -0.355], [-0.14, 0, 0]);
  return [a, b];
};

// ---------- what comes off outside ----------
// Seen from its hub, its outside to +x.
function wheel(S, L, o) {
  const t = new Form(), r = new Form(), w = 0.105, flat = o.flat && !o.burnt ? 0.06 : 0;
  if (!o.burnt) {
    const g = far ? [lathe([[0.2, -w * 0.9], [0.29, -w * 1.04], [0.33, -w * 0.7], [0.33, w * 0.7], [0.29, w * 1.04], [0.2, w * 0.9]], 40)] : [lathe([[0.2, -w * 0.9], [0.25, -w * 1.06], [0.3, -w * 1.02], [0.322, -w * 0.86], [0.33, -w * 0.7], [0.33, -w * 0.34], [0.32, -w * 0.31], [0.32, -w * 0.2], [0.33, -w * 0.17], [0.33, w * 0.17], [0.32, w * 0.2], [0.32, w * 0.31], [0.33, w * 0.34], [0.33, w * 0.7], [0.322, w * 0.86], [0.3, w * 1.02], [0.25, w * 1.06], [0.2, w * 0.9]], 30)];
    if (!far) for (let i = 0; i < 26; i++) for (const s of [-1, 1]) { const a = ((i + (s > 0 ? 0.5 : 0)) / 26) * 2 * P; g.push(box(0.02, w * 0.46, 0.036).translate(0.3225, s * w * 0.63, 0).rotateY(a)); }
    // Letters stand out on its side, worn to a ring.
    if (!far) { for (let i = 0; i < 34; i++) if (i % 17 < 9 && i % 17 !== 4) g.push(box(0.028, 0.006, i % 3 ? 0.015 : 0.009).translate(0.276, w * 1.05, 0).rotateY((i / 34) * 2 * P)); g.push(lathe([[0.256, w * 1.055], [0.253, w * 1.075], [0.25, w * 1.055]], 40), lathe([[0.302, w * 1.0], [0.299, w * 1.03], [0.296, w * 1.01]], 40)); }
    for (const q of g) { q.rotateZ(-E); if (flat) { const p = q.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i), down = clamp((-y - 0.17) / 0.15); if (y < -0.33 + flat) p.setY(i, -0.33 + flat + (y + 0.33 - flat) * 0.1); p.setX(i, p.getX(i) * (1 + down * 0.32)); } q.computeVertexNormals(); } }
    t.add(g, GUM, L.gum);
  }
  const metal = o.burnt ? 0x4a3a32 : 0x8b9294, x = 0.072;
  r.add(lathe([[0.214, x + 0.016], [0.209, x + 0.02], [0.2, x + 0.014], [0.196, x - 0.01], [0.186, x - 0.045], [0.18, x - 0.05], [0.18, -0.085], [0.205, -0.095], [0.21, -0.09]], 34).rotateZ(-E), metal, more(L.steel, 0.02));
  // The disc is pressed: a ring that stands out with ten holes, a hollow, the seat of the nuts.
  r.add(lathe([[0.184, x - 0.046], [0.165, x - 0.034], [0.15, x - 0.014], [0.128, x - 0.012], [0.112, x - 0.026], [0.098, x - 0.03], [0.06, x - 0.028], [0.052, x - 0.014], [0.04, x - 0.01], [0.036, x - 0.03]], 34).rotateZ(-E), metal, more(L.steel, 0.02));
  if (!far) for (let i = 0; i < 10; i++) { const a = (i / 10) * 2 * P; r.add(rod(0.0175, 0.006, 12).rotateZ(-E).scale(1, 1, 1.25).translate(x - 0.011, 0.139, 0).rotateX(a), BLACK, L.dark); }
  r.add(lathe([[0.037, x - 0.03], [0.036, x + 0.004], [0.026, x + 0.012], [0, x + 0.013]], 20).rotateZ(-E), STEEL, more(L.steel, 0.1));
  return o.burnt ? [r] : [t, r];
}
const bonnet = (S, L, o, hex) => {
  const [b0, b1, w] = S.bonnet, a = new Form(), y0 = S.deck(b0), rows = seq(10, (t) => { const z = mix(b0 + 0.006, b1 - 0.005, t); return ACROSS.map((u) => { const x = u * (w - 0.006); return [x, lift(S, x, z) - y0, z - b0]; }); }), [top, under, edge] = slab(rows, [0, 1, 0], 0.022), ink = new T.Color(hex).multiplyScalar(0.55).getHex();
  a.add([top], hex, L.paint).add([edge], hex, more(L.paint, 0.12)).add([under], ink, more(L.paint, 0.16));
  // Pressed braces on its inside.
  const y = (z) => S.deck(z + b0) - y0 - 0.026, d = b1 - b0;
  for (const s of [-1, 1]) a.add(bar([s * (w - 0.095), y(0.06), 0.06], [s * 0.1, y(d - 0.12), d - 0.12], 0.06, 0.026), ink, more(L.paint, 0.18)).add(bar([s * (w - 0.055), y(0.05), 0.05], [s * (w - 0.065), y(d - 0.06), d - 0.06], 0.05, 0.026), ink, more(L.paint, 0.18));
  a.add(bar([0.075 - w, y(d - 0.07), d - 0.07], [w - 0.075, y(d - 0.07), d - 0.07], 0.05, 0.026), ink, more(L.paint, 0.18)).add(bar([0.075 - w, y(0.07), 0.07], [w - 0.075, y(0.07), 0.07], 0.05, 0.026), ink, more(L.paint, 0.18)).add(soft(0.06, 0.03, 0.05, 0.008), STEEL, L.steel, [0, y(d) - 0.01, d - 0.05]);
  for (const s of [-1, 1]) a.add(bar([s * (w - 0.115), y(0.1) - 0.006, 0.12], [s * (w - 0.115), -0.035, 0.0], 0.026, 0.018), STEEL, more(L.steel, 0.15));
  return [a];
};
// [its frame, its glass with what is behind it], seen from its middle, it looks to +z.
const lamp = (S, L, o) => {
  const a = new Form(), b = new Form();
  a.add(soft(0.335, 0.196, 0.03, 0.02), CHROME, L.chrome, [0, 0, 0.004]).add(lathe([[0.045, -0.13], [0.08, -0.1], [0.12, -0.03], [0.12, 0]], 18), STEEL, L.steel, [0, 0, 0], Z90, [1.1, 1, 0.66]);
  b.add(soft(0.296, 0.156, 0.028, 0.016), o.burnt ? 0x1a1614 : 0xb9c4c0, [0.5, 1, 0, L.dust * 0.55], [0, 0, 0.012]);
  if (!far) for (let i = -4; i < 5; i++) b.add(soft(0.006, 0.146, 0.008, 0.002), o.burnt ? 0x1a1614 : 0xdfe6e0, [0.5, 1, 0, L.dust * 0.4], [i * 0.032, 0, 0.026]);
  b.add(rod(0.042, 0.01, 16), o.burnt ? 0x241d19 : 0xf2e6b0, [0.5, 1, 0, 0], [0, 0, 0.0235], Z90);
  return [a, b];
};
// The door, seen from its hinge: [the leaf, its glass]. s: 1 on the side of the driver.
function door(S, L, o, hex, s) {
  const a = new Form(), g = new Form(), [z0, z1] = S.door, { belt: GLASS, roof: ROOF, hx: HINGE } = S, burnt = !!o.burnt, skin = low(L, S), trim = burnt ? 0x1b1512 : 0x3c3128, off = (list) => [].concat(list).map((q) => q.translate(-s * HINGE, 0, -z1 + 0.01));
  const A = z0 + 0.005, B = z1 - 0.005, ledge = () => S.h0 - 0.004, xi = HINGE - 0.08, mid = (GLASS + SILL) / 2, lay = S.belt - 0.912, foot = (z) => max(SILL + 0.066, archAt(S, z) + 0.004);
  const zs = seams(S, A, B), out = [s, 0, 0], edge = (z, way) => sheet([0, 0.25, 0.5, 0.75, 1].map((u) => { const y = mix(foot(z), GLASS - 0.01, u); return [[s * reach(S, z, y), y, z], [s * xi, y, z]]; }), [0, 0, way]);
  a.add(off([sheet([0, 0.3, 0.65, 1].map((t) => zs.map((z) => { const y = mix(foot(z), LINE, t); return [s * reach(S, z, y), y, z]; })), out), ...flank(S, A, B, s, ledge).slice(1)]), hex, (x, y, z) => skin(x + s * HINGE, y, z + z1 - 0.01));
  a.add(off([edge(A, -1), edge(B, 1), sheet(zs.map((z) => [[s * reach(S, z, foot(z)), foot(z), z], [s * xi, foot(z), z]]), [0, -1, 0])]), hex, more(L.paint, 0.2));
  // Inside: cloth, an arm rest, a pocket, the handle and the crank for the window.
  a.add(off(sheet([0, 1].map((u) => zs.map((z) => [s * xi, u ? GLASS - 0.006 : foot(z), z])), [-s, 0, 0])), trim, L.cloth).add(off(soft(0.035, 0.36 + lay * 0.3, B - A - 0.1, 0.014)), burnt ? trim : 0x5c4a3a, L.cloth, [s * (xi - 0.004), 0.66 + lay * 0.85, (A + B) / 2]).add(off(soft(0.06, 0.055, 0.42, 0.02)), BLACK, L.trim, [s * (xi - 0.03), 0.63 + lay, (A + B) / 2 - 0.25]); if (!S.van) a.add(off(soft(0.05, 0.11, 0.56, 0.016)), BLACK, L.trim, [s * (xi - 0.014), 0.39, 0.16]);
  a.add(off(rod(0.018, 0.03, 12)), CHROME, L.chrome, [s * (xi - 0.03), 0.71 + lay, B - 0.39], X90).add(off(bar([s * (xi - 0.046), 0.71 + lay, B - 0.39], [s * (xi - 0.046), 0.64 + lay, B - 0.33], 0.014)), CHROME, L.chrome).add(off(ball(0.014, 8)), BLACK, L.trim, [s * (xi - 0.056), 0.638 + lay, B - 0.328]).add(off(soft(0.02, 0.03, 0.1, 0.008)), CHROME, L.chrome, [s * (xi - 0.03), 0.77 + lay, B - 0.51]);
  a.add(off(soft(0.02, 0.028, 0.15, 0.007)), CHROME, L.chrome, [s * (reach(S, A + 0.16, 0.82) + 0.011), S.van ? 0.94 : 0.826, A + 0.15]).add(off(bar([s * (S.h0 + 0.006), GLASS - 0.002, A], [s * (S.h0 + 0.006), GLASS - 0.002, B], 0.018, 0.014)), CHROME, L.chrome);
  for (const h of [S.bolts[0], S.bolts[2]]) a.add(off(soft(0.016, 0.066, 0.17, 0.006)), STEEL, more(L.steel, 0.1), [s * (HINGE - 0.107), h, z1 - 0.085]);
  a.add(off(soft(0.014, 0.05, 0.14, 0.006)), STEEL, more(L.steel, 0.1), [s * (HINGE - 0.108), S.bolts[1], z1 - 0.07]);
  if (!burnt) { const h = new Form(); strip(h, S, L, s, A + 0.01, min(B, S.ax - ARCH - 0.005) - 0.01); h.move(-s * HINGE, 0, -z1 + 0.01).into(a); }
  // The frame of its window and the glass in it: along the front post, under the roof, down the middle post.
  const up = (v) => (v - GLASS) / (ROOF - GLASS), X = (v) => s * mix(S.h0 + 0.008, S.h1 + 0.014, up(v)), F = (v) => mix(S.f0 - 0.045, S.f1 - 0.02, up(v)), p = [null, [X(ROOF), ROOF - 0.012, F(ROOF) - 0.03], [X(ROOF), ROOF - 0.012, A + 0.012], [X(GLASS), GLASS, A + 0.016]];
  const fr = more(L.paint, 0.06), q0 = [X(GLASS), GLASS, B - 0.02];
  a.add(off([bar(q0, p[1], 0.03, 0.028), bar(p[1], p[2], 0.028, 0.03), bar(p[2], p[3], 0.03, 0.03)]), burnt ? hex : TRIM, burnt ? fr : L.trim);
  if (!burnt) g.add(off(sheet(seq(4, (v) => { const Y = mix(GLASS, ROOF - 0.014, v); return seq(5, (u) => [X(Y), Y, mix(A + 0.02, mix(B - 0.03, F(ROOF) - 0.035, v), u)]); }), [s, 0.3, 0])), 0x10191c, [0, 1, 0, L.dust]);
  a.add(off(soft(0.1, 0.085, 0.045, 0.02)), TRIM, L.trim, [s * (HINGE + 0.1), 0.965 + lay, B - 0.15]).add(off(bar([s * HINGE, 0.92 + lay, B - 0.13], [s * (HINGE + 0.08), 0.95 + lay, B - 0.14], 0.02)), TRIM, L.trim).add(off(soft(0.084, 0.068, 0.006, 0.008)), 0x9aa8ae, L.lens, [s * (HINGE + 0.1), 0.965 + lay, B - 0.174]);
  return burnt ? [a] : [a, g];
}
// Under its tail: the tank on two straps, and the long pot with its pipe.
const tank = (S, L) => { const a = new Form(); a.add(soft(0.7, 0.15, 0.42, 0.04), 0x3a3e40, more(L.iron, 0.02), [0, 0, 0]).add(soft(0.71, 0.014, 0.43, 0.006), 0x2c3032, L.iron, [0, 0.004, 0]); for (const x of [-0.2, 0.2]) a.add(soft(0.05, 0.166, 0.44, 0.02), STEEL, more(L.steel, 0.1), [x, 0, 0]).add(soft(0.05, 0.09, 0.012, 0.004), STEEL, more(L.steel, 0.1), [x, 0.045, -0.222]); a.add(pipe([[0.34, 0.03, 0.05], [0.42, 0.06, 0.05], [0.46, 0.2, 0.06]], 0.026, 9), GUM, L.gum); return [a]; };
const silencer = (S, L) => { const a = new Form(), b = new Form(), l = more(L.iron, 0.24); a.add(lathe([[0.02, -0.26], [0.07, -0.25], [0.086, -0.23], [0.086, 0.23], [0.07, 0.25], [0.02, 0.26]], 22), 0x5a544e, l, [0, 0, 0.1], Z90, [1.25, 1, 0.82]).add(ring(0.087, 0.006, 22, 6), 0x5a544e, l, [0, 0, -0.06], null, [1.25, 0.82, 1]).add(ring(0.087, 0.006, 22, 6), 0x5a544e, l, [0, 0, 0.26], null, [1.25, 0.82, 1]); b.add(pipe([[0.03, 0, -0.12], [0.035, 0.0, -0.26], [0.035, -0.005, -0.42]], 0.026, 12), STEEL, more(L.steel, 0.16)).add(ring(0.0255, 0.0045, 18, 6), CHROME, L.chrome, [0.035, -0.005, -0.42]).add(rod(0.0235, 0.004, 14), BLACK, [0, 0, 0, 0], [0.035, -0.005, -0.4205], Z90).add(pipe([[-0.02, 0, 0.3], [-0.03, 0.02, 0.5], [-0.16, 0.05, 0.75]], 0.024, 9), 0x5a544e, l); for (const s of [-1, 1]) a.add(soft(0.03, 0.06, 0.03, 0.006), STEEL, L.steel, [s * 0.1, 0.06, -0.12]); return [a, b]; };

// ---------- how he gets at it ----------
// For every spot: where its thing hangs (pin), what his eye looks at (at), from where (see: around the car, 0 before its nose, a quarter at the
// side of the driver; how high; how near), where its ring is (mark, and which way that looks), its nuts [place, way they look, how large], and
// the way it comes off (out).
function placesOf(S, o) {
  const a = S.ax, [b0, b1, bw] = S.bonnet, { nose, tail, tr, lx, eye: ly, hx, belt, floor: fl, seat: sz } = S, [, up, z, k] = S.bay, all = {}, flat = o.flat ? -0.06 : 0, d1 = S.door[1], X = S.van ? 0.42 : 0.36, y1 = S.deck(b1) - 0.819;
  for (const [i, s, w] of [[0, 1, a], [1, -1, a], [2, 1, -a], [3, -1, -a]]) {
    const n = tr + 0.06;
    all["w" + i] = { pin: [s * tr, HUB + flat, w], turn: s > 0 ? 0 : P, at: [s * (tr + 0.1), HUB + flat, w], see: [s * (E - (w > 0 ? 0.16 : -0.16)), 0.1, 1.02], mark: [s * (tr + 0.14), HUB, w], way: [s, 0.1, 0], out: [s, 0.02, 0], size: 0.34, nuts: seq(3, (_, m) => { const t = (m / 4) * 2 * P + P / 4; return [[s * n, HUB + flat + cos(t) * STUD, w + sin(t) * STUD * s], [s, 0, 0], 0.0255]; }), ground: true };
  }
  for (const [i, s] of [[0, 1], [1, -1]]) {
    all["l" + i] = { pin: [s * lx, ly, nose + 0.018], at: [s * lx, ly, nose], see: [s * 0.3, 0.1, 0.86], mark: [s * lx, ly, nose + 0.05], way: [s * 0.2, 0.1, 1], out: [s * 0.1, 0.05, 1], size: 0.17, nuts: [-1, 1].map((m) => [[s * lx + m * 0.176, ly - m * 0.055, nose + 0.036], [0, 0, 1], 0.0165]) };
    all["d" + i] = { pin: [s * hx, 0, d1 - 0.01], at: [s * (hx + 0.04), S.bolts[1], d1 - 0.11], see: [s * (E + 0.98), 0.12, 1.02], mark: [s * (hx + 0.1), belt - 0.29, (S.door[0] + d1) / 2], way: [s, 0.1, 0], out: [s * 0.9, 0.08, -0.35], size: 0.6, swing: -s * 1.28, rides: true, nuts: S.bolts.map((y) => [[-s * 0.117, y, -0.1], [-s, 0, 0], 0.0185]) };
    all["s" + i] = { pin: [s * X, fl + (S.van ? 0.265 : 0.1), sz], at: [s * (X + 0.2), fl + 0.095, sz], see: [s * (E + 0.1), 0.42, 0.98], mark: [s * (X + 0.06), fl + 0.345, sz - 0.05], way: [s, 0.3, 0], out: [s, 0.2, 0], size: 0.4, nuts: [0.2, 0, -0.2].map((w) => [[s * (X + 0.265), fl + (S.van ? 0.19 : 0.043), sz + w], [s * 0.62, 0.78, 0], 0.0175]) };
  }
  Object.assign(all, {
    lid: { pin: [0, S.deck(b0), b0], at: [0, S.deck(b1) - 0.02, b1 - 0.2], see: [0.34, 0.42, 1.9], mark: [0, S.deck(b1) + 0.02, b1 - 0.14], way: [0, 1, 0.9], out: [0, 1, 0], size: 0.6, nuts: [], swing: -1.02 },
    hood: { pin: [0, S.deck(b0), b0], at: [bw - 0.135, S.deck(b0) - 0.03, b0 + 0.07], see: [0.42, 0.62, 0.92], mark: [0.3, S.deck(b0) + 0.43, b0 + 0.16], way: [0, 0.2, 1], out: [0.1, 1, 0.5], size: 0.7, nuts: [0.02, 0.12].map((d) => [[bw - 0.065, S.deck(b0) - 0.007 - d * 0.2, b0 + d + 0.02], [0, 1, 0.2], 0.0175]) },
    engine: { pin: [0, 0.64 + up, z], at: [0.03, 0.64 + up + 0.1 * k, z], see: [0.3, 0.9, 1.06], mark: [0, 0.64 + up + 0.18 * k, z], way: [0, 1, 0.8], out: [0, 1, 0.25], size: 0.34, k, nuts: [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, m]) => [[x * 0.066 * k, 0.64 + up + 0.118 * k, z + m * 0.17 * k], [0, 1, 0], 0.0185 * (k < 1 ? 0.92 : 1)]) },
    battery: { pin: [0.195 - bw, 0.645 + up * 0.4, b1 - 0.175], at: [0.195 - bw, 0.74 + up * 0.4, b1 - 0.17], see: [-0.3, 0.98, 0.78], mark: [0.195 - bw, 0.79 + up * 0.4, b1 - 0.17], way: [0, 1, 0.8], out: [0, 1, 0.3], size: 0.2, nuts: [-1, 1].map((m) => [[0.195 - bw + m * 0.085, 0.645 + up * 0.4 + 0.127, b1 - 0.145], [0, 1, 0], 0.0155]) },
    radiator: { pin: [0, 0.6 + y1, b1 - 0.1], at: [0, 0.74 + y1, b1 - 0.14], see: [0.06, 1.02, 1.0], mark: [0.2, 0.81 + y1, b1 - 0.1], way: [0, 1, 0.8], out: [0, 1, 0.3], size: 0.32, nuts: [-1, 1].map((m) => [[m * 0.31, 0.81 + y1, b1 - 0.1], [0, 1, 0], 0.0175]) },
    tank: { pin: [-0.2, 0.25, tail + 0.28], at: [-0.2, 0.245, tail + 0.05], see: [P + 0.16, 0.03, 1.0], mark: [-0.24, 0.26, tail - 0.02], way: [0, 0.05, -1], out: [0, -0.06, -1], size: 0.36, nuts: [-0.2, 0.2].map((x) => [[-0.2 + x, 0.285, tail + 0.05], [0, 0, -1], 0.0175]) },
    pipe: { pin: [0.46, 0.255, tail + 0.28], at: [0.47, 0.26, tail + 0.05], see: [P - 0.3, 0.04, 0.96], mark: [0.5, 0.25, tail - 0.14], way: [0, 0.05, -1], out: [0.1, -0.08, -1], size: 0.34, nuts: [-1, 1].map((m) => [[0.46 + m * 0.1, 0.315, tail + 0.145], [0, 0, -1], 0.0165]) },
  });
  return all;
}
const DRAW = { wheel, hood: (S, L, o, hex) => bonnet(S, L, o, hex), engine, battery, radiator, lamp, seat: seatOf, tank, pipe: silencer };

// ---------- the whole of it ----------
// A nut with its washer and the end of its bolt, it looks to +z and is one wide.
let nutForm = null;
export const nutOf = () => (nutForm ??= (() => { const f = new Form(), l = [0.95, 0.62, 0.1, 0.1]; f.add(lathe([[1.42, 0], [1.42, 0.12], [1.3, 0.16], [0.9, 0.16]], 14), 0x596166, l, null, Z90).add(lathe([[0.55, 0.14], [1.05, 0.14], [1.05, 0.14], [1.05, 0.72], [0.94, 0.86], [0.55, 0.86]], 6).toNonIndexed(), 0x6f7a80, l, null, Z90).add(lathe([[0.5, 0.8], [0.5, 1.08], [0.4, 1.16], [0, 1.17]], 9), 0x4c5458, l, null, Z90); f.list.forEach((g) => g.computeVertexNormals()); return mergeGeometries(f.list); })());

// The wrench as he knows it from his backpack: grey steel, a red field in its handle, one jaw that stays and one that runs on a screw. The nut
// sits in the middle between the jaws, it is one wide; the handle goes up, a little askew, and the whole turns around z.
export function spanner() {
  const f = new Form(), steel = [0.9, 0.62, 0.17, 0.1], dull = [0.85, 0.4, 0.2, 0.2], lean = ([x, y]) => { const a = 0.24, d = y - 1.9; return y < 2.6 ? [x, y] : [x * cos(a) + d * sin(a), 1.9 + d * cos(a) - x * sin(a)]; };
  const cut = (pts, deep, z, hole) => { const q = new T.Shape(pts.map(([x, y]) => new T.Vector2(x, y))); if (hole) q.holes.push(hole); return new T.ExtrudeGeometry(q, { depth: deep, bevelEnabled: true, bevelThickness: 0.09, bevelSize: 0.08, bevelSegments: 2, curveSegments: 10 }).translate(0, 0, z); };
  const end = seq(8, (t) => { const a = mix(-0.15, P + 0.15, t); return [cos(a) * 0.86, 11.5 + sin(a) * 0.86]; }), [hx, hy] = lean([0, 11.5]), hole = new T.Path();
  hole.absarc(hx, hy, 0.38, 0, 2 * P, true);
  f.add(cut([[0.7, 4.4], [0.56, 7.5], ...end.map((p) => p), [-0.56, 7.5], [-0.7, 4.4], [-1.15, 3.2]].map(lean).concat([[-2.05, 2.3], [-2.5, 1.1], [-2.42, -0.2], [-1.95, -1.2], [-1.35, -1.42], [-1.0, -1.15], [-0.95, 1.02], [2.0, 1.02], [2.15, 1.5], [1.9, 2.3], [1.45, 2.9]]), 0.5, 0.24, hole), 0x59636a, steel);
  f.add(cut([[0.95, 0.9], [0.95, -1.05], [1.3, -1.25], [1.8, -0.95], [2.12, -0.2], [2.2, 0.5], [2.05, 0.9]], 0.44, 0.27), 0x69747b, steel);
  for (const z of [0.12, 0.88]) { const g = cut([[0.34, 4.9], [0.28, 9.9], [-0.28, 9.9], [-0.34, 4.9]].map(lean), 0.02, z - 0.01); f.add(g, 0x8e1c12, [0, 0.55, 0.12, 0.1]); }
  // The screw in its window.
  f.add(soft(1.3, 0.72, 0.84, 0.06), 0x1d2226, dull, [1.05, 1.62, 0.5]); for (let i = 0; i < 5; i++) f.add(lathe([[0.3, -0.07], [0.43, 0], [0.3, 0.07]], 14), 0xb4bcc0, steel, [0.6 + i * 0.22, 1.62, 0.56], X90);
  const m = new T.Group(), skin = skinOf(4711);
  m.add(f.mesh(skin));
  return Object.assign(m, { wipe() { m.children[0].geometry.dispose(); skin.dispose(); } });
}

// c: the car as cars.js knows it, st: what he has undone, see strip.js. plain: for the map, joined to a few pieces. Returns a group with the
// same handles as chassis() in userData, and with more for his hands: places, parts, nuts.
export function stripCar(c, st, { plain = false } = {}) {
  const o = c.o || {}, kind = c.kind, S = shapeOf(kind), seed = st.s, plan = planOf(c, seed), r = random(seed ^ 0x3c1f), burnt = !!o.burnt, off = (id) => gone(st, id) || (o.bare === true && SPOTS[id].kind === "wheel");
  let hex = o.hex;
  if (burnt) hex = 0x33261f; else if (hex === undefined) { const live = { roof: new Batch(), ground: new Batch(), hex: PAINTS[0] }; for (const b of [live.roof, live.ground]) b.at(0, 0); try { apart(c.seed || 1, () => { const b = new Batch(); b.at(0, 0); plainCar(b, { ...o, live }); }); } catch { /* Without its pictures it gets the first colour. */ } hex = live.hex; }
  const L = looksOf(burnt ? 0.56 : (o.old ? 0.52 : 0.36) + r() * 0.1, burnt ? 0.35 : 0.62 + r() * 0.2), skin = skinOf(seed), glassy = glassOf(seed), root = new T.Group(), body = new T.Group(), spots = placesOf(S, o), parts = {};
  if (burnt) L.chrome = [0.6, 0.4, 0.66, L.dust];
  // A part that is rusty looks like it, and one that has rusted fast is nothing else any more.
  const lookOf = (id) => { const k = plan.state[id]; if (!k) return L; const n = k > 1 ? 0.62 : 0.17, q = looksOf(clamp(L.rust + n, 0, 0.99), L.dust * (k > 1 ? 0.5 : 0.9)); if (k > 1) for (const v of Object.values(q)) if (Array.isArray(v) && v !== q.cloth) v[2] = max(v[2], v === q.gum || v === q.trim || v === q.lens ? 0.62 : 0.86); return q; };
  const draw = (id) => { const { kind: k } = SPOTS[id]; return k === "door" ? door(S, lookOf(id), o, hex, id === "d0" ? 1 : -1) : DRAW[k](S, lookOf(id), o, hex); };
  const f = new Form(), top = new Form(), glass = new Form(), behind = {}, left = {};
  far = plain;
  root.add(body);
  shell(f, top, glass, S, L, o, hex, (id) => (plain ? (off(id) ? f : null) : (behind[id] ??= new Form())));
  for (const [id, q] of Object.entries(behind)) if (q.list.length) { body.add((left[id] = q.mesh(skin))); left[id].visible = off(id); }
  // ---------- how it stands ----------
  // Without a wheel it lies on its hub, and the corner opposite comes up a little.
  const lie = (id) => (off(id) ? -0.178 : o.flat ? -0.06 : 0);
  const stand = () => { const [a, b, d, e] = ["w0", "w1", "w2", "w3"].map(lie), one = [a, b, d, e].filter((v) => v < -0.1).length === 1 ? 1.28 : 1; return { y: (a + b + d + e) / 4, x: -(((a + b) / 2 - (d + e) / 2) / (2 * S.ax)) * one + (o.tilt || 0) * 0.5, z: ((a + d) / 2 - (b + e) / 2) / (S.tr * 2 - 0.08) * one + (o.roll || 0) * 0.5 }; };
  const set = (q) => { body.position.y = q.y; body.rotation.set(q.x, 0, q.z, "YXZ"); };
  set(stand());
  body.updateMatrix();
  const back = body.matrix.clone().invert();

  // ---------- its parts ----------
  const here = spotsOf(c).filter((id) => id !== "lid" && !gone(st, id)), up = gone(st, "lid") || (!!o.hood && !burnt), group = (id) => { const p = spots[id], g = new T.Group(); g.position.set(...p.pin); g.rotation.y = p.turn || 0; if (p.k) g.scale.setScalar(p.k); return g; };
  const wide = (id) => (id === "hood" ? (up ? spots.lid.swing : 0) : 0), whole = ["w0", "w1", "w2", "w3"].every((id) => !off(id)), sits = !off("s0") && !burnt;
  for (const id of here) {
    const p = spots[id], forms = draw(id), g = group(id);
    if (id === "hood") g.rotation.x = wide(id);
    // On the map everything that does not move by itself is one piece with the body. Its wheels turn as long as it can be pushed.
    const moves = (id === "d0" && !burnt) || (p.ground && whole);
    if (plain && !moves) { g.updateMatrix(); if (p.ground) g.matrix.premultiply(back); forms.forEach((q, i) => q.into(i && id.startsWith("d") ? glass : f, g.matrix)); continue; }
    const bits = plain && p.ground ? [forms.slice(1).reduce((a, q) => q.into(a), forms[0]).mesh(skin)] : forms.map((q, i) => q.mesh(id.startsWith("d") && i ? glassy : skin));
    g.add(...bits);
    (p.ground ? root : body).add(g);
    parts[id] = { id, g, bits, home: g.position.clone(), base: g.rotation.clone() };
  }
  // Its roof becomes thin for whoever sits under it. Where nobody can sit any more it is one piece with the rest.
  if (plain && !sits) top.into(f);
  const shellOf = f.mesh(skin), roof = top.list.length ? top.mesh(skin) : null, panes = glass.list.length ? glass.mesh(glassy) : null;
  body.add(shellOf);
  if (roof) body.add(roof);
  if (panes) body.add(panes);
  // What is written on its doors, and the leaves on it, are pictures of the big drawing.
  const soot = c.thing ? null : decals(c.m || MEASURES[kind], S, o, root, body, parts, burnt, off);
  if (soot && !plain) root.add(soot);

  // ---------- its nuts ----------
  let nuts = null;
  if (!plain) {
    const list = here.flatMap((id) => spots[id].nuts.map(([at, n, size], i) => ({ id, i, rides: spots[id].rides ? parts[id].g : null, at: V(...at), n: V(...n).normalize(), r: size, turn: r() * 6, out: 0, hidden: i < undone(st, id), rust: plan.state[id] > 1 ? 1 : plan.state[id] && undone(st, id) === 0 && !(st.n[id] >= 0) ? 0.72 : 0 })));
    const make = (own, to) => { const g = nutOf().clone(), m = new T.InstancedMesh(g, skin, max(1, own.length)), crust = new T.InstancedBufferAttribute(new Float32Array(max(1, own.length)), 1); g.setAttribute("crust", crust); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; to.add(m); own.forEach((q, i) => { q.m = m; q.k = i; q.crust = crust; }); m.count = own.length; return m; };
    const ground = list.filter((q) => spots[q.id].ground), meshes = [make(ground, root), make(list.filter((q) => !spots[q.id].ground), body)], Z = V(0, 0, 1), a = new T.Quaternion(), b = new T.Quaternion();
    const draw1 = (q) => { a.setFromUnitVectors(Z, q.n).multiply(b.setFromAxisAngle(Z, q.turn)); v1.copy(q.at).addScaledVector(q.n, q.out); if (q.rides) { q.rides.updateMatrix(); v1.applyMatrix4(q.rides.matrix); a.premultiply(q.rides.quaternion); } m4.compose(v1, a, v2.setScalar(q.hidden ? 0 : q.r)); q.m.setMatrixAt(q.k, m4); q.m.instanceMatrix.needsUpdate = true; q.crust.setX(q.k, q.rust); q.crust.needsUpdate = true; };
    list.forEach(draw1);
    nuts = { list, of: (id) => list.filter((q) => q.id === id), draw: draw1, meshes };
  }

  // ---------- what the rules of the cars take in their hands ----------
  const { hw } = MEASURES[kind], x = hw - 0.04, lids = burnt || S.truck ? [] : bootLids(S, L, skin, hex, body), d = parts.d0;
  const u = { kind, body, roof: [roof, panes].filter(Boolean), rims: ["w0", "w1", "w2", "w3"].map((id) => parts[id]?.g).filter(Boolean), lids, door: d ? { j: d.g, gap: null, open: -1.05, rest: o.open ? -0.95 : 0 } : null, soot: plain ? soot : null, lamps: ["l0", "l1"].filter((id) => !off(id)).map((id) => spots[id].pin), nose: S.nose + 0.05, seat: S.van ? [0.42, 0.86, 1.02] : [0.36, 0.5, 0.06] };
  root.userData = u;
  root.name = "strip";
  return Object.assign(root, { strip: { S, L, hex, spots, parts, nuts, left, lie, body, skin, glass: glassy, stand, set, off, x, up, panes, roof, dispose() { root.traverse((m) => { if (m.isMesh) m.geometry.dispose(); }); skin.dispose(); glassy.dispose(); } } });
}
// The lid of the boot, or the two doors of a van: the closed one is a part of the body, this one is seen as soon as it opens, with the dark
// behind it.
function bootLids(S, L, skin, hex, body) {
  const { hatch, van, tail, back, crown, belt: B, roof: R } = S;
  const make = (hinge, axis, open, form, gap) => { const j = new T.Group(); j.position.set(...hinge); j.visible = false; j.add(form.move(-hinge[0], -hinge[1], -hinge[2]).mesh(skin)); body.add(j); let g = null; if (gap) { g = gap.mesh(skin, { cast: false }); g.visible = false; body.add(g); } return { j, gap: g, axis, shut: 0, open }; };
  if (van) return [-1, 1].map((s) => make([s * 0.9, 0.42, tail - 0.02], "y", s * -1.9, new Form().add(slab([0.5, B, 1.5, R - 0.04].map((y) => [0.008, s * 0.45, 0.88].map((x) => [abs(x) === 0.45 ? x : s * x, y, tail - 0.012])), [0, 0, -1], 0.04), hex, L.paint).add(soft(0.5, 0.42, 0.05, 0.03), 0x10191c, [0, 0.9, 0, L.dust * 0.6], [s * 0.42, 1.5, tail - 0.03]), s > 0 ? new Form().add(box(1.7, R - 0.56, 0.012), BLACK, [0, 0, 0, 0], [0, (R + 0.48) / 2, tail - 0.012]) : null));
  const a = new Form(), b = new Form();
  if (hatch) { a.add(slab(seq(4, (v) => { const y = mix(B - 0.02, R + 0.01, v), z = mix(back - 0.02, crown - 0.03, v), w = mix(0.76, 0.61, v); return seq(4, (t) => [mix(-w, w, t), y, z]); }), [0, 0.5, -1], 0.03), hex, L.paint); b.add(sheet(seq(1, (v) => { const y = mix(B, R - 0.01, v), z = mix(back - 0.035, crown - 0.045, v), w = mix(0.74, 0.59, v); return [[-w, y, z], [w, y, z]]; }), [0, 0.5, -1]), BLACK, [0, 0, 0, 0]); return [make([0, R + 0.02, crown - 0.02], "x", 1.35, a, b)]; }
  a.add(slab(seq(4, (v) => { const z = mix(tail + 0.04, -1.535, v); return seq(6, (t) => { const x = mix(-0.659, 0.659, t); return [x, brow(S, x, z) + 0.006, z]; }); }), [0, 1, 0], 0.025), hex, L.paint);
  b.add(box(1.31, 0.012, 0.5), BLACK, [0, 0, 0, 0], [0, 0.945, -1.79]);
  return [make([0, 0.93, -1.53], "x", 1.15, a, b)];
}
// Words on its doors and dry leaves on its roof, as the big drawing has them. What is on a door goes with it. Under it the ground is dark, and
// black around one that has burnt: that stays where it is, whoever pushes the car away.
function decals({ hw, hd }, S, o, root, body, parts, burnt, off) {
  const on = (to, draw, at) => { const b = new Batch(); b.name = "car"; b.at(0, 0); draw(b); const g = b.mesh(); if (at) g.position.set(-at.x, -at.y, -at.z); to?.add(g); return g; };
  try {
    on(root, (b) => b.shade(hw * 2, hd * 2, 0.5));
    const z = (S.bonnet[0] + S.bonnet[1]) / 2, lid = parts.hood;
    if (!burnt && o.leaves !== 0) { on(body, (b) => b.mark("leavesA", 0xffffff, 0.05, S.van ? -0.6 : -0.32, 1.1, 1.1, 2, 0.95, S.roof + 0.053)); if (!off("hood")) on(lid?.g || body, (b) => b.mark("leavesB", 0xffffff, -0.1, z - 0.08, 0.7, 0.5, 1, 0.9, brow(S, 0, z) + 0.02), lid?.g.position); }
    if (o.side && S.van) on(body, (b) => { for (const s of [-1, 1]) b.sign(o.side, s * 0.955, 0.86, -0.72, 1.6, undefined, (s * P) / 2); });
    else if (o.side) for (const [id, s] of [["d0", 1], ["d1", -1]]) if (!off(id)) on(parts[id]?.g || body, (b) => b.sign(o.side, s * (reach(S, 0.2, 0.6) + 0.006), 0.42, 0.235, 0.98, undefined, (s * P) / 2), parts[id]?.g.position);
    return burnt ? on(null, (b) => b.mark("soot", 0xffffff, 0, 0, 3.6, 5.4, 0, 0.9, 0.009)) : null;
  } catch { return null; /* A place without these pictures. */ }
}
