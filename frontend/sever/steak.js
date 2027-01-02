// A thick piece of meat and all that fire does to it. It has an inside: every corner knows how deep it lies, and what is painted there follows from how
// brown both of its sides are. So the brown band climbs up its flank while it lies on the iron, the iron leaves its stripes, and when he cuts it in two
// the cut shows what he has made of it. What happens with it: roasting.js, how brown it is: sear.js.
import * as T from "three";
import { U } from "./batch.js";
import { GREY, RARE, deep } from "./sear.js";

const P = Math.PI, { sin, cos, max, min, abs, atan2, hypot, sqrt, sign } = Math, clamp = (v, a = 0, b = 1) => max(a, min(b, v)), V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
// Half as long as it is, as wide to the front and to the back, and how thick. CUT: so far from its middle he cuts a slice off, along it.
export const LONG = 0.168, FRONT = 0.112, BACK = 0.124, HIGH = 0.06, CUT = 0.048;
// So far is it from one rod of the iron to the next: that far apart are the stripes.
export const PITCH = 0.044;

// ---------- the paint ----------
const lin = (hex) => { const c = new T.Color(hex); return "vec3(" + [c.r, c.g, c.b].map((v) => v.toFixed(4)).join(", ") + ")"; };
// A row of colours, each from its place on: [[0, 0x...], [0.3, 0x...], ...].
const ramp = (name, list) => "vec3 " + name + "(float v) { vec3 c = " + lin(list[0][1]) + "; " + list.slice(1).map(([at, hex], i) => "c = mix(c, " + lin(hex) + ", smoothstep(" + list[i][0].toFixed(3) + ", " + at.toFixed(3) + ", v));").join(" ") + " return c; }";
// done: how brown it is, x: the side y = 0, y: the side y = 1. soot: where the flame has licked it, [x, z, how far, how much], for each side. bars: how the stripes lie on
// each side, [angle, where they begin] twice. calm: how clean they are. wet: it is raw and moist, t: the seconds that go by. fry: how much fat boils on it.
const HEAD = `precision highp sampler2DArray; uniform sampler2DArray tilesMap; uniform vec2 done, calm; uniform vec4 soot0, soot1, bars; uniform float seed, t, fry, lean, glowing, shine; varying vec3 vR; varying vec4 vL; float high = 0., gloss = .5, dew = 0.;
  float h2(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
  float n2(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h2(i), h2(i + vec2(1., 0.)), f.x), mix(h2(i + vec2(0., 1.)), h2(i + vec2(1., 1.)), f.x), f.y); }
  float deep(float v) { return exp(-pow(max(0., v) / .5, 1.35)); }
  ${ramp("crust", [[0.2, 0xb9776a], [0.42, 0xb58f74], [0.68, 0xb67a42], [0.95, 0x9c5420], [1.25, 0x7a3a12], [1.55, 0x3c1b0c], [1.95, 0x120b09]])}
  ${ramp("tallow", [[0.1, 0xf0dccb], [0.36, 0xe8c9a0], [0.62, 0xd89e50], [0.95, 0xb06a26], [1.3, 0x7c3e14], [1.75, 0x1c100b]])}
  ${ramp("flesh", [[RARE * 0.55, 0x84222a], [RARE, 0xa83238], [0.64, 0xd24a50], [0.84, 0xdb7268], [GREY, 0xa87a60], [1.25, 0x7e553c], [1.6, 0x54372a]])}`;
const MEAT = `
  vec3 p = vR, c; vec2 q = p.xz + seed * 3.; float y = vR.y, rim = vL.x, width = vL.y; bool cut = vL.z > .5 && vL.z < 1.5, pool = vL.z > 1.5;
  // Its flank is upright: there the grain of its skin is told by how far around and how high.
  float face = smoothstep(.16, .03, min(y, 1. - y)); vec2 s = q, s2 = vec2(p.x * .83 + p.z * .71, (y - .5) * .062) + seed * 3.;
  float soft = n2(q * 11.), fine = mix(n2(s2 * 47. + 3.), n2(s * 47. + 3.), face), R = mix(.5, texture(tilesMap, vec3(s * 2.3, 2.)).g, face);
  // How brown it is here: of both sides the one that is nearer counts more. Where it stands out it is browner, and at its edge.
  float v = done.x * deep(y) + done.y * deep(1. - y), up = y > .5 ? 1. : 0., own = y > .5 ? done.y : done.x;
  float spot = (soft - .5) * .34 + ((fine - .5) * .2 + (R - .5) * .3) * mix(.35, 1., face);
  if (pool) {
    // What has run out of it on to the board.
    float r = length(p.xz * vec2(1., 1.3)) + (soft - .5) * .09 + (fine - .5) * .02; if (r > y) discard;
    c = mix(${lin(0x9a5a2c)}, ${lin(0x6a3416)}, smoothstep(y, y * .35, r)) * (.85 + .3 * soft); gloss = .1; high = .0011 * smoothstep(y, y * .86, r); diffuseColor.a = 0.;
  } else {
    // ---------- meat, and the fat in it ----------
    vec2 w = q * vec2(17., 21.) + 1.7 * vec2(n2(q * 9. + 1.), n2(q * 9. + 6.)); if (cut) w = vec2(p.x * 24., y * 2.6) + 1.5 * vec2(n2(vec2(p.x * 13., y * 1.7) + seed), n2(vec2(p.x * 13., y * 1.7) + seed + 4.));
    float b1 = n2(w), b3 = n2(w * 2.3 + 9.), a1 = abs(b1 - .5), a2 = abs(b3 - .5), many = smoothstep(.3, .7, n2(q * 8. + 4.)), e1 = fwidth(b1), e2 = fwidth(b3);
    float vein = max(smoothstep(.06 + e1, .01, a1) * smoothstep(.15, .6, many), smoothstep(.05 + e2 * 1.5, .0, a2) * .5 * many), strand = n2(w * vec2(1.2, 4.6) + 2.) * .6 + n2(w * vec2(2.9, 9.) + 5.) * .4;
    float fat = smoothstep(width * 1.06 + .001, width * .8 - .0006, rim + (soft - .5) * .007 + (fine - .5) * .003);
    // A round bone goes through it from side to side.
    float bone = length((p.xz - vec2(-.092, -.079)) * vec2(1., 1.16)) + (soft - .5) * .003, hard = cut ? 0. : smoothstep(.0185, .0165, bone) * face; fat = max(fat, smoothstep(.027, .022, bone) * (cut ? 0. : 1.));
    vec3 lean1 = mix(${lin(0x862a2c)}, ${lin(0xbe5450)}, strand * .8 + soft * .2);
    if (!cut) {
      // ---------- its skin ----------
      // On its flank the brown climbs up from the side that lies on the iron, and there is an edge to it: where that stands he reads how far it is.
      float flank = 1. - face, along = p.x * 29. + p.z * 23., yy = y + (n2(vec2(along, seed)) - .5) * .16 + (n2(vec2(along * 2.3, seed + 3.)) - .5) * .06;
      vec2 h = .05 + .43 * done, b2 = (done * 1.1 + .08) * vec2(smoothstep(h.x + .07, h.x - .05, yy) * mix(1.06, .8, yy / h.x) * step(.02, done.x), smoothstep(h.y + .07, h.y - .05, 1. - yy) * mix(1.06, .8, (1. - yy) / h.y) * step(.02, done.y)); v = mix(v, max(max(b2.x, b2.y), .15 * (done.x + done.y)), flank);
      v += lean * p.x * smoothstep(.1, .5, v) + smoothstep(.02, .0, rim) * face * .14 * smoothstep(.3, .9, v) + spot * smoothstep(.05, .5, v) * mix(1., .6, flank);
      // The flame has licked it: soot, thickest where it stood.
      vec4 k = up > .5 ? soot1 : soot0; v += k.w * smoothstep(k.z, k.z * .25, length(p.xz - k.xy) + (fine - .5) * .03) * mix(.55, 1., face);
      // The stripes of the iron: darker, sharp if it lay still.
      float an = up > .5 ? bars.z : bars.x, off = up > .5 ? bars.w : bars.y, g = (p.x * cos(an) + p.z * sin(an) + off) / ${PITCH.toFixed(4)}, still = up > .5 ? calm.y : calm.x, line = smoothstep(mix(.42, .30, still), mix(.05, .15, still), abs(fract(g) - .5) + (fine - .5) * .09) * face;
      float bar = line * smoothstep(.34, .8, own) * mix(.2, .74, still); v += bar * (1.08 - .3 * smoothstep(1.3, 1.9, v));
      float cooked = smoothstep(.13, .36, v), meat = vein * (1. - .55 * cooked);
      c = mix(mix(lean1, ${lin(0xf0d8c8)}, meat), crust(v) * (.84 + .32 * strand * (1. - .5 * line)), cooked); c = mix(c, tallow(v * 1.06) * (.94 + .12 * fine), fat * .96);
      c = mix(c, tallow(v * .8) * mix(.5, 1.08, smoothstep(.0, .011, bone)) * vec3(1., .96, .9), hard); c *= 1. - .34 * flank * smoothstep(.3, .8, v);
      // Fat comes out of it, first as a shine, then in little bubbles that burst. Coal is dull.
      float oil = smoothstep(.3, .7, v) * smoothstep(1.75, 1.3, v), wet = smoothstep(.3, .05, v), pools = smoothstep(.46, .62, n2(s * 19. + vec2(t * .05, 0.)) * .7 + R * .4);
      gloss = mix(mix(.62, .4, wet * (.55 + .45 * soft)), mix(.52, .2, pools), oil); gloss = mix(gloss, .95, smoothstep(1.5, 1.9, v));
      high = (.0004 * strand + .0008 * vein) * (1. - cooked) + cooked * (.0005 * R + .0006 * fine + .0008 * soft) * (1. - .6 * line) - .0012 * line * smoothstep(.4, .9, own) + .0008 * fat;
      vec2 b = s * 130.; float bub = h2(floor(b)), life = fract(t * (1.2 + bub * 1.6) + bub * 9.), ball = smoothstep(.36 * life + .04, .3 * life, length(fract(b) - .5)) * step(1. - .42 * fry, bub) * step(.3, v);
      ball *= mix(.35, 1., face); high += ball * .0014 * oil; gloss = mix(gloss, .12, ball * oil);
      high *= mix(.38, 1., face); gloss = max(gloss, .36 * (1. - face));
      // Where it glows still when it has gone to coal.
      float em = smoothstep(1.8, 2.2, v) * smoothstep(.8, .97, n2(mix(s2, s, step(.5, face)) * 190. + vec2(0., t * .6))) * (.5 + .5 * sin(t * 2.1 + soft * 30.)) * glowing; diffuseColor.a = em;
    } else {
      // ---------- its inside ----------
      float D = v + (soft - .5) * .1 + (strand - .5) * .07, near = min(y, 1. - y), e = min(near * ${HIGH.toFixed(3)}, rim), shell = smoothstep(.0068 + .003 * soft, .0026, e), z = y > .5 ? done.y : done.x; if (rim < near * ${HIGH.toFixed(3)}) z = v + .25 * smoothstep(.4, .9, v);
      // Bundles of fibres, seen from the end: each has its own shade. In a dry one they come apart.
      vec2 B = vec2(p.x * 92., y * 2.7) + .9 * vec2(n2(w), n2(w + 3.)), bi = floor(B), bf = fract(B); float d1 = 9., d2 = 9., id = 0.; for (int i = -1; i < 2; i++) for (int j = -1; j < 2; j++) { vec2 o = vec2(float(i), float(j)), k = bi + o; float u = h2(k), l = length(o + vec2(u, h2(k.yx + 7.)) * .8 + .1 - bf); if (l < d1) { d2 = d1; d1 = l; id = u; } else d2 = min(d2, l); }
      float seam = smoothstep(.2, .0, d2 - d1), dry = smoothstep(${(GREY - 0.12).toFixed(3)}, ${(GREY + 0.2).toFixed(3)}, D), pink = smoothstep(.42, .6, D) * (1. - dry), thread = n2(vec2(p.x * 170. + y * 9., y * 2.6 + p.x * 11.) + seed) * .7 + n2(vec2(p.x * 390., y * 6.) + seed) * .3;
      c = flesh(D) * (.9 + .11 * id + .13 * strand) * (1. - seam * mix(.05, .2, dry)) * mix(1., .5 + .95 * thread, dry) * (1. - dry * .5 * smoothstep(.34, .2, thread)); c = mix(c, mix(${lin(0xf3d9c6)}, ${lin(0xd9a86c)}, smoothstep(.5, 1., D)), max(vein * .6 * (1. - .6 * dry), smoothstep(.0, .004, width - rim) * .85));
      c = mix(c, crust(z + .1), shell);
      // Juice stands on it and shines, a dry one drinks the light.
      float film = n2(vec2(p.x * 31., y * 2.3) + seed + 8.) * .62 + n2(vec2(p.x * 83., y * 5.) + seed + t * .05) * .38; gloss = mix(.36 - .24 * film, .97, dry); gloss = mix(gloss, .6, shell);
      high = (1. - dry) * .0026 * film + dry * (.0011 * (1. - seam) + .0009 * thread) * (1. - shell); dew = smoothstep(.74, .9, n2(vec2(p.x * 128. + vViewPosition.x * 40., y * 11. + vViewPosition.y * 30.) + seed)) * smoothstep(.42, .7, film) * (1. - dry) * (1. - shell);
      diffuseColor.a = -pink * (1. - shell);
    }
  }
  float heat = diffuseColor.a; diffuseColor = vec4(c, 1.);`;
const RELIEF = `
  { vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition), r1 = cross(sy, normal), r2 = cross(normal, sx); float det = dot(sx, r1); vec2 dh = vec2(dFdx(high), dFdy(high)); normal = normalize(abs(det) * normal - sign(det) * (dh.x * r1 + dh.y * r2)); }`;
// Meat lets a little light through. And where it has gone to coal it glows.
const GLOW = `
  { vec3 eye = normalize(vViewPosition), m1 = normalize(normalize(vec3(-.5, .74, .42)) + eye), m2 = normalize(normalize(vec3(.35, -.8, .5)) + eye); float wet = pow(max(0., 1. - gloss), 2.), hard1 = mix(120., 20., gloss);
    totalEmissiveRadiance += diffuseColor.rgb * .05 + max(0., -heat) * vec3(.09, .012, .012) + max(0., heat) * vec3(1.6, .32, .03) + (vec3(1., .84, .62) * pow(max(0., dot(normal, m1)), hard1) + vec3(1., .5, .22) * .22 * pow(max(0., dot(normal, m2)), hard1)) * wet * shine + vec3(1., .8, .6) * dew * shine * .3; }`;
// The paints are kept: another one would have to be mixed anew every time he comes.
const POTS = [];
function pot() {
  const old = POTS.find((m) => !m.userData.used);
  if (old) { old.userData.used = true; return old; }
  const uni = { done: { value: new T.Vector2() }, calm: { value: new T.Vector2(1, 1) }, soot0: { value: new T.Vector4() }, soot1: { value: new T.Vector4() }, bars: { value: new T.Vector4() }, seed: { value: 0 }, t: { value: 0 }, fry: { value: 0 }, lean: { value: 0 }, glowing: { value: 1 }, shine: { value: 0.9 }, shrink: { value: 0 } }, m = new T.MeshStandardMaterial();
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, uni, { tilesMap: U.tilesMap });
    // It draws together and its edge curls up.
    sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nattribute vec3 rest; attribute vec4 lie; uniform float shrink; varying vec3 vR; varying vec4 vL;").replace("#include <begin_vertex>", `#include <begin_vertex>
      vR = rest; vL = lie; if (lie.z < 1.5) { vec2 e = rest.xz / vec2(${LONG.toFixed(3)}, ${BACK.toFixed(3)}); float r = dot(e, e); transformed.xz *= 1. - .075 * shrink; transformed.y += shrink * (.0035 * r * r + .004 * rest.y); }`);
    sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\n" + HEAD).replace("#include <map_fragment>", MEAT).replace("#include <roughnessmap_fragment>", "float roughnessFactor = gloss;").replace("#include <normal_fragment_begin>", "#include <normal_fragment_begin>" + RELIEF).replace("#include <emissivemap_fragment>", GLOW);
  };
  m.customProgramCacheKey = () => "steak";
  m.userData = { used: true, uni };
  POTS.push(m);
  return m;
}
export function mix(seed = Math.random()) {
  const m = pot(), { uni } = m.userData;
  for (const k of ["done", "soot0", "soot1", "bars"]) uni[k].value.set(0, 0, 0, 0);
  uni.calm.value.set(1, 1); uni.seed.value = seed * 7; uni.fry.value = uni.lean.value = uni.shrink.value = 0; uni.glowing.value = 1;
  return m;
}
export const wipe = (m) => { m.userData.used = false; };

// ---------- its shape ----------
// How wide it is at u, from -1, its left tip, to 1, the right one. s: 1 to the front, -1 to the back.
const wide = (u, s) => { const r = max(0, 1 - abs(u) ** 2.5) ** 0.47; return s > 0 ? FRONT * r * (1 + 0.05 * sin(3.1 * u + 0.7) - 0.05 * u) : BACK * r * (1 + 0.06 * sin(2.3 * u - 1.1) - 0.1 * u); };
// Where the fat is thick: behind and at the left. At the front there is next to none, so that he sees the meat brown.
const thick = (x, z) => { const a = atan2(z / BACK, x / LONG), w = max(0, cos(a + 2.25)); return -0.006 + 0.03 * w ** 0.7 + 0.013 * max(0, cos(a + 0.9)) ** 2; };
const EDGE = Array.from({ length: 121 }, (_, i) => { const u = -cos((P * i) / 120); return [1, -1].map((s) => [u * LONG, s * wide(u, s)]); }).flat(), rimAt = (x, z) => sqrt(EDGE.reduce((a, [ex, ez]) => min(a, (x - ex) ** 2 + (z - ez) ** 2), 9));
// How high its upper and its lower side are at a place. It is no slab: there are hills on it, and its tips are thinner.
const hill = (u, z, w) => (0.0022 * sin(u * 5.1 + z * 31) + 0.0016 * sin(u * 11 - z * 47 + 1)) * (1 - min(1, (z * z) / (w * w + 1e-6)) ** 2), above = (u, z, w) => HIGH * (1 - 0.3 * abs(u) ** 9) + hill(u, z, w), below = (u) => HIGH * 0.1 * abs(u) ** 9;
// A point of its skin: j: how far around it, from the middle of its upper side, 0, over the front edge, the lower side and the back to where it began. rows: so many steps the upper
// side has, the bend at its edge, the flank.
function skinAt(u, j, [top, bend, flank]) {
  const half = (top + bend) * 2 + flank, all = half * 2; j = ((j % all) + all) % all;
  const s = j < half ? 1 : -1, n = s > 0 ? j : all - j, low = n > half / 2, i = low ? half - n : n, w = wide(u, s), r = min(0.015, w * 0.5), y0 = below(u), y1 = HIGH * (1 - 0.3 * abs(u) ** 9);
  let z = w, y = 0;
  if (i <= top) { z = (w - r) * (i / top) ** 0.86; y = 1; } else if (i < top + bend) { const a = ((i - top) / bend) * (P / 2); z = w - r + r * sin(a); y = 1 - ((1 - cos(a)) * r) / HIGH; } else y = 1 - r / HIGH - (1 - (2 * r) / HIGH) * ((i - top - bend) / flank);
  if (low) y = 1 - y;
  const p = V(u * LONG, y0 + (y1 - y0) * y + (i <= top && !low ? hill(u, z, w) : 0), s * (z + 0.0045 * sin(clamp(y) * P) * clamp(w / 0.05)));
  return Object.assign(p, { share: i <= top ? (low ? 0 : 1) : clamp(p.y / HIGH) });
}
// Its whole skin as triangles: every corner is [x, y, z, how high from 0 to 1, and where its surface looks].
function skin(cols, rows) {
  const n = ((rows[0] + rows[1]) * 2 + rows[2]) * 2, us = Array.from({ length: cols + 1 }, (_, i) => -cos((P * i) / cols)), a = V(), b = V(), m = V(), grid = us.map((u, i) => Array.from({ length: n }, (_, j) => {
    const p = skinAt(u, j, rows); m.set(0, 0, 0);
    if (i && i < cols) m.crossVectors(b.copy(skinAt(u, j + 1, rows)).sub(skinAt(u, j - 1, rows)), a.copy(skinAt(us[i + 1], j, rows)).sub(skinAt(us[i - 1], j, rows))).normalize();
    if (!(m.lengthSq() > 0.5)) m.set(sign(u), p.share > 0.85 ? 0.8 : p.share < 0.15 ? -0.8 : 0, 0).normalize();
    return [p.x, p.y, p.z, p.share, m.x, m.y, m.z];
  })), out = [];
  for (let i = 0; i < cols; i++) for (let j = 0; j < n; j++) { const A = grid[i][j], B = grid[i + 1][j], C = grid[i + 1][(j + 1) % n], D = grid[i][(j + 1) % n]; if (i) out.push([A, D, B]); if (i < cols - 1) out.push([B, D, C]); }
  return out;
}
// What of it lies between two cuts.
function between(list, lo, hi) {
  for (const [c, s] of [[lo, 1], [hi, -1]]) {
    if (!Number.isFinite(c)) continue;
    const next = [];
    for (const t of list) {
      const keep = [];
      for (let i = 0; i < 3; i++) { const A = t[i], B = t[(i + 1) % 3], a = (A[2] - c) * s, b = (B[2] - c) * s; if (a >= 0) keep.push(A); if ((a > 0 && b < 0) || (a < 0 && b > 0)) keep.push(A.map((v, k) => v + ((B[k] - v) * a) / (a - b))); }
      for (let i = 2; i < keep.length; i++) next.push([keep[0], keep[i - 1], keep[i]]);
    }
    list = next;
  }
  return list;
}
// The cut itself, at z, seen from the side s.
function face(z, s, cols = 30, high = 8) {
  const w = (u) => wide(u, z > 0 ? 1 : -1), a = abs(z); let end = 1; for (let i = 0; i < 24; i++) { const m = end - 0.5 ** (i + 1); if (w(m) < a && w(-m) < a) end = m; }
  const edge = (e) => { let lo = 0, hi = 1; for (let i = 0; i < 22; i++) { const m = (lo + hi) / 2; if (w(e * m) > a) lo = m; else hi = m; } return e * lo; }, u0 = edge(-1), u1 = edge(1), at = (i, j) => { const u = u0 + ((u1 - u0) * (1 - cos((P * i) / cols))) / 2, y0 = below(u), y1 = above(u, a, w(u)); return [u * LONG, y0 + ((y1 - y0) * j) / high, z, j / high, 0, 0, s]; }, out = [];
  for (let i = 0; i < cols; i++) for (let j = 0; j < high; j++) { const A = at(i, j), B = at(i + 1, j), C = at(i + 1, j + 1), D = at(i, j + 1); out.push(...(s > 0 ? [[A, B, D], [B, C, D]] : [[A, D, B], [B, D, C]])); }
  return out;
}
// Triangles as a drawing, with what the paint wants to know: kind 0 is skin, 1 a cut.
function drawn(...lists) {
  const pos = [], nor = [], rest = [], lie = [], idx = [], had = new Map();
  lists.forEach((list, kind) => { for (const t of list) for (const c of t) {
    const key = kind + ":" + c.map((v) => Math.round(v * 2e4)).join(); let i = had.get(key);
    if (i === undefined) { had.set(key, (i = pos.length / 3)); const [x, y, z, h, a, b, d] = c, l = hypot(a, b, d) || 1; pos.push(x, y, z); nor.push(a / l, b / l, d / l); rest.push(x, h, z); lie.push(rimAt(x, z), thick(x, z), kind, 0); }
    idx.push(i);
  } });
  const g = new T.BufferGeometry();
  for (const [k, list, size] of [["position", pos, 3], ["normal", nor, 3], ["rest", rest, 3], ["lie", lie, 4]]) g.setAttribute(k, new T.Float32BufferAttribute(list, size));
  g.setIndex(idx); g.computeBoundingSphere();
  return g;
}
const solid = (g, mat) => { const m = new T.Mesh(g, mat); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; return m; };
// His steak. It is cut already, before its middle and behind it, but nobody sees that: which of both slices comes off shows only when he cuts it, for by then it may lie on either
// side. g: all of it, its lower side is y = 0.
export function steak(seed) {
  const mat = mix(seed), g = new T.Group(), all = skin(34, [7, 3, 5]), parts = { back: drawn(between(all, -Infinity, -CUT), face(-CUT, 1)), mid: drawn(between(all, -CUT, CUT), [...face(-CUT, -1), ...face(CUT, 1)]), front: drawn(between(all, CUT, Infinity), face(CUT, -1)) }, { uni } = mat.userData;
  for (const k of Object.keys(parts)) g.add((parts[k] = solid(parts[k], mat)));
  return {
    g, ...parts, mat, uni,
    // q: as in sear.js. What has to be seen of it follows from there.
    show(q, t) { uni.done.value.set(...q.a); uni.t.value = t % 64; uni.shrink.value = clamp((q.a[0] + q.a[1]) * 0.55); },
    // It comes apart: the slice before him rolls over its lower edge on to its flank and shows its cut to the sky, the rest lifts its own a little. over: it lies on its other side.
    open(u, over) {
      const s = over ? -1 : 1, y = over ? HIGH : 0, move = (m, a, z, off) => { m.rotation.x = a; m.position.set(0, y - (y * cos(a) - z * sin(a)), z - (y * sin(a) + z * cos(a)) + off); };
      move(over ? parts.back : parts.front, 1.68 * u, s * (over ? BACK : FRONT), s * 0.012 * u);
      for (const m of [parts.mid, over ? parts.front : parts.back]) move(m, -0.13 * u, -s * (over ? FRONT : BACK), 0);
    },
    dispose() { wipe(mat); for (const m of Object.values(parts)) { m.geometry.dispose(); m.removeFromParent(); } },
  };
}
// A whole piece, more coarsely drawn: there are many of them.
export const piece = () => drawn(skin(13, [3, 2, 2]));
export const loaf = (g, mat) => solid(g, mat);
// What runs out of it: flat on the board, as far around as rest.y says.
export function pool(mat, r = 0.24) {
  const g = new T.PlaneGeometry(r * 2, r * 2, 1, 1).rotateX(-P / 2), n = g.attributes.position.count, rest = new Float32Array(n * 3), lie = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) { rest.set([g.attributes.position.getX(i), 0, g.attributes.position.getZ(i)], i * 3); lie[i * 4 + 2] = 2; }
  g.setAttribute("rest", new T.BufferAttribute(rest, 3)); g.setAttribute("lie", new T.BufferAttribute(lie, 4)); g.deleteAttribute("uv");
  const m = new T.Mesh(g, mat); m.receiveShadow = true; m.frustumCulled = false; m.visible = false;
  return { m, set(v) { m.visible = v > 0.005; for (let i = 0; i < n; i++) rest[i * 3 + 1] = v; g.attributes.rest.needsUpdate = true; } };
}
void deep;
