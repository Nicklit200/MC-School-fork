// Eggs with potatoes: how they look and what his hands do with them. The rules: omelet.js, his kitchen: ../kitchen.js.
import * as T from "three";
import { mesh } from "../layers.js";
import { PAN, PLATE, pan as iron, plate } from "../cookware.js";
import { voice } from "../craftsound.js";
import { ease, hard, out, span, wait } from "../deeds.js";
import { SPLINE, back, dye, grease, inside, lin, net, ramp } from "../gloss.js";
import { FIRES, STAND, TOP } from "../hob.js";
import { MAIN, SIDE, over } from "../kitchen.js";
import { EU } from "../layers.js";
import { V } from "../palms.js";
import { more } from "../sound.js";
import { CELL, FLOOR, HALF, KNOCK, N, OPEN, SPOTS, THICK, TILT, WITHIN, YOLK, begin, crack, fry, gone, grip, hold, pulls, worth } from "./omelet.js";

const P = Math.PI, { sin, cos, max, min, abs, hypot, exp, floor, sqrt } = Math, clamp = (v, a = 0, b = 1) => max(a, min(b, v)), M = 0.001, SIZE = HALF * 2 * M, UP = V(0, 1, 0), rnd = (a, b) => a + Math.random() * (b - a);

// ---------- paints ----------
// The white: a net of squares, see omelet.js: how much lies there, how much of it still runs, how brown it is at its edge, and how high its surface is. Where it runs one sees the iron through it, as it
// sets it gets white from below, and its edge turns into golden lace.
const NET = `uniform sampler2D sheet; ${SPLINE} vec4 lies(vec2 p) { return spline(sheet, p / ${SIZE.toFixed(5)} + .5, ${N}.); }`;
const white = () => dye("white", {
  transparent: true, depthWrite: false, uni: { sheet: null, fizz: 1, pepper: 0 }, vertex: "varying vec2 vG; " + NET, place: "vG = position.xz; transformed.y += lies(position.xz).a * .001;",
  head: "uniform float fizz, pepper; varying vec2 vG; float wetness = 0., burnt = 0.; " + NET + ramp("toast", [[0.34, 0xfbeec4], [0.6, 0xe9b452], [0.88, 0xc07c30], [1.2, 0x80481d], [1.6, 0x3a1d0e], [2.2, 0x150c08]]),
  paint: `
    float e = .003; vec4 A = lies(vG), X = lies(vG + vec2(e, 0.)), Z = lies(vG + vec2(0., e)), G = texture2D(hills, vG / .17 + .11), H = texture2D(hills, vG / .17 * 2.9 + .37);
    float h = A.r, runs = max(A.g, 0.), sits = max(0., h - runs), soft = G.r, fine = G.g, tiny = H.g, firm = max(smoothstep(.2, 1.9, sits + (soft - .5) * .9 * smoothstep(0., .6, sits)), smoothstep(.34, .1, runs / (h + .05)) * smoothstep(.08, .3, sits)), rag = (fine - .5) * .8 + (tiny - .5) * .6, edge = smoothstep(mix(.2, .12, firm), mix(.34, .44, firm), h + rag * firm * .55), brim = smoothstep(.2, .5, h) * smoothstep(1.5, .5, h) * (1. - firm);
    if (edge < .01) discard;
    // Glass with a touch of green as long as it is raw, milk when it begins to set, and then white.
    float wet = smoothstep(.05, 1.3, runs), body = 1. - exp(-h / 4.5); vec3 raw = mix(${lin(0xb9ae76)}, ${lin(0xd9d2aa)}, body), c = mix(raw, vec3(1., .962, .89), firm); c *= mix(1., .9, wet * firm);
    // Bubbles that stayed in it, most of them near its edge, where the fat comes through.
    vec2 wob = vG + .002 * (soft - .5); vec4 o = beads(wob, .0155, firm * (.05 + .5 * smoothstep(.1, .5, A.b)), 0.), o2 = beads(wob * 1.02 + .05, .0078, firm * (.05 + .62 * smoothstep(.1, .5, A.b)), 0.); float hole = max(o.w * smoothstep(1., .55, length(o.xy)), o2.w * smoothstep(1., .5, length(o2.xy))), ring = max(o.w * smoothstep(.45, .92, length(o.xy)), o2.w * smoothstep(.4, .92, length(o2.xy)));
    // How brown: the thin edge first, and every bubble has a little rim of its own.
    float v = A.b * (1. + rag * .55) + ring * .28 * smoothstep(.2, .6, A.b) - hole * .1; burnt = smoothstep(1.1, 1.7, v) * firm; c = mix(c, toast(v), smoothstep(.24, .56, v) * firm);
    vec4 o3 = beads(vG + .07, .0085, pepper, 0.); c = mix(c, ${lin(0x2c1d13)}, o3.w * smoothstep(.5, .34, length(o3.xy)) * firm);
    vec2 s = (texture2D(slopes, vG / .17 * .8 + t * .012).rg - .5) * .1 * wet + (texture2D(slopes, vG / .17 * 1.1).rg - .5) * .13 * firm + (texture2D(slopes, vG / .17 * 3.1).rg - .5) * .3 * firm * smoothstep(.3, .8, v), q = clamp(vec2(A.a - X.a, A.a - Z.a) / (e * 1000.), -1.5, 1.5), d = o.xy * o.w * smoothstep(.2, .9, length(o.xy)) * .45 + o2.xy * o2.w * .35;
    lie = vec3(-q.x + s.x - d.x, 0., -q.y + s.y - d.y); gloss = mix(mix(.27, .07, wet), .55, burnt); wetness = mix(.75, 1., wet) * (1. - .7 * burnt); c = mix(c, vec3(.93, .9, .74), brim * .55); diffuseColor = vec4(c, edge * mix(.2 + .42 * body + .34 * brim, 1., firm));`,
  light: `
    vec3 m = mirror(normal, eye, mix(.16, 0., wet)) * sheen(normal, eye, .05) * wetness;
    totalEmissiveRadiance += m + diffuseColor.rgb * .1 * firm * (1. - burnt); diffuseColor.a = max(diffuseColor.a, min(1., (m.r + m.g) * .8) * edge);`,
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
const chip = (n) => {
  const g = new T.LatheGeometry([[0, 0], [0.94, 0], [0.985, 0.2], [1, 0.5], [0.985, 0.8], [0.93, 0.98], [0.8, 1], [0, 1]].map(([r, y]) => new T.Vector2(r, y)), n), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const a = Math.atan2(p.getX(i), p.getZ(i)), k = 1 + 0.03 * sin(a * 2 + 1) + 0.02 * sin(a * 5); p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); }
  g.computeVertexNormals();
  return g;
};
function chips(list, mat) {
  const g = chip(26), seed = new Float32Array(list.length), m = new T.InstancedMesh(g, mat, list.length), X = new T.Matrix4(), V3 = (x, y, z) => new T.Vector3(x, y, z);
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
// Just outside of it: as brown as what lies beside. The skin over the net is smooth, and would be paler at its edge otherwise.
const SIDES = [-1, 1, -N, N, -N - 1, N + 1, 1 - N, N - 1];
function beside(b, f, w, n) { let v = 0; for (const d of SIDES) { const m = n + d; if (f[m] + w[m] > 0.3 && b[m] > v) v = b[m]; } return v; }
// All of it, in the pan: y = 0 is the iron inside.
export function breakfast(q) {
  const g = new T.Group(), map = net(N), paints = [white(), grease("grease", NET), fried(), gold()], [film, fat, , yolk] = paints;
  for (const m of [film, fat]) m.userData.uni.sheet.value = map.tex;
  const skin = new T.Mesh(round(HALF * M * 0.995, 84), film), floor = inside(fat), slices = chips(q.slices, paints[2]), ball = new T.SphereGeometry(1, 34, 22), yolks = [0, 1, 2].map(() => { const m = new T.Mesh(ball, yolk); m.castShadow = m.receiveShadow = true; m.visible = false; m.frustumCulled = false; return m; });
  skin.receiveShadow = true; skin.frustumCulled = false; skin.renderOrder = 2; slices.position.y = 0.0008; skin.position.y = 0.0008;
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
        for (const y of q.yolks) { const d = (x - y.x) ** 2 + (z - y.z) ** 2; if (d < 1600) more = max(more, 3.6 * y.fell * exp(-d / 460)); }
        if (h > 0.2) h += more * min(1, h / 1.5);
        map.put(n, h, w[n] + (h > 0.2 ? more * 0.7 * clamp(w[n] / 1.2) : 0), (h > 0.3 ? b[n] * NEAR[D[n]] : beside(b, f, w, n)), h + (wall && flat ? q.g[n] * (1 - flat) : q.g[n]));
      }
      map.done();
      q.yolks.forEach((y, i) => { const m = yolks[i], e = y.fell, wob = 0.05 * sin(t * 23 + i * 2) * exp(-(y.age || 0) * 3) + clamp(hypot(y.vx, y.vz) / 400, 0, 0.1); m.visible = true; m.position.set(y.x * M, 0.0075 * e + 0.002 + (1 - e) * 0.03, y.z * M); m.scale.set(YOLK * M * (1 + wob), 0.0162 * (1 - wob) * (1 + 0.3 * (1 - e)), YOLK * M * (1 + wob)); });
    },
    dispose() { for (const m of paints) back(m); map.tex.dispose(); },
  };
}
// ---------- what can be heard ----------
more(({ tone, hiss, rnd: r, sfx, echo }) => ({
  // The shell meets the rim: too soft, and it only ticks.
  "egg-tick"(t, v) { tone(r(1480, 1620), t, 0.03, 0.14 * v, "triangle", sfx(), 0.001, 0.8); tone(620, t, 0.03, 0.12 * v, "sine", sfx(), 0.001, 0.7); hiss(t, 0.012, 3200, 0.2 * v); },
  "egg-crack"(t, v) { hiss(t, 0.018, 3400, 0.7 * v, { q: 0.9, wet: 0.1 }); hiss(t + 0.022, 0.03, 2100, 0.5 * v, { q: 0.9 }); tone(840, t, 0.035, 0.24 * v, "triangle", sfx(), 0.001, 0.55); tone(312, t, 0.05, 0.3 * v, "sine", sfx(), 0.001, 0.6); for (let i = 0; i < 5; i++) hiss(t + 0.03 + r(0, 0.07), 0.01, r(2400, 5200), 0.24 * v); },
  // It comes apart: fibres that give way, something wet.
  "egg-open"(t, v) { for (let i = 0; i < 6; i++) hiss(t + i * 0.016 + r(0, 0.01), 0.012, r(2000, 4600), 0.26 * v * (1 - i * 0.1)); hiss(t + 0.02, 0.14, 760, 0.24 * v, { attack: 0.03, bend: 0.6, q: 1.1 }); tone(r(300, 340), t + 0.04, 0.1, 0.09 * v, "sine", sfx(), 0.02, 0.62); },
  "egg-fall"(t, v) { tone(196, t, 0.1, 0.4 * v, "sine", sfx(), 0.003, 0.55); hiss(t, 0.06, 820, 0.4 * v, { type: "lowpass" }); hiss(t + 0.02, 0.95, 4500, 0.48 * v, { attack: 0.016, bend: 0.7, q: 0.45, wet: 0.12 }); hiss(t + 0.03, 0.5, 7600, 0.2 * v, { attack: 0.02, bend: 0.8 }); for (let i = 0; i < 9; i++) hiss(t + 0.05 + r(0, 0.6) ** 1.3, 0.013, r(2700, 6600), 0.2 * v * (1 - i * 0.07)); },
  "egg-shell"(t, v) { for (let i = 0; i < 4; i++) { tone(r(900, 1500), t + i * 0.035 + r(0, 0.02), 0.03, 0.07 * v, "triangle", sfx(), 0.001, 0.8); hiss(t + i * 0.035, 0.014, r(2600, 4200), 0.14 * v); } },
  // All of it has let go of the iron, and glides.
  "egg-slide"(t, v) { hiss(t, 0.16, 2600, 0.15 * v, { attack: 0.04, bend: 1.3, q: 0.8 }); hiss(t, 0.14, 620, 0.16 * v, { attack: 0.04, bend: 0.8, type: "lowpass" }); },
  "egg-off"(t, v) { hiss(t, 0.42, 1900, 0.24 * v, { attack: 0.08, bend: 0.6, q: 0.7 }); hiss(t + 0.3, 0.09, 520, 0.44 * v, { type: "lowpass" }); tone(150, t + 0.32, 0.1, 0.34 * v, "sine", sfx(), 0.003, 0.6); },
}));

// ---------- the shell ----------
// An egg, lying along x, cracked around its middle: two halves, each with an inside. open(u): how far they are apart, from 0 to 1.
const LONG = 0.0305, FAT = 0.0228, belly = (u) => FAT * sqrt(max(0, 1 - u * u)) * (1 - 0.1 * u), jag = (a) => 0.05 * sin(a * 3 + 1) + 0.055 * (abs((a * 1.75) % 2 - 1) * 2 - 1) + 0.03 * sin(a * 11);
const shell = () => dye("shell", {
  side: T.DoubleSide, uni: { sheet: null }, vertex: "varying vec3 vL;", place: "vL = position;", head: "varying vec3 vL;",
  paint: `vec4 G = texture2D(hills, vL.xy * 9. + .2), H = texture2D(hills, vL.yz * 26.); float speck = smoothstep(.74, .8, H.g) * smoothstep(.5, .7, G.r); vec3 c = mix(${lin(0xe6b98a)}, ${lin(0xf2d2ac)}, G.r); c = mix(c, ${lin(0xa86a3e)}, speck * .6); if (!gl_FrontFacing) c = ${lin(0xfff6ea)}; gloss = .42; diffuseColor = vec4(c, 1.);`,
  light: "totalEmissiveRadiance += mirror(normal, eye, .4) * sheen(normal, eye, .04) * .8 + diffuseColor.rgb * .05;",
});
// What is in it: clear and heavy, the yolk in its middle.
const jelly = () => dye("jelly", { transparent: true, depthWrite: false, uni: { sheet: null }, paint: `gloss = .06; diffuseColor = vec4(${lin(0xd9d2a4)}, .3);`, light: "float f = sheen(normal, eye, .06); vec3 m = mirror(normal, eye, 0.) * f; totalEmissiveRadiance += m * 1.3; diffuseColor.a = min(.95, .2 + .55 * pow(1. - max(0., dot(normal, eye)), 2.) + (m.r + m.g) * .8);" });
function egg(mat, clear, yolk) {
  const half = (s) => { const g = new T.BufferGeometry(), A = 30, B = 9, pos = [], idx = []; for (let i = 0; i <= B; i++) for (let j = 0; j <= A; j++) { const a = (j / A) * 2 * P, u0 = jag(j === A ? 0 : a), v = sin((i / B) * P * 0.5), u = u0 + (s - u0) * v, r = belly(u); pos.push(u * LONG, sin(a) * r, cos(a) * r); } for (let i = 0; i < B; i++) for (let j = 0; j < A; j++) { const p = i * (A + 1) + j, q = p + A + 1; idx.push(...(s > 0 ? [p, q, p + 1, p + 1, q, q + 1] : [p, p + 1, q, p + 1, q + 1, q])); } g.setAttribute("position", new T.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); const m = new T.Mesh(g, mat); m.castShadow = m.receiveShadow = true; return m; };
  const g = new T.Group(), left = half(-1), right = half(1), blob = new T.Mesh(new T.SphereGeometry(1, 22, 14), clear), heart = new T.Mesh(blob.geometry, yolk);
  blob.renderOrder = 3; heart.castShadow = true; g.add(left, right, blob, heart); g.visible = false;
  return {
    g, left, right,
    // cracked: a thin line is open already. hang: how far what is in it has come out.
    set({ cracked = 0, open = 0, hang = 0 }) {
      const d = 0.0008 * cracked + 0.034 * open, a = 0.95 * ease(open);
      left.position.set(-d, 0.006 * open, 0); right.position.set(d, 0.006 * open, 0); left.rotation.z = -a; right.rotation.z = a;
      blob.visible = heart.visible = hang < 1; const s = ease(hang); blob.position.set(0, -0.004 - 0.03 * s, 0); blob.scale.set(0.019 - 0.002 * s, 0.018 + 0.012 * s, 0.019 - 0.002 * s); heart.position.set(0, -0.003 - 0.034 * s, 0); heart.scale.setScalar(0.0145);
    },
    empty() { blob.visible = heart.visible = false; },
  };
}
// Green onion, cut into little rings: it falls on top in the end.
const GREEN = 34;
function greens(n, mat) {
  const m = new T.InstancedMesh(new T.TorusGeometry(0.0042, 0.0015, 6, 12).rotateX(P / 2), mat, n), X = new T.Matrix4(), none = new T.Matrix4().makeScale(0, 0, 0), C = new T.Color(); m.frustumCulled = false; m.castShadow = true;
  for (let i = 0; i < n; i++) { m.setMatrixAt(i, none); m.setColorAt(i, C.setHex([0x6fa03c, 0x8cb850, 0x548a30, 0xa8cc70][i % 4])); }
  return { m, put(i, p, q, s) { m.setMatrixAt(i, X.compose(p, q, V(s, s, s))); m.instanceMatrix.needsUpdate = true; } };
}

// ---------- his hands at it ----------
// An egg between the thumb and the tips of his fingers.
const TIPS = { bend: [[0.5, 0.5, 0.3], [0.46, 0.5, 0.3], [0.5, 0.55, 0.32], [0.62, 0.7, 0.4]], fan: 0.1, thumb: [[-0.5, -0.72, -0.48], [-0.12, -0.68, -0.72], [0.06, -0.4, -0.91]] };
export function cook(K, o) {
  const { k, S } = K, q = begin({ soft: o.first, brief: o.brief, dice: o.dice || Math.random }), food = breakfast(q), [, , , yolk] = food.paints, shellPaint = shell(), clear = jelly(), eggs = [0, 1, 2].map(() => egg(shellPaint, clear, yolk)), a0 = FIRES[MAIN];
  // ---------- what stands there ----------
  const YAW = -0.62, pan = new T.Group(), body = iron(), home = K.at(a0, STAND, 0); body.rotation.y = YAW; food.g.position.y = food.floor.position.y = PAN.bed; pan.add(body, food.g, food.floor); pan.position.copy(home); K.put(pan); K.fire(MAIN, 0.85, "pan");
  const dish = plate(), board = new T.Group(); K.cover(SIDE); K.stands(dish, FIRES[SIDE] + 0.03, TOP + 0.008, 0.03);
  // The eggs wait in a bowl on his little table.
  void board;
  for (const e of eggs) K.put(e.g);
  const leafy = new T.MeshStandardMaterial({ roughness: 0.5 }), herb = greens(GREEN, leafy); K.put(herb.m); k.junk.push(leafy);
  const serving = new T.Group(); K.put(serving);
  // The others of his order are like his own one.
  const many = K.crowd([{ geo: round(HALF * M * 0.995, 30), mat: food.paints[0], y: PLATE.deep, order: 2 }, { geo: chip(13), mat: food.paints[2], y: PLATE.deep, each: food.slices }, { geo: new T.SphereGeometry(1, 16, 9), mat: yolk, y: PLATE.deep, each: food.yolks }, { geo: K.solid(plate({ n: 30 })), mat: K.solid(dish, true) }], 0.87);
  k.drops.push(() => { food.dispose(); back(shellPaint); back(clear); herb.m.dispose(); });

  // ---------- what goes on by itself ----------
  const L = { tx: 0, tz: 0, lift: 0, fizz: 0.7, out: 0, flat: 0 }, Q = new T.Quaternion(), ax = V(), at = V(); let puff = 0, hot = 0, on = true;
  // The pan as he holds it: what it leans to goes down, and it comes up from the fire by as much as it needs for that.
  function pose() {
    const l = hypot(L.tx, L.tz), a = 0.36 * l + 0.62 * L.out; ax.set(L.tz + 1e-5, 0, -L.tx).normalize(); Q.setFromAxisAngle(ax, a); pan.quaternion.copy(K.F.q).multiply(Q);
    pan.position.copy(home).addScaledVector(UP, 0.137 * sin(a) * (1 - 0.3 * L.out) + 0.085 * L.out + L.lift).addScaledVector(K.F.h, 0.1 * L.out);
    if (food.g.parent === pan) food.g.position.set(q.slip.x * M, PAN.bed, q.slip.z * M);
  }
  const HAND = V(cos(-YAW) * 0.3, 0.053, sin(-YAW) * 0.3), THUMB = V(-cos(-YAW), -0.14, -sin(-YAW)), holds = (stiff = 34) => { pan.updateMatrixWorld(true); K.grab(k.right, at.copy(HAND).applyMatrix4(pan.matrixWorld), ax.copy(THUMB).transformDirection(pan.matrixWorld), stiff); };
  const over2 = (x, z, y = 0.014) => pan.localToWorld(at.set(x * M, PAN.bed + y, z * M));
  k.alive.push((t, dt) => {
    if (on) { fry(q, dt, [L.tx, L.tz]); pose(); }
    food.show(t, { flat: L.flat, fizz: L.fizz });
    const wet = q.yolks.length ? clamp(q.raw * 1.6) : 0.15, burns = clamp((q.burnt - 0.15) / 0.5); hot += ((on ? 1 : 0.15) - hot) * (1 - exp(-dt * 5)); L.fizz = hot * (0.62 + 0.38 * wet) * (1 - 0.3 * hypot(L.tx, L.tz)) + S.flash * 0.6;
    yolk.userData.uni.done.value = clamp((q.t - 9) / 16); yolk.userData.uni.veil.value = clamp(0.3 + 0.5 * (1 - q.raw));
    if ((puff -= dt) < 0 && hot > 0.1) { puff = 0.1 - 0.03 * wet; const a = rnd(0, 7), r = sqrt(Math.random()) * 110; K.steam.add(over2(cos(a) * r, sin(a) * r, 0.02), rnd(0.09, 0.15), (0.1 + 0.42 * wet + 0.4 * burns) * hot * S.fog, burns * 0.85, rnd(0.8, 1.2)); }
    if (on && Math.random() < dt * (7 + 26 * wet) * hot) { const a = rnd(0, 7), r = rnd(20, 130); K.spit(over2(cos(a) * r, sin(a) * r), 1, 0.5 + 0.4 * wet); }
    voice("fry", hot * (0.34 + 0.34 * wet + 0.5 * S.flash) * (1 - 0.25 * hypot(L.tx, L.tz)), clamp(0.5 - 0.3 * wet + 0.5 * burns), 0);
  });
  pose(); food.show(0); for (const e of eggs) e.set({ cracked: 0, open: 0, hang: 0 });

  // ---------- the eggs ----------
  // He holds them with the tips of his fingers, from the side: so he sees what he does.
  const RIM = V(0.07, PAN.high + FAT - 0.002, 0.16), ABOVE = (i) => V(SPOTS[i][0] * M, 0.118, SPOTS[i][1] * M + 0.006), tip = EU(0.1, 0.3, 0.06);
  const holdsEgg = (h, s, p, stiff) => K.lay(h, V().copy(p).addScaledVector(K.F.u, s * 0.088).addScaledVector(UP, 0.046).addScaledVector(K.F.h, 0.045), V().addScaledVector(K.F.u, -s * 0.84).addScaledVector(UP, -0.4).addScaledVector(K.F.h, -0.36), V().addScaledVector(K.F.u, s * -0.3).addScaledVector(UP, 0.86).addScaledVector(K.F.h, 0.42), TIPS, stiff);
  const side = (h, e, s, stiff) => { const d = s < 0 ? e.left : e.right; e.g.updateMatrixWorld(true); holdsEgg(h, s, at.set(s * 0.016, 0, 0).applyMatrix4(d.matrixWorld), stiff); }, whole = (e, stiff = 34) => { e.g.updateMatrixWorld(true); holdsEgg(k.right, 1, at.setFromMatrixPosition(e.g.matrixWorld).addScaledVector(K.F.u, 0.012), stiff); };
  const local = (v, to = V()) => to.copy(v).applyQuaternion(K.F.q).add(home);
  // It is in the pan: it spreads, hisses, and steam shoots up.
  function lands(i) { crack(q, SPOTS[i]); k.play("egg-fall", i ? 0.8 : 1); k.jolt(0.16, UP); k.buzz(10); S.flash = 1.1; S.gust[MAIN] = max(S.gust[MAIN], 0.35); const p = V().copy(over2(SPOTS[i][0], SPOTS[i][1], 0.012)); K.spit(p, 9, 1); for (let j = 0; j < 5; j++) K.steam.add(V().copy(p).add(V(rnd(-0.04, 0.04), 0, rnd(-0.04, 0.04))), rnd(0.07, 0.12), rnd(0.4, 0.7), 0, rnd(0.9, 1.5), V(rnd(-0.1, 0.1), 0, rnd(-0.1, 0.1))); }
  // The halves go aside with his hands, and out of the picture.
  const drops = (e) => { const p0 = V().copy(e.g.position); let heard = false; return (u, stiff = 50) => { const v = hard(u); e.g.position.copy(p0).addScaledVector(UP, 0.05 * u - 0.09 * v).addScaledVector(K.F.h, 0.2 * v); e.set({ cracked: 1, open: 1 + 2.4 * v, hang: 1 }); if (u < 0.99) { side(k.right, e, 1, stiff); side(k.left, e, -1, stiff); } else e.g.visible = false; if (u > 0.8 && !heard) { heard = true; k.play("egg-shell", 0.3); } }; };
  // His own one: he knocks it on the rim, and pulls it open.
  function* first() {
    const e = eggs[0], { thumb } = k, up = local(V(RIM.x, RIM.y + 0.05, RIM.z)), low = local(RIM), p = V().copy(up); let top = 0, t = 0, u = 0, soft = 0, went = [];
    e.g.visible = true; e.g.quaternion.copy(K.F.q).multiply(tip); K.say("Разбейте яйцо о край");
    for (;;) {
      const dt = yield; t += dt;
      if (thumb.hit || !thumb.down) { top = thumb.y; went = []; }
      if (thumb.down) { top = min(top, thumb.y); went.push([t, thumb.y]); while (went.length > 2 && t - went[0][0] > WITHIN) went.shift(); }
      // It goes down with his thumb, and a little up as well.
      const want = thumb.down ? clamp((thumb.y - top) / KNOCK) : 0; u += clamp(want - u, -dt * 7, dt * 16);
      p.lerpVectors(up, low, u); if (!thumb.down) p.y += 0.004 * sin(t * 2.4); e.g.position.lerp(p, 1 - exp(-dt * 40)); whole(e); e.set({ cracked: soft * 0.5 });
      const [x, y] = k.pixels(e.g.position); k.want = { how: "swipe", kind: "knock", sec: 1.2, path: [[x, clamp(y - 24, 60, k.H - 90)], [x, clamp(y + 40, 90, k.H - 30)]], next: thumb.down ? [thumb.x, thumb.y + 60] : [x, clamp(y - 24, 60, k.H - 90)], quiet: !o.talk };
      if (u < 0.99) continue;
      // How quick he was says whether it breaks. The third time it does in any case.
      const fast = went.length ? (thumb.y - went[0][1]) / max(0.03, t - went[0][0]) : 0;
      if (fast < 95 && soft < 2) { soft++; k.play("egg-tick"); k.jolt(0.1, UP); top = thumb.y; went = []; continue; }
      break;
    }
    k.want = null; e.set({ cracked: 1 }); k.play("egg-crack"); k.jolt(0.3, UP); k.buzz(14); k.halt(0.03); k.chips(low, UP, 3, 0.35);
    yield* opens(e, 0);
  }
  // u: how far his thumb, or both of them, have pulled it apart.
  function* opens(e, i) {
    const { thumb } = k, from = V().copy(e.g.position), to = local(ABOVE(i)), q0 = e.g.quaternion.clone(), q1 = K.F.q.clone(), hand0 = k.fingers?.() || []; let x0 = thumb.x, t = 0, u = 0, want = 0, far = spread(hand0), fell = false, heard = false;
    K.say("Тяните в сторону");
    for (;;) {
      const dt = yield; t += dt;
      if (thumb.hit) { x0 = thumb.x; if (u > 0) x0 -= u * OPEN; }
      const two = k.fingers?.() || [], d = two.length > 1 ? max(0, spread(two) - (far || (far = spread(two)))) : ((far = 0), thumb.down ? abs(thumb.x - x0) : 0);
      want = max(want, clamp(d / OPEN)); u += clamp(want - u, 0, dt * 7); const w = ease(min(1, t / 0.24));
      e.g.position.lerpVectors(from, to, w).addScaledVector(UP, 0.02 * sin(w * P)); e.g.quaternion.slerpQuaternions(q0, q1, w);
      const hang = fell ? 1 : clamp((u - 0.18) / 0.5); e.set({ cracked: 1, open: u * (0.4 + 0.6 * w), hang }); side(k.right, e, 1, 40); side(k.left, e, -1, t < 0.3 ? 16 : 40);
      if (!heard && u > 0.12) { heard = true; k.play("egg-open"); }
      const [x, y] = k.pixels(e.g.position), a = clamp(x - 20, 60, k.W - 60 - OPEN * 1.3); k.want = { how: "swipe", kind: "open", sec: 1.3, path: [[a, y + 20], [a + OPEN * 1.25, y + 20]], next: thumb.down ? [thumb.x + 60, thumb.y] : [a, y + 20], quiet: !o.talk };
      if (!fell && u > 0.66 && w > 0.9) { fell = true; yield* falls(e, i); break; }
    }
    k.want = null;
  }
  // Yolk and white leave the shell, and come down.
  function* falls(e, i) { const end = drops(e); lands(i); yield* over(0.3, (u) => end(u)); k.rest(12); }
  // The two others come by themselves, one after the other, while his first one still runs.
  function* others() {
    const one = (i, from) => { const e = eggs[i], a = local(V(0.2, 0.03, 0.36)), rim = local(V(RIM.x + 0.03 * i, RIM.y, RIM.z - 0.015 * i)), to = local(ABOVE(i)), p = V(); let step = 0, end = null; e.g.quaternion.copy(K.F.q).multiply(tip); return (t) => {
      const u = (t - from) / 0.5; if (u <= 0 || u > 1.5) return; e.g.visible = u < 1.45;
      if (u < 0.3) { p.lerpVectors(a, rim, ease(u / 0.3)); p.y += 0.07 * sin((u / 0.3) * P); e.g.position.copy(p); whole(e, 50); }
      else if (u < 0.9) { if (!step) { step = 1; k.play("egg-crack", 0.8); k.jolt(0.14, UP); } const w = (u - 0.3) / 0.6; e.g.position.lerpVectors(rim, to, ease(w)); e.g.quaternion.slerpQuaternions(tip, EU(0, 0, 0), w).premultiply(K.F.q); e.set({ cracked: 1, open: ease(span(w, 0.3, 1)) * 0.9, hang: span(w, 0.45, 1) * 0.95 }); side(k.right, e, 1, 50); side(k.left, e, -1, 50); }
      else { if (step < 2) { step = 2; lands(i); end = drops(e); } end(min(1, (u - 0.9) / 0.5), 60); }
    }; }, list = [one(1, 0), one(2, 0.42)];
    yield* over(1.0, (_, t) => list.forEach((f) => f(t)));
    for (const e of eggs) e.g.visible = false;
    k.rest(12);
  }

  // ---------- the pan ----------
  function* tilts() {
    const { thumb } = k, h = grip(); let told = false, slid = 0;
    K.say("Наклоняйте, пусть белок растечётся");
    for (;;) {
      const dt = yield, [x, z] = hold(h, thumb).lean, e = 1 - exp(-dt * 11); L.tx += (x - L.tx) * e; L.tz += (z - L.tz) * e; holds();
      if (q.loose) {
        if (!told) { told = true; K.say("Скользит: тяните к себе, на тарелку"); k.play("egg-slide"); }
        // He hears and feels it glide.
        const v = hypot(q.slip.vx, q.slip.vz); slid += v * dt; if (slid > 16) { slid = 0; k.play("egg-slide", 0.7); }
      }
      // What a good hand does now: round and round as long as it runs, and then to himself.
      const c = [k.W * 0.56, k.H * 0.56], w = k.clock() * 4.2; k.want = q.loose && ripe() ? { how: "swipe", kind: "off", sec: 1.4, path: [[c[0], c[1] - 40], [c[0], c[1] + 108]], next: thumb.down ? [thumb.x, thumb.y + 60] : [c[0], c[1] - 40], quiet: !o.talk && q.burnt < 0.1 } : { how: "turn", kind: "tilt", at: c, r: TILT * 0.9, quiet: !o.talk, next: [c[0] + cos(w) * TILT, c[1] + sin(w) * TILT] };
      if (pulls(q, h) || gone(q)) break;
    }
    k.want = null;
  }
  // All of it has set, and its edge is golden.
  const ripe = () => q.raw < 0.03 && q.t - (q.since ??= q.t) > 0.5;

  return {
    view: K.view.egg,
    log: () => ({ raw: +q.raw.toFixed(3), burnt: +q.burnt.toFixed(3) }),
    // For the tests and for whoever builds the next one.
    now: { q, L, food, pan },
    *own() {
      k.stand(K.view.egg.p, K.view.egg.at, 5);
      yield* first();
      yield* others();
      k.stand(K.view.pan.p, K.view.pan.at, 3.5);
      yield* tilts();
      q.on = false;
      return worth(q);
    },
    // Over the rim of the pan on to his plate.
    *plate() {
      const give = { p: K.at(a0 - 0.01, TOP + 0.44, 0.63), at: K.at(a0 + 0.02, TOP + 0.03, 0.2) }, to = K.at(a0 + 0.01, TOP - 0.005, 0.37), from = dish.position.clone(), p = V(), q0 = new T.Quaternion(), q1 = K.F.q.clone(), p0 = V(), t0 = [L.tx, L.tz];
      k.stand(give.p, give.at, 6); k.play("hand-lift", 0.6); S.fog = 0.6; K.fire(MAIN, 0.4); k.line(null);
      // The pan comes up and leans, the plate comes under its edge.
      yield* over(0.34, (u) => { const w = ease(u); L.tx = t0[0] * (1 - w); L.tz = t0[1] + (1 - t0[1]) * w; L.out = w; pose(); dish.position.lerpVectors(from, to, w).addScaledVector(UP, 0.05 * sin(w * P)); holds(40); carry(); });
      on = false; k.play("egg-off"); pan.updateMatrixWorld(true); food.g.getWorldPosition(p0); food.g.getWorldQuaternion(q0); k.scene.attach(food.g);
      const end = V().copy(to).addScaledVector(UP, PLATE.deep + 0.0006), s1 = 0.87;
      yield* over(0.42, (u) => { const w = u * u * (1.6 - 0.6 * u), b = sin(w * P); p.lerpVectors(p0, end, w).addScaledVector(UP, 0.075 * b).addScaledVector(K.F.h, 0.045 * b); food.g.position.copy(p); food.g.quaternion.slerpQuaternions(q0, q1, ease(w)); food.g.scale.setScalar(1 + (s1 - 1) * w); L.flat = w; L.out = 1 + 0.2 * b; pose(); holds(40); carry(); });
      k.jolt(0.15, UP); k.play("cook-clay", 0.5); food.g.position.copy(end); food.g.quaternion.copy(q1); S.flash = 0.4;
      // From now on plate and food are one thing.
      serving.position.copy(to); serving.quaternion.copy(q1); serving.updateMatrixWorld(true); serving.attach(dish); serving.attach(food.g); q.slip.x = q.slip.z = 0;
      yield* over(0.16, (u) => { L.out = 1 - u; L.tz = 1 - u; pose(); holds(30); });
    },
    // On his table a pinch of green falls on it, and pepper.
    *last() {
      const g = food.g, drops2 = Array.from({ length: GREEN }, (_, i) => { let x = 0, z = 0; for (let j = 0; j < 9; j++) { const a = rnd(0, 7), r = sqrt(Math.random()) * 105; x = cos(a) * r; z = sin(a) * r; if (q.yolks.every((y) => hypot(y.x - x, y.z - z) > YOLK * 0.8)) break; } const n = clamp(floor((z + HALF) / CELL), 0, N - 1) * N + clamp(floor((x + HALF) / CELL), 0, N - 1); return { x: x * M, z: z * M, y: max(q.f[n] + q.w[n] + (hypot(x, z) < FLOOR - 5 ? q.g[n] : 0), 1.5) * M + 0.0012, r: EU(rnd(-0.3, 0.3), rnd(0, 6), rnd(-0.3, 0.3)), s: rnd(0.75, 1.25), t: (i / GREEN) * 0.34 + rnd(0, 0.05) }; }), white2 = food.paints[0].userData.uni;
      herb.m.removeFromParent(); g.add(herb.m); k.play("cook-fall", 0.9);
      yield* over(0.62, (_, t) => { white2.pepper.value = 0.5 * clamp((t - 0.1) / 0.4); drops2.forEach((d, i) => { const u = clamp((t - d.t) / 0.2); if (u > 0) herb.put(i, at.set(d.x, d.y + 0.14 * (1 - u * u), d.z), d.r, d.s); }); });
    },
    g: serving, high: 0.05,
    copies: (list) => many.set(list), comes: (list) => many.move(list),
  };
  function carry() { K.holds(k.left, dish.position, PLATE.r, -0.9, 34); }
}
const spread = (list) => (list.length > 1 ? hypot(list[0][0] - list[1][0], list[0][1] - list[1][1]) : 0);
void [out, wait, floor, mesh, V];
