// What belongs to the scene at the shop in the town and moves: the heap behind the back door, the light of her lamp in the
// windows to the street, and the blue and red light of the police car. The house itself is drawn in town.js, what goes on
// there is told by patrol.js.
import * as T from "three";
import { Batch } from "./batch.js";
import { apart } from "./dice.js";
import { BARE, CAR, DOOR, HATCH, HEAVES } from "./lure.js";

const P = Math.PI, tone = new T.Color(), ease = (u) => { const v = Math.max(0, Math.min(1, u)); return v * v * (3 - 2 * v); };
// Seen from the middle of the back door the office lies towards the street, +z, and the yard behind it.
const FLOOR = 0.1;

// ---------- the heap behind the back door ----------
// Everything she could move has gone there. Each piece: how it looks, where it lies and how it is turned, where it ends up,
// and during which part of the work it moves.
const crate = (b, w = 0.62, hex = 0xc8a478) => { b.box("plank", hex, 0, 0, 0, w, w * 0.86, w); for (const y of [0, w * 0.74]) b.box("wood", 0xa8845c, 0, y, 0, w + 0.05, w * 0.12, w + 0.05); };
const HEAP = [
  { // The freezer out of the hall, on its short side against the door.
    draw(b) { b.soft("*plain", 0xe6ebea, 0, 0, 0, 1.42, 0.86, 0.72, 0.05).box("*plain", 0xb9c6ca, 0, 0.86, 0, 1.36, 0.035, 0.66).box("*metal", 0x8a969a, 0, 0.05, 0.366, 1.3, 0.14, 0.01).box("*plain", 0x2f6ea0, 0, 0.46, 0.364, 1.42, 0.13, 0.012); for (const x of [-0.36, 0.36]) b.glass(x, 0.87, -0.3, 0.6, 0.02, 0, 0xcfe8ee, 0.5); },
    from: [0.06, 0.6, 0.05], to: [1.02, 1.3, -1.32], at: [0.25, 1],
  },
  { // A shelf that has been pushed over: it lies across behind it.
    draw(b) { b.frame(0, 0.2, 0, -1.42, 0, 0, () => { b.box("*metal", 0xd8dad4, 0, -0.75, 0, 1.7, 1.5, 0.05); for (let i = 0; i < 4; i++) b.box("*metal", i % 2 ? 0xe4e4de : 0xc8a040, 0, -0.7 + i * 0.4, 0.2, 1.7, 0.03, 0.4); for (const s of [-1, 1]) b.box("*metal", 0xb8443a, s * 0.85, -0.76, 0.1, 0.05, 1.54, 0.34); }); },
    from: [-0.1, 1.62, 0.12], to: [-1.35, 1.95, 1.28], at: [0, 0.55],
  },
  { draw: (b) => crate(b), from: [0.68, 1.5, 0.3], to: [1.32, 2.42, 0.9], at: [0.1, 0.6] },
  { draw: (b) => crate(b, 0.5, 0xb8966c), from: [-0.62, 1.12, -0.2], to: [-1.5, 1.35, 0.5], at: [0.3, 0.8] },
  { draw(b) { for (const [x, z, a] of [[0, 0, 0.2], [0.16, 0.34, 1.1]]) b.at(x, z, a).soft("canvas", 0xc8b080, 0, 0, 0, 0.62, 0.24, 0.4, 0.1).soft("canvas", 0xb8a070, 0.04, 0.2, 0.02, 0.56, 0.22, 0.36, 0.1); }, from: [0.2, 2.2, 0], to: [0.95, 2.75, 0.8], at: [0, 0.35] },
];
function lay(g, share) {
  const v = g.userData;
  v.share = share;
  v.heap.forEach((m, i) => {
    const { from, to, at: [a, z] } = HEAP[i], k = ease((share - a) / (z - a));
    m.position.set(from[0] + (to[0] - from[0]) * k, FLOOR, from[1] + (to[1] - from[1]) * k);
    m.rotation.y = from[2] + (to[2] - from[2]) * k;
  });
}

// ---------- light ----------
// Added to what is there, so black is nothing. lay: planes, each with its size, how it lies, where, its colour, how strong it
// is, and how that falls off, from -1 to 1 across and from 0 to 1 down.
function light(planes) {
  const geo = new T.BufferGeometry(), pos = [], col = [], idx = [];
  for (const { w, h, lie = 0, turn = 0, at: [x, y, z], hex, k, fall } of planes) {
    const g = new T.PlaneGeometry(w, h, 10, 10).rotateX(lie ? -P / 2 : 0).rotateY(turn).translate(x, y, z), p = g.attributes.position, uv = g.attributes.uv, first = pos.length / 3;
    for (let i = 0; i < p.count; i++) { pos.push(p.getX(i), p.getY(i), p.getZ(i)); tone.setHex(hex).multiplyScalar(k * Math.max(0, fall(uv.getX(i) * 2 - 1, 1 - uv.getY(i)))); col.push(tone.r, tone.g, tone.b); }
    for (const i of g.index.array) idx.push(first + i);
    g.dispose();
  }
  geo.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
  geo.setAttribute("color", new T.Float32BufferAttribute(col, 3));
  geo.setIndex(idx);
  const m = new T.Mesh(geo, new T.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: T.AdditiveBlending, depthWrite: false, fog: false, toneMapped: false }));
  m.renderOrder = 1;
  return m;
}
const pool = (u, v) => Math.max(0, 1 - u * u) * Math.max(0, 1 - v) ** 1.3 * Math.min(1, v * 9 + 0.3), spot = (u, v) => Math.max(0, 1 - Math.hypot(u, v * 2 - 1)) ** 1.6, pane = (u, v) => 0.55 + 0.45 * Math.max(0, 1 - Math.hypot(u, (v - 0.45) * 1.8));
// Her lamp: behind the window on the left, and what of it falls through the glass door. Then on the pavement before both.
const WARM = 0xffb24a, X = HATCH.x - DOOR.x, Z = HATCH.z - DOOR.z;
const LAMP = [
  { w: 3.7, h: 1.85, at: [X, 1.32, Z - 0.02], hex: 0xffc870, k: 1, fall: pane }, { w: 1.7, h: 1.6, at: [X + 3.75, 1.12, Z - 0.02], hex: WARM, k: 0.5, fall: pane },
  { w: 5.6, h: 3.6, lie: 1, at: [X, 0.05, Z + 1.95], hex: WARM, k: 0.85, fall: pool }, { w: 2.6, h: 2.4, lie: 1, at: [X + 3.75, 0.05, Z + 1.35], hex: WARM, k: 0.4, fall: pool },
  { w: 5, h: 3.4, at: [X, 1.5, Z + 0.45], hex: WARM, k: 0.3, fall: spot },
];

// grade 0: shut, 1: open. Dice of its own, so that it moves nothing in the town.
export function shop(grade = 0) {
  const g = new T.Group();
  g.userData.heap = apart(6161, () => HEAP.map(({ draw }) => { const b = new Batch(); b.at(0, 0); draw(b); const m = b.mesh(); g.add(m); return m; }));
  g.userData.lamp = light(LAMP);
  g.userData.lamp.visible = false;
  g.add(g.userData.lamp);
  lay(g, grade > 0 ? 1 : 0);
  g.userData.to = g.userData.share;
  return g;
}
// How bright her lamp is now.
export function shine(g, k) { const { lamp } = g.userData; lamp.visible = k > 0.01; if (lamp.visible) lamp.material.color.setScalar(k); }
// How far the heap has been moved, from 0 to 1, as it can be seen now.
export const moved = (g) => g.userData.share;

// What den.js has to know of it. It has a way of its own: nobody works here as long as the crowd stands before the shop.
export const SHOP = {
  lure: true, blows: HEAVES, sign: "once:lamp", chase: 0, tool: "bar",
  force: (k) => (k === "crowbar" ? 1 : BARE), loud: 6, chips: [0xe6cfae, 0xb8966c, 0x8a969a], spark: [6, 0.9, 0.06], crack: (k) => (k === "crowbar" ? "pry" : "shove"), split: () => "drag",
  rush: [], sill: [0, -1.02], face: 0, high: 2.5, mouth: [X, 2.2, Z + 0.3],
  dust: [0xb8b2a8, 0x9a948a],
  inside: [0, 1], way: [[0, -0.75], [-1.25, -1.25]], late: 0.55, pace: 1.9, swing: 0.5, tread: (z, high, dt) => (z > -0.1 ? FLOOR : Math.max(0, high - dt * 0.8)),
  set(g, n, open) { const k = open ? 1 : (n / HEAVES) * 0.86; lay(g, k); g.userData.to = k; },
  hit(g, was, n) { g.userData.to = (n / HEAVES) * 0.86; return [0.3, 1.1, -0.12]; },
  open(g) { g.userData.to = 1; },
  move(g, dt) { const v = g.userData; if (Math.abs(v.to - v.share) < 0.002) return false; lay(g, v.share + (v.to - v.share) * Math.min(1, dt * 7)); return true; },
};

// ---------- the police car ----------
// Its lamps on the roof, the glare around them, and the colours that sweep over the street. The camera always looks from the
// same side, so the glare can stand still.
const RED = 0xff2a1a, BLUE = 0x2a62ff, TURN = 0.62;
export function beacon() {
  const g = new T.Group(), parts = [RED, BLUE].map((hex, i) => {
    const s = i ? -1 : 1, x = -0.3, z = s * 0.26, glare = light([
      { w: 3.4, h: 3.4, turn: TURN, at: [x, 1.55, z], hex, k: 1.1, fall: (u, v) => Math.max(0, 1 - Math.hypot(u, v * 2 - 1)) ** 2.4 },
      { w: 15, h: 13, lie: 1, at: [x + s * 1.6, 0.06, z + s * 1.3], hex, k: 0.62, fall: (u, v) => Math.max(0, 1 - Math.hypot(u, v * 2 - 1)) ** 1.5 },
    ]), box = new T.Mesh(new T.BoxGeometry(0.24, 0.17, 0.4), new T.MeshBasicMaterial({ color: hex, fog: false, toneMapped: false }));
    box.position.set(x, 1.545, z);
    g.add(glare, box);
    return { glare, box, hex: new T.Color(hex) };
  });
  g.userData.parts = parts;
  g.position.set(CAR.x, 0, CAR.z);
  return g;
}
// How bright the red and the blue one are after so many seconds: two quick flashes of the one, then of the other.
export function flash(t) {
  const u = (t * 1.55) % 1, blink = (v) => (v < 0 || v > 0.42 ? 0 : v < 0.17 ? 1 - v * 2 : v < 0.22 ? 0.15 : 1 - (v - 0.22) * 2.4);
  return [blink(u), blink(u - 0.5)];
}
export function glow(g, pair, k) {
  g.visible = k > 0;
  if (!g.visible) return;
  g.userData.parts.forEach(({ glare, box, hex }, i) => { const v = pair[i] * k; glare.visible = v > 0.02; glare.material.color.setScalar(v); box.material.color.copy(hex).multiplyScalar(0.35 + v * 1.4); });
}
