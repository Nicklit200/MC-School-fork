// The porridge: how it looks and what his hands do with it. The rules: porridge.js, the honey: honeylook.js, his kitchen: ../kitchen.js.
import * as T from "three";
import { BOWL, POT, SLOP, bowl, ladle, pot, slop, spoon as wooden } from "../cookware.js";
import { tune, voice } from "../craftsound.js";
import { ease, hard, span } from "../deeds.js";
import { apart, rand } from "../dice.js";
import { SPLINE, back, dye, lin, net } from "../gloss.js";
import { FIRES, STAND, TOP } from "../hob.js";
import { MAIN, SIDE, anew, over } from "../kitchen.js";
import { EU, mesh } from "../layers.js";
import { V } from "../palms.js";
import { more } from "../sound.js";
import { DIPPER, JAR, LAMP, LIES, amber, dipper, gives, jar, thread, through } from "./honeylook.js";
import { CATCH, CELL, CORN, GRAIN, IN, INSIDE, M as FINE, N, SIZE, SWEET, WIDE, WIDTH, begin, brown, carried, fill, gone, leads, on2, spiral, stir, sweetens, worth } from "./porridge.js";

const P = Math.PI, { sin, cos, max, min, abs, hypot, exp, floor, sqrt } = Math, clamp = (v, a = 0, b = 1) => max(a, min(b, v)), M = 0.001, UP = V(0, 1, 0), rnd = (a, b) => a + Math.random() * (b - a), wob = (v) => (rand() - 0.5) * v;
// How far the porridge goes in the pot, and how many bubbles may swell in it at once.
const SEEN = 0.1452, DOMES = CATCH.most + 1;

// ---------- paints ----------
const POTNET = `uniform sampler2D sheet, drift; ${SPLINE} vec4 lies(vec2 p) { return spline(sheet, p / ${(SIZE * M).toFixed(5)} + .5, ${N}.); } vec4 went(vec2 p) { return spline(drift, p / ${(SIZE * M).toFixed(5)} + .5, ${N}.) * .001; }
  // What swells under its skin. o: where, how wide, and what it does: up to 1 it swells, from 2 to 3 it has burst and closes again, from 4 on it only sinks. l: how far from its middle.
  uniform vec4 domes[${DOMES}];
  float swells(float l, float w) { float k = max(0., 1. - l * l), cap = k * k * (1.9 - .9 * k) * .74; if (w < 1.5) return cap * w * w * (3. - 2. * w); if (w > 3.5) { float v = clamp(w - 4., 0., 1.); return cap * (1. - v) * (1. - v) * (1. - v); } float v = clamp(w - 2., 0., 1.), R = .66 * (1. - v * v); return (cap * .55 * smoothstep(R * .7, R * 1.2 + .05, l) + .26 * exp(-pow((l - R) / .13, 2.)) - .42 * smoothstep(R * 1.05, R * .4, l)) * (1. - v) * step(l, 1.6); }
  float tall(vec2 p) { float y = lies(p).a * .001; for (int i = 0; i < ${DOMES}; i++) { vec4 o = domes[i]; if (o.z > 0.) { float l = length(p - o.xy) / o.z; if (l < 1.6) y += swells(l, o.w) * o.z; } } return y; }`;
// Corn: from a cloud in clear water to something that stands like a wall. One text for the pot, for what hangs on his ladle and for the bowl, each with its own way to say where it is.
const GRITS = `
  vec3 mash(vec4 G, vec4 H, vec4 K, float thick) {
    vec3 c = mix(${lin(0xe28a14)}, ${lin(0xffc647)}, clamp(.1 + .64 * G.r + .44 * (H.r - .5), 0., 1.)); c = mix(c, ${lin(0xffe39a)}, smoothstep(.62, .84, K.g) * .5); c = mix(c, ${lin(0xb96a10)}, smoothstep(.36, .2, K.g) * .5 * smoothstep(.35, .7, H.g)); c = mix(c, ${lin(0xffd46a)}, smoothstep(.1, .0, K.a) * .16);
    return mix(mix(${lin(0xf0b955)}, c, .4), c, smoothstep(.12, .55, thick));
  }
  // What has caught and come up from the bottom: flakes of crust that hang together in patches, toffee at their edge and dark in the middle. The more there is of it, the more patches and the blacker. bit: how much of it is at a place.
  vec3 crust(vec3 c, vec2 g, float dirt, out float bit) {
    vec4 L = texture2D(hills, g * .55 + .31), A = texture2D(hills, g * 1.9 + .17), B = texture2D(hills, g * 4.3 + .53); float much = smoothstep(.0, .9, dirt), lies2 = smoothstep(.66 - .5 * much, .8 - .42 * much, L.r * .62 + A.b * .38), f = A.r * .55 + B.g * .45 + .1 * much;
    bit = smoothstep(.6, .68, f) * lies2 * smoothstep(.0, .06, dirt); c = mix(c, c * ${lin(0xd89a58)}, lies2 * smoothstep(.0, .5, dirt) * .7); float core = smoothstep(.66, .76, f) * (.35 + .65 * much);
    return mix(c, mix(${lin(0xa05a1e)}, ${lin(0x2a140a)}, core), bit * .94);
  }`;
const corn = () => dye("mash", {
  transparent: true, uni: { sheet: null, drift: null, thick: 0, hot: 0, turns: 0.5, wide: SEEN, stir: new T.Vector3(), domes: Array.from({ length: DOMES }, () => new T.Vector4()) }, vertex: "varying vec2 vG; " + POTNET, place: "vG = position.xz; transformed.y += tall(position.xz);",
  head: "uniform float thick, hot, turns, wide; uniform vec3 stir; varying vec2 vG; float shine = 1., body = 1.; " + POTNET + GRITS,
  paint: `
    float e = .0032, R = length(vG) / wide, h = tall(vG); vec4 A = lies(vG), D = went(vG); vec2 q = clamp((h - vec2(tall(vG + vec2(e, 0.)), tall(vG + vec2(0., e)))) / e, -1.9, 1.9), ga = (vG + D.xy) / .17, gb = (vG + D.zw) / .17;
    // It is carried along, and would be drawn out for ever: so it is painted twice, each of them begins anew while the other one is seen.
    vec4 G = mix(texture2D(hills, gb * .8), texture2D(hills, ga * .8), turns), H = mix(texture2D(hills, gb * 2.3 + .3), texture2D(hills, ga * 2.3 + .3), turns), K = mix(texture2D(hills, gb * 5.6 + .6), texture2D(hills, ga * 5.6 + .6), turns);
    float drawnOut = length(fwidth(ga * turns + gb * (1. - turns))) / max(1e-6, length(fwidth(vG / .17))), whole = smoothstep(2.6, 1.2, drawnOut); K = mix(vec4(.5), K, whole);
    float there = max(0., A.r), cloud = 1. - exp(-there * (.25 + 1.5 * G.r + .9 * H.r) * 1.25); body = mix(cloud, 1., smoothstep(.26, .46, thick));
    vec3 c = mash(G, H, K, thick); c *= mix(.9 + .22 * H.g, 1., thick);
    // Single grains, as long as it is thin.
    float grain = smoothstep(.66, .8, K.g) * clamp(there * 1.6, 0., 1.) * (1. - smoothstep(.3, .6, thick)); c = mix(c, ${lin(0xffd35c)}, grain * .7); body = max(body, grain * .85);
    // Brown crumbs from the bottom, and the crust itself where his spoon lays it bare.
    float dirt = clamp(A.g, 0., 1.2), crumb = 0., cr2 = 0.; c = mix(crust(c, gb, dirt, crumb), crust(c, ga, dirt, cr2), turns); crumb = mix(crumb, cr2, turns);
    float bare = smoothstep(-.006, -.017, A.a * .001) * smoothstep(.15, .6, A.b); c = mix(c, mix(${lin(0x6d3a14)}, ${lin(0x2a140a)}, H.r), bare);
    // ---------- what swells ----------
    float skin = 0., hole = 0.; for (int i = 0; i < ${DOMES}; i++) { vec4 o = domes[i]; if (o.z > 0.) { float l = length(vG - o.xy) / o.z, v = o.w - 2.; if (l < 1.3) { if (o.w < 1.5) skin = max(skin, smoothstep(1., .35, l) * o.w); else if (o.w < 3.5) hole = max(hole, smoothstep(.66 * (1. - v * v), .4 * (1. - v * v), l) * (1. - v)); } } }
    c = mix(c, mix(c, ${lin(0xffd257)}, .55) * 1.12, skin * .8); c = mix(c, ${lin(0x8a4d0c)}, hole * .85);
    // Deep in its road it is darker, and where it leans against the wall there is a skin.
    c *= clamp(1. + h * 20., .5, 1.1); c = mix(c, c * vec3(.94, .8, .56), smoothstep(.955, .995, R) * .7 * smoothstep(.3, .6, thick));
    // ---------- as long as it is water ----------
    // Bubbles come up in the middle and burst, and round his spoon it makes rings.
    vec4 b = beads(vG + .01, .026, hot * smoothstep(1., .2, R) * (1. - smoothstep(.35, .6, thick)), 2.3), b2 = beads(vG + .04, .0125, hot * 1.15 * smoothstep(1.05, .3, R) * (1. - smoothstep(.45, .8, thick)), 3.1); vec2 dome = b.xy * b.w * smoothstep(0., .9, length(b.xy)) + b2.xy * b2.w * .8;
    // And when it is thick: little holes that open and close again, all over it but where his spoon is.
    vec4 o3 = beads(vG * .97 + .021, .031, min(1., hot * 2.) * .5 * smoothstep(.3, .5, thick) * smoothstep(.03, .08, length(vG - stir.xy)) * smoothstep(.99, .85, R) * (1. - skin), .62); float pl = length(o3.xy), pit = o3.w * smoothstep(.66, .34, pl); dome += o3.xy * o3.w * mix(-1.1, .75, smoothstep(.45, .7, pl)); c = mix(c, c * vec3(.66, .5, .3), pit);
    float calm = smoothstep(.55, .12, thick); vec2 ring = vG - stir.xy; float far = length(ring); q += normalize(ring + 1e-5) * sin(far * 410. - t * 21.) * exp(-far * 25.) * stir.z * .22 * calm; vec2 s = ripple(vG) * .03 * calm;
    c = mix(c, c * 1.2 + .02, max(b.w, b2.w) * .5);
    // Its grain: coarse and wet.
    vec2 k2 = mix(texture2D(slopes, gb * 2.6), texture2D(slopes, ga * 2.6), turns).rg - .5, k3 = mix(texture2D(slopes, gb * 6.1), texture2D(slopes, ga * 6.1), turns).rg - .5; float firm = smoothstep(.3, .85, thick) * (1. - .8 * skin) * whole;
    lie = vec3(-q.x + s.x - dome.x * .7 + (k2.x * .42 + k3.x * .5) * firm, 0., -q.y + s.y - dome.y * .7 + (k2.y * .42 + k3.y * .5) * firm);
    gloss = mix(mix(.08, .2, body), .36 + .16 * K.r, firm); gloss = mix(gloss, .1, skin * .85); gloss = mix(gloss, .7, crumb * .7); shine = mix(mix(1., .62, firm), 1.5, skin) * (1. - .8 * hole);
    vec3 water = mix(${lin(0xa9966a)}, ${lin(0xd9c592)}, .5 + .5 * G.r); c = mix(water, c, smoothstep(.02, .5, body)); diffuseColor = vec4(c, mix(.2, 1., smoothstep(.0, .72, body)) * smoothstep(1., .996, R));`,
  light: "vec3 m = mirror(normal, eye, mix(.1, .42, smoothstep(.2, .8, thick))) * sheen(normal, eye, .06) * shine; totalEmissiveRadiance += m + diffuseColor.rgb * vec3(.24, .17, .07) * body; diffuseColor.a = max(diffuseColor.a, min(1., (m.r + m.g) * .6) * step(R, .99));",
});
// A pot of copper, hammered by hand: what the brush of the house has drawn, seen as metal.
const copper = () => dye("copper", {
  vertex: "attribute vec4 tint; varying vec3 vT; varying vec3 vL;", place: "vT = tint.rgb * tint.rgb; vL = position;", head: "varying vec3 vT; varying vec3 vL;",
  paint: `float a = atan(vL.x, vL.z), R = length(vL.xz); vec2 g = vec2(a * .15, vL.y + R * .6); vec4 o = beads(g, .0125, 1., 0.), o2 = beads(g + .006, .0125, 1., 0.), G = texture2D(hills, g * 3.1); vec2 d = o.xy * o.w * (1. - o.z * .3) + o2.xy * o2.w * .8; float out2 = smoothstep(.1496, .1502, R) * step(vL.y, .158);
    vec3 c = vT * (.8 + .35 * G.r); c = mix(c, c * vec3(.55, .42, .45), smoothstep(.55, .8, G.g * .6 + G.r * .5) * .5 * smoothstep(.06, .0, vL.y)); lie = (vec3(vL.z, 0., -vL.x) / max(R, .01) * d.x + vec3(0., d.y, 0.)) * .13 * out2; gloss = .3 + .15 * G.g; diffuseColor = vec4(c * .62, 1.);`,
  light: "vec3 tone = diffuseColor.rgb * 1.9; totalEmissiveRadiance += mirror(normal, eye, .3) * tone * (.5 + .5 * pow(1. - clamp(dot(normal, eye), 0., 1.), 3.)) + tone * .04;",
});
// What hangs on his ladle, lies in his other bowl and sticks to the stove. It may be stretched, so it leans beside the axes of the world. dry: grits, as they are before they meet water.
const lump = () => dye("mashlump", {
  flat: "normal = normalize(normal - mat3(viewMatrix) * lie);", uni: { dry: 0 }, vertex: "varying vec3 vL; varying vec3 vO;", place: "#ifdef USE_INSTANCING\n vL = mat3(modelMatrix) * mat3(instanceMatrix) * position + instanceMatrix[3].xyz;\n#else\n vL = mat3(modelMatrix) * position;\n#endif\n vO = normal;", head: "uniform float dry; varying vec3 vL; varying vec3 vO; " + GRITS,
  paint: `vec2 g = (vL.xz + vL.y * vec2(.7, .4)) / .17; vec4 G = texture2D(hills, g * .8), H = texture2D(hills, g * 2.3 + .3), K = texture2D(hills, g * 5.6 + .6); vec3 c = mash(G, H, K, 1.) * (.74 + .3 * clamp(vO.y * .5 + .5, 0., 1.)); vec2 a = texture2D(slopes, g * 2.6).rg - .5, b = texture2D(slopes, g * 6.1).rg - .5;
    vec4 o = beads(vL.xz + vL.y * .6, .0031, .95, 0.); vec3 loose = mix(${lin(0xd99a24)}, ${lin(0xffdc7a)}, .3 * G.r + .7 * o.z * o.w) * mix(.62, 1.05, o.w); c = mix(c, loose, dry); lie = mix(vec3(a.x, 0., a.y) * .5 + vec3(b.x, 0., b.y) * .55, -vec3(o.x, 0., o.y) * o.w * .6, dry); gloss = mix(.36, .72, dry); diffuseColor = vec4(c, 1.);`,
  light: "totalEmissiveRadiance += mirror(normal, eye, .42) * sheen(normal, eye, .05) * .7 * (1. - dry) + diffuseColor.rgb * mix(.11, .34, dry);",
});
// The porridge in his bowl, and the honey on it. The net: how much honey, how high the porridge is, how much of the honey has soaked in, and how high all of it. melt: where the butter melts: how
// wide the pool around it is.
const BOWLNET = `uniform sampler2D sheet; ${SPLINE} vec4 lies(vec2 p) { return spline(sheet, p / ${(WIDTH * M).toFixed(5)} + .5, ${FINE}.); }`;
const served = () => dye("mashbowl", {
  uni: { sheet: null, melt: new T.Vector3(), dirt: 0, wide: BOWL.wide }, vertex: "varying vec2 vG; " + BOWLNET, place: "vG = position.xz; transformed.y += lies(position.xz).a * .001;", head: "uniform vec3 melt; uniform float dirt, wide; varying vec2 vG; float wet = 0., deep = 0.; " + BOWLNET + GRITS + LIES + LAMP,
  paint: `
    float e = .003, R = length(vG) / wide; vec4 A = lies(vG), X = lies(vG + vec2(e, 0.)), Z = lies(vG + vec2(0., e)); vec2 q = clamp(vec2(A.a - X.a, A.a - Z.a) / (e * 1000.) + vec2(A.r - X.r, A.r - Z.r) / (e * 1000.) * 1.9 * exp(-A.r * .7), -1.7, 1.7), g = vG / .17; vec4 G = texture2D(hills, g * .8 + .2), H = texture2D(hills, g * 2.3 + .5), K = texture2D(hills, g * 5.6 + .1);
    vec3 c = mash(G, H, K, 1.); float crumb = 0.; c = crust(c, g, dirt, crumb);
    // In the folds it is darker. Around the honey it has soaked in, around the butter it swims.
    c *= clamp(.8 + .055 * A.g, .62, 1.08); c = mix(c, c * vec3(1., .78, .42), smoothstep(.0, .8, A.b) * .75); float pool = smoothstep(melt.z * 1.06, melt.z * .86, length(vG - melt.xy) + (G.r - .5) * .008) * step(.001, melt.z); c = mix(c, c * vec3(1.02, .86, .44) + ${lin(0xffc23c)} * .14, pool * .9);
    float h = max(0., A.r - .05), on = smoothstep(.1, .42, h); c = honeyed(c, h); deep = h; wet = max(on, pool * .8);
    vec2 a = texture2D(slopes, g * 2.6 + .2).rg - .5, b = texture2D(slopes, g * 6.1 + .4).rg - .5; lie = vec3(-q.x, 0., -q.y) + vec3(a.x * .42 + b.x * .5, 0., a.y * .42 + b.y * .5) * (1. - wet * .93); gloss = mix(.38 + .16 * K.r, .06, wet); c *= mix(1., .9, smoothstep(.93, 1., R)); diffuseColor = vec4(c, 1.);`,
  light: "vec3 m = mirror(normal, eye, mix(.42, .02, wet)) * sheen(normal, eye, mix(.045, .07, wet)) * mix(.6, 1.35, wet) + lamp(normal, eye) * wet; totalEmissiveRadiance += m + diffuseColor.rgb * vec3(.2, .14, .07);" + through("deep"),
});
const butterfat = () => dye("butter", { uni: { warm: 0 }, head: "uniform float warm;", paint: `float side = 1. - clamp(dot(normalize(vNormal), normalize(vViewPosition)), 0., 1.); vec3 c = mix(${lin(0xffe488)}, ${lin(0xf2b52c)}, side * .8); gloss = mix(.3, .08, warm); diffuseColor = vec4(c, 1.);`, light: "totalEmissiveRadiance += mirror(normal, eye, mix(.4, .1, warm)) * sheen(normal, eye, .05) + diffuseColor.rgb * .13;" });
const fruit = () => dye("raspberry", { vertex: "varying vec3 vL;", place: "vL = position;", head: "varying vec3 vL;", paint: `float side = 1. - clamp(dot(normalize(vNormal), normalize(vViewPosition)), 0., 1.), deep = smoothstep(.62, 1.02, length(vL * vec3(1., .9, 1.))); vec3 c = mix(${lin(0x5c0714)}, ${lin(0xd3203a)}, deep); c = mix(c, ${lin(0xf0708a)}, side * side * .5 * deep); gloss = .22; diffuseColor = vec4(c, 1.);`, light: "totalEmissiveRadiance += mirror(normal, eye, .12) * sheen(normal, eye, .05) * 1.1 + diffuseColor.rgb * .1;" });
const green = () => dye("mint", { side: T.DoubleSide, vertex: "varying vec3 vL;", place: "vL = position;", head: "varying vec3 vL;", paint: `float vein = smoothstep(.07, .0, abs(vL.z)) + .6 * smoothstep(.09, .0, abs(fract(vL.x * 5. - abs(vL.z) * 3.) - .5) * .5); vec3 c = mix(${lin(0x3f8a2e)}, ${lin(0x8cc653)}, clamp(vein, 0., 1.) * .6 + .3 * texture2D(hills, vL.xz * .6).r); gloss = .4; diffuseColor = vec4(c, 1.);`, light: "totalEmissiveRadiance += mirror(normal, eye, .4) * sheen(normal, eye, .05) + diffuseColor.rgb * .09;" });

// ---------- shapes ----------
const disc = (r, rings, n) => { const pos = [], nor = [], idx = []; for (let i = 0; i <= rings; i++) for (let j = 0; j <= n; j++) { const a = (j / n) * 2 * P, q = (i / rings) * r; pos.push(sin(a) * q, 0, cos(a) * q); nor.push(0, 1, 0); } for (let i = 0; i < rings; i++) for (let j = 0; j < n; j++) { const a = i * (n + 1) + j, b = a + n + 1; if (i) idx.push(a, b, a + 1); idx.push(a + 1, b, b + 1); } const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(pos, 3)); g.setAttribute("normal", new T.Float32BufferAttribute(nor, 3)); g.setIndex(idx); return g; };
// A heap as it falls off a ladle: round, and never quite even.
const heaped = () => { const g = new T.SphereGeometry(1, 30, 18), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), a = Math.atan2(z, x), k = 1 + (0.05 * sin(a * 3 + 1) + 0.035 * sin(a * 5 + 2.6) + 0.05 * sin(y * 7 + a * 2)) * hypot(x, z); p.setXYZ(i, x * k, y > 0 ? y * (0.86 + 0.14 * sin(x * 3.1 + 0.6) * sin(z * 2.7 - 0.5)) : y * 0.55, z * k); } g.computeVertexNormals(); return g; };
// A raspberry: many little balls on a cap. fine: how round each of them is.
function berry(fine) {
  const one = new T.IcosahedronGeometry(0.37, fine), pos = [], nor = [], p = one.attributes.position, v = V(), add = (c) => { for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); pos.push(v.x + c.x, v.y + c.y, v.z + c.z); v.normalize(); nor.push(v.x, v.y, v.z); } };
  for (const [y, r, n, s] of [[0.02, 0.72, 8, 0], [0.42, 0.62, 7, 0.4], [0.76, 0.38, 5, 0.1], [0.98, 0, 1, 0]]) for (let i = 0; i < n; i++) { const a = (i / n) * 2 * P + s; add(V(cos(a) * r, y, sin(a) * r)); } one.dispose();
  const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(pos, 3)); g.setAttribute("normal", new T.Float32BufferAttribute(nor, 3)); return g;
}
const leaf = () => { const g = new T.PlaneGeometry(2, 1, 8, 4).rotateX(-P / 2), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), w = sqrt(max(0, 1 - x * x)) * (1 + 0.25 * x) * (1 + 0.05 * sin(x * 19)); p.setXYZ(i, x, 0.14 * x * x + 0.5 * abs(z) * w * 0.5, z * w * 1.1); } g.computeVertexNormals(); return g; };
const many = (geo, mat, list) => { const m = new T.InstancedMesh(geo, mat, list.length), X = new T.Matrix4(); list.forEach(([p, q, s], i) => m.setMatrixAt(i, X.compose(V(...p), q, Array.isArray(s) ? V(...s) : V(s, s, s)))); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; return m; };

// ---------- what can be heard ----------
more(({ tone, hiss, rnd: r, sfx, echo }) => ({
  // His spoon goes through a bubble: it sinks with a sigh. Nobody came: it bursts.
  "porridge-sigh"(t, v) { tone(r(300, 340), t, 0.14, 0.26 * v, "sine", sfx(), 0.008, 0.5); hiss(t, 0.16, 900, 0.3 * v, { attack: 0.015, bend: 0.5, q: 0.7 }); tone(r(560, 620), t + 0.03, 0.05, 0.07 * v, "sine", sfx(), 0.004, 0.7); },
  "porridge-puff"(t, v) { tone(r(96, 112), t, 0.13, 0.62 * v, "sine", sfx(), 0.006, 1.7); hiss(t + 0.05, 0.06, 620, 0.5 * v, { type: "lowpass" }); hiss(t + 0.07, 0.34, 2600, 0.3 * v, { attack: 0.01, bend: 0.5, q: 0.6, wet: 0.1 }); tone(r(210, 240), t + 0.06, 0.08, 0.2 * v, "sine", sfx(), 0.004, 0.55); },
  "porridge-slop"(t, v) { hiss(t, 0.07, 800, 0.5 * v, { type: "lowpass" }); tone(r(170, 200), t, 0.08, 0.26 * v, "sine", sfx(), 0.004, 0.6); hiss(t + 0.06, 0.8, 3300, 0.5 * v, { attack: 0.02, bend: 0.55, q: 0.5, wet: 0.2 }); for (let i = 0; i < 5; i++) hiss(t + 0.08 + r(0, 0.5), 0.02, r(1800, 4600), 0.18 * v); },
  // He lets go, and it stands: wood that trembles.
  "porridge-stands"(t, v) { tone(238, t, 0.06, 0.32 * v, "triangle", sfx(), 0.001, 0.8); for (let i = 0; i < 6; i++) tone(172 * (1 - i * 0.012), t + 0.03 + i * 0.058, 0.055, 0.15 * v * (1 - i * 0.15), "triangle", sfx(), 0.004, 0.94); for (const [f, d] of [[587, 0.3], [784, 0.38], [1175, 0.47]]) tone(f, t + d, 0.7, 0.05 * v, "sine", sfx(), 0.01).connect(echo()); },
  // A whole ladle of it falls into the bowl.
  "porridge-falls"(t, v) { tone(132, t, 0.15, 0.7 * v, "sine", sfx(), 0.003, 0.5); hiss(t, 0.08, 520, 0.6 * v, { type: "lowpass" }); hiss(t + 0.03, 0.12, 1300, 0.26 * v, { attack: 0.02, bend: 0.6 }); tone(r(300, 330), t + 0.05, 0.08, 0.14 * v, "sine", sfx(), 0.008, 0.6); },
  "porridge-butter"(t, v) { tone(262, t, 0.07, 0.24 * v, "sine", sfx(), 0.003, 0.6); hiss(t, 0.05, 1100, 0.2 * v); hiss(t + 0.08, 0.7, 5200, 0.08 * v, { attack: 0.1, bend: 0.7 }); },
}));
tune({
  // Grits that run out of a bowl, and a spoon that goes through something the thicker the heavier.
  grits: { air: ["bandpass", 3400, 5600, 0.7, 0.16], tones: [] },
  mash: { air: ["lowpass", 300, 1150, 0.9, 0.42], tones: [["sine", 92, 58, 0.06], ["triangle", 138, 88, 0.02]] },
});

// ---------- his hands at it ----------
export function cook(K, o) {
  const { k, S } = K, q = begin({ soft: o.first, brief: o.brief, dice: o.dice || Math.random }), a0 = FIRES[MAIN], map = net(N), way = net(N), map2 = net(FINE), paints = [corn(), lump(), lump(), served(), butterfat(), fruit(), green(), amber(), copper()], [soup, wet, dry, dish2, fat, red, mint, gold, metal] = paints, uni = soup.userData.uni, sweet = dish2.userData.uni;
  uni.sheet.value = map.tex; uni.drift.value = way.tex; sweet.sheet.value = map2.tex; dry.userData.uni.dry.value = 1;
  // ---------- what stands there ----------
  const g = new T.Group(), home = K.at(a0, STAND, 0), deep = POT.deep, face = new T.Mesh(disc(SEEN, 32, 84), soup); face.renderOrder = 2; face.frustumCulled = false; face.receiveShadow = true; face.position.y = deep;
  const body = pot({ hex: 0xc8743c, edge: 0xa8622e, inside: 0x4a3226 }); body.traverse((m) => { if (m.isMesh) m.material = metal; }); g.add(body, face); g.position.copy(home); g.quaternion.copy(K.F.q); K.put(g); K.fire(MAIN, 0.7, "pot"); K.cover(SIDE);
  const spoon = wooden(), scoop = ladle(), load = new T.Mesh(heaped(), wet); load.castShadow = load.receiveShadow = true; load.visible = false; K.put(spoon.g); K.put(scoop.g); K.put(load);
  // The bowl with the grits in his left hand, and what runs out of it.
  const bin = new T.Group(), grits = new T.Mesh(heaped(), dry); bin.add(slop(), grits); grits.receiveShadow = true; K.put(bin);
  const GRAINS = 110, falls = many(new T.OctahedronGeometry(1, 0), dry, Array.from({ length: GRAINS }, () => [[0, -50, 0], EU(0, 0, 0), 0.0001])); falls.receiveShadow = false; falls.castShadow = false; K.put(falls);
  const serving = new T.Group(), own = bowl(), filled = new T.Mesh(disc(BOWL.wide, 30, 72), dish2); serving.add(own, filled); serving.position.copy(K.at(0.27, STAND, 0.11)); serving.quaternion.copy(K.F.q); K.put(serving); filled.visible = false; filled.frustumCulled = false; filled.receiveShadow = true;
  const pot2 = jar(gold), dip = dipper(gold), line = thread(gold); K.stands(pot2, 0.445, TOP, -0.085, -0.5); K.put(dip.g); K.put(line.m);
  // What he lays on it in the end: butter, three berries, two leaves.
  const pat = mesh((b) => b.soft("plain", 0xffffff, 0, 0, 0, 0.03, 0.0105, 0.023, 0.0024)).children[0]; pat.material = fat; pat.castShadow = true; const SPOT = [[0.03, 0.0035, -0.017], [0.0385, 0.003, 0.004], [0.024, 0.003, 0.02]], berries = many(berry(1), red, SPOT.map(([x, y, z], i) => [[x, y, z], EU(0.3 * sin(i * 3), i * 2, 0.3 * cos(i * 2)), 0.0087 + 0.0006 * (i % 2)])), leaves = many(leaf(), mint, [[[0.05, 0.0045, -0.012], EU(0.1, 0.5, 0.2), [0.014, 0.014, 0.013]], [[0.046, 0.004, 0.019], EU(-0.1, -0.7, 0.16), [0.0125, 0.0125, 0.012]]]), lying = new T.Group(); lying.add(pat, berries, leaves); lying.visible = false; serving.add(lying);
  // What has gone over the rim lies on the stove.
  const BLOTS = 16, blots = many(heaped(), wet, Array.from({ length: BLOTS }, () => [[0, -50, 0], EU(0, 0, 0), 0.0001])); let blot = 0; K.put(blots);
  const rest = K.crowd([{ geo: K.solid(bowl({ n: 28 })), mat: K.solid(own, true) }, { geo: disc(BOWL.wide, 9, 30), mat: dish2, y: BOWL.deep }, { geo: pat.geometry, mat: fat, y: BOWL.deep, each: [pat] }, { geo: berry(0), mat: red, y: BOWL.deep, each: berries }, { geo: leaf(), mat: mint, y: BOWL.deep, each: leaves }]);
  k.drops.push(() => { for (const m of paints) back(m); gives(pot2.userData.glass); map.tex.dispose(); way.tex.dispose(); map2.tex.dispose(); for (const m of [falls, berries, leaves, blots]) m.dispose(); });

  // ---------- what goes on by itself ----------
  const L = { lift: 0, yaw: -0.72, lean: 0.95, lay: 0, pours: 0.62, bin: 1, holds: 0, free: false, fill: 0, air: 1 }, at = V(), to = V(), X = new T.Matrix4(), Z3 = V(); let puff = 0, blub = 0, on = true, sound = 0;
  const point = (x, z, y = 0, v = V()) => v.set(x * M, deep + y, z * M).applyQuaternion(K.F.q).add(g.position), local = (p) => { at.copy(p).sub(g.position); return [at.dot(K.F.u) * 1000, at.dot(K.F.h) * 1000]; };
  // So far everything has been carried since it was last painted anew, twice.
  const drifts = [0, 1].map(() => ({ x: new Float32Array(N * N), z: new Float32Array(N * N) })), spare = new Float32Array(N * N); let phase = 0.25;
  // What lies beside the pot is as what lies next to it in there: its skin is smooth up to the wall.
  const NEXT = []; for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const n = j * N + i; if (INSIDE[n]) continue; let best = -1, d = 9; for (let b = -2; b < 3; b++) for (let a = -2; a < 3; a++) { const m = n + b * N + a; if (i + a >= 0 && i + a < N && m >= 0 && m < N * N && INSIDE[m] && hypot(a, b) < d) { d = hypot(a, b); best = m; } } if (best >= 0) NEXT.push(n, best); }
  function lay(dt) {
    let runs = 0; for (const n of IN) runs += hypot(q.u[n], q.v[n]); runs /= IN.length;
    const was = phase; phase += dt * clamp(runs / 60, 0, 0.75); drifts.forEach((d, i) => { if (floor(phase + i * 0.5) > floor(was + i * 0.5)) { d.x.fill(0); d.z.fill(0); } else if (runs > 0.5) { carried(q, dt, d.x, spare); carried(q, dt, d.z, spare); for (const n of IN) { d.x[n] -= q.u[n] * dt; d.z[n] -= q.v[n] * dt; } } });
    uni.turns.value = 1 - abs(2 * (((phase % 1) + 1) % 1) - 1);
    const [a, b] = drifts, put = (n, m) => { map.put(n, q.c[m], q.f[m], q.b[m], q.h[m]); way.put(n, a.x[m], a.z[m], b.x[m], b.z[m]); }; for (const n of IN) put(n, n); for (let i = 0; i < NEXT.length; i += 2) put(NEXT[i], NEXT[i + 1]); map.done(); way.done();
    uni.domes.value.forEach((v, i) => { const e = q.domes[i]; if (!e) return void v.set(0, 0, 0, 0); const from = e.hit ? 1 - Math.cbrt(ease(e.w)) : 0; v.set(e.x * M, e.z * M, e.r * M, e.hit ? 4 + from + (1 - from) * clamp((e.gone || 0) / 0.26) : e.u > 1 ? 2 + clamp((e.gone || 0) / 0.66) : clamp(e.u + 0.05 * hard(e.u) * sin(q.t * 43 + e.seed * 9), 0, 1)); });
  }
  // The spoon stands in it up to where its stick begins. heavy: his hand gives way a little.
  const wield = (stiff = 40) => K.wield(spoon, point(q.spoon.x, q.spoon.z, -0.026 + L.lift, at), { pot: { at: g.position }, yaw: L.yaw, lean: L.lean, tip: 0, stiff, held: 0.215 });
  // His left hand lets the grits run as long as he stirs; then it has the pot by its ear.
  const LIP = V(SLOP.r * 0.96, SLOP.high * 0.96, 0), lip = V(), q2 = new T.Quaternion();
  function pours(t, dt) {
    const w = L.bin, tilt = L.pours += ((q.falls ? 1.12 + 0.42 * q.corn : 0.7) - L.pours) * (1 - exp(-dt * 9)); bin.visible = w > 0.01;
    if (bin.visible) {
      bin.quaternion.copy(K.F.q).multiply(EU(0, 0.35, 0)).multiply(EU(0, 0, -tilt)); point(CORN.spot[0], CORN.spot[1], 0.1, bin.position); bin.position.sub(lip.copy(LIP).applyQuaternion(bin.quaternion)).addScaledVector(K.F.u, -0.4 * (1 - ease(w))).addScaledVector(UP, 0.1 * (1 - ease(w)) + (q.falls ? 0.0012 * sin(t * 47) : 0));
      const s = 1 - 0.75 * q.corn; grits.visible = q.corn < 0.985; grits.scale.set(0.057 * (0.62 + 0.38 * s), 0.021 * s + 0.004, 0.057 * (0.62 + 0.38 * s)); grits.position.set(0.018 * clamp(tilt), 0.026 + 0.01 * s, 0); grits.rotation.z = 0.5 * clamp(tilt); bin.updateMatrixWorld(true);
      k.busy(k.left); K.lay(k.left, to.copy(bin.position).addScaledVector(K.F.u, -0.088).addScaledVector(UP, 0.014).addScaledVector(K.F.h, 0.028), V().addScaledVector(K.F.u, 0.78).addScaledVector(UP, -0.1).addScaledVector(K.F.h, -0.6), V().addScaledVector(K.F.u, -0.35).addScaledVector(UP, -0.86).addScaledVector(K.F.h, 0.3), { bend: [[0.2, 0.3, 0.2], [0.16, 0.26, 0.2], [0.18, 0.28, 0.22], [0.26, 0.34, 0.24]], fan: 0.2, thumb: [[-0.35, -0.8, -0.5], [-0.1, -0.2, -0.97], [0, 0.3, -0.95]] }, 30);
    }
    // Every grain falls for itself. high: from the lip down to the porridge.
    lip.copy(LIP).applyMatrix4(bin.matrixWorld); let seen = 0;
    for (let i = 0; i < GRAINS; i++) { const e = grains[i]; if (e.t > 0) { e.t += dt; e.v += 9 * dt; e.p.y -= e.v * dt; e.p.addScaledVector(K.F.u, e.vx * dt).addScaledVector(K.F.h, e.vz * dt); if (e.p.y < g.position.y + deep + 0.001) e.t = 0; } if (e.t <= 0 && q.falls && w > 0.9 && Math.random() < dt * 11) { e.t = 0.001; e.v = rnd(0, 0.5); e.p.copy(lip).addScaledVector(K.F.h, rnd(-0.011, 0.011)).addScaledVector(UP, rnd(-0.006, 0.002)); e.vx = rnd(0.02, 0.12); e.vz = rnd(-0.03, 0.03); e.s = rnd(0.0014, 0.0029); } const v = e.t > 0; seen += v; if (v || e.on) falls.setMatrixAt(i, X.compose(v ? e.p : DEEP, e.r, Z3.setScalar(v ? e.s : 0.0001))); e.on = v; }
    falls.visible = seen > 0; falls.instanceMatrix.needsUpdate = true; if (q.falls) voice("grits", 0.55, 0.4 + 0.3 * sin(t * 3), 0);
  }
  const DEEP = V(0, -50, 0), grains = apart(651, () => Array.from({ length: GRAINS }, () => ({ t: 0, v: 0, p: V(), vx: 0, vz: 0, s: 0.0015, r: EU(rand() * 6, rand() * 6, rand() * 6), on: false })));
  const grabs = (stiff = 22) => K.lay(k.left, point(-178, 8, 0.012, V()).addScaledVector(K.F.u, -0.035).addScaledVector(K.F.h, 0.05), V().addScaledVector(K.F.u, 0.6).addScaledVector(UP, -0.34).addScaledVector(K.F.h, -0.72), V().addScaledVector(K.F.u, -0.5).addScaledVector(UP, 0.72).addScaledVector(K.F.h, 0.3), "claw", stiff);
  k.alive.push((t, dt) => {
    for (const m of paints) m.userData.uni.t.value = t % 211;
    const s = q.spoon, busy = s.in ? clamp(s.fast / 420) : 0, thick = q.thick, hot = on ? 1 : 0.25;
    // The heavier it gets the more the pot goes along with him.
    g.position.copy(home); if (s.in) g.position.addScaledVector(K.F.u, 0.0000016 * s.vx * thick).addScaledVector(K.F.h, 0.0000016 * s.vz * thick);
    uni.thick.value = thick; uni.hot.value = clamp((0.45 + 0.3 * sin(t * 0.7)) * hot * (1 - 0.6 * thick)); uni.stir.value.set(s.x * M, s.z * M, s.in ? clamp(s.fast / 500, 0.05, 1) : 0);
    lay(dt); pours(t, dt); if (L.holds > 0) grabs(L.holds > 0.5 ? 24 : 14);
    if (L.air && (puff -= dt) < 0) { puff = 0.1; const a = rnd(0, 7), r = sqrt(Math.random()) * 105, burns = clamp(q.burnt * 2.2); K.steam.add(point(cos(a) * r, sin(a) * r, 0.02), rnd(0.09, 0.16), (0.24 + 0.2 * (1 - thick) + 0.3 * burns) * S.fog * hot, burns * 0.8, rnd(0.8, 1.3)); }
    if ((blub -= dt) < 0 && on) { blub = rnd(0.12, 0.34) * (1 + thick); if (!q.ready) k.play("cook-blub", 0.22 + 0.2 * thick, 0.35 + 0.6 * thick * Math.random()); }
    voice("boil", (0.32 - 0.16 * thick) * hot, 0.2 + 0.25 * (1 - thick), 0.6); if (on) { sound += (busy - sound) * (1 - exp(-dt * 12)); voice("mash", sound * (0.24 + 0.6 * thick), clamp(0.75 - 0.55 * thick + 0.3 * busy), 0.4 + 0.6 * thick); }
    if (!L.free) wield(36);
  });
  lay(0); wield(); pours(0, 0);

  // ---------- round and round ----------
  function* stirs() {
    const { thumb } = k; let t = 0, a = -0.3, told = 0, bows = 0;
    K.say("Мешайте по кругу, крупа сыплется сама");
    for (;;) {
      const dt = yield; t += dt; let spot = null;
      // A little over his thumb, so that he sees it. Past the wall it only scrapes along there.
      if (thumb.down && t > (o.talk ? 0.35 : 0.1)) spot = local(k.ray(thumb.x, thumb.y - 30, point(0, 0), UP));
      for (const e of stir(q, dt, spot)) {
        if (e === "all") { k.later(0.02, () => (L.holds = 0.2)); k.play("cook-clay", 0.4); K.say("Густеет! Мешайте, а то пригорит"); }
        else if (e === "swells") { k.play("cook-blub", 0.5, 1); if (!told) { told = 1; K.say("Где пыхтит, там и мешайте"); } }
        else if (e === "sighs") { k.play("porridge-sigh", 0.9); k.buzz(7); const p = point(q.spoon.x, q.spoon.z, 0.01); for (let i = 0; i < 3; i++) K.steam.add(V().copy(p).add(V(rnd(-0.02, 0.02), 0, rnd(-0.02, 0.02))), rnd(0.05, 0.09), rnd(0.35, 0.6), 0, rnd(1, 1.5)); }
        else if (e === "bursts") { const b = q.burst, p = point(b.x, b.z, 0.014); k.play("porridge-puff", 1); k.jolt(0.1, UP); k.buzz(10); K.spit(p, 11, 1.15, [1, 0.74, 0.2]); for (let i = 0; i < 5; i++) K.steam.add(V().copy(p).add(V(rnd(-0.015, 0.015), 0, rnd(-0.015, 0.015))), rnd(0.06, 0.11), rnd(0.5, 0.8), clamp(0.3 + q.burnt * 2), rnd(1.2, 1.8)); }
        else if (e === "slops") slops();
      }
      L.bin = max(0, L.bin - (q.corn >= 1 ? dt * 3 : 0)); if (L.holds > 0) L.holds = min(1, L.holds + dt * 3);
      // It gets hard work: his head goes with it.
      bows += (clamp(q.spoon.vx / 900, -1, 1) * q.thick - bows) * (1 - exp(-dt * 6)); k.eye.tilt += bows * dt * 0.12;
      wants((a += dt * 7.9), t);
      if (q.ready || gone(q)) break;
    }
    k.want = null; q.spoon.in = false;
  }
  function slops() {
    const a = q.edge || 0, p = point(cos(a) * 152, sin(a) * 152, POT.high - deep + 0.004); k.play("porridge-slop", 0.9); k.jolt(0.2, UP); k.buzz(16); K.spit(p, 9, 1, [1, 0.8, 0.34]); S.gust[MAIN] = max(S.gust[MAIN], 0.3);
    for (let i = 0; i < 4; i++) K.steam.add(V().copy(p).addScaledVector(UP, -0.1 * i).add(V(rnd(-0.03, 0.03), 0, rnd(-0.03, 0.03))), rnd(0.08, 0.13), rnd(0.4, 0.75), 0.1, rnd(1, 1.6));
    for (let i = 0; i < 2; i++) { const b = a + rnd(-0.25, 0.25), r = rnd(0.185, 0.25), s = rnd(0.006, 0.013), v = K.at(a0 + cos(b) * r, TOP + 0.001, sin(b) * r); blots.setMatrixAt(blot++ % BLOTS, X.compose(v, EU(0, rnd(0, 6), 0), V(s * rnd(1, 1.5), s * 0.3, s))); blots.instanceMatrix.needsUpdate = true; }
  }
  // For the small hand and for the robots: round and round along the wall, and to whatever swells.
  const glass = (x, z) => { const [u, v] = k.pixels(point(x, z)); return [clamp(u, 40, k.W - 90), clamp(v + 30, 50, k.H - 20)]; };
  function wants(a, t) { const ring = Array.from({ length: 13 }, (_, i) => glass(cos(a + i * 0.56) * 96, sin(a + i * 0.56) * 96)), [x, z] = leads(q, a); k.want = { how: "swipe", kind: "round", sec: 2, quiet: q.burnt > 0.01 ? K.hush(true) : t > 7 ? 5 : K.hush(), path: ring, next: q.domes.some((v) => v.u < 1 && v.u > 0.12) ? glass(x, z) : glass(x * 1.24, z * 1.24) }; }

  // ---------- the spoon stands ----------
  function* stands() {
    const c = spoon.g, p0 = V().copy(c.position), goal = point(q.spoon.x * 0.55, q.spoon.z * 0.55, -0.03), a1 = -spoon.stick.rotation.z, side = K.F.q.clone().multiply(EU(0, L.yaw, 0)); L.free = true; L.holds = 0; k.line(null); k.play("porridge-stands", 1); K.say(gone(q) ? "Пригорела! Снимаем с огня" : "Ложка стоит! Каша готова"); K.fire(MAIN, 0.3);
    // His hand goes, and it trembles until it stands still.
    k.rest(7); k.stand(K.view.give.p, K.view.give.at, 2.6);
    yield* over(0.62, (u, t) => { const w = ease(min(1, u * 2.2)); c.position.lerpVectors(p0, goal, w); c.quaternion.copy(side); spoon.lean(a1 * (1 - w) + 0.1 * w + 0.26 * exp(-t * 7) * sin(t * 31) * w); stir(q, k.dt, null); });
    on = false;
  }
  // ---------- two ladles into the bowl ----------
  function* heaps() {
    const goal = V().copy(serving.position).addScaledVector(UP, BOWL.high + 0.07), hold = { pot: { at: g.position }, yaw: -0.62, lean: 1.0, stiff: 48 }, p = V(), from = K.at(0.2, TOP + 0.13, 0.58), away = K.at(0.52, TOP + 0.26, 0.34);
    for (const [i, [x, z]] of [[46, 34], [-30, 52]].entries()) {
      const low = point(x, z, -0.022), high = point(x, z, 0.075), lay2 = V().copy(goal).addScaledVector(K.F.u, i ? -0.016 : 0.014).addScaledVector(K.F.h, i ? 0.012 : -0.01), b = V().copy(serving.position).addScaledVector(UP, BOWL.bed + 0.02 + 0.022 * i).addScaledVector(K.F.u, i ? -0.014 : 0.012), a = V(); let heard = false;
      if (i) k.stand(HONEY.p, HONEY.at, 3);
      yield* over(0.22, (u) => { const w = ease(u); p.lerpVectors(from, low, w).addScaledVector(UP, 0.1 * sin(w * P)); K.wield(scoop, p, { ...hold, pot: u > 0.5 ? hold.pot : null }); if (u > 0.85 && !heard) { heard = true; k.play("cook-plop", 0.6, 1); dents(x, z); } stir(q, k.dt, null); });
      load.visible = true;
      yield* over(0.11, (u) => { p.lerpVectors(low, high, ease(u)); K.wield(scoop, p, hold); hangs(1); stir(q, k.dt, null); });
      yield* over(0.2, (u) => { const w = ease(u); p.lerpVectors(high, lay2, w).addScaledVector(UP, 0.03 * sin(w * P)); K.wield(scoop, p, { ...hold, pot: null }); hangs(1); });
      // It hangs, lets go, and lies there.
      yield* over(0.1, (u) => { K.wield(scoop, p, { ...hold, pot: null, tip: 1.35 * ease(u) }); hangs(1); a.copy(load.position); });
      yield* over(0.09, (u) => { K.wield(scoop, p, { ...hold, pot: null, tip: 1.35 }); load.position.lerpVectors(a, b, hard(u)); load.scale.set(0.039, 0.036 + 0.012 * u, 0.039); });
      k.play("porridge-falls", 1); k.jolt(0.18, UP); k.buzz(9); filled.visible = true; a.copy(p);
      for (let j = 0; j < 4; j++) K.steam.add(V().copy(b).add(V(rnd(-0.05, 0.05), 0.03, rnd(-0.05, 0.05))), rnd(0.08, 0.13), rnd(0.3, 0.55), 0, rnd(0.8, 1.2));
      // It spreads while he is on his way again already.
      yield* over(0.17, (u) => { const w = 1 - (1 - u) ** 2; load.scale.set(0.039 + 0.03 * w, 0.036 - 0.026 * w, 0.039 + 0.03 * w); load.position.copy(b).addScaledVector(UP, -0.006 * w); level(0.12 * (1 - i) * (1 - w) + (i + w) / 2); K.wield(scoop, p.lerpVectors(a, i ? away : lay2, ease(u)), { ...hold, pot: null, tip: 1.35 * (1 - w) }); });
      load.visible = false; from.copy(p);
    }
    scoop.g.visible = false; k.rest(8);
  }
  function hangs(s) { load.position.copy(scoop.g.position).addScaledVector(UP, -0.004); load.quaternion.copy(scoop.g.quaternion); load.scale.set(0.041 * s, 0.03 * s, 0.041 * s); }
  const dents = (x, z) => { for (const n of IN) { const d = hypot((n % N + 0.5) * CELL - SIZE / 2 - x, (floor(n / N) + 0.5) * CELL - SIZE / 2 - z); q.h[n] -= 21 * exp(-((d / 34) ** 2)); } };
  // How the porridge lies in the bowl: a hill with the folds of two ladles. Two of the numbers of its net never change, so they are made once.
  const relief = new Float32Array(FINE * FINE), soaks = new Float32Array(FINE * FINE); apart(653, () => { const w = rand() * 6; for (let j = 0; j < FINE; j++) for (let i = 0; i < FINE; i++) { const x = on2(i), z = on2(j), r = hypot(x, z), a = Math.atan2(z, x); let y = 7.5 * (1 - (r / SWEET) ** 2); for (const [u, v, s] of [[14, -9, 1], [-16, 12, 0.8]]) { const d = hypot(x - u, z - v); y += s * 1.9 * sin(d * 0.115 + a * 0.8 + w + 0.5 * sin(a * 3)) * clamp(1.15 - d / 105); } relief[j * FINE + i] = y * clamp((SWEET + 5 - r) / 9); } });
  function level(u) { L.fill = u; const y = BOWL.bed + 0.004 + (BOWL.deep - BOWL.bed - 0.004) * u, r = 0.04 + (BOWL.wide - 0.04) * sqrt(u); filled.position.y = y; filled.scale.set(r / BOWL.wide, 1, r / BOWL.wide); }
  function spreads(dt) { const a = q.honey?.a; for (let n = 0; n < FINE * FINE; n++) { const h = a ? a[n] : 0; if (h > soaks[n]) soaks[n] += (h - soaks[n]) * min(1, dt * 0.7); map2.put(n, h, relief[n], soaks[n], h + relief[n]); } map2.done(); }
  spreads(0);

  // ---------- the honey ----------
  const HONEY = K.look(0.27, 0.11, [-0.005, 0.37, 0.255], [0.006, 0.075, -0.006]), high2 = 0.118;
  const on3 = (x, z, y = 0, v = V()) => v.set(x * M, BOWL.deep + y, z * M).applyQuaternion(K.F.q).add(serving.position), local2 = (p) => { at.copy(p).sub(serving.position); return [at.dot(K.F.u) * 1000, at.dot(K.F.h) * 1000]; };
  const low2 = (x, z) => { at.set(x, 0, z).sub(serving.position); const u = at.dot(K.F.u) * 1000, v = at.dot(K.F.h) * 1000, r = hypot(u, v); if (r > SWEET + 16) return K.F.base + TOP + 0.002; if (r > SWEET + 2) return serving.position.y + BOWL.high; const n = clamp(floor((v + WIDTH / 2) / GRAIN), 0, FINE - 1) * FINE + clamp(floor((u + WIDTH / 2) / GRAIN), 0, FINE - 1); return serving.position.y + BOWL.deep + (relief[n] + (q.honey?.a[n] || 0)) * M; };
  const dips = (p, tip = 0, stiff = 40) => { K.wield({ g: dip.g, r: dip.r, stick: dip.g, lean: dip.lean, at: dip.at, way: dip.way }, p, { yaw: -0.6, lean: 0.74 + tip, stiff, held: 0.212 }); };
  function* honeys() {
    const { thumb } = k, p = V(), goal = V(), from = pot2.position.clone().addScaledVector(UP, JAR.high + 0.012), up = on3(70, -40, high2), tip = V(); let t = 0, begins = null, held = false, flows = 0, wait = 0, aim = null;
    fill(q); k.stand(HONEY.p, HONEY.at, 4.5); k.play("honey-out", 0.9); dip.g.visible = true;
    // Out of the jar with it, and over the bowl.
    yield* over(0.42, (u) => { const w = ease(u); p.lerpVectors(from, up, w).addScaledVector(UP, 0.07 * sin(w * P)); dips(p, 0, 50); });
    K.say("Ведите мёд по кругу, к середине"); begins = anew(thumb);
    for (;;) {
      const dt = yield; t += dt;
      // It runs where his thumb is, a little over it, so he sees what he draws; the dipper hangs above that place. Whoever is still stirring does not pour.
      if (begins(dt) && thumb.down) { const [x, z] = local2(k.ray(thumb.x, thumb.y - 32, on3(0, 0), UP)), r = hypot(x, z), rim = SWEET + 34, s = r > rim ? rim / r : 1; aim = [x * s, z * s]; held = true; wait = 0; } else { held = false; wait += dt; }
      if (aim) on3(aim[0], aim[1], high2, goal); else goal.copy(up); p.lerp(goal, 1 - exp(-dt * (held ? 17 : 6))); flows += ((held && q.honey.left > 0 ? 1 : 0) - flows) * (1 - exp(-dt * 16)); dips(p, 0.3 * flows); dip.left(sqrt(q.honey.left));
      tip.copy(p).addScaledVector(UP, DIPPER.low + 0.001); const down = line.runs(dt, tip, flows > 0.35, low2), spot = down ? local2(down) : null;
      const left = sweetens(q, dt, spot); spreads(dt); if (held && left > 0) voice("honey", 0.8, 0.3 + 0.4 * left, 1);
      const u = 1 - left, [nx, nz] = spiral(clamp(u + 0.05)), px = (x, z) => { const [a, b] = k.pixels(on3(x, z)); return [clamp(a, 40, k.W - 60), clamp(b + 32, 50, k.H - 20)]; }; k.want = { how: "swipe", kind: "honey", sec: 3.4, quiet: K.hush(), path: Array.from({ length: 31 }, (_, i) => px(...spiral(i / 30))), next: px(nx * 1.12, nz * 1.12) };
      if (left <= 0 || (t > 14 && wait > 6)) break;
    }
    k.want = null; k.line(null); k.play("honey-drop", 0.8);
    // The last of it tears off and falls, and the dipper goes.
    const end = V().copy(p).addScaledVector(K.F.u, 0.26).addScaledVector(UP, 0.05), p1 = V().copy(p);
    yield* over(0.34, (u) => { p.lerpVectors(p1, end, hard(u)); dips(p, 0); const d = line.runs(k.dt, null, false, low2); q.honey.left = 0; if (d) { const [x, z] = local2(d); q.honey.left = 0.004; sweetens(q, k.dt, [x, z]); } else sweetens(q, k.dt); spreads(k.dt); });
    line.stop(); dip.g.visible = false; k.rest(9); k.play("honey-done", 0.9);
  }

  return {
    view: K.view.pot,
    log: () => ({ burnt: +q.burnt.toFixed(3), slopped: +q.slopped.toFixed(3), bare: +(q.honey ? q.honey.bare + q.honey.lost * 0.8 : 1).toFixed(3) }),
    now: { q, L },
    *own() {
      yield* stirs();
      yield* stands();
      yield* heaps();
      sweet.dirt.value = clamp(brown(q) * 1.3);
      yield* honeys();
      return worth(q);
    },
    // It lies as it is: he only waits for the last thread to sink in.
    *plate() { L.air = 0; k.stand(K.look(0.27, 0.11, [-0.01, 0.34, 0.235], [0.004, 0.07, 0]).p, HONEY.at, 5); yield* over(0.22, () => { sweetens(q, k.dt); spreads(k.dt); }); },
    // Butter falls on it and begins to melt, then berries and two leaves of mint.
    *last() {
      const y = BOWL.deep + 0.0072, M0 = new T.Matrix4(), B = SPOT.map((_, i) => { const m = new T.Matrix4(); berries.getMatrixAt(i, m); return m; }), F2 = [0, 1].map((i) => { const m = new T.Matrix4(); leaves.getMatrixAt(i, m); return m; }); lying.visible = true; lying.position.y = y; let heard = 0;
      yield* over(1.3, (_, t) => {
        const u = clamp(t / 0.2), melt = clamp((t - 0.3) / 1.6); pat.position.set(-0.004, 0.13 * (1 - u * u) - 0.0028 * melt, 0); pat.rotation.set(0, 0.5, 0.07); pat.scale.set(1 + 0.1 * melt, 1 - 0.3 * melt, 1 + 0.1 * melt); fat.userData.uni.warm.value = melt; sweet.melt.value.set(-0.004, 0, u >= 1 ? 0.021 + 0.016 * sqrt(melt) : 0);
        B.forEach((m, i) => { const v = clamp((t - 0.24 - i * 0.07) / 0.19); berries.setMatrixAt(i, M0.makeTranslation(0, v > 0 ? 0.15 * (1 - v * v) : 9, 0).multiply(m)); }); F2.forEach((m, i) => { const v = clamp((t - 0.46 - i * 0.06) / 0.24); leaves.setMatrixAt(i, M0.makeTranslation(0, v > 0 ? 0.13 * (1 - v) : 9, 0).multiply(m)); }); berries.instanceMatrix.needsUpdate = leaves.instanceMatrix.needsUpdate = true;
        const n = (t > 0.2) + (t > 0.43) + (t > 0.5) + (t > 0.57); while (heard < n) { k.play(heard ? "honey-drop" : "porridge-butter", heard ? 0.5 : 0.9); heard++; } sweetens(q, k.dt); spreads(k.dt);
      });
    },
    copies: (list) => rest.set(list), comes: (list) => rest.move(list),
    g: serving, r: BOWL.r, edge: BOWL.high, high: 0.08, spoon: true,
  };
}
