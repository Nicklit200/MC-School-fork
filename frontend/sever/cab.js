// The old red combine in the wheat of the farm, and the lane it mows on its last way. The picture and everything on it that
// moves: the reel, the wheels, its lamps, the smoke and the chaff. What goes on there: combine.js.
import * as T from "three";
import { Batch, U } from "./batch.js";
import { apart, rand } from "./dice.js";
import { Kit, ball, box } from "./models.js";
import { HULL, LANE } from "./combine.js";
import { diesel } from "./diesel.js";

const P = Math.PI, RED = 0xb5401c, DEEP = 0x8a2f16, CREAM = 0xe6dabc, YELLOW = 0xdca63a, IRON = 0x8d979a, DARK = 0x33383a, RUST = 0x8a5236, pick = (a) => a[Math.floor(rand() * a.length)], wob = (v) => (rand() - 0.5) * v;
// It looks along +x, z is its right side: that one the camera sees. The middle of the cab, its floor and its roof.
const CAB = { x: 1.2, back: 0.66, front: 1.76, half: 0.72, floor: 1.55, roof: 3.12 };
// The axle of the reel and its size, the wheels: where, how big, how wide, how far to the side.
const REEL = { x: 3.3, y: 0.98, r: 0.62, half: 1.86 }, WHEELS = [{ x: 0.42, r: 0.72, w: 0.44, z: 1.12 }, { x: -1.95, r: 0.42, w: 0.3, z: 0.82 }];
const PIPE = [-1.42, 3.16, 0.5], TAIL = [-3.05, 0.9, 0], LAMPS = [[1.84, 2.98, 0.52], [1.84, 2.98, -0.52]];

// ---------- the machine ----------
function body(b) {
  // The frame, the housing with its covers, and what days of fists have left on it.
  b.box("metal", DARK, -0.4, 0.52, 0, 4.2, 0.22, 1.05);
  b.soft("*plain", RED, -0.8, 0.7, 0, 3.05, 1.26, 1.52, 0.07).box("*plain", DEEP, -0.8, 0.7, 0, 3.0, 0.16, 1.56);
  for (const s of [-1, 1]) {
    b.box("*plain", CREAM, -0.8, 1.74, s * 0.765, 3.02, 0.1, 0.012);
    for (const x of [-2.02, -1.2, -0.38]) b.box("plain", DEEP, x, 0.9, s * 0.764, 0.025, 0.8, 0.014);
    // Belts and pulleys, half of them open.
    b.soft("*plain", YELLOW, -1.62, 0.98, s * 0.81, 0.66, 0.6, 0.12, 0.05);
    b.cyl("*metal", IRON, -0.72, 1.06, s * 0.83, 0.3, 0.08, 14, 0.3, P / 2).cyl("*metal", DARK, -0.72, 1.06, s * 0.845, 0.2, 0.09, 12, 0.2, P / 2).cyl("*metal", IRON, 0.1, 1.42, s * 0.83, 0.17, 0.08, 12, 0.17, P / 2);
    b.bar("plain", 0x1a1a1a, -0.74, 1.39, s * 0.84, 0.1, 1.62, s * 0.84, 0.03, 0.05).bar("plain", 0x1a1a1a, -0.7, 0.8, s * 0.84, 0.14, 1.26, s * 0.84, 0.03, 0.05);
    for (let i = 0; i < 5; i++) b.box("*metal", RUST, -2.12 + i * 0.05, 1.18, s * 0.768, 0.018, 0.34, 0.016);
  }
  for (const [x, y, w, h] of [[-0.2, 0.8, 0.5, 0.62], [0.52, 1.02, 0.36, 0.5], [-1.32, 0.76, 0.42, 0.5]]) b.smear(rand() < 0.5 ? "smear" : "blood", 0x9a3a2c, x, y, 0.79, w, h, 0, 0.8, wob(1));
  // The tank for the grain behind the cab: full, and nobody has come for it.
  b.box("*plain", RED, -0.32, 1.95, 0.93, 1.86, 0.66, 0.06, 0.06).box("*plain", RED, -0.32, 1.95, -0.93, 1.86, 0.66, 0.06, -0.06).box("*plain", RED, -1.23, 1.95, 0, 0.06, 0.66, 1.86).box("*plain", RED, 0.58, 1.95, 0, 0.06, 0.66, 1.86);
  for (const s of [-1, 1]) b.box("*plain", CREAM, -0.32, 2.6, s * 0.955, 1.96, 0.06, 0.1).box("*plain", CREAM, s * 0.94 - 0.32, 2.6, 0, 0.1, 0.06, 1.9);
  b.box("straw", 0xf0c860, -0.32, 1.96, 0, 1.76, 0.46, 1.78).lathe("straw", 0xffd878, [[0.8, 0], [0.62, 0.1], [0.3, 0.2], [0, 0.24]], -0.36, 2.41, 0.05, 14, 0, 0, 0, 1.05, 1);
  // The pipe through which it used to fill the carts lies along its left side.
  b.rod("*plain", YELLOW, 0.3, 2.3, -1.12, -2.9, 2.16, -1.0, 0.13, 10).rod("*plain", YELLOW, 0.3, 2.3, -1.12, 0.3, 2.62, -0.86, 0.13, 10).box("*metal", DARK, -1.3, 2.02, -1.02, 0.07, 0.2, 0.2);
  // The engine sits on top at the rear, its cover is off.
  b.box("*metal", DARK, -1.8, 1.95, 0, 0.98, 0.34, 1.02).box("*metal", 0x5a6264, -1.8, 2.29, 0, 0.74, 0.16, 0.44);
  for (let i = 0; i < 4; i++) b.cyl("*metal", IRON, -2.06 + i * 0.18, 2.44, 0.02, 0.055, 0.09, 8);
  b.cyl("*metal", RUST, -2.1, 2.3, 0.36, 0.15, 0.3, 12, 0.15).rod("*metal", IRON, -2.1, 2.52, 0.3, -1.9, 2.4, 0.08, 0.05, 7);
  for (let i = 0; i < 6; i++) b.box("*metal", IRON, -2.3, 2 + i * 0.05, 0, 0.02, 0.02, 0.9);
  b.rod("*metal", RUST, PIPE[0], 2.2, PIPE[2] - 0.06, PIPE[0], PIPE[1], PIPE[2], 0.062, 9).rod("*metal", 0x5a4a40, PIPE[0], 2.42, PIPE[2] - 0.04, PIPE[0], 2.86, PIPE[2] - 0.01, 0.1, 10).cyl("*metal", RUST, PIPE[0] - 0.06, PIPE[1] + 0.02, PIPE[2], 0.08, 0.015, 9, 0.08, 0, 0, 0.7);
  // The hood where the straw comes out.
  b.box("*plain", RED, -2.62, 1.36, 0, 0.72, 0.06, 1.42, 0, 0, 0.5).box("*plain", DEEP, -2.94, 0.84, 0, 0.05, 0.56, 1.36, 0, 0, -0.16);
  for (const s of [-1, 1]) b.box("*plain", RED, -2.62, 0.76, s * 0.7, 0.66, 0.72, 0.05);
  for (let i = 0; i < 9; i++) b.plant("hay", pick([0xf4dca0, 0xe4c888]), -3 + wob(0.2), wob(1.1), 0.5, 0.34, rand() * 3, 2, 0, 0.5 + wob(0.3));
  // The channel down to the header.
  b.bar("*plain", DEEP, 1.5, 1.2, 0, 2.52, 0.62, 0, 0.96, 0.5);
  b.rod("*metal", IRON, 1.2, 0.8, 0.56, 2.4, 0.4, 0.56, 0.045, 7).rod("*metal", IRON, 1.2, 0.8, -0.56, 2.4, 0.4, -0.56, 0.045, 7);
}
function cabin(b) {
  const { x, back, front, half, floor, roof } = CAB, mid = (back + front) / 2, long = front - back, post = 0.07;
  b.box("*plain", CREAM, mid, floor - 0.12, 0, long + 0.1, 0.12, half * 2 + 0.06).box("*plain", CREAM, mid, floor, -half, long, 0.42, 0.05).box("*plain", CREAM, back, floor, 0, 0.05, 0.62, half * 2).box("*plain", CREAM, front, floor, 0, 0.05, 0.3, half * 2).box("*plain", CREAM, back + 0.2, floor, half, 0.4, 0.42, 0.05);
  // Posts and the frame of the roof: everything else is glass, also above him.
  for (const [px, pz] of [[back, -half], [back, half], [front, -half], [front, half]]) b.box("*plain", CREAM, px, floor, pz, post, roof - floor, post);
  for (const s of [-1, 1]) b.box("*plain", CREAM, mid + 0.04, roof, s * (half + 0.02), long + 0.24, 0.08, 0.1).box("*plain", CREAM, s > 0 ? front + 0.1 : back - 0.02, roof, 0, 0.1, 0.08, half * 2 + 0.1);
  b.box("*plain", CREAM, mid, roof + 0.01, -0.02, 0.05, 0.05, half * 2);
  // The panes. One of them is broken, somebody has hung a sack before it.
  b.glass(mid, floor + 0.42, -half, long, roof - floor - 0.42, 0, 0xbfe4ea, 0.2).glass(mid + 0.2, floor + 0.02, half, long - 0.45, roof - floor, 0, 0xbfe4ea, 0.18).glass(front, floor + 0.3, 0, half * 2, roof - floor - 0.3, P / 2, 0xbfe4ea, 0.2);
  b.pane(0xcfeaf0, 0.16, [[back, roof + 0.05, half], [front + 0.05, roof + 0.05, half], [front + 0.05, roof + 0.05, -half], [back, roof + 0.05, -half]]);
  b.soft("canvas", 0xa88c5c, back + 0.2, floor + 0.44, half + 0.01, 0.36, 0.9, 0.04, 0.02, 0, 0, 0.05);
  // His seat, the wheel, the levers, a blanket, and a tin with what is left to eat.
  b.soft("plain", 0x3a2c24, x - 0.28, floor + 0.28, 0, 0.46, 0.14, 0.5, 0.05).soft("plain", 0x3a2c24, x - 0.5, floor + 0.36, 0, 0.1, 0.56, 0.5, 0.05).box("metal", DARK, x - 0.28, floor, 0, 0.24, 0.3, 0.3);
  b.rod("*metal", DARK, x + 0.42, floor, 0, x + 0.26, floor + 0.66, 0, 0.028, 6).ring("plain", 0x17181a, x + 0.25, floor + 0.68, 0, 0.2, 0.02, 0, 0, 0.35, 14, 5);
  for (const [z, hex] of [[0.3, 0xd83a2a], [0.38, 0xe0b040]]) b.rod("*metal", IRON, x + 0.1, floor, z, x + 0.06, floor + 0.52, z, 0.014, 5).ball("*plain", hex, x + 0.06, floor + 0.55, z, 0.035, 0.035, 0.035, 7, 5);
  b.box("*metal", DARK, front - 0.14, floor + 0.3, 0, 0.16, 0.2, 0.9).cyl("*metal", 0xc8a24a, front - 0.16, floor + 0.5, -0.32, 0.05, 0.1, 9).soft("plaid", 0xffffff, back + 0.2, floor + 0.02, -0.42, 0.3, 0.14, 0.42, 0.05);
  // The lamp that hangs from the frame.
  b.rod("plain", DARK, x + 0.2, roof, -0.42, x + 0.2, 2.9, -0.42, 0.008, 4).cyl("*metal", DARK, x + 0.2, 2.86, -0.42, 0.075, 0.05, 9, 0.05).cyl("!plain", 0xffc25a, x + 0.2, 2.72, -0.42, 0.055, 0.14, 9).cyl("*metal", DARK, x + 0.2, 2.69, -0.42, 0.07, 0.03, 9);
  // The platform before his door and the ladder down.
  b.box("*metal", IRON, 1.5, floor - 0.1, 0.98, 0.62, 0.05, 0.5);
  for (const lx of [1.28, 1.72]) b.rod("*metal", YELLOW, lx, floor - 0.06, 1.2, lx, 0.24, 1.56, 0.024, 6).rod("*metal", YELLOW, lx, floor - 0.08, 1.2, lx, floor + 0.62, 1.2, 0.02, 6);
  b.rod("*metal", YELLOW, 1.72, floor + 0.6, 1.2, 1.72, floor + 0.6, 0.76, 0.02, 6);
  for (let i = 0; i < 4; i++) b.box("*metal", IRON, 1.5, 0.32 + i * 0.3, 1.54 - i * 0.083, 0.44, 0.03, 0.09);
  // Two lamps on the front of the roof, and a siren light nobody has seen for years.
  for (const [lx, ly, lz] of LAMPS) b.soft("*plain", DARK, lx - 0.03, ly - 0.1, lz, 0.12, 0.2, 0.26, 0.04).box("*plain", 0xe8ecdf, lx + 0.035, ly - 0.075, lz, 0.012, 0.15, 0.2);
  b.cyl("*plain", 0xd8761c, back + 0.05, roof + 0.08, 0.6, 0.07, 0.13, 10, 0.05).cyl("*metal", DARK, back + 0.05, roof + 0.06, 0.6, 0.085, 0.03, 10);
}
function header(b) {
  const wide = REEL.half * 2 + 0.24, z1 = wide / 2;
  b.box("*plain", DEEP, 2.54, 0.16, 0, 0.07, 0.86, wide).box("*plain", RED, 2.5, 0.98, 0, 0.16, 0.09, wide + 0.02).box("metal", IRON, 2.92, 0.13, 0, 0.8, 0.05, wide);
  for (const s of [-1, 1]) {
    b.box("*plain", RED, 3.02, 0.12, s * z1, 1.06, 0.56, 0.06).face("*plain", RED, s > 0 ? [[3.5, 0.12, z1 + 0.03], [4.12, 0.1, z1 - 0.02], [3.5, 0.66, z1 + 0.03]] : [[4.12, 0.1, -z1 + 0.02], [3.5, 0.12, -z1 - 0.03], [3.5, 0.66, -z1 - 0.03]]).face("*plain", DEEP, s > 0 ? [[4.12, 0.1, z1 - 0.02], [3.5, 0.12, z1 - 0.03], [3.5, 0.66, z1 - 0.03]] : [[3.5, 0.12, -z1 + 0.03], [4.12, 0.1, -z1 + 0.02], [3.5, 0.66, -z1 + 0.03]]);
    // The arms that carry the reel.
    b.bar("*metal", YELLOW, 2.5, 1.04, s * (z1 - 0.02), REEL.x + 0.12, REEL.y + 0.04, s * (z1 - 0.02), 0.07, 0.08);
  }
  // The screw that brings everything to the middle.
  b.rod("*metal", IRON, 2.84, 0.42, -z1 + 0.04, 2.84, 0.42, z1 - 0.04, 0.13, 10);
  for (let i = 0; i < 16; i++) { const z = -1.72 + i * 0.229; if (Math.abs(z) > 0.24) b.ring("*metal", 0xaab4b6, 2.84, 0.42, z, 0.2, 0.035, P / 2 + (z > 0 ? 0.34 : -0.34), 0, 0, 12, 4); }
  // The knife: teeth all along the front.
  b.box("*metal", DARK, 3.34, 0.1, 0, 0.08, 0.05, wide);
  for (let i = 0; i < 30; i++) b.box("*metal", 0xb4bcbe, 3.44, 0.11, -z1 + 0.1 + (i * (wide - 0.2)) / 29, 0.2, 0.025, 0.045);
}
// Six bats with their tines, around its own axle.
function reel(b) {
  const { r, half } = REEL, bats = 6;
  b.rod("*metal", IRON, 0, 0, -half - 0.02, 0, 0, half + 0.02, 0.045, 8);
  for (const z of [-half + 0.04, 0, half - 0.04]) for (let i = 0; i < bats; i++) { const a = (i / bats) * 2 * P, c = ((i + 1) / bats) * 2 * P; b.bar("*metal", YELLOW, 0, 0, z, Math.cos(a) * r, Math.sin(a) * r, z, 0.045, 0.035).bar("*metal", YELLOW, Math.cos(a) * r, Math.sin(a) * r, z, Math.cos(c) * r, Math.sin(c) * r, z, 0.03, 0.03); }
  for (let i = 0; i < bats; i++) {
    const a = (i / bats) * 2 * P, x = Math.cos(a) * r, y = Math.sin(a) * r;
    b.frame(x, y, 0, 0, 0, a, () => {
      b.box("wood", i % 2 ? 0xf0d8a8 : 0xe0bc84, 0, -0.06, 0, 0.035, 0.12, half * 2);
      for (let k = 0; k < 13; k++) b.box("*metal", IRON, 0.1, -0.05, -half + 0.12 + (k * (half * 2 - 0.24)) / 12, 0.2, 0.018, 0.018);
    });
  }
}
function wheels(b, { r, w, z }) {
  b.rod("*metal", DARK, 0, 0, -z, 0, 0, z, 0.06, 7);
  for (const s of [-1, 1]) {
    b.lathe("plain", 0x1d1e20, [[r * 0.55, -w / 2], [r * 0.92, -w / 2], [r, -w * 0.32], [r, w * 0.32], [r * 0.92, w / 2], [r * 0.55, w / 2]], 0, 0, s * z, 18, P / 2);
    b.lathe("*metal", YELLOW, [[0, -w * 0.36], [r * 0.58, -w * 0.4], [r * 0.58, w * 0.4], [0, w * 0.36]], 0, 0, s * z, 14, P / 2).cyl("*metal", RUST, 0, -0.03, s * (z + w * 0.4), r * 0.17, 0.06, 8, r * 0.17, P / 2);
    for (let i = 0; i < 6; i++) { const a = (i / 6) * 2 * P; b.cyl("*metal", IRON, Math.cos(a) * r * 0.36, Math.sin(a) * r * 0.36 - 0.015, s * (z + w * 0.4), r * 0.05, 0.03, 6, r * 0.05, P / 2); }
    const n = r > 0.5 ? 16 : 0;
    for (let i = 0; i < n; i++) { const a = (i / n) * 2 * P; b.frame(Math.cos(a) * r, Math.sin(a) * r, s * z, 0, 0, a, () => b.box("plain", 0x17181a, 0, -0.035, s * 0.02, 0.07, 0.07, w * 0.96, 0, 0.34 * s)); }
  }
}
// Something that is drawn once and moves as a whole. tall: it may not hide the hero behind it, see HOLES in batch.js.
const piece = (draw, tall = false) => { const b = new Batch(); b.at(0, 0); b.on({ name: "lvl:cab", tall }, () => draw(b)); return b.mesh(); };
// Light, added to what is there, so black is nothing: what its lamps throw onto the ground before it.
let beamMat = null;
function beams(parent) {
  const g = new T.PlaneGeometry(6.4, 4.6, 12, 10).rotateX(-P / 2).translate(7.3, 0.06, 0), p = g.attributes.position, uv = g.attributes.uv, col = [], c = new T.Color();
  for (let i = 0; i < p.count; i++) { const u = uv.getX(i), v = uv.getY(i) * 2 - 1, k = [-0.36, 0.36].reduce((a, o) => a + Math.max(0, 1 - Math.abs((v - o * (0.55 + u * 0.5)) / (0.24 + u * 0.4))) ** 1.4, 0) * Math.min(1, u * 5) * (1 - u) ** 0.8; c.setHex(0xfff0c0).multiplyScalar(k * 0.5); col.push(c.r, c.g, c.b); }
  g.setAttribute("color", new T.Float32BufferAttribute(col, 3));
  beamMat ??= new T.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: T.AdditiveBlending, depthWrite: false, fog: false });
  const m = new T.Mesh(g, beamMat);
  m.renderOrder = 2;
  // Drawn from the beginning, dark: no phone shall have to prepare it in the middle of the scene.
  beamMat.color.setScalar(0);
  parent.add(m);
  return m;
}
// Dice of its own, so that nothing else on the farm moves.
export function combine() {
  const g = new T.Group(), hull = new T.Group();
  apart(5151, () => {
    const turn = piece(reel), axles = WHEELS.map((w) => { const m = piece((b) => wheels(b, w)); m.position.set(w.x, w.r, 0); g.add(m); return m; });
    turn.position.set(REEL.x, REEL.y, 0);
    turn.rotation.z = 0.3;
    // What its lamps and the light on the roof look like when they burn.
    const lit = piece((b) => { for (const [x, y, z] of LAMPS) b.box("!plain", 0xfff2c8, x + 0.05, y - 0.09, z, 0.014, 0.18, 0.24); }), siren = piece((b) => b.cyl("!plain", 0xff8a1c, CAB.back + 0.05, CAB.roof + 0.075, 0.6, 0.08, 0.15, 10, 0.06));
    hull.add(piece((b) => { body(b); cabin(b); }, true), piece(header), turn, lit, siren);
    g.add(hull);
    // seat: whoever sits in it trembles with it.
    Object.assign(g.userData, { hull, seat: hull, reel: turn, axles, lit, siren, beam: beams(g) });
    lit.visible = siren.visible = false;
  });
  return g;
}
// far: how many metres it has come since the last picture, spin: how fast the reel turns, in turns a second, shiver: how hard
// it trembles, light: from 0 to 1, pitch: how far it leans forward.
function drive(g, t, dt, { far = 0, spin = 0, shiver = 0, light = 0, pitch = 0 }) {
  const { hull, reel: r, axles, lit, siren, beam } = g.userData;
  WHEELS.forEach((w, i) => { axles[i].rotation.z -= far / w.r; });
  r.rotation.z -= spin * dt * 2 * P;
  hull.position.y = shiver * (0.5 + 0.5 * Math.sin(t * 61)) * 0.05;
  hull.rotation.set(shiver * Math.sin(t * 38 + 1) * 0.009, 0, shiver * Math.sin(t * 47) * 0.007 - pitch);
  lit.visible = light > 0.04;
  if (beam.visible) beamMat.color.setScalar(light > 0.04 ? light : 0);
  siren.visible = light > 0.5 && (t * 1.6) % 1 < 0.5;
}
// Somebody on his belly in the wheat. up: from 0, he lies, to 1, he stands. phase: how far he has crept.
function creep(f, y, up) {
  const { rig: r, g } = f, s = Math.sin(f.phase), k = 1 - up, [a, b] = r.arms, [l, q] = r.legs;
  if (up < 0.6) {
    a.up.rotation.set(-2.5 - s * 0.5, 0, -0.25); a.low.rotation.set(-0.4 - Math.max(0, s) * 0.5, 0, 0);
    b.up.rotation.set(-2.5 + s * 0.5, 0, 0.25); b.low.rotation.set(-0.4 - Math.max(0, -s) * 0.5, 0, 0);
    l.up.rotation.set(0.1 + s * 0.2, 0, 0.12); q.up.rotation.set(0.1 - s * 0.2, 0, -0.12);
    r.head.rotation.set(-0.9 * k, 0, 0);
    r.torso.rotation.set(-0.2 * k + s * 0.05, 0, 0);
  }
  // Deep in the straw: more than his back is never seen.
  g.position.set(f.x - Math.sin(f.dir) * 0.8 * k, y - 0.12 * k, f.z - Math.cos(f.dir) * 0.8 * k);
  g.rotation.set(1.45 * k, f.dir, 0, "YXZ");
}

// ---------- the field ----------
// Everywhere wheat, but where it stands they have trodden it down, and so has whoever went around it.
const trodden = (x, z) => { const u = (x - LANE.from - 0.4) / 5, v = (z - LANE.z) / 3.7, w = 0.12 * Math.sin(x * 1.9 + z) + 0.1 * Math.sin(z * 2.3 - x * 0.7); return u * u + v * v < 0.86 + w; };
const inField = (x, z) => x > -28.8 && z > -28.7 && z < -14 && x < (z < -20.9 + 0.5 * Math.sin(x * 1.3) ? LANE.wheat : -18.4);
const inWheat = (x, z) => inField(x, z) && !trodden(x, z) && !around(x, z);
// A way leads into it from the yard, and somebody has left his tools there.
const around = (x, z) => Math.hypot(x + 20.4, z + 16.9) < 0.95 || (z > -20 && Math.abs(x + 23.7 + 0.35 * Math.sin(z)) < 0.85);
const HEAD = REEL.x - 0.35, REACH = REEL.half + 0.12, inLane = (x, z) => Math.abs(z - LANE.z) < REACH && x > LANE.from + HEAD - 0.2 && x < LANE.from + LANE.far + HEAD;
// W: the place that is being built, see places.js. crops: how they are drawn there. done: it has been driven through already.
export function field(W, crops, done) {
  const { batch: b } = W, rows = [];
  apart(6161, () => {
    for (let z = -28.6; z < -14; z += 0.52) for (let x = -28.7; x < LANE.wheat; x += 0.5) {
      if (!inWheat(x, z)) continue;
      const at = [x + wob(0.24), z + wob(0.24)];
      if (inLane(...at)) rows.push(at); else crops.wheat(b, ...at);
    }
    // Bent straw where they have trodden it down, and stubble where it is going to drive.
    for (let i = 0; i < 170; i++) { const a = rand() * 6.3, r = Math.sqrt(rand()), x = LANE.from + 0.4 + Math.cos(a) * r * 4.9, z = LANE.z + Math.sin(a) * r * 3.6; if (trodden(x, z)) b.at(x, z).on({ vary: 0.2 }, () => b.card("hay", pick([0xf0d8a0, 0xd8bc80, 0xe8cc90]), 0, 0.02 + rand() * 0.03, 0, 0.36 + rand() * 0.3, 0.5, rand() * 6, { lean: -1.4, up: 0.8, part: [0.2, 0, 0.8, 0.9] })); }
    for (let x = LANE.from + HEAD; x < LANE.wheat; x += 0.36) for (let z = LANE.z - REACH + 0.15; z < LANE.z + REACH; z += 0.34) if (rand() < 0.86) b.at(x + wob(0.1), z + wob(0.08)).on({ vary: 0.2 }, () => { for (const t of [0, P / 2]) b.card("wheat", 0xe8d4a0, 0, 0, 0, 0.4, 0.15, t + rand(), { up: 0.7, part: [0.1, 0, 0.6, 0.24] }); });
  });
  W.lane = lane(W, crops, rows.sort((p, q) => p[0] - q[0]), done);
}
// What it mows: one piece whose first plants are gone when it has passed them, and the straw it leaves behind, which grows.
function lane(W, crops, rows, done) {
  const cuts = [], heap = [], draw = (list, fn, ends) => { const b = new Batch(); b.at(0, 0); b.on({ name: "lane" }, () => { for (const q of list) { fn(b, q); ends.push([q[0], [...b.squares.values()].reduce((n, s) => n + (s.cut?.i || 0), 0)]); } }); const g = b.mesh(); W.root.add(g); return g.children[0]; };
  const [corn, straw] = apart(7272, () => {
    const swath = [];
    for (let x = LANE.from + TAIL[0] - 0.2; x < LANE.from + LANE.far + TAIL[0] - 0.3; x += 0.17) for (let i = 0; i < 2; i++) swath.push([x + wob(0.1), LANE.z + wob(1.1)]);
    return [draw(rows, (b, [x, z]) => crops.wheat(b, x, z), cuts), draw(swath.sort((p, q) => p[0] - q[0]), (b, [x, z]) => b.at(x, z).on({ vary: 0.2 }, () => b.plant("hay", pick([0xf8e2ac, 0xe8cc90, 0xfff0c0]), 0, 0, 0.66, 0.3 + rand() * 0.12, rand() * 3, 2, 0.1)), heap)];
  });
  const upTo = (list, x) => { let n = 0; for (const [q, i] of list) { if (q > x) break; n = i; } return n; };
  // at: how far it has come.
  const show = (at) => {
    if (corn) { const from = upTo(cuts, LANE.from + at + HEAD), all = cuts.at(-1)[1]; corn.geometry.setDrawRange(at ? from : 0, at ? all - from : all); corn.visible = !at || from < all; }
    if (straw) { straw.geometry.setDrawRange(0, at ? upTo(heap, LANE.from + at + TAIL[0]) : 0); straw.visible = at > 0; }
  };
  show(done ? LANE.far : 0);
  return { show, corn, straw };
}
// The round bale in its way, and what is left of it.
export function bale(W, done) {
  const whole = done ? null : W.own((b) => b.on({ name: "bale" }, () => W.draw("roundbale", b)), LANE.bale, 0, LANE.z + 0.15, 1.25);
  const rest = apart(8383, () => W.own((b) => b.on({ name: "bale" }, () => { for (let i = 0; i < 30; i++) { const a = rand() * 6.3, r = Math.sqrt(rand()) * 2.1; b.plant("hay", pick([0xf4dca0, 0xe4c888, 0xffecb8]), Math.cos(a) * r, Math.sin(a) * r * 0.85, 0.72, 0.32, rand() * 3, 2, 0); } }), LANE.bale + 0.5, 0, LANE.z));
  rest.visible = done;
  W.lane.burst = () => { if (whole) whole.visible = false; rest.visible = true; };
}

// ---------- what flies about ----------
// Straw and chaff, one draw call, and clouds of smoke, steam and dust, one more. Both are there from the beginning, with
// nothing in them, so that no phone has to prepare them in the middle of the scene.
const m4 = new T.Matrix4(), q4 = new T.Quaternion(), e3 = new T.Euler(), v3 = new T.Vector3(), s3 = new T.Vector3(), tint = new T.Color();
function createChaff(root, n = 190) {
  const m = new T.InstancedMesh(new T.BoxGeometry(0.17, 0.014, 0.03), new T.MeshStandardMaterial({ roughness: 1 }), n), list = [];
  m.frustumCulled = false;
  m.setColorAt(0, tint.setHex(0xe8c878));
  m.setMatrixAt(0, m4.makeScale(0, 0, 0));
  m.count = 1;
  root.add(m);
  return {
    // way: where it is thrown, wide: how far around that.
    throw(x, y, z, k, way = [0, 0, 0], wide = 1, hex = null) { for (let i = 0; i < k; i++) { if (list.length >= n) list.shift(); const a = Math.random() * 6.3, v = Math.random() * wide; list.push({ x: x + Math.cos(a) * 0.2, y, z: z + Math.sin(a) * 0.2, vx: way[0] + Math.cos(a) * v, vy: way[1] + Math.random() * wide, vz: way[2] + Math.sin(a) * v, a, w: 3 + Math.random() * 9, t: 1.2 + Math.random() * 1.5, s: 0.6 + Math.random() * 0.9, c: hex || [0xf0d088, 0xd8b060, 0xffe8b0, 0xc89a4c][i % 4] }); } },
    move(dt) {
      if (!list.length && m.count === 1) return;
      for (let i = list.length - 1; i >= 0; i--) { const b = list[i]; if ((b.t -= dt) < 0) { list.splice(i, 1); continue; } const k = Math.exp(-dt * 1.9); b.vx *= k; b.vz *= k; b.vy = Math.max(-1.5, b.vy - dt * 5.2); b.x += b.vx * dt; b.z += b.vz * dt; b.y += b.vy * dt; if (b.y < 0.03) { b.y = 0.03; b.vx = b.vz = b.w = 0; } b.a += b.w * dt; }
      m.count = Math.max(1, list.length);
      list.forEach((b, i) => { m.setMatrixAt(i, m4.compose(v3.set(b.x, b.y, b.z), q4.setFromEuler(e3.set(b.a, b.a * 0.7, b.a * 0.4)), s3.setScalar(b.s * Math.min(1, b.t * 3)))); m.setColorAt(i, tint.setHex(b.c)); });
      if (!list.length) m.setMatrixAt(0, m4.makeScale(0, 0, 0));
      m.instanceMatrix.needsUpdate = m.instanceColor.needsUpdate = true;
    },
    clear() { m.removeFromParent(); m.geometry.dispose(); m.material.dispose(); m.dispose(); },
  };
}
function createFumes(root, n = 54) {
  const g = new T.InstancedBufferGeometry(), at = new T.InstancedBufferAttribute(new Float32Array(n * 4), 4), col = new T.InstancedBufferAttribute(new Float32Array(n * 4), 4), list = Array.from({ length: n }, () => ({ t: 1, long: 1 }));
  g.setAttribute("position", new T.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
  g.setIndex([0, 1, 2, 0, 2, 3]);
  for (const a of [at, col]) a.setUsage(T.DynamicDrawUsage);
  g.setAttribute("at", at);
  g.setAttribute("tone", col);
  g.instanceCount = n;
  const mat = new T.ShaderMaterial({
    transparent: true, depthWrite: false,
    // at.w: how big it is in hundredths, and behind the point which one of them.
    vertexShader: `attribute vec4 at, tone; varying vec2 vAt; varying vec4 vTone; varying float vSeed;
      void main() { vAt = position.xy; vTone = tone; vSeed = fract(at.w); float size = floor(at.w) / 100.; vec4 v = viewMatrix * vec4(at.xyz, 1.); v.xy += position.xy * size; gl_Position = projectionMatrix * v; }`,
    fragmentShader: `varying vec2 vAt; varying vec4 vTone; varying float vSeed;
      float dots(vec2 p) { p = fract(p * vec2(.1031, .1127)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.y * 17.); }
      float soft(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(dots(i), dots(i + vec2(1, 0)), f.x), mix(dots(i + vec2(0, 1)), dots(i + 1.), f.x), f.y); }
      void main() {
        float n = soft(vAt * 1.7 + vSeed * 40.) * .6 + soft(vAt * 4.3 - vSeed * 23.) * .4, d = length(vAt) + (.5 - n) * 1.15, a = smoothstep(.95, .2, d) * vTone.a, lit = clamp(.42 + vAt.y * .4 - vAt.x * .26 + (n - .5) * 1.1, 0., 1.);
        if (a < .01) discard;
        // The sun stands at the upper left: there even black smoke is brown.
        gl_FragColor = vec4(vTone.rgb * (.6 + .7 * lit) + vec3(.1, .078, .055) * lit * lit, a);
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new T.Mesh(g, mat);
  mesh.frustumCulled = false;
  mesh.renderOrder = 6;
  root.add(mesh);
  let next = 0, busy = 1;
  return {
    // wide: how big it gets, long: how many seconds it lives, way: where it drifts, thick: how dark it is.
    add(x, y, z, hex, { wide = 1, long = 1.6, way = [0, 1, 0], thick = 0.7, from = 0.25 } = {}) { tint.setHex(hex); Object.assign(list[next++ % n], { x, y, z, r: tint.r, g: tint.g, b: tint.b, wide, long, way, thick, from, t: 0, seed: Math.random() }); busy = 1; },
    move(dt) {
      if (!busy) return;
      busy = 0;
      list.forEach((p, i) => {
        const u = (p.t += dt / p.long);
        if (u >= 1) { at.setXYZW(i, 0, -50, 0, 0); col.setW(i, 0); return; }
        busy = 1;
        const k = Math.exp(-dt * 0.9);
        p.x += p.way[0] * dt; p.y += p.way[1] * dt; p.z += p.way[2] * dt;
        p.way = [p.way[0] * k + dt * 0.25, p.way[1] * k, p.way[2] * k];
        const size = p.wide * (p.from + (1 - p.from) * Math.sqrt(u));
        at.setXYZW(i, p.x, p.y, p.z, Math.max(1, Math.floor(size * 100)) + p.seed * 0.99);
        col.setXYZW(i, p.r, p.g, p.b, p.thick * Math.min(1, u * 9) * (1 - u) ** 1.3);
      });
      at.needsUpdate = col.needsUpdate = true;
    },
    clear() { mesh.removeFromParent(); g.dispose(); mat.dispose(); },
  };
}

// ---------- what den.js has to know of it ----------
const { floor, half } = CAB, DOWN = 1.62, STEP = [1.9, 2.5];
export const COMBINE = {
  sign: "once:cab", chase: 16,
  sill: [1.5, 1.95], high: 3.9, mouth: [CAB.x + 2.4, 4.5, -2.3],
  dust: [0xc8b898, 0x8a5236, 0xe8d4a0], eaves: 1.9, blow: "tin", call: "horn",
  // Out of the door, over the platform, down the ladder.
  inside: [CAB.x + 0.1, 0.3], way: [[1.5, 0.95], [1.5, DOWN], STEP], late: 0.5, pace: 1.25, swing: 0.4,
  tread: (z) => (z < 1.15 ? floor : Math.max(0, floor * (1 - (z - 1.15) / (DOWN - 1.15)))), bend: (z) => 0.5 * Math.exp(-(((z - half) / 0.2) ** 2)),
  // He sits at the wheel. mood: what he does there: he pulls at the horn, he works at the starter, he drives.
  guest: { at: [CAB.x - 0.3, 0, floor - 0.6], act(r, { idle, look, knock, mood = "horn", near }) {
    r.g.rotation.y = P / 2;
    for (const [i, l] of r.legs.entries()) { l.up.rotation.set(-1.45, 0, i ? 0.12 : -0.12); l.low.rotation.x = 1.35; }
    const [a, b] = r.arms, k = Math.sin(idle * 13), turn = Math.max(-1.1, Math.min(1.1, look - P / 2));
    r.torso.rotation.set(0.12, 0, 0);
    r.head.rotation.set(0.05, turn, 0);
    a.up.rotation.set(-1.05, 0, -0.12); a.low.rotation.x = -0.6;
    if (mood === "work") { r.torso.rotation.set(0.42 + k * 0.05, 0.12, 0); r.head.rotation.set(0.35, turn * 0.25, 0); b.up.rotation.set(-0.95 + k * 0.12, 0, -0.2); b.low.rotation.x = -0.5 - k * 0.2; }
    else if (mood === "drive") { r.torso.rotation.set(0.02 + Math.abs(k) * 0.04, Math.sin(idle * 2.3) * 0.1, 0); b.up.rotation.set(-1.05, 0, 0.12); b.low.rotation.x = -0.6; }
    else if (mood === "rest") { r.torso.rotation.set(0.5, 0, 0); r.head.rotation.set(0.3, 0, 0); b.up.rotation.set(-0.8, 0, 0.1); b.low.rotation.x = -0.4; }
    // Three pulls at the horn, and between them he waves with the other hand.
    else { const h = knock < 1 ? Math.sin(Math.min(1, knock * 1.5) * P) : 0; b.up.rotation.set(-1.2 - h * 0.35, 0, 0.1); b.low.rotation.x = -0.5; if (near) a.up.rotation.set(-2.6 + Math.sin(idle * 7) * 0.25, 0, -0.3); }
  } },
  set(g, _, open) { g.userData.beam.visible = !open; g.userData.lit.visible = false; if (open) g.userData.reel.rotation.z = 1.1; },
  move: () => false,
  drive, creep, engine: diesel, wheat: inWheat, stir: U.stir.value, pipe: PIPE, tail: TAIL, chaff: createChaff, fumes: createFumes,
  // What it mows, see lane().
  lane: (world) => world.place?.W.lane,
};
// What stands in the way of others, in the measures of the farm: at is the middle of the machine.
export const boxes = (x, z) => HULL.map(([dx, dz, hw, hd, tall]) => ({ x: x + dx, z: z + dz, hw, hd, tall }));

// An arrow of wood with a small picture burnt into it. It points along its own x and leans back: he looks at it from above.
// burn: what is on it.
function pointer(burn) {
  const k = new Kit(), arrow = new T.Shape([[0, 0.12], [0.62, 0.12], [0.62, 0], [1, 0.5], [0.62, 1], [0.62, 0.88], [0, 0.88], [0.07, 0.5]].map((p) => new T.Vector2(...p))), flat = (d) => new T.ExtrudeGeometry(arrow, { depth: d, bevelEnabled: false }), lean = -0.95, y = 1.28;
  k.add("wood", box, 0xab8a62, [0, 0.64, -0.03], [0.15, 1.3, 0.15]).add("wood", box, 0xab8a62, [0, 1.16, -0.02], [0.13, 0.5, 0.1], [lean, 0, 0]).add("rock", ball, 0x9a969c, [0.02, 0.04, 0.02], [0.44, 0.2, 0.42]);
  // Everything on the board: right and up along it, and how far it stands out.
  const at = (x, u, out) => [x, y + u * Math.cos(lean) - out * Math.sin(lean), 0.04 + u * Math.sin(lean) + out * Math.cos(lean)], on = (kind, geo, hex, x, u, out, size, roll = 0) => k.add(kind, geo, hex, at(x, u, out), size, [lean, 0, roll]);
  k.add("wood", flat(1), 0x8f6a42, at(-0.68, -0.4, -0.02), [1.62, 0.8, 0.07], [lean, 0, 0]).add("wood", flat(1), 0xffe0a4, at(-0.6, -0.33, 0.052), [1.46, 0.66, 0.02], [lean, 0, 0]);
  burn(on, 0x35231a);
  return k.mesh();
}
// The post at the gate: an ear of wheat and a gear wheel are burnt into it.
export const signpost = () => pointer((on, dark) => {
  on("plain", box, dark, -0.34, -0.02, 0.075, [0.03, 0.36, 0.012], -0.25);
  for (let i = 0; i < 4; i++) for (const s of [-1, 1]) on("plain", box, dark, -0.39 + i * 0.022 + s * 0.05, 0.02 + i * 0.055, 0.076, [0.09, 0.035, 0.012], s * 0.7 - 0.25);
  for (let i = 0; i < 4; i++) on("plain", box, dark, 0.0, -0.02, 0.075, [0.3, 0.06, 0.012], (i * P) / 4);
  on("plain", box, 0xffe0a4, 0.0, -0.02, 0.08, [0.09, 0.09, 0.012], 0.4);
});
