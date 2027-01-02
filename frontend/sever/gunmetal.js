// What weapons are made of: steel that is nearly black, steel rubbed bare, paint that has chipped, polymer, oiled wood, rubber, cloth tape, cord, brass,
// glass and split stone. All of them are ONE material, so a whole weapon is one piece for the renderer: every corner says by itself what it is made of, how its
// surface is worked, how much its edge is rubbed and how much dirt sits there (the attribute "skin"). Two things are made by code: a small picture with four kinds
// of grain in it, painted once, and the room that metal needs to reflect: a dark one with three long lights, as bright as the place he stands in.
// How one draws with it: the brush in gunparts.js. Everything is told in metres: how large a pattern is does not depend on how large the piece is.
import * as T from "three";

const { abs, floor, max, min, sin, cos } = Math;
// The names for the brush, and the numbers under which the painter knows them.
export const STUFF = { steel: 0, bare: 1, poly: 2, paint: 3, oiled: 4, rubber: 5, tape: 6, brass: 7, lens: 8, cord: 9, hide: 10, flint: 11 };
export const isStuff = (kind) => Object.hasOwn(STUFF, kind);
// How a surface is worked: diamonds cut into it, small points burnt into it, the crossed grooves of a knurled nut, fine ribs across or along the barrel.
export const RELIEF = { none: 0, checker: 1, stipple: 2, knurl: 3, ribs: 4, flutes: 5 };
// Colours that have proved themselves. Steel is never grey: what shines on it is the light.
export const TONE = {
  black: 0x22262a, graphite: 0x2a3034, slate: 0x343b40, brown: 0x2b2724, bare: 0x8d9294, pale: 0xa9adac, dark: 0x0b0d0e,
  moss: 0x353a28, olive: 0x454a31, sand: 0x6f6045, rust: 0x6a3220, red: 0x8a2a1c, teal: 0x28605b, ochre: 0x946420, chalk: 0xb9b3a2,
  walnut: 0x341d12, smoked: 0x24160f, birch: 0x4c3321, rubber: 0x17181a, poly: 0x1d2022, tape: 0x23211f, cord: 0x5d5540, brass: 0xa87a36, copper: 0x8c4f2c,
};

// ---------- the grain ----------
// A picture that repeats itself: red: brushed along the barrel, green: blotches, as many light ones as dark ones, blue: wood, alpha: single long scratches.
const N = 512;
const dice = (seed) => () => { seed = (seed * 16807 + 11) % 2147483647; return seed / 2147483647; };
export function grains(n = N) {
  const r = dice(4177), data = new Uint8Array(n * n * 4), soft = (u) => u * u * (3 - 2 * u);
  // Smooth noise with a by b cells on the whole picture, added to what is there.
  const noise = (to, a, b, k) => {
    const g = Float32Array.from({ length: a * b }, r);
    for (let y = 0; y < n; y++) { const v = (y / n) * b, j = floor(v), w = soft(v - j), A = (j % b) * a, B = ((j + 1) % b) * a; for (let x = 0; x < n; x++) { const u = (x / n) * a, i = floor(u), t = soft(u - i), i2 = (i + 1) % a, p = g[A + (i % a)], q = g[A + i2], s = g[B + (i % a)], z = g[B + i2]; to[y * n + x] += k * (p + (q - p) * t + (s - p + (z - q - s + p) * t) * w); } }
    return to;
  };
  // Every shade as often as every other one: then a painter who asks for the lightest tenth gets a tenth of the surface.
  const level = (l) => { let a = 1e9, b = -1e9; for (const v of l) { a = min(a, v); b = max(b, v); } const many = new Float32Array(1024), k = 1023 / (b - a || 1); for (const v of l) many[((v - a) * k) | 0]++; let sum = 0; for (let i = 0; i < 1024; i++) { sum += many[i]; many[i] = sum / l.length; } return l.map((v) => many[((v - a) * k) | 0]); };
  const put = (c, l) => { for (let i = 0; i < n * n; i++) data[i * 4 + c] = max(0, min(255, l[i] * 255)); }, empty = () => new Float32Array(n * n);
  put(0, level(noise(noise(noise(empty(), n >> 1, 3, 1), n >> 2, 5, 0.8), n >> 4, 2, 0.5)));
  put(1, level(noise(noise(noise(noise(noise(noise(empty(), 4, 4, 1), 9, 9, 0.8), 21, 21, 0.62), 47, 47, 0.5), 97, 97, 0.34), 190, 190, 0.2)));
  // Wood: years that wander, fine fibres between them, and short dark pores.
  const bend = noise(noise(empty(), 5, 2, 1), 11, 4, 0.4), fibre = noise(noise(empty(), 128, 6, 1), 64, 3, 0.7), wood = empty();
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const i = y * n + x, u = (x / n) * 9 + bend[i] * 2.1, f = u - floor(u); wood[i] = 0.62 * (f < 0.78 ? f / 0.78 : (1 - f) / 0.22) + 0.34 * (fibre[i] / 1.7); }
  for (let i = 0; i < 2600; i++) { const x = floor(r() * n), y = floor(r() * n), l = 5 + floor(r() * 16); for (let j = 0; j < l; j++) wood[((y + j) % n) * n + x] *= 0.52; }
  put(2, wood);
  // Scratches go with the barrel, a few across. Each of them is thin, and deepest where it began.
  const cut = empty();
  for (let i = 0; i < 210; i++) {
    const a = r() < 0.72 ? (r() - 0.5) * 0.5 : (r() - 0.5) * 2.6, l = 14 + r() ** 2.4 * n * 0.42, k = 0.25 + r() * 0.75, bow = (r() - 0.5) * 0.0016; let x = r() * n, y = r() * n;
    for (let j = 0; j < l; j++) { const w = a + bow * j, f = k * min(1, (l - j) / (l * 0.6)) * min(1, (j + 1) / 3); x += sin(w); y += cos(w); const q = floor(x), t = x - q, row = ((floor(y) % n) + n) % n * n, p = ((q % n) + n) % n; cut[row + p] = max(cut[row + p], f * (1 - t)); cut[row + ((p + 1) % n)] = max(cut[row + ((p + 1) % n)], f * t); }
  }
  put(3, cut);
  return data;
}
let picture = null;
const grain = () => {
  if (picture) return picture;
  picture = new T.DataTexture(grains(), N, N, T.RGBAFormat);
  picture.wrapS = picture.wrapT = T.RepeatWrapping; picture.magFilter = T.LinearFilter; picture.minFilter = T.LinearMipmapLinearFilter; picture.generateMipmaps = true; picture.anisotropy = 4; picture.needsUpdate = true;
  return picture;
};

// ---------- the painter ----------
// What stands before main. lie: where on the surface we are, in metres, v runs along the barrel.
const HEAD = `
  uniform sampler2D grain; uniform vec4 lamps; varying vec4 vSkin; varying vec2 vLie;
  float gRough, gMetal, gDirt; vec2 gLean;
  float wave(float x) { return abs(fract(x) * 2. - 1.); }
  // How high the surface is there, in metres: what has been cut, burnt, woven or wound into it.
  float worked(vec2 p, int how, int what) {
    if (how == 1) { vec2 q = vec2(p.x + p.y * .58, p.x - p.y * .58) / .0078; return min(.0021 * (1. - max(wave(q.x), wave(q.y))), .0013); }
    if (how == 2) { vec2 q = p / .0046; q.x += .5 * floor(q.y); vec2 i = floor(q); q = fract(q) - .5; q += .22 * (fract(sin(vec2(dot(i, vec2(12.9, 78.2)), dot(i, vec2(39.3, 11.1)))) * 437.5) - .5); return .0007 * smoothstep(.5, .1, length(q)); }
    if (how == 3) { vec2 q = vec2(p.x + p.y, p.x - p.y) / .0062; return .0012 * (1. - max(wave(q.x), wave(q.y))); }
    if (how == 4) return .0012 * smoothstep(.18, .42, wave(p.y / .0092));
    if (how == 5) return .0012 * smoothstep(.18, .42, wave(p.x / .0092));
    if (what == 6) { vec2 q = p / .0052; float o = mod(floor(q.x) + floor(q.y), 2.); q = fract(q) - .5; return .00042 * mix(1. - 4. * q.x * q.x, 1. - 4. * q.y * q.y, o); }
    if (what == 9) { float f = fract(p.y / .0092) - .5, s = wave((p.x * 1.5 + f * .0062) / .0062); return .0024 * sqrt(max(0., 1. - 4. * f * f)) + .0006 * s; }
    return 0.;
  }
  // The room in metal: r is the way the eye goes on, as he sees it: x to his right, y up, z towards him. soft: 0 a mirror, 1 dull.
  vec3 room(vec3 r, float soft) {
    vec3 sky = ambientLightColor, low = ambientLightColor;
    #if NUM_HEMI_LIGHTS > 0
      sky += hemisphereLights[0].skyColor; low += hemisphereLights[0].groundColor;
    #endif
    #if NUM_DIR_LIGHTS > 0
      sky += directionalLights[0].color * .22;
    #endif
    float e = mix(.05, .62, soft), up = r.y;
    vec3 c = mix(low * .2, sky * .46, smoothstep(-.4 - e, .62 + e, up + .22 * r.x)) + sky * .2 * smoothstep(.2, 1., r.z);
    // A long light over his head, another one behind the weapon at the right, and a small warm one low at the left.
    float k = max(up, .04); vec2 a = vec2(r.x, r.z - .34 * up) / k; float w = smoothstep(.2 + e, .2 - e * .7, abs(a.y)) * smoothstep(2.4 + e, 2.4 - e, abs(a.x)) * smoothstep(.02, .3, up);
    k = max(r.x, .04); a = vec2(r.y + .1, r.z + .2 * r.x) / k; float v = smoothstep(.16 + e, .16 - e * .7, abs(a.y)) * smoothstep(1.5 + e, 1.5 - e, abs(a.x)) * smoothstep(.1, .4, r.x);
    float u = smoothstep(.55 - .5 * soft, .98, dot(r, vec3(-.72, -.42, .55)));
    return (c + sky * (vec3(1., .96, .9) * w * lamps.x + vec3(.72, .9, 1.) * v * lamps.y) * mix(1., .42, soft) + sky * vec3(1., .66, .4) * u * lamps.z * mix(1., .5, soft)) * RECIPROCAL_PI * lamps.w;
  }`;
// Colour, roughness and how much of it is metal. px: metres on one point of the picture. near: small things are only painted where one can see them, from
// far away their mean is left. rub: how much of the edge is bare: irregular from near by, and a whole bright line from far away.
const PAINT = `
  int what = int(vSkin.x * 255. + .5), how = int(vSkin.y * 255. + .5); float edge = vSkin.z; gDirt = vSkin.w;
  vec2 dx = dFdx(vLie), dy = dFdy(vLie); float px = max(length(dx), length(dy)), near = 1. - smoothstep(.0011, .0042, px);
  vec2 P1 = vLie * 2.7, P2 = vLie.yx * vec2(1., -1.) * 9.1 + .37; vec4 g = texture2D(grain, P1), f = texture2D(grain, P2), b = texture2D(grain, vLie * vec2(7.3, 7.3));
  float blot = mix(.5, g.g * .72 + f.g * .28, .35 + .65 * near), line = max(g.a, b.a * .7) * near; vec3 hue = diffuseColor.rgb; edge = min(1., edge * (1.18 - .18 * near));
  // The same grain one point further to the right and further down: so one knows how it leans.
  vec4 n = vec4(texture2D(grain, (vLie + dx) * 7.3).r, texture2D(grain, (vLie + dy) * 7.3).r, texture2D(grain, P2 + dx.yx * vec2(1., -1.) * 9.1).g, texture2D(grain, P2 + dy.yx * vec2(1., -1.) * 9.1).g);
  const vec3 BARE = vec3(.28, .285, .285);
  float h0 = worked(vLie, how, what), hx = worked(vLie + dx, how, what), hy = worked(vLie + dy, how, what), carved = (how > 0 || what == 6 || what == 9) ? near : 0.;
  if (what == 0 || what == 3) {
    float c = edge * .94 + (blot - .5) * (what == 0 ? .66 : .9) + line * (what == 0 ? .26 : .5);
    if (what == 0) { float rub = smoothstep(.58, 1.04, c); hue = mix(hue * (.84 + .32 * blot), BARE, rub * .86); gRough = mix(.43 + .15 * (blot - .5) + .1 * (b.r - .5) * near, .27, rub); gMetal = mix(.82, 1., rub); }
    else { float off = smoothstep(.70, .74, c), rim = smoothstep(.61, .70, c) * (1. - off); hue *= .84 + .3 * blot; hue = mix(hue, hue * 1.5 + .012, rim * .55); hue = mix(hue, mix(vec3(.045, .043, .04), BARE, smoothstep(.66, .98, c)), off); gRough = mix(.64 + .16 * (f.g - .5), .42, off); gMetal = off * .95; }
  } else if (what == 1) { float s = smoothstep(.55, .95, blot) * .5; hue = hue * mix(1. + .22 * (b.r - .5) * near, .42, s) * (1. - .25 * line); hue = mix(hue, BARE * 1.5, edge * .5); gRough = .29 + .16 * s + .12 * (b.r - .5) * near; gMetal = 1. - .15 * s; }
  else if (what == 2) { float rub = smoothstep(.35, 1., edge + (blot - .5) * .5); hue = hue * (.93 + .14 * blot) + rub * .018 + line * .005; gRough = mix(.72, .46, rub) + .06 * (f.g - .5) * near; gMetal = 0.; }
  else if (what == 4) { float w = mix(.52, textureGrad(grain, vLie * vec2(3.1, 1.7), dx * vec2(3.1, 1.7), dy * vec2(3.1, 1.7)).b, .25 + .75 * near), rub = smoothstep(.3, 1., edge + (blot - .5) * .6); hue *= .34 + 1.32 * w; hue = mix(hue, hue * 1.7 + vec3(.03, .018, .009), rub * .6); hue *= 1. - .35 * smoothstep(.7, 1., blot); gRough = mix(.38, .58, w) + rub * .1; gMetal = 0.; }
  else if (what == 5) { hue = hue * (.85 + .3 * blot) + smoothstep(.4, 1., edge + (blot - .5) * .6) * .03; gRough = .88 - .1 * edge; gMetal = 0.; }
  else if (what == 6 || what == 9) { hue *= .72 + .5 * blot; hue = mix(hue, hue * 1.7 + .02, edge * .6); hue *= mix(1., .62 + .38 * clamp(h0 / (what == 6 ? .0004 : .0024), 0., 1.), carved); gRough = .96; gMetal = 0.; }
  else if (what == 7) { float s = smoothstep(.35, .95, blot - edge * .5); hue = mix(hue, hue * vec3(.42, .36, .34), s * .7); hue = mix(hue, hue * 1.5, edge * .5); gRough = .27 + .24 * s; gMetal = 1.; }
  else if (what == 8) { gRough = .06 + .1 * smoothstep(.75, 1., blot); gMetal = .92; }
  // Split stone is smooth where it broke, and pale where it is so thin that light goes through.
  else if (what == 11) { float t = smoothstep(.15, 1., edge + (blot - .5) * .4); hue *= .62 + .76 * blot; hue = mix(hue, hue * 1.8 + vec3(.045, .052, .056), t * .8); gRough = mix(.3, .48, t) + .24 * (f.g - .5) * near; gMetal = 0.; }
  else { hue *= .66 + .62 * blot; hue = mix(hue, hue * 1.9 + .01, smoothstep(.3, 1., edge + (blot - .5) * .5) * .6); gRough = .62 + .2 * (blot - .5); gMetal = 0.; }
  // Dirt and old oil sit in every corner.
  gDirt *= .72 + .56 * blot; hue *= 1. - .8 * min(1., gDirt); gRough = clamp(mix(gRough, .82, min(1., gDirt) * .55), .05, 1.);
  // What is rubbed smooth stands highest: where diamonds and points have been cut, their tips are bare or pale.
  if (how > 0 && how < 4) { float t = smoothstep(.35, 1., h0 / (how == 1 ? .0013 : how == 2 ? .0007 : .0012)); hue *= mix(1., .55 + .8 * t, carved); }
  if (what == 0 || what == 1) { h0 += (b.r * .00006 - line * .00022); hx += n.x * .00006 - line * .00022; hy += n.y * .00006 - line * .00022; }
  else if (what == 2 || what == 5 || what == 10) { float m = what == 10 ? .0007 : what == 2 ? .00006 : .0003; h0 += f.g * m; hx += n.z * m; hy += n.w * m; }
  gLean = vec2(hx - h0, hy - h0) * near;
  diffuseColor.rgb = hue;`;
// The surface leans where something is cut into it: as three.js does it for its own pictures, only that the heights here are real ones.
const LEAN = `{ vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition), r1 = cross(sy, normal), r2 = cross(normal, sx); float d = dot(sx, r1) * faceDirection; vec3 lean = sign(d) * (gLean.x * r1 + gLean.y * r2); normal = normalize(abs(d) * normal - lean); }`;
// How bright the three lights of the room are, [over his head, behind it, low], and all of it together. The same for every weapon, see shine().
const LAMPS = { value: new T.Vector4(4.8, 3.8, 1.4, 1) };
// Somebody who shows a weapon on a stage of its own may have more or less of it. Without numbers it is as everywhere.
export const shine = (over = 4.8, behind = 3.8, low = 1.4, all = 1) => LAMPS.value.set(over, behind, low, all);

let metal = null;
export function gunmetal() {
  if (metal) return metal;
  metal = new T.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 1 });
  metal.name = "arms";
  metal.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, { grain: { value: grain() }, lamps: LAMPS });
    sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nattribute vec4 skin; varying vec4 vSkin; varying vec2 vLie;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvSkin = skin; vLie = uv;");
    sh.fragmentShader = sh.fragmentShader.replace("#include <lights_physical_pars_fragment>", "#include <lights_physical_pars_fragment>\n" + HEAD)
      .replace("#include <color_fragment>", "#include <color_fragment>\n" + PAINT)
      .replace("#include <roughnessmap_fragment>", "float roughnessFactor = gRough;").replace("#include <metalnessmap_fragment>", "float metalnessFactor = gMetal;")
      .replace("#include <normal_fragment_maps>", LEAN)
      .replace("#include <lights_fragment_maps>", "#include <lights_fragment_maps>\nradiance += room(reflect(-geometryViewDir, geometryNormal), material.roughness) * (1. - .85 * min(1., gDirt));")
      .replace("#include <aomap_fragment>", "reflectedLight.indirectDiffuse *= 1. - .55 * min(1., gDirt);");
  };
  metal.customProgramCacheKey = () => "arms";
  // Somebody who lets a part fade makes himself a copy: it is of the same stuff.
  metal.clone = function () { return Object.assign(T.MeshStandardMaterial.prototype.clone.call(this), { onBeforeCompile: this.onBeforeCompile, customProgramCacheKey: this.customProgramCacheKey, clone: this.clone }); };
  return metal;
}

// ---------- how a corner says it ----------
// Writes onto a piece what it is made of: kind: a name of STUFF, relief: one of RELIEF, or who knows it for every corner. edge, dirt: a number for every corner, or one for all of them, or nothing.
export function skinned(geo, kind, relief = "none", edge = 0, dirt = 0) {
  const n = geo.attributes.position.count, s = new Uint8Array(n * 4), at = (v, i) => max(0, min(255, (typeof v === "number" ? v : v[i] || 0) * 255 + 0.5)) | 0;
  for (let i = 0; i < n; i++) { s[i * 4] = STUFF[kind]; s[i * 4 + 1] = RELIEF[typeof relief === "function" ? relief(i) : relief] || 0; s[i * 4 + 2] = at(edge, i); s[i * 4 + 3] = at(dirt, i); }
  geo.setAttribute("skin", new T.BufferAttribute(s, 4, true));
  return geo;
}
// Where on the surface every corner lies, in metres, v along the barrel where there is one: laid on from the side from which the face is seen best. off: so that
// no two pieces show the same spots.
export function laid(geo, off = 0) {
  const p = geo.attributes.position, uv = new Float32Array(p.count * 2), a = new T.Vector3(), b = new T.Vector3(), c = new T.Vector3(), ox = (off * 0.618) % 1, oy = (off * 0.377) % 1;
  for (let i = 0; i < p.count; i += 3) {
    a.fromBufferAttribute(p, i); b.fromBufferAttribute(p, i + 1).sub(a); c.fromBufferAttribute(p, i + 2).sub(a); b.cross(c);
    const [x, y, z] = [abs(b.x), abs(b.y), abs(b.z)];
    for (let j = i; j < i + 3; j++) uv.set(x >= y && x >= z ? [p.getZ(j) + ox, p.getY(j) + oy] : z >= y ? [p.getX(j) + ox + 0.3, p.getY(j) + oy] : [p.getX(j) + ox + 0.3, p.getZ(j) + oy + 0.3], j * 2);
  }
  geo.setAttribute("uv", new T.BufferAttribute(uv, 2));
  return geo;
}
// An old drawing in new stuff: what was grey, orange or brass there is dark here. Returns [what it is made of, its colour].
const t = new T.Color(), hsl = {};
export function aged(kind, hex) {
  t.setHex(hex).getHSL(hsl, T.SRGBColorSpace);
  const as = (h, s, l) => t.setHSL(h, s, l, T.SRGBColorSpace).getHex();
  if (kind === "wood") return ["oiled", as(0.053, min(0.5, hsl.s * 1.2), min(0.15, hsl.l * 0.3))];
  // Dark lines and holes stay what they are.
  if (hsl.l < 0.24) return ["poly", as(hsl.h, hsl.s * 0.5, hsl.l * 0.55)];
  if (kind !== "shiny") return [hsl.s > 0.25 ? "paint" : "poly", hsl.s > 0.25 ? as(hsl.h, hsl.s * 0.72, hsl.l * 0.66) : as(hsl.h, hsl.s, min(0.16, hsl.l * 0.6))];
  if (hsl.s < 0.2) return hsl.l > 0.62 ? ["bare", 0x6d7274] : ["steel", as(hsl.h, hsl.s * 0.7, max(0.09, hsl.l * 0.36))];
  if (hsl.s < 0.34 && hsl.h < 0.14) return ["steel", as(hsl.h, hsl.s * 0.8, hsl.l * 0.42)];
  return hsl.h > 0.04 && hsl.h < 0.14 ? ["brass", hsl.l < 0.45 && hsl.h < 0.07 ? TONE.copper : TONE.brass] : ["paint", as(hsl.h, hsl.s * 0.62, hsl.l * 0.58)];
}

// For whoever draws after real measures: everything in millimetres from a corner of the weapon that is easy to find. m: so long one of them is in our world, y and z: where that
// corner lies. mm(): corners [forward, down, how round, how wide the edge is broken that begins here].
export const ruler = (m, y, z) => { const Y = (a) => y + a * m, Z = (b) => z + b * m; return { M: m, Y, Z, mm: (l) => l.map(([a, b, r = 0, w]) => [Y(a), Z(b), r * m, ...(w === undefined ? [] : [w * m])]) }; };
