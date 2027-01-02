// What stands in his pot and in his bowl when it is thick, a ragout or a soup: a colour runs through it, see swirl.js, it boils in slow domes, and around whatever swims in it there is a little rim. The paint
// is the same for all of them, only its colours are others, so the phone has to make it ready only once.
import * as T from "three";
import { POT } from "../cookware.js";
import { SPLINE, dye, net } from "../gloss.js";
import { HALF, N, NUM, WALL, at } from "./swirl.js";

const P = Math.PI, { sin, cos, max, min, exp, hypot, floor, sqrt } = Math, clamp = (v, a = 0, b = 1) => max(a, min(b, v)), rnd = (a, b) => a + Math.random() * (b - a);
// As wide as it is in the pot. The net lies over all of it, and the one in the bowl is smaller: so many squares, and how large it is.
export const SEEN = 0.1452, SIZE = (HALF * 2) / 1000, SMALL = { n: 62, size: 0.25 };
const LIES = `uniform sampler2D sheet; uniform vec2 wide2; ${SPLINE} vec4 lies(vec2 p) { return spline(sheet, p / wide2.x + .5, wide2.y); }`;
// sheet: four numbers for every place: how much of the colour has run there, how much soot, how much cream, and how high it stands, in millimetres. c0: what it is at first, c1: with all of its colour in it,
// c2: what swims on it as little eyes of fat. hot: how hard it boils, thick: how thick it is, fat: how many eyes, wide: how wide the vessel is there, fleck: little bits of green and pepper in it. warm: how much light comes out of it,
// gleam: how much more it shines than a stew does, silk: from 0 to 1: how smooth it is.
export const potful = () => dye("potful", {
  transparent: true, uni: { sheet: null, wide2: new T.Vector2(SIZE, N), c0: new T.Color(0xe8842a), c1: new T.Color(0x733a17), c2: new T.Color(0xf2a437), hot: 0, thick: 0, fat: 0.5, wide: SEEN, fleck: 0, warm: 0.1, gleam: 0, silk: 0 },
  vertex: "varying vec2 vG; " + LIES, place: "vG = position.xz; transformed.y += lies(position.xz).a * .001;", head: "uniform float hot, thick, fat, wide, fleck, warm, gleam, silk; uniform vec3 c0, c1, c2; varying vec2 vG; float wet = 1.; " + LIES,
  paint: `
    float e = .0032, R = length(vG) / wide; vec2 bent = vG + .0035 * (1. - .88 * silk) * (texture2D(hills, vG / .17 * 1.7).gr - .5); vec4 A = lies(bent), X = lies(bent + vec2(e, 0.)), Z = lies(bent + vec2(0., e)), G = texture2D(hills, vG / .17 * 1.3 + vec2(.004, .003) * t), H = texture2D(hills, vG / .17 * 3.6 + .3);
    vec2 q = clamp(vec2(A.a - X.a, A.a - Z.a) / (e * 1000.), -1.3, 1.3); float v = clamp(A.r + ((G.r - .5) * .22 + (H.g - .5) * .14) * smoothstep(.02, .3, A.r), 0., 1.35);
    // Where the colour runs its edges are a little warmer than both.
    vec3 c = mix(c0, c1, smoothstep(0., 1.02, v)); c *= 1. + .28 * smoothstep(.06, .3, v) * smoothstep(.75, .35, v); c = mix(c, c1 * .68, smoothstep(1., 1.35, v)); c *= mix(.88 + .24 * mix(G.g, H.r, .5), 1., .6 * silk); c = mix(c, ${"vec3(.011, .007, .005)"}, clamp(A.g, 0., 1.) * .94);
    // At the wall of the vessel it is a little darker. Cream: it lies on top in ribbons.
    c *= mix(.72, 1., smoothstep(1.01, .86, R)); c = mix(c, c * .86, smoothstep(.02, .3, A.b)); c = mix(c, vec3(.83, .77, .66), smoothstep(.22, .58, A.b));
    // Little eyes of fat, more of them where it is thin and at the wall. And green, and pepper.
    vec4 o = beads(vG + vec2(.0016, .0011) * t, .0135, fat * (.35 + .5 * smoothstep(.45, 1., R)) * (1. - .5 * thick), 0.), o2 = beads(vG * 1.07 + .04 - vec2(.001, .0014) * t, .0068, fat * .6, 0.); float fl = max(o.w, o2.w) * (1. - clamp(A.g + A.b, 0., 1.)); vec2 od = o.w > o2.w ? o.xy : o2.xy; float l = length(od);
    c = mix(c, mix(c, c2, .5) * (1. + .5 * smoothstep(.55, .95, l)), fl * .55); vec4 p1 = beads(vG * .97 + .02, .0098, fleck, 0.), p2 = beads(vG * 1.04 + .07, .0061, fleck * .8, 0.); c = mix(c, mix(vec3(.05, .13, .018), vec3(.012, .01, .008), step(.5, fract(floor(vG.x / .0098) * .37 + floor(vG.y / .0098) * .61))), p1.w * step(length(p1.xy * vec2(1., 1.7)), .8)); c = mix(c, vec3(.014, .011, .009), p2.w * step(length(p2.xy), .5));
    // It boils: small ones while it is thin, and the thicker it gets the fewer and the larger.
    vec4 b = beads(vG + .013, mix(.02, .03, thick), hot * mix(.8, .5, thick) * smoothstep(1., .5, R), mix(2.6, 1.3, thick)), b2 = beads(vG + .05, .0105, hot * mix(.9, .45, thick) * smoothstep(1.05, .6, R), 3.); vec2 dome = b.xy * b.w * smoothstep(0., .9, length(b.xy)) * .8 + b2.xy * b2.w * .6; c = mix(c, c * 1.3 + c2 * .03, max(b.w, b2.w) * .5);
    vec2 s = ripple(vG) * mix(.03, .007, thick) + ((texture2D(slopes, vG / .17 * 1.6 + vec2(.003, .002) * t).rg - .5) * mix(.05, .13, thick) + (texture2D(slopes, vG / .17 * .55).rg - .5) * .2 * thick) * (1. - .82 * silk); q *= 1. - .45 * silk; lie = vec3(-q.x + s.x - dome.x - od.x * fl * .25, 0., -q.y + s.y - dome.y - od.y * fl * .25);
    wet = mix(1., .7, clamp(A.b, 0., 1.)); gloss = mix(.1, .24, thick); diffuseColor = vec4(c, smoothstep(1., .994, R));`,
  light: "vec3 m = mirror(normal, eye, mix(.14, .2, thick)) * sheen(normal, eye, mix(.045, .024, thick) + gleam) * wet; m = min(m, vec3(mix(.9, .22, silk))); totalEmissiveRadiance += m * mix(vec3(1.), c1 * 3. + .5, .6) + diffuseColor.rgb * warm;",
});
export const disc = (r, rings, n) => { const pos = [], nor = [], idx = []; for (let i = 0; i <= rings; i++) for (let j = 0; j <= n; j++) { const a = (j / n) * 2 * P, q = (i / rings) * r; pos.push(sin(a) * q, 0, cos(a) * q); nor.push(0, 1, 0); } for (let i = 0; i < rings; i++) for (let j = 0; j < n; j++) { const a = i * (n + 1) + j, b = a + n + 1; if (i) idx.push(a, b, a + 1); idx.push(a + 1, b, b + 1); } const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(pos, 3)); g.setAttribute("normal", new T.Float32BufferAttribute(nor, 3)); g.setIndex(idx); return g; };

// ---------- in the pot ----------
// deep: how high it stands. boil(hard, thick, dt): new domes come up, lay(q): q: { color(n), soot(n), cream(n), swims, spoon, wakes, thick }, blub(x, z, size): one that somebody sees and hears.
export function brew(mat, { deep = POT.deep } = {}) {
  const map = net(N), m = new T.Mesh(disc(SEEN, 30, 72), mat), H = new Float32Array(N * N), domes = Array.from({ length: 9 }, () => ({ t: 9, s: 1, x: 0, z: 0, r: 0 })), rings = []; let next = 0;
  mat.userData.uni.sheet.value = map.tex; m.renderOrder = 2; m.frustumCulled = false; m.receiveShadow = true; m.position.y = deep;
  const around = (x, z, far, fn) => { for (let j = max(0, floor((z - far + HALF) / 5)); j <= min(N - 1, floor((z + far + HALF) / 5)); j++) for (let i = max(0, floor((x - far + HALF) / 5)); i <= min(N - 1, floor((x + far + HALF) / 5)); i++) fn(j * N + i, at(i) - x, at(j) - z); };
  const dome = (x, z, r, s) => { const d = domes.find((v) => v.t >= v.s); if (d) Object.assign(d, { t: 0, s, x, z, r }); return d; };
  return {
    m, map, deep, dome,
    // Something has fallen in: a ring runs away from there.
    ring(x, z, high = 4) { rings.push({ x, z, t: 0, high }); if (rings.length > 6) rings.shift(); },
    boil(hard, thick, dt, heard) { for (const d of domes) d.t += dt; for (const r of rings) r.t += dt; while (rings.length && rings[0].t > 0.9) rings.shift(); if ((next -= dt * (0.25 + 1.6 * hard)) < 0) { next = rnd(0.06, 0.2) * (1 + 1.6 * thick); const a = rnd(0, 7), r = sqrt(Math.random()) * 105, size = rnd(0.6, 1); if (dome(cos(a) * r, sin(a) * r, (9 + 11 * thick) * size, (0.28 + 0.5 * thick) * rnd(0.8, 1.2))) heard?.(size, cos(a) * r, sin(a) * r); } },
    lay({ color, soot, cream, swims = [], spoon, wakes = [], thick = 0, swell = 0 }) {
      H.fill(0);
      for (const d of domes) { const u = d.t / d.s; if (u >= 1) continue; const grow = u < 0.78 ? (u / 0.78) ** 0.7 : 0, h = u < 0.78 ? d.r * 0.42 * grow : -d.r * 0.2 * (1 - (u - 0.78) / 0.22), r = d.r * (0.55 + 0.45 * grow); around(d.x, d.z, d.r * 2.2, (n, x, z) => { H[n] += h * exp(-(((x * x + z * z) / (r * r)) ** 1.5)); }); }
      for (const c of swims) if (!c.low) around(c.x, c.z, c.r + 16, (n, x, z) => { const d = hypot(x, z) - c.r * 0.86; H[n] += (d < 0 ? 1.6 : 1.6 * exp(-((d / 6) ** 2))) * (c.up ?? 1); });
      for (const r of rings) { const far = r.t * 260, k = r.high * exp(-r.t * 4.5); around(r.x, r.z, far + 30, (n, x, z) => { const d = hypot(x, z); H[n] += k * (exp(-(((d - far) / 11) ** 2)) - 0.9 * exp(-(d * d) / 900) * exp(-r.t * 9)); }); }
      // The spoon pushes a wave before it, and leaves a furrow that closes the slower the thicker it is.
      if (spoon) around(spoon.x, spoon.z, 58, (n, x, z) => { const d2 = x * x + z * z, v = hypot(spoon.vx, spoon.vz) + 1, front = (x * spoon.vx + z * spoon.vz) / v; H[n] += (3.4 * clamp(front / 30, -1, 1) * clamp(v / 420) - 2.6 * thick) * exp(-d2 / 760); }); for (const w of wakes) { const v = clamp((Math.abs(w.vx) + Math.abs(w.vz)) / 260); around(w.x, w.z, 40, (n, x, z) => { H[n] -= 2.2 * v * thick * exp(-(x * x + z * z) / 420); }); }
      for (let i = 0; i < NUM.length; i++) { const n = NUM[i]; map.put(n, color ? color(n) : 0, soot ? soot(n) : 0, cream ? cream(n) : 0, swell + H[n]); }
      // Outside of the wall it goes on as it is at the wall: the picture is soft there.
      for (const [n, from] of EDGE) map.put(n, color ? color(from) : 0, soot ? soot(from) : 0, cream ? cream(from) : 0, swell + H[from]);
      map.done();
    },
    dispose() { map.tex.dispose(); },
  };
}
// Every square just outside of the wall, and the one inside it takes after.
const EDGE = (() => { const list = []; for (let n = 0; n < N * N; n++) { const x = at(n % N), z = at(floor(n / N)), r = hypot(x, z); if (r < WALL || r > WALL + 16) continue; const k = (WALL - 5) / r, i = clamp(floor((x * k + HALF) / 5), 0, N - 1), j = clamp(floor((z * k + HALF) / 5), 0, N - 1); list.push([n, j * N + i]); } return list; })();

// ---------- in the bowl ----------
// The same in small, and quite still: color, cream, high: functions of a place, in millimetres from its middle, swims: as above.
export function ladleful(mat, wide) {
  const { n, size } = SMALL, map = net(n), cell = (size * 1000) / n, half = (size * 1000) / 2, m = new T.Mesh(disc(wide, 16, 56), mat), { uni } = mat.userData; uni.sheet.value = map.tex; uni.wide2.value.set(size, n); uni.wide.value = wide * 1.003; m.renderOrder = 3; m.receiveShadow = true;
  return { m, map, lay({ color, soot, cream, swims = [], high = () => 0 }) { for (let j = 0, i2 = 0; j < n; j++) for (let i = 0; i < n; i++, i2++) { const x = (i + 0.5) * cell - half, z = (j + 0.5) * cell - half; let h = 0.8 * sin(x * 0.07 + 1) * sin(z * 0.06 - 0.5) + high(x, z); for (const c of swims) { const d = hypot(x - c.x, z - c.z) - c.r * 0.86; h += d < 0 ? 1.8 : 1.8 * exp(-((d / 6.5) ** 2)); } const w = cream?.(x, z) ?? 0; map.put(i2, color?.(x, z) ?? 1, soot?.(x, z) ?? 0, w, h + 1.1 * w); } map.done(); }, dispose() { map.tex.dispose(); } };
}
