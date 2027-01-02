// He roasts his meat himself, over the fire he sits at: one long deed for handiwork.js. He lays it on the iron, sees the brown climb up its flank, pushes it
// out of the flame when its fat catches fire, throws it over with a flick and takes it off. Then he cuts it in two, and the cut tells how well he has
// done it. One piece stands for all of his order, and the rest comes by itself. The rules: sear.js, the meat: steak.js, the door: crafts.js.
import * as T from "three";
import { U } from "./batch.js";
import { halo } from "./chores.js";
import { warm } from "./molten.js";
import { voice } from "./craftsound.js";
import { carry, clamp, ease, out, over, pull, span } from "./deeds.js";
import { apart, rand } from "./dice.js";
import { EU, frame, mesh } from "./layers.js";
import { V, around } from "./palms.js";
import { COAL, GOLD, OFF, SOOT, begin, calls, fault, gone, grip, heatAt, hold, inside, push, raw, sear, turn, way, worth } from "./sear.js";
import { CUT, HIGH, LONG, PITCH, grains, mix, piece, loaf, pool, steak, wipe } from "./steak.js";
import { flames, motes } from "./worksite.js";

const P = Math.PI, { sin, cos, max, min, abs, exp, hypot, floor } = Math, UP = V(0, 1, 0), rnd = (a, b) => a + Math.random() * (b - a), wob = (v) => (rand() - 0.5) * v;
// How high the iron lies over the ground, half its width and half its depth, how large his piece is, and how far its middle goes to both sides and to him.
const G = 0.5, WIDE = 0.41, DEEP = 0.235, K = 1.12, REACH = 0.205, NEAR = 0.045, ROD = 0.0062;
// The board he cuts it on lies before him on a block of wood.
const BOARD = [0, 0.44, 0.75];
// So the piece lies on the rods: a little across, and the stripes with it. SLIT: so far the knife drives it apart.
const YAW = 0.34, SLIT = 0.022;

// ---------- paints ----------
const NOISE = "float h(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); } float n(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h(i), h(i + vec2(1., 0.)), f.x), mix(h(i + vec2(0., 1.)), h(i + vec2(1., 1.)), f.x), f.y); }";
// They are made once and stay, as at the furnace: whoever comes back does not wait until they are compiled again.
const kept = {}, paint = (name, o) => (kept[name] ??= new T.ShaderMaterial({ fog: false, toneMapped: false, ...o }));
// Coals: below and between them it glows, on top they have ash. gust: a breath goes through them, side: this end is the hot one.
export function embers(list) {
  const mat = paint("embers", {
    uniforms: { t: { value: 0 }, gust: { value: 0 }, side: { value: -1 }, sky: { value: new T.Color(0.034, 0.03, 0.032) } },
    vertexShader: "attribute vec4 lump; varying vec3 N, w; varying vec4 l; void main() { N = normal; w = position; l = lump; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }",
    fragmentShader: `uniform float t, gust, side; uniform vec3 sky; varying vec3 N, w; varying vec4 l; ${NOISE}
      void main() {
        vec3 k = normalize(N); vec2 q = vec2(w.x * 1.3 + w.y * .8, w.z * 1.3 - w.y * .7); float a = n(q * 26. + l.w * 9.), b = n(q * 71. + l.w * 5.), crack = smoothstep(.1, .0, abs(n(q * 33. + l.w * 17.) - .5));
        float hot = mix(.4, 1.12, smoothstep(-.34, .34, w.x * side)) * (.72 + .5 * l.x), live = .82 + .18 * sin(t * 1.3 + l.w * 40.) + .16 * (n(vec2(t * .7 + l.w * 9., q.x * 6.)) - .5) + gust * .5;
        float ash = smoothstep(-.1, .85, k.y + (a - .5) * .9) * mix(1., .55, smoothstep(.5, 1.2, hot)), g = clamp(hot * live * (1.05 - .84 * ash + .42 * crack) * (.7 + .5 * b) - .12, 0., 1.2);
        vec3 c = mix(vec3(.018, .015, .014), vec3(.20, .18, .165), ash * (.45 + .7 * b)) * (sky * 3. + vec3(.28, .11, .04) * hot);
        c += vec3(1.1, .19, .018) * pow(g, 1.7) + vec3(.9, .5, .12) * pow(max(0., g - .66), 2.) * 2.4;
        gl_FragColor = vec4(c, 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` });
  const ball = new T.IcosahedronGeometry(1, 1), pos = [], nor = [], lump = [], v = V(), m = V();
  for (const q of list) {
    const s = q.seed * 97;
    for (let i = 0; i < ball.attributes.position.count; i++) {
      v.fromBufferAttribute(ball.attributes.position, i); const r = 1 + 0.2 * sin(v.x * 3.1 + s) + 0.16 * sin(v.y * 4.3 + v.z * 2.7 - s);
      m.copy(v).divide(q.size).applyQuaternion(q.turn).normalize(); v.multiply(q.size).multiplyScalar(r).applyQuaternion(q.turn).add(q.at); pos.push(v.x, v.y, v.z); nor.push(m.x, m.y, m.z); lump.push(q.hot, 0, 0, q.seed);
    }
  }
  ball.dispose();
  const g = new T.BufferGeometry();
  for (const [k, a, n] of [["position", pos, 3], ["normal", nor, 3], ["lump", lump, 4]]) g.setAttribute(k, new T.Float32BufferAttribute(a, n));
  return { m: new T.Mesh(g, mat), u: mat.uniforms };
}
// Steam and smoke: soft clouds that rise, spread and thin out. add(where, how wide, how thick, how dark, how fast, which way).
export function clouds(count) {
  const mat = paint("clouds", {
    transparent: true, depthWrite: false, depthTest: false, uniforms: { t: { value: 0 }, thin: { value: 1 }, hills: { value: grains()[0] } },
    vertexShader: "varying vec2 q; varying vec3 c; void main() { q = position.xy * 2.; c = instanceColor; vec4 m = viewMatrix * instanceMatrix * vec4(0., 0., 0., 1.); m.xy += position.xy * length(instanceMatrix[0].xyz); gl_Position = projectionMatrix * m; }",
    fragmentShader: `uniform float t, thin; uniform sampler2D hills; varying vec2 q; varying vec3 c;
      void main() {
        float a = c.z * 6.28, r = length(q); vec2 p = mat2(cos(a), sin(a), -sin(a), cos(a)) * q; float n = texture2D(hills, p * .21 + c.z * 3.7 + vec2(0., t * .02)).r, n2 = texture2D(hills, p * .47 - c.z * 5.3 - vec2(t * .03, 0.)).r, w = n * .62 + n2 * .38;
        float body = smoothstep(1., .12, r + (w - .5) * .7), k = body * smoothstep(.22, .78, w * .8 + body * .34) * c.x * thin; if (k < .004) discard;
        vec3 light = mix(vec3(.94, .88, .81), vec3(.62, .6, .64), smoothstep(-.7, .9, q.y)), dark = mix(vec3(.125, .088, .07), vec3(.05, .047, .05), smoothstep(-.9, .5, q.y)) * (.75 + .5 * n2);
        gl_FragColor = vec4(mix(light, dark, c.y), min(.92, k));
        #include <colorspace_fragment>
      }` });
  const m = new T.InstancedMesh(new T.PlaneGeometry(1, 1), mat, count), M = new T.Matrix4(), C = new T.Color(), none = new T.Matrix4().makeScale(0, 0, 0), all = Array.from({ length: count }, () => ({ life: 0 })); let next = 0;
  m.frustumCulled = false; m.renderOrder = 8; m.instanceMatrix.setUsage(T.DynamicDrawUsage);
  for (let i = 0; i < count; i++) { m.setMatrixAt(i, none); m.setColorAt(i, C.setRGB(0, 0, 0)); }
  return {
    m, u: mat.uniforms,
    add(p, size, thick, dark, speed = 1, way = null) { Object.assign(all[next++ % count], { life: 1, sec: rnd(1, 1.7) / speed, x: p.x, y: p.y, z: p.z, vx: rnd(-0.03, 0.03) + (way?.x || 0), vy: rnd(0.16, 0.27) * speed, vz: rnd(-0.03, 0.03) + (way?.z || 0), size, thick, dark, seed: Math.random(), sway: rnd(0, 7) }); },
    step(dt) {
      all.forEach((v, i) => {
        if (v.life <= 0) return;
        v.life -= dt / v.sec; if (v.life <= 0) { m.setMatrixAt(i, none); return; }
        const u = 1 - v.life; v.vy *= 1 + dt * 0.35; v.vx *= 1 - dt * 1.6; v.vz *= 1 - dt * 1.6; v.x += (v.vx + 0.05 * sin(v.sway + u * 5)) * dt; v.y += v.vy * dt; v.z += v.vz * dt;
        const s = v.size * (0.5 + 1.7 * out(u)); m.setMatrixAt(i, M.makeScale(s, s, 1).setPosition(v.x, v.y, v.z)); m.setColorAt(i, C.setRGB(v.thick * min(1, u * 7) * v.life ** 1.15, v.dark, v.seed));
      });
      m.instanceMatrix.needsUpdate = m.instanceColor.needsUpdate = true;
    },
  };
}
// His sparks and the tongues of fire are kept as well.
let lasting = null;
// Where the tongues stand: towards the hot end, how high over the ground, towards him, and how high they burn. Those before the meat stay under the iron.
const FIRES = [[0.27, 0.17, -0.02, 0.9], [0.17, 0.18, -0.12, 1], [0.33, 0.14, 0.09, 0.62], [0.08, 0.19, 0.05, 0.66], [0.2, 0.15, 0.13, 0.56], [0, 0.18, -0.14, 0.82], [-0.1, 0.17, 0.02, 0.56], [-0.2, 0.16, -0.1, 0.56], [-0.27, 0.13, 0.06, 0.42]];
const LICKS = [[-0.1, 0.17, 0.62], [0.09, 0.185, 0.54], [0.01, 0.2, 0.4], [-0.06, -0.17, 1], [0.1, -0.18, 0.86], [0.2, -0.05, 0.7], [-0.21, -0.03, 0.66]];
const TONGUES = FIRES.length, lend = () => (lasting ??= { fat: motes(150, true), tongues: Array.from({ length: TONGUES + LICKS.length }, (_, i) => { const q = i < TONGUES ? flames(0.25, 0.5) : flames(0.16, 0.52); q.g.userData.own = false; return q; }) });

// ---------- what stands there ----------
// The iron: rods from him to the fire, a frame around them, four legs in the ground.
const ironwork = () => mesh((b) => {
  const pitch = PITCH * K, n = floor((WIDE - 0.02) / pitch), iron = 0x4a4644;
  for (let i = -n; i <= n; i++) b.rod("*metal", iron, i * pitch, -ROD, -DEEP, i * pitch, -ROD, DEEP, ROD, 8);
  for (const s of [-1, 1]) b.rod("*metal", iron, -WIDE, -ROD * 1.6, s * DEEP, WIDE, -ROD * 1.6, s * DEEP, 0.0105, 8).rod("*metal", iron, s * WIDE, -ROD * 1.6, -DEEP, s * WIDE, -ROD * 1.6, DEEP, 0.0105, 8).rod("*metal", iron, -WIDE, -0.019, s * DEEP * 0.5, WIDE, -0.019, s * DEEP * 0.5, 0.0055, 6);
  for (const s of [-1, 1]) for (const c of [-1, 1]) b.rod("*metal", 0x3c3938, s * WIDE, -0.01, c * DEEP, s * (WIDE + 0.05), -G, c * (DEEP + 0.05), 0.011, 7).ball("*metal", iron, s * WIDE, -ROD, c * DEEP, 0.016, 0.014, 0.016, 8, 5);
});
// A ring of stones, and logs that are half burnt: in the middle of the fire they glow. side: the hot end.
function hearth(side) {
  const g = mesh((b) => apart(137, () => {
    for (let i = 0; i < 11; i++) { const a = (i / 11) * 2 * P + wob(0.16), r = 0.6 + wob(0.05), s = 0.15 + rand() * 0.05; b.frame(cos(a) * r, 0.09 + 0.03 * rand(), sin(a) * r, wob(0.5), rand() * 6, wob(0.5), () => b.lathe("rock", [0xb4aeae, 0xa09a9c, 0xc4bcb8][i % 3], [[0, -0.8], [0.6, -0.72], [0.96, -0.25], [1, 0.2], [0.74, 0.66], [0.3, 0.84], [0, 0.86]].map(([q, y]) => [q * s, y * s * 0.8]), 0, 0, 0, 9, 0, 0, 0, 1, 0.82)); }
  })), logs = mesh((b) => apart(139, () => { for (const [a, x, c, y, l] of [[0.5, 0.05, -0.06, 0.2, 0.92], [2.1, -0.06, 0.02, 0.235, 0.86], [3.5, 0.08, 0.1, 0.17, 0.8], [1.25, -0.16, -0.1, 0.19, 0.7]]) b.frame(x, y, c, P / 2 - 0.1, a, 0, () => b.lathe("bark", 0x7c5e48, [[0, -l / 2], ...Array.from({ length: 11 }, (_, i) => [0.05 * (1 + wob(0.14)), -l / 2 + (l * i) / 10]), [0, l / 2]], 0, 0, 0, 10)); })), m = logs.children[0], v = V();
  // Bark outside, coal inside.
  warm(m.geometry, 0, m.geometry.attributes.tint.count, 22)((_, x, y, z) => { const r = hypot(x, z * 1.15), n = 0.5 + 0.5 * sin(x * 61 + z * 47) * sin(y * 83 + x * 29); v.set(x, y, z); return clamp(span(r, 0.37, 0.12) * (0.34 + 0.5 * n) * (0.8 + 0.5 * clamp(0.5 + x * side * 1.6))); }, 1.2);
  g.add(logs);
  return g;
}
// A block of wood, and a board on it with a groove for the juice.
const block = () => mesh((b) => {
  b.cyl("bark", 0xb08a68, 0, -0.44, 0, 0.285, 0.405, 20, 0.268).cyl("grain", 0xdcb47c, 0, -0.036, 0, 0.262, 0.006, 20, 0.258);
  b.soft("grain", 0xb9824c, 0, -0.03, 0, 0.64, 0.03, 0.43, 0.008).box("grain", 0x8a5a30, 0, -0.0005, 0.192, 0.58, 0.0016, 0.007).box("grain", 0x8a5a30, 0, -0.0005, -0.192, 0.58, 0.0016, 0.007).box("grain", 0x8a5a30, -0.29, -0.0005, 0, 0.007, 0.0016, 0.384).box("grain", 0x8a5a30, 0.29, -0.0005, 0, 0.007, 0.0016, 0.384);
});
// His tongs: two arms of steel, held near their end, the tips far in front of him, at -z. set(open): how far they are apart.
const ARM = 0.205;
function tongs() {
  const g = new T.Group(), arms = [1, -1].map((s) => { const m = mesh((b) => { b.loft("*plain", 0x8d979c, [[0.07, 0.011, 0.005], [0, 0.0125, 0.0095], [-0.07, 0.012, 0.0125], [-0.145, 0.0115, 0.004], [-0.182, 0.0165, 0.0008], [-0.205, 0.0125, 0.0002]].map(([z, w, y]) => { const r = [[w, s * y, z], [w, s * (y + 0.0032), z], [-w, s * (y + 0.0032), z], [-w, s * y, z]]; return s > 0 ? r : r.reverse(); }), { crease: 0.7 }); for (let i = 0; i < 3; i++) b.box("*plain", 0x5c666b, 0, s * 0.0024 - 0.0005, -0.175 - i * 0.01, 0.024, 0.0026, 0.0035); }); g.add(m); return m; });
  g.add(mesh((b) => b.cyl("*plain", 0x4e575c, 0, -0.011, 0.066, 0.0085, 0.022, 10)));
  g.visible = false; g.userData.name = "grill tongs";
  return { g, set(open) { arms.forEach((m, i) => { m.rotation.x = (i ? -1 : 1) * (0.004 + open * 0.26); }); } };
}
// A long knife. Its edge looks down, its point away from his hand.
const knife = () => { const g = mesh((b) => {
  b.loft("*plain", 0xaab6bc, [[0.002, 0.021, -0.022, 0.0019], [-0.05, 0.021, -0.024, 0.0019], [-0.2, 0.0185, -0.019, 0.0016], [-0.285, 0.0105, -0.004, 0.0011], [-0.315, 0.0035, 0.002, 0.0006]].map(([z, top, low, w]) => [[w, top, z], [-w, top, z], [-w * 0.75, low * 0.4, z], [0, low, z], [w * 0.75, low * 0.4, z]]), { crease: 0.85 });
  b.soft("grain", 0x5e3a22, 0, -0.014, 0.062, 0.021, 0.028, 0.125, 0.008).box("*plain", 0xa88440, 0, -0.016, 0.003, 0.0215, 0.033, 0.012); for (const z of [0.03, 0.062, 0.094]) b.cyl("*plain", 0xc8a860, 0, -0.003, z, 0.0042, 0.0235, 8, 0.0042, 0, 0, P / 2);
}); g.visible = false; g.userData.name = "carver"; return g; };

export function roasting(k, o) {
  const F = frame(k, { on: [...k.script.open.at.filter((_, i) => i !== 1), k.script.open.turn || 0, k.script.open.at[1]], free: true }), { light } = k, { sun, sky } = light, hot = o.side;
  const put = (m) => { k.scene.add(m); return m; }, place = (g, a, b, c) => { g.position.copy(F.at(a, b, c)); g.quaternion.copy(F.q); return put(g); };

  // ---------- the light ----------
  // At home the day is nearly over. What is left of it comes low from his left and lies on the meat, the rest is the fire. In a camp it is as light as it is there, and its lanterns burn.
  const S = { gust: 0, flare: 0, flash: 0, calm: 1, board: 0, show: 0 }, live = (t) => 0.86 + 0.07 * sin(t * 11.3) + 0.05 * sin(t * 17.9 + 1) + 0.8 * S.gust + 1.3 * S.flare, set0 = light.set, spot = V(), lampOf = (p, power, far, hex) => ({ p, far, hex, u: 1, get power() { return power(); } });
  k.glows.length = 0;
  k.glows.push(lampOf(F.at(hot * 0.14, 0.3, 0.05), () => 0.95 * live(k.clock()), 3.4, 0xff8434), lampOf(F.at(hot * 0.06, G + 0.17, 0.6), () => 0.5 + 0.55 * S.show, 1.9, 0xffb978), lampOf(F.at(-0.22, BOARD[1] + 0.46, BOARD[2] + 0.3), () => 0.5 * S.board, 1.9, 0xffd0a0), lampOf(spot, () => 1.2 * S.flare, 1.6, 0xffa040), lampOf(F.at(hot * 0.1, 0.42, -0.42), () => 0.9 * live(k.clock()), 5, 0xff8a40));
  for (const q of k.script.lamps || []) k.glows.push({ p: V(q.x, q.y, q.z), far: q.far, hex: q.hex.getHex(), power: q.power, u: 1 });
  if (!k.script.light) evening();
  k.day(1);
  // One hand is enough for all of it. The other one never comes into the picture, not even on its way to its place.
  const seen = V(), { right } = k; k.left.shown = false;
  k.alive.push(() => { seen.copy(right.p).applyMatrix4(k.cam.matrixWorldInverse); right.shown = seen.y > seen.z * 0.62 - 0.05; });

  // ---------- the fire ----------
  const coals = embers(apart(131, () => Array.from({ length: 140 }, () => {
    const a = rand() * 2 * P, r = Math.sqrt(rand()) * 0.45, x = cos(a) * r * 1.04, c = sin(a) * r * 0.8, s = 0.025 + rand() * 0.027, end = clamp(0.5 + x * hot * 1.5), heap = (0.17 + 0.09 * end) * (1 - (r / 0.5) ** 2);
    return { at: V(x, 0.03 + heap * (0.62 + 0.38 * rand()), c), size: V(s, s * (0.62 + 0.3 * rand()), s * (0.8 + 0.5 * rand())), turn: EU(rand() * 6, rand() * 6, rand() * 6), hot: clamp(0.3 + 0.7 * end + wob(0.5)), seed: rand() };
  })));
  coals.u.side.value = hot; place(coals.m, 0, 0, 0.02); place(hearth(hot), 0, 0, 0.02);
  const { fat, tongues } = lend();
  tongues.forEach((q, i) => { const f = FIRES[i]; if (f) q.g.position.copy(F.at(hot * f[0], f[1], f[2])); q.g.scale.setScalar(1); q.hue(0); put(q.g); });
  k.drops.push(() => { for (const q of tongues) { q.g.geometry.dispose(); q.g.removeFromParent(); } });
  for (const q of fat.all) q.life = 0;
  put(fat.m); k.drops.push(() => { fat.m.geometry.dispose(); fat.m.removeFromParent(); });
  place(ironwork(), 0, G, 0);
  place(block(), ...BOARD); const cutter = knife(), tool = tongs(), steam = clouds(30);
  put(steam.m); k.drops.push(() => steam.m.dispose());
  for (const g of [cutter, tool.g]) { k.tools.set(g.userData.name, put(g)); }

  // ---------- the meat ----------
  const meat = steak(o.seed ?? Math.random()), { uni } = meat, juice = pool(meat.mat), W = (u) => u * REACH, half = V(0, (HIGH * K) / 2, 0), mid = V(), lay = new T.Quaternion(), at = V(), spin = new T.Quaternion();
  meat.g.scale.setScalar(K); put(meat.g); put(juice.m); k.drops.push(() => meat.dispose());
  uni.bars.value.set(YAW, 0.012, -YAW, 0.02);
  // Where its middle is, and how far it is turned over: 0 as he laid it down, 1 on its other side. tip, roll: it leans.
  const L = { p: F.at(0, G, 0).add(half), over: 0, yaw: YAW, tip: 0, roll: 0 };
  const pose = () => { lay.copy(F.q).multiply(EU(L.tip, 0, L.roll)).multiply(EU(0, L.yaw, 0)).multiply(spin.setFromAxisAngle(V(1, 0, 0), -P * L.over)); meat.g.quaternion.copy(lay); meat.g.position.copy(L.p).sub(mid.copy(half).applyQuaternion(lay)); };
  // A point of it: a: along it, b: how high, from its middle, c: to him.
  const on = (a, b = 0, c = 0) => V(a, b, c).multiplyScalar(K).applyQuaternion(lay).add(L.p);
  pose();

  // ---------- his hands ----------
  // Nothing is nearer to his eyes than his own arm: whatever it would touch on its way, the iron or the board, lies behind it.
  right.mesh.onBeforeRender = (R) => R.getContext().depthRange(0, 0.3); right.mesh.onAfterRender = (R) => R.getContext().depthRange(0, 1);
  const grab = (h, p, ax, stiff = 30) => { k.busy(h); h.stiff = stiff; h.aim(...around(p, ax, h.elbow, h.side, 0.028, 0.03), "fist"); };
  // tip: where the tongs take hold, lean: the way they point. open: how far.
  function pinch(tip, dir, open, stiff = 34) {
    const d = V().copy(dir).normalize(), p = V().copy(tip).addScaledVector(d, -ARM), x = V().crossVectors(d, UP).normalize(), y = V().crossVectors(x, d), q = new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(x, y, V().copy(d).negate()));
    tool.set(open); k.show(tool.g, k.right, p, q); grab(k.right, p, d, stiff);
  }
  const SIDE = V().copy(F.u).multiplyScalar(-0.86).addScaledVector(UP, -0.3).addScaledVector(F.h, -0.34);
  const carve = (p, tilt, stiff = 34) => { const d = V().copy(F.u).multiplyScalar(-cos(tilt)).addScaledVector(UP, -sin(tilt)).addScaledVector(F.h, -0.1).normalize(), x = V().crossVectors(d, UP).normalize(), y = V().crossVectors(x, d), q = new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(x, y, V().copy(d).negate())), h = V().copy(p).addScaledVector(d, -0.045); k.show(cutter, k.right, p, q); grab(k.right, h, d, stiff); };

  // ---------- what goes on by itself ----------
  // Fat that jumps: little golden drops, and sparks when it falls into the fire.
  const spit = (p, n, v = 1, hue = [1, 0.72, 0.34]) => { for (let i = 0; i < n; i++) { const a = rnd(0, 7), r = rnd(0.05, 0.34) * v; fat.add({ x: p.x + rnd(-0.015, 0.015), y: p.y, z: p.z + rnd(-0.015, 0.015), vx: cos(a) * r, vy: rnd(0.3, 1.1) * v, vz: sin(a) * r, life: rnd(0.16, 0.42), s: rnd(0.0018, 0.0044), r: hue[0], g: hue[1], b: hue[2], a: 0.9, fall: 5.5, drag: 0.8 }); } };
  let q = null, lies = false, fry = 0, sizzle = 0, drop = 0, smoke = 0, puff = 0;
  const RIM = Array.from({ length: 8 }, (_, i) => { const a = (i / 8) * 2 * P + 0.3; return [cos(a) * LONG * 0.82, sin(a) * 0.095]; });
  k.alive.push((t, dt) => {
    coals.u.t.value = steam.u.t.value = t; coals.u.gust.value = S.gust + 0.6 * S.flare; steam.step(dt);
    fat.m.material.uniforms.high.value = (k.H * k.g.R.getPixelRatio()) / Math.tan((k.cam.fov * P) / 360); fat.step(dt);
    S.gust *= exp(-dt * 3.2); S.flash *= exp(-dt * 6);
    const f = q?.flare, want = f ? f.u : 0; S.flare += (want - S.flare) * (1 - exp(-dt * 16));
    for (let i = 0; i < TONGUES; i++) { const h = FIRES[i][3]; tongues[i].set(clamp(h * (0.56 + 0.1 * sin(t * 3.1 + i * 2) + 0.05 * sin(t * 7.3 + i)) + S.gust * 0.3), t * 1.05 + i * 1.7); }
    // The flame of his own fat: it comes up between the rods, before the meat and behind it.
    for (let i = 0; i < LICKS.length; i++) { const g = tongues[TONGUES + i], [x, c, h] = LICKS[i]; if (f) { g.g.position.copy(F.at(W(f.x) + x, G - 0.13, c)); spot.copy(F.at(W(f.x), G + 0.16, 0.2)); } g.set(S.flare * h * (0.84 + 0.16 * sin(t * 12 + i * 2.1)), t * 1.9 + i * 4); }
    if (Math.random() < dt * (3 + 34 * S.gust)) k.ember(F.at(hot * rnd(-0.05, 0.34), 0.3, rnd(-0.3, -0.12)), 1);
    if (q) {
      // Where the iron is hotter it hisses louder and more fat jumps: he hears and sees it as soon as he pushes it there.
      const v = q.a[q.down], wet = lies ? 1 : 0, heat = heatAt(q, q.x);
      meat.show(q, t); uni.low.value += (q.down - uni.low.value) * (1 - exp(-dt * 9)); fry += (wet * clamp(0.35 + v * 0.7) * (0.5 + 0.5 * heat) * (v < GOLD[1] + 0.3 ? 1 : 0.5) - fry) * (1 - exp(-dt * 6)); uni.fry.value = min(1, fry); steam.u.thin.value += ((lies || S.calm > 1 ? 1 : 0.25) - steam.u.thin.value) * (1 - exp(-dt * 11));
      // White and thick as long as it is wet, thin when it is golden, dark when it burns.
      const thick = lies ? max(0.62 * (1 - span(v, 0.35, 1)), 0.1, 1.15 * span(v, GOLD[1] - 0.05, 1.75)) : 0.16 * S.calm, dark = max(span(v, GOLD[1] - 0.08, 1.7), 0.7 * clamp(q.soot[q.down]));
      sizzle += (thick - sizzle) * (1 - exp(-dt * 3)); smoke += (dark - smoke) * (1 - exp(-dt * 2));
      // It comes out from under its edge, and the thicker it is the faster.
      if ((puff -= dt * (1 + 2.2 * S.flash)) < 0 && sizzle > 0.02) { puff = 0.07; const [a, c] = RIM[floor(Math.random() * 8)]; steam.add(at.copy(on(a, 0, 0)).addScaledVector(F.h, min(c, 0.03) * K * 0.9).addScaledVector(UP, lies ? 0.02 : 0.04), 0.13 + 0.06 * smoke + 0.06 * S.flash, min(0.8 + 0.5 * smoke, sizzle * (1.5 + 0.7 * smoke)), smoke, 1 + 0.5 * S.flash + 0.25 * smoke); }
      if (lies && Math.random() < dt * (10 + 26 * fry) * heat) { const [a, c] = RIM[floor(Math.random() * 8)]; spit(on(a * 1.1, -0.026, c * 1.15), 1, 0.7 + 0.5 * fry); }
      voice("fry", fry * (0.5 + 0.35 * wet) + 0.3 * S.flash + 0.2 * S.flare, clamp(0.25 + 0.55 * v), 0);
    }
    voice("fire", 0.2 + 0.5 * S.flare + 0.3 * S.gust, 0.35 + 0.4 * S.flare, 0);
    if ((drop -= dt) < 0) { drop = rnd(0.5, 1.6); k.play("hand-crackle", 0.5); }
  });

  // Where he sits, and how he looks at the board.
  const view = { fire: { p: F.at(0.01, G + 0.18, 0.42), at: F.at(0, G + 0.012, 0), n: F.h }, hang: { p: F.at(0.02, G + 0.34, 0.66), at: F.at(0.03, G + 0.1, 0), n: F.h }, board: { p: F.at(0.02, BOARD[1] + 0.27, BOARD[2] + 0.43), at: F.at(0, BOARD[1] + 0.035, BOARD[2] - 0.02), n: F.h }, end: { p: F.at(0.0, BOARD[1] + 0.2, BOARD[2] + 0.4), at: F.at(0, BOARD[1] + 0.055, BOARD[2] - 0.05), n: F.h } };
  // A glass that is not so wide shows less to both sides: then he sits farther back, so that he sees his piece at both ends of the iron. at: what he looks at instead.
  const back = V(), sits = ({ p, at }, sec, to = at) => k.stand(back.copy(at).lerp(p, clamp((1.95 * k.H) / k.W, 1, 1.6)), to, sec);
  const glimpse = halo(k, (b) => b.cyl("plain", 0xffffff, 0, 0, 0, LONG * K * 0.86, 0.004, 30, LONG * K * 0.86));
  glimpse.position.copy(F.at(0, G + 0.006, 0)); glimpse.quaternion.copy(F.q); glimpse.scale.z = 0.72;

  // ---------- the deed ----------
  // For the tests: what lies where just now.
  const now = (k.roast = { get q() { return q; }, get lies() { return lies; }, meat, L, S, phase: "", F });
  const say = (text) => { if (o.talk) k.line(text); };
  return {
    weight: 1, view: () => view.hang,
    *own() {
      const t0 = k.clock(), h = grip();
      q = begin(raw({ soft: o.first, brief: o.brief, hot, flares: o.deft ? 1 : 2, dice: o.dice || Math.random }));
      now.phase = "lay";
      yield* laid();
      now.phase = "roast";
      const t1 = k.clock();
      yield* roasts(h);
      const skill = worth(q);
      k.log = [{ all: o.all, a: [...q.a], soot: [...q.soot], turns: q.turns, inside: inside(q), skill, lay: +(t1 - t0).toFixed(1), roast: +(k.clock() - t1).toFixed(1) }];
      // All of it is his before it is shown: he may leave at any moment from now on.
      const r = o.rest(skill, fault(q, 0) + fault(q, 1) < 1);
      now.phase = "cut";
      yield* taken();
      yield* cuts();
      now.phase = "end";
      yield* ends(r, skill);
      k.log[0].whole = +(k.clock() - t0).toFixed(1);
    },
  };

  function evening() {
    sun.shadow.mapSize.set(1024, 1024);
    Object.assign(sun.shadow.camera, { left: -1, right: 1, top: 1, bottom: -1, near: 0.4, far: 6 });
    sun.shadow.camera.updateProjectionMatrix(); sun.shadow.normalBias = 0.006; sun.shadow.bias = -0.0008;
    light.set = () => {
      set0(0.94);
      light.dir.copy(F.u).multiplyScalar(-0.72).addScaledVector(UP, 0.66).addScaledVector(F.h, 0.42).normalize();
      sun.target.position.copy(F.at(0, G, 0.3)); sun.target.updateMatrixWorld(); sun.position.copy(sun.target.position).addScaledVector(light.dir, 3);
      sun.color.setHex(0xffc08a); sun.intensity = 1.65; sky.color.setHex(0x8f93b4); sky.groundColor.setHex(0x5e4030); sky.intensity = 1.8;
      k.scene.fog.color.multiplyScalar(0.92); k.scene.fog.near = 9; k.scene.fog.far = 46;
      U.air.value.setRGB(0.3, 0.2, 0.15);
      return light.state;
    };
  }
  // It hangs from his tongs, and he leads it over the iron. A trained hand lays it down by itself.
  function* laid() {
    const from = { p: F.at(0.2, G + 0.2, 0.06), q: new T.Quaternion() }, to = { p: F.at(0, G, 0).add(half), q: new T.Quaternion() };
    // u: from hanging, 0, to lying, 1.
    const hang = (p, u, t = k.clock()) => { const s = 1 - u; L.p.copy(p); L.tip = 1.16 * s + 0.05 * s * sin(t * 2.4); L.roll = -0.5 * s + 0.06 * s * sin(t * 1.9 + 1); L.yaw = YAW * u - 0.12 * s; pose(); pinch(on(LONG * 0.93, 0, 0.0), SIDE, 0.3); };
    sits(view.hang, 5);
    meat.show(q, 0);
    if (!o.deft) {
      say("Положите мясо на решётку");
      let u = 0;
      yield* carry(k, { from, to, n: V().copy(UP).multiplyScalar(0.55).addScaledVector(F.h, 0.84).normalize(), near: 0.085, weight: 0.5, ghost: glimpse, above: 14, sound: "hand-none", high: 0.03, stiff: 0, put: (p) => { const d = hypot(p.x - to.p.x, p.y - to.p.y, p.z - to.p.z); u = 1 - span(d, 0.03, 0.2); hang(p, ease(u)); } });
    } else yield* over(0.5, (u) => hang(at.lerpVectors(from.p, to.p, ease(u)), ease(u)));
    L.p.copy(to.p); L.tip = L.roll = 0; L.yaw = YAW; pose();
    lands(1);
    sits(view.fire, 4.5);
    yield* over(0.3, (u) => { pinch(on(LONG * 0.97, 0, 0.02).addScaledVector(F.u, 0.09 * ease(u)).addScaledVector(UP, 0.05 * ease(u)), SIDE, 0.3 + 0.5 * u); });
  }
  // The raw side meets the iron: it hisses, steam shoots up, fat jumps.
  function lands(f = 1) {
    lies = true; k.play("roast-lay", f); k.jolt(0.35 * f, UP); k.buzz(12); k.halt(0.03); S.gust = max(S.gust, 0.7 * f); S.flash = 1.2 * f; sizzle = max(sizzle, 0.9 * f);
    // All around it steam shoots out from under it.
    for (const [a, c] of RIM) { spit(on(a * 1.1, -0.026, c * 1.15), 4, 1.15); for (const s of [0.7, 1.15]) steam.add(on(a * s, -0.02, c * s), rnd(0.06, 0.1), rnd(0.35, 0.6) * f, 0, rnd(1, 1.7), on(a, 0, c).sub(L.p).multiplyScalar(rnd(0.7, 1.7))); }
    for (let i = 0; i < 6; i++) k.ember(F.at(rnd(-0.2, 0.2), G - 0.1, rnd(-0.28, -0.16)), 1.1);
  }
  // As long as it lies on the iron. Everything he knows he sees.
  function* roasts(h) {
    let told = "", x = 0, z = 0, vx = 0, held = 0, ask = 0;
    k.swap = "both";
    say("Смотрите на край мяса: он румянится");
    for (;;) {
      const dt = yield, { thumb } = k, a = k.pixels(F.at(0, G, 0)), b = k.pixels(F.at(REACH, G, 0)), c = k.pixels(F.at(0, G, NEAR)), w = max(60, (b[0] - a[0]) * 0.82), d = max(16, c[1] - a[1]), was = q.x;
      hold(h, dt, thumb);
      const off = push(q, h, w, d);
      sear(q, dt);
      // It follows him, and leans against the way it goes: it is heavy.
      const px = x, e = 1 - exp(-dt * 24); x += (q.x - x) * e; z += (q.z - z) * e; vx += ((x - px) / max(dt, 1e-3) - vx) * (1 - exp(-dt * 14));
      const lift = clamp(q.pull / OFF), fl = q.flare;
      L.p.copy(F.at(W(x), G + 0.0006 * sin(k.clock() * 61) * fry + 0.06 * lift, z * NEAR + 0.07 * lift)).add(half); L.roll = clamp(-vx * 0.03, -0.1, 0.1); L.tip = -0.34 * lift; L.yaw = YAW + clamp(vx * 0.02, -0.06, 0.06); pose();
      // Whoever pushes it about while it browns smears the stripes.
      const moved = abs(q.x - was), i = q.down, axis = i ? "y" : "x"; uni.calm.value[axis] = max(0.35, uni.calm.value[axis] - moved * 0.5 * (q.a[i] > 0.3 ? 1 : 0.2));
      if (moved > 0.01 && Math.random() < 0.6) spit(on(-Math.sign(q.x - was) * LONG, -0.026, rnd(-0.07, 0.07)), 1, 0.8);
      if ((ask += moved) > 0.5) { ask = 0; k.play("roast-slide", 0.7); }
      // Soot where the flame stands.
      for (const s of [0, 1]) { const m = s ? uni.soot1.value : uni.soot0.value; if (s === i && q.soot[i] > m.w && fl) m.set(((fl.x - q.x) * REACH) / K, 0.02, 0.07 + 0.06 * clamp(q.soot[i]), 0); m.w = q.soot[s] * 0.9; }
      // His tongs hold it as long as his thumb is down, and wait beside it when it is not.
      held += ((h.held && !h.spent ? 1 : 0) - held) * (1 - exp(-dt * 13));
      const far = 1 - held; pinch(on(LONG * 0.95, 0, 0.0).addScaledVector(F.u, 0.035 * far).addScaledVector(UP, 0.02 * far + 0.003 * sin(k.clock() * 1.6) * far).addScaledVector(F.h, 0.02 * far), SIDE, 0.27 + 0.22 * far, 40);
      if (q.fell) { k.play("roast-drip"); const p = F.at(W(q.flare.x), G - 0.02, 0.06); for (let j = 0; j < 7; j++) fat.add({ x: p.x + rnd(-0.01, 0.01), y: p.y - j * 0.012, z: p.z + rnd(-0.01, 0.01), vx: 0, vy: -0.4, vz: 0, life: 0.34, s: 0.005, r: 1, g: 0.8, b: 0.4, fall: 7 }); S.gust = max(S.gust, 0.35); }
      if (fl && fl.u > 0.3 && !fl.heard) { fl.heard = true; k.play("roast-flare"); k.jolt(0.3, F.h); k.buzz(16); }
      // ---------- what he is told, the first two times ----------
      const does = calls(q);
      if (does === "aside" && told !== "fire") { told = "fire"; if (o.talk && !now.burnt) { now.burnt = 1; k.line("Вспыхнул жир, отодвиньте мясо"); } }
      else if (does && does !== "aside" && told !== does + q.turns) { told = does + q.turns; if (does === "turn" && q.turns < 2) say("Пора перевернуть: смахните вверх"); else if (does === "off") say(fault(q, 0) + fault(q, 1) < 1 ? "Готово, тяните к себе" : "Хватит, тяните к себе"); }
      wants(does, h, w);
      if (h.flick) { yield* tossed(h); x = q.x; z = q.z; vx = 0; }
      if (off || gone(q)) break;
    }
    k.want = null; k.swap = false;
  }
  // For the small hand and the robots. Only the first two times he is shown when it is time, later not before it is nearly too late.
  function wants(does, h, w) {
    const { thumb } = k, a = [k.W * 0.44, k.H * 0.62], quiet = !o.talk && !(q.a[q.down] > GOLD[1] + 0.12);
    if (!does) { k.want = null; return; }
    if (does === "aside") { const to = (way(q) - q.x) * w; k.want = { how: "swipe", kind: "aside", sec: 1.2, quiet: !o.talk, path: [a, [a[0] + to * 0.9, a[1]]], next: thumb.down ? [thumb.x + to, thumb.y] : a }; }
    else if (does === "turn") k.want = { how: "swipe", kind: "turn", sec: 1.1, quiet, path: [[a[0], a[1] + 30], [a[0], a[1] - 96]], next: thumb.down ? [thumb.x, h.spent ? thumb.y : thumb.y - 150] : [a[0], a[1] + 30] };
    else k.want = { how: "swipe", kind: "off", sec: 1.5, quiet, path: [[a[0], a[1] - 40], [a[0], a[1] + 92]], next: thumb.down ? [thumb.x, thumb.y + 60] : [a[0], a[1] - 40] };
  }
  // A flick: up it goes, turns over, shows him what has become of its lower side, and comes down with a slap.
  function* tossed(h) {
    const from = V().copy(L.p), to = F.at(W(q.x), G, 0).add(half), side = L.over, high = 0.115, eye = V().copy(view.fire.at); let half2 = false;
    lies = false; q.on = false; q.pull = 0; k.want = null; k.line(null); k.play("roast-toss"); k.jolt(0.25, UP); k.buzz(8);
    for (const [a, c] of RIM) spit(on(a, -0.026, c), 2, 0.9);
    yield* over(0.66, (u, t) => {
      sear(q, k.dt);
      // In the middle it goes slower: there its done side looks at him.
      const w = clamp(u + 0.115 * sin(2 * P * u)), y = 4 * u * (1 - u);
      sits(view.fire, 9, eye.copy(view.fire.at).addScaledVector(UP, 0.085 * sin(u * P))); S.show = sin(u * P); L.p.lerpVectors(from, to, u).addScaledVector(UP, high * y).addScaledVector(F.h, -0.05 * y); L.over = side + w; L.tip = 0.16 * sin(u * P); L.roll = 0.08 * sin(u * P * 2); pose();
      if (!half2 && u > 0.5) { half2 = true; turn(q); }
      const r = ease(min(1, t * 9)) * (1 - ease(clamp(u * 1.4 - 0.4)));
      pinch(F.at(W(q.x) + LONG * K * 0.95 + 0.1, G + 0.085 + 0.11 * r, 0.06), SIDE, 0.55 + 0.3 * r, 26);
      hold(h, k.dt, k.thumb); S.flash = max(S.flash, 0.1);
    });
    sits(view.fire, 6); S.show = 0; L.over = (side + 1) % 2; L.tip = L.roll = 0; q.on = true; q.z = 0; L.p.copy(to); pose(); lands(0.9);
    k.play("roast-slap");
    const v = fault(q, 1 - q.down), pale = q.a[1 - q.down] < GOLD[0];
    if (q.turns < 3) say(!v ? "Отличная корочка" : pale ? "Ещё бледное, потом переверните" : "Корочка подгорела");
    if (!v) k.play("roast-good", 0.8);
  }
  // Off the iron and on to his board.
  function* taken() {
    lies = false; q.on = false; q.flare = null;
    const from = V().copy(L.p), to = F.at(0, BOARD[1] + 0.001, BOARD[2] - 0.055).add(half), t = L.tip;
    k.play("roast-off"); sits(view.board, 4.2);
    yield* over(0.62, (u) => { const w = ease(u); L.p.lerpVectors(from, to, w).addScaledVector(UP, 0.13 * sin(w * P)); L.tip = t * (1 - w) - 0.3 * sin(w * P); L.yaw = YAW * (1 - w) + 0.03 * w; L.roll = 0; pose(); pinch(on(LONG * 0.95, 0, 0), SIDE, 0.27, 50); S.board = w; });
    L.p.copy(to); L.tip = L.roll = 0; L.yaw = 0.03; pose();
    k.play("roast-slap", 0.8); k.play("hand-board", 0.7); k.jolt(0.3, UP); S.calm = 1.6;
    yield* over(0.24, (u) => pinch(on(LONG * 0.97, 0, 0.02).addScaledVector(F.u, 0.16 * u).addScaledVector(UP, 0.08 * u), SIDE, 0.3 + 0.5 * u));
  }
  // One stroke, whichever way he likes, and it lies open: the knife goes along with his thumb and sinks.
  function* cuts() {
    const line = V().copy(L.p).addScaledVector(F.h, CUT * K), top = L.p.y + half.y, low = L.p.y - half.y; let cut = 0, drawn = 0, from = null;
    const blade = (u) => { const deep2 = clamp(u * 1.12 - 0.06), p = V().copy(line).addScaledVector(F.u, 0.26 + drawn * u); p.y = top + 0.034 - (top - low + 0.01) * deep2; carve(p, 0.1 * (1 - deep2)); };
    k.rest(9); blade(0);
    say("Разрежьте: проведите пальцем");
    yield* pull(k, { at: V().copy(line).addScaledVector(F.u, -0.13), dir: [1, 0], any: true, pulls: 1, long: 150, sound: "roast-saw", grab: "hand-none", notch: 5, step(u, dt, down) { const { thumb } = k; if (!down) from = null; else { if (from === null || thumb.hit) from = thumb.x; const x = clamp((thumb.x - from) / 70, -1, 1); drawn += (x * (x > 0 ? 0.12 : 0.07) - drawn) * (1 - exp(-dt * 14)); } blade(u); if (u > 0.2) meat.open(0, L.over > 0.5, SLIT * span(u, 0.2, 1) ** 1.3); if (u - cut > 0.12) { cut = u; spit(V().copy(line).addScaledVector(F.u, -0.1 + 0.2 * u).setY(top), 1, 0.5); } uni.fry.value = 0.2; } });
    yield* over(0.1, (u) => blade(1 + 0.1 * u));
  }
  // What has become of it, and of the rest of his order: that lies on the iron behind it, done as well as this one.
  function* ends(r, skill) {
    const kind = inside(q), other = L.over > 0.5;
    k.play(kind === "juicy" ? "roast-open" : kind === "raw" ? "hand-slap" : "roast-dry"); k.rest(7); sits(view.end, 3.4); k.line(r.line);
    juice.m.position.copy(F.at(0, BOARD[1] + 0.0022, BOARD[2] + 0.095)); juice.m.quaternion.copy(F.q);
    yield* over(0.62, (u) => { const e = u < 0.72 ? ease(u / 0.72) : 1 + 0.05 * sin(((u - 0.72) / 0.28) * P); meat.open(e, other, SLIT); if (kind !== "dry") juice.set((kind === "juicy" ? 0.182 : 0.165) * ease(u)); uni.open.value = ease(u); S.calm = 1.4 + 1.8 * sin(min(1, u * 1.4) * P); });
    const n = min(13, max(0, r.good + r.more - 1)), bad = min(3, r.bad), geo = piece(), lost = mix(0.2), rest = [], pale = max(...q.a) <= GOLD[1] && max(...q.soot) < SOOT[1];
    k.drops.push(() => { geo.dispose(); wipe(lost); });
    // What is spoilt is so as he has spoilt this one: gone to coal, or as raw as it came.
    { const u = lost.userData.uni; if (!pale) { u.done.value.set(COAL * 0.9, COAL * 0.86); u.shrink.value = 1; u.glowing.value = 0.6; } u.bars.value.copy(uni.bars.value); }
    for (let i = 0; i < n + bad; i++) { const m = loaf(geo, i < n ? meat.mat : lost); m.scale.setScalar(K * 0.72); m.visible = false; put(m); rest.push({ m, bad: i >= n, gold: i >= n - r.more && i < n }); }
    const heap = (i) => { const col = i % 4, row = floor(i / 4) % 2, high = floor(i / 8); return { p: F.at((col - 1.5) * 0.205 + (row ? 0.03 : -0.02), G + high * HIGH * K * 0.84, (row ? 0.095 : -0.12) + 0.012 * sin(i * 5.1)), q: new T.Quaternion().copy(F.q).multiply(EU(0, 0.5 + 0.35 * sin(i * 3.7), 0)) }; };
    if (rest.length) {
      const sec = clamp(0.3 + rest.length * 0.06, 0.4, 1.15), one = 0.3;
      yield* over(sec + one, (_, t) => rest.forEach((v, j) => {
        const u = clamp((t - (sec * j) / rest.length) / one); if (u <= 0 || v.over) return;
        const to = heap(j); v.m.visible = true;
        v.m.position.copy(to.p).addScaledVector(UP, 0.3 * (1 - u * u)).addScaledVector(F.h, -0.1 * (1 - u)); v.m.quaternion.copy(to.q).multiply(spin.setFromAxisAngle(V(1, 0, 0), P * (1 - ease(u))));
        if (u >= 1) { v.over = true; k.play(v.bad ? "roast-dry" : "roast-slap", 0.5); S.gust = max(S.gust, 0.25); if (!v.bad) k.play("craft-clean", 0.55, v.gold ? 6 : min(5, j)); for (let i = 0; i < (v.gold ? 12 : 3); i++) k.ember(v.m.position, 0.9); if (v.gold) k.burst(v.m.position, UP, 10, "hot", 0.5); }
      }));
    }
    if (skill > 0) k.play("craft-gold"); else if (skill < 0) k.play("craft-lost");
    // He bends over it once more.
    yield* over(1.4, (u) => sits({ p: at.copy(view.end.p).lerp(view.end.at, 0.13 * ease(u)), at: view.end.at }, 3));
  }
}
