// The log at the saw and the boards it becomes. It has an inside: every piece knows where in the log it lay, and rings, grain and
// knots are painted from there. So one knot goes through all the boards, no board looks like the other, and the end of the log
// shows its years. Sawdust is painted with the same brush. What happens with it: sawing.js.
import * as T from "three";
import { U } from "./batch.js";
import { Puppet } from "./palms.js";

const { sin, asin, sqrt, max, min, abs, PI: P } = Math;
// The log is so long, a board so thick, and the slab with the bark at least so thick.
export const LEN = 0.9, TH = 0.026, SLAB = 0.024;
// pale: what grows in spring, late: in autumn, core: the old wood in the middle, rind: the colour of its bark. ring: rings in a metre, how
// clearly they are seen, birch bark or not, and what else: 1 the silver flecks of an oak, 2 the waves of a maple.
const LOOK = {
  plank: { pale: 0xeec07a, late: 0x9c5418, core: 0xc87634, rind: 0xe8bc9c, ring: [84, 0.78, 0, 0] },
  birchplank: { pale: 0xead8b6, late: 0xa87c4a, core: 0xcca472, rind: 0xf4efe4, ring: [80, 0.42, 1, 0] },
  oakplank: { pale: 0xa8784a, late: 0x4c2a14, core: 0x7a4a26, rind: 0xb8a088, ring: [112, 0.66, 0, 1] },
  mapleplank: { pale: 0xecac78, late: 0x9c4a28, core: 0xb86438, rind: 0xc4b0a0, ring: [72, 0.46, 0, 2] },
};

// ---------- the paint ----------
// What a point of it is, see lie: x: how far out the bark is here, y: 0 sawn wood, 1 bark, 2 dust on the table, 3 dust on his glove,
// z: which cut it is seen on (a scar stays where it was made), from 20 on it is an end, w: which piece.
const HEAD = `precision highp sampler2DArray; uniform sampler2DArray tilesMap; uniform vec3 pale, late, core, rind; uniform vec4 knots[3], scars[10], gold, gleam, ring; uniform float cover, seed, axle, reach, warm; varying vec3 vR; varying vec4 vL; float high = 0.;`;
const WOOD = `
  vec3 p = vR, c; float part = vL.y, place = floor(vL.z + .5), round1 = length(p.yz), turn = atan(p.y, p.z); bool butt = place > 15., skin = part > .5 && part < 1.5;
  vec2 bu = vec2(turn * vL.x, p.x) * 1.7 + seed; vec3 B = texture(tilesMap, vec3(bu, 1.)).rgb; vec2 rough = vec2(texture(tilesMap, vec3(bu + vec2(.005, 0.), 1.)).g, texture(tilesMap, vec3(bu + vec2(0., .005), 1.)).g) - B.g;
  float G = texture(tilesMap, vec3(butt ? p.yz * 2.2 : vec2(p.y * 1.5 + p.z * .9, p.x * .5) + seed, 11.)).r, D = texture(tilesMap, vec3(p.xz * 3.1 + seed, 27.)).r;
  // The middle of the tree wanders, and the grain goes around every knot like water around a stone.
  vec2 q = p.yz - vec2(.012 * sin(p.x * 3.3 + seed * 40.), .014 * sin(p.x * 2.1 + seed * 23.)); float eye = 9.;
  for (int i = 0; i < 3; i++) { vec4 n = knots[i]; if (n.z > 0.) { vec2 o = vec2(cos(n.y), -sin(n.y)); float off = dot(p.yz, o), a = atan(off, p.x - n.x), l = length(vec2((p.x - n.x) * .84, off)) / n.z * (1. + .1 * sin(a * 3. + seed * 30.) + .06 * sin(a * 5. - seed * 50.)); q -= o * off * min(.9, .8 / (l * l + .14)); eye = min(eye, l); } }
  float r = length(q), t = r * ring.x + (G - .5) * .7, f = fract(t), wide = fwidth(t), line = mix(smoothstep(.2, .88, f) * smoothstep(1., .92, f), .34, smoothstep(.4, 1.1, wide));
  float broad = .5 + .5 * sin(r * ring.x * 1.37 + G * 1.5 + seed * 20.); c = mix(pale, late, line * ring.y * (.6 + .5 * broad)); c *= .93 + .1 * broad; c = mix(c, core, smoothstep(.062, .018, r) * .42); c *= mix(1., G * 1.5, .5);
  if (ring.w > .5 && ring.w < 1.5) c += pale * .2 * smoothstep(.62, .8, sin(p.x * 61. + G * 9.) * sin(q.x * 190. + p.x * 13.)); else if (ring.w > 1.5) c *= .95 + .07 * sin(p.x * 118. + G * 7. + q.x * 26.);
  float yy = p.y + axle, arc = p.x - sqrt(max(0., reach * reach - yy * yy));
  if (!butt) c *= .975 + .035 * sin(arc * 380.); else c *= .84 - .34 * smoothstep(.93, 1., sin(turn * 3. + seed * 30.)) * smoothstep(.01, .05, r);
  // The knot: dark, with rings of its own, and the wood around it is darker as well.
  vec3 kc = mix(vec3(.05, .015, .006), vec3(.17, .058, .022), .5 + .5 * sin(eye * 11. + G * 5.)) * (.35 + .8 * smoothstep(.05, .5, eye));
  c = mix(c, c * vec3(.66, .4, .22), smoothstep(1.9, .95, eye) * .9); c = mix(c, kc, smoothstep(1.04, .9, eye));
  if (part < .5 && place < 10.) {
    // What the blade has done to it. 1: torn at y, 2: it stuck at y and at z, 3: burnt on the way from y to z.
    vec4 s = scars[int(place)];
    if (s.x > .5 && s.x < 1.5) { float a = smoothstep(.06, .008, abs(arc - s.y)), b = step(.05, sin(arc * 560. + sin(p.y * 90.) * 2.)) * step(.36, G + .2 * sin(p.y * 210.)); c *= mix(vec3(1.), vec3(.5, .32, .2), a * .85); c *= 1. - a * .72 * b; high -= a * b * .0026; }
    else if (s.x > 1.5 && s.x < 2.5) { float a = min(abs(arc - s.y), abs(arc - s.z)); c *= mix(vec3(1.), vec3(.2, .1, .06), smoothstep(.13, .015, a + (G - .5) * .07)); c *= 1. - .94 * smoothstep(.011, .006, a); high -= smoothstep(.013, .005, a) * .007; }
    else if (s.x > 2.5) { float a = smoothstep(s.y - .03, s.y + .02, arc) * smoothstep(s.z + .03, s.z - .02, arc), b = .5 + .5 * sin(arc * 150. + G * 3. + 2.2 * sin(arc * 31. + seed * 40.)); c *= mix(vec3(1.), vec3(.3, .14, .07), a * (.42 + .56 * b * (.55 + .45 * sin(arc * 17. + p.y * 9. + seed * 60.)))); }
  }
  if (skin) {
    c = mix(B, vec3(B.g), .22) * rind * 1.75;
    if (ring.z > .5) { float u = p.x * 88. + seed * 9. + .16 * sin(turn * 9. + p.x * 40.), row = floor(u), a = fract(sin(row * 78.23) * 437.58), dash = sin(turn * (2. + floor(a * 3.)) + a * 50.), b = smoothstep(.5, .86, dash) * smoothstep(.1 + .4 * smoothstep(.5, 1., dash), .04, abs(fract(u) - .5) * (1.7 - a)) * step(.28, a); c = mix(rind * (.66 + .42 * G), vec3(.045, .04, .038), max(b, smoothstep(.62, .3, B.g * 3.) * .5)); high = -b * .002; rough *= .2; }
    // Where a branch was: its pale end in a dark ring. So he sees from the first moment where the knots are.
    c = mix(c, vec3(.035, .018, .01), smoothstep(1.42, 1.2, eye)); vec3 stub = mix(late, pale, .55 + .45 * sin(eye * 19.)) * (.5 + .2 * G); c = mix(c, mix(kc, stub, smoothstep(.04, .26, eye)), smoothstep(1.06, .98, eye)); high += .004 * smoothstep(1.3, 1., eye);
  } else if (part < .5) { float b = smoothstep(.0078, .0062, vL.x - round1); c = mix(c, rind * vec3(.16, .11, .085) * (.5 + G), ring.z > .5 ? b * .8 : b); high -= line * .0002; }
  if (part > 1.5) { float n = D * 1.7 + .12 * sin(p.x * 260.) * sin(p.z * 240.); if (vL.x * cover < 1.02 - min(1., n)) discard; c = mix(pale, late, .22) * (.74 + .4 * n); high = n * .004; }
  diffuseColor.rgb = c;`;
// Two reliefs: the bark takes its from its own picture, the wood from what is painted on it.
const RELIEF = `
  vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition); vec2 ux = dFdx(bu), uy = dFdy(bu), dh = vec2(dFdx(high), dFdy(high));
  if (skin) { vec3 a = cross(sy, normal), b = cross(normal, sx); normal = normalize(normal - ((a * ux.x + b * uy.x) * rough.x + (a * ux.y + b * uy.y) * rough.y) * 1.6 / max(1e-9, dot(sx, a))); }
  vec3 r1 = cross(sy, normal), r2 = cross(normal, sx); float det = dot(sx, r1);
  normal = normalize(abs(det) * normal - sign(det) * (dh.x * r1 + dh.y * r2));`;
// gold: that piece glows as much. gleam: a light runs over it.
const GLOW = `
  totalEmissiveRadiance += diffuseColor.rgb * vec3(.95, .56, .22) * max(0., dot(normal, normalize((viewMatrix * vec4(0., 1., 0., 0.)).xyz))) * warm;
  if (part < 1.5 && abs(vL.w - gold.x) < .5) { float edge = skin ? .8 : smoothstep(.024, .004, vL.x - round1), beat = .72 + .28 * sin(gold.z * 4.4 - p.x * 5.); diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.12, .74, .26), gold.y); totalEmissiveRadiance += vec3(1., .47, .05) * gold.y * beat * (.07 + 1.1 * edge); }
  if (part < 1.5 && abs(vL.w - gleam.x) < .5) { float g = (p.x + p.y * .8 - gleam.y) / .03; totalEmissiveRadiance += vec3(1., .74, .36) * exp(-g * g) * gleam.z; }`;
// The paints are kept: another one would have to be mixed anew every time he comes. There are never more than three logs at once.
const POTS = [];
function pot() {
  const old = POTS.find((m) => !m.userData.used);
  if (old) { old.userData.used = true; return old; }
  const uni = { pale: { value: new T.Color() }, late: { value: new T.Color() }, core: { value: new T.Color() }, rind: { value: new T.Color() }, knots: { value: Array.from({ length: 3 }, () => new T.Vector4()) }, scars: { value: Array.from({ length: 10 }, () => new T.Vector4()) }, gold: { value: new T.Vector4(-9) }, gleam: { value: new T.Vector4(-9) }, ring: { value: new T.Vector4() }, cover: { value: 0 }, seed: { value: 0 }, axle: { value: 0 }, reach: { value: 0.4 }, warm: { value: 0.3 } };
  const m = new T.MeshLambertMaterial();
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, uni, { tilesMap: U.tilesMap });
    sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nattribute vec3 rest; attribute vec4 lie; uniform float cover; varying vec3 vR; varying vec4 vL;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvR = rest; vL = lie; if (lie.y > 1.5 && lie.y < 2.5) transformed.y *= cover;");
    sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\n" + HEAD).replace("#include <map_fragment>", WOOD).replace("#include <normal_fragment_begin>", "#include <normal_fragment_begin>" + RELIEF).replace("#include <emissivemap_fragment>", GLOW);
  };
  m.customProgramCacheKey = () => "timber";
  m.userData = { used: true, uni };
  POTS.push(m);
  return m;
}
// A paint for this wood, and back into the cupboard with it.
export function mix(k, seed = Math.random()) {
  const m = pot(), { uni } = m.userData, look = LOOK[k];
  for (const n of ["pale", "late", "core", "rind"]) uni[n].value.setHex(look[n]);
  for (const v of [...uni.knots.value, ...uni.scars.value]) v.set(0, 0, 0, 0);
  uni.ring.value.set(...look.ring); uni.seed.value = seed; uni.cover.value = 0; uni.gold.value.set(-9, 0, 0, 0); uni.gleam.value.set(-9, 0, 0, 0);
  return m;
}
export const wipe = (m) => { m.userData.used = false; };

// ---------- a log ----------
// m: so many boards he saws out of it, spare: there is one more in it. Its slices from the front to the back: a slab of bark, the boards,
// a slab. edges: where they end, seen from its middle.
export const cutsOf = (m, spare) => { const n = m + (spare ? 1 : 0), half = (n * TH) / 2, R = half + max(SLAB, 0.066 - half); return { R, boards: n, edges: [R, ...Array.from({ length: n + 1 }, (_, i) => half - i * TH), -R] }; };
const JOINTS = 14, NONE = 12, END = 20, BARK = 30, MARK = 9;
// What all pieces of a log have in common: how far out its bark is, where a point of it lies, and how its corners are woven together.
function loom(b, lie, R, i, seed, corners, faces) {
  const q = b.buffer("solid"), WHITE = [1, 1, 1];
  q.need(corners, faces * 3);
  // No tree is quite round, and its foot is thicker.
  const out = (x, s) => R * (1 + 0.02 * sin(x * 8 + seed * 9 + s * 2) + 0.012 * sin(x * 19 + seed * 31 - s) + 0.022 * x);
  // Above and below are not the same: where they meet at the very front and at the very back, they do.
  const spot = (x, s, z) => { const u = abs(z / R) ** 3, even = (out(x, 1) + out(x, -1)) / 2, r = out(x, s) * (1 - u) + even * u, w = abs(z) > R * 0.999 ? Math.sign(z) * even : max(-r, min(r, z)); return [x, s * sqrt(max(0, r * r - w * w)), w, r]; };
  const v = ([x, y, z, r], N, kind, place) => { lie.push(r, kind, place, i); return b.vert(q, x, y, z, ...N, 0, 0, WHITE, 0); };
  // Whichever way around: it is seen from the side its normal looks to.
  const tri = (A, B, C) => { const g = q.pos, h = q.nor, e = [0, 1, 2].map((j) => g[B * 3 + j] - g[A * 3 + j]), f = [0, 1, 2].map((j) => g[C * 3 + j] - g[A * 3 + j]), d = (e[1] * f[2] - e[2] * f[1]) * h[A * 4] + (e[2] * f[0] - e[0] * f[2]) * h[A * 4 + 1] + (e[0] * f[1] - e[1] * f[0]) * h[A * 4 + 2]; q.idx[q.i++] = A; q.idx[q.i++] = d < 0 ? C : B; q.idx[q.i++] = d < 0 ? B : C; };
  const skin = (rows) => { for (let j = 1; j < rows.length; j++) for (let l = 1; l < rows[j].length; l++) { const [A, B, C, D] = [rows[j - 1][l - 1], rows[j - 1][l], rows[j][l], rows[j][l - 1]]; tri(A, B, C); tri(A, C, D); } };
  return { v, skin, spot };
}
// One slice, between two cuts: bark above and below, two sawn faces, two ends. It has joints along its length, so that it can bend.
function slice(b, lie, { R, edges }, i, seed, joints = JOINTS) {
  const c = edges[i], a = edges[i + 1], first = i === 0, last = i === edges.length - 2, n = first || last ? 8 : 2, L = LEN / 2, { v, skin, spot } = loom(b, lie, R, i, seed, (joints + 1) * (n + 3) * 2 + (n + 1) * 4, joints * (n + 2) * 4 + n * 4);
  const xs = Array.from({ length: joints + 1 }, (_, j) => -L + (LEN * j) / joints), fa = asin(max(-1, a / R)), fc = asin(min(1, c / R)), zs = Array.from({ length: n + 1 }, (_, j) => R * sin(fa + ((fc - fa) * j) / n));
  for (const s of [1, -1]) skin(xs.map((x) => zs.map((z) => { const p = spot(x, s, z); return v(p, [0, p[1] / p[3], p[2] / p[3]], 1, BARK); })));
  for (const [z, s, place, on] of [[c, 1, i, !first], [a, -1, i + 1, !last]]) if (on) skin(xs.map((x) => [-1, 1].map((e) => v(spot(x, e, z), [0, 0, s], 0, place))));
  for (const s of [-1, 1]) skin(zs.map((z) => [-1, 1].map((e) => v(spot(s * L, e, z), [s, 0, 0], 0, END))));
}
// One end of a board that has broken at x, s: which of both. Where it gave way it has teeth.
const TEETH = [0.5, -0.8, 0.3, -0.2, 1, -0.5, 0.2, -1, 0.1, 0.6, -0.4];
function half(b, lie, { R, edges }, i, seed, s, x) {
  const n = TEETH.length, { v, skin, spot } = loom(b, lie, R, i, seed, n * 8 + 8, (n - 1) * 8 + 4), at = (j, z, broken) => { const X = broken ? x + TEETH[j] * 0.034 : (s * LEN) / 2, [, h, w, r] = spot(X, 1, z); return [X, h * ((2 * j) / (n - 1) - 1), w, r]; }, rows = TEETH.map((_, j) => j), both = [edges[i], edges[i + 1]];
  both.forEach((z, k) => skin([0, 1].map((t) => rows.map((j) => v(at(j, z, t), [0, 0, k ? -1 : 1], 0, i + k)))));
  for (const t of [0, 1]) skin(both.map((z) => rows.map((j) => v(at(j, z, t), [t ? -s : s, 0, 0], 0, t ? NONE : END))));
  for (const e of [-1, 1]) skin(both.map((z) => [0, 1].map((t) => v(at(e < 0 ? 0 : n - 1, z, t), [0, e, 0], 1, BARK))));
}
const setKnots = (uni, knots) => uni.knots.value.forEach((v, i) => { const n = knots[i]; if (n) v.set(n.x * LEN - LEN / 2 + (n.off || 0), (i % 2 ? -1 : 1) * (0.16 + 0.24 * ((n.x * 37) % 1)), n.w * LEN * 0.6, 0); });
// So that the paint finds every corner: where in the tree it was, and what it is.
const told = (g, rest, lie) => { g.setAttribute("rest", new T.BufferAttribute(rest, 3)); g.setAttribute("lie", new T.BufferAttribute(new Float32Array(lie), 4)); };
// No bark is left on it: sawn wood on all sides.
const plane = (a, from, to) => { for (let v = from; v < to; v++) { a[v * 4] += 0.012; if (a[v * 4 + 1] === 1) { a[v * 4 + 1] = 0; a[v * 4 + 2] = NONE; } } };
export class Timber extends Puppet {
  constructor(k, m, spare, knots, { axle, reach }) {
    const cuts = cutsOf(m, spare), lie = [], seed = Math.random(), mat = mix(k, seed), { uni } = mat.userData;
    super(cuts.edges.slice(1).map((_, i) => (b) => slice(b, lie, cuts, i, seed)), { mat });
    Object.assign(this, cuts, { m, uni, mat, seed, bows: [] });
    told(this.mesh.geometry, this.rest.slice(), lie);
    uni.axle.value = axle + cuts.R; uni.reach.value = reach;
    // x: where along it, w: how wide, as told by rip.js. The branch goes right through the tree, a little slanting.
    setKnots(uni, knots);
    for (let i = 0; i < this.n; i++) this.hide(i);
  }
  // A board gets straight edges: its bark comes off.
  trim(i) { const { lie } = this.mesh.geometry.attributes; plane(lie.array, this.from[i], this.from[i + 1]); lie.needsUpdate = true; }
  // What happened on this cut, and where along the log: see scars above.
  scar(cut, kind, from = 0, to = 0) { this.uni.scars.value[cut].set({ rough: 1, stuck: 2, burnt: 3 }[kind] || 0, from, to, 1); }
  // f(x): so far it gives way there, towards him. Its foot stands on the table and stays behind, its upper edge goes ahead.
  bend(i, f) { this.bows[i] = f || null; }
  set(i, m) {
    const f = this.bows?.[i];
    if (!f) return super.set(i, m);
    const { rest: R, lay: N } = this, a = this.from[i], b = this.from[i + 1], z = R.slice(a * 3, b * 3), n = N.slice(a * 4, b * 4);
    for (let v = a; v < b; v++) { const x = R[v * 3], up = 0.55 + (0.6 * R[v * 3 + 1]) / this.R, d = f(x) * up, e = (f(x + 0.01) * up - d) / 0.01; R[v * 3 + 2] += d; N[v * 4] = max(-127, min(127, N[v * 4] - e * N[v * 4 + 2])); }
    super.set(i, m);
    R.set(z, a * 3); N.set(n, a * 4);
  }
  dispose() { wipe(this.mat); super.dispose(); }
}
// Board i of a log, broken at x: its two ends, each of them goes its own way. They are painted with what is painted on the log.
export class Halves extends Puppet {
  constructor(L, i, x) { const lie = []; super([-1, 1].map((s) => (b) => half(b, lie, L, i, L.seed, s, x)), { mat: L.mat }); this.mid = (L.edges[i] + L.edges[i + 1]) / 2; told(this.mesh.geometry, this.rest.slice(), lie); }
}
// More boards than one log has, each of them around its own middle: n good ones, then bad ones, then those he gets on top. What is bad is burnt,
// what is on top can shine: uni.gold as in the log.
export const TOP = 2;
export class Stack extends Puppet {
  constructor(k, n, bad, more, knots) {
    const all = n + bad + more, cuts = cutsOf(6, true), lie = [], seed = Math.random(), mat = mix(k, seed), { uni } = mat.userData, which = (j) => 1 + ((j * 3 + 2) % cuts.boards);
    super(Array.from({ length: all }, (_, j) => (b) => slice(b, lie, cuts, which(j), seed, 2)), { mat });
    const rest = this.rest.slice();
    for (let j = 0; j < all; j++) {
      const i = which(j), mid = (cuts.edges[i] + cuts.edges[i + 1]) / 2;
      // Each of them comes from another place of the tree, so none is like the one beside it.
      for (let v = this.from[j]; v < this.from[j + 1]; v++) { rest[v * 3] = rest[v * 3] * (j % 2 ? -1 : 1) + ((j * 0.37) % 1.7) * (j > 1); this.rest[v * 3 + 2] -= mid; lie[v * 4 + 3] = j < n + bad ? 0 : TOP; if (j >= n && j < n + bad && lie[v * 4 + 2] < MARK) lie[v * 4 + 2] = MARK; }
      plane(lie, this.from[j], this.from[j + 1]);
      this.hide(j);
    }
    told(this.mesh.geometry, rest, lie);
    Object.assign(this, { uni, mat });
    uni.axle.value = cuts.R; uni.scars.value[MARK].set(3, -9, 9, 1); uni.gold.value.x = TOP;
    setKnots(uni, knots);
  }
  dispose() { wipe(this.mat); super.dispose(); }
}

// ---------- sawdust that lies ----------
// thick(x, z): how much of it lies there, from 0 to 1, up(x, z): how high. kind: 2 on the table, 3 on something else. It gathers as cover
// grows.
export function drift(mat, [x0, z0, x1, z1], [nx, nz], thick, up, kind = 2) {
  const g = new T.PlaneGeometry(x1 - x0, z1 - z0, nx, nz).rotateX(-P / 2).translate((x0 + x1) / 2, 0, (z0 + z1) / 2), p = g.attributes.position, lie = new Float32Array(p.count * 4);
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i); p.setY(i, up(x, z)); lie[i * 4] = thick(x, z); lie[i * 4 + 1] = kind; }
  g.computeVertexNormals();
  g.deleteAttribute("uv");
  g.setAttribute("rest", new T.BufferAttribute(p.array.slice(), 3));
  g.setAttribute("lie", new T.BufferAttribute(lie, 4));
  const m = new T.Mesh(g, mat);
  m.receiveShadow = true;
  m.frustumCulled = false;
  return m;
}
