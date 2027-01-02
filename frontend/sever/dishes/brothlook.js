// The broth: how it looks and what his hands do with it. The rules: broth.js, his kitchen: ../kitchen.js.
import * as T from "three";
import { BOWL, POT, bowl, ladle, pot, slop } from "../cookware.js";
import { voice } from "../craftsound.js";
import { ease, span } from "../deeds.js";
import { apart, rand } from "../dice.js";
import { SPLINE, back, dye, lin, net } from "../gloss.js";
import { FIRES, STAND, TOP } from "../hob.js";
import { MAIN, SIDE, anew, over } from "../kitchen.js";
import { EU } from "../layers.js";
import { V } from "../palms.js";
import { more } from "../sound.js";
import { DEPTH, LOAD, RISE, SCOOP, WIDE, begin, carries, fill, simmer, thick, worth } from "./broth.js";

const P = Math.PI, { sin, cos, max, min, abs, hypot, exp, floor, sqrt } = Math, clamp = (v, a = 0, b = 1) => max(a, min(b, v)), M = 0.001, UP = V(0, 1, 0), rnd = (a, b) => a + Math.random() * (b - a), wob = (v) => (rand() - 0.5) * v;
// The net over the pot: so many squares, and how large it is, a little larger than the pot.
const N = 50, SIZE = 0.296, CELL = SIZE / N, SEEN = 0.1452;

// ---------- paints ----------
const NET = `uniform sampler2D sheet; ${SPLINE} vec4 lies(vec2 p) { return spline(sheet, p / ${SIZE.toFixed(4)} + .5, ${N}.); }`, NONE = "vec4 lies(vec2 p) { return vec4(0.); }";
// The broth: dull and grey at first, later clear and golden, with eyes of fat on it, and foam where the net says so: how thick, how far it has drifted since it came up, and how high the broth
// stands. clear: from 0 to 1, dull: how much foam has sunk into it, froth: how white it rises, hot: how hard it boils. wide: as wide as the vessel is there.
const broth = (name, lies) => dye(name, {
  transparent: true, uni: { sheet: null, clear: 0, dull: 0, froth: 0, hot: 0, wide: SEEN, stir: new T.Vector3(0, 0, 0) }, vertex: "varying vec2 vG; " + lies, place: "vG = position.xz; transformed.y += lies(position.xz).a * .001;",
  head: "uniform float clear, dull, froth, hot, wide; uniform vec3 stir; varying vec2 vG; float scum = 0., shine = 1.; " + lies,
  paint: `
    // Where the foam lies is bent a little: no heap of it is round.
    float e = .0036, R = length(vG) / wide; vec2 bent = vG + .03 * (vec2(texture2D(hills, vG / .17 * 1.1 + .21).r, texture2D(hills, vG / .17 * 1.1 + .71).r) - .5) + .006 * (texture2D(hills, vG / .17 * 2.1).gr - .5); vec4 A = lies(bent), X = lies(bent + vec2(e, 0.)), Z = lies(bent + vec2(0., e)); vec2 q = clamp(vec2(A.a - X.a, A.a - Z.a) / (e * 1000.), -1.2, 1.2), g = vG + A.gb * .001 * (1. - smoothstep(.0, .12, froth)); vec4 G = texture2D(hills, vG / .17 * .9 + vec2(.011, .007) * t), F0 = texture2D(hills, g / .17 * 1.3 + .6), F = froth3(g);
    float good = clear * (1. - .85 * smoothstep(.05, .55, dull)), mud = smoothstep(.25, .75, G.r);
    // Deep in the middle, pale at the wall.
    vec3 gold = mix(${lin(0x8a4706)}, ${lin(0xcd861a)}, smoothstep(.05, 1., R * .82 + .18 * G.r)), grey = mix(${lin(0x6f5f47)}, ${lin(0x978769)}, mud), c = mix(grey, gold, good); float a = mix(.97, .84, good);
    // Eyes of fat: they drift, every one of them has a bright edge.
    vec2 curl = .0034 * vec2(sin(vG.y * 83. + 1.) + .6 * sin(vG.x * 51. + vG.y * 37.), cos(vG.x * 77.) + .6 * sin(vG.y * 47. - vG.x * 29.)), d1 = vG + vec2(.0021, .0014) * t + curl, d2 = vG * 1.03 + vec2(-.0016, .0019) * t - curl * .8; vec4 o = beads(d1, .026, .46 * clear, 0.), o2 = beads(d2 + .05, .0125, .5 * clear, 0.); float eye2 = max(o.w, o2.w), l = o.w > o2.w ? length(o.xy) : length(o2.xy), brim = smoothstep(.7, .9, l) * smoothstep(1.03, .96, l) * eye2; vec2 od = o.w > o2.w ? o.xy : o2.xy;
    c = mix(c, c * 1.22 + ${lin(0xffb52e)} * .07, eye2 * (1. - brim)); c += ${lin(0xffd98a)} * brim * .3 * (.35 + .65 * good);
    // It boils: domes come up in the middle and burst.
    vec4 b = beads(vG + .01, .03, hot * smoothstep(.95, .25, R), 2.1), b2 = beads(vG + .04, .0145, hot * 1.1 * smoothstep(1., .35, R), 3.); vec2 dome = b.xy * b.w * smoothstep(0., .9, length(b.xy)) + b2.xy * b2.w * .8;
    vec2 ring = vG - stir.xy; float far = length(ring), wave = sin(far * 420. - t * 21.) * exp(-far * 26.) * stir.z; q += normalize(ring + 1e-5) * wave * .24;
    vec2 s = ripple(vG) * (.014 + .05 * hot); lie = vec3(-q.x + s.x - dome.x * .75 - od.x * eye2 * .1, 0., -q.y + s.y - dome.y * .75 - od.y * eye2 * .1);
    c = mix(c, c * 1.25 + .02, max(b.w, b2.w) * .5); gloss = .07;
    // ---------- the foam ----------
    // Creamy on its hills, thin and grey where it ends, fine as snow, with a bubble here and there; only what rises all at once is made of large ones.
    float h = A.r + froth * (4. + 5. * F0.r), rag = ((F0.r - .5) * 1.5 + (F0.g - .5) * .8) * max(clamp(A.r, 0., 1.), smoothstep(.05, .4, froth)), thin = smoothstep(.1, .9, h) * smoothstep(3., .6, h); scum = smoothstep(.34, 1.25, h + rag * smoothstep(0., .7, h) * smoothstep(5., 1., h)); vec4 w = beads(g + .02, .021, .9 * froth, 1.3), tiny = beads(g + .07, .0054, .5 * thin * max(0., 1. - froth * 6.), 0.); float rd = length(w.xy), much = .3 + .7 * clamp(froth * 4., 0., 1.);
    vec2 snow = texture2D(slopes, g / .17 * 2.6 + .6).rg - .5; vec3 f = mix(${lin(0xa4916f)}, ${lin(0xe9dcc0)}, smoothstep(.5, 3.2, h + rag)); f = mix(f, ${lin(0xf5e9cf)}, clamp(froth * 2.2, 0., .9)); f *= mix(1., F.z, much) * (.9 + .2 * F0.g); f = mix(f, f * 1.08 + .02, w.w * (1. - smoothstep(.6, 1., rd))); f *= 1. - .16 * w.w * smoothstep(.7, .98, rd);
    c = mix(c * (1. - .22 * smoothstep(.0, .5, h)), f, scum); c = mix(c, ${lin(0xd9cbb0)} * (.7 + .5 * tiny.z), tiny.w * (1. - scum) * .7); a = mix(a, 1., scum); gloss = mix(gloss, .46, scum); shine = mix(1., .22, scum);
    vec2 fq = clamp(vec2(A.r - X.r, A.r - Z.r) / (e * 1000.), -1.2, 1.2); lie = mix(lie - vec3(tiny.x, 0., tiny.y) * tiny.w * .4, vec3(-fq.x * .8 - q.x * .2 - F.x * .5 * much - w.x * w.w * .6, 0., -fq.y * .8 - q.y * .2 - F.y * .5 * much - w.y * w.w * .6) + vec3(snow.x, 0., snow.y) * .16 * (1. - froth), scum);
    diffuseColor = vec4(c, a * smoothstep(1., .995, R));`,
  light: "vec3 m = mirror(normal, eye, mix(.16, .35, scum)) * sheen(normal, eye, .085) * shine; totalEmissiveRadiance += m + diffuseColor.rgb * mix(.07, .1 * clear, 1. - scum); diffuseColor.a = max(diffuseColor.a, min(1., (m.r + m.g) * .5) * step(R, .99));",
});
// Foam in his ladle and in the little bowl. It is stretched as it grows, so it leans beside the axes of the world.
const clot = () => dye("clot", {
  flat: "normal = normalize(normal - mat3(viewMatrix) * lie);", uni: { sheet: null }, vertex: "varying vec3 vL; varying vec3 vO;", place: "vL = mat3(modelMatrix) * position; vO = normal;", head: "varying vec3 vL; varying vec3 vO;",
  paint: `vec2 g = vL.xz + vL.y * .7; vec4 F = froth3(g), F0 = texture2D(hills, g / .17 * 1.3), w = beads(g + .02, .0125, .5, 0.); vec2 snow = texture2D(slopes, g / .17 * 2.6).rg - .5; vec3 f = mix(${lin(0xbfae90)}, ${lin(0xebe0ca)}, F0.r * .5 + .5 * clamp(vO.y, 0., 1.)) * mix(1., F.z, .35) * (.9 + .2 * F0.g); f *= 1. - .14 * w.w * smoothstep(.7, .98, length(w.xy)); lie = vec3(snow.x, 0., snow.y) * .3 - vec3(F.x, 0., F.y) * .2 - vec3(w.x, 0., w.y) * w.w * .45; gloss = .46; diffuseColor = vec4(f, 1.);`,
  light: "totalEmissiveRadiance += mirror(normal, eye, .4) * sheen(normal, eye, .04) * .3 + diffuseColor.rgb * .08;",
});
// What has run over the rim: it comes down the wall of the pot in tongues. down: how far.
const drip = () => dye("drip", {
  side: T.DoubleSide, uni: { sheet: null, down: 0 }, vertex: "varying vec3 vL;", place: "vL = position;", head: "uniform float down; varying vec3 vL;",
  paint: `float a = atan(vL.x, vL.z), n = texture2D(hills, vec2(a * .62, .2)).r * .62 + texture2D(hills, vec2(a * 1.7 + .3, .6)).r * .38, low = .075 - .165 * smoothstep(0., 1., down) * smoothstep(.3, .78, n); if (vL.y < low) discard; vec2 g = vec2(a * .15, vL.y); vec4 F = froth3(g); vec3 f = mix(${lin(0xbcab8c)}, ${lin(0xf3ead7)}, smoothstep(0., .05, vL.y - low)) * F.z; lie = vec3(-F.x, F.y, 0.) * .4; gloss = .35; diffuseColor = vec4(f, 1.);`,
  light: "totalEmissiveRadiance += mirror(normal, eye, .4) * sheen(normal, eye, .05) * .5 + diffuseColor.rgb * .06;",
});
// Meat that has boiled for a long time: brown threads, and a seam of fat.
const boiled = () => dye("boiled", {
  uni: { sheet: null }, vertex: "varying vec3 vL;", place: "vL = position;", head: "varying vec3 vL;",
  paint: `vec2 g = vec2(vL.x, vL.z + vL.y * .8) * .03 / .17; vec4 G = texture2D(hills, g * vec2(1.3, 2.6) + .2), H = texture2D(hills, g * 6.); float fat = smoothstep(.1, .02, abs(vL.z - .25 + .2 * sin(vL.x * 3.) + (G.r - .5) * .3)); vec3 c = mix(${lin(0x74482e)}, ${lin(0xbb8459)}, G.b * .9 + (H.r - .5) * .3) * (.84 + .16 * smoothstep(.1, .4, G.b)); c = mix(c, ${lin(0xd2ab7c)}, fat * .55); vec2 s = texture2D(slopes, g * vec2(1.3, 2.6) + .2).ba - .5; lie = vec3(s.x, s.y * .5, s.y) * .5; gloss = .3; diffuseColor = vec4(c, 1.);`,
  light: "totalEmissiveRadiance += mirror(normal, eye, .25) * sheen(normal, eye, .045) * .8 + diffuseColor.rgb * .06;",
});
// Carrot in slices, a leaf of bay: what gives it its smell.
const root = () => dye("root", {
  uni: { sheet: null }, vertex: "varying vec3 vL;", place: "vL = position;", head: "varying vec3 vL;",
  paint: `float r = length(vL.xz), a = atan(vL.x, vL.z); vec4 H = texture2D(hills, vL.xz * .21 + .4); vec3 c = mix(${lin(0xf2962e)}, ${lin(0xe06a12)}, smoothstep(.3, .62, r + .05 * sin(a * 7.))); c = mix(c, ${lin(0xf8b85a)}, smoothstep(.36, .1, r) * .7); c *= .9 + .2 * H.g; c = mix(c, c * .8, smoothstep(.03, .0, abs(r - .5 - .04 * sin(a * 7.)))); gloss = .22; diffuseColor = vec4(c, 1.);`,
  light: "totalEmissiveRadiance += mirror(normal, eye, .15) * sheen(normal, eye, .05) + diffuseColor.rgb * .1;",
});

// ---------- shapes ----------
const disc = (r, rings, n) => { const pos = [], nor = [], idx = []; for (let i = 0; i <= rings; i++) for (let j = 0; j <= n; j++) { const a = (j / n) * 2 * P, q = (i / rings) * r; pos.push(sin(a) * q, 0, cos(a) * q); nor.push(0, 1, 0); } for (let i = 0; i < rings; i++) for (let j = 0; j < n; j++) { const a = i * (n + 1) + j, b = a + n + 1; if (i) idx.push(a, b, a + 1); idx.push(a + 1, b, b + 1); } const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(pos, 3)); g.setAttribute("normal", new T.Float32BufferAttribute(nor, 3)); g.setIndex(idx); return g; };
const lump = (seed) => { const g = new T.IcosahedronGeometry(1, 3), p = g.attributes.position, v = V(); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const b = max(abs(v.x), abs(v.y), abs(v.z)), k = (0.78 + 0.22 / b) * (1 + 0.1 * sin(v.x * 4 + seed) + 0.08 * sin(v.z * 6 - seed * 2) + 0.05 * sin(v.y * 9 + seed)); v.multiplyScalar(k * 0.86); p.setXYZ(i, v.x, v.y, v.z); } const s = mend(g); s.computeVertexNormals(); return s; };
// An icosahedron knows nothing of its neighbours: corners at the same place become one.
function mend(g) { const p = g.attributes.position, had = new Map(), pos = [], idx = []; for (let i = 0; i < p.count; i++) { const key = [p.getX(i), p.getY(i), p.getZ(i)].map((v) => Math.round(v * 1e4)).join(); let j = had.get(key); if (j === undefined) { had.set(key, (j = pos.length / 3)); pos.push(p.getX(i), p.getY(i), p.getZ(i)); } idx.push(j); } const q = new T.BufferGeometry(); q.setAttribute("position", new T.Float32BufferAttribute(pos, 3)); q.setIndex(idx); g.dispose(); return q; }
// A heap of foam: as wide and as high as one, and no half ball.
const heaped = () => { const g = new T.SphereGeometry(1, 30, 11, 0, 2 * P, 0, P / 2), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), a = Math.atan2(z, x), r = hypot(x, z), k = 1 + 0.05 * sin(a * 3 + 1) + 0.035 * sin(a * 5 + 2.6), b = y * (0.74 + 0.2 * sin(x * 3.1 + 0.6) * sin(z * 2.7 - 0.5) + 0.12 * sin(x * 5.3 + z * 4.1) + 0.1 * (1 - r)); p.setXYZ(i, x * k, b, z * k); } g.computeVertexNormals(); return g; };
const coin = () => new T.LatheGeometry([[0, -0.5], [0.94, -0.5], [1, -0.3], [1, 0.3], [0.94, 0.5], [0, 0.5]].map(([r, y]) => new T.Vector2(r, y)), 22);
const many = (geo, mat, list) => { const m = new T.InstancedMesh(geo, mat, list.length), X = new T.Matrix4(); list.forEach(([p, q, s], i) => m.setMatrixAt(i, X.compose(V(...p), q, Array.isArray(s) ? V(...s) : V(s, s, s)))); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; return m; };

// ---------- what can be heard ----------
more(({ tone, hiss, rnd: r, sfx }) => ({
  // The ladle goes through the foam, and the foam falls into the little bowl.
  "broth-skim"(t, v) { hiss(t, 0.13, r(700, 1000), 0.16 * v, { attack: 0.04, bend: 1.4, q: 0.9 }); hiss(t, 0.1, 3200, 0.05 * v, { attack: 0.03 }); tone(r(300, 420), t + 0.03, 0.07, 0.05 * v, "sine", sfx(), 0.01, 1.4); },
  "broth-foam"(t, v) { hiss(t, 0.12, 700, 0.4 * v, { type: "lowpass", attack: 0.01, bend: 0.5 }); tone(190, t, 0.09, 0.24 * v, "sine", sfx(), 0.004, 0.55); for (let i = 0; i < 5; i++) tone(r(500, 900), t + 0.03 + i * 0.025 + r(0, 0.02), 0.03, 0.03 * v, "sine", sfx(), 0.003, 1.5); },
  // It rises: faster and higher, like a kettle that wants to say something.
  "broth-rise"(t, v) { hiss(t, 1.5, 420, 0.34 * v, { type: "lowpass", attack: 0.9, bend: 3 }); for (let i = 0; i < 16; i++) { const a = t + 0.1 + 1.3 * (i / 16) ** 0.8; tone(r(190, 320) * (1 + i * 0.05), a, 0.06, 0.1 * v, "sine", sfx(), 0.006, 1.5); } },
  // It runs over into the fire.
  "broth-over"(t, v) { hiss(t, 1.3, 3000, 0.66 * v, { attack: 0.02, bend: 0.55, q: 0.5, wet: 0.25 }); hiss(t, 0.9, 5600, 0.26 * v, { attack: 0.02, bend: 0.5 }); tone(120, t, 0.16, 0.4 * v, "sine", sfx(), 0.005, 0.6); for (let i = 0; i < 9; i++) hiss(t + 0.05 + r(0, 0.9), 0.03, r(1500, 4200), 0.24 * v); },
  "broth-calm"(t, v) { hiss(t, 0.7, 900, 0.22 * v, { attack: 0.05, bend: 0.4, type: "lowpass" }); for (const [f, d] of [[523, 0.05], [784, 0.14]]) tone(f, t + d, 0.4, 0.05 * v, "sine", sfx(), 0.01); },
  "broth-clear"(t, v) { for (const [f, d] of [[659, 0], [988, 0.1], [1319, 0.2]]) tone(f, t + d, 0.8, 0.055 * v, "sine", sfx(), 0.01); },
  "broth-drop"(t, v) { tone(r(700, 900), t, 0.03, 0.09 * v, "sine", sfx(), 0.003, 1.4); hiss(t + 0.06, 0.22, 4200, 0.3 * v, { attack: 0.005, bend: 1.2 }); },
}));

// ---------- his hands at it ----------
export function cook(K, o) {
  const { k, S } = K, q = begin({ soft: o.first, brief: o.brief, dice: o.dice || Math.random }), a0 = FIRES[MAIN], map = net(N), paints = [broth("broth", NET), broth("ladleful", NONE), broth("bowlful", NONE), clot(), boiled(), root(), drip()], [soup, small, dish2, foam, beef, carrot, wet] = paints, uni = soup.userData.uni; uni.sheet.value = map.tex;
  // ---------- what stands there ----------
  const g = new T.Group(), home = K.at(a0, STAND, 0), deep = POT.deep, face = new T.Mesh(disc(SEEN, 26, 72), soup); face.renderOrder = 2; face.frustumCulled = false; face.receiveShadow = true; face.position.y = deep;
  const meat = many(lump(2), beef, apart(641, () => Array.from({ length: 6 }, (_, i) => { const a = i * 1.05 + wob(0.4), r = i ? 0.05 + rand() * 0.036 : 0.012; return [[cos(a) * r, deep - 0.026 + wob(0.008), sin(a) * r], EU(wob(0.7), rand() * 6, wob(0.7)), [0.03 + wob(0.01), 0.02 + wob(0.004), 0.025 + wob(0.008)]]; }))), coins = many(coin(), carrot, apart(643, () => Array.from({ length: 9 }, (_, i) => { const a = i * 0.72 + wob(0.3), r = 0.04 + rand() * 0.078; return [[cos(a) * r, deep - 0.012 + wob(0.006), sin(a) * r], EU(wob(0.5), rand() * 6, wob(0.5)), [0.0145 + wob(0.004), 0.0055, 0.0145 + wob(0.004)]]; })));
  g.add(pot(), meat, coins, face); g.position.copy(home); K.put(g); K.fire(MAIN, 0.85, "pot"); K.cover(SIDE);
  const bin = slop(), heap = new T.Mesh(heaped(), foam), own = bowl(), spoon = ladle(), cap = new T.Mesh(heap.geometry, foam), full = new T.Mesh(disc(0.0435, 5, 30), small), filled = new T.Mesh(disc(BOWL.wide, 8, 48), dish2);
  const BIN = K.at(a0 - 0.345, TOP, 0.1); K.stands(bin, a0 - 0.345, TOP, 0.1); heap.visible = false; K.put(heap);
  const serving = new T.Group(); serving.add(own, filled); serving.position.copy(K.at(0.27, STAND, 0.11)); serving.quaternion.copy(K.F.q); K.put(serving); filled.visible = false; filled.renderOrder = full.renderOrder = 3;
  const bits = many(lump(5), beef, [[[-0.03, 0, 0.012], EU(0.3, 0.4, 0.2), [0.03, 0.021, 0.024]], [[0.034, 0, -0.022], EU(-0.2, 2.1, 0.3), [0.027, 0.019, 0.023]], [[0.012, 0, 0.045], EU(0.2, 4, -0.2), [0.021, 0.016, 0.019]]]), slices = many(coin(), carrot, [[[0.05, 0, 0.03], EU(0.16, 0, 0.1), [0.0145, 0.005, 0.0145]], [[-0.012, 0, -0.05], EU(-0.1, 1, 0.14), [0.0155, 0.005, 0.0155]], [[-0.06, 0, -0.02], EU(0.1, 2, -0.16), [0.013, 0.005, 0.013]], [[0.0, 0, -0.008], EU(0.12, 3, 0.1), [0.014, 0.005, 0.014]]]);
  bits.visible = slices.visible = false; serving.add(bits, slices); cap.visible = full.visible = false; spoon.g.add(cap, full); K.put(spoon.g);
  const herb = K.greens(24), rest = K.crowd([{ geo: K.solid(bowl({ n: 28 })), mat: K.solid(own, true) }, { geo: disc(BOWL.wide, 1, 26), mat: dish2, y: BOWL.deep, order: 2 }, { geo: bits.geometry, mat: beef, y: BOWL.deep - 0.006, each: bits }, { geo: slices.geometry, mat: carrot, y: BOWL.deep - 0.0005, each: slices }]);
  // What has run over: it hangs on the wall of the pot.
  const spill = new T.Mesh(new T.CylinderGeometry(0.1605, 0.1535, 0.15, 64, 1, true), wet); spill.visible = false; spill.position.y = 0.094; g.add(spill);
  for (const m of [small, dish2]) Object.assign(m.userData.uni, {}), (m.userData.uni.clear.value = 1), (m.userData.uni.wide.value = m === small ? 0.0438 : BOWL.wide * 1.003);
  k.drops.push(() => { for (const m of paints) back(m); map.tex.dispose(); });

  // ---------- what goes on by itself ----------
  // lx, lz: where his ladle is over the broth, in millimetres, lift: how high over it. clear: how golden it is by now.
  const L = { x: 70, z: 40, lift: 0.07, yaw: -0.7, lean: 1.12, tip: 0, tipx: 0, room: "pot", clear: 0, empty: 0, off: 0, ran: 0, serve: 0 }, at = V(), bub = Array.from({ length: 9 }, () => ({ t: 9, x: 0, z: 0, r: 0, s: 1 })), up2 = V(); let puff = 0, blub = 0, steady = true;
  const point = (x, z, y = 0, to = V()) => to.set(x * M, deep + y, z * M).applyQuaternion(K.F.q).add(g.position);
  // The broth as it is just now: every clot is a soft hill, and the net is laid over all of them.
  const H = new Float32Array(N * N), U = new Float32Array(N * N), W2 = new Float32Array(N * N), Y = new Float32Array(N * N);
  function lay(t) {
    H.fill(0); U.fill(0); W2.fill(0); Y.fill(0); const sumw = lay.sum ??= new Float32Array(N * N); sumw.fill(0);
    for (const c of q.clots) {
      if (c.held) continue;
      // Every clot is a large heap and two small ones beside it, always the same way round.
      const i0 = Math.round((c.x * M) / CELL + N / 2 - 0.5), j0 = Math.round((c.z * M) / CELL + N / 2 - 0.5), m = c.m * clamp(c.age * 2.4) * (1 - 0.5 * clamp((c.age - 5) / 1.5)), a = c.x0 * 0.9 + c.z0 * 1.7, x1 = c.x + 15 * cos(a), z1 = c.z + 15 * sin(a), x2 = c.x + 19 * cos(a + 2.3), z2 = c.z + 19 * sin(a + 2.3);
      for (let j = max(0, j0 - 6); j <= min(N - 1, j0 + 6); j++) for (let i = max(0, i0 - 6); i <= min(N - 1, i0 + 6); i++) { const x = ((i + 0.5) * CELL - SIZE / 2) * 1000, z = ((j + 0.5) * CELL - SIZE / 2) * 1000, d = (x - c.x) ** 2 + (z - c.z) ** 2, n = j * N + i, w = exp(-d / 420) + 1e-5; H[n] += m * (3.7 * exp(-d / 250) + 2.7 * exp(-((x - x1) ** 2 + (z - z1) ** 2) / 130) + 2.1 * exp(-((x - x2) ** 2 + (z - z2) ** 2) / 90)); U[n] += w * (c.x0 - c.x); W2[n] += w * (c.z0 - c.z); sumw[n] += w; }
    }
    for (const b of bub) { const u = b.t / b.s; if (u >= 1) continue; const r = b.r * (0.5 + 0.7 * u), i0 = Math.round(b.x / CELL + N / 2 - 0.5), j0 = Math.round(b.z / CELL + N / 2 - 0.5), h = b.r * 420 * sin(u * P) * (u < 0.8 ? 1 : 0.4); for (let j = max(0, j0 - 4); j <= min(N - 1, j0 + 4); j++) for (let i = max(0, i0 - 4); i <= min(N - 1, i0 + 4); i++) { const d = ((i + 0.5) * CELL - SIZE / 2 - b.x) ** 2 + ((j + 0.5) * CELL - SIZE / 2 - b.z) ** 2; Y[j * N + i] += h * exp(-d / (r * r)); } }
    const swell = q.level * DEPTH;
    for (let j = 0, n = 0; j < N; j++) for (let i = 0; i < N; i++, n++) { const s = sumw[n] || 1, x = (i + 0.5) * CELL - SIZE / 2, z = (j + 0.5) * CELL - SIZE / 2, r2 = (x * x + z * z) / (SEEN * SEEN), dome = swell + q.level * 9 * (1 - r2) * (1 + 0.25 * sin(x * 60 + t * 7) * sin(z * 55 - t * 6)), h = 5 * (1 - exp(-H[n] / 3)); map.put(n, h, U[n] / s, W2[n] / s, dome + Y[n] + h * 0.6); }
    map.done();
  }
  // Where his ladle is, and what lies in it.
  function wield(stiff = 40) {
    K.wield(spoon, point(L.x, L.z, L.lift + 0.004, at), { pot: { at: g.position }, yaw: L.yaw, lean: L.lean, roll: L.tipx, tip: L.tip, stiff });
    const n = q.ladle.load; cap.visible = n > 0 || L.empty > 0; if (cap.visible) { const s = clamp((n || q.emptied || 0) / LOAD) * (n ? 1 : L.empty); cap.scale.set(0.031 + 0.0075 * s, 0.005 + 0.019 * s, 0.031 + 0.0075 * s); cap.position.y = -0.006; }
  }
  k.alive.push((t, dt) => {
    for (const m of paints) m.userData.uni.t.value = t % 211;
    g.position.copy(home).addScaledVector(K.F.u, 0.215 * L.off).addScaledVector(UP, 0.006 * sin(min(1, L.off * 1.2) * P)); if (q.rage > 0 && q.level > 0.3) g.position.addScaledVector(K.F.u, 0.0012 * sin(t * 71) * q.level);
    const boil = q.boil, good = q.risen ? 1 - q.clots.length / 24 : 0; L.clear += (clamp(q.ready ? 1 : 0.5 * clamp(q.taken / q.all) + 0.3 * clamp(good) * +q.risen) - L.clear) * (1 - exp(-dt * (q.ready ? 1.5 : 0.7)));
    uni.clear.value = L.clear; uni.dull.value = q.dull || 0; uni.froth.value = clamp((q.level - 0.12) * 1.25); uni.hot.value = clamp(boil * 0.9 - 0.1 + 0.3 * q.level); uni.stir.value.set(L.x * M, L.z * M, q.ladle.in ? clamp(hypot(q.ladle.vx, q.ladle.vz) / 260, 0.15, 1) : 0);
    // Bubbles, as many as it boils.
    for (const b of bub) b.t += dt; if ((blub -= dt * (0.4 + 2.2 * boil)) < 0) { blub = rnd(0.05, 0.16); const b = bub.find((v) => v.t >= v.s); if (b) { const a = rnd(0, 7), r = sqrt(Math.random()) * 0.085; Object.assign(b, { t: 0, s: rnd(0.22, 0.42), x: cos(a) * r, z: sin(a) * r, r: rnd(0.008, 0.016) * (0.7 + 0.5 * boil) }); if (Math.random() < 0.7) k.play("cook-blub", 0.3 + 0.5 * boil, Math.random() * 0.7 + 0.3 * (1 - boil)); } }
    wet.userData.uni.down.value = L.ran += (clamp(q.over * 1.1) - L.ran) * (1 - exp(-dt * 5));
    for (const m of [small, dish2]) m.userData.uni.dull.value = (q.dull || 0) * 0.9;
    lay(t);
    if ((puff -= dt) < 0) { puff = 0.1; const a = rnd(0, 7), r = sqrt(Math.random()) * 105; K.steam.add(point(cos(a) * r, sin(a) * r, 0.02 + q.level * 0.05), rnd(0.1, 0.17), (0.2 + 0.4 * boil) * S.fog, 0, rnd(0.8, 1.3)); }
    voice("boil", (0.2 + 0.62 * boil + 0.3 * q.level) * (L.serve ? 0.5 : 1), clamp(0.15 + 0.5 * boil * boil + 0.6 * q.level), 1);
    // As long as it slides there is no room for the flames; once it stands beside the hole they come up in the middle, and when it is back they lick around it again.
    const room = L.off > 0.8 ? "none" : L.off < 0.03 ? "pot" : ""; if (room && room !== L.room) K.crown(MAIN, (L.room = room)); S.low[MAIN] = room ? 1 : 0.05;
    heap.visible = q.taken > 0 || L.heap > 0; L.heap = (L.heap || 0) + (clamp(q.taken / 34) - (L.heap || 0)) * (1 - exp(-dt * 6)); heap.scale.set(0.037 + 0.017 * L.heap, 0.006 + 0.03 * L.heap, 0.037 + 0.017 * L.heap); heap.position.copy(BIN).addScaledVector(UP, 0.011 + 0.018 * L.heap);
    if (steady) wield();
  });
  lay(0); wield();

  // ---------- the foam, and the pot that rises ----------
  function* skims() {
    const { thumb } = k; let skim = 0, t = 0, told = "", way = 0, x0 = 0, base = 0, pushing = false, last = null;
    K.say("Снимайте пену");
    for (;;) {
      const dt = yield; t += dt;
      const rage = q.rage > 0; let spot = null;
      if (rage || pushing || L.off > 0.01) {
        // Now his thumb means the pot: aside, whichever way, and it is off the flame.
        if (rage && !pushing) { pushing = true; x0 = thumb.x; base = L.off; way = 0; }
        if (thumb.hit) { x0 = thumb.x; base = L.off; way = 0; }
        if (rage && thumb.down) { const d = thumb.x - x0; if (!way && abs(d) > 7) way = Math.sign(d); const want = clamp(base + (max(0, d * way) - 7) / RISE.way); L.off += (max(L.off, want) - L.off) * (1 - exp(-dt * 22)); }
        // It has calmed down: back on to the fire with it.
        if (!rage) { L.off = max(0, L.off - dt * 2.6); if (!L.off) { pushing = false; k.rest(9); k.play("cook-iron", 0.6); k.jolt(0.14, UP); S.gust[MAIN] = 0.4; } }
        if (pushing) grabs(rage);
      } else if (thumb.down) {
        // A little over his thumb, so that he sees it.
        const p = k.ray(thumb.x, thumb.y - 30, point(0, 0), UP).sub(g.position), x = p.dot(K.F.u) * 1000, z = p.dot(K.F.h) * 1000, r = hypot(x, z), rim = WIDE - SCOOP * 0.55; if (r < WIDE + 52) { const s = r > rim ? rim / r : 1; spot = [x * s, z * s]; }
      }
      // His ladle goes there; out of the pot it is emptied.
      if (spot) { const e = 1 - exp(-dt * (q.ladle.in ? 30 : 22)); L.x += (spot[0] - L.x) * e; L.z += (spot[1] - L.z) * e; L.lift += (0.0015 - L.lift) * (1 - exp(-dt * 20)); last = [L.x, L.z]; }
      const on = simmer(q, dt, spot && L.lift < 0.02 ? last : null, L.off);
      if (!spot) rests(dt);
      for (const e of on) {
        if (e === "takes" && (skim -= 1) < 0) { skim = 2; k.play("broth-skim", 0.8); k.buzz(4); }
        else if (e === "empties") { L.empty = 1; L.toss = 0; }
        else if (e === "rises") { k.play("broth-rise"); k.line(null); if (o.talk) k.line("Убегает! Сдвиньте кастрюлю с огня"); }
        else if (e === "over") { k.play("broth-over"); k.jolt(0.5, UP); k.buzz(30); runs(); }
        else if (e === "calm") { k.play("broth-calm", 0.8); if (o.talk && told !== "calm") { told = "calm"; k.line("Успокоился. Снимите, что осталось"); } }
        else if (e === "sinks") k.play("cook-blub", 0.5, 1);
      }
      wants(t);
      if (q.ready) break;
    }
    k.want = null;
  }
  // The ladle waits beside the wall; what was in it falls into the little bowl, as soon as the pot does not need him.
  function rests(dt) {
    const e = 1 - exp(-dt * 13);
    if (L.empty > 0 && q.rage <= 0) { L.toss += dt / 0.34; const w = clamp(L.toss), p = V().copy(BIN).sub(g.position), x = p.dot(K.F.u) * 1000 + 30, z = p.dot(K.F.h) * 1000; L.x += (x - L.x) * e * 1.3; L.z += (z - L.z) * e * 1.3; L.lift += (0.045 - L.lift) * e; L.tipx = 1.9 * sin(clamp(w * 1.15 - 0.3) * P); L.empty = 1 - clamp(w * 2 - 0.85); if (L.empty < 0.5 && !L.fell) { L.fell = true; k.play("broth-foam"); } if (w >= 1) { L.empty = 0; L.tipx = 0; L.fell = false; } return; }
    L.fell = false; L.tip *= 1 - e; L.tipx *= 1 - e; L.x += (88 - L.x) * e * 0.6; L.z += (62 - L.z) * e * 0.6; L.lift += (0.062 + 0.004 * sin(k.clock() * 1.7) - L.lift) * e;
  }
  // His left hand has it by its ear.
  const grabs = (firm) => K.lay(k.left, point(-178, 8, 0.012, V()).addScaledVector(K.F.u, -0.035).addScaledVector(K.F.h, 0.05), V().addScaledVector(K.F.u, 0.6).addScaledVector(UP, -0.34).addScaledVector(K.F.h, -0.72), V().addScaledVector(K.F.u, -0.5).addScaledVector(UP, 0.72).addScaledVector(K.F.h, 0.3), "claw", firm ? 30 : 16);
  // It has run over: it hangs on the pot, the fire hisses and is half dead for a while.
  function runs() { spill.visible = true; S.gust[MAIN] = 0; for (let i = 0; i < 16; i++) { const a = rnd(0, 7); K.steam.add(V().copy(g.position).add(V(cos(a) * 0.17, 0.02, sin(a) * 0.17)), rnd(0.1, 0.18), rnd(0.6, 0.95), 0, rnd(1, 1.7), V(cos(a) * 0.2, 0, sin(a) * 0.2)); } K.fire(MAIN, 0.35); k.later(1.6, () => K.fire(MAIN, 0.8)); }
  // For the small hand and for the robots: to the thickest heap and over it, or the pot aside.
  function wants() {
    const { thumb } = k; if (q.rage > 0) { const a = [k.W * 0.42, k.H * 0.6], to = a[0] + RISE.way * 1.35; k.want = { how: "swipe", kind: "off", sec: 1, quiet: K.hush, path: [a, [to, a[1]]], next: thumb.down ? [thumb.x + 60, thumb.y] : a }; return; }
    const c = thick(q), glass = (x, z) => { const [u, v] = k.pixels(point(x, z)); return [clamp(u, 40, k.W - 90), clamp(v + 30, 50, k.H - 20)]; }; if (!c && !q.ladle.load) L.brings = false;
    if (L.off > 0.01 || (!c && !q.ladle.load)) { k.want = null; return; }
    // To the thickest of it; and a full ladle goes out over the wall.
    L.brings = q.ladle.load > 0 && (L.brings || q.ladle.load >= LOAD - 3 || !c); const p = c ? glass(...c) : glass(0, 0), e = glass(WIDE + 74, 30);
    k.want = { how: "swipe", kind: "skim", sec: 1.7, quiet: K.hush, path: [p, e], next: L.brings ? e : p };
  }

  // ---------- into the bowl ----------
  function* serves() {
    const { thumb } = k, goal = V().copy(serving.position).addScaledVector(UP, BOWL.high + 0.036), from = V(), p = V(), to = V(); steady = false; L.serve = 1; L.empty = 0; cap.visible = false;
    k.stand(K.view.give.p, K.view.give.at, 3.4); k.play("broth-clear"); k.line(null);
    // He dips it in, and it comes up full and golden.
    const x0 = L.x, z0 = L.z, l0 = L.lift, t0 = L.tip; yield* over(0.62, (u) => { const w = ease(min(1, u * 1.7)), v = ease(max(0, u * 1.7 - 0.7)); L.x = x0 + (42 - x0) * w; L.z = z0 + (26 - z0) * w; L.tip = t0 * (1 - w) + 0.5 * sin(w * P); L.lift = (l0 + (-0.034 - l0) * w) * (1 - v) + 0.085 * v; simmer(q, k.dt, null, 0); wield(36); cap.visible = false; full.visible = u > 0.5; if (u > 0.42 && u - k.dt / 0.62 <= 0.42) k.play("cook-plop", 0.8); });
    fill(q); from.copy(spoon.g.position); p.copy(from); to.copy(from); let hold = false, off = V(), t = 0, drip = 0; const begins = anew(thumb);
    if (o.talk) k.line("Налейте в миску, не расплескайте");
    for (;;) {
      const dt = yield; t += dt; simmer(q, dt, null, 0);
      const high = V().copy(goal); high.y = from.y;
      const on = begins(dt); if (thumb.hit || (on && thumb.down && !hold)) { hold = true; off.copy(p).sub(k.ray(thumb.x, thumb.y - 26, p, UP)); if (off.length() > 0.12) off.setLength(0.12); }
      if (thumb.down && hold) { off.multiplyScalar(exp(-dt * 3)); to.copy(k.ray(thumb.x, thumb.y - 26, from, UP)).add(off); to.y = from.y; } else { hold = false; to.copy(p); }
      // Over the bowl it is drawn in a little.
      const near = hypot(to.x - high.x, to.z - high.z); if (near < 0.09) to.lerp(high, 0.75 * (1 - near / 0.09));
      p.lerp(to, 1 - exp(-dt * 13)); const lost = carries(q, dt, p.x, p.z), s = q.spoon;
      hovers(p, 40); full.rotation.set(clamp(-s.lz, -0.6, 0.6), 0, clamp(s.lx, -0.6, 0.6)); full.position.y = -0.004 - 0.016 * (1 - s.full);
      if (lost > 0 && (drip -= lost * 60) < 0) { drip = 1; const a = Math.atan2(s.lz, s.lx); up2.set(p.x - cos(a) * 0.046, p.y, p.z - sin(a) * 0.046); K.spit(up2, 5, 0.9, [1, 0.72, 0.24]); k.play("broth-drop"); k.buzz(6); K.steam.add(V(up2.x, TOP + K.F.base + 0.01, up2.z), 0.08, 0.4, 0, 1.2); }
      const [a, b] = k.pixels(p), [c, d] = k.pixels(high); k.want = { how: "drag", from: [clamp(a, 50, k.W - 90), clamp(b + 26, 60, k.H - 24)], to: [clamp(c, 50, k.W - 90), clamp(d + 26, 60, k.H - 24)], lift: 0, free: t > 0.1, slow: true, quiet: K.hush };
      if (hypot(p.x - high.x, p.z - high.z) < 0.026 && hypot(s.vx, s.vz) < 0.5) break;
      if (s.full < 0.12) break;
    }
    k.want = null; k.line(null);
    const left = q.spoon.full, p1 = V().copy(p), low = V().copy(goal).addScaledVector(K.F.u, 0.03); k.play("craft-gush", 0.5);
    // It runs over the lip into the bowl, and the bowl fills.
    yield* over(0.75, (u) => { const w = ease(min(1, u * 2.4)), e = span(u, 0.25, 0.9); hovers(p.lerpVectors(p1, low, w), 40, 1.25 * ease(span(u, 0.12, 0.5)) * (1 - ease(span(u, 0.85, 1)))); full.visible = u < 0.72; full.rotation.set(0, 0, 0); full.scale.setScalar(max(0.2, 1 - e)); full.position.y = -0.006 - 0.02 * e; level(e * (0.72 + 0.28 * left)); voice("stream", 0.6 * sin(clamp(e) * P), 0.3 + 0.5 * e, 0.4); if (Math.random() < 0.35 && e > 0 && e < 1) K.spit(V().copy(serving.position).addScaledVector(UP, 0.05), 1, 0.5, [1, 0.76, 0.3]); });
    k.play("cook-plop", 0.5, 0.2);
  }
  const hovers = (p, stiff, tip = 0) => K.wield(spoon, p, { yaw: -0.5, lean: 1.2, tip, stiff });
  // How full the bowl is, from 0 to 1, and what swims in it.
  function level(u) {
    filled.visible = bits.visible = slices.visible = u > 0.02; const y = BOWL.bed + 0.004 + (BOWL.deep - BOWL.bed - 0.004) * u, r = 0.036 + (BOWL.wide - 0.036) * sqrt(u); filled.position.y = y; filled.scale.set(r / BOWL.wide, 1, r / BOWL.wide); bits.position.y = y - 0.006; slices.position.y = y - 0.0005; bits.scale.set(0.5 + 0.5 * u, 1, 0.5 + 0.5 * u); slices.scale.copy(bits.scale);
  }

  return {
    view: K.view.pot,
    log: () => ({ dull: +(q.dull || 0).toFixed(3), over: +q.over.toFixed(2), spilt: +q.spilt.toFixed(3) }),
    now: { q, L },
    *own() {
      k.swap = "both";
      yield* skims();
      yield* serves();
      return worth(q);
    },
    // The ladle goes back into the pot, and leans there.
    *plate() {
      K.fire(MAIN, 0.35); const p = V().copy(spoon.g.position).sub(g.position), x = p.dot(K.F.u) * 1000, z = p.dot(K.F.h) * 1000, y = p.y - deep; L.tip = 0;
      yield* over(0.3, (u) => { const w = ease(u); L.x = x + (58 - x) * w; L.z = z + (34 - z) * w; L.lift = y * (1 - w) - 0.03 * w + 0.07 * sin(w * P); wield(36); }); k.rest(9);
    },
    *last() {
      const drops = Array.from({ length: 24 }, (_, i) => { const a = rnd(0, 7), r = sqrt(Math.random()) * 0.08; return { x: cos(a) * r, z: sin(a) * r, r: EU(rnd(-0.2, 0.2), rnd(0, 6), rnd(-0.2, 0.2)), s: rnd(0.7, 1.15), t: (i / 24) * 0.34 }; }), y = BOWL.deep + 0.0012;
      herb.m.removeFromParent(); serving.add(herb.m); k.play("cook-fall", 0.9);
      yield* over(0.62, (_, t) => drops.forEach((d, i) => { const u = clamp((t - d.t) / 0.2); if (u > 0) herb.put(i, at.set(d.x, y + 0.14 * (1 - u * u), d.z), d.r, d.s); }));
    },
    copies: (list) => rest.set(list), comes: (list) => rest.move(list),
    g: serving, r: BOWL.r, edge: BOWL.high, high: 0.08, spoon: true,
  };
}
