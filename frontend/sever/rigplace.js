// Where his bicycle really leans while he puts it together: no room made up for it, but his own house as it stands in the yard, seen from
// near by. As long as he has no garage that is the old wall at the corner with the little lean-to, then the raw boards of the shed, then the
// wall of the garage, and in the end the workshop. House and garage are drawn by wings.js, the lean-to by leanto.js, what hangs on the wall
// by bikewall.js; here are only the light, the sky, and what lives: dust, drops, a moth at the lantern. Which wall it is: wallOf() in bay.js.
// In the picture the bicycle leans at the origin, its nose to the right, and the wall lies behind it.
import * as T from "three";
import { Batch, MAT, U, fading } from "./batch.js";
import { wallOf } from "./bay.js";
import { bikewall, enamel } from "./bikewall.js";
import { apart, rand } from "./dice.js";
import { whole } from "./lawn.js";
import { START, plan, stageOf } from "./estate.js";
import { grounds } from "./estateground.js";
import { beam as prop, birch, cover, lantern, litter, rafters } from "./leanto.js";
import { sketch } from "./places.js";
import { FLOOR } from "./houses.js";
import { FIRE, NOOKS } from "./plot.js";
import { blot, halo, pane, ray } from "./rigroom.js";
import { daylight, trees } from "./worksite.js";
import { wings } from "./wings.js";

const P = Math.PI, E = P / 2, { sin, cos, max, min, abs, exp } = Math, V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
// The rail it leans on lies in this plane of the picture.
export const WALL = -0.36;
// What the light is like, level by level. All directions are those of the yard: 0 the south, a quarter turn the east. sun: [from where, how high,
// how strong, colour], low: where one sees it in the sky, sky: [from above, from below, how strong], lamp: [where in the picture, colour, how
// strong, how far], shine: [how large one sees it, how bright], dusk: how late it is, 0 to 1.
const LIGHT = [
  { sun: [41, 15, 5.2, 0xffcf96], low: [-38, 9], sky: [0xb4c4e4, 0x94785c, 2.05], lamp: [[-0.9, 1.3, 0.72], 0xffb25a, 3.4, 3.4], shine: [0.85, 0.62], dusk: 0.5 },
  { sun: [-80, 25, 6.4, 0xffc988], low: [-62, 10], sky: [0xc4d2e4, 0xa88a68, 3.5], lamp: [[1.3, 1.66, 0.36], 0xffb562, 6.4, 5.2], shine: [0.7, 0.5], dusk: 0.5 },
  { sun: [46, 10, 6, 0xffc489], low: [-38, 9], sky: [0xb8c6d4, 0x7e6a54, 1.55], lamp: [[1.08, 1.62, 0.62], 0xffb062, 7, 6], shine: [1.3, 0.55], dusk: 0.55 },
  { sun: [46, 10, 3.8, 0xffcf9c], low: [-38, 9], sky: [0xe4ecf2, 0xa09a90, 2.7], lamp: [[0.05, 1.6, 0.34], 0xfff2e0, 5, 5], shine: [0.01, 0], dusk: 0.5 },
];

// The ground and the grass of the yard, as they lie in the game just now: lent, not drawn again. at: where the picture is taken, there no blade
// grows right before his eye.
function lawn(world, [X, Z]) {
  const root = world?.place?.root, list = [], m4 = new T.Matrix4();
  if (!root || world.place.W?.zone) return list;
  for (const m of root.children) {
    const all = m.isInstancedMesh && whole(m);
    if (all && all.count > 900) {
      const near = [], a = all.instanceMatrix.array;
      for (let i = 0; i < all.count; i++) { const dx = a[i * 16 + 12] - X, dz = a[i * 16 + 14] - Z, d = dx * dx + dz * dz; if (d < 230 && !(dx > -0.4 && dx < 4.4 && abs(dz) < 4.2 && (dx > 1.3 || abs(dz) < 1.35))) near.push(i); }
      const c = new T.InstancedMesh(m.geometry, m.material, near.length), hue = all.instanceColor && new Float32Array(near.length * 3);
      near.forEach((i, j) => { c.setMatrixAt(j, m4.fromArray(a, i * 16)); if (hue) for (let k = 0; k < 3; k++) hue[j * 3 + k] = all.instanceColor.array[i * 3 + k]; });
      if (hue) c.instanceColor = new T.InstancedBufferAttribute(hue, 3);
      c.frustumCulled = false; c.receiveShadow = true; c.userData.mine = true;
      list.push(c);
    } else if (m.isMesh && String(m.material.customProgramCacheKey?.()).startsWith("land")) { const c = new T.Mesh(m.geometry, m.material); c.rotation.copy(m.rotation); c.position.copy(m.position); c.receiveShadow = true; list.push(c); }
  }
  return list;
}

// ---------- what one sees only from near by ----------
// Streaks that the rain has washed out of every nail and every sheet of iron.
const rust = (b, x, y, z, l = 0.3, w = 0.035, k = 0.8, turn = 0) => b.smear("sand", 0xe8863c, x, y - l, z, w, l, turn, k).smear("sand", 0xb05020, x + w * 0.2, y - l * 0.55, z + 0.001, w * 0.5, l * 0.55, turn, k);
// The old wall at the corner. b: at the foot of the wall behind the middle of the bicycle, z comes out of it. skin: what it is made of.
function oldWall(b, skin) {
  const nail = (x, y, z, l) => { b.cyl("*metal", 0x8a6a58, x, y - 0.002, z, 0.0085, 0.006, 6, 0.007, E, 0, 0); rust(b, x, y, z + 0.004, l, 0.022 + rand() * 0.014, 0.75); };
  const old = skin === "old", plank = old || skin === "mended" || skin === "modern";
  if (old) { b.box("wood", 0xb09a80, 0, 1.045, 0.04, 2.1, 0.13, 0.05, 0, 0, -0.006); for (const x of [-0.96, -0.3, 0.42, 0.98]) nail(x, 1.13, 0.068, 0.34 + rand() * 0.2); }
  // Nails in the boards, in two rows, and where they are gone a dark hole.
  if (plank) for (const y of [0.62, 1.52, 1.86]) for (let x = -0.92; x < 1.6; x += 0.222) if (rand() < 0.66) nail(x + (rand() - 0.5) * 0.03, y + (rand() - 0.5) * 0.02, 0.004, 0.1 + rand() * 0.24);
  // Damp climbs up at the foot of it, moss sits on the stones, and where the roof ends the rain has run down.
  for (const [x, y, w, h, a] of [[-0.7, 0.3, 1.3, 0.5, 0.5], [0.4, 0.26, 1.5, 0.46, 0.5], [1.3, 0.3, 0.9, 0.6, 0.4]]) b.smear("soot", 0x6a5a48, x, y, 0.006, w, h, 0, a);
  for (const [x, y, w, h, a] of [[-0.94, 0.34, 0.5, 0.34, 0.8], [-0.1, 0.33, 0.66, 0.2, 0.62], [0.72, 0.34, 0.5, 0.26, 0.7], [1.34, 0.3, 0.6, 0.4, 0.75]]) b.smear("moss", 0xc8d8a0, x, y, 0.014, w, h, 0, a, x);
  b.smear("web", 0xffffff, 0.94, 1.24, 0.03, 0.34, 0.34, 0, 0.55, P / 2);
  // Ivy has come round the corner.
  for (const [x, y, w, h, z, f] of [[-1.0, 0.28, 0.72, 0.96, 0.1, false], [-1.06, 1.0, 0.5, 0.72, 0.09, true]]) b.card("ivy", 0xe8f0d0, x, y, z, w, h, 0.08, { flip: f });
}
// The ground before it: what grows at the foot of the wall, leaves, little stones, the rings of old rain. hole: where the puddle lies.
function ground(b, level) {
  const tuft = (x, z, w, h, name = "grass", hex = 0xd4e0a8) => b.plant(name, hex, x, z, w, h, rand() * 3, 2, 0, -0.02);
  if (!level) {
    for (const [x, z, k] of [[-1.16, 0.0, 1.1], [-0.9, -0.04, 0.8], [-0.5, -0.05, 0.56], [0.06, -0.05, 0.5], [0.5, -0.05, 0.6], [0.95, -0.04, 0.7], [1.3, 0.02, 1], [1.64, 0.1, 1.15], [1.98, 0.2, 1.1], [-1.3, 0.5, 1.2], [-1.45, 0.95, 1.3], [1.9, 0.85, 1.2], [-1.24, 1.3, 1], [1.62, 1.38, 0.9]]) tuft(x + (rand() - 0.5) * 0.1, z, 0.34 * k, 0.22 * k, rand() < 0.3 ? "hay" : rand() < 0.3 ? "meadow" : "grass", rand() < 0.5 ? 0xe0e8b0 : 0xc8d49c);
    b.mark("rubble", 0xd8c8b4, -0.5, 0.5, 1.5, 1.2, 0.4, 0.75, 0.014).mark("rubble", 0xc8b8a4, 0.95, 0.72, 1.3, 1.3, 2.1, 0.7, 0.014).mark("leavesA", 0xffffff, 1.35, 0.34, 0.9, 0.9, 1.2, 0.95, 0.018).mark("leavesB", 0xffffff, -0.95, 0.72, 1, 1, 0.3, 0.95, 0.018).mark("leavesB", 0xffffff, 0.2, 1.2, 1.1, 1.1, 2.4, 0.9, 0.018).mark("tyres", 0x3a2a1e, -1.7, 0.66, 0.34, 2.2, E + 0.16, 0.26, 0.013);
    for (let i = 0; i < 26; i++) { const r = 0.012 + rand() * 0.03; b.at(0, 0).ball("rock", [0xc8bcb0, 0xa89c90, 0xd8ccbc][i % 3], -1.5 + rand() * 3.3, r * 0.4, 0.1 + rand() * 1.5, r, r * 0.66, r * 0.9, 6, 4); }
  } else if (level < 2) {
    b.mark("sand", 0xe0c8a8, -0.9, 0.5, 1.6, 1.1, 0.7, 0.5, 0.014).mark("oil", 0xffffff, 0.75, 1.0, 0.8, 0.7, 0.4, 0.55, 0.015).mark("leavesB", 0xffffff, -1.3, 0.66, 1.1, 1, 0.8, 0.9, 0.018).mark("leavesA", 0xffffff, -1.85, 0.3, 0.8, 0.8, 2.2, 0.9, 0.018).mark("crackA", 0xffffff, 0.3, 0.9, 1.5, 1.5, 1.1, 0.5, 0.013).mark("rubble", 0xffffff, 1.3, 0.2, 0.8, 0.6, 1, 0.6, 0.015);
  } else b.mark("oil", 0xffffff, 0.66, 1.15, 0.9, 0.7, 0.4, level > 2 ? 0.16 : 0.5, 0.015).mark("crackB", 0xffffff, -0.9, 1.2, 1.3, 1.3, 0.4, level > 2 ? 0.12 : 0.4, 0.013).mark("tyres", 0x000000, -0.4, 1.5, 0.5, 2.6, E, level > 2 ? 0.1 : 0.2, 0.014);
}

// Water in a hollow of the ground: the evening in it, and a ring wherever a drop falls. drops: [x, z, when it fell].
const POOL = {
  transparent: true, depthWrite: false, fog: false,
  vertexShader: "varying vec3 w; varying vec2 q; void main() { q = position.xz; vec4 a = modelMatrix * vec4(position, 1.); w = a.xyz; gl_Position = projectionMatrix * viewMatrix * a; }",
  fragmentShader: `uniform float t; uniform vec3 low, high, warm, drops[4]; uniform vec2 sun; varying vec3 w; varying vec2 q;
    float h(vec2 p) { return fract(sin(dot(p, vec2(12.9, 78.2))) * 43758.5); }
    float n(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h(i), h(i + vec2(1., 0.)), f.x), mix(h(i + vec2(0., 1.)), h(i + vec2(1., 1.)), f.x), f.y); }
    void main() {
      float r = length(q * vec2(1., 1.5)) + (n(q * 7.) - .5) * .17 + (n(q * 21.) - .5) * .05, a = smoothstep(.5, .43, r), rim = smoothstep(.62, .46, r);
      if (rim < .01) discard;
      vec2 k = vec2(n(q * 9. + t * .35) - .5, n(q * 9. - t * .3 + 7.) - .5) * .05;
      for (int i = 0; i < 4; i++) { vec2 d = q - drops[i].xy; float l = length(d), e = t - drops[i].z, b = exp(-abs(l - e * .34) * 34.) * max(0., 1. - e * .8) * step(0., e); k += d / max(l, .01) * b * .34 * sin((l - e * .34) * 120.); }
      vec3 v = normalize(cameraPosition - w), m = reflect(-v, normalize(vec3(k.x, 1., k.y))); float up = clamp(m.y, 0., 1.), f = .1 + .9 * pow(1. - max(0., v.y), 3.);
      vec3 c = mix(low, high, smoothstep(.0, .7, up)); float s = max(0., dot(normalize(m.xz), sun)); c += warm * (pow(s, 22.) * .8 + pow(s, 3.) * .25) * smoothstep(.75, .0, up);
      c = mix(vec3(.045, .03, .02), c, f * .92);
      gl_FragColor = vec4(mix(vec3(.05, .034, .022), c, a), mix(rim * .55, .94, a));
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
};

// s: his game, world: the yard as it is drawn in it.
export function place(s, world) {
  const w = wallOf(s), { level } = w, tone = LIGHT[level], e = plan(s), st = { ...START, ...e, folk: { ...s.folk }, town: false }, junk = [], keep = (v) => (junk.push(v), v), root = new T.Group(), stage = new T.Group(), near = new T.Group(), x0 = w.face - WALL, z0 = w.at[1];
  // The yard is turned so that the wall lies behind the bicycle.
  root.rotation.y = -P / 2;
  const low = level > 1 ? FLOOR : level ? 0.06 : 0;
  root.position.set(z0, -low, -x0);
  const inYard = (x, y, z) => V(x0 + z, y + low, z0 - x), skinAt = WALL - (w.face - { house: 5.12, kitchen: 11.12, shed: 11.185, garage: 11.12 }[w.id]);
  // What of the house one sees from here: inside the garage only that, outside everything that stands.
  const all = Object.keys(START).filter((k) => st[k] > 0 && !["farm", "fence", "mine"].includes(k)), only = level > 1 ? ["garage"] : ["house", ...all.filter((k) => k !== "house")], brush = new Proxy({}, { get: () => () => brush }), stand = [];
  let bench = null;
  const house = apart(4000, () => sketch(0, { ...s, estate: e }, (W) => {
    const { put } = W;
    // Nothing of it leaves the picture one by one: so it is in few pieces instead of many small ones.
    W.batch.square = 64;
    W.lamp = () => {}; W.fire = () => {}; W.near = true;
    // Under the lift he would stand with his own head, and the bench gives way when it comes between: it is drawn by itself.
    if (level > 1) W.put = (name, x, z, turn, o) => (name === "pit" ? null : name === "carbench" ? void (bench = (b) => W.draw(name, b.at(z0 - z, x - x0), { ...o })) : put(name, x, z, turn, o));
    wings(W, st, only);
    if (level < 2) { W.put = (name, x, z, ...a) => (abs(x - x0 - 1.6) < 3.4 && abs(z - z0) < 3.4 ? null : put(name, x, z, ...a)); grounds(W, brush, st, stageOf(e)); }
  })).root;
  root.add(house);
  const lent = lawn(world, [x0 + WALL, z0]);
  root.add(...lent);

  // ---------- what is drawn for this picture ----------
  // Each in the picture itself, and whatever can come between his eye and the bicycle as a piece of its own that gives way. high: it is a roof.
  const veils = [], veil = (g, o) => { const q = { g, shown: 1, mat: null, ...o }; veils.push(q); return q; };
  const draw = (fn, at = near) => { const b = new Batch(); fn(b.at(0, 0)); const g = b.mesh(); at.add(g); return g; };
  apart(5117 + level, () => {
    const wallward = (b) => b.at(0, skinAt);
    draw((b) => { if (!level) oldWall(wallward(b), w.skin); else bikewall(wallward(b), level, { fine: true, reach: level > 1 ? [-3.4, 3.8, -1.86] : undefined }); ground(b.at(0, WALL), level); });
    if (bench) veil(draw(bench), { box: [1.15, -0.5, 2.95, 0.5, 1.2] });
    if (level === 2) veil(draw((b) => enamel(b, tone.lamp[0][0], tone.lamp[0][1] + 0.06, tone.lamp[0][2])), { x: tone.lamp[0][0], z: tone.lamp[0][2], y: tone.lamp[0][1], lamp: true });
    if (level) return;
    // The lean-to is drawn from the line of the wall, in the measures of the yard.
    const [, n0, , n1] = NOOKS[w.id], half = (n1 - n0) / 2, mid = (n0 + n1) / 2, here = (b) => b.at(z0 - mid, skinAt - 0.12, -E), o = { half, fine: true };
    draw((b) => litter(here(b), half, true));
    veil(draw((b) => { birch(here(b), o); lantern(here(b), half, true); }), { x: -1.05, z: 0.86, lamp: true });
    veil(draw((b) => prop(here(b), o)), { x: 1.04, z: 0.84 });
    veil(draw((b) => { rafters(here(b), o); cover(here(b), o); }), { high: [-1.3, -0.5, 1.45, 1.12, 2.06, 1.66] });
  });
  // The roofs of shed and garage hang over him as well.
  if (level) { const roofs = house.children.filter((m) => /(roof|cover):/.test(String(m.userData.square || ""))); for (const m of roofs) veil(m, { high: [-9, -9, 9, 9, 2.5, 2.5] }); }
  if (level < 2) { const far = new Batch(), g = new T.Group(); far.square = 64; apart(4100, () => trees(far)); far.build(g); for (const m of g.children) m.castShadow = false; root.add(g); stand.push(g); }

  // ---------- the light ----------
  // Through which openings it falls: between the boards of the shed, through gate and window of the garage.
  const holes = level === 1 ? Array.from({ length: 15 }, (_, i) => ({ dir: "v", x: 11.16, z: z0 + 1.7 - i * 0.267, w: 0.02, lo: 0.12, hi: 1.8 })) : level > 1 ? [{ dir: "h", x: 14.8, z: 4, w: 3.1, lo: 0.05, hi: 2.4 }, { dir: "h", x: 12.05, z: 4, w: 0.9, lo: 0.9, hi: 2.05 }] : [];
  const light = daylight(root, { area: [x0 - 1.6, z0 - 2, x0 + 2.4, z0 + 2], holes }, { sun: [tone.sun[0], tone.sun[1], tone.sun[0], tone.sun[1]] }), { sun, sky, dome } = light, uni = dome.material.uniforms, rad = P / 180;
  light.set(tone.dusk);
  const shafts = light.beams.material.uniforms.k, strong = shafts.value * (level === 1 ? 0.5 : 0.8);
  sun.color.setHex(tone.sun[3]); sun.intensity = tone.sun[2];
  sky.color.setHex(tone.sky[0]); sky.groundColor.setHex(tone.sky[1]); sky.intensity = tone.sky[2];
  uni.sun.value.set(sin(tone.low[0] * rad) * cos(tone.low[1] * rad), sin(tone.low[1] * rad), cos(tone.low[0] * rad) * cos(tone.low[1] * rad));
  Object.assign(sun.shadow.camera, { left: -2.5, right: 2.5, top: 2.3, bottom: -2.3, near: 1, far: 50 });
  sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.01;
  const lamp = V(...tone.lamp[0]), sprite = (w2, h2, o) => { const q = new T.Sprite(keep(new T.SpriteMaterial({ map: (sprite.map ??= keep(halo())), blending: T.AdditiveBlending, depthWrite: false, fog: false, toneMapped: false, transparent: true, ...o }))); q.scale.set(w2, h2, 1); return q; };
  const bulb = sprite(tone.shine[0], tone.shine[0], { opacity: tone.shine[1] }), beam = new T.Mesh(new T.PlaneGeometry(2, 2), pane(keep, ray(), { transparent: true, blending: T.AdditiveBlending, depthWrite: false, opacity: 0, side: T.DoubleSide, toneMapped: false }));
  bulb.position.copy(lamp); bulb.renderOrder = 7; bulb.visible = tone.shine[1] > 0;
  beam.visible = false;
  // The fire in the yard, far behind the corner.
  const fire = level < 2 ? sprite(2.6, 2.2, { opacity: 0.5, color: 0xff9a4a }) : null;
  if (fire) { fire.position.set(z0 - FIRE[1], 0.55, FIRE[0] - x0); fire.renderOrder = 6; near.add(fire); }
  const whole = new T.Group();
  whole.add(root, near, bulb, beam);

  // ---------- what lives ----------
  let clock = 0, pool = null, drip = null, moth = null;
  if (!level) {
    const g = keep(new T.CircleGeometry(0.72, 40).rotateX(-P / 2)), m = keep(new T.ShaderMaterial({ ...POOL, uniforms: { t: { value: 0 }, low: uni.low, high: uni.high, warm: uni.warm, sun: { value: new T.Vector2(-0.5, -0.86).normalize() }, drops: { value: Array.from({ length: 4 }, () => V(0, 0, -99)) } } }));
    pool = new T.Mesh(g, m);
    pool.position.set(0.72, 0.016, 0.98);
    pool.renderOrder = 1;
    near.add(pool);
    // From the lower edge of the iron it drips, now here, now there.
    drip = { i: 0, next: 0.6, falls: Array.from({ length: 3 }, () => { const d = new T.Mesh(keep(new T.SphereGeometry(0.0055, 6, 5)), keep(new T.MeshBasicMaterial({ color: 0xf0dcc0, fog: false }))); d.scale.y = 2; d.visible = false; near.add(d); return { d, v: 0, x: 0, z: 0 }; }) };
  }
  if (level < 2) moth = [0, 1].map((i) => { const d = sprite(0.05, 0.03, { opacity: 0.8, color: i ? 0xffe0b0 : 0xfff0d8 }); near.add(d); return { d, a: i * 2.4, w: 2.6 + i * 1.3, r: 0.1 + i * 0.06 }; });
  function lives(dt) {
    if (pool) {
      pool.material.uniforms.t.value = clock;
      if ((drip.next -= dt) < 0) { drip.next = 0.7 + Math.random() * 2.2; const q = drip.falls.find((v) => !v.d.visible); if (q) { const x = 0.42 + Math.random() * 0.62; q.d.visible = true; q.v = 0; q.d.position.set(x, 1.6, 1.0 + Math.random() * 0.1); } }
      for (const q of drip.falls) if (q.d.visible) { q.v += 9.8 * dt; q.d.position.y -= q.v * dt; if (q.d.position.y < 0.02) { q.d.visible = false; pool.material.uniforms.drops.value[drip.i++ % 4].set(q.d.position.x - pool.position.x, q.d.position.z - pool.position.z, clock); } }
    }
    for (const q of moth || []) { q.a += q.w * dt * (1 + 0.6 * sin(clock * 1.7 + q.w)); const r = q.r * (1 + 0.5 * sin(clock * 2.3 + q.w)); q.d.position.set(lamp.x + cos(q.a) * r, lamp.y + sin(clock * 3.1 + q.w) * 0.07 + 0.02, lamp.z + sin(q.a) * r); q.d.scale.x = 0.022 + 0.03 * abs(sin(clock * 31 + q.a)); q.d.scale.y = 0.02; }
    if (fire) fire.material.opacity = 0.34 + 0.12 * sin(clock * 9) * sin(clock * 5.3) + 0.05 * sin(clock * 17);
  }

  // ---------- what comes between ----------
  // Places on the bicycle that have to stay in sight.
  const MARKS = [[-0.9, 0.4], [-0.62, 0.75], [-0.3, 1.02], [0, 0.45], [0.42, 1.12], [0.62, 0.78], [0.95, 0.4]], q = V();
  function hides(o, eye) {
    if (o.box) { const [a, b, c, d, top] = o.box; for (const [x, y] of MARKS) for (let i = 1; i < 20; i++) { q.set(x, y, 0).lerp(eye, i / 20); if (q.x > a && q.x < c && q.z > b && q.z < d && q.y < top) return true; } return false; }
    if (!o.high) { if (eye.z < o.z + 0.2) return false; const x = eye.x + ((o.x - eye.x) * eye.z) / (eye.z - o.z); return x > -1.16 && x < 1.16; }
    const [a, b, c, d, top, low] = o.high;
    for (const [x, y] of MARKS) for (let i = 1; i < 14; i++) { q.set(x, y, 0).lerp(eye, i / 14); if (q.x > a && q.x < c && q.z > b && q.z < d && q.y > top + ((low - top) * (q.z - b)) / (d - b) - 0.06) return true; }
    return false;
  }
  function veiled(dt, eye) {
    for (const o of veils) {
      const want = hides(o, eye) ? (o.high ? 0 : 0.12) : 1;
      if (o.shown === want) continue;
      o.shown += (want - o.shown) * (1 - exp(-dt * 8));
      if (abs(o.shown - want) < 0.01) o.shown = want;
      const clear = o.shown < 1;
      // While it is hardly there any more it may not hide the pale parts behind it either.
      if (clear) Object.assign(o.mat ??= keep(fading()), { opacity: o.shown, depthWrite: o.shown > 0.6 });
      (o.g.isMesh ? [o.g] : o.g.children).forEach((m) => { const type = m.userData.type; if (type === "solid" || type === "tall") { m.material = clear ? o.mat : MAT[type]; m.visible = o.shown > 0.01; } else m.visible = o.shown > 0.6; });
      if (o.lamp) out.shine = tone.shine[1] * o.shown;
    }
  }
  // All drawings share these numbers with the yard. Here nothing grows, and nobody has to stay visible.
  const was = { focus: U.focus.value.map((v) => v.clone()), rise: U.rise.value.clone(), lift: U.lift.value, mark: U.mark.value.clone(), lure: U.lure.value };
  U.focus.value.forEach((v) => v.set(0, -99, 0, 0)); U.rise.value.set(0, 0, 0, 0); U.lift.value = 99; U.mark.value.set(0, 0, 0, 0); U.lure.value = 0;
  const air = world?.mood ? [world.mood.sky, world.mood.air ?? 0.8] : null;
  const out = {
    root: whole, stage, level, wall: w, sun, sky, fog: root.fog, hue: tone.lamp[1], power: tone.lamp[2], far: tone.lamp[3], clear: root.fog?.color, lamp: [lamp.x, lamp.y + 0.22, lamp.z - 0.1], bulb, beam, sprite, shade: () => blot(keep), high: 0, veils, shine: tone.shine[1],
    // eye: from where he looks, in the picture.
    step(dt, eye) {
      clock += dt;
      light.step(clock, dt, inYard(eye.x, eye.y, eye.z));
      // Seen along them the sheets of light lie one behind the other.
      shafts.value = strong * (1 - 0.78 * min(1, abs(eye.x) / max(0.5, eye.z) / 1.6));
      veiled(dt, eye);
      lives(dt);
    },
    size(h) { light.size(h); },
    dispose() {
      light.dispose();
      for (const m of lent) { m.removeFromParent(); if (m.userData.mine) m.dispose(); }
      for (const g of [house, near, ...stand]) { g.traverse((m) => { if (m.isMesh && !m.userData.shared) m.geometry.dispose(); }); g.removeFromParent(); }
      for (const j of junk) j.dispose();
      U.focus.value.forEach((v, i) => v.copy(was.focus[i])); U.rise.value.copy(was.rise); U.lift.value = was.lift; U.mark.value.copy(was.mark); U.lure.value = was.lure;
      if (air) U.air.value.setHex(air[0]).multiplyScalar(air[1]);
      whole.removeFromParent(); stage.removeFromParent();
    },
  };
  return out;
}
