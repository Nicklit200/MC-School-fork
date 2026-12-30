// The strong house: how the old one looks once it has been built anew. Only pictures. Where the walls stand, what stops
// somebody and what can be shot through is laid out in world.js, and it is the same in both looks.
import * as T from "three";
import { Kit, ball, box, cone, cyl, torus, floorPiece, houseWall } from "./models.js";
import { apart, rand } from "./dice.js";

const P = Math.PI, H = 1.95, STEP = 0.278, ROWS = 7;
const PINE = [0xffe0b0, 0xffd49c, 0xffe8c4], CUT = 0xf3d3a0, CREAM = 0xf0e6d0, OAK = 0x6b4a30, IRON = 0x39424a, PAINT = 0x2c7f78, ROCK = [0xe2dde0, 0xc9c5cb, 0xf2ecea, 0xb9b5bd], BRICK = 0xffc0a2;
// Open at both ends and with few sides: seven of them in every wall.
const pole = new T.CylinderGeometry(0.5, 0.5, 1, 9, 1, true);

// A place to draw at, turned and put somewhere. What is drawn at one is turned with it.
class Site {
  constructor(kit = new Kit(), x = 0, z = 0, turn = 0, glow = []) { Object.assign(this, { kit, x, z, turn, glow, c: Math.cos(turn), n: Math.sin(turn) }); }
  spot(x, z) { return [this.x + x * this.c + z * this.n, this.z - x * this.n + z * this.c]; }
  at(x, z, turn = 0) { return new Site(this.kit, ...this.spot(x, z), this.turn + turn, this.glow); }
  add(kind, geo, hex, [x, y, z] = [0, 0, 0], size, [a, b, c] = [0, 0, 0], uv) {
    const [px, pz] = this.spot(x, z);
    this.kit.add(kind, geo, hex, [px, y, pz], size, [a, b + this.turn, c], uv);
    return this;
  }
  // Fresh wood is far brighter than what the yard is made of. The grain runs along the board, and no two boards show the
  // same piece of it. across: the longest side is not the first one.
  wood(geo, hex, at, size, turn, light = 2.1) {
    this.add("wood", geo, hex, at, size, turn);
    const { color, uv } = this.kit.parts.atlas.at(-1).attributes, off = rand(), along = geo === box && Math.max(...size) === size[0];
    for (let i = 0; i < color.array.length; i++) color.array[i] *= light;
    for (let i = 0; i < uv.count; i++) { const u = uv.getX(i), v = uv.getY(i), a = along ? v : u, b = along ? u : v; uv.setXY(i, 0.012 + (((a - 0.012) / 0.476) * 0.4 + off * 0.6) * 0.476, b); }
    return this;
  }
  // Warm light: a soft spot, lying on the ground or standing upright.
  shine(hex, [x, y, z], w, h, flat) { const [px, pz] = this.spot(x, z); this.glow.push({ hex, x: px, y, z: pz, w, h, flat, turn: this.turn }); return this; }
}

// ---------- the pieces: two metres of wall along x, the outside is where z has the sign of out ----------
const rowAt = (i) => 0.14 + i * STEP;
function log(q, i, from, to) {
  q.wood(pole, PINE[(i * 2) % 3], [(from + to) / 2, rowAt(i), 0], [0.3, to - from, 0.3], [0, 0, P / 2]);
}
// Where a log ends one sees the rings.
const cut = (q, i, x, side) => q.add("plain", cyl, CUT, [x + side * 0.004, rowAt(i), 0], [0.27, 0.012, 0.27], [0, 0, P / 2]).add("plain", cyl, 0xc89a62, [x + side * 0.01, rowAt(i), 0], [0.12, 0.012, 0.12], [0, 0, P / 2]);
const top = (q, brick, x = 0, w = 2) => (brick ? q.add("plain", box, 0xe6dac4, [x, H + 0.035, 0], [w, 0.09, 0.38]) : q.wood(box, 0xfff0d8, [x, H + 0.03, 0], [w, 0.08, 0.36], undefined, 2.6));
// The stone it stands on, on the outside only. Low enough that nobody bumps into it.
function base(q, out, from = -1, to = 1) {
  for (let x = from, i = 0; x < to - 0.02; i++) {
    const w = Math.min(to - x, to - x < 0.75 ? 9 : 0.36 + rand() * 0.26), h = 0.3 + rand() * 0.07;
    q.add("rock", box, ROCK[Math.floor(rand() * 4)], [x + w / 2, h / 2, out * (0.18 + rand() * 0.02)], [w - 0.025, h, 0.17], [0, (rand() - 0.5) * 0.05, 0]);
    x += w;
  }
}
const skirt = (q, out, x = 0, w = 2) => q.add("plain", box, 0xe2d2b4, [x, 0.14, -out * 0.155], [w, 0.14, 0.04]);
function frame(q, out, box2) {
  const lo = 0.83, hi = 1.67;
  for (const x of [-0.6, 0.6]) q.add("plain", box, CREAM, [x, (lo + hi) / 2, 0], [0.12, hi - lo + 0.14, 0.4]);
  q.add("plain", box, CREAM, [0, hi + 0.03, 0], [1.4, 0.12, 0.42]).add("plain", box, CREAM, [0, lo - 0.03, out * 0.03], [1.46, 0.08, 0.5]);
  // One bar in the middle and one across: there is room enough to shoot.
  q.add("plain", box, CREAM, [0, (lo + hi) / 2, 0], [0.045, hi - lo, 0.06]).add("plain", box, CREAM, [0, 1.36, 0], [1.1, 0.045, 0.06]);
  for (const x of [-0.83, 0.83]) q.add("plain", box, PAINT, [x, (lo + hi) / 2, out * 0.2], [0.33, 0.9, 0.05]).add("plain", box, 0x3f9d94, [x, 1.46, out * 0.232], [0.22, 0.34, 0.02]).add("plain", box, 0x3f9d94, [x, 1.04, out * 0.232], [0.22, 0.34, 0.02]);
  q.shine(0xffb45a, [0, 1.24, 0], 1.3, 0.95).shine(0xff9a3c, [0, 0.12, out * 1.05], 2.4, 1.9, true);
  if (box2) flowers(q, out);
}
function flowers(q, out) {
  const z = out * 0.31;
  q.wood(box, 0xd8a878, [0, 0.68, z], [1.24, 0.2, 0.2], undefined, 1.7).add("plain", box, 0x3a2c20, [0, 0.785, z], [1.18, 0.01, 0.15]);
  for (let i = 0; i < 13; i++) { const x = -0.55 + i * 0.092, h = 0.85 + (i % 3) * 0.045; q.add("plain", cone, [0x5f8f45, 0x4c7a3a][i % 2], [x, 0.84, z + (rand() - 0.5) * 0.08], [0.13, 0.16, 0.13]).add("plain", ball, [0xd8342c, 0xf6e6d8, 0xf0b02c, 0xe0568a][i % 4], [x + (rand() - 0.5) * 0.04, h + 0.03, z + (rand() - 0.5) * 0.12], [0.11, 0.09, 0.11]); }
}
// Firewood under the wall, every round end towards him.
function firewood(q, out, from, to) {
  const n = Math.floor((to - from) / 0.17);
  for (let r = 0; r < 4; r++) for (let i = 0; i < n - (r % 2) - (r > 2 ? 2 : 0); i++) {
    const x = from + 0.085 + (i + (r % 2) / 2) * 0.17, y = 0.42 + r * 0.147, z = out * (0.27 + rand() * 0.02);
    q.add("bark", pole, [0xffc79a, 0xd8a078][(i + r) % 2], [x, y, z - out * 0.08], [0.165, 0.22, 0.165], [P / 2, 0, 0]).add("plain", cyl, [CUT, 0xe8c48e, 0xf8dfb4][(i * 2 + r) % 3], [x, y, z + out * 0.035], [0.145, 0.012, 0.145], [P / 2, 0, 0]);
  }
  for (const x of [from - 0.02, to + 0.02]) q.wood(box, 0xd8a878, [x, 0.62, out * 0.25], [0.06, 0.62, 0.2], undefined, 1.6);
  q.wood(box, 0xd8a878, [(from + to) / 2, 0.33, out * 0.25], [to - from + 0.1, 0.05, 0.22], undefined, 1.6);
}
function lantern(q, x, out) {
  q.add("shiny", box, IRON, [x, 1.72, out * 0.26], [0.035, 0.035, 0.24]).add("shiny", box, IRON, [x, 1.62, out * 0.17], [0.05, 0.26, 0.03]);
  const z = out * 0.36;
  q.add("shiny", cone, IRON, [x, 1.68, z], [0.25, 0.11, 0.25]).add("shiny", box, IRON, [x, 1.36, z], [0.19, 0.03, 0.19]).add("glow", box, 0xffd98a, [x, 1.5, z], [0.12, 0.23, 0.12]);
  for (const i of [-1, 1]) for (const j of [-1, 1]) q.add("shiny", box, IRON, [x + i * 0.075, 1.5, z + j * 0.075], [0.022, 0.26, 0.022]);
  q.shine(0xffa64a, [x, 1.5, z], 1.5, 1.5).shine(0xff9a3c, [x - 0.3, 0.12, z + out * 0.7], 3, 2.6, true);
}
// Oak with iron bands. It stands open, where the old one stood.
function leaf(q) {
  const d = q.at(-0.56, 0.16, -1.92);
  for (let i = 0; i < 5; i++) d.wood(box, [OAK, 0x7a5638, 0x64452c][i % 3], [0.12 + i * 0.232, 0.97, 0], [0.224, 1.82, 0.09], undefined, 1.5);
  for (const y of [0.38, 1, 1.6]) { d.add("shiny", box, IRON, [0.56, y, 0], [1.14, 0.1, 0.13]); for (let i = 0; i < 4; i++) for (const s of [-1, 1]) d.add("shiny", ball, 0x8d9aa2, [0.14 + i * 0.28, y, s * 0.066], [0.055, 0.055, 0.03]); }
  for (const s of [-1, 1]) d.add("shiny", torus, 0xd8b45a, [1, 1.17, s * 0.09], [0.14, 0.14, 0.14]);
}
export function wall(q, type, brick, out, extra) {
  const slab = (x, y, w, h) => q.add("brick", box, BRICK, [x, y, 0], [w, h, 0.26], [0, 0, 0], [w / 1.4, h / 1.4]);
  const side = out && type !== "broken";
  if (side) base(q, out, ...(type === "door" ? [-1, -0.66] : [])), type === "door" && base(q, out, 0.66, 1);
  if (type === "wood") {
    if (brick) slab(0, H / 2, 2, H); else for (let i = 0; i < ROWS; i++) log(q, i, -1, 1);
    top(q, brick);
    skirt(q, out || 1);
    if (extra === "wood") firewood(q, out, -0.75, 0.85);
  }
  if (type === "window") {
    if (brick) { slab(0, 0.4, 2, 0.8); slab(0, 1.81, 2, 0.28); slab(-0.8, 1.24, 0.4, 0.88); slab(0.8, 1.24, 0.4, 0.88); }
    else for (let i = 0; i < ROWS; i++) if (i < 3 || i > 5) log(q, i, -1, 1); else { log(q, i, -1, -0.6); log(q, i, 0.6, 1); }
    top(q, brick);
    skirt(q, out || 1);
    frame(q, out || 1, extra === "flowers");
  }
  if (type === "door") {
    for (let i = 0; i < ROWS; i++) { log(q, i, -1, -0.68); log(q, i, 0.68, 1); }
    for (const x of [-0.68, 0.68]) q.add("plain", box, CREAM, [x, H / 2, 0], [0.16, H, 0.42]);
    q.add("plain", box, CREAM, [0, H - 0.07, 0], [1.24, 0.13, 0.3]);
    top(q, brick);
    leaf(q);
    lantern(q, 0.86, out);
    // Two flat steps of stone.
    for (const [z, w, d, h] of [[0.55, 1.7, 0.7, 0.06], [1.15, 1.2, 0.5, 0.035]]) for (let i = 0; i < 3; i++) q.add("rock", box, ROCK[(i + (z > 1 ? 1 : 0)) % 4], [((i - 1) * w) / 3, h / 2, out * z], [w / 3 - 0.02, h, d], [0, (rand() - 0.5) * 0.04, 0]);
  }
  if (type === "broken") {
    // Not finished yet: the logs are laid step by step, and beside them is the way in.
    if (out) base(q, out, -1, 0);
    if (brick) for (const [x, w, h] of [[-0.78, 0.44, 1.7], [-0.4, 0.32, 1.15], [-0.14, 0.2, 0.6]]) slab(x, h / 2, w, h);
    else for (let i = 0; i < ROWS; i++) { const x = -0.04 - i * 0.115 - (i % 2) * 0.05; log(q, i, -1, x); cut(q, i, x, 1); }
    q.wood(box, 0xffe2b4, [0.48, 0.05, 0], [1.02, 0.08, 0.28]);
    top(q, brick, brick ? -0.8 : -0.91, brick ? 0.4 : 0.2);
  }
}
// The ends of the logs cross at the corners of the room, one from here, one from there.
function corner(q, sx, sz) {
  for (let i = 0; i < ROWS; i++) {
    const a = i % 2, end = a ? q.at(0, 0, sz > 0 ? -P / 2 : P / 2) : q.at(0, 0, sx > 0 ? 0 : P);
    log(end, i, -0.14, 0.3);
    cut(end, i, 0.3, 1);
  }
  q.wood(box, 0xfff0d8, [sx * 0.06, H + 0.055, sz * 0.06], [0.5, 0.1, 0.5], undefined, 2.6);
}
// Corner stones of the workshop, long and short in turn.
function quoin(q, sx, sz) {
  for (let i = 0; i < 6; i++) { const a = i % 2; q.add("rock", box, ROCK[(i * 2) % 4], [-sx * (a ? 0.1 : 0) + sx * 0.02, 0.17 + i * 0.32, -sz * (a ? 0 : 0.1) + sz * 0.02], [a ? 0.52 : 0.34, 0.3, a ? 0.34 : 0.52]); }
  q.add("plain", box, 0xe6dac4, [0, H + 0.05, 0], [0.46, 0.12, 0.46]);
}

// ---------- the floors ----------
function boards(q, w, d) {
  const n = Math.round(d / 0.31), edge = 0.2;
  for (let i = 0; i < n; i++) for (let x = -w / 2 + edge - (i % 3) * 0.9; x < w / 2 - edge; x += 2.7) {
    const a = Math.max(-w / 2 + edge, x), b = Math.min(w / 2 - edge, x + 2.7), z = -d / 2 + edge + ((i + 0.5) * (d - 2 * edge)) / n;
    if (b - a > 0.05) q.wood(box, [0xffdcae, 0xf4cc98, 0xffe6c2, 0xeec48c][Math.floor(rand() * 4)], [(a + b) / 2, 0.03, z], [b - a - 0.012, 0.08, (d - 2 * edge) / n - 0.012], undefined, 1.75);
  }
  for (const s of [-1, 1]) q.wood(box, 0xb98052, [0, 0.032, (s * (d - edge)) / 2], [w, 0.08, edge - 0.02], undefined, 1.3).wood(box, 0xb98052, [(s * (w - edge)) / 2, 0.032, 0], [edge - 0.02, 0.08, d - 2 * edge], undefined, 1.3);
}
function slabs(q, w, d) {
  for (let i = 0; i < w; i++) for (let j = 0; j < d; j++) q.add("tile", box, (i + j) % 2 ? 0xf2e2d4 : 0xc7b0a6, [i - w / 2 + 0.5, 0.02, j - d / 2 + 0.5], [0.99, 0.1, 0.99], [0, 0, 0], 0.5);
  // An edge of stone where the yard begins.
  for (let x = -w / 2, i = 0; x < w / 2 - 0.05; i++) { const l = Math.min(w / 2 - x, 0.5 + rand() * 0.3); q.add("rock", box, ROCK[i % 4], [x + l / 2, 0.035, d / 2 + 0.07], [l - 0.02, 0.1, 0.24]); x += l; }
}

// ---------- the light ----------
let warm = null;
// One picture for all the light: a soft round spot. The view never turns, so what stands upright looks at it for good.
function lit(glow) {
  if (!warm) {
    const c = document.createElement("canvas"), x = c.getContext("2d");
    c.width = c.height = 64;
    const g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
    for (const [p, v] of [[0, "#ffffffd8"], [0.3, "#ffffff90"], [0.65, "#ffffff2c"], [1, "#ffffff00"]]) g.addColorStop(p, v);
    x.fillStyle = g;
    x.fillRect(0, 0, 64, 64);
    warm = new T.MeshBasicMaterial({ map: new T.CanvasTexture(c), vertexColors: true, transparent: true, blending: T.AdditiveBlending, depthWrite: false, opacity: 0.55 });
  }
  const pos = [], uv = [], col = [], idx = [], hue = new T.Color();
  for (const { hex, x, y, z, w, h, flat, turn } of glow) {
    const n = pos.length / 3, c = Math.cos(turn), s = Math.sin(turn);
    hue.setHex(hex);
    for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      const u = (a * w) / 2, v = (b * h) / 2;
      pos.push(...(flat ? [x + u * c - v * s, y, z - u * s - v * c] : [x + u * c, y + v, z - u * s]));
      uv.push((a + 1) / 2, (b + 1) / 2);
      col.push(hue.r, hue.g, hue.b);
    }
    idx.push(n, n + 1, n + 2, n, n + 2, n + 3);
  }
  const g = new T.BufferGeometry().setAttribute("position", new T.Float32BufferAttribute(pos, 3)).setAttribute("uv", new T.Float32BufferAttribute(uv, 2)).setAttribute("color", new T.Float32BufferAttribute(col, 3)), m = new T.Mesh(g.setIndex(idx), warm);
  m.renderOrder = 1;
  return m;
}

// ---------- the well becomes a pump ----------
function pump(q) {
  for (let i = 0; i < 8; i++) { const a = (i * P) / 4; q.add("rock", box, ROCK[i % 4], [Math.cos(a) * 0.66, 0.1, Math.sin(a) * 0.66], [0.5, 0.2, 0.36], [0, P / 2 - a, 0]); }
  q.add("rock", cyl, 0xd8d2d4, [0, 0.12, 0], [1.2, 0.2, 1.2]);
  const cast = 0x2f7f86, dark = 0x1f5a60;
  q.add("shiny", cyl, dark, [-0.12, 0.27, -0.1], [0.42, 0.1, 0.42]).add("shiny", cyl, cast, [-0.12, 0.72, -0.1], [0.25, 0.9, 0.25]).add("shiny", cyl, dark, [-0.12, 0.42, -0.1], [0.32, 0.07, 0.32]).add("shiny", cyl, dark, [-0.12, 1.12, -0.1], [0.34, 0.09, 0.34]).add("shiny", cone, cast, [-0.12, 1.26, -0.1], [0.32, 0.22, 0.32]).add("shiny", cyl, 0xc8d0d2, [-0.12, 1.42, -0.1], [0.05, 0.3, 0.05]);
  // The spout, the long handle and the bucket under the spout.
  q.add("shiny", cyl, cast, [0.1, 0.96, 0.06], [0.12, 0.5, 0.12], [P / 2, 0.9, 0]).add("shiny", cyl, cast, [0.27, 0.87, 0.2], [0.12, 0.22, 0.12]);
  q.add("shiny", box, 0xb8432e, [-0.42, 1.36, -0.34], [0.07, 0.07, 0.95], [0.5, 0.9, 0]).add("shiny", ball, 0xb8432e, [-0.76, 1.14, -0.62], [0.13, 0.13, 0.13]);
  q.wood(cyl, 0xffd8a0, [0.33, 0.38, 0.28], [0.4, 0.34, 0.4], undefined, 1.7).add("shiny", cyl, 0x4a5358, [0.33, 0.3, 0.28], [0.42, 0.04, 0.42]).add("shiny", cyl, 0x4a5358, [0.33, 0.48, 0.28], [0.42, 0.04, 0.42]).add("shiny", cyl, 0x7fd0e8, [0.33, 0.545, 0.28], [0.36, 0.02, 0.36]);
}

// ---------- the whole house ----------
// As world.js lays it out: the pictures in the window are drawn without a world. A test keeps the two together.
export const PLAN = [
  [4, -12, 1, "wood"], [6, -12, 1, "window"], [8, -12, 1, "wood"], [10, -12, 1, "wood"], [3, -11, 0, "wood"], [3, -9, 0, "window"], [3, -7, 0, "wood"], [3, -5, 0, "wood"],
  [4, -4, 1, "wood"], [6, -4, 1, "door"], [8, -4, 1, "broken"], [10, -4, 1, "window"], [11, -11, 0, "wood"], [11, -9, 0, "wood"], [11, -5, 0, "window"],
  [12, -8, 1, "wood", 1], [14, -8, 1, "window", 1], [16, -8, 1, "wood", 1], [17, -7, 0, "wood", 1], [17, -5, 0, "wood", 1], [17, -3, 0, "broken", 1],
].map(([x, z, along, type, brick]) => ({ x, z, along: !!along, type, brick: !!brick }));
// Which side of a wall is outside. Between the two rooms there is none.
const outOf = ({ x, z, along }) => (along ? (z > -6 ? 1 : -1) : x < 8 ? -1 : x === 11 && z > -8 ? 0 : 1);
const EXTRA = { "4:-4": "wood", "10:-4": "flowers" };
// Everything that is built one after the other: what, where, and how to draw it.
const parts = () => [
  { x: 7, z: -8, floor: true, draw: (q) => boards(q.at(7, -8), 8, 8) },
  { x: 14, z: -5, floor: true, draw: (q) => slabs(q.at(14, -5), 6, 6) },
  ...PLAN.filter((w) => w.type !== "broken").map((w) => ({ ...w, draw: (q) => wall(q.at(w.x, w.z, w.along ? 0 : P / 2), w.type, w.brick, outOf(w), EXTRA[w.x + ":" + w.z]) })),
  ...[[3, -12, -1, -1], [11, -12, 1, -1], [3, -4, -1, 1], [11, -4, 1, 1]].map(([x, z, sx, sz]) => ({ x, z, draw: (q) => corner(q.at(x, z), sx, sz) })),
  ...[[17, -8, 1, -1], [17, -2, 1, 1]].map(([x, z, sx, sz]) => ({ x, z, draw: (q) => quoin(q.at(x, z), sx, sz) })),
];
// The dice of the yard are not touched: no tree stands elsewhere because the house is another one.
const drawn = (list, n = 4100) => apart(n, () => { const q = new Site(); for (const p of list) p.draw(q); const g = q.kit.mesh(); if (q.glow.length) g.add(lit(q.glow)); return g; });
// A wall that closes one of the two breaches, and the breach itself, at the middle of the piece as models.js draws them.
export const piece = (type, brick, x) => drawn([{ draw: (q) => wall(q, type, brick, 1) }], 4300 + (x || 0));
export function whole(s, brick) { return s.home?.grade ? piece("wood", brick) : houseWall("wood", brick); }

const scrub = (g) => { g.removeFromParent(); g.traverse((m) => m.isMesh && !m.userData.shared && m.geometry.dispose()); };
// The house in the world. shell: the pieces of the old one, holes: the two broken walls.
export function dwell(root, shell, holes, objects) {
  let own = null;
  const well = () => objects.find((o) => o.t === "well");
  function swap(o, g) {
    g.position.copy(o.g.position);
    g.rotation.copy(o.g.rotation);
    root.add(g);
    scrub(o.g);
    o.g = g;
  }
  return {
    get own() { return own; },
    // Everything at once: a game that is opened again, and the end of the building.
    wear() {
      if (own) return;
      for (const q of shell) if (q.type !== "broken") scrub(q.g);
      root.add((own = drawn(parts())));
      for (const o of holes) swap(o, piece(o.whole ? "wood" : "broken", o.brick, o.x));
      const w = well();
      if (w) swap(w, drawn([{ draw: pump }]));
    },
  };
}
// The house by itself, for the pictures in the window.
export function model(grade, mended = []) {
  const g = new T.Group(), shut = (w) => mended.includes(w.x + ":" + w.z);
  if (grade) {
    g.add(drawn(parts()));
    for (const w of PLAN) if (w.type === "broken") { const m = piece(shut(w) ? "wood" : "broken", w.brick, w.x); m.position.set(w.x, 0, w.z); m.rotation.y = w.along ? 0 : P / 2; g.add(m); }
    return g;
  }
  apart(712, () => {
    for (const w of PLAN) { const m = houseWall(shut(w) ? "wood" : w.type, w.brick); m.position.set(w.x, 0, w.z); m.rotation.y = w.along ? 0 : P / 2; g.add(m); }
    const a = floorPiece(8, 8), b = floorPiece(6, 6, true);
    a.position.set(7, 0, -8);
    b.position.set(14, 0, -5);
    g.add(a, b);
  });
  return g;
}
