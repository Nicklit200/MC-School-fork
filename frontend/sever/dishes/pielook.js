// The apple pie: how it looks and what his hands do with it. The rules: pie.js, the honey: honeylook.js, his kitchen: ../kitchen.js.
import * as T from "three";
import { tune, voice } from "../craftsound.js";
import { ease, hard } from "../deeds.js";
import { apart, rand } from "../dice.js";
import { PLATE, plate } from "../cookware.js";
import { back, dye, lin, ramp } from "../gloss.js";
import { DEEP, RACK, TOP, blaze } from "../hob.js";
import { MAIN, SIDE, TABLE, anew, over } from "../kitchen.js";
import { EU, mesh } from "../layers.js";
import { V } from "../palms.js";
import { more } from "../sound.js";
import { LAMP, amber, gives, jar } from "./honeylook.js";
import { OUT, STRAY, grip, hold } from "./omelet.js";
import { FAN, FOLD, IRON, N, PARTS, PIN, RINGS, ROUND, bake, bakes, begin, fans, gone, lays, lets, roll, rounds, worth } from "./pie.js";

const P = Math.PI, TAU = P * 2, { sin, cos, max, min, abs, hypot, exp, floor, sqrt, atan2 } = Math, clamp = (v, a = 0, b = 1) => max(a, min(b, v)), M = 0.001, UP = V(0, 1, 0), rnd = (a, b) => a + Math.random() * (b - a), wob = (v) => (rand() - 0.5) * v;
// How thick the iron sheet is where the dough lies.
const IRONED = 0.004;
// A slice of apple: half as long, as deep as it is, and how thick.
const MOON = { l: 36, w: 32, high: 4.6 };

// ---------- paints ----------
// Dough, from raw to burnt. rest: where a point of it has been in the lump: what is in it goes along with it. data: how thick it is there, and how brown.
// piece: a piece of the pie, as two angles: 1: it is left out, -1: only that is there. So one drawing is the pie and the piece that is taken out of it.
const PIECE = `uniform vec3 piece; void cuts(vec2 p) { if (piece.z == 0.) return; float a = atan(p.x, p.y), d = mod(a - piece.x, 6.2831853), in2 = step(d, piece.y); if (piece.z > 0. ? in2 > .5 : in2 < .5) discard; } `;
const pastry = () => dye("pastry", {
  uni: { glaze: 0, sugar: 0, piece: new T.Vector3() }, vertex: "attribute vec2 rest; attribute vec4 data; varying vec2 vR; varying vec4 vD; varying vec3 vH; varying float vU;", place: "vR = rest; vD = data; vH = position; vU = normal.y;",
  head: "uniform float glaze, sugar; varying vec2 vR; varying vec4 vD; varying vec3 vH; varying float vU; float done = 0., wet = 0.; " + PIECE + ramp("toast", [[0, 0xf4dfb0], [0.3, 0xf6d692], [0.62, 0xeeb85a], [0.95, 0xd98f34], [1.3, 0xb8641f], [1.7, 0x7a3a15], [2.2, 0x33190d], [2.8, 0x120a07]]),
  paint: `
    cuts(vH.xz); vec2 p = vR / .17; vec4 G = texture2D(hills, p * 1.7), H = texture2D(hills, p * 4.3 + .3), K = texture2D(hills, p * 9.1 + .7); float h = vD.x, b = vD.y;
    // Thin as paper the iron shines through, and then it tears. A piece on a plate has no iron under it.
    if (piece.z > -.5 && h < 2.2 + (K.r - .5) * .9 && h > 0. && h < 1.95 + (H.r - .5) * .5) discard;
    vec3 raw = mix(${lin(0xd2b075)}, ${lin(0xecd7a4)}, clamp(.15 + .55 * G.r + .4 * H.r, 0., 1.)); raw = mix(raw, ${lin(0xf0cf6a)}, smoothstep(.62, .8, H.g) * .55); raw = mix(raw, ${lin(0xfffaf0)}, smoothstep(.54, .76, G.g * .55 + H.b * .3 + K.g * .2) * .72 * vD.z); raw *= mix(.58, 1., smoothstep(.0, .008, vH.y)); raw = mix(raw, raw * vec3(.66, .55, .43), smoothstep(3., 1.9, h));
    float v = b * (.74 + .34 * G.r + .3 * (H.g - .35)) + .16 * smoothstep(.3, 1., b) * smoothstep(.62, .8, K.g); done = smoothstep(.04, .5, b); vec3 c = mix(raw, toast(v), done); c *= mix(1., .93 + .14 * H.r, done); float snow = sugar * smoothstep(.45, .85, vU) * smoothstep(.52, .74, texture2D(hills, vH.xz / .17 * 6.3).g * .8 + .35 * texture2D(hills, vH.xz / .17 * 1.1).r); c = mix(c, ${lin(0xfffdf8)}, snow * .78);
    vec2 s = (texture2D(slopes, p * 1.7).rg - .5) * mix(.2, .26, done) + (texture2D(slopes, p * 4.3 + .3).rg - .5) * mix(.2, .42, done) + (texture2D(slopes, p * 9.1 + .7).rg - .5) * mix(.08, .3, done); lie = vec3(s.x, 0., s.y); wet = glaze * (1. - .6 * smoothstep(1.5, 2.3, v)) * (1. - snow); gloss = mix(mix(.72, .5, done), .2, wet * .8); diffuseColor = vec4(c, 1.);`,
  light: "totalEmissiveRadiance += mirror(normal, eye, mix(.5, .16, wet)) * sheen(normal, eye, .05) * mix(.5, 1.1, wet) + diffuseColor.rgb * mix(vec3(.1, .085, .06), vec3(.16, .09, .03), done);",
});
// Flour: on the table, and on the iron under the dough.
const flour = (name, more2 = {}) => dye(name, { transparent: true, depthWrite: false, uni: { thick: 1 }, vertex: "varying vec3 vL;", place: "vL = position;", head: "uniform float thick; varying vec3 vL;", paint: `vec2 p = vL.xz / .17; vec4 G = texture2D(hills, p * .55 + .2), H = texture2D(hills, p * 1.9), K = texture2D(hills, p * 6.); float a = smoothstep(.42, .8, G.r * .62 + H.g * .3 + K.g * .2) * .85 + .5 * smoothstep(.74, .8, K.g) * smoothstep(.3, .6, G.r); diffuseColor = vec4(mix(${lin(0xf2e6cc)}, ${lin(0xfffaf0)}, K.r), a * thick * smoothstep(1., .72, length(vL.xz) / REACH)); gloss = .9;`, light: "totalEmissiveRadiance += diffuseColor.rgb * .1;", ...more2 });
const iron = () => dye("bakeiron", { vertex: "varying vec3 vL;", place: "vL = position;", head: "varying vec3 vL;", paint: `vec2 p = vL.xz / .17; vec4 G = texture2D(hills, p * .9), H = texture2D(hills, p * 3.1 + .3); vec3 c = mix(${lin(0x232224)}, ${lin(0x3a3634)}, G.r * .6 + H.r * .4); c = mix(c, ${lin(0x4a2f1c)}, smoothstep(.55, .8, G.g) * .5); vec2 s = (texture2D(slopes, p * 3.1).rg - .5) * .12; lie = vec3(s.x, 0., s.y); gloss = .42 + .2 * H.g; diffuseColor = vec4(c, 1.);`, light: "totalEmissiveRadiance += mirror(normal, eye, .4) * sheen(normal, eye, .06);" });

// A slice of apple: white and juicy, a red skin around its back; in the oven it gets soft and golden, and brown where it sticks out. seed: every one is another, toast: how brown it is. home0, home1: where
// it lies in the pie, for the knife: told when it is cut, see PIECE.
const fruit = () => dye("slice", {
  uni: { glaze: 0, soft: 0, boil: 0, baked: 0, piece: new T.Vector3() }, vertex: "attribute float seed; attribute float toast; attribute vec4 home0; attribute vec4 home1; uniform float baked; varying vec3 vL; varying vec3 vO; varying float vS; varying float vT; varying vec2 vP;", place: "vL = position; vO = normal; vS = seed; vT = toast + baked; vP = vec2(dot(home0, vec4(position, 1.)), dot(home1, vec4(position, 1.)));",
  head: "varying vec2 vP; " + PIECE + "uniform float glaze, soft, boil; varying vec3 vL; varying vec3 vO; varying float vS; varying float vT; float wet = 0.; " + LAMP,
  paint: `
    cuts(vP); vec2 q = vec2(vL.x / ${(MOON.l * M).toFixed(4)}, (vL.z + .001) / ${(MOON.w * M).toFixed(4)}), p = vL.xz / .17; float r = length(q), skin = max(smoothstep(.95, .985, r), step(abs(vO.y), .6) * step(.84, r)) * step(.004, q.y); vec4 G = texture2D(hills, p * 1.3 + vS * 7.3), H = texture2D(hills, p * 3.7 + vS * 3.1), F = texture2D(hills, vec2(atan(q.x, q.y + .3) * .5 + vS, r * .3));
    vec3 c = mix(${lin(0xfff3cb)}, ${lin(0xf0d890)}, clamp(.1 + .35 * G.r + .5 * (F.b - .35), 0., 1.)); c = mix(c, ${lin(0xe2dd90)}, smoothstep(.8, .94, r) * .5); c = mix(c, ${lin(0xdcc07c)}, smoothstep(.3, .1, length(q - vec2(0., .06))) * .55);
    // Cooked: clear as honey.
    c = mix(c, mix(${lin(0xf7c95e)}, ${lin(0xe29a32)}, clamp(.2 + .6 * G.r + .4 * (F.b - .4), 0., 1.)), soft * .9);
    vec3 peel = mix(${lin(0xc02a22)}, ${lin(0xe59a3a)}, smoothstep(.5, .78, texture2D(hills, vec2(atan(q.x, q.y) * .9 + vS * 5., vL.y * 9.)).b)); peel = mix(peel, peel * vec3(.72, .5, .5), soft); c = mix(c, peel, skin);
    float v = vT * (.42 + .34 * H.r + .62 * smoothstep(.5, 1., r) * smoothstep(.0, .4, q.y + .2)); c = mix(c, ${lin(0xb0591a)}, smoothstep(.62, 1.15, v) * .85); c = mix(c, ${lin(0x3a1a0c)}, smoothstep(1.3, 2., v)); c *= mix(.74, 1., smoothstep(-.3, .5, vO.y));
    vec2 s = (texture2D(slopes, p * 3.7 + vS * 3.1).rg - .5) * mix(.12, .3, soft); vec4 o = beads(vL.xz + vS, .0085, boil * .7, 1.6); s += o.xy * o.w * .5; c = mix(c, c * 1.15 + .03, o.w * .5); lie = vec3(s.x, 0., s.y) * step(.5, abs(vO.y)); wet = max(glaze, .35 * (1. - soft)) * (1. - smoothstep(1.2, 2., v)); gloss = mix(.34, .13, wet); diffuseColor = vec4(c, 1.);`,
  light: "totalEmissiveRadiance += mirror(normal, eye, mix(.3, .06, wet)) * sheen(normal, eye, .055) * mix(.7, 1.3, wet) + lamp(normal, eye) * glaze * .55 + diffuseColor.rgb * mix(vec3(.08), vec3(.15, .09, .03), soft);",
});

// What one sees where it is cut: slices upon slices, clear and moist, and around them the crumb of the crust. cut2: how far from the middle, how high, and 1 where it is crust.
const pulp = () => dye("pulp", {
  side: T.DoubleSide, vertex: "attribute vec3 cut2; varying vec3 vC;", place: "vC = cut2;", head: "varying vec3 vC;",
  paint: `vec2 p = vC.xy / .17; vec4 G = texture2D(hills, p * 2.3), H = texture2D(hills, p * 6.1 + .3); float y = vC.y + .0016 * (G.r - .5) + .1 * sin(vC.x * 90.) * .012, l = abs(fract(y / .0047) - .5) * 2., seam = smoothstep(.7, .98, l) * smoothstep(.25, .6, H.g);
    vec3 fill = mix(${lin(0xffc94e)}, ${lin(0xe38a22)}, clamp(.1 + .7 * G.r + .5 * (H.g - .4), 0., 1.)); fill = mix(fill, ${lin(0xb5651c)}, seam * .5); fill *= mix(.7, 1., smoothstep(.004, .013, vC.y)); vec3 crumb = mix(${lin(0xf2d194)}, ${lin(0xd99a4a)}, smoothstep(.35, .7, H.r * .6 + G.g * .4)); crumb = mix(crumb, ${lin(0x9a5420)}, smoothstep(.0016, .0, vC.y) * .7);
    vec3 c = mix(fill, crumb, vC.z); vec2 s = (texture2D(slopes, p * 6.1 + .3).rg - .5) * .5; lie = vec3(s.x, s.y, 0.) * (.4 + .6 * vC.z); gloss = mix(.14, .6, vC.z); diffuseColor = vec4(c, 1.);`,
  light: "totalEmissiveRadiance += mirror(normal, eye, .1) * sheen(normal, eye, .05) * (1. - vC.z) + diffuseColor.rgb * mix(vec3(.5, .31, .08), vec3(.2, .14, .06), vC.z);",
});

// ---------- the dough as a drawing ----------
// Its upper skin, its edge, and as much of its lower skin as one sees when its rim is turned over. Every row of it is a ring of his points: [which one, above 1 or below -1, so far beyond the edge].
const UNDER = 14, ROW = [...Array.from({ length: RINGS + 1 }, (_, i) => [i, 1, 0]), [RINGS, 0.5, 0.3], [RINGS, -0.5, 0.3], ...Array.from({ length: UNDER }, (_, i) => [RINGS - i, -1, 0])];
function crust(q, paint) {
  const n = ROW.length * ROUND, pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), rest = new Float32Array(n * 2), data = new Float32Array(n * 4), idx = [], g = new T.BufferGeometry();
  ROW.forEach(([i, s], r) => { for (let j = 0; j < ROUND; j++) { const a = r * ROUND + j, m = i * ROUND + j; rest[a * 2] = q.x[m] * M + (s < 0 ? 0.31 : 0); rest[a * 2 + 1] = q.z[m] * M; data[a * 4 + 2] = s > 0 ? 1 : 0.6; if (r < ROW.length - 1) { const b = a + ROUND, c = r * ROUND + ((j + 1) % ROUND), d = c + ROUND; if (r) idx.push(a, b, c); idx.push(c, b, d); } } });
  for (const [name, list, k] of [["position", pos, 3], ["normal", nor, 3], ["data", data, 4]]) g.setAttribute(name, new T.BufferAttribute(list, k).setUsage(T.DynamicDrawUsage)); g.setAttribute("rest", new T.BufferAttribute(rest, 2)); g.setIndex(idx);
  const m = new T.Mesh(g, paint); m.castShadow = m.receiveShadow = true; m.frustumCulled = false;
  // place(the point, its row, an array to write into at): where it is, in metres.
  return { m, data, draw(place) {
    for (let r = 0, a = 0; r < ROW.length; r++) for (let j = 0; j < ROUND; j++, a++) place(ROW[r][0] * ROUND + j, ROW[r], pos, a * 3, data, a * 4, r);
    for (let r = 0, a = 0; r < ROW.length; r++) for (let j = 0; j < ROUND; j++, a++) {
      const k = a * 3; if (!r) { nor[k] = nor[k + 2] = 0; nor[k + 1] = 1; continue; }
      const u = (r < ROW.length - 1 ? a + ROUND : a) * 3, v = (a - ROUND) * 3, e = (r * ROUND + ((j + 1) % ROUND)) * 3, f = (r * ROUND + ((j + ROUND - 1) % ROUND)) * 3, ax = pos[u] - pos[v], ay = pos[u + 1] - pos[v + 1], az = pos[u + 2] - pos[v + 2], bx = pos[e] - pos[f], by = pos[e + 1] - pos[f + 1], bz = pos[e + 2] - pos[f + 2], x = ay * bz - az * by, y = az * bx - ax * bz, z = ax * by - ay * bx, l = sqrt(x * x + y * y + z * z) || 1;
      nor[k] = x / l; nor[k + 1] = y / l; nor[k + 2] = z / l;
    }
    for (const name of ["position", "normal", "data"]) g.attributes[name].needsUpdate = true;
  } };
}
// The iron sheet: flat, with a low rim and two ears.
const sheet = (paint) => { const g = mesh((b) => { b.lathe("*metal", 0x3a3634, [[0, 0], [0.15, 0], [0.163, 0.0018], [0.169, 0.0066], [0.17, 0.0092], [0.1676, 0.0098], [0.164, 0.0062], [0.157, IRONED], [0, IRONED]], 0, 0, 0, 72); for (const s of [-1, 1]) b.ring("*metal", 0x3a3634, s * 0.176, 0.008, 0, 0.026, 0.0042, P / 2, 0, 0, 26, 8); }); g.traverse((m) => { if (m.isMesh) { m.material = paint; m.castShadow = m.receiveShadow = true; } }); return g; };
const disc = (r, n) => new T.CircleGeometry(r, n).rotateX(-P / 2);
// The pin lies along x. Its body turns, his hands have it by its two handles.
const PINNED = PIN.r * M, LONG = PIN.long * M;
function roller() {
  const g = new T.Group(), body = mesh((b) => { const l = LONG / 2; b.lathe("grain", 0xdcae74, [[0, -l], [PINNED * 0.8, -l], [PINNED * 0.96, -l + 0.004], [PINNED, -l + 0.012], [PINNED, l - 0.012], [PINNED * 0.96, l - 0.004], [PINNED * 0.8, l], [0, l]], 0, 0, 0, 34, 0, 0, P / 2); for (const s of [-1, 1]) b.lathe("grain", 0xb9783e, [[0, 0], [0.008, 0], [0.0088, 0.014], [0.0125, 0.03], [0.0132, 0.055], [0.0105, 0.078], [0, 0.083]], s * (l - 0.001), 0, 0, 18, 0, 0, -s * P / 2); });
  g.add(body); return { g, body, grip: LONG / 2 + 0.048 };
}
// Half a moon, its back to him. Its ends hang down a little.
function moon() {
  const h = new T.Shape(), { l, w, high } = MOON, n = 14; for (let i = 0; i <= n; i++) { const a = (i / n) * P, x = cos(a) * l, y = sin(a) * w; if (i) h.lineTo(x, y); else h.moveTo(x, y); } for (const [x, y] of [[-l * 0.86, -1.6], [-9, -1.2], [-5, 2.2], [0, 3.6], [5, 2.2], [9, -1.2], [l * 0.86, -1.6]]) h.lineTo(x, y); h.closePath();
  const g = new T.ExtrudeGeometry(h, { depth: high - 1.4, bevelEnabled: true, bevelThickness: 0.7, bevelSize: 0.7, bevelOffset: -0.7, bevelSegments: 1, curveSegments: 1 }).rotateX(P / 2).translate(0, high - 0.7, 0), p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, p.getY(i) - 2.2 * (p.getX(i) / l) ** 2); g.scale(M, M, M); return g;
}
// What else lies on his table: apples, one of them cut in half. The origin is the middle of the table, as high as its top.
const apples = () => mesh((b) => apart(671, () => {
  const fruit2 = (x, z, r, hex, blush, a = 0, l = 0) => { const row = (k) => [[0, 0.06], [0.3, 0.0], [0.62, 0.06], [0.9, 0.34], [1, 0.8], [0.93, 1.26], [0.68, 1.6], [0.36, 1.68], [0.13, 1.56], [0, 1.5]].map(([u, v]) => [u * r * k, v * r]); b.lathe("*plain", hex, row(1), x, 0, z, 24, l, a, 0).lathe("*plain", blush, row(1.004).slice(4, 8), x, 0, z, 24, l, a, 0).rod("plain", 0x5a3a1c, x, r * 1.5, z, x + wob(0.01), r * 1.95, z + wob(0.01), 0.0016, 5); };
  fruit2(-0.17, -0.235, 0.036, 0xc8332a, 0xd8622e, 0.4); fruit2(-0.095, -0.262, 0.034, 0xd0402a, 0xe2a03a, 1.9); fruit2(-0.2, -0.165, 0.033, 0xb82a26, 0xc8482c, 2.8);
  // The half of one, its cut side up.
  b.lathe("*plain", 0xc4302a, [[0, 0], [0.018, 0.002], [0.03, 0.013], [0.0345, 0.028]], 0.17, 0, -0.245, 24).lathe("plain", 0xffe6a4, [[0.0345, 0.028], [0.033, 0.0288], [0, 0.0292]], 0.17, 0, -0.245, 24).ball("plain", 0x6a4020, 0.166, 0.0292, -0.243, 0.0028, 0.0012, 0.0046, 7, 4).ball("plain", 0x6a4020, 0.175, 0.0292, -0.248, 0.0028, 0.0012, 0.0046, 7, 4);
}));
// His hook: a rod of iron, its tip at the origin, its handle far up along y.
const ROD = 0.44, poker = () => mesh((b) => { b.rod("*metal", 0x55585c, 0, 0.012, 0, 0, ROD - 0.1, 0, 0.0042, 9).rod("*metal", 0x55585c, 0, 0.012, 0, 0, 0, -0.016, 0.0042, 8, 0.003).cyl("grain", 0x8a5730, 0, ROD - 0.11, 0, 0.0125, 0.125, 14, 0.0138).ball("grain", 0x7a4a28, 0, ROD + 0.016, 0, 0.0145, 0.011, 0.0145, 12, 7); });

// ---------- what can be heard ----------
more(({ tone, hiss, rnd: r, sfx, echo }) => ({
  // Wood meets dough: soft and heavy. Then it is turned: it flaps, and lies.
  "pie-meets"(t, v) { tone(r(88, 96), t, 0.11, 0.5 * v, "sine", sfx(), 0.004, 0.62); hiss(t, 0.06, 420, 0.4 * v, { type: "lowpass" }); tone(214, t, 0.04, 0.12 * v, "triangle", sfx(), 0.002, 0.7); },
  "pie-turns"(t, v) { hiss(t, 0.13, 1500, 0.3 * v, { attack: 0.03, bend: 1.5, q: 0.7 }); tone(r(118, 128), t + 0.13, 0.08, 0.5 * v, "sine", sfx(), 0.002, 0.6); hiss(t + 0.13, 0.05, 700, 0.5 * v, { type: "lowpass" }); hiss(t + 0.14, 0.16, 4200, 0.07 * v, { attack: 0.02, bend: 0.7 }); },
  "pie-round"(t, v) { for (const [f, d] of [[392, 0], [587, 0.08], [784, 0.16]]) tone(f, t + d, 0.6, 0.06 * v, "triangle", sfx(), 0.008).connect(echo()); hiss(t, 0.1, 600, 0.3 * v, { type: "lowpass" }); },
  // A slice falls into its place, crisp, every next one a little higher, like a thumb along a comb. i: which one.
  "pie-lay"(t, v, i = 0) { const f = 430 * 2 ** (i / 15); tone(f, t, 0.05, 0.2 * v, "triangle", sfx(), 0.001, 0.82); tone(f * 2.7, t, 0.02, 0.05 * v, "sine", sfx(), 0.001); hiss(t, 0.022, 2900 + 60 * i, 0.3 * v, { q: 1.1 }); hiss(t + 0.006, 0.03, 900, 0.14 * v); },
  "pie-folds"(t, v) { hiss(t, 0.3, 560, 0.26 * v, { type: "lowpass", attack: 0.08, bend: 0.7 }); tone(r(150, 165), t + 0.18, 0.12, 0.24 * v, "sine", sfx(), 0.02, 0.7); },
  // The door of the oven falls open, the iron slides in over the rods.
  "pie-door"(t, v) { tone(r(640, 700), t, 0.22, 0.05 * v, "sawtooth", sfx(), 0.04, 0.7); for (const f of [205, 333, 541, 1130]) tone(f * r(0.99, 1.01), t + 0.26, 0.34, 0.11 * v, "sine", sfx(), 0.001).connect(echo()); tone(78, t + 0.26, 0.16, 0.5 * v, "sine", sfx(), 0.002, 0.55); hiss(t + 0.26, 0.05, 1300, 0.5 * v); hiss(t + 0.28, 0.9, 260, 0.6 * v, { type: "lowpass", attack: 0.12, bend: 1.6 }); },
  "pie-slides"(t, v) { hiss(t, 0.3, 2100, 0.26 * v, { attack: 0.03, bend: 0.8, q: 1.2 }); tone(r(300, 330), t, 0.26, 0.03 * v, "sawtooth", sfx(), 0.03, 0.9); for (const f of [412, 655, 1240]) tone(f, t + 0.26, 0.22, 0.06 * v, "sine", sfx(), 0.001); tone(96, t + 0.26, 0.1, 0.5 * v, "sine", sfx(), 0.002, 0.6); },
  "pie-hook"(t, v) { for (const f of [880, 1410, 2380]) tone(f * r(0.97, 1.03), t, 0.09, 0.045 * v, "sine", sfx(), 0.001); hiss(t, 0.02, 3200, 0.16 * v); },
  "pie-scrapes"(t, v) { hiss(t, 0.12, 1700, 0.13 * v, { attack: 0.03, q: 1.5, bend: 1.2 }); tone(r(205, 240), t, 0.1, 0.014 * v, "sawtooth", sfx(), 0.03, 1.1); },
  // It is golden: the crust begins to sing.
  "pie-golden"(t, v) { for (let i = 0; i < 9; i++) hiss(t + r(0, 0.5), 0.011, r(2600, 6200), 0.2 * v); for (const [f, d] of [[659, 0], [784, 0.1], [988, 0.2]]) { tone(f, t + d, 0.8, 0.06 * v, "sine", sfx(), 0.006).connect(echo()); tone(f * 2, t + d, 0.3, 0.014 * v, "triangle", sfx(), 0.004); } },
  "pie-smokes"(t, v) { hiss(t, 0.7, 2900, 0.34 * v, { attack: 0.03, bend: 0.55, q: 0.5 }); tone(196, t, 0.1, 0.12 * v, "triangle", sfx(), 0.004, 0.8); },
  // Sugar that snows, and a knife that goes through the crust.
  "pie-sugar"(t, v) { hiss(t, 0.5, 6400, 0.07 * v, { attack: 0.12, bend: 0.8 }); for (let i = 0; i < 7; i++) hiss(t + r(0, 0.4), 0.012, r(5200, 7600), 0.07 * v); },
  "pie-cuts"(t, v) { for (let i = 0; i < 8; i++) hiss(t + i * 0.019 + r(0, 0.01), 0.018, r(1700, 4300), 0.36 * v * (1 - i * 0.08)); tone(168, t + 0.03, 0.08, 0.3 * v, "triangle", sfx(), 0.001, 0.6); hiss(t + 0.15, 0.24, 760, 0.22 * v, { attack: 0.05, bend: 0.6, q: 1.1 }); },
  "pie-crackles"(t, v) { for (let i = 0; i < 12; i++) hiss(t + r(0, 0.7) ** 1.2, 0.01, r(2200, 6400), 0.2 * v * (1 - i * 0.05)); },
}));
tune({
  // Wood that rolls over dough, and the breath of a hot oven.
  pin: { air: ["lowpass", 190, 640, 1, 0.34], tones: [["sine", 62, 104, 0.05], ["triangle", 124, 208, 0.012]] },
  oven: { air: ["lowpass", 130, 420, 0.7, 0.34], tones: [["sine", 58, 66, 0.05]] },
});

// ---------- his hands at it ----------
export function cook(K, o) {
  const { k, S } = K, q = begin({ soft: o.first, brief: o.brief, dice: o.dice || Math.random }), paints = [pastry(), flour("tableflour", { defines: { REACH: 0.34 } }), flour("ironflour", { defines: { REACH: 0.166 } }), iron(), fruit(), pastry(), fruit(), fruit(), pulp(), amber()], [dough, dust, dusted, metal, apple, dough2, apple2, apple3, inner, gold] = paints;
  // ---------- what stands there ----------
  K.cover(MAIN); K.cover(SIDE);
  // All of it lies on the iron sheet, and goes where that goes. pie: what is turned in the oven.
  const serving = new T.Group(), pie = new T.Group(), bed = K.at(TABLE.a, TOP, 0.005), skin = crust(q, dough), tray = sheet(metal), under = new T.Mesh(disc(0.163, 60), dusted), cloth = new T.Mesh(disc(0.34, 50), dust), pin = roller(), hook = poker(), L = { bot: 0, lift: 0, press: false, bulge: 0, flat: true, spin: 0, face: 0, hook: 0, tug: 0, hand: 0 };
  under.position.y = IRONED + 0.0002; under.renderOrder = 1; under.receiveShadow = true; skin.m.position.y = IRONED; pie.add(tray, under, skin.m); serving.add(pie); serving.position.copy(bed); serving.quaternion.copy(K.F.q); K.put(serving); cloth.position.copy(bed).y += 0.0006; cloth.receiveShadow = true; cloth.renderOrder = 1; K.put(cloth); K.put(pin.g); pin.g.quaternion.copy(K.F.q); K.put(hook); hook.visible = false; const honey = jar(gold); K.stands(honey, TABLE.a + 0.095, TOP, -0.262, 0.4); K.stands(apples(), TABLE.a, TOP, 0);
  // The slices: outer ring, inner ring, and a rose in the middle. w: where, from him around to the right, r: how far from the middle, t: since when it lies.
  const MANY = FAN.outer + FAN.inner + FAN.rose, slots = [], cut = moon(), seed = Float32Array.from({ length: MANY }, (_, i) => (i * 0.618 + 0.13) % 1), toast = new Float32Array(MANY), slices = new T.InstancedMesh(cut, apple, MANY), X = new T.Matrix4(), Q = new T.Quaternion(), pos = V(), size = V();
  cut.setAttribute("seed", new T.InstancedBufferAttribute(seed, 1)); cut.setAttribute("toast", new T.InstancedBufferAttribute(toast, 1).setUsage(T.DynamicDrawUsage)); for (const n of ["home0", "home1"]) cut.setAttribute(n, new T.InstancedBufferAttribute(new Float32Array(MANY * 4), 4)); slices.castShadow = slices.receiveShadow = true; slices.frustumCulled = false; slices.position.y = IRONED; pie.add(slices);
  const NONE = new T.Matrix4().makeScale(0, 0, 0); for (let i = 0; i < MANY; i++) slices.setMatrixAt(i, NONE);
  // ---------- the pieces ----------
  // One of them is taken out of the pie in the end, the others lie on plates around it: one drawing of a piece for all of them. Made now, filled when it is baked.
  const STEP = TAU / 6, COLS = 25, slab = new T.BufferGeometry(), faces = new T.BufferGeometry(), wedge = new T.Group(), HIGH = 62, SMALL = 0.86, FEW = 18, holder = new T.Object3D(), bits = new T.InstancedMesh(cut, apple3, FEW), dish = plate({ n: 30 });
  { const nv = ROW.length * COLS, idx = []; for (const [name, k2] of [["position", 3], ["normal", 3], ["data", 4], ["rest", 2]]) slab.setAttribute(name, new T.BufferAttribute(new Float32Array(nv * k2), k2)); for (let r = 0; r < ROW.length - 1; r++) for (let j = 0; j < COLS - 1; j++) { const a = r * COLS + j, b = a + COLS; idx.push(a, b, a + 1, a + 1, b, b + 1); } slab.setIndex(idx); for (const [name, k2] of [["position", 3], ["normal", 3], ["cut2", 3]]) faces.setAttribute(name, new T.BufferAttribute(new Float32Array(HIGH * 12 * k2), k2)); faces.setDrawRange(0, 0); }
  const gap = new T.Mesh(faces, inner), side2 = new T.Mesh(faces, inner), slice1 = new T.Mesh(skin.m.geometry, dough2), slice2 = new T.InstancedMesh(cut, apple2, MANY); slice2.instanceMatrix = slices.instanceMatrix;
  for (const m of [gap, side2, slice1, slice2]) { m.castShadow = m.receiveShadow = true; m.frustumCulled = false; m.position.y = IRONED; } gap.visible = false; wedge.visible = false; wedge.add(side2, slice1, slice2); pie.add(gap, wedge);
  const little = new T.Object3D(), low2 = PLATE.deep * 0.64; little.scale.setScalar(0.64); const rest = K.crowd([{ geo: K.solid(dish), mat: K.solid(dish, true), each: [little] }, { geo: slab, mat: dough2, y: low2, each: [holder] }, { geo: faces, mat: inner, y: low2, each: [holder] }, { geo: cut, mat: apple3, y: low2, each: bits }]);
  const back2 = blaze(1); back2.at[0].copy(K.at(0, 0.312, -0.2)); K.put(back2.m); back2.m.visible = false;
  k.drops.push(() => { for (const m of paints) back(m); gives(honey.userData.glass); back2.m.dispose(); slices.dispose(); slice2.dispose(); bits.dispose(); slab.dispose(); });
  k.glows.push({ p: K.at(0.07, 0.6, DEEP - 0.03), far: 1.2, hex: 0xffe8c8, get u() { return L.face > 0.01 ? 1 : 0; }, get power() { return L.face; } });
  // The light of the oven comes from its back, where the fire is, and a little from the room.
  const glow = k.glows.find((v) => v.hex === 0xff7a30); glow?.p.copy(K.at(0, 0.47, -0.2));
  const at = V(), to = V(), to2 = V();
  // A place on the iron, as a point of the world: x and z in millimetres from its middle. local: the other way round.
  const point = (x, z, y = 0, v = V()) => v.set(x * M, IRONED + y, z * M).applyQuaternion(K.F.q).add(serving.position), local = (p) => { at.copy(p).sub(serving.position); return [at.dot(K.F.u) * 1000, at.dot(K.F.h) * 1000]; };

  // ---------- how the dough lies ----------
  // Under the pin it has the shape of the pin, and before that a low wave runs along.
  const R = PIN.r, flat = (n, [, s, e], out, a, data, d) => {
    const x = q.x[n], z = q.z[n], h = q.h[n]; let y = h * (0.5 + 0.5 * s);
    if (s > 0 && L.press) { const u = z - q.pin.z, v = abs(u); if (v < R * 0.97) y = min(y, L.bot + R - sqrt(R * R - u * u)); if (L.bulge) { const w = (u * Math.sign(L.bulge) - 21) / 9; if (w > -2.5 && w < 2.5) y += abs(L.bulge) * exp(-w * w) * clamp(h / 8) * (n < ROUND * (RINGS - 1) ? 1 : 0.3); } }
    const r = e ? hypot(x, z) || 1 : 1, c = e ? 1 + (e * h) / r : 1; out[a] = x * c * M; out[a + 1] = y * M; out[a + 2] = z * c * M; data[d] = h; data[d + 1] = 0;
  };
  // Around the slices its rim is turned over, in pleats as his fingers make them. curl: how far that is, all around. In the oven it rises.
  const curl = new Float32Array(ROUND), angle = new Float32Array(N), far = new Float32Array(N), round = (f, w) => { const i = ((w / TAU) * ROUND + ROUND * 2) % ROUND, a = floor(i), b = i - a; return f[a] * (1 - b) + f[(a + 1) % ROUND] * b; }, pleat = (w) => { const s = (((w / TAU) * 11) % 1 + 1) % 1; return s < 0.84 ? ease(s / 0.84) : ease((1 - s) / 0.16); };
  const brownAt = (w) => { const { b } = q.oven, i = ((((P - w) / TAU) * PARTS) % PARTS + PARTS) % PARTS, a = floor(i), c = i - a; return b[a] * (1 - c) + b[(a + 1) % PARTS] * c; };
  // Where the skin of it is: w: which way, r: how far from the middle as long as it lay flat, h: how thick it is there, above or below, so far beyond its edge.
  let px = 0, py = 0;
  function bends(w, r, h0, s, e) {
    const up = q.oven ? q.oven.rise : 0, lump = pleat(w), F = FOLD - 2 + 4.5 * lump, c = round(curl, w), h = h0 * (1 + 0.55 * up * clamp((r - 96) / 24)), bend = (8.2 + 2.6 * lump) * (1 + 0.16 * up), l = r - F; let x = r, y = 0, t = 0;
    if (l > 0 && c > 0.002) { const arc = min(l, P * 1.04 * bend), R2 = bend / c; t = arc / R2; x = F + R2 * sin(t); y = R2 * (1 - cos(t)); if (l > arc) { x += cos(t) * (l - arc); y += sin(t) * (l - arc); } }
    const k2 = (s * h) / 2; px = x - sin(t) * k2 + cos(t) * e * h; py = y + h / 2 + cos(t) * k2 + sin(t) * e * h;
  }
  const crusty = (w, r) => brownAt(w) * (0.5 + 0.4 * clamp((r - 88) / 22) + 0.3 * clamp(py / 22));
  function folded(n, [, s, e], out, a, data, d) { const w = angle[n]; bends(w, far[n], q.h[n], s, e); out[a] = sin(w) * px * M; out[a + 1] = py * M; out[a + 2] = cos(w) * px * M; data[d] = q.h[n]; data[d + 1] = q.oven ? crusty(w, far[n]) : 0; }
  const lay = () => skin.draw(L.flat ? flat : folded);

  // ---------- the slices ----------
  // Every one leans on the one before it. way: so he goes around.
  function slot(i, a0, way) {
    const { outer, inner, rose } = FAN, f = (v) => sin(v * 12.9 + 4) * 0.5;
    if (i < outer) return { w: a0 + (way * i * TAU) / outer, r: FAN.far[0] + 1.6 * f(i), y: 5.4, lean: -0.17 * way, nod: 0.03, s: 1 + 0.05 * f(i + 9), t: -1, u: 0 };
    if (i < outer + inner) { const j = i - outer; return { w: a0 + 0.3 + (way * j * TAU) / inner, r: FAN.far[1] + 1.5 * f(i), y: 7.6, lean: -0.2 * way, nod: -0.17, s: 0.93 + 0.05 * f(i + 9), t: -1, u: 0 }; }
    const j = i - outer - inner; if (j > rose - 4) return { w: a0 + 0.2 + (way * j * TAU) / 3, r: 1.5, y: 14, lean: -0.4 * way, nod: -0.72, s: 0.44, t: -1, u: 0 }; return { w: a0 + 0.7 + (way * j * TAU) / (rose - 3), r: FAN.far[2], y: 11, lean: -0.34 * way, nod: -0.42, s: 0.72, t: -1, u: 0 };
  }
  // u: how far it has fallen. In the oven it gets soft and sinks.
  function put(i) { const v = slots[i], up = (1 - v.u) ** 2, soft = q.oven ? q.oven.rise : 0; slices.setMatrixAt(i, X.compose(pos.set(sin(v.w) * v.r * M, (v.y * (1 - 0.12 * soft) + 46 * up) * M, cos(v.w) * v.r * M), Q.setFromEuler(E2.set(v.nod - 0.5 * up, v.w + 0.5 * up, v.lean * (1 - 0.15 * soft), "YXZ")), size.set(v.s * (1 - 0.06 * soft), v.s * (1 - 0.18 * soft), v.s * (1 - 0.05 * soft)))); }
  const E2 = new T.Euler();
  // What still has to be laid he holds in his hand: a little pile of slices.
  function pile(from, p) { for (let j = 0; j < 4; j++) { const i = from + j; if (i >= FAN.outer) break; slices.setMatrixAt(i, X.compose(pos.copy(p).sub(serving.position).applyQuaternion(Q.copy(serving.quaternion).invert()).add(at.set(0, -IRONED + j * 0.0052, 0)), Q.setFromEuler(E2.set(0.12, L.hand + 0.1 * j, 0.05, "YXZ")), size.setScalar(1))); } }

  // ---------- what goes on by itself ----------
  const holdsPin = (stiff = 40) => { for (const [h, s] of [[k.right, 1], [k.left, -1]]) K.grab(h, to.copy(pin.g.position).addScaledVector(K.F.u, s * pin.grip), to2.copy(K.F.u).multiplyScalar(-s), stiff); };
  function posePin(dt) {
    const p = q.pin, on = p.h > 0 && q.turning <= 0; L.press = on; const want = on ? p.h * 0.94 : 2.5; L.bot += (want - L.bot) * (1 - exp(-dt * (on ? 60 : 22))); L.bulge += ((on ? Math.sign(p.v) * clamp(abs(p.v) / 500) * p.h * 0.17 : 0) - L.bulge) * (1 - exp(-dt * 20)); L.lift += ((q.turning > 0 ? 13 : p.on ? 0 : 26) - L.lift) * (1 - exp(-dt * 26));
    point(0, p.z, (L.bot + R + L.lift) * M, pin.g.position); pin.body.rotation.x = p.spun; holdsPin();
  }
  let puff = 0, crack = 0;
  k.alive.push((t, dt) => {
    for (const m of paints) m.userData.uni.t.value = t % 211;
    if (slots.length) { let moved = false; slots.forEach((v, i) => { if (v.t < 0 || v.u >= 1) return; v.t += dt; v.u = min(1, v.t / 0.11); put(i); moved = true; }); if (moved) slices.instanceMatrix.needsUpdate = true; }
    const ov = q.oven; if (!ov) return;
    const hot = ov.on ? 1 : 0.5, b = ov.b.reduce((a, v) => a + v, 0) / PARTS; pie.rotation.y = -ov.a;
    for (let i = 0; i < MANY; i++) { toast[i] = brownAt(slots[i].w) * (i < FAN.outer ? 1 : i < FAN.outer + FAN.inner ? 0.82 : 0.95); put(i); } cut.attributes.toast.needsUpdate = slices.instanceMatrix.needsUpdate = true;
    const u = apple.userData.uni; u.soft.value = clamp(b * 1.15 + 0.15 * ov.rise); u.boil.value = ov.on ? clamp(ov.rise * 1.4 - 0.5) * 0.9 : u.boil.value * exp(-dt * 2); u.glaze.value = max(u.glaze.value, 0.5 * clamp(b)); dusted.userData.uni.thick.value = 1 - 0.55 * clamp(b); dough.userData.uni.glaze.value = max(dough.userData.uni.glaze.value, 0.4 * clamp(b)); lay();
    if ((puff -= dt) < 0) { puff = 0.11; const a = rnd(0, 7), r = sqrt(Math.random()) * 110; K.steam.add(point(cos(a) * r, sin(a) * r, 0.03), rnd(0.07, 0.12), (0.1 + 0.26 * ov.rise + 0.5 * ov.dark) * hot * S.fog, clamp(ov.dark * 1.3), rnd(0.8, 1.2)); }
    if (ov.on) { voice("oven", 0.8, 0.4 + 0.2 * sin(t * 1.7), 1); voice("fry", 0.16 + 0.2 * clamp(ov.rise * 1.5 - 0.5), 0.35, 0); if ((crack -= dt) < 0) { crack = rnd(0.5, 1.3) / (1 + b); k.play("hand-crackle", 0.3); } back2.set(0, 0.78 + 0.08 * sin(t * 9) + 0.06 * sin(t * 15.3), [0.1, 0.17, 0.22], 0.1); }
  });
  posePin(1); lay();

  // ---------- he rolls it out ----------
  const glass = (x, z, y = 0, up = 0) => { const [u, v] = k.pixels(point(x, z, y)); return [clamp(u, 40, k.W - 90), clamp(v + up, 44, k.H - 20)]; };
  function* rolling() {
    const { thumb } = k; let t = 0, off = 0, held = false, up = true, loud = 0;
    K.say("Раскатывайте: от края до края");
    for (;;) {
      const dt = yield; t += dt; let want = null;
      // The pin stays where it is when he takes it, and comes under his thumb by and by.
      if (thumb.down && t > (o.talk ? 0.35 : 0.1)) { const z = local(k.ray(thumb.x, thumb.y, point(0, 0), UP))[1]; if (!held || thumb.hit) { off = clamp(q.pin.z - z, -150, 150); held = true; } want = z + off; off *= exp(-dt * 1.6); } else held = false;
      for (const e of roll(q, dt, want)) {
        if (e === "meets") { k.play("pie-meets", 0.35 + 0.65 * q.pin.load); k.jolt(0.06 + 0.1 * q.pin.load, UP); k.buzz(6); }
        else if (e === "turns") { k.play("pie-turns", 0.8); k.buzz(8); for (let i = 0; i < 2; i++) k.puff(point(rnd(-90, 90), rnd(-60, 90), 0.01), UP, 2, 0.5, [1, 0.97, 0.9]); }
        else if (e === "done") { k.play("pie-round", 1); k.buzz(14); }
      }
      posePin(dt); lay(); loud += ((q.pin.on && q.pin.h ? clamp(abs(q.pin.v) / 700) : 0) - loud) * (1 - exp(-dt * 14)); voice("pin", loud * 0.9, clamp(0.2 + 0.5 * clamp(abs(q.pin.v) / 1200) + 0.3 * (1 - q.pin.load)), 1);
      // A good hand goes from one edge to the other, and back.
      const r = min(150, 24 + [0, 21, 42, 63].reduce((a, j) => a + hypot(q.x[RINGS * ROUND + j], q.z[RINGS * ROUND + j]) / 4, 0)); if (up && q.pin.z < -r + 14) up = false; else if (!up && q.pin.z > r - 14) up = true;
      k.want = { how: "swipe", kind: "roll", sec: 1.5, quiet: t > 6 ? 5 : K.hush(), path: [glass(0, r), glass(0, -r), glass(0, r)], next: glass(0, (up ? -1 : 1) * (r + 46)) };
      if (q.done) break;
    }
    k.want = null;
  }
  // The pin goes, and the dough is round as the iron.
  function* even() {
    const p0 = V().copy(pin.g.position), p1 = K.at(TABLE.a + 0.05, TOP + 0.16, 0.62); L.press = false; k.line(null);
    yield* over(0.28, (u) => { const w = hard(u); rounds(q, ease(min(1, u * 1.4))); pin.g.position.lerpVectors(p0, p1, w); pin.g.visible = u < 0.98; holdsPin(60); lay(); });
    pin.g.visible = false; k.rest(9); for (let n = 0; n < N; n++) { angle[n] = atan2(q.x[n], q.z[n]); far[n] = hypot(q.x[n], q.z[n]); } L.flat = false;
  }

  // ---------- slices all around ----------
  function curls(dt, all = false) {
    // Where slices lie the rim comes over them, a moment later.
    const f = q.fan; let c = 1; for (let j = 0; j < ROUND; j++) { const w = (j / ROUND) * TAU, behind = f.way ? (((w - f.a0) * f.way) % TAU + TAU) % TAU : 9, on = all || (behind < f.done - 0.55 && behind > 0.25); if (on) curl[j] = min(1, curl[j] + dt * 3.4); c = min(c, curl[j]); }
    for (let j = 0; j < ROUND; j++) curl[j] += (0.5 * (curl[(j + 1) % ROUND] + curl[(j + ROUND - 1) % ROUND]) - curl[j]) * min(1, dt * 9) * (curl[j] < 1 ? 1 : 0); lay(); return c;
  }
  function* fanning() {
    const { thumb } = k, f = fans(q), p = V(), goal = V(), side = V(); let t = 0, folds = 0, held = false; const begins = anew(thumb); L.hand = 0;
    K.say("Ведите по краю: дольки лягут сами");
    for (;;) {
      const dt = yield; t += dt; let w = null;
      // The last stroke of the pin is none for the apples.
      held = begins(dt) && thumb.down; if (held) { const [x, z] = local(k.ray(thumb.x, thumb.y - 14, point(0, 0, 0.01), UP)); if (hypot(x, z) > 34) w = atan2(x, z); }
      for (const e of lays(q, dt, w)) {
        if (!slots.length) for (let i = 0; i < MANY; i++) slots.push(slot(i, f.a0, f.way || 1));
        if (e === "lays") { const i = f.laid > 1 ? [...slots.keys()].find((n) => slots[n].t < 0) : 0; if (i === 1) for (let j = 1; j < MANY; j++) slots[j] = slot(j, f.a0, f.way || 1); slots[i].t = 0; k.play("pie-lay", 0.8, i); k.buzz(4); }
        else if (e === "round") k.buzz(12);
      }
      for (let i = 0; i < f.laid && slots.length; i++) if (slots[i].t < 0) slots[i].t = 0;
      // His hand goes ahead of them, with what is left.
      const front = f.a0 === null ? P : f.a0 + f.way * (f.done + 0.24); L.hand = front; point(sin(front) * 112, cos(front) * 112, 0.046 + (held ? 0 : 0.016), goal); if (t <= dt * 1.5) p.copy(goal); p.lerp(goal, 1 - exp(-dt * 22)); pile(slots.length ? f.laid : 0, p); slices.instanceMatrix.needsUpdate = true;
      side.copy(K.F.h).multiplyScalar(0.72).addScaledVector(K.F.u, 0.5 + 0.2 * sin(front)).normalize(); K.lay(k.right, to.copy(p).addScaledVector(side, 0.082).addScaledVector(UP, 0.03), to2.copy(side).multiplyScalar(-1).addScaledVector(UP, -0.34), V().copy(UP).addScaledVector(side, 0.3), HOLDS, 26);
      const c = curls(dt); if (c > 0.02 && !folds) { folds = 1; k.play("pie-folds", 0.7); }
      // From the far side to the right, and all around; or the way he has begun.
      const way = f.way || -1, n = f.a0 === null ? P : f.a0 + way * (f.done + 0.55), ahead = Array.from({ length: 19 }, (_, i) => { const a = n + way * (i / 18) * TAU * 0.94; return glass(sin(a) * 104, cos(a) * 104, 0, 14); });
      k.want = { how: "swipe", kind: "fan", sec: 2.4, quiet: K.hush(), path: ahead, next: ahead[0] };
      if (f.ready) break;
    }
    k.want = null; k.line(null); k.rest(9);
    // The inner ring and the rose come by themselves, while the last of the rim curls over.
    let n = FAN.outer, c = 0; k.play("pie-folds", 0.8);
    yield* over(0.62, (u) => { for (; n < MANY && u * 1.12 >= (n - FAN.outer + 1) / (MANY - FAN.outer); n++) { slots[n].t = 0; k.play("pie-lay", 0.5, n - FAN.outer + 4); } c = curls(k.dt, true); });
    for (let i = 0; i < 60 && c < 0.995; i++) c = curls(yield, true); curl.fill(1); for (const v of slots) v.t = max(v.t, 0); lay();
  }
  const HOLDS = { bend: [[0.42, 0.5, 0.3], [0.38, 0.48, 0.3], [0.42, 0.52, 0.32], [0.54, 0.64, 0.4]], fan: 0.12, thumb: [[-0.42, -0.78, -0.46], [-0.08, -0.72, -0.69], [0.06, -0.3, -0.95]] };

  // ---------- into the oven ----------
  const HELD = 0.2, HOT = { c: 0.095, y: RACK + 0.002 }, BEFORE = DEEP + 0.28, SHOVE = { p: K.at(0, 0.93, DEEP + 0.56), at: K.at(0, 0.4, 0.3) }, look = { p: K.at(0.0, 0.69, DEEP + 0.165), at: K.at(0, 0.39, 0.085) }, both = (stiff = 50, side = K.F.u, front = K.F.h) => { for (const h of k.hands) K.holds(h, serving.position, HELD, h.side, stiff, side, front, 0.02); };
  function* carries() {
    const from = V().copy(serving.position), mid = K.at(-0.52, TOP + 0.08, 0.8), end = K.at(0, HOT.y + 0.05, BEFORE), a = V(), b = V(), e0 = k.eye.pp.clone(), a0 = k.eye.aa.clone(), e1 = SHOVE.p, a1 = SHOVE.at; let open = false;
    back2.m.visible = true;
    yield* over(0.95, (u) => {
      const w = ease(u); serving.position.copy(a.lerpVectors(from, mid, w)).lerp(b.lerpVectors(mid, end, w), w).addScaledVector(UP, 0.1 * sin(min(1, u * 1.5) * P)); k.stand(a.lerpVectors(e0, e1, w).addScaledVector(UP, 0.05 * sin(u * P)), b.lerpVectors(a0, a1, ease(min(1, u * 1.15))), 60); both(60);
      if (!open && u > 0.3) { open = true; k.play("pie-door", 1); } K.oven.open = ease(clamp((u - 0.3) / 0.34)) * (1 + 0.04 * sin(clamp((u - 0.6) / 0.4) * 9) * (1 - u)); K.oven.heat = ease(clamp((u - 0.3) / 0.5)); L.face = 0.1 * ease(clamp((u - 0.4) / 0.6));
    });
  }
  function* pushes() {
    const { thumb } = k; let t = 0, u = 0, top = thumb.y; K.say("В печь: толкните от себя"); k.stand(SHOVE.p, SHOVE.at, 5);
    for (;;) {
      const dt = yield; t += dt; if (thumb.hit || !thumb.down) top = thumb.y + u * 84; else top = max(top, thumb.y); const want = thumb.down ? clamp((top - thumb.y) / 84) : 0; u += clamp(want - u, -dt * 3, dt * 7); serving.position.copy(K.at(0, HOT.y + 0.05 * (1 - ease(min(1, u * 2.4))), BEFORE - (BEFORE - HOT.c) * 0.45 * u)); both(44);
      const a = k.safe(serving.position, 0, -100); k.want = { how: "pull", kind: "in", at: a, dir: [0, -1], long: 96, free: t > 0.12, quiet: K.hush() };
      if (u > 0.62 || t > 30) break;
    }
    k.want = null; k.play("pie-slides", 1); const z0 = BEFORE - (BEFORE - HOT.c) * 0.45 * u; k.stand(look.p, look.at, 5.5);
    yield* over(0.24, (v) => { serving.position.copy(K.at(0, HOT.y, z0 + (HOT.c - z0) * ease(v))); if (v < 0.5) both(50); else k.rest(10); });
    k.jolt(0.12, UP); k.buzz(10); k.rest(9);
  }
  // It browns at the back first: he turns it with his hook, and pulls it out when it is golden all around.
  function* browns() {
    const { thumb } = k, h = grip(), ov = bakes(q), tip = V(), goal = V(), hand = V(), way = V(); let was = null, t = 0, slid = 0, told = false, side = 0, tugs = false; hook.visible = true; tip.copy(point(40, 230, 0.05)); K.say("Сзади жарче: поворачивайте пирог");
    for (;;) {
      const dt = yield; t += dt; const [cx, cy] = k.pixels(point(0, 0, 0.012)), flat2 = clamp((k.pixels(point(0, 100, 0.012))[1] - k.pixels(point(0, -100, 0.012))[1]) / max(1, k.pixels(point(100, 0, 0.012))[0] - k.pixels(point(-100, 0, 0.012))[0]), 0.3, 1);
      hold(h, thumb); let turn = null;
      // Wherever he takes hold of it: it goes with his thumb.
      if (thumb.down) { const dx = thumb.x - cx, dy = (thumb.y - cy) / flat2, a = atan2(dx, -dy); if (thumb.hit || was === null) { k.play("pie-hook", 0.7); turn = 0; side = clamp(dx / 130, -0.9, 0.9); } else { const d = a - was; turn = clamp(d - TAU * Math.round(d / TAU), -0.4, 0.4) * clamp(hypot(dx, dy) / 40); } was = a; } else was = null;
      for (const e of bake(q, dt, turn)) { if (e === "smokes") { k.play("pie-smokes", 0.9); if (!told) K.say("Дымит: поверните другой стороной"); } else if (e === "golden" && !told) { told = true; k.play("pie-golden", 1); k.buzz(12); K.say(ov.dark > 0.02 ? "Готов! Тяните скорее к себе" : "Золотистый! Тяните к себе"); } }
      // Nobody waits for the last pale bit while all the rest of it burns.
      if (!told && ov.dark > 0.3) { told = true; K.say("Горит! Тяните к себе"); }
      slid += abs(ov.v) * dt; if (slid > 0.5) { slid = 0; k.play("pie-scrapes", 0.7); if (thumb.down) k.buzz(3); }
      // The tip of his hook sticks to the near rim and goes along with it, as far as his arm goes.
      if (turn !== null) { side = clamp(side - turn, -0.95, 0.95); } L.hook += ((turn !== null ? 1 : 0) - L.hook) * (1 - exp(-dt * 16)); goal.copy(point(sin(side) * (IRON + 2), cos(side) * (IRON + 2), 0.008 + 0.035 * (1 - L.hook))); tip.lerp(goal, 1 - exp(-dt * 30)); pokes(tip, hand, way);
      k.want = ov.all || ov.dark > 0.3 ? { how: "swipe", kind: "out", sec: 1.3, path: [[cx, clamp(cy - 20, 60, k.H - 150)], [cx, clamp(cy + 110, 90, k.H - 24)]], next: thumb.down ? [cx, thumb.y + 90] : [cx, clamp(cy - 20, 60, k.H - 150)], quiet: K.hush(ov.dark >= 0.1) } : { how: "turn", kind: "spin", at: [cx, cy], r: 74, speed: 3.4, quiet: K.hush() };
      const pulled = h.pull >= OUT && h.far <= h.pull * STRAY; if ((pulled && lets(q)) || gone(q)) break;
      // It is not ready: it only comes a little way, and goes back.
      if (pulled && !tugs) { tugs = true; L.tug = 1; k.play("pie-scrapes", 1); } else if (!pulled) tugs = false; L.tug *= exp(-dt * 7); serving.position.copy(K.at(0, HOT.y, HOT.c + 0.03 * L.tug * (1 - L.tug) * 4));
    }
    k.want = null; ov.on = false; ov.v = 0; k.line(null);
    // The hook takes it along.
    const z0 = HOT.c; k.play("pie-slides", 0.9); const a0 = ov.a, a1 = Math.round(a0 / P) * P; yield* over(0.34, (u) => { const w = ease(u); ov.a = a0 + (a1 - a0) * w; serving.position.copy(K.at(0, HOT.y + 0.03 * w, z0 + (BEFORE - z0) * w)); tip.copy(point(0, IRON + 2, 0.006)); pokes(tip, hand, way); });
    hook.visible = false; k.rest(12); k.play("pie-crackles", 0.9);
  }
  function pokes(tip, hand, way) { const a = (tip.x - serving.position.x) * K.F.u.x + (tip.z - serving.position.z) * K.F.u.z; hand.copy(K.at(0.13 + a * 0.55, 0.64, DEEP + 0.33)); way.subVectors(hand, tip).normalize(); hook.position.copy(tip); hook.quaternion.setFromUnitVectors(UP, way); K.grab(k.right, to.copy(tip).addScaledVector(way, ROD - 0.05), way, 44); }

  // ---------- cut ----------
  // It is baked: now one can say what a piece of it looks like. to: which way the piece that is taken out points.
  function cutsIt(to3) {
    const w0 = to3 - STEP / 2, mean = (f) => Array.from({ length: RINGS + 1 }, (_, i) => { let v = 0; for (let j = 0; j < ROUND; j++) v += f[i * ROUND + j]; return v / ROUND; }), R1 = mean(far), H1 = mean(q.h), src = skin.m.geometry.attributes, from = (((w0 - angle[RINGS * ROUND]) / TAU) * ROUND % ROUND + ROUND) % ROUND;
    for (const [m, v] of [[dough, 1], [apple, 1], [dough2, -1], [apple2, -1]]) m.userData.uni.piece.value.set(w0, STEP, v);
    // Its crust: so many columns of the whole one, a little more than it needs: the paint cuts them off. The rolling has drawn them aside, so it begins with the first one that lies before the knife all the way.
    const P2 = src.position.array, late = (j) => { let v = -9; for (let r = 0; r < ROW.length; r++) { const n = (r * ROUND + ((j % ROUND) + ROUND) % ROUND) * 3, x = P2[n], z = P2[n + 2]; if (hypot(x, z) > 0.006) v = max(v, Math.atan2(sin(Math.atan2(x, z) - w0), cos(Math.atan2(x, z) - w0))); } return v; };
    let j0 = floor(from) + 5; for (let i = 0; i < 16 && late(j0) > 0; i++) j0--; for (const [name, k2] of [["position", 3], ["normal", 3], ["data", 4], ["rest", 2]]) { const a = slab.attributes[name].array, b = src[name].array; for (let r = 0; r < ROW.length; r++) for (let j = 0; j < COLS; j++) { const u = (r * COLS + j) * k2, v = (r * ROUND + ((j0 + j + ROUND) % ROUND)) * k2; for (let c = 0; c < k2; c++) a[u + c] = b[v + c]; } slab.attributes[name].needsUpdate = true; }
    // Both of its sides: a band of crust, and what it holds: as high as the slices that lie there, and between their rings there is only dough.
    const hump = (x, a, l, h) => h * clamp((x - a + 1) / 5) ** 0.5 * clamp((a + l - x) / 5) ** 0.5; let n = 0; const A = faces.attributes, add = (w, [x, y, c], sg) => { const i = n++ * 3; A.position.array.set([sin(w) * x * M, y * M, cos(w) * x * M], i); A.normal.array.set([cos(w) * sg, 0, -sin(w) * sg], i); A.cut2.array.set([x * M, y * M, c], i); };
    for (const [w, sg] of [[w0, -1], [w0 + STEP, 1]]) {
      const top2 = [], low = []; R1.forEach((r, i) => { bends(w, r, H1[i], 1, 0); top2.push([px, py, 0]); bends(w, r, H1[i], -1, 0); low.push([px, py, 1]); });
      for (let i = 0; i < RINGS; i++) for (const v of [low[i], low[i + 1], [...top2[i].slice(0, 2), 1], [...top2[i].slice(0, 2), 1], low[i + 1], [...top2[i + 1].slice(0, 2), 1]]) add(w, v, sg);
      const end = top2[RINGS], line = [...top2.filter((_, i) => i % 2 === 0 || i > RINGS - 12), ...Array.from({ length: 27 }, (_, i) => { const x = (end[0] - 1.5) * (1 - i / 26); return [x, top2[0][1] + 0.4 + hump(x, FAN.far[0], 33, 9.5) + hump(x, FAN.far[1], 31, 9) + hump(x, -30, 62, 11.5), 0]; })];
      for (const t of T.ShapeUtils.triangulateShape(line.map(([x, y]) => new T.Vector2(x, y)), [])) for (const i of t) if (n < HIGH * 12) add(w, line[i], sg);
    }
    faces.setDrawRange(0, n); for (const a of Object.values(A)) a.needsUpdate = true;
    // On a plate it lies with its point to him.
    const c = V(sin(to3) * 0.078, 0, cos(to3) * 0.078).multiplyScalar(SMALL); holder.rotation.y = P - to3; holder.scale.setScalar(SMALL); holder.position.copy(c).applyAxisAngle(UP, P - to3).multiplyScalar(-1); holder.updateMatrix();
    // Every slice that reaches into the piece lies on it, and the knife has gone through it: what is beside the piece is not there.
    const A2 = cut.attributes, B2 = rest.parts[3].geometry.attributes, rows = (to2, n2, { elements: e }) => { to2.home0.array.set([e[0], e[4], e[8], e[12]], n2 * 4); to2.home1.array.set([e[2], e[6], e[10], e[14]], n2 * 4); };
    for (let i = 0; i < MANY; i++) { slices.getMatrixAt(i, X); rows(A2, i, X); }
    const near2 = slots.map((v, i) => [abs(Math.atan2(sin(v.w - to3), cos(v.w - to3))) - MOON.l / max(20, v.r) * 0.9, i]).sort((a, b) => a[0] - b[0]).slice(0, FEW); near2.forEach(([d, i], j) => { slices.getMatrixAt(i, X); if (d > STEP * 0.5) X.makeScale(0, 0, 0); for (let n2 = 0; n2 < B2.home0.count; n2 += FEW) { rows(B2, n2 + j, X); B2.seed.array[n2 + j] = seed[i]; } bits.setMatrixAt(j, X.premultiply(holder.matrix)); });
    for (const a of [A2.home0, A2.home1, B2.home0, B2.home1, B2.seed]) a.needsUpdate = true;
    // A shadow knows nothing of the knife: that of the cut sides is enough.
    rest.parts[1].castShadow = rest.parts[3].castShadow = false;
    // The same knife for the others.
    apple3.userData.uni.piece.value.set(w0, STEP, -1);
    const b = q.oven.b.reduce((a, v) => a + v, 0) / PARTS, u = apple.userData.uni; for (const m of [apple2, apple3]) for (const name of ["glaze", "soft"]) m.userData.uni[name].value = u[name].value; apple3.userData.uni.baked.value = b * 0.95; dough2.userData.uni.glaze.value = dough.userData.uni.glaze.value;
  }

  return {
    view: K.look(TABLE.a, 0.005, [0.012, 0.385, 0.262], [0.002, 0, 0.02]),
    log: () => ({ holes: +q.holes.toFixed(3), golden: +(q.oven?.golden ?? 0).toFixed(2), dark: +(q.oven?.dark ?? 0).toFixed(2) }), now: { q, L, slab, bits, slices, rest, crust: dough2 },
    *own() { yield* rolling(); yield* even(); yield* fanning(); yield* carries(); yield* pushes(); yield* browns(); return worth(q); },
    // Out of the heat, close before his eyes.
    *plate() {
      const from = V().copy(serving.position), goal = K.at(0, 0.66, DEEP + 0.42), q0 = serving.quaternion.clone(), q1 = K.F.q.clone().multiply(EU(0.3, 0, 0)); k.stand(K.at(0, 1.0, DEEP + 0.7), K.at(0, 0.62, DEEP + 0.36), 5);
      yield* over(0.5, (u) => { const w = ease(u); serving.position.lerpVectors(from, goal, w); serving.quaternion.slerpQuaternions(q0, q1, w); both(40); K.oven.heat = 1 - 0.6 * w; L.face = 0.1 * (1 - w); });
      L.face = 0;
    },
    // Sugar falls on it like snow, it is cut, and the first piece comes out with its steam.
    *last() {
      const to3 = 0.42 + q.oven.a, dir = V(sin(to3), 0, cos(to3)); cutsIt(to3); gap.visible = wedge.visible = true; let snows = false, comes = false;
      yield* over(1.25, (_, t) => {
        const snow = clamp((t - 0.05) / 0.5), u = ease(clamp((t - 0.5) / 0.42)); for (const m of [dough, dough2]) m.userData.uni.sugar.value = 0.8 * snow; for (const m of [apple, apple2, apple3]) m.userData.uni.glaze.value = max(m.userData.uni.glaze.value, 0.95 * clamp(t / 0.6));
        if (!snows && t > 0.1) { snows = true; k.play("pie-sugar", 0.8); } if (!comes && t > 0.46) { comes = true; k.play("pie-cuts", 0.9); k.buzz(8); for (let i = 0; i < 4; i++) K.steam.add(serving.localToWorld(at.copy(dir).multiplyScalar(rnd(0.03, 0.11)).applyAxisAngle(UP, pie.rotation.y).add(to.set(0, 0.02, 0))), rnd(0.06, 0.1), rnd(0.4, 0.6), 0, rnd(0.8, 1.2)); }
        wedge.position.copy(dir).multiplyScalar(0.034 * u); wedge.position.y = 0.0045 * sin(u * P * 0.5);
      });
    },
    copies: (list) => { rest.set(list); }, comes: (list) => rest.move(list),
    g: serving, r: 0.176, edge: 0.02, high: 0.05,
  };
}
