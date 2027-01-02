// Eggs with potatoes: how they look and what his hands do with them. The rules: omelet.js, his kitchen: ../kitchen.js.
import * as T from "three";
import { PAN } from "../cookware.js";
import { SPLINE, back, dye, lin, net, ramp } from "../gloss.js";
import { EU } from "../layers.js";
import { CELL, FLOOR, HALF, N, THICK, YOLK } from "./omelet.js";

const P = Math.PI, { sin, cos, max, min, hypot, exp } = Math, clamp = (v, a = 0, b = 1) => max(a, min(b, v)), M = 0.001, SIZE = HALF * 2 * M;

// ---------- paints ----------
// The white: a net of squares, see omelet.js: how much lies there, how much of it still runs, how brown it is at its edge, and how high its surface is. Where it runs one sees the iron through it, as it
// sets it gets white from below, and its edge turns into golden lace.
const NET = `uniform sampler2D sheet; ${SPLINE} vec4 lies(vec2 p) { return spline(sheet, p / ${SIZE.toFixed(5)} + .5, ${N}.); }`;
const white = () => dye("white", {
  transparent: true, depthWrite: false, uni: { sheet: null, fizz: 1 }, vertex: "varying vec2 vG; " + NET, place: "vG = position.xz; transformed.y += lies(position.xz).a * .001;",
  head: "uniform float fizz; varying vec2 vG; float wetness = 0., burnt = 0.; " + NET + ramp("toast", [[0.34, 0xfbeec4], [0.6, 0xe9b452], [0.88, 0xc07c30], [1.2, 0x80481d], [1.6, 0x3a1d0e], [2.2, 0x150c08]]),
  paint: `
    float e = .003; vec4 A = lies(vG), X = lies(vG + vec2(e, 0.)), Z = lies(vG + vec2(0., e)), G = texture2D(hills, vG / .17 + .11), H = texture2D(hills, vG / .17 * 2.9 + .37);
    float h = A.r, runs = max(A.g, 0.), sits = max(0., h - runs), soft = G.r, fine = G.g, tiny = H.g, firm = smoothstep(.2, 1.9, sits + (soft - .5) * .9 * smoothstep(0., .6, sits)), rag = (fine - .5) * .8 + (tiny - .5) * .6, edge = smoothstep(.12, .44, h + rag * firm * .55);
    if (edge < .01) discard;
    // Glass with a touch of green as long as it is raw, milk when it begins to set, and then white.
    float wet = smoothstep(.05, 1.3, runs), body = 1. - exp(-h / 4.5); vec3 raw = mix(${lin(0xb9ae76)}, ${lin(0xd9d2aa)}, body), c = mix(raw, vec3(.95, .915, .85), firm); c *= mix(1., .9, wet * firm);
    // Bubbles that stayed in it, most of them near its edge, where the fat comes through.
    vec2 wob = vG + .002 * (soft - .5); vec4 o = beads(wob, .0155, firm * (.05 + .5 * smoothstep(.1, .5, A.b)), 0.), o2 = beads(wob * 1.02 + .05, .0078, firm * (.05 + .62 * smoothstep(.1, .5, A.b)), 0.); float hole = max(o.w * smoothstep(1., .55, length(o.xy)), o2.w * smoothstep(1., .5, length(o2.xy))), ring = max(o.w * smoothstep(.45, .92, length(o.xy)), o2.w * smoothstep(.4, .92, length(o2.xy)));
    // How brown: the thin edge first, and every bubble has a little rim of its own.
    float v = A.b * (1. + rag * .55) + ring * .28 * smoothstep(.2, .6, A.b) - hole * .1; burnt = smoothstep(1.1, 1.7, v) * firm; c = mix(c, toast(v), smoothstep(.24, .56, v) * firm);
    vec2 s = (texture2D(slopes, vG / .17 * 1.1).rg - .5) * .13 * firm + (texture2D(slopes, vG / .17 * 3.1).rg - .5) * .3 * firm * smoothstep(.3, .8, v), q = clamp(vec2(A.a - X.a, A.a - Z.a) / (e * 1000.), -1.5, 1.5), d = o.xy * o.w * smoothstep(.2, .9, length(o.xy)) * .45 + o2.xy * o2.w * .35;
    lie = vec3(-q.x + s.x - d.x, 0., -q.y + s.y - d.y); gloss = mix(mix(.27, .07, wet), .55, burnt); wetness = mix(.75, 1., wet) * (1. - .7 * burnt); diffuseColor = vec4(c, edge * mix(.2 + .42 * body, 1., firm));`,
  light: `
    vec3 m = mirror(normal, eye, mix(.16, 0., wet)) * sheen(normal, eye, .05) * wetness;
    totalEmissiveRadiance += m + diffuseColor.rgb * .07 * firm * (1. - burnt); diffuseColor.a = max(diffuseColor.a, min(1., (m.r + m.g) * .8) * edge);`,
});
// What is under it: old iron with fat on it, up to the rim, and where something lies in the fat it boils around its edge.
const grease = () => dye("grease", {
  uni: { sheet: null, fizz: 1 }, vertex: "varying vec3 vP;", place: "vP = position;", head: "uniform float fizz; varying vec3 vP; float oily = 0.; " + NET,
  paint: `
    vec2 p = vP.xz; float r = length(p), wall = smoothstep(.138, .15, r); vec4 A = lies(p * (1. - wall)), G = texture2D(hills, p / .17 + .4 + vec2(.004, .003) * sin(t * 1.3)), H = texture2D(hills, p / .17 * 2.3 + .2); float ground = A.a - A.r, rim = (smoothstep(.3, 1.6, ground) * smoothstep(8.4, 4.5, ground) + smoothstep(.004, .1, A.r) * smoothstep(.9, .2, A.r)) * (1. - wall), pool = smoothstep(.2, .6, G.r * .75 + H.g * .25) * (1. - wall * .6);
    vec3 c = mix(${lin(0x0f0c0a)}, ${lin(0x231a14)}, H.r * .7 + H.g * .3); c = mix(c, ${lin(0x3c2410)}, pool * .5 * (1. - wall));
    vec4 o = beads(p, .0066, clamp(rim * fizz * 1.1, 0., 1.), 1.7), o2 = beads(p + .03, .0039, clamp(rim * fizz * 1.15 + .03 * fizz * pool, 0., 1.), 2.3); float k = max(o.w, o2.w); vec2 d = o.w > o2.w ? o.xy : o2.xy; float l = length(d);
    c = mix(c, mix(${lin(0x94621e)}, ${lin(0xf6dc9c)}, smoothstep(.4, .95, l)) * mix(.45, 1., smoothstep(-.8, .8, d.x * .6 - d.y * .5)), k * .85);
    vec2 s = (texture2D(slopes, p / .17 * .6 + vec2(.006, .008) * sin(t * .9)).rg - .5) * .09 + (H.ba - .5) * .05; lie = vec3(s.x, 0., s.y) * (1. - wall) + vec3((texture2D(slopes, vec2(atan(p.x, p.y) * 1.2, r * 9.)).rg - .5) * .1, 0.).xzy * wall - vec3(d.x, 0., d.y) * .8 * k; gloss = mix(mix(.5, .16, pool), .34, wall); oily = max(pool * .9, k); diffuseColor = vec4(c, 1.);`,
  light: "totalEmissiveRadiance += mirror(normal, eye, mix(.55, .08, oily)) * sheen(normal, eye, .045) * mix(.5, 1., oily);",
});
// A slice of potato, fried: pale in its middle, golden around, its edge crisp and brown. vL: its own place, vP: the same in metres, seed: every one is another.
const fried = () => dye("fried", {
  uni: { sheet: null }, vertex: "attribute float seed; varying vec3 vL; varying vec2 vP; varying float vS;", place: "vL = position; vS = seed; vP = position.xz * length(instanceMatrix[0].xyz);",
  head: "varying vec3 vL; varying vec2 vP; varying float vS; " + ramp("crisp", [[0.08, 0xf7e2a0], [0.32, 0xefc568], [0.56, 0xdb9c3e], [0.8, 0xb0672a], [1.06, 0x6d3817], [1.3, 0x38190c]]),
  paint: `
    vec2 p = vP / .17; float r = length(vL.xz), top = smoothstep(.4, .8, normalize(vNormal).y * .0 + vL.y), a = atan(vL.x, vL.z); vec4 G = texture2D(hills, p * 1.15 + vS * 7.3), H = texture2D(hills, p * 3.1 + vS * 3.7);
    // Where it has lain on the iron it is brown: in blotches, and around its edge.
    float blotch = smoothstep(.42, .78, G.r * .8 + H.r * .25), v = .16 + .30 * smoothstep(.5, 1., r + .07 * sin(a * 3. + vS * 20.)) + blotch * .42 + (H.g - .5) * .3 + (fract(vS * 7.7) - .5) * .18;
    v = mix(.5 + (H.g - .5) * .4, v, top) + smoothstep(.88, .985, r) * .34 * top + smoothstep(.72, .9, H.a) * .05;
    vec3 c = crisp(v) * (.92 + .16 * H.b); vec2 s = (texture2D(slopes, p * 1.15 + vS * 7.3).rg - .5) * .42 + (texture2D(slopes, p * 3.1 + vS * 3.7).rg - .5) * .5; lie = vec3(s.x, 0., s.y) * top; gloss = .24 + .3 * smoothstep(.35, .7, H.r); diffuseColor = vec4(c, 1.);`,
  light: "totalEmissiveRadiance += mirror(normal, eye, .22) * sheen(normal, eye, .045) + diffuseColor.rgb * .06;",
});
// A yolk: deep and full, the window of his kitchen stands in it. veil: how much white has drawn over it, done: how long it has been on the fire.
const gold = () => dye("yolk", {
  uni: { veil: 0, done: 0 }, vertex: "varying vec3 vL;", place: "vL = position;", head: "uniform float veil, done; varying vec3 vL;",
  paint: `
    vec4 G = texture2D(hills, vL.xz * .32 + .3); float side = 1. - clamp(dot(normalize(vNormal), normalize(vViewPosition)), 0., 1.);
    vec3 c = mix(${lin(0xffab14)}, ${lin(0xee5f02)}, smoothstep(.2, .95, side)); c = mix(c, ${lin(0xffc02e)}, .4 * smoothstep(.3, 1., vL.y) * (.5 + G.r)); c = mix(c, ${lin(0xffd284)}, done * .55 * (.6 + .5 * G.g)); c = mix(c, vec3(.93, .87, .76), veil * smoothstep(.58, .28, vL.y + (G.r - .5) * .4) * .8);
    gloss = .1 + .3 * done; diffuseColor = vec4(c, 1.);`,
  light: "totalEmissiveRadiance += mirror(normal, eye, .3 * done) * sheen(normal, eye, .07) * 1.2 + diffuseColor.rgb * vec3(.24, .15, .05);",
});

// ---------- shapes ----------
// A slice: its edge is round and a little uneven. One drawing for all of them.
function chips(list, mat) {
  const g = new T.LatheGeometry([[0, 0], [0.94, 0], [0.985, 0.2], [1, 0.5], [0.985, 0.8], [0.93, 0.98], [0.8, 1], [0, 1]].map(([r, y]) => new T.Vector2(r, y)), 26), p = g.attributes.position, seed = new Float32Array(list.length);
  for (let i = 0; i < p.count; i++) { const a = Math.atan2(p.getX(i), p.getZ(i)), k = 1 + 0.03 * sin(a * 2 + 1) + 0.02 * sin(a * 5); p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); }
  g.computeVertexNormals();
  const m = new T.InstancedMesh(g, mat, list.length), X = new T.Matrix4(), V3 = (x, y, z) => new T.Vector3(x, y, z);
  list.forEach(([x, z, r, a], i) => { seed[i] = (i * 0.618 + 0.13) % 1; m.setMatrixAt(i, X.compose(V3(x * M, 0, z * M), EU(0.05 * sin(i * 2.1), a, 0.05 * cos(i * 3.7)), V3(r * M, THICK * M * (0.94 + 0.1 * sin(i * 1.7)), r * M))); });
  g.setAttribute("seed", new T.InstancedBufferAttribute(seed, 1)); m.castShadow = m.receiveShadow = true; m.frustumCulled = false;
  return m;
}
const round = (r, n) => { const g = new T.PlaneGeometry(r * 2, r * 2, n, n).rotateX(-P / 2), p = g.attributes.position, i = g.index.array, keep = []; for (let k = 0; k < i.length; k += 3) if ([0, 1, 2].some((c) => hypot(p.getX(i[k + c]), p.getZ(i[k + c])) < r)) keep.push(i[k], i[k + 1], i[k + 2]); g.setIndex(keep); return g; };

// How many squares it is to its edge: there it browns first, and there he looks.
const NEAR = [1, 1, 0.9, 0.66, 0.4, 0.2, 0.08], far = new Uint8Array(N * N);
function edges({ f, w }) {
  for (let n = 0; n < N * N; n++) far[n] = f[n] + w[n] > 0.3 ? 6 : 0;
  for (let n = N; n < N * N; n++) if (far[n]) far[n] = min(far[n], far[n - 1] + 1, far[n - N] + 1);
  for (let n = N * N - N - 1; n >= 0; n--) if (far[n]) far[n] = min(far[n], far[n + 1] + 1, far[n + N] + 1);
  return far;
}
// All of it, in the pan: y = 0 is the iron inside.
export function breakfast(q) {
  const g = new T.Group(), map = net(N), paints = [white(), grease(), fried(), gold()], [film, fat, chip, yolk] = paints;
  for (const m of [film, fat]) m.userData.uni.sheet.value = map.tex;
  const skin = new T.Mesh(round(HALF * M * 0.995, 84), film), floor = new T.Mesh(new T.LatheGeometry([[0, 0], [0.07, 0], [0.139, 0], [0.1455, 0.0025], [0.151, 0.0085], [0.1655, 0.0345], [0.1695, 0.0403]].map(([r, y]) => new T.Vector2(r, y)), 64), fat), slices = chips(q.slices, chip), ball = new T.SphereGeometry(1, 34, 22), yolks = [0, 1, 2].map(() => { const m = new T.Mesh(ball, yolk); m.castShadow = m.receiveShadow = true; m.visible = false; m.frustumCulled = false; return m; });
  skin.receiveShadow = floor.receiveShadow = true; skin.frustumCulled = false; skin.renderOrder = 2; floor.position.y = 0.0006; slices.position.y = 0.0008; skin.position.y = 0.0008;
  g.add(skin, slices, ...yolks);
  return {
    g, skin, floor, slices, yolks, paints,
    // flat: 0 in the pan, 1 on the plate: there is no wall. u: how hard the fat boils.
    show(t, { flat = 0, fizz = 1 } = {}) {
      for (const m of paints) m.userData.uni.t.value = t % 97;
      film.userData.uni.fizz.value = fat.userData.uni.fizz.value = fizz;
      const { f, w, b } = q, D = edges(q);
      for (let j = 0, n = 0; j < N; j++) for (let i = 0; i < N; i++, n++) {
        const x = (i + 0.5) * CELL - HALF, z = (j + 0.5) * CELL - HALF, r = hypot(x, z), wall = r > FLOOR - 3; let h = f[n] + w[n], more = 0;
        // Around a yolk the white stands thick.
        for (const y of q.yolks) { const d = (x - y.x) ** 2 + (z - y.z) ** 2; if (d < 1600) more = max(more, 4.4 * y.fell * exp(-d / 420)); }
        if (h > 0.2) h += more * min(1, h / 1.5);
        map.put(n, h, w[n] + (h > 0.2 ? more * 0.7 * clamp(w[n] / 1.2) : 0), b[n] * NEAR[D[n]], h + (wall && flat ? q.g[n] * (1 - flat) : q.g[n]));
      }
      map.done();
      q.yolks.forEach((y, i) => { const m = yolks[i], e = y.fell, wob = 0.05 * sin(t * 23 + i * 2) * exp(-(y.age || 0) * 3) + clamp(hypot(y.vx, y.vz) / 400, 0, 0.1); m.visible = true; m.position.set(y.x * M, 0.0075 * e + 0.002 + (1 - e) * 0.03, y.z * M); m.scale.set(YOLK * M * (1 + wob), 0.0162 * (1 - wob) * (1 + 0.3 * (1 - e)), YOLK * M * (1 + wob)); });
    },
    dispose() { for (const m of paints) back(m); map.tex.dispose(); },
  };
}
void [PAN];
