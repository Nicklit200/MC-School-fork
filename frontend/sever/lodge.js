// The forester's lodge in the pine wood: an old log cabin whose door somebody has nailed up from the inside of his fear.
// The picture, the boards that break one after the other, and the door that opens. What goes on there: den.js.
import * as T from "three";
import { Kit, M, ball, box, cone, cyl } from "./models.js";
import { apart, rand } from "./dice.js";
import { createSmoke } from "./smoke.js";
export { inView, lurk } from "./lurk.js";

const P = Math.PI;
// The cabin stands a little to the left of its middle, the chimney makes up for it. Front: where the wall ends.
const LEFT = -1.72, RIGHT = 1.28, BACK = -1.42, FRONT = 1.2, EAVE = 2.12, PITCH = 1.28, MID = (LEFT + RIGHT) / 2;
// The door in it: middle, half width, height.
const DOOR = { x: MID, half: 0.47, high: 1.72 };
// Where somebody stands who works at the door, and where one steps to who comes out of it.
export const SILL = [DOOR.x + 0.12, FRONT + 1.12], STEP = [DOOR.x + 1.12, FRONT + 0.98];
// The top of the chimney, where the smoke comes from.
export const POT = [RIGHT + 0.34, 4.02, -0.35];

// ---------- the boards ----------
// Every board breaks in the middle: the first blow takes one half, the second one the other. From the outer ones to the
// inner ones: middle of the board, half its length, how it leans, how far it stands out.
const BOARDS = [
  [0.02, 1.02, 0.8, 0.04, 0.13], [0, 0.98, 0.98, -0.86, 0.1], [0, 1, 0.98, 0.84, 0.07], [0.03, 1.56, 0.76, -0.05, 0.03], [-0.02, 0.46, 0.74, 0.06, 0.03],
];
export const BLOWS = BOARDS.length * 2;
// One half with its splinters, from the break at zero to the nail at one. Fresh wood, so that it is seen against the old door.
function half() {
  const k = new Kit();
  k.add("wood", box, 0xf2d3a0, [0.5, 0, 0], [1, 0.2, 0.05]);
  for (const [y, l, w] of [[0.06, 0.2, 0.075], [-0.01, 0.12, 0.07], [-0.07, 0.24, 0.06]]) k.add("wood", cone, 0xffecc4, [-l / 2 + 0.01, y, 0], [w, l, 0.04], [0, 0, P / 2]);
  k.add("wood", box, 0x2c2622, [0.9, 0.045, 0], [0.045, 0.035, 0.075]).add("wood", box, 0x2c2622, [0.86, -0.05, 0], [0.045, 0.035, 0.075]);
  return k.mesh().children[0].geometry;
}
const m4 = new T.Matrix4(), size = new T.Vector3(), at = new T.Vector3(), turn = new T.Quaternion(), spin = new T.Quaternion(), euler = new T.Euler(), tone = new T.Color();
const UP = new T.Vector3(0, 1, 0), OUT = new T.Vector3(0, 0, 1), BACKWARDS = new T.Quaternion().setFromAxisAngle(UP, P), FLIGHT = 0.62;
function boards(parent) {
  const m = new T.InstancedMesh(half(), M.atlas, BLOWS), parts = [];
  m.castShadow = m.receiveShadow = true;
  // Halves that fly away leave the room the mesh had in the beginning.
  m.frustumCulled = false;
  BOARDS.forEach(([x, y, l, lean, z], i) => {
    for (const side of i % 2 ? [1, -1] : [-1, 1]) {
      const n = parts.length, q = new T.Quaternion().setFromAxisAngle(OUT, lean), aside = side * (0.72 + (n % 3) * 0.3) + 0.1;
      if (side < 0) q.multiply(BACKWARDS);
      // down: where it comes to lie, flat on the ground, most of them beside the way out.
      parts.push({ side, l, q, from: new T.Vector3(DOOR.x + x, y, FRONT + 0.1 + z), to: new T.Vector3(DOOR.x + aside, 0.045 + (n % 3) * 0.022, FRONT + 0.8 + (n % 4) * 0.27), flat: new T.Quaternion().setFromEuler(euler.set(P / 2 + Math.sin(n * 7) * 0.05, n * 2.4 + 0.5, 0, "YXZ")), t: 0, down: false });
      m.setColorAt(n, tone.setScalar(0.84 + ((n * 37) % 10) * 0.028));
    }
  });
  parent.add(m);
  // jolt: so far the door has just been pushed in.
  const draw = (jolt = 0) => {
    parts.forEach((p, i) => {
      if (!p.down) { at.copy(p.from).z -= jolt; m.setMatrixAt(i, m4.compose(at, p.q, size.set(p.l, 1, 1))); return; }
      const u = Math.min(1, p.t / FLIGHT), late = p.t - FLIGHT;
      at.lerpVectors(p.from, p.to, u);
      // It flies a little up, then falls, and hops once on the ground.
      at.y = p.from.y + (p.to.y - p.from.y) * u * u + 0.5 * u * (1 - u) + (late > 0 && late < 0.18 ? Math.sin((late / 0.18) * P) * 0.06 : 0);
      turn.slerpQuaternions(p.q, p.flat, u).premultiply(spin.setFromAxisAngle(OUT, p.side * -2.2 * u * (1 - u)));
      m.setMatrixAt(i, m4.compose(at, turn, size.set(p.l, 1, 1)));
    });
    m.instanceMatrix.needsUpdate = true;
  };
  draw();
  return { m, parts, draw };
}

// ---------- the cabin ----------
const stone = new T.IcosahedronGeometry(0.5, 0);
const mix = (hex, k) => tone.setHex(hex).multiplyScalar(k).getHex();
function cabin(g) {
  const log = (x, y, z, l, along, d = 0.265) => {
    const shade = 0.9 + rand() * 0.22;
    g.add("wood", cyl, mix(0xc4b096, shade), [x, y, z], [d, l, d], along ? [0, 0, P / 2] : [P / 2, 0, 0]);
    // The cut ends are pale.
    for (const i of [-1, 1]) g.add("plain", cyl, mix(0xc9a26c, shade), along ? [x + (i * l) / 2, y, z] : [x, y, z + (i * l) / 2], [d * 0.86, 0.02, d * 0.86], along ? [0, 0, P / 2] : [P / 2, 0, 0]);
  };
  const rock = (hex, x, y, z, w, h, d) => g.add("rock", stone, mix(hex, 0.85 + rand() * 0.3), [x, y, z], [w, h, d], [rand() * 0.5, rand() * 6, rand() * 0.4]);
  const wide = RIGHT - LEFT, deep = FRONT - BACK, cz = (FRONT + BACK) / 2;
  // On field stones, so that it does not rot.
  for (let x = LEFT; x <= RIGHT + 0.1; x += 0.42) if (Math.abs(x - DOOR.x) > 0.5) rock(0x9a969c, x, 0.07, FRONT + 0.02, 0.46, 0.3, 0.36);
  for (let z = BACK; z <= FRONT; z += 0.42) for (const x of [LEFT, RIGHT]) rock(0x9a969c, x, 0.07, z, 0.36, 0.3, 0.46);
  // Eight logs high. In front they leave out the door.
  for (let i = 0; i < 8; i++) {
    const y = 0.28 + i * 0.245, out = 0.2 + (i % 2) * 0.05, door = y < DOOR.high + 0.12, a = DOOR.x - DOOR.half - 0.1, b = DOOR.x + DOOR.half + 0.1;
    log(MID, y, BACK, wide + out * 2, true);
    if (door) { log((LEFT - out + a) / 2, y, FRONT, a - LEFT + out, true); log((RIGHT + out + b) / 2, y, FRONT, RIGHT + out - b, true); }
    else log(MID, y, FRONT, wide + out * 2, true);
    for (const x of [LEFT, RIGHT]) log(x, y + 0.12, cz, deep + out * 2, false);
  }
  // The gables.
  for (let i = 0; i < 5; i++) { const y = EAVE + 0.1 + i * 0.245, l = wide * (1 - (y - EAVE + 0.05) / PITCH); if (l > 0.3) { log(MID, y, FRONT, l, true); log(MID, y, BACK, l, true); } }
  // Shingles, row over row, some of them mossy, some crooked.
  const run = wide / 2, slope = Math.atan2(PITCH, run), over = 0.34, long = Math.hypot(run + over, ((run + over) * PITCH) / run), z0 = BACK - 0.26, z1 = FRONT + 0.3, rows = 8;
  for (const side of [-1, 1]) for (let r = 0; r < rows; r++) {
    const u = (r + 0.5) / rows, d = long * u, x = MID + side * Math.cos(slope) * d, y = EAVE + PITCH - Math.sin(slope) * d + 0.13;
    for (let z = z0 + (r % 2 ? 0.1 : 0); z < z1 - 0.06;) {
      const w = Math.min(z1 - z, 0.24 + rand() * 0.16), moss = rand() < 0.13 + (side < 0 ? 0.12 : 0) + (r > 5 ? 0.1 : 0);
      g.add("wood", box, mix(moss ? 0x86a05c : [0xa49a90, 0x90867c, 0xb4aa9c, 0x857a72][Math.floor(rand() * 4)], 0.82 + rand() * 0.3), [x, y + rand() * 0.02, z + w / 2], [long / rows + 0.12, 0.045, w - 0.018], [0, 0, side * -(slope - 0.1) + (rand() - 0.5) * 0.06]);
      z += w;
    }
  }
  for (const side of [-1, 1]) {
    // A dark layer under them, the boards at the gable, and the two on top.
    const x = MID + (side * Math.cos(slope) * long) / 2, y = EAVE + PITCH - (Math.sin(slope) * long) / 2 + 0.06;
    g.add("wood", box, 0x3d3029, [x, y, (z0 + z1) / 2], [long, 0.06, z1 - z0 - 0.06], [0, 0, side * -slope]);
    for (const z of [z0, z1]) g.add("wood", box, 0x8a6a4c, [x, y - 0.01, z], [long + 0.04, 0.17, 0.06], [0, 0, side * -slope]);
    g.add("wood", box, 0x9a7c5c, [MID + side * 0.1, EAVE + PITCH + 0.15, (z0 + z1) / 2], [0.27, 0.05, z1 - z0 + 0.08], [0, 0, side * -slope]);
  }
  // The chimney at its right side, wide at the foot.
  for (let i = 0; i < 17; i++) {
    const y = 0.15 + i * 0.225, w = i < 6 ? 0.36 : i < 9 ? 0.36 - (i - 5) * 0.035 : 0.24, x0 = i < 9 ? RIGHT + 0.33 : POT[0];
    for (let j = 0; j < 6; j++) { const a = j * 1.047 + i * 0.5; rock([0xaaa4a8, 0x8f8a90, 0xbab2b2, 0x9c948e][(i + j) % 4], x0 + Math.cos(a) * w * 0.8, y, POT[2] + Math.sin(a) * w * 1.15, 0.4, 0.3, 0.36); }
  }
  g.add("plain", cyl, 0x171311, [POT[0], POT[1] - 0.02, POT[2]], [0.34, 0.02, 0.36]);
  // The window with a cross and a sill, and a light behind it.
  const wx = DOOR.x + 1.03, wy = 1.24, wz = FRONT + 0.15;
  g.add("glow", box, 0xffc46a, [wx, wy, wz], [0.5, 0.5, 0.02]).add("glow", box, 0xffe6ae, [wx - 0.05, wy - 0.06, wz + 0.005], [0.26, 0.26, 0.02]);
  for (const i of [-1, 1]) g.add("wood", box, 0x6a4a34, [wx + i * 0.29, wy, wz + 0.02], [0.09, 0.68, 0.1]).add("wood", box, 0x6a4a34, [wx, wy + i * 0.29, wz + 0.02], [0.66, 0.09, 0.1]);
  g.add("wood", box, 0x5b3f2c, [wx, wy, wz + 0.025], [0.04, 0.5, 0.04]).add("wood", box, 0x5b3f2c, [wx, wy, wz + 0.025], [0.5, 0.04, 0.04]).add("wood", box, 0x9a7c5c, [wx, wy - 0.36, wz + 0.09], [0.78, 0.05, 0.2]);
  // The frame of the door, the step before it, and what is seen inside.
  for (const i of [-1, 1]) g.add("wood", box, 0x6f4f38, [DOOR.x + i * (DOOR.half + 0.06), DOOR.high / 2 + 0.06, FRONT + 0.03], [0.13, DOOR.high + 0.12, 0.3]);
  g.add("wood", box, 0x6f4f38, [DOOR.x, DOOR.high + 0.16, FRONT + 0.03], [DOOR.half * 2 + 0.36, 0.15, 0.34]);
  for (const [z, y, w] of [[FRONT + 0.34, 0.12, 1.25], [FRONT + 0.55, 0.115, 1.3]]) g.add("wood", box, 0xa98a68, [DOOR.x, y, z], [w, 0.06, 0.19]);
  for (const i of [-1, 1]) g.add("wood", box, 0x6f5a46, [DOOR.x + i * 0.5, 0.05, FRONT + 0.44], [0.12, 0.09, 0.44]);
  g.add("wood", box, 0x6a4c36, [MID, 0.085, cz], [wide - 0.2, 0.03, deep - 0.2]);
  // A fire burns in there. As long as the door is shut it shows only through the cracks.
  g.add("glow", box, 0xc98238, [DOOR.x, 0.11, FRONT - 0.36], [0.92, 0.02, 0.84]).add("glow", box, 0xf0b05a, [DOOR.x, 0.125, FRONT - 0.24], [0.66, 0.02, 0.56]);
  g.add("glow", box, 0x8a5026, [DOOR.x - 0.35, 0.95, FRONT - 0.98], [1.8, 1.75, 0.03]).add("glow", box, 0xd88f42, [DOOR.x - 0.1, 0.7, FRONT - 0.95], [0.75, 1.1, 0.03]).add("glow", box, 0x6a3c1e, [LEFT + 0.2, 0.95, FRONT - 0.55], [0.03, 1.75, 0.9]);
  // Antlers on a shield above the door.
  const hy = DOOR.high + 0.62, hz = FRONT + 0.2;
  g.add("wood", cyl, 0x5b3c28, [DOOR.x, hy, hz], [0.3, 0.06, 0.36], [P / 2, 0, 0]).add("plain", ball, 0xd9ccb2, [DOOR.x, hy, hz + 0.07], [0.15, 0.2, 0.12]);
  const bone = (x1, y1, z1, x2, y2, z2, r) => { const d = new T.Vector3(x2 - x1, y2 - y1, z2 - z1), l = d.length(), e = euler.setFromQuaternion(turn.setFromUnitVectors(UP, d.normalize()), "YXZ"); g.add("plain", cyl, 0xe2d4b6, [(x1 + x2) / 2, (y1 + y2) / 2, (z1 + z2) / 2], [r, l + r * 0.4, r], [e.x, e.y, e.z]); };
  for (const i of [-1, 1]) {
    const line = [[0.05, 0.06, 0.08], [0.25, 0.17, 0.18], [0.45, 0.33, 0.24], [0.52, 0.6, 0.18]].map(([x, y, z]) => [DOOR.x + i * x, hy + y, hz + z]);
    for (let j = 0; j < 3; j++) bone(...line[j], ...line[j + 1], 0.062 - j * 0.009);
    for (const [j, x, y, z] of [[1, 0.2, 0.44, 0.3], [2, 0.7, 0.42, 0.32], [2, 0.36, 0.62, 0.32]]) bone(...line[j], DOOR.x + i * x, hy + y, hz + z, 0.042);
  }
  // Firewood under the eave: the cut ends look at him.
  for (let r = 0; r < 4; r++) for (let j = 0; j < 4 - (r > 2); j++) {
    const x = LEFT + 0.02 + j * 0.2 + (r % 2) * 0.1, y = 0.13 + r * 0.175, d = 0.17 + rand() * 0.035, z = FRONT + 0.36 + rand() * 0.06;
    g.add("bark", cyl, mix(0xb98a68, 0.85 + rand() * 0.3), [x, y, z], [d, 0.44, d], [P / 2, 0, 0]).add("plain", cyl, mix(0xe0b87c, 0.88 + rand() * 0.2), [x, y, z + 0.225], [d * 0.84, 0.014, d * 0.84], [P / 2, 0, 0]);
  }
  // The block on which he split it: a deep mark in the wood, chips around it, and two pieces that he left.
  const bx = RIGHT + 0.12, bz = FRONT + 0.98;
  g.add("bark", cyl, 0xb08468, [bx, 0.22, bz], [0.52, 0.46, 0.52]).add("wood", cyl, 0xf4d09a, [bx, 0.455, bz], [0.47, 0.02, 0.47]);
  g.add("plain", box, 0x3a281b, [bx - 0.02, 0.468, bz + 0.02], [0.03, 0.012, 0.3], [0, 0.7, 0]).add("plain", box, 0x5a4230, [bx + 0.09, 0.468, bz - 0.05], [0.02, 0.012, 0.17], [0, 1.1, 0]);
  for (let i = 0; i < 9; i++) { const a = i * 2.4, r = 0.36 + (i % 4) * 0.12; g.add("wood", box, 0xffdfa8, [bx + Math.cos(a) * r, 0.025, bz + Math.sin(a) * r], [0.11, 0.025, 0.05], [0, a * 1.7, 0.2]); }
  for (const [x, z, a] of [[0.42, 0.3, 0.5], [0.1, 0.52, 1.9]]) g.add("bark", cyl, 0xb98a68, [bx + x, 0.09, bz + z], [0.17, 0.42, 0.17], [P / 2, a, 0]).add("plain", cyl, 0xe0b87c, [bx + x + Math.sin(a) * 0.215, 0.09, bz + z + Math.cos(a) * 0.215], [0.14, 0.014, 0.14], [P / 2, a, 0]);
}
// The leaf hangs on its left side and swings out.
function leaf(parent) {
  const g = new T.Group(), k = new Kit(), w = DOOR.half * 2, h = DOOR.high;
  g.position.set(DOOR.x - DOOR.half, 0.1, FRONT + 0.06);
  for (let i = 0; i < 4; i++) k.add("wood", box, [0x5e4130, 0x523829, 0x674936, 0x573c2c][i], [(i + 0.5) * (w / 4), h / 2, 0], [w / 4 - 0.015, h, 0.07]);
  for (const y of [0.35, h - 0.35]) for (const z of [-0.045, 0.045]) k.add("wood", box, 0x7a5a42, [w / 2, y, z], [w - 0.06, 0.13, 0.035]);
  k.add("shiny", cyl, 0x2b3033, [w - 0.1, h / 2, 0.08], [0.035, 0.2, 0.035]);
  k.mesh(g);
  parent.add(g);
  return g;
}
// Light on the ground: added to what is there, so black is nothing.
const shine = new T.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: T.AdditiveBlending, depthWrite: false, fog: false });
function pool(parent, x, z, w, d, hex, k) {
  const g = new T.PlaneGeometry(w, d, 6, 6).rotateX(-P / 2), p = g.attributes.position, c = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) { const u = (2 * p.getX(i)) / w, v = p.getZ(i) / d + 0.5, a = k * Math.max(0, 1 - u * u) * Math.max(0, 1 - v) ** 1.4 * Math.min(1, v * 7 + 0.25); tone.setHex(hex).multiplyScalar(a).toArray(c, i * 3); }
  g.setAttribute("color", new T.BufferAttribute(c, 3));
  const m = new T.Mesh(g, shine);
  m.position.set(x, 0.045, z + d / 2);
  m.renderOrder = 1;
  parent.add(m);
  return m;
}

// grade 0: nailed up, 1: open. Dice of its own, so that it moves no tree of the wood.
export function lodge(grade = 0) {
  const g = new T.Group(), k = new Kit();
  apart(4242, () => cabin(k));
  k.mesh(g);
  const door = leaf(g), nailed = boards(g), light = pool(g, DOOR.x, FRONT + 0.05, 1.7, 2.8, 0xff9a40, 0.34);
  pool(g, DOOR.x + 1.03, FRONT + 0.2, 1.1, 1.3, 0xff9a40, 0.13);
  Object.assign(g.userData, { door, nailed, light });
  set(g, grade ? BLOWS : 0, grade > 0);
  return g;
}
const WIDE = -1.95;
// How it looks after so many blows, without any movement. open: the door as well.
function set(g, blows, open) {
  const { door, nailed, light } = g.userData;
  nailed.parts.forEach((p, i) => { p.down = i < Math.floor(blows); p.t = 9; });
  nailed.draw();
  door.rotation.y = open ? WIDE : 0;
  light.visible = !!open;
}
// What den.js has to know of it.
export const LODGE = {
  blows: BLOWS, tool: "boards", sign: "once:smoke", loud: 9, chips: [0xffe2b0, 0xe6cfae, 0xb8946c], crack: (k) => (k === "crowbar" ? "pry" : "chop"), split: () => "splinter",
  // In the middle two come, and when the door is open five.
  rush: ["runner", "runner"], last: ["runner", "walker", "runner", "walker", "heavy"], chase: 12,
  sill: SILL, high: 2.9, mouth: [DOOR.x, 2.7, FRONT],
  posts: [[DOOR.x - 0.36, FRONT + 0.57], [DOOR.x + 0.4, FRONT + 0.57]], fist: "bang", dust: [0xe6cfae, 0x6a5040],
  inside: [DOOR.x, FRONT - 0.62], way: [[DOOR.x + 0.04, FRONT + 0.55], STEP], late: 0.2, pace: 1.8, swing: 0.55, tread: (z, high, dt) => (z < FRONT + 0.6 ? 0.13 : Math.max(0, high - dt)),
  air: (world, o, clock) => createSmoke(world.root, clock, { pot: [o.x + POT[0], POT[1], o.z + POT[2]], to: world.start }),
  set,
  // Returns the board it was.
  hit(g, was, n) {
    const { parts } = g.userData.nailed;
    for (let i = Math.floor(was); i < Math.floor(n); i++) Object.assign(parts[i], { down: true, t: 0 });
    const p = parts[Math.floor(n) - 1];
    return [p.from.x + p.side * p.l * 0.3, p.from.y, p.from.z + 0.1];
  },
  open(g) { g.userData.light.visible = true; },
  move(g, dt, push, wing, { play, burst }) {
    const { door, nailed } = g.userData;
    let busy = false;
    for (const p of nailed.parts) if (p.down && p.t < FLIGHT + 0.3) {
      const was = p.t;
      p.t += dt;
      busy = true;
      if (was < FLIGHT && p.t >= FLIGHT) { play("drop"); burst(p.to.x, 0.06, p.to.z, [0x9a8a70, 0xe6cfae], 3, 0.5, 0.05); }
    }
    nailed.draw(push);
    if (wing === null) door.position.z = FRONT + 0.06 - push;
    else { const u = 1 - wing; door.rotation.y = WIDE * (1 - u * u * u) * (1 + 0.12 * Math.sin(wing * P)); }
    return busy;
  },
};

// ---------- the one who lives here ----------
// What human() in models.js does not know: a checked shirt with rolled up sleeves, braces, a belt with a hammer, and a beard
// like a shovel. k: the pieces of this part of him.
export function woodsman(k, part, w) {
  const DARK = 0x4a1712, STRAP = 0xd8a24a, deep = 0.66 * 1.15;
  if (part === "torso") {
    // How thick he is at every height.
    const ring = (y, r, h, hex, out) => k.add("plain", cyl, hex, [0, y, 0], [2 * r * w * out, h, 2 * r * deep * out]);
    for (const [y, r] of [[0.04, 0.177], [0.13, 0.177], [0.22, 0.177], [0.31, 0.196], [0.4, 0.209]]) ring(y, r, 0.026, DARK, 1.012);
    for (const z of [-1, 1]) for (const x of [-0.13, 0, 0.13]) k.add("plain", box, DARK, [x * w, 0.22, z * deep * (0.183 - Math.abs(x) * 0.36)], [0.024, 0.44, 0.03], [z * -0.03, 0, 0]);
    // Braces: straight in front, crossed on his back, over both shoulders.
    for (const i of [-1, 1]) {
      k.add("plain", box, STRAP, [i * 0.088 * w, 0.22, deep * 0.186], [0.036, 0.47, 0.03], [-0.03, 0, i * 0.03]).add("plain", box, STRAP, [i * 0.045, 0.24, -deep * 0.193], [0.036, 0.5, 0.03], [0.03, 0, i * 0.24]);
      k.add("plain", box, STRAP, [i * 0.098 * w, 0.476, 0], [0.036, 0.03, deep * 0.36], [0, 0, i * -0.5]).add("shiny", box, 0xd8c070, [i * 0.088 * w, 0.03, deep * 0.2], [0.04, 0.045, 0.02]);
    }
    ring(-0.03, 0.18, 0.055, 0x5c3a22, 1.05);
    k.add("shiny", box, 0xc8b070, [0, -0.03, deep * 0.19], [0.06, 0.045, 0.02]).add("plain", box, 0x7a5030, [-0.19 * w, -0.08, 0.05], [0.06, 0.13, 0.12]);
    k.add("wood", cyl, 0xd8b078, [0.205 * w, -0.1, 0.03], [0.026, 0.24, 0.026], [0.1, 0, 0]).add("shiny", box, 0x8a949a, [0.205 * w, 0.02, 0.03], [0.045, 0.045, 0.13], [0.1, 0, 0]);
  }
  if (part === "sleeve") for (const y of [-0.07, -0.15, -0.22]) k.add("plain", cyl, DARK, [0, y, 0], [0.16, 0.022, 0.16]);
  if (part === "arm") k.add("plain", cyl, 0xc84a34, [0, 0.005, 0], [0.165, 0.06, 0.165]).add("plain", cyl, DARK, [0, -0.02, 0], [0.168, 0.016, 0.168]);
  if (part === "head") k.add("plain", ball, 0xb4541c, [0, 0.012, 0.062], [0.205, 0.2, 0.17]).add("plain", ball, 0xa34a18, [0, -0.05, 0.085], [0.145, 0.17, 0.12]).add("plain", box, 0xc4642a, [0, 0.082, 0.128], [0.12, 0.03, 0.03]);
}

// ---------- the post that shows the way ----------
// An arrow of wood with a small picture burnt into it. It points along its own x and leans back: he looks at it from above.
// burn: what is on it.
export function pointer(burn = house) {
  const k = new Kit(), arrow = new T.Shape([[0, 0.12], [0.62, 0.12], [0.62, 0], [1, 0.5], [0.62, 1], [0.62, 0.88], [0, 0.88], [0.07, 0.5]].map((p) => new T.Vector2(...p))), flat = (d) => new T.ExtrudeGeometry(arrow, { depth: d, bevelEnabled: false }), lean = -0.95, y = 1.28;
  k.add("wood", box, 0xab8a62, [0, 0.64, -0.03], [0.15, 1.3, 0.15]).add("wood", box, 0xab8a62, [0, 1.16, -0.02], [0.13, 0.5, 0.1], [lean, 0, 0]).add("rock", ball, 0x9a969c, [0.02, 0.04, 0.02], [0.44, 0.2, 0.42]);
  // Everything on the board: right and up along it, and how far it stands out.
  const at = (x, u, out) => [x, y + u * Math.cos(lean) - out * Math.sin(lean), 0.04 + u * Math.sin(lean) + out * Math.cos(lean)], on = (kind, geo, hex, x, u, out, size, roll = 0) => k.add(kind, geo, hex, at(x, u, out), size, [lean, 0, roll]);
  k.add("wood", flat(1), 0x8f6a42, at(-0.68, -0.4, -0.02), [1.62, 0.8, 0.07], [lean, 0, 0]).add("wood", flat(1), 0xffe0a4, at(-0.6, -0.33, 0.052), [1.46, 0.66, 0.02], [lean, 0, 0]);
  burn(on, 0x35231a);
  return k.mesh();
}
// Nobody can read letters from up here, but everybody knows a house with smoke.
function house(on, dark) {
  on("plain", box, dark, -0.22, -0.1, 0.075, [0.34, 0.2, 0.012]);
  for (const i of [-1, 1]) on("plain", box, dark, -0.22 + i * 0.11, 0.055, 0.075, [0.28, 0.065, 0.012], i * -0.66);
  for (const [x, u, w] of [[-0.07, 0.13, 0.06], [-0.02, 0.2, 0.075]]) on("plain", ball, dark, x, u, 0.075, [w, w, 0.015]);
  on("plain", box, 0xffc46a, -0.22, -0.11, 0.083, [0.1, 0.1, 0.012]);
}

