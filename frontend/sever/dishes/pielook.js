// The apple pie: how it looks and what his hands do with it. The rules: pie.js, the honey: honeylook.js, his kitchen: ../kitchen.js.
import * as T from "three";
import { voice } from "../craftsound.js";
import { ease, hard, span } from "../deeds.js";
import { apart, rand } from "../dice.js";
import { back, dye, lin, ramp } from "../gloss.js";
import { TOP } from "../hob.js";
import { MAIN, SIDE, TABLE, over } from "../kitchen.js";
import { EU, mesh } from "../layers.js";
import { V } from "../palms.js";
import { more } from "../sound.js";
import { GOAL, IRON, LUMP, N, PIN, RINGS, ROUND, begin, edge, ring, roll, rounds, wide, worth } from "./pie.js";

const P = Math.PI, { sin, cos, max, min, abs, hypot, exp, floor, sqrt, atan2 } = Math, clamp = (v, a = 0, b = 1) => max(a, min(b, v)), M = 0.001, UP = V(0, 1, 0), rnd = (a, b) => a + Math.random() * (b - a), wob = (v) => (rand() - 0.5) * v;
// How thick the iron sheet is where the dough lies.
const IRONED = 0.004;

// ---------- paints ----------
// Dough, from raw to burnt. rest: where a point of it has been in the lump: what is in it goes along with it. data: how thick it is there, and how brown.
const pastry = () => dye("pastry", {
  uni: { glaze: 0, hot: 0 }, vertex: "attribute vec2 rest; attribute vec4 data; varying vec2 vR; varying vec4 vD; varying float vH;", place: "vR = rest; vD = data; vH = position.y;",
  head: "uniform float glaze, hot; varying vec2 vR; varying vec4 vD; varying float vH; float done = 0., wet = 0.; " + ramp("toast", [[0, 0xf4dfb0], [0.3, 0xf6d692], [0.62, 0xeeb85a], [0.95, 0xd98f34], [1.3, 0xb8641f], [1.7, 0x7a3a15], [2.2, 0x33190d], [2.8, 0x120a07]]),
  paint: `
    vec2 p = vR / .17; vec4 G = texture2D(hills, p * 1.7), H = texture2D(hills, p * 4.3 + .3), K = texture2D(hills, p * 9.1 + .7); float h = vD.x, b = vD.y;
    // Thin as paper the iron shines through, and then it tears.
    if (h < 2.2 + (K.r - .5) * .9 && h > 0. && h < 1.95 + (H.r - .5) * .5) discard;
    vec3 raw = mix(${lin(0xd2b075)}, ${lin(0xecd7a4)}, clamp(.15 + .55 * G.r + .4 * H.r, 0., 1.)); raw = mix(raw, ${lin(0xf0cf6a)}, smoothstep(.62, .8, H.g) * .55); raw = mix(raw, ${lin(0xfffaf0)}, smoothstep(.54, .76, G.g * .55 + H.b * .3 + K.g * .2) * .72 * vD.z); raw *= mix(.58, 1., smoothstep(.0, .008, vH)); raw = mix(raw, raw * vec3(.66, .55, .43), smoothstep(3., 1.9, h));
    float v = b * (.74 + .34 * G.r + .3 * (H.g - .35)) + .16 * smoothstep(.3, 1., b) * smoothstep(.62, .8, K.g); done = smoothstep(.04, .5, b); vec3 c = mix(raw, toast(v), done); c *= mix(1., .93 + .14 * H.r, done);
    vec2 s = (texture2D(slopes, p * 1.7).rg - .5) * mix(.2, .26, done) + (texture2D(slopes, p * 4.3 + .3).rg - .5) * mix(.2, .42, done) + (texture2D(slopes, p * 9.1 + .7).rg - .5) * mix(.08, .3, done); lie = vec3(s.x, 0., s.y); wet = glaze * (1. - .6 * smoothstep(1.5, 2.3, v)); gloss = mix(mix(.72, .5, done), .2, wet * .8); diffuseColor = vec4(c, 1.);`,
  light: "totalEmissiveRadiance += mirror(normal, eye, mix(.5, .16, wet)) * sheen(normal, eye, .05) * mix(.5, 1.1, wet) + diffuseColor.rgb * mix(vec3(.1, .085, .06), vec3(.16, .09, .03), done);",
});
// Flour: on the table, and on the iron under the dough.
const flour = (name, more2 = {}) => dye(name, { transparent: true, depthWrite: false, uni: { thick: 1 }, vertex: "varying vec3 vL;", place: "vL = position;", head: "uniform float thick; varying vec3 vL;", paint: `vec2 p = vL.xz / .17; vec4 G = texture2D(hills, p * .55 + .2), H = texture2D(hills, p * 1.9), K = texture2D(hills, p * 6.); float a = smoothstep(.42, .8, G.r * .62 + H.g * .3 + K.g * .2) * .85 + .5 * smoothstep(.74, .8, K.g) * smoothstep(.3, .6, G.r); diffuseColor = vec4(mix(${lin(0xf2e6cc)}, ${lin(0xfffaf0)}, K.r), a * thick * smoothstep(1., .72, length(vL.xz) / REACH)); gloss = .9;`, light: "totalEmissiveRadiance += diffuseColor.rgb * .1;", ...more2 });
const iron = () => dye("bakeiron", { vertex: "varying vec3 vL;", place: "vL = position;", head: "varying vec3 vL;", paint: `vec2 p = vL.xz / .17; vec4 G = texture2D(hills, p * .9), H = texture2D(hills, p * 3.1 + .3); vec3 c = mix(${lin(0x232224)}, ${lin(0x3a3634)}, G.r * .6 + H.r * .4); c = mix(c, ${lin(0x4a2f1c)}, smoothstep(.55, .8, G.g) * .5); vec2 s = (texture2D(slopes, p * 3.1).rg - .5) * .12; lie = vec3(s.x, 0., s.y); gloss = .42 + .2 * H.g; diffuseColor = vec4(c, 1.);`, light: "totalEmissiveRadiance += mirror(normal, eye, .4) * sheen(normal, eye, .06);" });

// ---------- the dough as a drawing ----------
// Its upper skin, its edge, and as much of its lower skin as one sees when its rim is turned over. Every row of it is a ring of his points: [which one, above 1 or below -1, so far beyond the edge].
const UNDER = 14, ROW = [...Array.from({ length: RINGS + 1 }, (_, i) => [i, 1, 0]), [RINGS, 0.5, 0.3], [RINGS, -0.5, 0.3], ...Array.from({ length: UNDER }, (_, i) => [RINGS - i, -1, 0])];
function crust(q, paint) {
  const n = ROW.length * ROUND, pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), rest = new Float32Array(n * 2), data = new Float32Array(n * 4), idx = [], g = new T.BufferGeometry();
  ROW.forEach(([i, s], r) => { for (let j = 0; j < ROUND; j++) { const a = r * ROUND + j, m = i * ROUND + j; rest[a * 2] = q.x[m] * M + (s < 0 ? 0.31 : 0); rest[a * 2 + 1] = q.z[m] * M; data[a * 4 + 2] = s > 0 ? 1 : 0.6; if (r < ROW.length - 1) { const b = a + ROUND, c = r * ROUND + ((j + 1) % ROUND), d = c + ROUND; if (r) idx.push(a, b, c); idx.push(c, b, d); } } });
  for (const [name, list, k] of [["position", pos, 3], ["normal", nor, 3], ["data", data, 4]]) g.setAttribute(name, new T.BufferAttribute(list, k).setUsage(T.DynamicDrawUsage)); g.setAttribute("rest", new T.BufferAttribute(rest, 2)); g.setIndex(idx);
  const m = new T.Mesh(g, paint); m.castShadow = m.receiveShadow = true; m.frustumCulled = false;
  // place(the point, its row, an array to write into at): where it is, in metres.
  return { m, data, draw(place) {
    for (let r = 0, a = 0; r < ROW.length; r++) for (let j = 0; j < ROUND; j++, a++) place(ROW[r][0] * ROUND + j, ROW[r], pos, a * 3, data, a * 4, r);
    for (let r = 0, a = 0; r < ROW.length; r++) for (let j = 0; j < ROUND; j++, a++) {
      const k = a * 3; if (!r) { nor[k] = nor[k + 2] = 0; nor[k + 1] = 1; continue; }
      const u = (r < ROW.length - 1 ? a + ROUND : a) * 3, v = (a - ROUND) * 3, e = (r * ROUND + ((j + 1) % ROUND)) * 3, f = (r * ROUND + ((j + ROUND - 1) % ROUND)) * 3, ax = pos[u] - pos[v], ay = pos[u + 1] - pos[v + 1], az = pos[u + 2] - pos[v + 2], bx = pos[e] - pos[f], by = pos[e + 1] - pos[f + 1], bz = pos[e + 2] - pos[f + 2], x = ay * bz - az * by, y = az * bx - ax * bz, z = ax * by - ay * bx, l = sqrt(x * x + y * y + z * z) || 1;
      nor[k] = x / l; nor[k + 1] = y / l; nor[k + 2] = z / l;
    }
    for (const name of ["position", "normal", "data"]) g.attributes[name].needsUpdate = true;
  } };
}
// The iron sheet: flat, with a low rim and two ears.
const sheet = (paint) => { const g = mesh((b) => { b.lathe("*metal", 0x3a3634, [[0, 0], [0.15, 0], [0.163, 0.0018], [0.169, 0.0066], [0.17, 0.0092], [0.1676, 0.0098], [0.164, 0.0062], [0.157, IRONED], [0, IRONED]], 0, 0, 0, 72); for (const s of [-1, 1]) b.ring("*metal", 0x3a3634, s * 0.176, 0.008, 0, 0.026, 0.0042, P / 2, 0, 0, 26, 8); }); g.traverse((m) => { if (m.isMesh) { m.material = paint; m.castShadow = m.receiveShadow = true; } }); return g; };
const disc = (r, n) => new T.CircleGeometry(r, n).rotateX(-P / 2);
// The pin lies along x. Its body turns, his hands have it by its two handles.
const PINNED = PIN.r * M, LONG = PIN.long * M;
function roller() {
  const g = new T.Group(), body = mesh((b) => { const l = LONG / 2; b.lathe("grain", 0xdcae74, [[0, -l], [PINNED * 0.8, -l], [PINNED * 0.96, -l + 0.004], [PINNED, -l + 0.012], [PINNED, l - 0.012], [PINNED * 0.96, l - 0.004], [PINNED * 0.8, l], [0, l]], 0, 0, 0, 34, 0, 0, P / 2); for (const s of [-1, 1]) b.lathe("grain", 0xb9783e, [[0, 0], [0.008, 0], [0.0088, 0.014], [0.0125, 0.03], [0.0132, 0.055], [0.0105, 0.078], [0, 0.083]], s * (l - 0.001), 0, 0, 18, 0, 0, -s * P / 2); });
  g.add(body); return { g, body, grip: LONG / 2 + 0.048 };
}

export function cook(K, o) {
  const { k, S } = K, q = begin({ soft: o.first, brief: o.brief, dice: o.dice || Math.random }), paints = [pastry(), flour("tableflour", { defines: { REACH: 0.34 } }), flour("ironflour", { defines: { REACH: 0.166 } }), iron()], [dough, dust, dusted, metal] = paints;
  // ---------- what stands there ----------
  K.cover(MAIN); K.cover(SIDE);
  // All of it lies on the iron sheet, and goes where that goes. pie: what is turned in the oven.
  const serving = new T.Group(), pie = new T.Group(), bed = K.at(TABLE.a, TOP, 0.005), skin = crust(q, dough), tray = sheet(metal), under = new T.Mesh(disc(0.163, 60), dusted), cloth = new T.Mesh(disc(0.34, 50), dust), pin = roller(), L = { bot: 0, lift: 0, push: 0, bulge: 0 };
  under.position.y = IRONED + 0.0002; under.renderOrder = 1; under.receiveShadow = true; skin.m.position.y = IRONED; pie.add(tray, under, skin.m); serving.add(pie); serving.position.copy(bed); serving.quaternion.copy(K.F.q); K.put(serving); cloth.position.copy(bed).y += 0.0006; cloth.receiveShadow = true; cloth.renderOrder = 1; K.put(cloth); K.put(pin.g); pin.g.quaternion.copy(K.F.q);
  k.drops.push(() => { for (const m of paints) back(m); });
  const at = V(), to = V();
  // A place on the iron, as a point of the world: x and z in millimetres from its middle. local: the other way round.
  const point = (x, z, y = 0, v = V()) => v.set(x * M, IRONED + y, z * M).applyQuaternion(K.F.q).add(serving.position), local = (p) => { at.copy(p).sub(serving.position); return [at.dot(K.F.u) * 1000, at.dot(K.F.h) * 1000]; };

  // ---------- what goes on by itself ----------
  // The pin lies on what is under it, and the dough has its shape there. Before it a low wave runs along.
  const R = PIN.r, flat = (n, [, s, e], out, a, data, d) => {
    const x = q.x[n], z = q.z[n], h = q.h[n]; let y = h * (0.5 + 0.5 * s);
    if (s > 0 && L.press) { const u = z - q.pin.z, v = abs(u); if (v < R * 0.97) y = min(y, L.bot + R - sqrt(R * R - u * u)); if (L.bulge) { const w = (u * Math.sign(L.bulge) - 21) / 9; if (w > -2.5 && w < 2.5) y += abs(L.bulge) * exp(-w * w) * clamp(h / 8) * clamp((n / ROUND) < RINGS - 1 ? 1 : 0.3); } }
    const r = e ? hypot(x, z) || 1 : 1, k = e ? 1 + (e * h) / r : 1; out[a] = x * k * M; out[a + 1] = y * M; out[a + 2] = z * k * M; data[d] = h; data[d + 1] = 0;
  };
  const holdsPin = (stiff = 40) => { for (const [h, s] of [[k.right, 1], [k.left, -1]]) K.grab(h, to.copy(pin.g.position).addScaledVector(K.F.u, s * pin.grip), V().copy(K.F.u).multiplyScalar(-s), stiff); };
  function posePin(dt) {
    const p = q.pin, on = p.h > 0 && q.turning <= 0; L.press = on; const want = on ? p.h * 0.94 : 2.5; L.bot += (want - L.bot) * (1 - exp(-dt * (on ? 60 : 22))); L.bulge += ((on ? Math.sign(p.v) * clamp(abs(p.v) / 500) * p.h * 0.17 : 0) - L.bulge) * (1 - exp(-dt * 20)); L.lift += ((q.turning > 0 ? 13 : p.on ? 0 : 26) - L.lift) * (1 - exp(-dt * 26));
    point(0, p.z, (L.bot + R + L.lift) * M, pin.g.position); pin.body.rotation.x = p.spun; holdsPin();
  }
  k.alive.push((t) => { for (const m of paints) m.userData.uni.t.value = t % 211; });
  posePin(1); skin.draw(flat);

  // ---------- he rolls it out ----------
  function* rolling() {
    const { thumb } = k; let t = 0, off = 0, path = 0;
    K.say("Раскатывайте: от края до края");
    for (;;) {
      const dt = yield; t += dt; let want = null;
      // The pin keeps the place under his thumb where he has taken it: it never jumps to him.
      if (thumb.down && t > (o.talk ? 0.35 : 0.1)) { const z = local(k.ray(thumb.x, thumb.y, point(0, 0), UP))[1]; if (thumb.hit || path === 0) off = q.pin.z - z; path += dt; want = z + off; off *= exp(-dt * 1.5); } else path = 0;
      for (const e of roll(q, dt, want)) void e;
      posePin(dt); skin.draw(flat);
      if (q.done) break;
    }
  }
  return {
    view: K.look(TABLE.a, 0.005, [0.012, 0.385, 0.262], [0.002, 0, 0.02]),
    log: () => ({ holes: +q.holes.toFixed(3) }), now: { q, L },
    *own() { yield* rolling(); return worth(q); },
    *plate() { yield* over(0.1, () => {}); },
    g: serving, r: IRON * M, edge: 0.02, high: 0.05,
  };
}
void [LUMP, GOAL, N, edge, ring, rounds, wide, hard, span, ease, apart, wob, voice, more, EU, rnd, floor, atan2];
