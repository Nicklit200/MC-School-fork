// The chainsaw as a thing: its picture, the chain that runs around the bar, and the way he holds it. The rules are in power.js.
import * as T from "three";

const P = Math.PI, ORANGE = 0xe8611a, BRIGHT = 0xf6822c, BLACK = 0x202427, GREY = 0x3f474d, STEEL = 0xdde5e9;
// The grip of the right hand is the middle of everything: the bar points up along y like the barrel of a gun, the top of
// the saw is towards -z. FRONT: where the other hand holds it, CORD: the handle of the starter.
const FRONT = new T.Vector3(0, 0.29, -0.16), CORD = new T.Vector3(-0.15, 0.27, 0.06);
const BAR = { from: 0.42, to: 0.97, half: 0.068, x: 0.02, z: 0.058 };

// ---------- the chain ----------
// One picture of two links with their teeth. It goes around the bar many times and slides along it.
let links = null, steel = null;
function chainStuff() {
  if (steel) return steel;
  const c = document.createElement("canvas"), x = c.getContext("2d");
  c.width = 64;
  c.height = 32;
  x.clearRect(0, 0, 64, 32);
  x.fillStyle = "#2b3034";
  x.fillRect(0, 13, 64, 19);
  for (const at of [0, 32]) {
    x.fillStyle = at ? "#59626a" : "#7b868d";
    x.fillRect(at + 3, 16, 25, 11);
    x.fillStyle = "#c9d2d6";
    x.fillRect(at + 6, 19, 4, 4);
    x.fillRect(at + 21, 19, 4, 4);
  }
  // Every second link carries a tooth, between them there is nothing.
  x.fillStyle = "#dfe7ea";
  x.beginPath();
  x.moveTo(4, 14); x.lineTo(4, 1); x.lineTo(24, 5); x.lineTo(29, 14);
  x.fill();
  x.fillStyle = "#8d989e";
  x.fillRect(38, 7, 16, 7);
  links = new T.CanvasTexture(c);
  links.colorSpace = T.SRGBColorSpace;
  links.wrapS = T.RepeatWrapping;
  // Without smaller copies of it the running teeth sparkle from far away, and that is just what a chain does.
  links.generateMipmaps = false;
  links.minFilter = T.LinearFilter;
  return (steel = new T.MeshStandardMaterial({ map: links, alphaTest: 0.45, roughness: 0.45, metalness: 0.3, side: T.DoubleSide }));
}
// How far it has run. Only the picture moves, so it costs nothing.
export function spin(far) { if (links) links.offset.x = -(far % 1); }
function chain() {
  const { from, to, half, x, z } = BAR, rim = [];
  // Along the top, around the nose and back below: where, which way is out, and how far along.
  let way = 0;
  const add = (y, w, ny, nw) => { const o = rim.at(-1); if (o) way += Math.hypot(y - o.y, w - o.w); rim.push({ y, w, ny, nw, u: way }); };
  add(from, -half, 0, -1);
  for (let i = 0; i <= 8; i++) { const a = -P / 2 + (i / 8) * P; add(to + Math.cos(a) * half, Math.sin(a) * half, Math.cos(a), Math.sin(a)); }
  add(from, half, 0, 1);
  const pos = [], nor = [], uv = [], idx = [], turns = Math.round(way / 0.1);
  for (const { y, w, ny, nw, u } of rim) {
    const t = (u / way) * turns, put = (dx, out, n, v) => { pos.push(x + dx, y + ny * out, z + w + nw * out); nor.push(...n); uv.push(t, v); };
    // Both sides from the bar to the tip of the teeth, and the back of the links that one sees from above.
    for (const s of [-1, 1]) { put(s * 0.021, -0.006, [s, 0, 0], 0); put(s * 0.012, 0.042, [s, 0, 0], 1); }
    for (const s of [-1, 1]) put(s * 0.021, 0.02, [0, ny, nw], s < 0 ? 0.12 : 0.5);
  }
  for (let i = 0; i < rim.length - 1; i++) for (const [a, b] of [[0, 1], [2, 3], [4, 5]]) { const p = i * 6; idx.push(p + a, p + b, p + 6 + a, p + b, p + 6 + b, p + 6 + a); }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
  g.setAttribute("normal", new T.Float32BufferAttribute(nor, 3));
  g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  return g;
}

// The chain as a thing of its own, for whoever draws a saw around it.
export function running() {
  const c = new T.Mesh(chain(), chainStuff());
  c.castShadow = c.receiveShadow = true;
  return c;
}

// ---------- the saw ----------
// For its picture, the one he holds is in heldtools.js. g: an empty Kit, and the simple bodies of models.js. Everything but the chain is melted
// into two meshes there.
export function chainsaw(g, { box, cyl, ball, torus, capsule }) {
  const orange = (at, size, turn) => g.add("shiny", box, ORANGE, at, size, turn), dark = (at, size, turn, hex = BLACK) => g.add("plain", box, hex, at, size, turn);
  // Behind: the grip with its trigger and the guard below it.
  g.add("plain", capsule(0.032, 0.14), BLACK, [0, 0, 0]).add("plain", box, 0xd8302a, [0, 0.035, 0.042], [0.02, 0.055, 0.03]);
  dark([0, -0.105, 0.055], [0.062, 0.045, 0.19]);
  dark([0, 0, 0.142], [0.066, 0.25, 0.03]);
  // The body: the tank, the housing with its rounded cowl, a white stripe on it, the cap of the tank.
  dark([0, 0.105, 0.055], [0.2, 0.09, 0.2], [0, 0, 0], GREY);
  orange([0, 0.265, 0.06], [0.25, 0.31, 0.24]);
  g.add("shiny", cyl, BRIGHT, [0, 0.255, -0.035], [0.215, 0.3, 0.19]).add("plain", box, 0xfaf5e8, [0, 0.255, -0.127], [0.085, 0.2, 0.016]).add("plain", ball, BLACK, [0.075, 0.13, -0.04], [0.055, 0.055, 0.055]);
  // On the left the starter with its slits and the handle of the cord, on the right the cover of the clutch.
  g.add("plain", cyl, BLACK, [-0.13, 0.27, 0.06], [0.215, 0.036, 0.215], [0, 0, P / 2]).add("shiny", cyl, 0xaab4ba, [-0.15, 0.27, 0.06], [0.07, 0.014, 0.07], [0, 0, P / 2]);
  for (let i = 0; i < 6; i++) g.add("plain", box, 0x6c767d, [-0.149, 0.27 + Math.cos(i * 1.047) * 0.07, 0.06 + Math.sin(i * 1.047) * 0.07], [0.008, 0.042, 0.014], [-i * 1.047 - P / 2, 0, 0]);
  dark([0.133, 0.33, 0.08], [0.032, 0.22, 0.17], [0, 0, 0], GREY);
  // In front the hot exhaust, two spikes, the hoop for the other hand and the shield before it.
  g.add("shiny", box, 0x7a848a, [-0.035, 0.445, 0], [0.13, 0.07, 0.12]).add("shiny", cyl, 0x2c3134, [-0.11, 0.45, -0.01], [0.04, 0.055, 0.04], [0, 0, P / 2]);
  for (const z of [0, 0.115]) g.add("plain", box, STEEL, [0.02, 0.45, z], [0.024, 0.065, 0.034], [0.5, 0, 0]);
  g.add("plain", new T.TorusGeometry(0.175, 0.023, 7, 16, P * 1.16), BLACK, [0, 0.29, 0.015], [0.88, 1, 1], [-P / 2, 0, -P * 0.08]);
  dark([0, 0.415, -0.145], [0.22, 0.024, 0.13], [-0.3, 0, 0]);
  // The bar with its name on it, and a round nose.
  const { from, to, half, x, z } = BAR;
  g.add("plain", box, STEEL, [x, (from + to) / 2, z], [0.022, to - from, half * 2]).add("plain", cyl, STEEL, [x, to, z], [half * 2, 0.022, half * 2], [0, 0, P / 2]);
  g.add("plain", box, 0x363d43, [x, 0.615, z], [0.025, 0.17, 0.042]).add("plain", box, BRIGHT, [x, 0.735, z], [0.025, 0.036, 0.042]).add("plain", cyl, GREY, [x, to, z], [0.036, 0.026, 0.036], [0, 0, P / 2]);
  return {
    mesh(parent) {
      const m = g.mesh(parent);
      m.add(running());
      return m;
    },
  };
}

// ---------- how he holds it ----------
// Where the grip is, seen from the middle of his hips, and where the bar points: to the side, up, and how far the saw is
// laid over, so that the hoop comes towards the other hand and the bar shows its flat side to the camera above him.
const HOLD = {
  // Only carried: low, the bar down and across.
  rest: { at: [0.15, 0.07, 0.15], yaw: -0.6, pitch: -0.34, roll: 1.38 },
  // Running: up in front of him.
  run: { at: [0.17, 0.14, 0.22], yaw: -0.36, pitch: 0.0, roll: 1.12 },
  // In a trunk: flat, and pushed forward.
  fell: { at: [0.17, 0.05, 0.28], yaw: -0.42, pitch: -0.02, roll: 1.42 },
};
const UP = 0.27, LOW = Math.hypot(0.3, 0.04), WRIST = Math.atan2(0.04, 0.3), LEVEL = new T.Quaternion().setFromAxisAngle(new T.Vector3(1, 0, 0), P / 2);
const at = new T.Vector3(), to = new T.Vector3(), aim = new T.Vector3(), pole = new T.Vector3(), third = new T.Vector3(), m4 = new T.Matrix4(), q = new T.Quaternion(), q0 = new T.Quaternion(), lie = new T.Quaternion(), e = new T.Euler();
// Shoulder, elbow, hand: brings the hand to a point in front of the trunk, the elbow goes out and down.
function reach(arm, point, side) {
  aim.copy(point).sub(arm.up.position);
  const d = Math.min(UP + LOW - 0.004, Math.max(0.12, aim.length())), bend = P - Math.acos((UP * UP + LOW * LOW - d * d) / (2 * UP * LOW));
  aim.normalize();
  pole.set(side * 0.8, -1, -0.3);
  pole.addScaledVector(aim, -pole.dot(aim)).normalize();
  q.setFromRotationMatrix(m4.makeBasis(aim, pole, third.crossVectors(aim, pole)));
  // The same three directions as long as the upper arm hangs straight down.
  aim.set(0, -(UP + LOW * Math.cos(bend)) / d, (LOW * Math.sin(bend)) / d);
  pole.set(0, -1, 0).addScaledVector(aim, aim.y).normalize();
  q0.setFromRotationMatrix(m4.makeBasis(aim, pole, third.crossVectors(aim, pole)));
  arm.up.quaternion.copy(q).multiply(q0.invert());
  arm.low.rotation.set(WRIST - bend, 0, 0);
}
const mix = (a, b, k) => a + (b - a) * k;
// Comes after the usual pose. saw: the mesh in his hand. run: from 0, carried, to 1, at full speed. fell: from 0 to 1, in a
// trunk. load: how hard it works. sway: where the bar is on its way from side to side, -1 to 1. pull: from 0 to 1 while he
// pulls the cord. step, move: of his walk.
export function brace(r, saw, { run = 0, fell = 0, load = 0, sway = 0, pull = 0, step = 0, move = 0, crouch = 0 } = {}) {
  const a = HOLD.rest, b = HOLD.run, c = HOLD.fell, pose = (get) => mix(mix(get(a), get(b), run), get(c), fell * run), hum = run * (0.0045 + 0.0035 * load), shiver = () => (Math.random() - 0.5) * 2 * hum;
  const kick = pull ? Math.sin(pull * P) : 0, bob = Math.abs(Math.sin(step)) * 0.016 * move;
  at.set(pose((h) => h.at[0]) + shiver(), pose((h) => h.at[1]) + shiver() + bob - kick * 0.05, pose((h) => h.at[2]) + shiver());
  lie.setFromEuler(e.set(-pose((h) => h.pitch) + shiver() * 2.4 + kick * 0.12, pose((h) => h.yaw) + sway * (0.1 + 0.3 * load) * run * (1 - 0.35 * fell) + shiver() * 2, pose((h) => h.roll) + shiver() * 3, "YXZ")).multiply(LEVEL);
  // He turns with it, so that the bar looks ahead although he holds it across.
  const twist = mix(0.2, 0.38, run) - sway * 0.12 * load, lean = r.torso.rotation.x;
  r.torso.rotation.set(lean * (1 - 0.4 * run) + 0.1 * run + 0.22 * fell * run, twist, 0);
  r.head.rotation.set(-r.torso.rotation.x * 0.55, -twist * 0.75, 0);
  // While he walks past somebody only his legs go aside, see sidle() in models.js.
  r.torso.quaternion.premultiply(q0.copy(r.hips.quaternion).invert());
  // Planted feet: nobody saws on tiptoe.
  const stand = run * (1 - Math.min(1, move * 3)) * (1 - crouch);
  if (stand > 0.01) for (const [i, l] of r.legs.entries()) {
    l.up.rotation.x = mix(l.up.rotation.x, i ? 0.26 : -0.5, stand);
    l.low.rotation.x = mix(l.low.rotation.x, i ? 0.24 : 0.5, stand);
    l.up.rotation.z = (i ? 1 : -1) * mix(0.03, 0.12, stand);
  }
  r.hips.position.y -= 0.055 * stand;
  reach(r.arms[1], at, 1);
  // The hand that holds it is turned with the arm, the saw is not.
  q0.copy(r.arms[1].up.quaternion).multiply(r.arms[1].low.quaternion).invert();
  saw.quaternion.copy(q0).multiply(lie);
  // The other hand is on the hoop. Only while he starts it, it tears at the cord.
  to.copy(FRONT);
  if (kick) to.lerp(CORD, Math.min(1, kick * 1.6));
  to.applyQuaternion(lie).add(at);
  if (kick) { to.x -= kick * 0.12; to.y += kick * 0.16; to.z -= kick * 0.1; }
  reach(r.arms[0], to, -1);
  r.braced = true;
}
// He has put it away: the usual pose does not know that a head can turn.
export function loosen(r) { if (r.braced) { r.head.rotation.set(0, 0, 0); r.braced = false; } }
