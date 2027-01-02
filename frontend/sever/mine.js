// The mine in the yard: a timber frame with a winding wheel over a dark shaft, rails that come up out of it, and a cart.
// Only how it looks and moves. What it brings, and when, is a rule: income.js. Where the cart is now is read from that: cart.js.
import * as T from "three";
import { LANDED, SPILL, drive, ready } from "./cart.js";
import { whole } from "./lawn.js";
import { Kit, M, ball, box, cone, cyl, stones, torus } from "./models.js";

const P = Math.PI, V = (x, y, z) => new T.Vector3(x, y, z);
// The hole in the ground: half as wide, and from where to where. Everything is seen from +z, where the rails end.
const WIDE = 0.64, BACK = -1.42, LIP = 0.2;
// The rails: how high they lie, where they begin to sink, how round the bend is and how steep it goes down.
const TOP = 0.17, BEND = 0.4, ROUND = 0.9, STEEP = 0.7, END = 0.74, DEEP = 3.3;
// The winding wheel over it, and the box at the end of the rails.
const WHEEL = { y: 2.3, z: -1.02, r: 0.56 }, BIN = { z: 1.56, y: 0.24 };

// ---------- a hole in flat ground ----------
// The yard is one flat picture, nobody can dig in it. So what lies below the ground is drawn as if it lay right on it, in
// the same place on the screen but only a hand's breadth high, and only where one looks through the hole. Light comes in
// the same way: the sun as far as it shines through the hole, the sky less and less, and a lamp hangs on the wall.
const HOLE = `
  uniform vec4 frame; varying vec3 vPit, vEye;
  vec3 turned(vec3 p) { return vec3(p.x * frame.z - p.z * frame.w, p.y, p.x * frame.w + p.z * frame.z); }`;
const f = (v) => v.toFixed(3);
function deepen(m) {
  const frame = { value: new T.Vector4(0, 0, 1, 0) };
  m.onBeforeCompile = (sh) => {
    sh.uniforms.frame = frame;
    sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>" + HOLE).replace("#include <project_vertex>", `#include <project_vertex>
      vec3 at = (modelMatrix * vec4(transformed, 1.)).xyz, off = vec3(frame.x, 0., frame.y);
      vPit = turned(at - off); vEye = turned(cameraPosition - off);
      if (at.y < .05) {
        float y = max(.012, .012 + .038 * (at.y + 2.6) / 2.65);
        vec4 flat_ = projectionMatrix * viewMatrix * vec4(mix(cameraPosition, at, (cameraPosition.y - y) / (cameraPosition.y - at.y)), 1.);
        gl_Position.z = flat_.z / flat_.w * gl_Position.w;
      }`);
    sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>" + HOLE + `
      float within(vec2 p, float soft) { vec3 q = vec3(${f(WIDE)} - abs(p.x), p.y - ${f(BACK)}, ${f(LIP)} - p.y); q = smoothstep(-soft, soft, q); return q.x * q.y * q.z; }`)
      .replace("void main() {", `void main() {
        float down = max(0., -vPit.y);
        if (down > 0. && within(mix(vEye.xz, vPit.xz, vEye.y / (vEye.y + down)), .0001) < .5) discard;`)
      .replace("#include <lights_fragment_end>", `#include <lights_fragment_end>
        if (down > 0.) {
          vec3 sun = turned(vec3(-12., 10.5, 6.));
          float lit = within(vPit.xz + sun.xz * down / sun.y, .07), sky = exp(-down * 2.1);
          vec3 lamp = vPit - vec3(-.5, -.42, -.75);
          reflectedLight.directDiffuse *= lit; reflectedLight.directSpecular *= lit; reflectedLight.indirectDiffuse *= sky; reflectedLight.indirectSpecular *= sky;
          reflectedLight.indirectDiffuse += diffuseColor.rgb * vec3(1., .5, .16) * 1.5 * exp(-dot(lamp, lamp) * 5.);
        }`);
  };
  // Where the hole is and how it is turned: whoever is drawn belongs to one that knows it.
  m.onBeforeRender = (r, scene, cam, geo, o) => { let g = o; while (g.parent && g.name !== "mine") g = g.parent; const e = g.matrixWorld.elements; frame.value.set(e[12], e[14], e[0], e[8]); };
  // The green picture in the build mode is made of copies.
  m.clone = () => deepen(T.Material.prototype.clone.call(m));
  return m;
}
let deep = null;
const sink = (g) => {
  deep ??= new Map([M.atlas, M.shiny, M.plain].map((m) => [m, deepen(m.clone())]));
  for (const m of g.children) m.material = deep.get(m.material) || m.material;
  return g;
};

// ---------- the rails ----------
// The place u metres before the end of the rails, as [y, z].
const FLAT = END - BEND, ARC = ROUND * STEEP;
function rail(u) {
  if (u <= FLAT) return [TOP, END - u];
  const a = Math.min(STEEP, (u - FLAT) / ROUND), rest = Math.max(0, u - FLAT - ARC);
  return [TOP - ROUND * (1 - Math.cos(a)) - rest * Math.sin(STEEP), BEND - ROUND * Math.sin(a) - rest * Math.cos(STEEP)];
}
// What stands on them there with two axles, and how it leans: the turn around x that lifts its front.
function along(u, half = 0.2) {
  const [y0, z0] = rail(u - half), [y1, z1] = rail(u + half);
  return { y: (y0 + y1) / 2, z: (z0 + z1) / 2, lean: Math.atan2(y1 - y0, z0 - z1) };
}

// ---------- the picture ----------
const straight = new T.Euler(), way = new T.Quaternion(), UP = V(0, 1, 0);
// A beam from one point to another.
function beam(k, kind, geo, hex, a, b, w, d = w) {
  const from = V(...a), to = V(...b), l = from.distanceTo(to);
  straight.setFromQuaternion(way.setFromUnitVectors(UP, V().subVectors(to, from).normalize()), "YXZ");
  return k.add(kind, geo, hex, from.add(to).multiplyScalar(0.5).toArray(), [w, l, d], [straight.x, straight.y, straight.z]);
}
// What a piece looks like: colours of the ore, and whether it shines.
const LUMP = { iron: [0xd8682a, 0x8d5a44, 0xe28c43], stone: [0xd8d0d2, 0xb7adb2, 0xe6e0e0], coal: [0x1d1f25, 0x3a3e49, 0x0e0f13], copper: [0x3fae8c, 0x7a6a5c, 0x58c8a4], lead: [0x8b97a8, 0x5e6876, 0xb0bccb], sulfur: [0xe6c93a, 0xb39a34, 0xffe66a] };
const lumps = {};
function lumpOf(k) {
  if (!lumps[k]) {
    const [a, b, c] = LUMP[k], g = new Kit().add("shiny", stones[0], a, [0, 0.08, 0], [0.3, 0.26, 0.28], [0.3, 0.5, 0]).add("shiny", stones[1], b, [0.09, 0.06, 0.07], [0.2, 0.17, 0.2], [1, 0, 0.4]).add("shiny", stones[2], c, [-0.08, 0.1, 0.06], [0.17, 0.17, 0.17], [0, 1.2, 0]).add("shiny", stones[3], c, [0.03, 0.17, -0.05], [0.16, 0.13, 0.16], [0.4, 0, 1]).mesh();
    lumps[k] = g.children[0].geometry;
  }
  return lumps[k];
}
// How up to six of them lie in the cart.
const HEAP = [[0, 0, 0], [0.13, -0.02, 0.17], [-0.13, -0.03, 0.15], [0.12, -0.02, -0.18], [-0.12, -0.02, -0.17], [0.01, 0.13, 0.02]];

function shaft(root) {
  const k = new Kit(), wood = [0xa8906a, 0x94805e, 0xb59c74, 0x887454];
  // The walls are lined with boards, the floor is rock.
  for (const x of [-1, 1]) {
    for (let i = 0; i < 9; i++) for (let j = 0; j < 4; j++) k.add("wood", box, wood[(i * 3 + j * 5) % 4], [x * (WIDE + 0.05 + ((i + j) % 2) * 0.012), -0.13 - i * 0.27, LIP - 0.42 - j * 0.86], [0.1, 0.255, 0.85]);
    for (const z of [0.06, -0.72, -1.36, -2.05]) k.add("wood", box, 0xb58a5e, [x * (WIDE - 0.05), -1.22, z], [0.1, 2.4, 0.13]);
  }
  for (const z of [-1.36, -2.05]) k.add("wood", box, 0xa87e54, [0, -0.09, z], [WIDE * 2, 0.14, 0.13]);
  const n = 12, from = FLAT + 0.2;
  for (let i = 0; i < n; i++) {
    const u = from + ((DEEP + 0.7 - from) * (i + 0.5)) / n, { y, z, lean } = along(u, 0.15), c = Math.cos(lean), s = Math.sin(lean);
    k.add("rock", box, i % 2 ? 0x8a7a70 : 0x7a6c64, [0, y - 0.24 * c, z - 0.24 * s], [WIDE * 2 + 0.1, 0.2, 0.34], [lean, 0, 0]);
  }
  // Rails and sleepers from the dark to the buffer.
  const r = new Kit();
  for (let u = -0.42; u < DEEP + 0.6; u += 0.25) {
    const { y, z, lean } = along(u, 0.125);
    for (const x of [-0.21, 0.21]) r.add("shiny", box, 0xa9b2b6, [x, y - 0.025, z], [0.05, 0.05, 0.262], [lean, 0, 0]);
    if (Math.round(u / 0.25) % 2) k.add("wood", box, 0x8a6a4a, [0, y - 0.085 * Math.cos(lean), z - 0.085 * Math.sin(lean)], [0.68, 0.07, 0.14], [lean, 0, 0]);
  }
  sink(k.mesh(root)).children.forEach((m) => { m.castShadow = false; flat(m); });
  sink(r.mesh(root)).children.forEach(flat);
}
// Whoever asks how big the mine is, for a picture of it, hears nothing of its depth.
const flat = (m) => { const { position: p } = m.geometry.attributes; m.getVertexPosition = (i, v) => { v.fromBufferAttribute(p, i); return v.y < 0 ? v.set(0, 0, 0) : v; }; };
function frame(root) {
  const k = new Kit(), post = 0xd2bb90, brace = 0xb59d74, iron = 0x4a545a, { y, z } = WHEEL, mid = (LIP + BACK) / 2, long = LIP - BACK + 0.5;
  // Logs around the hole, two legs on each side with their braces, iron where they meet.
  for (const x of [-1, 1]) {
    k.add("bark", cyl, 0xffd2a6, [x * (WIDE + 0.13), 0.12, mid], [0.27, long, 0.27], [P / 2, 0, 0]);
    for (const e of [-1, 1]) k.add("wood", cyl, 0xffe6b8, [x * (WIDE + 0.13), 0.12, mid + e * (long / 2 + 0.003)], [0.24, 0.012, 0.24], [P / 2, 0, 0]);
    for (const [z0, z1] of [[-0.3, z + 0.1], [-1.72, z - 0.1]]) {
      beam(k, "wood", box, post, [x * 1.04, 0, z0], [x * 0.27, y + 0.16, z1], 0.16);
      k.add("rock", stones[1], 0xb7afb6, [x * 1.05, 0.04, z0], [0.42, 0.24, 0.4], [0, z0, 0]);
    }
    beam(k, "wood", box, brace, [x * 0.74, 0.9, -0.55], [x * 0.74, 0.9, -1.5], 0.11);
    beam(k, "wood", box, brace, [x * 0.95, 0.3, -1.62], [x * 0.56, 1.4, -0.76], 0.09);
    k.add("shiny", box, iron, [x * 0.27, y, z], [0.14, 0.22, 0.24]).add("shiny", ball, 0xb8c2c6, [x * 0.36, y, z], [0.1, 0.13, 0.13]);
    k.add("shiny", box, iron, [x * 0.74, 0.9, -0.55], [0.19, 0.2, 0.2]).add("shiny", box, iron, [x * 0.74, 0.9, -1.5], [0.19, 0.2, 0.2]);
  }
  k.add("bark", cyl, 0xf0bf94, [0, 0.13, BACK - 0.13], [0.27, 1.9, 0.27], [0, 0, P / 2]);
  for (const v of [-0.5, -1.5]) beam(k, "wood", box, brace, [-0.72, 1.12, v], [0.72, 1.12, v], 0.12);
  // The drum with the rope behind the shaft, turn by turn, and the rope up to the wheel.
  k.add("shiny", cyl, iron, [0, 0.62, -1.62], [0.09, 1.52, 0.09], [0, 0, P / 2]);
  for (let i = 0; i < 9; i++) k.add("plain", torus, i % 2 ? 0xd8b87a : 0xb8945a, [-0.32 + i * 0.08, 0.62, -1.62], [0.26, 0.26, 0.6], [0, P / 2, 0]);
  for (const x of [-0.41, 0.41]) k.add("wood", cyl, 0xc9b088, [x, 0.62, -1.62], [0.48, 0.06, 0.48], [0, 0, P / 2]);
  k.add("plain", cyl, 0xc8a468, [0, (y + 0.62) / 2, -1.6], [0.035, y - 0.62, 0.035]);
  // The end of the rails, and the box with what it brought before.
  for (const x of [-0.27, 0.27]) k.add("wood", box, brace, [x, 0.17, 1.2], [0.1, 0.34, 0.1]);
  k.add("wood", box, 0xe8cf9c, [0, 0.3, 1.2], [0.72, 0.1, 0.1]);
  const { z: bz } = BIN;
  for (const x of [-1, 1]) k.add("wood", box, 0xc4ab7e, [x * 0.56, 0.2, bz], [0.08, 0.4, 0.6]);
  for (const e of [-1, 1]) k.add("wood", box, 0xd8bf90, [0, 0.2, bz + e * 0.27], [1.2, 0.4 - (e < 0 ? 0.08 : 0), 0.07]);
  for (const x of [-0.6, 0.6]) k.add("shiny", box, iron, [x * 0.92, 0.2, bz + 0.31], [0.09, 0.42, 0.02]);
  k.add("plain", box, 0x2a221c, [0, 0.12, bz], [1.06, 0.04, 0.5]);
  for (let i = 0; i < 15; i++) { const kind = ["coal", "iron", "lead", "coal", "sulfur", "iron", "copper"][i % 7]; k.add("shiny", stones[i % 4], LUMP[kind][i % 3], [Math.sin(i * 2.4) * 0.38, 0.2 + (i % 3) * 0.05, bz + Math.cos(i * 3.1) * 0.15], [0.25, 0.21, 0.23], [i, i * 2, 0]); }
  // A heap of rock on one side with a forgotten pick in it.
  for (let i = 0; i < 17; i++) { const a = i * 2.4, r = 0.094 * Math.sqrt(i); k.add("rock", stones[i % 4], [0xcfc7cc, 0xb4acb4, 0xddd5d8, 0xa29aa0][i % 4], [-0.95 + Math.cos(a) * r * 0.85, 0.42 - r * 0.8, 0.95 + Math.sin(a) * r * 1.35], [0.4, 0.32, 0.38], [i, a, 0]); }
  for (let i = 0; i < 6; i++) k.add("shiny", stones[i % 4], [0xd8682a, 0x3fae8c, 0x202228, 0xe6c93a][i % 4], [-0.95 + Math.sin(i * 2.6) * 0.24, 0.38 - (i % 2) * 0.12, 0.95 + Math.cos(i * 1.9) * 0.4], [0.18, 0.15, 0.18], [i, i, 0]);
  beam(k, "wood", cyl, 0xffe2b0, [-0.98, 0.5, 0.9], [-1.2, 1.16, 0.62], 0.06);
  for (let i = -2; i <= 2; i++) k.add("shiny", box, 0xc2ccd2, [-0.98 + i * 0.1, 0.52 - i * i * 0.03, 0.9 + i * 0.03], [0.12, 0.07 - Math.abs(i) * 0.012, 0.055], [0, -0.3, -i * 0.26]);
  // A lamp on an arm in front.
  beam(k, "wood", box, post, [1.05, 0, 0.62], [1.05, 1.5, 0.62], 0.12);
  beam(k, "shiny", cyl, iron, [1.05, 1.44, 0.62], [0.7, 1.44, 0.74], 0.05);
  beam(k, "shiny", cyl, iron, [1.05, 1.2, 0.62], [0.86, 1.43, 0.69], 0.035);
  lamp(k, 0.72, 1.1, 0.73);
  k.mesh(root);
  shine ??= new T.SpriteMaterial({ map: halo(), color: 0xffb04a, blending: T.AdditiveBlending, depthWrite: false, fog: false });
  const s = new T.Sprite(shine);
  s.position.set(0.72, 1.1, 0.73);
  s.scale.setScalar(1.9);
  root.add(s);
}
let shine = null;
function halo() {
  const c = document.createElement("canvas"), x = c.getContext("2d");
  c.width = c.height = 64;
  const g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  for (const [at, v] of [[0, "#ffffffc0"], [0.2, "#ffffff60"], [0.55, "#ffffff1c"], [1, "#ffffff00"]]) g.addColorStop(at, v);
  x.fillStyle = g;
  x.fillRect(0, 0, 64, 64);
  return new T.CanvasTexture(c);
}
function lamp(k, x, y, z) {
  k.add("shiny", cyl, 0x3a3e40, [x, y + 0.17, z], [0.2, 0.05, 0.2]).add("shiny", cone, 0x3a3e40, [x, y + 0.23, z], [0.19, 0.1, 0.19]).add("shiny", cyl, 0x3a3e40, [x, y - 0.13, z], [0.18, 0.05, 0.18]).add("glow", cyl, 0xffc65a, [x, y, z], [0.13, 0.24, 0.13]).add("shiny", torus, 0x3a3e40, [x, y + 0.31, z], [0.09, 0.11, 0.09]);
}
function wheel(root) {
  const k = new Kit(), g = new T.Group(), { r } = WHEEL;
  k.add("shiny", new T.TorusGeometry(r, 0.05, 6, 30), 0x7f8f96, [0, 0, 0], [1, 1, 1.3], [0, P / 2, 0]).add("shiny", new T.TorusGeometry(r - 0.06, 0.03, 5, 30), 0xb8562e, [0, 0, 0], [1, 1, 1], [0, P / 2, 0]).add("shiny", cyl, 0x7d8a90, [0, 0, 0], [0.2, 0.16, 0.2], [0, 0, P / 2]).add("shiny", cyl, 0x3a4448, [0, 0, 0], [0.09, 0.72, 0.09], [0, 0, P / 2]);
  for (let i = 0; i < 6; i++) k.add("wood", box, 0xf4dcae, [0, Math.cos((i * P) / 3) * r * 0.5, Math.sin((i * P) / 3) * r * 0.5], [0.06, r, 0.075], [(i * P) / 3, 0, 0]);
  k.mesh(g);
  g.position.set(0, WHEEL.y, WHEEL.z);
  root.add(g);
  return g;
}
function cart(root) {
  const g = new T.Group(), tub = new T.Group(), k = new Kit(), iron = 0x46525a, rust = 0xa5532e;
  // Its foot is on the rails, half way between the wheels.
  k.add("shiny", box, 0x3a4348, [0, 0.16, 0], [0.34, 0.07, 0.62]);
  for (const z of [-0.2, 0.2]) for (const x of [-0.21, 0.21]) k.add("shiny", cyl, 0x2c3338, [x, 0.1, z], [0.2, 0.06, 0.2], [0, 0, P / 2]).add("shiny", cyl, 0xa9b2b6, [x * 1.14, 0.1, z], [0.08, 0.02, 0.08], [0, 0, P / 2]);
  k.add("shiny", torus, 0xa9b2b6, [0, 0.17, -0.37], [0.12, 0.12, 0.14], [P / 2, 0, 0]);
  sink(k.mesh(g));
  // The tub tips over the front wheels. Wider at the top, dark inside.
  const q = new Kit(), four = new T.CylinderGeometry(0.5, 0.36, 1, 4).rotateY(P / 4);
  q.add("shiny", four, rust, [0, 0.2, -0.27], [0.84, 0.36, 1.06]);
  for (const x of [-1, 1]) q.add("shiny", box, iron, [x * 0.29, 0.38, -0.27], [0.055, 0.06, 0.78]);
  for (const z of [-1, 1]) q.add("shiny", box, iron, [0, 0.38, -0.27 + z * 0.37], [0.63, 0.06, 0.055]);
  q.add("shiny", box, 0x6a4c3c, [0, 0.35, -0.27], [0.55, 0.02, 0.72]);
  for (const z of [-0.45, -0.09]) for (const x of [-1, 1]) q.add("shiny", box, iron, [x * 0.262, 0.2, z], [0.03, 0.34, 0.06], [0, 0, -x * 0.17]);
  sink(q.mesh(tub));
  tub.position.set(0, 0.2, 0.27);
  g.add(tub);
  root.add(g);
  return { g, tub };
}
// The whole thing. Whoever only looks at a picture of it sees the cart at the end of the rails with a piece of ore.
export function mine() {
  const root = new T.Group(), p = { ...ready(), spin: 0, u: DEEP, creak: 0, joint: 0, knock: 2 };
  root.name = "mine";
  shaft(root);
  frame(root);
  p.wheel = wheel(root);
  p.cart = cart(root);
  p.rope = sink(new Kit().add("plain", new T.CylinderGeometry(0.5, 0.5, 1, 6, 8, true).translate(0, -0.5, 0), 0xc8a468, [0, 0, 0], [0.035, 1, 0.035]).mesh(root)).children[0];
  p.lumps = HEAP.map(() => {
    const m = new T.Mesh(lumpOf("iron"), deep.get(M.shiny));
    m.castShadow = m.receiveShadow = m.userData.shared = true;
    root.add(m);
    return m;
  });
  root.userData.mine = p;
  p.load = ["iron"];
  lay(p, 0);
  Object.assign(p, { load: [], had: null });
  return root;
}

// ---------- how it moves ----------
const at = V(), hook = V(), pull = V(), soft = (v) => v * v * (3 - 2 * v), part = (v, a, b) => soft(Math.max(0, Math.min(1, (v - a) / (b - a))));
// Puts everything where it belongs. u: how far the cart is from the end of the rails.
function lay(p, u) {
  const { g, tub } = p.cart, { y, z, lean } = along(u), t = p.spill;
  g.position.set(0, y, z);
  g.rotation.x = lean;
  // Right at the bottom it is too dark to see it.
  g.visible = u < DEEP - 0.05;
  // Over its front wheels, a moment there, and back.
  tub.rotation.x = t < 0 ? 0 : 1.85 * part(t, 0.05, 0.45) * (1 - part(t, 0.85, SPILL - 0.05));
  g.updateMatrix();
  tub.updateMatrix();
  const fall = t < 0 ? 0 : Math.max(0, Math.min(1, (t - 0.34) / (LANDED - 0.34)));
  p.lumps.forEach((m, i) => {
    m.visible = i < p.load.length && fall < 1;
    if (!m.visible) return;
    const [x, h, d] = HEAP[i];
    m.geometry = lumpOf(p.load[i]);
    m.position.set(x, 0.39 + h, d - 0.27).applyMatrix4(tub.matrix).applyMatrix4(g.matrix);
    // Once it is over the edge it falls into the box by itself.
    if (fall) { m.position.lerp(at.set(x * 1.3, BIN.y, BIN.z + d * 0.6), fall); m.position.y += Math.sin(fall * P) * 0.16; }
    m.rotation.set(lean + tub.rotation.x + i + fall * 2, i * 1.7, 0);
  });
  // The rope leaves the wheel where it touches it, and is tied to the back of the cart.
  hook.set(0, 0.17, -0.42).applyMatrix4(g.matrix);
  const dy = hook.y - WHEEL.y, dz = hook.z - WHEEL.z, a = Math.atan2(dy, dz) + Math.acos(Math.min(1, WHEEL.r / Math.hypot(dy, dz)));
  at.set(0, WHEEL.y + Math.sin(a) * WHEEL.r, WHEEL.z + Math.cos(a) * WHEEL.r);
  p.rope.position.copy(at);
  pull.subVectors(at, hook);
  p.rope.scale.y = pull.length();
  p.rope.quaternion.setFromUnitVectors(UP, pull.normalize());
}
// Grass grows all over the yard. Where the mine stands it is gone, or its blades would hang over the hole.
export function mow(root, { x, z, hw, hd }) {
  const turf = root.children.find((m) => m.isInstancedMesh);
  if (!turf) return;
  const own = whole(turf), all = own.instanceMatrix.array;
  for (let i = 0; i < own.count; i++) if (Math.abs(all[i * 16 + 12] - x) < hw && Math.abs(all[i * 16 + 14] - z) < hd) all.fill(0, i * 16, i * 16 + 11);
  own.instanceMatrix.needsUpdate = true;
  own.changed?.();
}
// Called in every frame for the one that stands in the yard. far: how far away the hero is. Returns what has just fallen
// into the box.
export function haul(o, s, dt, far, play) {
  const p = o.g.userData.mine, load = p.load, done = drive(s, p, dt), u = DEEP * (1 - soft(p.run)), by = p.u - u, loud = Math.max(0, 1 - far / 9) ** 1.5;
  if (p.x !== o.x || p.z !== o.z || p.hw !== o.hw) { Object.assign(p, { x: o.x, z: o.z, hw: o.hw }); mow(o.g.parent, o); }
  // The wheel winds as much rope as the cart needs. In between it turns slowly: somebody is busy down there.
  p.spin += by / WHEEL.r + dt * 0.3;
  p.u = u;
  p.wheel.rotation.x = p.spin;
  // Most of the time only the wheel moves: then nothing else has to be put anywhere.
  if (by || p.spill >= 0 || p.had !== p.load) { p.had = p.load; lay(p, u); }
  if (loud > 0.03 && dt > 0) {
    // It is heard only close by: the wheel, the wheels of the cart on every joint of the rails, and knocks from below.
    if (Math.abs(by) > dt * 0.05) {
      if ((p.creak -= dt) < 0) { p.creak = 0.7; play("winch", loud); }
      if ((p.joint -= Math.abs(by)) < 0) { p.joint = 0.34; play("wagon", loud * (u < 1.6 ? 1 : 0.5)); }
    } else if ((p.knock -= dt) < 0) { p.knock = 5 + Math.random() * 6; play("knock", loud); }
    if (done) play("spill", loud);
  }
  return done ? load : null;
}
// Where the ore falls, in the yard.
export const boxAt = ({ x, z, rot = 0 }) => ({ x: x + BIN.z * Math.sin(rot), z: z + BIN.z * Math.cos(rot) });
