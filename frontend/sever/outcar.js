// «Гром» on the road, seen from behind and from above: the car out of his own yard, whole, in its own paint and with everything that hangs on it, he
// himself at the wheel, and all that a heavy old car does when it is driven like this: it dives, leans and hops, throws up water and dust, its lamps
// shine into the fog, fire comes out of its pipes, and the less is left of it the more one sees of that. In the end it boils over and stands there.
// The rules: roads.js and ramming.js, the camera: follow.js, the road around it: fog.js.
import * as T from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { AXLE, HOOD, LID, PIPES, SEAT, TAILS, WHEEL, car, crumple } from "./car.js";
import { createBoardView } from "./boardview.js";
import { SLOTS } from "./boarders.js";
import { createFollow } from "./follow.js";
import { hold } from "./grasp.js";
import { SCARS } from "./grom.js";
import { createGunfx } from "./gunfx.js";
import { live as gunOf } from "./gunlive.js";
import { bare, specOf } from "./gunmods.js";
import { C as AT, HOLD, createMoves } from "./gunmoves.js";
import { fitted } from "./inhand.js";
import { grip } from "./people3d.js";
import { createPlume } from "./plume.js";
import { break8 } from "./ramming.js";
import { sparely } from "./spare.js";

const { sin, cos, min, max, abs, atan, exp, random, sign, PI: P } = Math, clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v), mix = (a, b, t) => a + (b - a) * t, ease = (t) => { t = clamp(t); return t * t * (3 - 2 * t); }, wob = (n) => (random() - 0.5) * 2 * n;
// Both sides of it, and both of his hands: written down once, because nothing new is made for a picture.
const BOTH = [-1, 1], HANDS = [0, 1];
// How far its middle is behind the point that counts in the rules, and how far before its middle the lamps are.
export const FRONT = 1.26;
const NOSE = 2.45;
// Half as wide as its tyres stand: over that line it turns when it falls over. LIFT: from that much of a tilt on the wheels of the other side leave the ground.
const EDGE = 0.95, LIFT = 0.5;
const paper = (w, h, draw) => { const c = document.createElement("canvas"); c.width = w; c.height = h; draw(c.getContext("2d"), w, h); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return t; };

// ---------- pictures ----------
// Blood: a splash with drops that ran on, four of them in one picture.
const splash = () => paper(256, 256, (c) => {
  for (let k = 0; k < 4; k++) {
    const x = 64 + (k % 2) * 128, y = 64 + (k >> 1) * 128;
    for (let i = 0; i < 34; i++) { const a = random() * 6.28, d = (random() ** 1.7) * 48, r = max(1.6, (1 - d / 56) * (5 + random() * 14)); c.fillStyle = "rgba(" + (92 + random() * 40) + ",8,6," + (0.5 + random() * 0.42) + ")"; c.beginPath(); c.ellipse(x + cos(a) * d, y + sin(a) * d * 0.9, r, r * (0.7 + random() * 0.5), a, 0, 7); c.fill(); }
    for (let i = 0; i < 5; i++) { c.strokeStyle = "rgba(110,10,8,.7)"; c.lineWidth = 2 + random() * 4; c.beginPath(); const a = x - 26 + random() * 52; c.moveTo(a, y); c.lineTo(a + random() * 6, y + 16 + random() * 34); c.stroke(); }
  }
});
// Glass that something has hit.
const crack = () => paper(256, 256, (c, n) => {
  const m = n / 2, rays = Array.from({ length: 13 }, (_, i) => { let a = (i / 13) * 6.28 + random() * 0.3, x = m, y = m; const l = [[x, y]]; for (let k = 0; k < 5; k++) { a += (random() - 0.5) * 0.4; const d = (7 + k * 9) * (0.6 + random() * 0.8); x += cos(a) * d; y += sin(a) * d; l.push([x, y]); } return l; });
  for (const [w, col] of [[5, "rgba(200,212,212,.35)"], [2.6, "rgba(244,250,248,.95)"]]) { c.strokeStyle = col; c.lineWidth = w; for (const l of rays) { c.beginPath(); l.forEach((p, i) => c[i ? "lineTo" : "moveTo"](...p)); c.stroke(); } for (const k of [1, 2, 3]) rays.forEach((l, i) => { if ((i + k) % 3 === 0) return; c.beginPath(); c.moveTo(...l[k]); c.lineTo(...rays[(i + 1) % 13][k]); c.stroke(); }); }
  const g = c.createRadialGradient(m, m, 0, m, m, 30); g.addColorStop(0, "rgba(250,252,252,.95)"); g.addColorStop(1, "rgba(250,252,252,0)"); c.fillStyle = g; c.fillRect(m - 32, m - 32, 64, 64);
});
// What the road does to paint. Red: how soon it is gone at this spot, long scratches first, then whole patches. Green: where mud sticks.
const wear = () => {
  const t = paper(256, 256, (c, n) => {
    c.fillStyle = "#000"; c.fillRect(0, 0, n, n); c.globalCompositeOperation = "lighter";
    // Whatever leaves the picture on one side comes in again on the other one.
    const round = (x, y, r, draw) => { for (const a of [-n, 0, n]) for (const b of [-n, 0, n]) if (x + a + r > 0 && x + a - r < n && y + b + r > 0 && y + b - r < n) { c.save(); c.translate(x + a, y + b); draw(); c.restore(); } };
    for (let i = 0; i < 40; i++) { const r = 8 + random() * 22, v = 70 + random() * 110; round(random() * n, random() * n, r, () => { const g = c.createRadialGradient(0, 0, 0, 0, 0, r); g.addColorStop(0, "rgba(" + v + ",0,0,1)"); g.addColorStop(0.6, "rgba(" + v * 0.6 + ",0,0,1)"); g.addColorStop(1, "rgba(0,0,0,1)"); c.fillStyle = g; c.fillRect(-r, -r, r * 2, r * 2); }); }
    for (let i = 0; i < 26; i++) { const l = 20 + random() * 60, a = wob(0.35), v = 120 + random() * 135; round(random() * n, random() * n, l, () => { c.rotate(a); c.strokeStyle = "rgba(" + v + ",0,0,1)"; c.lineWidth = 1.5 + random() * 3; c.beginPath(); c.moveTo(-l / 2, 0); c.lineTo(l / 2, wob(3)); c.stroke(); }); }
    for (let i = 0; i < 90; i++) { const r = 6 + random() * 26, v = 60 + random() * 90; round(random() * n, random() * n, r, () => { const g = c.createRadialGradient(0, 0, 0, 0, 0, r); g.addColorStop(0, "rgba(0," + v + ",0,1)"); g.addColorStop(1, "rgba(0,0,0,1)"); c.fillStyle = g; c.fillRect(-r, -r, r * 2, r * 2); }); }
  });
  t.colorSpace = T.NoColorSpace; t.wrapS = t.wrapT = T.RepeatWrapping;
  return t;
};

// Everything of one stuff that never moves by itself becomes one piece: forty small boxes would be forty orders to the phone. but: what stays as it is.
function weld(g, but = []) {
  const kinds = new Map(), home = new T.Matrix4(), M = new T.Matrix4(), walk = (o) => { if (but.includes(o)) return; if (o.isMesh) kinds.set(o.material, [...(kinds.get(o.material) || []), o]); o.children.forEach(walk); };
  g.updateMatrixWorld(true);
  home.copy(g.matrixWorld).invert();
  walk(g);
  for (const [mat, list] of kinds) {
    const one = new T.Mesh(mergeGeometries(list.map((m) => m.geometry.applyMatrix4(M.multiplyMatrices(home, m.matrixWorld)))), mat);
    Object.assign(one, { name: list[0].name, renderOrder: list[0].renderOrder });
    for (const m of list) { m.removeFromParent(); m.geometry.dispose(); }
    g.add(one);
  }
}

// ---------- pieces that fly ----------
const HUES = { bale: [0xd8b04a, 0xc09a3a, 0xe8c868], crates: [0xc09a6a, 0x9a7a50, 0xd8b48a], pallets: [0xc09a6a, 0x9a7a50], drum: [0xa8543c, 0x7a3a2a], tub: [0x7d8588, 0x5a6266], wreck: [0x8a4a34, 0x5a6266, 0x2a2c2e], stump: [0x9a6d4a, 0x6a4a30], sparks: [0xffd060, 0xffb040, 0xfff2c0], glass: [0xd8eae8, 0xb8d0d0, 0xf0fafa], rubber: [0x17181a, 0x232427], turf: [0x5a5a30, 0x7a6a3a, 0x3f3a28] };
// How a piece of each is: long, thick, wide, and how far from that.
const SHAPES = { bale: [0.34, 0.05, 0.05], crates: [0.5, 0.035, 0.12], pallets: [0.5, 0.035, 0.12], sparks: [0.11, 0.022, 0.022], glass: [0.07, 0.012, 0.06], rubber: [0.3, 0.04, 0.12], turf: [0.12, 0.07, 0.09], wreck: [0.26, 0.03, 0.17] }, LUMP = [0.2, 0.08, 0.16];
function createPieces(most = 64) {
  const m = new T.InstancedMesh(new T.BoxGeometry(1, 1, 1), new T.MeshStandardMaterial({ roughness: 0.9 }), most), list = Array.from({ length: most }, () => ({ t: 9, k: "", x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, a: 0, v: 0, s: 1, hex: 0, long: 1 })), M4 = new T.Matrix4(), Q = new T.Quaternion(), EU = new T.Euler(), V = new T.Vector3(), S = new T.Vector3(), C = new T.Color();
  let next = 0;
  m.frustumCulled = false; m.count = 0; m.visible = false;
  m.setColorAt(0, C.setHex(0xffffff));
  return {
    mesh: m,
    add(k, x, y, z, vx, vy, vz, long = 1.5) { const q = list[next], hue = HUES[k] || HUES.crates; next = (next + 1) % most; q.k = k; q.x = x; q.y = y; q.z = z; q.vx = vx; q.vy = vy; q.vz = vz; q.t = 0; q.long = long; q.a = random() * 6; q.v = 5 + random() * 9; q.s = 0.6 + random() * 0.8; q.hex = hue[next % hue.length]; },
    move(dt) {
      let n = 0;
      for (const q of list) {
        if (q.t >= q.long || (q.t += dt) >= q.long) continue;
        q.vy -= 12 * dt; q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt;
        if (q.y < 0.04) { q.y = 0.04; q.vy *= -0.32; q.vx *= 0.55; q.vz *= 0.55; q.v *= 0.5; }
        const [a, b, c] = SHAPES[q.k] || LUMP, s = q.s * min(1, (q.long - q.t) * 5);
        m.setMatrixAt(n, M4.compose(V.set(q.x, q.y, q.z), Q.setFromEuler(EU.set(q.a + q.t * q.v, q.a * 2, q.t * q.v * 0.8)), S.set(a * s, b * s, c * s)));
        m.setColorAt(n++, C.setHex(q.hex));
      }
      m.count = n; m.visible = n > 0;
      if (n) m.instanceMatrix.needsUpdate = m.instanceColor.needsUpdate = true;
    },
    clear() { m.dispose(); m.geometry.dispose(); m.material.dispose(); },
  };
}

// ---------- what lies on the ground ----------
// The shadow under it, the light of its lamps before it: it makes lighter what is there, grass and people as well, and hides nothing. wide: with the row on its roof.
function createGround(wide, own) {
  const all = new T.Group(), L = wide ? 58 : 40, W = wide ? 30 : 22, flat = (w, l) => own(new T.PlaneGeometry(w, l).rotateX(-P / 2)), head = "varying vec2 vU; void main() { vU = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }";
  const shade = new T.Mesh(flat(4.4, 8), own(new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { k: { value: 1 } }, vertexShader: head, fragmentShader: "uniform float k; varying vec2 vU; void main() { vec2 q = abs(vU) - vec2(.62, 2.05); float d = length(max(q, 0.)) + min(max(q.x, q.y), 0.); gl_FragColor = vec4(.03, .035, .03, .78 * k * smoothstep(.95, -.35, d)); }" })));
  shade.position.set(0, 0.03, 0); shade.renderOrder = 1;
  // on: how bright the left and the right lamp are.
  const shine = own(new T.ShaderMaterial({ transparent: true, depthWrite: false, depthTest: false, blending: T.CustomBlending, blendSrc: T.DstColorFactor, blendDst: T.OneFactor, uniforms: { on: { value: new T.Vector2(1, 1) }, hue: { value: new T.Color(0xffe8c0) } }, vertexShader: head,
    fragmentShader: `uniform vec2 on; uniform vec3 hue; varying vec2 vU;
      float lobe(float x, float v) { float a = (vU.x - x) / (v * ${wide ? ".3" : ".24"} + .5); return exp(-a * a * 1.6); }
      void main() { float v = ${(L / 2).toFixed(1)} - vU.y; float k = (lobe(-.58 - v * .035, v) * on.x + lobe(.58 + v * .035, v) * on.y) * smoothstep(.2, 4.5, v) * pow(max(0., 1. - v / ${L.toFixed(1)}), 1.35); gl_FragColor = vec4(hue * k * ${wide ? ".8" : ".66"}, 1.); }` }));
  const pool = new T.Mesh(flat(W, L), shine);
  pool.position.set(0, 0.06, -NOSE - 0.6 - L / 2); pool.renderOrder = 2;
  // The same light in the fog: a fan from each side, two layers of it.
  const pts = [], uv = [], idx = [], F = wide ? 46 : 32;
  for (const [x, tip, lift] of [[-0.58, -1, -0.006], [0.58, 1, -0.006], [-0.58, -1, 0.02], [0.58, 1, 0.02]]) { const at = pts.length / 3; for (let i = 0; i <= 8; i++) { const v = (i / 8) ** 1.5; for (const q of [-1, 1]) { pts.push(x + tip * v * 1.6 + q * (0.1 + v * F * 0.2), 0.62 + lift * v * F, -v * F); uv.push(q, v, tip); } if (i) { const j = at + i * 2; idx.push(j - 2, j - 1, j, j - 1, j + 1, j); } } }
  const fan = own(new T.BufferGeometry());
  fan.setAttribute("position", new T.Float32BufferAttribute(pts, 3)); fan.setAttribute("ray", new T.Float32BufferAttribute(uv, 3)); fan.setIndex(idx);
  const air = own(new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending, uniforms: { on: shine.uniforms.on, hue: { value: new T.Color(0xffe2ac) } }, vertexShader: "attribute vec3 ray; varying vec3 vR; void main() { vR = ray; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }", fragmentShader: `uniform vec2 on; uniform vec3 hue; varying vec3 vR; void main() { float k = ${wide ? ".17" : ".13"} * (vR.z < 0. ? on.x : on.y) * exp(-vR.x * vR.x * 4.) * pow(1. - vR.y, 1.3) * smoothstep(0., .02, vR.y); gl_FragColor = vec4(hue * k, 1.); }` }));
  const beams = new T.Mesh(fan, air);
  beams.position.z = -NOSE; beams.renderOrder = 3;
  for (const m of [shade, pool, beams]) { m.frustumCulled = false; all.add(m); }
  return { all, shade, pool, beams, on: shine.uniforms.on.value };
}
// Fire at every one of these mouths: [x, y, z, and where it blows to]. Blue at its root, then white and yellow, red at its torn end.
function createFlames(mouths, own) {
  const pos = [], ray = [], idx = [], D = new T.Vector3(), N = new T.Vector3(), R = new T.Vector3(), n = 5;
  mouths.forEach((list, k) => list.forEach(([x, y, z, dx, dy, dz], m) => {
    D.set(dx, dy, dz).normalize();
    const long = [1.5, 1, 0.62][k], wide = [0.17, 0.13, 0.11][k];
    for (const turn of [0, P / 2]) {
      N.set(D.z, 0, -D.x).normalize(); R.crossVectors(D, N); N.multiplyScalar(cos(turn)).addScaledVector(R, sin(turn));
      for (let i = 0; i <= n; i++) { const u = i / n, at = pos.length / 3; for (const q of [-1, 1]) { pos.push(x + D.x * long * u + N.x * wide * q, y + D.y * long * u + N.y * wide * q, z + D.z * long * u + N.z * wide * q); ray.push(q, u, m * 1.7 + k * 3.1 + turn); } if (i) idx.push(at - 2, at - 1, at, at - 1, at + 1, at); }
    }
  }));
  const g = own(new T.BufferGeometry());
  g.setAttribute("position", new T.Float32BufferAttribute(pos, 3)); g.setAttribute("ray", new T.Float32BufferAttribute(ray, 3)); g.setIndex(idx);
  const m = new T.Mesh(g, own(new T.ShaderMaterial({
    transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending, uniforms: { clock: { value: 0 }, k: { value: 0 } },
    vertexShader: "attribute vec3 ray; varying vec3 vR; void main() { vR = ray; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }",
    fragmentShader: `uniform float clock, k; varying vec3 vR;
      float dots(float n) { return fract(sin(n * 12.9898) * 43758.5453); }
      float soft(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); float a = i.x + i.y * 57.; return mix(mix(dots(a), dots(a + 1.), f.x), mix(dots(a + 57.), dots(a + 58.), f.x), f.y); }
      void main() {
        float u = vR.y / max(.05, k * (.72 + .28 * sin(clock * 61. + vR.z * 5.))), n = soft(vec2(vR.x * 1.6 + vR.z * 9., vR.y * 5. - clock * 17.));
        float wide = (.34 + .9 * u) * (1. - u * u) + .04, body = smoothstep(1., .25, abs(vR.x) / max(.05, wide) + (n - .5) * 1.3 * u) * smoothstep(1., .72, u + (n - .5) * .5);
        vec3 hue = mix(mix(vec3(.3, .45, 1.), vec3(1., .86, .5), smoothstep(.02, .2, u)), mix(vec3(1., .5, .1), vec3(.9, .16, .03), smoothstep(.55, 1., u)), smoothstep(.2, .6, u));
        gl_FragColor = vec4(hue * body * (1.5 - u * .6), 1.);
      }`,
  })));
  m.frustumCulled = false; m.visible = false; m.renderOrder = 5;
  return m;
}
// Where its wheels have been: two dark lines behind it, as far as the camera sees them.
function createTracks(n = 26) {
  const g = new T.BufferGeometry(), at = new Float32Array(n * 12), how = new Float32Array(n * 4), idx = [];
  for (let s = 0; s < 2; s++) for (let i = 1; i < n; i++) { const a = (s * n + i) * 2; idx.push(a - 2, a - 1, a, a - 1, a + 1, a); }
  for (let i = 0; i < n * 2; i++) at[i * 6 + 1] = at[i * 6 + 4] = -1;
  g.setAttribute("position", new T.BufferAttribute(at, 3).setUsage(T.DynamicDrawUsage)); g.setAttribute("how", new T.BufferAttribute(how, 1).setUsage(T.DynamicDrawUsage)); g.setIndex(idx);
  const m = new T.Mesh(g, new T.ShaderMaterial({ transparent: true, depthWrite: false, vertexShader: "attribute float how; varying float vK; void main() { vK = how; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }", fragmentShader: "varying float vK; void main() { gl_FragColor = vec4(.045, .04, .034, vK); }" }));
  m.frustumCulled = false; m.renderOrder = 1;
  let last = 1e9;
  return {
    mesh: m,
    // l, r: where the two wheels are, k: how hard they press. The first point of each line goes with them, every half a metre a new one stays.
    move(lx, lz, rx, rz, k) {
      const far = abs(lz - last) > 0.55;
      if (far) { last = lz; for (let s = 0; s < 2; s++) { at.copyWithin((s * n + 1) * 6, s * n * 6, (s * n + n - 1) * 6); how.copyWithin((s * n + 1) * 2, s * n * 2, (s * n + n - 1) * 2); } }
      for (let s = 0; s < 2; s++) { const i = s * n * 6, x = s ? rx : lx, z = s ? rz : lz; at[i] = x - 0.12; at[i + 3] = x + 0.12; at[i + 1] = at[i + 4] = 0.024; at[i + 2] = at[i + 5] = z; how[s * n * 2] = how[s * n * 2 + 1] = k; }
      g.attributes.position.needsUpdate = g.attributes.how.needsUpdate = true;
    },
    clear() { g.dispose(); m.material.dispose(); },
  };
}

const RISES = { lift: 1.3, drag: 1.5 }, SMOKES = { lift: 1, drag: 1.1 }, FIRE = { glow: 1, drag: 3 }, MIST = [0xf4f7f6, 0xdfe5e3, 0xc6cecc];
// ---------- all of it ----------
// What its wheels throw up, on the lane and beside it. SPRAY: what water does in the air, RUBBER: what burns when they stand or spin on tarmac.
const SOIL = [0xb4aea0, 0x9c8c62], SPRAY = { lift: -5.5, drag: 1.1 }, RUBBER = 0xa9acad;
// figure: makes the hero in his own clothes. gun: what he shoots with, guns: all he may take for that on this ride. look: how the car looks, see shape() in grom.js, kit: what hangs on it. edge: where the
// lane ends, tar: it is one of tarmac, wet(x, m): how much water stands at that spot of it. mild: a weak device.
export function createOutcar({ figure, gun = null, guns = gun ? [gun] : [], look = {}, kit = {}, steady = false, mild = false, play = () => {}, edge = 3.4, tar = false, wet = () => 0 }) {
  const all = new T.Group(), root = sparely(() => car({ ...look, flat: false, crack: false, dent: false, drop: false, gone: false, door: 0, ride: true })), u = root.userData, { body } = u, eye = createFollow("grom", steady), junk = [], own = (t) => (junk.push(t), t), calm = steady ? 0.35 : 1;
  const plume = createPlume({ most: mild ? 90 : 150 }), pieces = createPieces(mild ? 40 : 64), ground = createGround(!!kit.rack, own), tracks = createTracks(), lid = u.lids[0].j, hood = u.hood.j, door = u.door.j;
  all.add(root, ground.all, tracks.mesh, pieces.mesh, plume.mesh);
  weld(body, [hood, lid, door, u.front]); for (const j of [hood, lid, door]) weld(j);
  // Its face, its engine, its belly and the bonnet from below are only there when one gets to see them: when it stands there, or lies there.
  const face = [u.front, ...hood.children.filter((m) => m.name === "parts")];
  for (const m of face) m.visible = false;
  root.traverse((m) => { if (m.isMesh) { m.castShadow = m.receiveShadow = false; m.frustumCulled = false; } });

  // ---------- paint and glass that the road leaves its marks on ----------
  const HOME = new T.Matrix4(), spots = Array.from({ length: 8 }, () => new T.Vector4(0, 0, 0, 0)), turns = Array.from({ length: 8 }, () => new T.Vector4()), marks = { home: { value: HOME }, spots: { value: spots }, turns: { value: turns }, stain: { value: own(splash()) }, wear: { value: own(wear()) }, web: { value: own(crack()) }, worn: { value: 0 }, mud: { value: 0 }, broken: { value: 0 }, clay: { value: new T.Color(SOIL[1]) } };
  const live = (m, name, what) => {
    const q = own(m.clone()), old = m.onBeforeCompile;
    q.onBeforeCompile = (sh, R) => {
      old?.call(m, sh, R);
      Object.assign(sh.uniforms, marks);
      // Every corner knows where it is on the whole car, also one of the bonnet.
      sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nuniform mat4 home; varying vec3 vCar;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvCar = (home * modelMatrix * vec4(position, 1.)).xyz;");
      sh.fragmentShader = sh.fragmentShader.replace("#include <common>", `#include <common>
        uniform vec4 spots[8], turns[8]; uniform sampler2D stain, wear, web; uniform float worn, mud, broken; uniform vec3 clay; varying vec3 vCar; float red = 0.;
        vec4 blood() { vec4 b = vec4(0.); for (int i = 0; i < 8; i++) if (spots[i].w > 0.) { vec3 q = (vCar - spots[i].xyz) / spots[i].w; vec2 p = mat2(turns[i].x, turns[i].y, -turns[i].y, turns[i].x) * vec2(q.x, q.z - q.y * .8); if (max(abs(p.x), abs(p.y)) < .96) { vec4 t = texture2D(stain, p * .25 + .25 + .5 * vec2(mod(float(i), 2.), floor(mod(float(i), 4.) * .5))); b = mix(b, vec4(t.rgb * .8, 1.), smoothstep(.1, .6, t.a) * turns[i].z); } } red = b.a; return b; }`).replace("#include <color_fragment>", "#include <color_fragment>\n" + what)
        // It does not shine like paint and glass.
        .replace("#include <lights_physical_fragment>", "#include <lights_physical_fragment>\ntotalEmissiveRadiance *= 1. - red; material.specularColor *= 1. - red; material.specularF90 *= 1. - red;");
    };
    q.customProgramCacheKey = () => "out:" + name;
    return q;
  };
  const made = new Map();
  root.traverse((o) => {
    if (!o.isMesh || (o.name !== "paint" && o.name !== "glass")) return;
    if (!made.has(o.material)) made.set(o.material, o.name === "paint"
      ? live(o.material, "paint", `{ vec2 w = texture2D(wear, vMapUv * 1.9).rg; float gone = smoothstep(1. - worn, 1.06 - worn, w.r + .02) * step(.01, worn), low = clamp((.62 - vCar.y) / .34, 0., 1.) + clamp((-2.1 - vCar.z) / .3, 0., 1.) * .5;
          diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(.05, .035, .03), vec3(.2, .19, .18), smoothstep(.0, .25, w.r - 1. + worn)), gone * .9);
          diffuseColor.rgb = mix(diffuseColor.rgb, clay * .5, clamp(low * mud * (.35 + w.g * 1.6), 0., .88));
          vec4 b = blood(); diffuseColor.rgb = mix(diffuseColor.rgb, b.rgb, b.a * .85); }`)
      // One looks through it from behind, and what has hit it stays.
      : live(o.material, "glass", `{ diffuseColor.a *= .62; vec4 b = blood(); diffuseColor = mix(diffuseColor, vec4(b.rgb, .9), b.a * .85);
          vec2 q = vCar.z < -.4 ? vec2((vCar.x - .16) * .95, (vCar.z + 1.02) * 1.05) + .5 : vec2((vCar.x + .2) * .8, (vCar.z - .5) * 1.3) + .5; vec4 k = texture2D(web, q) * step(max(abs(q.x - .5), abs(q.y - .5)), .5) * min(1., broken);
          q = vec2((vCar.x + .33) * 1.3, (vCar.z + .86) * 1.4) + .5; k = max(k, texture2D(web, q) * step(max(abs(q.x - .5), abs(q.y - .5)), .5) * clamp(broken - 1., 0., 1.) * step(vCar.z, -.4));
          diffuseColor = mix(diffuseColor, vec4(.86, .92, .92, .96), k.a * .9); }`));
    o.material = made.get(o.material);
  });
  // ---------- its lamps behind ----------
  const red = own(mergeGeometries(TAILS.map(([x, y, z]) => new T.BoxGeometry(0.16, 0.082, 0.02).translate(x, y, z - 0.01)))), glow = own(new T.MeshBasicMaterial({ color: 0xff2a14, toneMapped: false, fog: false })), tail = new T.Mesh(red, glow);
  tail.frustumCulled = false;
  body.add(tail);

  // ---------- he sits at the wheel ----------
  // What he carries on his back and on his belt lies beside him.
  const he = figure?.();
  if (he) {
    for (const o of he.kit?.list || []) for (const g of [o.hand, o.stays || o.away]) g?.removeFromParent();
    he.load?.scale.setScalar(0.001);
    he.g.position.set(SEAT[0], SEAT[1] - 0.88, SEAT[2]);
    he.g.traverse((m) => { if (m.isMesh) m.castShadow = m.receiveShadow = false; });
    body.add(he.g);
    he.legs.forEach((leg, i) => { leg.up.rotation.set(-1.42, 0, (i ? 1 : -1) * 0.12); leg.low.rotation.x = 0.95; });
    he.arms.forEach((arm, i) => { arm.up.rotation.set(-1, 0, (i ? -1 : 1) * 0.12); arm.low.rotation.x = -0.55; });
    he.fists?.(true, true);
  }
  const held = [0, 0, 0], along = [0, 0, 0];
  // turn: how far the wheel in his hands is turned, lean, nod: where he is thrown.
  function drives(turn, lean, nod) {
    const to = aims[1] - aims[0];
    he.torso.rotation.set(-0.1 + nod, turn * 0.12 + to * 0.35, lean);
    he.head.rotation.set(0.06 - nod * 0.6, -turn * 0.3 + to * 0.8, -lean * 0.7);
    if (!he.fine) return;
    for (const i of HANDS) { const a = (i ? 0.1 : P - 0.1) + turn * 0.9, c = cos(a) * 0.18, s = sin(a) * 0.18; held[0] = c; held[1] = WHEEL[1] + s * 0.93 - he.g.position.y; held[2] = WHEEL[2] + s * 0.37 - he.g.position.z; along[0] = -sin(a); along[1] = cos(a) * 0.93; along[2] = cos(a) * 0.37; if (helps && i !== last) { const q = ease(helps); held[0] = mix(held[0], -0.03, q); held[1] = mix(held[1], LAP.y - 0.1 - he.g.position.y, q); held[2] = mix(held[2], 0.42, q); along[0] *= 1 - q; along[1] = mix(along[1], 1, q); } grip(he, i, held, along); }
    if (aims[0] || aims[1]) for (const i of HANDS) if (aims[i]) points(i);
  }
  // ---------- he shoots at who hangs on it ----------
  const part = (name) => body.children.find((m) => m.name === name);
  // One hand stays at the wheel. With the other one he aims out of his own window, or past the empty seat through the one over there: 0 is his right hand, 1 his left one.
  const fist = new T.Group(), muzzle = new T.Object3D(), aims = [0, 0], chest = [new T.Vector3(-1.1, 1.05, 0), new T.Vector3(1.1, 1.05, 0)], DOWN = new T.Vector3(0, -1, 0), FROM = new T.Vector3(), TO = new T.Vector3(), Q = new T.Quaternion(), HAND = new T.Quaternion();
  // mind: every gun kicks and is loaded here as it is in the yard, see gunmoves.js. inside: how far his arm has come in to load it, helps: how far his other hand has left the wheel for that.
  const mind = createMoves(), fx = gun && figure ? createGunfx(body, { size: 1.3, order: 7, glow: false }) : null, LAP = new T.Vector3(SEAT[0] + 0.03, 1.0, SEAT[2] + 0.37), IN = new T.Vector3(), UP8 = new T.Vector3(), SIDE8 = new T.Vector3(), TURN = new T.Matrix4();
  let mark = null, flare = 0, last = 1, fires = false, inside = 0, helps = 0;
  fist.position.set(0, -0.03, 0.03); fist.visible = false; fist.add(muzzle);
  const open = (s) => { const { index } = part("glass").geometry, [from, n] = u.windows[s]; if (index.getX(from + 1) === index.getX(from)) return false; for (let i = from; i < from + n; i++) index.setX(i, 0); index.needsUpdate = true; return true; };
  const barrels = {}, arms = (k) => { for (const [v, { q, at }] of Object.entries(barrels)) { q.visible = v === k; if (v === k) { muzzle.position.copy(at); mind.take(bare(k), q.scale.x); } } };
  if (gun && he) {
    for (const k of guns) if (!barrels[k]) {
      const q = fitted(gunOf(k), k), h = HOLD[bare(k)], u = q.scale.x, end = q.userData.live.mouth;
      q.rotation.x = P; q.position.set(0, h.grip[0] * u, h.grip[1] * u); fist.add(q);
      barrels[k] = { q, at: new T.Vector3(end.x * u, (h.grip[0] - end.y) * u, (h.grip[1] - end.z) * u) };
    }
    fist.traverse((o) => { if (o.isMesh) { o.castShadow = o.receiveShadow = false; o.frustumCulled = false; } });
    arms(gun);
    open(1);
  }
  // loads: what is in the gun and how far he is with it, see magazine.js. He loads it in his lap: his arm comes in, and for a moment nobody holds the wheel.
  function aimed(dt, busy, loads) {
    const share = gun ? loads?.share ?? null : null, works = share !== null && share < 0.87;
    mind.load(share); mind.step(dt, { aim: !!mark, near: true, still: steady, empty: !!loads?.empty }); fx?.step(dt);
    inside += ((works ? 1 : 0) - inside) * min(1, dt * (works ? 10 : 14)); if (inside < 0.01) inside = 0;
    helps += ((works && share > 0.22 && share < 0.78 ? 1 : 0) - helps) * min(1, dt * 11); if (helps < 0.01) helps = 0;
    const s = !gun || busy ? 0 : mark ? -mark.side : share !== null ? (last ? 1 : -1) : 0;
    if (s) { const i = s > 0 ? 1 : 0; if (mark) chest[i].set(s * 1.1, 1.08, SLOTS[mark.slot] - 0.05); if (i !== last || !fist.parent) { last = i; he?.arms[i].hand.add(fist); } }
    for (const i of HANDS) { const want = s && (i ? 1 : -1) === s ? 1 : 0; aims[i] += (want - aims[i]) * min(1, dt * (want ? 12 : 7)); if (aims[i] < 0.01) aims[i] = 0; }
    fist.visible = aims[last] > 0.4;
    for (const e of mind.heard) if (e !== "brass" && e !== "out") play(e, 0.7);
    mind.heard.length = 0;
  }
  // The arm goes out to him, and the gun looks at his chest. Each of them throws it back and up in its own way.
  function points(i) {
    const arm = he.arms[i], k = aims[i], to = chest[i], back = -mind.kicks[AT.z] * 1.1, up = mind.kicks[AT.pitch], long = !!HOLD[mind.k]?.butt;
    he.torso.updateMatrixWorld(true);
    body.localToWorld(TO.copy(to)); arm.up.getWorldPosition(FROM);
    // His own window is right beside him: there the hand is outside of it.
    if (i) body.localToWorld(A.set(0.96 - back, 1.09 + up * 0.08, clamp(to.z * 0.3, -0.32, 0.2))); else A.copy(TO).sub(FROM).setLength(0.56 - back).add(FROM).addScaledVector(DOWN, -0.05 - up * 0.08);
    if (inside) A.lerp(body.localToWorld(IN.copy(LAP)), inside);
    hold(arm, A, B.set(0, -1, 0), k);
    arm.up.updateMatrixWorld(true);
    arm.hand.getWorldPosition(B);
    arm.low.getWorldQuaternion(Q).invert();
    TO.sub(B).normalize(); TO.y += up * 0.6;
    // In his lap a short one looks up, a long one lies across to the empty seat.
    if (inside) TO.lerp(IN.set(long ? -0.95 : -0.3, long ? 0.34 : 0.85, long ? 0.2 : 0.42).transformDirection(body.matrixWorld), inside);
    TO.normalize();
    // Its grip hangs down, wherever it looks.
    UP8.set(0, 1, 0).addScaledVector(TO, -TO.y).normalize(); TO.negate(); SIDE8.crossVectors(TO, UP8);
    arm.hand.quaternion.slerp(HAND.setFromRotationMatrix(TURN.makeBasis(SIDE8, TO, UP8)).premultiply(Q), k);
    fist.updateWorldMatrix(true, true);
    const { q } = barrels[gun] || {};
    if (q) { q.userData.live.set(mind.parts); if (fires) { fires = false; fx?.flash(q, bare(gun), !!specOf(gun)?.quiet); } }
  }

  // ---------- what the road has done to it ----------
  // One after the other, see SCARS in grom.js. He may set out with some of them, and then they are there without a word.
  const scars = new Set();
  // Whatever shines in this box of its iron shines no more.
  const dim = ([x0, x1], [y0, y1], [z0, z1], on = part("parts")) => { const { position: p, color: q } = on.geometry.attributes; for (let i = 0; i < p.count; i++) if (p.getX(i) > x0 && p.getX(i) < x1 && p.getY(i) > y0 && p.getY(i) < y1 && p.getZ(i) > z0 && p.getZ(i) < z1) q.setXYZW(i, 0.02, 0.008, 0.006, 0.05); q.needsUpdate = true; };
  let ajar = 0, limp = 0, blind = 0;
  const SCAR = {
    crack() { marks.broken.value = 1; },
    dent() { crumple(part("paint").geometry); crumple(part("parts").geometry, undefined, false); for (const [j, from] of [[hood, HOOD], [lid, LID]]) for (const m of j.children) crumple(m.geometry, from, m.name === "paint"); ajar = 1; },
    drop() { marks.broken.value = 2; open(1); },
    gone() { red.setDrawRange(108, 108); dim([-0.82, -0.2], [0.64, 0.77], [-2.6, -2.34]); dim([0.58, 0.82], [0.54, 0.76], [2.33, 2.6], u.front.children[0]); blind = 1; },
    flat() { limp = 1; },
  };
  // k: what, loud: it happens right now, and something flies off.
  function scar(k, loud) {
    scars.add(k);
    SCAR[k]();
    if (!loud) return;
    const off = (kind, n, [x, y, z], [vx, vy]) => { for (let i = 0; i < n; i++) { at(x + wob(0.3), y + wob(0.1), z + wob(0.3)); pieces.add(kind, A.x, A.y, A.z, vx + wob(2.5), vy + random() * 2.5, -pace * 25 * (0.55 + random() * 0.3), 1.4); } };
    shake = max(shake, 1);
    if (k === "crack") { play("shatter", 0.6); off("glass", 9, [0, 1.15, -1.2], [0, 1.5]); }
    else if (k === "dent") { play("dent", 1); off("wreck", 7, [-0.8, 0.7, -2.2], [2, 1.5]); fly("sparks", A.x, A.z, 8); dive[1] -= 0.6; }
    else if (k === "drop") { play("shatter", 0.9); off("glass", 12, [0.8, 1.1, 0], [-2.5, 1]); }
    else if (k === "gone") off("glass", 6, [-0.5, 0.7, -2.45], [0, 1]);
    else { play("bang", 1); off("rubber", 9, [0.9, 0.3, 1.4], [-2.5, 2]); tip[1] -= 1.2; dive[1] += 1; }
  }
  // ---------- how it moves ----------
  // Springs: how far it dives, leans and stands up, each with its speed.
  const dive = [0, 0], tip = [0, 0], heave = [0, 0], surge = [0, 0], spring = (q, k, c, dt) => { q[1] += (-k * q[0] - c * q[1]) * dt; q[0] += q[1] * dt; };
  let yaw = 0, turnBy = 0, pace = null, revs = 0.2, shake = 0, clock = 0, gear = -1, dead = 0, air = 0, rise = 0, vx0 = 0, brake = 0, thrown = 0, spun = 0, vapour = 0, blown = 0, spat = 0, hoodV = 0, lifted = 0, dragged = 0, tilt = 0, roll = 0, rollV = 0, skid = 0, free = 0, heat = 0, ends = null, far = 0, known = false, ajar0 = 0, ajarV = 0;
  // How wet its two rear wheels are, and when it was last heard.
  const soaked = [0, 0], sight = { x: 0, z: 0, sway: 0, shake: 0, lean: 0, rush: 0, lies: 0, whole: 0 };
  // Something high stands right on its way: that he must not fail to see, whatever it hides.
  const ahead = (run) => { for (const o of run.things) { if (o.z - o.d > run.m + 30) break; if (o.high && !o.hit && o.z + o.d > run.m && abs(o.x - run.x) < o.w + 1) return true; } return false; };
  let swash = -9;
  const A = new T.Vector3(), B = new T.Vector3(), at = (x, y, z) => A.set(x, y, z).applyMatrix4(body.matrixWorld);
  // Something red on it. x: how far to the left of its middle.
  let drop = 0;
  function splat(x, big = 1, where = null) {
    const i = drop++ % 8, r = where === null ? random() : 2, size = (0.19 + random() * 0.17) * big;
    // Most of it goes over the bonnet, some over the glass and the roof, and a little comes down behind.
    if (r > 1) spots[i].set(x, 0.85, where, size); else if (r < 0.5) spots[i].set(clamp(x, -0.7, 0.7), 0.95, 1 + random() * 1.1, size); else if (r < 0.8) spots[i].set(clamp(x, -0.5, 0.5), 1.33, -0.45 + random() * 0.6, size); else spots[i].set(clamp(x, -0.6, 0.6), 1.05, -1.5 + random() * 0.6, size * 0.8);
    const a = random() * 6.28;
    turns[i].set(cos(a), sin(a), 0.92, 16);
  }
  // k: what it was made of, x, z: where it was, in the world. It bursts up and to both sides, and the car is through before it comes down.
  function fly(k, x, z, n = 14, speed = 1) {
    const hot = k === "sparks", v = pace * 25;
    for (let i = 0; i < n; i++) { const a = wob(1), up = random(); pieces.add(k, x + wob(hot ? 0.3 : 0.8), hot ? 0.3 + random() * 0.5 : 0.3 + random() * 1.1, z + wob(0.5), a * (hot ? 5 : 6.5), 1.6 + up * (hot ? 3.5 : 5.5), -v * (0.25 + random() * 0.5) * speed, hot ? 0.7 : 1.7); }
    if (!hot) for (let i = 0; i < 4; i++) plume.add(x + wob(0.8), 0.6, z + wob(0.4), wob(2.5), 1 + random(), -v * 0.35, 0.5, 1.6, k === "bale" ? 0xd8c080 : 0xa89880, 0.5, 0.8);
  }
  // White, out of every gap around the bonnet, in jets to both sides and straight up. much: how hard.
  function steam(much) {
    const s = random() < 0.5 ? -1 : 1, jet = random() < 0.45;
    at(s * (jet ? 0.8 : random() * 0.6), 0.98, 0.9 + random() * 1.5);
    plume.add(A.x, A.y, A.z, (jet ? -s * (1.6 + random() * 1.6) : wob(0.7)) * much, (jet ? 0.5 : 1.3) + random() * 1.7 * much, -pace * 25 * 0.6 + wob(0.5), 0.2 + random() * 0.12, 1.1 + much * (0.5 + random() * 0.8), MIST[Math.floor(random() * 3)], 0.26 + 0.24 * much, 1.2 + random() * 0.9, RISES);
  }
  // Three seconds of fire: straight back from the four pipes below its tail, and from everything else that is a pipe. Each mouth has a flame of two leaves
  // across each other, and what comes off them flies on by itself.
  const MOUTHS = [PIPES.flatMap(([x, y, z]) => [[x - 0.05, y, z, 0, 0.02, -1], [x + 0.05, y, z, 0, 0.02, -1]]), [-1, 1].flatMap((s) => [[s * 1.04, 0.24, -0.9, s * 0.35, 0.03, -0.9], [s * 1.04, 0.31, -0.9, s * 0.35, 0.03, -0.9]]), [-1, 1].flatMap((s) => [0, 1, 2].map((i) => [s * 0.67, 1.2, 1.1 + i * 0.16, s * 0.34, 0.6, -0.5]))].slice(0, kit.turbo ? 3 : 1);
  const flames = createFlames(MOUTHS, own);
  body.add(flames);
  function burns(dt, speed) {
    for (spat += dt * 120; spat > 1; spat--) {
      const q = random(), where = MOUTHS[q < 0.6 ? 0 : q < 0.85 ? 1 : 2], [x, y, z, dx, dy, dz] = where[Math.floor(random() * where.length)], far = 5 + random() * 5, t = random() * 0.1;
      at(x + dx * far * t, y + dy * far * t, z + dz * far * t);
      // The car looks along minus z in the world.
      plume.add(A.x, A.y, A.z, -dx * far + wob(0.5), dy * far + random() * 0.8, -speed - dz * far, 0.08, 0.9, random() < 0.5 ? 0xffa030 : 0xff5210, 0.7, 0.14 + random() * 0.14, FIRE);
    }
  }
  // It falls over to that side, bounces once, and slides over the road on its door.
  function topples(dt, side, speed) {
    const was = abs(roll);
    rollV += side * (3 + 11 * abs(sin(roll))) * dt;
    roll += rollV * dt;
    if (abs(roll) > P / 2) {
      const hard = abs(rollV);
      roll = (side * P) / 2; rollV *= -0.22;
      if (hard > 1.2) {
        shake = 2.4; heave[1] += 1; marks.broken.value = 2;
        for (let i = 0; i < 22; i++) { at(-side * (0.95 - random() * 0.3), 0.2 + random() * 1, wob(2.2)); pieces.add(i % 3 ? "glass" : "sparks", A.x, 0.15, A.z, side * (1 + random() * 4) + wob(2), 1.5 + random() * 4, -speed * (0.4 + random() * 0.6) + wob(3), 1.2); }
        for (let i = 0; i < 9; i++) { at(-side * 0.9, 0.5, wob(2.3)); plume.add(A.x + side * random(), 0.3, A.z, side * (1 + random() * 2.5), 0.6 + random(), -speed * 0.5, 0.4, 2, SOIL[0], 0.6, 0.9); }
      }
    }
    if (was < 1.4) return;
    skid += side * min(1, speed * 0.11) * dt;
    for (dragged += speed * dt; dragged > 0.5; dragged -= 0.5) {
      at(-side * 0.97, 0.3 + random() * 0.6, wob(2.1));
      for (let i = 0; i < 2; i++) pieces.add("sparks", A.x, 0.06, A.z, wob(3), 1 + random() * 2.6, -speed * (0.3 + random() * 0.5), 0.55);
      plume.add(A.x, 0.2, A.z, wob(1), 0.5, -speed * 0.35, 0.26, 1.5, SOIL[0], 0.5, 0.7);
    }
  }
  // Smoke comes out of both sides of the bonnet, the more and the darker the less is left of it, and what hangs down or has no air any more strikes sparks.
  // Two tones each time, so that one sees it on grass and on tarmac.
  const SMOKE = [[0xe6eae8, 0xcfd4d2], [0xc6c8c6, 0x8e908e], [0x8c8c8a, 0x3c3a38], [0x55524f, 0x141312]];
  function suffers(dt, c, speed, out) {
    if (out) { for (blown += dt * 24; blown > 1; blown--) steam(0.8); return; }
    const bad = c.hp > 75 ? 0 : clamp((80 - c.hp) / 78);
    for (blown += bad ? dt * (8 + bad * 24) : 0; blown > 1; blown--) {
      const s = random() < 0.62 ? 1 : -1;
      at(s * (0.7 + random() * 0.15), 0.98, 1 + random() * 1.2);
      plume.add(A.x, A.y, A.z, -s * (0.35 + random() * 0.7), 0.8 + random() * 0.9, -speed * (0.84 + random() * 0.1), 0.14 + bad * 0.08, 0.9 + bad * 0.4, SMOKE[min(3, Math.floor(bad * 4))][random() < 0.45 ? 0 : 1], 0.66 + bad * 0.24, 0.6 + bad * 0.5, SMOKES);
    }
    if (!ajar || air > 0) return;
    dragged += speed * dt;
    if (dragged > 1.4) { dragged = random() * 0.6; at(-0.9, 0.06, -2.36); for (let i = 0; i < 2; i++) pieces.add("sparks", A.x, 0.07, A.z, wob(1.5), 0.8 + random() * 1.8, -speed * (0.3 + random() * 0.3), 0.45); if (limp) { at(0.86, 0.05, 1.45); pieces.add("sparks", A.x, 0.07, A.z, -1 - random() * 2, 1 + random() * 1.5, -speed * 0.5, 0.4); plume.add(A.x, 0.2, A.z, -0.8, 0.5, -speed * 0.5, 0.2, 1.2, 0x3a3836, 0.34, 0.6); } }
  }
  // One wheel, how much it has under it: water where some stands, earth and grass beside the lane. On dry tarmac there is nothing, as long as it neither stands
  // nor spins: then it smokes. i: 0 on the right, 1 on the left.
  function throws(i, speed, hard) {
    const s = i ? 1 : -1;
    at(s * 0.84, 0.1, -1.6);
    const beside = abs(A.x) > edge, pool = tar && !beside ? wet(A.x, -A.z) : 0, was = soaked[i];
    soaked[i] = beside ? 0 : max(pool, was - 0.045);
    if (pool > 0.35) {
      // Into it: a wall of water to the outside. Through it: a fan behind the wheel.
      const into = was < 0.3, n = into ? 6 : 3;
      if (into && clock - swash > 0.5) { swash = clock; play("puddle", 0.8, undefined, -s * 0.4); }
      for (let k = 0; k < n; k++) plume.add(A.x - s * random() * 0.2, 0.12, A.z + random() * 0.8, -s * (1.8 + random() * (into ? 5.5 : 3.4)), 1.7 + random() * (into ? 2.8 : 1.7), -speed * (0.3 + random() * 0.25), 0.1 + random() * 0.08, 1.5 + random(), 0xe6eef0, 0.5, 0.42 + random() * 0.25, SPRAY);
    } else if (!beside && soaked[i] > 0.12) plume.add(A.x, 0.14, A.z + random() * 0.5, -s * random() * 0.8, 0.9 + random() * 0.8, -speed * 0.4, 0.1, 1.3, 0xdde5e6, 0.34 * soaked[i], 0.35, SPRAY);
    if (beside || !tar) {
      plume.add(A.x + wob(0.12), 0.16, A.z + random() * 0.6, -s * (0.5 + random() * 1.2), 0.5 + random() * 0.9, -speed * 0.32, 0.16 + random() * 0.1, 1.5 + hard, SOIL[beside ? 1 : 0], (beside ? 0.6 : 0.42) + hard * 0.3, 0.5 + random() * 0.3);
      if (beside && random() < 0.4) pieces.add("turf", A.x, 0.15, A.z, -s * (0.5 + random() * 2), 1.8 + random() * 2.4, -speed * 0.35, 0.8);
    } else if (hard && pool < 0.3) plume.add(A.x + wob(0.1), 0.14, A.z + random() * 0.5, -s * (0.3 + random()), 0.5 + random() * 0.7, -speed * 0.28, 0.2, 2.2, RUBBER, 0.55, 0.6 + random() * 0.3);
  }
  // Where the flash is, in the world: at the end of the gun, and never on this side of the glass.
  function mouth(to) { muzzle.getWorldPosition(to); body.worldToLocal(to); const s = last ? 1 : -1; if (!fist.visible || !he?.fine) to.set(s * 0.9, 1.12, 0.1); to.x = s * max(0.84, s * to.x); return body.localToWorld(to); }
  const board = createBoardView({ body, plume, pieces, splat, soil: SOIL[1] });
  return {
    all, body, board,
    // Somebody or something is hit. side: from where it comes, seen by him, from -1, on the left, to 1.
    bump(side, power = 1) { dive[1] += 0.55 * power; tip[1] -= side * 0.6 * power; heave[1] += 0.35 * power; surge[1] += 1.6 * power; shake = max(shake, 0.5 * power); },
    stop(side) { dive[1] += 1.5; tip[1] -= side * 1.5; heave[1] += 0.8; shake = 2.2; brake = 1; },
    jump() { rise = max(rise, 2.5); dive[1] -= 1.1; shake = max(shake, 0.6); },
    splat, fly,
    // f: whoever he could hit right now, or nobody.
    aim(f) { mark = f?.board === "on" ? f : null; },
    // It goes off. to: where its flash is, hit: it was no miss. gap: so many seconds until the next one, done: that was the last one in it.
    shot(f, to, hit, gap = 0.4, done = false) {
      const i = f.side < 0 ? 1 : 0, s = i ? 1 : -1;
      mind.shot(gap, done); fires = true; inside = 0;
      flare = gun && specOf(gun)?.quiet ? 0 : 1; if (i !== last) he?.arms[i].hand.add(fist); last = i; aims[i] = max(aims[i], 0.8);
      chest[i].set(s * 1.1, 1.08, SLOTS[f.slot] - 0.05);
      mouth(to);
      // The one over there is still up, the first time.
      if (!i && open(-1)) { play("shatter", 0.6); for (let k = 0; k < 9; k++) pieces.add("glass", to.x, to.y, to.z + wob(0.3), -s * (1 + random() * 3), 0.6 + random() * 1.6, -pace * 25 * 0.7, 1); }
      for (let k = 0; k < 2; k++) plume.add(to.x - s * 0.1, to.y, to.z, -s * (0.6 + random()), 0.5 + random() * 0.4, -pace * 25 * 0.75, 0.1, 1, 0xd8d8d4, 0.5, 0.45);
      if (!hit) return;
      // Dark and little, and gone at once.
      at(chest[i].x + s * 0.1, chest[i].y, chest[i].z);
      for (let k = 0; k < 3; k++) plume.add(A.x, A.y, A.z, -s * (0.6 + random() * 1.6), 0.6 + random(), -pace * 25 * 0.8, 0.07, 0.8, 0x5c1410, 0.6, 0.3);
      board.event({ t: "hit8", side: f.side }, f);
    },
    // from: where a bullet starts, to: where it goes. Both go on with the car.
    muzzle(from, to) { mouth(from); if (to) body.localToWorld(to.copy(chest[last])); },
    disarm() { gun = null; mind.take(""); },
    arm(k) { gun = k; arms(k); },
    // How his hands are with it, for whoever wants to know.
    get mind() { return mind; }, get inside() { return inside; },
    // The gun in his hand while he aims, and where he aims at, for the light of a laser.
    barrel: () => (fist.visible && aims[last] > 0.85 ? barrels[gun]?.q : null),
    boil() { dead = 0; shake = 1.6; dive[1] += 1.2; hoodV = -7; for (let i = 0; i < 14; i++) steam(1); },
    get revs() { return revs; }, get fog() { return vapour; },
    // Nothing of it depends on how large the picture is.
    size() {},
    // Everything that comes only later is there once, behind the curtain, so that the first dust, the first shot and the first fire cost no picture. Returns what puts it back.
    show() { const list = [plume.mesh, pieces.mesh, flames, fist, ...face].filter((o) => !o.visible), one = pieces.mesh.count; for (const o of list) o.visible = true; plume.mesh.geometry.instanceCount = pieces.mesh.count = 1; return () => { for (const o of list) o.visible = false; plume.mesh.geometry.instanceCount = 0; pieces.mesh.count = one; }; },
    move(run, dt, cam) {
      clock += dt;
      // He is there: the rules stand still, and he brakes and rolls out.
      if (run.state === "done") { ends ??= run.pace; if (ends > 0 && dt) { ends = max(0, ends - dt * 1.9); far += ends * run.feel.speed * dt; brake = max(brake, ends > 0.05 ? 1 : 0.4); } }
      const c = run.car, { x } = run, m = run.m + far, z = -(m - FRONT), out = !!run.wreck, top = run.feel.strafe || 8, sway = ends === null ? clamp(run.vx / top, -1, 1) : 0, hot = c.boost > 0 && ends === null, v = ends ?? run.pace, speed = run.feel.speed * v;
      pace ??= v;
      // ---------- its engine ----------
      // The gears: it turns faster and faster, and drops back when he shifts up.
      const g = v < 0.3 ? 0 : v < 0.6 ? 1 : v < 0.95 ? 2 : 3, high = out ? 0.05 : g === 0 ? 0.25 + v * 2.2 : g === 1 ? 0.2 + (v - 0.3) * 2.2 : g === 2 ? 0.32 + (v - 0.6) * 1.7 : hot ? 1 : 0.62 + (v - 0.95) * 3;
      if (gear < 0) gear = g;
      if (g !== gear) { if (g > gear && !out && dt) { play("shift", 0.7); dive[1] += 0.3; for (const [px, py, pz] of PIPES) { at(px, py, pz); plume.add(A.x, A.y, A.z, 0, 0.4, -speed * 0.5, 0.16, 1.1, 0x8a8c8c, 0.4, 0.7); } } gear = g; }
      revs += (clamp(high, 0, 1) - revs) * min(1, dt * 8);

      // ---------- its weight ----------
      const push = (v - pace) / max(dt, 1e-3), pull = (run.vx - vx0) / max(dt, 1e-3);
      pace = v; vx0 = run.vx;
      if (out) dead += dt;
      if (dt) { dive[1] += clamp(-push * 0.16, -1.1, 2.4) * min(1, dt * 60) * 0.35; tip[1] += clamp(pull * 0.0045, -0.3, 0.3); surge[1] += clamp(-push * dt * 25, -3, 14); }
      // The lamps behind tell it only when it really gets slower.
      brake = clamp(max(brake - dt * 1.7, run.wreck ? 1 - dead * 0.6 : 0));
      for (let i = 0; i < 2; i++) { spring(dive, 95, 10, dt / 2); spring(tip, 85, 9, dt / 2); spring(heave, 170, 13, dt / 2); spring(surge, 110, 15, dt / 2); }
      // Off the ground, and down again.
      if (air > 0 || rise > 0) { rise -= 9.8 * dt; air += rise * dt; if (air <= 0) { air = 0; heave[1] -= min(1.6, -rise * 0.5); dive[1] += 0.5; shake = max(shake, 0.9); rise = 0; for (const s of BOTH) for (const q of [AXLE.front, AXLE.rear]) { B.set(s * 0.9, 0.1, q).applyMatrix4(root.matrixWorld); for (let i = 0; i < 2; i++) plume.add(B.x, 0.2, B.z, -s * (1 + random() * 2), 0.8, -speed * 0.3, 0.3, 1.8, SOIL[abs(x) > edge ? 1 : 0], 0.45, 0.7); } } }
      // It looks where it goes, its tail a little later, and before it turns back its front wheels do.
      for (const m of face) m.visible = out || abs(tilt) > LIFT;
      const way = -atan(run.vx / max(6, speed)) * 0.95 + (out ? 0.2 * ease(dead / 1.2) : 0), was = yaw;
      yaw += (way - yaw) * min(1, dt * 7);
      turnBy += ((way - yaw) * 2.4 + (dt ? (yaw - was) / dt : 0) * 0.05 - turnBy) * min(1, dt * 12);
      shake = max(0, shake - dt * 3);
      // Stones under the wheels, and eight cylinders that shake what they hang in.
      const go = min(1, v), rough = (sin(m * 1.9) * 0.008 + sin(m * 4.7 + 1) * 0.005) * go, purr = sin(clock * (90 + revs * 90)) * 0.0016 * (out ? 0 : 1);
      // Whoever hangs on it pulls it over to his side: first it only leans on its springs, then the wheels of the other side hang in the air, and when it is too
      // much it falls on its side and slides.
      const want = run.board?.tilt || 0, over = run.wreck?.tip || 0;
      tilt += (want - tilt) * min(1, dt * 7);
      if (over) topples(dt, over, speed); else { const u = max(0, (abs(tilt) - LIFT) / (1 - LIFT)); rollV = (u ** 1.25 * 0.5 * (1 + 0.1 * sin(clock * 9)) * sign(tilt) - roll) * min(1, dt * 9); roll += rollV; }
      const aside = sign(roll) * EDGE * (1 - cos(roll));
      root.position.set(x + aside * cos(yaw + skid), air * calm + EDGE * abs(sin(roll)), z - aside * sin(yaw + skid));
      root.rotation.set(-rise * 0.03 * (air > 0 ? 1 : 0) * calm, P + yaw + skid, roll, "YXZ");
      for (const q of SCARS) if (c.hp <= q[0] && !scars.has(q[1])) scar(q[1], known);
      known = true;
      const wobble = limp * sin(m * 2.9) * 0.012 * go;
      body.position.y = clamp(heave[0], -0.07, 0.16) * calm + rough + purr - limp * 0.03;
      body.rotation.set(clamp(dive[0], -0.07, 0.1) * calm + rough * 0.5 + limp * 0.016, 0, (clamp(tip[0], -0.13, 0.13) - sway * 0.055) * calm + (over ? 0 : clamp(tilt, -LIFT, LIFT) * 0.26 - limp * 0.02 + wobble), "YXZ");
      // The wheels hang down when it flies.
      for (let i = 0; i < u.rims.length; i++) { const r = u.rims[i], axle = r.parent; r.rotation.x = spun; axle.rotation.y = i % 2 ? 0 : clamp(turnBy, -0.5, 0.5); axle.position.y = AXLE.y - min(0.07, air * 0.4) + sin(m * 2.3 + i * 1.7) * 0.007 * go; }
      // In the air they turn on for a while by themselves.
      free = over ? (free || speed / AXLE.y) * exp(-dt * 0.5) : 0;
      spun = (spun + (free || (speed * (hot && v < 1.3 ? 1.5 : 1)) / AXLE.y) * dt) % (P * 2);
      root.updateMatrixWorld(true);
      HOME.copy(body.matrixWorld).invert();
      // When it boils over the bonnet springs open a little way.
      if (out) { hoodV += (-(lifted + 0.42) * 70 - hoodV * 5) * dt; lifted += hoodV * dt; }
      hood.rotation.x = min(0, lifted) - abs(rough) * 0.6 - max(0, heave[0]) * 0.1;
      vapour = out ? ease((dead - break8.OUT * 0.5) / (break8.OUT * 0.42)) : 0;
      // Its bonnet rattles, and a lid that does not close any more flaps.
      ajarV += (-(ajar0 - ajar * (0.07 + abs(rough) * 4)) * 130 - ajarV * 7 + heave[1] * 3 * ajar) * dt; ajar0 = max(0, ajar0 + ajarV * dt); lid.rotation.x = ajar0;
      aimed(dt, out || ends !== null, run.loads);
      if (he) drives(-turnBy * 2.2, clamp(tip[0] * 1.6 - sway * 0.1, -0.3, 0.3), clamp(dive[0] * 1.5, -0.12, 0.3));

      // ---------- its lamps ----------
      const bright = out ? clamp(1.1 - dead) * (sin(dead * 47) + sin(dead * 31) > -0.4 ? 1 : 0.15) : 1, half = blind ? (sin(clock * 37) + sin(clock * 23) > 1.55 ? 0.5 : 0) : 1, red1 = mix(0.55, 1.5, brake) * bright;
      glow.color.setRGB(1.0 * red1, 0.09 * red1 + brake * 0.1, 0.04 * red1);
      ground.all.position.set(x, 0, z); ground.all.rotation.y = yaw;
      ground.beams.rotation.x = -dive[0] * calm; ground.shade.material.uniforms.k.value = 1 - min(0.6, air * 0.9 + abs(sin(roll)) * 0.3); ground.shade.scale.setScalar(1 + air * 0.25);
      // One of them flickers once more now and then.
      ground.on.set(bright * half, bright);

      // ---------- what it throws up ----------
      plume.move(dt); pieces.move(dt);
      if (dt && air <= 0 && !over) {
        const hard = brake > 0.4 || (hot && v < 1.2) ? 1 : 0;
        for (thrown += speed * dt; thrown > 0.62; thrown -= 0.62) { throws(0, speed, hard); throws(1, speed, hard); }
      }
      // On dry tarmac a tyre leaves nothing but where it stands or spins, a wet one its wet line.
      at(0.84, 0, -1.36); B.copy(A); at(-0.84, 0, -1.36);
      tracks.move(B.x, B.z, A.x, A.z, air > 0 || abs(roll) > 0.9 ? 0 : max(brake > 0.4 ? 0.7 : 0, tar && abs(x) < edge ? max(soaked[0], soaked[1]) * 0.3 : abs(x) > edge ? 0.3 : 0.13) * go);
      if (dt) { if (hot) burns(dt, speed); suffers(dt, c, speed, out); }
      heat += ((hot ? min(1, c.boost * 3) : 0) - heat) * min(1, dt * 14);
      flames.visible = heat > 0.03; flames.material.uniforms.k.value = heat; flames.material.uniforms.clock.value = clock;
      if (hot) for (const s of BOTH) { at(s * 0.5, 0.45, -2.75); plume.shine(A.x, A.y, A.z, 0.62, 0xff8a2a, 0.5 + 0.14 * sin(clock * 50 + s)); }
      marks.worn.value = clamp((88 - c.hp) / 130, 0, 0.62); marks.mud.value = min(0.9, m / 420);
      for (let i = 0; i < 8; i++) if (turns[i].w > 0) { turns[i].w -= dt; turns[i].z = 0.92 * min(1, turns[i].w / 4); if (turns[i].w <= 0) spots[i].w = 0; }
      // The light around its lamps.
      for (const s of BOTH) { at(s * 0.52, 0.7, -2.46); if (s > 0 || !blind) plume.shine(A.x, A.y, A.z, 0.42 + brake * 0.4, 0xff2410, (0.24 + brake * 0.36) * bright); }
      // The fire of his gun: at its mouth, or in the window it goes through.
      if (flare > 0) { mouth(A); plume.shine(A.x, A.y, A.z, 0.2 + 0.5 * flare, 0xffc870, 0.95 * flare); plume.shine(A.x, A.y, A.z, 0.13 + 0.12 * flare, 0xffffff, flare); flare -= dt * 11; }
      plume.done();

      // ---------- his eyes ----------
      sight.x = x; sight.z = z - clamp(surge[0], -1.2, 1.7) * calm; sight.sway = sway; sight.shake = shake; sight.lean = tilt + (over ? over * 0.6 : 0); sight.rush = hot ? 1.4 : clamp((v - 0.6) * 0.5, 0, 0.2); sight.lies = out && !steady ? ease(dead / 1.9) * 0.85 : 0; sight.whole += ((ahead(run) ? 1 : 0) - sight.whole) * min(1, dt * 7);
      eye.move(cam, sight, dt, clock);
      cam.position.y += air * 0.25 * calm;
    },
    // He is out of it. It stands there with its door open and its steam in the air, and its one good lamp goes out.
    leave() { if (he) he.g.visible = false; if (roll > -1) door.rotation.y = u.door.open; ground.beams.visible = ground.pool.visible = tail.visible = false; },
    stands(dt) {
      dead += dt;
      if (free) { free *= exp(-dt * 0.5); for (const r of u.rims) r.rotation.x += free * dt; }
      plume.move(dt); pieces.move(dt);
      for (blown += dt * 16; blown > 1; blown--) steam(0.6);
      for (const s of BOTH) if (s < 0 || !blind) for (let x = 0.47; x < 0.8; x += 0.23) { at(s * x, 0.65, 2.5); plume.shine(A.x, A.y, A.z, 0.34, 0xffd890, 0.55 * clamp(4.2 - dead) * (sin(dead * 41) > -0.6 ? 1 : 0.3)); }
      plume.done();
    },
    clear() { fx?.clear(); plume.clear(); pieces.clear(); tracks.clear(); junk.forEach((t) => t.dispose()); },
  };
}
