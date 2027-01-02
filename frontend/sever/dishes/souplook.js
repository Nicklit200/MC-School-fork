// The pumpkin soup: how it looks and what his hands do with it. The rules: soup.js and swirl.js, his kitchen: ../kitchen.js.
import * as T from "three";
import { BOARD, BOWL, POT, board, bowl, knife, ladle, pot, spoon as wooden } from "../cookware.js";
import { voice } from "../craftsound.js";
import { ease, span } from "../deeds.js";
import { back, dye, lin } from "../gloss.js";
import { FIRES, STAND, TOP } from "../hob.js";
import { MAIN, SIDE, TABLE, over } from "../kitchen.js";
import { EU, mesh } from "../layers.js";
import { V } from "../palms.js";
import { more } from "../sound.js";
import { block, flock, hull, squashed } from "./larder.js";
import { brew, disc, ladleful, potful } from "./potful.js";
import { BITE, CUBE, begin, crushes, falls, isSoft, left, next, shown, splits, wedge, worth } from "./soup.js";
import { WALL } from "./swirl.js";

const P = Math.PI, { sin, cos, max, min, abs, hypot, exp, sqrt, sign } = Math, clamp = (v, a = 0, b = 1) => max(a, min(b, v)), M = 0.001, UP = V(0, 1, 0), rnd = (a, b) => a + Math.random() * (b - a), ON = BOARD.high;

// ---------- the pumpkin ----------
// BIG: half as wide as it is, FLAT: how much flatter. It has ten ribs, a hollow above and below, and is cut where x is 0. s: which half: 1 to the right.
const BIG = 0.1, FLAT = 0.74, rib = (a) => 1 - 0.1 * (1 - abs(sin(a * 5)) ** 0.5), skin = (th, a, k = 1) => { const ro = sin(th) ** 0.8 * rib(a) * k, y = cos(th); return [cos(a) * ro, (sign(y) * abs(y) ** 0.84 * k - 0.17 * k * exp(-((ro / 0.21) ** 2)) * sign(y)) * FLAT, sin(a) * ro].map((v) => v * BIG); };
function half(s) {
  const pos = [], part = [], idx = [], grid = (n, m, f, flip) => { const from = pos.length / 3; for (let j = 0; j <= m; j++) for (let i = 0; i <= n; i++) { const [p, q] = f(i / n, j / m); pos.push(p[0] * s, p[1], p[2]); part.push(...q); } for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const a = from + j * (n + 1) + i, b = a + n + 1; idx.push(...(flip === s > 0 ? [a, b, a + 1, a + 1, b, b + 1] : [a, a + 1, b, a + 1, b + 1, b])); } };
  // part: [0 the rind, 1 the flesh, 2 the hollow; how far in, or how deep in a groove].
  grid(40, 22, (u, v) => { const a = (u - 0.5) * P, th = 0.001 + v * (P - 0.002); return [skin(th, a), [0, 1 - abs(sin(a * 5)) ** 0.5]]; }, true);
  const ring = (u, k) => { const t = u * 2, th = t < 1 ? t * P : (2 - t) * P, a = t < 1 ? P / 2 : -P / 2, [, y, z] = skin(clamp(th, 0.001, P - 0.001), a, k); return [0, y * (1 - 0.1 * (1 - k)), z]; }, inner = (u) => 0.62 + 0.03 * sin(u * 2 * P * 4 + 1) + 0.02 * sin(u * 2 * P * 7);
  grid(56, 4, (u, v) => { const k = 1 + (inner(u) - 1) * v; return [ring(u, k * 0.998), [1, v]]; }, false);
  grid(56, 8, (u, v) => { const w = v * P * 0.5, [, y, z] = ring(u, inner(u)); return [[BIG * 0.5 * sin(w) * (1 + 0.05 * sin(u * 31)), y * cos(w), z * cos(w)], [2, v]]; }, false);
  const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(pos, 3)); g.setAttribute("part", new T.Float32BufferAttribute(part, 2)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
const gourd = () => dye("gourd", {
  side: T.DoubleSide, uni: { sheet: null }, vertex: "attribute vec2 part; varying vec2 vQ; varying vec3 vL;", place: "vQ = part; vL = position;", head: "varying vec2 vQ; varying vec3 vL; float rind2 = 0.;",
  paint: `
    vec2 g = vec2(atan(vL.z, vL.x) * .11, vL.y); vec4 A = texture2D(hills, g / .17 * 1.6), B = texture2D(hills, g / .17 * 5.); float a = atan(vL.y, vL.z), r = length(vL.yz); vec2 w = vec2(a * .055, r); vec4 F = texture2D(hills, w / .17 * vec2(3.2, .9) + .2), H = texture2D(hills, vL.zy / .17 * 4.4); rind2 = step(vQ.x, .5); float hollow = step(1.5, vQ.x);
    vec3 rind = mix(${lin(0xe5761c)}, ${lin(0xa23c0a)}, smoothstep(.05, .9, vQ.y) * .85); rind = mix(rind, ${lin(0xf2a248)}, .5 * smoothstep(.55, .85, A.r) * (1. - vQ.y)); rind = mix(rind, ${lin(0x7d7c2c)}, .55 * smoothstep(.6, .8, A.g) * smoothstep(-.02, .06, abs(vL.y) - .03)); rind *= .86 + .28 * B.g;
    vec3 flesh = mix(${lin(0xee8212)}, ${lin(0xffb245)}, F.b * .7 + (H.r - .5) * .4); flesh = mix(flesh, ${lin(0xf6dc7c)}, smoothstep(.2, .02, vQ.y) * .75); flesh = mix(flesh, ${lin(0xdb6508)}, smoothstep(.55, 1., vQ.y) * .7);
    float string2 = smoothstep(.35, .75, texture2D(hills, w / .17 * vec2(7., 1.3) + .6).b); vec3 deep2 = mix(${lin(0xa84406)}, ${lin(0xf0912a)}, string2 * (1. - .5 * vQ.y)) * (1. - .35 * vQ.y);
    vec3 c = mix(mix(flesh, deep2, hollow), rind, rind2); gloss = mix(.24, .36, rind2); vec2 s2 = (texture2D(slopes, g / .17 * 1.6).rg - .5) * .2 + (texture2D(slopes, g / .17 * 5.).rg - .5) * .16; vec2 s3 = (texture2D(slopes, w / .17 * vec2(5., 1.3)).ba - .5) * mix(.2, .7, hollow) + (texture2D(slopes, vL.zy / .17 * 4.4).rg - .5) * .16; lie = mix(vec3(0., s3.y, s3.x), vec3(s2.x, s2.y, -s2.x), rind2); diffuseColor = vec4(c, 1.);`,
  light: "totalEmissiveRadiance += mirror(normal, eye, mix(.2, .3, rind2)) * sheen(normal, eye, .04) * mix(1., .8, rind2) + diffuseColor.rgb * mix(.16, .05, rind2);",
});
// Small things of one colour: seeds, corn.
const plainly = (name, [a, b], spot) => dye(name, { uni: { sheet: null }, vertex: "varying vec3 vL; varying float vS;", place: "vL = position; vS = instanceMatrix[3].x * 91. + instanceMatrix[3].z * 57.;", head: "varying vec3 vL; varying float vS;", paint: `float k = fract(vS * 7.13); vec3 c = mix(${lin(a)}, ${lin(b)}, smoothstep(-.9, .9, vL.y + (k - .5))); c = mix(c, ${lin(spot)}, smoothstep(.35, .9, length(vL.xz)) * (.3 + .5 * k)); gloss = .24; diffuseColor = vec4(c, 1.);`, light: "totalEmissiveRadiance += mirror(normal, eye, .16) * sheen(normal, eye, .05) + diffuseColor.rgb * .14;" });
const seed = (n = 8) => { const g = new T.SphereGeometry(1, n, Math.round(n * 0.7)), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), k = 1 - 0.34 * x; p.setXYZ(i, x * 0.0078, p.getY(i) * 0.0016 * k, p.getZ(i) * 0.0046 * k); } g.computeVertexNormals(); return g; };
const kernel = (n = 9) => { const g = new T.SphereGeometry(1, n, Math.round(n * 0.75)), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 0.84 + 0.26 * x, b = (abs(x) ** 3 + abs(y) ** 3 + abs(z) ** 3) ** (-1 / 3); p.setXYZ(i, x * b * 0.0066, y * b * 0.004 * (0.9 + 0.2 * x) + 0.0007 * max(0, x), z * b * 0.0056 * k); } g.computeVertexNormals(); return g; };
const many2 = (geo, mat, n) => { const m = new T.InstancedMesh(geo, mat, n), none = new T.Matrix4().makeScale(0, 0, 0), X = new T.Matrix4(), S = V(); for (let i = 0; i < n; i++) m.setMatrixAt(i, none); m.frustumCulled = false; m.castShadow = true; return { m, put(i, p, q, s = 1) { m.setMatrixAt(i, X.compose(p, q, S.setScalar(s))); m.instanceMatrix.needsUpdate = true; } }; };

// ---------- what can be heard ----------
more(({ tone, hiss, rnd: r, sfx, echo }) => ({
  "soup-bite"(t, v) { hiss(t, 0.03, 1700, 0.6 * v, { q: 0.9 }); tone(196, t, 0.08, 0.5 * v, "triangle", sfx(), 0.001, 0.6); tone(98, t, 0.1, 0.5 * v, "sine", sfx(), 0.002, 0.7); hiss(t + 0.03, 0.05, 900, 0.3 * v); },
  // It goes through, fibre by fibre.
  "soup-crunch"(t, v) { for (let i = 0; i < 4; i++) hiss(t + i * 0.014 + r(0, 0.008), 0.014, r(900, 2100), 0.34 * v, { q: 1.1 }); tone(r(120, 150), t, 0.05, 0.16 * v, "sine", sfx(), 0.003, 0.8); },
  "soup-split"(t, v) { hiss(t, 0.05, 1900, 0.9 * v, { q: 0.7, wet: 0.2 }); hiss(t + 0.02, 0.12, 760, 0.7 * v, { q: 0.8 }); tone(148, t, 0.12, 0.7 * v, "sine", sfx(), 0.001, 0.5); tone(310, t, 0.05, 0.3 * v, "triangle", sfx(), 0.001, 0.6); for (let i = 0; i < 7; i++) hiss(t + 0.02 + r(0, 0.14), 0.012, r(1500, 3600), 0.3 * v); for (const d of [0.3, 0.36]) { tone(112, t + d, 0.12, 0.5 * v, "sine", sfx(), 0.002, 0.6); hiss(t + d, 0.05, 600, 0.4 * v, { type: "lowpass" }); } },
  // A hard one against the enamel.
  "soup-knock"(t, v) { tone(r(430, 480), t, 0.05, 0.26 * v, "triangle", sfx(), 0.001, 0.75); tone(1290, t, 0.16, 0.05 * v, "sine", sfx(), 0.001); hiss(t, 0.016, 1900, 0.3 * v); },
  // A soft one gives way: deep and wet. n: so many in a row, each a little higher.
  "soup-squash"(t, v, n = 1) { const f = 1 + 0.075 * min(11, n); hiss(t, 0.16, 620 * f, 0.6 * v, { type: "lowpass", attack: 0.012, bend: 0.45 }); tone(238 * f, t, 0.13, 0.5 * v, "sine", sfx(), 0.006, 0.5); tone(150 * f, t + 0.05, 0.12, 0.3 * v, "sine", sfx(), 0.008, 2.1); hiss(t + 0.03, 0.1, 1500 * f, 0.2 * v, { attack: 0.02, bend: 0.6, q: 1.2 }); tone(476 * f, t + 0.09, 0.05, 0.07 * v, "sine", sfx(), 0.005, 1.5); },
  "soup-falls"(t, v) { hiss(t, 0.3, 480, 0.34 * v, { type: "lowpass", attack: 0.05, bend: 0.5 }); tone(122, t, 0.16, 0.2 * v, "sine", sfx(), 0.02, 0.7); },
  "soup-smooth"(t, v) { for (const [f, d] of [[349, 0], [440, 0.09], [523, 0.18], [698, 0.28]]) { tone(f, t + d, 0.9, 0.055 * v, "triangle", sfx(), 0.012).connect(echo()); tone(f * 2, t + d, 0.3, 0.014 * v, "sine", sfx(), 0.006); } },
  "soup-corn"(t, v) { for (let i = 0; i < 12; i++) { const a = t + 0.03 + i * 0.028 + r(0, 0.02); tone(r(1500, 2500), a, 0.022, 0.05 * v, "triangle", sfx(), 0.001, 0.8); hiss(a, 0.01, r(2400, 4200), 0.12 * v); } },
  "soup-cream"(t, v) { hiss(t, 0.5, 900, 0.16 * v, { type: "lowpass", attack: 0.06, bend: 0.7 }); tone(300, t, 0.3, 0.05 * v, "sine", sfx(), 0.05, 1.3); },
}));

// ---------- his hands at it ----------
export function cook(K, o) {
  const { k, S, F } = K, q = begin({ soft: o.first, brief: o.brief, dice: o.dice || Math.random }), a0 = FIRES[MAIN], peel = gourd(), flesh = squashed(), stew = potful(), dipped = potful(), eaten = potful(), pips = plainly("soupseed", [0xd8c088, 0xf4e8c4], 0xc8a468), gold = plainly("soupcorn", [0xe09a14, 0xffd548], 0xb06410), paints = [peel, flesh, stew, dipped, eaten, pips, gold];
  for (const m of [stew, dipped, eaten]) { const u = m.userData.uni; u.c0.value.setHex(0xf7ba70); u.c1.value.setHex(0xe86404); u.c2.value.setHex(0xd24408); u.warm.value = 0.16; }
  // ---------- what stands there ----------
  const tray = new T.Group(), wood = board(), blade = knife(), table = K.at(TABLE.a - 0.01, TOP, 0.02); wood.rotation.y = P; tray.add(wood); tray.position.copy(table); tray.quaternion.copy(F.q); K.put(tray); K.put(blade); blade.visible = true;
  // Both halves, with seeds in their hollow, and a stem that stays at one of them.
  const LOW = ON + 0.9 * BIG * FLAT, seeds = many2(seed(), pips, 40), halves = [1, -1].map((s) => { const g = new T.Group(), m = new T.Mesh(half(s), peel); m.castShadow = m.receiveShadow = true; g.add(m); g.position.set(0, LOW, 0); tray.add(g); return { g, m, s, a: 0, v: 0, fell: false }; }); tray.add(seeds.m);
  const stem = mesh((b) => { b.rod("plain", 0x75793c, 0, 0, 0, 0.004, 0.026, 0.003, 0.0125, 9, 0.0085).rod("plain", 0x646a34, 0.004, 0.026, 0.003, 0.014, 0.044, 0.009, 0.0085, 9, 0.0095); for (let i = 0; i < 5; i++) b.rod("plain", 0x6b7036, 0.006 * cos(i * 1.26), 0.001, 0.006 * sin(i * 1.26), 0.02 * cos(i * 1.26), -0.003, 0.02 * sin(i * 1.26), 0.0048, 6, 0.0025); }); stem.position.set(0.004, BIG * FLAT * 0.8, 0); halves[0].g.add(stem);
  const nests = halves.flatMap((h) => Array.from({ length: 13 }, (_, i) => { const a = i * 2.4 + 0.5, r = 0.15 + 0.42 * sqrt((i + 0.5) / 13), y = sin(a) * r * BIG * FLAT, z = cos(a) * r * BIG, d = BIG * 0.47 * sqrt(max(0.05, 1 - (r / 0.66) ** 2)); return { h, p: V(h.s * d, y, z), r: EU(a * 1.3, i * 1.7, h.s * (1.2 + 0.3 * sin(i * 5))) }; })), loose = Array.from({ length: 14 }, () => ({ p: V(), v: V(), r: 0, w: 0, t: -1 }));
  const g = new T.Group(), soup = brew(stew), deep = soup.deep, cubeGeo = hull((x, y, z) => block(x, y, z, 4.6) * (1 + 0.04 * sin(3 * x + 1) * cos(2.6 * z)), 7), cubes = flock(cubeGeo, flesh, CUBE.many, [["kind", 4]]), dry = flock(cubeGeo, squash2(), CUBE.many, [["kind", 4]]); g.add(pot(), soup.m, cubes.m); cubes.m.visible = false; g.position.copy(K.at(a0, STAND, 0)); g.quaternion.copy(F.q); K.put(g); K.fire(MAIN, 0.8, "pot"); K.cover(SIDE); tray.add(dry.m); dry.m.visible = false;
  function squash2() { const m = squashed(); paints.push(m); return m; }
  const spoon = wooden(), scoop = ladle(), load = ladleful(dipped, 0.0435), serving = new T.Group(), own = bowl({ hex: 0x54606a, glaze: 0xece4d2, line: 0x2c363e }), filled = ladleful(eaten, BOWL.wide); K.put(spoon.g); K.put(scoop.g); scoop.g.add(load.m); load.m.visible = false; serving.add(own, filled.m); serving.position.copy(K.at(0.27, STAND, 0.11)); serving.quaternion.copy(F.q); K.put(serving); filled.m.visible = false;
  // Corn on top, seeds and something green.
  const CORN = 34, LEVEL = BOWL.deep, corn = many2(kernel(), gold, CORN), herb = K.greens(14), lies = Array.from({ length: CORN }, (_, i) => { const a = i * 2.4 + 0.3, r = 0.035 * sqrt((i + 0.4) / CORN) * (1 + 0.5 * ((i * 0.618) % 1)) + (i % 5 === 0 ? 0.03 : 0), g2 = new T.Object3D(); g2.position.set(cos(a) * r - 0.004, LEVEL + 0.0022 + 0.0042 * max(0, 1 - r / 0.03) * ((i * 0.38) % 1 > 0.4 ? 1 : 0), sin(a) * r); g2.quaternion.copy(EU(0.5 * sin(i * 2.1), i * 1.7, 0.5 * cos(i * 3.3))); return g2; }); serving.add(corn.m);
  const many = K.crowd([{ geo: K.solid(bowl({ n: 28 })), mat: K.solid(own, true) }, { geo: disc(BOWL.wide, 8, 28), mat: eaten, y: LEVEL, order: 2 }, { geo: kernel(6), mat: gold, each: lies.slice(0, 20) }]);
  k.drops.push(() => { for (const m of paints) back(m); soup.dispose(); load.dispose(); filled.dispose(); });

  // ---------- the pumpkin and the knife ----------
  const at = V(), at2 = V(), q0 = new T.Quaternion(), q1 = new T.Quaternion(), size = V(), TOPS = ON + 1.72 * BIG * FLAT; let stage = "knife", gap = 0, hot = 1;
  const grips = (stiff, hand = k.right) => { blade.updateMatrixWorld(true); K.grab(hand, blade.localToWorld(at.set(0, -0.004, 0.07)), at2.set(0, 0.12, -1).transformDirection(blade.matrixWorld), stiff); };
  // u: as in the rules: over it, in it, through it. He holds it high and out to the side, so that he sees what he will hit, its point on the pumpkin, and it comes down in an arc.
  const EDGE = 0.0235, heel = V();
  function chops(u, stiff = 70) {
    const w = clamp(u / BITE), v = clamp((u - BITE) / (1 - BITE)), aside = 1.05 * (1 - ease(w)), a = -0.66 * (1 - 0.4 * w) * (1 - v) ** 1.15, y = TOPS + 0.024 - 0.05 * w - (TOPS - ON - 0.0265) * v, back2 = 0.1 + 0.075 * (1 - w);
    q0.setFromAxisAngle(UP, aside).multiply(q1.copy(EU(a, 0.02, 0.012 * sin(v * 9)))); heel.set(0, EDGE, back2).applyQuaternion(q0); blade.position.copy(tray.localToWorld(at.set(heel.x, y + heel.y, heel.z + 0.004))); blade.quaternion.copy(tray.quaternion).multiply(q0); grips(stiff);
  }
  function cracks(dt) {
    for (const h of halves) {
      if (h.free) { h.v += (3 + 26 * sin(h.a + 0.1)) * dt; h.a += h.v * dt; if (h.a > 1.2) { h.a = 1.2; if (h.v > 1.2) { k.play("ragout-fall", 0.8); k.jolt(0.16, UP); } h.v *= -0.28; } } else h.a = 0.05 * gap;
      // It rolls over its round back: so far aside as it has turned.
      const a = h.a; h.g.position.set(h.s * (0.006 * gap + BIG * 0.86 * a * (h.free ? 1 : 0.2)), ON + BIG * (FLAT * 0.9 + (0.86 - FLAT * 0.9) * sin(min(a, 1.2)) - 0.05 * a), 0.004 * h.s); h.g.rotation.set(0, h.free ? 0.16 * h.s * a : 0, -h.s * a);
    }
    nests.forEach((n, i) => { if (n.h.cut) return seeds.put(i, at.set(0, 0, 0), q0, 0); n.h.g.updateMatrix(); seeds.put(i, at.copy(n.p).applyMatrix4(n.h.g.matrix), q0.copy(n.h.g.quaternion).multiply(n.r)); });
    // A seed comes down on the board, or beside it on the table.
    loose.forEach((n, i) => { if (n.t < 0) return; n.t += dt; const low = (abs(n.p.x) < BOARD.w / 2 && abs(n.p.z) < BOARD.d / 2 ? ON : 0) + 0.002; if (n.p.y > low || n.v.y > 0) { n.v.y -= 5.5 * dt; n.p.addScaledVector(n.v, dt); n.r += n.w * dt; } if (n.p.y <= low && n.v.y <= 0) { n.p.y = low; n.v.set(0, 0, 0); } seeds.put(26 + i, n.p, q0.copy(EU(n.v.lengthSq() ? n.r : 0.1, i * 1.9, n.v.lengthSq() ? n.r * 0.7 : 0.1))); });
  }
  const view = K.look(TABLE.a - 0.01, 0.0, [0.03, 0.37, 0.355], [0.006, 0.062, 0.0]);
  function* knocks() {
    const { thumb } = k, h = wedge(), none = { down: false }, lead = o.talk ? 0.5 : 0.15; let t = 0, crunch = 0, was = 0; K.say("Расколите тыкву: резко вниз");
    for (;;) {
      const dt = yield; t += dt; const on = splits(h, dt, t > lead ? thumb : none);
      if (on.includes("bites")) { k.play("soup-bite", 0.9); k.jolt(0.24, UP); k.buzz(12); K.spit(tray.localToWorld(at.set(0, TOPS, 0)), 4, 0.6, [1, 0.6, 0.15]); } else if (h.u > BITE && (crunch += h.u - was) > 0.085) { crunch = 0; k.play("soup-crunch", 0.8); k.buzz(5); } was = h.u;
      gap = clamp((h.u - BITE) / (1 - BITE)) ** 1.3; cracks(dt); chops(h.u + (h.u < BITE ? 0.02 * sin(t * 2.2) : 0), 80);
      // His other hand holds it until it is in.
      K.lay(k.left, tray.localToWorld(at.set(-BIG * 0.98 - 0.012 - 0.09 * clamp(h.u * 1.6 - 0.7), ON + 0.098, 0.03)), at2.copy(F.u).multiplyScalar(0.66).addScaledVector(UP, -0.18).addScaledVector(F.h, -0.72).normalize(), V().copy(F.u).multiplyScalar(-0.66).addScaledVector(UP, 0.74).addScaledVector(F.h, 0.06), "claw", 20);
      const x = k.W * 0.62, y = k.H * 0.3; k.want = { how: "swipe", kind: "split", sec: 0.9, quiet: K.hush(), path: [[x, y], [x, k.H * 0.82]], next: thumb.down ? [thumb.x, thumb.y + 120] : [x, y] };
      if (on.includes("splits")) break;
    }
    k.want = null; k.play("soup-split", 0.85); k.jolt(0.55, UP); k.buzz(26); k.halt(0.05); k.line(null); for (const h2 of halves) { h2.free = true; h2.v = 1.5; }
    for (let i = 0; i < 3; i++) K.spit(tray.localToWorld(at.set(0, ON + 0.05 + i * 0.03, rnd(-0.05, 0.05))), 7, 1.1, [1, 0.62, 0.16]); loose.forEach((n) => { n.t = 0; n.p.set(rnd(-0.01, 0.01), ON + rnd(0.05, 0.11), rnd(-0.04, 0.04)); n.v.set(rnd(-0.5, 0.5), rnd(0.4, 1.25), rnd(-0.1, 0.6)); n.w = rnd(6, 20); });
    k.rest(9); yield* over(o.talk ? 0.72 : 0.5, () => { cracks(k.dt); chops(1, 40); });
  }

  // ---------- and then into cubes ----------
  const TILT = 0.5, edge = K.at(a0 - 0.108 - 0.2 * cos(TILT), STAND + POT.high + 0.014 + 0.2 * sin(TILT), 0), lay = q.cubes.map((c, i) => ({ x: 0.13 - 0.046 * Math.floor(i / 4) - 0.006 * (i % 3), z: ((i % 4) - 1.5) * 0.047 + 0.006 * sin(i * 5), t: -0.16 - 0.055 * Math.floor(i / 4) - 0.022 * (i % 4), c, from: null })), HALF2 = CUBE.half * M;
  // The rest his hands do alone: quick cuts from the left to the right, and what was a half jumps apart into cubes. hop: where each of them comes from, and how high it flies.
  const CUTS = [-0.155, -0.115, -0.075, 0.075, 0.115, 0.155], hop = lay.map((l, i) => { const h = halves[i < lay.length / 2 ? 0 : 1]; return { h, x: h.s * 0.112 + rnd(-0.05, 0.05), z: rnd(-0.055, 0.055), t: -rnd(0, 0.05), up: rnd(0.04, 0.085), turn: rnd(-2.4, 2.4) }; }), lies2 = (i, x, y, z, a = 0, b = 0, s = HALF2) => dry.put(i, at.set(x, y, z), q0.copy(EU(a, lay[i].c.yaw * 0.16, b)), s);
  function* dices() {
    const all = o.brief > 0.6 ? CUTS : [CUTS[0], CUTS[1], CUTS[4], CUTS[5]], beat = o.talk ? 0.105 : 0.09; let done = 0, t = 0; dry.m.visible = true; lay.forEach((l, i) => dry.tell("kind", i, [(i * 0.37) % 1, 0, 0, 2]));
    yield* over(all.length * beat + 0.3, () => {
      const { dt } = k; t += dt; const n = min(all.length - 1, Math.floor(t / beat)), f = clamp(t / beat - n), was = n ? all[n - 1] : 0, x = was + (all[n] - was) * ease(clamp(f / 0.62)), high = 0.075 * sin(P * clamp(f / 0.94)), a = -0.42 * (high / 0.075);
      q0.copy(EU(a, 0.1, 0)); heel.set(0, EDGE, 0.1).applyQuaternion(q0); blade.position.copy(tray.localToWorld(at.set(x + heel.x, ON + 0.0005 + high + heel.y, heel.z + 0.004))); blade.quaternion.copy(tray.quaternion).multiply(q0); grips(90);
      while (done < all.length && t > (done + 0.94) * beat) {
        const to = all[done], h = halves[to > 0 ? 0 : 1]; k.play("ragout-chop", 0.85, 0.5 + 2.6 * to); k.buzz(7); k.jolt(0.07, UP); K.spit(tray.localToWorld(at.set(to, ON + 0.04, 0)), 6, 0.9, [1, 0.62, 0.16]); done++;
        // The cut through the middle of it: now it is cubes.
        if (!h.cut && abs(to) > 0.1 && (h.s > 0 || done > 1)) { h.cut = true; h.g.visible = false; }
      }
      cracks(dt); hop.forEach((v, i) => { if (!v.h.cut) return; v.t += dt; const w = clamp(v.t / 0.26), e = 1 - (1 - w) ** 2, l = lay[i]; lies2(i, v.x + (l.x - v.x) * e, ON + HALF2 + 0.03 * (1 - e) + 4 * v.up * w * (1 - w), v.z + (l.z - v.z) * e, v.turn * (1 - e), v.turn * 0.7 * (1 - e), HALF2 * min(1, 0.5 + 1.2 * w)); if (w >= 1 && !v.heard) { v.heard = true; if (i % 3 === 0) k.play("ragout-fall", 0.5); } });
    });
  }

  // ---------- its cubes come into the pot ----------
  const carried = () => { tray.updateMatrixWorld(true); K.grab(k.left, tray.localToWorld(at.set(-BOARD.w / 2 - 0.045, ON * 0.5, 0)), at2.copy(F.u).multiplyScalar(0.94).addScaledVector(UP, 0.1).addScaledVector(F.h, -0.3).normalize(), 44); };
  function* pours() {
    stage = "pour"; cubes.m.visible = true; k.stand(K.view.pot.p, K.view.pot.at, 4.2); k.play("hand-lift", 0.6); const from = tray.position.clone(), knife0 = blade.position.clone(), stay = loose.map((n) => tray.localToWorld(n.p.clone())), turned = new T.Quaternion();
    yield* over(1.15, (u, t) => {
      const come = ease(clamp(t / 0.36)), go = ease(clamp((t - 0.88) / 0.27)), tilt = (0.1 * come + (TILT - 0.1) * ease(clamp((t - 0.22) / 0.3))) * (1 - 0.6 * go); tray.position.lerpVectors(from, edge, come).addScaledVector(UP, 0.07 * sin(P * come)).addScaledVector(F.u, -0.4 * go).addScaledVector(F.h, 0.14 * go); tray.quaternion.copy(F.q).multiply(EU(0, 0, -tilt)); carried();
      // The knife goes aside with his hand. A seed that lies beside the board stays where it is.
      if (t < 0.3) { const w = ease(t / 0.3); blade.position.copy(knife0).addScaledVector(F.u, 0.1 * w).addScaledVector(F.h, 0.34 * w).addScaledVector(UP, 0.05 * w); grips(60); } else if (blade.visible) { blade.visible = false; k.rest(10); carried(); } loose.forEach((n, i) => { if (n.p.y < ON && n.t >= 0) seeds.put(26 + i, tray.worldToLocal(at.copy(stay[i])), turned.copy(tray.quaternion).invert().multiply(F.q).multiply(EU(0.1, i * 1.9, 0.1))); });
      for (const [i, l] of lay.entries()) {
        const s = t - 0.3 + l.t; if (l.c.in) continue; const d = s > 0 ? 2.6 * s * s : 0, x = l.x + d; if (x < BOARD.w / 2 + 0.004) { dry.put(i, at.set(x, ON + HALF2, l.z), q0.copy(EU(0, l.c.yaw * 0.16, 0)), HALF2); continue; }
        dry.hide(i); falls(q, l.c); const v = l.c; v.fly = 0; v.from = g.worldToLocal(tray.localToWorld(at.set(x, ON + HALF2, l.z)).clone()); v.up = 0;
      }
    });
    // Whoever has not fallen yet falls now.
    for (const [i, l] of lay.entries()) if (!l.c.in) { dry.hide(i); falls(q, l.c); l.c.fly = 0; l.c.from = V(-0.12, deep + 0.1, l.z); l.c.up = 0; }
    tray.visible = false; stage = "crush"; k.rest(11);
  }

  // ---------- in the pot ----------
  const jet = { puff: 0, blub: 0 }; let stirred = 0, glow = 0;
  function swims(t, dt) {
    q.cubes.forEach((c, i) => {
      if (!c.in || c.end >= 1) return; const s0 = c.r * M;
      if (c.fly < 0.26) { c.fly += dt; const u = clamp(c.fly / 0.26); at.copy(c.from).lerp(at2.set(c.x * M, deep, c.z * M), u); at.y = c.from.y + (deep - c.from.y) * u * u + 0.03 * u * (1 - u); cubes.put(i, at, q0.copy(EU(u * 2.5, c.yaw, u * 1.7)), s0); cubes.tell("kind", i, [(i * 0.37) % 1, 0, 0, 2]); if (c.fly >= 0.26) { soup.ring(c.x, c.z, 6); k.play("cook-plop", 0.6, rnd(0.3, 0.9)); g.localToWorld(at.set(c.x * M, deep + 0.01, c.z * M)); K.spit(at, 4, 0.8, [0.95, 0.78, 0.4]); c.wet = 0; } return; }
      c.wet += dt; const dip = -0.03 * exp(-c.wet * 3.4) * cos(c.wet * 7), soft = clamp(c.done), late = clamp((c.done - 1.45) / 0.5); c.up = clamp(1 + dip * 40);
      // A hard one is a block with edges; a soft one sags, trembles and glows; under his spoon it gives way to both sides.
      const pr = c.gone ? 1 : clamp(c.press / 0.62), jelly = soft >= 1 ? 0.035 * sin(t * 8.5 + i * 2) * (0.5 + 2 * pr) : 0, a = Math.atan2(c.push[1], c.push[0]); c.face = pr > 0.03 ? a : (c.face ?? c.yaw); if (pr < 0.03) c.face += (c.vx * 0.003 + q.pool.turn * 0.7) * dt;
      if (c.gone && (c.end = (c.end || 0) + dt / 0.22) >= 1) return cubes.hide(i); const end = c.gone ? 1 - ease(clamp(c.end)) : 1; q0.copy(EU(0.1 * sin(t * 1.9 + i) * (1 - pr), -c.face, 0.1 * cos(t * 2.3 + i * 1.7) * (1 - pr)));
      size.set(s0 * (1 - 0.56 * pr) * end, s0 * (1 - 0.14 * soft + 0.2 * pr + jelly) * (1 - 0.3 * late) * (0.4 + 0.6 * end), s0 * (1 + 0.05 * soft + 0.42 * pr - jelly) * (1 - 0.15 * late) * (0.5 + 0.5 * end)); cubes.put(i, at.set(c.x * M, deep + 0.004 - 0.002 * soft + dip - 0.03 * (1 - end) + 0.0016 * sin(t * 2.4 + i), c.z * M), q0, size); cubes.tell("kind", i, [(i * 0.37) % 1, soft + late, 0.25 * soft, 2]);
    });
  }
  k.alive.push((t, dt) => {
    for (const m of paints) m.userData.uni.t.value = t % 173; const u = stew.userData.uni, thick = ease(clamp(q.brown * 1.1)), done = q.phase === "smooth"; glow += ((done ? 1 : 0) - glow) * (1 - exp(-dt * 2.4)); if (cubes.m.visible) swims(t, dt);
    soup.boil(hot * (stage === "knife" ? 0.7 : 1), thick, dt, (v) => { if (stage !== "knife" || Math.random() < 0.4) k.play("cook-blub", (0.24 + 0.3 * thick) * hot * (stage === "knife" ? 0.5 : 1), clamp(0.3 * v + 0.7 * thick)); });
    u.thick.value = thick * 0.9; u.hot.value = hot * 0.8; u.fat.value = 0.34 * (1 - 0.6 * thick); u.warm.value = 0.13 + 0.09 * thick + 0.05 * glow; u.silk.value = max(0.35 * thick, glow); flesh.userData.uni.level.value = deep + 0.0002; flesh.userData.uni.hue.value.copy(u.c0.value).lerp(u.c1.value, clamp(0.35 + q.brown)).multiplyScalar(0.34); flesh.userData.uni.thick.value = 0.15;
    soup.lay({ color: done ? (n) => { const v = shown(q, n); return v + (1.02 - v) * glow; } : (n) => shown(q, n), soot: q.lost ? (n) => q.s[n] * 0.5 * (1 - 0.3 * glow) : null, swims: q.cubes.filter((c) => c.in && !c.gone && c.wet > 0), spoon: q.pool.in ? q.pool : null, wakes: q.pool.wakes, thick });
    if ((jet.puff -= dt) < 0) { jet.puff = 0.11; const a = rnd(0, 7), r = sqrt(Math.random()) * 105; K.steam.add(g.localToWorld(at.set(cos(a) * r * M, deep + 0.02, sin(a) * r * M)), rnd(0.1, 0.17), rnd(0.22, 0.38) * (1 - 0.35 * thick) * S.fog * hot, 0, rnd(0.9, 1.4)); }
    voice("boil", (0.24 + 0.26 * (1 - thick)) * hot * (stage === "knife" ? 0.55 : 1), clamp(0.3 - 0.2 * thick), 1); if (stirred > 0.01) voice("stir", clamp(stirred) * (0.25 + 0.4 * thick), 0.7 - 0.5 * thick, 1); stirred *= exp(-dt * 9);
  });

  // ---------- against the wall ----------
  // So deep the spoon goes in: half of its bowl stays over the soup, so he sees what it pushes.
  const DIP = -0.008;
  const wields = (p, high, more2 = {}) => K.wield(spoon, g.localToWorld(at2.set(p[0] * M, deep + high, p[1] * M)), { pot: { at: g.position }, yaw: -0.3 + 0.0046 * p[1], held: 0.278, stiff: 46, ...more2 });
  function* presses() {
    const { thumb } = k; const todo = []; let goal = [70, 40], t = 0, high = 0.09, told = 0, hard = 0, since = 0, firm = false, x0 = 0, y0 = 0; K.say("Прижимайте кусочки к стенке");
    const spot = [96, 56];
    for (;;) {
      const dt = yield; t += dt; const under = () => { const p = g.worldToLocal(k.ray(thumb.x, thumb.y - 20, g.localToWorld(at.set(0, deep, 0)), UP)); return [p.x / M, p.z / M]; };
      // One touch on a soft one is enough as well: his hand does the rest, and one after the other when he has touched several.
      if (thumb.hit) { x0 = thumb.x; y0 = thumb.y; const [x, z] = under(), c = left(q).filter(isSoft).map((v) => [hypot(v.x - x, v.z - z), v]).sort((a, b) => a[0] - b[0])[0]; if (!c || c[0] > 36) todo.length = 0; else if (!todo.includes(c[1])) { if (!todo.length) { since = 0; firm = false; } todo.push(c[1]); } }
      if (thumb.down) { if (hypot(thumb.x - x0, thumb.y - y0) > 12) todo.length = 0; if (!todo.length) goal = under(); }
      while (todo.length && (todo[0].gone || since > 0.9)) { todo.shift(); since = 0; firm = false; if (q.spoon) goal = [q.spoon.x, q.spoon.z]; }
      if (todo.length) {
        // First over to its side that looks to the middle, then down and out to the wall.
        since += dt; const c = todo[0], r = hypot(c.x, c.z) || 1, n = [c.x / r, c.z / r], behind = [c.x - n[0] * 46, c.z - n[1] * 46]; firm ||= since > 0.3 || hypot(spot[0] - behind[0], spot[1] - behind[1]) < 12; goal = firm && q.spoon ? [c.x + n[0] * 70, c.z + n[1] * 70] : behind;
      }
      const in2 = high < 0.01, lifts = todo.length && !firm; high += ((lifts ? 0.03 : DIP) - high) * (1 - exp(-dt * (lifts ? 40 : 15)));
      const on = crushes(q, dt, !lifts && (in2 || q.spoon) ? goal : null); if (q.spoon) { stirred = max(stirred, clamp(hypot(q.pool.vx, q.pool.vz) / 700)); spot[0] += (q.spoon.x - spot[0]) * (1 - exp(-dt * 40)); spot[1] += (q.spoon.z - spot[1]) * (1 - exp(-dt * 40)); } else { const r = hypot(...goal), w = r > WALL - 15 ? (WALL - 15) / r : 1, e = 1 - exp(-dt * 26); spot[0] += (goal[0] * w - spot[0]) * e; spot[1] += (goal[1] * w - spot[1]) * e; }
      for (const [e, c, n] of on) {
        if (e === "bursts") { k.play("soup-squash", 0.95, n); k.buzz(12); k.jolt(0.09, UP); soup.ring(c.x, c.z, 5); g.localToWorld(at.set(c.x * M, deep + 0.012, c.z * M)); K.spit(at, 9, 0.9, [1, 0.56, 0.1]); K.steam.add(at2.copy(at).addScaledVector(UP, 0.02), rnd(0.08, 0.12), rnd(0.25, 0.4), 0, rnd(0.8, 1.2)); told = max(told, 1); }
        else if (e === "knocks") { k.play("soup-knock", 0.7); k.buzz(4); hard++; } else if (e === "slips") hard += 2;
        else if (e === "falls") { k.play("soup-falls", 0.8); if (told < 2) { told = 2; K.say("Развалился: давите, пока целые"); } }
        else if (e === "softens") soup.dome(c.x, c.z, 9, 0.4);
        // His spoon brushes past a hard one now and then. Whoever presses them again and again has to be told.
        if (hard > 3 && !told) { told = 1; K.say("Твёрдый. Берите мягкие, они темнее"); }
      }
      wields(spot, high);
      const to = next(q, spot), glass = (x, z) => { const [u, v] = k.pixels(g.localToWorld(at.set(x * M, deep, z * M))); return [clamp(u, 40, k.W - 90), clamp(v + 20, 56, k.H - 22)]; }, show = left(q).find(isSoft), r1 = show && (hypot(show.x, show.z) || 1); k.want = to && t > 0.25 ? { how: "swipe", kind: "press", sec: 1.1, quiet: K.hush(q.lost > 0), path: show ? [glass(show.x * 0.45, show.z * 0.45), glass((show.x / r1) * 150, (show.z / r1) * 150)] : [glass(0, 0), glass(90, 90)], next: glass(...to) } : null;
      if (q.phase !== "crush") break;
    }
    k.want = null; k.play("soup-smooth", 0.9); k.buzz(14); const from = [...spot], h0 = high; let knocks2 = 0;
    // Smooth and glowing: a last turn, and the spoon is knocked off on the rim.
    yield* over(0.85, (u) => { const turn = ease(min(1, u * 1.9)), a = Math.atan2(from[1], from[0]) + turn * 3.4, r = max(50, hypot(...from) * (1 - 0.35 * turn)), w = ease(clamp(u * 3 - 1.7)), b = u > 0.74 ? abs(sin((u - 0.74) * P * 7.6)) : 1; if (u > 0.74 && b < 0.35 && knocks2 < 1 + (u > 0.87)) { knocks2++; k.play("ragout-tap", 0.8); k.buzz(6); } crushes(q, k.dt, w < 0.05 ? [cos(a) * r, sin(a) * r] : null); stirred = 0.7 * (1 - w); wields([cos(a) * r * (1 - w) + 118 * w, sin(a) * r * (1 - w) + 66 * w], h0 + (0.062 + 0.016 * b - h0) * w); }); spoon.g.visible = false; k.rest(12);
  }

  // ---------- into the bowl ----------
  const hovers = (p, tip = 0) => K.wield(scoop, p, { yaw: -0.5, lean: 1.2, tip, stiff: 44 });
  function level(u) { const r = (0.04 + (BOWL.wide - 0.04) * sqrt(u)) / BOWL.wide; filled.m.visible = u > 0.02; filled.m.position.y = BOWL.bed + 0.005 + (LEVEL - BOWL.bed - 0.005) * u; filled.m.scale.set(r, 1, r); }
  // Cream runs over it in a spiral. u: how far it has got.
  const TURNS = 2.35, WIDE2 = [13, 80], ribbon = (u) => (x, z) => { const r = hypot(x, z), a = (Math.atan2(z, x) / (2 * P) + 1.2) % 1; let v = 0; for (let n = 0; n < 4; n++) { const t = (n + a) / TURNS; if (t > u) break; const far = abs(r - (WIDE2[0] + (WIDE2[1] - WIDE2[0]) * t)), w = 8.5 * (1 - 0.35 * t) * min(1, (u - t) * 9 + 0.15); v = max(v, clamp(1.1 * (1 - (far / w) ** 2))); } return v; };
  // What has fallen apart by itself swims in there as brown threads, more of them the more he has lost.
  const line = (v, w) => clamp(1.15 - abs(sin(v)) / w), share = () => q.lost / q.cubes.length, browns = (x, z) => { if (!q.lost) return 0; const s = share(), a = 0.055 * x + 0.021 * z + 1.5 * sin(0.034 * z - 0.021 * x + 1.1) + 0.55 * sin(0.083 * x + 0.047 * z), b = 0.048 * z - 0.03 * x + 1.3 * sin(0.04 * x + 2.2) + 0.5 * sin(0.07 * z - 0.05 * x + 0.6); return clamp(0.3 + 1.1 * s) * max(line(a, 0.16 + 0.3 * s), s > 0.3 ? 0.85 * line(b, 0.1 + 0.3 * s) : 0) + 0.16 * s; };
  const tint = (x, z) => 0.97 + 0.05 * sin(x * 0.05) * sin(z * 0.06 + 1);
  return {
    view,
    log: () => ({ cubes: q.cubes.length, crushed: q.crushed, lost: q.lost }),
    now: { q, tray, halves, brew: soup, cubes, spoon },
    *own() {
      gap = 0; cracks(0); chops(0);
      yield* knocks();
      yield* dices();
      yield* pours();
      yield* presses();
      q.on = false; return worth(q);
    },
    *plate() {
      const goal = V().copy(serving.position).addScaledVector(UP, BOWL.high + 0.036), p = V(), p1 = V(), low = V(); K.fire(MAIN, 0.35); hot = 0.4; k.stand(K.view.give.p, K.view.give.at, 4); k.line(null); let heard = false;
      for (const m of [dipped, eaten]) { const u = m.userData.uni; u.thick.value = 0.8; u.fat.value = 0.2; u.warm.value = 0.2; u.gleam.value = 0.035; u.silk.value = 1; } eaten.userData.uni.fleck.value = 0; filled.lay({ color: tint, soot: browns }); load.lay({ color: tint, soot: browns, high: (x, z) => 5 * max(0, 1 - (x * x + z * z) / 1500) });
      yield* over(0.56, (u) => { const w = ease(min(1, u * 1.9)), v = ease(max(0, u * 1.9 - 0.9)); g.localToWorld(p.set(0.03 + 0.05 * (1 - w), deep + 0.1 * (1 - w) - 0.03 * w * (1 - v) + 0.085 * v, 0.03)); K.wield(scoop, p, { pot: { at: g.position }, yaw: -0.6, tip: 0.5 * sin(w * P) * (1 - v), stiff: 44 }); load.m.visible = u > 0.52; load.m.position.y = -0.004; crushes(q, k.dt, null); if (u > 0.45 && !heard) { heard = true; k.play("cook-plop", 0.8, 0.9); soup.ring(30, 30, 5); } });
      p1.copy(p); low.copy(goal).addScaledVector(F.u, 0.03); yield* over(0.36, (u) => hovers(p.lerpVectors(p1, goal, ease(u)).addScaledVector(UP, 0.03 * sin(u * P))));
      p1.copy(p); let poured = false;
      yield* over(0.62, (u) => { const w = ease(min(1, u * 2.4)), e = span(u, 0.2, 0.86); hovers(p.lerpVectors(p1, low, w), 1.3 * ease(span(u, 0.06, 0.4)) * (1 - ease(span(u, 0.84, 1)))); load.m.visible = u < 0.6; load.m.scale.setScalar(max(0.2, 1 - e)); load.m.position.y = -0.004 - 0.02 * e; level(e); voice("stream", 0.5 * sin(clamp(e) * P), 0.2 + 0.3 * e, 0.3); if (u > 0.3 && !poured) { poured = true; k.play("craft-gush", 0.4); K.spit(V().copy(serving.position).addScaledVector(UP, 0.06), 4, 0.5, [1, 0.56, 0.1]); } });
      level(1); scoop.g.visible = false; k.play("cook-plop", 0.4, 0.2); k.rest(11);
    },
    // Cream in a spiral, and then the corn.
    *last() {
      const rings = Array.from({ length: 14 }, (_, i) => { const a = rnd(0, 7), r = sqrt(Math.random()) * 0.078; return { x: cos(a) * r, z: sin(a) * r, r: EU(rnd(-0.3, 0.3), rnd(0, 6), rnd(-0.3, 0.3)), s: rnd(0.7, 1.05), t: 0.56 + (i / 14) * 0.24 }; }); herb.m.removeFromParent(); serving.add(herb.m); let corns = false; k.play("soup-cream", 0.9); let drawn = -1;
      // It is over when the last ring of green lies there.
      yield* over(rings.at(-1).t + 0.2, (_, t) => {
        const u = ease(clamp(t / 0.46)); if (u !== drawn) { drawn = u; filled.lay({ color: tint, soot: browns, cream: ribbon(u) }); }
        if (t > 0.44 && !corns) { corns = true; k.play("soup-corn", 1); } lies.forEach((g2, i) => { const w = clamp((t - 0.38 - 0.012 * (i % 17)) / 0.2); if (w > 0) corn.put(i, at.copy(g2.position).addScaledVector(UP, 0.14 * (1 - w * w)), g2.quaternion); });
        rings.forEach((d, i) => { const w = clamp((t - d.t) / 0.2); if (w > 0) herb.put(i, at.set(d.x, LEVEL + 0.0036 + 0.14 * (1 - w * w), d.z), d.r, d.s); });
      });
    },
    copies: (l) => many.set(l), comes: (l) => many.move(l),
    g: serving, r: BOWL.r, edge: BOWL.high, high: 0.08, spoon: true,
  };
}
