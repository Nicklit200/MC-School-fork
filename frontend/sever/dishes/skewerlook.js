// Meat with berries: how it looks and what his hands do with it. The rules: skewer.js, his kitchen: ../kitchen.js.
import * as T from "three";
import { BOARD, PAN, PLATE, board, plate, spoon as wooden } from "../cookware.js";
import { tune, voice } from "../craftsound.js";
import { ease, span } from "../deeds.js";
import { apart, rand } from "../dice.js";
import { SPLINE, back, dye, grease, inside, lin, net } from "../gloss.js";
import { FIRES, STAND, TOP } from "../hob.js";
import { MAIN, SIDE, over } from "../kitchen.js";
import { EU, mesh } from "../layers.js";
import { V } from "../palms.js";
import { more } from "../sound.js";
import { SIDES, berry, flock, morsel, red, seared } from "./larder.js";
import { BERRY, CELL, DARK, EDGE, FLOOR, HALF, LIP, MANY, N, RIPE, begin, below, clings, fry, grip, hold, laid, pour, press, tip, toss, whole, worth } from "./skewer.js";

const P = Math.PI, { sin, cos, max, min, abs, hypot, exp, floor, sqrt } = Math, clamp = (v, a = 0, b = 1) => max(a, min(b, v)), M = 0.001, UP = V(0, 1, 0), rnd = (a, b) => a + Math.random() * (b - a), wob = (v) => (rand() - 0.5) * v, hump = (t, a, b, c) => ease(clamp((t - a) / (b - a))) * (1 - ease(clamp((t - b) / (c - b))));

// ---------- paints ----------
// The net under the sauce: how thick it stands, how fresh it is, nothing, and how high it is with what lies there.
const SIZE = EDGE * 2 * M, NET = `uniform sampler2D sheet; ${SPLINE} vec4 lies(vec2 p) { return spline(sheet, p / ${SIZE.toFixed(5)} + .5, ${N}.); }`;
// Juice at first, red and full of small bubbles, and later a sauce, dark as wine, with a few large ones. bitter: it has boiled too long.
const sauce = () => dye("berrysauce", {
  transparent: true, depthWrite: false, uni: { sheet: null, thick: 0, bitter: 0, boil: 0, fade: 1 }, vertex: "varying vec2 vG; " + NET, place: "vG = position.xz; transformed.y += lies(position.xz).r * .001;",
  head: "uniform float thick, bitter, boil, fade; varying vec2 vG; float film = 0., body2 = 0.; " + NET,
  paint: `
    float e = .0034; vec4 A = lies(vG), X = lies(vG + vec2(e, 0.)), Z = lies(vG + vec2(0., e)), G = texture2D(hills, vG / .17 * 1.25 + .13), H = texture2D(hills, vG / .17 * 3.3 + .37);
    float h = A.r * fade, rag = ((G.r - .5) * 1.1 + (H.g - .5) * .4) * smoothstep(.0, .3, h) * smoothstep(1.9, .5, h), edge = smoothstep(.14, .36, h + rag * .5); if (edge < .01) discard;
    float deep = 1. - exp(-h * mix(.62, 1.25, thick)); body2 = deep; vec3 c = mix(mix(${lin(0xc4261f)}, ${lin(0x7c0a10)}, deep), mix(${lin(0x8c1713)}, ${lin(0x330507)}, deep), thick);
    // Where it is thin it browns first, and pink foam gathers at its rim as long as it is fresh.
    float brim = smoothstep(1.3, .35, h); c = mix(c, c * vec3(.62, .5, .45), brim * thick * .8); vec2 w = vG + .003 * (G.rg - .5);
    vec4 b = beads(w, .0078, boil * (1. - .7 * thick) * (.45 + .5 * brim), 2.7), b2 = beads(w * 1.03 + .05, mix(.0125, .0235, thick), boil * mix(.5, .78, thick) * smoothstep(.3, .9, h), mix(2.1, 1.05, thick)), b3 = beads(w + .09, .0049, boil * (1. - .55 * thick) * (.25 + .8 * brim), 3.4);
    c = mix(c, ${lin(0xe0746c)}, max(b3.w * .5, b.w * smoothstep(.5, .95, length(b.xy)) * .55) * (1. - .75 * thick)); c = mix(c, c * 1.5 + ${lin(0x8c1420)} * .12, b2.w * smoothstep(.2, .95, length(b2.xy)) * .6);
    vec2 q = clamp(vec2(A.r - X.r, A.r - Z.r) / (e * 1000.) * fade, -1., 1.), s = ripple(vG) * mix(.05, .016, thick) + (texture2D(slopes, vG / .17 * 1.3 + vec2(.006, .004) * t).rg - .5) * .34 + (texture2D(slopes, vG / .17 * .55 - vec2(.005, .003) * t).rg - .5) * .2;
    lie = vec3(-q.x + s.x, 0., -q.y + s.y) - vec3(b.x, 0., b.y) * b.w * .55 - vec3(b2.x, 0., b2.y) * b2.w * mix(.6, .8, thick) - vec3(b3.x, 0., b3.y) * b3.w * .4;
    float coal = smoothstep(.25, 1., bitter * (1.1 + .7 * brim) + (G.r - .5) * .4 * bitter); c = mix(c, ${lin(0x150a08)}, coal); gloss = mix(.07, .6, coal); film = (1. - .85 * coal) * edge; diffuseColor = vec4(c, edge * mix(mix(.55, .93, deep), .98, max(thick, coal)));`,
  light: "vec3 m = mirror(normal, eye, .13) * sheen(normal, eye, .022) * vec3(1., .7, .62) * film; totalEmissiveRadiance += m + diffuseColor.rgb * mix(.34, .2, thick) * (1. - bitter); diffuseColor.a = max(diffuseColor.a, min(1., (m.r + m.g) * .7) * step(.3, diffuseColor.a));",
});
// A crushed berry: its skin swims in its juice. And the green on top.
const rosemary = () => mesh((b) => apart(671, () => {
  const stem = [[-0.052, 0.004, 0.016], [-0.03, 0.007, 0.004], [-0.004, 0.0085, -0.004], [0.024, 0.0075, -0.004], [0.05, 0.005, 0.006]], at = (u) => { const f = u * (stem.length - 1), i = min(stem.length - 2, floor(f)), k = f - i; return stem[i].map((v, j) => v + (stem[i + 1][j] - v) * k); };
  for (let i = 0; i < 10; i++) b.rod("plain", 0x7a6a3a, ...at(i / 10), ...at((i + 1) / 10), 0.0013, 5);
  for (let i = 0; i < 44; i++) { const u = 0.03 + (i / 44) * 0.96, [x, y, z] = at(u), a = i * 2.4 + wob(0.5), l = 0.0165 * (0.62 + 0.38 * sin(u * P)) + wob(0.003), dx = 0.62 * l, r = l * 0.78; b.rod("plain", [0x4f7a3c, 0x3d6431, 0x68924c, 0x587f48][i % 4], x, y, z, x + dx, y + max(-0.1, sin(a)) * r + 0.001, z + cos(a) * r, 0.00125, 4, 0.0005); }
}));

// ---------- shapes ----------
const round = (r, n) => { const g = new T.PlaneGeometry(r * 2, r * 2, n, n).rotateX(-P / 2), p = g.attributes.position, i = g.index.array, keep = []; for (let k = 0; k < i.length; k += 3) if ([0, 1, 2].some((c) => hypot(p.getX(i[k + c]), p.getZ(i[k + c])) < r)) keep.push(i[k], i[k + 1], i[k + 2]); g.setIndex(keep); return g; };
// How they lie on his plate: six around, three on top of them. [x, y, z, how turned, how it leans]. They are a little larger there, and so is the whole portion. ROUND: this plate is smaller than the one for the eggs: it looks full.
const MORE = 1.14, ROUND = 0.86, HEAP = [...Array.from({ length: 6 }, (_, i) => { const a = i * 1.047 + 0.3; return [cos(a) * 57, 0, sin(a) * 52, -a + 0.5 * sin(i * 2.7), 0.06 * sin(i * 3.1)]; }), [6, 33, -23, 0.6, 0.14], [-23, 32, 15, 2.2, -0.12], [26, 32.5, 17, -0.8, 0.1]];
// And what has splashed beside the puddle under them: [x, z, how wide].
const SPLASH = [[104, 46, 15], [121, 58, 9], [-98, -40, 13], [-44, 104, 11]];
// The fresh berries: three lie on the meat, where it holds them, six beside it. [x, y, z, which one]. TWIG: so high over the plate lies the rosemary: on top of all of it.
const TWIG = 0.076, FRESH = [[-10, 82, -2, 0], [-42, 52, -33, 1], [57, 54, -40, 2], [-66, 9.5, 46, 3], [74, 9.5, 33, 4], [10, 9.5, 82, 5], [-12, 9.5, -84, 6], [-84, 9.5, -8, 7], [58, 9.5, 66, 8]];

// ---------- what can be heard ----------
more(({ tone, hiss, rnd: r, sfx, echo }) => ({
  // The pan is jerked up: iron on iron, and everything in it takes off.
  "skewer-jerk"(t, v) { hiss(t, 0.1, 1300, 0.34 * v, { attack: 0.01, q: 1.1, bend: 1.5 }); for (const f of [312, 498, 871]) tone(f * r(0.98, 1.02), t, 0.22, 0.05 * v, "sine", sfx(), 0.002); hiss(t + 0.05, 0.34, 460, 0.42 * v, { attack: 0.08, bend: 2.6, q: 0.8 }); tone(118, t, 0.08, 0.34 * v, "sine", sfx(), 0.002, 0.7); },
  "skewer-hop"(t, v) { tone(132, t, 0.06, 0.24 * v, "sine", sfx(), 0.002, 0.7); hiss(t, 0.07, 1700, 0.2 * v, { attack: 0.008 }); },
  // One piece after the other comes down in the fat.
  "skewer-slap"(t, v) { const f = r(0.86, 1.2); tone(116 * f, t, 0.09, 0.5 * v, "sine", sfx(), 0.001, 0.55); tone(232 * f, t, 0.045, 0.2 * v, "triangle", sfx(), 0.001, 0.6); hiss(t, 0.035, 1100 * f, 0.5 * v, { q: 0.7 }); hiss(t + 0.01, 0.42, 4400 * f, 0.34 * v, { attack: 0.01, bend: 0.7, q: 0.45 }); for (let i = 0; i < 3; i++) hiss(t + 0.03 + r(0, 0.25), 0.012, r(2800, 6200), 0.16 * v); },
  // They let go of the iron and dance in the fat.
  "skewer-dance"(t, v) { for (let i = 0; i < 4; i++) hiss(t + r(0, 0.16), 0.016, r(2600, 5200), 0.34 * v, { q: 0.9 }); tone(r(150, 190), t + r(0, 0.05), 0.04, 0.16 * v, "sine", sfx(), 0.001, 0.7); },
  "skewer-drop"(t, v) { tone(r(900, 1250), t, 0.03, 0.09 * v, "triangle", sfx(), 0.001, 0.7); hiss(t, 0.014, 2600, 0.12 * v); },
  // A berry gives way: a small wet knock, every next one a step higher.
  "skewer-pop"(t, v, i = 0) { const f = [330, 370, 415, 440, 494, 554, 587, 659, 740, 831, 880, 988][min(11, i)]; tone(f, t, 0.07, 0.3 * v, "sine", sfx(), 0.001, 1.6); tone(f * 0.5, t, 0.05, 0.3 * v, "sine", sfx(), 0.001, 0.6); hiss(t, 0.05, 1500, 0.5 * v, { q: 0.8, bend: 0.7 }); hiss(t + 0.02, 0.2, 4600, 0.22 * v, { attack: 0.01, bend: 0.6 }); },
  // The juice is a sauce now.
  "skewer-thick"(t, v) { for (const [f, d] of [[294, 0], [440, 0.09]]) { tone(f, t + d, 0.6, 0.09 * v, "sine", sfx(), 0.006).connect(echo()); tone(f * 2, t + d, 0.2, 0.03 * v, "triangle", sfx(), 0.004); } },
  // All of it goes over the rim on to his plate.
  "skewer-off"(t, v) { hiss(t, 0.4, 1700, 0.24 * v, { attack: 0.07, bend: 0.6, q: 0.7 }); for (let i = 0; i < 6; i++) tone(r(120, 180), t + 0.12 + i * 0.045, 0.07, 0.2 * v, "sine", sfx(), 0.002, 0.6); hiss(t + 0.24, 0.3, 700, 0.24 * v, { type: "lowpass", attack: 0.05, bend: 0.6 }); },
}));
tune({ syrup: { air: ["bandpass", 420, 1100, 0.9, 0.2], tones: [["sine", 96, 150, 0.03]] } });

// ---------- his hands at it ----------
export function cook(K, o) {
  const { k, S, F } = K, q = begin({ soft: o.first, brief: o.brief, dice: o.dice || Math.random }), a0 = FIRES[MAIN], map = net(N), paints = [seared(), red(), sauce(), grease("greasemeat", NET), sauce()], [flesh, skin, juice, fat, pool] = paints;
  // ---------- what stands there ----------
  const skillet = K.skillet(), { g: pan, home, holds } = skillet, L = Object.assign(skillet.L, { dz: 0, hot: 1, fizz: 1 }); K.fire(MAIN, 0.9, "pan"); K.cover(SIDE);
  for (const m of [juice, fat]) m.userData.uni.sheet.value = map.tex;
  const floor3 = inside(fat), wet = new T.Mesh(round(EDGE * M * 0.985, 64), juice), meat = flock(morsel(0, 9), flesh, MANY, SIDES), berries = flock(berry(7), skin, BERRY.many, [["kind", 2]]);
  floor3.position.y = PAN.bed; wet.position.y = PAN.bed + 0.0009; wet.renderOrder = 2; wet.frustumCulled = false; wet.receiveShadow = true; pan.add(floor3, wet, meat.m, berries.m); meat.m.position.y = berries.m.position.y = PAN.bed;
  const dish = plate(), small = plate({ n: 30 }); dish.scale.set(ROUND, 1, ROUND); K.solid(small).scale(ROUND, 1, ROUND); const wood = board(), ladle = wooden(), green = rosemary(), serving = new T.Group(), puddle = net(N), pond = new T.Mesh(wet.geometry, pool);
  K.stands(dish, FIRES[SIDE] + 0.03, STAND, 0.03); K.put(wood); wood.visible = false; wood.scale.set(0.9, 0.8, 0.82); K.put(ladle.g); K.put(serving); serving.add(pond, green); pond.visible = green.visible = false; pond.renderOrder = 2; pond.frustumCulled = false; pool.userData.uni.sheet.value = puddle.tex; Object.assign(pool.userData.uni.thick, { value: 1 }); pool.userData.uni.fade.value = 0;
  const top = flock(berry(6), skin, FRESH.length, [["kind", 2]]); serving.add(top.m); FRESH.forEach((_, i) => top.tell("kind", i, [(i * 0.618 + 0.4) % 1, 0]));
  const shape = q.meat.map((_, i) => ({ s: V(HALF[0], HALF[1], HALF[2]).multiplyScalar(M * (0.94 + 0.13 * ((i * 0.618) % 1))), coat: 0, hop: 9, skip: 9, rest: 0, way: 0, seed: (i * 0.381 + 0.07) % 1 })), pips = Array.from({ length: BERRY.many }, (_, i) => ({ seed: (i * 0.618) % 1, yaw: i * 2.4, roll: 0, x: 0, z: 0 }));
  // The others of his order are like his own one: what they know of themselves is told when he is through.
  const place = (list) => list.map(([p, r, s]) => { const g = new T.Object3D(); g.position.copy(p); g.quaternion.copy(r); g.scale.copy(s); return g; }), heap = HEAP.map(([x, y, z, yaw, lean], i) => [V(x * M, PLATE.deep + (HALF[1] * MORE * (i < 6 ? 1 : 1.04) + y) * M, z * M), EU(lean, yaw, lean * 0.7), V().copy(shape[i].s).multiplyScalar(MORE)]), few = FRESH.map(([x, y, z, i]) => [V(x * M, PLATE.deep + y * M, z * M), EU(0.5 * sin(i * 2), i * 1.3, 0.6 * cos(i)), V(1, 1, 1).multiplyScalar(0.0104)]);
  const mine = place(heap), geoM = morsel(0, 4), geoB = berry(4); for (const [name, n] of SIDES) geoM.setAttribute(name, new T.InstancedBufferAttribute(new Float32Array(MANY * n), n)); geoB.setAttribute("kind", new T.InstancedBufferAttribute(new Float32Array(FRESH.flatMap((_, i) => [(i * 0.618 + 0.4) % 1, 0])), 2));
  const many = K.crowd([{ geo: K.solid(small), mat: K.solid(dish, true) }, { geo: round(EDGE * M * 0.985, 22), mat: pool, y: PLATE.deep + 0.0006, order: 2 }, { geo: geoM, mat: flesh, each: mine }, { geo: geoB, mat: skin, each: place(few) }, { geo: K.solid(green), mat: K.solid(green, true), y: PLATE.deep + TWIG }]);
  k.drops.push(() => { for (const m of paints) back(m); map.tex.dispose(); puddle.tex.dispose(); });

  // ---------- where everything is ----------
  const at = V(), at2 = V(), q0 = new T.Quaternion(), q1 = new T.Quaternion(), X = V(1, 0, 0), Y = V(0, 1, 0), Z = V(0, 0, 1);
  // A point of the world over the floor of the pan as it stands on the fire, and a place in it as it is just now.
  const rests = (x, z, y = 0, to = V()) => to.set(x * M, PAN.bed + y * M, z * M).applyQuaternion(F.q).add(home), within = (x, z, y = 14) => pan.localToWorld(at.set(x * M, PAN.bed + y * M, z * M));
  // Nobody lays it on its two ends: the hot fat browns them, and they stay a little behind the rest.
  const ends = (p, far = 0) => (0.74 + 0.12 * ((p.i * 0.618 + far * 0.5) % 1)) * (p.sides[0] + p.sides[1] + p.sides[2] + p.sides[3]) / 4;
  const tall = (side) => (side < 2 ? HALF[1] : HALF[2]), lies = (to, yaw, roll, flip = 0) => to.setFromAxisAngle(Y, yaw).multiply(q1.setFromAxisAngle(Z, flip)).multiply(q1.setFromAxisAngle(X, roll));
  const jig = (v) => { const u = v.skip / 0.13; return u < 1 ? 4 * u * (1 - u) : 0; };
  let jerk = null, loose = null, taken = false;
  function pose() {
    skillet.pose(); pan.position.addScaledVector(F.h, L.dz); pan.updateMatrixWorld(true); if (taken) return;
    q.meat.forEach((p, i) => {
      const v = shape[i], a = p.air;
      if (a) {
        // It flies through his kitchen and not with the pan: from where it was when it left.
        const u = clamp(a.t / a.last); rests(a.x, a.z, tall(a.next), at2);
        if (a.in) { const w = slides(a, tall(p.down), at2, at, 0.6); lies(q0, p.yaw, laid(p.down)); q0.premultiply(q1.setFromAxisAngle(Z, -L.steep * (1 - w) - 0.5 * sin(w * P))); }
        else { a.from ??= within(p.x, p.z, tall(p.down)).clone(); at.lerpVectors(a.from, at2, u).addScaledVector(UP, 4 * a.high * u * (1 - u)); lies(q0, p.yaw + a.spin * u, laid(p.down) + a.roll * u, (a.flip || 0) * 2 * P * u); }
        pan.worldToLocal(at); at.y -= PAN.bed; q0.premultiply(q1.copy(pan.quaternion).invert().multiply(F.q)); v.hop = 0;
      } else { at.set(p.x * M, tall(p.down) * M * (1 - 0.06 * hump(v.hop, 0, 0.03, 0.12)) + 0.0045 * abs(sin(v.hop * 26)) * exp(-v.hop * 16) + 0.0055 * jig(v), p.z * M); lies(q0, p.yaw + 0.06 * v.way * jig(v), laid(p.down) + 0.11 * v.way * jig(v)); }
      meat.put(i, at, q0, v.s); meat.tell("side0", i, [p.sides[0], p.sides[1], ends(p), ends(p, 1)]); meat.tell("side1", i, [p.sides[2], p.sides[3], v.coat, v.seed]);
    });
    q.berries.forEach((b, i) => {
      const v = pips[i];
      const dx = b.x - v.x, dz = b.z - v.z, d = hypot(dx, dz); v.x = b.x; v.z = b.z; if (d < 40) v.roll += d / b.r;
      // What is left of a crushed one is a skin.
      const f = b.whole ? 0 : b.flat, s = b.r * M; at.set(b.x * M, (b.r * (1 - 0.86 * f) + (b.whole ? 0 : 1.2)) * M, b.z * M); if (b.t < 0) { at.y += PAN.bed; pan.localToWorld(at2.copy(at)); slides({ t: b.t + LIP.slide + LIP.fall, far: b.far, z0: b.z0 }, b.r, at2.clone(), at, 1); v.roll = -clamp(1 + b.t / 0.4) * b.far / b.r; pan.worldToLocal(at); at.y -= PAN.bed; }
      q0.setFromAxisAngle(at2.set(dz, 0, -dx).normalize().lengthSq() > 0.5 && d > 0.02 ? at2 : X, v.roll * (1 - f)).multiply(q1.setFromAxisAngle(Y, v.yaw)); if (f) q0.setFromAxisAngle(Y, v.yaw); berries.put(i, at, q0, at2.set(s * (1 + 0.42 * f), s * (1 - 0.8 * f), s * (1 + 0.3 * f))); berries.tell("kind", i, [v.seed, f * (1 + q.bitter)]);
    });
  }
  // The sauce as it lies: under a piece it is as high as around it, or one would see the iron beside the meat.
  const H = new Float32Array(N * N), G = new Float32Array(N * N);
  function lay() {
    G.fill(0); H.set(q.s);
    for (const p of q.meat) { if (p.air || taken) continue; for (let j = max(0, floor((p.z - 30 + EDGE) / CELL)); j <= min(N - 1, floor((p.z + 30 + EDGE) / CELL)); j++) for (let i = max(0, floor((p.x - 30 + EDGE) / CELL)); i <= min(N - 1, floor((p.x + 30 + EDGE) / CELL)); i++) { const d = hypot((i + 0.5) * CELL - EDGE - p.x, (j + 0.5) * CELL - EDGE - p.z); G[j * N + i] = max(G[j * N + i], clamp((25 - d) / 8) * 11); } }
    if (q.juice > 0) for (let k2 = 0; k2 < 2; k2++) for (let n = N; n < N * N - N; n++) if (q.solid[n] && !q.wall[n]) { const v = [H[n - 1], H[n + 1], H[n - N], H[n + N]]; H[n] = max(...v) * 0.96; }
    for (let n = 0; n < N * N; n++) map.put(n, H[n], 0, 0, H[n] + G[n]); map.done();
  }

  // ---------- what goes on by itself ----------
  const jet = { puff: 0, blub: 0 }; let pops = 0, hush = 0;
  function heard(on) {
    for (const [e, p, first] of on) {
      if (e === "lands") { k.play("skewer-slap", first ? 0.6 : 0.85); within(p.x, p.z, 6); K.spit(at, q.juice > 0 ? 4 : 5, 0.8, q.juice > 0 ? [0.8, 0.06, 0.1] : undefined); K.steam.add(at2.copy(at).addScaledVector(UP, 0.02), rnd(0.07, 0.12), rnd(0.3, 0.55) * S.fog, 0, rnd(1, 1.6)); S.flash = max(S.flash, 0.7); L.dip = 1; }
      else if (e === "down") { k.jolt(0.2, UP); k.buzz(12); S.gust[MAIN] = max(S.gust[MAIN], 0.5); }
      else if (e === "drops") k.play("skewer-drop", 0.8);
      else if (e === "bursts") { k.play("skewer-pop", 0.9, pops++); k.buzz(7); within(p.x, p.z, 10); K.spit(at, 7, 0.75, [0.85, 0.05, 0.1]); K.steam.add(at2.copy(at).addScaledVector(UP, 0.02), rnd(0.07, 0.11), rnd(0.35, 0.55), 0, rnd(1, 1.5)); S.flash = max(S.flash, 0.5); }
      else if (e === "thick") k.play("skewer-thick", 0.9);
    }
  }
  k.alive.push((t, dt) => {
    const e = 1 - exp(-dt * 12); for (const m of paints) m.userData.uni.t.value = t % 131;
    if (jerk) moves(dt);
    L.dip = max(0, (L.dip || 0) - dt * 7); L.lift += ((jerk?.lift || 0) - 0.004 * L.dip - L.lift) * (jerk ? 1 : e); L.dz += ((jerk?.dz || 0) - L.dz) * (jerk ? 1 : e);
    if (!taken) heard(fry(q, dt, [L.tx, L.tz]));
    shape.forEach((v, i) => { v.hop += dt; v.skip += dt; const want = q.meat[i].coat; v.coat += (want - v.coat) * (1 - exp(-dt * 7)); });
    // What is brown below lets go of the iron, and the fat makes it dance: so he sees and hears that they want to be thrown. What burns sticks to it, and lies still again.
    if (ripe() && !jerk) shape.forEach((v, i) => { const m = q.meat[i].sides[q.meat[i].down]; if ((v.rest -= dt) > 0 || m > DARK) return; v.rest = rnd(0.2, 0.5) + 0.9 * clamp((m - 1.15) / (DARK - 1.15)); v.skip = 0; v.way = rnd(-1, 1); within(q.meat[i].x, q.meat[i].z, 3); K.spit(at, 2, 0.7); if (i % 3 === 0) k.play("skewer-dance", 0.5); }); else for (const v of shape) v.rest = rnd(0, 0.3);
    pose(); if (!taken) lay();
    const air = q.flying / MANY, sear = q.juice > 0 ? 0 : 1, b = clamp(below(q) / 1.1), burns = sear * clamp((below(q) - 1.15) / 0.6) + q.bitter; hush += ((L.hot ? 1 : 0.12) - hush) * (1 - exp(-dt * 5));
    L.fizz = hush * (0.75 + 0.3 * S.flash) * (1 - 0.6 * air); fat.userData.uni.fizz.value = L.fizz; flesh.userData.uni.fry.value = L.fizz * sear; Object.assign(flesh.userData.uni.level, { value: q.juice > 0 ? 0.0024 * clamp(q.juice * 2) : 0 }); flesh.userData.uni.thick.value = 0.35 + 0.65 * q.thick; flesh.userData.uni.hue.value.setRGB(0.24 - 0.11 * q.thick - 0.08 * q.bitter, 0.012, 0.022 * (1 - q.bitter));
    juice.userData.uni.thick.value = ease(q.thick); juice.userData.uni.bitter.value = pool.userData.uni.bitter.value = q.bitter; juice.userData.uni.boil.value = hush * clamp(q.juice * 2) * (1 - 0.35 * q.thick);
    if ((jet.puff -= dt) < 0 && hush > 0.2) { jet.puff = (q.juice > 0 ? 0.09 : 0.12) * (1 - 0.45 * clamp(burns)); const a = rnd(0, 7), r = sqrt(Math.random()) * 105; K.steam.add(at2.copy(within(cos(a) * r, sin(a) * r, 20)), rnd(0.08, 0.14), (0.16 + 0.34 * sear * (1 - b) + 0.3 * clamp(q.juice * 2) * (1 - 0.6 * q.thick) + 0.75 * burns) * S.fog * hush, clamp(burns * 1.3) * 0.92, rnd(0.8, 1.3) + 0.5 * burns); }
    if (!taken && Math.random() < dt * (14 * sear + 9) * hush * (1 - air)) { const a = rnd(0, 7), r = rnd(20, 125); K.spit(within(cos(a) * r, sin(a) * r, 4), 1, 0.45 + 0.3 * S.flash, q.juice > 0 ? [0.8, 0.08, 0.1] : undefined); }
    if (q.juice > 0.2 && (jet.blub -= dt) < 0) { jet.blub = rnd(0.1, 0.24) * (1 + q.thick); k.play("cook-blub", 0.28 * hush, rnd(0.2, 0.9)); }
    voice("fry", hush * (sear * (0.5 + 0.3 * b) * (1 - 0.75 * air) + 0.45 * S.flash + 0.14 * (1 - sear)), clamp(0.12 + 0.5 * b * sear + 0.4 * burns), 0); if (q.juice > 0) voice("syrup", hush * clamp(q.juice * 1.4) * 0.5, clamp(0.7 - 0.5 * q.thick), 1);
  });

  // ---------- the flick ----------
  // The pan dips, goes up with a jerk and lets go of them; then it is under them again before they come down.
  function jerks(fast) { jerk = { t: 0, fast, off: false, lift: 0, dz: 0, tz: 0, last: k.thumb.y }; }
  function moves(dt) {
    const j = jerk; j.t += dt; const t = j.t, v = clamp(j.fast / 1100, 0.3, 1.25); if (k.thumb.down && !j.off) { j.fast = max(j.fast, (0.9 * (j.last - k.thumb.y)) / max(dt, 0.008)); j.last = k.thumb.y; }
    j.lift = 0.062 * v * hump(t, 0.04, 0.13, 0.36); j.tz = -0.5 * v * hump(t, 0, 0.055, 0.12) + 0.72 * v * hump(t, 0.07, 0.15, 0.34); j.dz = -0.034 * v * hump(t, 0, 0.06, 0.15) + 0.03 * v * hump(t, 0.1, 0.17, 0.36);
    if (!j.off && t > 0.1) { j.off = true; pose(); const big = toss(q, j.fast) && q.meat.some((p) => p.air.high > 0.06); k.play(big ? "skewer-jerk" : "skewer-hop"); k.buzz(big ? 9 : 5); if (big) { S.gust[MAIN] = 1.25; k.jolt(0.12, UP); loose = 0; for (let i = 0; i < 10; i++) { const a = rnd(0, 7), r = rnd(20, 120); K.spit(within(cos(a) * r, sin(a) * r, 8), 1, 1.3, q.juice > 0 ? [0.85, 0.06, 0.1] : undefined); } } }
    if (t > 0.42) jerk = null;
  }
  // The thumb holds the pan, until() says when that is over. ripe(): now a good hand throws them.
  const eye = V(), look = V();
  function* throws(view, until, ripe) {
    const { thumb } = k, h = grip();
    for (;;) {
      const dt = yield; hold(h, dt, thumb); const e = 1 - exp(-dt * 12);
      L.tx += (0.34 * h.lean[0] - L.tx) * e; L.tz += (0.3 * max(-0.6, h.lean[1]) + (jerk?.tz || 0) - L.tz) * (jerk ? 1 - exp(-dt * 60) : e); holds(jerk ? 60 : 30);
      if (h.fast && !jerk && !q.flying) jerks(h.fast);
      // His eyes go up with them.
      const up = q.flying ? q.meat.reduce((a, p) => (p.air && !p.air.in ? max(a, 4 * p.air.high * clamp(p.air.t / p.air.last) * (1 - clamp(p.air.t / p.air.last))) : a), 0) : 0; k.stand(eye.copy(view.p).addScaledVector(UP, 0.12 * up), look.copy(view.at).addScaledVector(UP, 0.42 * up), 9);
      const x = k.W * 0.5, y = k.H * 0.74; k.want = ripe() && !jerk && !q.flying ? { how: "swipe", kind: "toss", sec: 1.05, quiet: K.hush(below(q) > DARK * 0.9 || q.bitter > 0), path: [[x, y], [x, k.H * 0.28]], next: thumb.down ? [thumb.x, h.spent ? thumb.y + 60 : thumb.y - 150] : [x, y] } : null;
      if (until()) break;
    }
    k.want = null;
  }

  // All of them are brown below.
  const ripe = () => q.phase === "meat" && !q.flying && below(q) >= RIPE;

  // ---------- down the board ----------
  // It comes in from his left with its edge over the rim of the pan, he lifts its other end, and everything slides into the pan. u: from 0 to 1 and out of the picture again.
  function tips(u) {
    const come = ease(clamp(u / 0.26)), go = ease(clamp((u - 0.74) / 0.26)), away = 1 - come + go, lift = ease(span(u, 0.16, 0.44)) * (1 - 0.7 * go); wood.visible = u > 0 && u < 1; L.steep = 0.06 + LIP.steep * lift; L.away = away;
    const w = BOARD.w * 0.45, c = cos(L.steep), s2 = sin(L.steep); wood.position.copy(rests(LIP.x - 260 * away, 2, LIP.high - 8 + 14 * away, at2)).addScaledVector(F.u, -w * c - 0.018 * s2).addScaledVector(UP, w * s2 - 0.018 * c); wood.quaternion.copy(F.q).multiply(EU(0, P, L.steep)); wood.updateMatrixWorld(true);
    K.grab(k.left, wood.localToWorld(at2.set(BOARD.w / 2 + 0.05, BOARD.high * 0.5, 0)).clone(), V().copy(F.u).multiplyScalar(c).addScaledVector(UP, -s2), 44);
  }
  // Where a thing is that lies on it: first on its place there, then down to the edge, then in an arc into the pan. Returns how far it has fallen.
  function slides({ t, far, z0 }, high, goal, to, arc) {
    const u = clamp(t / LIP.slide), w = clamp((t - LIP.slide) / LIP.fall), d = far * (1 - u * u), c = cos(L.steep), s2 = sin(L.steep); rests(LIP.x - 260 * (L.away || 0) - d * c + high * s2, z0, LIP.high + 14 * (L.away || 0) + d * s2 + high * c, to);
    if (w > 0) { const y = to.y; to.lerp(goal, w); to.y = y + (goal.y - y) * w * w + 0.03 * arc * w * (1 - w); } return w;
  }

  // ---------- the berries ----------
  // The spoon is so many points over his thumb: so he sees it, and what lies right under his thumb is crushed all the same.
  const AIM = 13;
  function* crushes() {
    const { thumb } = k; let t = 0, lift = 0.07, stab = null, goal = [36, 34], told = false; const p = V();
    pour(q); k.stand(K.view.pan.p, K.view.pan.at, 4.5); k.rest(8); L.tx = L.tz = 0;
    const spot = [64, 70];
    for (;;) {
      const dt = yield; t += dt; const e = 1 - exp(-dt * 12); L.tx *= 1 - e; L.tz *= 1 - e; if (t < 1.1) tips(t / 1.05); else if (wood.visible) { wood.visible = false; k.rest(9); }
      if (t > 0.4 && !told) { told = true; K.say("Раздавите ягоды ложкой"); }
      // Wherever his thumb comes down the spoon comes down as well, also when he has only touched the glass.
      if (thumb.down || thumb.hit) { const w = pan.worldToLocal(k.ray(thumb.x, thumb.y - AIM, rests(0, 0, 8, at2), UP)), x = w.x / M, z = w.z / M, r = hypot(x, z), s = r > FLOOR - 24 ? (FLOOR - 24) / r : 1; goal = [x * s, z * s]; if (thumb.hit) stab = goal; }
      const aim = stab || goal, low = (thumb.down || stab) && t > 0.3, far = hypot(aim[0] - spot[0], aim[1] - spot[1]), v = 1 - exp(-dt * (low ? 26 : 9)); spot[0] += (aim[0] - spot[0]) * v; spot[1] += (aim[1] - spot[1]) * v;
      lift += ((low ? (far < 46 ? 0.0135 : 0.045) : 0.062 + 0.004 * sin(k.clock() * 2)) - lift) * (1 - exp(-dt * (low ? 34 : 11)));
      const on = press(q, low && lift < 0.024 ? spot : null); if (on.length) { heard(on); lift = max(lift, 0.017); } if (stab && lift < 0.02 && far < 12) stab = null;
      K.wield(ladle, within(spot[0], spot[1], lift * 1000).clone(), { pot: { at: pan.position, r: 0.172, high: PAN.high + 0.012 }, yaw: -0.5, lean: 1.2, roll: 0.24, held: 0.262, stiff: 44 });
      const left = whole(q), near = left.map((b) => [hypot(b.x - spot[0], b.z - spot[1]), b]).sort((a, b) => a[0] - b[0])[0]?.[1]; if (near && t > 1) { const g = (b) => { const [x, y] = k.pixels(within(b.x, b.z, 8)); return [clamp(x, 40, k.W - 90), clamp(y + AIM, 60, k.H - 24)]; }, a = g(near), z = g(left.find((b) => b !== near && hypot(b.x - near.x, b.z - near.z) > 50) || near); k.want = { how: "swipe", kind: "crush", sec: 1.1, quiet: K.hush(), path: [a, abs(a[0] - z[0]) + abs(a[1] - z[1]) < 20 ? [a[0] + 40, a[1]] : z], next: a }; } else k.want = null;
      if (q.phase !== "berries") break;
    }
    k.want = null; wood.visible = false; const p1 = ladle.g.position.clone();
    k.rest(10); yield* over(0.16, (u) => { K.wield(ladle, p.copy(p1).addScaledVector(UP, 0.13 * u).addScaledVector(F.u, 0.16 * u).addScaledVector(F.h, 0.1 * u), { yaw: -0.5, lean: 1.2, held: 0.262, stiff: 44 }); }); ladle.g.visible = false; k.rest(12);
  }

  const view = K.look(a0, 0, [-0.02, 0.318, 0.305], [0.022, 0.05, 0.006]), last = view;
  return {
    view,
    log: () => ({ throws: q.throws, black: +q.black.toFixed(3), bitter: +q.bitter.toFixed(3) }),
    now: { q, L, pan, meat, berries, juice, flesh },
    *own() {
      // Raw meat meets hot iron. A trained hand has done that already.
      if (q.good < 1) { tip(q); let t = 0; tips(0.001); k.later(0.5, () => k.play("roast-lay", 0.9)); k.alive.push((_, dt) => { if (t > 1.2) return; if ((t += dt) < 1.2) tips(t / 1.15); else { wood.visible = false; k.rest(9); k.busy(k.right); } }); }
      pose(); lay(); let told = 0;
      const turns = ["Пора! Подбросьте: смахните вверх", "Ещё раз: бока пока сырые", "И ещё раз: сырой бок вверху"], good0 = q.good;
      yield* throws(view, () => {
        if (!told && q.t > 0.8) { told = 1; K.say("Смотрите на мясо: снизу оно румянится"); }
        // As soon as he has thrown them the line is gone, and it comes again with the next side that is brown.
        if (q.flying && told === 2) { told = 1; k.line(null); } else if (told === 1 && ripe()) { told = 2; K.say(turns[min(2, q.good - good0)]); }
        return q.phase !== "meat" && !jerk;
      }, ripe);
      if (q.phase === "gone") { q.on = false; return worth(q); }
      yield* crushes();
      k.stand(last.p, last.at, 4); let said = false, tossed = false;
      yield* throws(last, () => { if (q.thick > 0.86 && !said) { said = true; K.say("Соус загустел: подбросьте ещё раз"); } if (clings(q) && q.flying) tossed = true; return (tossed && !q.flying && !jerk) || q.phase === "gone"; }, () => clings(q) && q.thick >= 0.97);
      q.on = false; return worth(q);
    },
    // Over the rim of the pan on to his plate: the pieces one after the other, and the sauce with them.
    *plate() {
      const give = { p: K.at(a0 - 0.01, TOP + 0.44, 0.63), at: K.at(a0 + 0.02, TOP + 0.03, 0.2) }, to = K.at(a0 + 0.01, TOP - 0.005, 0.37), from = dish.position.clone(), t0 = [L.tx, L.tz], carry = () => K.holds(k.left, dish.position, PLATE.r * ROUND, -1, 34);
      jerk = null; k.stand(give.p, give.at, 6); k.play("hand-lift", 0.6); S.fog = 0.6; L.hot = 0; K.fire(MAIN, 0.4); k.line(null);
      yield* over(0.34, (u) => { const w = ease(u); L.tx = t0[0] * (1 - w); L.tz = t0[1] + (1 - t0[1]) * w; L.out = 0.92 * w; pose(); dish.position.lerpVectors(from, to, w).addScaledVector(UP, 0.05 * sin(w * P)); holds(40); carry(); });
      // From now on plate and food are one thing.
      serving.position.copy(to); serving.quaternion.copy(F.q); serving.updateMatrixWorld(true); serving.attach(dish); taken = true; k.play("skewer-off");
      const start = q.meat.map((p, i) => { const m = new T.Matrix4(), r = [V(), new T.Quaternion(), V()]; meat.m.getMatrixAt(i, m); m.premultiply(meat.m.matrixWorld).premultiply(serving.matrixWorld.clone().invert()).decompose(...r); return { p: r[0], q: r[1], low: p.z }; }), order = start.map((_, i) => i).sort((a, b) => start[b].low - start[a].low);
      // Whatever has become black looks at him.
      q.meat.forEach((p, i) => { const top = p.sides.indexOf(max(...p.sides)), on = top ^ 1; heap[i][0].y += (tall(on) - HALF[1]) * MORE * M; heap[i][1].multiply(q1.setFromAxisAngle(X, laid(on))); });
      serving.add(meat.m); meat.m.position.set(0, 0, 0); flesh.userData.uni.level.value = 0; berries.m.visible = false; pond.visible = true; pond.position.y = PLATE.deep + 0.0006;
      // The pool on his plate: wide between the pieces, and a tongue of it where it has run.
      for (let j = 0, n = 0; j < N; j++) for (let i = 0; i < N; i++, n++) { const x = (i + 0.5) * CELL - EDGE, z = (j + 0.5) * CELL - EDGE; const a = Math.atan2(z, x), r = hypot(x, z * 1.08) / (84 + 13 * sin(a * 2 + 0.7) + 9 * sin(a * 3 - 1.1) + 6 * sin(a * 5 + 2)); let h = 3.1 * (1 - r ** 3); for (const [u, v, w] of SPLASH) h = max(h, 2.6 * (1 - ((x - u) ** 2 + (z - v) ** 2) / (w * w))); puddle.put(n, q.juice > 0.3 ? 2.9 * (1 - exp(-max(0, h) * 1.1)) : 0, 0, 0, 0); } puddle.done();
      const p = V(), size = V(), r = new T.Quaternion(), heard2 = new Set();
      yield* over(0.62, (u, t) => {
        juice.userData.uni.fade.value = 1 - ease(clamp(u * 1.5)); pool.userData.uni.fade.value = ease(clamp(u * 1.35 - 0.25)); L.out = 0.92 + 0.2 * sin(u * P); pose(); holds(40); carry();
        order.forEach((i, j) => { const w = clamp((t - j * 0.032) / 0.3), a = start[i], [b, c] = heap[i]; p.lerpVectors(a.p, b, w); p.y = a.p.y + (b.y - a.p.y) * w * w + 0.1 * w * (1 - w); r.slerpQuaternions(a.q, c, ease(w)); meat.put(i, p, r, size.copy(shape[i].s).multiplyScalar(1 + (MORE - 1) * ease(w))); if (w >= 1 && !heard2.has(i)) { heard2.add(i); if (heard2.size % 3 === 0) k.play("cook-plop", 0.35, 0.8); } });
      });
      juice.userData.uni.fade.value = 0; pool.userData.uni.fade.value = 1; k.jolt(0.15, UP); k.play("cook-clay", 0.5); S.flash = 0.4;
      yield* over(0.16, (u) => { L.out = 0.92 * (1 - u); L.tz = 1 - u; pose(); holds(30); });
    },
    // On his table fresh berries fall on it, and a twig of rosemary.
    *last() {
      k.play("cook-fall", 0.8); green.visible = true; const g0 = V(0.004, PLATE.deep + TWIG, 0.006), tilt = EU(0.05, 0.7, 0.04), starts = (i) => 0.14 + i * 0.045, FALL = 0.2; let n = 0;
      // It is over when the last berry lies there, or it would hang in the air.
      yield* over(starts(few.length - 1) + FALL, (_, t) => { const w = clamp(t / 0.24); green.position.copy(g0).addScaledVector(UP, 0.16 * (1 - w * w)); green.quaternion.copy(tilt); few.forEach(([p, r, s], i) => { const u = clamp((t - starts(i)) / FALL); if (u <= 0) return; if (i >= n) { n = i + 1; k.play("skewer-drop", 0.7); } top.put(i, at.copy(p).addScaledVector(UP, 0.15 * (1 - u * u)), r, s.x); }); });
    },
    g: serving, r: PLATE.r * ROUND, high: 0.06,
    // They are as brown as his own one, and lie the same way.
    copies(list) { many.set(list); mine.forEach((g, i) => { g.position.copy(heap[i][0]); g.quaternion.copy(heap[i][1]); }); const order = q.meat.map((p, i) => ({ p, i })); for (let n = 0; n < 8; n++) order.forEach(({ p, i }) => { geoM.attributes.side0.array.set([p.sides[0], p.sides[1], ends(p), ends(p, 1)], (n * MANY + i) * 4); geoM.attributes.side1.array.set([p.sides[2], p.sides[3], p.coat, (shape[i].seed + n * 0.13) % 1], (n * MANY + i) * 4); }); geoM.attributes.side0.needsUpdate = geoM.attributes.side1.needsUpdate = true; },
    comes: (list) => many.move(list),
  };
}
