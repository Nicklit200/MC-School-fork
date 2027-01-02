// What he takes out of his larder for more than one dish: pieces of meat, pumpkin, berries, corn. How each of them is shaped, and what fire, knife and sauce make of it. The paints: ../gloss.js.
import * as T from "three";
import { dye, lin, ramp } from "../gloss.js";
import { grains } from "../steak.js";

const { sin, cos, max, abs, hypot, PI: P } = Math;

// ---------- shapes ----------
// A solid that swells around its middle: f(x, y, z) is 1 on its skin, less inside of it and more outside. It is a cube that is blown up to that: n squares along every edge, or so many along each of
// its three, finer where it bends.
export function hull(f, n = 8) {
  const pos = [], nor = [], idx = [], e = 2e-3, many = Array.isArray(n) ? n : [n, n, n], at = (i, m) => sin(((i / m) * 2 - 1) * P * 0.5) * 0.35 + ((i / m) * 2 - 1) * 0.65;
  for (let a = 0; a < 3; a++) for (const s of [-1, 1]) {
    const from = pos.length / 3, b = (a + 1) % 3, c = (a + 2) % 3, nb = many[b], nc = many[c];
    for (let j = 0; j <= nc; j++) for (let i = 0; i <= nb; i++) {
      const d = [0, 0, 0]; d[a] = s; d[b] = at(i, nb); d[c] = at(j, nc); const l = hypot(...d); let lo = 0, hi = 3;
      for (let k = 0; k < 20; k++) { const r = (lo + hi) / 2 / l; if (f(d[0] * r, d[1] * r, d[2] * r) < 1) lo = r * l; else hi = r * l; }
      const r = lo / l, x = d[0] * r, y = d[1] * r, z = d[2] * r, g = [f(x + e, y, z) - f(x - e, y, z), f(x, y + e, z) - f(x, y - e, z), f(x, y, z + e) - f(x, y, z - e)], m = hypot(...g) || 1;
      pos.push(x, y, z); nor.push(g[0] / m, g[1] / m, g[2] / m);
    }
    for (let j = 0; j < nc; j++) for (let i = 0; i < nb; i++) { const p = from + j * (nb + 1) + i, q = p + nb + 1; idx.push(...(s > 0 ? [p, p + 1, q, q, p + 1, q + 1] : [p, q, p + 1, p + 1, q, q + 1])); }
  }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(pos, 3)); g.setAttribute("normal", new T.Float32BufferAttribute(nor, 3)); g.setIndex(idx); g.computeBoundingSphere();
  return g;
}
// As a cube with round edges: the higher e the sharper they are.
export const block = (x, y, z, e = 4) => (abs(x) ** e + abs(y) ** e + abs(z) ** e) ** (1 / e);
// A piece of meat as a knife leaves it: no side of it is quite flat, none quite straight. s: which one.
export const morsel = (s = 0, n = 8) => hull((x, y, z) => { const a = x + 0.16 * y * cos(s) + 0.1 * z, c = z - 0.14 * x * sin(s + 1), b = y + 0.1 * x * sin(s * 2); return block(a, b, c, 3.7) * (1 + 0.055 * sin(3.1 * x + s) * cos(2.3 * z - s) + 0.045 * sin(4.3 * y + 2 * s) * cos(2.9 * x + 1) + 0.025 * sin(6.1 * z + 4.7 * y + s)); }, n);

// ---------- what a knife goes through ----------
// Pumpkin and meat lie along x, the knife cuts across. Of both there is a long piece and a slice of it, each from -1 to 1 along every axis, and the long one gets thinner to its ends: so much at a place.
export const taper = (x, by) => Math.sqrt(max(0, 1 - by * x * x)), THIN = { pumpkin: 0.44, meat: 0.3 };
// Pumpkin: flat below and on his side, where its seeds were, round at the back where its rind is. Meat: a strip with round edges, never quite even.
const squash = (x, y, z) => { const d = hypot(z - 1, y + 1) / 2, rib = 1 + 0.022 * cos(Math.atan2(y + 1, 1 - z) * 11), e = 9; return (abs(x) ** e + max(0, -y) ** e + max(0, z) ** e + (d * rib) ** (e * 1.5)) ** (1 / e); };
const loin = (x, y, z, s = 0) => block(x, y * (1 + 0.1 * sin(2.1 * z + s)) + 0.06 * sin(3.3 * z + 2 * s), z * (1 + 0.08 * sin(2.3 * y + s)) + 0.05 * sin(3.1 * y + s), 5.5);
export const KINDS = {
  pumpkin: { slice: (n = [3, 8, 8]) => hull(squash, n), long: (n = [26, 8, 8]) => hull((x, y, z) => { const s = taper(x, THIN.pumpkin); return squash(x, (y + 1) / s - 1, (z - 1) / s + 1); }, n) },
  meat: { slice: (n = [3, 8, 8]) => hull((x, y, z) => loin(x, y, z), n), long: (n = [26, 8, 8]) => hull((x, y, z) => { const s = taper(x, THIN.meat); return loin(x, (y + 1) / s - 1, (z - 1) / s + 1); }, n) },
};
// What is left of a long piece, cut off at a place from -1 to 1. kind: pumpkin or meat.
export function rest(geo, kind) {
  const a = geo.attributes.position, was = a.array.slice(), by = THIN[kind]; a.setUsage(T.DynamicDrawUsage);
  return (at) => { const k0 = taper(at, by); for (let i = 0; i < a.count; i++) { const x = was[i * 3], k = x > at ? Math.min(1, k0 / max(0.05, taper(x, by))) : 1; a.array[i * 3] = Math.min(x, at); a.array[i * 3 + 1] = (was[i * 3 + 1] + 1) * k - 1; a.array[i * 3 + 2] = (was[i * 3 + 2] - 1) * k + 1; } a.needsUpdate = true; };
}

// ---------- many of a kind, whichever way they lie ----------
// In one drawing, each turned as it likes: then its paint has to know its own axes. vL: where on it, from -1 to 1, vM: the same in metres, vO: where its own skin looks, vY: how high that lies
// over the ground of all of them.
export const TURNED = {
  vertex: "varying mat3 vI; varying vec3 vL, vM, vO; varying float vY; ",
  place: `
    #ifdef USE_INSTANCING
      mat3 its = mat3(instanceMatrix); vec3 is = vec3(length(its[0]), length(its[1]), length(its[2])); vI = normalMatrix * mat3(its[0] / is.x, its[1] / is.y, its[2] / is.z); vY = (instanceMatrix * vec4(position, 1.)).y;
    #else
      vec3 is = vec3(length(modelMatrix[0].xyz), length(modelMatrix[1].xyz), length(modelMatrix[2].xyz)); vI = normalMatrix; vY = position.y * is.y;
    #endif
    vL = position; vM = position * is; vO = normal; `,
  head: "varying mat3 vI; varying vec3 vL, vM, vO; varying float vY; vec3 wide3; " + `
    // The grain of the house from three sides at once, so many times finer than it is. And how it leans there.
    vec4 grain3(float k, float s) { return texture2D(hills, vM.zy / .17 * k + s) * wide3.x + texture2D(hills, vM.xz / .17 * k + s * 1.7 + .3) * wide3.y + texture2D(hills, vM.xy / .17 * k + s * 2.3 + .6) * wide3.z; }
    vec3 slope3(float k, float s) { vec2 a = texture2D(slopes, vM.zy / .17 * k + s).rg - .5, b = texture2D(slopes, vM.xz / .17 * k + s * 1.7 + .3).rg - .5, c = texture2D(slopes, vM.xy / .17 * k + s * 2.3 + .6).rg - .5; return vec3(0., a.y, a.x) * wide3.x + vec3(b.x, 0., b.y) * wide3.y + vec3(c.x, c.y, 0.) * wide3.z; }
    `,
  open: "wide3 = pow(abs(normalize(vO)), vec3(5.)); wide3 /= wide3.x + wide3.y + wide3.z;",
  flat: "normal = normalize(vI * normalize(normalize(vO) - lie));",
};
// What lies in a pan or a pot gets no light from the fire under it: a lamp that stands lower than the place it shines on counts for little there.
const LAMPS = T.ShaderChunk.lights_fragment_begin.replace("getPointLightInfo( pointLight, geometryPosition, directLight );", "getPointLightInfo( pointLight, geometryPosition, directLight ); directLight.color *= mix(.1, 1., smoothstep(-.05, .4, dot(directLight.direction, (viewMatrix * vec4(0., 1., 0., 0.)).xyz)));");
export function shaded(m) {
  if (m.userData.shaded) return m;
  const own = m.onBeforeCompile; m.userData.shaded = true;
  m.onBeforeCompile = (sh, R) => { own(sh, R); sh.fragmentShader = sh.fragmentShader.replace("#include <lights_fragment_begin>", LAMPS); };
  return m;
}
// A paint for things of that kind, with what each of them has of its own: [name, size] tell the attributes, they arrive under the same name with a v before it.
const turned = (name, { own = [], vertex = "", place = "", head = "", paint, ...more }) => {
  const tell = own.map(([n, k]) => "varying " + (k > 1 ? "vec" + k : "float") + " v" + n + "; ").join("");
  return shaded(dye(name, { vertex: TURNED.vertex + own.map(([n, k]) => "attribute " + (k > 1 ? "vec" + k : "float") + " " + n + "; ").join("") + tell + vertex, place: TURNED.place + own.map(([n]) => "v" + n + " = " + n + "; ").join("") + place, head: TURNED.head + tell + head, flat: TURNED.flat, paint: TURNED.open + paint, ...more }));
};
// They themselves: each is { p, q, s }, and what its paint wants of it. own: as above. put(i): it has moved, tell(name, i, values): something about it has changed. Two flocks may have the same shape:
// they share its corners, but what is told about one of them is its own.
export function flock(shape, mat, n, own = []) {
  const geo = new T.BufferGeometry().setIndex(shape.index); for (const [k, a] of Object.entries(shape.attributes)) geo.setAttribute(k, a);
  const m = new T.InstancedMesh(geo, mat, n), X = new T.Matrix4(), none = new T.Matrix4().makeScale(0, 0, 0), S = new T.Vector3(), all = Object.fromEntries(own.map(([name, k]) => { const a = new T.InstancedBufferAttribute(new Float32Array(n * k), k); a.setUsage(T.DynamicDrawUsage); geo.setAttribute(name, a); return [name, a]; }));
  m.instanceMatrix.setUsage(T.DynamicDrawUsage); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; for (let i = 0; i < n; i++) m.setMatrixAt(i, none);
  return { m, all, put(i, p, q, s) { m.setMatrixAt(i, X.compose(p, q, typeof s === "number" ? S.setScalar(s) : s)); m.instanceMatrix.needsUpdate = true; }, hide(i) { m.setMatrixAt(i, none); m.instanceMatrix.needsUpdate = true; }, tell(name, i, v) { const a = all[name], k = a.itemSize; if (k > 1) a.array.set(v, i * k); else a.array[i] = v; a.needsUpdate = true; } };
}

// ---------- meat ----------
// How brown each of its six sides is: side0: -y, +y, -x, +x, side1: -z, +z, then how much sauce has run over it, and which one it is. From a side that lies on the iron the brown climbs up its
// flanks, but no farther than half of it: whoever lets it lie too long sees black come up from below. level: so high stands the sauce it lies in, hue: of that sauce, thick: how much of it sticks. fry: how much fat boils on it.
export const SIDES = [["side0", 4], ["side1", 4]];
export const seared = (name = "seared") => { const m = turned(name, {
  own: SIDES, uni: { veins: null, level: 0, hue: new T.Color(0x5c0a12), thick: 0, fry: 1 },
  head: "uniform sampler2D veins; uniform float level, thick, fry; uniform vec3 hue; float coated = 0., oily = 0., charred = 0.; " + ramp("crust", [[0.1, 0xb07464], [0.3, 0xae7046], [0.55, 0xa35c26], [0.82, 0x863f16], [1.08, 0x652c0f], [1.36, 0x3c1a0c], [1.64, 0x1e0f0a], [1.95, 0x0d0a0a]]),
  paint: `
    float sd = vside1.w; vec4 A = grain3(1.6, sd * 3.7), B = grain3(5.2, sd * 5.1); vec3 up = 1. - vL, low = 1. + vL; float rag = (A.r - .5) * .34 + (B.r - .5) * .16, v = 0.;
    // From a side that is brown it climbs up the next ones, but not all the way: a band in their middle stays raw until they have lain on the iron themselves. So he sees what is still missing.
    #define CLIMB(b, d) v = max(v, (b) * smoothstep(.2 + .76 * min(1.05, b), .1 + .52 * max(0., (b) - 1.05), (d) + rag * smoothstep(.0, .3, (d))))
    CLIMB(vside0.x, low.y); CLIMB(vside0.y, up.y); CLIMB(vside0.z, low.x); CLIMB(vside0.w, up.x); CLIMB(vside1.x, low.z); CLIMB(vside1.y, up.z);
    float all = (vside0.x + vside0.y + vside0.z + vside0.w + vside1.x + vside1.y) / 4., was = v;
    // No side of it is brown all over: blotches, and darker where it stood out.
    v += ((A.r - .5) * .46 + (A.g - .5) * .22 + (B.g - .5) * .2) * smoothstep(.16, .62, v) - .2 * smoothstep(.5, .9, v) * smoothstep(.62, .3, A.r);
    float strand = mix(A.b, B.b, .45), fat = smoothstep(.34, .78, texture2D(veins, vM.xz * 4.1 + sd * 7.).r) * wide3.y + smoothstep(.34, .78, texture2D(veins, vM.zy * 4.1 + sd * 5.).r) * wide3.x + smoothstep(.34, .78, texture2D(veins, vM.xy * 4.1 + sd * 3.).r) * wide3.z, cooked = smoothstep(.05, .24, v);
    vec3 raw = mix(${lin(0x6a1a1c)}, ${lin(0xb24c45)}, strand * .85 + (A.r - .5) * .5); raw = mix(raw, ${lin(0xe9c9b4)}, fat * .72);
    // The heat goes through it: what is still raw gets paler.
    raw = mix(raw, mix(${lin(0xa8665a)}, ${lin(0xd0a08a)}, strand), smoothstep(.25, 1.5, all) * .6);
    vec3 meat = crust(v) * (.74 + .5 * strand) * (.9 + .22 * B.g); meat = mix(meat, crust(v * .8) * vec3(1.25, 1.18, 1.05), fat * .5); c3 = mix(raw, meat, cooked); charred = smoothstep(1.45, 1.9, v);
    oily = smoothstep(.34, .8, v) * (1. - charred); gloss = mix(.34, mix(.62, .2, smoothstep(.4, .66, A.r * .6 + B.g * .4)), cooked); gloss = mix(gloss, .95, charred);
    lie = slope3(1.6, sd * 3.7) * mix(.3, .9, cooked) + slope3(5.2, sd * 5.1) * mix(.2, .85, cooked);
    // Fat boils where it lies on the iron, and a little on top of it.
    vec4 o = beads(vM.xz + vM.y * .6 + sd, .0058, fry * smoothstep(.3, .8, was) * (.3 + .7 * smoothstep(.012, .002, vY)) * (1. - charred), 1.9); c3 = mix(c3, c3 * 1.5 + ${lin(0xe8a850)} * .14, o.w * .7); lie -= vec3(o.x, 0., o.y) * o.w * .5; gloss = mix(gloss, .12, o.w);
    // ---------- what it has lain in ----------
    // Sauce stays in the hollows and around its foot, and the crust looks out of it: dark, red where it is thin, and wet.
    coated = max(vside1.z * mix(.3, 1., smoothstep(.66, .34, A.g * .55 + B.r * .45)), smoothstep(level + .0035 + .003 * (A.r - .5), level - .001, vY) * step(.0004, level));
    vec3 through = c3 * vec3(.84, .3, .25) + hue * .55, film = hue * (.75 + .9 * A.r); c3 = mix(c3, mix(through, film, thick * (.2 + .5 * smoothstep(.55, .3, A.g))), coated);
    gloss = mix(gloss, .1, coated); lie *= 1. - .4 * coated; oily = max(oily, coated); diffuseColor = vec4(c3, 1.);`.replace("float sd", "vec3 c3; float sd"),
  light: "totalEmissiveRadiance += mirror(normal, eye, mix(.34, .07, coated)) * sheen(normal, eye, mix(.04, .05, coated)) * mix(.5, 1., oily) * (1. - .8 * charred) + diffuseColor.rgb * .08;",
}); m.userData.uni.veins.value = grains()[2]; return m; };

// ---------- pumpkin ----------
// kind: which one it is, how soft it has become, from 0 to 1, and on to 2 when it falls apart, how much sauce has run over it, and 1 for the long piece, 2 for a cube out of its middle, without a rind. level, hue,
// thick: as above.
export const squashed = (name = "squashed") => turned(name, {
  own: [["kind", 4]], uni: { level: 0, hue: new T.Color(0x4a2410), thick: 0.6, glow: 0 },
  head: "uniform float level, thick, glow; uniform vec3 hue; float coated = 0., skin = 0.; ",
  paint: `
    float sd = vkind.x; vec4 A = grain3(1.5, sd * 3.7), B = grain3(4.4, sd * 5.1); float cube = step(1.5, vkind.w), s = mix(1., sqrt(max(.1, 1. - ${THIN.pumpkin} * vL.x * vL.x)), vkind.w * (1. - cube)); vec2 w = vec2(1. - vL.z, vL.y + 1.) / s; float d = length(w) * .5, a = atan(w.y, w.x);
    skin = smoothstep(.925, .955, d + (A.r - .5) * .03) * (1. - cube); float seeds = smoothstep(.62, .2, d) * (1. - cube), line = smoothstep(.84, .925, d) * (1. - skin) * (1. - cube), fibre = mix(mix(A.b, B.b, .5), .2 + .5 * A.r + .25 * (B.g - .5), cube * .8);
    vec3 flesh = mix(${lin(0xe66c06)}, ${lin(0xf99c2c)}, fibre * .8 + (A.r - .5) * .5); flesh = mix(flesh, ${lin(0xcf5a08)}, seeds * (.35 + .4 * smoothstep(.45, .7, B.b))); flesh = mix(flesh, ${lin(0xf3cf6a)}, line * .55);
    // It gets darker, softer and lets the light through.
    flesh = mix(flesh, mix(${lin(0xc65306)}, ${lin(0xf0921e)}, fibre * .7 + B.r * .3), min(1., vkind.y) * .8);
    // A cube in the soup: pale and dull as long as it is hard, deep and shining from the moment on when he can crush it.
    float ripe = cube * smoothstep(.72, 1., vkind.y), late = clamp(vkind.y - 1., 0., 1.); flesh = mix(flesh, mix(mix(${lin(0xee861a)}, ${lin(0xfbab3e)}, fibre * .8 + (A.r - .5) * .4), mix(${lin(0xc94604)}, ${lin(0xee7a10)}, fibre * .8 + (A.r - .5) * .4), ripe), cube * .82);
    // Whatever has been in there for too long frays and turns brown.
    flesh = mix(flesh, mix(${lin(0x8a420e)}, ${lin(0x56260a)}, smoothstep(.3, .7, B.g)), late * (.3 + .45 * smoothstep(.25, .8, A.g * .6 + B.r * .4)));
    vec3 rind = mix(${lin(0xa83c0a)}, ${lin(0xe07c24)}, smoothstep(.2, .8, .5 + .5 * cos(a * 11.) + (A.r - .5) * .8)); rind = mix(rind, ${lin(0x6f7a2e)}, .5 * smoothstep(.62, .8, A.g)); vec3 c3 = mix(flesh, rind, skin);
    gloss = mix(mix(.4, .2, mix(min(1., vkind.y), ripe, cube)), .34, skin); lie = slope3(1.5, sd * 3.7) * mix(.24, .12, skin) + slope3(4.4, sd * 5.1) * mix(.3, .1, skin);
    coated = max(vkind.z * mix(.3, 1., smoothstep(.66, .36, A.g * .55 + B.r * .45)), smoothstep(level + .004 + .004 * (A.r - .5), level - .001, vY) * step(.0004, level));
    vec3 through = c3 * mix(vec3(1.), normalize(hue + .02) * 1.1, .55) + hue * .4, film = hue * (.8 + .8 * A.r); c3 = mix(c3, mix(through, film, thick * (.35 + .4 * smoothstep(.55, .3, A.g))), coated); gloss = mix(gloss, .11, coated); lie *= 1. - .45 * coated; diffuseColor = vec4(c3, 1.);`,
  light: "totalEmissiveRadiance += mirror(normal, eye, mix(.3, .08, coated)) * sheen(normal, eye, mix(.035, .05, coated)) * mix(.6, 1., max(coated, min(1., vkind.y))) + diffuseColor.rgb * mix(.1, .22, clamp(2. - vkind.y, 0., 1.) * min(1., vkind.y) * (1. - coated)) * (1. - .6 * skin) * (1. + glow);",
});

// ---------- berries ----------
// Red and tight, with a little crown where the blossom was. kind: which one it is, and 1 when nothing is left of it but its skin, 2 when that is burnt.
export const berry = (n = 6) => hull((x, y, z) => { const r = hypot(x, z), a = Math.atan2(z, x); return hypot(x, y * 1.04, z) * (1 + 0.16 * max(0, y) ** 6 * max(0, 1 - (r / 0.42) ** 2) - 0.05 * max(0, y) ** 5 * (0.5 + 0.5 * cos(a * 5)) * (r > 0.16 && r < 0.42 ? 1 : 0)); }, n);
export const red = () => turned("berryred", {
  own: [["kind", 2]], uni: { sheet: null },
  paint: `
    float sd = vkind.x, r = length(vL.xz), crown = smoothstep(.44, .3, r) * smoothstep(.6, .8, vL.y); vec4 A = grain3(4., sd * 3.7); float side = 1. - clamp(dot(normalize(vI * normalize(vO)), normalize(vViewPosition)), 0., 1.);
    vec3 c = mix(${lin(0xa80a18)}, ${lin(0xd81e28)}, smoothstep(.35, .7, A.r) * .6 + fract(sd * 7.7) * .3); c = mix(c, ${lin(0x5c0512)}, smoothstep(.35, 1., side) * .75); c = mix(c, ${lin(0xff6a4a)}, .22 * smoothstep(.2, -.6, vL.y)); c = mix(c, ${lin(0x3a0a10)}, crown * (.55 + .45 * step(.5, fract(atan(vL.x, vL.z) * .796))));
    c = mix(c, ${lin(0x4c0610)}, min(1., vkind.y) * .7); c = mix(c, ${lin(0x140808)}, clamp(vkind.y - 1., 0., 1.)); gloss = mix(.13, .3, smoothstep(.5, .7, A.g)); lie = slope3(4., sd) * .07; diffuseColor = vec4(c, 1.);`,
  light: "totalEmissiveRadiance += mirror(normal, eye, .06) * sheen(normal, eye, .05) * 1.3 + diffuseColor.rgb * vec3(.16, .07, .07);",
});
