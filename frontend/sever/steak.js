// A thick piece of meat and all that fire does to it. It has an inside: every corner knows how deep it lies, and what is painted there follows from how
// brown both of its sides are. So the brown climbs up its flank while it lies on the iron, juice stands on its raw side when it is time, the iron leaves its stripes, and when he
// cuts it in two the cut shows what he has made of it. What happens with it: roasting.js, how brown it is: sear.js.
import * as T from "three";
import { CLIMB, GREY, RARE } from "./sear.js";

const P = Math.PI, { sin, cos, max, min, abs, atan2, hypot, sqrt, sign, floor } = Math, clamp = (v, a = 0, b = 1) => max(a, min(b, v)), V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
// Half as long as it is, as wide to the front and to the back, and how thick. CUT: so far from its middle he cuts a slice off, along it.
export const LONG = 0.168, FRONT = 0.112, BACK = 0.124, HIGH = 0.062, CUT = 0.062;
// So far is it from one rod of the iron to the next: that far apart are the stripes.
export const PITCH = 0.044;

// ---------- its grain ----------
// Three pictures that repeat themselves, made once and kept: hills, grain, fibres and cells, how steep the first and the third of them are, and the veins of fat: how near to the middle
// of one it is, a half at its edge. A phone reads them faster than it could work them out, and from far away they stay smooth.
const SIDE = 256, TILE = 0.17, WEB = 512;
let grain = null;
export function grains() {
  if (grain) return grain;
  let a = 77031; const die = () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const N = SIDE, soft = (v) => v * v * (3 - 2 * v), mod = (v, n) => ((v % n) + n) % n;
  // Noise with so many hills across and down, and the sum of several of them, each finer and weaker.
  const lattice = (w, h) => { const g = Float32Array.from({ length: w * h }, die); return (x, y) => { const u = x * w, v = y * h, i = floor(u), j = floor(v), f = soft(u - i), q = soft(v - j), r = mod(j, h) * w, s = mod(j + 1, h) * w, m = mod(i, w), n = mod(i + 1, w); return (g[r + m] * (1 - f) + g[r + n] * f) * (1 - q) + (g[s + m] * (1 - f) + g[s + n] * f) * q; }; };
  const sum = (...list) => { const fs = list.map(([w, h, k]) => [lattice(w, h), k]), all = list.reduce((t, q) => t + q[2], 0); return (x, y) => { let t = 0; for (const [f, k] of fs) t += f(x, y) * k; return t / all; }; };
  const hills = sum([5, 5, 1], [10, 10, 0.5], [20, 20, 0.25]), fine = sum([26, 26, 1], [52, 52, 0.6], [104, 104, 0.35]), strands = sum([30, 4, 1], [62, 8, 0.7], [118, 15, 0.4]), sway = lattice(4, 4);
  // Cells: how far it is to the border of the next one.
  const M = 9, seeds = Array.from({ length: M * M }, () => [die(), die()]), cells = (x, y) => { const u = x * M, v = y * M, i = floor(u), j = floor(v); let d1 = 9, d2 = 9; for (let b = -1; b < 2; b++) for (let c = -1; c < 2; c++) { const q = seeds[mod(j + b, M) * M + mod(i + c, M)], e = i + c + 0.12 + 0.76 * q[0] - u, h = j + b + 0.12 + 0.76 * q[1] - v, d = sqrt(e * e + h * h); if (d < d1) { d2 = d1; d1 = d; } else if (d < d2) d2 = d; } return min(1, (d2 - d1) * 1.25); };
  const one = new Uint8Array(N * N * 4), two = new Uint8Array(N * N * 4), crust = new Float32Array(N * N), thread = new Float32Array(N * N), byte = (v) => max(0, min(255, Math.round(v * 255))), steep = (v) => byte(0.5 + 0.5 * clamp(v, -1, 1)), wide = (v, k) => clamp(0.5 + (v - 0.5) * k);
  for (let y = 0, i = 0; y < N; y++) for (let x = 0; x < N; x++, i++) {
    const u = x / N, v = y / N, w = sway(u, v) * 0.05, h = wide(hills(u, v), 1.7), f = wide(fine(u, v), 1.6), s = wide(strands(u + w, v), 1.7), c = cells(u + (h - 0.5) * 0.07, v + (sway(v, u) - 0.5) * 0.07);
    one.set([byte(h), byte(f), byte(s), byte(c)], i * 4); crust[i] = h * 0.9 + f * 0.62 + 0.5 * min(1, c * 3); thread[i] = s;
  }
  for (let y = 0, i = 0; y < N; y++) for (let x = 0; x < N; x++, i++) { const at = (g, c, r) => g[mod(y + r, N) * N + mod(x + c, N)]; two.set([steep((at(crust, 1, 0) - at(crust, -1, 0)) * 2.4), steep((at(crust, 0, 1) - at(crust, 0, -1)) * 2.4), steep((at(thread, 1, 0) - at(thread, -1, 0)) * 2), steep((at(thread, 0, 1) - at(thread, 0, -1)) * 2)], i * 4); }
  // The marbling runs with the meat as if it were combed: lines of fat that end in a point, here thick and there thin, a few of them fork, and many fine ones lie between them. All told in
  // shares of the picture.
  const web = new Uint8Array(WEB * WEB), STEP = 0.0022, flow = lattice(3, 3), dot = (x, y, r) => { const R = r * 2 * WEB, a = x * WEB, b = y * WEB; for (let j = floor(b - R); j <= b + R; j++) for (let i = floor(a - R); i <= a + R; i++) { const c = i + 0.5 - a, d = j + 0.5 - b, v = byte(1 - sqrt(c * c + d * d) / R), at = mod(j, WEB) * WEB + mod(i, WEB); if (v > web[at]) web[at] = v; } };
  function vein(x, y, long, r, aside = 0, forks = 0) {
    const n = Math.ceil(long / STEP), p = die() * 7;
    for (let i = 0; i < n; i++) {
      const u = i / n, w = 2.1 * (flow(x, y) - 0.5) + aside * (1 - u * 0.8) + 0.26 * sin(i * 0.045 + p); x += cos(w) * STEP; y += sin(w) * STEP;
      dot(x, y, max(0.0012, r * sin(P * clamp(u * 0.96 + 0.03)) ** 0.75 * (0.45 + 1.1 * clamp(hills(x * 2, y * 2)))));
      if (forks && i === floor((n * (1 + 2 * (forks % 3))) / 7)) { vein(x, y, long * (0.34 + 0.2 * die()), r * 0.72, (die() < 0.5 ? -1 : 1) * (0.45 + 0.35 * die())); forks--; }
    }
  }
  const even = (i, n) => [(i + 0.5 * die()) / n, (i * 0.618 + 0.3 * die()) % 1];
  for (let i = 0; i < 6; i++) vein(...even(i, 6), 0.46 + 0.2 * die(), 0.0066, 0, 3);
  for (let i = 0; i < 26; i++) vein(...even(i, 26), 0.15 + 0.16 * die(), 0.0044, (die() - 0.5) * 0.5, i % 3 ? 0 : 1);
  for (let i = 0; i < 110; i++) vein(...even(i, 110), 0.035 + 0.06 * die(), 0.003, (die() - 0.5) * 0.7);
  grain = [[one, N, T.RGBAFormat], [two, N, T.RGBAFormat], [web, WEB, T.RedFormat]].map(([d, n, kind]) => Object.assign(new T.DataTexture(d, n, n, kind), { wrapS: T.RepeatWrapping, wrapT: T.RepeatWrapping, magFilter: T.LinearFilter, minFilter: T.LinearMipmapLinearFilter, generateMipmaps: true, anisotropy: 4, needsUpdate: true }));
  return grain;
}

// ---------- the paint ----------
const lin = (hex) => { const c = new T.Color(hex); return "vec3(" + [c.r, c.g, c.b].map((v) => v.toFixed(4)).join(", ") + ")"; }, num = (v) => v.toFixed(4);
// A row of colours, each from its place on: [[0, 0x...], [0.3, 0x...], ...].
const ramp = (name, list) => "vec3 " + name + "(float v) { vec3 c = " + lin(list[0][1]) + "; " + list.slice(1).map(([at, hex], i) => "c = mix(c, " + lin(hex) + ", smoothstep(" + list[i][0].toFixed(3) + ", " + at.toFixed(3) + ", v));").join(" ") + " return c; }";
// done: how brown it is, x: the side y = 0, y: the side y = 1. low: which of them lies on the iron, 0 or 1. soot: where the flame has licked it, [x, z, how far, how much], for each side. bars: how the stripes lie on
// each side, [angle, where they begin] twice. calm: how clean they are. t: the seconds that go by, fry: how much fat boils on it, glowing: how much its coal glows, open: how much juice
// stands on the cut.
const HEAD = `uniform sampler2D hills, slopes, veins; uniform mat3 normalMatrix; uniform vec2 done, calm; uniform vec4 soot0, soot1, bars; uniform float seed, t, fry, glowing, shine, open, low; varying vec3 vR, vO; varying vec4 vL; float gloss = .5, heat = 0., rosy = 0., dew = 0.; vec3 lie = vec3(0.), sheen = vec3(1., .84, .62);
  float h1(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
  vec2 h2(vec2 p) { return vec2(h1(p), h1(p + 17.3)); }
  float deep(float v) { return exp(-pow(max(0., v) / .5, 1.35)); }
  // at: from here on it counts: the higher the thinner they are.
  float vein(vec2 p, float at) { float v = texture2D(veins, p).r, e = clamp(fwidth(v) * .8, .05, .3); return smoothstep(at - e, at + e, v); }
  // Beads of juice or fat, one in every cell of so many metres: how near its middle it is in xy, 1 at the top and 0 at the edge in z, and how much of it there is in w. full: how many
  // of them there are and how large, from 0 to 1, live: they swell and burst.
  vec4 beads(vec2 p, float cell, float full, float live) {
    vec2 g = p / cell, i = floor(g); vec4 o = vec4(0.); vec2 k = h2(i + 3.1), r = h2(i + 9.7); float born = k.x * .8, grown = smoothstep(born, born + .32, full), age = mix(1., fract(t * (.55 + .8 * r.y) + r.x), live); grown *= mix(1., smoothstep(0., .55, age) * step(age, .93), live);
    float R = mix(.19, .38, r.x * r.x) * grown; vec2 d = g - i - mix(vec2(R + .06), vec2(.94 - R), k), px = fwidth(g); float l = length(d) / max(R, .001), w = min(.9, max(px.x, px.y) / max(R, .001));
    o.w = smoothstep(1. + w * .5, 1. - w, l) * step(.02, grown) * smoothstep(.62, .36, w); o.xy = d / max(R, .001); o.z = sqrt(max(0., 1. - l * l)); return o;
  }
  ${ramp("crust", [[0.1, 0xa8695f], [0.34, 0xae7858], [0.58, 0xb97e44], [0.84, 0xad6a30], [1.1, 0x8c4d1f], [1.36, 0x522711], [1.64, 0x29140c], [1.95, 0x120d0c]])}
  ${ramp("tallow", [[0.1, 0xefdccb], [0.34, 0xefd3a8], [0.62, 0xe2ad5e], [0.95, 0xc07a30], [1.28, 0x8a481a], [1.6, 0x3a1c10], [1.9, 0x140d0c]])}
  ${ramp("flesh", [[RARE * 0.5, 0x6a121e], [RARE, 0x8c1a26], [0.68, 0xb22c34], [0.8, 0xc4484a], [0.91, 0xc26a5a], [GREY - 0.02, 0xa46e58], [1.14, 0x80553f], [1.3, 0x65432f], [1.7, 0x3e291e]])}`;
const MEAT = `
  vec3 p = vR, c, N = normalize(vO); float y = vR.y, rim = vL.x, width = vL.y; bool cut = vL.z > .5 && vL.z < 1.5, pool = vL.z > 1.5;
  // Its flank is upright: there the grain is told by how far around and how high.
  float face = cut || pool ? 1. : smoothstep(.42, .78, abs(N.y)), up = y > .5 ? 1. : 0., own = mix(done.x, done.y, up), far = mix(done.y, done.x, up);
  vec2 s = cut ? vec2(p.x, (y - .5) * ${num(HIGH)}) : p.xz, e = vec2(vL.w, (y - .5) * ${num(HIGH)}), q = (s + seed) / ${num(TILE)}, f = (e + seed) / ${num(TILE)};
  vec4 A = mix(texture2D(hills, f), texture2D(hills, q), face), B = mix(texture2D(hills, f * 2.9 + .37), texture2D(hills, q * 2.9 + .37), face);
  float soft = A.r, fine = A.g, tiny = B.g;
  if (pool) {
    // What has run out of it on to the board.
    float wave = texture2D(hills, q * .3 + .2).r - .5, glint = smoothstep(.55, .75, texture2D(hills, q * vec2(.35, 1.1) + .1).r), r = length(p.xz * vec2(1., 2.)) + wave * .05; if (r > y) discard;
    float rim2 = smoothstep(y, y - .02, r); c = mix(${lin(0xa8692f)}, ${lin(0x7c4a20)}, smoothstep(.0, .8, rim2) * (.7 + .5 * soft)); gloss = .07; lie = vec3(p.x, 0., p.z * 2.) / max(r, .01) * (1. - rim2) * -.75 + vec3(wave, 0., soft - .5) * .1; dew = .05 * glint * rim2;
  } else if (!cut) {
    // ---------- its skin: meat, and the fat in it ----------
    // Veins of fat, one broad seam, and the rim.
    vec2 m = q * .62 + (texture2D(hills, q * .45).r - .5) * vec2(.16, -.12), m2 = f * .62 + vec2(.5, .1) + (A.r - .5) * .06; vec4 C = mix(texture2D(hills, m2), texture2D(hills, m), face), D = mix(texture2D(hills, m2 * 1.9 + .2), texture2D(hills, m * 1.9 + .2), face);
    float lines = mix(vein(f * vec2(.47, .62) + .31, .58), vein(q * .47, .5), face);
    float bend = p.z + .034 - .05 * sin(p.x * 15. + 1.9) - (soft - .5) * .012, seam = smoothstep(.0052, .0022, abs(bend) + .004 * smoothstep(.06, .12, p.x) + .002) * step(p.z, .05), rind = mix(smoothstep(.0085, .0115, width + (soft - .5) * .007 + (B.r - .5) * .003), smoothstep(width * 1.08 + .0008, width * .8 - .0004, rim + (soft - .5) * min(.008, width) + (fine - .5) * .002), face);
    // A round bone goes through it from side to side.
    float bone = length((p.xz - vec2(-.094, -.072)) * vec2(1., 1.14)) + (soft - .5) * .002, hard = smoothstep(.0185, .0168, bone) * face, fat = max(max(rind, max(lines * .92, seam)), smoothstep(.0265, .0225, bone));
    vec2 w = q * mat2(.88, .47, -.47, .88); w = w * vec2(1., .9) + .05 * soft; float strand = mix(texture2D(hills, f.yx * vec2(1., .8) + .03 * soft).b, texture2D(hills, w).b, face);
    // ---------- how brown it is here ----------
    // On its flank the brown climbs up from the iron: dark below, golden, and at its front as pale as cooked meat. Where that stands he reads how far it is.
    vec2 h = vec2(y, 1. - y), R = mix(${num(CLIMB.top[0])} * pow(done, vec2(${num(CLIMB.top[1])})), ${num(CLIMB.low[0])} * pow(done, vec2(${num(CLIMB.low[1])})), vec2(1. - low, low)) * smoothstep(.0, .1, done), a = R - h - (soft - .5) * .13 - (B.r - .5) * .06, b = smoothstep(-.04, .05, a) * mix(vec2(.22), done * 1.06, smoothstep(.0, .3, a / max(R, .02)));
    float flank = max(b.x, b.y), v = mix(flank, own, face), edge = smoothstep(.016, .0, rim) * face;
    v += edge * .16 * smoothstep(.2, .8, own) + ((soft - .5) * .34 + (fine - .5) * .2 + (tiny - .5) * .16) * smoothstep(.12, .6, v) * mix(.7, 1., face);
    // The flame has licked it: soot, thickest where it stood.
    vec4 k = up > .5 ? soot1 : soot0; v += k.w * smoothstep(k.z, k.z * .2, length(p.xz - k.xy) + (fine - .5) * .04) * mix(.6, 1., face);
    // The stripes of the iron, sharp if it lay still: it is sunk in there.
    float an = up > .5 ? bars.z : bars.x, off = up > .5 ? bars.w : bars.y, still = up > .5 ? calm.y : calm.x, g = (p.x * cos(an) + p.z * sin(an) + off) / ${PITCH.toFixed(4)}, x = fract(g) - .5 + (tiny - .5) * .07 + (soft - .5) * .06, line = smoothstep(mix(.34, .225, still), mix(.02, .1, still), abs(x)) * face, bar = line * smoothstep(.3, .8, own) * mix(.3, 1., still) * (.72 + .5 * soft) * smoothstep(.0, .02, rim + .006);
    v += bar * (.5 - .3 * smoothstep(1.2, 1.7, v));
    float cooked = smoothstep(.06, .26, v), burnt = smoothstep(1.62, 1.95, v);
    // ---------- its colour ----------
    vec3 raw = mix(${lin(0x76151c)}, ${lin(0xb8393a)}, saturate(strand * .9 + (soft - .5) * .5)); raw = mix(raw, ${lin(0xf2dccb)}, fat * .95);
    // The heat comes through from below: what is still raw gets paler, first at its edge.
    float warmth = smoothstep(.35, 1.15, far) * face, pale = warmth * (.3 + .7 * smoothstep(.034, .004, rim + (soft - .5) * .02)); raw = mix(raw, mix(raw * vec3(.94, .8, .76), ${lin(0xb98474)}, .62) , pale * (1. - .6 * fat));
    vec3 meat = crust(v) * (.76 + .5 * strand * (1. - .6 * line)) * (.9 + .2 * tiny), gold = tallow(v * 1.02) * (.9 + .2 * fine); c = mix(raw, mix(meat, gold, fat * .9), cooked);
    // Where the heat has just come to on its flank there is a pale line, like the edge of a tide.
    vec2 tide = smoothstep(-.07, .0, a) * smoothstep(.13, .03, a) * smoothstep(.1, .3, done); c = mix(c, ${lin(0xd8a892)}, max(tide.x, tide.y) * .55 * (1. - face) * (1. - smoothstep(1.2, 1.7, v)));
    c = mix(c, tallow(v * .82 + .05) * mix(.42, 1.04, smoothstep(.0015, .0125, bone)) * vec3(1., .95, .88), hard * .95);
    // ---------- how it shines, and its hills ----------
    vec4 S0 = mix(texture2D(slopes, f), texture2D(slopes, q), face) - .5; vec2 S1 = S0.rg * .55 + (mix(texture2D(slopes, f * 2.9 + .37).rg, texture2D(slopes, q * 2.9 + .37).rg, face) - .5) * .8;
    vec3 along = normalize(vec3(N.z, .0001, -N.x)); vec2 S = S0.ba * .16 * (1. - cooked) + S1 * cooked * mix(.62, .3, line) * mix(.5, 1., face) * (1. + .5 * burnt); lie = mix(along * S.x + vec3(0., S.y, 0.), vec3(S.x, 0., S.y), face);
    lie += vec3(cos(an), 0., sin(an)) * sign(x) * -.34 * smoothstep(.05, .2, abs(x)) * smoothstep(.34, .22, abs(x)) * bar;
    float oil = smoothstep(.3, .75, v) * (1. - smoothstep(1.35, 1.75, v)), wet = (1. - cooked) * (.55 + .45 * smoothstep(.2, 1., far)); gloss = mix(.72, .3 + .16 * strand, wet); gloss = mix(gloss, mix(.6, .34, smoothstep(.42, .68, soft * .6 + tiny * .4)), oil); gloss = mix(gloss, .96, burnt);
    // Hot fat shines like honey, not like tin.
    sheen = mix(sheen, vec3(.72, .44, .2), cooked);
    // Juice stands on the raw side when the other one is nearly right, and on the brown one fat boils in small bubbles.
    vec4 o = beads(p.xz + seed, .027, smoothstep(.62, 1.14, far) * (1. - cooked) * face * (1. - hard), 0.), o2 = beads(p.xz + seed + .01, .0165, .8 * fry * smoothstep(.45, .9, own) * (1. - burnt) * face * (.35 + .65 * max(edge, 1. - line)), 1.);
    if (o.w > 0.) { float u = dot(o.xy, vec2(.5, .8)); c = mix(c, c * (.5 + .62 * smoothstep(-.9, .9, u)) + ${lin(0xc8604a)} * .22 * smoothstep(.1, .95, u), o.w * .9); lie = mix(lie, -vec3(o.x, 0., o.y) * .95, o.w); gloss = mix(gloss, .07, o.w); dew = o.w * smoothstep(.36, .2, length(o.xy - vec2(-.34, -.42))); }
    if (o2.w > 0.) { c = mix(c, c * 1.16 + ${lin(0xd89048)} * .08, o2.w); lie = mix(lie, -vec3(o2.x, 0., o2.y) * .9, o2.w); gloss = mix(gloss, .1, o2.w); dew = max(dew, .55 * o2.w * smoothstep(.4, .2, length(o2.xy - vec2(-.3, -.4)))); }
    // Where it has gone to coal there are cracks in it with a little ash between them, and deep in them it still glows.
    float crack = smoothstep(.16, .02, mix(C.a, D.a, .35)); c = mix(c, mix(${lin(0x17110f)}, ${lin(0x4a4442)}, smoothstep(.5, .95, soft * .5 + tiny * .5) * .55) * (1. - .7 * crack), burnt);
    heat = crack * smoothstep(1.3, 1.6, own + k.w) * smoothstep(1.62, 2.1, v) * (.55 + .45 * sin(t * 2.3 + soft * 26.)) * smoothstep(.34, .7, A.r + .25 * (1. - face)) * glowing;
    // Its lower edge bends away from him into the glow.
    c *= 1. - .22 * (1. - face) * cooked * (1. - burnt);
  } else {
    // ---------- its inside ----------
    vec2 w = q * mat2(.84, -.54, .54, .84); float strand = texture2D(hills, w * vec2(1.25, 1.)).b, thread = texture2D(hills, w * vec2(3.1, 2.2) + .4).b, near = min(y, 1. - y) * ${num(HIGH)}, skin = vL.w, z = mix(mix(done.x, done.y, up), max(.3, .8 * max(done.x * smoothstep(.62, .3, y), done.y * smoothstep(.38, .7, y))), smoothstep(-.006, .006, near - rim));
    float v = done.x * deep(y) + done.y * deep(1. - y) + (soft - .5) * .15 + (strand - .5) * .05, dry = smoothstep(${num(GREY - 0.08)}, ${num(GREY + 0.16)}, v), pink = smoothstep(.36, .62, v) * (1. - dry);
    float cell = texture2D(hills, w * vec2(.8, .42) + .31).a, lines = vein(q * mat2(.96, -.28, .28, .96) * .5 + vec2(.13, .47), .6) * .5, rind = smoothstep(width * 1.05, width * .8 - .0004, rim + (soft - .5) * min(.008, width));
    c = flesh(v) * (.86 + .26 * strand) * (.94 + .12 * thread) * (1. - .2 * smoothstep(.16, .0, cell) * (1. - lines)); c = mix(c, mix(${lin(0xf0d6c4)}, ${lin(0xdcae76)}, smoothstep(.55, 1.05, v)), max(lines * .72 * (1. - .5 * dry), rind * .92));
    // A dry one is all threads, and they come apart.
    c = mix(c, c * mix(.72, 1.1, smoothstep(.2, .7, strand * .5 + thread * .5)), dry * (1. - rind)); float split = smoothstep(.12, .0, cell + (thread - .5) * .1) * dry; c *= 1. - .55 * split;
    // Around it lies what he has roasted: first grey, then brown, and the crust.
    float shell = smoothstep(.007, .0034, skin + (fine - .5) * .002), under = smoothstep(.0165, .005, skin) * smoothstep(.5, .9, z) * (1. - rind); c = mix(c, c * vec3(.86, .72, .6), under * .8); c = mix(c, crust(z + .36) * (.8 + .4 * tiny), shell * smoothstep(.15, .5, z));
    vec2 S = texture2D(slopes, w * vec2(1.25, 1.)).ba - .5, S3 = texture2D(slopes, q * .9).rg - .5; float film = smoothstep(.38, .66, texture2D(hills, q * .9 + vec2(.0, t * .006)).r) * (1. - dry) * (1. - shell);
    lie = vec3(S.x * .84 + S.y * .54, 0., 0.) * mix(.12, .5, dry) + vec3(S3.x, S3.y, 0.) * mix(.3, .12, dry); gloss = mix(mix(.4, .13, film), .95, dry); gloss = mix(gloss, .7, shell);
    // Juice wells up out of it and stands there in drops.
    vec4 o = beads(vec2(p.x + seed + y * .006, (y - .5) * ${num(HIGH)} + .3 + .008 * sin(p.x * 60.)), .0165, .42 * open * smoothstep(.4, .62, v) * (1. - dry) * (1. - shell) * (1. - rind), 0.);
    if (o.w > 0.) { float u = dot(o.xy, vec2(.4, -.85)); c = mix(c, c * (.62 + .5 * smoothstep(-.9, .9, u)) + ${lin(0xd06450)} * .16 * smoothstep(.2, .95, u), o.w * .8); lie = mix(lie, -vec3(o.xy, 0.) * .9, o.w); gloss = mix(gloss, .07, o.w); dew = o.w * smoothstep(.34, .2, length(o.xy - vec2(-.3, .42))); }
    dew = max(dew, open * film * pink * (1. - .6 * lines) * smoothstep(.5, .8, texture2D(hills, q * vec2(.8, 1.9) + .3 + vec2(vViewPosition.x * .4, 0.)).r) * (.025 + .05 * strand));
    rosy = pink * (1. - shell) * (1. - rind);
  }
  diffuseColor = vec4(c, 1.);`;
// The hills of it: how steep they are is told beside its own axes.
const RELIEF = `
  normal = normalize(normalMatrix * normalize(normalize(vO) - lie));`;
// Meat lets a little light through, and what is wet on it shines. And where it has gone to coal it glows.
const GLOW = `
  { vec3 eye = normalize(vViewPosition), m1 = normalize(normalize(vec3(-.5, .74, .42)) + eye), m2 = normalize(normalize(vec3(.35, -.8, .5)) + eye); float wet = pow(max(0., 1. - gloss), 2.), hard1 = mix(150., 16., gloss);
    totalEmissiveRadiance += diffuseColor.rgb * .045 + rosy * vec3(.075, .009, .008) + heat * vec3(2.3, .5, .05) + (sheen * pow(max(0., dot(normal, m1)), hard1) + vec3(1., .5, .22) * .22 * pow(max(0., dot(normal, m2)), hard1)) * wet * shine + vec3(1., .88, .74) * dew * shine * .75; }`;
// The paints are kept: another one would have to be mixed anew every time he comes.
const POTS = [];
function pot() {
  const old = POTS.find((m) => !m.userData.used);
  if (old) { old.userData.used = true; return old; }
  const [one, two, web] = grains(), uni = { hills: { value: one }, slopes: { value: two }, veins: { value: web }, done: { value: new T.Vector2() }, calm: { value: new T.Vector2(1, 1) }, soot0: { value: new T.Vector4() }, soot1: { value: new T.Vector4() }, bars: { value: new T.Vector4() }, seed: { value: 0 }, t: { value: 0 }, fry: { value: 0 }, glowing: { value: 1 }, shine: { value: 0.9 }, open: { value: 0 }, low: { value: 0 }, shrink: { value: 0 } }, m = new T.MeshStandardMaterial();
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, uni);
    // Raw it hangs over the rods a little. It draws together, gets thicker in its middle, and its edge curls up.
    sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nattribute vec3 rest; attribute vec4 lie; uniform float shrink; varying vec3 vR, vO; varying vec4 vL;").replace("#include <begin_vertex>", `#include <begin_vertex>
      vR = rest; vL = lie; vO = normal; if (lie.z < 1.5) { vec2 e = rest.xz / vec2(${LONG.toFixed(3)}, ${BACK.toFixed(3)}); float r = min(1.2, dot(e, e)); transformed.xz *= 1. - .085 * shrink; transformed.y += shrink * (.0055 * r * r + .006 * rest.y * (1. - r * .6)) - (1. - shrink) * .003 * r * rest.y; }`);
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
  uni.calm.value.set(1, 1); uni.seed.value = seed * 7; uni.fry.value = uni.open.value = uni.low.value = uni.shrink.value = 0; uni.glowing.value = 1;
  return m;
}
export const wipe = (m) => { m.userData.used = false; };

// ---------- its shape ----------
// How wide it is at u, from -1, its left tip, to 1, the right one. s: 1 to the front, -1 to the back: there is a dent in it, as if it had grown that way.
const wide = (u, s) => { const r = max(0, 1 - abs(u) ** 2.45) ** 0.48; return s > 0 ? FRONT * r * (1 + 0.05 * sin(3.1 * u + 0.7) - 0.09 * u) : BACK * r * (1 + 0.05 * sin(2.3 * u - 1.1) - 0.15 * u - 0.1 * Math.exp(-(((u - 0.46) / 0.17) ** 2))); };
// Where the fat is thick: at its left end. Everywhere else there is only a thin line of it around, so that he sees the meat brown from both sides.
const thick = (x, z) => { const a = atan2(z / BACK, x / LONG), w = clamp((cos(a + P * 1.04) - 0.7) / 0.3); return 0.0026 + 0.0235 * w * w * (3 - 2 * w) + 0.006 * max(0, cos(a + 0.95)) ** 10; };
const EDGE = Array.from({ length: 121 }, (_, i) => { const u = -cos((P * i) / 120); return [1, -1].map((s) => [u * LONG, s * wide(u, s)]); }).flat(), rimAt = (x, z) => sqrt(EDGE.reduce((a, [ex, ez]) => min(a, (x - ex) ** 2 + (z - ez) ** 2), 9));
// So far it is around its edge from the left tip, along the front, and the other way round along the back.
const WAY = [1, -1].map((s) => { let sum = 0, old = null; return Array.from({ length: 121 }, (_, i) => { const u = -cos((P * i) / 120), q = [u * LONG, wide(u, s)]; if (old) sum += hypot(q[0] - old[0], q[1] - old[1]); old = q; return sum * s; }); }), wayAt = (u, s) => { const list = WAY[s > 0 ? 0 : 1], f = (Math.acos(clamp(-u, -1, 1)) / P) * 120, i = min(119, floor(f)); return list[i] + (list[i + 1] - list[i]) * (f - i); };
// How much higher its upper side is at a place, and how high its lower one. It is no slab: there are hills on it, and its tips are thinner.
const hill = (u, z, w) => (0.003 * sin(u * 4.1 + z * 27) + 0.0018 * sin(u * 9 - z * 41 + 1)) * (1 - min(1, (z * z) / (w * w + 1e-6)) ** 2), below = (u) => HIGH * 0.1 * abs(u) ** 7;
// A point of its skin: j: how far around it, from the middle of its upper side, 0, over the front edge, the lower side and the back to where it began. rows: so many steps the upper
// side has, the bend at its edge, the flank.
function skinAt(u, j, [top, bend, flank]) {
  const half = (top + bend) * 2 + flank, all = half * 2; j = ((j % all) + all) % all;
  const s = j < half ? 1 : -1, n = s > 0 ? j : all - j, low = n > half / 2, i = low ? half - n : n, w = wide(u, s), r = min(0.019 + 0.003 * sin(u * 5 + s), w * 0.5), y0 = below(u), y1 = HIGH * (1 - 0.3 * abs(u) ** 7);
  let z = w, y = 0;
  if (i <= top) { z = (w - r) * (i / top) ** 0.86; y = 1; } else if (i < top + bend) { const a = ((i - top) / bend) * (P / 2); z = w - r + r * sin(a); y = 1 - ((1 - cos(a)) * r) / HIGH; } else y = 1 - r / HIGH - (1 - (2 * r) / HIGH) * ((i - top - bend) / flank);
  if (low) y = 1 - y;
  // Its flank bulges, here more and there less.
  const p = V(u * LONG, y0 + (y1 - y0) * y + (i <= top && !low ? hill(u, z, w) : 0), s * (z + (0.0042 + 0.0022 * sin(u * 8 + s * 2)) * sin(clamp(y) * P) * clamp(w / 0.05)));
  return Object.assign(p, { share: i <= top ? (low ? 0 : 1) : clamp(p.y / HIGH) });
}
// Its whole skin as triangles: every corner is [x, y, z, how high from 0 to 1, where its surface looks, and how far around].
function skin(cols, rows) {
  const n = ((rows[0] + rows[1]) * 2 + rows[2]) * 2, us = Array.from({ length: cols + 1 }, (_, i) => -cos((P * i) / cols)), a = V(), b = V(), m = V(), ways = us.map((u) => [wayAt(u, 1), wayAt(u, -1)]), grid = us.map((u, i) => Array.from({ length: n }, (_, j) => {
    const p = skinAt(u, j, rows); m.set(0, 0, 0);
    if (i && i < cols) m.crossVectors(b.copy(skinAt(u, j + 1, rows)).sub(skinAt(u, j - 1, rows)), a.copy(skinAt(us[i + 1], j, rows)).sub(skinAt(us[i - 1], j, rows))).normalize();
    if (!(m.lengthSq() > 0.5)) m.set(sign(u), p.share > 0.85 ? 0.8 : p.share < 0.15 ? -0.8 : 0, 0).normalize();
    return [p.x, p.y, p.z, p.share, m.x, m.y, m.z];
  })), out = [], half = n / 2, apart = (a, b) => hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) > 1e-6;
  for (let i = 0; i < cols; i++) for (let j = 0; j < n; j++) { const s = j < half ? 0 : 1, at = (c, r) => [...grid[c][r % n], ways[c][s]], A = at(i, j), B = at(i + 1, j), C = at(i + 1, j + 1), D = at(i, j + 1); if (apart(A, D)) out.push([A, D, B]); if (apart(B, C)) out.push([B, D, C]); }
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
// The cut itself, at z, seen from the side s: it goes as far as the skin does there, so it is as round at both ends as the piece is. list: its whole skin. The last number of every corner
// tells how deep it lies under the skin.
function face(list, z, s) {
  const seen = new Map();
  for (const t of list) for (let i = 0; i < 3; i++) { const A = t[i], B = t[(i + 1) % 3], a = A[2] - z, b = B[2] - z; if (a > 0 === b > 0) continue; const [x, y, , h] = A.map((v, k) => v + ((B[k] - v) * a) / (a - b)), key = Math.round(x * 360) + ":" + Math.round(y * 360); if (!seen.has(key)) seen.set(key, [x, y, h]); }
  const all = [...seen.values()], span = (k) => [min(...all.map((q) => q[k])), max(...all.map((q) => q[k]))], [x0, x1] = span(0), [y0, y1] = span(1), mx = (x0 + x1) / 2, my = (y0 + y1) / 2, r = (y1 - y0) / 2, turn = (q) => atan2((q[1] - my) / r, (q[0] - mx) / (x1 - mx)), edge = all.sort((a, b) => turn(a) - turn(b)), n = edge.length;
  const far = (x, y) => { let d = 9; for (let i = 0; i < n; i++) { const a = edge[i], b = edge[i + 1 < n ? i + 1 : 0], u = b[0] - a[0], v = b[1] - a[1], e = x - a[0], f = y - a[1], w = clamp((e * u + f * v) / (u * u + v * v || 1)), g = e - u * w, h = f - v * w; d = min(d, g * g + h * h); } return sqrt(d); };
  // From its edge inwards, ring by ring, to a line in its middle.
  const rings = [0, 0.08, 0.2, 0.5, 1].map((t) => edge.map(([x, y, h]) => { const a = x + (clamp(x, x0 + r, x1 - r) - x) * t, b = y + (my - y) * t; return [a, b, z, h + (0.5 - h) * t, 0, 0, s, t ? far(a, b) : 0]; })), out = [], same = (a, b) => hypot(a[0] - b[0], a[1] - b[1]) < 1e-6, add = (...t) => { if (!same(t[0], t[1]) && !same(t[1], t[2]) && !same(t[0], t[2])) out.push(s > 0 ? t : [t[0], t[2], t[1]]); };
  for (let k = 0; k + 1 < rings.length; k++) for (let i = 0; i < n; i++) { const j = (i + 1) % n, A = rings[k][i], B = rings[k][j], C = rings[k + 1][j], D = rings[k + 1][i]; add(A, B, C); add(A, C, D); }
  return out;
}
// Triangles as a drawing, with what the paint wants to know: kind 0 is skin, 1 a cut. outside: so many corners of it belong to the skin: nobody sees a cut before it is made.
function drawn(...lists) {
  const pos = [], nor = [], rest = [], lie = [], idx = [], had = new Map(); let outside = 0;
  lists.forEach((list, kind) => { for (const t of list) for (const c of t) {
    const key = kind + ":" + c.map((v) => Math.round(v * 2e4)).join(); let i = had.get(key);
    if (i === undefined) { had.set(key, (i = pos.length / 3)); const [x, y, z, h, a, b, d, way] = c, l = hypot(a, b, d) || 1; pos.push(x, y, z); nor.push(a / l, b / l, d / l); rest.push(x, h, z); lie.push(rimAt(x, z), thick(x, z), kind, way); }
    idx.push(i);
  } if (!kind) outside = idx.length; });
  const g = new T.BufferGeometry();
  for (const [k, list, size] of [["position", pos, 3], ["normal", nor, 3], ["rest", rest, 3], ["lie", lie, 4]]) g.setAttribute(k, new T.Float32BufferAttribute(list, size));
  g.setIndex(idx); g.computeBoundingSphere(); g.userData.outside = outside;
  return g;
}
const solid = (g, mat) => { const m = new T.Mesh(g, mat); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; return m; };
// His steak. It is cut already, before its middle and behind it, but nobody sees that: which of both slices comes off shows only when he cuts it, for by then it may lie on either
// side. g: all of it, its lower side is y = 0.
export function steak(seed) {
  const mat = mix(seed), g = new T.Group(), all = skin(40, [8, 4, 5]), parts = { back: drawn(between(all, -Infinity, -CUT), face(all, -CUT, 1)), mid: drawn(between(all, -CUT, CUT), [...face(all, -CUT, -1), ...face(all, CUT, 1)]), front: drawn(between(all, CUT, Infinity), face(all, CUT, -1)) }, { uni } = mat.userData;
  for (const k of Object.keys(parts)) { const d = parts[k]; d.setDrawRange(0, d.userData.outside); g.add((parts[k] = solid(d, mat))); }
  return {
    g, ...parts, mat, uni,
    // q: as in sear.js. What has to be seen of it follows from there.
    show(q, t) { uni.done.value.set(...q.a); uni.t.value = t % 64; uni.shrink.value = clamp((q.a[0] + q.a[1]) * 0.55); },
    // It comes apart. slit: so far the slice before him has moved away from the rest. u: then it rolls over its lower edge on to its flank and shows its cut to the sky, and the rest
    // lifts its own a little. over: it lies on its other side.
    open(u, over, slit = 0) {
      for (const m of [parts.back, parts.mid, parts.front]) m.geometry.setDrawRange(0, Infinity);
      const s = over ? -1 : 1, y = over ? HIGH : 0, move = (m, a, z, off) => { m.rotation.x = a; m.position.set(0, y - (y * cos(a) - z * sin(a)), z - (y * sin(a) + z * cos(a)) + off); };
      move(over ? parts.back : parts.front, 1.86 * u, s * (over ? BACK : FRONT), s * (slit + 0.004 * u));
      for (const m of [parts.mid, over ? parts.front : parts.back]) move(m, -0.13 * u, -s * (over ? FRONT : BACK), -s * slit * 0.25);
    },
    dispose() { wipe(mat); for (const m of [parts.back, parts.mid, parts.front]) { m.geometry.dispose(); m.removeFromParent(); } },
  };
}
// A whole piece, more coarsely drawn: there are many of them.
export const piece = () => drawn(skin(13, [3, 2, 2]));
export const loaf = (g, mat) => solid(g, mat);
// What runs out of it: flat on the board, as far around as rest.y says.
export function pool(mat, r = 0.3) {
  const g = new T.PlaneGeometry(r * 2, r * 2, 1, 1).rotateX(-P / 2), n = g.attributes.position.count, rest = new Float32Array(n * 3), lie = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) { rest.set([g.attributes.position.getX(i), 0, g.attributes.position.getZ(i)], i * 3); lie[i * 4 + 2] = 2; }
  g.setAttribute("rest", new T.BufferAttribute(rest, 3)); g.setAttribute("lie", new T.BufferAttribute(lie, 4)); g.deleteAttribute("uv");
  const m = new T.Mesh(g, mat); m.receiveShadow = true; m.frustumCulled = false; m.visible = false;
  return { m, set(v) { m.visible = v > 0.005; for (let i = 0; i < n; i++) rest[i * 3 + 1] = v; g.attributes.rest.needsUpdate = true; } };
}
