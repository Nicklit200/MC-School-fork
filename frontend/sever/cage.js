// The cage in the depot: half of a freight container cut open and shut with bars, a chain with a rusty lock on its door, and
// somebody behind it who holds the bars. The picture, the lock that swings and bends, and the door that screams.
import * as T from "three";
import { Kit, ball, box, cone, cyl, torus } from "./models.js";
import { apart, rand } from "./dice.js";

const P = Math.PI, tone = new T.Color(), mix = (hex, k) => tone.setHex(hex).multiplyScalar(k).getHex();
// The container lies across. Left of CUT it is still a container, right of it a cage. Front: where the bars are.
const LEFT = -2.6, RIGHT = 2.6, CUT = -0.42, BACK = -1.2, FRONT = 1.2, TOP = 2.52, FLOOR = 0.14;
// The door in the bars: middle and half width. It hangs on its left side.
const DOOR = { x: 1.08, half: 0.54, high: 2.26 };
const SILL = [DOOR.x + 0.1, FRONT + 1.16], STEP = [DOOR.x + 1.12, FRONT + 1.02];
const PAINT = 0xe8a63a, IRON = 0x98a4a8, DARK = 0x4e5254, RUST = 0xb05a30;
export const BLOWS = 9;

// Everything of iron, so that all of it is one piece.
function shell(g) {
  // The spots of rust keep their size, however long a beam is.
  const m = (hex, at, [w, h, d], e, k = 1.15) => g.add("metal", box, hex, at, [w, h, d], e, [Math.max(w, d) * k, Math.max(h, Math.min(w, d)) * k]), along = (hex, at, [w, h, d]) => m(hex, at, [d, h, w], [0, P / 2, 0]), wide = CUT - LEFT, mid = (LEFT + CUT) / 2, deep = FRONT - BACK, cage = RIGHT - CUT, cx = (CUT + RIGHT) / 2;
  // What is left of the container: walls with ribs, a roof with dents, the frame around it.
  m(PAINT, [mid, TOP / 2 + 0.04, 0], [wide, TOP - 0.1, deep - 0.1]);
  for (let i = 0; i < 9; i++) m(mix(PAINT, 0.8 + rand() * 0.25), [LEFT + 0.2 + i * ((wide - 0.3) / 8), TOP / 2 + 0.04, FRONT - 0.02], [0.11, TOP - 0.42, 0.09]);
  for (let i = 0; i < 9; i++) m(mix(PAINT, 0.8 + rand() * 0.25), [LEFT + 0.02, TOP / 2 + 0.04, BACK + 0.2 + i * 0.25], [0.09, TOP - 0.42, 0.11]);
  for (let i = 0; i < 8; i++) along(mix(PAINT, 0.84 + rand() * 0.22), [LEFT + 0.22 + i * ((wide - 0.4) / 7), TOP + 0.01, 0], [0.12, 0.05, deep - 0.34]);
  for (const x of [LEFT, CUT, RIGHT]) for (const z of [BACK, FRONT]) m(mix(PAINT, 0.62), [x, TOP / 2 + 0.03, z], [0.17, TOP + 0.02, 0.17]);
  for (const z of [BACK, FRONT]) for (const y of [0.1, TOP]) m(mix(PAINT, 0.66), [0, y, z], [RIGHT - LEFT + 0.1, y > 1 ? 0.12 : 0.16, 0.13]);
  for (const x of [LEFT, RIGHT]) for (const y of [0.1, TOP]) along(mix(PAINT, 0.66), [x, y, 0], [0.15, 0.16, deep]);
  // Cast corners.
  for (const x of [LEFT, RIGHT]) for (const z of [BACK, FRONT]) for (const y of [0.08, TOP + 0.02]) m(DARK, [x, y, z], [0.23, 0.19, 0.23]);
  // The end on the right: its old doors with the rods that locked them.
  m(mix(PAINT, 0.9), [RIGHT - 0.03, TOP / 2 + 0.04, 0], [0.07, TOP - 0.1, deep - 0.1]);
  for (const z of [-0.82, -0.3, 0.3, 0.82]) { g.add("metal", cyl, 0xb4bcbe, [RIGHT + 0.07, TOP / 2, z], [0.055, TOP - 0.3, 0.055]); for (const y of [0.3, TOP - 0.28]) m(DARK, [RIGHT + 0.07, y, z], [0.09, 0.09, 0.13]); }
  for (const z of [-0.56, 0.56]) m(DARK, [RIGHT + 0.1, 1.05, z], [0.05, 0.07, 0.4]);
  // The cage: floor, back wall with its ribs inside, and where the torch has cut the side away.
  m(0x7a6450, [cx, 0.08, 0], [cage, 0.12, deep]);
  m(mix(PAINT, 0.42), [cx, TOP / 2 + 0.04, BACK + 0.03], [cage, TOP - 0.1, 0.07]);
  for (let i = 0; i < 10; i++) m(mix(PAINT, 0.56 + (i % 2) * 0.08), [CUT + 0.26 + i * 0.29, TOP / 2 + 0.04, BACK + 0.09], [0.13, TOP - 0.36, 0.07]);
  m(mix(PAINT, 0.42), [CUT + 0.05, TOP / 2, 0], [0.06, TOP - 0.1, deep - 0.12]);
  // Days he has scratched into the wall: four strokes and one across, and again.
  for (let i = 0; i < 9; i++) { const x = 1.62 + (i % 5) * 0.085 + (i > 4) * 0.52; if (i % 5 === 4) m(0xf2eee2, [x - 0.21, 1.5, BACK + 0.14], [0.42, 0.03, 0.02], [0, 0, 0.55]); else m(0xf2eee2, [x, 1.5 + (i % 2) * 0.02, BACK + 0.14], [0.028, 0.27, 0.02]); }
  // Bars: in front, but for the door, and over his head.
  const bar = (x, y0, y1, z, d = 0.055) => g.add("metal", cyl, mix(IRON, 0.85 + rand() * 0.3), [x, (y0 + y1) / 2, z], [d, y1 - y0, d]);
  const l = DOOR.x - DOOR.half - 0.05, r = DOOR.x + DOOR.half + 0.05;
  for (let x = CUT + 0.2; x < l - 0.06; x += 0.165) bar(x, 0.14, TOP, FRONT);
  for (let x = r + 0.14; x < RIGHT - 0.08; x += 0.165) bar(x, 0.14, TOP, FRONT);
  for (const x of [l, r]) m(mix(IRON, 0.62), [x, TOP / 2, FRONT], [0.1, TOP, 0.1]);
  for (const [a, b] of [[CUT, l], [r, RIGHT]]) for (const y of [0.82, 1.66]) m(mix(IRON, 0.7), [(a + b) / 2, y, FRONT + 0.03], [b - a, 0.07, 0.035]);
  for (let x = CUT + 0.24; x < RIGHT - 0.1; x += 0.24) g.add("metal", cyl, mix(IRON, 0.8 + rand() * 0.3), [x, TOP + 0.02, 0], [0.05, deep, 0.05], [P / 2, 0, 0]);
  for (const z of [-0.4, 0.42]) m(mix(IRON, 0.7), [cx, TOP + 0.05, z], [cage, 0.035, 0.07]);
  // Rust runs down everywhere.
  for (let i = 0; i < 12; i++) { const x = LEFT + 0.3 + rand() * (wide - 0.5), h = 0.2 + rand() * 0.7; m(mix(RUST, 0.8 + rand() * 0.3), [x, TOP - 0.16 - h / 2, FRONT + 0.032], [0.05 + rand() * 0.1, h, 0.012]); }
  for (let i = 0; i < 6; i++) m(mix(RUST, 0.8 + rand() * 0.3), [LEFT + 0.4 + rand() * (wide - 0.7), TOP + 0.036, BACK + 0.4 + rand() * 1.6], [0.24 + rand() * 0.3, 0.012, 0.18 + rand() * 0.3], [0, rand() * 3, 0]);
  // White marks on the paint: a stripe and an arrow up, as they are on every freight.
  m(0xe9e2cf, [mid, 1.98, FRONT + 0.034], [wide - 0.5, 0.09, 0.012]);
  for (const x of [mid - 0.22, mid + 0.22]) { m(0xe9e2cf, [x, 1.2, FRONT + 0.034], [0.07, 0.5, 0.012]); for (const i of [-1, 1]) m(0xe9e2cf, [x + i * 0.075, 1.42, FRONT + 0.036], [0.065, 0.24, 0.012], [0, 0, i * 0.75]); }
  m(0xe9e2cf, [mid, 0.88, FRONT + 0.034], [0.66, 0.07, 0.012]);
  // What he has: a mattress with a blanket, a bucket, two cans.
  m(0x8f8a78, [0.32, FLOOR + 0.08, -0.74], [1.3, 0.15, 0.66], [0, 0.03, 0], 0.6);
  m(0x7a4038, [0.1, FLOOR + 0.17, -0.72], [0.8, 0.06, 0.7], [0, -0.06, 0.03], 0.6);
  m(0xd8d2c0, [0.84, FLOOR + 0.19, -0.76], [0.28, 0.1, 0.44], [0, 0.1, 0], 0.6);
  g.add("metal", new T.CylinderGeometry(0.5, 0.4, 1, 12), 0x9aa6aa, [2.22, FLOOR + 0.17, -0.82], [0.34, 0.34, 0.34]).add("metal", cyl, 0x2a2622, [2.22, FLOOR + 0.335, -0.82], [0.29, 0.012, 0.29]);
  for (const [x, z] of [[1.86, -0.92], [1.76, -0.74]]) g.add("metal", cyl, 0xc8a24a, [x, FLOOR + 0.07, z], [0.11, 0.14, 0.11]);
  // A lamp hangs from the roof.
  const lx = 0.2, ly = 1.9, lz = -0.25;
  g.add("metal", cyl, DARK, [lx, (TOP + ly) / 2 + 0.1, lz], [0.02, TOP - ly - 0.16, 0.02]).add("metal", cone, DARK, [lx, ly + 0.2, lz], [0.24, 0.13, 0.24]).add("metal", cyl, DARK, [lx, ly - 0.15, lz], [0.2, 0.05, 0.2]).add("glow", cyl, 0xffd27a, [lx, ly, lz], [0.17, 0.27, 0.17]);
}
function leaf(parent) {
  const g = new T.Group(), k = new Kit(), w = DOOR.half * 2, h = DOOR.high, m = (hex, at, [w, h, d]) => k.add("metal", box, hex, at, [w, h, d], [0, 0, 0], [w * 0.7, h * 0.7]);
  g.position.set(DOOR.x - DOOR.half, 0.16, FRONT + 0.02);
  for (const x of [0.03, w - 0.03]) m(0xa9b4b8, [x, h / 2, 0], [0.08, h, 0.08]);
  for (const y of [0.04, 0.86, h - 0.03]) m(0x9aa6aa, [w / 2, y, 0.01], [w, 0.075, 0.06]);
  for (let i = 1; i < 6; i++) k.add("metal", cyl, 0xb4bfc3, [(i * w) / 6, h / 2, 0], [0.045, h, 0.045]);
  for (const y of [0.3, h - 0.3]) k.add("metal", cyl, 0x5a6062, [0, y, 0.02], [0.13, 0.18, 0.13]);
  k.mesh(g);
  parent.add(g);
  return g;
}
// The chain goes around the post of the door and the one beside it, and the lock hangs in it.
const BOLT = [DOOR.x + DOOR.half + 0.02, 1.52, FRONT + 0.13];
function bolt(parent) {
  const g = new T.Group(), k = new Kit(), n = 13;
  for (let i = 0; i < n; i++) { const a = (i / n) * P * 2, x = Math.sin(a) * 0.17, y = -0.2 + Math.cos(a) * 0.21; k.add("shiny", torus, i % 2 ? 0x8d6a52 : 0xa97e5e, [x, y, i % 2 ? 0.015 : 0], [0.125, 0.085, 0.13], [i % 2 ? 1.1 : 0, 0, P / 2 - a]); }
  // Heavy, brown, with a brass plate.
  k.add("shiny", torus, 0xb9b0a6, [0, -0.44, 0.03], [0.24, 0.3, 0.32]);
  k.add("shiny", box, 0x9a5230, [0, -0.66, 0.03], [0.34, 0.31, 0.15]).add("shiny", box, 0x6e3a22, [0, -0.52, 0.03], [0.37, 0.05, 0.17]).add("shiny", box, 0x6e3a22, [0, -0.8, 0.03], [0.37, 0.05, 0.17]);
  k.add("shiny", cyl, 0xe0b64a, [0, -0.65, 0.11], [0.15, 0.02, 0.15], [P / 2, 0, 0]).add("shiny", box, 0x17110c, [0, -0.67, 0.122], [0.03, 0.075, 0.012]);
  k.mesh(g);
  g.position.set(...BOLT);
  parent.add(g);
  return g;
}
// Added to what is there, so black is nothing: the light of the lamp on the floor inside and on the ground before the bars.
function shine(parent) {
  const geo = new T.BufferGeometry(), pos = [], col = [], idx = [];
  const lay = (w, d, x, y, z, hex, k, fall, tilt = -P / 2) => {
    const g = new T.PlaneGeometry(w, d, 8, 8).rotateX(tilt).translate(x, y, z), p = g.attributes.position, uv = g.attributes.uv, first = pos.length / 3;
    for (let i = 0; i < p.count; i++) { pos.push(p.getX(i), p.getY(i), p.getZ(i)); tone.setHex(hex).multiplyScalar(k * fall(uv.getX(i) * 2 - 1, 1 - uv.getY(i))); col.push(tone.r, tone.g, tone.b); }
    for (const i of g.index.array) idx.push(first + i);
    g.dispose();
  };
  lay(2.9, 2.3, 1.05, FLOOR + 0.012, 0, 0xffa040, 0.55, (u, v) => Math.max(0, 1 - Math.hypot(u + 0.45, (v - 0.4) * 1.6) * 0.62));
  lay(2.9, 2.2, 1.05, 1.3, BACK + 0.145, 0xffa040, 0.42, (u, v) => Math.max(0, 1 - Math.hypot(u + 0.5, (v - 0.35) * 1.5) * 0.7), 0);
  lay(3.3, 2.5, 1.2, 0.05, FRONT + 1.35, 0xff9a40, 0.24, (u, v) => Math.max(0, 1 - u * u) * (1 - v) ** 1.4);
  geo.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
  geo.setAttribute("color", new T.Float32BufferAttribute(col, 3));
  geo.setIndex(idx);
  const m = new T.Mesh(geo, new T.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: T.AdditiveBlending, depthWrite: false, fog: false }));
  m.renderOrder = 1;
  parent.add(m);
  return m;
}

// grade 0: shut, 1: open.
export function cage(grade = 0) {
  const g = new T.Group(), k = new Kit();
  apart(9091, () => shell(k));
  k.mesh(g);
  Object.assign(g.userData, { door: leaf(g), lock: bolt(g), light: shine(g), swing: 0, age: 9, bent: 0, fall: -1 });
  set(g, grade ? BLOWS : 0, grade > 0);
  return g;
}
const WIDE = -2.05, DOWN = 0.62;
// The lock as it hangs: bent a little more with every blow, and swinging for a while after it.
function hang(g) {
  const { lock, swing, age, bent } = g.userData, w = swing * Math.exp(-age * 2.4);
  lock.position.set(...BOLT);
  lock.rotation.set(-0.06 - Math.abs(Math.sin(age * 8.5)) * w * 0.7, bent * 0.35, bent * 0.42 + Math.sin(age * 9.5) * w);
  lock.scale.set(1 + bent * 0.22, 1, 1);
}
// Chain and lock on the ground beside the door.
function lies(g, u = 1) {
  const { lock, bent } = g.userData, y = Math.max(0.09, BOLT[1] - 4.9 * (u * DOWN) ** 2);
  lock.position.set(BOLT[0] + 0.32 * u, u < 1 ? y : 0.09, BOLT[2] + 0.42 * u);
  lock.rotation.set(-1.52 * u, bent * 0.35 + 0.5 * u, bent * 0.42 * (1 - u));
}
function set(g, blows, open) {
  const v = g.userData;
  Object.assign(v, { bent: Math.min(1, blows / BLOWS), age: 9, swing: 0, fall: open ? 9 : -1 });
  v.door.rotation.y = open ? WIDE : 0;
  if (open) lies(v.lock && g); else hang(g);
}
export const CAGE = {
  blows: BLOWS, tool: "lock", sees: true, sign: "once:cell",
  // The disc saw bites three times in a second and is through in two and a half. Both tools wear as they do at a door.
  force: (k) => (k === "cutter" ? 1.23 : 1), toll: true,
  loud: 9, chips: [0xffd060, 0xff9030, 0xfff0b0, 0xa4552c], spark: [12, 1.5, 0.045], crack: (k) => k !== "cutter" && "lock", split: (k) => k !== "cutter" && "pry",
  rush: ["runner", "walker"], last: ["runner", "walker", "runner", "walker", "walker"], chase: 18,
  sill: SILL, high: 3, mouth: [DOOR.x, 3.9, FRONT],
  posts: [[DOOR.x - 0.4, FRONT + 0.55], [DOOR.x + 0.38, FRONT + 0.55]], fist: "rattle", dust: [0xa4552c, 0x8c979c],
  inside: [DOOR.x, FRONT - 0.4], way: [[DOOR.x + 0.02, FRONT + 0.6], STEP], late: 0.95, pace: 1.7, swing: 1.05, tread: (z, high, dt) => (z < FRONT + 0.1 ? FLOOR : Math.max(0, high - dt * 0.8)),
  call: "bars",
  // Both hands on the bars. With the right one he beats against them.
  guest: { at: [DOOR.x, FRONT - 0.4, FLOOR], act(r, { idle, knock, look, near }) {
    r.torso.rotation.set(0.16 + Math.sin(idle * 1.7) * 0.02, look * 0.2, 0);
    r.head.rotation.set(-0.3, look * 0.75, near ? 0 : Math.sin(idle * 0.7) * 0.06);
    const hit = knock < 1 ? Math.sin(Math.min(1, knock * 1.6) * P) : 0;
    r.arms[0].up.rotation.set(-0.8, 0, -0.1);
    r.arms[0].low.rotation.x = -1.45;
    r.arms[1].up.rotation.set(-0.8 + hit * 0.36, 0, 0.1);
    r.arms[1].low.rotation.x = -1.45 - hit * 0.5;
  } },
  set,
  hit(g, was, n) { const v = g.userData; Object.assign(v, { bent: n / BLOWS, age: 0, swing: 0.55 + (n / BLOWS) * 0.35 }); return [BOLT[0], BOLT[1] - 0.6, BOLT[2] + 0.1]; },
  open(g, { play }) { g.userData.fall = 0; play("shriek"); },
  move(g, dt, push, wing, { play, burst }) {
    const v = g.userData, { door } = v;
    v.age += dt;
    if (v.fall < 0) hang(g);
    else if (v.fall < DOWN + 0.2) {
      const was = v.fall;
      v.fall += dt;
      lies(g, Math.min(1, v.fall / DOWN));
      if (was < DOWN && v.fall >= DOWN) { play("chain"); burst(BOLT[0] + 0.32, 0.08, BOLT[2] + 0.42, [0xa4552c, 0x8c979c], 4, 0.6, 0.05); }
    }
    if (wing === null) door.rotation.y = -push * 0.35;
    else { const u = 1 - Math.max(0, wing - 0.24) / 0.76; door.rotation.y = WIDE * (1 - u * u * u) * (1 + 0.06 * Math.sin(wing * P * 3) * u); }
    return v.age < 2 || (v.fall >= 0 && v.fall < DOWN + 0.2);
  },
};
